import React from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  subtitle,
  right,
}) => {
  return (
    <header className="fm-panel rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
      {/* Club 2px signature hairline */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-0.5"
        style={{ backgroundColor: 'var(--club-primary)' }}
      />

      <div className="min-w-0 pl-2">
        {eyebrow && (
          <div className="text-xs font-medium text-[#a3a9b8] mb-0.5">
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#eef0f5] leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs text-[#7a8296] mt-1 leading-relaxed">{subtitle}</p>
        )}
      </div>

      {right && (
        <div className="flex flex-wrap items-center gap-2">{right}</div>
      )}
    </header>
  );
};
