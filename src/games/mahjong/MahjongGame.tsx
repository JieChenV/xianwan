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
  MAHJONG_SIZE_META,
  MahjongSize,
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
    () => loadMahjongState() ?? createNewMahjongGame('easy')
  );
  const [selected, setSelected] = useState<GridPoint | null>(null);
  const [hintPair, setHintPair] = useState<[GridPoint, GridPoint] | null>(null);
  const [activeLine, setActiveLine] = useState<GridPoint[] | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [pickedSize, setPickedSize] = useState<MahjongSize>(state.size);
  const lineTimerRef = useRef<number | null>(null);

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
    (size: MahjongSize) => {
      const fresh = createNewMahjongGame(size);
      setState(fresh);
      setSelected(null);
      setHintPair(null);
      setActiveLine(null);
      setShowNewModal(false);
      playCardSelect();
      onShowToast(`已开启新局（${MAHJONG_SIZE_META[size].label}）`);
    },
    [onShowToast]
  );

  const lineSvgPoints = useMemo(() => {
    if (!activeLine) return '';
    // Map padded coords (0..rows+1, 0..cols+1) to SVG viewBox (0..cols, 0..rows)
    return activeLine
      .map((pt) => `${pt.c - 0.5},${pt.r - 0.5}`)
      .join(' ');
  }, [activeLine]);

  // Keep tiles nicely sized to fit vertically inside viewport
  const boardMaxWidth = useMemo(() => {
    if (state.rows === 10) return 380;
    if (state.rows === 8) return 440;
    return 500;
  }, [state.rows]);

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
            <span className="mj-size-tag">
              {MAHJONG_SIZE_META[state.size].shortLabel}
            </span>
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
              setPickedSize(state.size);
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
        <span>剩余 {state.pairsLeft} 对</span>
        <span>·</span>
        <span>点选两张相同麻将（最多转两次弯）即可消除</span>
      </div>

      <main className="mj-board-wrap">
        <div className="mj-board-frame" style={{ maxWidth: `${boardMaxWidth}px` }}>
          <div
            className="mj-grid"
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
            <h2 className="mj-modal-title">选择牌局大小</h2>
            <p className="mj-modal-sub">轻松模式字最大，最适合休闲解闷哦</p>
            <div className="mj-size-list">
              {(['easy', 'normal', 'hard'] as MahjongSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`mj-size-option ${
                    pickedSize === sz ? 'mj-size-option--active' : ''
                  }`}
                  onClick={() => setPickedSize(sz)}
                >
                  <div className="mj-size-option-title">
                    {MAHJONG_SIZE_META[sz].label}
                  </div>
                  <div className="mj-size-option-desc">
                    {MAHJONG_SIZE_META[sz].desc}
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
                onClick={() => handleStartNew(pickedSize)}
              >
                开始新局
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
            <h2 className="mj-modal-title">全部配对完成！</h2>
            <p className="mj-modal-sub">眼明手快，真是太厉害啦！</p>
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
                onClick={() => handleStartNew(state.size)}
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
