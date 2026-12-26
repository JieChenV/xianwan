import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lightbulb,
  PlusCircle,
  Shuffle,
  Snowflake,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BOARD_SIZE, CellPos, MatchState, TILE_LABELS, TileType } from './types';
import {
  applyWaveProgress,
  createNewMatchGame,
  findMatchRuns,
  findValidSwap,
  loadMatchState,
  resolveBoardStep,
  retryMatchLevel,
  saveMatchState,
  shuffleMatchBoard,
} from './engine';
import {
  playCardSelect,
  playCombo,
  playGentleNudge,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/match.css';

interface MatchGameProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackHome: () => void;
  onShowToast: (msg: string) => void;
}

const TileGlyph: React.FC<{ type: TileType }> = React.memo(({ type }) => {
  switch (type) {
    case 0:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <path d="M24 11 C24 6 29 5 32 7 C29 11 26 12 24 11 Z" fill="#3B8E5B" />
          <circle cx="24" cy="27" r="15" fill="#E85A4F" />
          <circle cx="19" cy="22" r="4" fill="#FF9E96" fillOpacity="0.65" />
        </svg>
      );
    case 1:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <ellipse cx="24" cy="27" rx="16" ry="14" fill="#F29436" />
          <ellipse cx="24" cy="13" rx="6" ry="3" fill="#4B9A5D" />
          <ellipse cx="18" cy="22" rx="4" ry="2.5" fill="#FFD194" fillOpacity="0.7" />
        </svg>
      );
    case 2:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <path d="M24 8 C37 12 40 28 24 41 C8 28 11 12 24 8 Z" fill="#2E9666" />
          <path d="M24 13 L24 37" stroke="#A7E8C7" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 3:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <path
            d="M24 7 C33 20 38 25 38 31 A14 14 0 1 1 10 31 C10 25 15 20 24 7 Z"
            fill="#2B67B2"
          />
          <circle cx="19" cy="30" r="3.5" fill="#B5D8FC" fillOpacity="0.8" />
        </svg>
      );
    case 4:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <circle cx="24" cy="14" r="7.5" fill="#9E5BA8" />
          <circle cx="34" cy="21" r="7.5" fill="#9E5BA8" />
          <circle cx="30" cy="33" r="7.5" fill="#9E5BA8" />
          <circle cx="18" cy="33" r="7.5" fill="#9E5BA8" />
          <circle cx="14" cy="21" r="7.5" fill="#9E5BA8" />
          <circle cx="24" cy="24" r="6" fill="#FDE047" />
        </svg>
      );
    case 5:
    default:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <polygon
            points="24,6 29.6,17.8 42.6,19.4 33,28.4 35.5,41.3 24,35 12.5,41.3 15,28.4 5.4,19.4 18.4,17.8"
            fill="#EBB328"
            stroke="#C98A12"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
});
TileGlyph.displayName = 'TileGlyph';

const wait = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

export const MatchGame: React.FC<MatchGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<MatchState>(
    () => loadMatchState() ?? createNewMatchGame(1)
  );
  const [selected, setSelected] = useState<CellPos | null>(null);
  const [hintPair, setHintPair] = useState<[CellPos, CellPos] | null>(null);
  const [clearingKeys, setClearingKeys] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [comboText, setComboText] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const dragStartRef = useRef<{ r: number; c: number; x: number; y: number } | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    saveMatchState(state);
  }, [state]);

  const performSwap = useCallback(
    async (a: CellPos, b: CellPos) => {
      if (busy || state.won || state.lost) return;
      if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return;

      const tileA = state.board[a.r]?.[a.c];
      const tileB = state.board[b.r]?.[b.c];
      if (!tileA || !tileB) return;

      setHintPair(null);
      setSelected(null);

      const swapped = state.board.map((row) => row.map((t) => (t ? { ...t } : null)));
      swapped[a.r][a.c] = tileB;
      swapped[b.r][b.c] = tileA;

      if (findMatchRuns(swapped).length === 0) {
        playGentleNudge();
        onShowToast('交换后没有三个连在一起的哦');
        return;
      }

      setBusy(true);
      let currBoard = swapped;
      let currIce = state.ice.map((row) => [...row]);
      let currScore = state.score;
      let currGoal = state.goal;
      let goalAchieved = false;
      let wave = 1;
      let swapTargets: CellPos[] = [a, b];
      const nextMovesLeft = Math.max(0, state.movesLeft - 1);

      setState((prev) => ({
        ...prev,
        board: currBoard,
        movesLeft: nextMovesLeft,
      }));

      while (mountedRef.current) {
        const res = resolveBoardStep(currBoard, state.mask, currIce, wave, swapTargets);
        if (!res.hadMatches) break;

        setClearingKeys(res.clearedKeys);
        playCombo(wave);
        if (wave >= 2) {
          setComboText(`连击 ×${wave}`);
          window.setTimeout(() => {
            if (mountedRef.current) setComboText(null);
          }, 560);
        }

        await wait(190);
        if (!mountedRef.current) return;

        currBoard = res.nextBoard;
        currIce = res.nextIce;
        currScore += res.gainedScore;
        const progress = applyWaveProgress(
          currGoal,
          currScore,
          res.clearedByType,
          res.iceCleared
        );
        currGoal = progress.goal;
        goalAchieved = progress.achieved;

        setClearingKeys(new Set());
        setState((prev) => ({
          ...prev,
          board: currBoard,
          ice: currIce,
          score: currScore,
          goal: currGoal,
        }));

        await wait(170);
        swapTargets = [];
        wave++;
      }

      if (!mountedRef.current) return;

      if (!findValidSwap(currBoard)) {
        currBoard = shuffleMatchBoard(currBoard, state.mask);
        onShowToast('已自动为您重新排列');
      }

      const won = goalAchieved;
      const lost = !won && nextMovesLeft <= 0;
      if (won) playWinFanfare();

      setState((prev) => ({
        ...prev,
        board: currBoard,
        ice: currIce,
        score: currScore,
        goal: currGoal,
        won,
        lost,
      }));
      setBusy(false);
    },
    [busy, state, onShowToast]
  );

  const handleCellClick = useCallback(
    (r: number, c: number) => {
      if (busy || state.won || state.lost) return;
      if (!state.mask[r]?.[c]) return;
      if (!selected) {
        playCardSelect();
        setSelected({ r, c });
        return;
      }
      if (selected.r === r && selected.c === c) {
        setSelected(null);
        return;
      }
      if (Math.abs(selected.r - r) + Math.abs(selected.c - c) === 1) {
        performSwap(selected, { r, c });
      } else {
        playCardSelect();
        setSelected({ r, c });
      }
    },
    [busy, selected, state.mask, state.won, state.lost, performSwap]
  );

  const handlePointerDown = (e: React.PointerEvent, r: number, c: number) => {
    if (busy || state.won || state.lost || !state.mask[r]?.[c]) return;
    dragStartRef.current = { r, c, x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start || busy) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) < 22) return;

    let tr = start.r;
    let tc = start.c;
    if (Math.abs(dx) > Math.abs(dy)) {
      tc += dx > 0 ? 1 : -1;
    } else {
      tr += dy > 0 ? 1 : -1;
    }
    if (
      tr >= 0 &&
      tr < BOARD_SIZE &&
      tc >= 0 &&
      tc < BOARD_SIZE &&
      state.mask[tr]?.[tc]
    ) {
      performSwap({ r: start.r, c: start.c }, { r: tr, c: tc });
    }
  };

  const handleHint = useCallback(() => {
    if (busy) return;
    const pair = findValidSwap(state.board);
    if (!pair) {
      setState((prev) => ({
        ...prev,
        board: shuffleMatchBoard(prev.board, prev.mask),
      }));
      onShowToast('已自动重排，再试试看');
      return;
    }
    playCardSelect();
    setSelected(null);
    setHintPair(pair);
  }, [busy, state.board, onShowToast]);

  const handleShuffle = useCallback(() => {
    if (busy || state.won || state.lost) return;
    playCardSelect();
    setHintPair(null);
    setSelected(null);
    setState((prev) => ({
      ...prev,
      board: shuffleMatchBoard(prev.board, prev.mask),
    }));
    onShowToast('已免费重新排列图案');
  }, [busy, state.won, state.lost, onShowToast]);

  const handleRetryCurrent = () => {
    setState((prev) => retryMatchLevel(prev));
    setSelected(null);
    setHintPair(null);
    setClearingKeys(new Set());
    setComboText(null);
    setShowNewModal(false);
    playCardSelect();
    onShowToast(`重新挑战第 ${state.level} 关「${state.mapName}」`);
  };

  const handleStartRandomLevel = (nextLevel: boolean) => {
    const fresh = createNewMatchGame(nextLevel ? state.level + 1 : state.level, {
      excludeMapId: state.mapId,
      excludeGoalType: state.goal.type,
    });
    setState(fresh);
    setSelected(null);
    setHintPair(null);
    setClearingKeys(new Set());
    setComboText(null);
    setShowNewModal(false);
    playCardSelect();
    const goalName =
      fresh.goal.type === 'collect'
        ? '收集水果'
        : fresh.goal.type === 'ice'
          ? '敲碎薄冰'
          : '挑战高分';
    onShowToast(`第 ${fresh.level} 关 · ${fresh.mapName}（${goalName}）`);
  };

  const goalLabel =
    state.goal.type === 'collect'
      ? '收集指定图案'
      : state.goal.type === 'ice'
        ? '敲碎全部薄冰'
        : '达成目标得分';

  return (
    <div className="mt-shell">
      <header className="mt-topbar">
        <div className="mt-topbar-left">
          <button type="button" className="mt-back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>首页</span>
          </button>
          <div className="mt-title-pill">
            <span>开心消消乐</span>
            <span className="mt-level-tag">第 {state.level} 关</span>
          </div>
        </div>

        <div className="mt-topbar-actions">
          <button type="button" className="mt-action-btn" onClick={handleHint}>
            <Lightbulb size={17} />
            <span>提示</span>
          </button>
          <button type="button" className="mt-action-btn" onClick={handleShuffle}>
            <Shuffle size={17} />
            <span>重排</span>
          </button>
          <button
            type="button"
            className="mt-action-btn"
            onClick={() => setShowNewModal(true)}
          >
            <PlusCircle size={17} />
            <span>新局</span>
          </button>
          <button
            type="button"
            className="mt-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      <main className="mt-main">
        <section className="mt-hud">
          <div className="mt-score-block">
            <div className="mt-hud-header">
              <span className="mt-map-badge">
                第 {state.level} 关 · {state.mapName}
              </span>
              <span className="mt-goal-sub">{goalLabel}</span>
            </div>

            {state.goal.type === 'collect' && (
              <div className="mt-collect-pills">
                {state.goal.items.map((item) => {
                  const done = item.collected >= item.target;
                  return (
                    <div
                      key={item.tileType}
                      className={`mt-collect-pill ${done ? 'mt-collect-pill--done' : ''}`}
                    >
                      <span className="mt-collect-icon">
                        <TileGlyph type={item.tileType} />
                      </span>
                      <span>
                        {done ? '✓ 已齐' : `${item.collected} / ${item.target}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {state.goal.type === 'ice' && (
              <>
                <div className="mt-score-row">
                  <span className="mt-score-label">
                    <Snowflake size={15} color="#2a7cb3" />
                    已破薄冰
                  </span>
                  <span className="mt-score-val mt-score-val--ice">
                    {state.goal.cleared} / {state.goal.total}
                  </span>
                </div>
                <div className="mt-progress-track">
                  <div
                    className="mt-progress-fill mt-progress-fill--ice"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((state.goal.cleared / Math.max(1, state.goal.total)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </>
            )}

            {state.goal.type === 'score' && (
              <>
                <div className="mt-score-row">
                  <span className="mt-score-label">目标得分</span>
                  <span className="mt-score-val">
                    {state.score} / {state.goal.target}
                  </span>
                </div>
                <div className="mt-progress-track">
                  <div
                    className="mt-progress-fill"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((state.score / Math.max(1, state.goal.target)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </>
            )}
          </div>

          <div className="mt-moves-box">
            <span className="mt-moves-val">{state.movesLeft}</span>
            <span className="mt-moves-lbl">剩余步数</span>
          </div>
        </section>

        <div className="mt-board-wrap">
          <div className="mt-grid" onPointerUp={handlePointerUp}>
            {state.board.map((row, r) =>
              row.map((tile, c) => {
                if (!state.mask[r]?.[c]) {
                  return <div key={`cut-${r}-${c}`} className="mt-cell-cutout" />;
                }
                if (!tile) {
                  return <div key={`e-${r}-${c}`} className="mt-cell-btn" />;
                }
                const key = `${r},${c}`;
                const isSelected = selected?.r === r && selected?.c === c;
                const isHint =
                  hintPair !== null &&
                  ((hintPair[0].r === r && hintPair[0].c === c) ||
                    (hintPair[1].r === r && hintPair[1].c === c));
                const isClearing = clearingKeys.has(key);
                const hasIce = (state.ice[r]?.[c] ?? 0) > 0;

                const classes = [
                  'mt-cell-btn',
                  hasIce ? 'mt-cell-btn--ice' : '',
                  isSelected ? 'mt-cell-btn--selected' : '',
                  isHint ? 'mt-cell-btn--hint' : '',
                  isClearing ? 'mt-cell-btn--clearing' : '',
                  tile.special === 'row' ? 'mt-cell-btn--special-row' : '',
                  tile.special === 'col' ? 'mt-cell-btn--special-col' : '',
                  tile.special === 'bomb' ? 'mt-cell-btn--special-bomb' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <button
                    key={tile.id}
                    type="button"
                    className={classes}
                    onPointerDown={(e) => handlePointerDown(e, r, c)}
                    onClick={() => handleCellClick(r, c)}
                    aria-label={`${TILE_LABELS[tile.type]}${hasIce ? '（薄冰）' : ''}`}
                  >
                    {hasIce && <span className="mt-ice-glint" aria-hidden="true" />}
                    <TileGlyph type={tile.type} />
                    {tile.special !== 'none' && (
                      <span className="mt-special-badge" aria-hidden="true">
                        {tile.special === 'row' ? '↔' : tile.special === 'col' ? '↕' : '✦'}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {comboText && (
            <div className="mt-combo-banner" key={comboText}>
              {comboText}
            </div>
          )}
        </div>

        <p className="mt-tip">
          每关随机切换地图与目标（收集水果 / 敲碎薄冰 / 达成得分）
        </p>
      </main>

      {showNewModal && (
        <div
          className="mt-modal-backdrop"
          onClick={() => setShowNewModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="mt-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="mt-modal-title">开启新的一局</h2>
            <p className="mt-modal-sub">
              可以选择重玩当前「{state.mapName}」，或随机换一张全新地图和目标！
            </p>
            <div className="mt-modal-actions mt-modal-actions--stack">
              <button
                type="button"
                className="mt-btn-primary"
                onClick={() => handleStartRandomLevel(false)}
              >
                随机换新关
              </button>
              <button
                type="button"
                className="mt-btn-secondary"
                onClick={handleRetryCurrent}
              >
                重玩本关
              </button>
              <button
                type="button"
                className="mt-btn-secondary"
                onClick={() => setShowNewModal(false)}
              >
                继续当前局
              </button>
            </div>
          </div>
        </div>
      )}

      {state.won && (
        <div className="mt-modal-backdrop" role="dialog" aria-modal="true">
          <div className="mt-modal">
            <div className="mt-win-trophy" aria-hidden="true">
              <Trophy size={38} />
            </div>
            <h2 className="mt-modal-title">第 {state.level} 关过关！</h2>
            <p className="mt-modal-sub">
              「{state.mapName}」轻松拿下，下一关换个新地图和新目标继续玩吧！
            </p>
            <div className="mt-win-stats">
              <div className="mt-win-stat-box">
                <span className="mt-win-stat-val">{state.score}</span>
                <span className="mt-win-stat-lbl">本关得分</span>
              </div>
              <div className="mt-win-stat-box">
                <span className="mt-win-stat-val">{state.movesLeft}</span>
                <span className="mt-win-stat-lbl">剩余步数</span>
              </div>
            </div>
            <div className="mt-modal-actions">
              <button type="button" className="mt-btn-secondary" onClick={onBackHome}>
                返回首页
              </button>
              <button
                type="button"
                className="mt-btn-primary"
                onClick={() => handleStartRandomLevel(true)}
              >
                下一关（随机新挑战）
              </button>
            </div>
          </div>
        </div>
      )}

      {state.lost && (
        <div className="mt-modal-backdrop" role="dialog" aria-modal="true">
          <div className="mt-modal">
            <h2 className="mt-modal-title">就差一点点啦</h2>
            <p className="mt-modal-sub">
              「{state.mapName}」步数用完啦，再试一次或者换个新关卡玩吧！
            </p>
            <div className="mt-modal-actions mt-modal-actions--stack">
              <button
                type="button"
                className="mt-btn-primary"
                onClick={handleRetryCurrent}
              >
                再试本关
              </button>
              <button
                type="button"
                className="mt-btn-secondary"
                onClick={() => handleStartRandomLevel(false)}
              >
                换个新关卡
              </button>
              <button
                type="button"
                className="mt-btn-secondary"
                onClick={onBackHome}
              >
                返回首页
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
