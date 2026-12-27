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

export function boardPositionKey(board: ChessBoard, turn: Side): string {
  let out = turn === 'red' ? 'r:' : 'b:';
  for (let r = 0; r < 10; r++) {
    let empty = 0;
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          out += empty;
          empty = 0;
        }
        out += p.side === 'red' ? p.type : p.type.toLowerCase();
      }
    }
    if (empty > 0) out += empty;
    if (r < 9) out += '/';
  }
  return out;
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

/**
 * Fast O(1) direct check detector from the General's position (~30x faster than scanning all pieces).
 * Checks: facing generals, enemy Rooks/Cannons on orthogonal rays, enemy Horses (checking horse legs),
 * and enemy Pawns adjacent to the General.
 */
export function isInCheck(board: ChessBoard, side: Side): boolean {
  const g = findGeneral(board, side);
  if (!g) return true;
  const [kr, kc] = g;
  const enemy = otherSide(side);

  // 1. Orthogonal rays: Rook (0 screens), Facing General (0 screens), Cannon (1 screen)
  const orthoDirs: Array<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of orthoDirs) {
    let r = kr + dr;
    let c = kc + dc;
    let screens = 0;
    while (r >= 0 && r < 10 && c >= 0 && c < 9) {
      const p = board[r][c];
      if (p) {
        if (screens === 0) {
          if (p.side === enemy && (p.type === 'R' || p.type === 'K')) {
            return true;
          }
          screens = 1;
        } else {
          if (p.side === enemy && p.type === 'C') {
            return true;
          }
          break;
        }
      }
      r += dr;
      c += dc;
    }
  }

  // 2. Enemy Horse attacks (from horse at (hr, hc) jumping to (kr, kc); leg is 1 step orthogonally from horse)
  const horseChecks: Array<[number, number, number, number]> = [
    [-2, -1, -1, -1],
    [-2, 1, -1, 1],
    [2, -1, 1, -1],
    [2, 1, 1, 1],
    [-1, -2, -1, -1],
    [1, -2, 1, -1],
    [-1, 2, -1, 1],
    [1, 2, 1, 1],
  ];
  for (const [dr, dc, lr, lc] of horseChecks) {
    const hr = kr + dr;
    const hc = kc + dc;
    if (hr < 0 || hr >= 10 || hc < 0 || hc >= 9) continue;
    const p = board[hr][hc];
    if (p && p.side === enemy && p.type === 'H') {
      // Horse's leg is at (kr + lr, kc + lc) which is 1 orthogonal step from (hr, hc) toward (kr, kc)
      if (board[kr + lr][kc + lc] === null) {
        return true;
      }
    }
  }

  // 3. Enemy Pawn attacks (a Red pawn attacks upward r-1 and sideways; a Black pawn attacks downward r+1 and sideways)
  const pawnFromRow = enemy === 'red' ? kr + 1 : kr - 1;
  if (pawnFromRow >= 0 && pawnFromRow < 10) {
    const pFront = board[pawnFromRow][kc];
    if (pFront && pFront.side === enemy && pFront.type === 'P') return true;
  }
  if (kc - 1 >= 0) {
    const pLeft = board[kr][kc - 1];
    if (pLeft && pLeft.side === enemy && pLeft.type === 'P') return true;
  }
  if (kc + 1 < 9) {
    const pRight = board[kr][kc + 1];
    if (pRight && pRight.side === enemy && pRight.type === 'P') return true;
  }

  return false;
}

/** True if neither side has any attacking piece (R, H, C, P) left on the board */
export function hasInsufficientMaterial(board: ChessBoard): boolean {
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.type === 'R' || p.type === 'H' || p.type === 'C' || p.type === 'P') {
        return false;
      }
    }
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

function makeMoveInPlace(board: ChessBoard, m: ChessMove): ChessPiece | null {
  const captured = board[m.toR][m.toC];
  board[m.toR][m.toC] = board[m.fromR][m.fromC];
  board[m.fromR][m.fromC] = null;
  return captured;
}

function unmakeMoveInPlace(
  board: ChessBoard,
  m: ChessMove,
  captured: ChessPiece | null
): void {
  board[m.fromR][m.fromC] = board[m.toR][m.toC];
  board[m.toR][m.toC] = captured;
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
  const legal: ChessMove[] = [];
  for (const m of pseudo) {
    const cap = makeMoveInPlace(board, m);
    const illegal = isInCheck(board, piece.side);
    unmakeMoveInPlace(board, m, cap);
    if (!illegal) legal.push(m);
  }
  return legal;
}

export function getAllLegalMoves(
  board: ChessBoard,
  side: Side,
  capturesOnly = false
): ChessMove[] {
  const all: ChessMove[] = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p || p.side !== side) continue;
      const pseudo = getPseudoMoves(board, r, c);
      for (const m of pseudo) {
        if (capturesOnly && board[m.toR][m.toC] === null) continue;
        const cap = makeMoveInPlace(board, m);
        const illegal = isInCheck(board, side);
        unmakeMoveInPlace(board, m, cap);
        if (!illegal) all.push(m);
      }
    }
  }
  return all;
}

export function createNewChessGame(mode: ChessMode = 'ai-easy'): ChessState {
  const board = createStandardBoard();
  const initialKey = boardPositionKey(board, 'red');
  return {
    mode,
    board,
    turn: 'red',
    lastMove: null,
    inCheck: null,
    winner: null,
    drawReason: undefined,
    positionCounts: { [initialKey]: 1 },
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

  const nextCounts = { ...(state.positionCounts ?? {}) };
  const posKey = boardPositionKey(nextBoard, nextTurn);
  nextCounts[posKey] = (nextCounts[posKey] ?? 0) + 1;

  let winner: Side | 'draw' | null = null;
  let drawReason: string | undefined;

  if (nextLegal.length === 0) {
    winner = state.turn;
  } else if (hasInsufficientMaterial(nextBoard)) {
    winner = 'draw';
    drawReason = '双方均无进攻子力，判和棋';
  } else if (nextCounts[posKey] >= 3) {
    if (check) {
      // Perpetual check (长将) loses under Xiangqi rules; opponent wins
      winner = nextTurn;
    } else {
      winner = 'draw';
      drawReason = '三次重复局面，判和棋';
    }
  }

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
      drawReason,
      positionCounts: nextCounts,
      moves: state.moves + 1,
      history: nextHistory,
    },
  };
}

export function undoChessTurn(state: ChessState): ChessState | null {
  if (state.history.length === 0) return null;
  const nextHistory = [...state.history];
  let prev = nextHistory.pop()!;

  // Undo back to Red's turn so the player can immediately retry
  while (prev.turn === 'black' && nextHistory.length > 0) {
    prev = nextHistory.pop()!;
  }

  const key = boardPositionKey(prev.board, prev.turn);
  return {
    ...state,
    board: cloneBoard(prev.board),
    turn: prev.turn,
    lastMove: prev.lastMove,
    moves: prev.moves,
    inCheck: isInCheck(prev.board, prev.turn) ? prev.turn : null,
    winner: null,
    drawReason: undefined,
    positionCounts: { [key]: 1 },
    history: nextHistory,
  };
}

// ============================================================
// AI Evaluation: Authentic Xiangqi Piece Values & PST Tables
// (Tables defined from RED's perspective: row 0 = Black back rank, row 9 = Red back rank)
// ============================================================

const PIECE_VALUE: Record<PieceType, number> = {
  K: 10000,
  R: 920,
  C: 460,
  H: 410,
  E: 210,
  A: 210,
  P: 100,
};

const PST_ROOK: number[][] = [
  [14, 14, 12, 18, 16, 18, 12, 14, 14],
  [16, 20, 18, 24, 26, 24, 18, 20, 16],
  [12, 12, 12, 18, 18, 18, 12, 12, 12],
  [12, 18, 16, 22, 22, 22, 16, 18, 12],
  [12, 14, 12, 18, 18, 18, 12, 14, 12],
  [12, 16, 14, 20, 20, 20, 14, 16, 12],
  [6, 10, 8, 14, 14, 14, 8, 10, 6],
  [4, 8, 6, 14, 12, 14, 6, 8, 4],
  [8, 4, 8, 16, 8, 16, 8, 4, 8],
  [-2, 10, 6, 14, 12, 14, 6, 10, -2],
];

const PST_HORSE: number[][] = [
  [4, 8, 16, 12, 4, 12, 16, 8, 4],
  [4, 10, 28, 16, 8, 16, 28, 10, 4],
  [12, 14, 16, 20, 18, 20, 16, 14, 12],
  [8, 24, 18, 24, 20, 24, 18, 24, 8],
  [6, 16, 14, 18, 16, 18, 14, 16, 6],
  [4, 12, 16, 14, 12, 14, 16, 12, 4],
  [2, 6, 8, 6, 10, 6, 8, 6, 2],
  [4, 2, 14, 8, 4, 8, 14, 2, 4],
  [0, 2, 4, 4, -2, 4, 4, 2, 0],
  [0, -4, 0, 0, 0, 0, 0, -4, 0],
];

const PST_CANNON: number[][] = [
  [6, 4, 0, -10, -12, -10, 0, 4, 6],
  [2, 2, 0, -4, -14, -4, 0, 2, 2],
  [2, 2, 0, -10, -8, -10, 0, 2, 2],
  [0, 0, -2, 4, 10, 4, -2, 0, 0],
  [0, 0, 0, 2, 8, 2, 0, 0, 0],
  [-2, 0, 4, 2, 6, 2, 4, 0, -2],
  [0, 0, 0, 2, 4, 2, 0, 0, 0],
  [4, 0, 8, 6, 10, 6, 8, 0, 4],
  [0, 2, 4, 6, 6, 6, 4, 2, 0],
  [0, 0, 2, 6, 6, 6, 2, 0, 0],
];

const PST_PAWN: number[][] = [
  [0, 3, 6, 9, 12, 9, 6, 3, 0],
  [18, 36, 56, 80, 110, 80, 56, 36, 18],
  [14, 26, 42, 60, 80, 60, 42, 26, 14],
  [10, 20, 30, 34, 40, 34, 30, 20, 10],
  [6, 12, 18, 18, 20, 18, 18, 12, 6],
  [2, 0, 8, 0, 8, 0, 8, 0, 2],
  [0, 0, -2, 0, 4, 0, -2, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
];

const PST_ADVISOR: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 20, 0, 20, 0, 0, 0],
  [0, 0, 0, 0, 26, 0, 0, 0, 0],
  [0, 0, 0, 20, 0, 20, 0, 0, 0],
];

const PST_ELEPHANT: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 20, 0, 0, 0, 20, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [18, 0, 0, 0, 26, 0, 0, 0, 18],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 20, 0, 0, 0, 20, 0, 0],
];

const PST_KING: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, -4, -4, -4, 0, 0, 0],
  [0, 0, 0, -2, 2, -2, 0, 0, 0],
  [0, 0, 0, 6, 12, 6, 0, 0, 0],
];

const PST_MAP: Record<PieceType, number[][]> = {
  R: PST_ROOK,
  H: PST_HORSE,
  C: PST_CANNON,
  P: PST_PAWN,
  A: PST_ADVISOR,
  E: PST_ELEPHANT,
  K: PST_KING,
};

function evaluateBoard(board: ChessBoard, perspective: Side): number {
  let score = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) continue;
      const pstRow = p.side === 'red' ? r : 9 - r;
      const val = PIECE_VALUE[p.type] + PST_MAP[p.type][pstRow][c];
      score += p.side === perspective ? val : -val;
    }
  }
  return score;
}

/** Classic Xiangqi Opening Book for Black so every game opens naturally with rich variety */
function pickOpeningBookMove(
  board: ChessBoard,
  side: Side,
  moveCount: number
): ChessMove | null {
  if (side !== 'black' || moveCount > 5) return null;

  // Classic Black opening responses (屏风马, 顺炮, 列炮, 反宫马, 挺卒, 飞象, 过宫炮)
  const candidates: ChessMove[] = [
    { fromR: 0, fromC: 7, toR: 2, toC: 6 }, // 马8进7 (屏风马)
    { fromR: 0, fromC: 1, toR: 2, toC: 2 }, // 马2进3 (屏风马)
    { fromR: 2, fromC: 7, toR: 2, toC: 4 }, // 炮8平5 (顺手炮/中炮)
    { fromR: 2, fromC: 1, toR: 2, toC: 4 }, // 炮2平5 (列手炮/中炮)
    { fromR: 3, fromC: 6, toR: 4, toC: 6 }, // 卒7进1 (挺7卒)
    { fromR: 3, fromC: 2, toR: 4, toC: 2 }, // 卒3进1 (挺3卒)
    { fromR: 0, fromC: 2, toR: 2, toC: 4 }, // 象3进5 (飞象)
    { fromR: 0, fromC: 6, toR: 2, toC: 4 }, // 象7进5 (飞象)
    { fromR: 2, fromC: 7, toR: 2, toC: 5 }, // 炮8平6 (反宫马/士角炮)
    { fromR: 2, fromC: 1, toR: 2, toC: 3 }, // 炮2平4 (士角炮)
  ];

  // Never use book if Black is in check or an immediate high-value capture exists
  if (isInCheck(board, 'black')) return null;

  const legal = getAllLegalMoves(board, 'black');
  // Only skip book if Black has a genuinely free or clearly winning capture (e.g., Red blundered a Rook/Cannon/Horse)
  const hasWinningCapture = legal.some((m) => {
    const src = board[m.fromR][m.fromC];
    const dst = board[m.toR][m.toC];
    if (!src || !dst || PIECE_VALUE[dst.type] < 350) return false;
    const cap = makeMoveInPlace(board, m);
    const recapped = getAllLegalMoves(board, 'red', true).some(
      (rm) => rm.toR === m.toR && rm.toC === m.toC
    );
    unmakeMoveInPlace(board, m, cap);
    return !recapped || PIECE_VALUE[dst.type] > PIECE_VALUE[src.type] + 150;
  });
  if (hasWinningCapture) {
    return null;
  }

  const validBookMoves = candidates.filter((cm) => {
    if (
      !legal.some(
        (lm) =>
          lm.fromR === cm.fromR &&
          lm.fromC === cm.fromC &&
          lm.toR === cm.toR &&
          lm.toC === cm.toC
      )
    ) {
      return false;
    }
    // Quick safety check: don't step onto a square attacked by a cheaper/undefended enemy
    const cap = makeMoveInPlace(board, cm);
    const oppCaptures = getAllLegalMoves(board, 'red', true);
    const movedPiece = board[cm.toR][cm.toC];
    const hangsPiece =
      movedPiece &&
      oppCaptures.some((om) => om.toR === cm.toR && om.toC === cm.toC);
    unmakeMoveInPlace(board, cm, cap);
    return !hangsPiece;
  });

  if (validBookMoves.length === 0) return null;
  return validBookMoves[Math.floor(Math.random() * validBookMoves.length)];
}

function scoreMoveOrder(board: ChessBoard, m: ChessMove): number {
  const dst = board[m.toR][m.toC];
  const src = board[m.fromR][m.fromC];
  if (dst) {
    // MVV-LVA: capture highest value victim with lowest value attacker
    return 10000 + PIECE_VALUE[dst.type] * 10 - (src ? PIECE_VALUE[src.type] : 0);
  }
  if (!src) return 0;
  const pstRowFrom = src.side === 'red' ? m.fromR : 9 - m.fromR;
  const pstRowTo = src.side === 'red' ? m.toR : 9 - m.toR;
  return PST_MAP[src.type][pstRowTo][m.toC] - PST_MAP[src.type][pstRowFrom][m.fromC];
}

function orderMoves(board: ChessBoard, moves: ChessMove[]): ChessMove[] {
  return moves.sort((a, b) => scoreMoveOrder(board, b) - scoreMoveOrder(board, a));
}

/** Quiescence search resolves tactical capture chains so the AI never hangs pieces at depth 0 */
function quiesce(
  board: ChessBoard,
  side: Side,
  alpha: number,
  beta: number,
  qDepth: number,
  deadline: number
): number {
  const standPat = evaluateBoard(board, side);
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;
  if (qDepth <= 0 || Date.now() > deadline) return alpha;

  const captures = orderMoves(board, getAllLegalMoves(board, side, true));
  for (const m of captures) {
    const cap = makeMoveInPlace(board, m);
    const score = -quiesce(board, otherSide(side), -beta, -alpha, qDepth - 1, deadline);
    unmakeMoveInPlace(board, m, cap);

    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(
  board: ChessBoard,
  side: Side,
  depth: number,
  alpha: number,
  beta: number,
  deadline: number
): number {
  if (Date.now() > deadline) {
    return evaluateBoard(board, side);
  }
  if (depth === 0) {
    return quiesce(board, side, alpha, beta, 3, deadline);
  }

  const moves = orderMoves(board, getAllLegalMoves(board, side));
  if (moves.length === 0) {
    return -20000 - depth * 100;
  }

  let best = -Infinity;
  for (const m of moves) {
    const cap = makeMoveInPlace(board, m);
    const val = -negamax(board, otherSide(side), depth - 1, -beta, -alpha, deadline);
    unmakeMoveInPlace(board, m, cap);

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
  addGentleJitter = false,
  options?: {
    moveCount?: number;
    positionCounts?: Record<string, number>;
  }
): ChessMove | null {
  const work = cloneBoard(board);
  const moveCount = options?.moveCount ?? 99;

  // Use rich varied opening book in early moves so every game plays out fresh!
  if (moveCount <= 5) {
    const bookMove = pickOpeningBookMove(work, side, moveCount);
    if (bookMove) return bookMove;
  }

  const moves = orderMoves(work, getAllLegalMoves(work, side));
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const posCounts = options?.positionCounts ?? {};
  const deadline = Date.now() + (addGentleJitter ? 220 : 380);
  let bestOrdered: Array<{ move: ChessMove; score: number }> = [];

  // Iterative deepening (depth 1 .. target depth) guarantees a valid completed search before deadline
  for (let d = 1; d <= depth; d++) {
    if (d > 1 && Date.now() > deadline) break;

    const currentScores: Array<{ move: ChessMove; score: number }> = [];
    const searchOrder =
      bestOrdered.length > 0 ? bestOrdered.map((item) => item.move) : moves;

    let completed = true;
    for (const m of searchOrder) {
      if (d > 1 && Date.now() > deadline) {
        completed = false;
        break;
      }

      const cap = makeMoveInPlace(work, m);
      const nextSide = otherSide(side);
      const oppLegal = getAllLegalMoves(work, nextSide);
      let score: number;

      if (oppLegal.length === 0) {
        unmakeMoveInPlace(work, m, cap);
        return m; // Immediate checkmate!
      } else {
        score = -negamax(work, nextSide, d - 1, -30000, 30000, deadline);
      }

      // Strongly penalize repeating already-visited positions so AI never loops mindlessly
      const nextKey = boardPositionKey(work, nextSide);
      const seen = posCounts[nextKey] ?? 0;
      if (seen >= 1) {
        score -= 180 * seen;
      }

      unmakeMoveInPlace(work, m, cap);
      currentScores.push({ move: m, score });
    }

    if (completed || bestOrdered.length === 0) {
      currentScores.sort((a, b) => b.score - a.score);
      bestOrdered = currentScores;
    }
  }

  if (bestOrdered.length === 0) return moves[0];

  // Add tasteful variety among near-equal top moves so even midgame isn't robotic
  const topScore = bestOrdered[0].score;
  const tolerance = addGentleJitter ? 65 : 18;
  const maxPool = addGentleJitter ? 3 : 2;
  const pool = bestOrdered
    .filter((item) => item.score >= topScore - tolerance)
    .slice(0, maxPool);
  return pool[Math.floor(Math.random() * pool.length)].move;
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
    if (
      !parsed ||
      (parsed.mode !== 'ai-easy' && parsed.mode !== 'ai-normal') ||
      !Array.isArray(parsed.board) ||
      parsed.board.length !== 10
    ) {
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
