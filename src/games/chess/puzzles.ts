import { ChessBoard, PieceType, Side } from './types';

export interface ChessPuzzleDef {
  title: string;
  desc: string;
  pieces: Array<{ r: number; c: number; side: Side; type: PieceType }>;
}

export const CHESS_PUZZLES: ChessPuzzleDef[] = [
  {
    title: '双车错',
    desc: '红方先走，双车交错一步将杀黑将',
    pieces: [
      { r: 0, c: 4, side: 'black', type: 'K' },
      { r: 0, c: 3, side: 'black', type: 'A' },
      { r: 2, c: 0, side: 'black', type: 'E' },
      { r: 9, c: 5, side: 'red', type: 'K' },
      { r: 1, c: 7, side: 'red', type: 'R' },
      { r: 2, c: 8, side: 'red', type: 'R' },
    ],
  },
  {
    title: '马后炮',
    desc: '红方先走，借马当炮架一击定胜负',
    pieces: [
      { r: 0, c: 3, side: 'black', type: 'K' },
      { r: 0, c: 4, side: 'black', type: 'C' },
      { r: 1, c: 4, side: 'black', type: 'A' },
      { r: 9, c: 5, side: 'red', type: 'K' },
      { r: 4, c: 3, side: 'red', type: 'C' },
      { r: 3, c: 1, side: 'red', type: 'H' },
    ],
  },
  {
    title: '重炮杀',
    desc: '红方先走，双炮一线无路可逃',
    pieces: [
      { r: 0, c: 4, side: 'black', type: 'K' },
      { r: 0, c: 3, side: 'black', type: 'A' },
      { r: 2, c: 0, side: 'black', type: 'E' },
      { r: 9, c: 5, side: 'red', type: 'K' },
      { r: 3, c: 4, side: 'red', type: 'C' },
      { r: 4, c: 1, side: 'red', type: 'C' },
    ],
  },
  {
    title: '卧槽马',
    desc: '红方先走，骏马跃入卧槽直取将府',
    pieces: [
      { r: 0, c: 4, side: 'black', type: 'K' },
      { r: 0, c: 3, side: 'black', type: 'A' },
      { r: 2, c: 0, side: 'black', type: 'E' },
      { r: 5, c: 0, side: 'black', type: 'R' },
      { r: 9, c: 5, side: 'red', type: 'K' },
      { r: 1, c: 7, side: 'red', type: 'R' },
      { r: 4, c: 4, side: 'red', type: 'H' },
    ],
  },
  {
    title: '车马冷着',
    desc: '红方先走，车马配合封锁全部退路',
    pieces: [
      { r: 0, c: 4, side: 'black', type: 'K' },
      { r: 0, c: 3, side: 'black', type: 'A' },
      { r: 2, c: 0, side: 'black', type: 'E' },
      { r: 5, c: 0, side: 'black', type: 'R' },
      { r: 9, c: 5, side: 'red', type: 'K' },
      { r: 1, c: 6, side: 'red', type: 'R' },
      { r: 3, c: 3, side: 'red', type: 'H' },
    ],
  },
];

export function buildPuzzleBoard(puzzleIndex: number): ChessBoard {
  const def = CHESS_PUZZLES[puzzleIndex % CHESS_PUZZLES.length];
  const board: ChessBoard = Array.from({ length: 10 }, () =>
    Array.from({ length: 9 }, () => null)
  );
  def.pieces.forEach((p, idx) => {
    board[p.r][p.c] = {
      id: `pz-${puzzleIndex}-${idx}`,
      side: p.side,
      type: p.type,
    };
  });
  return board;
}
