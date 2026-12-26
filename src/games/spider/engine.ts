import { Card, Difficulty, GameSnapshot, HintResult, SpiderState, Suit } from './types';

const STORAGE_KEY = 'xianwan_spider_save_v1';
const MAX_HISTORY = 150;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createDeck(difficulty: Difficulty): Card[] {
  let suits: Suit[];
  if (difficulty === 1) {
    suits = Array(8).fill('spades');
  } else if (difficulty === 2) {
    suits = [
      'spades',
      'spades',
      'spades',
      'spades',
      'hearts',
      'hearts',
      'hearts',
      'hearts',
    ];
  } else {
    suits = [
      'spades',
      'spades',
      'hearts',
      'hearts',
      'clubs',
      'clubs',
      'diamonds',
      'diamonds',
    ];
  }

  const cards: Card[] = [];
  let uid = 0;
  for (const suit of suits) {
    for (let rank = 1; rank <= 13; rank++) {
      cards.push({
        id: `c-${uid++}-${suit[0]}${rank}`,
        suit,
        rank,
        faceUp: false,
      });
    }
  }

  return shuffle(cards);
}

export function createNewGame(difficulty: Difficulty = 1): SpiderState {
  const deck = createDeck(difficulty);
  const columns: Card[][] = Array.from({ length: 10 }, () => []);

  let cursor = 0;
  for (let col = 0; col < 10; col++) {
    const count = col < 4 ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const card = { ...deck[cursor++], faceUp: i === count - 1 };
      columns[col].push(card);
    }
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));

  return {
    difficulty,
    columns,
    stock,
    completedSuits: [],
    moves: 0,
    score: 500,
    history: [],
    elapsedSeconds: 0,
    won: false,
  };
}

function cloneColumns(columns: Card[][]): Card[][] {
  return columns.map((col) => col.map((c) => ({ ...c })));
}

function takeSnapshot(state: SpiderState): GameSnapshot {
  return {
    columns: cloneColumns(state.columns),
    stock: state.stock.map((c) => ({ ...c })),
    completedSuits: [...state.completedSuits],
    moves: state.moves,
    score: state.score,
  };
}

/**
 * Checks whether cards[cardIndex..end] form a valid face-up descending same-suit run.
 */
export function isMovableRun(column: Card[], cardIndex: number): boolean {
  if (cardIndex < 0 || cardIndex >= column.length) return false;
  if (!column[cardIndex].faceUp) return false;

  for (let i = cardIndex; i < column.length - 1; i++) {
    const curr = column[i];
    const next = column[i + 1];
    if (!next.faceUp) return false;
    if (curr.suit !== next.suit) return false;
    if (curr.rank !== next.rank + 1) return false;
  }
  return true;
}

/**
 * Checks whether a moving run (headed by movingHeadCard) can be placed onto targetColumn.
 */
export function canDropOnColumn(movingHeadCard: Card, targetColumn: Card[]): boolean {
  if (targetColumn.length === 0) return true;
  const top = targetColumn[targetColumn.length - 1];
  return top.faceUp && top.rank === movingHeadCard.rank + 1;
}

/**
 * Checks if a column ends with a complete K..A same-suit face-up run and removes it.
 */
function checkAndCollectCompleted(column: Card[]): Suit | null {
  if (column.length < 13) return null;
  const start = column.length - 13;
  const first = column[start];
  if (!first.faceUp || first.rank !== 13) return null;

  for (let i = 0; i < 13; i++) {
    const c = column[start + i];
    if (!c.faceUp || c.suit !== first.suit || c.rank !== 13 - i) {
      return null;
    }
  }

  column.splice(start, 13);
  if (column.length > 0 && !column[column.length - 1].faceUp) {
    column[column.length - 1].faceUp = true;
  }
  return first.suit;
}

export interface MoveResult {
  state: SpiderState;
  completedCount: number;
}

export function executeMove(
  state: SpiderState,
  fromCol: number,
  cardIndex: number,
  toCol: number
): MoveResult | null {
  if (fromCol === toCol) return null;
  const src = state.columns[fromCol];
  const dst = state.columns[toCol];
  if (!src || !dst) return null;
  if (!isMovableRun(src, cardIndex)) return null;
  if (!canDropOnColumn(src[cardIndex], dst)) return null;

  const snapshot = takeSnapshot(state);
  const nextColumns = cloneColumns(state.columns);
  const moving = nextColumns[fromCol].splice(cardIndex);
  nextColumns[toCol].push(...moving);

  // Flip newly exposed card in source column
  const srcColAfter = nextColumns[fromCol];
  if (srcColAfter.length > 0 && !srcColAfter[srcColAfter.length - 1].faceUp) {
    srcColAfter[srcColAfter.length - 1].faceUp = true;
  }

  const nextCompleted = [...state.completedSuits];
  let completedCount = 0;
  const completedSuit = checkAndCollectCompleted(nextColumns[toCol]);
  if (completedSuit) {
    nextCompleted.push(completedSuit);
    completedCount = 1;
  }

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) {
    nextHistory.shift();
  }

  const nextScore = Math.max(0, state.score - 1) + completedCount * 100;
  const won = nextCompleted.length >= 8;

  return {
    completedCount,
    state: {
      ...state,
      columns: nextColumns,
      completedSuits: nextCompleted,
      moves: state.moves + 1,
      score: nextScore,
      history: nextHistory,
      won,
    },
  };
}

export type DealResult =
  | { ok: true; state: SpiderState; completedCount: number }
  | { ok: false; reason: 'NO_STOCK' | 'EMPTY_COLUMN'; emptyCols?: number[] };

export function dealFromStock(state: SpiderState): DealResult {
  if (state.stock.length < 10) {
    return { ok: false, reason: 'NO_STOCK' };
  }

  const emptyCols = state.columns
    .map((col, idx) => (col.length === 0 ? idx : -1))
    .filter((idx) => idx !== -1);

  if (emptyCols.length > 0) {
    return { ok: false, reason: 'EMPTY_COLUMN', emptyCols };
  }

  const snapshot = takeSnapshot(state);
  const nextColumns = cloneColumns(state.columns);
  const nextStock = state.stock.map((c) => ({ ...c }));
  const dealt = nextStock.splice(nextStock.length - 10, 10);

  for (let col = 0; col < 10; col++) {
    nextColumns[col].push({ ...dealt[col], faceUp: true });
  }

  const nextCompleted = [...state.completedSuits];
  let completedCount = 0;
  for (let col = 0; col < 10; col++) {
    const suit = checkAndCollectCompleted(nextColumns[col]);
    if (suit) {
      nextCompleted.push(suit);
      completedCount++;
    }
  }

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) {
    nextHistory.shift();
  }

  const won = nextCompleted.length >= 8;

  return {
    ok: true,
    completedCount,
    state: {
      ...state,
      columns: nextColumns,
      stock: nextStock,
      completedSuits: nextCompleted,
      moves: state.moves + 1,
      score: state.score + completedCount * 100,
      history: nextHistory,
      won,
    },
  };
}

export function undoMove(state: SpiderState): SpiderState | null {
  if (state.history.length === 0) return null;
  const nextHistory = state.history.slice(0, -1);
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    columns: cloneColumns(prev.columns),
    stock: prev.stock.map((c) => ({ ...c })),
    completedSuits: [...prev.completedSuits],
    moves: prev.moves,
    score: prev.score,
    history: nextHistory,
    won: false,
  };
}

/**
 * Counts how many consecutive same-suit descending cards end at the bottom of `col`.
 */
function sameSuitTailLength(col: Card[]): number {
  if (col.length === 0) return 0;
  let len = 1;
  for (let i = col.length - 1; i > 0; i--) {
    const lower = col[i];
    const upper = col[i - 1];
    if (upper.faceUp && upper.suit === lower.suit && upper.rank === lower.rank + 1) {
      len++;
    } else {
      break;
    }
  }
  return len;
}

/**
 * Finds the best destination column for a given movable run (for quick tap / double-tap).
 */
export function findBestDestination(
  columns: Card[][],
  fromCol: number,
  cardIndex: number
): number | null {
  const src = columns[fromCol];
  if (!isMovableRun(src, cardIndex)) return null;
  const head = src[cardIndex];

  let bestCol: number | null = null;
  let bestScore = -1;

  for (let toCol = 0; toCol < 10; toCol++) {
    if (toCol === fromCol) continue;
    const dst = columns[toCol];
    if (!canDropOnColumn(head, dst)) continue;

    let score = 0;
    if (dst.length === 0) {
      // Avoid pointless move of an entire column to an empty column
      score = cardIndex === 0 ? 1 : 20;
    } else {
      const top = dst[dst.length - 1];
      if (top.suit === head.suit) {
        score = 100 + sameSuitTailLength(dst) * 5;
      } else {
        score = 50;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestCol = toCol;
    }
  }

  return bestCol;
}

/**
 * Finds a genuinely helpful next move for the Hint button.
 */
export function findHint(state: SpiderState): HintResult {
  const { columns, stock } = state;

  let bestMove: { fromCol: number; cardIndex: number; toCol: number; score: number } | null =
    null;

  for (let fromCol = 0; fromCol < 10; fromCol++) {
    const src = columns[fromCol];
    if (src.length === 0) continue;

    // Find the start of the topmost movable same-suit run at the bottom of this column
    let runStart = src.length - 1;
    while (runStart > 0 && isMovableRun(src, runStart - 1)) {
      runStart--;
    }

    const head = src[runStart];
    const parentCard = runStart > 0 ? src[runStart - 1] : null;
    const exposesFaceDown = parentCard !== null && !parentCard.faceUp;
    const emptiesColumn = runStart === 0;
    const currentlyOnSameRankPlusOne =
      parentCard !== null && parentCard.faceUp && parentCard.rank === head.rank + 1;
    const currentlyOnSameSuit =
      currentlyOnSameRankPlusOne && parentCard !== null && parentCard.suit === head.suit;

    for (let toCol = 0; toCol < 10; toCol++) {
      if (toCol === fromCol) continue;
      const dst = columns[toCol];
      if (!canDropOnColumn(head, dst)) continue;

      let score = 0;

      if (dst.length === 0) {
        // Moving to an empty column is only useful if it uncovers something
        if (emptiesColumn) continue;
        score = exposesFaceDown ? 48 : 26;
      } else {
        const dstTop = dst[dst.length - 1];
        const isSameSuitTarget = dstTop.suit === head.suit;

        if (isSameSuitTarget) {
          // Don't suggest moving from one same-suit parent to another unless it grows the chain or uncovers a card
          if (currentlyOnSameSuit && !exposesFaceDown) continue;
          score = 110 + sameSuitTailLength(dst) * 6;
          if (exposesFaceDown) score += 30;
          if (emptiesColumn) score += 25;
        } else {
          // Different suit target
          if (currentlyOnSameSuit) continue;
          if (currentlyOnSameRankPlusOne && !exposesFaceDown && !emptiesColumn) continue;
          if (exposesFaceDown) {
            score = 60;
          } else if (emptiesColumn) {
            score = 42;
          } else {
            score = 18;
          }
        }
      }

      if (score > 0 && (!bestMove || score > bestMove.score)) {
        bestMove = { fromCol, cardIndex: runStart, toCol, score };
      }
    }
  }

  if (bestMove) {
    return {
      type: 'move',
      fromCol: bestMove.fromCol,
      cardIndex: bestMove.cardIndex,
      toCol: bestMove.toCol,
    };
  }

  if (stock.length >= 10) {
    return { type: 'deal' };
  }

  return { type: 'none' };
}

export function saveSpiderState(state: SpiderState): void {
  try {
    // Store without huge history if needed, keep last 40 steps in localStorage to stay tiny
    const compact: SpiderState = {
      ...state,
      history: state.history.slice(-40),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore quota errors
  }
}

export function loadSpiderState(): SpiderState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SpiderState;
    if (
      !parsed ||
      !Array.isArray(parsed.columns) ||
      parsed.columns.length !== 10 ||
      !Array.isArray(parsed.stock)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedSpiderGame(): boolean {
  const saved = loadSpiderState();
  return saved !== null && !saved.won && saved.moves > 0;
}

export function clearSpiderSave(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
