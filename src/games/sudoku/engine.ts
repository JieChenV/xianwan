import {
  SUDOKU_DIFF_META,
  SudokuCell,
  SudokuDifficulty,
  SudokuSnapshot,
  SudokuState,
} from './types';

const STORAGE_KEY = 'xianwan_sudoku_save_v1';
const MAX_HISTORY = 120;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isValidPlacement(grid: number[][], r: number, c: number, num: number): boolean {
  for (let i = 0; i < 9; i++) {
    if (grid[r][i] === num || grid[i][c] === num) return false;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      if (grid[br + dr][bc + dc] === num) return false;
    }
  }
  return true;
}

function fillBoard(grid: number[][]): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) {
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const n of nums) {
          if (isValidPlacement(grid, r, c, n)) {
            grid[r][c] = n;
            if (fillBoard(grid)) return true;
            grid[r][c] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function countSolutions(grid: number[][], limit = 2): number {
  let bestR = -1;
  let bestC = -1;
  let bestCandidates: number[] | null = null;

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] !== 0) continue;
      const cands: number[] = [];
      for (let n = 1; n <= 9; n++) {
        if (isValidPlacement(grid, r, c, n)) cands.push(n);
      }
      if (cands.length === 0) return 0;
      if (!bestCandidates || cands.length < bestCandidates.length) {
        bestR = r;
        bestC = c;
        bestCandidates = cands;
        if (cands.length === 1) break;
      }
    }
    if (bestCandidates && bestCandidates.length === 1) break;
  }

  if (bestR === -1 || !bestCandidates) return 1;

  let total = 0;
  for (const n of bestCandidates) {
    grid[bestR][bestC] = n;
    total += countSolutions(grid, limit - total);
    grid[bestR][bestC] = 0;
    if (total >= limit) return total;
  }
  return total;
}

export function createNewSudokuGame(difficulty: SudokuDifficulty = 'easy'): SudokuState {
  const solution = Array.from({ length: 9 }, () => Array(9).fill(0));
  fillBoard(solution);

  const puzzle = solution.map((row) => [...row]);
  const targetHoles = SUDOKU_DIFF_META[difficulty].holes;
  const positions = shuffle(Array.from({ length: 81 }, (_, i) => i));

  let removed = 0;
  for (const idx of positions) {
    if (removed >= targetHoles) break;
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    // For harder levels keep generation super fast while maintaining uniqueness
    const check = puzzle.map((row) => [...row]);
    if (countSolutions(check, 2) === 1) {
      removed++;
    } else {
      puzzle[r][c] = backup;
    }
  }

  const board: SudokuCell[][] = puzzle.map((row) =>
    row.map((val) => ({
      value: val,
      given: val !== 0,
      notes: [],
    }))
  );

  return {
    difficulty,
    board,
    solution,
    moves: 0,
    hintsUsed: 0,
    elapsedSeconds: 0,
    history: [],
    won: false,
  };
}

function cloneBoard(board: SudokuCell[][]): SudokuCell[][] {
  return board.map((row) =>
    row.map((cell) => ({ value: cell.value, given: cell.given, notes: [...cell.notes] }))
  );
}

function takeSnapshot(state: SudokuState): SudokuSnapshot {
  return {
    board: cloneBoard(state.board),
    moves: state.moves,
  };
}

/**
 * Returns Set of "r,c" keys that share a duplicate non-zero digit in the same row, col, or 3x3 box.
 */
export function getConflicts(board: SudokuCell[][]): Set<string> {
  const conflicts = new Set<string>();

  const checkGroup = (coords: [number, number][]) => {
    const seen = new Map<number, [number, number][]>();
    for (const [r, c] of coords) {
      const v = board[r][c].value;
      if (v === 0) continue;
      const list = seen.get(v) ?? [];
      list.push([r, c]);
      seen.set(v, list);
    }
    for (const list of seen.values()) {
      if (list.length > 1) {
        for (const [r, c] of list) {
          conflicts.add(`${r},${c}`);
        }
      }
    }
  };

  for (let i = 0; i < 9; i++) {
    checkGroup(Array.from({ length: 9 }, (_, c) => [i, c] as [number, number]));
    checkGroup(Array.from({ length: 9 }, (_, r) => [r, i] as [number, number]));
  }
  for (let br = 0; br < 9; br += 3) {
    for (let bc = 0; bc < 9; bc += 3) {
      const box: [number, number][] = [];
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          box.push([br + dr, bc + dc]);
        }
      }
      checkGroup(box);
    }
  }
  return conflicts;
}

function isBoardSolved(board: SudokuCell[][]): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c].value === 0) return false;
    }
  }
  return getConflicts(board).size === 0;
}

function removeNotesInPeers(board: SudokuCell[][], r: number, c: number, num: number) {
  for (let i = 0; i < 9; i++) {
    board[r][i].notes = board[r][i].notes.filter((n) => n !== num);
    board[i][c].notes = board[i][c].notes.filter((n) => n !== num);
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      board[br + dr][bc + dc].notes = board[br + dr][bc + dc].notes.filter(
        (n) => n !== num
      );
    }
  }
}

export function setCellValue(
  state: SudokuState,
  r: number,
  c: number,
  num: number
): SudokuState {
  const cell = state.board[r]?.[c];
  if (!cell || cell.given) return state;
  if (cell.value === num) return state;

  const snapshot = takeSnapshot(state);
  const board = cloneBoard(state.board);
  board[r][c].value = num;
  board[r][c].notes = [];
  if (num > 0) {
    removeNotesInPeers(board, r, c, num);
  }

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    ...state,
    board,
    moves: state.moves + 1,
    history: nextHistory,
    won: isBoardSolved(board),
  };
}

export function toggleCellNote(
  state: SudokuState,
  r: number,
  c: number,
  num: number
): SudokuState {
  const cell = state.board[r]?.[c];
  if (!cell || cell.given || cell.value !== 0) return state;

  const snapshot = takeSnapshot(state);
  const board = cloneBoard(state.board);
  const existing = board[r][c].notes;
  board[r][c].notes = existing.includes(num)
    ? existing.filter((n) => n !== num)
    : [...existing, num].sort((a, b) => a - b);

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    ...state,
    board,
    history: nextHistory,
  };
}

export function eraseCell(state: SudokuState, r: number, c: number): SudokuState {
  const cell = state.board[r]?.[c];
  if (!cell || cell.given) return state;
  if (cell.value === 0 && cell.notes.length === 0) return state;

  const snapshot = takeSnapshot(state);
  const board = cloneBoard(state.board);
  board[r][c].value = 0;
  board[r][c].notes = [];

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    ...state,
    board,
    moves: state.moves + 1,
    history: nextHistory,
    won: false,
  };
}

export function applySudokuHint(
  state: SudokuState,
  selected: { r: number; c: number } | null
): { state: SudokuState; target: { r: number; c: number } | null } {
  let target: { r: number; c: number } | null = null;

  if (
    selected &&
    !state.board[selected.r][selected.c].given &&
    state.board[selected.r][selected.c].value !== state.solution[selected.r][selected.c]
  ) {
    target = selected;
  } else {
    outer: for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (
          !state.board[r][c].given &&
          state.board[r][c].value !== state.solution[r][c]
        ) {
          target = { r, c };
          break outer;
        }
      }
    }
  }

  if (!target) return { state, target: null };

  const num = state.solution[target.r][target.c];
  const updated = setCellValue(state, target.r, target.c, num);
  return {
    target,
    state: {
      ...updated,
      hintsUsed: state.hintsUsed + 1,
    },
  };
}

export function undoSudoku(state: SudokuState): SudokuState | null {
  if (state.history.length === 0) return null;
  const nextHistory = state.history.slice(0, -1);
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    board: cloneBoard(prev.board),
    moves: prev.moves,
    history: nextHistory,
    won: false,
  };
}

export function getDigitCounts(board: SudokuCell[][]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (let d = 1; d <= 9; d++) counts[d] = 0;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = board[r][c].value;
      if (v >= 1 && v <= 9) counts[v]++;
    }
  }
  return counts;
}

export function saveSudokuState(state: SudokuState): void {
  try {
    const compact: SudokuState = {
      ...state,
      history: state.history.slice(-30),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage errors
  }
}

export function loadSudokuState(): SudokuState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SudokuState;
    if (
      !parsed ||
      !Array.isArray(parsed.board) ||
      parsed.board.length !== 9 ||
      !Array.isArray(parsed.solution)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedSudokuGame(): boolean {
  const saved = loadSudokuState();
  return saved !== null && !saved.won && saved.moves > 0;
}
