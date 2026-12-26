export type MahjongSize = 'easy' | 'normal' | 'hard';

export type TileCategory = 'wan' | 'tong' | 'tiao' | 'honor';

export interface TileKind {
  key: string;
  label: string;
  subLabel?: string;
  category: TileCategory;
  color: string;
}

export interface TileCell {
  id: string;
  kindKey: string;
}

export interface GridPoint {
  r: number;
  c: number;
}

export interface MahjongSnapshot {
  grid: (TileCell | null)[][];
  moves: number;
  pairsLeft: number;
}

export interface MahjongState extends MahjongSnapshot {
  size: MahjongSize;
  rows: number;
  cols: number;
  history: MahjongSnapshot[];
  elapsedSeconds: number;
  won: boolean;
}

export const MAHJONG_SIZE_META: Record<
  MahjongSize,
  { label: string; shortLabel: string; rows: number; cols: number; desc: string }
> = {
  easy: {
    label: '轻松 · 6×6',
    shortLabel: '轻松',
    rows: 6,
    cols: 6,
    desc: '共 36 张大字麻将，轻松护眼最舒心',
  },
  normal: {
    label: '标准 · 8×6',
    shortLabel: '标准',
    rows: 8,
    cols: 6,
    desc: '共 48 张牌，耐玩又不累',
  },
  hard: {
    label: '挑战 · 10×6',
    shortLabel: '挑战',
    rows: 10,
    cols: 6,
    desc: '共 60 张牌，满满成就感',
  },
};

const WAN_LABELS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const NUM_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export const TILE_KINDS: TileKind[] = [
  ...WAN_LABELS.map((ch, idx) => ({
    key: `w${idx + 1}`,
    label: ch,
    subLabel: '萬',
    category: 'wan' as TileCategory,
    color: '#B92929',
  })),
  ...NUM_LABELS.map((n, idx) => ({
    key: `b${idx + 1}`,
    label: n,
    subLabel: '筒',
    category: 'tong' as TileCategory,
    color: '#1F5C99',
  })),
  ...NUM_LABELS.map((n, idx) => ({
    key: `t${idx + 1}`,
    label: n,
    subLabel: '条',
    category: 'tiao' as TileCategory,
    color: '#1D6F4B',
  })),
  { key: 'h_east', label: '東', category: 'honor', color: '#1F2937' },
  { key: 'h_south', label: '南', category: 'honor', color: '#1F2937' },
  { key: 'h_west', label: '西', category: 'honor', color: '#1F2937' },
  { key: 'h_north', label: '北', category: 'honor', color: '#1F2937' },
  { key: 'h_zhong', label: '中', category: 'honor', color: '#C82232' },
  { key: 'h_fa', label: '發', category: 'honor', color: '#1E6F49' },
  { key: 'h_bai', label: '白', category: 'honor', color: '#2E5B88' },
];

export const TILE_KIND_MAP: Record<string, TileKind> = Object.fromEntries(
  TILE_KINDS.map((t) => [t.key, t])
);
