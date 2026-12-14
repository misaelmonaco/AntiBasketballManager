import React from 'react';
import { Brain, Dumbbell, Flame, Shield, Star } from 'lucide-react';
import { getAttributeEstimate } from '../../engine/scoutingEngine';
import { Player } from '../../types';

function attrBadgeStyle(val: number): string {
  if (val >= 85) return 'bg-orange-500/20 text-orange-300 border-orange-500/40';
  if (val >= 75) return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  if (val >= 65) return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
  return 'bg-slate-900/90 text-slate-400 border-white/10';
}

export const StarRating: React.FC<{ value: number; max?: number }> = ({
  value,
  max = 100,
}) => {
  const scaled = Math.max(0.5, Math.min(5, Math.round((value / max) * 5 * 2) / 2));
  return (
    <div className="inline-flex items-center gap-0.5 shrink-0" title={`${scaled.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map((idx) => {
        const full = scaled >= idx;
        const half = !full && scaled >= idx - 0.5;
        return (
          <span key={idx} className="relative inline-block w-3 h-3">
            <Star className="w-3 h-3 text-slate-700" />
            {full && (
              <Star className="w-3 h-3 text-orange-400 fill-orange-400 absolute inset-0" />
            )}
            {half && (
              <span className="absolute inset-0 overflow-hidden w-1/2">
                <Star className="w-3 h-3 text-orange-400 fill-orange-400" />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
};

interface SkillRowProps {
  label: string;
  value: number;
  playerId: string;
  attrKey: string;
  isScouted: boolean;
  scoutRating: number;
}

const SkillRow: React.FC<SkillRowProps> = ({
  label,
  value,
  playerId,
  attrKey,
  isScouted,
  scoutRating,
}) => {
  const est = !isScouted
    ? getAttributeEstimate(value, playerId, attrKey, scoutRating)
    : null;
  const displayVal = isScouted ? `${value}` : `${est!.min}-${est!.max}`;
  const barVal = isScouted ? value : Math.round((est!.min + est!.max) / 2);

  return (
    <div className="py-1.5 border-b border-white/[0.05] last:border-b-0 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] text-slate-300 truncate">{label}</span>
        <span
          className={`px-1.5 py-0.5 rounded-md border font-mono text-[11px] font-extrabold leading-none ${
            isScouted ? attrBadgeStyle(value) : 'bg-slate-900 text-slate-400 border-white/10'
          }`}
        >
          {displayVal}
        </span>
      </div>
      <div className="w-full h-1 rounded-full bg-slate-950 overflow-hidden">
        <div
          className={`h-full rounded-full ${
            barVal >= 85
              ? 'bg-orange-400'
              : barVal >= 75
              ? 'bg-emerald-400'
              : barVal >= 65
              ? 'bg-sky-400'
              : 'bg-slate-600'
          }`}
          style={{ width: `${Math.min(100, barVal)}%` }}
        />
      </div>
    </div>
  );
};

interface PlayerSkillsGridProps {
  player: Player;
  isScouted: boolean;
  scoutRating: number;
  estimatedPotential: number;
  leadership: number;
  consistency: number;
  skillsIndex: number;
}

export const PlayerSkillsGrid: React.FC<PlayerSkillsGridProps> = ({
  player,
  isScouted,
  scoutRating,
  estimatedPotential,
  leadership,
  consistency,
  skillsIndex,
}) => {
  const attr = player.attributes;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4">
      {/* Offensive Skills */}
      <div className="xl:col-span-3 fm-card rounded-2xl p-4">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-orange-400 mb-3">
          <Flame className="w-4 h-4" />
          Fondamentali Offensivi
        </div>
        <SkillRow
          label="Passaggio & Visione"
          value={attr.passing}
          playerId={player.id}
          attrKey="passing"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Ball Handling"
          value={attr.ballHandling}
          playerId={player.id}
          attrKey="ballHandling"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Finalizzazione al Ferro"
          value={attr.finishing}
          playerId={player.id}
          attrKey="finishing"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Tiro dalla Media (2PT)"
          value={attr.twoPoint}
          playerId={player.id}
          attrKey="twoPoint"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Tiro da Tre Punti (3PT)"
          value={attr.threePoint}
          playerId={player.id}
          attrKey="threePoint"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Tiri Liberi (FT)"
          value={attr.freeThrow}
          playerId={player.id}
          attrKey="freeThrow"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
      </div>

      {/* Defensive Skills */}
      <div className="xl:col-span-3 fm-card rounded-2xl p-4">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-400 mb-3">
          <Shield className="w-4 h-4" />
          Impatto Difensivo
        </div>
        <SkillRow
          label="Difesa Perimetrale"
          value={attr.perimeterDef}
          playerId={player.id}
          attrKey="perimeterDef"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Difesa Interna / Post"
          value={attr.postDef}
          playerId={player.id}
          attrKey="postDef"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Palle Rubate"
          value={attr.steals}
          playerId={player.id}
          attrKey="steals"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Rimbalzi"
          value={attr.rebounding}
          playerId={player.id}
          attrKey="rebounding"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Stoppate"
          value={attr.blocks}
          playerId={player.id}
          attrKey="blocks"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
      </div>

      {/* Physical Skills */}
      <div className="xl:col-span-2 fm-card rounded-2xl p-4">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-400 mb-3">
          <Dumbbell className="w-4 h-4" />
          Atletismo
        </div>
        <SkillRow
          label="Esplosività"
          value={attr.athleticism}
          playerId={player.id}
          attrKey="athleticism"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Resistenza"
          value={attr.stamina}
          playerId={player.id}
          attrKey="stamina"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Condizione"
          value={player.condition}
          playerId={player.id}
          attrKey="condition"
          isScouted={true}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Potenziale"
          value={estimatedPotential}
          playerId={player.id}
          attrKey="potential"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
      </div>

      {/* Mental Skills */}
      <div className="xl:col-span-2 fm-card rounded-2xl p-4">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-purple-400 mb-3">
          <Brain className="w-4 h-4" />
          Mentalità
        </div>
        <SkillRow
          label="QI Cestistico"
          value={attr.basketballIQ}
          playerId={player.id}
          attrKey="basketballIQ"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Morale"
          value={player.morale}
          playerId={player.id}
          attrKey="morale"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Leadership"
          value={leadership}
          playerId={player.id}
          attrKey="leadership"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
        <SkillRow
          label="Costanza"
          value={consistency}
          playerId={player.id}
          attrKey="consistency"
          isScouted={isScouted}
          scoutRating={scoutRating}
        />
      </div>

      {/* Skills Index Gauge */}
      <div className="xl:col-span-2 fm-panel rounded-2xl p-4 flex flex-col items-center justify-center text-center">
        <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
          Indice Tecnico
        </div>
        <div className="font-broadcast text-5xl font-black text-transparent bg-clip-text bg-gradient-to-b from-orange-300 via-orange-400 to-amber-500 my-2 leading-none">
          {isScouted ? skillsIndex : '?'}
        </div>
        <div className="w-full bg-slate-950 border border-white/10 rounded-full h-2.5 p-0.5 overflow-hidden mb-2">
          <div
            className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 rounded-full transition-all"
            style={{ width: `${isScouted ? skillsIndex : 50}%` }}
          />
        </div>
        <div className="text-[10.5px] text-slate-400">
          {isScouted ? 'Media attributi chiave' : 'Invia osservatore'}
        </div>
      </div>
    </div>
  );
};
