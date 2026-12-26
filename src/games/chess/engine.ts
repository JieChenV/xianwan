import {
  ChessBoard,
  ChessMode,
  ChessMove,
  ChessPiece,
  ChessSnapshot,
  ChessState,
  PieceType,
  Side,
} from './types';
import { buildPuzzleBoard } from './puzzles';

const STORAGE_KEY = 'xianwan_chess_save_v1';
const MAX_HISTORY = 120;

export function createStandardBoard(): ChessBoard {
  const board: ChessBoard = Array.from({ length: 10 }, () =>
    Array.from({ length: 9 }, () => null)
  );
  let uid = 0;
  const place = (r: number, c: number, side: Side, type: PieceType) => {
    board[r][c] = { id: `xq-${uid++}`, side, type };
  };

  const backRank: PieceType[] = ['R', 'H', 'E', 'A', 'K', 'A', 'E', 'H', 'R'];
  backRank.forEach((type, c) => {
    place(0, c, 'black', type);
    place(9, c, 'red', type);
  });

  place(2, 1, 'black', 'C');
  place(2, 7, 'black', 'C');
  place(7, 1, 'red', 'C');
  place(7, 7, 'red', 'C');

  for (let c = 0; c < 9; c += 2) {
    place(3, c, 'black', 'P');
    place(6, c, 'red', 'P');
  }

  return board;
}

export function cloneBoard(board: ChessBoard): ChessBoard {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

function inside(r: number, c: number): boolean {
  return r >= 0 && r < 10 && c >= 0 && c < 9;
}

function insidePalace(r: number, c: number, side: Side): boolean {
  if (c < 3 || c > 5) return false;
  return side === 'red' ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

function otherSide(side: Side): Side {
  return side === 'red' ? 'black' : 'red';
}

function findGeneral(board: ChessBoard, side: Side): [number, number] | null {
  const rStart = side === 'red' ? 7 : 0;
  const rEnd = side === 'red' ? 9 : 2;
  for (let r = rStart; r <= rEnd; r++) {
    for (let c = 3; c <= 5; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.type === 'K') return [r, c];
    }
  }
  return null;
}

export function isGeneralsFacing(board: ChessBoard): boolean {
  const rk = findGeneral(board, 'red');
  const bk = findGeneral(board, 'black');
  if (!rk || !bk || rk[1] !== bk[1]) return false;
  const c = rk[1];
  for (let r = bk[0] + 1; r < rk[0]; r++) {
    if (board[r][c] !== null) return false;
  }
  return true;
}

function getPseudoMoves(board: ChessBoard, r: number, c: number): ChessMove[] {
  const piece = board[r][c];
  if (!piece) return [];
  const moves: ChessMove[] = [];
  const { side, type } = piece;

  const tryAdd = (tr: number, tc: number) => {
    if (!inside(tr, tc)) return;
    const dst = board[tr][tc];
    if (dst && dst.side === side) return;
    moves.push({ fromR: r, fromC: c, toR: tr, toC: tc });
  };

  if (type === 'K') {
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      const tr = r + dr;
      const tc = c + dc;
      if (insidePalace(tr, tc, side)) tryAdd(tr, tc);
    }
  } else if (type === 'A') {
    for (const [dr, dc] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ]) {
      const tr = r + dr;
      const tc = c + dc;
      if (insidePalace(tr, tc, side)) tryAdd(tr, tc);
    }
  } else if (type === 'E') {
    for (const [dr, dc] of [
      [-2, -2],
      [-2, 2],
      [2, -2],
      [2, 2],
    ]) {
      const tr = r + dr;
      const tc = c + dc;
      if (!inside(tr, tc)) continue;
      if (side === 'red' && tr < 5) continue;
      if (side === 'black' && tr > 4) continue;
      if (board[r + dr / 2][c + dc / 2] !== null) continue;
      tryAdd(tr, tc);
    }
  } else if (type === 'H') {
    const jumps: Array<[number, number, number, number]> = [
      [-2, -1, -1, 0],
      [-2, 1, -1, 0],
      [2, -1, 1, 0],
      [2, 1, 1, 0],
      [-1, -2, 0, -1],
      [1, -2, 0, -1],
      [-1, 2, 0, 1],
      [1, 2, 0, 1],
    ];
    for (const [dr, dc, lr, lc] of jumps) {
      if (!inside(r + dr, c + dc)) continue;
      if (board[r + lr][c + lc] !== null) continue;
      tryAdd(r + dr, c + dc);
    }
  } else if (type === 'R') {
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      let tr = r + dr;
      let tc = c + dc;
      while (inside(tr, tc)) {
        const dst = board[tr][tc];
        if (!dst) {
          moves.push({ fromR: r, fromC: c, toR: tr, toC: tc });
        } else {
          if (dst.side !== side) {
            moves.push({ fromR: r, fromC: c, toR: tr, toC: tc });
          }
          break;
        }
        tr += dr;
        tc += dc;
      }
    }
  } else if (type === 'C') {
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      let tr = r + dr;
      let tc = c + dc;
      let jumped = false;
      while (inside(tr, tc)) {
        const dst = board[tr][tc];
        if (!jumped) {
          if (!dst) {
            moves.push({ fromR: r, fromC: c, toR: tr, toC: tc });
          } else {
            jumped = true;
          }
        } else if (dst) {
          if (dst.side !== side) {
            moves.push({ fromR: r, fromC: c, toR: tr, toC: tc });
          }
          break;
        }
        tr += dr;
        tc += dc;
      }
    }
  } else if (type === 'P') {
    const dir = side === 'red' ? -1 : 1;
    tryAdd(r + dir, c);
    const crossed = side === 'red' ? r <= 4 : r >= 5;
    if (crossed) {
      tryAdd(r, c - 1);
      tryAdd(r, c + 1);
    }
  }

  return moves;
}

export function isInCheck(board: ChessBoard, side: Side): boolean {
  if (isGeneralsFacing(board)) return true;
  const g = findGeneral(board, side);
  if (!g) return true;
  const enemy = otherSide(side);
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p || p.side !== enemy) continue;
      const pseudo = getPseudoMoves(board, r, c);
      if (pseudo.some((m) => m.toR === g[0] && m.toC === g[1])) {
        return true;
      }
    }
  }
  return false;
}

function applyRawMove(board: ChessBoard, move: ChessMove): ChessBoard {
  const next = cloneBoard(board);
  next[move.toR][move.toC] = next[move.fromR][move.fromC];
  next[move.fromR][move.fromC] = null;
  return next;
}

export function getLegalMoves(board: ChessBoard, r: number, c: number): ChessMove[] {
  const piece = board[r][c];
  if (!piece) return [];
  const pseudo = getPseudoMoves(board, r, c);
  return pseudo.filter((m) => !isInCheck(applyRawMove(board, m), piece.side));
}

export function getAllLegalMoves(board: ChessBoard, side: Side): ChessMove[] {
  const all: ChessMove[] = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p || p.side !== side) continue;
      all.push(...getLegalMoves(board, r, c));
    }
  }
  return all;
}

export function createNewChessGame(
  mode: ChessMode = 'ai-easy',
  puzzleIndex = 0
): ChessState {
  const board =
    mode === 'puzzle' ? buildPuzzleBoard(puzzleIndex) : createStandardBoard();
  return {
    mode,
    puzzleIndex,
    board,
    turn: 'red',
    lastMove: null,
    inCheck: isInCheck(board, 'red') ? 'red' : null,
    winner: null,
    moves: 0,
    history: [],
    elapsedSeconds: 0,
  };
}

export function executeChessMove(
  state: ChessState,
  move: ChessMove
): { state: ChessState; captured: ChessPiece | null } | null {
  const piece = state.board[move.fromR]?.[move.fromC];
  if (!piece || piece.side !== state.turn || state.winner) return null;

  const legal = getLegalMoves(state.board, move.fromR, move.fromC);
  if (!legal.some((m) => m.toR === move.toR && m.toC === move.toC)) return null;

  const snapshot: ChessSnapshot = {
    board: cloneBoard(state.board),
    turn: state.turn,
    lastMove: state.lastMove,
    moves: state.moves,
  };

  const captured = state.board[move.toR][move.toC];
  const nextBoard = applyRawMove(state.board, move);
  const nextTurn = otherSide(state.turn);
  const check = isInCheck(nextBoard, nextTurn);
  const nextLegal = getAllLegalMoves(nextBoard, nextTurn);
  const winner = nextLegal.length === 0 ? state.turn : null;

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    captured,
    state: {
      ...state,
      board: nextBoard,
      turn: nextTurn,
      lastMove: move,
      inCheck: check ? nextTurn : null,
      winner,
      moves: state.moves + 1,
      history: nextHistory,
    },
  };
}

export function undoChessTurn(state: ChessState): ChessState | null {
  if (state.history.length === 0) return null;
  let nextHistory = [...state.history];
  let prev = nextHistory.pop()!;

  // Undo back to Red's turn so the player can immediately retry
  while (prev.turn === 'black' && nextHistory.length > 0) {
    prev = nextHistory.pop()!;
  }

  return {
    ...state,
    board: cloneBoard(prev.board),
    turn: prev.turn,
    lastMove: prev.lastMove,
    moves: prev.moves,
    inCheck: isInCheck(prev.board, prev.turn) ? prev.turn : null,
    winner: null,
    history: nextHistory,
  };
}

const PIECE_VALUE: Record<PieceType, number> = {
  K: 10000,
  R: 900,
  C: 450,
  H: 400,
  E: 200,
  A: 200,
  P: 100,
};

function evaluateBoard(board: ChessBoard, perspective: Side): number {
  let score = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = PIECE_VALUE[p.type];
      if (p.type === 'P') {
        const crossed = p.side === 'red' ? r <= 4 : r >= 5;
        if (crossed) val += 100;
        const advance = p.side === 'red' ? 9 - r : r;
        val += advance * 8;
      } else if (p.type === 'H' || p.type === 'C' || p.type === 'R') {
        // Slight central preference
        val += (4 - Math.abs(c - 4)) * 6;
      }
      score += p.side === perspective ? val : -val;
    }
  }
  return score;
}

function orderMoves(board: ChessBoard, moves: ChessMove[]): ChessMove[] {
  return moves.sort((a, b) => {
    const capA = board[a.toR][a.toC];
    const capB = board[b.toR][b.toC];
    const va = capA ? PIECE_VALUE[capA.type] : 0;
    const vb = capB ? PIECE_VALUE[capB.type] : 0;
    return vb - va;
  });
}

function negamax(
  board: ChessBoard,
  side: Side,
  depth: number,
  alpha: number,
  beta: number,
  deadline: number
): number {
  if (depth === 0 || Date.now() > deadline) {
    return evaluateBoard(board, side);
  }
  const moves = orderMoves(board, getAllLegalMoves(board, side));
  if (moves.length === 0) {
    return -20000 - depth * 100;
  }

  let best = -Infinity;
  for (const m of moves) {
    const next = applyRawMove(board, m);
    const val = -negamax(next, otherSide(side), depth - 1, -beta, -alpha, deadline);
    if (val > best) best = val;
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }
  return best;
}

export function chooseBestMove(
  board: ChessBoard,
  side: Side,
  depth: number,
  addGentleJitter = false
): ChessMove | null {
  const moves = orderMoves(board, getAllLegalMoves(board, side));
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const deadline = Date.now() + 260;
  const scored: Array<{ move: ChessMove; score: number }> = [];

  for (const m of moves) {
    const next = applyRawMove(board, m);
    const oppMoves = getAllLegalMoves(next, otherSide(side));
    let score: number;
    if (oppMoves.length === 0) {
      // Immediate checkmate!
      return m;
    } else {
      score = -negamax(next, otherSide(side), depth - 1, -30000, 30000, deadline);
    }
    scored.push({ move: m, score });
  }

  scored.sort((a, b) => b.score - a.score);
  if (addGentleJitter && scored.length >= 2) {
    const topScore = scored[0].score;
    const pool = scored.filter((item) => item.score >= topScore - 90).slice(0, 3);
    return pool[Math.floor(Math.random() * pool.length)].move;
  }
  return scored[0].move;
}

export function saveChessState(state: ChessState): void {
  try {
    const compact: ChessState = {
      ...state,
      history: state.history.slice(-30),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage errors
  }
}

export function loadChessState(): ChessState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ChessState;
    if (!parsed || !Array.isArray(parsed.board) || parsed.board.length !== 10) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedChessGame(): boolean {
  const saved = loadChessState();
  return saved !== null && !saved.winner && saved.moves > 0;
}
