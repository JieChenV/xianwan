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
import {
  DIFFICULTY_META,
  Difficulty,
  HintResult,
  SUIT_COLOR,
  SUIT_SYMBOL,
  SpiderState,
} from './types';
import {
  canDropOnColumn,
  createNewGame,
  dealFromStock,
  executeMove,
  findBestDestination,
  findHint,
  isMovableRun,
  loadSpiderState,
  saveSpiderState,
  undoMove,
} from './engine';
import { PlayingCard } from './PlayingCard';
import {
  playCardMove,
  playCardSelect,
  playDeal,
  playGentleNudge,
  playSequenceComplete,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/spider.css';

interface SpiderGameProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackHome: () => void;
  onShowToast: (msg: string) => void;
}

interface Selection {
  col: number;
  cardIndex: number;
}

interface DragState {
  fromCol: number;
  cardIndex: number;
  pointerId: number;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  currentX: number;
  currentY: number;
  cardWidth: number;
  faceUpStep: number;
  active: boolean;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const SpiderGame: React.FC<SpiderGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<SpiderState>(() => loadSpiderState() ?? createNewGame(1));
  const [selection, setSelection] = useState<Selection | null>(null);
  const [hint, setHint] = useState<HintResult | null>(null);
  const [emptyWarnCols, setEmptyWarnCols] = useState<number[]>([]);
  const [showNewGameModal, setShowNewGameModal] = useState(false);
  const [pickedDifficulty, setPickedDifficulty] = useState<Difficulty>(state.difficulty);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [boardHeight, setBoardHeight] = useState<number>(560);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const colRefs = useRef<(HTMLDivElement | null)[]>([]);
  const suppressClickRef = useRef(false);

  // Measure board height for smart vertical compression so tall columns never clip
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const updateHeight = () => {
      setBoardHeight(el.clientHeight || 560);
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Persist progress automatically
  useEffect(() => {
    saveSpiderState(state);
  }, [state]);

  // Gentle timer while playing
  useEffect(() => {
    if (state.won || showNewGameModal) return;
    const timer = window.setInterval(() => {
      setState((prev) => ({ ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state.won, showNewGameModal]);

  // Compute dynamic vertical offsets per column
  const columnMetrics = useMemo(() => {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 600;
    const estCardHeight = isNarrow ? 54 : 118;
    const usableHeight = Math.max(240, boardHeight - estCardHeight - 16);

    return state.columns.map((col) => {
      let downCount = 0;
      let upCount = 0;
      for (let i = 0; i < col.length - 1; i++) {
        if (col[i].faceUp) upCount++;
        else downCount++;
      }

      const maxDown = isNarrow ? 7 : 11;
      const maxUp = isNarrow ? 21 : 30;
      const idealTotal = downCount * maxDown + upCount * maxUp;

      if (idealTotal <= usableHeight || idealTotal === 0) {
        return { downStep: maxDown, upStep: maxUp };
      }

      const ratio = usableHeight / idealTotal;
      return {
        downStep: Math.max(4, Math.floor(maxDown * ratio)),
        upStep: Math.max(isNarrow ? 12 : 16, Math.floor(maxUp * ratio)),
      };
    });
  }, [state.columns, boardHeight]);

  const applyMove = useCallback(
    (fromCol: number, cardIndex: number, toCol: number) => {
      const result = executeMove(state, fromCol, cardIndex, toCol);
      if (!result) return false;

      setState(result.state);
      setSelection(null);
      setHint(null);
      setEmptyWarnCols([]);

      if (result.state.won) {
        playWinFanfare();
      } else if (result.completedCount > 0) {
        playSequenceComplete();
        onShowToast('太棒了！收齐了一整套牌！');
      } else {
        playCardMove();
      }
      return true;
    },
    [state, onShowToast]
  );

  const handleDeal = useCallback(() => {
    if (state.won) return;
    setSelection(null);
    setHint(null);

    const res = dealFromStock(state);
    if (!res.ok) {
      playGentleNudge();
      if (res.reason === 'EMPTY_COLUMN' && res.emptyCols) {
        setEmptyWarnCols(res.emptyCols);
        onShowToast('请先把空列填满，再点击发牌哦');
        window.setTimeout(() => setEmptyWarnCols([]), 1800);
      } else {
        onShowToast('牌堆已经全部发完啦');
      }
      return;
    }

    setState(res.state);
    if (res.state.won) {
      playWinFanfare();
    } else if (res.completedCount > 0) {
      playSequenceComplete();
      onShowToast('发牌正好凑齐了一整套！');
    } else {
      playDeal();
    }
  }, [state, onShowToast]);

  const handleUndo = useCallback(() => {
    const prev = undoMove(state);
    if (!prev) return;
    playCardSelect();
    setState(prev);
    setSelection(null);
    setHint(null);
  }, [state]);

  const handleHint = useCallback(() => {
    setSelection(null);
    const nextHint = findHint(state);
    if (nextHint.type === 'none') {
      playGentleNudge();
      onShowToast('暂时没有发现可移动的牌，可以试试撤销一步');
      setHint(null);
      return;
    }
    playCardSelect();
    setHint(nextHint);
    if (nextHint.type === 'deal') {
      onShowToast('提示：可以点击右上角「发牌」');
    }
  }, [state, onShowToast]);

  const handleStartNewGame = useCallback(
    (diff: Difficulty) => {
      const fresh = createNewGame(diff);
      setState(fresh);
      setSelection(null);
      setHint(null);
      setEmptyWarnCols([]);
      setShowNewGameModal(false);
      playDeal();
      onShowToast(`已开启新一局（${DIFFICULTY_META[diff].shortLabel}）`);
    },
    [onShowToast]
  );

  // Tap / Click interaction:
  // 1. If a run is already selected and user taps another column -> try moving there.
  // 2. If user taps the SAME already-selected card -> smart auto-move to best valid column!
  // 3. Otherwise, select the tapped movable card (or gently nudge if locked).
  const handleCardClick = useCallback(
    (colIdx: number, cardIdx: number) => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        return;
      }
      setHint(null);

      // If something is already selected
      if (selection) {
        if (selection.col === colIdx && selection.cardIndex === cardIdx) {
          // Second tap on same card -> auto-move to best destination
          const bestCol = findBestDestination(state.columns, selection.col, selection.cardIndex);
          if (bestCol !== null) {
            applyMove(selection.col, selection.cardIndex, bestCol);
          } else {
            setSelection(null);
            playGentleNudge();
            onShowToast('这张牌暂时没有合适的位置可以放哦');
          }
          return;
        }

        // Try placing selected cards onto tapped column
        if (selection.col !== colIdx) {
          const moved = applyMove(selection.col, selection.cardIndex, colIdx);
          if (moved) return;
        }
      }

      // Otherwise select tapped card if movable
      const column = state.columns[colIdx];
      if (isMovableRun(column, cardIdx)) {
        playCardSelect();
        setSelection({ col: colIdx, cardIndex: cardIdx });
      } else if (column[cardIdx]?.faceUp) {
        playGentleNudge();
        setSelection(null);
        onShowToast('只有同花色连续递减的牌才能一起移动哦');
      }
    },
    [selection, state.columns, applyMove, onShowToast]
  );

  const handleEmptyColumnClick = useCallback(
    (colIdx: number) => {
      if (!selection) return;
      applyMove(selection.col, selection.cardIndex, colIdx);
    },
    [selection, applyMove]
  );

  // Smooth Pointer Drag-and-Drop (works for mouse & touch)
  const handleCardPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, colIdx: number, cardIdx: number) => {
      if (e.button !== 0) return;
      const column = state.columns[colIdx];
      if (!isMovableRun(column, cardIdx)) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const metrics = columnMetrics[colIdx];

      setDrag({
        fromCol: colIdx,
        cardIndex: cardIdx,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top,
        currentX: e.clientX,
        currentY: e.clientY,
        cardWidth: rect.width,
        faceUpStep: metrics.upStep,
        active: false,
      });
    },
    [state.columns, columnMetrics]
  );

  useEffect(() => {
    if (!drag) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const movedEnough = drag.active || Math.hypot(dx, dy) > 7;

      if (movedEnough && !drag.active) {
        setSelection(null);
        setHint(null);
      }

      setDrag((prev) =>
        prev
          ? {
              ...prev,
              currentX: e.clientX,
              currentY: e.clientY,
              active: movedEnough,
            }
          : null
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;

      if (drag.active) {
        suppressClickRef.current = true;
        // Find which column the pointer/card center is over
        const cardCenterX = e.clientX - drag.offsetX + drag.cardWidth / 2;
        let targetCol: number | null = null;
        let bestDist = Infinity;

        for (let i = 0; i < 10; i++) {
          const el = colRefs.current[i];
          if (!el) continue;
          const r = el.getBoundingClientRect();
          if (cardCenterX >= r.left - 8 && cardCenterX <= r.right + 8) {
            const dist = Math.abs(cardCenterX - (r.left + r.width / 2));
            if (dist < bestDist) {
              bestDist = dist;
              targetCol = i;
            }
          }
        }

        if (targetCol !== null && targetCol !== drag.fromCol) {
          const moved = applyMove(drag.fromCol, drag.cardIndex, targetCol);
          if (!moved) {
            playGentleNudge();
          }
        }
      }

      setDrag(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [drag, applyMove]);

  // Valid target columns for currently selected or dragged card
  const validTargets = useMemo(() => {
    const activeSource =
      drag && drag.active
        ? { col: drag.fromCol, cardIndex: drag.cardIndex }
        : selection;
    if (!activeSource) return new Set<number>();

    const head = state.columns[activeSource.col]?.[activeSource.cardIndex];
    if (!head) return new Set<number>();

    const targets = new Set<number>();
    for (let i = 0; i < 10; i++) {
      if (i === activeSource.col) continue;
      if (canDropOnColumn(head, state.columns[i])) {
        targets.add(i);
      }
    }
    return targets;
  }, [drag, selection, state.columns]);

  const dealsLeft = Math.floor(state.stock.length / 10);

  return (
    <div className="sp-shell">
      {/* Top Toolbar */}
      <header className="sp-topbar">
        <div className="sp-topbar-left">
          <button type="button" className="sp-back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>首页</span>
          </button>

          <div className="sp-title-pill">
            <span>蜘蛛纸牌</span>
            <span className="sp-diff-tag">{DIFFICULTY_META[state.difficulty].shortLabel}</span>
          </div>
        </div>

        <div className="sp-stats" aria-label="对局信息">
          <div className="sp-stat-item">
            <span className="sp-stat-label">步数</span>
            <span className="sp-stat-value">{state.moves}</span>
          </div>
          <div className="sp-stat-item">
            <span className="sp-stat-label">得分</span>
            <span className="sp-stat-value">{state.score}</span>
          </div>
          <div className="sp-stat-item">
            <span className="sp-stat-label">用时</span>
            <span className="sp-stat-value">{formatDuration(state.elapsedSeconds)}</span>
          </div>
        </div>

        <div className="sp-topbar-actions">
          <button
            type="button"
            className="sp-action-btn"
            onClick={handleUndo}
            disabled={state.history.length === 0}
            title="撤销上一步"
          >
            <Undo2 size={17} />
            <span>撤销</span>
          </button>

          <button
            type="button"
            className="sp-action-btn"
            onClick={handleHint}
            title="提示一步"
          >
            <Lightbulb size={17} />
            <span>提示</span>
          </button>

          <button
            type="button"
            className="sp-action-btn"
            onClick={() => {
              setPickedDifficulty(state.difficulty);
              setShowNewGameModal(true);
            }}
            title="开始新局"
          >
            <PlusCircle size={17} />
            <span>新局</span>
          </button>

          <button
            type="button"
            className="sp-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
            title={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      {/* Foundations & Stock Strip */}
      <section className="sp-deck-strip" aria-label="已收牌与发牌区">
        <div className="sp-foundations">
          {Array.from({ length: 8 }).map((_, idx) => {
            const suit = state.completedSuits[idx];
            if (!suit) {
              return <div key={idx} className="sp-foundation-slot" aria-hidden="true" />;
            }
            const color = SUIT_COLOR[suit];
            return (
              <div
                key={idx}
                className={`sp-foundation-slot sp-foundation-slot--done sp-foundation-slot--${color}`}
                aria-label={`已完成一套${SUIT_SYMBOL[suit]}`}
              >
                <span className="sp-foundation-k">K</span>
                <span>{SUIT_SYMBOL[suit]}</span>
              </div>
            );
          })}
          <span className="sp-foundation-progress">{state.completedSuits.length} / 8</span>
        </div>

        <div className="sp-stock-wrap">
          <button
            type="button"
            className={`sp-stock-btn ${hint?.type === 'deal' ? 'sp-stock-btn--hint' : ''}`}
            onClick={handleDeal}
            disabled={dealsLeft === 0}
          >
            <div className="sp-stock-mini-cards" aria-hidden="true">
              {Array.from({ length: Math.min(dealsLeft, 5) }).map((_, i) => (
                <div
                  key={i}
                  className="sp-stock-mini-card"
                  style={{ left: `${i * 4}px` }}
                />
              ))}
            </div>
            <div className="sp-stock-text">
              <span className="sp-stock-label">发牌</span>
              <span className="sp-stock-sub">
                {dealsLeft > 0 ? `剩 ${dealsLeft} 轮` : '已发完'}
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* 10-Column Tableau */}
      <main className="sp-board" ref={boardRef}>
        {state.columns.map((column, colIdx) => {
          const metrics = columnMetrics[colIdx];
          const isValidTarget = validTargets.has(colIdx);
          const isWarnEmpty = emptyWarnCols.includes(colIdx);
          const isHintDestCol = hint?.type === 'move' && hint.toCol === colIdx;

          let currentTop = 0;

          return (
            <div
              key={colIdx}
              ref={(el) => {
                colRefs.current[colIdx] = el;
              }}
              className={[
                'sp-column',
                isValidTarget ? 'sp-column--valid-target' : '',
                isWarnEmpty ? 'sp-column--empty-warn' : '',
                isHintDestCol && column.length === 0 ? 'sp-column--hint-dst' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => {
                if (column.length === 0) handleEmptyColumnClick(colIdx);
              }}
            >
              {column.length === 0 ? (
                <div className="sp-empty-slot" />
              ) : (
                column.map((card, cardIdx) => {
                  const topPx = currentTop;
                  currentTop += card.faceUp ? metrics.upStep : metrics.downStep;

                  const isTopCard = cardIdx === column.length - 1;
                  const movable = isMovableRun(column, cardIdx);
                  const isSelected =
                    selection !== null &&
                    selection.col === colIdx &&
                    cardIdx >= selection.cardIndex;
                  const isDragging =
                    drag !== null &&
                    drag.active &&
                    drag.fromCol === colIdx &&
                    cardIdx >= drag.cardIndex;
                  const isHintSource =
                    hint?.type === 'move' &&
                    hint.fromCol === colIdx &&
                    cardIdx >= hint.cardIndex;
                  const isHintTarget = isHintDestCol && isTopCard;

                  return (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      isTopCard={isTopCard}
                      isMovable={movable}
                      isSelected={isSelected}
                      isHintSource={isHintSource}
                      isHintTarget={isHintTarget}
                      isDragging={isDragging}
                      style={{ top: `${topPx}px`, zIndex: cardIdx + 1 }}
                      onPointerDown={(e) => handleCardPointerDown(e, colIdx, cardIdx)}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCardClick(colIdx, cardIdx);
                      }}
                    />
                  );
                })
              )}
            </div>
          );
        })}
      </main>

      {/* Floating Dragged Cards Preview */}
      {drag && drag.active && (
        <div
          className="sp-drag-layer"
          style={{
            width: `${drag.cardWidth}px`,
            transform: `translate3d(${drag.currentX - drag.offsetX}px, ${
              drag.currentY - drag.offsetY
            }px, 0)`,
          }}
        >
          {state.columns[drag.fromCol].slice(drag.cardIndex).map((card, idx, arr) => (
            <PlayingCard
              key={card.id}
              card={card}
              isTopCard={idx === arr.length - 1}
              isMovable
              isSelected={false}
              isHintSource={false}
              isHintTarget={false}
              style={{ top: `${idx * drag.faceUpStep}px`, zIndex: idx + 1 }}
            />
          ))}
        </div>
      )}

      {/* New Game / Difficulty Modal */}
      {showNewGameModal && (
        <div
          className="sp-modal-backdrop"
          onClick={() => setShowNewGameModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="选择难度开始新局"
        >
          <div className="sp-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="sp-modal-title">开启新的一局</h2>
            <p className="sp-modal-sub">请选择喜欢的花色难度，单花色最轻松舒心哦</p>

            <div className="sp-diff-list">
              {([1, 2, 4] as Difficulty[]).map((diff) => {
                const meta = DIFFICULTY_META[diff];
                return (
                  <button
                    key={diff}
                    type="button"
                    className={`sp-diff-option ${
                      pickedDifficulty === diff ? 'sp-diff-option--active' : ''
                    }`}
                    onClick={() => setPickedDifficulty(diff)}
                  >
                    <div className="sp-diff-option-head">
                      <span className="sp-diff-option-title">{meta.label}</span>
                      <span className="sp-diff-option-suits" aria-hidden="true">
                        <span>♠</span>
                        {diff >= 2 && <span className="sp-suit-red">♥</span>}
                        {diff === 4 && (
                          <>
                            <span>♣</span>
                            <span className="sp-suit-red">♦</span>
                          </>
                        )}
                      </span>
                    </div>
                    <div className="sp-diff-option-desc">{meta.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="sp-modal-actions">
              <button
                type="button"
                className="sp-btn-secondary"
                onClick={() => setShowNewGameModal(false)}
              >
                继续当前局
              </button>
              <button
                type="button"
                className="sp-btn-primary"
                onClick={() => handleStartNewGame(pickedDifficulty)}
              >
                开始新局
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Celebration Modal */}
      {state.won && (
        <div
          className="sp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="恭喜获胜"
        >
          <div className="sp-modal">
            <div className="sp-win-trophy" aria-hidden="true">
              <Trophy size={38} />
            </div>
            <h2 className="sp-modal-title">太棒了，恭喜通关！</h2>
            <p className="sp-modal-sub">
              八套纸牌全部收齐啦，真是又稳又巧！休息一下眼睛，或者再来一局吧。
            </p>

            <div className="sp-win-stats">
              <div className="sp-win-stat-box">
                <span className="sp-win-stat-val">{state.score}</span>
                <span className="sp-win-stat-lbl">最终得分</span>
              </div>
              <div className="sp-win-stat-box">
                <span className="sp-win-stat-val">{state.moves}</span>
                <span className="sp-win-stat-lbl">总步数</span>
              </div>
              <div className="sp-win-stat-box">
                <span className="sp-win-stat-val">
                  {formatDuration(state.elapsedSeconds)}
                </span>
                <span className="sp-win-stat-lbl">用时</span>
              </div>
            </div>

            <div className="sp-modal-actions">
              <button type="button" className="sp-btn-secondary" onClick={onBackHome}>
                返回首页
              </button>
              <button
                type="button"
                className="sp-btn-primary"
                onClick={() => handleStartNewGame(state.difficulty)}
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
