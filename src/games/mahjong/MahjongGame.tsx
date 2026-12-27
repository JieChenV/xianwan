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
import { MahjongTileFace } from './MahjongTileFace';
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

interface PendingMatch {
  a: GridPoint;
  b: GridPoint;
  path: GridPoint[];
  nextState: MahjongState;
  autoShuffled: boolean;
  gainedScore: number;
}

interface SparkleFx {
  id: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  size: number;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

let sparkleSeq = 1;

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
  const [pendingMatch, setPendingMatch] = useState<PendingMatch | null>(null);
  const [shakeKeys, setShakeKeys] = useState<Set<string>>(new Set());
  const [sparkles, setSparkles] = useState<SparkleFx[]>([]);
  const [comboBanner, setComboBanner] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [pickedDiff, setPickedDiff] = useState<MahjongDifficulty>(state.difficulty);
  const [wrapSize, setWrapSize] = useState<{ w: number; h: number }>({ w: 560, h: 600 });
  const [gridDims, setGridDims] = useState<{ w: number; h: number; gap: number }>({
    w: 420,
    h: 500,
    gap: 6,
  });

  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const matchTimerRef = useRef<number | null>(null);
  const pendingRef = useRef<PendingMatch | null>(null);
  const lastMatchTimeRef = useRef<number>(0);
  const comboCountRef = useRef<number>(0);

  useEffect(() => {
    pendingRef.current = pendingMatch;
  }, [pendingMatch]);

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
    const el = gridRef.current;
    if (!el) return;
    const measureGrid = () => {
      const style = window.getComputedStyle(el);
      const gap = parseFloat(style.columnGap || style.gap || '6') || 6;
      setGridDims({
        w: el.clientWidth || 420,
        h: el.clientHeight || 500,
        gap,
      });
    };
    measureGrid();
    const obs = new ResizeObserver(measureGrid);
    obs.observe(el);
    return () => obs.disconnect();
  }, [state.rows, state.cols, wrapSize]);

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
      if (matchTimerRef.current !== null) window.clearTimeout(matchTimerRef.current);
    };
  }, []);

  // Convert padded-grid point (0..rows+1, 0..cols+1) to exact pixel coords inside .mj-grid
  const toGridPixel = useCallback(
    (pt: GridPoint): { x: number; y: number } => {
      const { w, h, gap } = gridDims;
      const cellW = (w - gap * (state.cols - 1)) / state.cols;
      const cellH = (h - gap * (state.rows - 1)) / state.rows;
      const gutter = wrapSize.w <= 600 ? 7 : 10;

      let x: number;
      if (pt.c <= 0) x = -gutter;
      else if (pt.c >= state.cols + 1) x = w + gutter;
      else x = (pt.c - 1) * (cellW + gap) + cellW / 2;

      let y: number;
      if (pt.r <= 0) y = -gutter;
      else if (pt.r >= state.rows + 1) y = h + gutter;
      else y = (pt.r - 1) * (cellH + gap) + cellH / 2;

      return { x, y };
    },
    [gridDims, state.cols, state.rows, wrapSize.w]
  );

  const spawnMatchSparkles = useCallback(
    (a: GridPoint, b: GridPoint) => {
      const pts = [
        toGridPixel({ r: a.r + 1, c: a.c + 1 }),
        toGridPixel({ r: b.r + 1, c: b.c + 1 }),
      ];
      const next: SparkleFx[] = [];
      for (const p of pts) {
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.5;
          const dist = 18 + Math.random() * 24;
          next.push({
            id: `sp-${sparkleSeq++}`,
            x: p.x,
            y: p.y,
            tx: Math.round(Math.cos(ang) * dist),
            ty: Math.round(Math.sin(ang) * dist),
            size: 5 + Math.round(Math.random() * 4),
          });
        }
      }
      const ids = new Set(next.map((s) => s.id));
      setSparkles((prev) => [...prev, ...next]);
      window.setTimeout(() => {
        setSparkles((prev) => prev.filter((s) => !ids.has(s.id)));
      }, 440);
    },
    [toGridPixel]
  );

  const commitPendingNow = useCallback((): MahjongState => {
    const pm = pendingRef.current;
    if (!pm) return state;
    if (matchTimerRef.current !== null) {
      window.clearTimeout(matchTimerRef.current);
      matchTimerRef.current = null;
    }
    pendingRef.current = null;
    setPendingMatch(null);
    setState(pm.nextState);
    if (pm.autoShuffled) {
      onShowToast('🔄 没有可消的牌啦，已自动重新排列');
    }
    return pm.nextState;
  }, [state, onShowToast]);

  const handleTileClick = useCallback(
    (r: number, c: number) => {
      // If a previous pair is mid-pop, commit it instantly so fast taps never feel blocked!
      const activeState = pendingRef.current ? commitPendingNow() : state;
      const cell = activeState.grid[r]?.[c];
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

      const firstCell = activeState.grid[selected.r]?.[selected.c];
      if (!firstCell || firstCell.kindKey !== cell.kindKey) {
        playCardSelect();
        setSelected({ r, c });
        return;
      }

      // Compute combo streak (within 4.5s of previous match)
      const now = Date.now();
      const nextCombo =
        lastMatchTimeRef.current > 0 && now - lastMatchTimeRef.current < 4500
          ? comboCountRef.current + 1
          : 1;

      const res = executeMatch(activeState, selected, { r, c }, nextCombo);
      if (!res) {
        playGentleNudge();
        const k1 = `${selected.r},${selected.c}`;
        const k2 = `${r},${c}`;
        setShakeKeys(new Set([k1, k2]));
        window.setTimeout(() => setShakeKeys(new Set()), 340);
        setSelected({ r, c });
        return;
      }

      lastMatchTimeRef.current = now;
      comboCountRef.current = nextCombo;

      setSelected(null);
      spawnMatchSparkles(selected, { r, c });

      if (res.state.won) {
        playWinFanfare();
      } else {
        playCombo(Math.min(8, nextCombo));
        if (nextCombo >= 2) {
          setComboBanner(
            nextCombo === 2
              ? '✨ 连消 ×2'
              : nextCombo === 3
                ? '🌟 手气真旺 ×3'
                : `🔥 势如破竹 ×${nextCombo}`
          );
          window.setTimeout(() => setComboBanner(null), 1200);
        }
      }

      const pm: PendingMatch = {
        a: selected,
        b: { r, c },
        path: res.path,
        nextState: res.state,
        autoShuffled: res.autoShuffled,
        gainedScore: res.gainedScore,
      };
      pendingRef.current = pm;
      setPendingMatch(pm);

      if (matchTimerRef.current !== null) window.clearTimeout(matchTimerRef.current);
      matchTimerRef.current = window.setTimeout(() => {
        matchTimerRef.current = null;
        pendingRef.current = null;
        setPendingMatch(null);
        setState(pm.nextState);
        if (pm.autoShuffled) {
          onShowToast('没有可消的牌啦，已自动为您重新排列');
        }
      }, 270);
    },
    [selected, state, commitPendingNow, spawnMatchSparkles, onShowToast]
  );

  const handleHint = useCallback(() => {
    const activeState = pendingRef.current ? commitPendingNow() : state;
    setSelected(null);
    const pair = findAvailablePair(activeState.grid);
    if (!pair) {
      playGentleNudge();
      onShowToast('已自动重排，再试试看');
      setState((prev) => ({ ...prev, grid: shuffleRemainingTiles(prev.grid) }));
      return;
    }
    playCardSelect();
    setHintPair([pair.a, pair.b]);
  }, [state, commitPendingNow, onShowToast]);

  const handleShuffle = useCallback(() => {
    const activeState = pendingRef.current ? commitPendingNow() : state;
    if (activeState.won || activeState.pairsLeft < 1) return;
    playCardSelect();
    setSelected(null);
    setHintPair(null);
    setState((prev) => ({ ...prev, grid: shuffleRemainingTiles(prev.grid) }));
    onShowToast('已免费为您重新排列麻将');
  }, [state, commitPendingNow, onShowToast]);

  const handleUndo = useCallback(() => {
    const activeState = pendingRef.current ? commitPendingNow() : state;
    const prev = undoMahjong(activeState);
    if (!prev) return;
    playCardSelect();
    setSelected(null);
    setHintPair(null);
    comboCountRef.current = 0;
    setState(prev);
  }, [state, commitPendingNow]);

  const handleStartNew = useCallback(
    (difficulty: MahjongDifficulty, nextLevel = false) => {
      if (matchTimerRef.current !== null) {
        window.clearTimeout(matchTimerRef.current);
        matchTimerRef.current = null;
      }
      pendingRef.current = null;
      setPendingMatch(null);
      comboCountRef.current = 0;
      lastMatchTimeRef.current = 0;

      const fresh = createNewMahjongGame(difficulty, {
        level: nextLevel ? state.level + 1 : state.level,
        excludeShapeId: state.shapeId,
        carryScore: nextLevel ? state.score : 0,
      });
      setState(fresh);
      setSelected(null);
      setHintPair(null);
      setShowNewModal(false);
      playCardSelect();
    },
    [state.level, state.shapeId, state.score]
  );

  // Exact pixel polyline points & endpoints for the glowing connection line
  const lineData = useMemo(() => {
    if (!pendingMatch || pendingMatch.path.length < 2) return null;
    const pixelPts = pendingMatch.path.map(toGridPixel);
    return {
      points: pixelPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      start: pixelPts[0],
      end: pixelPts[pixelPts.length - 1],
    };
  }, [pendingMatch, toGridPixel]);

  // Mathematically fit every shape (5x7 to 8x8) strictly inside the visible board area
  const boardFrameWidth = useMemo(() => {
    const isNarrow = wrapSize.w <= 600;
    const padOuter = isNarrow ? 28 : 40; // generous frame padding for clean outer-border lines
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
            <span className="mj-stat-label">得分</span>
            <span className="mj-stat-value">{state.score}</span>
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
        <span className="mj-score-badge">得分 {state.score}</span>
      </div>

      <main className="mj-board-wrap" ref={boardWrapRef}>
        <div className="mj-board-frame" style={{ width: `${boardFrameWidth}px` }}>
          <div
            ref={gridRef}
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
                const isMatching =
                  pendingMatch !== null &&
                  ((pendingMatch.a.r === r && pendingMatch.a.c === c) ||
                    (pendingMatch.b.r === r && pendingMatch.b.c === c));
                const isShaking = shakeKeys.has(`${r},${c}`);

                return (
                  <div key={cell.id} className="mj-cell">
                    <button
                      type="button"
                      className={[
                        'mj-tile',
                        isSelected ? 'mj-tile--selected' : '',
                        isHint ? 'mj-tile--hint' : '',
                        isMatching ? 'mj-tile--matching' : '',
                        isShaking ? 'mj-tile--shake' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => handleTileClick(r, c)}
                      aria-label={`${kind?.label ?? ''}${kind?.subLabel ?? ''}`}
                    >
                      <MahjongTileFace kindKey={cell.kindKey} />
                    </button>
                  </div>
                );
              })
            )}

            {/* Pixel-accurate dual-layer glowing SVG connection line */}
            {lineData && (
              <svg
                className="mj-line-svg"
                viewBox={`0 0 ${gridDims.w} ${gridDims.h}`}
                aria-hidden="true"
              >
                <polyline className="mj-line-glow" points={lineData.points} />
                <polyline className="mj-line-core" points={lineData.points} />
                <circle
                  className="mj-line-dot"
                  cx={lineData.start.x}
                  cy={lineData.start.y}
                  r={6}
                />
                <circle
                  className="mj-line-dot"
                  cx={lineData.end.x}
                  cy={lineData.end.y}
                  r={6}
                />
              </svg>
            )}

            {/* Sparkle bursts at matched tiles */}
            {sparkles.length > 0 && (
              <div className="mj-fx-layer" aria-hidden="true">
                {sparkles.map((sp) => (
                  <span
                    key={sp.id}
                    className="mj-sparkle"
                    style={
                      {
                        left: `${sp.x}px`,
                        top: `${sp.y}px`,
                        width: `${sp.size}px`,
                        height: `${sp.size}px`,
                        '--tx': `${sp.tx}px`,
                        '--ty': `${sp.ty}px`,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}
          </div>

          {comboBanner && (
            <div className="mj-combo-banner" key={comboBanner}>
              {comboBanner}
            </div>
          )}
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
            <p className="mj-modal-sub">选择难度</p>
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
            <h2 className="mj-modal-title">
              第 {state.level} 关「{state.shapeName}」完成！
            </h2>
            <p className="mj-modal-sub">全部麻将已消除！</p>
            <div className="mj-win-stats">
              <div className="mj-win-stat-box">
                <span className="mj-win-stat-val">{state.score}</span>
                <span className="mj-win-stat-lbl">当前得分</span>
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
                下一关
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
