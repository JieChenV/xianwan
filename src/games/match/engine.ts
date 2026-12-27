import {
  BOARD_SIZE,
  CellPos,
  MatchGoal,
  MatchState,
  MatchTile,
  SpecialKind,
  TileType,
} from './types';
import { generateIceGrid, parseMask, pickRandomMap } from './maps';

const STORAGE_KEY = 'xianwan_match_save_v2';

let nextTileId = 1;
function makeTile(type: TileType, special: SpecialKind = 'none'): MatchTile {
  return { id: `mt-${nextTileId++}`, type, special };
}

function randomType(): TileType {
  return Math.floor(Math.random() * 6) as TileType;
}

function cloneBoard(board: (MatchTile | null)[][]): (MatchTile | null)[][] {
  return board.map((row) => row.map((t) => (t ? { ...t } : null)));
}

function cloneIce(ice: number[][]): number[][] {
  return ice.map((row) => [...row]);
}

function emptyIce(): number[][] {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0));
}

interface Run {
  orientation: 'h' | 'v';
  type: TileType;
  cells: CellPos[];
}

export function findMatchRuns(board: (MatchTile | null)[][]): Run[] {
  const runs: Run[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    let c = 0;
    while (c < BOARD_SIZE) {
      const tile = board[r][c];
      if (!tile) {
        c++;
        continue;
      }
      let end = c + 1;
      while (end < BOARD_SIZE && board[r][end]?.type === tile.type) {
        end++;
      }
      if (end - c >= 3) {
        const cells: CellPos[] = [];
        for (let k = c; k < end; k++) cells.push({ r, c: k });
        runs.push({ orientation: 'h', type: tile.type, cells });
      }
      c = end;
    }
  }

  for (let c = 0; c < BOARD_SIZE; c++) {
    let r = 0;
    while (r < BOARD_SIZE) {
      const tile = board[r][c];
      if (!tile) {
        r++;
        continue;
      }
      let end = r + 1;
      while (end < BOARD_SIZE && board[end][c]?.type === tile.type) {
        end++;
      }
      if (end - r >= 3) {
        const cells: CellPos[] = [];
        for (let k = r; k < end; k++) cells.push({ r: k, c });
        runs.push({ orientation: 'v', type: tile.type, cells });
      }
      r = end;
    }
  }

  return runs;
}

export function findValidSwap(board: (MatchTile | null)[][]): [CellPos, CellPos] | null {
  const trySwap = (r1: number, c1: number, r2: number, c2: number): boolean => {
    const a = board[r1][c1];
    const b = board[r2][c2];
    if (!a || !b || a.type === b.type) return false;
    const copy = cloneBoard(board);
    copy[r1][c1] = b;
    copy[r2][c2] = a;
    return findMatchRuns(copy).length > 0;
  };

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (c + 1 < BOARD_SIZE && trySwap(r, c, r, c + 1)) {
        return [
          { r, c },
          { r, c: c + 1 },
        ];
      }
      if (r + 1 < BOARD_SIZE && trySwap(r, c, r + 1, c)) {
        return [
          { r, c },
          { r: r + 1, c },
        ];
      }
    }
  }
  return null;
}

export function createInitialBoard(mask: boolean[][]): (MatchTile | null)[][] {
  for (let attempt = 0; attempt < 30; attempt++) {
    const board: (MatchTile | null)[][] = Array.from({ length: BOARD_SIZE }, () =>
      Array.from({ length: BOARD_SIZE }, () => null)
    );
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (!mask[r][c]) continue;
        const forbidden = new Set<number>();
        if (
          c >= 2 &&
          board[r][c - 1] &&
          board[r][c - 2] &&
          board[r][c - 1]!.type === board[r][c - 2]!.type
        ) {
          forbidden.add(board[r][c - 1]!.type);
        }
        if (
          r >= 2 &&
          board[r - 1][c] &&
          board[r - 2][c] &&
          board[r - 1][c]!.type === board[r - 2][c]!.type
        ) {
          forbidden.add(board[r - 1][c]!.type);
        }
        const candidates = ([0, 1, 2, 3, 4, 5] as TileType[]).filter(
          (t) => !forbidden.has(t)
        );
        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
        board[r][c] = makeTile(chosen);
      }
    }
    if (findValidSwap(board)) return board;
  }

  return Array.from({ length: BOARD_SIZE }, (_, r) =>
    Array.from({ length: BOARD_SIZE }, (__, c) =>
      mask[r][c] ? makeTile(randomType()) : null
    )
  );
}

export function shuffleMatchBoard(
  board: (MatchTile | null)[][],
  mask: boolean[][]
): (MatchTile | null)[][] {
  const flat: TileType[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (mask[r][c] && board[r][c]) flat.push(board[r][c]!.type);
    }
  }
  if (flat.length < 2) return createInitialBoard(mask);

  for (let attempt = 0; attempt < 30; attempt++) {
    const copy = cloneBoard(board);
    for (let i = flat.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [flat[i], flat[j]] = [flat[j], flat[i]];
    }
    let idx = 0;
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (mask[r][c] && copy[r][c]) {
          copy[r][c] = makeTile(flat[idx++], copy[r][c]!.special);
        } else {
          copy[r][c] = null;
        }
      }
    }
    if (findMatchRuns(copy).length === 0 && findValidSwap(copy)) {
      return copy;
    }
  }
  return createInitialBoard(mask);
}

function pickRandomGoalType(exclude?: MatchGoal['type']): MatchGoal['type'] {
  const weighted: MatchGoal['type'][] = [
    'collect',
    'collect',
    'ice',
    'ice',
    'score',
  ];
  const pool = exclude ? weighted.filter((t) => t !== exclude) : weighted;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function createNewMatchGame(
  level = 1,
  options?: { excludeMapId?: string; excludeGoalType?: MatchGoal['type'] }
): MatchState {
  const mapDef = pickRandomMap(options?.excludeMapId);
  const mask = parseMask(mapDef.mask);
  const goalType = pickRandomGoalType(options?.excludeGoalType);

  let ice = emptyIce();
  let goal: MatchGoal;
  let moves = 25;

  if (goalType === 'collect') {
    const allTypes: TileType[] = [0, 1, 2, 3, 4, 5];
    for (let i = allTypes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allTypes[i], allTypes[j]] = [allTypes[j], allTypes[i]];
    }
    const baseTarget = 12 + Math.min(10, Math.floor(level * 1.1));
    goal = {
      type: 'collect',
      items: [
        {
          tileType: allTypes[0],
          target: baseTarget + Math.floor(Math.random() * 4),
          collected: 0,
        },
        {
          tileType: allTypes[1],
          target: baseTarget + Math.floor(Math.random() * 4),
          collected: 0,
        },
      ],
    };
    moves = 24 + Math.floor(Math.random() * 5); // 24..28
  } else if (goalType === 'ice') {
    const desiredIce = 10 + Math.min(8, Math.floor(level * 0.8)) + Math.floor(Math.random() * 3);
    const built = generateIceGrid(mask, desiredIce);
    ice = built.ice;
    goal = {
      type: 'ice',
      total: built.total,
      cleared: 0,
    };
    moves = 24 + Math.floor(Math.random() * 5); // 24..28
  } else {
    const target = 650 + Math.min(950, (level - 1) * 140) + Math.floor(Math.random() * 4) * 50;
    goal = { type: 'score', target };
    moves = 24 + Math.floor(Math.random() * 4); // 24..27
  }

  return {
    level,
    mapId: mapDef.id,
    mapName: mapDef.name,
    mask,
    ice,
    initialIce: cloneIce(ice),
    goal,
    score: 0,
    initialMoves: moves,
    movesLeft: moves,
    board: createInitialBoard(mask),
    won: false,
    lost: false,
  };
}

export function retryMatchLevel(state: MatchState): MatchState {
  let resetGoal: MatchGoal;
  if (state.goal.type === 'collect') {
    resetGoal = {
      type: 'collect',
      items: state.goal.items.map((it) => ({ ...it, collected: 0 })),
    };
  } else if (state.goal.type === 'ice') {
    resetGoal = {
      type: 'ice',
      total: state.goal.total,
      cleared: 0,
    };
  } else {
    resetGoal = { ...state.goal };
  }

  return {
    ...state,
    ice: cloneIce(state.initialIce),
    goal: resetGoal,
    score: 0,
    movesLeft: state.initialMoves,
    board: createInitialBoard(state.mask),
    won: false,
    lost: false,
  };
}

export interface ClearedCellInfo {
  r: number;
  c: number;
  type: TileType;
  hadIce: boolean;
}

export interface TriggeredSpecialInfo {
  r: number;
  c: number;
  kind: SpecialKind;
}

export interface ResolveStepResult {
  clearedKeys: Set<string>;
  clearedCells: ClearedCellInfo[];
  triggeredSpecials: TriggeredSpecialInfo[];
  spawnDropRows: Record<string, number>;
  nextBoard: (MatchTile | null)[][];
  nextIce: number[][];
  gainedScore: number;
  clearedByType: Record<TileType, number>;
  iceCleared: number;
  hadMatches: boolean;
}

/**
 * Resolves one match-clear + frost shatter + shaped gravity + refill wave.
 * Also supports direct special+special combo swaps when `forceClearCells` is provided.
 */
export function resolveBoardStep(
  board: (MatchTile | null)[][],
  mask: boolean[][],
  ice: number[][],
  comboMultiplier = 1,
  swapTargets: CellPos[] = [],
  forceClearCells: CellPos[] = []
): ResolveStepResult {
  const emptyCounts: Record<TileType, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const runs = findMatchRuns(board);
  if (runs.length === 0 && forceClearCells.length === 0) {
    return {
      clearedKeys: new Set(),
      clearedCells: [],
      triggeredSpecials: [],
      spawnDropRows: {},
      nextBoard: board,
      nextIce: ice,
      gainedScore: 0,
      clearedByType: emptyCounts,
      iceCleared: 0,
      hadMatches: false,
    };
  }

  const keyOf = (r: number, c: number) => `${r},${c}`;
  const cellHits = new Map<string, number>();
  const toClear = new Set<string>();
  const specialsToSpawn = new Map<string, { type: TileType; special: SpecialKind }>();

  for (const p of forceClearCells) {
    if (mask[p.r]?.[p.c] && board[p.r]?.[p.c]) {
      toClear.add(keyOf(p.r, p.c));
    }
  }

  for (const run of runs) {
    for (const p of run.cells) {
      const k = keyOf(p.r, p.c);
      toClear.add(k);
      cellHits.set(k, (cellHits.get(k) ?? 0) + 1);
    }
    if (run.cells.length >= 4) {
      const anchor =
        run.cells.find((p) =>
          swapTargets.some((t) => t.r === p.r && t.c === p.c)
        ) ?? run.cells[Math.floor(run.cells.length / 2)];
      const special: SpecialKind =
        run.cells.length >= 5 ? 'bomb' : run.orientation === 'h' ? 'row' : 'col';
      specialsToSpawn.set(keyOf(anchor.r, anchor.c), { type: run.type, special });
    }
  }

  for (const [k, count] of cellHits.entries()) {
    if (count >= 2) {
      const [r, c] = k.split(',').map(Number);
      const tile = board[r][c];
      if (tile) {
        specialsToSpawn.set(k, { type: tile.type, special: 'bomb' });
      }
    }
  }

  // Expand existing special tiles strictly within playable mask cells
  const queue = Array.from(toClear);
  const triggered = new Set<string>();
  const triggeredSpecials: TriggeredSpecialInfo[] = [];

  while (queue.length > 0) {
    const k = queue.shift()!;
    if (triggered.has(k)) continue;
    triggered.add(k);

    const [r, c] = k.split(',').map(Number);
    const tile = board[r]?.[c];
    if (!tile || tile.special === 'none') continue;

    triggeredSpecials.push({ r, c, kind: tile.special });

    if (tile.special === 'row') {
      for (let cc = 0; cc < BOARD_SIZE; cc++) {
        if (!mask[r][cc]) continue;
        const nk = keyOf(r, cc);
        if (!toClear.has(nk)) {
          toClear.add(nk);
          queue.push(nk);
        }
      }
    } else if (tile.special === 'col') {
      for (let rr = 0; rr < BOARD_SIZE; rr++) {
        if (!mask[rr][c]) continue;
        const nk = keyOf(rr, c);
        if (!toClear.has(nk)) {
          toClear.add(nk);
          queue.push(nk);
        }
      }
    } else if (tile.special === 'bomb') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr;
          const cc = c + dc;
          if (
            rr >= 0 &&
            rr < BOARD_SIZE &&
            cc >= 0 &&
            cc < BOARD_SIZE &&
            mask[rr][cc]
          ) {
            const nk = keyOf(rr, cc);
            if (!toClear.has(nk)) {
              toClear.add(nk);
              queue.push(nk);
            }
          }
        }
      }
    }
  }

  const nextBoard = cloneBoard(board);
  const nextIce = cloneIce(ice);
  const clearedByType: Record<TileType, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const clearedCells: ClearedCellInfo[] = [];
  let iceCleared = 0;

  for (const k of toClear) {
    const [r, c] = k.split(',').map(Number);
    const oldTile = board[r][c];
    const hadIce = nextIce[r][c] > 0;
    if (oldTile) {
      clearedByType[oldTile.type]++;
      clearedCells.push({ r, c, type: oldTile.type, hadIce });
    }
    if (hadIce) {
      nextIce[r][c] = 0;
      iceCleared++;
    }
    const spawn = specialsToSpawn.get(k);
    if (spawn) {
      nextBoard[r][c] = makeTile(spawn.type, spawn.special);
    } else {
      nextBoard[r][c] = null;
    }
  }

  // Shaped gravity: compact surviving tiles downward across empty cutout gaps
  const spawnDropRows: Record<string, number> = {};
  for (let c = 0; c < BOARD_SIZE; c++) {
    const activeRows: number[] = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (mask[r][c]) activeRows.push(r);
    }
    const surviving: MatchTile[] = [];
    for (let i = activeRows.length - 1; i >= 0; i--) {
      const r = activeRows[i];
      if (nextBoard[r][c] !== null) {
        surviving.push(nextBoard[r][c]!);
      }
    }
    let writeIdx = activeRows.length - 1;
    for (const tile of surviving) {
      nextBoard[activeRows[writeIdx]][c] = tile;
      writeIdx--;
    }
    const spawnCount = writeIdx + 1;
    while (writeIdx >= 0) {
      const targetR = activeRows[writeIdx];
      const fresh = makeTile(randomType());
      nextBoard[targetR][c] = fresh;
      // Drop smoothly from above the top of the column
      spawnDropRows[fresh.id] = targetR + 1 + (spawnCount - 1 - writeIdx) * 0.35;
      writeIdx--;
    }
  }

  const gainedScore = Math.round(toClear.size * 30 * (1 + (comboMultiplier - 1) * 0.35));

  return {
    clearedKeys: toClear,
    clearedCells,
    triggeredSpecials,
    spawnDropRows,
    nextBoard,
    nextIce,
    gainedScore,
    clearedByType,
    iceCleared,
    hadMatches: true,
  };
}

export function applyWaveProgress(
  goal: MatchGoal,
  nextScore: number,
  clearedByType: Record<TileType, number>,
  iceCleared: number
): { goal: MatchGoal; achieved: boolean } {
  if (goal.type === 'collect') {
    const items = goal.items.map((it) => ({
      ...it,
      collected: Math.min(it.target, it.collected + (clearedByType[it.tileType] ?? 0)),
    }));
    const achieved = items.every((it) => it.collected >= it.target);
    return { goal: { type: 'collect', items }, achieved };
  }
  if (goal.type === 'ice') {
    const cleared = Math.min(goal.total, goal.cleared + iceCleared);
    return {
      goal: { type: 'ice', total: goal.total, cleared },
      achieved: cleared >= goal.total,
    };
  }
  return {
    goal,
    achieved: nextScore >= goal.target,
  };
}

export function saveMatchState(state: MatchState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function loadMatchState(): MatchState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MatchState;
    if (
      !parsed ||
      !Array.isArray(parsed.board) ||
      parsed.board.length !== BOARD_SIZE ||
      !Array.isArray(parsed.mask) ||
      !Array.isArray(parsed.ice) ||
      !parsed.goal ||
      typeof parsed.mapName !== 'string'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedMatchGame(): boolean {
  const saved = loadMatchState();
  return saved !== null && !saved.won && !saved.lost && saved.movesLeft < saved.initialMoves;
}
