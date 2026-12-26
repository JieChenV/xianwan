export const GOMOKU_SIZE = 15;

/** 0 = empty, 1 = black (player), 2 = white (AI) */
export type Stone = 0 | 1 | 2;

export type GomokuDifficulty = 'easy' | 'normal';

export interface GomokuMove {
  r: number;
  c: number;
  stone: 1 | 2;
}

export interface GomokuSnapshot {
  board: Stone[][];
  turn: 1 | 2;
  lastMove: GomokuMove | null;
  moves: number;
}

export interface GomokuState extends GomokuSnapshot {
  difficulty: GomokuDifficulty;
  winner: 0 | 1 | 2 | 'draw';
  winLine: [number, number][];
  history: GomokuSnapshot[];
  elapsedSeconds: number;
}

export const GOMOKU_DIFF_META: Record<
  GomokuDifficulty,
  { label: string; shortLabel: string; desc: string }
> = {
  easy: {
    label: '轻松入门',
    shortLabel: '轻松',
    desc: '电脑落子温和自然，赢棋成就感满满',
  },
  normal: {
    label: '棋逢对手',
    shortLabel: '标准',
    desc: '电脑会攻守兼备，过过对弈棋瘾',
  },
};
