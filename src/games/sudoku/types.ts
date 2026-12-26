export type SudokuDifficulty = 'easy' | 'medium' | 'hard';

export interface SudokuCell {
  value: number; // 0 = empty, 1..9
  given: boolean;
  notes: number[];
}

export interface SudokuSnapshot {
  board: SudokuCell[][];
  moves: number;
}

export interface SudokuState extends SudokuSnapshot {
  difficulty: SudokuDifficulty;
  solution: number[][];
  hintsUsed: number;
  elapsedSeconds: number;
  history: SudokuSnapshot[];
  won: boolean;
}

export const SUDOKU_DIFF_META: Record<
  SudokuDifficulty,
  { label: string; shortLabel: string; holes: number; desc: string }
> = {
  easy: {
    label: '轻松 · 入门',
    shortLabel: '轻松',
    holes: 36,
    desc: '提示数字多，轻松活络脑筋',
  },
  medium: {
    label: '标准 · 适中',
    shortLabel: '标准',
    holes: 45,
    desc: '经典难度，不紧不慢刚刚好',
  },
  hard: {
    label: '挑战 · 进阶',
    shortLabel: '挑战',
    holes: 52,
    desc: '留白更多，适合喜欢动脑的朋友',
  },
};
