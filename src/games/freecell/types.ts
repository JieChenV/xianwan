import { Card, Suit, SUIT_COLOR, SUIT_SYMBOL, rankToLabel } from '../spider/types';

export type { Card, Suit };
export { SUIT_COLOR, SUIT_SYMBOL, rankToLabel };

export interface FreeCellSnapshot {
  freeCells: (Card | null)[];
  foundations: Card[][];
  cascades: Card[][];
  moves: number;
}

export interface FreeCellState extends FreeCellSnapshot {
  history: FreeCellSnapshot[];
  elapsedSeconds: number;
  won: boolean;
}

export type FreeCellSource =
  | { zone: 'freeCell'; index: number }
  | { zone: 'cascade'; col: number; cardIndex: number };

export type FreeCellTarget =
  | { zone: 'freeCell'; index: number }
  | { zone: 'foundation'; index: number }
  | { zone: 'cascade'; col: number };

export interface FreeCellHint {
  from: FreeCellSource;
  to: FreeCellTarget;
}
