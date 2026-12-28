import {
  ContractClausesInput,
  MinutePriority,
  Player,
  RosterSlot,
} from '../../types';
import {
  daysBetween,
  getRoundDate,
  isTradeWindowOpen,
} from '../../engine/calendarUtils';
import { getBuyoutPrice, MIN_SELLER_ROSTER } from '../../engine/buyoutMarketEngine';
import { createIncomingOfferMessage } from '../../engine/messagesEngine';
import {
  evaluateBuyoutCounterOffer,
  evaluateContractOffer,
  evaluateLoanRequest,
  evaluatePlayerTrade,
  generateOffersForLoanList,
  generateOffersForTransferList,
} from '../../engine/transferEvaluationEngine';
import { computeStandings } from '../../engine/seasonEngine';
import { applyCashExpense, getTeamCash } from '../../engine/facilitiesEngine';
import { appendTeamLedgerEntry } from '../../engine/financialLedgerEngine';
import {
  computeFreeAgentOfferInterest,
  computePendingCapHold,
  createPendingFreeAgentOffer,
} from '../../engine/freeAgencyEngine';
import { applyRosterChangeChemistry } from '../../engine/clubEngine';
import {
  awardManagerExperience,
  createDefaultManagerProfile,
} from '../../engine/managerEngine';
import {
  COACH_XP_SOURCES,
  computeCoachTreeBonuses,
} from '../../engine/managerSkillTree';
import {
  autoBalanceRotationMinutes,
  autoFixRosterLineup,
  calculateBuyout,
  calculateWageBill,
  formatEuro,
  isPlayerForeignForLeague,
} from '../../engine/ratings';
import { archiveCurrentSeasonStint } from '../../engine/careerStatsUtils';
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

export function createMarketSlice(
  set: StoreSet,
  get: StoreGet
): Pick<GameStore, MarketSliceKeys> {
  return {
    cutPlayer: (playerId) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const team = career.teams.find((t) => t.id === career.userTeamId);
      if (!team) return { ok: false, message: 'Squadra non trovata.' };
      if (team.roster.length <= 7) {
        const msg = 'Impossibile tagliare: servono almeno 7 giocatori a roster.';
        set({ toast: msg });
        return { ok: false, message: msg };
      }
      const target = team.roster.find((p) => p.id === playerId);
      if (!target) return { ok: false, message: 'Giocatore non trovato.' };

      if (target.loanedFromTeamId) {
        const msg = `${target.firstName} ${target.lastName} è in prestito da ${
          target.loanedFromTeamName ?? 'un altro club'
        }: non puoi tagliarlo, rientrerà a fine stagione.`;
        set({ toast: msg });
        return { ok: false, message: msg };
      }

      const buyout = calculateBuyout(target);
      const updatedRoster = team.roster.filter((p) => p.id !== playerId);
      const archivedTarget = archiveCurrentSeasonStint(target, {
        id: team.id,
        name: team.name,
        league: team.leagueId ?? 'ITA_LBA',
      });
      const freedPlayer = { ...archivedTarget, rosterSlot: 'bench' as const };

      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const teams = career.teams.map((t) => {
        if (t.id !== team.id) return t;
        const spent = applyCashExpense(t, buyout);
        const updated = {
          ...t,
          cash: spent.cash,
          budget: Math.max(500000, spent.budget),
          financialLedger:
            buyout > 0
              ? appendTeamLedgerEntry(
                  t,
                  {
                    date: ledgerDate,
                    seasonYear: career.seasonYear,
                    category: 'signing_bonus',
                    label: `Buonuscita taglio ${target.lastName}`,
                    amount: -buyout,
                  },
                  spent.cash
                )
              : t.financialLedger,
          roster: updatedRoster,
        };
        return applyRosterChangeChemistry(updated, 'cut', target);
      });

      const newsItem = {
        id: `news_cut_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato' as const,
        title: `${team.shortName}: risolto il contratto con ${target.lastName}`,
        body: `${team.name} ha tagliato ${target.firstName} ${target.lastName} pagando una buonuscita di €${buyout.toLocaleString('it-IT')}.`,
      };

      set({
        career: {
          ...career,
          teams,
          freeAgents: [freedPlayer, ...career.freeAgents],
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: `${target.lastName} tagliato (buonuscita €${buyout.toLocaleString('it-IT')}).`,
      });

      return { ok: true, message: 'Giocatore tagliato con successo.' };
    },

    negotiateFreeAgent: (
      playerId,
      offeredSalary,
      contractYears,
      promisedRole,
      signingBonus = 0,
      sixMonthExitClause = false,
      clauses?: ContractClausesInput
    ) => {
      const contractOption =
        contractYears >= 2 && clauses?.contractOption ? clauses.contractOption : 'none';
      const promotionBonus =
        clauses?.promotionBonus && clauses.promotionBonus > 0
          ? Math.round(clauses.promotionBonus)
          : 0;
      const titleBonus =
        clauses?.titleBonus && clauses.titleBonus > 0
          ? Math.round(clauses.titleBonus)
          : 0;
      const { career } = get();
      if (!career) return { accepted: false, message: 'Nessuna carriera attiva.' };
      const team = career.teams.find((t) => t.id === career.userTeamId);
      const player = career.freeAgents.find((p) => p.id === playerId);
      if (!team || !player) {
        return { accepted: false, message: 'Giocatore o squadra non trovati.' };
      }

      const currentWage = calculateWageBill(team.roster);
      const pendingOffers = career.pendingFreeAgentOffers ?? [];
      const existingPending = pendingOffers.find((o) => o.playerId === playerId);
      const { heldSalary } = computePendingCapHold(pendingOffers, playerId);

      if (currentWage + heldSalary + offeredSalary > team.budget) {
        return {
          accepted: false,
          message:
            heldSalary > 0
              ? `Budget ingaggi insufficiente (hai già €${heldSalary.toLocaleString('it-IT')} impegnati in altre trattative pendenti)!`
              : 'Budget salariale insufficiente per coprire questo ingaggio!',
        };
      }

      const lid = team.leagueId ?? 'ITA_LBA';
      const lTeams = career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === lid);
      const st = computeStandings(
        lTeams,
        career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === lid)
      );
      const rank = Math.max(1, st.findIndex((s) => s.teamId === team.id) + 1);
      const bonuses = computeCoachTreeBonuses(career.managerProfile);

      // OFFSEASON: Free Agency multi-giorno stile NBA 2K (valutazione 2-4 giorni + offerte rivali)
      if (career.phase === 'offseason') {
        if (!existingPending && pendingOffers.length >= 5) {
          return {
            accepted: false,
            message:
              'Puoi avere al massimo 5 trattative Free Agency aperte contemporaneamente. Ritira o attendi l’esito di un’offerta.',
          };
        }

        const currentDate =
          career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound);
        const interest = computeFreeAgentOfferInterest({
          player,
          team,
          offeredSalary,
          contractYears,
          promisedRole,
          signingBonus,
          sixMonthExitClause,
          contractOption,
          promotionBonus,
          titleBonus,
          clubRank: rank,
          totalTeams: lTeams.length,
          coachReputation: career.managerProfile?.reputation ?? 60,
          coachYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
          salaryDiscountPct: bonuses.salaryDiscountPct,
          faPersuasionPct: bonuses.faPersuasionPct,
        });

        if (existingPending) {
          const updatedOffer = {
            ...existingPending,
            offeredSalary,
            contractYears,
            promisedRole,
            signingBonus,
            sixMonthExitClause,
            contractOption,
            promotionBonus: promotionBonus || undefined,
            titleBonus: titleBonus || undefined,
            userInterestScore: interest.score,
            minRequiredScore: interest.minRequiredScore,
            lastUpdateNote: `Offerta aggiornata a €${offeredSalary.toLocaleString('it-IT')}/anno (interesse ${interest.score}%).`,
          };
          const nextPending = pendingOffers.map((o) =>
            o.playerId === playerId ? updatedOffer : o
          );
          set({
            career: {
              ...career,
              pendingFreeAgentOffers: nextPending,
            },
            toast: `Rilancio inviato per ${player.lastName} (interesse ${interest.score}% • ${existingPending.daysRemaining}g alla decisione).`,
          });
          return {
            accepted: true,
            pending: true,
            message: `Offerta aggiornata per ${player.firstName} ${player.lastName} (interesse ${interest.score}%). Deciderà tra ${existingPending.daysRemaining} ${
              existingPending.daysRemaining === 1 ? 'giorno' : 'giorni'
            }.`,
          };
        }

        const newPending = createPendingFreeAgentOffer({
          player,
          userTeam: team,
          allTeams: career.teams,
          currentDate,
          offeredSalary,
          contractYears,
          promisedRole,
          signingBonus,
          sixMonthExitClause,
          contractOption,
          promotionBonus: promotionBonus || undefined,
          titleBonus: titleBonus || undefined,
          interest,
        });

        set({
          career: {
            ...career,
            pendingFreeAgentOffers: [newPending, ...pendingOffers],
          },
          toast: `Offerta inviata a ${player.lastName}: valuterà per ${newPending.daysRemaining} giorni.`,
        });
        return {
          accepted: true,
          pending: true,
          message: `Offerta ufficiale presentata a ${player.firstName} ${player.lastName} (interesse ${interest.score}%). Valuterà tutte le proposte per ${newPending.daysRemaining} giorni.`,
        };
      }

      // STAGIONE IN CORSO: firma immediata per rapidità operativa
      if (currentWage + offeredSalary + signingBonus > team.budget) {
        return {
          accepted: false,
          message: 'Budget insufficiente per coprire stipendio e bonus alla firma!',
        };
      }

      const effectiveOffered = Math.round(
        offeredSalary *
          (1 + (bonuses.salaryDiscountPct + bonuses.faPersuasionPct * 0.4) / 100)
      );
      const evaluation = evaluateContractOffer({
        player,
        team,
        offeredSalary: effectiveOffered,
        contractYears,
        promisedRole,
        signingBonus,
        isRenewal: false,
        clubRank: rank,
        totalTeams: lTeams.length,
        coachReputation: career.managerProfile?.reputation ?? 60,
        coachYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
        sixMonthExitClause,
        contractOption,
        promotionBonus,
        titleBonus,
      });
      if (!evaluation.accepted) {
        return evaluation;
      }

      const activeCount = team.roster.filter((p) => p.rosterSlot !== 'reserve').length;
      const signedPlayer = {
        ...player,
        salary: offeredSalary,
        contractYears,
        sixMonthExitClause: sixMonthExitClause || undefined,
        contractOption: contractOption !== 'none' ? contractOption : undefined,
        promotionBonus: promotionBonus || undefined,
        titleBonus: titleBonus || undefined,
        contractSignedDate:
          career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound),
        promisedRole,
        buyoutClause: Math.round(offeredSalary * contractYears * 0.65),
        rosterSlot: (activeCount < 12 ? 'bench' : 'reserve') as RosterSlot,
        minutePriority: (promisedRole === 'Stella della squadra' ||
        promisedRole === 'Titolare fisso'
          ? 'Alta'
          : promisedRole === 'Sesto uomo'
          ? 'Media'
          : 'Bassa') as MinutePriority,
      };

      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const teams = career.teams.map((t) => {
        if (t.id !== team.id) return t;
        const spent = applyCashExpense(t, signingBonus);
        return applyRosterChangeChemistry(
          {
            ...t,
            cash: spent.cash,
            budget: Math.max(200000, spent.budget),
            financialLedger:
              signingBonus > 0
                ? appendTeamLedgerEntry(
                    t,
                    {
                      date: ledgerDate,
                      seasonYear: career.seasonYear,
                      category: 'signing_bonus',
                      label: `Bonus firma ${player.lastName}`,
                      amount: -signingBonus,
                    },
                    spent.cash
                  )
                : t.financialLedger,
            roster: [...t.roster, signedPlayer],
          },
          'sign',
          signedPlayer
        );
      });
      const freeAgents = career.freeAgents.filter((p) => p.id !== playerId);

      const newsItem = {
        id: `news_sign_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato' as const,
        title: `UFFICIALE: ${team.shortName} firma ${player.firstName} ${player.lastName}`,
        body: `Colpo di mercato per ${team.name}: accordo ${
          contractYears === 1 ? 'annuale' : contractYears === 2 ? 'biennale' : 'triennale'
        } da €${offeredSalary.toLocaleString('it-IT')} (${promisedRole})${
          sixMonthExitClause ? ' con clausola di uscita a 6 mesi' : ''
        }.`,
      };

      set({
        career: {
          ...career,
          teams,
          freeAgents,
          scoutedPlayerIds: Array.from(new Set([...career.scoutedPlayerIds, player.id])),
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: `${player.firstName} ${player.lastName} ha firmato!`,
      });

      return evaluation;
    },

    withdrawFreeAgentOffer: (playerId) => {
      const { career } = get();
      if (!career) return;
      const existing = (career.pendingFreeAgentOffers ?? []).find(
        (o) => o.playerId === playerId
      );
      if (!existing) return;
      set({
        career: {
          ...career,
          pendingFreeAgentOffers: (career.pendingFreeAgentOffers ?? []).filter(
            (o) => o.playerId !== playerId
          ),
        },
        toast: `Offerta per ${existing.playerName} ritirata. Spazio salariale liberato.`,
      });
    },

    renewPlayerContract: (
      playerId,
      offeredSalary,
      contractYears,
      promisedRole,
      signingBonus = 0,
      sixMonthExitClause = false,
      clauses?: ContractClausesInput
    ) => {
      const { career } = get();
      if (!career) return { accepted: false, message: 'Nessuna carriera attiva.' };
      const team = career.teams.find((t) => t.id === career.userTeamId);
      const player = team?.roster.find((p) => p.id === playerId);
      if (!team || !player) return { accepted: false, message: 'Giocatore non trovato.' };

      const contractOption =
        contractYears >= 2 && clauses?.contractOption ? clauses.contractOption : 'none';
      const promotionBonus =
        clauses?.promotionBonus && clauses.promotionBonus > 0
          ? Math.round(clauses.promotionBonus)
          : 0;
      const titleBonus =
        clauses?.titleBonus && clauses.titleBonus > 0
          ? Math.round(clauses.titleBonus)
          : 0;
      const isMidSeasonExtension = career.phase === 'regular';
      if (isMidSeasonExtension && player.extendedSeasonYear === career.seasonYear) {
        return {
          accepted: false,
          message: `${player.lastName} ha già firmato un'estensione in questa stagione.`,
        };
      }

      const otherWages = calculateWageBill(team.roster) - player.salary;
      if (otherWages + offeredSalary + signingBonus > team.budget) {
        return {
          accepted: false,
          message: 'Budget salariale insufficiente per questo rinnovo.',
        };
      }

      const lid = team.leagueId ?? 'ITA_LBA';
      const lTeams = career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === lid);
      const st = computeStandings(
        lTeams,
        career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === lid)
      );
      const rank = Math.max(1, st.findIndex((s) => s.teamId === team.id) + 1);

      const evaluation = evaluateContractOffer({
        player,
        team,
        offeredSalary,
        contractYears,
        promisedRole,
        signingBonus,
        isRenewal: true,
        clubRank: rank,
        totalTeams: lTeams.length,
        coachReputation: career.managerProfile?.reputation ?? 60,
        coachYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
        sixMonthExitClause,
        contractOption,
        promotionBonus,
        titleBonus,
        isMidSeasonExtension,
      });
      if (!evaluation.accepted) {
        return evaluation;
      }

      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const teams = career.teams.map((t) => {
        if (t.id !== team.id) return t;
        const spent = applyCashExpense(t, signingBonus);
        return {
          ...t,
          cash: spent.cash,
          budget: Math.max(200000, spent.budget),
          financialLedger:
            signingBonus > 0
              ? appendTeamLedgerEntry(
                  t,
                  {
                    date: ledgerDate,
                    seasonYear: career.seasonYear,
                    category: 'signing_bonus',
                    label: `Bonus rinnovo ${player.lastName}`,
                    amount: -signingBonus,
                  },
                  spent.cash
                )
              : t.financialLedger,
          roster: t.roster.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  salary: offeredSalary,
                  contractYears,
                  sixMonthExitClause: sixMonthExitClause || undefined,
                  contractOption:
                    contractOption !== 'none' ? contractOption : undefined,
                  promotionBonus: promotionBonus || undefined,
                  titleBonus: titleBonus || undefined,
                  extendedSeasonYear: isMidSeasonExtension
                    ? career.seasonYear
                    : p.extendedSeasonYear,
                  contractSignedDate:
                    career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound),
                  promisedRole,
                  buyoutClause: Math.round(offeredSalary * contractYears * 0.65),
                  morale: Math.min(100, (p.morale ?? 78) + 6),
                }
              : p
          ),
        };
      });

      set({
        career: { ...career, teams },
        toast: isMidSeasonExtension
          ? `Estensione contrattuale firmata con ${player.lastName}!`
          : `Contratto di ${player.lastName} rinnovato!`,
      });

      return evaluation;
    },

    buyoutRivalPlayer: (
      fromTeamId,
      playerId,
      offeredSalary,
      contractYears,
      promisedRole,
      signingBonus = 0,
      sixMonthExitClause = false,
      clauses?: ContractClausesInput
    ) => {
      const { career } = get();
      if (!career) return { accepted: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (
        !isTradeWindowOpen(
          career.phase,
          career.currentDate,
          career.seasonYear,
          userTeam?.leagueId
        )
      ) {
        return {
          accepted: false,
          message:
            'Finestra trasferimenti chiusa (dopo la Trade Deadline del 15 Febbraio). Riaprirà in Offseason.',
        };
      }
      const contractOption =
        contractYears >= 2 && clauses?.contractOption ? clauses.contractOption : 'none';
      const promotionBonus =
        clauses?.promotionBonus && clauses.promotionBonus > 0
          ? Math.round(clauses.promotionBonus)
          : 0;
      const titleBonus =
        clauses?.titleBonus && clauses.titleBonus > 0
          ? Math.round(clauses.titleBonus)
          : 0;
      const rivalTeam = career.teams.find((t) => t.id === fromTeamId);
      const fromFirstTeam = rivalTeam?.roster.find((p) => p.id === playerId);
      const fromYouthTeam = !fromFirstTeam
        ? (rivalTeam?.youthRoster ?? []).find((p) => p.id === playerId)
        : undefined;
      const player = fromFirstTeam ?? fromYouthTeam;
      if (!userTeam || !rivalTeam || !player) {
        return { accepted: false, message: 'Giocatore o squadra non trovati.' };
      }
      if (!fromYouthTeam && rivalTeam.roster.length <= MIN_SELLER_ROSTER) {
        return {
          accepted: false,
          message: `${rivalTeam.shortName} non ha abbastanza giocatori per liberare ${player.lastName}.`,
        };
      }

      const bonuses = computeCoachTreeBonuses(career.managerProfile);
      const buyout = getBuyoutPrice(player, bonuses.buyoutDiscountPct);
      const currentWage = calculateWageBill(userTeam.roster);
      const remainingWageCap = userTeam.budget - (currentWage + offeredSalary);
      const totalFundsForOneOff = getTeamCash(userTeam) + Math.max(0, remainingWageCap);
      if (remainingWageCap < 0 || totalFundsForOneOff < buyout + signingBonus) {
        return {
          accepted: false,
          message: `Fondi insufficienti per coprire sia il buyout (€${buyout.toLocaleString(
            'it-IT'
          )}) che stipendio/bonus.`,
        };
      }

      const lid = userTeam.leagueId ?? 'ITA_LBA';
      const lTeams = career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === lid);
      const st = computeStandings(
        lTeams,
        career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === lid)
      );
      const rank = Math.max(1, st.findIndex((s) => s.teamId === userTeam.id) + 1);

      const evaluation = evaluateContractOffer({
        player,
        team: userTeam,
        offeredSalary,
        contractYears,
        promisedRole,
        signingBonus,
        isRenewal: false,
        clubRank: rank,
        totalTeams: lTeams.length,
        coachReputation: career.managerProfile?.reputation ?? 60,
        coachYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
        sixMonthExitClause,
        contractOption,
        promotionBonus,
        titleBonus,
      });
      if (!evaluation.accepted) {
        return evaluation;
      }

      const activeCount = userTeam.roster.filter((p) => p.rosterSlot !== 'reserve').length;
      const archivedRivalPlayer = archiveCurrentSeasonStint(player, {
        id: rivalTeam.id,
        name: rivalTeam.name,
        league: rivalTeam.leagueId ?? 'ITA_LBA',
      });
      const transferredPlayer = {
        ...archivedRivalPlayer,
        salary: offeredSalary,
        contractYears,
        sixMonthExitClause: sixMonthExitClause || undefined,
        contractOption: contractOption !== 'none' ? contractOption : undefined,
        promotionBonus: promotionBonus || undefined,
        titleBonus: titleBonus || undefined,
        contractSignedDate:
          career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound),
        promisedRole,
        buyoutClause: Math.round(offeredSalary * contractYears * 0.65),
        rosterSlot: (activeCount < 12 ? 'bench' : 'reserve') as RosterSlot,
      };

      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const teams = career.teams.map((t) => {
        if (t.id === userTeam.id) {
          const spent = applyCashExpense(t, buyout + signingBonus);
          return applyRosterChangeChemistry(
            {
              ...t,
              cash: spent.cash,
              budget: spent.budget,
              financialLedger:
                buyout + signingBonus > 0
                  ? appendTeamLedgerEntry(
                      t,
                      {
                        date: ledgerDate,
                        seasonYear: career.seasonYear,
                        category: 'buyout_out',
                        label: `Buyout ${player.lastName} (${rivalTeam.shortName})`,
                        amount: -(buyout + signingBonus),
                      },
                      spent.cash
                    )
                  : t.financialLedger,
              roster: [...t.roster, transferredPlayer],
            },
            'sign',
            transferredPlayer
          );
        }
        if (t.id === rivalTeam.id) {
          return {
            ...t,
            cash: getTeamCash(t) + buyout,
            roster: fromYouthTeam
              ? t.roster
              : t.roster.filter((p) => p.id !== playerId),
            youthRoster: fromYouthTeam
              ? (t.youthRoster ?? []).filter((p) => p.id !== playerId)
              : t.youthRoster,
          };
        }
        return t;
      });

      const newsItem = {
        id: `news_buyout_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato' as const,
        title: `CLAMOROSO BUYOUT: ${userTeam.shortName} strappa ${player.lastName} a ${rivalTeam.shortName}`,
        body: `${userTeam.name} ha versato la clausola da €${buyout.toLocaleString(
          'it-IT'
        )} assicurandosi ${player.firstName} ${player.lastName}.`,
      };

      set({
        career: {
          ...career,
          teams,
          scoutedPlayerIds: Array.from(new Set([...career.scoutedPlayerIds, player.id])),
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: `Buyout completato! ${player.lastName} è un nuovo giocatore di ${userTeam.shortName}!`,
      });

      return evaluation;
    },

    exerciseSixMonthExitClause: (playerId) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const team = career.teams.find((t) => t.id === career.userTeamId);
      const player = team?.roster.find((p) => p.id === playerId);
      if (!team || !player) return { ok: false, message: 'Giocatore non trovato.' };
      if (!player.sixMonthExitClause) {
        return { ok: false, message: 'Questo contratto non prevede la clausola di uscita a 6 mesi.' };
      }
      if (team.roster.length <= 7) {
        return { ok: false, message: 'Roster minimo di 7 giocatori: impossibile esercitare l’uscita ora.' };
      }

      const currentDate =
        career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound);
      const elapsedDays = player.contractSignedDate
        ? daysBetween(player.contractSignedDate, currentDate)
        : career.currentRound >= 15
        ? 180
        : 0;
      if (elapsedDays < 180) {
        const remaining = 180 - elapsedDays;
        return {
          ok: false,
          message: `Clausola di uscita esercitabile tra ${remaining} giorni (al compimento dei 6 mesi).`,
        };
      }

      const archivedExitPlayer = archiveCurrentSeasonStint(player, {
        id: team.id,
        name: team.name,
        league: team.leagueId ?? 'ITA_LBA',
      });
      const released: Player = {
        ...archivedExitPlayer,
        sixMonthExitClause: undefined,
        contractSignedDate: undefined,
        rosterSlot: 'reserve',
        targetMinutes: 0,
        benchOrder: undefined,
      };
      const teams = career.teams.map((t) =>
        t.id === team.id
          ? { ...t, roster: t.roster.filter((p) => p.id !== playerId) }
          : t
      );
      const newsItem = {
        id: `news_exit6m_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato' as const,
        title: `USCITA 6 MESI: ${player.firstName} ${player.lastName} lascia ${team.shortName}`,
        body: `Esercitata la clausola di uscita semestrale gratuita per ${player.firstName} ${player.lastName}, ora Free Agent.`,
      };
      set({
        career: {
          ...career,
          teams,
          freeAgents: [released, ...career.freeAgents],
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: `Clausola uscita 6 mesi esercitata: ${player.lastName} liberato a costo zero.`,
      });
      return { ok: true, message: `${player.lastName} liberato tramite clausola di uscita a 6 mesi.` };
    },

    requestPlayerLoan: (fromTeamId, playerId, salarySharePct, buyoutOption) => {
      const { career } = get();
      if (!career) return { accepted: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (
        !isTradeWindowOpen(
          career.phase,
          career.currentDate,
          career.seasonYear,
          userTeam?.leagueId
        )
      ) {
        return {
          accepted: false,
          message:
            'Finestra prestiti chiusa dopo la Trade Deadline (15 Febbraio). Riaprirà in Offseason.',
        };
      }
      const rivalTeam = career.teams.find((t) => t.id === fromTeamId);
      const player = rivalTeam?.roster.find((p) => p.id === playerId);
      if (!userTeam || !rivalTeam || !player) {
        return { accepted: false, message: 'Giocatore o squadra non trovati.' };
      }

      const evaluation = evaluateLoanRequest({
        player,
        fromTeam: rivalTeam,
        toTeam: userTeam,
        salarySharePct,
      });
      if (!evaluation.accepted) {
        return evaluation;
      }

      const activeCount = userTeam.roster.filter((p) => p.rosterSlot !== 'reserve').length;
      const archivedLoanPlayer = archiveCurrentSeasonStint(player, {
        id: rivalTeam.id,
        name: rivalTeam.name,
        league: rivalTeam.leagueId ?? 'ITA_LBA',
      });
      const loanedPlayer: Player = {
        ...archivedLoanPlayer,
        loanedFromTeamId: rivalTeam.id,
        loanedFromTeamName: rivalTeam.name,
        loanOriginalSalary: player.salary,
        loanBuyoutOption: buyoutOption && buyoutOption > 0 ? buyoutOption : undefined,
        salary: evaluation.loanSalary,
        contractYears: 1,
        morale: Math.max(75, player.morale + 10),
        rosterSlot: (activeCount < 12 ? 'bench' : 'reserve') as RosterSlot,
      };

      const teams = career.teams.map((t) => {
        if (t.id === userTeam.id) {
          return applyRosterChangeChemistry(
            { ...t, roster: [...t.roster, loanedPlayer] },
            'sign',
            loanedPlayer
          );
        }
        if (t.id === rivalTeam.id) {
          return {
            ...t,
            roster: t.roster.filter((p) => p.id !== playerId),
          };
        }
        return t;
      });

      const newsItem = {
        id: `news_loan_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato' as const,
        title: `PRESTITO: ${player.lastName} arriva a ${userTeam.shortName}`,
        body: `${userTeam.name} ha ottenuto ${player.firstName} ${
          player.lastName
        } in prestito fino a fine stagione da ${
          rivalTeam.name
        } (quota ingaggio €${evaluation.loanSalary.toLocaleString('it-IT')}).`,
      };

      set({
        career: {
          ...career,
          teams,
          scoutedPlayerIds: Array.from(new Set([...career.scoutedPlayerIds, player.id])),
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: `Prestito completato! ${player.lastName} si unisce a ${userTeam.shortName}.`,
      });

      return evaluation;
    },

    exerciseLoanBuyout: (playerId) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const target = userTeam?.roster.find((p) => p.id === playerId);
      if (!userTeam || !target || !target.loanedFromTeamId || !target.loanBuyoutOption) {
        return { ok: false, message: 'Diritto di riscatto non disponibile per questo giocatore.' };
      }

      const bonuses = computeCoachTreeBonuses(career.managerProfile);
      const optionCost = Math.round(
        target.loanBuyoutOption * (1 - bonuses.buyoutDiscountPct / 100)
      );
      const freeCap = userTeam.budget - calculateWageBill(userTeam.roster);
      if (freeCap < optionCost) {
        const msg = `Budget insufficiente per riscattare ${target.lastName} (€${optionCost.toLocaleString(
          'it-IT'
        )}).`;
        set({ toast: msg });
        return { ok: false, message: msg };
      }

      const parentId = target.loanedFromTeamId;
      const parentName = target.loanedFromTeamName ?? 'club proprietario';
      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const teams = career.teams.map((t) => {
        if (t.id === userTeam.id) {
          const spent = applyCashExpense(t, optionCost);
          return {
            ...t,
            cash: spent.cash,
            budget: Math.max(0, spent.budget),
            financialLedger: appendTeamLedgerEntry(
              t,
              {
                date: ledgerDate,
                seasonYear: career.seasonYear,
                category: 'buyout_out',
                label: `Riscatto prestito ${target.lastName}`,
                amount: -optionCost,
              },
              spent.cash
            ),
            roster: t.roster.map((p) =>
              p.id === playerId
                ? {
                    ...p,
                    loanedFromTeamId: undefined,
                    loanedFromTeamName: undefined,
                    loanOriginalSalary: undefined,
                    loanBuyoutOption: undefined,
                    contractYears: 2 as const,
                    morale: Math.min(100, p.morale + 10),
                  }
                : p
            ),
          };
        }
        if (t.id === parentId) {
          return { ...t, cash: getTeamCash(t) + optionCost };
        }
        return t;
      });

      const newsItem = {
        id: `news_riscatto_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato' as const,
        title: `RISCATTO: ${target.firstName} ${target.lastName} resta a ${userTeam.shortName}`,
        body: `${userTeam.name} esercita il diritto di riscatto (€${optionCost.toLocaleString(
          'it-IT'
        )}) verso ${parentName}.`,
      };

      set({
        career: {
          ...career,
          teams,
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: `${target.lastName} riscattato a titolo definitivo!`,
      });
      return { ok: true, message: `${target.lastName} riscattato a titolo definitivo!` };
    },

    respondToIncomingOffer: (offerId, accept) => {
      const { career } = get();
      if (!career) return;
      const offer = career.incomingOffers.find((o) => o.id === offerId);
      if (!offer) return;

      const remainingOffers = career.incomingOffers.filter((o) => o.id !== offerId);
      if (!accept) {
        const updatedTeamsOnReject = offer.reason
          ? career.teams.map((t) =>
              t.id !== career.userTeamId
                ? t
                : {
                    ...t,
                    roster: t.roster.map((p) =>
                      p.id === offer.playerId
                        ? { ...p, morale: Math.max(25, p.morale - 6) }
                        : p
                    ),
                  }
            )
          : career.teams;
        set({
          career: {
            ...career,
            teams: updatedTeamsOnReject,
            incomingOffers: remainingOffers,
          },
          toast: `Offerta di ${offer.fromTeamName} rifiutata.${
            offer.reason ? ` ${offer.playerName} è deluso dal mancato trasferimento.` : ''
          }`,
        });
        return;
      }

      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const targetPlayer = userTeam?.roster.find((p) => p.id === offer.playerId);
      if (!userTeam || !targetPlayer || userTeam.roster.length <= 7) {
        set({
          career: { ...career, incomingOffers: remainingOffers },
          toast: 'Impossibile completare l’operazione (roster minimo 7 giocatori).',
        });
        return;
      }

      if (targetPlayer.loanedFromTeamId) {
        set({
          career: { ...career, incomingOffers: remainingOffers },
          toast: `${offer.playerName} è già in prestito da ${
            targetPlayer.loanedFromTeamName ?? 'un altro club'
          } e non può essere ceduto.`,
        });
        return;
      }

      const archivedOutgoingPlayer = archiveCurrentSeasonStint(targetPlayer, {
        id: userTeam.id,
        name: userTeam.name,
        league: userTeam.leagueId ?? 'ITA_LBA',
      });

      if (offer.offerType === 'loan') {
        const sharePct = offer.loanSalarySharePct ?? 75;
        const loanedSalary = Math.round(targetPlayer.salary * (sharePct / 100));
        const teams = career.teams.map((t) => {
          if (t.id === userTeam.id) {
            return {
              ...t,
              roster: t.roster.filter((p) => p.id !== targetPlayer.id),
            };
          }
          if (t.id === offer.fromTeamId) {
            return {
              ...t,
              roster: [
                ...t.roster,
                {
                  ...archivedOutgoingPlayer,
                  onTransferList: false,
                  onLoanList: false,
                  loanedFromTeamId: userTeam.id,
                  loanedFromTeamName: userTeam.name,
                  loanOriginalSalary: targetPlayer.salary,
                  loanBuyoutOption: offer.loanBuyoutOption,
                  salary: loanedSalary,
                  morale: Math.max(75, targetPlayer.morale + 14),
                  rosterSlot: 'bench' as RosterSlot,
                },
              ],
            };
          }
          return t;
        });

        const newsItem = {
          id: `news_loan_out_${Date.now()}`,
          round: career.currentRound,
          category: 'Mercato' as const,
          title: `PRESTITO IN USCITA: ${offer.playerName} a ${offer.fromTeamName}`,
          body: `${userTeam.name} cede in prestito stagionale ${offer.playerName} a ${offer.fromTeamName} (copertura ingaggio ${sharePct}%).`,
        };

        set({
          career: {
            ...career,
            teams,
            incomingOffers: remainingOffers.filter((o) => o.playerId !== targetPlayer.id),
            news: [newsItem, ...career.news].slice(0, 40),
          },
          toast: `${offer.playerName} ceduto in prestito a ${offer.fromTeamName}!`,
        });
        return;
      }

      const bonuses = computeCoachTreeBonuses(career.managerProfile);
      const finalBuyout = Math.round(
        offer.buyoutAmount * (1 + bonuses.sellPriceBonusPct / 100)
      );

      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const teams = career.teams.map((t) => {
        if (t.id === userTeam.id) {
          const nextCash = getTeamCash(t) + finalBuyout;
          return applyRosterChangeChemistry(
            {
              ...t,
              cash: nextCash,
              financialLedger: appendTeamLedgerEntry(
                t,
                {
                  date: ledgerDate,
                  seasonYear: career.seasonYear,
                  category: 'buyout_in',
                  label: `Cessione ${offer.playerName} (${offer.fromTeamName})`,
                  amount: finalBuyout,
                },
                nextCash
              ),
              roster: t.roster.filter((p) => p.id !== targetPlayer.id),
            },
            'cut',
            targetPlayer
          );
        }
        if (t.id === offer.fromTeamId) {
          const spent = applyCashExpense(t, offer.buyoutAmount);
          return {
            ...t,
            cash: spent.cash,
            budget: Math.max(500000, spent.budget),
            roster: [
              ...t.roster,
              {
                ...archivedOutgoingPlayer,
                onTransferList: false,
                morale: Math.max(72, targetPlayer.morale + 18),
                rosterSlot: 'bench' as RosterSlot,
              },
            ],
          };
        }
        return t;
      });

      const newsItem = {
        id: `news_sell_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato' as const,
        title: `CESSIONE: ${offer.playerName} passa a ${offer.fromTeamName}`,
        body: `${userTeam.name} incassa €${finalBuyout.toLocaleString(
          'it-IT'
        )} dal buyout pagato da ${offer.fromTeamName}.`,
      };

      const xpRes = awardManagerExperience({
        profile:
          career.managerProfile ?? createDefaultManagerProfile(career.managerName),
        xpGain: COACH_XP_SOURCES.marketCapitalGain,
      });

      set({
        career: {
          ...career,
          managerProfile: xpRes.profile,
          teams,
          incomingOffers: remainingOffers.filter((o) => o.playerId !== targetPlayer.id),
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: `${offer.playerName} ceduto! Incassati €${finalBuyout.toLocaleString(
          'it-IT'
        )} (+${COACH_XP_SOURCES.marketCapitalGain} XP Coach).`,
      });
    },

    counterIncomingOffer: (offerId, requestedAmount) => {
      const { career } = get();
      if (!career) {
        return { status: 'error', message: 'Nessuna carriera attiva.' };
      }
      const offer = career.incomingOffers.find((o) => o.id === offerId);
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const buyerTeam = offer
        ? career.teams.find((t) => t.id === offer.fromTeamId)
        : undefined;
      const targetPlayer =
        userTeam && offer
          ? userTeam.roster.find((p) => p.id === offer.playerId)
          : undefined;

      if (!offer || !userTeam || !buyerTeam || !targetPlayer) {
        return { status: 'error', message: 'Offerta o giocatore non più disponibile.' };
      }

      if (offer.offerType === 'loan') {
        return {
          status: 'error',
          message: 'Le proposte di prestito non prevedono contrattazione di buyout.',
        };
      }

      if (offer.isFinalOffer) {
        return {
          status: 'error',
          message: `${offer.fromTeamName} ha già presentato la sua offerta definitiva.`,
        };
      }

      const cleanRequested = Math.round(requestedAmount / 5000) * 5000;
      if (!Number.isFinite(cleanRequested) || cleanRequested <= offer.buyoutAmount) {
        return {
          status: 'error',
          message: "Inserisci una controproposta superiore all'offerta attuale.",
        };
      }

      const res = evaluateBuyoutCounterOffer({
        offer,
        requestedAmount: cleanRequested,
        buyerTeam,
        player: targetPlayer,
      });

      if (res.status === 'withdrawn') {
        const remainingOffers = career.incomingOffers.filter((o) => o.id !== offerId);
        const updatedTeamsOnWithdraw = offer.reason
          ? career.teams.map((t) =>
              t.id !== career.userTeamId
                ? t
                : {
                    ...t,
                    roster: t.roster.map((p) =>
                      p.id === offer.playerId
                        ? { ...p, morale: Math.max(25, p.morale - 4) }
                        : p
                    ),
                  }
            )
          : career.teams;

        set({
          career: {
            ...career,
            teams: updatedTeamsOnWithdraw,
            incomingOffers: remainingOffers,
          },
          toast: res.message,
        });

        return {
          status: res.status,
          message: res.message,
        };
      }

      const nextOffers = career.incomingOffers.map((o) =>
        o.id !== offerId
          ? o
          : {
              ...o,
              initialBuyoutAmount: o.initialBuyoutAmount ?? o.buyoutAmount,
              buyoutAmount: res.newOfferAmount ?? o.buyoutAmount,
              maxWillingAmount: res.maxWillingAmount,
              negotiationRounds: res.nextRounds,
              lastClubResponse: res.message,
              isFinalOffer: res.isFinalOffer,
            }
      );

      set({
        career: {
          ...career,
          incomingOffers: nextOffers,
        },
        toast: res.message,
      });

      return {
        status: res.status,
        newOfferAmount: res.newOfferAmount,
        message: res.message,
      };
    },

    togglePlayerTransferList: (playerId) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const target = userTeam?.roster.find((p) => p.id === playerId);
      if (!userTeam || !target) return;

      if (target.loanedFromTeamId) {
        set({
          toast: 'Non puoi mettere sul mercato un giocatore attualmente in prestito.',
        });
        return;
      }

      const nextListed = !target.onTransferList;
      const updatedTeams = career.teams.map((t) =>
        t.id !== career.userTeamId
          ? t
          : {
              ...t,
              roster: t.roster.map((p) =>
                p.id === playerId ? { ...p, onTransferList: nextListed } : p
              ),
            }
      );

      let nextOffers = career.incomingOffers;
      let nextNews = career.news;
      let nextMessages = career.messages ?? [];

      if (nextListed) {
        const updatedUserTeam = updatedTeams.find((t) => t.id === career.userTeamId)!;
        const newOffers = generateOffersForTransferList(
          updatedTeams,
          updatedUserTeam,
          career.currentRound,
          career.incomingOffers,
          2
        );
        if (newOffers.length > 0) {
          nextOffers = [...newOffers, ...career.incomingOffers].slice(0, 10);
          const dateStr =
            career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound);
          const offerNews = newOffers.map((off) => ({
            id: `news_tl_${off.id}`,
            round: career.currentRound,
            category: 'Mercato' as const,
            title: `OFFERTA DI MERCATO: ${off.fromTeamName} su ${off.playerName}`,
            body: `${off.fromTeamName} ha risposto alla lista trasferimenti offrendo ${off.buyoutAmount.toLocaleString(
              'it-IT'
            )} € per ${off.playerName}.`,
          }));
          const offerMsgs = newOffers.map((off) =>
            createIncomingOfferMessage({
              offer: off,
              date: dateStr,
              round: career.currentRound,
            })
          );
          nextNews = [...offerNews, ...nextNews].slice(0, 40);
          nextMessages = [...offerMsgs, ...nextMessages].slice(0, 60);
        }
      }

      set({
        career: {
          ...career,
          teams: updatedTeams,
          incomingOffers: nextOffers,
          news: nextNews,
          messages: nextMessages,
        },
        toast: nextListed
          ? `${target.lastName} messo sul mercato${
              nextOffers.length > career.incomingOffers.length
                ? ` (${nextOffers.length - career.incomingOffers.length} nuove offerte ricevute!)`
                : '.'
            }`
          : `${target.lastName} rimosso dalla lista trasferimenti.`,
      });
    },

    togglePlayerLoanList: (playerId) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const target = userTeam?.roster.find((p) => p.id === playerId);
      if (!userTeam || !target) return;

      if (target.loanedFromTeamId) {
        set({
          toast: 'Giocatore già in prestito da un altro club.',
        });
        return;
      }

      const nextLoanListed = !target.onLoanList;
      const updatedTeams = career.teams.map((t) =>
        t.id !== career.userTeamId
          ? t
          : {
              ...t,
              roster: t.roster.map((p) =>
                p.id === playerId ? { ...p, onLoanList: nextLoanListed } : p
              ),
            }
      );

      let nextOffers = career.incomingOffers;
      let nextNews = career.news;
      let nextMessages = career.messages ?? [];

      if (nextLoanListed) {
        const updatedUserTeam = updatedTeams.find((t) => t.id === career.userTeamId)!;
        const newOffers = generateOffersForLoanList(
          updatedTeams,
          updatedUserTeam,
          career.currentRound,
          career.incomingOffers,
          2
        );
        if (newOffers.length > 0) {
          nextOffers = [...newOffers, ...career.incomingOffers].slice(0, 10);
          const dateStr =
            career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound);
          const offerNews = newOffers.map((off) => ({
            id: `news_ll_${off.id}`,
            round: career.currentRound,
            category: 'Mercato' as const,
            title: `RICHIESTA PRESTITO: ${off.fromTeamName} su ${off.playerName}`,
            body: `${off.fromTeamName} ha chiesto ${off.playerName} in prestito (copertura ingaggio ${
              off.loanSalarySharePct ?? 75
            }%).`,
          }));
          const offerMsgs = newOffers.map((off) =>
            createIncomingOfferMessage({
              offer: off,
              date: dateStr,
              round: career.currentRound,
            })
          );
          nextNews = [...offerNews, ...nextNews].slice(0, 40);
          nextMessages = [...offerMsgs, ...nextMessages].slice(0, 60);
        }
      }

      set({
        career: {
          ...career,
          teams: updatedTeams,
          incomingOffers: nextOffers,
          news: nextNews,
          messages: nextMessages,
        },
        toast: nextLoanListed
          ? `${target.lastName} inserito in Lista Prestiti${
              nextOffers.length > career.incomingOffers.length
                ? ` (${nextOffers.length - career.incomingOffers.length} nuove proposte di prestito!)`
                : '.'
            }`
          : `${target.lastName} rimosso dalla Lista Prestiti.`,
      });
    },

    proposePlayerTrade: (
      rivalTeamId,
      offeredPlayerId,
      requestedPlayerId,
      cashAdjustment
    ) => {
      const { career } = get();
      if (!career) return { accepted: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (
        !isTradeWindowOpen(
          career.phase,
          career.currentDate,
          career.seasonYear,
          userTeam?.leagueId
        )
      ) {
        return {
          accepted: false,
          message:
            'Mercato scambi chiuso dopo la Trade Deadline (15 Febbraio). Riaprirà in Offseason.',
        };
      }
      const rivalTeam = career.teams.find((t) => t.id === rivalTeamId);
      const offered = userTeam?.roster.find((p) => p.id === offeredPlayerId);
      const requested = rivalTeam?.roster.find((p) => p.id === requestedPlayerId);
      if (!userTeam || !rivalTeam || !offered || !requested) {
        return { accepted: false, message: 'Giocatori o squadre non trovati.' };
      }

      const evaluation = evaluatePlayerTrade({
        userTeam,
        rivalTeam,
        offeredPlayer: offered,
        requestedPlayer: requested,
        cashAdjustment,
      });
      if (!evaluation.accepted) {
        return evaluation;
      }

      const archivedOffered = archiveCurrentSeasonStint(offered, {
        id: userTeam.id,
        name: userTeam.name,
        league: userTeam.leagueId ?? 'ITA_LBA',
      });
      const archivedRequested = archiveCurrentSeasonStint(requested, {
        id: rivalTeam.id,
        name: rivalTeam.name,
        league: rivalTeam.leagueId ?? 'ITA_LBA',
      });

      const teams = career.teams.map((t) => {
        if (t.id === userTeam.id) {
          const nextRoster = [
            ...t.roster.filter((p) => p.id !== offered.id),
            {
              ...archivedRequested,
              onTransferList: false,
              rosterSlot: offered.rosterSlot,
            },
          ];
          const spent = cashAdjustment > 0 ? applyCashExpense(t, cashAdjustment) : null;
          return {
            ...t,
            cash: spent ? spent.cash : getTeamCash(t) + Math.abs(cashAdjustment),
            budget: spent ? Math.max(500000, spent.budget) : t.budget,
            roster: nextRoster,
          };
        }
        if (t.id === rivalTeam.id) {
          const nextRoster = [
            ...t.roster.filter((p) => p.id !== requested.id),
            {
              ...archivedOffered,
              onTransferList: false,
              rosterSlot: requested.rosterSlot,
            },
          ];
          const spent = cashAdjustment < 0 ? applyCashExpense(t, Math.abs(cashAdjustment)) : null;
          return {
            ...t,
            cash: spent ? spent.cash : getTeamCash(t) + Math.max(0, cashAdjustment),
            budget: spent ? Math.max(500000, spent.budget) : t.budget,
            roster: nextRoster,
          };
        }
        return t;
      });

      const newsItem = {
        id: `news_trade_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato' as const,
        title: `SCAMBIO UFFICIALE: ${userTeam.shortName} ↔ ${rivalTeam.shortName}`,
        body: `${userTeam.name} acquisisce ${requested.firstName} ${
          requested.lastName
        } cedendo ${offered.firstName} ${offered.lastName}${
          cashAdjustment !== 0
            ? ` con conguaglio di €${Math.abs(cashAdjustment).toLocaleString('it-IT')}`
            : ''
        }.`,
      };

      set({
        career: {
          ...career,
          teams,
          scoutedPlayerIds: Array.from(
            new Set([...career.scoutedPlayerIds, requested.id])
          ),
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: `Scambio completato! ${requested.lastName} è arrivato a ${userTeam.shortName}.`,
      });

      return evaluation;
    },

    respondToIncomingTradeProposal: (proposalId, accept) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const proposal = (career.incomingTradeProposals ?? []).find(
        (p) => p.id === proposalId
      );
      if (!proposal) {
        return { ok: false, message: 'Proposta di scambio non trovata o già scaduta.' };
      }

      const remaining = (career.incomingTradeProposals ?? []).filter(
        (p) => p.id !== proposalId
      );

      if (!accept) {
        set({
          career: { ...career, incomingTradeProposals: remaining },
          toast: `Proposta di scambio con ${proposal.fromTeamShort} rifiutata.`,
        });
        return { ok: true, message: 'Proposta rifiutata.' };
      }

      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const rivalTeam = career.teams.find((t) => t.id === proposal.fromTeamId);
      const offeredByRival = rivalTeam?.roster.find(
        (p) => p.id === proposal.offeredPlayerId
      );
      const requestedFromUser = userTeam?.roster.find(
        (p) => p.id === proposal.requestedPlayerId
      );
      if (!userTeam || !rivalTeam || !offeredByRival || !requestedFromUser) {
        set({
          career: { ...career, incomingTradeProposals: remaining },
          toast: 'Uno dei giocatori coinvolti nello scambio non è più disponibile.',
        });
        return { ok: false, message: 'Giocatori non più disponibili.' };
      }

      const nextUserWages =
        calculateWageBill(userTeam.roster) -
        requestedFromUser.salary +
        offeredByRival.salary;
      if (nextUserWages > userTeam.budget) {
        const msg = 'Budget salariale insufficiente per assorbire questo scambio.';
        set({ toast: msg });
        return { ok: false, message: msg };
      }
      if (
        proposal.cashAdjustment < 0 &&
        getTeamCash(userTeam) < Math.abs(proposal.cashAdjustment)
      ) {
        const msg = 'Cassa insufficiente per coprire il conguaglio richiesto.';
        set({ toast: msg });
        return { ok: false, message: msg };
      }

      const userLeagueId = userTeam.leagueId ?? 'ITA_LBA';
      const rivalLeagueId = rivalTeam.leagueId ?? 'ITA_LBA';
      const archivedOut = archiveCurrentSeasonStint(requestedFromUser, {
        id: userTeam.id,
        name: userTeam.name,
        league: userLeagueId,
      });
      const archivedIn = archiveCurrentSeasonStint(offeredByRival, {
        id: rivalTeam.id,
        name: rivalTeam.name,
        league: rivalLeagueId,
      });

      const teams = career.teams.map((t) => {
        if (t.id === userTeam.id) {
          const nextRoster = autoBalanceRotationMinutes(
            autoFixRosterLineup(
              [
                ...t.roster.filter((p) => p.id !== requestedFromUser.id),
                {
                  ...archivedIn,
                  onTransferList: false,
                  rosterSlot: requestedFromUser.rosterSlot,
                },
              ],
              userLeagueId,
              t.lbaRosterFormat ?? '6+6'
            )
          );
          const nextCash =
            proposal.cashAdjustment >= 0
              ? getTeamCash(t) + proposal.cashAdjustment
              : applyCashExpense(t, Math.abs(proposal.cashAdjustment)).cash;
          return applyRosterChangeChemistry(
            { ...t, cash: nextCash, roster: nextRoster },
            'sign',
            archivedIn
          );
        }
        if (t.id === rivalTeam.id) {
          const nextRoster = autoBalanceRotationMinutes(
            autoFixRosterLineup(
              [
                ...t.roster.filter((p) => p.id !== offeredByRival.id),
                {
                  ...archivedOut,
                  onTransferList: false,
                  rosterSlot: offeredByRival.rosterSlot,
                },
              ],
              rivalLeagueId,
              t.lbaRosterFormat ?? '6+6'
            )
          );
          const nextCash =
            proposal.cashAdjustment <= 0
              ? getTeamCash(t) + Math.abs(proposal.cashAdjustment)
              : Math.max(0, getTeamCash(t) - proposal.cashAdjustment);
          return { ...t, cash: nextCash, roster: nextRoster };
        }
        return t;
      });

      const userAfter = teams.find((t) => t.id === userTeam.id);
      if (userAfter && isPlayerForeignForLeague(offeredByRival, userLeagueId)) {
        // Solo avviso informativo: il giocatore resta in rosa o tribuna in base al referto autoFixRosterLineup
      }

      const cashText =
        proposal.cashAdjustment > 0
          ? ` (+${formatEuro(proposal.cashAdjustment)} in cassa)`
          : proposal.cashAdjustment < 0
          ? ` (-${formatEuro(Math.abs(proposal.cashAdjustment))} di conguaglio)`
          : '';
      const newsItem = {
        id: `news_trade_in_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato' as const,
        title: `SCAMBIO CONCLUSO: ${userTeam.shortName} accoglie ${offeredByRival.lastName}`,
        body: `${userTeam.name} e ${rivalTeam.name} hanno chiuso lo scambio tra ${offeredByRival.firstName} ${offeredByRival.lastName} e ${requestedFromUser.firstName} ${requestedFromUser.lastName}${cashText}.`,
      };

      const msg = `Scambio accettato! ${offeredByRival.lastName} si unisce a ${userTeam.shortName}${cashText}.`;
      set({
        career: {
          ...career,
          teams,
          incomingTradeProposals: remaining,
          scoutedPlayerIds: Array.from(
            new Set([...career.scoutedPlayerIds, offeredByRival.id])
          ),
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: msg,
      });
      return { ok: true, message: msg };
    },
  };
}
