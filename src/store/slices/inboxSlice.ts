import { getLeagueConfig } from '../../data/teams';
import { getSeasonStartDate } from '../../engine/calendarUtils';
import { closeStintOnClubChange } from '../../engine/coachHistoryEngine';
import { applyDilemmaChoiceEffects } from '../../engine/dilemmaEventsEngine';
import { getTeamBoardObjective } from '../../engine/managerEngine';
import { createClubTakeoverMessages } from '../../engine/messagesEngine';
import { generateOpponentCoachForTeam } from '../../engine/opponentCoachesEngine';
import { autoBalanceRotationMinutes, autoFixRosterLineup } from '../../engine/ratings';
import { GameStore, StoreGet, StoreSet } from '../storeTypes';

type InboxSliceKeys =
  | 'dismissRegulationAlert'
  | 'markMessageRead'
  | 'markAllMessagesRead'
  | 'deleteMessage'
  | 'resolveMessageChoice';

export function createInboxSlice(
  set: StoreSet,
  get: StoreGet
): Pick<GameStore, InboxSliceKeys> {
  return {
    dismissRegulationAlert: () => {
      const { career } = get();
      if (!career) return;
      set({ career: { ...career, regulationAlert: undefined } });
    },

    markMessageRead: (messageId) => {
      const { career } = get();
      if (!career) return;
      const msgs = (career.messages ?? []).map((m) =>
        m.id === messageId ? { ...m, read: true } : m
      );
      set({ career: { ...career, messages: msgs } });
    },

    markAllMessagesRead: () => {
      const { career } = get();
      if (!career) return;
      const msgs = (career.messages ?? []).map((m) => ({ ...m, read: true }));
      set({
        career: { ...career, messages: msgs },
        toast: 'Tutte le mail segnate come lette.',
      });
    },

    deleteMessage: (messageId) => {
      const { career } = get();
      if (!career) return;
      const msgs = (career.messages ?? []).filter((m) => m.id !== messageId);
      set({ career: { ...career, messages: msgs } });
    },

    resolveMessageChoice: (messageId, choiceId) => {
      const { career } = get();
      if (!career) return;
      const msg = (career.messages ?? []).find((m) => m.id === messageId);
      if (!msg || msg.resolvedChoiceId) return;

      const selectedChoice = msg.choices?.find((c) => c.id === choiceId);
      let updatedTeams = career.teams;
      let nextUserTeamId = career.userTeamId;
      let nextBoardObjective = career.boardObjective;
      let nextConfidence = career.boardConfidence ?? 75;
      let nextManagerProfile = career.managerProfile;
      let resolutionNote = 'Decisione registrata.';

      if (selectedChoice?.effects) {
        const applied = applyDilemmaChoiceEffects({
          effects: selectedChoice.effects,
          teams: career.teams,
          userTeamId: career.userTeamId,
          targetPlayerId: msg.playerId,
          boardConfidence: nextConfidence,
          boardObjective: nextBoardObjective ?? 'Qualificazione Playoff',
          managerProfile: career.managerProfile,
        });
        updatedTeams = applied.teams;
        nextConfidence = applied.boardConfidence;
        nextBoardObjective = applied.boardObjective;
        nextManagerProfile = applied.managerProfile;
        resolutionNote = applied.resolutionNote;
      } else if (msg.jobOfferTeamId) {
        const targetTeam = career.teams.find(
          (t) => t.id === msg.jobOfferTeamId
        );
        if (choiceId === 'accept_job' && targetTeam) {
          const oldClub = career.teams.find((t) => t.id === career.userTeamId);
          nextUserTeamId = targetTeam.id;
          nextBoardObjective = getTeamBoardObjective(targetTeam.prestige);
          nextConfidence = 75;
          nextManagerProfile = closeStintOnClubChange({
            profile: nextManagerProfile,
            oldTeam: oldClub,
            newTeam: targetTeam,
            seasonYear: career.seasonYear,
            outcome: 'cambio_club',
          });
          const coachPlays = nextManagerProfile?.personalPlaybook ?? [];
          updatedTeams = career.teams.map((t) => {
            if (oldClub && t.id === oldClub.id) {
              const lid = t.leagueId ?? 'ITA_LBA';
              return {
                ...t,
                roster: autoBalanceRotationMinutes(
                  autoFixRosterLineup(t.roster, lid, t.lbaRosterFormat ?? '6+6')
                ),
                tactics: { ...t.tactics, opponentGamePlan: undefined },
                headCoach:
                  t.headCoach ??
                  generateOpponentCoachForTeam({
                    teamId: t.id,
                    prestige: t.prestige ?? 60,
                    leagueId: lid,
                    tactics: t.tactics,
                  }),
              };
            }
            if (t.id === targetTeam.id && coachPlays.length > 0) {
              return {
                ...t,
                tactics: {
                  ...t.tactics,
                  customPlays: coachPlays.map((cp) => ({ ...cp })),
                },
              };
            }
            return t;
          });
          const welcomeMsgs = createClubTakeoverMessages({
            team: updatedTeams.find((t) => t.id === targetTeam.id) ?? targetTeam,
            managerName: career.managerName,
            boardObjective: nextBoardObjective,
            leagueName: getLeagueConfig(targetTeam.leagueId ?? 'ITA_LBA').name,
            seasonYear: career.seasonYear,
            date: career.currentDate ?? getSeasonStartDate(career.seasonYear),
            round: career.currentRound,
            previousClubName: oldClub?.name,
          });
          resolutionNote = `Hai firmato per ${targetTeam.name}! Ora sei alla guida del nuovo club.`;
          set({
            career: {
              ...career,
              userTeamId: nextUserTeamId,
              boardObjective: nextBoardObjective,
              boardConfidence: nextConfidence,
              managerProfile: nextManagerProfile,
              teams: updatedTeams,
              incomingOffers: [],
              incomingTradeProposals: [],
              pendingFreeAgentOffers: [],
              recentFreeAgentOutcomes: [],
              regulationAlert: undefined,
              messages: welcomeMsgs,
            },
            toast: resolutionNote,
          });
          return;
        } else {
          nextConfidence = Math.min(99, nextConfidence + 5);
          resolutionNote =
            'Hai rifiutato l’offerta per restare fedele al tuo club (+5 Fiducia Dirigenza).';
        }
      } else if (msg.playerId) {
        const moraleDelta = choiceId === 'promise_minutes' ? 10 : -4;
        updatedTeams = career.teams.map((t) =>
          t.id !== career.userTeamId
            ? t
            : {
                ...t,
                roster: t.roster.map((p) =>
                  p.id === msg.playerId
                    ? {
                        ...p,
                        morale: Math.max(
                          20,
                          Math.min(99, p.morale + moraleDelta)
                        ),
                        minutePriority:
                          choiceId === 'promise_minutes'
                            ? ('Alta' as const)
                            : p.minutePriority,
                      }
                    : p
                ),
              }
        );
        resolutionNote =
          choiceId === 'promise_minutes'
            ? 'Hai promesso più minutaggio: il morale del giocatore è salito (+10).'
            : 'Hai difeso le tue scelte tecniche (-4 morale al giocatore).';
      }

      const updatedMsgs = (career.messages ?? []).map((m) =>
        m.id === messageId
          ? { ...m, read: true, resolvedChoiceId: choiceId, resolutionNote }
          : m
      );

      set({
        career: {
          ...career,
          userTeamId: nextUserTeamId,
          boardObjective: nextBoardObjective,
          boardConfidence: nextConfidence,
          managerProfile: nextManagerProfile,
          teams: updatedTeams,
          messages: updatedMsgs,
        },
        toast: resolutionNote,
      });
    },
  };
}
