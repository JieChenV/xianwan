import {
  buildFreshTopRow,
  buildPatternGrid,
  pickRandomPattern,
} from './patterns';
import {
  BUBBLE_COLS,
  BubbleCell,
  BubbleColor,
  BubbleDifficulty,
  BubbleSnapshot,
  BubbleState,
  DIFFICULTY_CONFIG,
  MAX_ROWS,
  ShotOutcome,
} from './types';

export const SAVE_KEY = 'xianwan_bubble_save_v1';
export const BEST_SCORE_KEY = 'xianwan_bubble_best_v1';
const MAX_HISTORY = 30;

// Logical canvas dimensions (scaled crisply with devicePixelRatio)
export const BOARD_W = 440;
export const BOARD_H = 600;
export const BUBBLE_R = BOARD_W / (BUBBLE_COLS * 2); // 20
export const ROW_H = BUBBLE_R * Math.sqrt(3); // ~34.641
export const LAUNCH_X = BOARD_W / 2; // 220
export const LAUNCH_Y = BOARD_H - 54; // 546
export const DANGER_Y = BUBBLE_R + (MAX_ROWS - 1.5) * ROW_H; // between row 10 and row 11

export function isOddRow(r: number, rowParity: 0 | 1): boolean {
  return (r + rowParity) % 2 === 1;
}

export function colsForRow(r: number, rowParity: 0 | 1): number {
  return isOddRow(r, rowParity) ? BUBBLE_COLS - 1 : BUBBLE_COLS;
}

export function cellCenter(
  r: number,
  c: number,
  rowParity: 0 | 1,
  radius = BUBBLE_R
): { x: number; y: number } {
  const rowH = radius * Math.sqrt(3);
  const x = isOddRow(r, rowParity)
    ? radius * 2 + c * radius * 2
    : radius + c * radius * 2;
  const y = radius + r * rowH;
  return { x, y };
}

export function getNeighbors(
  r: number,
  c: number,
  rowParity: 0 | 1
): BubbleCell[] {
  const odd = isOddRow(r, rowParity);
  const dirs = odd
    ? [
        [0, -1],
        [0, 1],
        [-1, 0],
        [-1, 1],
        [1, 0],
        [1, 1],
      ]
    : [
        [0, -1],
        [0, 1],
        [-1, -1],
        [-1, 0],
        [1, -1],
        [1, 0],
      ];
  const out: BubbleCell[] = [];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < colsForRow(nr, rowParity)) {
      out.push({ r: nr, c: nc });
    }
  }
  return out;
}

function cloneGrid(grid: (BubbleColor | null)[][]): (BubbleColor | null)[][] {
  return grid.map((row) => [...row]);
}

function readBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_KEY);
    const num = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(score));
  } catch {
    // ignore storage errors
  }
}

export function getRemainingColors(grid: (BubbleColor | null)[][]): BubbleColor[] {
  const set = new Set<BubbleColor>();
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const val = grid[r][c];
      if (val !== null) set.add(val);
    }
  }
  return Array.from(set);
}

function pickNextBubbleColor(
  grid: (BubbleColor | null)[][],
  fallback: BubbleColor
): BubbleColor {
  const remaining = getRemainingColors(grid);
  if (remaining.length === 0) return fallback;
  return remaining[Math.floor(Math.random() * remaining.length)];
}

export interface AimPathResult {
  points: { x: number; y: number }[];
  endX: number;
  endY: number;
  hitCell: BubbleCell | null;
  snapCell: BubbleCell;
}

/** Clamp launcher angle so shots always travel comfortably upward */
export function clampAimAngle(angle: number): number {
  const minAngle = -Math.PI + 0.16; // ~9 deg above left horizon
  const maxAngle = -0.16; // ~9 deg above right horizon
  return Math.max(minAngle, Math.min(maxAngle, angle));
}

/** Check if a projectile center (x, y) collides with the ceiling or an existing bubble */
export function detectBubbleCollision(
  x: number,
  y: number,
  grid: (BubbleColor | null)[][],
  rowParity: 0 | 1,
  radius = BUBBLE_R
): { hit: boolean; hitCell: BubbleCell | null } {
  if (y <= radius) {
    return { hit: true, hitCell: null };
  }
  const hitDistSq = (radius * 1.82) * (radius * 1.82);
  let closestDistSq = Infinity;
  let hitCell: BubbleCell | null = null;

  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c] === null) continue;
      const center = cellCenter(r, c, rowParity, radius);
      const dx = x - center.x;
      const dy = y - center.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < hitDistSq && distSq < closestDistSq) {
        closestDistSq = distSq;
        hitCell = { r, c };
      }
    }
  }

  return { hit: hitCell !== null, hitCell };
}

/** Finds the best valid empty cell to snap a landed bubble onto */
export function findSnapCell(
  x: number,
  y: number,
  grid: (BubbleColor | null)[][],
  rowParity: 0 | 1,
  radius = BUBBLE_R
): BubbleCell {
  let bestConnected: BubbleCell | null = null;
  let bestConnectedDistSq = Infinity;

  let bestAny: BubbleCell | null = null;
  let bestAnyDistSq = Infinity;

  for (let r = 0; r < MAX_ROWS; r++) {
    const cols = colsForRow(r, rowParity);
    for (let c = 0; c < cols; c++) {
      if (grid[r]?.[c] !== null) continue;
      const center = cellCenter(r, c, rowParity, radius);
      const dx = x - center.x;
      const dy = y - center.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < bestAnyDistSq) {
        bestAnyDistSq = distSq;
        bestAny = { r, c };
      }

      const attached =
        r === 0 ||
        getNeighbors(r, c, rowParity).some(
          (n) => grid[n.r]?.[n.c] !== null && grid[n.r]?.[n.c] !== undefined
        );
      if (attached && distSq < bestConnectedDistSq) {
        bestConnectedDistSq = distSq;
        bestConnected = { r, c };
      }
    }
  }

  return bestConnected ?? bestAny ?? { r: 0, c: 0 };
}

/** Sub-stepped raycast supporting up to 2 side-wall bounces for smooth aim assist */
export function computeAimPath(
  originX: number,
  originY: number,
  rawAngle: number,
  grid: (BubbleColor | null)[][],
  rowParity: 0 | 1,
  boardW = BOARD_W,
  radius = BUBBLE_R
): AimPathResult {
  const angle = clampAimAngle(rawAngle);
  let x = originX;
  let y = originY;
  let vx = Math.cos(angle);
  let vy = Math.sin(angle);
  const step = radius * 0.25;
  const maxSteps = 450;
  let bounces = 0;

  const points: { x: number; y: number }[] = [{ x, y }];
  let hitCell: BubbleCell | null = null;

  for (let i = 0; i < maxSteps; i++) {
    x += vx * step;
    y += vy * step;

    if (x < radius) {
      x = radius + (radius - x);
      vx = -vx;
      points.push({ x: radius, y });
      bounces++;
      if (bounces > 2) break;
    } else if (x > boardW - radius) {
      x = boardW - radius - (x - (boardW - radius));
      vx = -vx;
      points.push({ x: boardW - radius, y });
      bounces++;
      if (bounces > 2) break;
    }

    const hit = detectBubbleCollision(x, y, grid, rowParity, radius);
    if (hit.hit) {
      hitCell = hit.hitCell;
      if (y < radius) y = radius;
      points.push({ x, y });
      break;
    }
  }

  const snapCell = findSnapCell(x, y, grid, rowParity, radius);
  const snapCenter = cellCenter(snapCell.r, snapCell.c, rowParity, radius);

  // Replace last point end coordinates cleanly for ghost ring preview
  return {
    points,
    endX: snapCenter.x,
    endY: snapCenter.y,
    hitCell,
    snapCell,
  };
}

/** BFS to find all connected bubbles sharing the same color as (startR, startC) */
export function findColorCluster(
  grid: (BubbleColor | null)[][],
  rowParity: 0 | 1,
  startR: number,
  startC: number
): BubbleCell[] {
  const target = grid[startR]?.[startC];
  if (target === null || target === undefined) return [];

  const visited = new Set<string>([`${startR},${startC}`]);
  const queue: BubbleCell[] = [{ r: startR, c: startC }];
  const cluster: BubbleCell[] = [];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    cluster.push(cur);
    for (const n of getNeighbors(cur.r, cur.c, rowParity)) {
      const key = `${n.r},${n.c}`;
      if (!visited.has(key) && grid[n.r]?.[n.c] === target) {
        visited.add(key);
        queue.push(n);
      }
    }
  }

  return cluster;
}

/** BFS from row 0 to identify all occupied bubbles that are no longer anchored */
export function findFloatingBubbles(
  grid: (BubbleColor | null)[][],
  rowParity: 0 | 1
): BubbleCell[] {
  const anchored = new Set<string>();
  const queue: BubbleCell[] = [];

  for (let c = 0; c < colsForRow(0, rowParity); c++) {
    if (grid[0]?.[c] !== null && grid[0]?.[c] !== undefined) {
      anchored.add(`0,${c}`);
      queue.push({ r: 0, c });
    }
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const n of getNeighbors(cur.r, cur.c, rowParity)) {
      const key = `${n.r},${n.c}`;
      if (!anchored.has(key) && grid[n.r]?.[n.c] !== null && grid[n.r]?.[n.c] !== undefined) {
        anchored.add(key);
        queue.push(n);
      }
    }
  }

  const floating: BubbleCell[] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== null && !anchored.has(`${r},${c}`)) {
        floating.push({ r, c });
      }
    }
  }
  return floating;
}

function makeSnapshot(state: BubbleState): BubbleSnapshot {
  return {
    grid: cloneGrid(state.grid),
    rowParity: state.rowParity,
    currentColor: state.currentColor,
    nextColor: state.nextColor,
    missesLeft: state.missesLeft,
    score: state.score,
    shots: state.shots,
  };
}

function hasBubbleInDangerZone(grid: (BubbleColor | null)[][]): boolean {
  for (let r = MAX_ROWS - 1; r < grid.length; r++) {
    if (grid[r]?.some((val) => val !== null)) {
      return true;
    }
  }
  return false;
}

function countAllBubbles(grid: (BubbleColor | null)[][]): number {
  let count = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== null) count++;
    }
  }
  return count;
}

export function resolveShotLanding(
  state: BubbleState,
  snapR: number,
  snapC: number
): ShotOutcome {
  const snapshot = makeSnapshot(state);
  const grid = cloneGrid(state.grid);
  let rowParity = state.rowParity;

  // Ensure cell coordinates stay within valid row bounds
  const safeR = Math.max(0, Math.min(MAX_ROWS - 1, snapR));
  const safeC = Math.max(0, Math.min(colsForRow(safeR, rowParity) - 1, snapC));

  grid[safeR][safeC] = state.currentColor;

  const popped: { r: number; c: number; color: BubbleColor }[] = [];
  const dropped: { r: number; c: number; color: BubbleColor }[] = [];
  let score = state.score;
  let missesLeft = state.missesLeft;
  let ceilingDropped = false;

  const cluster = findColorCluster(grid, rowParity, safeR, safeC);
  if (cluster.length >= 3) {
    for (const cell of cluster) {
      const color = grid[cell.r][cell.c];
      if (color !== null) {
        popped.push({ r: cell.r, c: cell.c, color });
        grid[cell.r][cell.c] = null;
      }
    }
    score += popped.length * 10;

    const floating = findFloatingBubbles(grid, rowParity);
    for (const cell of floating) {
      const color = grid[cell.r][cell.c];
      if (color !== null) {
        dropped.push({ r: cell.r, c: cell.c, color });
        grid[cell.r][cell.c] = null;
      }
    }
    score += dropped.length * 20;
  } else {
    missesLeft -= 1;
    if (missesLeft <= 0) {
      ceilingDropped = true;
      missesLeft = state.maxMisses;
      const newParity: 0 | 1 = rowParity === 0 ? 1 : 0;
      const remaining = getRemainingColors(grid);
      const pool: BubbleColor[] = remaining.length > 0 ? remaining : [0, 1, 2, 3];
      const topRow = buildFreshTopRow(colsForRow(0, newParity), pool);
      const nextGrid: (BubbleColor | null)[][] = [topRow];
      for (let r = 0; r < MAX_ROWS - 1; r++) {
        const expectedCols = colsForRow(r + 1, newParity);
        const oldRow = grid[r];
        const shiftedRow: (BubbleColor | null)[] = Array.from(
          { length: expectedCols },
          (_, c) => (c < oldRow.length ? oldRow[c] : null)
        );
        nextGrid.push(shiftedRow);
      }
      // Copy back into grid variable
      for (let r = 0; r < MAX_ROWS; r++) {
        grid[r] = nextGrid[r];
      }
      rowParity = newParity;
    }
  }

  const remainingCount = countAllBubbles(grid);
  const won = remainingCount === 0;
  const lost = !won && hasBubbleInDangerZone(grid);

  if (won) {
    score += 200;
  }

  const bestScore = Math.max(state.bestScore, score);
  if (bestScore > state.bestScore) {
    writeBestScore(bestScore);
  }

  const remainingColors = getRemainingColors(grid);
  const nextCurrent: BubbleColor =
    !won && remainingColors.length > 0 && !remainingColors.includes(state.nextColor)
      ? remainingColors[Math.floor(Math.random() * remainingColors.length)]
      : state.nextColor;
  const freshNext = pickNextBubbleColor(grid, nextCurrent);

  const history = [...state.history, snapshot].slice(-MAX_HISTORY);

  const nextState: BubbleState = {
    ...state,
    grid,
    rowParity,
    currentColor: nextCurrent,
    nextColor: freshNext,
    missesLeft,
    score,
    bestScore,
    shots: state.shots + 1,
    won,
    lost,
    history,
  };

  return {
    state: nextState,
    popped,
    dropped,
    ceilingDropped,
    comboSize: popped.length + dropped.length,
  };
}

export function swapLauncherBubbles(state: BubbleState): BubbleState {
  if (state.won || state.lost) return state;
  if (state.currentColor === state.nextColor) return state;
  return {
    ...state,
    currentColor: state.nextColor,
    nextColor: state.currentColor,
  };
}

export function undoBubbleShot(state: BubbleState): BubbleState | null {
  if (state.history.length === 0) return null;
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    grid: cloneGrid(prev.grid),
    rowParity: prev.rowParity,
    currentColor: prev.currentColor,
    nextColor: prev.nextColor,
    missesLeft: prev.missesLeft,
    score: prev.score,
    shots: prev.shots,
    won: false,
    lost: false,
    history: state.history.slice(0, -1),
  };
}

export function createNewBubbleGame(
  difficulty: BubbleDifficulty = 'easy',
  options?: {
    level?: number;
    excludePatternId?: string;
    carryScore?: number;
  }
): BubbleState {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const colorCount =
    cfg.minColors + Math.floor(Math.random() * (cfg.maxColors - cfg.minColors + 1));
  const pattern = pickRandomPattern(options?.excludePatternId);
  const grid = buildPatternGrid(pattern, colorCount);

  const currentColor = pickNextBubbleColor(grid, 0);
  const nextColor = pickNextBubbleColor(grid, currentColor);
  const score = options?.carryScore ?? 0;
  const bestScore = Math.max(readBestScore(), score);

  return {
    level: options?.level ?? 1,
    difficulty,
    patternId: pattern.id,
    patternName: pattern.name,
    grid,
    rowParity: 0,
    colorCount,
    currentColor,
    nextColor,
    missesLeft: cfg.missesBeforeDrop,
    maxMisses: cfg.missesBeforeDrop,
    score,
    bestScore,
    shots: 0,
    won: false,
    lost: false,
    history: [],
  };
}

export function saveBubbleState(state: BubbleState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function loadBubbleState(): BubbleState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BubbleState;
    if (
      !parsed ||
      !Array.isArray(parsed.grid) ||
      parsed.grid.length !== MAX_ROWS ||
      typeof parsed.currentColor !== 'number' ||
      typeof parsed.nextColor !== 'number'
    ) {
      return null;
    }
    parsed.bestScore = Math.max(readBestScore(), parsed.bestScore || 0);
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedBubbleGame(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as BubbleState;
    return Boolean(parsed && Array.isArray(parsed.grid) && !parsed.won && !parsed.lost && parsed.shots > 0);
  } catch {
    return false;
  }
}
