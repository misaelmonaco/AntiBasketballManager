import { applyTimeoutTactics, callTimeout, substitutePlayer } from '../../engine/matchSimulator';
import { completeUserMatch } from '../../engine/liveMatch/completeUserMatch';
import {
  callSidelinePlay,
  changeClutchSettings,
  getUserSide,
  playPossession,
  playQuarter,
  playToEnd,
} from '../../engine/liveMatch/matchControls';
import {
  MatchSetup,
  prepareFriendlyMatch,
  prepareUserMatch,
} from '../../engine/liveMatch/matchSetup';
import { buildSeasonRecap, formatSeasonLabel } from '../../engine/seasonRecap';
import { advanceCareerToNextSeason } from '../../engine/seasonTransition';
import { saveCareerToSlot } from '../../services/saveService';
import { GameStore, StoreGet, StoreSet } from '../storeTypes';

type LiveMatchSliceKeys =
  | 'startUserMatch'
  | 'startFriendlyMatch'
  | 'stepLiveMatch'
  | 'simulateNextQuarter'
  | 'simulateLiveMatchToEnd'
  | 'userCallTimeout'
  | 'userApplyTimeoutTactics'
  | 'callLiveSidelinePlay'
  | 'userSubstitute'
  | 'updateLiveClutchSettings'
  | 'startNextSeason'
  | 'completeLiveMatchAndAdvance';

/** Collega la partita live allo store: le regole stanno in `src/engine/liveMatch/`. */
export function createLiveMatchSlice(
  set: StoreSet,
  get: StoreGet
): Pick<GameStore, LiveMatchSliceKeys> {
  const openMatch = (setup: MatchSetup): { ok: boolean; error?: string } => {
    if (!setup.ok) {
      if (setup.needsRosterFix) set({ rosterComplianceModalOpen: true });
      return { ok: false, error: setup.error };
    }
    set({
      career: setup.career,
      liveMatch: setup.match,
      screen: 'match',
      ...(setup.assistantSummary ? { toast: setup.assistantSummary } : {}),
    });
    return { ok: true };
  };

  /** Partita in corso, o undefined se non c'è o è già finita. */
  const getRunningMatch = () => {
    const { liveMatch, career, autoSubUser } = get();
    if (!liveMatch || !career || liveMatch.finished) return undefined;
    const { teams, userTeamId } = career;
    return { liveMatch, teams, userTeamId, autoSubUser };
  };

  return {
    startUserMatch: () => {
      const { career } = get();
      if (!career) return { ok: false, error: 'Nessuna carriera attiva.' };
      return openMatch(prepareUserMatch(career));
    },

    startFriendlyMatch: (friendlyId) => {
      const { career } = get();
      if (!career) return { ok: false, error: 'Nessuna carriera attiva.' };
      return openMatch(prepareFriendlyMatch(career, friendlyId));
    },

    stepLiveMatch: () => {
      const running = getRunningMatch();
      if (!running) return;
      const { liveMatch, teams, userTeamId, autoSubUser } = running;
      set({ liveMatch: { ...playPossession(liveMatch, teams, userTeamId, autoSubUser) } });
    },

    simulateNextQuarter: () => {
      const running = getRunningMatch();
      if (!running) return;
      const { liveMatch, teams, userTeamId, autoSubUser } = running;
      const toast = playQuarter(liveMatch, teams, userTeamId, autoSubUser);
      set({ liveMatch: { ...liveMatch }, toast });
    },

    simulateLiveMatchToEnd: () => {
      const running = getRunningMatch();
      if (!running) return;
      const { liveMatch, teams, userTeamId, autoSubUser } = running;
      playToEnd(liveMatch, teams, userTeamId, autoSubUser);
      set({ liveMatch: { ...liveMatch } });
    },

    userCallTimeout: () => {
      const running = getRunningMatch();
      if (!running) return;
      const { liveMatch, userTeamId } = running;
      set({ liveMatch: { ...callTimeout(liveMatch, getUserSide(liveMatch, userTeamId)) } });
    },

    userApplyTimeoutTactics: (plan) => {
      const running = getRunningMatch();
      if (!running) return;
      const { liveMatch, userTeamId } = running;
      const side = getUserSide(liveMatch, userTeamId);
      set({ liveMatch: { ...applyTimeoutTactics(liveMatch, side, plan) } });
    },

    callLiveSidelinePlay: (playId) => {
      const running = getRunningMatch();
      if (!running) return;
      const { match, toast } = callSidelinePlay(running.liveMatch, running.userTeamId, playId);
      set({ liveMatch: match, toast });
    },

    userSubstitute: (outPlayerId, inPlayerId) => {
      const { liveMatch, career } = get();
      if (!liveMatch || !career) return;
      const side = getUserSide(liveMatch, career.userTeamId);
      set({ liveMatch: { ...substitutePlayer(liveMatch, side, outPlayerId, inPlayerId) } });
    },

    updateLiveClutchSettings: (patch) => {
      const running = getRunningMatch();
      if (!running) return;
      set({ liveMatch: changeClutchSettings(running.liveMatch, running.userTeamId, patch) });
    },

    startNextSeason: async (options) => {
      const { career } = get();
      if (!career) return;
      const { retainFirstTeamIds, retainYouthIds } = options ?? {};
      const transition = advanceCareerToNextSeason(career, {
        userRetainPlayerIds: retainFirstTeamIds && new Set(retainFirstTeamIds),
        userRetainYouthIds: retainYouthIds && new Set(retainYouthIds),
      });
      const { nextCareer } = transition;
      try {
        await saveCareerToSlot(nextCareer);
      } catch (err) {
        console.error('Errore salvataggio nuova stagione:', err);
      }
      set({
        career: nextCareer,
        activeTab: nextCareer.observerMode ? 'calendar' : 'office',
        firingContext: null,
        endOfSeasonContractsModalOpen: false,
        rosterComplianceModalOpen: false,
        seasonRecapModalData: buildSeasonRecap(career, transition),
        toast: `Offseason & Mercato Estivo ${formatSeasonLabel(nextCareer.seasonYear)} avviati!`,
      });
    },

    completeLiveMatchAndAdvance: () => {
      const { liveMatch, career } = get();
      if (!liveMatch || !career || !liveMatch.finished) return;
      const completed = completeUserMatch(career, liveMatch);
      set({
        career: completed.career,
        liveMatch: null,
        screen: 'dashboard',
        activeTab: completed.activeTab,
        ...(completed.toast ? { toast: completed.toast } : {}),
        ...(completed.firingContext
          ? { firingContext: completed.firingContext, fastSimTarget: null }
          : {}),
      });
      if (completed.saveNow) void saveCareerToSlot(completed.career);
    },
  };
}
