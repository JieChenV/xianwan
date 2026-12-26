export type BubbleColor = 0 | 1 | 2 | 3 | 4 | 5;

export type BubbleDifficulty = 'easy' | 'normal';

export const BUBBLE_COLS = 11;
export const MAX_ROWS = 12; // row 11 (index MAX_ROWS - 1) is the danger row

export interface BubblePaletteEntry {
  id: BubbleColor;
  name: string;
  base: string;
  light: string;
  dark: string;
  rim: string;
  symbol: string;
}

/** High-contrast warm jewel palette with distinct inner emblems for easy senior recognition */
export const BUBBLE_PALETTE: BubblePaletteEntry[] = [
  {
    id: 0,
    name: '珊瑚红',
    base: '#e2544a',
    light: '#ffb3a8',
    dark: '#9b231c',
    rim: '#ffdad4',
    symbol: 'heart',
  },
  {
    id: 1,
    name: '琥珀金',
    base: '#e8a22a',
    light: '#ffe69a',
    dark: '#9b5f07',
    rim: '#fff4cc',
    symbol: 'star',
  },
  {
    id: 2,
    name: '翡翠绿',
    base: '#2fa86f',
    light: '#98f0c0',
    dark: '#14643f',
    rim: '#d4fae4',
    symbol: 'leaf',
  },
  {
    id: 3,
    name: '天青蓝',
    base: '#3384d6',
    light: '#a4d5ff',
    dark: '#154680',
    rim: '#d8eeff',
    symbol: 'drop',
  },
  {
    id: 4,
    name: '丁香紫',
    base: '#8d5cc7',
    light: '#d8beff',
    dark: '#4d277d',
    rim: '#eee2ff',
    symbol: 'diamond',
  },
  {
    id: 5,
    name: '蜜桃橙',
    base: '#ef7b38',
    light: '#ffd0a6',
    dark: '#a34010',
    rim: '#ffe7d1',
    symbol: 'petal',
  },
];

export interface BubbleDifficultyConfig {
  id: BubbleDifficulty;
  label: string;
  desc: string;
  minColors: number;
  maxColors: number;
  missesBeforeDrop: number;
}

export const DIFFICULTY_CONFIG: Record<BubbleDifficulty, BubbleDifficultyConfig> = {
  easy: {
    id: 'easy',
    label: '轻松',
    desc: '4-5 色 · 节奏舒缓',
    minColors: 4,
    maxColors: 5,
    missesBeforeDrop: 6,
  },
  normal: {
    id: 'normal',
    label: '标准',
    desc: '5-6 色 · 乐趣满满',
    minColors: 5,
    maxColors: 6,
    missesBeforeDrop: 5,
  },
};

export interface BubbleCell {
  r: number;
  c: number;
}

export interface BubbleSnapshot {
  grid: (BubbleColor | null)[][];
  rowParity: 0 | 1;
  currentColor: BubbleColor;
  nextColor: BubbleColor;
  missesLeft: number;
  score: number;
  shots: number;
}

export interface BubbleState {
  level: number;
  difficulty: BubbleDifficulty;
  patternId: string;
  patternName: string;
  grid: (BubbleColor | null)[][];
  rowParity: 0 | 1;
  colorCount: number;
  currentColor: BubbleColor;
  nextColor: BubbleColor;
  missesLeft: number;
  maxMisses: number;
  score: number;
  bestScore: number;
  shots: number;
  won: boolean;
  lost: boolean;
  history: BubbleSnapshot[];
}

export interface ShotOutcome {
  state: BubbleState;
  popped: { r: number; c: number; color: BubbleColor }[];
  dropped: { r: number; c: number; color: BubbleColor }[];
  ceilingDropped: boolean;
  comboSize: number;
}
