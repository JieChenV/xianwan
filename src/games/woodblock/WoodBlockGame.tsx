import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lightbulb,
  PlusCircle,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GRID_SIZE, WoodBlockPlacement, WoodBlockState, WoodShape } from './types';
import {
  canPlaceAnywhere,
  canPlaceShape,
  createNewWoodBlockGame,
  findWoodBlockHint,
  getPreviewClears,
  getShapeBounds,
  loadWoodBlockState,
  placePiece,
  resolveTapAnchor,
  saveWoodBlockState,
  undoWoodBlock,
} from './engine';
import {
  playCardSelect,
  playChessMove,
  playCombo,
  playGentleNudge,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/woodblock.css';

interface WoodBlockGameProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackHome: () => void;
  onShowToast: (msg: string) => void;
}

interface DragState {
  trayIdx: number;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  hoverAnchor: { r: number; c: number } | null;
}

const MiniShape: React.FC<{ shape: WoodShape; cellSize: number }> = React.memo(
  ({ shape, cellSize }) => {
    const { rows, cols } = getShapeBounds(shape);
    const set = useMemo(
      () => new Set(shape.cells.map(([r, c]) => `${r},${c}`)),
      [shape.cells]
    );
    return (
      <div
        className="wb-mini-grid"
        style={{
          gridTemplateColumns: `repeat(${cols}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
        }}
      >
        {Array.from({ length: rows }).map((_, r) =>
          Array.from({ length: cols }).map((__, c) => (
            <div
              key={`${r}-${c}`}
              className={
                set.has(`${r},${c}`)
                  ? `wb-mini-block wb-tile-tone-${shape.tone}`
                  : ''
              }
              style={{ width: cellSize, height: cellSize }}
            />
          ))
        )}
      </div>
    );
  }
);
MiniShape.displayName = 'MiniShape';

export const WoodBlockGame: React.FC<WoodBlockGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<WoodBlockState>(
    () => loadWoodBlockState() ?? createNewWoodBlockGame()
  );
  const [selectedTrayIdx, setSelectedTrayIdx] = useState<number | null>(null);
  const [hint, setHint] = useState<WoodBlockPlacement | null>(null);
  const [flashingCells, setFlashingCells] = useState<Set<string>>(new Set());
  const [comboBanner, setComboBanner] = useState<string | null>(null);
  const [floatGain, setFloatGain] = useState<string | null>(null);
  const [bestBroken, setBestBroken] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(false);
  const prevBestRef = useRef<number>(state.bestScore);

  useEffect(() => {
    saveWoodBlockState(state);
  }, [state]);

  const computeAnchorFromClient = useCallback(
    (clientX: number, clientY: number, pointerType: string, shape: WoodShape) => {
      const gridEl = gridRef.current;
      if (!gridEl) return null;
      const rect = gridEl.getBoundingClientRect();
      const liftY = pointerType === 'touch' ? 64 : 0;
      const centerX = clientX;
      const centerY = clientY - liftY;
      const cellW = rect.width / GRID_SIZE;
      const cellH = rect.height / GRID_SIZE;

      const { rows, cols } = getShapeBounds(shape);
      const floatR = (centerY - rect.top) / cellH - rows / 2;
      const floatC = (centerX - rect.left) / cellW - cols / 2;
      const anchorR = Math.round(floatR);
      const anchorC = Math.round(floatC);

      if (canPlaceShape(state.board, shape, anchorR, anchorC)) {
        return { r: anchorR, c: anchorC };
      }
      return null;
    },
    [state.board]
  );

  const commitPlace = useCallback(
    (trayIdx: number, anchorR: number, anchorC: number) => {
      const res = placePiece(state, trayIdx, anchorR, anchorC);
      if (!res) return false;

      setHint(null);
      setSelectedTrayIdx(null);

      const gained = res.state.score - state.score;
      if (gained > 0) {
        setFloatGain(`+${gained}`);
        window.setTimeout(() => setFloatGain(null), 950);
      }

      if (res.clearedLines > 0) {
        setFlashingCells(res.clearedCells);
        setComboBanner(
          res.clearedLines >= 3
            ? `🎉 超级连消 ${res.clearedLines} 行！`
            : res.clearedLines === 2
              ? '🔥 连消 2 行！'
              : '✨ 消除成功！'
        );
        playCombo(res.clearedLines + 1);
        window.setTimeout(() => setFlashingCells(new Set()), 320);
        window.setTimeout(() => setComboBanner(null), 1250);
      } else {
        playChessMove();
      }

      if (res.state.gameOver) {
        playGentleNudge();
      } else if (
        !bestBroken &&
        prevBestRef.current > 0 &&
        res.state.score > prevBestRef.current
      ) {
        setBestBroken(true);
        playWinFanfare();
        onShowToast('🏆 太棒了！打破最高分纪录！');
      }

      setState(res.state);
      return true;
    },
    [state, bestBroken, onShowToast]
  );

  const handleTrayPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    trayIdx: number
  ) => {
    const piece = state.tray[trayIdx];
    if (!piece || piece.used || state.gameOver) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    setDrag({
      trayIdx,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
      hoverAnchor: null,
    });
  };

  useEffect(() => {
    if (!drag) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      const piece = state.tray[drag.trayIdx];
      if (!piece) return;
      const moved =
        drag.active || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 7;
      const hoverAnchor = moved
        ? computeAnchorFromClient(e.clientX, e.clientY, drag.pointerType, piece.shape)
        : null;
      setDrag((prev) =>
        prev
          ? { ...prev, x: e.clientX, y: e.clientY, active: moved, hoverAnchor }
          : null
      );
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      if (drag.active) {
        suppressClickRef.current = true;
        if (drag.hoverAnchor) {
          commitPlace(drag.trayIdx, drag.hoverAnchor.r, drag.hoverAnchor.c);
        } else {
          playGentleNudge();
        }
      }
      setDrag(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag, state.tray, computeAnchorFromClient, commitPlace]);

  const handleTrayClick = (trayIdx: number) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    const piece = state.tray[trayIdx];
    if (!piece || piece.used || state.gameOver) return;
    if (!canPlaceAnywhere(state.board, piece.shape)) {
      playGentleNudge();
      onShowToast('这块木块目前放不下啦，先放其他块吧');
      return;
    }
    playCardSelect();
    setHint(null);
    setSelectedTrayIdx((prev) => (prev === trayIdx ? null : trayIdx));
  };

  const handleBoardCellClick = (r: number, c: number) => {
    if (selectedTrayIdx === null || state.gameOver) return;
    const piece = state.tray[selectedTrayIdx];
    if (!piece || piece.used) return;
    const resolved = resolveTapAnchor(state.board, piece.shape, r, c);
    if (!resolved) {
      playGentleNudge();
      onShowToast('这里放不下哦，换个空位试试');
      return;
    }
    commitPlace(selectedTrayIdx, resolved.anchorR, resolved.anchorC);
  };

  const handleUndo = () => {
    const prev = undoWoodBlock(state);
    if (!prev) return;
    playCardSelect();
    setSelectedTrayIdx(null);
    setHint(null);
    setState(prev);
  };

  const handleHint = () => {
    const h = findWoodBlockHint(state);
    if (!h) {
      playGentleNudge();
      onShowToast('没有空位啦，试试撤销或新局');
      return;
    }
    playCardSelect();
    setSelectedTrayIdx(h.trayIdx);
    setHint(h);
  };

  const handleNewGame = () => {
    const fresh = createNewWoodBlockGame();
    prevBestRef.current = fresh.bestScore;
    setBestBroken(false);
    setState(fresh);
    setSelectedTrayIdx(null);
    setHint(null);
    setFlashingCells(new Set());
    setComboBanner(null);
    setFloatGain(null);
    playCardSelect();
  };

  // Preview sets for drag hover and hint
  const previewSets = useMemo(() => {
    const cells = new Set<string>();
    const clearRows = new Set<number>();
    const clearCols = new Set<number>();

    if (drag && drag.active && drag.hoverAnchor) {
      const shape = state.tray[drag.trayIdx]?.shape;
      if (shape) {
        for (const [dr, dc] of shape.cells) {
          cells.add(`${drag.hoverAnchor.r + dr},${drag.hoverAnchor.c + dc}`);
        }
        const cl = getPreviewClears(
          state.board,
          shape,
          drag.hoverAnchor.r,
          drag.hoverAnchor.c
        );
        cl.rows.forEach((r) => clearRows.add(r));
        cl.cols.forEach((c) => clearCols.add(c));
      }
    }
    return { cells, clearRows, clearCols };
  }, [drag, state.board, state.tray]);

  const hintCells = useMemo(() => {
    const set = new Set<string>();
    if (!hint) return set;
    const shape = state.tray[hint.trayIdx]?.shape;
    if (!shape) return set;
    for (const [dr, dc] of shape.cells) {
      set.add(`${hint.anchorR + dr},${hint.anchorC + dc}`);
    }
    return set;
  }, [hint, state.tray]);

  const dragShape = drag && drag.active ? state.tray[drag.trayIdx]?.shape : null;
  const boardCellSize = useMemo(() => {
    const w = gridRef.current?.clientWidth ?? 360;
    return Math.max(24, Math.floor((w - 28) / GRID_SIZE));
  }, [drag?.active]);

  return (
    <div className="wb-shell">
      <header className="wb-topbar">
        <div className="wb-topbar-left">
          <button type="button" className="wb-back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>首页</span>
          </button>
          <span className="wb-title-pill">木块拼图</span>
        </div>

        <div className="wb-topbar-actions">
          <button
            type="button"
            className="wb-action-btn"
            onClick={handleUndo}
            disabled={state.history.length === 0}
          >
            <Undo2 size={17} />
            <span>撤销</span>
          </button>
          <button type="button" className="wb-action-btn" onClick={handleHint}>
            <Lightbulb size={17} />
            <span>提示</span>
          </button>
          <button type="button" className="wb-action-btn" onClick={handleNewGame}>
            <PlusCircle size={17} />
            <span>新局</span>
          </button>
          <button
            type="button"
            className="wb-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      <main className="wb-main">
        <div className="wb-score-strip">
          <div className="wb-score-card">
            <span className="wb-score-lbl">当前得分</span>
            <span className="wb-score-val">{state.score}</span>
          </div>
          <div className="wb-score-card">
            <span className="wb-score-lbl">历史最高</span>
            <span className="wb-score-val">{state.bestScore}</span>
          </div>
          <div className="wb-score-card">
            <span className="wb-score-lbl">已消行列</span>
            <span className="wb-score-val">{state.linesCleared}</span>
          </div>
        </div>

        <div className="wb-board-wrap">
          <div className="wb-grid" ref={gridRef} role="grid" aria-label="木块拼图棋盘">
            {state.board.map((row, r) =>
              row.map((val, c) => {
                const key = `${r},${c}`;
                const isPreview = previewSets.cells.has(key);
                const isClearPreview =
                  previewSets.clearRows.has(r) || previewSets.clearCols.has(c);
                const isHint = hintCells.has(key);
                const isFlashing = flashingCells.has(key);

                const classes = [
                  'wb-cell',
                  val > 0 ? `wb-tile-tone-${val}` : '',
                  isPreview ? 'wb-cell--preview' : '',
                  isClearPreview ? 'wb-cell--clear-preview' : '',
                  isHint && !val ? 'wb-cell--hint' : '',
                  isFlashing ? 'wb-cell--flashing' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <button
                    key={key}
                    type="button"
                    className={classes}
                    onClick={() => handleBoardCellClick(r, c)}
                    aria-label={`第${r + 1}行第${c + 1}列`}
                  />
                );
              })
            )}
          </div>

          {comboBanner && (
            <div className="wb-combo-banner" key={comboBanner}>
              {comboBanner}
            </div>
          )}

          {floatGain && !comboBanner && (
            <div className="wb-float-gain" key={`${state.score}-${floatGain}`}>
              {floatGain}
            </div>
          )}
        </div>

        <div className="wb-tray" aria-label="待放置木块">
          {state.tray.map((piece, idx) => {
            const isSelected = selectedTrayIdx === idx;
            const isHint = hint?.trayIdx === idx;
            const isDraggingThis = drag?.active && drag.trayIdx === idx;
            return (
              <div
                key={piece.uid}
                className={[
                  'wb-tray-slot',
                  piece.used ? 'wb-tray-slot--used' : '',
                  isSelected ? 'wb-tray-slot--selected' : '',
                  isHint ? 'wb-tray-slot--hint' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{ opacity: isDraggingThis ? 0.25 : undefined }}
                onPointerDown={(e) => handleTrayPointerDown(e, idx)}
                onClick={() => handleTrayClick(idx)}
                role="button"
                tabIndex={piece.used ? -1 : 0}
                aria-label={`木块 ${idx + 1}`}
              >
                {!piece.used && <MiniShape shape={piece.shape} cellSize={20} />}
              </div>
            );
          })}
        </div>
      </main>

      {drag && dragShape && (
        <div
          className="wb-drag-ghost"
          style={{
            transform: `translate3d(${drag.x}px, ${
              drag.y - (drag.pointerType === 'touch' ? 64 : 0)
            }px, 0) translate(-50%, -50%)`,
          }}
        >
          <MiniShape shape={dragShape} cellSize={boardCellSize} />
        </div>
      )}

      {state.gameOver && (
        <div className="wb-modal-backdrop" role="dialog" aria-modal="true">
          <div className="wb-modal">
            <div className="wb-win-trophy" aria-hidden="true">
              <Trophy size={36} />
            </div>
            <h2 className="wb-modal-title">本局结束啦</h2>
            <p className="wb-modal-sub">
              没有放得下木块的空位了，发挥得很棒哦！
            </p>
            <div className="wb-win-stats">
              <div className="wb-win-stat-box">
                <span className="wb-win-stat-val">{state.score}</span>
                <span className="wb-win-stat-lbl">本局得分</span>
              </div>
              <div className="wb-win-stat-box">
                <span className="wb-win-stat-val">{state.bestScore}</span>
                <span className="wb-win-stat-lbl">历史最高</span>
              </div>
            </div>
            <div className="wb-modal-actions">
              {state.history.length > 0 && (
                <button
                  type="button"
                  className="wb-btn-secondary"
                  onClick={handleUndo}
                >
                  撤销一步
                </button>
              )}
              <button
                type="button"
                className="wb-btn-secondary"
                onClick={onBackHome}
              >
                返回首页
              </button>
              <button
                type="button"
                className="wb-btn-primary"
                onClick={handleNewGame}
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
