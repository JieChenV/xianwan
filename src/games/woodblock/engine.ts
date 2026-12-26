import {
  GRID_SIZE,
  TrayPiece,
  WoodBlockPlacement,
  WoodBlockSnapshot,
  WoodBlockState,
  WoodShape,
} from './types';

const STORAGE_KEY = 'xianwan_woodblock_save_v1';
const BEST_KEY = 'xianwan_woodblock_best_v1';
const MAX_HISTORY = 40;

const SHAPE_CATALOG: WoodShape[] = [
  { id: 'dot', cells: [[0, 0]], tone: 1 },
  { id: 'h2', cells: [[0, 0], [0, 1]], tone: 2 },
  { id: 'v2', cells: [[0, 0], [1, 0]], tone: 2 },
  { id: 'h3', cells: [[0, 0], [0, 1], [0, 2]], tone: 3 },
  { id: 'v3', cells: [[0, 0], [1, 0], [2, 0]], tone: 3 },
  { id: 'h4', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], tone: 4 },
  { id: 'v4', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], tone: 4 },
  { id: 'sq2', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], tone: 5 },
  {
    id: 'sq3',
    cells: [
      [0, 0], [0, 1], [0, 2],
      [1, 0], [1, 1], [1, 2],
      [2, 0], [2, 1], [2, 2],
    ],
    tone: 1,
  },
  // 4 corner-3 shapes
  { id: 'c3_tl', cells: [[0, 0], [0, 1], [1, 0]], tone: 2 },
  { id: 'c3_tr', cells: [[0, 0], [0, 1], [1, 1]], tone: 2 },
  { id: 'c3_bl', cells: [[0, 0], [1, 0], [1, 1]], tone: 3 },
  { id: 'c3_br', cells: [[0, 1], [1, 0], [1, 1]], tone: 3 },
  // 4 L-4 shapes
  { id: 'l4_a', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], tone: 4 },
  { id: 'l4_b', cells: [[0, 1], [1, 1], [2, 0], [2, 1]], tone: 4 },
  { id: 'l4_c', cells: [[0, 0], [0, 1], [1, 0], [2, 0]], tone: 4 },
  { id: 'l4_d', cells: [[0, 0], [0, 1], [1, 1], [2, 1]], tone: 4 },
  // T-4 shapes
  { id: 't4_d', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], tone: 5 },
  { id: 't4_u', cells: [[0, 1], [1, 0], [1, 1], [1, 2]], tone: 5 },
  { id: 't4_r', cells: [[0, 0], [1, 0], [1, 1], [2, 0]], tone: 5 },
  { id: 't4_l', cells: [[0, 1], [1, 0], [1, 1], [2, 1]], tone: 5 },
  // Rectangles 2x3 & 3x2
  {
    id: 'r23',
    cells: [
      [0, 0], [0, 1], [0, 2],
      [1, 0], [1, 1], [1, 2],
    ],
    tone: 1,
  },
  {
    id: 'r32',
    cells: [
      [0, 0], [0, 1],
      [1, 0], [1, 1],
      [2, 0], [2, 1],
    ],
    tone: 1,
  },
];

let uidCounter = 1;
function makeTrayPiece(shape: WoodShape): TrayPiece {
  return {
    uid: `wb-${Date.now()}-${uidCounter++}`,
    shape,
    used: false,
  };
}

export function getShapeBounds(shape: WoodShape): { rows: number; cols: number } {
  let maxR = 0;
  let maxC = 0;
  for (const [r, c] of shape.cells) {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  return { rows: maxR + 1, cols: maxC + 1 };
}

function createEmptyBoard(): number[][] {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

function cloneBoard(board: number[][]): number[][] {
  return board.map((row) => [...row]);
}

function readBestScore(): number {
  try {
    const val = Number(localStorage.getItem(BEST_KEY) ?? '0');
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // ignore storage errors
  }
}

export function canPlaceShape(
  board: number[][],
  shape: WoodShape,
  anchorR: number,
  anchorC: number
): boolean {
  for (const [dr, dc] of shape.cells) {
    const r = anchorR + dr;
    const c = anchorC + dc;
    if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return false;
    if (board[r][c] !== 0) return false;
  }
  return true;
}

export function canPlaceAnywhere(board: number[][], shape: WoodShape): boolean {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (canPlaceShape(board, shape, r, c)) return true;
    }
  }
  return false;
}

/**
 * Deals 3 shapes into the tray, guaranteeing at least 1 fits on `board` (senior-friendly).
 */
export function dealTray(board: number[][]): TrayPiece[] {
  const fitting = SHAPE_CATALOG.filter((s) => canPlaceAnywhere(board, s));
  const picked: TrayPiece[] = [];

  for (let i = 0; i < 3; i++) {
    // Bias slightly toward smaller/friendlier pieces for comfortable play
    const pool =
      Math.random() < 0.65 && fitting.length > 0
        ? fitting.filter((s) => s.cells.length <= 4)
        : SHAPE_CATALOG;
    const source = pool.length > 0 ? pool : SHAPE_CATALOG;
    const shape = source[Math.floor(Math.random() * source.length)];
    picked.push(makeTrayPiece(shape));
  }

  // Guarantee at least 1 piece can fit on the current board if any cell is empty
  if (fitting.length > 0 && !picked.some((p) => canPlaceAnywhere(board, p.shape))) {
    const guaranteed = fitting[Math.floor(Math.random() * fitting.length)];
    picked[0] = makeTrayPiece(guaranteed);
  }

  return picked;
}

/**
 * Returns rows and cols that would be completely filled if `shape` is placed at (anchorR, anchorC).
 */
export function getPreviewClears(
  board: number[][],
  shape: WoodShape,
  anchorR: number,
  anchorC: number
): { rows: number[]; cols: number[] } {
  if (!canPlaceShape(board, shape, anchorR, anchorC)) {
    return { rows: [], cols: [] };
  }
  const sim = cloneBoard(board);
  for (const [dr, dc] of shape.cells) {
    sim[anchorR + dr][anchorC + dc] = shape.tone;
  }
  const rows: number[] = [];
  const cols: number[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    if (sim[r].every((v) => v !== 0)) rows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    let full = true;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (sim[r][c] === 0) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }
  return { rows, cols };
}

export function isGameOver(board: number[][], tray: TrayPiece[]): boolean {
  return tray.every((p) => p.used || !canPlaceAnywhere(board, p.shape));
}

export function createNewWoodBlockGame(): WoodBlockState {
  const board = createEmptyBoard();
  const bestScore = readBestScore();
  return {
    board,
    tray: dealTray(board),
    score: 0,
    bestScore,
    linesCleared: 0,
    moves: 0,
    history: [],
    gameOver: false,
  };
}

function takeSnapshot(state: WoodBlockState): WoodBlockSnapshot {
  return {
    board: cloneBoard(state.board),
    tray: state.tray.map((p) => ({ ...p })),
    score: state.score,
    linesCleared: state.linesCleared,
    moves: state.moves,
  };
}

export function placePiece(
  state: WoodBlockState,
  trayIdx: number,
  anchorR: number,
  anchorC: number
): { state: WoodBlockState; clearedLines: number; clearedCells: Set<string> } | null {
  const piece = state.tray[trayIdx];
  if (!piece || piece.used) return null;
  if (!canPlaceShape(state.board, piece.shape, anchorR, anchorC)) return null;

  const snapshot = takeSnapshot(state);
  const board = cloneBoard(state.board);
  for (const [dr, dc] of piece.shape.cells) {
    board[anchorR + dr][anchorC + dc] = piece.shape.tone;
  }

  const fullRows: number[] = [];
  const fullCols: number[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    if (board[r].every((v) => v !== 0)) fullRows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    if (board.every((row) => row[c] !== 0)) fullCols.push(c);
  }

  const clearedCells = new Set<string>();
  for (const r of fullRows) {
    for (let c = 0; c < GRID_SIZE; c++) {
      clearedCells.add(`${r},${c}`);
      board[r][c] = 0;
    }
  }
  for (const c of fullCols) {
    for (let r = 0; r < GRID_SIZE; r++) {
      clearedCells.add(`${r},${c}`);
      board[r][c] = 0;
    }
  }

  const k = fullRows.length + fullCols.length;
  const gained = piece.shape.cells.length * 10 + (k > 0 ? 100 * k * k : 0);
  const score = state.score + gained;
  const bestScore = Math.max(state.bestScore, score);
  if (bestScore > state.bestScore) writeBestScore(bestScore);

  let nextTray = state.tray.map((p, idx) =>
    idx === trayIdx ? { ...p, used: true } : { ...p }
  );
  if (nextTray.every((p) => p.used)) {
    nextTray = dealTray(board);
  }

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    clearedLines: k,
    clearedCells,
    state: {
      board,
      tray: nextTray,
      score,
      bestScore,
      linesCleared: state.linesCleared + k,
      moves: state.moves + 1,
      history: nextHistory,
      gameOver: isGameOver(board, nextTray),
    },
  };
}

/**
 * Finds a nearby valid anchor when tapping a board cell, so tapping near the center of a gap works naturally.
 */
export function resolveTapAnchor(
  board: number[][],
  shape: WoodShape,
  tapR: number,
  tapC: number
): { anchorR: number; anchorC: number } | null {
  const { rows, cols } = getShapeBounds(shape);
  // Try centered offset first, then exact top-left, then ±1 neighborhood
  const preferredR = tapR - Math.floor((rows - 1) / 2);
  const preferredC = tapC - Math.floor((cols - 1) / 2);

  const candidates: Array<[number, number]> = [
    [preferredR, preferredC],
    [tapR, tapC],
    [tapR - 1, tapC],
    [tapR, tapC - 1],
    [tapR - 1, tapC - 1],
    [preferredR + 1, preferredC],
    [preferredR, preferredC + 1],
    [preferredR - 1, preferredC],
    [preferredR, preferredC - 1],
  ];

  for (const [ar, ac] of candidates) {
    if (canPlaceShape(board, shape, ar, ac)) {
      return { anchorR: ar, anchorC: ac };
    }
  }
  return null;
}

/**
 * Finds the best valid placement for the Hint button, strongly preferring line clears.
 */
export function findWoodBlockHint(state: WoodBlockState): WoodBlockPlacement | null {
  let best: (WoodBlockPlacement & { value: number }) | null = null;

  for (let trayIdx = 0; trayIdx < state.tray.length; trayIdx++) {
    const piece = state.tray[trayIdx];
    if (piece.used) continue;

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (!canPlaceShape(state.board, piece.shape, r, c)) continue;
        const clears = getPreviewClears(state.board, piece.shape, r, c);
        const clearCount = clears.rows.length + clears.cols.length;

        // Slight bonus for filling nearly-complete rows/cols and hugging edges/neighbors
        let value = clearCount * 1000 + piece.shape.cells.length * 10;
        let simFilled = 0;
        for (const [dr, dc] of piece.shape.cells) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr === 0 || rr === GRID_SIZE - 1) simFilled += 2;
          if (cc === 0 || cc === GRID_SIZE - 1) simFilled += 2;
          for (const [nr, nc] of [
            [rr - 1, cc],
            [rr + 1, cc],
            [rr, cc - 1],
            [rr, cc + 1],
          ]) {
            if (
              nr >= 0 &&
              nr < GRID_SIZE &&
              nc >= 0 &&
              nc < GRID_SIZE &&
              state.board[nr][nc] !== 0
            ) {
              simFilled += 3;
            }
          }
        }
        value += simFilled;

        if (!best || value > best.value) {
          best = { trayIdx, anchorR: r, anchorC: c, value };
        }
      }
    }
  }

  return best
    ? { trayIdx: best.trayIdx, anchorR: best.anchorR, anchorC: best.anchorC }
    : null;
}

export function undoWoodBlock(state: WoodBlockState): WoodBlockState | null {
  if (state.history.length === 0) return null;
  const nextHistory = state.history.slice(0, -1);
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    board: cloneBoard(prev.board),
    tray: prev.tray.map((p) => ({ ...p })),
    score: prev.score,
    linesCleared: prev.linesCleared,
    moves: prev.moves,
    history: nextHistory,
    gameOver: false,
  };
}

export function saveWoodBlockState(state: WoodBlockState): void {
  try {
    const compact: WoodBlockState = {
      ...state,
      history: state.history.slice(-20),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage errors
  }
}

export function loadWoodBlockState(): WoodBlockState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WoodBlockState;
    if (
      !parsed ||
      !Array.isArray(parsed.board) ||
      parsed.board.length !== GRID_SIZE ||
      !Array.isArray(parsed.tray)
    ) {
      return null;
    }
    return {
      ...parsed,
      bestScore: Math.max(parsed.bestScore ?? 0, readBestScore()),
    };
  } catch {
    return null;
  }
}

export function hasSavedWoodBlockGame(): boolean {
  const saved = loadWoodBlockState();
  return saved !== null && !saved.gameOver && saved.moves > 0;
}
