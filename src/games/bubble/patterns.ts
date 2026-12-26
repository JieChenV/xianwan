import { BUBBLE_COLS, BubbleColor, MAX_ROWS } from './types';

export interface BubblePattern {
  id: string;
  name: string;
  /** Row strings using '#' for a bubble and '.' for empty space (even row=11 chars, odd row=10 chars) */
  rows: string[];
}

/**
 * 10 symmetrical, warm starting formations.
 * Every '#' cell is connected (directly or via neighbors) to row 0 so nothing floats at start.
 */
export const BUBBLE_PATTERNS: BubblePattern[] = [
  {
    id: 'rainbow-wave',
    name: '彩虹波浪',
    rows: [
      '###########',
      '##########',
      '###########',
      '###.##.###',
      '##...#...##',
    ],
  },
  {
    id: 'warm-heart',
    name: '暖心爱意',
    rows: [
      '###########',
      '##########',
      '###.###.###',
      '####..####',
      '.###...###.',
      '..##..##..',
    ],
  },
  {
    id: 'twin-towers',
    name: '双塔奇观',
    rows: [
      '###########',
      '####..####',
      '####...####',
      '###....###',
      '###.....###',
      '##......##',
    ],
  },
  {
    id: 'diamond-star',
    name: '钻石星阵',
    rows: [
      '###########',
      '##########',
      '..#######..',
      '..######..',
      '...#####...',
      '...####...',
      '....###....',
    ],
  },
  {
    id: 'flying-wings',
    name: '展翅飞翔',
    rows: [
      '###########',
      '##########',
      '####...####',
      '###....###',
      '##.......##',
      '#........#',
    ],
  },
  {
    id: 'plum-cluster',
    name: '梅花簇拥',
    rows: [
      '###########',
      '##########',
      '##..###..##',
      '#...##...#',
      '##..###..##',
      '#........#',
    ],
  },
  {
    id: 'water-bridge',
    name: '拱桥水乡',
    rows: [
      '###########',
      '##########',
      '###.###.###',
      '##..##..##',
      '#...###...#',
    ],
  },
  {
    id: 'happy-steps',
    name: '步步阶梯',
    rows: [
      '###########',
      '##########',
      '.#########.',
      '..######..',
      '...#####...',
      '....##....',
    ],
  },
  {
    id: 'starry-sky',
    name: '满天繁星',
    rows: [
      '###########',
      '##########',
      '#.###.###.#',
      '#.##..##.#',
      '..#.....#..',
      '..#....#..',
    ],
  },
  {
    id: 'harvest-orchard',
    name: '丰收果园',
    rows: [
      '###########',
      '##########',
      '###########',
      '##########',
      '.###.#.###.',
      '..##..##..',
    ],
  },
];

export function pickRandomPattern(excludeId?: string): BubblePattern {
  const pool = excludeId
    ? BUBBLE_PATTERNS.filter((p) => p.id !== excludeId)
    : BUBBLE_PATTERNS;
  const list = pool.length > 0 ? pool : BUBBLE_PATTERNS;
  return list[Math.floor(Math.random() * list.length)];
}

/** Ensures every active cell in the pattern is connected to row 0 using hex adjacency */
function isOddRow(r: number, rowParity: 0 | 1): boolean {
  return (r + rowParity) % 2 === 1;
}

function colsForRow(r: number, rowParity: 0 | 1): number {
  return isOddRow(r, rowParity) ? BUBBLE_COLS - 1 : BUBBLE_COLS;
}

function neighborCoords(r: number, c: number, rowParity: 0 | 1): { r: number; c: number }[] {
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
  const out: { r: number; c: number }[] = [];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < colsForRow(nr, rowParity)) {
      out.push({ r: nr, c: nc });
    }
  }
  return out;
}

/**
 * Generates a full MAX_ROWS grid filled according to the pattern mask
 * using cozy clustered neighbor-bias color assignment so shots feel satisfying.
 */
export function buildPatternGrid(
  pattern: BubblePattern,
  colorCount: number
): (BubbleColor | null)[][] {
  const safeColors = Math.max(3, Math.min(6, colorCount));
  const grid: (BubbleColor | null)[][] = Array.from({ length: MAX_ROWS }, (_, r) =>
    Array.from({ length: colsForRow(r, 0) }, () => null)
  );

  // Pick a random permutation of palette indices so each level looks fresh
  const paletteOrder: BubbleColor[] = [0, 1, 2, 3, 4, 5];
  for (let i = paletteOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [paletteOrder[i], paletteOrder[j]] = [paletteOrder[j], paletteOrder[i]];
  }
  const activeColors = paletteOrder.slice(0, safeColors);

  const pickColorWithBias = (r: number, c: number): BubbleColor => {
    const neighborColors: BubbleColor[] = [];
    for (const n of neighborCoords(r, c, 0)) {
      const val = grid[n.r]?.[n.c];
      if (val !== null && val !== undefined) {
        neighborColors.push(val);
      }
    }
    if (neighborColors.length > 0 && Math.random() < 0.56) {
      return neighborColors[Math.floor(Math.random() * neighborColors.length)];
    }
    return activeColors[Math.floor(Math.random() * activeColors.length)];
  };

  for (let r = 0; r < pattern.rows.length && r < MAX_ROWS - 2; r++) {
    const rowStr = pattern.rows[r];
    const maxCols = colsForRow(r, 0);
    for (let c = 0; c < maxCols && c < rowStr.length; c++) {
      if (rowStr[c] === '#') {
        grid[r][c] = pickColorWithBias(r, c);
      }
    }
  }

  // Prune any disconnected cells (defensive safety)
  const visited = new Set<string>();
  const queue: { r: number; c: number }[] = [];
  for (let c = 0; c < colsForRow(0, 0); c++) {
    if (grid[0][c] !== null) {
      const key = `0,${c}`;
      visited.add(key);
      queue.push({ r: 0, c });
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const n of neighborCoords(cur.r, cur.c, 0)) {
      const key = `${n.r},${n.c}`;
      if (!visited.has(key) && grid[n.r][n.c] !== null) {
        visited.add(key);
        queue.push(n);
      }
    }
  }
  for (let r = 0; r < MAX_ROWS; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== null && !visited.has(`${r},${c}`)) {
        grid[r][c] = null;
      }
    }
  }

  return grid;
}

/** Generate a single fresh top row of bubbles with cozy clustering */
export function buildFreshTopRow(
  cols: number,
  activeColors: BubbleColor[]
): BubbleColor[] {
  const row: BubbleColor[] = [];
  for (let c = 0; c < cols; c++) {
    if (c > 0 && Math.random() < 0.48) {
      row.push(row[c - 1]);
    } else {
      row.push(activeColors[Math.floor(Math.random() * activeColors.length)]);
    }
  }
  return row;
}
