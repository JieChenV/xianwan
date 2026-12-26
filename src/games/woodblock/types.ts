export const GRID_SIZE = 8;

export interface WoodShape {
  id: string;
  /** Relative [row, col] offsets starting from (0,0) top-left bounding box */
  cells: [number, number][];
  /** Warm wood palette tone 1..5 */
  tone: number;
}

export interface TrayPiece {
  uid: string;
  shape: WoodShape;
  used: boolean;
}

export interface WoodBlockSnapshot {
  board: number[][]; // 0 = empty, 1..5 = tone
  tray: TrayPiece[];
  score: number;
  linesCleared: number;
  moves: number;
}

export interface WoodBlockState extends WoodBlockSnapshot {
  bestScore: number;
  history: WoodBlockSnapshot[];
  gameOver: boolean;
}

export interface WoodBlockPlacement {
  trayIdx: number;
  anchorR: number;
  anchorC: number;
}
