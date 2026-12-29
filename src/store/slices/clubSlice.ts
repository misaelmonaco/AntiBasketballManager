import {
  applyCashExpense,
  FACILITY_DEFINITIONS,
  getArenaExpansionOffer,
  getFacilityUpgradeCost,
  getTeamCash,
  getTicketPriceBoundsForLeague,
  normalizeClubFacilities,
  PRICING_STRATEGIES,
} from '../../engine/facilitiesEngine';
import { appendTeamLedgerEntry } from '../../engine/financialLedgerEngine';
import {
  evaluateBoardExtraBudgetRequest,
  MAX_LOCAL_SPONSORS,
} from '../../engine/localSponsorsEngine';
import {
  getClubLegendCandidates,
  retirePlayerJersey,
} from '../../engine/clubHistoryEngine';
import { getTeamBoardObjective } from '../../engine/managerEngine';
import { computeStandings } from '../../engine/seasonEngine';
import { calculateWageBill, formatEuro } from '../../engine/ratings';
import { computeCoachTreeBonuses } from '../../engine/managerSkillTree';
import { clamp } from '../../utils/math';
import { GameStore, StoreGet, StoreSet } from '../storeTypes';

type ClubSliceKeys =
  | 'upgradeFacility'
  | 'expandArena'
  | 'updateTicketPricing'
  | 'renameClubArena'
  | 'updateClubIdentity'
  | 'selectSeasonSponsor'
  | 'signLocalSponsor'
  | 'requestBoardExtraBudget'
  | 'adjustBudgetAllocation'
  | 'retireClubJersey';

export function createClubSlice(
  set: StoreSet,
  get: StoreGet
): Pick<GameStore, ClubSliceKeys> {
  return {
    upgradeFacility: (facility) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return { ok: false, message: 'Squadra non trovata.' };

      const curFacilities = normalizeClubFacilities(
        userTeam.facilities,
        userTeam.leagueId,
        userTeam.prestige
      );
      const currentLvl = curFacilities[facility] ?? 1;
      if (currentLvl >= 5) {
        return {
          ok: false,
          message: 'Struttura già al livello massimo (5/5).',
        };
      }

      const rawUpgradeCost = getFacilityUpgradeCost(
        facility,
        currentLvl,
        userTeam.leagueId
      );
      const treeBonuses = computeCoachTreeBonuses(career.managerProfile);
      const upgradeCost = Math.round(
        rawUpgradeCost * (1 - treeBonuses.facilityDiscountPct / 100)
      );
      const curCash = getTeamCash(userTeam);
      const freeCap = Math.max(0, userTeam.budget - calculateWageBill(userTeam.roster));
      if (curCash + freeCap < upgradeCost) {
        const msg = `Fondi insufficienti (${formatEuro(
          upgradeCost
        )} richiesti; Cassa: ${formatEuro(curCash)}).`;
        set({ toast: msg });
        return { ok: false, message: msg };
      }

      const nextLvl = currentLvl + 1;
      const def = FACILITY_DEFINITIONS.find((d) => d.key === facility);
      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const teams = career.teams.map((t) => {
        if (t.id !== userTeam.id) return t;
        const spent = applyCashExpense(t, upgradeCost);
        return {
          ...t,
          cash: spent.cash,
          budget: spent.budget,
          financialLedger: appendTeamLedgerEntry(
            t,
            {
              date: ledgerDate,
              seasonYear: career.seasonYear,
              category: 'facility',
              label: `Potenziamento ${def?.title ?? facility} (Lv.${nextLvl})`,
              amount: -upgradeCost,
            },
            spent.cash
          ),
          prestige:
            facility === 'arenaLevel' || facility === 'trainingLevel'
              ? Math.min(99, t.prestige + 1)
              : t.prestige,
          arenaCapacity:
            facility === 'arenaLevel'
              ? Math.round(t.arenaCapacity * 1.12)
              : t.arenaCapacity,
          facilities: {
            ...curFacilities,
            [facility]: nextLvl,
          },
        };
      });
      const msg = `${def?.title ?? 'Struttura'} potenziata al Livello ${nextLvl}/5 (-${formatEuro(upgradeCost)})!`;
      set({
        career: { ...career, teams },
        toast: msg,
      });
      return { ok: true, message: msg };
    },

    expandArena: () => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return { ok: false, message: 'Squadra non trovata.' };

      const offer = getArenaExpansionOffer(
        userTeam,
        computeCoachTreeBonuses(career.managerProfile).facilityDiscountPct
      );
      if (!offer) {
        return { ok: false, message: 'Il palazzetto è già adeguato alla categoria.' };
      }
      const curCash = getTeamCash(userTeam);
      if (curCash < offer.cost) {
        const msg = `Cassa insufficiente: servono ${formatEuro(offer.cost)}, disponibili ${formatEuro(curCash)}.`;
        set({ toast: msg });
        return { ok: false, message: msg };
      }

      const nextCash = curCash - offer.cost;
      const teams = career.teams.map((t) =>
        t.id !== userTeam.id
          ? t
          : {
              ...t,
              cash: nextCash,
              arenaCapacity: offer.newCapacity,
              financialLedger: appendTeamLedgerEntry(
                t,
                {
                  date: career.currentDate ?? `${career.seasonYear}-10-01`,
                  seasonYear: career.seasonYear,
                  category: 'facility',
                  label: `Ampliamento ${t.arena} a ${offer.newCapacity.toLocaleString('it-IT')} posti`,
                  amount: -offer.cost,
                },
                nextCash
              ),
            }
      );
      const msg = `${userTeam.arena} ampliato a ${offer.newCapacity.toLocaleString('it-IT')} posti (-${formatEuro(offer.cost)})!`;
      set({ career: { ...career, teams }, toast: msg });
      return { ok: true, message: msg };
    },

    updateTicketPricing: (ticketPrice, pricingStrategy) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return;

      const bounds = getTicketPriceBoundsForLeague(userTeam.leagueId);
      const cleanPrice = clamp(Math.round(ticketPrice), bounds.min, bounds.max);
      const stratLabel =
        PRICING_STRATEGIES.find((s) => s.id === pricingStrategy)?.label ??
        pricingStrategy;

      const teams = career.teams.map((t) => {
        if (t.id !== userTeam.id) return t;
        const curFac = normalizeClubFacilities(
          t.facilities,
          t.leagueId,
          t.prestige
        );
        return {
          ...t,
          facilities: {
            ...curFac,
            ticketPrice: cleanPrice,
            pricingStrategy,
          },
        };
      });

      set({
        career: { ...career, teams },
        toast: `Listino biglietti aggiornato: €${cleanPrice} • Strategia "${stratLabel}".`,
      });
    },

    renameClubArena: (newArenaName) => {
      const { career } = get();
      if (!career) return;
      const trimmed = newArenaName.trim();
      if (trimmed.length < 3) {
        set({ toast: 'Inserisci un nome valido (almeno 3 caratteri).' });
        return;
      }

      const teams = career.teams.map((t) =>
        t.id === career.userTeamId
          ? { ...t, arena: trimmed.slice(0, 44) }
          : t
      );

      set({
        career: { ...career, teams },
        toast: `Impianto rinominato ufficialmente in "${trimmed.slice(0, 44)}"!`,
      });
    },

    updateClubIdentity: (patch) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return;

      const nextName =
        patch.name !== undefined && patch.name.trim().length >= 2
          ? patch.name.trim().slice(0, 36)
          : userTeam.name;
      const nextShort =
        patch.shortName !== undefined
          ? patch.shortName
              .trim()
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '')
              .slice(0, 4) || userTeam.shortName
          : userTeam.shortName;
      const nextCity =
        patch.city !== undefined && patch.city.trim().length >= 2
          ? patch.city.trim().slice(0, 28)
          : userTeam.city;
      const nextArena =
        patch.arena !== undefined && patch.arena.trim().length >= 3
          ? patch.arena.trim().slice(0, 44)
          : userTeam.arena;
      const nextPrimary = patch.primaryColor || userTeam.primaryColor;
      const nextSecondary = patch.secondaryColor || userTeam.secondaryColor;

      const teams = career.teams.map((t) =>
        t.id === userTeam.id
          ? {
              ...t,
              name: nextName,
              shortName: nextShort,
              city: nextCity,
              arena: nextArena,
              primaryColor: nextPrimary,
              secondaryColor: nextSecondary,
            }
          : t
      );

      set({
        career: { ...career, teams },
        toast: `Identità societaria di ${nextName} aggiornata!`,
      });
    },

    selectSeasonSponsor: (sponsorName, annualBonus) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return;
      if (userTeam.facilities?.sponsorName) {
        set({ toast: 'Sponsor già selezionato per questa stagione.' });
        return;
      }

      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const teams = career.teams.map((t) => {
        if (t.id !== userTeam.id) return t;
        const curFac = normalizeClubFacilities(
          t.facilities,
          t.leagueId,
          t.prestige
        );
        const nextCash = getTeamCash(t) + annualBonus;
        return {
          ...t,
          cash: nextCash,
          financialLedger: appendTeamLedgerEntry(
            t,
            {
              date: ledgerDate,
              seasonYear: career.seasonYear,
              category: 'sponsor',
              label: `Main Sponsor: ${sponsorName}`,
              amount: annualBonus,
            },
            nextCash
          ),
          facilities: {
            ...curFac,
            sponsorName,
            sponsorAnnualBonus: annualBonus,
          },
        };
      });

      set({
        career: { ...career, teams },
        toast: `Accordo con ${sponsorName} firmato (+${formatEuro(
          annualBonus
        )} in Cassa Club)!`,
      });
    },

    signLocalSponsor: (deal) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return { ok: false, message: 'Squadra non trovata.' };

      const active = userTeam.localSponsors ?? [];
      if (active.length >= MAX_LOCAL_SPONSORS) {
        const msg = `Hai già occupato tutti e ${MAX_LOCAL_SPONSORS} gli slot Partner Locali per questa stagione.`;
        set({ toast: msg });
        return { ok: false, message: msg };
      }
      if (active.some((s) => s.id === deal.id)) {
        const msg = `${deal.name} è già nel Consorzio del club.`;
        set({ toast: msg });
        return { ok: false, message: msg };
      }

      const signedDeal = { ...deal, signedSeasonYear: career.seasonYear };
      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const teams = career.teams.map((t) => {
        if (t.id !== userTeam.id) return t;
        const nextCash = getTeamCash(t) + deal.upfrontCash;
        return {
          ...t,
          cash: nextCash,
          financialLedger: appendTeamLedgerEntry(
            t,
            {
              date: ledgerDate,
              seasonYear: career.seasonYear,
              category: 'sponsor',
              label: `Partner Locale: ${deal.name}`,
              amount: deal.upfrontCash,
            },
            nextCash
          ),
          localSponsors: [...(t.localSponsors ?? []), signedDeal],
        };
      });

      const newsItem = {
        id: `news_local_sp_${Date.now()}`,
        round: career.currentRound,
        category: 'Lega' as const,
        title: `Consorzio ${userTeam.shortName}: entra ${deal.name}`,
        body: `Nuovo partner locale per ${userTeam.name}: accordo annuale da €${deal.upfrontCash.toLocaleString('it-IT')} subito in Cassa${
          deal.objectiveBonus > 0
            ? ` + €${deal.objectiveBonus.toLocaleString('it-IT')} di bonus obiettivo`
            : ''
        }.`,
      };

      const msg = `${deal.name} entra nel Consorzio (+${formatEuro(deal.upfrontCash)} in Cassa)!`;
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

    requestBoardExtraBudget: () => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return { ok: false, message: 'Squadra non trovata.' };

      if (userTeam.lastBudgetRequestSeasonYear === career.seasonYear) {
        const msg = 'Hai già presentato una richiesta di extra-budget alla proprietà in questa stagione.';
        set({ toast: msg });
        return { ok: false, message: msg };
      }

      const lid = userTeam.leagueId ?? 'ITA_LBA';
      const lTeams = career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === lid);
      const st = computeStandings(
        lTeams,
        career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === lid)
      );
      const rankIdx = st.findIndex((s) => s.teamId === userTeam.id);
      const rank = rankIdx >= 0 ? rankIdx + 1 : Math.ceil(lTeams.length / 2);
      const currentObjective =
        career.boardObjective ?? getTeamBoardObjective(userTeam.prestige);

      const evalRes = evaluateBoardExtraBudgetRequest({
        team: userTeam,
        boardConfidence: career.boardConfidence ?? 72,
        currentObjective,
        rank,
        totalTeams: Math.max(1, lTeams.length),
      });

      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const teams = career.teams.map((t) => {
        if (t.id !== userTeam.id) return t;
        const nextCash = getTeamCash(t) + evalRes.cashAdded;
        return {
          ...t,
          budget: t.budget + evalRes.budgetAdded,
          cash: nextCash,
          financialLedger:
            evalRes.cashAdded > 0
              ? appendTeamLedgerEntry(
                  t,
                  {
                    date: ledgerDate,
                    seasonYear: career.seasonYear,
                    category: 'board_budget',
                    label: 'Aumento di capitale Proprietà',
                    amount: evalRes.cashAdded,
                  },
                  nextCash
                )
              : t.financialLedger,
          lastBudgetRequestSeasonYear: career.seasonYear,
        };
      });

      const boardMsg = {
        id: `msg_board_budget_${career.seasonYear}_${Date.now()}`,
        category: 'dirigenza' as const,
        senderName: `Proprietà ${userTeam.name}`,
        senderRole: 'Esito Richiesta Extra-Budget',
        subject: evalRes.approved
          ? `Aumento di capitale approvato (+${formatEuro(evalRes.budgetAdded + evalRes.cashAdded)})`
          : 'Richiesta Extra-Budget respinta dalla Proprietà',
        body: evalRes.message,
        date: career.currentDate ?? `${career.seasonYear}-10-01`,
        round: career.currentRound,
        read: false,
        urgent: evalRes.approved,
        actionTab: 'finances' as const,
        actionLabel: 'Vai alle Finanze',
      };

      set({
        career: {
          ...career,
          teams,
          boardObjective: evalRes.newObjective ?? career.boardObjective,
          messages: [boardMsg, ...(career.messages ?? [])].slice(0, 60),
        },
        toast: evalRes.message,
      });

      return { ok: evalRes.approved, message: evalRes.message };
    },

    adjustBudgetAllocation: (deltaToWageBudget) => {
      const { career } = get();
      if (!career) return;
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return;

      const curCash = getTeamCash(userTeam);
      const wageBill = calculateWageBill(userTeam.roster);
      const maxToCash = Math.max(0, userTeam.budget - wageBill);
      const clampedDelta = Math.round(
        clamp(deltaToWageBudget, -maxToCash, curCash) / 1000
      ) * 1000;
      if (clampedDelta === 0) return;

      const ledgerDate = career.currentDate ?? `${career.seasonYear}-10-01`;
      const nextCash = curCash - clampedDelta;
      const teams = career.teams.map((t) =>
        t.id === userTeam.id
          ? {
              ...t,
              budget: t.budget + clampedDelta,
              cash: nextCash,
              financialLedger: appendTeamLedgerEntry(
                t,
                {
                  date: ledgerDate,
                  seasonYear: career.seasonYear,
                  category: 'payroll',
                  label:
                    clampedDelta > 0
                      ? 'Trasferimento Cassa -> Budget Ingaggi'
                      : 'Trasferimento Budget Ingaggi -> Cassa',
                  amount: -clampedDelta,
                },
                nextCash
              ),
            }
          : t
      );

      set({
        career: { ...career, teams },
        toast:
          clampedDelta > 0
            ? `Spostati ${formatEuro(clampedDelta)} dalla Cassa al Budget Ingaggi.`
            : `Spostati ${formatEuro(Math.abs(clampedDelta))} dal Budget Ingaggi alla Cassa Club.`,
      });
    },

    retireClubJersey: (playerId) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return { ok: false, message: 'Squadra non trovata.' };

      const candidate = getClubLegendCandidates(userTeam, career).find(
        (c) => c.playerId === playerId
      );
      if (!candidate) {
        return {
          ok: false,
          message: 'Giocatore non idoneo al ritiro della maglia o numero già ritirato.',
        };
      }

      const seasonLabel = `${career.seasonYear}/${String(career.seasonYear + 1).slice(-2)}`;
      const res = retirePlayerJersey(userTeam, candidate, seasonLabel);
      if (!res.ok) {
        set({ toast: res.message });
        return { ok: false, message: res.message };
      }

      const teams = career.teams.map((t) => (t.id === userTeam.id ? res.team : t));
      const newsItem = {
        id: `news_retire_jersey_${candidate.playerId}_${Date.now()}`,
        round: career.currentRound,
        category: 'Lega' as const,
        title: `CERIMONIA AL ${userTeam.arena.toUpperCase()}: ritirata la #${candidate.jerseyNumber} di ${candidate.playerName}`,
        body: `${userTeam.name} onora una leggenda del club issando sul soffitto del palazzetto la canotta #${candidate.jerseyNumber} di ${candidate.playerName}.`,
      };

      set({
        career: {
          ...career,
          teams,
          news: [newsItem, ...career.news].slice(0, 40),
        },
        toast: res.message,
      });
      return { ok: true, message: res.message };
    },
  };
}
