import {
  GOMOKU_SIZE,
  GomokuDifficulty,
  GomokuSnapshot,
  GomokuState,
  Stone,
} from './types';

const STORAGE_KEY = 'xianwan_gomoku_save_v1';
const MAX_HISTORY = 120;

const AXES: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

function createEmptyBoard(): Stone[][] {
  return Array.from({ length: GOMOKU_SIZE }, () =>
    Array<Stone>(GOMOKU_SIZE).fill(0)
  );
}

function cloneBoard(board: Stone[][]): Stone[][] {
  return board.map((row) => [...row]);
}

function inside(r: number, c: number): boolean {
  return r >= 0 && r < GOMOKU_SIZE && c >= 0 && c < GOMOKU_SIZE;
}

export function createNewGomokuGame(
  difficulty: GomokuDifficulty = 'easy'
): GomokuState {
  return {
    difficulty,
    board: createEmptyBoard(),
    turn: 1,
    lastMove: null,
    moves: 0,
    winner: 0,
    winLine: [],
    history: [],
    elapsedSeconds: 0,
  };
}

/**
 * Checks whether placing/having a stone at (r, c) creates a 5-in-a-row win.
 */
export function checkWinner(
  board: Stone[][],
  r: number,
  c: number
): { winner: 0 | 1 | 2 | 'draw'; winLine: [number, number][] } {
  const stone = board[r][c];
  if (stone === 0) return { winner: 0, winLine: [] };

  for (const [dr, dc] of AXES) {
    const line: [number, number][] = [[r, c]];
    let nr = r + dr;
    let nc = c + dc;
    while (inside(nr, nc) && board[nr][nc] === stone) {
      line.push([nr, nc]);
      nr += dr;
      nc += dc;
    }
    nr = r - dr;
    nc = c - dc;
    while (inside(nr, nc) && board[nr][nc] === stone) {
      line.unshift([nr, nc]);
      nr -= dr;
      nc -= dc;
    }
    if (line.length >= 5) {
      return { winner: stone, winLine: line };
    }
  }

  // Check draw (board full)
  for (let i = 0; i < GOMOKU_SIZE; i++) {
    for (let j = 0; j < GOMOKU_SIZE; j++) {
      if (board[i][j] === 0) return { winner: 0, winLine: [] };
    }
  }
  return { winner: 'draw', winLine: [] };
}

function getCandidateMoves(board: Stone[][]): Array<[number, number]> {
  const hasAny = board.some((row) => row.some((v) => v !== 0));
  if (!hasAny) return [[7, 7]];

  const seen = new Uint8Array(GOMOKU_SIZE * GOMOKU_SIZE);
  const candidates: Array<[number, number]> = [];
  for (let r = 0; r < GOMOKU_SIZE; r++) {
    for (let c = 0; c < GOMOKU_SIZE; c++) {
      if (board[r][c] === 0) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inside(nr, nc) || board[nr][nc] !== 0) continue;
          const idx = nr * GOMOKU_SIZE + nc;
          if (seen[idx]) continue;
          seen[idx] = 1;
          candidates.push([nr, nc]);
        }
      }
    }
  }
  return candidates;
}

function scoreLine(count: number, openEnds: number): number {
  if (count >= 5) return 1_000_000;
  if (openEnds === 0) return 0;
  if (count === 4) return openEnds === 2 ? 50_000 : 8_000;
  if (count === 3) return openEnds === 2 ? 6_000 : 800;
  if (count === 2) return openEnds === 2 ? 400 : 60;
  if (count === 1) return openEnds === 2 ? 18 : 4;
  return 0;
}

/**
 * Evaluates how strong placing `stone` at (r, c) is (pattern count along all 4 axes).
 */
function evaluatePoint(board: Stone[][], r: number, c: number, stone: 1 | 2): number {
  let total = 0;
  for (const [dr, dc] of AXES) {
    let count = 1;
    let openEnds = 0;

    let nr = r + dr;
    let nc = c + dc;
    while (inside(nr, nc) && board[nr][nc] === stone) {
      count++;
      nr += dr;
      nc += dc;
    }
    if (inside(nr, nc) && board[nr][nc] === 0) openEnds++;

    nr = r - dr;
    nc = c - dc;
    while (inside(nr, nc) && board[nr][nc] === stone) {
      count++;
      nr -= dr;
      nc -= dc;
    }
    if (inside(nr, nc) && board[nr][nc] === 0) openEnds++;

    total += scoreLine(count, openEnds);
  }
  // Gentle central preference
  total += (7 - Math.max(Math.abs(r - 7), Math.abs(c - 7))) * 2;
  return total;
}

function scoreMove(board: Stone[][], r: number, c: number, side: 1 | 2): number {
  const opp: 1 | 2 = side === 1 ? 2 : 1;
  const atk = evaluatePoint(board, r, c, side);
  const def = evaluatePoint(board, r, c, opp);
  return atk * 1.05 + def;
}

function evaluateBoardHeuristic(board: Stone[][], perspective: 1 | 2): number {
  const opp: 1 | 2 = perspective === 1 ? 2 : 1;
  let bestSelf = 0;
  let bestOpp = 0;
  const cands = getCandidateMoves(board);
  for (const [r, c] of cands) {
    const s = evaluatePoint(board, r, c, perspective);
    const o = evaluatePoint(board, r, c, opp);
    if (s > bestSelf) bestSelf = s;
    if (o > bestOpp) bestOpp = o;
  }
  return bestSelf - bestOpp * 1.08;
}

export function chooseGomokuMove(
  board: Stone[][],
  side: 1 | 2,
  difficulty: GomokuDifficulty
): [number, number] | null {
  const candidates = getCandidateMoves(board);
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  const opp: 1 | 2 = side === 1 ? 2 : 1;

  // 1. Immediate winning move
  for (const [r, c] of candidates) {
    board[r][c] = side;
    const res = checkWinner(board, r, c);
    board[r][c] = 0;
    if (res.winner === side) return [r, c];
  }

  // 2. Immediate must-block move
  for (const [r, c] of candidates) {
    board[r][c] = opp;
    const res = checkWinner(board, r, c);
    board[r][c] = 0;
    if (res.winner === opp) return [r, c];
  }

  const scored = candidates
    .map(([r, c]) => ({ r, c, s: scoreMove(board, r, c, side) }))
    .sort((a, b) => b.s - a.s);

  if (difficulty === 'easy') {
    const top = scored[0].s;
    const pool = scored.filter((item) => item.s >= top * 0.72).slice(0, 3);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return [pick.r, pick.c];
  }

  // 'normal': lightweight 2-ply lookahead over top 8 candidates
  const topN = scored.slice(0, 8);
  let bestMove = topN[0];
  let bestVal = -Infinity;

  for (const cand of topN) {
    board[cand.r][cand.c] = side;
    const oppCands = getCandidateMoves(board)
      .map(([r, c]) => ({ r, c, s: scoreMove(board, r, c, opp) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 5);

    let worstReply = Infinity;
    for (const oc of oppCands) {
      board[oc.r][oc.c] = opp;
      const winCheck = checkWinner(board, oc.r, oc.c);
      const val =
        winCheck.winner === opp
          ? -900_000
          : evaluateBoardHeuristic(board, side);
      board[oc.r][oc.c] = 0;
      if (val < worstReply) worstReply = val;
    }

    board[cand.r][cand.c] = 0;
    const totalVal = worstReply + cand.s * 0.08;
    if (totalVal > bestVal) {
      bestVal = totalVal;
      bestMove = cand;
    }
  }

  return [bestMove.r, bestMove.c];
}

export function executeGomokuMove(
  state: GomokuState,
  r: number,
  c: number
): GomokuState | null {
  if (state.winner !== 0) return null;
  if (!inside(r, c) || state.board[r][c] !== 0) return null;

  const snapshot: GomokuSnapshot = {
    board: cloneBoard(state.board),
    turn: state.turn,
    lastMove: state.lastMove,
    moves: state.moves,
  };

  const board = cloneBoard(state.board);
  const stone = state.turn;
  board[r][c] = stone;

  const { winner, winLine } = checkWinner(board, r, c);
  const nextTurn: 1 | 2 = stone === 1 ? 2 : 1;

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    ...state,
    board,
    turn: nextTurn,
    lastMove: { r, c, stone },
    moves: state.moves + 1,
    winner,
    winLine,
    history: nextHistory,
  };
}

export function undoGomokuTurn(state: GomokuState): GomokuState | null {
  if (state.history.length === 0) return null;
  const nextHistory = [...state.history];
  let prev = nextHistory.pop()!;

  // Undo back to player's turn (black = 1)
  while (prev.turn === 2 && nextHistory.length > 0) {
    prev = nextHistory.pop()!;
  }

  return {
    ...state,
    board: cloneBoard(prev.board),
    turn: prev.turn,
    lastMove: prev.lastMove,
    moves: prev.moves,
    winner: 0,
    winLine: [],
    history: nextHistory,
  };
}

export function saveGomokuState(state: GomokuState): void {
  try {
    const compact: GomokuState = {
      ...state,
      history: state.history.slice(-30),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage errors
  }
}

export function loadGomokuState(): GomokuState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GomokuState;
    if (
      !parsed ||
      !Array.isArray(parsed.board) ||
      parsed.board.length !== GOMOKU_SIZE
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedGomokuGame(): boolean {
  const saved = loadGomokuState();
  return saved !== null && saved.winner === 0 && saved.moves > 0;
}
