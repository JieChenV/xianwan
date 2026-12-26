import { MahjongDifficulty } from './shapes';

export type { MahjongDifficulty };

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
  difficulty: MahjongDifficulty;
  level: number;
  shapeId: string;
  shapeName: string;
  rows: number;
  cols: number;
  history: MahjongSnapshot[];
  elapsedSeconds: number;
  won: boolean;
}

export const MAHJONG_DIFF_META: Record<
  MahjongDifficulty,
  { label: string; shortLabel: string; desc: string }
> = {
  all: {
    label: '随机百变 · 推荐',
    shortLabel: '百变',
    desc: '每次新开一关，随机换一种吉祥造型（共 18 种）',
  },
  easy: {
    label: '轻松小盘 · 24-30张',
    shortLabel: '轻松',
    desc: '牌少字大，轻松护眼最舒心',
  },
  normal: {
    label: '标准中盘 · 34-38张',
    shortLabel: '标准',
    desc: '造型丰富多样，耐玩不累',
  },
  hard: {
    label: '挑战大盘 · 40-48张',
    shortLabel: '挑战',
    desc: '牌多过瘾，满满成就感',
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
