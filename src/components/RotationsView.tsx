import React, { useState } from 'react';
import {
  ArrowLeftRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HeartPulse,
  RotateCcw,
  Sparkles,
  UserCog,
  X,
} from 'lucide-react';
import { AssistantRotationDepth } from '../engine/assistantRotationEngine';
import { estimatePositionMinutes } from '../engine/ratings';
import { useGameStore } from '../store/gameStore';
import { Player, Position } from '../types';
import { PageHeader } from './PageHeader';
import { RotationsStarterGrid } from './rotations/RotationsStarterGrid';
import { LineupStatsPanel } from './stats/LineupStatsPanel';
import { RotationsBenchList } from './rotations/RotationsBenchList';
import { RotationsReservesGrid } from './rotations/RotationsReservesGrid';
import { RotationPresetsBar } from './rotations/RotationPresetsBar';

const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

function assignStartersToFiveSlots(starters: Player[]): { pos: Position; player: Player | null }[] {
  const remaining = [...starters];
  const assigned = new Map<Position, Player>();

  for (const pos of POSITIONS) {
    const idx = remaining.findIndex((p) => p.starterSlot === pos);
    if (idx !== -1) {
      assigned.set(pos, remaining[idx]);
      remaining.splice(idx, 1);
    }
  }
  for (const pos of POSITIONS) {
    if (assigned.has(pos)) continue;
    const idx = remaining.findIndex((p) => p.primaryPosition === pos);
    if (idx !== -1) {
      assigned.set(pos, remaining[idx]);
      remaining.splice(idx, 1);
    }
  }
  for (const pos of POSITIONS) {
    if (assigned.has(pos)) continue;
    const idx = remaining.findIndex((p) => p.secondaryPosition === pos);
    if (idx !== -1) {
      assigned.set(pos, remaining[idx]);
      remaining.splice(idx, 1);
    }
  }
  for (const pos of POSITIONS) {
    if (assigned.has(pos)) continue;
    const next = remaining.shift();
    if (next) assigned.set(pos, next);
  }

  return POSITIONS.map((pos) => ({ pos, player: assigned.get(pos) ?? null }));
}

export const RotationsView: React.FC = () => {
  const {
    career,
    swapRotationPlayers,
    assignPlayerToStarterSlot,
    moveBenchPlayerOrder,
    updatePlayerTargetMinutes,
    togglePlayerRotationLock,
    autoBalanceMinutes,
    applyAssistantRotation,
    autoAdjustForInjuries,
    zeroAllMinutes,
    saveRotationPreset,
    loadRotationPreset,
    deleteRotationPreset,
    openPlayerProfile,
    setActiveTab,
  } = useGameStore();

  const [assistantRotationSize, setAssistantRotationSize] =
    useState<AssistantRotationDepth>(9);
  const [draggedPlayerId, setDraggedPlayerId] = useState<string | null>(null);
  const [dropOverKey, setDropOverKey] = useState<string | null>(null);
  const [selectedMovePlayerId, setSelectedMovePlayerId] = useState<string | null>(null);

  if (!career) return null;
  const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
  const assistantStaff = userTeam.staff?.assistant_coach;
  const assistantRating = assistantStaff?.rating ?? 58;
  const assistantTitle = assistantStaff
    ? `${assistantStaff.firstName} ${assistantStaff.lastName} (VAL ${assistantRating})`
    : `Vice Allenatore (VAL ${assistantRating})`;

  const starters = userTeam.roster.filter((p) => p.rosterSlot === 'starter');
  const bench = userTeam.roster
    .filter((p) => p.rosterSlot === 'bench')
    .sort((a, b) => (a.benchOrder ?? 99) - (b.benchOrder ?? 99) || b.overall - a.overall);
  const reserves = userTeam.roster
    .filter((p) => p.rosterSlot === 'reserve')
    .sort((a, b) => a.injuryWeeks - b.injuryWeeks || b.overall - a.overall);
  const active = [...starters, ...bench];
  const injuredInActive = active.filter((p) => p.injuryWeeks > 0);
  const selectedMovePlayer = selectedMovePlayerId
    ? userTeam.roster.find((p) => p.id === selectedMovePlayerId) ?? null
    : null;

  const handleDragStartPlayer = (e: React.DragEvent, playerId: string) => {
    e.dataTransfer.setData('text/plain', playerId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedPlayerId(playerId);
  };

  const handleDragEnd = () => {
    setDraggedPlayerId(null);
    setDropOverKey(null);
  };

  const handleDropOnStarterSlot = (e: React.DragEvent, pos: Position) => {
    e.preventDefault();
    const sourceId = draggedPlayerId || e.dataTransfer.getData('text/plain');
    if (sourceId) assignPlayerToStarterSlot(sourceId, pos);
    handleDragEnd();
  };

  const handleDropOnPlayer = (e: React.DragEvent, targetPlayerId: string) => {
    e.preventDefault();
    const sourceId = draggedPlayerId || e.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetPlayerId) {
      swapRotationPlayers(sourceId, targetPlayerId);
    }
    handleDragEnd();
  };

  const handleMoveClickStarterSlot = (pos: Position, currentOccupant: Player | null) => {
    if (!selectedMovePlayerId) return;
    if (!currentOccupant || currentOccupant.id !== selectedMovePlayerId) {
      assignPlayerToStarterSlot(selectedMovePlayerId, pos);
    }
    setSelectedMovePlayerId(null);
  };

  const handleMoveClickPlayer = (targetPlayerId: string) => {
    if (!selectedMovePlayerId) return;
    if (selectedMovePlayerId !== targetPlayerId) {
      swapRotationPlayers(selectedMovePlayerId, targetPlayerId);
    }
    setSelectedMovePlayerId(null);
  };

  const toggleSelectMove = (playerId: string) => {
    setSelectedMovePlayerId((cur) => (cur === playerId ? null : playerId));
  };

  const healthyReserves = reserves.filter((p) => p.injuryWeeks === 0);
  const healthyPromotable = [...bench, ...healthyReserves];

  const totalMinutes = active.reduce((sum, p) => sum + (p.targetMinutes ?? 0), 0);
  const starterSlots = assignStartersToFiveSlots(starters);

  const posMinutes = estimatePositionMinutes(starterSlots, bench);

  const isExact200 = totalMinutes === 200;

  return (
    <div className="p-6 space-y-3 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Area Tecnica"
        title="Rotazioni & Minutaggio"
        right={
          <>
            {injuredInActive.length > 0 && (
              <button
                onClick={autoAdjustForInjuries}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-200 text-xs font-extrabold transition-colors cursor-pointer"
              >
                <HeartPulse className="w-3.5 h-3.5 text-red-400" />
                Adatta per Infortuni ({injuredInActive.length})
              </button>
            )}
            <div className="inline-flex items-center rounded-xl bg-slate-900 border border-slate-700 overflow-hidden">
              <select
                value={assistantRotationSize}
                onChange={(e) =>
                  setAssistantRotationSize(Number(e.target.value) as AssistantRotationDepth)
                }
                title="Numero di giocatori coinvolti nella rotazione del Vice"
                aria-label="Numero giocatori rotazione del Vice"
                className="px-2.5 py-2 bg-slate-950 border-r border-slate-700 text-xs font-bold text-slate-200 focus:outline-none cursor-pointer"
              >
                {([8, 9, 10, 11, 12] as const).map((n) => (
                  <option key={n} value={n}>
                    {n} uomini
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => applyAssistantRotation(assistantRotationSize)}
                title={`Fai scegliere quintetto, panchina e minutaggi a ${assistantTitle}`}
                className="flex items-center gap-1.5 px-3 py-2 hover:bg-slate-800 text-slate-100 text-xs font-bold transition-colors cursor-pointer"
              >
                <UserCog className="w-3.5 h-3.5 text-sky-400" />
                <span>Rotazione del Vice</span>
              </button>
            </div>
            <button
              onClick={autoBalanceMinutes}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Bilancia minuti
            </button>
            <button
              onClick={zeroAllMinutes}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Azzera
            </button>
          </>
        }
      />

      <RotationPresetsBar
        presets={userTeam.rotationPresets}
        roster={userTeam.roster}
        onSaveSlot={saveRotationPreset}
        onLoadSlot={loadRotationPreset}
        onDeleteSlot={deleteRotationPreset}
      />

      {active.length !== 12 && (
        <div className="p-4 rounded-2xl bg-red-950/30 border border-red-800/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-red-200">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <span>
              Hai attualmente <strong>{active.length}/12</strong> giocatori convocati A Referto.
              Seleziona esattamente 12 giocatori nella scheda <strong>Roster</strong>.
            </span>
          </div>
          <button
            onClick={() => setActiveTab('roster')}
            className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
          >
            Vai a Roster
          </button>
        </div>
      )}

      {/* Resta visibile mentre si scorre: i minuti si regolano vedendo sempre il totale */}
      <div className="sticky -top-6 z-20 space-y-2">
        <div className="fm-card rounded-2xl px-4 py-2.5 space-y-2 shadow-lg shadow-black/40">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white" aria-live="polite">
              {isExact200 ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <Clock className="w-4 h-4 text-amber-400" />
              )}
              <span className="tabular-nums">{totalMinutes} / 200 minuti</span>
              {!isExact200 && (
                <span
                  className={`text-xs font-semibold ${
                    totalMinutes > 200 ? 'text-red-300' : 'text-amber-300'
                  }`}
                >
                  {totalMinutes < 200
                    ? `ne mancano ${200 - totalMinutes}`
                    : `${totalMinutes - 200} di troppo`}
                </span>
              )}
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              title="Minuti stimati per ruolo su 40: i titolari contano nel loro slot, la panchina per tre quarti nel primo ruolo e un quarto nel secondo"
            >
              <span className="text-xs text-slate-400 mr-0.5">Copertura ruoli</span>
              {POSITIONS.map((pos) => {
                const mins = posMinutes[pos];
                const low = mins < 25;
                return (
                  <span
                    key={pos}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-semibold tabular-nums ${
                      low
                        ? 'bg-red-500/15 border-red-500/40 text-red-300'
                        : 'bg-slate-950 border-slate-800 text-slate-200'
                    }`}
                  >
                    {low && <AlertTriangle className="w-3 h-3" aria-label="Copertura bassa" />}
                    {pos} {mins}/40
                  </span>
                );
              })}
            </div>
          </div>

          <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                isExact200
                  ? 'bg-emerald-500'
                  : totalMinutes > 200
                  ? 'bg-red-500'
                  : 'bg-amber-500'
              }`}
              style={{ width: `${Math.min(100, Math.round((totalMinutes / 200) * 100))}%` }}
            />
          </div>
        </div>

        {selectedMovePlayer && (
          <div className="px-4 py-2 rounded-xl bg-[#2b1c12] border border-orange-500/50 shadow-lg shadow-black/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-orange-100">
              <ArrowLeftRight className="w-4 h-4 text-orange-400 shrink-0" />
              <span>
                <strong>Modalità Spostamento:</strong> clicca sullo slot di destinazione per spostare{' '}
                <strong className="text-white">
                  {selectedMovePlayer.firstName} {selectedMovePlayer.lastName}
                </strong>{' '}
                ({selectedMovePlayer.primaryPosition} • OVR {selectedMovePlayer.overall}).
              </span>
            </div>
            <button
              onClick={() => setSelectedMovePlayerId(null)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Annulla
            </button>
          </div>
        )}
      </div>

      <RotationsStarterGrid
        starterSlots={starterSlots}
        starters={starters}
        bench={bench}
        healthyReserves={healthyReserves}
        healthyPromotable={healthyPromotable}
        draggedPlayerId={draggedPlayerId}
        dropOverKey={dropOverKey}
        selectedMovePlayerId={selectedMovePlayerId}
        onDragStartPlayer={handleDragStartPlayer}
        onDragEnd={handleDragEnd}
        onSetDropOverKey={setDropOverKey}
        onDropOnStarterSlot={handleDropOnStarterSlot}
        onMoveClickStarterSlot={handleMoveClickStarterSlot}
        onToggleSelectMove={toggleSelectMove}
        onOpenProfile={openPlayerProfile}
        onUpdateMinutes={updatePlayerTargetMinutes}
        onToggleRotationLock={togglePlayerRotationLock}
        onAssignToStarterSlot={assignPlayerToStarterSlot}
        onSwapPlayers={swapRotationPlayers}
      />

      <RotationsBenchList
        bench={bench}
        starterSlots={starterSlots}
        healthyReserves={healthyReserves}
        draggedPlayerId={draggedPlayerId}
        dropOverKey={dropOverKey}
        selectedMovePlayerId={selectedMovePlayerId}
        onDragStartPlayer={handleDragStartPlayer}
        onDragEnd={handleDragEnd}
        onSetDropOverKey={setDropOverKey}
        onDropOnPlayer={handleDropOnPlayer}
        onMoveClickPlayer={handleMoveClickPlayer}
        onToggleSelectMove={toggleSelectMove}
        onMoveBenchOrder={moveBenchPlayerOrder}
        onOpenProfile={openPlayerProfile}
        onUpdateMinutes={updatePlayerTargetMinutes}
        onToggleRotationLock={togglePlayerRotationLock}
        onAssignToStarterSlot={assignPlayerToStarterSlot}
        onSwapPlayers={swapRotationPlayers}
      />

      <RotationsReservesGrid
        reserves={reserves}
        starterSlots={starterSlots}
        bench={bench}
        draggedPlayerId={draggedPlayerId}
        dropOverKey={dropOverKey}
        selectedMovePlayerId={selectedMovePlayerId}
        onDragStartPlayer={handleDragStartPlayer}
        onDragEnd={handleDragEnd}
        onSetDropOverKey={setDropOverKey}
        onDropOnPlayer={handleDropOnPlayer}
        onMoveClickPlayer={handleMoveClickPlayer}
        onToggleSelectMove={toggleSelectMove}
        onOpenProfile={openPlayerProfile}
        onAssignToStarterSlot={assignPlayerToStarterSlot}
        onSwapPlayers={swapRotationPlayers}
      />

      {(userTeam.lineupStats?.length ?? 0) > 0 && (
        <LineupStatsPanel
          teams={[userTeam]}
          defaultTeamId={userTeam.id}
          compact
          onOpenPlayerProfile={openPlayerProfile}
        />
      )}
    </div>
  );
};
