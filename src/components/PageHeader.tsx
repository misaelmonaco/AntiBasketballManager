import React from 'react';
import { DashboardTab, useGameStore } from '../store/gameStore';
import { getNavSection } from './navigation/sections';

interface PageHeaderProps {
  /** Schermata: titolo e schede arrivano dal menu laterale, così i nomi coincidono sempre */
  tab: DashboardTab;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
}

const TITLE = 'font-display text-xl font-semibold tracking-tight leading-tight';
/** Un colore per scheda, sempre nello stesso ordine: piena quella aperta, solo bordo le altre. */
const TAB_COLORS = ['#38bdf8', '#a78bfa', '#34d399'];
const TAB =
  'font-display text-base font-semibold leading-tight inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border';

export const PageHeader: React.FC<PageHeaderProps> = ({ tab, subtitle, right }) => {
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const isObserver = useGameStore((s) => Boolean(s.career?.observerMode));
  const section = getNavSection(tab, isObserver);
  if (!section) return null;
  const hasTabs = section.tabs.length > 1;
  const activeIndex = section.tabs.findIndex((t) => t.tab === tab);

  return (
    <header className="fm-panel rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-1"
        style={{
          backgroundColor: hasTabs ? TAB_COLORS[activeIndex % TAB_COLORS.length] : 'var(--club-primary)',
        }}
      />

      <div className="min-w-0 pl-2">
        {hasTabs ? (
          <nav aria-label={section.label} className="flex flex-wrap items-center gap-2">
            {section.tabs.map((t, index) => {
              const color = TAB_COLORS[index % TAB_COLORS.length];
              const Icon = t.icon;
              const active = t.tab === tab;
              const content = (
                <>
                  {Icon && <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />}
                  {t.label}
                </>
              );
              return active ? (
                <h1
                  key={t.tab}
                  className={TAB}
                  style={{ backgroundColor: color, borderColor: color, color: '#0a0c10' }}
                >
                  {content}
                </h1>
              ) : (
                <button
                  key={t.tab}
                  type="button"
                  onClick={() => setActiveTab(t.tab)}
                  className={`${TAB} hover:brightness-125 transition-[filter] cursor-pointer`}
                  style={{ backgroundColor: `${color}14`, borderColor: `${color}59`, color }}
                >
                  {content}
                </button>
              );
            })}
          </nav>
        ) : (
          <h1 className={`${TITLE} text-[#eef0f5]`}>{section.label}</h1>
        )}
        {subtitle && (
          <p className="text-xs text-[#7a8296] mt-1.5 leading-relaxed">{subtitle}</p>
        )}
      </div>

      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </header>
  );
};
