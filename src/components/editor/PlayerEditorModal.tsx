import React, { useState } from 'react';
import { Dices, Sliders, X } from 'lucide-react';
import { PlayerAttributes } from '../../types';
import {
  createRandomCustomPlayerTemplate,
  CustomPlayerTemplate,
} from '../../services/editorDbService';
import { buildDefaultAttributesForTemplate } from '../../data/generator';
import { adaptAttributesToOverall, calculateOverall } from '../../engine/ratings';
import { PlayerIdentityFields } from './PlayerIdentityFields';
import { PlayerSkillsFields } from './PlayerSkillsFields';
import { PlayerEditorFooter } from './PlayerEditorFooter';

interface PlayerEditorModalProps {
  player: CustomPlayerTemplate;
  teamName: string;
  isNew?: boolean;
  destinationOptions?: {
    teams: { id: string; name: string }[];
    initialTarget: string; // teamId oppure '__FREE_AGENT__'
  };
  onSave: (updated: CustomPlayerTemplate, destinationId?: string) => void;
  onClose: () => void;
}

export const PlayerEditorModal: React.FC<PlayerEditorModalProps> = ({
  player,
  teamName,
  isNew = false,
  destinationOptions,
  onSave,
  onClose,
}) => {
  const defaultAttrs = buildDefaultAttributesForTemplate(
    player.primaryPosition,
    player.overall
  );

  const [draft, setDraft] = useState<CustomPlayerTemplate>(() => ({
    ...player,
    attributes: {
      ...defaultAttrs,
      ...(player.attributes ?? {}),
    },
  }));

  const [destinationId, setDestinationId] = useState<string>(
    destinationOptions?.initialTarget ?? '__FREE_AGENT__'
  );
  const [targetOvrInput, setTargetOvrInput] = useState<string>(String(player.overall));

  const attrs: PlayerAttributes = {
    ...defaultAttrs,
    ...(draft.attributes ?? {}),
  };

  const calculatedOvr = calculateOverall(attrs, draft.primaryPosition);

  const setAttr = (key: keyof PlayerAttributes, rawVal: number) => {
    const val = Math.max(30, Math.min(99, Math.round(rawVal || 30)));
    setDraft((prev) => ({
      ...prev,
      attributes: {
        ...defaultAttrs,
        ...(prev.attributes ?? {}),
        [key]: val,
      },
    }));
  };

  const handleAdaptToTargetOvr = (rawInput: string = targetOvrInput) => {
    const parsed = Math.max(30, Math.min(99, Math.round(Number(rawInput) || calculatedOvr)));
    const adapted = adaptAttributesToOverall(attrs, draft.primaryPosition, parsed);
    const actualOvr = calculateOverall(adapted, draft.primaryPosition);
    setTargetOvrInput(String(actualOvr));
    setDraft((prev) => ({
      ...prev,
      overall: actualOvr,
      attributes: adapted,
    }));
  };

  const handleRegenerateFromOvr = () => {
    const parsed = Math.max(30, Math.min(99, Math.round(Number(targetOvrInput) || draft.overall)));
    const baseAttrs = buildDefaultAttributesForTemplate(draft.primaryPosition, parsed);
    const exactAttrs = adaptAttributesToOverall(baseAttrs, draft.primaryPosition, parsed);
    const actualOvr = calculateOverall(exactAttrs, draft.primaryPosition);
    setTargetOvrInput(String(actualOvr));
    setDraft((prev) => ({
      ...prev,
      overall: actualOvr,
      attributes: exactAttrs,
    }));
  };

  const handleSyncOvrFromSkills = () => {
    setTargetOvrInput(String(calculatedOvr));
    setDraft((prev) => ({
      ...prev,
      overall: calculatedOvr,
    }));
  };

  const handleRandomizeAll = () => {
    const rnd = createRandomCustomPlayerTemplate();
    const baseAttrs = buildDefaultAttributesForTemplate(rnd.primaryPosition, rnd.overall);
    const exactAttrs = adaptAttributesToOverall(baseAttrs, rnd.primaryPosition, rnd.overall);
    const actualOvr = calculateOverall(exactAttrs, rnd.primaryPosition);
    setTargetOvrInput(String(actualOvr));
    setDraft({
      ...rnd,
      overall: actualOvr,
      attributes: exactAttrs,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-orange-400" />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {isNew ? 'Crea Nuovo Giocatore' : 'Editor Giocatore'} • {teamName}
              </div>
              <h3 className="text-base font-extrabold text-white">
                #{draft.jerseyNumber} {draft.firstName} {draft.lastName}
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRandomizeAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-extrabold cursor-pointer"
              title="Randomizza anagrafica, ruolo, fisico, contratto e tutte le skill"
            >
              <Dices className="w-3.5 h-3.5" />
              Randomizza Tutto
            </button>
            <button
              aria-label="Chiudi"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {destinationOptions && (
            <div className="bg-slate-950/70 border border-sky-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">
                  Destinazione Giocatore
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Scegli se inserire il giocatore nel roster di una squadra o nella lista Free Agency
                </div>
              </div>
              <select
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-sky-500 cursor-pointer min-w-[240px]"
              >
                <option value="__FREE_AGENT__">Free Agency (Svincolati)</option>
                {destinationOptions.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    Squadra: {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {/* Anagrafica & Ruolo */}
          <PlayerIdentityFields
            draft={draft}
            setDraft={setDraft}
            setTargetOvrInput={setTargetOvrInput}
          />

          {/* Skills / Attributi */}
          <PlayerSkillsFields
            draft={draft}
            calculatedOvr={calculatedOvr}
            targetOvrInput={targetOvrInput}
            setTargetOvrInput={setTargetOvrInput}
            handleAdaptToTargetOvr={handleAdaptToTargetOvr}
            handleRegenerateFromOvr={handleRegenerateFromOvr}
            handleSyncOvrFromSkills={handleSyncOvrFromSkills}
            attrs={attrs}
            setAttr={setAttr}
          />
        </div>

        {/* Footer */}
        <PlayerEditorFooter
          onClose={onClose}
          onSave={onSave}
          draft={draft}
          attrs={attrs}
          destinationOptions={destinationOptions}
          destinationId={destinationId}
          isNew={isNew}
        />
      </div>
    </div>
  );
};
