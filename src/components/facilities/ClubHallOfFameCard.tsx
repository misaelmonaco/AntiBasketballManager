import React, { useMemo, useState } from 'react';
import { Award, Crown, Flame, Shirt, Trophy } from 'lucide-react';
import { getClubLegendCandidates } from '../../engine/clubHistoryEngine';
import { CareerSave, Team } from '../../types';

interface ClubHallOfFameCardProps {
  team: Team;
  career: CareerSave;
  onRetireJersey?: (playerId: string) => { ok: boolean; message: string };
}

export const ClubHallOfFameCard: React.FC<ClubHallOfFameCardProps> = ({
  team,
  career,
  onRetireJersey,
}) => {
  const history = team.clubHistory ?? { retiredJerseys: [], allTimeLeaders: {} };
  const candidates = useMemo(() => getClubLegendCandidates(team, career), [team, career]);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>(
    candidates[0]?.playerId ?? ''
  );

  const effectiveSelectedId =
    candidates.some((c) => c.playerId === selectedCandidateId)
      ? selectedCandidateId
      : candidates[0]?.playerId ?? '';

  const leaders = history.allTimeLeaders ?? {};

  return (
    <div className="fm-card rounded-2xl p-5 space-y-5 border border-amber-500/25">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-400 flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5" />
            Storia &amp; Leggende di Franchigia
          </div>
          <h3 className="font-display text-lg font-bold text-white mt-0.5">
            Hall of Fame, Record &amp; Maglie Ritirate — {team.name}
          </h3>
        </div>

        {onRetireJersey && candidates.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={effectiveSelectedId}
              onChange={(e) => setSelectedCandidateId(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-500"
            >
              {candidates.slice(0, 18).map((c) => (
                <option key={c.playerId} value={c.playerId}>
                  #{c.jerseyNumber} {c.playerName} ({c.position} • {c.seasonsWithClub} stg •{' '}
                  {c.totalPoints} pt)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => effectiveSelectedId && onRetireJersey(effectiveSelectedId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer transition-colors"
            >
              <Shirt className="w-3.5 h-3.5" />
              Ritira Maglia
            </button>
          </div>
        )}
      </div>

      {/* Stendardi Maglie Ritirate */}
      <div className="space-y-2">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
          Canotte al Soffitto di {team.arena} ({history.retiredJerseys.length})
        </div>
        {history.retiredJerseys.length === 0 ? (
          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs text-slate-400">
            Nessuna maglia ancora ritirata. Seleziona una bandiera o veterano del club per issare la sua canotta al palazzetto.
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            {history.retiredJerseys.map((rj) => (
              <div
                key={`${rj.playerId}_${rj.jerseyNumber}`}
                className="w-36 rounded-2xl p-3 border border-white/20 shadow-lg flex flex-col items-center text-center relative overflow-hidden"
                style={{
                  background: `linear-gradient(160deg, ${team.primaryColor}cc 0%, #090d18 85%)`,
                }}
              >
                <div
                  className="w-full h-1 rounded-full mb-2"
                  style={{ backgroundColor: team.secondaryColor }}
                />
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-white/75">
                  {rj.position} • {rj.retiredSeasonLabel}
                </div>
                <div className="font-broadcast text-3xl font-black text-white leading-none my-1">
                  #{rj.jerseyNumber}
                </div>
                <div className="text-xs font-bold text-white truncate w-full">
                  {rj.playerName}
                </div>
                <div className="text-[11px] font-mono text-amber-300 mt-1">
                  {rj.totalPoints} pt • {rj.totalGames} PG
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4 Record di Franchigia */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/90 space-y-1">
          <div className="text-[11px] font-bold uppercase text-orange-400 flex items-center gap-1">
            <Trophy className="w-3 h-3" />
            Marcatore All-Time
          </div>
          {leaders.points ? (
            <>
              <div className="text-sm font-extrabold text-white truncate">
                {leaders.points.playerName}
              </div>
              <div className="text-xs font-mono text-orange-300 font-bold">
                {leaders.points.value.toLocaleString('it-IT')} punti
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500">In attesa dati stagionali</div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/90 space-y-1">
          <div className="text-[11px] font-bold uppercase text-amber-400 flex items-center gap-1">
            <Flame className="w-3 h-3" />
            Record Singola Gara
          </div>
          {history.singleGameHighPoints ? (
            <>
              <div className="text-sm font-extrabold text-white truncate">
                {history.singleGameHighPoints.playerName} ({history.singleGameHighPoints.points} pt)
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                vs {history.singleGameHighPoints.opponentName} •{' '}
                {history.singleGameHighPoints.date}
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500">Nessuna gara registrata</div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/90 space-y-1">
          <div className="text-[11px] font-bold uppercase text-emerald-400 flex items-center gap-1">
            <Award className="w-3 h-3" />
            Vittoria Più Ampia
          </div>
          {history.biggestWin ? (
            <>
              <div className="text-sm font-extrabold text-white">
                +{history.biggestWin.margin} ({history.biggestWin.score})
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                vs {history.biggestWin.opponentName} • {history.biggestWin.date}
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500">Nessuna vittoria registrata</div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/90 space-y-1">
          <div className="text-[11px] font-bold uppercase text-sky-400 flex items-center gap-1">
            <Crown className="w-3 h-3" />
            Miglior Stagione
          </div>
          {history.bestSeasonRecord ? (
            <>
              <div className="text-sm font-extrabold text-white">
                {history.bestSeasonRecord.wins}V - {history.bestSeasonRecord.losses}P
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {history.bestSeasonRecord.seasonLabel} • {history.bestSeasonRecord.leagueName}
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500">Al termine della 1ª stagione</div>
          )}
        </div>
      </div>

      {(leaders.games || leaders.rebounds || leaders.assists) && (
        <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-800/80 text-[11px] text-slate-300">
          {leaders.games && (
            <span>
              Presenze: <b className="text-white">{leaders.games.playerName}</b> ({leaders.games.value} PG)
            </span>
          )}
          {leaders.rebounds && (
            <span>
              • Rimbalzi: <b className="text-white">{leaders.rebounds.playerName}</b> ({leaders.rebounds.value})
            </span>
          )}
          {leaders.assists && (
            <span>
              • Assist: <b className="text-white">{leaders.assists.playerName}</b> ({leaders.assists.value})
            </span>
          )}
        </div>
      )}
    </div>
  );
};
