import { getCurrentWindow } from '@tauri-apps/api/window';
import { isCareerSaved, isTauriRuntime } from '../services/saveService';
import { canAutosave } from './autosave';
import { useGameStore } from './gameStore';
import { LeaveTarget, useSaveStatus } from './saveStatus';

/** Uscita dalla carriera verso il menu o verso il desktop, senza perdere progressi per sbaglio. */

export function hasUnsavedProgress(): boolean {
  const { career, liveMatch } = useGameStore.getState();
  return Boolean(career) && (Boolean(liveMatch) || !isCareerSaved(career!));
}

export async function finishLeaving(target: LeaveTarget): Promise<void> {
  useSaveStatus.setState({ leaving: null });
  if (target === 'menu') useGameStore.getState().exitToMenu();
  else if (isTauriRuntime()) await getCurrentWindow().destroy();
}

/** Salva ed esce; se il salvataggio non riesce si resta nel gioco. */
export async function saveAndLeave(target: LeaveTarget): Promise<void> {
  const saved = await useGameStore.getState().saveCurrentCareer(true);
  if (saved) await finishLeaving(target);
  else useSaveStatus.setState({ leaving: target });
}

export async function leaveGame(target: LeaveTarget): Promise<void> {
  if (!hasUnsavedProgress()) return finishLeaving(target);
  if (useSaveStatus.getState().autosave && canAutosave(useGameStore.getState())) {
    return saveAndLeave(target);
  }
  useSaveStatus.setState({ leaving: target });
}

/** Intercetta la chiusura della finestra (anche Alt+F4) o della scheda del browser. */
export function guardWindowClose(): () => void {
  if (!isTauriRuntime()) {
    const warn = (event: BeforeUnloadEvent) => {
      if (hasUnsavedProgress()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }
  const unlisten = getCurrentWindow().onCloseRequested((event) => {
    if (!hasUnsavedProgress()) return;
    event.preventDefault();
    void leaveGame('close');
  });
  return () => void unlisten.then((stop) => stop());
}
