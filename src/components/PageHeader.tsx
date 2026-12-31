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

export const PageHeader: React.FC<PageHeaderProps> = ({ tab, subtitle, right }) => {
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const isObserver = useGameStore((s) => Boolean(s.career?.observerMode));
  const section = getNavSection(tab, isObserver);
  if (!section) return null;
  const hasTabs = section.tabs.length > 1;

  return (
    <header className="fm-panel rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-0.5"
        style={{ backgroundColor: 'var(--club-primary)' }}
      />

      <div className="min-w-0 pl-2">
        {hasTabs ? (
          <nav aria-label={section.label} className="flex flex-wrap items-center gap-x-5 gap-y-1">
            {section.tabs.map((t) =>
              t.tab === tab ? (
                <h1
                  key={t.tab}
                  className={`${TITLE} text-[#eef0f5] border-b-2 pb-0.5`}
                  style={{ borderColor: 'var(--club-primary)' }}
                >
                  {t.label}
                </h1>
              ) : (
                <button
                  key={t.tab}
                  type="button"
                  onClick={() => setActiveTab(t.tab)}
                  className={`${TITLE} text-[#7a8296] hover:text-[#eef0f5] border-b-2 border-transparent pb-0.5 transition-colors cursor-pointer`}
                >
                  {t.label}
                </button>
              )
            )}
          </nav>
        ) : (
          <h1 className={`${TITLE} text-[#eef0f5]`}>{section.label}</h1>
        )}
        {subtitle && (
          <p className="text-xs text-[#7a8296] mt-1 leading-relaxed">{subtitle}</p>
        )}
      </div>

      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </header>
  );
};
