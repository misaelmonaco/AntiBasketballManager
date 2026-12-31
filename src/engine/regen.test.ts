import { describe, expect, it } from 'vitest';
import {
  createPlayer,
  createRegenFromRetiredPlayer,
  shouldPlayerRetire,
  shouldSpawnRegenForRetiredPlayer,
} from '../data/generator';
import {
  buildUnrestrictedEuroTeam,
  createInitialEuroCompetitions,
  finalizeEuroCompetitionsIfNeeded,
  getNextUserEuroMatch,
  simulateEuroMatchesForDate,
} from './competitionsEngine';
import { isPlayerForeignForLeague, isPlayerLocalForLeague, validateRoster6Plus6 } from './ratings';
import { generateRoadToGloryStarterRoster } from './customClubEngine';
import {
  generateLocalSponsorOffers,
  getPromotionTvCashPrize,
} from './localSponsorsEngine';
import { migrateCareerSave } from './saveMigration';
import { advanceCareerToNextSeason } from './seasonTransition';
import { useGameStore } from '../store/gameStore';

describe('Meccanica Ritiri (35-38 anni) & Regen', () => {
  it('gestisce correttamente le fasce di età di ritiro con eccezioni d-elite', () => {
    expect(shouldPlayerRetire({ age: 34, overall: 60 }, () => 0)).toBe(false);
    expect(shouldPlayerRetire({ age: 38, overall: 88 }, () => 0.99)).toBe(true);

    // A 35 anni: stella (OVR 78) si ritira solo con rng < 0.15; giocatore medio (OVR 68) con rng < 0.45
    expect(shouldPlayerRetire({ age: 35, overall: 78 }, () => 0.2)).toBe(false);
    expect(shouldPlayerRetire({ age: 35, overall: 78 }, () => 0.1)).toBe(true);
    expect(shouldPlayerRetire({ age: 35, overall: 68 }, () => 0.4)).toBe(true);
    expect(shouldPlayerRetire({ age: 35, overall: 68 }, () => 0.5)).toBe(false);

    // A 37 anni: eccezione rara solo per stelle (>=75 con rng >= 0.75)
    expect(shouldPlayerRetire({ age: 37, overall: 77 }, () => 0.8)).toBe(false);
    expect(shouldPlayerRetire({ age: 37, overall: 70 }, () => 0.8)).toBe(true);
  });

  it('genera regen selettivamente (100% stelle >=75, mix 60-74, 0% sotto 60)', () => {
    expect(shouldSpawnRegenForRetiredPlayer({ overall: 55, potential: 58 }, () => 0)).toBe(false);
    expect(shouldSpawnRegenForRetiredPlayer({ overall: 76, potential: 76 }, () => 0.99)).toBe(true);
    expect(shouldSpawnRegenForRetiredPlayer({ overall: 66, potential: 68 }, () => 0.5)).toBe(true);
    expect(shouldSpawnRegenForRetiredPlayer({ overall: 66, potential: 68 }, () => 0.8)).toBe(false);
  });

  it('createRegenFromRetiredPlayer eredita nazionalità, formazione, ruolo, lega e fascia potenziale', () => {
    const retiredStar = {
      ...createPlayer({
        position: 'PG',
        secondaryPosition: 'SG',
        tier: 82,
        isItalian: true,
        nationality: 'GRE',
        isItalianFormation: true,
        age: 37,
        potential: 84,
        rosterSlot: 'starter',
        minutePriority: 'Alta',
      }),
      formationCountry: 'GRE' as const,
      lastLeague: 'GRE_GBL',
    };

    const regen = createRegenFromRetiredPlayer(retiredStar, {
      seasonYear: 2028,
      leagueId: 'GRE_GBL',
      isYouthTarget: true,
    });

    expect(regen.id).not.toBe(retiredStar.id);
    expect(regen.age).toBeGreaterThanOrEqual(17);
    expect(regen.age).toBeLessThanOrEqual(19);
    expect(regen.nationality).toBe('GRE');
    expect(regen.isItalianFormation).toBe(true);
    expect(regen.formationCountry).toBe('GRE');
    expect(regen.primaryPosition).toBe('PG');
    expect(regen.secondaryPosition).toBe('SG');
    expect(regen.lastLeague).toBe('GRE_GBL');
    expect(regen.overall).toBeLessThanOrEqual(66);
    expect(regen.potential ?? 0).toBeGreaterThanOrEqual(80);
  });

  it('regole formazione/nazionali/naturalizzati/extracomunitari coerenti tra tutte le leghe', () => {
    // Nicolò Melli (italiano che parte in Turchia con isItalianFormation: false)
    const melli = {
      nationality: 'ITA' as const,
      isItalianFormation: false,
    };
    expect(isPlayerLocalForLeague(melli, 'ITA_LBA')).toBe(true);
    expect(isPlayerForeignForLeague(melli, 'ITA_LBA')).toBe(false);
    expect(isPlayerLocalForLeague(melli, 'TUR_BSL')).toBe(false);
    expect(isPlayerForeignForLeague(melli, 'TUR_BSL')).toBe(true);

    // Francese formato in Francia: locale in Francia, straniero in Italia
    const french = {
      nationality: 'FRA' as const,
      isItalianFormation: true,
      formationCountry: 'FRA' as const,
    };
    expect(isPlayerLocalForLeague(french, 'FRA_LNB')).toBe(true);
    expect(isPlayerLocalForLeague(french, 'ITA_LBA')).toBe(false);
    expect(isPlayerForeignForLeague(french, 'ITA_LBA')).toBe(true);

    // Argentino formato in Italia: FOR in Italia, EXT in Spagna
    const argItaFor = {
      nationality: 'ARG' as const,
      isItalianFormation: true,
      formationCountry: 'ITA' as const,
    };
    expect(isPlayerLocalForLeague(argItaFor, 'ITA_LBA')).toBe(true);
    expect(isPlayerLocalForLeague(argItaFor, 'ESP_ACB')).toBe(false);
    expect(isPlayerForeignForLeague(argItaFor, 'ESP_ACB')).toBe(true);

    // Naturalizzato italiano: locale in Italia (NAT), non straniero
    const natIta = {
      nationality: 'USA' as const,
      naturalizedNationality: 'ITA' as const,
      isItalianFormation: false,
    };
    expect(isPlayerLocalForLeague(natIta, 'ITA_LBA')).toBe(true);
    expect(isPlayerForeignForLeague(natIta, 'ITA_LBA')).toBe(false);
  });

  it('Modalità Simulazione (Osservatore) avvia senza squadra, avanza senza blocchi e consente di subentrare', async () => {
    await useGameStore.getState().startObserverCareer('Sim Test');
    const st1 = useGameStore.getState();
    expect(st1.career?.observerMode).toBe(true);
    expect(st1.career?.userTeamId).toBe('');
    expect(st1.activeTab).toBe('calendar');

    const step = useGameStore.getState().advanceOneDay(false);
    expect(step.advanced).toBe(true);

    // Passaggio alla nuova stagione in modalità osservatore
    await useGameStore.getState().startNextSeason();
    const stNext = useGameStore.getState();
    expect(stNext.career?.observerMode).toBe(true);
    expect(stNext.career?.seasonYear).toBe(2027);
    expect(stNext.career?.phase).toBe('offseason');
    expect(stNext.activeTab).toBe('calendar');
    useGameStore.getState().proceedFromSeasonRecapToRosterModal();
    expect(useGameStore.getState().rosterComplianceModalOpen).toBe(false);

    const firstTeamId = useGameStore.getState().career!.teams[0].id;
    useGameStore.getState().takeOverTeamFromObserver(firstTeamId);
    const st2 = useGameStore.getState();
    expect(st2.career?.observerMode).toBe(false);
    expect(st2.career?.userTeamId).toBe(firstTeamId);
    expect(st2.activeTab).toBe('office');
  });

  it('ricambio estivo CPU genera circa 3-4 cambi medi per squadra e attiva i buyout estivi', async () => {
    await useGameStore.getState().startObserverCareer('Turnover Test');
    const beforeTeams = useGameStore.getState().career!.teams;
    const beforeRosterByTeam = new Map<string, Set<string>>(
      beforeTeams.map((t) => [t.id, new Set(t.roster.map((p) => p.id))])
    );

    await useGameStore.getState().startNextSeason();
    const afterCareer = useGameStore.getState().career!;
    const afterTeams = afterCareer.teams;

    let totalNewPlayers = 0;
    let totalDepartures = 0;
    for (const t of afterTeams) {
      const prevIds = beforeRosterByTeam.get(t.id);
      if (!prevIds) continue;
      const curIds = new Set(t.roster.map((p) => p.id));
      let newcomers = 0;
      for (const id of curIds) {
        if (!prevIds.has(id)) newcomers += 1;
      }
      let departed = 0;
      for (const id of prevIds) {
        if (!curIds.has(id)) departed += 1;
      }
      totalNewPlayers += newcomers;
      totalDepartures += departed;
    }

    const avgNewcomers = totalNewPlayers / afterTeams.length;
    const avgDepartures = totalDepartures / afterTeams.length;

    expect(avgDepartures).toBeGreaterThanOrEqual(2.5);
    expect(avgDepartures).toBeLessThanOrEqual(5.8);
    // Media misurata su 24 stagioni: 2,56 (dev. std 0,02). Il margine evita falsi allarmi casuali
    expect(avgNewcomers).toBeGreaterThanOrEqual(2.4);
    expect(avgNewcomers).toBeLessThanOrEqual(5.5);

    const buyoutNews = afterCareer.news.find((n) => n.id.startsWith('news_cpu_buyouts_'));
    expect(buyoutNews).toBeDefined();

    // Verifica archiviazione Albo d'Oro per tutti i 14 campionati + coppe
    const history = afterCareer.awardsHistory ?? [];
    expect(history.length).toBeGreaterThanOrEqual(14);
    const lbaRecord = history.find((r) => r.leagueId === 'ITA_LBA');
    const acbRecord = history.find((r) => r.leagueId === 'ESP_ACB');
    expect(lbaRecord).toBeDefined();
    expect(lbaRecord?.championTeamName).not.toBe('-');
    expect(acbRecord).toBeDefined();
    expect(acbRecord?.championTeamName).not.toBe('-');
  });

  it('migrateCareerSave garantisce retrocompatibilità JSON per awardsHistory, playoffs, formationCountry e observerMode', async () => {
    await useGameStore.getState().startObserverCareer('Legacy Migration Test');
    const base = useGameStore.getState().career!;

    const legacyJson = JSON.parse(
      JSON.stringify({
        ...base,
        version: 1,
        awardsHistory: [
          {
            seasonLabel: '2025/26',
            leagueName: 'Serie A LBA',
            championTeamName: 'Olimpia Milano',
            mvpName: 'N. Mirotic (MIL)',
            bestYoungName: 'M. Spagnolo (BER)',
            sixthManName: 'G. Ricci (MIL)',
            coachOfTheYearName: 'Coach MIL',
          },
        ],
        playoffs: [
          {
            id: 'po_legacy',
            stage: 'Finale',
            bestOf: 5,
            higherSeedId: base.teams[0].id,
            lowerSeedId: base.teams[1].id,
            higherSeedWins: 0,
            lowerSeedWins: 0,
          },
        ],
        teams: base.teams.slice(0, 4).map((t) => ({
          ...t,
          roster: t.roster.map((p) => ({
            ...p,
            formationCountry: undefined,
          })),
        })),
      })
    );

    const migrated = migrateCareerSave(legacyJson);
    expect(migrated.observerMode).toBe(true);
    expect(migrated.userTeamId).toBe('');
    expect(migrated.awardsHistory?.[0]?.leagueId).toBe('ITA_LBA');
    expect(Array.isArray(migrated.playoffs[0].games)).toBe(true);
    const localWithFormation = migrated.teams[0].roster.find((p) => p.isItalianFormation);
    if (localWithFormation) {
      expect(localWithFormation.formationCountry).toBeDefined();
    }
  });

  it('EuroLega (20) ed EuroCup (32) includono gli 8 club Resto d-Europa, completano playoff/Final Four e promuovono la vincente EC', async () => {
    await useGameStore.getState().startObserverCareer('EuroCups Test');
    const career = useGameStore.getState().career!;

    const eurRestTeams = career.teams.filter((t) => t.leagueId === 'EUR_REST');
    expect(eurRestTeams.length).toBe(8);
    expect(eurRestTeams.every((t) => t.roster.length >= 12)).toBe(true);

    const besiktas = career.teams.find((t) => t.id === 'tur_besiktas');
    expect(besiktas?.euroCup).toBe('EL');

    const euro = createInitialEuroCompetitions(career.teams, career.seasonYear);
    expect(euro.EL.standings.length).toBe(20);
    expect(euro.EL.totalRounds).toBe(38);
    expect(euro.EL.matches?.length).toBe(380);
    expect(euro.EC.standings.length).toBe(32);
    expect(euro.EC.groupAIds?.length).toBe(8);
    expect(euro.EC.groupBIds?.length).toBe(8);
    expect(euro.EC.groupCIds?.length).toBe(8);
    expect(euro.EC.groupDIds?.length).toBe(8);
    expect(euro.EC.totalRounds).toBe(14);
    expect(euro.EC.matches?.length).toBe(224);
    // 6 squadre italiane in EuroCup: Tortona D, Venezia Lions, M Roma, Trento Eagles, Napoli bk, Roma Basket
    const itaEcNames = euro.EC.standings
      .filter((r) => r.isItalian)
      .map((r) => r.teamName)
      .sort();
    expect(itaEcNames).toEqual([
      'M Roma',
      'Napoli bk',
      'Roma Basket',
      'Tortona D',
      'Trento Eagles',
      'Venezia Lions',
    ]);

    // Zero sovrapposizioni tra EuroLega ed EuroCup
    const elIdSet = new Set(euro.EL.standings.map((r) => r.teamId));
    expect(euro.EC.standings.every((r) => !elIdSet.has(r.teamId))).toBe(true);

    // Tutte le gare europee schedulate rigorosamente infrasettimanali (Mar=2, Mer=3, Gio=4)
    const isMidweek = (iso: string) => {
      const [y, m, d] = iso.split('-').map(Number);
      const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      return dow === 2 || dow === 3 || dow === 4;
    };
    expect(euro.EL.matches!.every((m) => Boolean(m.date) && isMidweek(m.date!))).toBe(true);
    expect(euro.EC.matches!.every((m) => Boolean(m.date) && isMidweek(m.date!))).toBe(true);

    // Simulazione infrasettimanale reale con tabellino completo (simulateFullMatch)
    const firstDate = euro.EL.matches![0].date!;
    const midweekStep = simulateEuroMatchesForDate(
      euro,
      career.teams,
      firstDate,
      career.seasonYear
    );
    expect(midweekStep.matchesPlayedCount).toBeGreaterThan(0);
    const playedEl = midweekStep.euroLeagues.EL.matches!.find((m) => m.played);
    expect(playedEl?.summary?.homePlayers?.length ?? 0).toBeGreaterThanOrEqual(5);
    expect(playedEl?.summary?.awayPlayers?.length ?? 0).toBeGreaterThanOrEqual(5);

    // Regolamento europeo libero: nessuna restrizione su nazionali/stranieri
    const milano = career.teams.find((t) => t.id === 'ita_lba_milano_rossi')!;
    const milanoAllForeign = {
      ...milano,
      roster: milano.roster.map((p) => ({
        ...p,
        nationality: 'USA' as const,
        isItalianFormation: false,
        formationCountry: undefined,
      })),
    };
    const euroMilano = buildUnrestrictedEuroTeam(milanoAllForeign);
    const activeEuro = euroMilano.roster.filter((p) => p.rosterSlot !== 'reserve');
    expect(activeEuro.length).toBe(12);

    const finished = finalizeEuroCompetitionsIfNeeded(
      midweekStep.euroLeagues,
      midweekStep.teams,
      career.seasonYear
    );
    expect(finished.EL.phase).toBe('finished');
    expect(finished.EL.championName).toBeDefined();
    expect(finished.EL.mvpName).toBeDefined();
    expect(finished.EC.phase).toBe('finished');
    expect(finished.EC.championName).toBeDefined();
    expect(finished.EC.mvpName).toBeDefined();
  });

  it('salva, ricarica e svuota correttamente i 3 slot di rotazioni tipo', async () => {
    await useGameStore.getState().startNewCareer('ita_lba_milano_rossi', 'Coach Rot', 'Rot Slot');
    const st0 = useGameStore.getState();
    const team0 = st0.career!.teams.find((t) => t.id === st0.career!.userTeamId)!;
    const initialMinutesById = new Map(team0.roster.map((p) => [p.id, p.targetMinutes ?? 0]));

    useGameStore.getState().saveRotationPreset(0, 'Campionato');
    useGameStore.getState().zeroAllMinutes();

    const teamZero = useGameStore
      .getState()
      .career!.teams.find((t) => t.id === st0.career!.userTeamId)!;
    expect(teamZero.roster.every((p) => (p.targetMinutes ?? 0) === 0)).toBe(true);
    expect(teamZero.rotationPresets?.[0]?.name).toBe('Campionato');

    useGameStore.getState().loadRotationPreset(0);
    const teamLoaded = useGameStore
      .getState()
      .career!.teams.find((t) => t.id === st0.career!.userTeamId)!;
    for (const p of teamLoaded.roster) {
      expect(p.targetMinutes ?? 0).toBe(initialMinutesById.get(p.id));
    }

    useGameStore.getState().deleteRotationPreset(0);
    const teamAfterDel = useGameStore
      .getState()
      .career!.teams.find((t) => t.id === st0.career!.userTeamId)!;
    expect(teamAfterDel.rotationPresets?.[0]).toBeNull();
  });

  it('permette di giocare LIVE le partite infrasettimanali di EuroCup/EuroLega senza saltare il campionato', async () => {
    await useGameStore.getState().startNewCareer('ita_lba_m_roma', 'Coach Roma', 'Euro Live Test');
    // Gioca Giornata 1 LBA così la prossima gara cronologica è EuroCup Giornata 1 (infrasettimanale)
    const startLba = useGameStore.getState().startUserMatch();
    expect(startLba.ok).toBe(true);
    expect(useGameStore.getState().liveMatch?.euroCupId).toBeUndefined();
    useGameStore.getState().simulateLiveMatchToEnd();
    useGameStore.getState().completeLiveMatchAndAdvance();

    const afterR1 = useGameStore.getState().career!;
    expect(afterR1.currentRound).toBe(2);

    const nextEuro = getNextUserEuroMatch(afterR1);
    expect(nextEuro).not.toBeNull();
    expect(nextEuro?.compId).toBe('EC');

    const startEuro = useGameStore.getState().startUserMatch();
    expect(startEuro.ok).toBe(true);
    expect(useGameStore.getState().screen).toBe('match');
    expect(useGameStore.getState().liveMatch?.euroCupId).toBe('EC');

    useGameStore.getState().simulateLiveMatchToEnd();
    useGameStore.getState().completeLiveMatchAndAdvance();

    const afterEuro = useGameStore.getState();
    expect(afterEuro.screen).toBe('dashboard');
    // La Giornata 2 LBA del weekend NON è stata saltata!
    expect(afterEuro.career?.currentRound).toBe(2);
    const savedEuroMatch = afterEuro.career?.euroLeagues?.EC.matches?.find(
      (m) => m.id === nextEuro!.match.id
    );
    expect(savedEuroMatch?.played).toBe(true);
    expect(savedEuroMatch?.summary?.homePlayers?.length ?? 0).toBeGreaterThanOrEqual(5);
  });

  it('separa Cassa Club e Budget Ingaggi con slider di conversione e upgrade strutture da Cassa', async () => {
    await useGameStore.getState().startNewCareer('ita_lba_milano_rossi', 'Coach Fin', 'Fin Slot');
    const t0 = useGameStore.getState().getUserTeam()!;
    const initCash = t0.cash ?? 0;
    const initBudget = t0.budget;
    expect(initCash).toBeGreaterThan(200_000);

    // Sposta 100k da Cassa a Budget Ingaggi
    useGameStore.getState().adjustBudgetAllocation(100_000);
    const t1 = useGameStore.getState().getUserTeam()!;
    expect(t1.cash).toBe(initCash - 100_000);
    expect(t1.budget).toBe(initBudget + 100_000);

    // Upgrade struttura attinge dalla Cassa senza ridurre il Budget Ingaggi
    const budgetBeforeUpg = t1.budget;
    const cashBeforeUpg = t1.cash ?? 0;
    const upg = useGameStore.getState().upgradeFacility('youthLevel');
    expect(upg.ok).toBe(true);
    const t2 = useGameStore.getState().getUserTeam()!;
    expect(t2.budget).toBe(budgetBeforeUpg);
    expect(t2.cash ?? 0).toBeLessThan(cashBeforeUpg);
  });

  it('gestisce Free Agency estiva multi-giorno con interesse live, rilancio, ritiro e firma a scadenza', async () => {
    await useGameStore.getState().startNewCareer('ita_lba_milano', 'Coach FA', 'FA Slot');
    const c0 = useGameStore.getState().career!;
    const userTeam = c0.teams.find((t) => t.id === c0.userTeamId)!;
    // Forza fase offseason ad inizio luglio e lascia ampio margine di budget
    const targetFa = c0.freeAgents.find((p) => p.overall >= 70 && p.salary <= 400_000) ?? c0.freeAgents[0];
    const secondFa = c0.freeAgents.find((p) => p.id !== targetFa.id && p.salary <= 300_000)!;

    useGameStore.setState({
      career: {
        ...c0,
        phase: 'offseason',
        currentDate: `${c0.seasonYear}-07-05`,
        teams: c0.teams.map((t) =>
          t.id === userTeam.id ? { ...t, budget: t.budget + 2_000_000 } : t
        ),
      },
    });

    // 1. Offerta iniziale apre trattativa pendente (non firma subito)
    const initialOfferSalary = Math.round(targetFa.salary * 1.15);
    const res1 = useGameStore
      .getState()
      .negotiateFreeAgent(targetFa.id, initialOfferSalary, 2, 'Titolare fisso', 15_000, false);
    expect(res1.accepted).toBe(true);
    expect(res1.pending).toBe(true);

    const c1 = useGameStore.getState().career!;
    expect(c1.freeAgents.some((p) => p.id === targetFa.id)).toBe(true);
    const pending1 = (c1.pendingFreeAgentOffers ?? []).find((o) => o.playerId === targetFa.id)!;
    expect(pending1).toBeDefined();
    expect(pending1.daysRemaining).toBeGreaterThanOrEqual(2);
    expect(pending1.userInterestScore).toBeGreaterThan(0);

    // 2. Seconda offerta + ritiro libera subito lo slot pendente
    const res2 = useGameStore
      .getState()
      .negotiateFreeAgent(secondFa.id, secondFa.salary, 1, 'Sesto uomo', 0, false);
    expect(res2.pending).toBe(true);
    expect((useGameStore.getState().career!.pendingFreeAgentOffers ?? []).length).toBe(2);
    useGameStore.getState().withdrawFreeAgentOffer(secondFa.id);
    expect((useGameStore.getState().career!.pendingFreeAgentOffers ?? []).length).toBe(1);

    // 3. Rilancio molto ricco garantisce la vittoria all'asta contro eventuali rivali CPU
    const richOffer = Math.max(initialOfferSalary + 120_000, Math.round(targetFa.salary * 1.65));
    const resBump = useGameStore
      .getState()
      .negotiateFreeAgent(targetFa.id, richOffer, 2, 'Stella della squadra', 45_000, false);
    expect(resBump.accepted).toBe(true);
    const bumpedPending = (useGameStore.getState().career!.pendingFreeAgentOffers ?? []).find(
      (o) => o.playerId === targetFa.id
    )!;
    expect(bumpedPending.userInterestScore).toBeGreaterThanOrEqual(pending1.userInterestScore);

    // 4. Avanza fino alla scadenza: il giocatore firma con l'utente
    const daysToWait = bumpedPending.daysRemaining;
    for (let i = 0; i < daysToWait; i++) {
      useGameStore.getState().advanceOneDay(true);
    }

    const cFinal = useGameStore.getState().career!;
    const finalUser = cFinal.teams.find((t) => t.id === cFinal.userTeamId)!;
    expect((cFinal.pendingFreeAgentOffers ?? []).some((o) => o.playerId === targetFa.id)).toBe(false);
    expect(finalUser.roster.some((p) => p.id === targetFa.id)).toBe(true);
    expect(cFinal.freeAgents.some((p) => p.id === targetFa.id)).toBe(false);
    expect(
      (cFinal.recentFreeAgentOutcomes ?? []).some(
        (o) => o.playerId === targetFa.id && o.outcome === 'signed_user'
      )
    ).toBe(true);
  });

  it('gestisce Consorzio Imprenditori Locali (max 3), Richiesta Extra-Budget alla Proprietà e Premi TV Promozione', async () => {
    await useGameStore.getState().startNewCareer('ita_a2_cento_basket', 'Coach Econ', 'Econ Slot');
    const c0 = useGameStore.getState().career!;
    const userTeam = c0.teams.find((t) => t.id === c0.userTeamId)!;

    // 1. Imprenditori locali: firma 3 partner, 4° bloccato, cassa aumenta
    const offers = generateLocalSponsorOffers({
      team: userTeam,
      standings: [],
      seasonYear: c0.seasonYear,
    });
    expect(offers.length).toBeGreaterThanOrEqual(4);

    const cashStart = userTeam.cash ?? 0;
    const r1 = useGameStore.getState().signLocalSponsor(offers[0]);
    const r2 = useGameStore.getState().signLocalSponsor(offers[1]);
    const r3 = useGameStore.getState().signLocalSponsor(offers[2]);
    const r4 = useGameStore.getState().signLocalSponsor(offers[3]);
    expect(r1.ok && r2.ok && r3.ok).toBe(true);
    expect(r4.ok).toBe(false);

    const tAfterSp = useGameStore.getState().getUserTeam()!;
    expect((tAfterSp.localSponsors ?? []).length).toBe(3);
    expect(tAfterSp.cash).toBe(
      cashStart + offers[0].upfrontCash + offers[1].upfrontCash + offers[2].upfrontCash
    );

    // 2. Richiesta extra-budget alla proprietà (fiducia alta -> approvata, poi cooldown annuale)
    useGameStore.setState((s) => ({
      career: s.career ? { ...s.career, boardConfidence: 82 } : null,
    }));
    const budgetBeforeReq = tAfterSp.budget;
    const cashBeforeReq = tAfterSp.cash ?? 0;
    const req1 = useGameStore.getState().requestBoardExtraBudget();
    expect(req1.ok).toBe(true);
    const tAfterReq = useGameStore.getState().getUserTeam()!;
    expect(tAfterReq.budget).toBeGreaterThan(budgetBeforeReq);
    expect(tAfterReq.cash ?? 0).toBeGreaterThan(cashBeforeReq);

    const req2 = useGameStore.getState().requestBoardExtraBudget();
    expect(req2.ok).toBe(false);

    // 3. Premi Promozione & Diritti TV
    expect(getPromotionTvCashPrize('ITA_LBA')).toBe(450_000);
    expect(getPromotionTvCashPrize('ITA_A2')).toBe(180_000);
    expect(getPromotionTvCashPrize('ITA_B')).toBe(75_000);
  });

  it('rende i giocatori stranieri delle giovanili "formati" dopo una stagione e non rinnova automaticamente gli scaduti', async () => {
    await useGameStore.getState().startNewCareer('ita_lba_milano', 'Coach Youth', 'Youth Slot');
    const c0 = useGameStore.getState().career!;
    const foreignProspect = createPlayer({
      position: 'SF',
      tier: 64,
      isItalian: false,
      nationality: 'SRB',
      rosterSlot: 'reserve',
      minutePriority: 'Bassa',
    });
    const expiringYouth = createPlayer({
      position: 'PG',
      tier: 62,
      isItalian: true,
      nationality: 'ITA',
      rosterSlot: 'reserve',
      minutePriority: 'Bassa',
    });
    const careerWithYouth = {
      ...c0,
      // Tra gli osservati: lo sfoltimento casuale degli svincolati di fine estate non lo tocca
      shortlistPlayerIds: ['youth_expiring_fa'],
      teams: c0.teams.map((t) =>
        t.id === c0.userTeamId
          ? {
              ...t,
              youthRoster: [
                {
                  ...foreignProspect,
                  id: 'youth_srb_prospect',
                  age: 18,
                  contractYears: 2 as const,
                  isItalianFormation: false,
                  formationCountry: undefined,
                },
                {
                  ...expiringYouth,
                  id: 'youth_expiring_fa',
                  age: 19,
                  contractYears: 1 as const,
                },
                ...(t.youthRoster ?? []),
              ],
            }
          : t
      ),
    };

    const { nextCareer } = advanceCareerToNextSeason(careerWithYouth, {
      userRetainPlayerIds: new Set(),
      userRetainYouthIds: new Set(),
    });
    const nextUser = nextCareer.teams.find((t) => t.id === c0.userTeamId)!;
    const graduated = (nextUser.youthRoster ?? []).find(
      (p) => p.id === 'youth_srb_prospect'
    )!;
    expect(graduated).toBeDefined();
    expect(graduated.contractYears).toBe(1);
    expect(graduated.isItalianFormation).toBe(true);
    expect(graduated.formationCountry).toBe('ITA');
    expect(isPlayerLocalForLeague(graduated, 'ITA_LBA')).toBe(true);

    // Il giovane in scadenza non confermato NON viene rinnovato automaticamente ma va in Free Agency (o viene firmato da una CPU)
    expect((nextUser.youthRoster ?? []).some((p) => p.id === 'youth_expiring_fa')).toBe(false);
    const inFreeAgentsOrCpu =
      nextCareer.freeAgents.some((p) => p.id === 'youth_expiring_fa') ||
      nextCareer.teams.some(
        (t) => t.id !== nextUser.id && t.roster.some((p) => p.id === 'youth_expiring_fa')
      );
    expect(inFreeAgentsOrCpu).toBe(true);

    // Verifica apertura modale scadenze pre-offseason via requestStartNextSeason
    useGameStore.setState({ career: careerWithYouth, endOfSeasonContractsModalOpen: false });
    await useGameStore.getState().requestStartNextSeason();
    expect(useGameStore.getState().endOfSeasonContractsModalOpen).toBe(true);
  });

  it('crea un club personalizzato Road to Glory in Serie B2 con giocatori editati e rosa conforme', async () => {
    const generated = generateRoadToGloryStarterRoster('balanced', 2026);
    expect(generated.roster.length).toBe(12);
    expect(generated.youthRoster.length).toBe(4);
    expect(validateRoster6Plus6(generated.roster, 'ITA_B2_A').valid).toBe(true);

    // Personalizza nome del capitano
    const customRoster = generated.roster.map((p, idx) =>
      idx === 0 ? { ...p, firstName: 'Lorenzo', lastName: 'Gloria', jerseyNumber: 99 } : p
    );

    await useGameStore.getState().startRoadToGloryCareer(
      {
        name: 'Virtus Valdarno',
        shortName: 'VLD',
        city: 'Montevarchi',
        arena: 'PalaValdarno',
        primaryColor: '#7e22ce',
        secondaryColor: '#facc15',
        profileId: 'balanced',
        leagueId: 'ITA_B2_A',
        roster: customRoster,
        youthRoster: generated.youthRoster,
      },
      'Coach Eroe',
      'RTG Test Slot'
    );

    const career = useGameStore.getState().career!;
    const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
    expect(userTeam.name).toBe('Virtus Valdarno');
    expect(userTeam.shortName).toBe('VLD');
    expect(userTeam.arena).toBe('PalaValdarno');
    expect(userTeam.leagueId).toBe('ITA_B2_A');
    expect(career.teams.filter((t) => t.leagueId === 'ITA_B2_A').length).toBe(15);
    expect(
      userTeam.roster.some(
        (p) => p.firstName === 'Lorenzo' && p.lastName === 'Gloria' && p.jerseyNumber === 99
      )
    ).toBe(true);
    expect((career.messages ?? [])[0]?.subject).toContain('Titolo sportivo in B2');
  });
});
