import React, { useMemo } from 'react';
import { MapPin, Swords, X } from 'lucide-react';
import { computeAssistantTactics } from '../engine/assistantCoachTactics';
import { formatItalianDate } from '../engine/calendarUtils';
import { buildUnrestrictedEuroTeam, getNextUserEuroMatch } from '../engine/competitionsEngine';
import { getNextUserNationalCupMatch } from '../engine/nationalCupEngine';
import { buildOpponentTacticalReport } from '../engine/opponentReportEngine';
import { validateRoster6Plus6 } from '../engine/ratings';
import { getNextPlayoffGameTeams, getSeriesGameLabel } from '../engine/seasonEngine';
import { useGameStore } from '../store/gameStore';
import { Player, Position, Team } from '../types';
import { PreMatchAssistantSidebar } from './match/PreMatchAssistantSidebar';
import { PreMatchFooter } from './match/PreMatchFooter';
import { PreMatchLineupsPanel } from './match/PreMatchLineupsPanel';

const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

function resolveFiveStarters(team: Team): Record<Position, Player | undefined> {
  const healthyStarters = team.roster.filter(
    (p) => p.rosterSlot === 'starter' && p.injuryWeeks === 0
  );
  const healthyActive = team.roster
    .filter((p) => p.rosterSlot !== 'reserve' && p.injuryWeeks === 0)
    .sort((a, b) => b.overall - a.overall);
  const pool =
    healthyStarters.length >= 5
      ? [...healthyStarters]
      : [
          ...healthyStarters,
          ...healthyActive.filter((p) => !healthyStarters.some((s) => s.id === p.id)),
        ].slice(0, 5);

  const remaining = [...pool];
  const out: Partial<Record<Position, Player>> = {};

  for (const pos of POSITIONS) {
    const idx = remaining.findIndex((p) => p.starterSlot === pos);
    if (idx !== -1) {
      out[pos] = remaining[idx];
      remaining.splice(idx, 1);
    }
  }
  for (const pos of POSITIONS) {
    if (out[pos]) continue;
    const idx = remaining.findIndex((p) => p.primaryPosition === pos);
    if (idx !== -1) {
      out[pos] = remaining[idx];
      remaining.splice(idx, 1);
    }
  }
  for (const pos of POSITIONS) {
    if (out[pos]) continue;
    const idx = remaining.findIndex((p) => p.secondaryPosition === pos);
    if (idx !== -1) {
      out[pos] = remaining[idx];
      remaining.splice(idx, 1);
    }
  }
  for (const pos of POSITIONS) {
    if (out[pos]) continue;
    const next = remaining.shift();
    if (next) out[pos] = next;
  }

  return out as Record<Position, Player | undefined>;
}

function avgBenchOvr(team: Team): number {
  const bench = team.roster
    .filter((p) => p.rosterSlot === 'bench' && p.injuryWeeks === 0)
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 5);
  if (bench.length === 0) return 65;
  return Math.round(bench.reduce((s, p) => s + p.overall, 0) / bench.length);
}

export const PreMatchBriefingModal: React.FC = () => {
  const {
    career,
    preMatchModalOpen,
    closePreMatchModal,
    startUserMatch,
    applyAssistantTacticsNow,
    updateTactics,
    openPlayerProfile,
    setActiveTab,
    setToast,
  } = useGameStore();

  const matchContext = useMemo(() => {
    if (!career) return null;
    const userTeam = career.teams.find((t) => t.id === career.userTeamId);
    if (!userTeam) return null;

    const nextCup = getNextUserNationalCupMatch(career);
    const nextEuro = getNextUserEuroMatch(career);
    const playCupFirst =
      Boolean(nextCup) &&
      (!nextEuro || (nextCup!.match.date ?? '') <= (nextEuro.match.date ?? ''));

    if (playCupFirst && nextCup) {
      const isHome = nextCup.match.homeTeamId === userTeam.id;
      const opponent = career.teams.find(
        (t) => t.id === (isHome ? nextCup.match.awayTeamId : nextCup.match.homeTeamId)
      );
      if (opponent) {
        const dt = nextCup.match.date
          ? ` • ${formatItalianDate(nextCup.match.date)}`
          : '';
        return {
          userTeam,
          opponent,
          isHome,
          isEuroMatch: false,
          label: `${nextCup.cupName} • ${nextCup.match.stage}${dt}`,
          arena: 'Campo Neutro (Final Eight)',
        };
      }
    }

    if (nextEuro) {
      const isHome = nextEuro.match.homeTeamId === userTeam.id;
      const rawOpp = career.teams.find(
        (t) => t.id === (isHome ? nextEuro.match.awayTeamId : nextEuro.match.homeTeamId)
      );
      if (rawOpp) {
        const opponent = buildUnrestrictedEuroTeam(rawOpp);
        const grp = nextEuro.match.group ? ` • Gir. ${nextEuro.match.group}` : '';
        const dt = nextEuro.match.date ? ` • ${formatItalianDate(nextEuro.match.date)}` : '';
        return {
          userTeam,
          opponent,
          isHome,
          isEuroMatch: true,
          label: `${nextEuro.compName}${grp} • Giornata ${nextEuro.match.round}${dt}`,
          arena: (isHome ? userTeam : opponent).arena,
        };
      }
    }

    if (career.phase === 'regular') {
      const g = career.schedule.find(
        (x) =>
          x.round === career.currentRound &&
          !x.played &&
          (x.homeTeamId === userTeam.id || x.awayTeamId === userTeam.id)
      );
      if (!g) return null;
      const isHome = g.homeTeamId === userTeam.id;
      const opp = career.teams.find(
        (t) => t.id === (isHome ? g.awayTeamId : g.homeTeamId)
      );
      if (!opp) return null;
      return {
        userTeam,
        opponent: opp,
        isHome,
        isEuroMatch: false,
        label: `Regular Season • Giornata ${career.currentRound}`,
        arena: (isHome ? userTeam : opp).arena,
      };
    }

    if (career.phase === 'playoffs') {
      const s = career.playoffs.find(
        (x) =>
          !x.winnerId &&
          (x.higherSeedId === userTeam.id || x.lowerSeedId === userTeam.id)
      );
      if (!s) return null;
      const { homeTeamId, awayTeamId } = getNextPlayoffGameTeams(s);
      const isHome = homeTeamId === userTeam.id;
      const opp = career.teams.find(
        (t) => t.id === (isHome ? awayTeamId : homeTeamId)
      );
      if (!opp) return null;
      return {
        userTeam,
        opponent: opp,
        isHome,
        isEuroMatch: false,
        label:
          s.bestOf === 1
            ? getSeriesGameLabel(s)
            : `${getSeriesGameLabel(s)} (Serie ${s.higherSeedWins}-${s.lowerSeedWins})`,
        arena: (isHome ? userTeam : opp).arena,
      };
    }

    return null;
  }, [career]);

  if (!preMatchModalOpen || !career || !matchContext) return null;

  const { userTeam, opponent, isHome, isEuroMatch, label, arena } = matchContext;
  const validation = validateRoster6Plus6(
    userTeam.roster,
    isEuroMatch ? 'EUR_REST' : userTeam.leagueId,
    userTeam.lbaRosterFormat
  );

  const userFive = resolveFiveStarters(userTeam);
  const oppFive = resolveFiveStarters(opponent);

  const userStartList = POSITIONS.map((pos) => userFive[pos]).filter(
    (p): p is Player => Boolean(p)
  );
  const oppStartList = POSITIONS.map((pos) => oppFive[pos]).filter(
    (p): p is Player => Boolean(p)
  );

  const userStartOvr =
    userStartList.length > 0
      ? Math.round(
          userStartList.reduce((s, p) => s + p.overall, 0) / userStartList.length
        )
      : 70;
  const oppStartOvr =
    oppStartList.length > 0
      ? Math.round(
          oppStartList.reduce((s, p) => s + p.overall, 0) / oppStartList.length
        )
      : 70;

  const userBenchOvr = avgBenchOvr(userTeam);
  const oppBenchOvr = avgBenchOvr(opponent);

  const assistantRec = computeAssistantTactics(userTeam, opponent);
  const opponentReport = buildOpponentTacticalReport(
    userTeam,
    opponent,
    career.schedule
  );
  const oppActive = opponent.roster.filter(
    (p) => p.rosterSlot !== 'reserve' && p.injuryWeeks === 0
  );
  const oppPool = oppActive.length > 0 ? oppActive : opponent.roster;
  const oppStar = [...oppPool].sort((a, b) => b.overall - a.overall)[0];
  const oppAvg3pt = Math.round(
    oppPool.reduce((s, p) => s + p.attributes.threePoint, 0) /
      Math.max(1, oppPool.length)
  );
  const oppAvgPostDef = Math.round(
    oppPool.reduce((s, p) => s + p.attributes.postDef, 0) /
      Math.max(1, oppPool.length)
  );
  const oppAvgPerimDef = Math.round(
    oppPool.reduce((s, p) => s + p.attributes.perimeterDef, 0) /
      Math.max(1, oppPool.length)
  );

  const weakSpotNote =
    oppAvgPostDef + 2 < oppAvgPerimDef
      ? `Area pitturata vulnerabile (Difesa Post media ${oppAvgPostDef}): sfrutta penetrazioni, roll profondi e post basso.`
      : `Difesa perimetrale attaccabile (Difesa Perim. media ${oppAvgPerimDef}): muovi la palla per costruire triple piedi per terra.`;

  const handleTipOff = () => {
    const res = startUserMatch();
    if (!res.ok && res.error) {
      setToast(res.error);
      return;
    }
    closePreMatchModal();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-6xl fm-modal rounded-3xl overflow-hidden flex flex-col max-h-[93vh]">
        {/* Top Broadcast Matchup Header */}
        <div className="relative px-6 py-4 border-b border-white/12 overflow-hidden shrink-0">
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 opacity-25"
            style={{
              clipPath: 'polygon(0 0, 100% 0, 82% 100%, 0% 100%)',
              background: `linear-gradient(90deg, ${userTeam.primaryColor}, transparent)`,
            }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-25"
            style={{
              clipPath: 'polygon(18% 0, 100% 0, 100% 100%, 0% 100%)',
              background: `linear-gradient(270deg, ${opponent.primaryColor}, transparent)`,
            }}
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/35 flex items-center justify-center text-orange-400">
                <Swords className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-orange-300">
                  <span>Briefing Pre-Partita • {label}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {arena} ({isHome ? 'Casa' : 'Trasferta'})
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                  Confronto Quintetti 5vs5 &amp; Report Tattico del Vice
                </h2>
              </div>
            </div>

            <button
              aria-label="Chiudi"
              type="button"
              onClick={closePreMatchModal}
              className="p-2 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] overflow-y-auto lg:overflow-hidden">
          <PreMatchLineupsPanel
            managerName={career.managerName}
            managerProfile={career.managerProfile}
            userTeam={userTeam}
            opponent={opponent}
            isHome={isHome}
            userFive={userFive}
            oppFive={oppFive}
            userStartOvr={userStartOvr}
            oppStartOvr={oppStartOvr}
            userBenchOvr={userBenchOvr}
            oppBenchOvr={oppBenchOvr}
            onOpenPlayerProfile={openPlayerProfile}
            onOpenRotations={() => {
              closePreMatchModal();
              setActiveTab('rotations');
            }}
            onOpenTactics={() => {
              closePreMatchModal();
              setActiveTab('tactics');
            }}
          />

          <PreMatchAssistantSidebar
            userTeam={userTeam}
            opponent={opponent}
            oppStar={oppStar}
            oppAvg3pt={oppAvg3pt}
            weakSpotNote={weakSpotNote}
            recommendedDefense={assistantRec.tactics.defense}
            recommendedPnrCoverage={assistantRec.tactics.pnrCoverage}
            opponentReport={opponentReport}
            onApplyAssistantTactics={applyAssistantTacticsNow}
            onUpdateTactics={updateTactics}
          />
        </div>

        <PreMatchFooter
          validation={validation}
          onFixRoster={() => {
            closePreMatchModal();
            setActiveTab('roster');
          }}
          onClose={closePreMatchModal}
          onTipOff={handleTipOff}
        />
      </div>
    </div>
  );
};
