export interface MatchMapDef {
  id: string;
  name: string;
  /** Strictly 8 rows x 8 cols: '#' = playable, '.' = scenic empty cutout */
  mask: string[];
}

export const MATCH_MAPS: MatchMapDef[] = [
  {
    id: 'classic',
    name: '方正花园',
    mask: [
      '########',
      '########',
      '########',
      '########',
      '########',
      '########',
      '########',
      '########',
    ],
  },
  {
    id: 'rounded',
    name: '玉盘圆角',
    mask: [
      '.######.',
      '########',
      '########',
      '########',
      '########',
      '########',
      '########',
      '.######.',
    ],
  },
  {
    id: 'octa',
    name: '八角花亭',
    mask: [
      '..####..',
      '.######.',
      '########',
      '########',
      '########',
      '########',
      '.######.',
      '..####..',
    ],
  },
  {
    id: 'pond',
    name: '中庭荷池',
    mask: [
      '########',
      '########',
      '########',
      '###..###',
      '###..###',
      '########',
      '########',
      '########',
    ],
  },
  {
    id: 'cross',
    name: '锦绣十字',
    mask: [
      '..####..',
      '..####..',
      '########',
      '########',
      '########',
      '########',
      '..####..',
      '..####..',
    ],
  },
  {
    id: 'hourglass',
    name: '时光沙漏',
    mask: [
      '########',
      '########',
      '.######.',
      '..####..',
      '..####..',
      '.######.',
      '########',
      '########',
    ],
  },
  {
    id: 'bridge',
    name: '双岸拱桥',
    mask: [
      '###..###',
      '###..###',
      '########',
      '########',
      '########',
      '########',
      '###..###',
      '###..###',
    ],
  },
  {
    id: 'diamond_hollow',
    name: '翡翠菱庭',
    mask: [
      '########',
      '########',
      '##.##.##',
      '########',
      '########',
      '##.##.##',
      '########',
      '########',
    ],
  },
  {
    id: 'windows',
    name: '双喜花窗',
    mask: [
      '########',
      '########',
      '########',
      '#.#..#.#',
      '#.#..#.#',
      '########',
      '########',
      '########',
    ],
  },
  {
    id: 'heart',
    name: '心心相印',
    mask: [
      '.##..##.',
      '########',
      '########',
      '########',
      '########',
      '.######.',
      '..####..',
      '...##...',
    ],
  },
  {
    id: 'pavilion',
    name: '步步登高',
    mask: [
      '..####..',
      '.######.',
      '########',
      '########',
      '########',
      '########',
      '########',
      '.######.',
    ],
  },
  {
    id: 'blossom',
    name: '江南花窗',
    mask: [
      '.##..##.',
      '########',
      '########',
      '########',
      '########',
      '########',
      '########',
      '.##..##.',
    ],
  },
];

export function parseMask(mask: string[]): boolean[][] {
  return mask.map((row) => row.split('').map((ch) => ch === '#'));
}

export function pickRandomMap(excludeId?: string): MatchMapDef {
  const pool =
    excludeId && MATCH_MAPS.length > 1
      ? MATCH_MAPS.filter((m) => m.id !== excludeId)
      : MATCH_MAPS;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generates a symmetrical frost/ice grid (0 or 1) strictly on playable mask cells.
 */
export function generateIceGrid(
  mask: boolean[][],
  targetCount: number
): { ice: number[][]; total: number } {
  const size = mask.length;
  const ice: number[][] = Array.from({ length: size }, () => Array(size).fill(0));

  // Build candidate symmetrical pairs [ [r,c], [r, 7-c] ] grouped by pattern
  const patterns: Array<(r: number, c: number) => boolean> = [
    // Center cozy patch
    (r, c) => r >= 2 && r <= 5 && c >= 2 && c <= 5,
    // Horizontal central band
    (r) => r >= 2 && r <= 5,
    // Vertical central band
    (_, c) => c >= 2 && c <= 5,
    // Lower garden rows
    (r) => r >= 4,
    // Inner border frame
    (r, c) => r === 1 || r === 6 || c === 1 || c === 6,
    // Diagonal ribbons
    (r, c) => Math.abs(r - c) <= 1 || Math.abs(r + c - 7) <= 1,
  ];

  const filterFn = patterns[Math.floor(Math.random() * patterns.length)];

  const pairBuckets: Array<Array<[number, number]>> = [];
  const seen = new Set<string>();

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const k = `${r},${c}`;
      if (seen.has(k) || !mask[r][c] || !filterFn(r, c)) continue;
      const mc = size - 1 - c;
      const mk = `${r},${mc}`;
      if (c !== mc && mask[r][mc] && filterFn(r, mc) && !seen.has(mk)) {
        pairBuckets.push([
          [r, c],
          [r, mc],
        ]);
        seen.add(k);
        seen.add(mk);
      } else {
        pairBuckets.push([[r, c]]);
        seen.add(k);
      }
    }
  }

  // Fallback if chosen pattern had too few playable cells
  if (pairBuckets.reduce((s, p) => s + p.length, 0) < 8) {
    pairBuckets.length = 0;
    seen.clear();
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const k = `${r},${c}`;
        if (seen.has(k) || !mask[r][c]) continue;
        const mc = size - 1 - c;
        const mk = `${r},${mc}`;
        if (c !== mc && mask[r][mc] && !seen.has(mk)) {
          pairBuckets.push([
            [r, c],
            [r, mc],
          ]);
          seen.add(k);
          seen.add(mk);
        } else {
          pairBuckets.push([[r, c]]);
          seen.add(k);
        }
      }
    }
  }

  // Shuffle pairs and pick until reaching targetCount
  for (let i = pairBuckets.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairBuckets[i], pairBuckets[j]] = [pairBuckets[j], pairBuckets[i]];
  }

  let total = 0;
  for (const pair of pairBuckets) {
    if (total >= targetCount && total >= 8) break;
    for (const [r, c] of pair) {
      ice[r][c] = 1;
      total++;
    }
  }

  return { ice, total };
}
