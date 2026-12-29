import React from 'react';
import { PlayerEditorModal } from './editor/PlayerEditorModal';
import { CreateTeamModal } from './editor/CreateTeamModal';
import { DatabaseClubPanel } from './editor/DatabaseClubPanel';
import { DatabasePlayersTable } from './editor/DatabasePlayersTable';
import { ExternalDbModal } from './editor/ExternalDbModal';
import { DatabaseTeamsSidebar } from './editor/DatabaseTeamsSidebar';
import { DatabaseFreeAgentsPanel } from './editor/DatabaseFreeAgentsPanel';
import { EditorTopBar } from './editor/EditorTopBar';
import { EditorTeamPanel } from './editor/EditorTeamPanel';
import { useDatabaseEditor } from './editor/useDatabaseEditor';

interface DatabaseEditorProps {
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const DatabaseEditor: React.FC<DatabaseEditorProps> = ({ onClose, onToast }) => {
  const {
    db,
    setDb,
    dirty,
    setDirty,
    activeLeague,
    setActiveLeague,
    search,
    setSearch,
    selectedTeamId,
    setSelectedTeamId,
    editorTab,
    setEditorTab,
    externalModalOpen,
    setExternalModalOpen,
    importMode,
    setImportMode,
    exportScope,
    setExportScope,
    lastImportResult,
    editingPlayerIdx,
    setEditingPlayerIdx,
    editingFreeAgentIdx,
    setEditingFreeAgentIdx,
    creatingPlayer,
    setCreatingPlayer,
    creatingTeamOpen,
    setCreatingTeamOpen,
    fileInputRef,
    customTeams,
    customTeamIds,
    allTeams,
    customFreeAgents,
    handleOpenCreatePlayer,
    handleCreateTeamSave,
    handleDeleteCustomTeam,
    handleCreatePlayerSave,
    filteredTeams,
    baseTpl,
    isSelectedCustomTeam,
    effTeam,
    currentRoster,
    itaCount,
    foreignCount,
    leagueLimit,
    updateTeamField,
    updatePlayerField,
    updatePlayerTemplate,
    handleSave,
    handleResetTeam,
    handleResetAll,
    handleExportFullJson,
    handleExportPlayersCsv,
    handleExportTeamsCsv,
    handleImportFile,
    modifiedTeamsCount,
    modifiedRostersCount,
  } = useDatabaseEditor(onToast);

  return (
    <div className="w-full max-w-6xl fm-panel rounded-2xl shadow-2xl relative z-10 h-[88vh] flex flex-col overflow-hidden border border-white/15">
      {/* Top Bar */}
      <EditorTopBar
        effTeam={effTeam}
        onClose={onClose}
        modifiedTeamsCount={modifiedTeamsCount}
        customTeams={customTeams}
        modifiedRostersCount={modifiedRostersCount}
        fileInputRef={fileInputRef}
        handleImportFile={handleImportFile}
        setExternalModalOpen={setExternalModalOpen}
        handleResetAll={handleResetAll}
        handleSave={handleSave}
        dirty={dirty}
      />

      {/* Body */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        <DatabaseTeamsSidebar
          activeLeague={activeLeague}
          search={search}
          selectedTeamId={selectedTeamId}
          filteredTeams={filteredTeams}
          customTeamIds={customTeamIds}
          db={db}
          onSelectLeague={(lgId) => {
            setActiveLeague(lgId);
            const first = allTeams.find((t) => t.leagueId === lgId);
            if (first) setSelectedTeamId(first.id);
          }}
          onChangeSearch={setSearch}
          onSelectTeam={setSelectedTeamId}
          onCreateTeam={() => setCreatingTeamOpen(true)}
        />

        <div className="lg:col-span-8 flex flex-col overflow-hidden">
          <EditorTeamPanel
            effTeam={effTeam}
            setEditorTab={setEditorTab}
            editorTab={editorTab}
            currentRoster={currentRoster}
            customFreeAgents={customFreeAgents}
            setCreatingTeamOpen={setCreatingTeamOpen}
            handleOpenCreatePlayer={handleOpenCreatePlayer}
            isSelectedCustomTeam={isSelectedCustomTeam}
            handleDeleteCustomTeam={handleDeleteCustomTeam}
            baseTpl={baseTpl}
            handleResetTeam={handleResetTeam}
          />

          <div className="flex-1 overflow-y-auto p-6">
            {editorTab === 'club' && (
              <DatabaseClubPanel effTeam={effTeam} onUpdateField={updateTeamField} />
            )}

            {editorTab === 'players' && (
              <DatabasePlayersTable
                roster={currentRoster}
                leagueLimit={leagueLimit}
                itaCount={itaCount}
                foreignCount={foreignCount}
                onUpdatePlayerField={updatePlayerField}
                onOpenPlayerModal={setEditingPlayerIdx}
              />
            )}

            {editorTab === 'free_agents' && (
              <DatabaseFreeAgentsPanel
                customFreeAgents={customFreeAgents}
                onCreateFreeAgent={handleOpenCreatePlayer}
                onEditFreeAgent={setEditingFreeAgentIdx}
                onDeleteFreeAgent={(idx) => {
                  setDb((prev) => ({
                    ...prev,
                    freeAgents: (prev.freeAgents ?? []).filter((_, i) => i !== idx),
                  }));
                  setDirty(true);
                }}
              />
            )}
          </div>
        </div>
      </div>

      {externalModalOpen && (
        <ExternalDbModal
          exportScope={exportScope}
          importMode={importMode}
          lastImportResult={lastImportResult}
          onChangeExportScope={setExportScope}
          onChangeImportMode={setImportMode}
          onExportPlayersCsv={handleExportPlayersCsv}
          onExportTeamsCsv={handleExportTeamsCsv}
          onExportFullJson={handleExportFullJson}
          onTriggerImportFile={() => fileInputRef.current?.click()}
          onClose={() => setExternalModalOpen(false)}
        />
      )}

      {editingPlayerIdx !== null && currentRoster[editingPlayerIdx] && (
        <PlayerEditorModal
          player={currentRoster[editingPlayerIdx]}
          teamName={effTeam.name}
          onSave={(updated) => {
            updatePlayerTemplate(editingPlayerIdx, updated);
            setEditingPlayerIdx(null);
            onToast(
              `Aggiornato ${updated.firstName} ${updated.lastName} (ricorda di salvare il DB).`
            );
          }}
          onClose={() => setEditingPlayerIdx(null)}
        />
      )}

      {editingFreeAgentIdx !== null && customFreeAgents[editingFreeAgentIdx] && (
        <PlayerEditorModal
          player={customFreeAgents[editingFreeAgentIdx]}
          teamName="Free Agency"
          onSave={(updated) => {
            setDb((prev) => ({
              ...prev,
              freeAgents: (prev.freeAgents ?? []).map((p, i) =>
                i === editingFreeAgentIdx ? updated : p
              ),
            }));
            setDirty(true);
            setEditingFreeAgentIdx(null);
            onToast(
              `Aggiornato ${updated.firstName} ${updated.lastName} in Free Agency.`
            );
          }}
          onClose={() => setEditingFreeAgentIdx(null)}
        />
      )}

      {creatingPlayer && (
        <PlayerEditorModal
          player={creatingPlayer}
          teamName={editorTab === 'free_agents' ? 'Free Agency' : effTeam.name}
          isNew
          destinationOptions={{
            teams: allTeams.map((t) => ({
              id: t.id,
              name: db.teams[t.id]?.name ?? t.name,
            })),
            initialTarget:
              editorTab === 'free_agents' ? '__FREE_AGENT__' : baseTpl.id,
          }}
          onSave={handleCreatePlayerSave}
          onClose={() => setCreatingPlayer(null)}
        />
      )}

      {creatingTeamOpen && (
        <CreateTeamModal
          initialLeagueId={activeLeague}
          onSave={handleCreateTeamSave}
          onClose={() => setCreatingTeamOpen(false)}
        />
      )}
    </div>
  );
};
