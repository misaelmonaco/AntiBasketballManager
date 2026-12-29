import { NewsItem } from '../../types';
import { getLeagueConfig } from '../../data/teams';
import { getRoundDate, getSeasonStartDate } from '../../engine/calendarUtils';
import { createClubTakeoverMessages } from '../../engine/messagesEngine';
import { closeStintOnClubChange } from '../../engine/coachHistoryEngine';
import { getTeamBoardObjective } from '../../engine/managerEngine';
import { validateRoster6Plus6 } from '../../engine/ratings';
import { advancePendingFreeAgentOffersOneDay } from '../../engine/freeAgencyEngine';
import { GameStore, StoreGet, StoreSet } from '../storeTypes';
import { advanceDay } from '../dayAdvance/advanceDay';
import { getCareerDate } from '../dayAdvance/dayState';

type CalendarAdvanceSliceKeys =
  | 'acceptCoachingJobAfterFiring'
  | 'startRegularSeasonFromOffseason'
  | 'scheduleFriendlyMatch'
  | 'cancelFriendlyMatch'
  | 'advanceOneDay';

export function createCalendarAdvanceSlice(
  set: StoreSet,
  get: StoreGet
): Pick<GameStore, CalendarAdvanceSliceKeys> {
  return {
    acceptCoachingJobAfterFiring: (newTeamId) => {
      const { career, firingContext } = get();
      if (!career) return;
      if (firingContext && newTeamId === firingContext.oldClubId) return;
      const newClub = career.teams.find((t) => t.id === newTeamId);
      if (!newClub) return;

      const newObjective = getTeamBoardObjective(newClub.prestige);
      const leagueCfg = getLeagueConfig(newClub.leagueId);
      const dateStr =
        firingContext?.dateStr ??
        career.currentDate ??
        getRoundDate(career.seasonYear, career.currentRound);
      const round = firingContext?.round ?? career.currentRound;
      const oldClub = career.teams.find((t) => t.id === career.userTeamId);
      const welcomeMsgs = createClubTakeoverMessages({
        team: newClub,
        managerName: career.managerName,
        boardObjective: newObjective,
        leagueName: leagueCfg.name,
        seasonYear: career.seasonYear,
        date: dateStr,
        round,
        previousClubName: oldClub?.name,
      });

      const hireNews: NewsItem = {
        id: `news_hire_${Date.now()}`,
        round,
        category: 'Lega',
        title: `UFFICIALE: ${newClub.shortName} affida la panchina a Coach ${career.managerName}`,
        body: `Dopo la fine della precedente esperienza, Coach ${career.managerName} riparte subito da ${newClub.name} in ${leagueCfg.name}. Obiettivo dichiarato: "${newObjective}".`,
      };

      const coachPlays = career.managerProfile?.personalPlaybook ?? [];
      const teamsWithPlaybook =
        coachPlays.length > 0
          ? career.teams.map((t) =>
              t.id === newClub.id
                ? {
                    ...t,
                    tactics: {
                      ...t.tactics,
                      customPlays: coachPlays.map((cp) => ({ ...cp })),
                    },
                  }
                : t
            )
          : career.teams;

      const updatedManagerOnHire = closeStintOnClubChange({
        profile: career.managerProfile,
        oldTeam: oldClub,
        newTeam: newClub,
        seasonYear: career.seasonYear,
        outcome: 'esonerato',
      });

      set({
        career: {
          ...career,
          userTeamId: newClub.id,
          managerProfile: updatedManagerOnHire,
          teams: teamsWithPlaybook,
          boardObjective: newObjective,
          boardConfidence: 70,
          regulationAlert: undefined,
          incomingOffers: [],
          messages: welcomeMsgs,
          news: [hireNews, ...career.news].slice(0, 40),
        },
        firingContext: null,
        activeChatModal: null,
        fastSimTarget: null,
        rosterComplianceModalOpen: false,
        inspectedTeamId: null,
        screen: 'dashboard',
        activeTab: 'office',
        toast: `Nuova avventura sulla panchina di ${newClub.name}!`,
      });
    },

    startRegularSeasonFromOffseason: () => {
      const { career } = get();
      if (!career) return { ok: false, error: 'Nessuna carriera attiva.' };
      if (career.phase !== 'offseason') {
        return { ok: false, error: 'Non sei in Offseason.' };
      }
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return { ok: false, error: 'Squadra utente non trovata.' };

      const validation = validateRoster6Plus6(
        userTeam.roster,
        userTeam.leagueId,
        userTeam.lbaRosterFormat
      );
      if (!validation.valid) {
        set({ rosterComplianceModalOpen: true });
        return { ok: false, error: validation.errors[0] };
      }

      const seasonStart = getSeasonStartDate(career.seasonYear);
      const currentDate = career.currentDate ?? seasonStart;
      const nextDate = currentDate < seasonStart ? seasonStart : currentDate;

      const resolvedFa = advancePendingFreeAgentOffersOneDay({
        career,
        teams: career.teams,
        freeAgents: career.freeAgents,
        nextDate,
        forceResolve: true,
      });

      set({
        career: {
          ...career,
          teams: resolvedFa.teams,
          freeAgents: resolvedFa.freeAgents,
          pendingFreeAgentOffers: [],
          recentFreeAgentOutcomes: [
            ...resolvedFa.outcomes,
            ...(career.recentFreeAgentOutcomes ?? []),
          ].slice(0, 12),
          scoutedPlayerIds: resolvedFa.scoutedPlayerIds,
          phase: 'regular',
          currentRound: 1,
          currentDate: nextDate,
          news: [...resolvedFa.news, ...career.news].slice(0, 40),
          messages: [...resolvedFa.messages, ...(career.messages ?? [])].slice(0, 60),
        },
        ...(resolvedFa.outcomes.length > 0
          ? { freeAgencyOutcomeModal: resolvedFa.outcomes }
          : {}),
        rosterComplianceModalOpen: false,
        toast: `Regular Season ${career.seasonYear}/${String(
          career.seasonYear + 1
        ).slice(-2)} avviata!`,
      });
      return { ok: true };
    },

    scheduleFriendlyMatch: (opponentTeamId, date, isHome) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      if (career.phase !== 'offseason') {
        return {
          ok: false,
          message: 'Le amichevoli possono essere organizzate solo prima dell’inizio della stagione.',
        };
      }
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const opponent = career.teams.find((t) => t.id === opponentTeamId);
      if (!userTeam || !opponent || opponent.id === userTeam.id) {
        return { ok: false, message: 'Avversario non valido.' };
      }
      const currentDate = career.currentDate ?? `${career.seasonYear}-07-01`;
      const seasonStart = getSeasonStartDate(career.seasonYear);
      if (date <= currentDate || date >= seasonStart) {
        return {
          ok: false,
          message: `Scegli una data compresa tra domani e il giorno prima del campionato (${seasonStart}).`,
        };
      }
      const existing = career.friendlies ?? [];
      if (existing.length >= 6) {
        return { ok: false, message: 'Limite massimo di 6 amichevoli pre-stagionali raggiunto.' };
      }
      if (existing.some((f) => f.date === date)) {
        return { ok: false, message: 'Hai già un’amichevole programmata in questa data.' };
      }

      const newFriendly = {
        id: `friendly_${date}_${Date.now().toString(36)}`,
        date,
        homeTeamId: isHome ? userTeam.id : opponent.id,
        awayTeamId: isHome ? opponent.id : userTeam.id,
        played: false,
      };
      const updated = [...existing, newFriendly].sort((a, b) => a.date.localeCompare(b.date));
      set({
        career: { ...career, friendlies: updated },
        toast: `Amichevole fissata contro ${opponent.shortName} per il ${date}.`,
      });
      return { ok: true, message: `Amichevole fissata contro ${opponent.name}!` };
    },

    cancelFriendlyMatch: (friendlyId) => {
      const { career } = get();
      if (!career) return;
      const filtered = (career.friendlies ?? []).filter(
        (f) => !(f.id === friendlyId && !f.played)
      );
      set({
        career: { ...career, friendlies: filtered },
        toast: 'Amichevole annullata.',
      });
    },

    advanceOneDay: (isFastSim = false) => {
      const { career, firingContext } = get();
      if (!career) {
        return { advanced: false, newDate: '' };
      }
      const currentDate = getCareerDate(career);

      if (firingContext) {
        return {
          advanced: false,
          newDate: currentDate,
          alert: {
            reason: 'coach_fired',
            title: `Esonero da ${firingContext.oldClubName}`,
            message:
              'Scegli una nuova panchina tra le squadre disponibili per continuare la carriera.',
            date: currentDate,
          },
        };
      }

      if (career.phase === 'finished') {
        return {
          advanced: false,
          newDate: currentDate,
          alert: {
            reason: 'season_finished',
            title: 'Stagione Conclusa',
            message:
              'La stagione è terminata. Consulta il tabellone finale o inizia una nuova carriera.',
            date: currentDate,
          },
        };
      }

      const { patch, result } = advanceDay(career, isFastSim);
      set(patch);
      return result;
    },
  };
}
