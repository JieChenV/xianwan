import { BOARD_SIZE, CellPos, MatchState, MatchTile, SpecialKind, TileType } from './types';

const STORAGE_KEY = 'xianwan_match_save_v1';

let nextTileId = 1;
function makeTile(type: TileType, special: SpecialKind = 'none'): MatchTile {
  return { id: `mt-${nextTileId++}`, type, special };
}

function randomType(): TileType {
  return Math.floor(Math.random() * 6) as TileType;
}

export function getLevelConfig(level: number): { targetScore: number; movesLeft: number } {
  return {
    targetScore: 600 + (level - 1) * 450,
    movesLeft: Math.min(28, 25 + Math.floor((level - 1) / 2)),
  };
}

function cloneBoard(board: (MatchTile | null)[][]): (MatchTile | null)[][] {
  return board.map((row) => row.map((t) => (t ? { ...t } : null)));
}

interface Run {
  orientation: 'h' | 'v';
  type: TileType;
  cells: CellPos[];
}

export function findMatchRuns(board: (MatchTile | null)[][]): Run[] {
  const runs: Run[] = [];

  // Horizontal runs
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

  // Vertical runs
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

export function createInitialBoard(): (MatchTile | null)[][] {
  for (let attempt = 0; attempt < 20; attempt++) {
    const board: (MatchTile | null)[][] = Array.from({ length: BOARD_SIZE }, () =>
      Array.from({ length: BOARD_SIZE }, () => null)
    );
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const forbidden = new Set<number>();
        if (
          c >= 2 &&
          board[r][c - 1]?.type === board[r][c - 2]?.type &&
          board[r][c - 1]
        ) {
          forbidden.add(board[r][c - 1]!.type);
        }
        if (
          r >= 2 &&
          board[r - 1][c]?.type === board[r - 2][c]?.type &&
          board[r - 1][c]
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
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => makeTile(randomType()))
  );
}

export function shuffleMatchBoard(board: (MatchTile | null)[][]): (MatchTile | null)[][] {
  const flat: TileType[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c]) flat.push(board[r][c]!.type);
    }
  }
  if (flat.length < 2) return createInitialBoard();

  for (let attempt = 0; attempt < 30; attempt++) {
    const copy = cloneBoard(board);
    for (let i = flat.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [flat[i], flat[j]] = [flat[j], flat[i]];
    }
    let idx = 0;
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (copy[r][c]) {
          copy[r][c] = makeTile(flat[idx++], copy[r][c]!.special);
        }
      }
    }
    if (findMatchRuns(copy).length === 0 && findValidSwap(copy)) {
      return copy;
    }
  }
  return createInitialBoard();
}

export function createNewMatchGame(level = 1): MatchState {
  const { targetScore, movesLeft } = getLevelConfig(level);
  return {
    level,
    score: 0,
    targetScore,
    movesLeft,
    board: createInitialBoard(),
    won: false,
    lost: false,
  };
}

export interface ResolveStepResult {
  clearedKeys: Set<string>;
  nextBoard: (MatchTile | null)[][];
  gainedScore: number;
  hadMatches: boolean;
}

/**
 * Resolves one match-clear + gravity + refill wave.
 */
export function resolveBoardStep(
  board: (MatchTile | null)[][],
  comboMultiplier = 1,
  swapTargets: CellPos[] = []
): ResolveStepResult {
  const runs = findMatchRuns(board);
  if (runs.length === 0) {
    return {
      clearedKeys: new Set(),
      nextBoard: board,
      gainedScore: 0,
      hadMatches: false,
    };
  }

  const keyOf = (r: number, c: number) => `${r},${c}`;
  const cellHits = new Map<string, number>();
  const toClear = new Set<string>();
  const specialsToSpawn = new Map<string, { type: TileType; special: SpecialKind }>();

  for (const run of runs) {
    for (const p of run.cells) {
      const k = keyOf(p.r, p.c);
      toClear.add(k);
      cellHits.set(k, (cellHits.get(k) ?? 0) + 1);
    }

    if (run.cells.length >= 4) {
      // Pick swap target inside run if present, otherwise middle cell
      const anchor =
        run.cells.find((p) =>
          swapTargets.some((t) => t.r === p.r && t.c === p.c)
        ) ?? run.cells[Math.floor(run.cells.length / 2)];
      const special: SpecialKind =
        run.cells.length >= 5 ? 'bomb' : run.orientation === 'h' ? 'row' : 'col';
      specialsToSpawn.set(keyOf(anchor.r, anchor.c), { type: run.type, special });
    }
  }

  // Intersecting L/T matches create a 3x3 bomb
  for (const [k, count] of cellHits.entries()) {
    if (count >= 2) {
      const [r, c] = k.split(',').map(Number);
      const tile = board[r][c];
      if (tile) {
        specialsToSpawn.set(k, { type: tile.type, special: 'bomb' });
      }
    }
  }

  // Expand existing special tiles triggered inside toClear
  const queue = Array.from(toClear);
  const triggered = new Set<string>();
  while (queue.length > 0) {
    const k = queue.shift()!;
    if (triggered.has(k)) continue;
    triggered.add(k);

    const [r, c] = k.split(',').map(Number);
    const tile = board[r]?.[c];
    if (!tile || tile.special === 'none') continue;

    if (tile.special === 'row') {
      for (let cc = 0; cc < BOARD_SIZE; cc++) {
        const nk = keyOf(r, cc);
        if (!toClear.has(nk)) {
          toClear.add(nk);
          queue.push(nk);
        }
      }
    } else if (tile.special === 'col') {
      for (let rr = 0; rr < BOARD_SIZE; rr++) {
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
          if (rr >= 0 && rr < BOARD_SIZE && cc >= 0 && cc < BOARD_SIZE) {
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
  for (const k of toClear) {
    const [r, c] = k.split(',').map(Number);
    const spawn = specialsToSpawn.get(k);
    if (spawn) {
      nextBoard[r][c] = makeTile(spawn.type, spawn.special);
    } else {
      nextBoard[r][c] = null;
    }
  }

  // Gravity & refill column by column
  for (let c = 0; c < BOARD_SIZE; c++) {
    let writeR = BOARD_SIZE - 1;
    for (let r = BOARD_SIZE - 1; r >= 0; r--) {
      if (nextBoard[r][c] !== null) {
        if (writeR !== r) {
          nextBoard[writeR][c] = nextBoard[r][c];
          nextBoard[r][c] = null;
        }
        writeR--;
      }
    }
    while (writeR >= 0) {
      nextBoard[writeR][c] = makeTile(randomType());
      writeR--;
    }
  }

  const gainedScore = Math.round(toClear.size * 30 * (1 + (comboMultiplier - 1) * 0.35));

  return {
    clearedKeys: toClear,
    nextBoard,
    gainedScore,
    hadMatches: true,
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
    if (!parsed || !Array.isArray(parsed.board) || parsed.board.length !== BOARD_SIZE) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedMatchGame(): boolean {
  const saved = loadMatchState();
  return saved !== null && !saved.won && !saved.lost && saved.score > 0;
}
