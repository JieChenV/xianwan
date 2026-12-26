export type MahjongTier = 'easy' | 'normal' | 'hard';
export type MahjongDifficulty = 'all' | MahjongTier;

export interface MahjongShapeDef {
  id: string;
  name: string;
  tier: MahjongTier;
  /** '#' = tile cell, '.' = empty space */
  mask: string[];
}

export const MAHJONG_SHAPES: MahjongShapeDef[] = [
  // Easy (24-30 tiles)
  {
    id: 'heart',
    name: '暖心爱意',
    tier: 'easy',
    mask: [
      '.##.##.',
      '#######',
      '#######',
      '.#####.',
      '..###..',
    ],
  },
  {
    id: 'diamond',
    name: '吉祥菱形',
    tier: 'easy',
    mask: [
      '..##..',
      '.####.',
      '######',
      '######',
      '.####.',
      '..##..',
    ],
  },
  {
    id: 'cross',
    name: '平安十字',
    tier: 'easy',
    mask: [
      '.####.',
      '..##..',
      '######',
      '######',
      '..##..',
      '.####.',
    ],
  },
  {
    id: 'courtyard',
    name: '福字回廊',
    tier: 'easy',
    mask: [
      '######',
      '#....#',
      '#.##.#',
      '#.##.#',
      '#....#',
      '######',
    ],
  },
  {
    id: 'ingot',
    name: '招财元宝',
    tier: 'easy',
    mask: [
      '..####..',
      '#..##..#',
      '########',
      '.######.',
      '..####..',
    ],
  },
  {
    id: 'lantern',
    name: '喜庆灯笼',
    tier: 'easy',
    mask: [
      '..##..',
      '.####.',
      '######',
      '######',
      '######',
      '.####.',
      '..##..',
    ],
  },

  // Normal (34-38 tiles)
  {
    id: 'classic6',
    name: '方正满盘',
    tier: 'normal',
    mask: [
      '######',
      '######',
      '######',
      '######',
      '######',
      '######',
    ],
  },
  {
    id: 'twin_towers',
    name: '双喜双塔',
    tier: 'normal',
    mask: [
      '###.###',
      '###.###',
      '###.###',
      '###.###',
      '###.###',
      '###.###',
    ],
  },
  {
    id: 'butterfly',
    name: '彩蝶翩翩',
    tier: 'normal',
    mask: [
      '##....##',
      '###..###',
      '########',
      '########',
      '###..###',
      '##....##',
    ],
  },
  {
    id: 'blossom',
    name: '春暖花瓣',
    tier: 'normal',
    mask: [
      '.##.##.',
      '#######',
      '###.###',
      '##...##',
      '###.###',
      '#######',
      '.##.##.',
    ],
  },
  {
    id: 'bridge',
    name: '江南拱桥',
    tier: 'normal',
    mask: [
      '.######.',
      '########',
      '########',
      '###..###',
      '##....##',
      '##....##',
    ],
  },
  {
    id: 'gourd',
    name: '福禄葫芦',
    tier: 'normal',
    mask: [
      '..##..',
      '.####.',
      '######',
      '.####.',
      '######',
      '######',
      '.####.',
      '..##..',
    ],
  },

  // Hard (40-48 tiles)
  {
    id: 'pine',
    name: '青松长青',
    tier: 'hard',
    mask: [
      '..###..',
      '.#####.',
      '#######',
      '.#####.',
      '#######',
      '#######',
      '..###..',
      '..###..',
    ],
  },
  {
    id: 'terrace',
    name: '步步高升',
    tier: 'hard',
    mask: [
      '##....##',
      '###..###',
      '########',
      '########',
      '########',
      '########',
    ],
  },
  {
    id: 'grand_courtyard',
    name: '四合雅院',
    tier: 'hard',
    mask: [
      '########',
      '#......#',
      '#.####.#',
      '#.#..#.#',
      '#.#..#.#',
      '#.####.#',
      '#......#',
      '########',
    ],
  },
  {
    id: 'wings',
    name: '大展宏图',
    tier: 'hard',
    mask: [
      '###..###',
      '########',
      '########',
      '.######.',
      '.######.',
      '..####..',
      '..####..',
    ],
  },
  {
    id: 'lattice',
    name: '喜上眉梢',
    tier: 'hard',
    mask: [
      '###.###',
      '###.###',
      '.#####.',
      '#######',
      '#######',
      '.#####.',
      '###.###',
      '###.###',
    ],
  },
  {
    id: 'full8x6',
    name: '满堂欢喜',
    tier: 'hard',
    mask: [
      '######',
      '######',
      '######',
      '######',
      '######',
      '######',
      '######',
      '######',
    ],
  },
];

export function getShapeById(id: string): MahjongShapeDef | undefined {
  return MAHJONG_SHAPES.find((s) => s.id === id);
}

export function pickRandomShape(
  difficulty: MahjongDifficulty,
  excludeId?: string
): MahjongShapeDef {
  const tierPool =
    difficulty === 'all'
      ? MAHJONG_SHAPES
      : MAHJONG_SHAPES.filter((s) => s.tier === difficulty);

  const filtered = excludeId
    ? tierPool.filter((s) => s.id !== excludeId)
    : tierPool;

  const pool = filtered.length > 0 ? filtered : tierPool;
  return pool[Math.floor(Math.random() * pool.length)];
}
