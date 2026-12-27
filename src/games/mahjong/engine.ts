import {
  GridPoint,
  MahjongDifficulty,
  MahjongSnapshot,
  MahjongState,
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
    score: state.score,
  };
}

/**
 * Finds the cleanest connecting path between (r1, c1) and (r2, c2) with at most 2 turns
 * (0 turns -> 1 turn -> 2 turns, preferring fewest turns and shortest Manhattan length).
 * Returns compressed corner coordinates in PADDED grid space (0..rows+1, 0..cols+1),
 * where tile (r, c) is at (r+1, c+1).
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

  const isPassable = (pr: number, pc: number) => {
    if (pr === sr && pc === sc) return true;
    if (pr === tr && pc === tc) return true;
    if (pr <= 0 || pr >= pRows - 1 || pc <= 0 || pc >= pCols - 1) return true;
    return grid[pr - 1][pc - 1] === null;
  };

  /** Check straight unobstructed line between (ar, ac) and (br, bc), excluding endpoints */
  const lineClear = (ar: number, ac: number, br: number, bc: number): boolean => {
    if (ar === br) {
      const minC = Math.min(ac, bc);
      const maxC = Math.max(ac, bc);
      for (let c = minC + 1; c < maxC; c++) {
        if (!isPassable(ar, c)) return false;
      }
      return true;
    }
    if (ac === bc) {
      const minR = Math.min(ar, br);
      const maxR = Math.max(ar, br);
      for (let r = minR + 1; r < maxR; r++) {
        if (!isPassable(r, ac)) return false;
      }
      return true;
    }
    return false;
  };

  const pathLength = (pts: GridPoint[]): number => {
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.abs(pts[i].r - pts[i - 1].r) + Math.abs(pts[i].c - pts[i - 1].c);
    }
    return total;
  };

  // 0 turns: direct straight line
  if ((sr === tr || sc === tc) && lineClear(sr, sc, tr, tc)) {
    return [
      { r: sr, c: sc },
      { r: tr, c: tc },
    ];
  }

  // 1 turn: L-shape via corner (sr, tc) or (tr, sc)
  const oneTurnCandidates: GridPoint[][] = [];
  if (
    isPassable(sr, tc) &&
    lineClear(sr, sc, sr, tc) &&
    lineClear(sr, tc, tr, tc)
  ) {
    oneTurnCandidates.push([
      { r: sr, c: sc },
      { r: sr, c: tc },
      { r: tr, c: tc },
    ]);
  }
  if (
    isPassable(tr, sc) &&
    lineClear(sr, sc, tr, sc) &&
    lineClear(tr, sc, tr, tc)
  ) {
    oneTurnCandidates.push([
      { r: sr, c: sc },
      { r: tr, c: sc },
      { r: tr, c: tc },
    ]);
  }
  if (oneTurnCandidates.length > 0) {
    oneTurnCandidates.sort((p1, p2) => pathLength(p1) - pathLength(p2));
    return oneTurnCandidates[0];
  }

  // 2 turns: U-shape / Z-shape via an intermediate row r or intermediate column c
  let bestPath: GridPoint[] | null = null;
  let bestLen = Infinity;

  // Horizontal bridge on row r: (sr,sc) -> (r,sc) -> (r,tc) -> (tr,tc)
  for (let r = 0; r < pRows; r++) {
    if (r === sr || r === tr) continue;
    if (!isPassable(r, sc) || !isPassable(r, tc)) continue;
    if (
      lineClear(sr, sc, r, sc) &&
      lineClear(r, sc, r, tc) &&
      lineClear(r, tc, tr, tc)
    ) {
      const candidate = [
        { r: sr, c: sc },
        { r, c: sc },
        { r, c: tc },
        { r: tr, c: tc },
      ];
      const len = pathLength(candidate);
      if (len < bestLen) {
        bestLen = len;
        bestPath = candidate;
      }
    }
  }

  // Vertical bridge on col c: (sr,sc) -> (sr,c) -> (tr,c) -> (tr,tc)
  for (let c = 0; c < pCols; c++) {
    if (c === sc || c === tc) continue;
    if (!isPassable(sr, c) || !isPassable(tr, c)) continue;
    if (
      lineClear(sr, sc, sr, c) &&
      lineClear(sr, c, tr, c) &&
      lineClear(tr, c, tr, tc)
    ) {
      const candidate = [
        { r: sr, c: sc },
        { r: sr, c },
        { r: tr, c },
        { r: tr, c: tc },
      ];
      const len = pathLength(candidate);
      if (len < bestLen) {
        bestLen = len;
        bestPath = candidate;
      }
    }
  }

  return bestPath;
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

/**
 * Builds a rich, balanced tile pool guaranteed to include 筒子, 条子, 万子, and 字牌
 * on every board size so every game feels authentically like real Mahjong!
 */
function pickBalancedKinds(pairCount: number): string[] {
  const tong = shuffle(['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9']);
  const tiao = shuffle(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9']);
  const wan = shuffle(['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9']);
  const honor = shuffle(['h_zhong', 'h_fa', 'h_bai', 'h_east', 'h_south', 'h_west', 'h_north']);

  // Interleave all 4 categories evenly: 筒 -> 条 -> 万 -> 字
  const interleaved: string[] = [];
  const maxLen = Math.max(tong.length, tiao.length, wan.length, honor.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < tong.length) interleaved.push(tong[i]);
    if (i < tiao.length) interleaved.push(tiao[i]);
    if (i < wan.length) interleaved.push(wan[i]);
    if (i < honor.length) interleaved.push(honor[i]);
  }

  // Choose enough distinct kinds so each appears 1-2 pairs (easy to scan, richly varied)
  const distinctCount = Math.min(
    interleaved.length,
    Math.max(10, Math.min(18, Math.ceil(pairCount * 0.72)))
  );
  const activeKinds = interleaved.slice(0, distinctCount);

  const chosenPairs: string[] = [];
  for (let i = 0; i < pairCount; i++) {
    chosenPairs.push(activeKinds[i % activeKinds.length]);
  }
  return chosenPairs;
}

export function createNewMahjongGame(
  difficulty: MahjongDifficulty = 'all',
  options?: { level?: number; excludeShapeId?: string; shapeId?: string; carryScore?: number }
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
  const chosenPairs = pickBalancedKinds(pairCount);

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
    score: options?.carryScore ?? 0,
    history: [],
    elapsedSeconds: 0,
    won: false,
  };
}

export function executeMatch(
  state: MahjongState,
  a: GridPoint,
  b: GridPoint,
  comboMultiplier = 1
): { state: MahjongState; path: GridPoint[]; autoShuffled: boolean; gainedScore: number } | null {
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

  const gainedScore = 20 * Math.max(1, comboMultiplier) + (won ? 100 : 0);
  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    path,
    autoShuffled,
    gainedScore,
    state: {
      ...state,
      grid: nextGrid,
      moves: state.moves + 1,
      pairsLeft,
      score: state.score + gainedScore,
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
    score: prev.score ?? 0,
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
      score: typeof parsed.score === 'number' ? parsed.score : 0,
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
