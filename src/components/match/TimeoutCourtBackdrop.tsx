import React from 'react';

/** Disegno della metà campo. */
export const TimeoutCourtBackdrop: React.FC = () => {
  return (
    <svg
      viewBox="0 0 400 250"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="timeoutCourtBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f1b30" />
          <stop offset="100%" stopColor="#070c18" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="400" height="250" fill="url(#timeoutCourtBg)" />

      {/* Area pitturata calda */}
      <rect
        x="145"
        y="10"
        width="110"
        height="108"
        fill="rgba(245, 158, 11, 0.08)"
        stroke="rgba(148, 163, 184, 0.35)"
        strokeWidth="1.5"
      />

      {/* Perimetro campo */}
      <rect
        x="12"
        y="10"
        width="376"
        height="232"
        rx="4"
        fill="none"
        stroke="rgba(148, 163, 184, 0.4)"
        strokeWidth="1.75"
      />

      {/* Arco da 3 punti */}
      <line
        x1="46"
        y1="10"
        x2="46"
        y2="66"
        stroke="rgba(148, 163, 184, 0.34)"
        strokeWidth="1.5"
      />
      <line
        x1="354"
        y1="10"
        x2="354"
        y2="66"
        stroke="rgba(148, 163, 184, 0.34)"
        strokeWidth="1.5"
      />
      <path
        d="M 46 66 A 154 132 0 0 0 354 66"
        fill="none"
        stroke="rgba(148, 163, 184, 0.34)"
        strokeWidth="1.5"
      />

      {/* Lunetta tiro libero */}
      <path
        d="M 164 118 A 36 36 0 0 0 236 118"
        fill="none"
        stroke="rgba(148, 163, 184, 0.35)"
        strokeWidth="1.4"
      />
      <path
        d="M 164 118 A 36 36 0 0 1 236 118"
        fill="none"
        stroke="rgba(148, 163, 184, 0.22)"
        strokeDasharray="4 4"
        strokeWidth="1.2"
      />

      {/* Tabellone, area ristretta e canestro */}
      <line
        x1="178"
        y1="24"
        x2="222"
        y2="24"
        stroke="rgba(226, 232, 240, 0.65)"
        strokeWidth="2.5"
      />
      <path
        d="M 176 33 A 24 24 0 0 0 224 33"
        fill="none"
        stroke="rgba(148, 163, 184, 0.32)"
        strokeWidth="1.2"
      />
      <circle
        cx="200"
        cy="33"
        r="5.5"
        fill="none"
        stroke="#f97316"
        strokeWidth="2.2"
      />

      {/* Semicerchio metà campo in basso */}
      <path
        d="M 162 242 A 38 38 0 0 1 238 242"
        fill="none"
        stroke="rgba(148, 163, 184, 0.28)"
        strokeWidth="1.4"
      />
    </svg>
  );
};
