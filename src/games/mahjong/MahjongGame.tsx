import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lightbulb,
  PlusCircle,
  Shuffle,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GridPoint,
  MAHJONG_DIFF_META,
  MahjongDifficulty,
  MahjongState,
  TILE_KIND_MAP,
} from './types';
import {
  createNewMahjongGame,
  executeMatch,
  findAvailablePair,
  loadMahjongState,
  saveMahjongState,
  shuffleRemainingTiles,
  undoMahjong,
} from './engine';
import {
  playCardSelect,
  playCombo,
  playGentleNudge,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/mahjong.css';

interface MahjongGameProps {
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

export const MahjongGame: React.FC<MahjongGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<MahjongState>(
    () => loadMahjongState() ?? createNewMahjongGame('all', { level: 1 })
  );
  const [selected, setSelected] = useState<GridPoint | null>(null);
  const [hintPair, setHintPair] = useState<[GridPoint, GridPoint] | null>(null);
  const [activeLine, setActiveLine] = useState<GridPoint[] | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [pickedDiff, setPickedDiff] = useState<MahjongDifficulty>(state.difficulty);
  const [wrapSize, setWrapSize] = useState<{ w: number; h: number }>({ w: 560, h: 600 });
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const lineTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = boardWrapRef.current;
    if (!el) return;
    const measure = () => {
      setWrapSize({ w: el.clientWidth || 560, h: el.clientHeight || 600 });
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    saveMahjongState(state);
  }, [state]);

  useEffect(() => {
    if (state.won || showNewModal) return;
    const timer = window.setInterval(() => {
      setState((prev) => ({ ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state.won, showNewModal]);

  useEffect(() => {
    return () => {
      if (lineTimerRef.current !== null) window.clearTimeout(lineTimerRef.current);
    };
  }, []);

  const showMatchLine = useCallback((path: GridPoint[]) => {
    setActiveLine(path);
    if (lineTimerRef.current !== null) window.clearTimeout(lineTimerRef.current);
    lineTimerRef.current = window.setTimeout(() => {
      setActiveLine(null);
      lineTimerRef.current = null;
    }, 320);
  }, []);

  const handleTileClick = useCallback(
    (r: number, c: number) => {
      const cell = state.grid[r]?.[c];
      if (!cell) return;
      setHintPair(null);

      if (!selected) {
        playCardSelect();
        setSelected({ r, c });
        return;
      }

      if (selected.r === r && selected.c === c) {
        setSelected(null);
        return;
      }

      const firstCell = state.grid[selected.r]?.[selected.c];
      if (!firstCell || firstCell.kindKey !== cell.kindKey) {
        playCardSelect();
        setSelected({ r, c });
        return;
      }

      const res = executeMatch(state, selected, { r, c });
      if (!res) {
        playGentleNudge();
        onShowToast('这两张牌之间转弯太多或被挡住啦');
        setSelected({ r, c });
        return;
      }

      showMatchLine(res.path);
      setSelected(null);
      setState(res.state);

      if (res.state.won) {
        playWinFanfare();
      } else {
        playCombo(res.state.moves % 6);
        if (res.autoShuffled) {
          onShowToast('没有可消的牌啦，已自动为您重新排列');
        }
      }
    },
    [selected, state, showMatchLine, onShowToast]
  );

  const handleHint = useCallback(() => {
    setSelected(null);
    const pair = findAvailablePair(state.grid);
    if (!pair) {
      playGentleNudge();
      onShowToast('已自动重排，再试试看');
      setState((prev) => ({ ...prev, grid: shuffleRemainingTiles(prev.grid) }));
      return;
    }
    playCardSelect();
    setHintPair([pair.a, pair.b]);
  }, [state.grid, onShowToast]);

  const handleShuffle = useCallback(() => {
    if (state.won || state.pairsLeft < 1) return;
    playCardSelect();
    setSelected(null);
    setHintPair(null);
    setState((prev) => ({ ...prev, grid: shuffleRemainingTiles(prev.grid) }));
    onShowToast('已免费为您重新排列麻将');
  }, [state.won, state.pairsLeft, onShowToast]);

  const handleUndo = useCallback(() => {
    const prev = undoMahjong(state);
    if (!prev) return;
    playCardSelect();
    setSelected(null);
    setHintPair(null);
    setState(prev);
  }, [state]);

  const handleStartNew = useCallback(
    (difficulty: MahjongDifficulty, nextLevel = false) => {
      const fresh = createNewMahjongGame(difficulty, {
        level: nextLevel ? state.level + 1 : state.level,
        excludeShapeId: state.shapeId,
      });
      setState(fresh);
      setSelected(null);
      setHintPair(null);
      setActiveLine(null);
      setShowNewModal(false);
      playCardSelect();
      onShowToast(`第 ${fresh.level} 关 · 新造型「${fresh.shapeName}」`);
    },
    [state.level, state.shapeId, onShowToast]
  );

  const lineSvgPoints = useMemo(() => {
    if (!activeLine) return '';
    return activeLine.map((pt) => `${pt.c - 0.5},${pt.r - 0.5}`).join(' ');
  }, [activeLine]);

  // Mathematically fit every shape (5x7 to 8x8) strictly inside the visible board area
  const boardFrameWidth = useMemo(() => {
    const isNarrow = wrapSize.w <= 600;
    const padOuter = isNarrow ? 20 : 28; // frame padding + border
    const gap = isNarrow ? 4 : 6;
    const availW = Math.max(200, wrapSize.w - (isNarrow ? 16 : 24));
    const availH = Math.max(200, wrapSize.h - (isNarrow ? 18 : 24));

    const maxTileH = (availH - padOuter - gap * (state.rows - 1)) / state.rows;
    const maxTileW = Math.min(
      maxTileH * 0.8, // keep 4:5 tile aspect ratio
      (availW - padOuter - gap * (state.cols - 1)) / state.cols
    );
    const frameW = Math.floor(maxTileW * state.cols + gap * (state.cols - 1) + padOuter);
    return Math.max(200, Math.min(680, frameW));
  }, [wrapSize, state.rows, state.cols]);

  return (
    <div className="mj-shell">
      <header className="mj-topbar">
        <div className="mj-topbar-left">
          <button type="button" className="mj-back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>首页</span>
          </button>
          <div className="mj-title-pill">
            <span>麻将连连看</span>
            <span className="mj-size-tag">第 {state.level} 关</span>
          </div>
        </div>

        <div className="mj-stats">
          <div className="mj-stat-item">
            <span className="mj-stat-label">剩余</span>
            <span className="mj-stat-value">{state.pairsLeft} 对</span>
          </div>
          <div className="mj-stat-item">
            <span className="mj-stat-label">步数</span>
            <span className="mj-stat-value">{state.moves}</span>
          </div>
          <div className="mj-stat-item">
            <span className="mj-stat-label">用时</span>
            <span className="mj-stat-value">{formatDuration(state.elapsedSeconds)}</span>
          </div>
        </div>

        <div className="mj-topbar-actions">
          <button
            type="button"
            className="mj-action-btn"
            onClick={handleUndo}
            disabled={state.history.length === 0}
          >
            <Undo2 size={17} />
            <span>撤销</span>
          </button>
          <button type="button" className="mj-action-btn" onClick={handleHint}>
            <Lightbulb size={17} />
            <span>提示</span>
          </button>
          <button type="button" className="mj-action-btn" onClick={handleShuffle}>
            <Shuffle size={17} />
            <span>重排</span>
          </button>
          <button
            type="button"
            className="mj-action-btn"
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
            className="mj-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      <div className="mj-status-bar">
        <span className="mj-shape-badge">
          第 {state.level} 关 · {state.shapeName}
        </span>
        <span className="mj-pairs-badge">剩余 {state.pairsLeft} 对</span>
      </div>

      <main className="mj-board-wrap" ref={boardWrapRef}>
        <div className="mj-board-frame" style={{ width: `${boardFrameWidth}px` }}>
          <div
            className={`mj-grid ${state.cols >= 7 ? 'mj-grid--dense' : ''}`}
            style={{ gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))` }}
          >
            {state.grid.map((row, r) =>
              row.map((cell, c) => {
                if (!cell) {
                  return <div key={`empty-${r}-${c}`} className="mj-cell" />;
                }
                const kind = TILE_KIND_MAP[cell.kindKey];
                const isSelected = selected?.r === r && selected?.c === c;
                const isHint =
                  hintPair !== null &&
                  ((hintPair[0].r === r && hintPair[0].c === c) ||
                    (hintPair[1].r === r && hintPair[1].c === c));

                return (
                  <div key={cell.id} className="mj-cell">
                    <button
                      type="button"
                      className={[
                        'mj-tile',
                        cell.kindKey === 'h_bai' ? 'mj-tile--bai' : '',
                        isSelected ? 'mj-tile--selected' : '',
                        isHint ? 'mj-tile--hint' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      style={{ color: kind?.color ?? '#1f2937' }}
                      onClick={() => handleTileClick(r, c)}
                      aria-label={`${kind?.label ?? ''}${kind?.subLabel ?? ''}`}
                    >
                      <span className="mj-tile-main">{kind?.label}</span>
                      {kind?.subLabel && (
                        <span className="mj-tile-sub">{kind.subLabel}</span>
                      )}
                    </button>
                  </div>
                );
              })
            )}

            {activeLine && (
              <svg
                className="mj-line-svg"
                viewBox={`0 0 ${state.cols} ${state.rows}`}
                preserveAspectRatio="none"
              >
                <polyline className="mj-line-path" points={lineSvgPoints} />
              </svg>
            )}
          </div>
        </div>
      </main>

      {showNewModal && (
        <div
          className="mj-modal-backdrop"
          onClick={() => setShowNewModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="mj-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="mj-modal-title">开启新的一关</h2>
            <p className="mj-modal-sub">每次新开一局都会随机换一种吉祥摆盘造型</p>
            <div className="mj-size-list">
              {(['all', 'easy', 'normal', 'hard'] as MahjongDifficulty[]).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  className={`mj-size-option ${
                    pickedDiff === diff ? 'mj-size-option--active' : ''
                  }`}
                  onClick={() => setPickedDiff(diff)}
                >
                  <div className="mj-size-option-title">
                    {MAHJONG_DIFF_META[diff].label}
                  </div>
                  <div className="mj-size-option-desc">
                    {MAHJONG_DIFF_META[diff].desc}
                  </div>
                </button>
              ))}
            </div>
            <div className="mj-modal-actions">
              <button
                type="button"
                className="mj-btn-secondary"
                onClick={() => setShowNewModal(false)}
              >
                继续当前局
              </button>
              <button
                type="button"
                className="mj-btn-primary"
                onClick={() => handleStartNew(pickedDiff, false)}
              >
                随机开新局
              </button>
            </div>
          </div>
        </div>
      )}

      {state.won && (
        <div className="mj-modal-backdrop" role="dialog" aria-modal="true">
          <div className="mj-modal">
            <div className="mj-win-trophy" aria-hidden="true">
              <Trophy size={38} />
            </div>
            <h2 className="mj-modal-title">
              第 {state.level} 关「{state.shapeName}」完成！
            </h2>
            <p className="mj-modal-sub">眼明手快，下一关换个新图形继续玩吧！</p>
            <div className="mj-win-stats">
              <div className="mj-win-stat-box">
                <span className="mj-win-stat-val">{state.moves}</span>
                <span className="mj-win-stat-lbl">消除步数</span>
              </div>
              <div className="mj-win-stat-box">
                <span className="mj-win-stat-val">
                  {formatDuration(state.elapsedSeconds)}
                </span>
                <span className="mj-win-stat-lbl">用时</span>
              </div>
            </div>
            <div className="mj-modal-actions">
              <button type="button" className="mj-btn-secondary" onClick={onBackHome}>
                返回首页
              </button>
              <button
                type="button"
                className="mj-btn-primary"
                onClick={() => handleStartNew(state.difficulty, true)}
              >
                下一关（换新图形）
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
