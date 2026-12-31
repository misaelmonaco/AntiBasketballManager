import React, { useMemo, useState } from 'react';
import { BookOpen, GitBranch, History, Sliders, UserCog, X } from 'lucide-react';
import {
  adjustManagerAttribute,
  createDefaultManagerProfile,
  getAutoAllocatedAttributes,
  getTotalAttributePool,
  MANAGER_BACKGROUNDS,
} from '../engine/managerEngine';
import { useGameStore } from '../store/gameStore';
import {
  ManagerAttributes,
  ManagerAvatarConfig,
  ManagerPhilosophy,
  ManagerProfile,
  Nationality,
} from '../types';
import { CoachSkillTreePanel } from './CoachSkillTreePanel';
import { CoachAttributesTab } from './coach/CoachAttributesTab';
import { CoachCareerHistoryTab } from './coach/CoachCareerHistoryTab';
import { CoachPlaybookTab } from './coach/CoachPlaybookTab';
import { CoachPreviewSidebar } from './coach/CoachPreviewSidebar';
import { useManagerPhotoUpload } from './coach/useManagerPhotoUpload';
import { ResignDialog } from './sidebar/ResignDialog';
import { WizardStepIdentity } from './wizard/WizardStepIdentity';

export const CoachProfileModal: React.FC = () => {
  const {
    career,
    coachCardModalOpen,
    closeCoachCardModal,
    updateManagerProfile,
    unlockCoachSkillNode,
    respecCoachSkillTree,
    importCoachPersonalPlaybookToTeam,
    setActiveTab,
    resignToObserver,
  } = useGameStore();
  const [confirmResignOpen, setConfirmResignOpen] = useState(false);

  const baseProfile = useMemo(() => {
    if (!career) return createDefaultManagerProfile('Coach Rossi');
    return career.managerProfile ?? createDefaultManagerProfile(career.managerName);
  }, [career]);

  const [tab, setTab] = useState<'identity' | 'attributes' | 'tree' | 'playbook' | 'history'>('attributes');
  const [firstName, setFirstName] = useState(baseProfile.firstName);
  const [lastName, setLastName] = useState(baseProfile.lastName);
  const [age, setAge] = useState(baseProfile.age);
  const [nationality, setNationality] = useState<Nationality>(baseProfile.nationality);
  const [avatar, setAvatar] = useState<ManagerAvatarConfig>(baseProfile.avatar);
  const [philosophy, setPhilosophy] = useState<ManagerPhilosophy>(baseProfile.philosophy);
  const [attributes, setAttributes] = useState<ManagerAttributes>({
    ...baseProfile.attributes,
  });
  const [allowFiring, setAllowFiring] = useState<boolean>(
    baseProfile.allowFiring ?? career?.allowFiring ?? true
  );
  const [applyPhilTactics, setApplyPhilTactics] = useState<boolean>(false);

  const { fileInputRef, handleUploadPhoto, handleBrowserFileChange } =
    useManagerPhotoUpload(setAvatar);

  React.useEffect(() => {
    if (!coachCardModalOpen || !career) return;
    const p = career.managerProfile ?? createDefaultManagerProfile(career.managerName);
    setFirstName(p.firstName);
    setLastName(p.lastName);
    setAge(p.age);
    setNationality(p.nationality);
    setAvatar(p.avatar);
    setPhilosophy(p.philosophy);
    setAttributes({ ...p.attributes });
    setAllowFiring(p.allowFiring ?? career.allowFiring ?? true);
    setApplyPhilTactics(false);
    setConfirmResignOpen(false);
  }, [coachCardModalOpen, career]);

  if (!coachCardModalOpen || !career) return null;

  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  const primaryColor = userTeam?.primaryColor ?? '#f97316';
  const earnedBonus = baseProfile.earnedSkillPointsTotal ?? 0;
  const totalPool = getTotalAttributePool(baseProfile.background, earnedBonus);
  const usedPoints = Object.values(attributes).reduce((s, v) => s + v, 0);
  const remainingPoints = Math.max(0, totalPool - usedPoints);
  const bgDef =
    MANAGER_BACKGROUNDS.find((b) => b.id === baseProfile.background) ??
    MANAGER_BACKGROUNDS[1];
  const personalPlays = baseProfile.personalPlaybook ?? userTeam?.tactics.customPlays ?? [];

  const adjustAttr = (key: keyof ManagerAttributes, delta: number) =>
    setAttributes(adjustManagerAttribute(attributes, key, delta, remainingPoints));

  const handleAutoAllocate = () => {
    setAttributes(getAutoAllocatedAttributes(philosophy, totalPool));
  };

  const handleSave = () => {
    const updated: ManagerProfile = {
      ...baseProfile,
      firstName: firstName.trim() || 'Coach',
      lastName: lastName.trim() || 'Rossi',
      age,
      nationality,
      avatar,
      philosophy,
      attributes,
      allowFiring,
      skillPoints: remainingPoints,
    };
    updateManagerProfile(updated, applyPhilTactics);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-6xl fm-modal rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div
          className="px-6 py-4 border-b border-white/12 flex flex-wrap items-center justify-between gap-4 shrink-0"
          style={{
            background: `linear-gradient(135deg, ${primaryColor}c4 0%, #090e1af7 58%)`,
          }}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-black/30 border border-white/15 flex items-center justify-center text-orange-300">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange-300">
                Tesserino Federale Allenatore • {userTeam?.name ?? career.slotName}
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                Card Allenatore, Filosofia &amp; Quaderno Schemi
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="fm-tabs">
              <button
                type="button"
                onClick={() => setTab('attributes')}
                className={`fm-tab flex items-center gap-1.5 ${
                  tab === 'attributes' ? 'fm-tab-active' : ''
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                Filosofia &amp; Attributi
                {remainingPoints > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 font-mono text-[11px] font-black">
                    +{remainingPoints}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setTab('identity')}
                className={`fm-tab flex items-center gap-1.5 ${
                  tab === 'identity' ? 'fm-tab-active' : ''
                }`}
              >
                <UserCog className="w-3.5 h-3.5" />
                Identità &amp; Look
              </button>
              <button
                type="button"
                onClick={() => setTab('tree')}
                className={`fm-tab flex items-center gap-1.5 ${
                  tab === 'tree' ? 'fm-tab-active' : ''
                }`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                Albero Abilità ({baseProfile.treePointsAvailable ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setTab('playbook')}
                className={`fm-tab flex items-center gap-1.5 ${
                  tab === 'playbook' ? 'fm-tab-active' : ''
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Quaderno Schemi ({personalPlays.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`fm-tab flex items-center gap-1.5 ${
                  tab === 'history' ? 'fm-tab-active' : ''
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Storia Carriera
              </button>
            </div>

            <button
              aria-label="Chiudi"
              onClick={closeCoachCardModal}
              className="p-2 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          <div className="lg:col-span-8 p-6 overflow-y-auto space-y-5">
            {tab === 'identity' && (
              <WizardStepIdentity
                firstName={firstName}
                lastName={lastName}
                age={age}
                nationality={nationality}
                avatar={avatar}
                clubColor={primaryColor}
                fileInputRef={fileInputRef}
                onFirstNameChange={setFirstName}
                onLastNameChange={setLastName}
                onAgeChange={setAge}
                onNationalityChange={setNationality}
                onAvatarChange={setAvatar}
                onUploadPhoto={handleUploadPhoto}
                onBrowserFileChange={handleBrowserFileChange}
              />
            )}

            {tab === 'tree' && (
              <CoachSkillTreePanel
                profile={baseProfile}
                seasonYear={career.seasonYear}
                isOffseason={career.phase === 'offseason'}
                onUnlockNode={unlockCoachSkillNode}
                onRespecTree={respecCoachSkillTree}
              />
            )}

            {tab === 'attributes' && (
              <CoachAttributesTab
                philosophy={philosophy}
                applyPhilTactics={applyPhilTactics}
                attributes={attributes}
                totalPool={totalPool}
                remainingPoints={remainingPoints}
                earnedBonus={earnedBonus}
                backgroundPoints={bgDef.bonusPoints}
                allowFiring={allowFiring}
                onPhilosophyChange={setPhilosophy}
                onApplyPhilTacticsChange={setApplyPhilTactics}
                onAdjustAttr={adjustAttr}
                onAutoAllocate={handleAutoAllocate}
                onToggleAllowFiring={() => setAllowFiring((v) => !v)}
              />
            )}

            {tab === 'playbook' && (
              <CoachPlaybookTab
                coachFullName={`${firstName} ${lastName}`}
                personalPlays={personalPlays}
                onSyncToClub={importCoachPersonalPlaybookToTeam}
                onOpenTacticsBoard={() => {
                  closeCoachCardModal();
                  setActiveTab('tactics');
                }}
              />
            )}

            {tab === 'history' && <CoachCareerHistoryTab profile={baseProfile} />}
          </div>

          <CoachPreviewSidebar
            baseProfile={baseProfile}
            firstName={firstName}
            lastName={lastName}
            age={age}
            nationality={nationality}
            avatar={avatar}
            primaryColor={primaryColor}
            onCancel={closeCoachCardModal}
            onSave={handleSave}
            onResign={
              userTeam && !career.observerMode ? () => setConfirmResignOpen(true) : undefined
            }
          />
        </div>
      </div>

      {confirmResignOpen && userTeam && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmResignOpen(false)}
        >
          <ResignDialog
            setConfirmResignOpen={setConfirmResignOpen}
            userTeam={userTeam}
            resignToObserver={() => {
              const result = resignToObserver();
              if (result.ok) closeCoachCardModal();
              return result;
            }}
          />
        </div>
      )}
    </div>
  );
};
