import { Card, Suit, SUIT_COLOR, SUIT_SYMBOL, rankToLabel } from '../spider/types';

export type { Card, Suit };
export { SUIT_COLOR, SUIT_SYMBOL, rankToLabel };

export type KlondikeDrawMode = 1 | 3;

export type KlondikeSource =
  | { zone: 'waste' }
  | { zone: 'tableau'; col: number; cardIndex: number }
  | { zone: 'foundation'; index: number };

export type KlondikeTarget =
  | { zone: 'foundation'; index: number }
  | { zone: 'tableau'; col: number };

export interface KlondikeSnapshot {
  stock: Card[];
  waste: Card[];
  foundations: Card[][]; // 4 piles
  tableau: Card[][]; // 7 columns
  moves: number;
  score: number;
}

export interface KlondikeState extends KlondikeSnapshot {
  drawMode: KlondikeDrawMode;
  history: KlondikeSnapshot[];
  elapsedSeconds: number;
  won: boolean;
}

export type KlondikeHint =
  | { type: 'move'; from: KlondikeSource; to: KlondikeTarget }
  | { type: 'draw' }
  | { type: 'none' };

export const FOUNDATION_SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
