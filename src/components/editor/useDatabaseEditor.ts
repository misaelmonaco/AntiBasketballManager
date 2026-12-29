import { useMemo, useRef, useState } from 'react';
import {
  buildFullExternalPackJson,
  buildFullExternalPlayersCsv,
  buildFullExternalTeamsCsv,
  ExternalImportMode,
  ExternalImportResult,
  importExternalDatabaseContent,
} from '../../services/externalDbImport';
import { ALL_TEAM_TEMPLATES, TeamTemplate } from '../../data/teams';
import { getForeignLimitForLeague } from '../../engine/ratings';
import {
  createRandomCustomPlayerTemplate,
  CustomEditorDatabase,
  CustomPlayerTemplate,
  CustomTeamOverride,
  getDefaultRosterTemplatesForTeam,
  loadEditorDatabase,
  resetEditorDatabase,
  saveEditorDatabase,
} from '../../services/editorDbService';
import { LeagueId } from '../../types';

/** Stato dell'editor e operazioni su squadre, giocatori e file. */
export function useDatabaseEditor(onToast: (msg: string) => void) {
  const [db, setDb] = useState<CustomEditorDatabase>(() => loadEditorDatabase());
  const [dirty, setDirty] = useState(false);
  const [activeLeague, setActiveLeague] = useState<LeagueId>('ITA_LBA');
  const [search, setSearch] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(ALL_TEAM_TEMPLATES[0].id);
  const [editorTab, setEditorTab] = useState<'club' | 'players' | 'free_agents'>('club');
  const [externalModalOpen, setExternalModalOpen] = useState(false);
  const [importMode, setImportMode] = useState<ExternalImportMode>('merge');
  const [exportScope, setExportScope] = useState<'ALL' | LeagueId>('ALL');
  const [lastImportResult, setLastImportResult] = useState<ExternalImportResult | null>(
    null
  );
  const [editingPlayerIdx, setEditingPlayerIdx] = useState<number | null>(null);
  const [editingFreeAgentIdx, setEditingFreeAgentIdx] = useState<number | null>(null);
  const [creatingPlayer, setCreatingPlayer] = useState<CustomPlayerTemplate | null>(
    null
  );
  const [creatingTeamOpen, setCreatingTeamOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const customTeams = db.customTeams ?? [];
  const customTeamIds = useMemo(
    () => new Set(customTeams.map((t) => t.id)),
    [customTeams]
  );
  const allTeams = useMemo<TeamTemplate[]>(
    () => [...ALL_TEAM_TEMPLATES, ...customTeams],
    [customTeams]
  );
  const customFreeAgents = db.freeAgents ?? [];

  const handleOpenCreatePlayer = () => {
    setCreatingPlayer(createRandomCustomPlayerTemplate());
  };

  const handleCreateTeamSave = (
    createdTeam: TeamTemplate,
    autoGenerateRoster: boolean
  ) => {
    const initialRoster = autoGenerateRoster
      ? getDefaultRosterTemplatesForTeam(createdTeam.id, createdTeam)
      : [];
    setDb((prev) => ({
      ...prev,
      customTeams: [...(prev.customTeams ?? []), createdTeam],
      rosters: {
        ...prev.rosters,
        [createdTeam.id]: initialRoster,
      },
    }));
    setDirty(true);
    setCreatingTeamOpen(false);
    setActiveLeague(createdTeam.leagueId);
    setSelectedTeamId(createdTeam.id);
    setEditorTab('club');
    onToast(
      `Creata squadra "${createdTeam.name}" (${initialRoster.length} giocatori). Ricorda di salvare il DB!`
    );
  };

  const handleDeleteCustomTeam = (teamId: string) => {
    if (!customTeamIds.has(teamId)) return;
    const victim = customTeams.find((t) => t.id === teamId);
    setDb((prev) => {
      const nextTeams = { ...prev.teams };
      const nextRosters = { ...prev.rosters };
      delete nextTeams[teamId];
      delete nextRosters[teamId];
      return {
        ...prev,
        customTeams: (prev.customTeams ?? []).filter((t) => t.id !== teamId),
        teams: nextTeams,
        rosters: nextRosters,
      };
    });
    setDirty(true);
    const fallback = ALL_TEAM_TEMPLATES.find((t) => t.leagueId === activeLeague) ?? ALL_TEAM_TEMPLATES[0];
    setSelectedTeamId(fallback.id);
    onToast(`Squadra personalizzata "${victim?.name ?? teamId}" eliminata.`);
  };

  const handleCreatePlayerSave = (
    created: CustomPlayerTemplate,
    destinationId?: string
  ) => {
    const target = destinationId ?? '__FREE_AGENT__';
    if (target === '__FREE_AGENT__') {
      setDb((prev) => ({
        ...prev,
        freeAgents: [...(prev.freeAgents ?? []), created],
      }));
      setDirty(true);
      setCreatingPlayer(null);
      setEditorTab('free_agents');
      onToast(
        `Creato ${created.firstName} ${created.lastName} in Free Agency (ricorda di salvare il DB).`
      );
      return;
    }

    const targetTpl = allTeams.find((t) => t.id === target);
    const existingRoster =
      db.rosters[target] ?? getDefaultRosterTemplatesForTeam(target, targetTpl);
    setDb((prev) => ({
      ...prev,
      rosters: {
        ...prev.rosters,
        [target]: [...existingRoster, created],
      },
    }));
    setDirty(true);
    setCreatingPlayer(null);
    const targetTeamName =
      db.teams[target]?.name ?? targetTpl?.name ?? target;
    onToast(
      `Creato ${created.firstName} ${created.lastName} in ${targetTeamName} (ricorda di salvare il DB).`
    );
  };

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allTeams.filter((t) => {
      if (t.leagueId !== activeLeague) return false;
      if (!q) return true;
      const ov = db.teams[t.id];
      const effName = (ov?.name ?? t.name).toLowerCase();
      const effCity = (ov?.city ?? t.city).toLowerCase();
      return effName.includes(q) || effCity.includes(q);
    });
  }, [activeLeague, search, db.teams, allTeams]);

  const baseTpl =
    allTeams.find((t) => t.id === selectedTeamId) ?? allTeams[0];
  const isSelectedCustomTeam = customTeamIds.has(baseTpl.id);
  const teamOv = db.teams[baseTpl.id] ?? {};
  const effTeam = {
    name: teamOv.name ?? baseTpl.name,
    shortName: teamOv.shortName ?? baseTpl.shortName,
    city: teamOv.city ?? baseTpl.city,
    arena: teamOv.arena ?? baseTpl.arena,
    primaryColor: teamOv.primaryColor ?? baseTpl.primaryColor,
    secondaryColor: teamOv.secondaryColor ?? baseTpl.secondaryColor,
  };

  const currentRoster: CustomPlayerTemplate[] = useMemo(
    () => db.rosters[baseTpl.id] ?? getDefaultRosterTemplatesForTeam(baseTpl.id, baseTpl),
    [db.rosters, baseTpl]
  );

  const itaCount = currentRoster.filter((p) => p.isItalianFormation).length;
  const foreignCount = currentRoster.length - itaCount;
  const leagueLimit = getForeignLimitForLeague(baseTpl.leagueId);

  const updateTeamField = <K extends keyof CustomTeamOverride>(
    field: K,
    value: CustomTeamOverride[K]
  ) => {
    setDb((prev) => ({
      ...prev,
      teams: {
        ...prev.teams,
        [baseTpl.id]: {
          ...prev.teams[baseTpl.id],
          [field]: value,
        },
      },
    }));
    setDirty(true);
  };

  const updatePlayerField = <K extends keyof CustomPlayerTemplate>(
    idx: number,
    field: K,
    value: CustomPlayerTemplate[K]
  ) => {
    setDb((prev) => {
      const existing =
        prev.rosters[baseTpl.id] ?? getDefaultRosterTemplatesForTeam(baseTpl.id);
      const nextRoster = existing.map((p, i) =>
        i === idx ? { ...p, [field]: value } : p
      );
      return {
        ...prev,
        rosters: {
          ...prev.rosters,
          [baseTpl.id]: nextRoster,
        },
      };
    });
    setDirty(true);
  };

  const updatePlayerTemplate = (idx: number, updated: CustomPlayerTemplate) => {
    setDb((prev) => {
      const existing =
        prev.rosters[baseTpl.id] ?? getDefaultRosterTemplatesForTeam(baseTpl.id);
      const nextRoster = existing.map((p, i) => (i === idx ? updated : p));
      return {
        ...prev,
        rosters: {
          ...prev.rosters,
          [baseTpl.id]: nextRoster,
        },
      };
    });
    setDirty(true);
  };

  const handleSave = () => {
    saveEditorDatabase(db);
    setDirty(false);
    onToast(
      'Database personalizzato salvato! Verrà applicato alle nuove carriere.'
    );
  };

  const handleResetTeam = () => {
    setDb((prev) => {
      const nextTeams = { ...prev.teams };
      const nextRosters = { ...prev.rosters };
      delete nextTeams[baseTpl.id];
      delete nextRosters[baseTpl.id];
      return { ...prev, teams: nextTeams, rosters: nextRosters };
    });
    setDirty(true);
    onToast(`Ripristinati i valori predefiniti per ${baseTpl.name}.`);
  };

  const handleResetAll = () => {
    const empty = resetEditorDatabase();
    setDb(empty);
    setDirty(false);
    onToast('Database ripristinato completamente ai valori originali.');
  };

  const downloadTextFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportFullJson = () => {
    const pack = buildFullExternalPackJson(db, exportScope);
    downloadTextFile(
      JSON.stringify(pack, null, 2),
      `basket_italia_db_${exportScope.toLowerCase()}_${new Date()
        .toISOString()
        .slice(0, 10)}.json`,
      'application/json'
    );
    onToast(`Template JSON (${pack.teams.length} squadre) esportato!`);
  };

  const handleExportPlayersCsv = () => {
    const csv = buildFullExternalPlayersCsv(db, exportScope);
    downloadTextFile(
      csv,
      `basket_italia_giocatori_${exportScope.toLowerCase()}_${new Date()
        .toISOString()
        .slice(0, 10)}.csv`,
      'text/csv;charset=utf-8;'
    );
    onToast('CSV Giocatori esportato (compatibile con Excel / Google Sheets)!');
  };

  const handleExportTeamsCsv = () => {
    const csv = buildFullExternalTeamsCsv(db, exportScope);
    downloadTextFile(
      csv,
      `basket_italia_squadre_${exportScope.toLowerCase()}_${new Date()
        .toISOString()
        .slice(0, 10)}.csv`,
      'text/csv;charset=utf-8;'
    );
    onToast('CSV Squadre esportato (compatibile con Excel / Google Sheets)!');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importExternalDatabaseContent(
        String(reader.result ?? ''),
        file.name,
        db,
        importMode
      );
      setLastImportResult(result);
      if (!result.ok) {
        onToast(result.error ?? 'Errore durante l’importazione del file.');
        return;
      }
      saveEditorDatabase(result.db);
      setDb(result.db);
      setDirty(false);
      onToast(
        `Importazione completata: ${result.teamsUpdated} club, ${result.rostersUpdated} roster, ${result.playersImported} giocatori.`
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const modifiedTeamsCount = Object.keys(db.teams).length;
  const modifiedRostersCount = Object.keys(db.rosters).length;

  return {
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
  };
}
