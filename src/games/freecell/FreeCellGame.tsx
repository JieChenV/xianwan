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
  Card,
  FreeCellHint,
  FreeCellSource,
  FreeCellState,
  FreeCellTarget,
  SUIT_COLOR,
  SUIT_SYMBOL,
  rankToLabel,
} from './types';
import {
  autoCollectSafeFoundations,
  canDropOnCascade,
  createNewFreeCellGame,
  executeFreeCellMove,
  findBestFreeCellMove,
  findFreeCellHint,
  isMovableSource,
  loadFreeCellState,
  saveFreeCellState,
  undoFreeCellMove,
} from './engine';
import {
  playCardMove,
  playCardSelect,
  playDeal,
  playGentleNudge,
  playSequenceComplete,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/freecell.css';

interface FreeCellGameProps {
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

function sameSource(a: FreeCellSource | null, b: FreeCellSource): boolean {
  if (!a || a.zone !== b.zone) return false;
  if (a.zone === 'freeCell' && b.zone === 'freeCell') return a.index === b.index;
  if (a.zone === 'cascade' && b.zone === 'cascade') {
    return a.col === b.col && a.cardIndex === b.cardIndex;
  }
  return false;
}

interface CardFaceProps {
  card: Card;
  isTop: boolean;
  locked?: boolean;
  selected?: boolean;
  hintSrc?: boolean;
  hintDst?: boolean;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

const CardFace: React.FC<CardFaceProps> = React.memo(
  ({ card, isTop, locked, selected, hintSrc, hintDst, style, onClick }) => {
    const color = SUIT_COLOR[card.suit];
    const symbol = SUIT_SYMBOL[card.suit];
    const rank = rankToLabel(card.rank);
    const classes = [
      'fc-card',
      `fc-card--${color}`,
      locked ? 'fc-card--locked' : '',
      selected ? 'fc-card--selected' : '',
      hintSrc ? 'fc-card--hint-src' : '',
      hintDst ? 'fc-card--hint-dst' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div
        className={classes}
        style={style}
        onClick={onClick}
        role="button"
        tabIndex={locked ? -1 : 0}
        aria-label={`${symbol}${rank}`}
      >
        <div className="fc-card-header">
          <span className="fc-card-rank">{rank}</span>
          <span className="fc-card-suit-sm">{symbol}</span>
        </div>
        <div className={`fc-card-center ${isTop ? 'fc-card-center--visible' : ''}`}>
          <span className="fc-card-suit-lg">{symbol}</span>
        </div>
      </div>
    );
  }
);
CardFace.displayName = 'CardFace';

export const FreeCellGame: React.FC<FreeCellGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<FreeCellState>(
    () => loadFreeCellState() ?? createNewFreeCellGame()
  );
  const [selection, setSelection] = useState<FreeCellSource | null>(null);
  const [hint, setHint] = useState<FreeCellHint | null>(null);
  const [boardHeight, setBoardHeight] = useState<number>(520);
  const boardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const update = () => setBoardHeight(el.clientHeight || 520);
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    saveFreeCellState(state);
  }, [state]);

  useEffect(() => {
    if (state.won) return;
    const timer = window.setInterval(() => {
      setState((prev) => ({ ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state.won]);

  const applyMove = useCallback(
    (from: FreeCellSource, to: FreeCellTarget) => {
      const moved = executeFreeCellMove(state, from, to);
      if (!moved) return false;

      const { state: collectedState, collected } = autoCollectSafeFoundations(moved);
      setState(collectedState);
      setSelection(null);
      setHint(null);

      if (collectedState.won) {
        playWinFanfare();
      } else if (collected > 0 || to.zone === 'foundation') {
        playSequenceComplete();
        if (collected >= 2) {
          onShowToast(`✨ 自动收牌 ${collected} 张！`);
        }
      } else {
        playCardMove();
      }
      return true;
    },
    [state, onShowToast]
  );

  const handleSourceTap = useCallback(
    (source: FreeCellSource) => {
      setHint(null);

      if (selection) {
        if (sameSource(selection, source)) {
          const best = findBestFreeCellMove(state, selection);
          if (best) {
            applyMove(selection, best);
          } else {
            setSelection(null);
            playGentleNudge();
            onShowToast('这张牌暂时没有合适的位置可以放哦');
          }
          return;
        }

        // Try placing selected cards onto tapped cascade
        if (source.zone === 'cascade') {
          const ok = applyMove(selection, { zone: 'cascade', col: source.col });
          if (ok) return;
        }
      }

      if (isMovableSource(state, source)) {
        playCardSelect();
        setSelection(source);
      } else {
        playGentleNudge();
        setSelection(null);
        onShowToast('红黑交替递减的牌才能一起移动哦');
      }
    },
    [selection, state, applyMove, onShowToast]
  );

  const handleEmptyFreeCell = useCallback(
    (index: number) => {
      if (!selection) return;
      if (!applyMove(selection, { zone: 'freeCell', index })) {
        playGentleNudge();
        onShowToast('💡 空当每次只能放一张牌哦');
      }
    },
    [selection, applyMove, onShowToast]
  );

  const handleFoundationTap = useCallback(
    (index: number) => {
      if (!selection) return;
      if (!applyMove(selection, { zone: 'foundation', index })) {
        playGentleNudge();
        onShowToast('💡 收牌堆要按同花色从 A 到 K 依次叠放哦');
      }
    },
    [selection, applyMove, onShowToast]
  );

  const handleEmptyCascade = useCallback(
    (col: number) => {
      if (!selection) return;
      if (!applyMove(selection, { zone: 'cascade', col })) {
        playGentleNudge();
      }
    },
    [selection, applyMove]
  );

  const handleUndo = useCallback(() => {
    const prev = undoFreeCellMove(state);
    if (!prev) return;
    playCardSelect();
    setState(prev);
    setSelection(null);
    setHint(null);
  }, [state]);

  const handleHint = useCallback(() => {
    setSelection(null);
    const h = findFreeCellHint(state);
    if (!h) {
      playGentleNudge();
      onShowToast('暂时没有找到明显可走的步子，试试撤销或新局');
      setHint(null);
      return;
    }
    playCardSelect();
    setHint(h);
  }, [state, onShowToast]);

  const handleNewGame = useCallback(() => {
    const fresh = createNewFreeCellGame();
    setState(fresh);
    setSelection(null);
    setHint(null);
    playDeal();
  }, []);

  const columnSteps = useMemo(() => {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 600;
    const estH = isNarrow ? 64 : 128;
    const usable = Math.max(220, boardHeight - estH - 12);
    const maxStep = isNarrow ? 24 : 33;
    return state.cascades.map((col) => {
      if (col.length <= 1) return maxStep;
      const needed = (col.length - 1) * maxStep;
      if (needed <= usable) return maxStep;
      return Math.max(isNarrow ? 15 : 19, Math.floor(usable / (col.length - 1)));
    });
  }, [state.cascades, boardHeight]);

  const selectedCard = useMemo(() => {
    if (!selection) return null;
    return selection.zone === 'freeCell'
      ? state.freeCells[selection.index]
      : state.cascades[selection.col]?.[selection.cardIndex] ?? null;
  }, [selection, state.freeCells, state.cascades]);

  const collectedCount = useMemo(
    () => state.foundations.reduce((s, f) => s + f.length, 0),
    [state.foundations]
  );

  return (
    <div className="fc-shell">
      <header className="fc-topbar">
        <div className="fc-topbar-left">
          <button type="button" className="fc-back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>首页</span>
          </button>
          <span className="fc-title-pill">空当接龙</span>
        </div>

        <div className="fc-stats">
          <div className="fc-stat-item">
            <span className="fc-stat-label">步数</span>
            <span className="fc-stat-value">{state.moves}</span>
          </div>
          <div className="fc-stat-item">
            <span className="fc-stat-label">已收</span>
            <span className="fc-stat-value">{collectedCount}/52</span>
          </div>
          <div className="fc-stat-item">
            <span className="fc-stat-label">用时</span>
            <span className="fc-stat-value">{formatDuration(state.elapsedSeconds)}</span>
          </div>
        </div>

        <div className="fc-topbar-actions">
          <button
            type="button"
            className="fc-action-btn"
            onClick={handleUndo}
            disabled={state.history.length === 0}
          >
            <Undo2 size={17} />
            <span>撤销</span>
          </button>
          <button type="button" className="fc-action-btn" onClick={handleHint}>
            <Lightbulb size={17} />
            <span>提示</span>
          </button>
          <button type="button" className="fc-action-btn" onClick={handleNewGame}>
            <PlusCircle size={17} />
            <span>新局</span>
          </button>
          <button
            type="button"
            className="fc-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      <section className="fc-top-slots" aria-label="空当与收牌区">
        {state.freeCells.map((card, i) => {
          const isTarget = !card && selectedCard !== null;
          const isHintSrc =
            hint?.from.zone === 'freeCell' && hint.from.index === i;
          const isHintDst =
            hint?.to.zone === 'freeCell' && hint.to.index === i;
          return (
            <div key={`fc-${i}`} className="fc-slot-wrap">
              <div
                className={[
                  'fc-slot',
                  isTarget ? 'fc-slot--target' : '',
                  isHintDst ? 'fc-slot--hint-dst' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => {
                  if (!card) handleEmptyFreeCell(i);
                }}
              >
                {card ? (
                  <CardFace
                    card={card}
                    isTop
                    selected={selection?.zone === 'freeCell' && selection.index === i}
                    hintSrc={isHintSrc}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSourceTap({ zone: 'freeCell', index: i });
                    }}
                  />
                ) : (
                  <span style={{ fontSize: '13px', fontWeight: 600 }}>空</span>
                )}
              </div>
              <span className="fc-slot-label">空当</span>
            </div>
          );
        })}

        {state.foundations.map((pile, i) => {
          const top = pile.length > 0 ? pile[pile.length - 1] : null;
          const isHintDst =
            hint?.to.zone === 'foundation' && hint.to.index === i;
          return (
            <div key={`fd-${i}`} className="fc-slot-wrap">
              <div
                className={[
                  'fc-slot fc-slot--foundation',
                  isHintDst ? 'fc-slot--hint-dst' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleFoundationTap(i)}
              >
                {top ? (
                  <CardFace card={top} isTop hintDst={isHintDst} />
                ) : (
                  <span>A</span>
                )}
              </div>
              <span className="fc-slot-label">收牌</span>
            </div>
          );
        })}
      </section>

      <main className="fc-board" ref={boardRef}>
        {state.cascades.map((pile, colIdx) => {
          const step = columnSteps[colIdx];
          const isHintDstCol =
            hint?.to.zone === 'cascade' && hint.to.col === colIdx;
          const isValidTarget =
            selectedCard !== null &&
            !(selection?.zone === 'cascade' && selection.col === colIdx) &&
            canDropOnCascade(selectedCard, pile);

          return (
            <div
              key={colIdx}
              className={`fc-column ${isValidTarget ? 'fc-column--target' : ''}`}
              onClick={() => {
                if (pile.length === 0) handleEmptyCascade(colIdx);
              }}
            >
              {pile.length === 0 ? (
                <div className="fc-empty-col" />
              ) : (
                pile.map((card, cardIdx) => {
                  const isTop = cardIdx === pile.length - 1;
                  const movable = isMovableSource(state, {
                    zone: 'cascade',
                    col: colIdx,
                    cardIndex: cardIdx,
                  });
                  const isSelected =
                    selection?.zone === 'cascade' &&
                    selection.col === colIdx &&
                    cardIdx >= selection.cardIndex;
                  const isHintSrc =
                    hint?.from.zone === 'cascade' &&
                    hint.from.col === colIdx &&
                    cardIdx >= hint.from.cardIndex;
                  const isHintDst = isHintDstCol && isTop;

                  return (
                    <CardFace
                      key={card.id}
                      card={card}
                      isTop={isTop}
                      locked={!movable}
                      selected={isSelected}
                      hintSrc={isHintSrc}
                      hintDst={isHintDst}
                      style={{ top: `${cardIdx * step}px`, zIndex: cardIdx + 1 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSourceTap({
                          zone: 'cascade',
                          col: colIdx,
                          cardIndex: cardIdx,
                        });
                      }}
                    />
                  );
                })
              )}
            </div>
          );
        })}
      </main>

      {state.won && (
        <div className="fc-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fc-modal">
            <div className="fc-win-trophy" aria-hidden="true">
              <Trophy size={38} />
            </div>
            <h2 className="fc-modal-title">恭喜通关空当接龙！</h2>
            <p className="fc-modal-sub">
              52 张纸牌全部稳稳收齐，思维真清晰！
            </p>
            <div className="fc-win-stats">
              <div className="fc-win-stat-box">
                <span className="fc-win-stat-val">{state.moves}</span>
                <span className="fc-win-stat-lbl">总步数</span>
              </div>
              <div className="fc-win-stat-box">
                <span className="fc-win-stat-val">
                  {formatDuration(state.elapsedSeconds)}
                </span>
                <span className="fc-win-stat-lbl">用时</span>
              </div>
            </div>
            <div className="fc-modal-actions">
              <button type="button" className="fc-btn-secondary" onClick={onBackHome}>
                返回首页
              </button>
              <button type="button" className="fc-btn-primary" onClick={handleNewGame}>
                再来一局
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
