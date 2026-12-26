import { CHAR_INDEX, IDIOM_DICT, IdiomEntry } from './dictionary';
import { IdiomTemplate, SlotDef, pickRandomTemplate } from './templates';
import {
  IdiomCell,
  IdiomDifficulty,
  IdiomSnapshot,
  IdiomState,
  IdiomWord,
  TrayChar,
} from './types';

const STORAGE_KEY_V2 = 'xianwan_idiom_save_v2';
const STORAGE_KEY_V1 = 'xianwan_idiom_save_v1';
const MAX_HISTORY = 80;
const MAX_RECENT = 45;

export function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function wordCoords(word: {
  row: number;
  col: number;
  dir: 'h' | 'v';
}): Array<[number, number]> {
  const coords: Array<[number, number]> = [];
  for (let i = 0; i < 4; i++) {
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

/**
 * Orders template slots by BFS connectivity starting from the first slot with highest degree.
 */
function orderSlots(slots: SlotDef[]): number[] {
  const n = slots.length;
  const cellToSlots = new Map<string, number[]>();
  slots.forEach((s, idx) => {
    for (const [r, c] of wordCoords(s)) {
      const k = cellKey(r, c);
      const list = cellToSlots.get(k) ?? [];
      list.push(idx);
      cellToSlots.set(k, list);
    }
  });

  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const list of cellToSlots.values()) {
    if (list.length > 1) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          if (!adj[list[i]].includes(list[j])) adj[list[i]].push(list[j]);
          if (!adj[list[j]].includes(list[i])) adj[list[j]].push(list[i]);
        }
      }
    }
  }

  let start = 0;
  for (let i = 1; i < n; i++) {
    if (adj[i].length > adj[start].length) start = i;
  }

  const order: number[] = [];
  const visited = new Set<number>([start]);
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    order.push(cur);
    for (const nb of adj[cur]) {
      if (!visited.has(nb)) {
        visited.add(nb);
        queue.push(nb);
      }
    }
  }
  for (let i = 0; i < n; i++) {
    if (!visited.has(i)) order.push(i);
  }
  return order;
}

/**
 * Fast backtracking solver to fill any template with unique idioms from IDIOM_DICT.
 */
function fillTemplate(
  template: IdiomTemplate,
  recentSet: Set<string>
): IdiomWord[] | null {
  const order = orderSlots(template.slots);
  const chosen: Array<IdiomEntry | null> = Array(template.slots.length).fill(null);
  const grid = new Map<string, { ch: string; refs: number }>();
  const usedTexts = new Set<string>();
  let steps = 0;
  const MAX_STEPS = 400;

  function placeGrid(slot: SlotDef, text: string) {
    const coords = wordCoords(slot);
    coords.forEach(([r, c], i) => {
      const k = cellKey(r, c);
      const cur = grid.get(k);
      if (cur) cur.refs++;
      else grid.set(k, { ch: text[i], refs: 1 });
    });
  }

  function removeGrid(slot: SlotDef) {
    const coords = wordCoords(slot);
    coords.forEach(([r, c]) => {
      const k = cellKey(r, c);
      const cur = grid.get(k);
      if (!cur) return;
      if (cur.refs <= 1) grid.delete(k);
      else cur.refs--;
    });
  }

  function dfs(depth: number): boolean {
    if (depth === order.length) return true;
    if (++steps > MAX_STEPS) return false;

    const slotIdx = order[depth];
    const slot = template.slots[slotIdx];
    const coords = wordCoords(slot);

    // Collect fixed character constraints on this slot
    const constraints: Array<{ pos: number; ch: string }> = [];
    coords.forEach(([r, c], pos) => {
      const existing = grid.get(cellKey(r, c));
      if (existing) constraints.push({ pos, ch: existing.ch });
    });

    let candidates: IdiomEntry[];
    if (constraints.length === 0) {
      // Pick fresh seed pool
      const fresh = IDIOM_DICT.filter((d) => !recentSet.has(d.text));
      const pool = fresh.length >= 20 ? fresh : IDIOM_DICT;
      candidates = shuffle([...pool]).slice(0, 24);
    } else {
      const first = constraints[0];
      const postings = CHAR_INDEX.get(first.ch) ?? [];
      const matching: IdiomEntry[] = [];
      for (const p of postings) {
        if (p.pos !== first.pos) continue;
        const entry = IDIOM_DICT[p.idx];
        if (usedTexts.has(entry.text)) continue;
        let ok = true;
        for (let ci = 1; ci < constraints.length; ci++) {
          if (entry.text[constraints[ci].pos] !== constraints[ci].ch) {
            ok = false;
            break;
          }
        }
        if (ok) matching.push(entry);
      }
      // Prefer idioms not recently seen, shuffle within each group
      const fresh = shuffle(matching.filter((e) => !recentSet.has(e.text)));
      const stale = shuffle(matching.filter((e) => recentSet.has(e.text)));
      candidates = [...fresh, ...stale].slice(0, 18);
    }

    for (const entry of candidates) {
      chosen[slotIdx] = entry;
      usedTexts.add(entry.text);
      placeGrid(slot, entry.text);

      if (dfs(depth + 1)) return true;

      removeGrid(slot);
      usedTexts.delete(entry.text);
      chosen[slotIdx] = null;
    }
    return false;
  }

  // Try a couple random seeds
  for (let attempt = 0; attempt < 3; attempt++) {
    steps = 0;
    if (dfs(0)) {
      return template.slots.map((slot, idx) => ({
        text: chosen[idx]!.text,
        row: slot.row,
        col: slot.col,
        dir: slot.dir,
        meaning: chosen[idx]!.meaning,
      }));
    }
  }
  return null;
}

/**
 * Guaranteed constructive fallback generator if a specific template fails to fill quickly.
 */
function generateFallbackLayout(
  wordCount: number,
  recentSet: Set<string>
): { rows: number; cols: number; words: IdiomWord[] } {
  const MAX_DIM = 8;
  const freshPool = shuffle(IDIOM_DICT.filter((e) => !recentSet.has(e.text)));
  const seeds = freshPool.length >= 10 ? freshPool : shuffle([...IDIOM_DICT]);

  for (let si = 0; si < Math.min(25, seeds.length); si++) {
    const seed = seeds[si];
    const placed: IdiomWord[] = [
      { text: seed.text, row: 1, col: 1, dir: 'h', meaning: seed.meaning },
    ];
    const used = new Set([seed.text]);

    for (let step = 1; step < wordCount; step++) {
      const cellMap = new Map<string, string>();
      for (const pw of placed) {
        wordCoords(pw).forEach(([r, c], i) => {
          cellMap.set(cellKey(r, c), pw.text[i]);
        });
      }

      const cands: IdiomWord[] = [];
      for (const pw of placed) {
        const nextDir: 'h' | 'v' = pw.dir === 'h' ? 'v' : 'h';
        wordCoords(pw).forEach(([ir, ic], i) => {
          const postings = CHAR_INDEX.get(pw.text[i]) ?? [];
          for (const p of postings) {
            const entry = IDIOM_DICT[p.idx];
            if (used.has(entry.text)) continue;
            const row = nextDir === 'h' ? ir : ir - p.pos;
            const col = nextDir === 'h' ? ic - p.pos : ic;
            const endR = nextDir === 'h' ? row : row + 3;
            const endC = nextDir === 'h' ? col + 3 : col;
            if (row < 0 || col < 0 || endR >= MAX_DIM || endC >= MAX_DIM) continue;

            // Validate intersection & zero unintended orthogonal adjacency
            let ok = true;
            let hits = 0;
            const coords = wordCoords({ row, col, dir: nextDir });
            for (let ci = 0; ci < 4; ci++) {
              const [r, c] = coords[ci];
              const ex = cellMap.get(cellKey(r, c));
              if (ex) {
                if (ex !== entry.text[ci]) {
                  ok = false;
                  break;
                }
                hits++;
              } else {
                const perps =
                  nextDir === 'h'
                    ? [cellKey(r - 1, c), cellKey(r + 1, c)]
                    : [cellKey(r, c - 1), cellKey(r, c + 1)];
                if (perps.some((pk) => cellMap.has(pk))) {
                  ok = false;
                  break;
                }
              }
            }
            const beforeK = nextDir === 'h' ? cellKey(row, col - 1) : cellKey(row - 1, col);
            const afterK = nextDir === 'h' ? cellKey(row, col + 4) : cellKey(row + 4, col);
            if (!ok || hits === 0 || hits >= 3 || cellMap.has(beforeK) || cellMap.has(afterK)) {
              continue;
            }
            cands.push({ text: entry.text, row, col, dir: nextDir, meaning: entry.meaning });
          }
        });
      }

      if (cands.length === 0) break;
      const freshCands = cands.filter((w) => !recentSet.has(w.text));
      const pool = freshCands.length > 0 ? freshCands : cands;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      placed.push(pick);
      used.add(pick.text);
    }

    if (placed.length === wordCount) {
      let minR = Infinity, minC = Infinity, maxR = -Infinity, maxC = -Infinity;
      for (const w of placed) {
        for (const [r, c] of wordCoords(w)) {
          if (r < minR) minR = r;
          if (c < minC) minC = c;
          if (r > maxR) maxR = r;
          if (c > maxC) maxC = c;
        }
      }
      const h = maxR - minR + 1;
      const w = maxC - minC + 1;
      const rows = Math.min(MAX_DIM, h + (h <= 5 ? 2 : 0));
      const cols = Math.min(MAX_DIM, w + (w <= 5 ? 2 : 0));
      const shiftR = -minR + Math.floor((rows - h) / 2);
      const shiftC = -minC + Math.floor((cols - w) / 2);
      return {
        rows,
        cols,
        words: placed.map((wd) => ({
          ...wd,
          row: wd.row + shiftR,
          col: wd.col + shiftC,
        })),
      };
    }
  }

  // Absolute final safety net (simple 3-word known good)
  return {
    rows: 6,
    cols: 6,
    words: [
      { text: '春暖花开', row: 1, col: 1, dir: 'h', meaning: '春天气候温暖，百花盛开' },
      { text: '花好月圆', row: 1, col: 3, dir: 'v', meaning: '形容美好圆满的生活' },
      { text: '日新月异', row: 3, col: 1, dir: 'h', meaning: '每天都在更新变化，越来越好' },
    ],
  };
}

function pickGivens(words: IdiomWord[]): Array<[number, number]> {
  const cellToWords = new Map<string, { r: number; c: number; words: number[] }>();
  words.forEach((w, wIdx) => {
    wordCoords(w).forEach(([r, c]) => {
      const k = cellKey(r, c);
      let info = cellToWords.get(k);
      if (!info) {
        info = { r, c, words: [] };
        cellToWords.set(k, info);
      }
      info.words.push(wIdx);
    });
  });

  const totalCells = cellToWords.size;
  let targetGivens = Math.round(totalCells * 0.36);
  targetGivens = Math.max(
    words.length,
    Math.min(targetGivens, totalCells - Math.min(14, Math.max(7, totalCells - words.length)))
  );

  const givenPerWord = Array(words.length).fill(0);
  const chosen: Array<[number, number]> = [];
  const chosenSet = new Set<string>();

  // Guarantee at least 1 given per word
  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    if (givenPerWord[wIdx] >= 1) continue;
    const slots = wordCoords(words[wIdx])
      .map(([r, c]) => ({ r, c, k: cellKey(r, c), deg: cellToWords.get(cellKey(r, c))!.words.length }))
      .filter((s) => !chosenSet.has(s.k))
      .filter((s) => cellToWords.get(s.k)!.words.every((wi) => givenPerWord[wi] < 2));
    slots.sort((a, b) => a.deg - b.deg || Math.random() - 0.5);
    if (slots.length > 0) {
      const pick = slots[0];
      chosen.push([pick.r, pick.c]);
      chosenSet.add(pick.k);
      for (const wi of cellToWords.get(pick.k)!.words) givenPerWord[wi]++;
    }
  }

  // Add additional givens preferring intersections (max 2 per word)
  const remaining = shuffle(
    Array.from(cellToWords.values()).filter((info) => !chosenSet.has(cellKey(info.r, info.c)))
  ).sort((a, b) => b.words.length - a.words.length);

  for (const info of remaining) {
    if (chosen.length >= targetGivens) break;
    if (info.words.some((wi) => givenPerWord[wi] >= 2)) continue;
    const k = cellKey(info.r, info.c);
    chosen.push([info.r, info.c]);
    chosenSet.add(k);
    for (const wi of info.words) givenPerWord[wi]++;
  }

  return chosen;
}

function buildCellsAndTray(
  words: IdiomWord[],
  givens: Array<[number, number]>,
  seedTag: string
): { cells: Record<string, IdiomCell>; tray: TrayChar[] } {
  const givenSet = new Set(givens.map(([r, c]) => cellKey(r, c)));
  const cells: Record<string, IdiomCell> = {};

  for (const w of words) {
    wordCoords(w).forEach(([r, c], i) => {
      const k = cellKey(r, c);
      const isGiven = givenSet.has(k);
      cells[k] = {
        char: w.text[i],
        given: isGiven,
        value: isGiven ? w.text[i] : '',
        locked: isGiven,
      };
    });
  }

  const chars = Object.values(cells)
    .filter((c) => !c.given)
    .map((c) => c.char);

  const tray: TrayChar[] = shuffle(chars).map((char, idx) => ({
    uid: `id-${seedTag}-${idx}-${char}`,
    char,
    usedAt: null,
  }));

  return { cells, tray };
}

export function createEndlessIdiomLevel(
  difficulty: IdiomDifficulty = 'all',
  options?: {
    level?: number;
    excludeShapeId?: string;
    solvedCount?: number;
    learnedIdioms?: string[];
    recentIdioms?: string[];
  }
): IdiomState {
  const level = options?.level ?? 1;
  const recentList = options?.recentIdioms ?? [];
  const recentSet = new Set(recentList);

  const template = pickRandomTemplate(difficulty, options?.excludeShapeId);
  let words = fillTemplate(template, recentSet);
  let rows = template.rows;
  let cols = template.cols;
  let shapeId = template.id;
  let shapeName = template.name;

  if (!words) {
    const fb = generateFallbackLayout(template.slots.length, recentSet);
    words = fb.words;
    rows = fb.rows;
    cols = fb.cols;
    shapeId = `${template.id}_fb`;
    shapeName = template.name;
  }

  const givens = pickGivens(words);
  const { cells, tray } = buildCellsAndTray(words, givens, `${level}-${Date.now()}`);

  const nextRecent = [...recentList, ...words.map((w) => w.text)].slice(-MAX_RECENT);

  return {
    level,
    difficulty,
    shapeId,
    shapeName,
    rows,
    cols,
    words,
    givens,
    solvedCount: options?.solvedCount ?? 0,
    learnedIdioms: options?.learnedIdioms ?? [],
    recentIdioms: nextRecent,
    cells,
    tray,
    moves: 0,
    won: false,
    history: [],
  };
}

export function retryIdiomLevel(state: IdiomState): IdiomState {
  const { cells, tray } = buildCellsAndTray(
    state.words,
    state.givens,
    `retry-${state.level}-${Date.now()}`
  );
  return {
    ...state,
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

function lockCompletedWords(
  words: IdiomWord[],
  cells: Record<string, IdiomCell>
): IdiomWord[] {
  const newlyCompleted: IdiomWord[] = [];

  for (const word of words) {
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

function mergeLearned(existing: string[], completed: IdiomWord[]): string[] {
  const set = new Set(existing);
  for (const w of completed) set.add(w.text);
  return Array.from(set);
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

  if (cells[targetKey].value) {
    const prevUsed = tray.find((t) => t.usedAt === targetKey);
    if (prevUsed) prevUsed.usedAt = null;
  }

  cells[targetKey].value = trayItem.char;
  tray.find((t) => t.uid === trayUid)!.usedAt = targetKey;

  const newlyCompleted = lockCompletedWords(state.words, cells);
  const wasWon = state.won;
  const won = isLevelWon(cells);
  const solvedCount = won && !wasWon ? state.solvedCount + 1 : state.solvedCount;
  const learnedIdioms = mergeLearned(state.learnedIdioms, newlyCompleted);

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
      solvedCount,
      learnedIdioms,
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

  if (cells[targetKey].value) {
    const existing = tray.find((t) => t.usedAt === targetKey);
    if (existing) existing.usedAt = null;
  }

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

  const newlyCompleted = lockCompletedWords(state.words, cells);
  const wasWon = state.won;
  const won = isLevelWon(cells);
  const solvedCount = won && !wasWon ? state.solvedCount + 1 : state.solvedCount;
  const learnedIdioms = mergeLearned(state.learnedIdioms, newlyCompleted);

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
      solvedCount,
      learnedIdioms,
      history: nextHistory,
    },
  };
}

export function findNextBlankKey(
  state: IdiomState,
  currentKey: string
): string | null {
  for (const word of state.words) {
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
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(compact));
  } catch {
    // ignore storage errors
  }
}

export function loadIdiomState(): IdiomState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_V2);
    if (raw) {
      const parsed = JSON.parse(raw) as IdiomState;
      if (
        parsed &&
        typeof parsed.level === 'number' &&
        Array.isArray(parsed.words) &&
        parsed.cells &&
        Array.isArray(parsed.tray)
      ) {
        return parsed;
      }
    }

    // Gentle migration from v1 save: keep completed count
    const rawV1 = localStorage.getItem(STORAGE_KEY_V1);
    if (rawV1) {
      const v1 = JSON.parse(rawV1) as { completedLevels?: number[] };
      const solved = Array.isArray(v1?.completedLevels) ? v1.completedLevels.length : 0;
      return createEndlessIdiomLevel('all', {
        level: solved + 1,
        solvedCount: solved,
      });
    }
    return null;
  } catch {
    return null;
  }
}

export function hasSavedIdiomGame(): boolean {
  const saved = loadIdiomState();
  return saved !== null && !saved.won && saved.moves > 0;
}
