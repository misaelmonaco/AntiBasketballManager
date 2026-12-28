import { ScheduledGame, Tactics, Team } from '../types';
import { computeAssistantTactics } from './assistantCoachTactics';

export interface OpponentReportFinding {
  id: string;
  severity: 'high' | 'medium';
  title: string;
  metricBadge: string;
  detail: string;
  counterLabel: string;
  tacticsPatch: Partial<Tactics>;
}

export interface OpponentTacticalReport {
  findings: OpponentReportFinding[];
  combinedPatch: Partial<Tactics>;
  summaryLabel: string;
}

export function buildOpponentTacticalReport(
  userTeam: Team,
  opponent: Team,
  schedule: ScheduledGame[]
): OpponentTacticalReport {
  const active = opponent.roster.filter(
    (p) => p.rosterSlot !== 'reserve' && p.injuryWeeks === 0
  );
  const pool = active.length >= 5 ? active : opponent.roster;
  const n = Math.max(1, pool.length);

  const avg3pt = pool.reduce((s, p) => s + p.attributes.threePoint, 0) / n;
  const avgPostDef = pool.reduce((s, p) => s + p.attributes.postDef, 0) / n;
  const avgPerimDef = pool.reduce((s, p) => s + p.attributes.perimeterDef, 0) / n;
  const avgReb = pool.reduce((s, p) => s + p.attributes.rebounding, 0) / n;
  const avgHandling = pool.reduce((s, p) => s + p.attributes.ballHandling, 0) / n;
  const oppStar = [...pool].sort((a, b) => b.overall - a.overall)[0];

  const oppGames = schedule.filter(
    (g) => g.played && (g.homeTeamId === opponent.id || g.awayTeamId === opponent.id)
  ).length;
  const gp = oppGames > 0 ? oppGames : Math.max(0, ...pool.map((p) => p.seasonStats.gamesPlayed));
  const totalTpm = pool.reduce((s, p) => s + p.seasonStats.tpm, 0);
  const totalTov = pool.reduce((s, p) => s + p.seasonStats.turnovers, 0);
  const totalReb = pool.reduce((s, p) => s + p.seasonStats.rebounds, 0);

  const tpmPg = gp > 0 ? totalTpm / gp : 0;
  const tovPg = gp > 0 ? totalTov / gp : 0;
  const rebPg = gp > 0 ? totalReb / gp : 0;
  const starPpg =
    oppStar && oppStar.seasonStats.gamesPlayed > 0
      ? oppStar.seasonStats.points / oppStar.seasonStats.gamesPlayed
      : 0;

  const candidates: OpponentReportFinding[] = [];

  if (avg3pt >= 74 || (gp >= 2 && tpmPg >= 9.5) || opponent.tactics.offensiveFocus === 'Tiro da 3') {
    candidates.push({
      id: 'perim_3pt',
      severity: 'high',
      title: 'Pericolosità sul Perimetro',
      metricBadge: gp >= 2 ? `${tpmPg.toFixed(1)} 3PM/g` : `3PT med. ${Math.round(avg3pt)}`,
      detail: `${opponent.shortName} genera grande volume dall’arco (${Math.round(avg3pt)} medio). Serve chiudere gli scarichi e cambiare sui blocchi perimetrali.`,
      counterLabel: 'Chiudi Arco 3PT + Cambio Sistematico',
      tacticsPatch: {
        opponentFocus: 'Chiudi Arco 3PT',
        defense: 'Cambio Sistematico',
      },
    });
  }

  if (avgPostDef + 2 < avgPerimDef || avgPostDef <= 68) {
    candidates.push({
      id: 'weak_interior',
      severity: 'high',
      title: 'Area Pitturata Attaccabile',
      metricBadge: `Dif. Post ${Math.round(avgPostDef)} vs Per. ${Math.round(avgPerimDef)}`,
      detail: `La protezione del ferro avversaria è sotto media. Attaccare il pitturato con gioco interno e penetrazioni produce falli e tiri ad alta %`,
      counterLabel: 'Gioco Interno + Attacca il Ferro',
      tacticsPatch: {
        offensiveFocus: 'Gioco interno',
        offensiveAggression: 'Attacca il ferro',
      },
    });
  }

  if (avgReb <= 67 || (gp >= 2 && rebPg < 33)) {
    candidates.push({
      id: 'weak_rebound',
      severity: 'medium',
      title: 'Fragilità a Rimbalzo',
      metricBadge: gp >= 2 ? `${rebPg.toFixed(1)} REB/g` : `RIM med. ${Math.round(avgReb)}`,
      detail: `${opponent.shortName} fatica a chiudere i tagliafuori. Caricare il rimbalzo offensivo garantisce seconde opportunità preziose.`,
      counterLabel: 'Aggredisci Rimbalzo',
      tacticsPatch: {
        reboundPolicy: 'Aggredisci Rimbalzo',
      },
    });
  }

  if (avgHandling <= 68 || (gp >= 2 && tovPg >= 14.5)) {
    candidates.push({
      id: 'high_turnovers',
      severity: 'high',
      title: 'Pressione sui Portatori di Palla',
      metricBadge: gp >= 2 ? `${tovPg.toFixed(1)} PER/g` : `Ball Handl. ${Math.round(avgHandling)}`,
      detail: `I trattatori di palla avversari soffrono la pressione alta: alzare la difesa sul palleggio e trappare i P&R genera recuperi rapidi.`,
      counterLabel: 'Pressing + Trap su P&R',
      tacticsPatch: {
        defense: 'Pressing',
        pnrCoverage: 'Trap',
      },
    });
  }

  if (oppStar && (oppStar.overall >= 77 || starPpg >= 16)) {
    candidates.push({
      id: 'star_threat',
      severity: 'high',
      title: `Terminale Principale: ${oppStar.lastName}`,
      metricBadge: starPpg >= 10 ? `${starPpg.toFixed(1)} PPG • OVR ${oppStar.overall}` : `OVR ${oppStar.overall}`,
      detail: `${oppStar.firstName} ${oppStar.lastName} catalizza i possessi chiave di ${opponent.shortName}. Togliergli ritmo limita l’attacco avversario.`,
      counterLabel: 'Raddoppia Stella',
      tacticsPatch: {
        opponentFocus: 'Raddoppia Stella',
      },
    });
  }

  if (
    opponent.tactics.pace === 'Ritmo Alto' ||
    opponent.tactics.pace === 'Run & Gun' ||
    opponent.tactics.offensiveFocus === 'Transizione'
  ) {
    candidates.push({
      id: 'fast_transition',
      severity: 'medium',
      title: 'Attacco in Transizione Rapida',
      metricBadge: `Ritmo: ${opponent.tactics.pace}`,
      detail: `${opponent.shortName} corre il campo dopo ogni rimbalzo. Rientrare subito e controllare il ritmo riduce i canestri facili.`,
      counterLabel: 'Ferma Transizione + Rientro Difensivo',
      tacticsPatch: {
        opponentFocus: 'Ferma Transizione',
        reboundPolicy: 'Rientro Difensivo',
      },
    });
  }

  // Fallback per garantire sempre almeno 2 suggerimenti concreti
  if (candidates.length < 2) {
    if (avgPerimDef <= avgPostDef + 2) {
      candidates.push({
        id: 'attack_perimeter',
        severity: 'medium',
        title: 'Spazi sul Perimetro Sfruttabili',
        metricBadge: `Dif. Perim. ${Math.round(avgPerimDef)}`,
        detail: `La difesa sugli esterni di ${opponent.shortName} concede vantaggi dal palleggio e sugli scarichi perimetrali.`,
        counterLabel: 'Tiro da 3 + Motion',
        tacticsPatch: {
          offensiveFocus: 'Tiro da 3',
        },
      });
    } else {
      candidates.push({
        id: 'pnr_exploitation',
        severity: 'medium',
        title: 'Sfrutta il Pick & Roll Centrale',
        metricBadge: `Dif. Post ${Math.round(avgPostDef)}`,
        detail: `Portare i lunghi avversari lontano dal canestro sul Pick & Roll apre linee di passaggio e tiri dal gomito.`,
        counterLabel: 'Pick & Roll + Difesa Fisica',
        tacticsPatch: {
          offensiveFocus: 'Pick & Roll',
          defensiveIntensity: 'Fisica',
        },
      });
    }
  }

  if (candidates.length < 2) {
    candidates.push({
      id: 'balanced_control',
      severity: 'medium',
      title: 'Controllo Possessi & Disciplina',
      metricBadge: `OVR ${Math.round(pool.reduce((s, p) => s + p.overall, 0) / n)}`,
      detail: `Limitare le palle perse e garantire rientri ordinati mantiene l’inerzia dalla nostra parte nei momenti chiave.`,
      counterLabel: 'Ritmo Bilanciato + Rientro Difensivo',
      tacticsPatch: {
        pace: 'Bilanciato',
        reboundPolicy: 'Rientro Difensivo',
      },
    });
  }

  const findings = candidates.slice(0, 3);
  const assistantBase = computeAssistantTactics(userTeam, opponent).tactics;

  const combinedPatch: Partial<Tactics> = {
    defense: assistantBase.defense,
    pnrCoverage: assistantBase.pnrCoverage,
    opponentGamePlan: assistantBase.opponentGamePlan,
  };
  for (const f of findings) {
    Object.assign(combinedPatch, f.tacticsPatch);
  }

  const summaryLabel = findings.map((f) => f.counterLabel).join(' • ');

  return {
    findings,
    combinedPatch,
    summaryLabel,
  };
}
