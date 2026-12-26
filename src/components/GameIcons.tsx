import React from 'react';

export const SpiderIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="sp-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#267C58" />
        <stop offset="100%" stopColor="#124732" />
      </linearGradient>
      <filter id="sp-shadow" x="-15%" y="-15%" width="130%" height="130%">
        <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#092418" floodOpacity="0.35" />
      </filter>
    </defs>
    <rect width="120" height="120" fill="url(#sp-bg)" />
    {/* Subtle silk web lines in top-right */}
    <g stroke="#E9D18B" strokeOpacity="0.22" strokeWidth="1.2" fill="none">
      <line x1="120" y1="0" x2="72" y2="48" />
      <line x1="120" y1="0" x2="94" y2="62" />
      <line x1="120" y1="0" x2="56" y2="26" />
      <path d="M 86 0 Q 92 22 120 34" />
      <path d="M 64 0 Q 76 34 120 56" />
    </g>
    {/* Back card (fanned left) */}
    <g transform="rotate(-12 54 68)" filter="url(#sp-shadow)">
      <rect x="24" y="28" width="48" height="66" rx="8" fill="#FFFDF8" stroke="#E5DEC9" strokeWidth="1.2" />
      <text x="32" y="45" fontSize="15" fontWeight="700" fill="#C82333" fontFamily="Georgia, serif">
        K
      </text>
      <text x="32" y="59" fontSize="14" fill="#C82333">
        ♥
      </text>
    </g>
    {/* Front card (fanned right) */}
    <g transform="rotate(8 68 66)" filter="url(#sp-shadow)">
      <rect x="46" y="24" width="50" height="68" rx="8" fill="#FFFDF9" stroke="#E5DEC9" strokeWidth="1.2" />
      <text x="54" y="42" fontSize="16" fontWeight="700" fill="#1C222D" fontFamily="Georgia, serif">
        A
      </text>
      <text x="71" y="72" textAnchor="middle" fontSize="34" fill="#1C222D">
        ♠
      </text>
    </g>
  </svg>
);

export const FreeCellIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="fc-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#3B6EA5" />
        <stop offset="100%" stopColor="#23456E" />
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#fc-bg)" />
    {/* 4 free cells at top */}
    <rect x="16" y="20" width="18" height="24" rx="4" fill="#FFFDF8" fillOpacity="0.22" stroke="#FFFDF8" strokeOpacity="0.5" strokeWidth="1.2" />
    <rect x="39" y="20" width="18" height="24" rx="4" fill="#FFFDF8" fillOpacity="0.22" stroke="#FFFDF8" strokeOpacity="0.5" strokeWidth="1.2" />
    <rect x="63" y="20" width="18" height="24" rx="4" fill="#FFFDF8" fillOpacity="0.92" />
    <rect x="86" y="20" width="18" height="24" rx="4" fill="#FFFDF8" fillOpacity="0.92" />
    <text x="72" y="37" textAnchor="middle" fontSize="13" fill="#C82333">♦</text>
    <text x="95" y="37" textAnchor="middle" fontSize="13" fill="#1C222D">♣</text>
    {/* Stacked cards below */}
    <rect x="30" y="54" width="60" height="44" rx="8" fill="#FFFDF8" fillOpacity="0.95" />
    <text x="60" y="84" textAnchor="middle" fontSize="26" fill="#C82333">♥</text>
  </svg>
);

export const MahjongIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="mj-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#C95A49" />
        <stop offset="100%" stopColor="#8F3227" />
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#mj-bg)" />
    {/* Back tile */}
    <rect x="24" y="26" width="46" height="62" rx="9" fill="#F2E7D3" />
    <rect x="24" y="24" width="46" height="58" rx="9" fill="#FFFDF7" stroke="#DFD2BC" strokeWidth="1.5" />
    {/* Front tile */}
    <rect x="48" y="34" width="48" height="64" rx="9" fill="#2A7B56" />
    <rect x="48" y="30" width="48" height="58" rx="9" fill="#FFFDF8" stroke="#E2D7C5" strokeWidth="1.5" />
    <text x="72" y="68" textAnchor="middle" fontSize="34" fontWeight="700" fill="#C82333" fontFamily="'Noto Serif SC', serif">
      中
    </text>
  </svg>
);

export const SudokuIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="su-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#D69B46" />
        <stop offset="100%" stopColor="#A66E24" />
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#su-bg)" />
    <rect x="22" y="22" width="76" height="76" rx="12" fill="#FFFDF8" />
    <g stroke="#D9C8AE" strokeWidth="1.6">
      <line x1="47.3" y1="22" x2="47.3" y2="98" />
      <line x1="72.6" y1="22" x2="72.6" y2="98" />
      <line x1="22" y1="47.3" x2="98" y2="47.3" />
      <line x1="22" y1="72.6" x2="98" y2="72.6" />
    </g>
    <g fontFamily="Georgia, serif" fontWeight="700" fontSize="18" textAnchor="middle" fill="#3B2E22">
      <text x="34.5" y="41">9</text>
      <text x="60" y="66" fill="#C84B36">5</text>
      <text x="85.5" y="41">3</text>
      <text x="34.5" y="91">7</text>
      <text x="85.5" y="91">1</text>
    </g>
  </svg>
);

export const MatchIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="mt-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#5D9B7E" />
        <stop offset="100%" stopColor="#3B7259" />
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#mt-bg)" />
    <circle cx="42" cy="44" r="17" fill="#F4A261" />
    <circle cx="78" cy="44" r="17" fill="#E76F51" />
    <circle cx="42" cy="78" r="17" fill="#E9C46A" />
    <circle cx="78" cy="78" r="17" fill="#F4A261" />
    <circle cx="37" cy="39" r="4" fill="#FFFDF8" fillOpacity="0.6" />
    <circle cx="73" cy="39" r="4" fill="#FFFDF8" fillOpacity="0.6" />
    <circle cx="37" cy="73" r="4" fill="#FFFDF8" fillOpacity="0.6" />
    <circle cx="73" cy="73" r="4" fill="#FFFDF8" fillOpacity="0.6" />
  </svg>
);

export const ChessIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="ch-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#8D6A4E" />
        <stop offset="100%" stopColor="#5D4330" />
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#ch-bg)" />
    <circle cx="60" cy="62" r="36" fill="#C9A26D" />
    <circle cx="60" cy="58" r="35" fill="#F7E8CE" stroke="#C59D67" strokeWidth="2.5" />
    <circle cx="60" cy="58" r="28" fill="none" stroke="#B63D2E" strokeWidth="2" />
    <text x="60" y="70" textAnchor="middle" fontSize="34" fontWeight="700" fill="#B63D2E" fontFamily="'Noto Serif SC', serif">
      帅
    </text>
  </svg>
);
