export type TileType = 0 | 1 | 2 | 3 | 4 | 5;

export type SpecialKind = 'none' | 'row' | 'col' | 'bomb';

export interface MatchTile {
  id: string;
  type: TileType;
  special: SpecialKind;
}

export interface CellPos {
  r: number;
  c: number;
}

export interface CollectItem {
  tileType: TileType;
  target: number;
  collected: number;
}

export type MatchGoal =
  | { type: 'score'; target: number }
  | { type: 'collect'; items: CollectItem[] }
  | { type: 'ice'; total: number; cleared: number };

export interface MatchState {
  level: number;
  mapId: string;
  mapName: string;
  mask: boolean[][];
  ice: number[][];
  initialIce: number[][];
  goal: MatchGoal;
  score: number;
  initialMoves: number;
  movesLeft: number;
  board: (MatchTile | null)[][];
  won: boolean;
  lost: boolean;
}

export const BOARD_SIZE = 8;

export const TILE_LABELS: Record<TileType, string> = {
  0: '桃子',
  1: '橘子',
  2: '绿叶',
  3: '蓝莓',
  4: '梅花',
  5: '金星',
};
