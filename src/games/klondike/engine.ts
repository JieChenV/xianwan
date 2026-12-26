import {
  Card,
  FOUNDATION_SUITS,
  KlondikeDrawMode,
  KlondikeHint,
  KlondikeSnapshot,
  KlondikeSource,
  KlondikeState,
  KlondikeTarget,
  SUIT_COLOR,
} from './types';

const STORAGE_KEY = 'xianwan_klondike_save_v1';
const MAX_HISTORY = 150;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createNewKlondikeGame(
  drawMode: KlondikeDrawMode = 1
): KlondikeState {
  const deck: Card[] = [];
  let uid = 0;
  for (const suit of FOUNDATION_SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({
        id: `kl-${uid++}-${suit[0]}${rank}`,
        suit,
        rank,
        faceUp: false,
      });
    }
  }

  const shuffled = shuffle(deck);
  const tableau: Card[][] = Array.from({ length: 7 }, () => []);
  let cursor = 0;
  for (let col = 0; col < 7; col++) {
    for (let i = 0; i <= col; i++) {
      tableau[col].push({ ...shuffled[cursor++], faceUp: i === col });
    }
  }

  const stock = shuffled.slice(cursor).map((c) => ({ ...c, faceUp: false }));

  return {
    drawMode,
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    moves: 0,
    score: 0,
    history: [],
    elapsedSeconds: 0,
    won: false,
  };
}

function cloneSnapshot(state: KlondikeState): KlondikeSnapshot {
  return {
    stock: state.stock.map((c) => ({ ...c })),
    waste: state.waste.map((c) => ({ ...c })),
    foundations: state.foundations.map((f) => f.map((c) => ({ ...c }))),
    tableau: state.tableau.map((col) => col.map((c) => ({ ...c }))),
    moves: state.moves,
    score: state.score,
  };
}

export function canDropOnTableau(headCard: Card, targetCol: Card[]): boolean {
  if (targetCol.length === 0) {
    return headCard.rank === 13;
  }
  const top = targetCol[targetCol.length - 1];
  return (
    top.faceUp &&
    SUIT_COLOR[top.suit] !== SUIT_COLOR[headCard.suit] &&
    top.rank === headCard.rank + 1
  );
}

export function canDropOnFoundation(
  card: Card,
  foundation: Card[],
  foundationIdx: number
): boolean {
  if (card.suit !== FOUNDATION_SUITS[foundationIdx]) return false;
  if (foundation.length === 0) return card.rank === 1;
  return foundation[foundation.length - 1].rank === card.rank - 1;
}

export function findFoundationIndex(card: Card, foundations: Card[][]): number {
  const idx = FOUNDATION_SUITS.indexOf(card.suit);
  if (idx === -1) return -1;
  return canDropOnFoundation(card, foundations[idx], idx) ? idx : -1;
}

export function drawFromStock(state: KlondikeState): KlondikeState | null {
  if (state.stock.length === 0 && state.waste.length === 0) return null;

  const snapshot = cloneSnapshot(state);
  const stock = state.stock.map((c) => ({ ...c }));
  const waste = state.waste.map((c) => ({ ...c }));

  if (stock.length > 0) {
    const drawCount = Math.min(state.drawMode, stock.length);
    for (let i = 0; i < drawCount; i++) {
      const card = stock.pop()!;
      waste.push({ ...card, faceUp: true });
    }
  } else {
    // Recycle waste back to stock
    while (waste.length > 0) {
      const card = waste.pop()!;
      stock.push({ ...card, faceUp: false });
    }
  }

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  return {
    ...state,
    stock,
    waste,
    moves: state.moves + 1,
    history: nextHistory,
  };
}

export function executeKlondikeMove(
  state: KlondikeState,
  from: KlondikeSource,
  to: KlondikeTarget
): KlondikeState | null {
  const stock = state.stock.map((c) => ({ ...c }));
  const waste = state.waste.map((c) => ({ ...c }));
  const foundations = state.foundations.map((f) => f.map((c) => ({ ...c })));
  const tableau = state.tableau.map((col) => col.map((c) => ({ ...c })));

  let moving: Card[] = [];

  if (from.zone === 'waste') {
    if (waste.length === 0) return null;
    moving = [waste[waste.length - 1]];
  } else if (from.zone === 'foundation') {
    const f = foundations[from.index];
    if (!f || f.length === 0) return null;
    moving = [f[f.length - 1]];
  } else {
    const col = tableau[from.col];
    if (!col || !col[from.cardIndex] || !col[from.cardIndex].faceUp) return null;
    moving = col.slice(from.cardIndex);
  }

  const head = moving[0];

  if (to.zone === 'foundation') {
    if (moving.length !== 1) return null;
    if (from.zone === 'foundation' && from.index === to.index) return null;
    if (!canDropOnFoundation(head, foundations[to.index], to.index)) return null;
  } else {
    if (from.zone === 'tableau' && from.col === to.col) return null;
    if (!canDropOnTableau(head, tableau[to.col])) return null;
  }

  const snapshot = cloneSnapshot(state);
  let scoreDelta = 0;

  if (from.zone === 'waste') {
    waste.pop();
    scoreDelta += to.zone === 'foundation' ? 10 : 5;
  } else if (from.zone === 'foundation') {
    foundations[from.index].pop();
    scoreDelta -= 10;
  } else {
    tableau[from.col].splice(from.cardIndex);
    const srcCol = tableau[from.col];
    if (srcCol.length > 0 && !srcCol[srcCol.length - 1].faceUp) {
      srcCol[srcCol.length - 1].faceUp = true;
      scoreDelta += 5;
    }
    if (to.zone === 'foundation') scoreDelta += 10;
  }

  if (to.zone === 'foundation') {
    foundations[to.index].push(head);
  } else {
    tableau[to.col].push(...moving);
  }

  const nextHistory = [...state.history, snapshot];
  if (nextHistory.length > MAX_HISTORY) nextHistory.shift();

  const totalFoundation = foundations.reduce((s, f) => s + f.length, 0);

  return {
    ...state,
    stock,
    waste,
    foundations,
    tableau,
    moves: state.moves + 1,
    score: Math.max(0, state.score + scoreDelta),
    history: nextHistory,
    won: totalFoundation === 52,
  };
}

export function findBestKlondikeMove(
  state: KlondikeState,
  from: KlondikeSource
): KlondikeTarget | null {
  let card: Card | undefined;
  let isSingle = false;

  if (from.zone === 'waste') {
    card = state.waste[state.waste.length - 1];
    isSingle = true;
  } else if (from.zone === 'foundation') {
    const f = state.foundations[from.index];
    card = f[f.length - 1];
    isSingle = true;
  } else {
    const col = state.tableau[from.col];
    card = col[from.cardIndex];
    isSingle = from.cardIndex === col.length - 1;
  }

  if (!card) return null;

  if (isSingle && from.zone !== 'foundation') {
    const fIdx = findFoundationIndex(card, state.foundations);
    if (fIdx !== -1) return { zone: 'foundation', index: fIdx };
  }

  // Non-empty matching tableau first
  for (let col = 0; col < 7; col++) {
    if (from.zone === 'tableau' && from.col === col) continue;
    const dst = state.tableau[col];
    if (dst.length > 0 && canDropOnTableau(card, dst)) {
      return { zone: 'tableau', col };
    }
  }

  // Empty tableau column for Kings
  if (card.rank === 13 && !(from.zone === 'tableau' && from.cardIndex === 0)) {
    const emptyCol = state.tableau.findIndex((c) => c.length === 0);
    if (emptyCol !== -1) return { zone: 'tableau', col: emptyCol };
  }

  return null;
}

export function canAutoFinish(state: KlondikeState): boolean {
  if (state.won) return false;
  if (state.stock.length > 0 || state.waste.length > 0) return false;
  return state.tableau.every((col) => col.every((c) => c.faceUp));
}

export function stepAutoFinish(state: KlondikeState): KlondikeState | null {
  let bestCol = -1;
  let bestRank = 99;
  let bestFIdx = -1;

  for (let col = 0; col < 7; col++) {
    const pile = state.tableau[col];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    const fIdx = findFoundationIndex(top, state.foundations);
    if (fIdx !== -1 && top.rank < bestRank) {
      bestRank = top.rank;
      bestCol = col;
      bestFIdx = fIdx;
    }
  }

  if (bestCol === -1) return null;
  return executeKlondikeMove(
    state,
    { zone: 'tableau', col: bestCol, cardIndex: state.tableau[bestCol].length - 1 },
    { zone: 'foundation', index: bestFIdx }
  );
}

export function findKlondikeHint(state: KlondikeState): KlondikeHint {
  // 1. Foundation moves from tableau or waste
  for (let col = 0; col < 7; col++) {
    const pile = state.tableau[col];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    const fIdx = findFoundationIndex(top, state.foundations);
    if (fIdx !== -1) {
      return {
        type: 'move',
        from: { zone: 'tableau', col, cardIndex: pile.length - 1 },
        to: { zone: 'foundation', index: fIdx },
      };
    }
  }
  if (state.waste.length > 0) {
    const top = state.waste[state.waste.length - 1];
    const fIdx = findFoundationIndex(top, state.foundations);
    if (fIdx !== -1) {
      return {
        type: 'move',
        from: { zone: 'waste' },
        to: { zone: 'foundation', index: fIdx },
      };
    }
  }

  // 2. Tableau move that exposes a face-down card (or frees a column for a King)
  for (let fromCol = 0; fromCol < 7; fromCol++) {
    const pile = state.tableau[fromCol];
    const firstFaceUp = pile.findIndex((c) => c.faceUp);
    if (firstFaceUp === -1) continue;
    const head = pile[firstFaceUp];
    const exposesHidden = firstFaceUp > 0;

    for (let toCol = 0; toCol < 7; toCol++) {
      if (toCol === fromCol) continue;
      const dst = state.tableau[toCol];
      if (!canDropOnTableau(head, dst)) continue;
      if (dst.length === 0 && firstFaceUp === 0) continue; // pointless King shuffle
      if (exposesHidden || dst.length > 0) {
        return {
          type: 'move',
          from: { zone: 'tableau', col: fromCol, cardIndex: firstFaceUp },
          to: { zone: 'tableau', col: toCol },
        };
      }
    }
  }

  // 3. Waste to tableau
  if (state.waste.length > 0) {
    const top = state.waste[state.waste.length - 1];
    for (let toCol = 0; toCol < 7; toCol++) {
      if (canDropOnTableau(top, state.tableau[toCol])) {
        return {
          type: 'move',
          from: { zone: 'waste' },
          to: { zone: 'tableau', col: toCol },
        };
      }
    }
  }

  // 4. Draw from stock / recycle
  if (state.stock.length > 0 || state.waste.length > 0) {
    return { type: 'draw' };
  }

  return { type: 'none' };
}

export function undoKlondike(state: KlondikeState): KlondikeState | null {
  if (state.history.length === 0) return null;
  const nextHistory = state.history.slice(0, -1);
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    stock: prev.stock.map((c) => ({ ...c })),
    waste: prev.waste.map((c) => ({ ...c })),
    foundations: prev.foundations.map((f) => f.map((c) => ({ ...c }))),
    tableau: prev.tableau.map((col) => col.map((c) => ({ ...c }))),
    moves: prev.moves,
    score: prev.score,
    history: nextHistory,
    won: false,
  };
}

export function saveKlondikeState(state: KlondikeState): void {
  try {
    const compact: KlondikeState = {
      ...state,
      history: state.history.slice(-40),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage errors
  }
}

export function loadKlondikeState(): KlondikeState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as KlondikeState;
    if (
      !parsed ||
      !Array.isArray(parsed.tableau) ||
      parsed.tableau.length !== 7 ||
      !Array.isArray(parsed.foundations) ||
      parsed.foundations.length !== 4
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedKlondikeGame(): boolean {
  const saved = loadKlondikeState();
  return saved !== null && !saved.won && saved.moves > 0;
}
