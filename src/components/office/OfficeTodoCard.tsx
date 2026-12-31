import React from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Flame,
  HeartPulse,
  LucideIcon,
  Mail,
  Handshake,
  Sparkles,
} from 'lucide-react';
import { getTotalAttributePool } from '../../engine/managerEngine';
import { useGameStore } from '../../store/gameStore';
import { CareerSave, Team } from '../../types';

interface TodoItem {
  key: string;
  icon: LucideIcon;
  title: string;
  detail?: string;
  urgent?: boolean;
  onOpen: () => void;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Le decisioni in sospeso, ognuna porta alla schermata in cui si risolve. */
export const OfficeTodoCard: React.FC<{ career: CareerSave; userTeam: Team }> = ({
  career,
  userTeam,
}) => {
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const openCoachCardModal = useGameStore((s) => s.openCoachCardModal);

  const messages = career.messages ?? [];
  const decisions = messages.filter((m) => m.choices?.length && !m.resolvedChoiceId);
  const unread = messages.filter((m) => !m.read && !decisions.includes(m));
  const offers = career.incomingOffers ?? [];
  const injured = userTeam.roster.filter((p) => p.injuryWeeks > 0);
  const profile = career.managerProfile;
  const freePoints = profile
    ? getTotalAttributePool(profile.background, profile.earnedSkillPointsTotal ?? 0) -
      Object.values(profile.attributes).reduce((sum, v) => sum + v, 0)
    : 0;

  const items: TodoItem[] = decisions.map((m) => ({
    key: m.id,
    icon: Flame,
    title: m.subject,
    detail: 'Serve una tua decisione',
    urgent: true,
    onOpen: () => setActiveTab('messages'),
  }));
  if (offers.length > 0) {
    items.push({
      key: 'offers',
      icon: Handshake,
      title: count(offers.length, 'offerta ricevuta', 'offerte ricevute'),
      detail: 'Accetta, tratta o rifiuta',
      urgent: true,
      onOpen: () => setActiveTab('market'),
    });
  }
  if (injured.length > 0) {
    items.push({
      key: 'injured',
      icon: HeartPulse,
      title: count(injured.length, 'infortunato', 'infortunati'),
      detail: injured.map((p) => p.lastName).join(', '),
      onOpen: () => setActiveTab('rotations'),
    });
  }
  if (unread.length > 0) {
    items.push({
      key: 'mail',
      icon: Mail,
      title: count(unread.length, 'mail da leggere', 'mail da leggere'),
      detail: unread[0].subject,
      onOpen: () => setActiveTab('messages'),
    });
  }
  if (freePoints > 0) {
    items.push({
      key: 'attributes',
      icon: Sparkles,
      title: count(freePoints, 'punto attributo da assegnare', 'punti attributo da assegnare'),
      onOpen: openCoachCardModal,
    });
  }

  return (
    <section className="fm-card rounded-2xl p-5 flex flex-col">
      <h2 className="font-display text-sm font-bold text-white mb-3">Da fare</h2>
      {items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs text-[#a3a9b8] py-6">
          <CheckCircle2 className="w-6 h-6 text-emerald-400" />
          Nulla in sospeso
        </div>
      ) : (
        <div className="space-y-1.5 max-h-72 overflow-y-auto -mx-2">
          {items.map(({ key, icon: Icon, title, detail, urgent, onOpen }) => (
            <button
              key={key}
              type="button"
              onClick={onOpen}
              className="group w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/[0.05] text-left transition-colors cursor-pointer"
            >
              <Icon
                strokeWidth={1.75}
                className={`w-4 h-4 shrink-0 ${urgent ? 'text-orange-400' : 'text-[#7a8296]'}`}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-[#eef0f5] line-clamp-2">
                  {title}
                </span>
                {detail && (
                  <span className="block text-[11px] text-[#7a8296] truncate">{detail}</span>
                )}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-[#7a8296] group-hover:text-white shrink-0" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
