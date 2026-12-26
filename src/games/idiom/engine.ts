import { IDIOM_LEVELS } from './levels';
import { IdiomCell, IdiomLevelDef, IdiomSnapshot, IdiomState, IdiomWord, TrayChar } from './types';

const STORAGE_KEY = 'xianwan_idiom_save_v1';
const MAX_HISTORY = 80;

export function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function wordCoords(word: IdiomWord): Array<[number, number]> {
  const coords: Array<[number, number]> = [];
  for (let i = 0; i < word.text.length; i++) {
    coords.push(
      word.dir === 'h' ? [word.row, word.col + i] : [word.row + i, word.col]
    );
  }
  return coords;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildLevelState(
  levelIndex: number,
  completedLevels: number[] = []
): IdiomState {
  const safeIdx = ((levelIndex % IDIOM_LEVELS.length) + IDIOM_LEVELS.length) % IDIOM_LEVELS.length;
  const level = IDIOM_LEVELS[safeIdx];
  const givenSet = new Set(level.givens.map(([r, c]) => cellKey(r, c)));
  const cells: Record<string, IdiomCell> = {};

  for (const word of level.words) {
    const coords = wordCoords(word);
    coords.forEach(([r, c], i) => {
      const k = cellKey(r, c);
      const isGiven = givenSet.has(k);
      cells[k] = {
        char: word.text[i],
        given: isGiven,
        value: isGiven ? word.text[i] : '',
        locked: isGiven,
      };
    });
  }

  const chars: string[] = [];
  for (const [k, cell] of Object.entries(cells)) {
    if (!cell.given) {
      chars.push(cell.char);
    }
    void k;
  }

  const tray: TrayChar[] = shuffle(chars).map((char, idx) => ({
    uid: `id-${safeIdx}-${idx}-${char}`,
    char,
    usedAt: null,
  }));

  return {
    levelIndex: safeIdx,
    completedLevels: [...completedLevels],
    cells,
    tray,
    moves: 0,
    won: false,
    history: [],
  };
}

function cloneCells(cells: Record<string, IdiomCell>): Record<string, IdiomCell> {
  const out: Record<string, IdiomCell> = {};
  for (const [k, v] of Object.entries(cells)) {
    out[k] = { ...v };
  }
  return out;
}

function takeSnapshot(state: IdiomState): IdiomSnapshot {
  return {
    cells: cloneCells(state.cells),
    tray: state.tray.map((t) => ({ ...t })),
    moves: state.moves,
  };
}

export function getLevelDef(levelIndex: number): IdiomLevelDef {
  return IDIOM_LEVELS[levelIndex % IDIOM_LEVELS.length];
}

function lockCompletedWords(
  level: IdiomLevelDef,
  cells: Record<string, IdiomCell>
): IdiomWord[] {
  const newlyCompleted: IdiomWord[] = [];

  for (const word of level.words) {
    const coords = wordCoords(word);
    const allCorrect = coords.every(([r, c]) => {
      const cell = cells[cellKey(r, c)];
      return cell && cell.value === cell.char;
    });
    if (!allCorrect) continue;

    const wasAllLocked = coords.every(([r, c]) => cells[cellKey(r, c)].locked);
    coords.forEach(([r, c]) => {
      cells[cellKey(r, c)].locked = true;
    });
    if (!wasAllLocked) {
      newlyCompleted.push(word);
    }
  }
  return newlyCompleted;
}

function isLevelWon(cells: Record<string, IdiomCell>): boolean {
  return Object.values(cells).every((c) => c.value === c.char);
}

export function placeCharFromTray(
  state: IdiomState,
  targetKey: string,
  trayUid: string
): { state: IdiomState; newlyCompleted: IdiomWord[] } | null {
  const targetCell = state.cells[targetKey];
  if (!targetCell || targetCell.locked) return null;

  const trayItem = state.tray.find((t) => t.uid === trayUid);
  if (!trayItem || trayItem.usedAt !== null) return null;

  const snapshot = takeSnapshot(state);
  const cells = cloneCells(state.cells);
  const tray = state.tray.map((t) => ({ ...t }));

  // If target cell already had an unlocked char, return it to tray
  if (cells[targetKey].value) {
    const prevUsed = tray.find((t) => t.usedAt === targetKey);
    if (prevUsed) prevUsed.usedAt = null;
  }

  cells[targetKey].value = trayItem.char;
  const itemCopy = tray.find((t) => t.uid === trayUid)!;
  itemCopy.usedAt = targetKey;

  const level = getLevelDef(state.levelIndex);
  const newlyCompleted = lockCompletedWords(level, cells);
  const won = isLevelWon(cells);
  const completedLevels =
    won && !state.completedLevels.includes(state.levelIndex)
      ? [...state.completedLevels, state.levelIndex]
      : [...state.completedLevels];

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    newlyCompleted,
    state: {
      ...state,
      cells,
      tray,
      moves: state.moves + 1,
      won,
      completedLevels,
      history: nextHistory,
    },
  };
}

export function clearUnlockedCell(
  state: IdiomState,
  targetKey: string
): IdiomState | null {
  const cell = state.cells[targetKey];
  if (!cell || cell.locked || !cell.value) return null;

  const snapshot = takeSnapshot(state);
  const cells = cloneCells(state.cells);
  const tray = state.tray.map((t) => ({ ...t }));

  cells[targetKey].value = '';
  const prevUsed = tray.find((t) => t.usedAt === targetKey);
  if (prevUsed) prevUsed.usedAt = null;

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    ...state,
    cells,
    tray,
    moves: state.moves + 1,
    history: nextHistory,
  };
}

export function applyIdiomHint(
  state: IdiomState,
  preferredKey: string | null
): { state: IdiomState; targetKey: string; newlyCompleted: IdiomWord[] } | null {
  const level = getLevelDef(state.levelIndex);

  let targetKey: string | null = null;
  if (
    preferredKey &&
    state.cells[preferredKey] &&
    !state.cells[preferredKey].locked &&
    state.cells[preferredKey].value !== state.cells[preferredKey].char
  ) {
    targetKey = preferredKey;
  } else {
    for (const [k, cell] of Object.entries(state.cells)) {
      if (!cell.locked && cell.value !== cell.char) {
        targetKey = k;
        break;
      }
    }
  }
  if (!targetKey) return null;

  const neededChar = state.cells[targetKey].char;
  const snapshot = takeSnapshot(state);
  const cells = cloneCells(state.cells);
  const tray = state.tray.map((t) => ({ ...t }));

  // Clear existing wrong char at targetKey
  if (cells[targetKey].value) {
    const existing = tray.find((t) => t.usedAt === targetKey);
    if (existing) existing.usedAt = null;
  }

  // Find unused tray char matching neededChar, or reclaim from a misplaced cell
  let match = tray.find((t) => t.usedAt === null && t.char === neededChar);
  if (!match) {
    match = tray.find(
      (t) =>
        t.usedAt !== null &&
        t.char === neededChar &&
        cells[t.usedAt] &&
        !cells[t.usedAt].locked &&
        cells[t.usedAt].value !== cells[t.usedAt].char
    );
    if (match && match.usedAt) {
      cells[match.usedAt].value = '';
      match.usedAt = null;
    }
  }

  if (!match) return null;

  cells[targetKey].value = neededChar;
  match.usedAt = targetKey;

  const newlyCompleted = lockCompletedWords(level, cells);
  const won = isLevelWon(cells);
  const completedLevels =
    won && !state.completedLevels.includes(state.levelIndex)
      ? [...state.completedLevels, state.levelIndex]
      : [...state.completedLevels];

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    targetKey,
    newlyCompleted,
    state: {
      ...state,
      cells,
      tray,
      moves: state.moves + 1,
      won,
      completedLevels,
      history: nextHistory,
    },
  };
}

/**
 * Returns the next unlocked empty cell key in the same word as `currentKey`, or any empty cell.
 */
export function findNextBlankKey(
  state: IdiomState,
  currentKey: string
): string | null {
  const level = getLevelDef(state.levelIndex);
  for (const word of level.words) {
    const coords = wordCoords(word).map(([r, c]) => cellKey(r, c));
    if (!coords.includes(currentKey)) continue;
    for (const k of coords) {
      if (!state.cells[k].locked && !state.cells[k].value) return k;
    }
  }
  for (const [k, cell] of Object.entries(state.cells)) {
    if (!cell.locked && !cell.value) return k;
  }
  return null;
}

export function undoIdiom(state: IdiomState): IdiomState | null {
  if (state.history.length === 0) return null;
  const nextHistory = state.history.slice(0, -1);
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    cells: cloneCells(prev.cells),
    tray: prev.tray.map((t) => ({ ...t })),
    moves: prev.moves,
    won: false,
    history: nextHistory,
  };
}

export function saveIdiomState(state: IdiomState): void {
  try {
    const compact: IdiomState = {
      ...state,
      history: state.history.slice(-20),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage errors
  }
}

export function loadIdiomState(): IdiomState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as IdiomState;
    if (!parsed || typeof parsed.levelIndex !== 'number' || !parsed.cells || !Array.isArray(parsed.tray)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedIdiomGame(): boolean {
  const saved = loadIdiomState();
  return saved !== null && !saved.won && saved.moves > 0;
}
