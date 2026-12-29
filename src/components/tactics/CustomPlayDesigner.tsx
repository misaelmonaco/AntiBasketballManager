import React, { useCallback, useMemo, useState } from 'react';
import { CustomPlay, PlayPoint, Position, Tactics } from '../../types';
import {
  analyzeCustomPlay,
  clonePositions,
  createCustomPlayFromTemplate,
  getEffectivePasses,
  getEffectiveScreens,
  getEffectiveSteps,
  MAX_PLAY_STEPS,
  MIN_PLAY_STEPS,
  PlayTemplateKey,
  syncCustomPlayFields,
} from '../../engine/customPlayEngine';
import { CustomPlayLibrarySidebar } from './CustomPlayLibrarySidebar';
import { CustomPlayTimelineBar } from './CustomPlayTimelineBar';
import { BoardTheme } from './halfCourtRenderer';
import { usePlayHistory } from './usePlayHistory';
import { PlayDesignerToolbar } from './PlayDesignerToolbar';
import { PlayUsageSettings } from './PlayUsageSettings';
import { PlayDrawingArea } from './PlayDrawingArea';

interface CustomPlayDesignerProps {
  customPlays: CustomPlay[];
  onUpdateTactics: (patch: Partial<Tactics>) => void;
}

export const CustomPlayDesigner: React.FC<CustomPlayDesignerProps> = ({
  customPlays,
  onUpdateTactics,
}) => {
  const [selectedId, setSelectedId] = useState<string>(customPlays[0]?.id ?? '');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [theme, setTheme] = useState<BoardTheme>('parquet');
  const [previewing, setPreviewing] = useState<boolean>(false);
  const [previewSpeed, setPreviewSpeed] = useState<number>(1);
  const [showDefenders, setShowDefenders] = useState<boolean>(false);
  const savePlays = useCallback(
    (plays: CustomPlay[]) => onUpdateTactics({ customPlays: plays }),
    [onUpdateTactics]
  );
  const { commit, undo, redo, canUndo, canRedo } = usePlayHistory(customPlays, savePlays);

  const activePlay =
    customPlays.find((p) => p.id === selectedId) ?? customPlays[0] ?? null;

  const activeSteps = useMemo(
    () => (activePlay ? getEffectiveSteps(activePlay) : []),
    [activePlay]
  );
  const safeStepIdx = Math.min(activeStepIdx, Math.max(0, activeSteps.length - 1));

  const activePasses = useMemo(
    () => (activePlay ? getEffectivePasses(activePlay) : []),
    [activePlay]
  );
  const activeScreens = useMemo(
    () => (activePlay ? getEffectiveScreens(activePlay) : []),
    [activePlay]
  );

  const analysis = useMemo(
    () => (activePlay ? analyzeCustomPlay(activePlay) : null),
    [activePlay]
  );

  const updatePlay = (updated: CustomPlay, mergeKey?: string) => {
    commit(
      customPlays.map((p) => (p.id === updated.id ? updated : p)),
      mergeKey
    );
  };

  const handleAddTemplate = (key: PlayTemplateKey) => {
    const newPlay = createCustomPlayFromTemplate(key);
    commit([...customPlays, newPlay]);
    setSelectedId(newPlay.id);
    setActiveStepIdx(0);
    setPreviewing(false);
  };

  const handleDuplicate = (play: CustomPlay) => {
    const copy: CustomPlay = {
      ...JSON.parse(JSON.stringify(play)),
      id: `cplay_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${play.name} (Copia)`.slice(0, 36),
    };
    commit([...customPlays, copy]);
    setSelectedId(copy.id);
    setActiveStepIdx(0);
    setPreviewing(false);
  };

  const handleDelete = (id: string) => {
    const next = customPlays.filter((p) => p.id !== id);
    commit(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? '');
      setActiveStepIdx(0);
    }
  };

  const handleImportPlays = (imported: CustomPlay[]) => {
    const merged = [...customPlays, ...imported];
    commit(merged);
    setSelectedId(imported[0].id);
    setActiveStepIdx(0);
    setPreviewing(false);
  };

  const handlePositionChange = (
    targetStepIdx: number,
    role: Position,
    pt: PlayPoint
  ) => {
    if (!activePlay) return;
    const currentSteps = getEffectiveSteps(activePlay);
    if (!currentSteps[targetStepIdx]) return;
    const samePt = (a: PlayPoint, b: PlayPoint) => a.x === b.x && a.y === b.y;
    const oldPt = currentSteps[targetStepIdx].positions[role];

    const nextSteps = currentSteps.map((st) => ({
      ...st,
      positions: clonePositions(st.positions),
    }));
    nextSteps[targetStepIdx].positions[role] = pt;

    for (let k = targetStepIdx + 1; k < nextSteps.length; k++) {
      if (samePt(nextSteps[k].positions[role], oldPt)) {
        nextSteps[k].positions[role] = { ...pt };
      } else {
        break;
      }
    }

    updatePlay(
      syncCustomPlayFields({
        ...activePlay,
        steps: nextSteps,
      })
    );
  };

  const handleAddStep = () => {
    if (!activePlay) return;
    const currentSteps = getEffectiveSteps(activePlay);
    if (currentSteps.length >= MAX_PLAY_STEPS) return;
    const nextSteps = [
      ...currentSteps.map((s) => ({ ...s, positions: clonePositions(s.positions) })),
      {
        id: `step_${Date.now()}_${currentSteps.length}`,
        positions: clonePositions(currentSteps[currentSteps.length - 1].positions),
      },
    ];
    updatePlay(
      syncCustomPlayFields({
        ...activePlay,
        steps: nextSteps,
      })
    );
    setActiveStepIdx(nextSteps.length - 1);
    setPreviewing(false);
  };

  const handleInsertStepAfter = (afterIdx: number) => {
    if (!activePlay) return;
    const currentSteps = getEffectiveSteps(activePlay);
    if (currentSteps.length >= MAX_PLAY_STEPS) return;
    const insertAt = Math.min(currentSteps.length, afterIdx + 1);
    const clonedSteps = currentSteps.map((s) => ({
      ...s,
      positions: clonePositions(s.positions),
    }));
    const newStep = {
      id: `step_${Date.now()}_${insertAt}`,
      positions: clonePositions(clonedSteps[afterIdx].positions),
    };
    const nextSteps = [
      ...clonedSteps.slice(0, insertAt),
      newStep,
      ...clonedSteps.slice(insertAt),
    ];

    const shiftedPasses = getEffectivePasses(activePlay).map((p) => ({
      ...p,
      stepIndex: p.stepIndex >= insertAt ? p.stepIndex + 1 : p.stepIndex,
    }));
    const shiftedScreens = getEffectiveScreens(activePlay).map((s) => ({
      ...s,
      stepIndex: s.stepIndex >= insertAt ? s.stepIndex + 1 : s.stepIndex,
    }));

    updatePlay(
      syncCustomPlayFields({
        ...activePlay,
        steps: nextSteps,
        passes: shiftedPasses,
        screens: shiftedScreens,
      })
    );
    setActiveStepIdx(insertAt);
    setPreviewing(false);
  };

  const handleDeleteStep = (deleteIdx: number) => {
    if (!activePlay) return;
    const currentSteps = getEffectiveSteps(activePlay);
    if (deleteIdx < 1 || currentSteps.length <= MIN_PLAY_STEPS) return;

    const nextSteps = currentSteps
      .filter((_, idx) => idx !== deleteIdx)
      .map((s) => ({ ...s, positions: clonePositions(s.positions) }));

    const nextPasses = getEffectivePasses(activePlay)
      .filter((p) => p.stepIndex !== deleteIdx)
      .map((p) => ({
        ...p,
        stepIndex: p.stepIndex > deleteIdx ? p.stepIndex - 1 : p.stepIndex,
      }));
    const nextScreens = getEffectiveScreens(activePlay)
      .filter((s) => s.stepIndex !== deleteIdx)
      .map((s) => ({
        ...s,
        stepIndex: s.stepIndex > deleteIdx ? s.stepIndex - 1 : s.stepIndex,
      }));

    updatePlay(
      syncCustomPlayFields({
        ...activePlay,
        steps: nextSteps,
        passes: nextPasses,
        screens: nextScreens,
      })
    );
    const nextSafe = Math.min(
      nextSteps.length - 1,
      safeStepIdx >= deleteIdx ? Math.max(0, safeStepIdx - 1) : safeStepIdx
    );
    setActiveStepIdx(nextSafe);
    setPreviewing(false);
  };

  const handleAlignFromPrevious = () => {
    if (!activePlay || safeStepIdx <= 0) return;
    const currentSteps = getEffectiveSteps(activePlay);
    const nextSteps = currentSteps.map((s) => ({
      ...s,
      positions: clonePositions(s.positions),
    }));
    nextSteps[safeStepIdx].positions = clonePositions(nextSteps[safeStepIdx - 1].positions);
    updatePlay(
      syncCustomPlayFields({
        ...activePlay,
        steps: nextSteps,
      })
    );
  };

  const handleResetPlayToBlank = () => {
    if (!activePlay) return;
    const blank = createCustomPlayFromTemplate('blank', activePlay.name);
    updatePlay({
      ...blank,
      id: activePlay.id,
      active: activePlay.active,
    });
    setActiveStepIdx(0);
    setPreviewing(false);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      <CustomPlayLibrarySidebar
        customPlays={customPlays}
        selectedPlayId={activePlay?.id ?? null}
        onSelectPlay={(id) => {
          setSelectedId(id);
          setActiveStepIdx(0);
          setPreviewing(false);
        }}
        onAddTemplate={handleAddTemplate}
        onDuplicatePlay={handleDuplicate}
        onDeletePlay={handleDelete}
        onTogglePlayActive={(cp) => updatePlay({ ...cp, active: !cp.active })}
        onImportPlays={handleImportPlays}
      />

      {/* Colonna Destra: Lavagna Interattiva */}
      <div className="xl:col-span-9 fm-card rounded-2xl p-5 space-y-4">
        {!activePlay || !analysis ? (
          <div className="h-full flex flex-col items-center justify-center py-16 text-center space-y-3">
            <p className="text-sm text-slate-300 font-semibold">
              Seleziona uno schema esistente o creane uno nuovo da zero o da modello base.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => handleAddTemplate('blank')}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                + Disegna Schema da Zero
              </button>
              <button
                type="button"
                onClick={() => handleAddTemplate('horns')}
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                Parti da Modello Horns
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Barra Nome + Anteprima + Tema */}
            <PlayDesignerToolbar
              activePlay={activePlay}
              updatePlay={updatePlay}
              handleResetPlayToBlank={handleResetPlayToBlank}
              setPreviewing={setPreviewing}
              previewing={previewing}
            />

            <CustomPlayTimelineBar
              steps={activeSteps}
              safeStepIdx={safeStepIdx}
              previewing={previewing}
              shooterRole={activePlay.shooterRole}
              passes={activePasses}
              screens={activeScreens}
              onSelectStep={(idx) => {
                setActiveStepIdx(idx);
                setPreviewing(false);
              }}
              onAddStep={handleAddStep}
              onDeleteStep={handleDeleteStep}
              onInsertStepAfter={handleInsertStepAfter}
              onAlignFromPrevious={handleAlignFromPrevious}
            />

            {/* Regia Coach: Situazione Automatica, Frequenza & Resa Stagionale */}
            <PlayUsageSettings activePlay={activePlay} updatePlay={updatePlay} />

            {/* Area Disegno: Canvas + Controlli della Fase */}
            <PlayDrawingArea
              undo={undo}
              canUndo={canUndo}
              redo={redo}
              canRedo={canRedo}
              updatePlay={updatePlay}
              activePlay={activePlay}
              showDefenders={showDefenders}
              setShowDefenders={setShowDefenders}
              setPreviewSpeed={setPreviewSpeed}
              previewSpeed={previewSpeed}
              setTheme={setTheme}
              theme={theme}
              safeStepIdx={safeStepIdx}
              previewing={previewing}
              handlePositionChange={handlePositionChange}
              analysis={analysis}
            />
          </>
        )}
      </div>
    </div>
  );
};
