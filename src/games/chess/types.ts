export type Side = 'red' | 'black';

export type PieceType = 'K' | 'A' | 'E' | 'H' | 'R' | 'C' | 'P';

export interface ChessPiece {
  id: string;
  side: Side;
  type: PieceType;
}

export type ChessBoard = (ChessPiece | null)[][];

export type ChessMode = 'ai-easy' | 'ai-normal' | 'puzzle';

export interface ChessMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
}

export interface ChessSnapshot {
  board: ChessBoard;
  turn: Side;
  lastMove: ChessMove | null;
  moves: number;
}

export interface ChessState extends ChessSnapshot {
  mode: ChessMode;
  puzzleIndex: number;
  inCheck: Side | null;
  winner: Side | null;
  history: ChessSnapshot[];
  elapsedSeconds: number;
}

export const PIECE_LABEL: Record<Side, Record<PieceType, string>> = {
  red: {
    K: '帅',
    A: '仕',
    E: '相',
    H: '马',
    R: '车',
    C: '炮',
    P: '兵',
  },
  black: {
    K: '将',
    A: '士',
    E: '象',
    H: '马',
    R: '车',
    C: '炮',
    P: '卒',
  },
};

export const CHESS_MODE_META: Record<
  ChessMode,
  { label: string; shortLabel: string; desc: string }
> = {
  'ai-easy': {
    label: '休闲对弈 · 轻松',
    shortLabel: '休闲',
    desc: '电脑走棋柔和不刁钻，适合日常消遣',
  },
  'ai-normal': {
    label: '棋逢对手 · 标准',
    shortLabel: '标准',
    desc: '电脑会思考攻防，过过棋瘾正合适',
  },
  puzzle: {
    label: '经典残局 · 解闷',
    shortLabel: '残局',
    desc: '精选 5 局经典杀法，一步绝杀成就感满满',
  },
};
