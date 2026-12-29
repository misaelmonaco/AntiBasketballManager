import {
  buyoutRivalPlayer,
  exerciseLoanBuyout,
  requestLoan,
} from '../../engine/userMarket/acquisitions';
import {
  cutPlayer,
  exerciseExitClause,
  negotiateFreeAgent,
  renewContract,
  withdrawFreeAgentOffer,
} from '../../engine/userMarket/contracts';
import {
  counterOffer,
  respondToOffer,
  toggleListing,
} from '../../engine/userMarket/incomingOffers';
import { createProposal, MarketAction } from '../../engine/userMarket/marketAction';
import { proposeTrade, respondToTradeProposal } from '../../engine/userMarket/playerTrades';
import { CareerSave } from '../../types';
import { GameStore, StoreGet, StoreSet } from '../storeTypes';

type MarketSliceKeys =
  | 'cutPlayer'
  | 'negotiateFreeAgent'
  | 'withdrawFreeAgentOffer'
  | 'renewPlayerContract'
  | 'buyoutRivalPlayer'
  | 'exerciseSixMonthExitClause'
  | 'requestPlayerLoan'
  | 'exerciseLoanBuyout'
  | 'respondToIncomingOffer'
  | 'counterIncomingOffer'
  | 'togglePlayerTransferList'
  | 'togglePlayerLoanList'
  | 'proposePlayerTrade'
  | 'respondToIncomingTradeProposal';

const NO_CAREER = 'Nessuna carriera attiva.';

/** Collega il mercato allo store: le regole stanno in `src/engine/userMarket/`. */
export function createMarketSlice(
  set: StoreSet,
  get: StoreGet
): Pick<GameStore, MarketSliceKeys> {
  /** Esegue un'azione, salva nello store ciò che è cambiato e restituisce la risposta. */
  const run = <Result>(
    withoutCareer: Result,
    action: (career: CareerSave) => MarketAction<Result>
  ): Result => {
    const current = get().career;
    if (!current) return withoutCareer;
    const { result, career, toast } = action(current);
    if (career || toast) {
      set({ ...(career ? { career } : {}), ...(toast ? { toast } : {}) });
    }
    return result;
  };
  const notOk = { ok: false, message: NO_CAREER };
  const notAccepted = { accepted: false, message: NO_CAREER };

  return {
    cutPlayer: (playerId) => run(notOk, (career) => cutPlayer(career, playerId)),

    negotiateFreeAgent: (playerId, ...terms) =>
      run(notAccepted, (career) =>
        negotiateFreeAgent(career, playerId, createProposal(...terms))
      ),

    withdrawFreeAgentOffer: (playerId) =>
      run(undefined, (career) => withdrawFreeAgentOffer(career, playerId)),

    renewPlayerContract: (playerId, ...terms) =>
      run(notAccepted, (career) => renewContract(career, playerId, createProposal(...terms))),

    buyoutRivalPlayer: (fromTeamId, playerId, ...terms) =>
      run(notAccepted, (career) =>
        buyoutRivalPlayer(career, fromTeamId, playerId, createProposal(...terms))
      ),

    exerciseSixMonthExitClause: (playerId) =>
      run(notOk, (career) => exerciseExitClause(career, playerId)),

    requestPlayerLoan: (fromTeamId, playerId, salarySharePct, buyoutOption) =>
      run(notAccepted, (career) =>
        requestLoan(career, fromTeamId, playerId, salarySharePct, buyoutOption)
      ),

    exerciseLoanBuyout: (playerId) =>
      run(notOk, (career) => exerciseLoanBuyout(career, playerId)),

    respondToIncomingOffer: (offerId, accept) =>
      run(undefined, (career) => respondToOffer(career, offerId, accept)),

    counterIncomingOffer: (offerId, requestedAmount) =>
      run({ status: 'error', message: NO_CAREER }, (career) =>
        counterOffer(career, offerId, requestedAmount)
      ),

    togglePlayerTransferList: (playerId) =>
      run(undefined, (career) => toggleListing(career, playerId, 'transfer')),

    togglePlayerLoanList: (playerId) =>
      run(undefined, (career) => toggleListing(career, playerId, 'loan')),

    proposePlayerTrade: (rivalTeamId, offeredPlayerId, requestedPlayerId, cashAdjustment) =>
      run(notAccepted, (career) =>
        proposeTrade(career, rivalTeamId, offeredPlayerId, requestedPlayerId, cashAdjustment)
      ),

    respondToIncomingTradeProposal: (proposalId, accept) =>
      run(notOk, (career) => respondToTradeProposal(career, proposalId, accept)),
  };
}
