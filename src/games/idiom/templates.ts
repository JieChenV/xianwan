export type IdiomTier = 'easy' | 'normal' | 'hard';
export type IdiomDifficulty = 'all' | IdiomTier;

export interface SlotDef {
  row: number;
  col: number;
  dir: 'h' | 'v';
}

export interface IdiomTemplate {
  id: string;
  name: string;
  tier: IdiomTier;
  rows: number;
  cols: number;
  slots: SlotDef[];
}

export const IDIOM_TEMPLATES: readonly IdiomTemplate[] = [
  // Easy (3-4 idioms)
  {
    id: 'z_pavilion',
    name: '三才小筑',
    tier: 'easy',
    rows: 6,
    cols: 6,
    slots: [
      { row: 1, col: 1, dir: 'h' },
      { row: 1, col: 3, dir: 'v' },
      { row: 3, col: 1, dir: 'h' },
    ],
  },
  {
    id: 'staircase',
    name: '步步登高',
    tier: 'easy',
    rows: 7,
    cols: 7,
    slots: [
      { row: 1, col: 0, dir: 'h' },
      { row: 1, col: 2, dir: 'v' },
      { row: 3, col: 2, dir: 'h' },
      { row: 3, col: 5, dir: 'v' },
    ],
  },
  {
    id: 'cross_window',
    name: '十字花窗',
    tier: 'easy',
    rows: 7,
    cols: 7,
    slots: [
      { row: 1, col: 1, dir: 'h' },
      { row: 1, col: 1, dir: 'v' },
      { row: 1, col: 3, dir: 'v' },
      { row: 3, col: 3, dir: 'h' },
    ],
  },
  {
    id: 'twin_gate',
    name: '对称双柱',
    tier: 'easy',
    rows: 7,
    cols: 6,
    slots: [
      { row: 1, col: 1, dir: 'h' },
      { row: 0, col: 4, dir: 'v' },
      { row: 3, col: 1, dir: 'h' },
      { row: 3, col: 1, dir: 'v' },
    ],
  },

  // Normal (5 idioms)
  {
    id: 'windmill',
    name: '风车流转',
    tier: 'normal',
    rows: 8,
    cols: 8,
    slots: [
      { row: 1, col: 1, dir: 'h' },
      { row: 1, col: 2, dir: 'v' },
      { row: 4, col: 2, dir: 'h' },
      { row: 4, col: 5, dir: 'v' },
      { row: 6, col: 2, dir: 'h' },
    ],
  },
  {
    id: 'corridor',
    name: '长廊蜿蜒',
    tier: 'normal',
    rows: 8,
    cols: 8,
    slots: [
      { row: 1, col: 1, dir: 'h' },
      { row: 1, col: 3, dir: 'v' },
      { row: 4, col: 3, dir: 'h' },
      { row: 4, col: 6, dir: 'v' },
      { row: 7, col: 3, dir: 'h' },
    ],
  },
  {
    id: 'pagoda',
    name: '亭台飞檐',
    tier: 'normal',
    rows: 7,
    cols: 7,
    slots: [
      { row: 1, col: 1, dir: 'h' },
      { row: 0, col: 4, dir: 'v' },
      { row: 3, col: 2, dir: 'h' },
      { row: 3, col: 2, dir: 'v' },
      { row: 6, col: 2, dir: 'h' },
    ],
  },
  {
    id: 'bamboo',
    name: '竹节连环',
    tier: 'normal',
    rows: 7,
    cols: 6,
    slots: [
      { row: 0, col: 1, dir: 'h' },
      { row: 0, col: 3, dir: 'v' },
      { row: 3, col: 0, dir: 'h' },
      { row: 3, col: 0, dir: 'v' },
      { row: 6, col: 0, dir: 'h' },
    ],
  },

  // Hard (6 idioms)
  {
    id: 'gallery',
    name: '锦绣画卷',
    tier: 'hard',
    rows: 7,
    cols: 7,
    slots: [
      { row: 0, col: 1, dir: 'h' },
      { row: 0, col: 1, dir: 'v' },
      { row: 3, col: 0, dir: 'h' },
      { row: 3, col: 3, dir: 'v' },
      { row: 6, col: 3, dir: 'h' },
      { row: 3, col: 6, dir: 'v' },
    ],
  },
  {
    id: 'garden',
    name: '百花园林',
    tier: 'hard',
    rows: 7,
    cols: 7,
    slots: [
      { row: 0, col: 0, dir: 'h' },
      { row: 0, col: 0, dir: 'v' },
      { row: 0, col: 3, dir: 'v' },
      { row: 3, col: 3, dir: 'h' },
      { row: 3, col: 6, dir: 'v' },
      { row: 6, col: 3, dir: 'h' },
    ],
  },
];

export function pickRandomTemplate(
  difficulty: IdiomDifficulty,
  excludeId?: string
): IdiomTemplate {
  const tierPool =
    difficulty === 'all'
      ? IDIOM_TEMPLATES
      : IDIOM_TEMPLATES.filter((t) => t.tier === difficulty);

  const filtered = excludeId
    ? tierPool.filter((t) => t.id !== excludeId)
    : tierPool;

  const pool = filtered.length > 0 ? filtered : tierPool;
  return pool[Math.floor(Math.random() * pool.length)];
}
