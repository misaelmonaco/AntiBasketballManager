import { Player, RosterSlot } from '../../types';
import {
  AssistantRotationDepth,
  computeAssistantRotation,
} from '../../engine/assistantRotationEngine';
import { getYouthFacilityBonusOvr } from '../../engine/facilitiesEngine';
import {
  autoAdjustRotationsForInjuries,
  autoBalanceRotationMinutes,
  autoFillAndBalanceUserRotation,
  autoFixRosterLineup,
  getEligiblePositionsForPlayer,
  isPlayerEligibleForSlot,
  normalizeTeamRotationSlots,
} from '../../engine/ratings';
import { GameStore, StoreGet, StoreSet } from '../storeTypes';

type RosterSliceKeys =
  | 'autoFixUserRoster'
  | 'getUserTeam'
  | 'updatePlayerSlot'
  | 'updatePlayerMinutePriority'
  | 'togglePlayerMatchdaySquad'
  | 'swapRotationPlayers'
  | 'assignPlayerToStarterSlot'
  | 'moveBenchPlayerOrder'
  | 'updatePlayerTargetMinutes'
  | 'togglePlayerRotationLock'
  | 'autoBalanceMinutes'
  | 'applyAssistantRotation'
  | 'autoAdjustForInjuries'
  | 'zeroAllMinutes'
  | 'saveRotationPreset'
  | 'loadRotationPreset'
  | 'deleteRotationPreset'
  | 'callUpYouthItalianPlayer'
  | 'promoteYouthPlayer'
  | 'demoteToYouthRoster'
  | 'loanOutYouthPlayer'
  | 'setUserLbaRosterFormat';

export function createRosterSlice(
  set: StoreSet,
  get: StoreGet
): Pick<GameStore, RosterSliceKeys> {
  return {
    autoFixUserRoster: () => {
      const { career } = get();
      if (!career) return;
      const updatedTeams = career.teams.map((t) =>
        t.id === career.userTeamId
          ? {
              ...t,
              roster: autoBalanceRotationMinutes(
                autoFixRosterLineup(t.roster, t.leagueId, t.lbaRosterFormat ?? '6+6')
              ),
            }
          : t
      );
      set({
        career: { ...career, teams: updatedTeams },
        toast: 'Referto e quintetto adattati automaticamente.',
      });
    },

    getUserTeam: () => {
      const { career } = get();
      if (!career) return undefined;
      return career.teams.find((t) => t.id === career.userTeamId);
    },

    updatePlayerSlot: (playerId, slot) => {
      const { career } = get();
      if (!career) return;
      const teams = career.teams.map((t) => {
        if (t.id !== career.userTeamId) return t;
        const updated = t.roster.map((p) =>
          p.id === playerId ? { ...p, rosterSlot: slot } : p
        );
        return {
          ...t,
          roster: normalizeTeamRotationSlots(updated),
        };
      });
      set({ career: { ...career, teams } });
    },

    updatePlayerMinutePriority: (playerId, priority) => {
      const { career } = get();
      if (!career) return;
      const teams = career.teams.map((t) => {
        if (t.id !== career.userTeamId) return t;
        return {
          ...t,
          roster: t.roster.map((p) =>
            p.id === playerId ? { ...p, minutePriority: priority } : p
          ),
        };
      });
      set({ career: { ...career, teams } });
    },

    togglePlayerMatchdaySquad: (playerId) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return { ok: false, message: 'Squadra non trovata.' };
      const target = userTeam.roster.find((p) => p.id === playerId);
      if (!target) return { ok: false, message: 'Giocatore non trovato.' };

      const active = userTeam.roster.filter((p) => p.rosterSlot !== 'reserve');
      const startersCount = userTeam.roster.filter((p) => p.rosterSlot === 'starter').length;
      const isCurrentlyActive = target.rosterSlot !== 'reserve';

      if (!isCurrentlyActive && active.length >= 12) {
        return {
          ok: false,
          message: 'Massimo 12 giocatori possono essere selezionati A Referto.',
        };
      }

      const teams = career.teams.map((t) => {
        if (t.id !== career.userTeamId) return t;
        let updatedRoster = t.roster.map((p) => {
          if (p.id !== playerId) return p;
          if (isCurrentlyActive) {
            return { ...p, rosterSlot: 'reserve' as RosterSlot, targetMinutes: 0 };
          }
          const nextSlot: RosterSlot = startersCount < 5 ? 'starter' : 'bench';
          return {
            ...p,
            rosterSlot: nextSlot,
            benchOrder: nextSlot === 'bench' ? 6 : undefined,
          };
        });

        const benchList = updatedRoster
          .filter((p) => p.rosterSlot === 'bench')
          .sort(
            (a, b) => (a.benchOrder ?? 99) - (b.benchOrder ?? 99) || b.overall - a.overall
          );
        const orderMap = new Map(benchList.map((p, i) => [p.id, i]));
        updatedRoster = updatedRoster.map((p) =>
          p.rosterSlot === 'bench' ? { ...p, benchOrder: orderMap.get(p.id) ?? 0 } : p
        );

        return { ...t, roster: updatedRoster };
      });

      set({ career: { ...career, teams } });
      return { ok: true };
    },

    swapRotationPlayers: (playerIdA, playerIdB) => {
      if (playerIdA === playerIdB) return;
      const { career } = get();
      if (!career) return;
      let blockedReason: string | null = null;
      const teams = career.teams.map((t) => {
        if (t.id !== career.userTeamId) return t;
        const normalized = normalizeTeamRotationSlots(t.roster);
        const pA = normalized.find((p) => p.id === playerIdA);
        const pB = normalized.find((p) => p.id === playerIdB);
        if (!pA || !pB) return t;
        if (pA.rosterSlot === 'starter' && pA.starterSlot && !isPlayerEligibleForSlot(pB, pA.starterSlot)) {
          blockedReason = `${pB.lastName} (${pB.primaryPosition}) non può giocare in ${pA.starterSlot}: ruoli compatibili ${getEligiblePositionsForPlayer(pB).join(', ')}.`;
          return t;
        }
        if (pB.rosterSlot === 'starter' && pB.starterSlot && !isPlayerEligibleForSlot(pA, pB.starterSlot)) {
          blockedReason = `${pA.lastName} (${pA.primaryPosition}) non può giocare in ${pB.starterSlot}: ruoli compatibili ${getEligiblePositionsForPlayer(pA).join(', ')}.`;
          return t;
        }
        const involvesReserve = pA.rosterSlot === 'reserve' || pB.rosterSlot === 'reserve';
        const updated = normalized.map((p) => {
          if (p.id === playerIdA) {
            return {
              ...p,
              rosterSlot: pB.rosterSlot,
              starterSlot: pB.starterSlot,
              benchOrder: pB.benchOrder,
              targetMinutes: involvesReserve
                ? pB.rosterSlot === 'reserve'
                  ? 0
                  : pB.targetMinutes ?? p.targetMinutes
                : p.targetMinutes,
            };
          }
          if (p.id === playerIdB) {
            return {
              ...p,
              rosterSlot: pA.rosterSlot,
              starterSlot: pA.starterSlot,
              benchOrder: pA.benchOrder,
              targetMinutes: involvesReserve
                ? pA.rosterSlot === 'reserve'
                  ? 0
                  : pA.targetMinutes ?? p.targetMinutes
                : p.targetMinutes,
            };
          }
          return p;
        });
        return {
          ...t,
          roster: normalizeTeamRotationSlots(updated),
        };
      });
      if (blockedReason) {
        set({ toast: blockedReason });
        return;
      }
      set({ career: { ...career, teams } });
    },

    assignPlayerToStarterSlot: (playerId, pos) => {
      const { career } = get();
      if (!career) return;
      let blockedReason: string | null = null;
      const teams = career.teams.map((t) => {
        if (t.id !== career.userTeamId) return t;
        const normalized = normalizeTeamRotationSlots(t.roster);
        const target = normalized.find((p) => p.id === playerId);
        if (!target) return t;
        if (!isPlayerEligibleForSlot(target, pos)) {
          blockedReason = `${target.lastName} (${target.primaryPosition}) non può giocare in ${pos}: ruoli compatibili ${getEligiblePositionsForPlayer(target).join(', ')}.`;
          return t;
        }
        const occupant = normalized.find(
          (p) => p.rosterSlot === 'starter' && p.starterSlot === pos
        );
        if (occupant && occupant.id === target.id) return t;
        if (
          occupant &&
          target.rosterSlot === 'starter' &&
          target.starterSlot &&
          !isPlayerEligibleForSlot(occupant, target.starterSlot)
        ) {
          blockedReason = `${occupant.lastName} (${occupant.primaryPosition}) non può spostarsi in ${target.starterSlot}: ruoli compatibili ${getEligiblePositionsForPlayer(occupant).join(', ')}.`;
          return t;
        }

        let updated: Player[];
        if (occupant) {
          const targetWasReserve = target.rosterSlot === 'reserve';
          updated = normalized.map((p) => {
            if (p.id === target.id) {
              return {
                ...p,
                rosterSlot: 'starter' as RosterSlot,
                starterSlot: pos,
                benchOrder: undefined,
                targetMinutes: targetWasReserve
                  ? occupant.targetMinutes ?? 24
                  : p.targetMinutes,
              };
            }
            if (p.id === occupant.id) {
              return {
                ...p,
                rosterSlot: target.rosterSlot,
                starterSlot:
                  target.rosterSlot === 'starter' ? target.starterSlot : undefined,
                benchOrder: target.benchOrder,
                targetMinutes: targetWasReserve ? 0 : p.targetMinutes,
              };
            }
            return p;
          });
        } else {
          const startersCount = normalized.filter((p) => p.rosterSlot === 'starter').length;
          if (target.rosterSlot !== 'starter' && startersCount >= 5) return t;
          updated = normalized.map((p) => {
            if (p.id !== target.id) return p;
            return {
              ...p,
              rosterSlot: 'starter' as RosterSlot,
              starterSlot: pos,
              benchOrder: undefined,
              targetMinutes:
                target.rosterSlot === 'reserve' && (p.targetMinutes ?? 0) === 0
                  ? 24
                  : p.targetMinutes,
            };
          });
        }

        return {
          ...t,
          roster: normalizeTeamRotationSlots(updated),
        };
      });
      if (blockedReason) {
        set({ toast: blockedReason });
        return;
      }
      set({ career: { ...career, teams } });
    },

    moveBenchPlayerOrder: (playerId, direction) => {
      const { career } = get();
      if (!career) return;
      const teams = career.teams.map((t) => {
        if (t.id !== career.userTeamId) return t;
        const bench = t.roster
          .filter((p) => p.rosterSlot === 'bench')
          .sort(
            (a, b) => (a.benchOrder ?? 99) - (b.benchOrder ?? 99) || b.overall - a.overall
          );
        const idx = bench.findIndex((p) => p.id === playerId);
        if (idx === -1) return t;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= bench.length) return t;

        const reordered = [...bench];
        const [item] = reordered.splice(idx, 1);
        reordered.splice(swapIdx, 0, item);
        const orderMap = new Map(reordered.map((p, i) => [p.id, i]));

        return {
          ...t,
          roster: t.roster.map((p) =>
            p.rosterSlot === 'bench' ? { ...p, benchOrder: orderMap.get(p.id) ?? 0 } : p
          ),
        };
      });
      set({ career: { ...career, teams } });
    },

    updatePlayerTargetMinutes: (playerId, minutes) => {
      const { career } = get();
      if (!career) return;
      const clamped = Math.max(0, Math.min(40, Math.round(minutes)));
      const teams = career.teams.map((t) => {
        if (t.id !== career.userTeamId) return t;
        return {
          ...t,
          roster: t.roster.map((p) =>
            p.id === playerId ? { ...p, targetMinutes: clamped } : p
          ),
        };
      });
      set({ career: { ...career, teams } });
    },

    togglePlayerRotationLock: (playerId) => {
      const { career } = get();
      if (!career) return;
      let nextLocked = false;
      const teams = career.teams.map((t) => {
        if (t.id !== career.userTeamId) return t;
        return {
          ...t,
          roster: t.roster.map((p) => {
            if (p.id !== playerId) return p;
            nextLocked = !p.rotationLocked;
            return { ...p, rotationLocked: nextLocked };
          }),
        };
      });
      set({
        career: { ...career, teams },
        toast: nextLocked
          ? 'Rotazione giocatore bloccata.'
          : 'Rotazione giocatore sbloccata.',
      });
    },

    autoBalanceMinutes: () => {
      const { career } = get();
      if (!career) return;
      const teams = career.teams.map((t) =>
        t.id === career.userTeamId
          ? {
              ...t,
              roster: autoFillAndBalanceUserRotation(
                t.roster,
                t.leagueId,
                t.lbaRosterFormat ?? '6+6'
              ),
            }
          : t
      );
      set({
        career: { ...career, teams },
        toast: 'Formazione completata e minuti bilanciati automaticamente (200/200).',
      });
    },

    applyAssistantRotation: (rotationSize: AssistantRotationDepth) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return;

      const result = computeAssistantRotation({
        team: userTeam,
        rotationSize,
      });

      const teams = career.teams.map((t) =>
        t.id === userTeam.id ? { ...t, roster: result.roster } : t
      );
      set({
        career: { ...career, teams },
        toast: result.summary,
      });
    },

    autoAdjustForInjuries: () => {
      const { career } = get();
      if (!career) return;
      let changed = false;
      let replaced: string[] = [];
      const teams = career.teams.map((t) => {
        if (t.id !== career.userTeamId) return t;
        const res = autoAdjustRotationsForInjuries(
          t.roster,
          t.leagueId,
          t.lbaRosterFormat ?? '6+6'
        );
        changed = res.changed;
        replaced = res.replacedNames;
        return { ...t, roster: res.roster };
      });
      set({
        career: { ...career, teams },
        toast: changed
          ? `Rotazioni adattate per infortuni (${replaced.join(', ') || 'quintetto aggiornato'}).`
          : 'Nessun giocatore infortunato nelle rotazioni attive.',
      });
    },

    zeroAllMinutes: () => {
      const { career } = get();
      if (!career) return;
      const teams = career.teams.map((t) =>
        t.id === career.userTeamId
          ? { ...t, roster: t.roster.map((p) => ({ ...p, targetMinutes: 0 })) }
          : t
      );
      set({ career: { ...career, teams }, toast: 'Minutaggi azzerati.' });
    },

    saveRotationPreset: (slotIndex, customName) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return;

      const existingPresets: (import('../../types').RotationPreset | null)[] = [
        userTeam.rotationPresets?.[0] ?? null,
        userTeam.rotationPresets?.[1] ?? null,
        userTeam.rotationPresets?.[2] ?? null,
      ];
      const presetName =
        customName?.trim() ||
        existingPresets[slotIndex]?.name ||
        `Rotazione ${slotIndex + 1}`;

      existingPresets[slotIndex] = {
        slotIndex,
        name: presetName,
        savedAt: new Date().toISOString(),
        entries: userTeam.roster.map((p) => ({
          playerId: p.id,
          rosterSlot: p.rosterSlot,
          starterSlot: p.starterSlot,
          benchOrder: p.benchOrder,
          targetMinutes: p.targetMinutes ?? 0,
          rotationLocked: p.rotationLocked,
        })),
      };

      const teams = career.teams.map((t) =>
        t.id === userTeam.id ? { ...t, rotationPresets: existingPresets } : t
      );
      set({
        career: { ...career, teams },
        toast: `Slot ${slotIndex + 1} ("${presetName}") salvato.`,
      });
    },

    loadRotationPreset: (slotIndex) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const preset = userTeam?.rotationPresets?.[slotIndex];
      if (!userTeam || !preset) return;

      const entryById = new Map(preset.entries.map((e) => [e.playerId, e]));
      const appliedIds = new Set<string>();
      const updatedRoster = userTeam.roster.map((p) => {
        const entry = entryById.get(p.id);
        if (!entry) {
          return {
            ...p,
            rosterSlot: 'reserve' as const,
            starterSlot: undefined,
            benchOrder: undefined,
            targetMinutes: 0,
          };
        }
        appliedIds.add(p.id);
        return {
          ...p,
          rosterSlot: entry.rosterSlot,
          starterSlot: entry.starterSlot,
          benchOrder: entry.benchOrder,
          targetMinutes: entry.targetMinutes,
          rotationLocked: entry.rotationLocked,
        };
      });

      const missingCount = preset.entries.filter(
        (e) => e.rosterSlot !== 'reserve' && !appliedIds.has(e.playerId)
      ).length;

      const normalized = normalizeTeamRotationSlots(updatedRoster);
      const teams = career.teams.map((t) =>
        t.id === userTeam.id ? { ...t, roster: normalized } : t
      );
      set({
        career: { ...career, teams },
        toast:
          missingCount > 0
            ? `Rotazione "${preset.name}" caricata (${missingCount} giocatori non più in rosa).`
            : `Rotazione "${preset.name}" caricata.`,
      });
    },

    deleteRotationPreset: (slotIndex) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return;

      const nextPresets: (import('../../types').RotationPreset | null)[] = [
        userTeam.rotationPresets?.[0] ?? null,
        userTeam.rotationPresets?.[1] ?? null,
        userTeam.rotationPresets?.[2] ?? null,
      ];
      nextPresets[slotIndex] = null;

      const teams = career.teams.map((t) =>
        t.id === userTeam.id ? { ...t, rotationPresets: nextPresets } : t
      );
      set({
        career: { ...career, teams },
        toast: `Slot rotazione ${slotIndex + 1} svuotato.`,
      });
    },

    callUpYouthItalianPlayer: () => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return;

      const firstNames = [
        'Matteo',
        'Lorenzo',
        'Tommaso',
        'Riccardo',
        'Gabriele',
        'Samuele',
        'Filippo',
      ];
      const lastNames = [
        'Moretti',
        'Conti',
        'Rinaldi',
        'Ferrari',
        'Esposito',
        'Galli',
        'Lombardi',
      ];
      const fn = firstNames[Math.floor(Math.random() * firstNames.length)];
      const ln = lastNames[Math.floor(Math.random() * lastNames.length)];
      const positions = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
      const pos = positions[Math.floor(Math.random() * positions.length)];
      const activeCount = userTeam.roster.filter((p) => p.rosterSlot !== 'reserve').length;
      const yBonus = getYouthFacilityBonusOvr(userTeam);

      const youthPlayer: Player = {
        id: `u19_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        firstName: fn,
        lastName: ln,
        jerseyNumber: 70 + Math.floor(Math.random() * 29),
        age: 18,
        birthDate: `12/03/${career.seasonYear - 18}`,
        heightCm:
          pos === 'C'
            ? 207
            : pos === 'PF'
            ? 202
            : pos === 'SF'
            ? 197
            : pos === 'SG'
            ? 191
            : 185,
        weightKg:
          pos === 'C'
            ? 104
            : pos === 'PF'
            ? 98
            : pos === 'SF'
            ? 91
            : pos === 'SG'
            ? 84
            : 78,
        nationality: 'ITA',
        isItalianFormation: true,
        primaryPosition: pos,
        secondaryPosition: null,
        salary: 20000,
        contractYears: 1,
        condition: 96,
        morale: 85,
        personality: 'Giovane ambizioso',
        injuryProneness: 20,
        promisedRole: 'Giocatore di rotazione',
        buyoutClause: 15000,
        injuryWeeks: 0,
        attributes: {
          twoPoint: 58 + yBonus,
          threePoint: 56 + yBonus,
          freeThrow: 68 + Math.round(yBonus * 0.5),
          passing: 56 + yBonus,
          ballHandling: 58 + yBonus,
          finishing: 57 + yBonus,
          perimeterDef: 59 + yBonus,
          postDef: 55 + yBonus,
          steals: 56 + yBonus,
          blocks: 52 + yBonus,
          athleticism: 66 + Math.round(yBonus * 0.7),
          rebounding: 56 + yBonus,
          stamina: 74,
          basketballIQ: 58 + yBonus,
        },
        overall: 57 + yBonus,
        rosterSlot: activeCount < 12 ? 'bench' : 'reserve',
        minutePriority: 'Bassa',
        targetMinutes: 0,
        benchOrder: activeCount < 12 ? 6 : undefined,
        seasonStats: {
          gamesPlayed: 0,
          gamesStarted: 0,
          minutes: 0,
          points: 0,
          rebounds: 0,
          oreb: 0,
          dreb: 0,
          assists: 0,
          steals: 0,
          blocks: 0,
          turnovers: 0,
          fgm: 0,
          fga: 0,
          tpm: 0,
          tpa: 0,
          ftm: 0,
          fta: 0,
          pir: 0,
        },
        gameLog: [],
        careerHistory: [],
      };

      const teams = career.teams.map((t) =>
        t.id === career.userTeamId ? { ...t, roster: [...t.roster, youthPlayer] } : t
      );

      set({
        career: { ...career, teams },
        toast: `Aggregato dalle giovanili U19: ${fn} ${ln} (${pos}, ITA).`,
      });
    },

    promoteYouthPlayer: (playerId) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return;
      const youthList = userTeam.youthRoster ?? [];
      const target = youthList.find((p) => p.id === playerId);
      if (!target) return;

      const activeCount = userTeam.roster.filter((p) => p.rosterSlot !== 'reserve').length;
      const promoted: Player = {
        ...target,
        rosterSlot: activeCount < 12 ? 'bench' : 'reserve',
        benchOrder: activeCount < 12 ? 6 : undefined,
        targetMinutes: 0,
      };

      const teams = career.teams.map((t) =>
        t.id === career.userTeamId
          ? {
              ...t,
              roster: [...t.roster, promoted],
              youthRoster: (t.youthRoster ?? []).filter((p) => p.id !== playerId),
            }
          : t
      );

      set({
        career: { ...career, teams },
        toast: `${target.firstName} ${target.lastName} (${target.primaryPosition}, ITA) convocato in Prima Squadra!`,
      });
    },

    demoteToYouthRoster: (playerId) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return;
      if (userTeam.roster.length <= 10) {
        set({ toast: 'Devi mantenere almeno 10 giocatori in Prima Squadra.' });
        return;
      }
      const target = userTeam.roster.find((p) => p.id === playerId);
      if (!target) return;

      const demoted: Player = {
        ...target,
        rosterSlot: 'reserve',
        benchOrder: undefined,
        targetMinutes: 0,
      };

      const teams = career.teams.map((t) =>
        t.id === career.userTeamId
          ? {
              ...t,
              roster: t.roster.filter((p) => p.id !== playerId),
              youthRoster: [...(t.youthRoster ?? []), demoted],
            }
          : t
      );

      set({
        career: { ...career, teams },
        toast: `${target.firstName} ${target.lastName} rientra nel Settore Giovanile U19.`,
      });
    },

    loanOutYouthPlayer: (playerId, destinationTeamId, guaranteedMinutes, salarySharePct) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const destTeam = career.teams.find((t) => t.id === destinationTeamId);
      if (!userTeam || !destTeam || destTeam.id === userTeam.id) {
        return { ok: false, message: 'Club destinatario non valido.' };
      }

      const fromYouth = (userTeam.youthRoster ?? []).find((p) => p.id === playerId);
      const fromFirst = !fromYouth
        ? userTeam.roster.find((p) => p.id === playerId)
        : undefined;
      const target = fromYouth ?? fromFirst;
      if (!target) {
        return { ok: false, message: 'Giocatore non trovato.' };
      }
      if (target.loanedFromTeamId) {
        return { ok: false, message: 'Il giocatore è già in prestito.' };
      }
      if (fromFirst && userTeam.roster.length <= 10) {
        const msg = 'Devi mantenere almeno 10 giocatori in Prima Squadra.';
        set({ toast: msg });
        return { ok: false, message: msg };
      }

      const loanedPlayer: Player = {
        ...target,
        onLoanList: false,
        onTransferList: false,
        loanedFromTeamId: userTeam.id,
        loanedFromTeamName: userTeam.name,
        loanOriginalSalary: target.salary,
        loanReturnToYouth: Boolean(fromYouth),
        salary: Math.round(target.salary * (salarySharePct / 100)),
        rosterSlot: guaranteedMinutes >= 22 ? 'starter' : 'bench',
        targetMinutes: guaranteedMinutes,
        rotationLocked: true,
        morale: Math.min(99, target.morale + 10),
      };

      const teams = career.teams.map((t) => {
        if (t.id === userTeam.id) {
          return {
            ...t,
            youthRoster: fromYouth
              ? (t.youthRoster ?? []).filter((p) => p.id !== playerId)
              : t.youthRoster,
            roster: fromFirst
              ? t.roster.filter((p) => p.id !== playerId)
              : t.roster,
          };
        }
        if (t.id === destTeam.id) {
          const nextHostRoster = autoBalanceRotationMinutes(
            normalizeTeamRotationSlots([...t.roster, loanedPlayer])
          );
          return {
            ...t,
            roster: nextHostRoster,
          };
        }
        return t;
      });

      const newsItem = {
        id: `news_youth_loan_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato' as const,
        title: `PRESTITO GIOVANI: ${target.firstName} ${target.lastName} a ${destTeam.shortName}`,
        body: `${userTeam.name} manda a farsi le ossa il talento ${target.firstName} ${target.lastName} (${target.primaryPosition}, ${target.age}a) in prestito a ${destTeam.name} con ${guaranteedMinutes} min/partita garantiti.`,
      };

      const msg = `${target.firstName} ${target.lastName} inviato in prestito a ${destTeam.name} (${guaranteedMinutes} min/g garantiti)!`;
      set({
        career: {
          ...career,
          teams,
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: msg,
      });
      return { ok: true, message: msg };
    },

    setUserLbaRosterFormat: (format) => {
      const { career } = get();
      if (!career) return;
      const maxForeign = format === '5+5' ? 5 : 6;
      const maxActive = format === '5+5' ? 10 : 12;

      const updatedTeams = career.teams.map((t) => {
        if (t.id !== career.userTeamId) return t;

        let foreignUsed = 0;
        let activeUsed = 0;
        const ordered = [...t.roster].sort((a, b) => {
          const order = { starter: 0, bench: 1, reserve: 2 };
          if (order[a.rosterSlot] !== order[b.rosterSlot]) {
            return order[a.rosterSlot] - order[b.rosterSlot];
          }
          return b.overall - a.overall;
        });

        const slotMap = new Map<string, RosterSlot>();
        for (const p of ordered) {
          if (p.injuryWeeks > 0) {
            slotMap.set(p.id, 'reserve');
            continue;
          }
          if (
            activeUsed < maxActive &&
            (p.isItalianFormation || foreignUsed < maxForeign)
          ) {
            slotMap.set(p.id, activeUsed < 5 ? 'starter' : 'bench');
            activeUsed++;
            if (!p.isItalianFormation) foreignUsed++;
          } else {
            slotMap.set(p.id, 'reserve');
          }
        }

        return {
          ...t,
          lbaRosterFormat: format,
          roster: t.roster.map((p) => ({
            ...p,
            rosterSlot: slotMap.get(p.id) ?? p.rosterSlot,
          })),
        };
      });

      set({ career: { ...career, teams: updatedTeams } });
    },
  };
}
