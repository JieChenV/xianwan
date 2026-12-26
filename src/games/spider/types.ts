export type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds';

export type Difficulty = 1 | 2 | 4;

export interface Card {
  id: string;
  suit: Suit;
  /** 1 = A, 2..10, 11 = J, 12 = Q, 13 = K */
  rank: number;
  faceUp: boolean;
}

export interface GameSnapshot {
  columns: Card[][];
  stock: Card[];
  completedSuits: Suit[];
  moves: number;
  score: number;
}

export interface SpiderState extends GameSnapshot {
  difficulty: Difficulty;
  history: GameSnapshot[];
  elapsedSeconds: number;
  won: boolean;
}

export type HintResult =
  | { type: 'move'; fromCol: number; cardIndex: number; toCol: number }
  | { type: 'deal' }
  | { type: 'none' };

export const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  clubs: '♣',
  diamonds: '♦',
};

export const SUIT_COLOR: Record<Suit, 'black' | 'red'> = {
  spades: 'black',
  hearts: 'red',
  clubs: 'black',
  diamonds: 'red',
};

export const DIFFICULTY_META: Record<
  Difficulty,
  { label: string; shortLabel: string; desc: string }
> = {
  1: {
    label: '单花色 · 入门',
    shortLabel: '单花色',
    desc: '全部为黑桃，最轻松易上手，推荐日常休闲',
  },
  2: {
    label: '双花色 · 进阶',
    shortLabel: '双花色',
    desc: '黑桃与红桃搭配，适度动脑更有乐趣',
  },
  4: {
    label: '四花色 · 挑战',
    shortLabel: '四花色',
    desc: '全副四种花色，经典高难度挑战',
  },
};

export function rankToLabel(rank: number): string {
  switch (rank) {
    case 1:
      return 'A';
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    default:
      return String(rank);
  }
}
