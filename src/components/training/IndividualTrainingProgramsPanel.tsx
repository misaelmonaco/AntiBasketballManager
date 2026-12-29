import React, { useMemo, useState } from 'react';
import {
  canLearnAdditionalRole,
  createIndividualTrainingProgram,
  estimateProgramOutcome,
  getAvailableTargetPositions,
} from '../../engine/trainingProgramEngine';
import { useGameStore } from '../../store/gameStore';
import {
  IndividualTrainingDuration,
  IndividualTrainingFocus,
  Player,
  Position,
  TrainingIntensity,
} from '../../types';
import { TrainingProgramsHeader } from './TrainingProgramsHeader';
import { TrainingPlayerRow } from './TrainingPlayerRow';
import { TrainingProgramForm } from './TrainingProgramForm';

export const IndividualTrainingProgramsPanel: React.FC = () => {
  const {
    career,
    startPlayerTrainingProgram,
    cancelPlayerTrainingProgram,
    openPlayerProfile,
    openChatModal,
  } = useGameStore();

  const [squadTab, setSquadTab] = useState<'first' | 'youth'>('first');
  const [configuringPlayerId, setConfiguringPlayerId] = useState<string | null>(null);
  const [draftFocus, setDraftFocus] =
    useState<Exclude<IndividualTrainingFocus, 'Nessuno'>>('Tiro da 3');
  const [draftDuration, setDraftDuration] =
    useState<IndividualTrainingDuration>('2_weeks');
  const [draftIntensity, setDraftIntensity] = useState<TrainingIntensity>('Moderata');
  const [draftTargetPos, setDraftTargetPos] = useState<Position>('SG');

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const scoutRating = userTeam?.staff?.scout_director?.rating ?? 60;
  const managerYouthDev = career?.managerProfile?.attributes.youthDev ?? 10;
  const youthRoster = userTeam?.youthRoster ?? [];

  const configuringPlayer: Player | undefined = useMemo(
    () =>
      userTeam?.roster.find((p) => p.id === configuringPlayerId) ??
      (userTeam?.youthRoster ?? []).find((p) => p.id === configuringPlayerId),
    [userTeam, configuringPlayerId]
  );

  if (!career || !userTeam) return null;

  const handleOpenConfig = (player: Player) => {
    if (configuringPlayerId === player.id) {
      setConfiguringPlayerId(null);
      return;
    }
    const existing = player.trainingProgram;
    const availPos = getAvailableTargetPositions(player);
    setConfiguringPlayerId(player.id);
    if (existing) {
      setDraftFocus(existing.focus);
      setDraftDuration(existing.duration);
      setDraftIntensity(existing.intensity);
      setDraftTargetPos(existing.targetPosition ?? availPos[0] ?? 'SG');
    } else {
      setDraftFocus('Tiro da 3');
      setDraftDuration('2_weeks');
      setDraftIntensity('Moderata');
      setDraftTargetPos(availPos[0] ?? 'SG');
    }
  };

  const activeFirstCount = userTeam.roster.filter((p) => Boolean(p.trainingProgram)).length;
  const activeYouthCount = youthRoster.filter((p) => Boolean(p.trainingProgram)).length;
  const activeProgramsCount = activeFirstCount + activeYouthCount;
  const displayedPlayers = squadTab === 'first' ? userTeam.roster : youthRoster;

  return (
    <div className="fm-card rounded-2xl overflow-hidden">
      <TrainingProgramsHeader
        activeProgramsCount={activeProgramsCount}
        setSquadTab={setSquadTab}
        setConfiguringPlayerId={setConfiguringPlayerId}
        squadTab={squadTab}
        userTeam={userTeam}
        activeFirstCount={activeFirstCount}
        youthRoster={youthRoster}
        activeYouthCount={activeYouthCount}
      />

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="fm-table-head">
            <tr>
              <th className="py-2.5 px-4">Giocatore</th>
              <th className="py-2.5 px-2">Ruoli (Max 2)</th>
              <th className="py-2.5 px-2 text-center">Età</th>
              <th className="py-2.5 px-2 text-center">OVR / POT</th>
              <th className="py-2.5 px-2 text-center">Cond.</th>
              <th className="py-2.5 px-3">Programma in Corso</th>
              <th className="py-2.5 px-4 text-right">Azioni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {displayedPlayers.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  Nessun giocatore presente in questa lista.
                </td>
              </tr>
            ) : (
              displayedPlayers.map((p) => {
              const prog = p.trainingProgram;
              const pct = prog
                ? Math.min(100, Math.round((prog.daysCompleted / Math.max(1, prog.totalDays)) * 100))
                : 0;
              const isConfigOpen = configuringPlayerId === p.id;
              const canAddRole = canLearnAdditionalRole(p);
              const availRoles = getAvailableTargetPositions(p);

              const previewOutcome =
                isConfigOpen && configuringPlayer
                  ? estimateProgramOutcome(configuringPlayer, {
                      focus: draftFocus,
                      intensity: draftIntensity,
                      duration: draftDuration,
                      scoutRating,
                      managerYouthDev,
                      targetPosition: draftTargetPos,
                    })
                  : null;

              const validationCheck = isConfigOpen
                ? createIndividualTrainingProgram(p, {
                    focus: draftFocus,
                    intensity: draftIntensity,
                    duration: draftDuration,
                    startDate: career.currentDate ?? '',
                    targetPosition: draftTargetPos,
                  })
                : null;

              return (
                <React.Fragment key={p.id}>
                  <TrainingPlayerRow
                    openPlayerProfile={openPlayerProfile}
                    p={p}
                    canAddRole={canAddRole}
                    prog={prog}
                    pct={pct}
                    squadTab={squadTab}
                    openChatModal={openChatModal}
                    cancelPlayerTrainingProgram={cancelPlayerTrainingProgram}
                    handleOpenConfig={handleOpenConfig}
                    isConfigOpen={isConfigOpen}
                  />

                  {isConfigOpen && previewOutcome && (
                    <TrainingProgramForm
                      draftFocus={draftFocus}
                      setDraftFocus={setDraftFocus}
                      setDraftDuration={setDraftDuration}
                      availRoles={availRoles}
                      draftTargetPos={draftTargetPos}
                      setDraftTargetPos={setDraftTargetPos}
                      canAddRole={canAddRole}
                      p={p}
                      draftDuration={draftDuration}
                      draftIntensity={draftIntensity}
                      setDraftIntensity={setDraftIntensity}
                      previewOutcome={previewOutcome}
                      validationCheck={validationCheck}
                      setConfiguringPlayerId={setConfiguringPlayerId}
                      startPlayerTrainingProgram={startPlayerTrainingProgram}
                    />
                  )}
                </React.Fragment>
              );
            })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
