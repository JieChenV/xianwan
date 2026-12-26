import { IdiomDifficulty } from './templates';

export type { IdiomDifficulty };

export interface IdiomWord {
  text: string;
  row: number;
  col: number;
  dir: 'h' | 'v';
  meaning: string;
}

export interface IdiomCell {
  char: string;
  given: boolean;
  value: string;
  locked: boolean;
}

export interface TrayChar {
  uid: string;
  char: string;
  /** Cell key ("r,c") where this tray char is currently placed, or null */
  usedAt: string | null;
}

export interface IdiomSnapshot {
  cells: Record<string, IdiomCell>;
  tray: TrayChar[];
  moves: number;
}

export interface IdiomState extends IdiomSnapshot {
  level: number;
  difficulty: IdiomDifficulty;
  shapeId: string;
  shapeName: string;
  rows: number;
  cols: number;
  words: IdiomWord[];
  givens: Array<[number, number]>;
  solvedCount: number;
  learnedIdioms: string[];
  recentIdioms: string[];
  won: boolean;
  history: IdiomSnapshot[];
}

export const IDIOM_DIFF_META: Record<
  IdiomDifficulty,
  { label: string; shortLabel: string; desc: string }
> = {
  all: {
    label: '随机百变 · 推荐',
    shortLabel: '百变',
    desc: '每次新关随机换一种图形与成语组合',
  },
  easy: {
    label: '轻松小盘 · 3-4成语',
    shortLabel: '轻松',
    desc: '格子大字清晰，轻松活络脑筋',
  },
  normal: {
    label: '标准中盘 · 5成语',
    shortLabel: '标准',
    desc: '交叉丰富，趣味耐玩',
  },
  hard: {
    label: '丰富大盘 · 6成语',
    shortLabel: '丰富',
    desc: '成语更多，满满成就感',
  },
};
