import {
  GridPoint,
  MahjongDifficulty,
  MahjongSnapshot,
  MahjongState,
  TILE_KINDS,
  TileCell,
} from './types';
import { getShapeById, pickRandomShape } from './shapes';

const STORAGE_KEY = 'xianwan_mahjong_save_v1';
const MAX_HISTORY = 120;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function cloneGrid(grid: (TileCell | null)[][]): (TileCell | null)[][] {
  return grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function takeSnapshot(state: MahjongState): MahjongSnapshot {
  return {
    grid: cloneGrid(state.grid),
    moves: state.moves,
    pairsLeft: state.pairsLeft,
  };
}

/**
 * Finds a connecting path between (r1, c1) and (r2, c2) with at most 2 turns (<= 3 straight segments).
 * Returns path coordinates in PADDED grid space (0..rows+1, 0..cols+1), where tile (r, c) is at (r+1, c+1).
 */
export function findConnectPath(
  grid: (TileCell | null)[][],
  r1: number,
  c1: number,
  r2: number,
  c2: number
): GridPoint[] | null {
  if (r1 === r2 && c1 === c2) return null;
  const a = grid[r1]?.[c1];
  const b = grid[r2]?.[c2];
  if (!a || !b || a.kindKey !== b.kindKey) return null;

  const rows = grid.length;
  const cols = grid[0].length;
  const pRows = rows + 2;
  const pCols = cols + 2;
  const sr = r1 + 1;
  const sc = c1 + 1;
  const tr = r2 + 1;
  const tc = c2 + 1;

  const isEmpty = (pr: number, pc: number) => {
    if (pr === tr && pc === tc) return true;
    if (pr <= 0 || pr >= pRows - 1 || pc <= 0 || pc >= pCols - 1) return true;
    return grid[pr - 1][pc - 1] === null;
  };

  // BFS over (r, c, dir) with turn count <= 2
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  // Track best turns seen for each (r, c, dir)
  const visited = new Int8Array(pRows * pCols * 4).fill(99);
  const idx = (r: number, c: number, d: number) => (r * pCols + c) * 4 + d;

  interface Node {
    r: number;
    c: number;
    dir: number;
    turns: number;
    path: GridPoint[];
  }

  const queue: Node[] = [];
  for (let d = 0; d < 4; d++) {
    const nr = sr + dirs[d][0];
    const nc = sc + dirs[d][1];
    if (nr < 0 || nr >= pRows || nc < 0 || nc >= pCols) continue;
    if (!isEmpty(nr, nc)) continue;
    if (nr === tr && nc === tc) {
      return [
        { r: sr, c: sc },
        { r: tr, c: tc },
      ];
    }
    visited[idx(nr, nc, d)] = 0;
    queue.push({
      r: nr,
      c: nc,
      dir: d,
      turns: 0,
      path: [
        { r: sr, c: sc },
        { r: nr, c: nc },
      ],
    });
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (let d = 0; d < 4; d++) {
      const nextTurns = cur.dir === d ? cur.turns : cur.turns + 1;
      if (nextTurns > 2) continue;
      const nr = cur.r + dirs[d][0];
      const nc = cur.c + dirs[d][1];
      if (nr < 0 || nr >= pRows || nc < 0 || nc >= pCols) continue;
      if (!isEmpty(nr, nc)) continue;

      if (nr === tr && nc === tc) {
        return compressPath([...cur.path, { r: tr, c: tc }]);
      }

      const vi = idx(nr, nc, d);
      if (visited[vi] <= nextTurns) continue;
      visited[vi] = nextTurns;
      queue.push({
        r: nr,
        c: nc,
        dir: d,
        turns: nextTurns,
        path: [...cur.path, { r: nr, c: nc }],
      });
    }
  }

  return null;
}

function compressPath(path: GridPoint[]): GridPoint[] {
  if (path.length <= 2) return path;
  const result: GridPoint[] = [path[0]];
  for (let i = 1; i < path.length - 1; i++) {
    const prev = result[result.length - 1];
    const curr = path[i];
    const next = path[i + 1];
    const sameRow = prev.r === curr.r && curr.r === next.r;
    const sameCol = prev.c === curr.c && curr.c === next.c;
    if (!sameRow && !sameCol) {
      result.push(curr);
    }
  }
  result.push(path[path.length - 1]);
  return result;
}

export interface AvailablePair {
  a: GridPoint;
  b: GridPoint;
  path: GridPoint[];
}

export function findAvailablePair(grid: (TileCell | null)[][]): AvailablePair | null {
  const byKind = new Map<string, GridPoint[]>();
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      const cell = grid[r][c];
      if (!cell) continue;
      const list = byKind.get(cell.kindKey) ?? [];
      list.push({ r, c });
      byKind.set(cell.kindKey, list);
    }
  }

  for (const pts of byKind.values()) {
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const path = findConnectPath(grid, pts[i].r, pts[i].c, pts[j].r, pts[j].c);
        if (path) {
          return { a: pts[i], b: pts[j], path };
        }
      }
    }
  }
  return null;
}

export function shuffleRemainingTiles(grid: (TileCell | null)[][]): (TileCell | null)[][] {
  const positions: GridPoint[] = [];
  const tiles: TileCell[] = [];

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      const cell = grid[r][c];
      if (cell) {
        positions.push({ r, c });
        tiles.push({ ...cell });
      }
    }
  }

  if (tiles.length < 2) return cloneGrid(grid);

  for (let attempt = 0; attempt < 30; attempt++) {
    const next = grid.map((row) => row.map(() => null as TileCell | null));
    const mixed = shuffle(tiles);
    positions.forEach((pos, idx) => {
      next[pos.r][pos.c] = mixed[idx];
    });
    if (findAvailablePair(next)) {
      return next;
    }
  }

  // Fallback: place two matching tiles next to each other
  const next = grid.map((row) => row.map(() => null as TileCell | null));
  const mixed = shuffle(tiles);
  const firstKind = mixed[0].kindKey;
  const matchIdx = mixed.findIndex((t, i) => i > 0 && t.kindKey === firstKind);
  if (matchIdx > 1) {
    [mixed[1], mixed[matchIdx]] = [mixed[matchIdx], mixed[1]];
  }
  positions.forEach((pos, idx) => {
    next[pos.r][pos.c] = mixed[idx];
  });
  return next;
}

export function createNewMahjongGame(
  difficulty: MahjongDifficulty = 'all',
  options?: { level?: number; excludeShapeId?: string; shapeId?: string }
): MahjongState {
  const shape =
    (options?.shapeId ? getShapeById(options.shapeId) : undefined) ??
    pickRandomShape(difficulty, options?.excludeShapeId);

  const rows = shape.mask.length;
  const cols = shape.mask[0].length;
  const positions: GridPoint[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (shape.mask[r][c] === '#') {
        positions.push({ r, c });
      }
    }
  }

  const pairCount = Math.floor(positions.length / 2);

  // Favor iconic high-contrast tiles first
  const priorityKeys = [
    'h_zhong',
    'h_fa',
    'h_bai',
    'h_east',
    'h_south',
    'h_west',
    'h_north',
    'w1',
    'w2',
    'w3',
    'w5',
    'w8',
    'w9',
    'b1',
    'b2',
    'b5',
    'b8',
    't1',
    't2',
    't5',
    't8',
    ...TILE_KINDS.map((t) => t.key),
  ];
  const uniqueKeys = Array.from(new Set(priorityKeys));

  const chosenPairs: string[] = [];
  for (let i = 0; i < pairCount; i++) {
    const poolIdx = i % Math.min(uniqueKeys.length, Math.max(9, Math.ceil(pairCount / 2)));
    chosenPairs.push(uniqueKeys[poolIdx]);
  }

  const allCells: TileCell[] = [];
  let uid = 0;
  for (const kindKey of chosenPairs) {
    allCells.push({ id: `mj-${uid++}`, kindKey });
    allCells.push({ id: `mj-${uid++}`, kindKey });
  }

  let grid: (TileCell | null)[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null)
  );
  const mixed = shuffle(allCells);
  for (let i = 0; i < pairCount * 2; i++) {
    const pos = positions[i];
    grid[pos.r][pos.c] = mixed[i];
  }

  if (!findAvailablePair(grid)) {
    grid = shuffleRemainingTiles(grid);
  }

  return {
    difficulty,
    level: options?.level ?? 1,
    shapeId: shape.id,
    shapeName: shape.name,
    rows,
    cols,
    grid,
    moves: 0,
    pairsLeft: pairCount,
    history: [],
    elapsedSeconds: 0,
    won: false,
  };
}

export function executeMatch(
  state: MahjongState,
  a: GridPoint,
  b: GridPoint
): { state: MahjongState; path: GridPoint[]; autoShuffled: boolean } | null {
  const path = findConnectPath(state.grid, a.r, a.c, b.r, b.c);
  if (!path) return null;

  const snapshot = takeSnapshot(state);
  let nextGrid = cloneGrid(state.grid);
  nextGrid[a.r][a.c] = null;
  nextGrid[b.r][b.c] = null;

  const pairsLeft = state.pairsLeft - 1;
  const won = pairsLeft <= 0;
  let autoShuffled = false;

  if (!won && !findAvailablePair(nextGrid)) {
    nextGrid = shuffleRemainingTiles(nextGrid);
    autoShuffled = true;
  }

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    path,
    autoShuffled,
    state: {
      ...state,
      grid: nextGrid,
      moves: state.moves + 1,
      pairsLeft,
      history: nextHistory,
      won,
    },
  };
}

export function undoMahjong(state: MahjongState): MahjongState | null {
  if (state.history.length === 0) return null;
  const nextHistory = state.history.slice(0, -1);
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    grid: cloneGrid(prev.grid),
    moves: prev.moves,
    pairsLeft: prev.pairsLeft,
    history: nextHistory,
    won: false,
  };
}

export function saveMahjongState(state: MahjongState): void {
  try {
    const compact: MahjongState = {
      ...state,
      history: state.history.slice(-30),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage errors
  }
}

export function loadMahjongState(): MahjongState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MahjongState>;
    if (!parsed || !Array.isArray(parsed.grid) || parsed.grid.length === 0) {
      return null;
    }
    const diff = parsed.difficulty;
    const difficulty: MahjongDifficulty =
      diff === 'all' || diff === 'easy' || diff === 'normal' || diff === 'hard'
        ? diff
        : 'all';
    return {
      difficulty,
      level: typeof parsed.level === 'number' && parsed.level >= 1 ? parsed.level : 1,
      shapeId: typeof parsed.shapeId === 'string' ? parsed.shapeId : 'classic6',
      shapeName: typeof parsed.shapeName === 'string' ? parsed.shapeName : '方正满盘',
      rows: parsed.rows ?? parsed.grid.length,
      cols: parsed.cols ?? parsed.grid[0].length,
      grid: parsed.grid,
      moves: parsed.moves ?? 0,
      pairsLeft: parsed.pairsLeft ?? 0,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      elapsedSeconds: parsed.elapsedSeconds ?? 0,
      won: Boolean(parsed.won),
    };
  } catch {
    return null;
  }
}

export function hasSavedMahjongGame(): boolean {
  const saved = loadMahjongState();
  return saved !== null && !saved.won && saved.moves > 0;
}
