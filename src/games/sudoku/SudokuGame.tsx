import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Eraser,
  Lightbulb,
  PencilLine,
  PlusCircle,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SUDOKU_DIFF_META, SudokuDifficulty, SudokuState } from './types';
import {
  applySudokuHint,
  createNewSudokuGame,
  eraseCell,
  getConflicts,
  getDigitCounts,
  loadSudokuState,
  saveSudokuState,
  setCellValue,
  toggleCellNote,
  undoSudoku,
} from './engine';
import {
  playCardMove,
  playCardSelect,
  playCombo,
  playGentleNudge,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/sudoku.css';

interface SudokuGameProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackHome: () => void;
  onShowToast: (msg: string) => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SudokuGame: React.FC<SudokuGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<SudokuState>(
    () => loadSudokuState() ?? createNewSudokuGame('easy')
  );
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [hintCell, setHintCell] = useState<{ r: number; c: number } | null>(null);
  const [celebrateCells, setCelebrateCells] = useState<Set<string>>(new Set());
  const [showNewModal, setShowNewModal] = useState(false);
  const [pickedDiff, setPickedDiff] = useState<SudokuDifficulty>(state.difficulty);

  useEffect(() => {
    saveSudokuState(state);
  }, [state]);

  useEffect(() => {
    if (state.won || showNewModal) return;
    const timer = window.setInterval(() => {
      setState((prev) => ({ ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state.won, showNewModal]);

  const conflicts = useMemo(() => getConflicts(state.board), [state.board]);
  const digitCounts = useMemo(() => getDigitCounts(state.board), [state.board]);

  const handleNumberInput = useCallback(
    (num: number) => {
      if (!selected) {
        onShowToast('请先点选一个空格哦');
        return;
      }
      const cell = state.board[selected.r][selected.c];
      if (cell.given) {
        playGentleNudge();
        onShowToast('题目自带的数字不能修改哦');
        return;
      }

      if (noteMode) {
        if (cell.value !== 0) return;
        playCardSelect();
        setState((prev) => toggleCellNote(prev, selected.r, selected.c, num));
      } else {
        const next = setCellValue(state, selected.r, selected.c, num);
        setState(next);
        if (next.won) {
          playWinFanfare();
        } else {
          // Check if this placement completed a full valid row, col, or 3x3 box!
          const nextConflicts = getConflicts(next.board);
          const { r, c } = selected;
          const unitDone = (cells: Array<[number, number]>) => {
            const seen = new Set<number>();
            for (const [rr, cc] of cells) {
              const v = next.board[rr][cc].value;
              if (v === 0 || nextConflicts.has(`${rr},${cc}`)) return false;
              seen.add(v);
            }
            return seen.size === 9;
          };

          const rowCells: Array<[number, number]> = Array.from({ length: 9 }, (_, i) => [r, i]);
          const colCells: Array<[number, number]> = Array.from({ length: 9 }, (_, i) => [i, c]);
          const br = Math.floor(r / 3) * 3;
          const bc = Math.floor(c / 3) * 3;
          const boxCells: Array<[number, number]> = [];
          for (let dr = 0; dr < 3; dr++) {
            for (let dc = 0; dc < 3; dc++) boxCells.push([br + dr, bc + dc]);
          }

          const rowOk = unitDone(rowCells);
          const colOk = unitDone(colCells);
          const boxOk = unitDone(boxCells);
          const nextCounts = getDigitCounts(next.board);
          const digitDone =
            !nextConflicts.has(`${r},${c}`) &&
            (nextCounts[num] ?? 0) === 9 &&
            (digitCounts[num] ?? 0) < 9;

          if (rowOk || colOk || boxOk) {
            const keys = new Set<string>();
            if (rowOk) rowCells.forEach(([rr, cc]) => keys.add(`${rr},${cc}`));
            if (colOk) colCells.forEach(([rr, cc]) => keys.add(`${rr},${cc}`));
            if (boxOk) boxCells.forEach(([rr, cc]) => keys.add(`${rr},${cc}`));
            setCelebrateCells(keys);
            window.setTimeout(() => setCelebrateCells(new Set()), 980);
            playCombo(3);
            if (boxOk) onShowToast('🌟 漂亮！完成一个九宫格！');
            else if (rowOk) onShowToast('✨ 漂亮！完成一整行！');
            else onShowToast('✨ 漂亮！完成一整列！');
          } else if (digitDone) {
            playCombo(2);
            onShowToast(`🎉 数字 ${num} 已全部填齐！`);
          } else if (nextConflicts.has(`${r},${c}`)) {
            playGentleNudge();
          } else {
            playCardMove();
          }
        }
      }
    },
    [selected, state, noteMode, digitCounts, onShowToast]
  );

  const handleErase = useCallback(() => {
    if (!selected) return;
    const cell = state.board[selected.r][selected.c];
    if (cell.given) return;
    playCardSelect();
    setState((prev) => eraseCell(prev, selected.r, selected.c));
  }, [selected, state.board]);

  const handleUndo = useCallback(() => {
    const prev = undoSudoku(state);
    if (!prev) return;
    playCardSelect();
    setState(prev);
  }, [state]);

  const handleHint = useCallback(() => {
    const { state: next, target } = applySudokuHint(state, selected);
    if (!target) {
      playGentleNudge();
      return;
    }
    setState(next);
    setSelected(target);
    setHintCell(target);
    window.setTimeout(() => setHintCell(null), 950);
    if (next.won) {
      playWinFanfare();
    } else {
      playCardSelect();
    }
  }, [state, selected]);

  const handleStartNew = useCallback((diff: SudokuDifficulty) => {
    const fresh = createNewSudokuGame(diff);
    setState(fresh);
    setSelected(null);
    setNoteMode(false);
    setShowNewModal(false);
    playCardSelect();
  }, []);

  // Desktop keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (state.won || showNewModal) return;
      if (e.key >= '1' && e.key <= '9') {
        handleNumberInput(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        handleErase();
      } else if (selected) {
        if (e.key === 'ArrowUp') setSelected({ r: (selected.r + 8) % 9, c: selected.c });
        if (e.key === 'ArrowDown') setSelected({ r: (selected.r + 1) % 9, c: selected.c });
        if (e.key === 'ArrowLeft') setSelected({ r: selected.r, c: (selected.c + 8) % 9 });
        if (e.key === 'ArrowRight') setSelected({ r: selected.r, c: (selected.c + 1) % 9 });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, state.won, showNewModal, handleNumberInput, handleErase]);

  const selectedValue =
    selected !== null ? state.board[selected.r][selected.c].value : 0;

  return (
    <div className="su-shell">
      <header className="su-topbar">
        <div className="su-topbar-left">
          <button type="button" className="su-back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>首页</span>
          </button>
          <div className="su-title-pill">
            <span>经典数独</span>
            <span className="su-diff-tag">
              {SUDOKU_DIFF_META[state.difficulty].shortLabel}
            </span>
          </div>
        </div>

        <div className="su-stats">
          <div className="su-stat-item">
            <span className="su-stat-label">步数</span>
            <span className="su-stat-value">{state.moves}</span>
          </div>
          <div className="su-stat-item">
            <span className="su-stat-label">用时</span>
            <span className="su-stat-value">{formatDuration(state.elapsedSeconds)}</span>
          </div>
        </div>

        <div className="su-topbar-actions">
          <button
            type="button"
            className="su-action-btn"
            onClick={() => {
              setPickedDiff(state.difficulty);
              setShowNewModal(true);
            }}
          >
            <PlusCircle size={17} />
            <span>新局</span>
          </button>
          <button
            type="button"
            className="su-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      <main className="su-main">
        <div className="su-grid" role="grid" aria-label="数独棋盘">
          {state.board.map((row, r) =>
            row.map((cell, c) => {
              const isSelected = selected?.r === r && selected?.c === c;
              const isPeer =
                selected !== null &&
                !isSelected &&
                (selected.r === r ||
                  selected.c === c ||
                  (Math.floor(selected.r / 3) === Math.floor(r / 3) &&
                    Math.floor(selected.c / 3) === Math.floor(c / 3)));
              const isSameVal =
                !isSelected && selectedValue > 0 && cell.value === selectedValue;
              const isConflict = conflicts.has(`${r},${c}`);
              const isHint = hintCell?.r === r && hintCell?.c === c;
              const isCelebrate = celebrateCells.has(`${r},${c}`);

              const classes = [
                'su-cell',
                c === 2 || c === 5 ? 'su-cell--box-right' : '',
                r === 2 || r === 5 ? 'su-cell--box-bottom' : '',
                c === 8 ? 'su-cell--last-col' : '',
                r === 8 ? 'su-cell--last-row' : '',
                isPeer ? 'su-cell--peer' : '',
                isSameVal ? 'su-cell--same' : '',
                isSelected ? 'su-cell--selected' : '',
                isConflict ? 'su-cell--conflict' : '',
                isHint ? 'su-cell--hint' : '',
                isCelebrate ? 'su-cell--celebrate' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  className={classes}
                  onClick={() => {
                    playCardSelect();
                    setSelected({ r, c });
                  }}
                  aria-label={`第${r + 1}行第${c + 1}列 ${cell.value || '空白'}`}
                >
                  {cell.value !== 0 ? (
                    <span
                      className={`su-digit ${
                        cell.given ? 'su-digit--given' : 'su-digit--input'
                      } ${isConflict && !cell.given ? 'su-digit--conflict' : ''}`}
                    >
                      {cell.value}
                    </span>
                  ) : cell.notes.length > 0 ? (
                    <div className="su-notes">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                        <span key={n}>{cell.notes.includes(n) ? n : ''}</span>
                      ))}
                    </div>
                  ) : null}
                </button>
              );
            })
          )}
        </div>

        <div className="su-tools">
          <button
            type="button"
            className="su-tool-btn"
            onClick={handleUndo}
            disabled={state.history.length === 0}
          >
            <Undo2 size={20} />
            <span>撤销</span>
          </button>
          <button
            type="button"
            className="su-tool-btn"
            onClick={handleErase}
            disabled={!selected || state.board[selected.r][selected.c].given}
          >
            <Eraser size={20} />
            <span>擦除</span>
          </button>
          <button
            type="button"
            className={`su-tool-btn ${noteMode ? 'su-tool-btn--active' : ''}`}
            onClick={() => {
              playCardSelect();
              setNoteMode((v) => !v);
            }}
          >
            <PencilLine size={20} />
            <span>{noteMode ? '笔记开' : '笔记'}</span>
          </button>
          <button type="button" className="su-tool-btn" onClick={handleHint}>
            <Lightbulb size={20} />
            <span>提示</span>
          </button>
        </div>

        <div className="su-numpad" aria-label="数字键盘">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
            const rem = Math.max(0, 9 - (digitCounts[n] ?? 0));
            return (
              <button
                key={n}
                type="button"
                className={`su-num-btn ${rem === 0 ? 'su-num-btn--done' : ''}`}
                onClick={() => handleNumberInput(n)}
              >
                <span className="su-num-main">{n}</span>
                <span className="su-num-rem">{rem > 0 ? rem : '✓'}</span>
              </button>
            );
          })}
        </div>
      </main>

      {showNewModal && (
        <div
          className="su-modal-backdrop"
          onClick={() => setShowNewModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="su-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="su-modal-title">开启新的一局数独</h2>
            <p className="su-modal-sub">选择难度</p>
            <div className="su-diff-list">
              {(['easy', 'medium', 'hard'] as SudokuDifficulty[]).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  className={`su-diff-option ${
                    pickedDiff === diff ? 'su-diff-option--active' : ''
                  }`}
                  onClick={() => setPickedDiff(diff)}
                >
                  <div className="su-diff-title">{SUDOKU_DIFF_META[diff].label}</div>
                  <div className="su-diff-desc">{SUDOKU_DIFF_META[diff].desc}</div>
                </button>
              ))}
            </div>
            <div className="su-modal-actions">
              <button
                type="button"
                className="su-btn-secondary"
                onClick={() => setShowNewModal(false)}
              >
                继续当前局
              </button>
              <button
                type="button"
                className="su-btn-primary"
                onClick={() => handleStartNew(pickedDiff)}
              >
                开始新局
              </button>
            </div>
          </div>
        </div>
      )}

      {state.won && (
        <div className="su-modal-backdrop" role="dialog" aria-modal="true">
          <div className="su-modal">
            <div className="su-win-trophy" aria-hidden="true">
              <Trophy size={38} />
            </div>
            <h2 className="su-modal-title">恭喜完成数独！</h2>
            <p className="su-modal-sub">81 格数字全部严丝合缝，脑筋真灵光！</p>
            <div className="su-win-stats">
              <div className="su-win-stat-box">
                <span className="su-win-stat-val">{state.moves}</span>
                <span className="su-win-stat-lbl">填格步数</span>
              </div>
              <div className="su-win-stat-box">
                <span className="su-win-stat-val">
                  {formatDuration(state.elapsedSeconds)}
                </span>
                <span className="su-win-stat-lbl">用时</span>
              </div>
            </div>
            <div className="su-modal-actions">
              <button type="button" className="su-btn-secondary" onClick={onBackHome}>
                返回首页
              </button>
              <button
                type="button"
                className="su-btn-primary"
                onClick={() => handleStartNew(state.difficulty)}
              >
                再来一局
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
