export interface IdiomWord {
  text: string;
  row: number;
  col: number;
  dir: 'h' | 'v';
  meaning: string;
}

export interface IdiomLevelDef {
  id: number;
  title: string;
  rows: number;
  cols: number;
  words: IdiomWord[];
  /** Pre-filled [row, col] coordinates */
  givens: Array<[number, number]>;
}

export interface IdiomCell {
  char: string;
  given: boolean;
  value: string;
  locked: boolean;
}

export interface TrayChar {
  uid: string;
  char: string;
  /** Cell key ("r,c") where this tray char is currently placed, or null */
  usedAt: string | null;
}

export interface IdiomSnapshot {
  cells: Record<string, IdiomCell>;
  tray: TrayChar[];
  moves: number;
}

export interface IdiomState extends IdiomSnapshot {
  levelIndex: number;
  completedLevels: number[];
  won: boolean;
  history: IdiomSnapshot[];
}
