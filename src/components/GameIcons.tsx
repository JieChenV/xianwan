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

export const WoodBlockIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="wb-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#7A5234" />
        <stop offset="100%" stopColor="#4A2E1A" />
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#wb-bg)" />
    <rect x="18" y="18" width="84" height="84" rx="14" fill="#352012" />
    {/* L-shaped warm wood blocks */}
    <rect x="24" y="24" width="22" height="22" rx="5" fill="#E8B874" stroke="#F8DFB4" strokeWidth="1.2" />
    <rect x="49" y="24" width="22" height="22" rx="5" fill="#E8B874" stroke="#F8DFB4" strokeWidth="1.2" />
    <rect x="24" y="49" width="22" height="22" rx="5" fill="#C98344" stroke="#EBC094" strokeWidth="1.2" />
    <rect x="49" y="49" width="22" height="22" rx="5" fill="#C98344" stroke="#EBC094" strokeWidth="1.2" />
    <rect x="74" y="49" width="22" height="22" rx="5" fill="#D99B58" stroke="#F4D3A1" strokeWidth="1.2" />
    <rect x="49" y="74" width="22" height="22" rx="5" fill="#C98344" stroke="#EBC094" strokeWidth="1.2" />
    <rect x="74" y="74" width="22" height="22" rx="5" fill="#E8B874" stroke="#F8DFB4" strokeWidth="1.2" />
  </svg>
);

export const GomokuIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="gm-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#E6C282" />
        <stop offset="100%" stopColor="#BD8F49" />
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#gm-bg)" />
    <g stroke="#6E4A24" strokeWidth="2.2">
      <line x1="20" y1="36" x2="100" y2="36" />
      <line x1="20" y1="60" x2="100" y2="60" />
      <line x1="20" y1="84" x2="100" y2="84" />
      <line x1="36" y1="20" x2="36" y2="100" />
      <line x1="60" y1="20" x2="60" y2="100" />
      <line x1="84" y1="20" x2="84" y2="100" />
    </g>
    <circle cx="36" cy="36" r="11" fill="#1C2026" />
    <circle cx="33" cy="32" r="3" fill="#FFFFFF" fillOpacity="0.35" />
    <circle cx="60" cy="60" r="11" fill="#1C2026" />
    <circle cx="57" cy="56" r="3" fill="#FFFFFF" fillOpacity="0.35" />
    <circle cx="84" cy="84" r="11" fill="#1C2026" />
    <circle cx="81" cy="80" r="3" fill="#FFFFFF" fillOpacity="0.35" />
    <circle cx="84" cy="36" r="11" fill="#FFFDF8" stroke="#BFB29D" strokeWidth="1.5" />
    <circle cx="36" cy="84" r="11" fill="#FFFDF8" stroke="#BFB29D" strokeWidth="1.5" />
  </svg>
);

export const KlondikeIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="kl-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#26827B" />
        <stop offset="100%" stopColor="#134C48" />
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#kl-bg)" />
    <g transform="rotate(-10 52 66)">
      <rect x="24" y="26" width="46" height="64" rx="8" fill="#FFFDF8" stroke="#E5DEC9" strokeWidth="1.2" />
      <text x="32" y="43" fontSize="15" fontWeight="700" fill="#19202C" fontFamily="Georgia, serif">A</text>
      <text x="32" y="57" fontSize="13" fill="#19202C">♠</text>
    </g>
    <g transform="rotate(9 68 62)">
      <rect x="46" y="24" width="48" height="66" rx="8" fill="#FFFDF9" stroke="#E5DEC9" strokeWidth="1.2" />
      <text x="54" y="42" fontSize="15" fontWeight="700" fill="#C82232" fontFamily="Georgia, serif">K</text>
      <text x="70" y="70" textAnchor="middle" fontSize="30" fill="#C82232">♥</text>
    </g>
  </svg>
);

export const IdiomIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="id-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#D6624A" />
        <stop offset="100%" stopColor="#A63A28" />
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#id-bg)" />
    <g fontFamily="'Noto Serif SC', serif" fontWeight="700" fontSize="22" textAnchor="middle">
      <rect x="18" y="22" width="38" height="38" rx="8" fill="#FFFDF8" />
      <text x="37" y="49" fill="#3B2A1E">春</text>
      <rect x="64" y="22" width="38" height="38" rx="8" fill="#E6F5EC" />
      <text x="83" y="49" fill="#1F6E4E">花</text>
      <rect x="18" y="66" width="38" height="38" rx="8" fill="#FBEFD3" />
      <text x="37" y="93" fill="#B8442C">暖</text>
      <rect x="64" y="66" width="38" height="38" rx="8" fill="#FFFDF8" />
      <text x="83" y="93" fill="#3B2A1E">开</text>
    </g>
  </svg>
);

export const BubbleIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="bb-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#268C96" />
        <stop offset="100%" stopColor="#12505A" />
      </linearGradient>
      <radialGradient id="bb-red" cx="35%" cy="32%" r="65%">
        <stop offset="0%" stopColor="#FFB8AE" />
        <stop offset="50%" stopColor="#E2544A" />
        <stop offset="100%" stopColor="#9B231C" />
      </radialGradient>
      <radialGradient id="bb-gold" cx="35%" cy="32%" r="65%">
        <stop offset="0%" stopColor="#FFE8A3" />
        <stop offset="50%" stopColor="#E8A22A" />
        <stop offset="100%" stopColor="#9B5F07" />
      </radialGradient>
      <radialGradient id="bb-jade" cx="35%" cy="32%" r="65%">
        <stop offset="0%" stopColor="#A3F2C6" />
        <stop offset="50%" stopColor="#2FA86F" />
        <stop offset="100%" stopColor="#14643F" />
      </radialGradient>
      <radialGradient id="bb-sky" cx="35%" cy="32%" r="65%">
        <stop offset="0%" stopColor="#B0DAFF" />
        <stop offset="50%" stopColor="#3384D6" />
        <stop offset="100%" stopColor="#154680" />
      </radialGradient>
    </defs>
    <rect width="120" height="120" fill="url(#bb-bg)" />
    {/* Dotted aim line */}
    <line x1="60" y1="98" x2="46" y2="62" stroke="#FFFDF5" strokeOpacity="0.65" strokeWidth="3" strokeDasharray="3 7" strokeLinecap="round" />
    {/* Top bubble cluster */}
    <circle cx="34" cy="34" r="18" fill="url(#bb-red)" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.2" />
    <ellipse cx="28" cy="27" rx="5.5" ry="3" transform="rotate(-32 28 27)" fill="#FFFFFF" fillOpacity="0.72" />
    <circle cx="68" cy="32" r="18" fill="url(#bb-gold)" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.2" />
    <ellipse cx="62" cy="25" rx="5.5" ry="3" transform="rotate(-32 62 25)" fill="#FFFFFF" fillOpacity="0.72" />
    <circle cx="94" cy="48" r="15" fill="url(#bb-jade)" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.2" />
    <ellipse cx="89" cy="42" rx="4.5" ry="2.4" transform="rotate(-32 89 42)" fill="#FFFFFF" fillOpacity="0.72" />
    <circle cx="51" cy="59" r="16" fill="url(#bb-sky)" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.2" />
    <ellipse cx="45.5" cy="53" rx="4.8" ry="2.6" transform="rotate(-32 45.5 53)" fill="#FFFFFF" fillOpacity="0.72" />
    {/* Launcher bubble */}
    <circle cx="60" cy="96" r="14" fill="url(#bb-red)" stroke="#FFFDF5" strokeWidth="2" />
    <ellipse cx="55" cy="90.5" rx="4" ry="2.2" transform="rotate(-32 55 90.5)" fill="#FFFFFF" fillOpacity="0.76" />
  </svg>
);
