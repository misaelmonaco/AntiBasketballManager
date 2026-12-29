import {
  getAttributeSearchDays,
  getCompetitionCycleDays,
  getCompetitionTargetLabel,
  getScoutingDurationDays,
} from '../../engine/scoutingEngine';
import { computeCoachTreeBonuses } from '../../engine/managerSkillTree';
import { stepScoutingAssignments } from '../../engine/dailyProgression';
import { GameStore, StoreGet, StoreSet } from '../storeTypes';

type ScoutingSliceKeys =
  | 'startScoutingPlayer'
  | 'assignCompetitionScout'
  | 'removeCompetitionScout'
  | 'startAttributeScoutSearch'
  | 'removeAttributeScoutSearch'
  | 'advanceScoutingDays'
  | 'toggleShortlistPlayer';

export function createScoutingSlice(
  set: StoreSet,
  get: StoreGet
): Pick<GameStore, ScoutingSliceKeys> {
  return {
    startScoutingPlayer: (playerId, playerName, originLabel) => {
      const { career } = get();
      if (!career) return;
      if (career.scoutedPlayerIds.includes(playerId)) return;
      if (career.activeScouting.some((s) => s.playerId === playerId)) {
        set({ toast: `${playerName} è già sotto osservazione.` });
        return;
      }
      if (career.activeScouting.length >= 5) {
        set({
          toast: 'Puoi osservare massimo 5 giocatori contemporaneamente.',
        });
        return;
      }

      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const scoutRating =
        userTeam?.staff?.scout?.rating ?? userTeam?.staff?.scout_director?.rating ?? 60;
      const managerScouting =
        career.managerProfile?.attributes.scoutingMarket ?? 10;
      const scoutingRed = computeCoachTreeBonuses(career.managerProfile).scoutingDaysReductionPct;
      const totalDays = getScoutingDurationDays(scoutRating, managerScouting, scoutingRed);

      set({
        career: {
          ...career,
          activeScouting: [
            ...career.activeScouting,
            {
              playerId,
              playerName,
              originLabel,
              daysRemaining: totalDays,
              totalDays,
            },
          ],
        },
        toast: `Scouting avviato per ${playerName} (${totalDays} giorni).`,
      });
    },

    assignCompetitionScout: (target, focus) => {
      const { career } = get();
      if (!career) return;
      const current = career.competitionScouting ?? [];
      if (current.some((c) => c.target === target)) {
        set({
          toast: 'Hai già un osservatore assegnato a questa competizione.',
        });
        return;
      }
      if (current.length >= 3) {
        set({
          toast:
            'Puoi monitorare fino a 3 intere competizioni contemporaneamente.',
        });
        return;
      }
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const scoutRating =
        userTeam?.staff?.scout?.rating ?? userTeam?.staff?.scout_director?.rating ?? 60;
      const managerScouting =
        career.managerProfile?.attributes.scoutingMarket ?? 10;
      const scoutingRed = computeCoachTreeBonuses(career.managerProfile).scoutingDaysReductionPct;
      const cycleDays = getCompetitionCycleDays(scoutRating, managerScouting, scoutingRed);
      const targetLabel = getCompetitionTargetLabel(target);

      set({
        career: {
          ...career,
          competitionScouting: [
            ...current,
            {
              id: `cly_${target}_${Date.now()}`,
              target,
              targetLabel,
              focus,
              daysRemaining: cycleDays,
              cycleDays,
              discoveredCount: 0,
            },
          ],
        },
        toast: `Osservatori assegnati a ${targetLabel} (report ogni ${cycleDays} giorni).`,
      });
    },

    removeCompetitionScout: (assignmentId) => {
      const { career } = get();
      if (!career) return;
      set({
        career: {
          ...career,
          competitionScouting: (career.competitionScouting ?? []).filter(
            (c) => c.id !== assignmentId
          ),
        },
        toast: 'Incarico di osservazione competizione revocato.',
      });
    },

    startAttributeScoutSearch: (params) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      if (params.criteria.length === 0) {
        return { ok: false, message: 'Seleziona almeno un attributo da cercare.' };
      }
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const scoutMember = userTeam?.staff?.scout;
      if (!scoutMember) {
        return {
          ok: false,
          message: 'Assumi prima un Osservatore nello Staff Tecnico per avviare ricerche mirate.',
        };
      }
      const current = career.scoutAttributeSearches ?? [];
      const activeCount = current.filter((s) => s.status === 'active').length;
      if (activeCount >= 2) {
        return {
          ok: false,
          message: 'Puoi avere massimo 2 ricerche mirate attive contemporaneamente.',
        };
      }

      const managerScouting = career.managerProfile?.attributes.scoutingMarket ?? 10;
      const scoutingRed = computeCoachTreeBonuses(career.managerProfile).scoutingDaysReductionPct;
      const totalDays = getAttributeSearchDays(scoutMember.rating, managerScouting, scoutingRed);

      const nextSearch = {
        id: `attr_scout_${Date.now().toString(36)}`,
        position: params.position,
        pool: params.pool,
        maxAge: params.maxAge,
        maxSalary: params.maxSalary,
        criteria: params.criteria.slice(0, 3),
        daysRemaining: totalDays,
        totalDays,
        status: 'active' as const,
        results: [],
      };

      set({
        career: {
          ...career,
          scoutAttributeSearches: [nextSearch, ...current].slice(0, 8),
        },
        toast: `Osservatore ${scoutMember.lastName} partito in missione (${totalDays} giorni).`,
      });
      return {
        ok: true,
        message: `Incarico avviato! Report pronto tra ${totalDays} giorni.`,
      };
    },

    removeAttributeScoutSearch: (searchId) => {
      const { career } = get();
      if (!career) return;
      set({
        career: {
          ...career,
          scoutAttributeSearches: (career.scoutAttributeSearches ?? []).filter(
            (s) => s.id !== searchId
          ),
        },
        toast: 'Report / ricerca osservatore rimossa.',
      });
    },

    advanceScoutingDays: (days) => {
      const { career } = get();
      if (
        !career ||
        (career.activeScouting.length === 0 &&
          (career.competitionScouting ?? []).length === 0 &&
          !(career.scoutAttributeSearches ?? []).some((s) => s.status === 'active'))
      ) {
        return;
      }

      const stepped = stepScoutingAssignments({
        activeScouting: career.activeScouting,
        competitionScouting: career.competitionScouting ?? [],
        scoutAttributeSearches: career.scoutAttributeSearches ?? [],
        scoutedPlayerIds: career.scoutedPlayerIds,
        teams: career.teams,
        freeAgents: career.freeAgents,
        userTeamId: career.userTeamId,
        days,
      });

      const totalUnlocked =
        stepped.individualUnlockedIds.length + stepped.compUnlockedIds.length;
      const completedAttrCount = stepped.completedAttributeReports.length;

      set({
        career: {
          ...career,
          activeScouting: stepped.remainingScouting,
          competitionScouting: stepped.nextCompetitionScouting,
          scoutAttributeSearches: stepped.nextAttributeSearches,
          scoutedPlayerIds: stepped.nextScouted,
        },
        toast:
          completedAttrCount > 0
            ? `Report Osservatore completato (${stepped.completedAttributeReports[0].results.length} profili trovati)!`
            : totalUnlocked > 0
            ? `Scouting: sbloccati ${totalUnlocked} report completi!`
            : `Avanzato scouting di ${days} giorni.`,
      });
    },

    toggleShortlistPlayer: (playerId) => {
      const { career } = get();
      if (!career) return;
      const current = career.shortlistPlayerIds ?? [];
      const exists = current.includes(playerId);
      const next = exists
        ? current.filter((id) => id !== playerId)
        : [playerId, ...current];
      set({
        career: { ...career, shortlistPlayerIds: next },
        toast: exists
          ? 'Giocatore rimosso dalla Lista di Monitoraggio.'
          : 'Giocatore aggiunto alla Lista di Monitoraggio!',
      });
    },
  };
}
