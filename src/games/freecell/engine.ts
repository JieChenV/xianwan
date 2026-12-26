import {
  Card,
  FreeCellHint,
  FreeCellSnapshot,
  FreeCellSource,
  FreeCellState,
  FreeCellTarget,
  SUIT_COLOR,
  Suit,
} from './types';

const STORAGE_KEY = 'xianwan_freecell_save_v1';
const MAX_HISTORY = 150;
const SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createNewFreeCellGame(): FreeCellState {
  const deck: Card[] = [];
  let uid = 0;
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({
        id: `fc-${uid++}-${suit[0]}${rank}`,
        suit,
        rank,
        faceUp: true,
      });
    }
  }
  const shuffled = shuffle(deck);
  const cascades: Card[][] = Array.from({ length: 8 }, () => []);
  shuffled.forEach((card, idx) => {
    cascades[idx % 8].push(card);
  });

  return {
    freeCells: [null, null, null, null],
    foundations: [[], [], [], []],
    cascades,
    moves: 0,
    history: [],
    elapsedSeconds: 0,
    won: false,
  };
}

function cloneSnapshot(state: FreeCellState): FreeCellSnapshot {
  return {
    freeCells: state.freeCells.map((c) => (c ? { ...c } : null)),
    foundations: state.foundations.map((f) => f.map((c) => ({ ...c }))),
    cascades: state.cascades.map((col) => col.map((c) => ({ ...c }))),
    moves: state.moves,
  };
}

/**
 * Checks whether cards[startIdx..end] form a valid alternating-color descending run.
 */
export function isAlternatingDescendingRun(cascade: Card[], startIdx: number): boolean {
  if (startIdx < 0 || startIdx >= cascade.length) return false;
  for (let i = startIdx; i < cascade.length - 1; i++) {
    const curr = cascade[i];
    const next = cascade[i + 1];
    if (SUIT_COLOR[curr.suit] === SUIT_COLOR[next.suit]) return false;
    if (curr.rank !== next.rank + 1) return false;
  }
  return true;
}

/**
 * Maximum number of cards that can be supermoved at once.
 */
export function maxMovableCount(
  freeCells: (Card | null)[],
  cascades: Card[][],
  targetCascadeIsEmpty: boolean,
  sourceCascadeIdx?: number
): number {
  const emptyFreeCells = freeCells.filter((c) => c === null).length;
  let emptyCascades = 0;
  for (let i = 0; i < cascades.length; i++) {
    if (cascades[i].length === 0 && i !== sourceCascadeIdx) {
      emptyCascades++;
    }
  }
  if (targetCascadeIsEmpty && emptyCascades > 0) {
    emptyCascades--;
  }
  return (1 + emptyFreeCells) * Math.pow(2, emptyCascades);
}

export function canDropOnCascade(headCard: Card, targetCascade: Card[]): boolean {
  if (targetCascade.length === 0) return true;
  const top = targetCascade[targetCascade.length - 1];
  return (
    SUIT_COLOR[top.suit] !== SUIT_COLOR[headCard.suit] &&
    top.rank === headCard.rank + 1
  );
}

/**
 * Returns the foundation index (0..3) where `card` can be placed, or -1.
 */
export function canMoveToFoundation(card: Card, foundations: Card[][]): number {
  for (let i = 0; i < 4; i++) {
    const f = foundations[i];
    if (f.length > 0 && f[f.length - 1].suit === card.suit) {
      return f[f.length - 1].rank === card.rank - 1 ? i : -1;
    }
  }
  if (card.rank === 1) {
    return foundations.findIndex((f) => f.length === 0);
  }
  return -1;
}

export function isMovableSource(
  state: FreeCellState,
  source: FreeCellSource
): boolean {
  if (source.zone === 'freeCell') {
    return state.freeCells[source.index] !== null;
  }
  const col = state.cascades[source.col];
  if (!col || !isAlternatingDescendingRun(col, source.cardIndex)) return false;
  const count = col.length - source.cardIndex;
  const maxAny = maxMovableCount(state.freeCells, state.cascades, false, source.col);
  return count <= maxAny;
}

export function executeFreeCellMove(
  state: FreeCellState,
  from: FreeCellSource,
  to: FreeCellTarget
): FreeCellState | null {
  const freeCells = state.freeCells.map((c) => (c ? { ...c } : null));
  const foundations = state.foundations.map((f) => f.map((c) => ({ ...c })));
  const cascades = state.cascades.map((col) => col.map((c) => ({ ...c })));

  let moving: Card[] = [];

  if (from.zone === 'freeCell') {
    const card = freeCells[from.index];
    if (!card) return null;
    moving = [card];
  } else {
    const col = cascades[from.col];
    if (!col || !isAlternatingDescendingRun(col, from.cardIndex)) return null;
    moving = col.slice(from.cardIndex);
  }

  const head = moving[0];

  if (to.zone === 'freeCell') {
    if (moving.length !== 1) return null;
    if (freeCells[to.index] !== null) return null;
    if (from.zone === 'freeCell' && from.index === to.index) return null;
  } else if (to.zone === 'foundation') {
    if (moving.length !== 1) return null;
    const validIdx = canMoveToFoundation(head, foundations);
    if (validIdx === -1) return null;
    const targetF = foundations[to.index];
    if (targetF.length === 0) {
      if (head.rank !== 1) return null;
    } else {
      const top = targetF[targetF.length - 1];
      if (top.suit !== head.suit || top.rank !== head.rank - 1) return null;
    }
  } else {
    if (from.zone === 'cascade' && from.col === to.col) return null;
    const targetCol = cascades[to.col];
    if (!canDropOnCascade(head, targetCol)) return null;
    const limit = maxMovableCount(
      freeCells,
      cascades,
      targetCol.length === 0,
      from.zone === 'cascade' ? from.col : undefined
    );
    if (moving.length > limit) return null;
  }

  const snapshot = cloneSnapshot(state);

  // Remove from source
  if (from.zone === 'freeCell') {
    freeCells[from.index] = null;
  } else {
    cascades[from.col].splice(from.cardIndex);
  }

  // Place on target
  if (to.zone === 'freeCell') {
    freeCells[to.index] = head;
  } else if (to.zone === 'foundation') {
    foundations[to.index].push(head);
  } else {
    cascades[to.col].push(...moving);
  }

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  const totalFoundation = foundations.reduce((sum, f) => sum + f.length, 0);

  return {
    ...state,
    freeCells,
    foundations,
    cascades,
    moves: state.moves + 1,
    history: nextHistory,
    won: totalFoundation === 52,
  };
}

function isSafeToAutoCollect(card: Card, foundations: Card[][]): boolean {
  if (card.rank <= 2) return true;
  const oppColor = SUIT_COLOR[card.suit] === 'red' ? 'black' : 'red';
  const oppSuits: Suit[] = oppColor === 'red' ? ['hearts', 'diamonds'] : ['spades', 'clubs'];
  return oppSuits.every((suit) => {
    const f = foundations.find((pile) => pile.length > 0 && pile[pile.length - 1].suit === suit);
    const topRank = f ? f[f.length - 1].rank : 0;
    return topRank >= card.rank - 1;
  });
}

/**
 * Automatically collects cards that are guaranteed safe to send to foundations.
 */
export function autoCollectSafeFoundations(
  state: FreeCellState
): { state: FreeCellState; collected: number } {
  let curr = state;
  let collected = 0;

  while (true) {
    let movedOne = false;

    for (let i = 0; i < 4; i++) {
      const card = curr.freeCells[i];
      if (!card) continue;
      const fIdx = canMoveToFoundation(card, curr.foundations);
      if (fIdx !== -1 && isSafeToAutoCollect(card, curr.foundations)) {
        const freeCells = curr.freeCells.map((c) => (c ? { ...c } : null));
        const foundations = curr.foundations.map((f) => f.map((c) => ({ ...c })));
        freeCells[i] = null;
        foundations[fIdx].push(card);
        const total = foundations.reduce((s, f) => s + f.length, 0);
        curr = {
          ...curr,
          freeCells,
          foundations,
          won: total === 52,
        };
        collected++;
        movedOne = true;
        break;
      }
    }

    if (movedOne) continue;

    for (let col = 0; col < 8; col++) {
      const pile = curr.cascades[col];
      if (pile.length === 0) continue;
      const card = pile[pile.length - 1];
      const fIdx = canMoveToFoundation(card, curr.foundations);
      if (fIdx !== -1 && isSafeToAutoCollect(card, curr.foundations)) {
        const cascades = curr.cascades.map((c) => c.map((x) => ({ ...x })));
        const foundations = curr.foundations.map((f) => f.map((x) => ({ ...x })));
        cascades[col].pop();
        foundations[fIdx].push(card);
        const total = foundations.reduce((s, f) => s + f.length, 0);
        curr = {
          ...curr,
          cascades,
          foundations,
          won: total === 52,
        };
        collected++;
        movedOne = true;
        break;
      }
    }

    if (!movedOne) break;
  }

  return { state: curr, collected };
}

/**
 * Smart destination lookup for single/second-tap auto-move.
 * Priority: Foundation -> non-empty matching cascade -> empty cascade -> empty freeCell.
 */
export function findBestFreeCellMove(
  state: FreeCellState,
  from: FreeCellSource
): FreeCellTarget | null {
  const card =
    from.zone === 'freeCell'
      ? state.freeCells[from.index]
      : state.cascades[from.col]?.[from.cardIndex];
  if (!card) return null;

  const isSingle =
    from.zone === 'freeCell' ||
    from.cardIndex === state.cascades[from.col].length - 1;

  if (isSingle) {
    const fIdx = canMoveToFoundation(card, state.foundations);
    if (fIdx !== -1) return { zone: 'foundation', index: fIdx };
  }

  const movingLen =
    from.zone === 'freeCell'
      ? 1
      : state.cascades[from.col].length - from.cardIndex;

  // Non-empty matching cascade
  for (let col = 0; col < 8; col++) {
    if (from.zone === 'cascade' && from.col === col) continue;
    const dst = state.cascades[col];
    if (dst.length === 0) continue;
    if (!canDropOnCascade(card, dst)) continue;
    const limit = maxMovableCount(
      state.freeCells,
      state.cascades,
      false,
      from.zone === 'cascade' ? from.col : undefined
    );
    if (movingLen <= limit) return { zone: 'cascade', col };
  }

  // Empty cascade (avoid moving whole column to another empty column)
  if (!(from.zone === 'cascade' && from.cardIndex === 0)) {
    for (let col = 0; col < 8; col++) {
      if (state.cascades[col].length !== 0) continue;
      const limit = maxMovableCount(
        state.freeCells,
        state.cascades,
        true,
        from.zone === 'cascade' ? from.col : undefined
      );
      if (movingLen <= limit) return { zone: 'cascade', col };
    }
  }

  // Empty freeCell
  if (isSingle && from.zone !== 'freeCell') {
    const emptyFc = state.freeCells.findIndex((c) => c === null);
    if (emptyFc !== -1) return { zone: 'freeCell', index: emptyFc };
  }

  return null;
}

export function findFreeCellHint(state: FreeCellState): FreeCellHint | null {
  // 1. Foundation moves first
  for (let i = 0; i < 4; i++) {
    const c = state.freeCells[i];
    if (!c) continue;
    const fIdx = canMoveToFoundation(c, state.foundations);
    if (fIdx !== -1) {
      return { from: { zone: 'freeCell', index: i }, to: { zone: 'foundation', index: fIdx } };
    }
  }
  for (let col = 0; col < 8; col++) {
    const pile = state.cascades[col];
    if (pile.length === 0) continue;
    const c = pile[pile.length - 1];
    const fIdx = canMoveToFoundation(c, state.foundations);
    if (fIdx !== -1) {
      return {
        from: { zone: 'cascade', col, cardIndex: pile.length - 1 },
        to: { zone: 'foundation', index: fIdx },
      };
    }
  }

  // 2. Move from free cell back onto a matching cascade
  for (let i = 0; i < 4; i++) {
    const c = state.freeCells[i];
    if (!c) continue;
    for (let col = 0; col < 8; col++) {
      if (state.cascades[col].length > 0 && canDropOnCascade(c, state.cascades[col])) {
        return { from: { zone: 'freeCell', index: i }, to: { zone: 'cascade', col } };
      }
    }
  }

  // 3. Build on non-empty cascade from another cascade
  for (let fromCol = 0; fromCol < 8; fromCol++) {
    const pile = state.cascades[fromCol];
    if (pile.length === 0) continue;
    let startIdx = pile.length - 1;
    while (startIdx > 0 && isAlternatingDescendingRun(pile, startIdx - 1)) {
      startIdx--;
    }
    const head = pile[startIdx];
    const alreadyOnValid =
      startIdx > 0 &&
      SUIT_COLOR[pile[startIdx - 1].suit] !== SUIT_COLOR[head.suit] &&
      pile[startIdx - 1].rank === head.rank + 1;
    if (alreadyOnValid) continue;

    for (let toCol = 0; toCol < 8; toCol++) {
      if (toCol === fromCol) continue;
      const dst = state.cascades[toCol];
      if (dst.length === 0 || !canDropOnCascade(head, dst)) continue;
      const limit = maxMovableCount(state.freeCells, state.cascades, false, fromCol);
      if (pile.length - startIdx <= limit) {
        return {
          from: { zone: 'cascade', col: fromCol, cardIndex: startIdx },
          to: { zone: 'cascade', col: toCol },
        };
      }
    }
  }

  // 4. Move a card to an empty cascade or empty free cell
  const emptyCol = state.cascades.findIndex((c) => c.length === 0);
  if (emptyCol !== -1) {
    const candidate = state.cascades.findIndex((c) => c.length > 1);
    if (candidate !== -1) {
      return {
        from: { zone: 'cascade', col: candidate, cardIndex: state.cascades[candidate].length - 1 },
        to: { zone: 'cascade', col: emptyCol },
      };
    }
  }

  const emptyFc = state.freeCells.findIndex((c) => c === null);
  if (emptyFc !== -1) {
    // Prefer freeing a card covering an Ace or 2
    let bestCol = -1;
    for (let col = 0; col < 8; col++) {
      const pile = state.cascades[col];
      if (pile.length >= 2 && pile[pile.length - 2].rank <= 2) {
        bestCol = col;
        break;
      }
    }
    if (bestCol === -1) {
      bestCol = state.cascades.findIndex((c) => c.length > 1);
    }
    if (bestCol !== -1) {
      return {
        from: { zone: 'cascade', col: bestCol, cardIndex: state.cascades[bestCol].length - 1 },
        to: { zone: 'freeCell', index: emptyFc },
      };
    }
  }

  return null;
}

export function undoFreeCellMove(state: FreeCellState): FreeCellState | null {
  if (state.history.length === 0) return null;
  const nextHistory = state.history.slice(0, -1);
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    freeCells: prev.freeCells.map((c) => (c ? { ...c } : null)),
    foundations: prev.foundations.map((f) => f.map((c) => ({ ...c }))),
    cascades: prev.cascades.map((col) => col.map((c) => ({ ...c }))),
    moves: prev.moves,
    history: nextHistory,
    won: false,
  };
}

export function saveFreeCellState(state: FreeCellState): void {
  try {
    const compact: FreeCellState = {
      ...state,
      history: state.history.slice(-40),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage errors
  }
}

export function loadFreeCellState(): FreeCellState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FreeCellState;
    if (
      !parsed ||
      !Array.isArray(parsed.freeCells) ||
      parsed.freeCells.length !== 4 ||
      !Array.isArray(parsed.foundations) ||
      parsed.foundations.length !== 4 ||
      !Array.isArray(parsed.cascades) ||
      parsed.cascades.length !== 8
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedFreeCellGame(): boolean {
  const saved = loadFreeCellState();
  return saved !== null && !saved.won && saved.moves > 0;
}
