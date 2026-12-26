import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lightbulb,
  PlusCircle,
  RotateCw,
  Sparkles,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  Card,
  FOUNDATION_SUITS,
  KlondikeDrawMode,
  KlondikeHint,
  KlondikeSource,
  KlondikeState,
  KlondikeTarget,
  SUIT_COLOR,
  SUIT_SYMBOL,
  rankToLabel,
} from './types';
import {
  canAutoFinish,
  canDropOnTableau,
  createNewKlondikeGame,
  drawFromStock,
  executeKlondikeMove,
  findBestKlondikeMove,
  findKlondikeHint,
  loadKlondikeState,
  saveKlondikeState,
  stepAutoFinish,
  undoKlondike,
} from './engine';
import {
  playCardMove,
  playCardSelect,
  playDeal,
  playGentleNudge,
  playSequenceComplete,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/klondike.css';

interface KlondikeGameProps {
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

function sameSource(a: KlondikeSource | null, b: KlondikeSource): boolean {
  if (!a || a.zone !== b.zone) return false;
  if (a.zone === 'waste' && b.zone === 'waste') return true;
  if (a.zone === 'foundation' && b.zone === 'foundation') return a.index === b.index;
  if (a.zone === 'tableau' && b.zone === 'tableau') {
    return a.col === b.col && a.cardIndex === b.cardIndex;
  }
  return false;
}

interface KlCardProps {
  card: Card;
  isTop: boolean;
  selected?: boolean;
  hintSrc?: boolean;
  hintDst?: boolean;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

const KlCard: React.FC<KlCardProps> = React.memo(
  ({ card, isTop, selected, hintSrc, hintDst, style, onClick }) => {
    if (!card.faceUp) {
      return (
        <div className="kl-card kl-card--back" style={style} aria-hidden="true">
          <div className="kl-card-back-inner" />
        </div>
      );
    }
    const color = SUIT_COLOR[card.suit];
    const symbol = SUIT_SYMBOL[card.suit];
    const rank = rankToLabel(card.rank);
    const classes = [
      'kl-card',
      'kl-card--face',
      `kl-card--${color}`,
      selected ? 'kl-card--selected' : '',
      hintSrc ? 'kl-card--hint-src' : '',
      hintDst ? 'kl-card--hint-dst' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div
        className={classes}
        style={style}
        onClick={onClick}
        role="button"
        tabIndex={0}
        aria-label={`${symbol}${rank}`}
      >
        <div className="kl-card-header">
          <span className="kl-card-rank">{rank}</span>
          <span className="kl-card-suit-sm">{symbol}</span>
        </div>
        <div className={`kl-card-center ${isTop ? 'kl-card-center--visible' : ''}`}>
          <span className="kl-card-suit-lg">{symbol}</span>
        </div>
      </div>
    );
  }
);
KlCard.displayName = 'KlCard';

export const KlondikeGame: React.FC<KlondikeGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<KlondikeState>(
    () => loadKlondikeState() ?? createNewKlondikeGame(1)
  );
  const [selection, setSelection] = useState<KlondikeSource | null>(null);
  const [hint, setHint] = useState<KlondikeHint | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [pickedMode, setPickedMode] = useState<KlondikeDrawMode>(state.drawMode);
  const [autoFinishing, setAutoFinishing] = useState(false);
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
    saveKlondikeState(state);
  }, [state]);

  useEffect(() => {
    if (state.won || showNewModal) return;
    const timer = window.setInterval(() => {
      setState((prev) => ({ ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state.won, showNewModal]);

  // Smooth auto-finish cascade
  useEffect(() => {
    if (!autoFinishing || state.won) {
      if (state.won) setAutoFinishing(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const next = stepAutoFinish(state);
      if (!next) {
        setAutoFinishing(false);
        return;
      }
      setState(next);
      if (next.won) {
        setAutoFinishing(false);
        playWinFanfare();
      } else {
        playSequenceComplete();
      }
    }, 95);
    return () => window.clearTimeout(timer);
  }, [autoFinishing, state]);

  const applyMove = useCallback(
    (from: KlondikeSource, to: KlondikeTarget) => {
      const next = executeKlondikeMove(state, from, to);
      if (!next) return false;
      setState(next);
      setSelection(null);
      setHint(null);
      if (next.won) {
        playWinFanfare();
      } else if (to.zone === 'foundation') {
        playSequenceComplete();
      } else {
        playCardMove();
      }
      return true;
    },
    [state]
  );

  const handleStockTap = () => {
    if (autoFinishing) return;
    setSelection(null);
    setHint(null);
    const next = drawFromStock(state);
    if (!next) {
      playGentleNudge();
      return;
    }
    playDeal();
    setState(next);
  };

  const handleSourceTap = useCallback(
    (source: KlondikeSource) => {
      if (autoFinishing) return;
      setHint(null);

      if (selection) {
        if (sameSource(selection, source)) {
          const best = findBestKlondikeMove(state, selection);
          if (best) {
            applyMove(selection, best);
          } else {
            setSelection(null);
            playGentleNudge();
            onShowToast('这张牌暂时没有合适的位置可以放哦');
          }
          return;
        }
        if (source.zone === 'tableau') {
          if (applyMove(selection, { zone: 'tableau', col: source.col })) return;
        }
        if (source.zone === 'foundation') {
          if (applyMove(selection, { zone: 'foundation', index: source.index })) return;
        }
      }

      playCardSelect();
      setSelection(source);
    },
    [autoFinishing, selection, state, applyMove, onShowToast]
  );

  const handleEmptyTableauTap = (col: number) => {
    if (!selection) return;
    if (!applyMove(selection, { zone: 'tableau', col })) {
      playGentleNudge();
      onShowToast('空列只能放置 K 哦');
    }
  };

  const handleFoundationTap = (index: number) => {
    if (!selection) return;
    if (!applyMove(selection, { zone: 'foundation', index })) {
      playGentleNudge();
      onShowToast('收牌堆需要按同花色从 A 到 K 依次叠放哦');
    }
  };

  const handleUndo = () => {
    setAutoFinishing(false);
    const prev = undoKlondike(state);
    if (!prev) return;
    playCardSelect();
    setSelection(null);
    setHint(null);
    setState(prev);
  };

  const handleHint = () => {
    setSelection(null);
    const h = findKlondikeHint(state);
    if (h.type === 'none') {
      playGentleNudge();
      onShowToast('暂时没有可走的步子啦，试试撤销或新局');
      setHint(null);
      return;
    }
    playCardSelect();
    setHint(h);
    if (h.type === 'draw') {
      onShowToast('提示：可以点击左上角发牌堆翻牌');
    }
  };

  const handleStartNew = (drawMode: KlondikeDrawMode) => {
    setAutoFinishing(false);
    setState(createNewKlondikeGame(drawMode));
    setSelection(null);
    setHint(null);
    setShowNewModal(false);
    playDeal();
    onShowToast(`已开启新一局（翻 ${drawMode} 张）`);
  };

  const columnMetrics = useMemo(() => {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 600;
    const estH = isNarrow ? 68 : 132;
    const usable = Math.max(220, boardHeight - estH - 12);
    return state.tableau.map((col) => {
      let down = 0;
      let up = 0;
      for (let i = 0; i < col.length - 1; i++) {
        if (col[i].faceUp) up++;
        else down++;
      }
      const maxDown = isNarrow ? 9 : 13;
      const maxUp = isNarrow ? 23 : 32;
      const ideal = down * maxDown + up * maxUp;
      if (ideal <= usable || ideal === 0) return { downStep: maxDown, upStep: maxUp };
      const ratio = usable / ideal;
      return {
        downStep: Math.max(5, Math.floor(maxDown * ratio)),
        upStep: Math.max(isNarrow ? 14 : 18, Math.floor(maxUp * ratio)),
      };
    });
  }, [state.tableau, boardHeight]);

  const selectedHead = useMemo(() => {
    if (!selection) return null;
    if (selection.zone === 'waste') return state.waste[state.waste.length - 1] ?? null;
    if (selection.zone === 'foundation') {
      const f = state.foundations[selection.index];
      return f[f.length - 1] ?? null;
    }
    return state.tableau[selection.col]?.[selection.cardIndex] ?? null;
  }, [selection, state.waste, state.foundations, state.tableau]);

  const showAutoFinishBtn = useMemo(() => canAutoFinish(state), [state]);

  return (
    <div className="kl-shell">
      <header className="kl-topbar">
        <div className="kl-topbar-left">
          <button type="button" className="kl-back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>首页</span>
          </button>
          <div className="kl-title-pill">
            <span>经典接龙</span>
            <span className="kl-mode-tag">翻 {state.drawMode} 张</span>
          </div>
        </div>

        <div className="kl-stats">
          <div className="kl-stat-item">
            <span className="kl-stat-label">步数</span>
            <span className="kl-stat-value">{state.moves}</span>
          </div>
          <div className="kl-stat-item">
            <span className="kl-stat-label">得分</span>
            <span className="kl-stat-value">{state.score}</span>
          </div>
          <div className="kl-stat-item">
            <span className="kl-stat-label">用时</span>
            <span className="kl-stat-value">{formatDuration(state.elapsedSeconds)}</span>
          </div>
        </div>

        <div className="kl-topbar-actions">
          <button
            type="button"
            className="kl-action-btn"
            onClick={handleUndo}
            disabled={state.history.length === 0}
          >
            <Undo2 size={17} />
            <span>撤销</span>
          </button>
          <button type="button" className="kl-action-btn" onClick={handleHint}>
            <Lightbulb size={17} />
            <span>提示</span>
          </button>
          <button
            type="button"
            className="kl-action-btn"
            onClick={() => {
              setPickedMode(state.drawMode);
              setShowNewModal(true);
            }}
          >
            <PlusCircle size={17} />
            <span>新局</span>
          </button>
          <button
            type="button"
            className="kl-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      <section className="kl-top-strip" aria-label="牌堆与收牌区">
        {/* Stock Pile */}
        <button
          type="button"
          className={`kl-slot ${hint?.type === 'draw' ? 'kl-slot--hint' : ''}`}
          onClick={handleStockTap}
          aria-label={state.stock.length > 0 ? '翻牌' : '重新洗回牌堆'}
        >
          {state.stock.length > 0 ? (
            <>
              <div className="kl-card kl-card--back" style={{ inset: '-2px' }}>
                <div className="kl-card-back-inner" />
              </div>
              <span className="kl-stock-count">{state.stock.length}</span>
            </>
          ) : state.waste.length > 0 ? (
            <RotateCw size={24} />
          ) : null}
        </button>

        {/* Waste Pile */}
        <div className="kl-waste-slot">
          {state.waste.length > 0 && (() => {
            const visible = state.drawMode === 3 ? state.waste.slice(-3) : state.waste.slice(-1);
            return visible.map((card, i, arr) => {
              const isTop = i === arr.length - 1;
              const isSel = isTop && selection?.zone === 'waste';
              const isHintSrc =
                isTop && hint?.type === 'move' && hint.from.zone === 'waste';
              return (
                <KlCard
                  key={card.id}
                  card={card}
                  isTop
                  selected={isSel}
                  hintSrc={isHintSrc}
                  style={{
                    left: `${i * 14}%`,
                    right: 'auto',
                    width: '100%',
                    zIndex: i + 1,
                  }}
                  onClick={
                    isTop
                      ? (e) => {
                          e.stopPropagation();
                          handleSourceTap({ zone: 'waste' });
                        }
                      : undefined
                  }
                />
              );
            });
          })()}
        </div>

        <div aria-hidden="true" />

        {/* 4 Foundation Slots */}
        {FOUNDATION_SUITS.map((suit, i) => {
          const pile = state.foundations[i];
          const top = pile.length > 0 ? pile[pile.length - 1] : null;
          const isHintDst =
            hint?.type === 'move' &&
            hint.to.zone === 'foundation' &&
            hint.to.index === i;
          return (
            <div
              key={suit}
              className={[
                'kl-slot kl-slot--foundation',
                SUIT_COLOR[suit] === 'red' ? 'kl-slot--red' : '',
                isHintDst ? 'kl-slot--hint' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => handleFoundationTap(i)}
            >
              {top ? (
                <KlCard
                  card={top}
                  isTop
                  selected={selection?.zone === 'foundation' && selection.index === i}
                  hintDst={isHintDst}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSourceTap({ zone: 'foundation', index: i });
                  }}
                />
              ) : (
                <span>{SUIT_SYMBOL[suit]}</span>
              )}
            </div>
          );
        })}
      </section>

      <main className="kl-board" ref={boardRef}>
        {state.tableau.map((pile, colIdx) => {
          const metrics = columnMetrics[colIdx];
          const isValidTarget =
            selectedHead !== null &&
            !(selection?.zone === 'tableau' && selection.col === colIdx) &&
            canDropOnTableau(selectedHead, pile);
          const isHintDstCol =
            hint?.type === 'move' &&
            hint.to.zone === 'tableau' &&
            hint.to.col === colIdx;
          let topPx = 0;

          return (
            <div
              key={colIdx}
              className={`kl-column ${isValidTarget ? 'kl-column--target' : ''}`}
              onClick={() => {
                if (pile.length === 0) handleEmptyTableauTap(colIdx);
              }}
            >
              {pile.length === 0 ? (
                <div className="kl-empty-col">K</div>
              ) : (
                pile.map((card, cardIdx) => {
                  const y = topPx;
                  topPx += card.faceUp ? metrics.upStep : metrics.downStep;
                  const isTop = cardIdx === pile.length - 1;
                  const isSelected =
                    selection?.zone === 'tableau' &&
                    selection.col === colIdx &&
                    cardIdx >= selection.cardIndex;
                  const isHintSrc =
                    hint?.type === 'move' &&
                    hint.from.zone === 'tableau' &&
                    hint.from.col === colIdx &&
                    cardIdx >= hint.from.cardIndex;
                  const isHintDst = isHintDstCol && isTop;

                  return (
                    <KlCard
                      key={card.id}
                      card={card}
                      isTop={isTop}
                      selected={isSelected}
                      hintSrc={isHintSrc}
                      hintDst={isHintDst}
                      style={{ top: `${y}px`, zIndex: cardIdx + 1 }}
                      onClick={
                        card.faceUp
                          ? (e) => {
                              e.stopPropagation();
                              handleSourceTap({
                                zone: 'tableau',
                                col: colIdx,
                                cardIndex: cardIdx,
                              });
                            }
                          : undefined
                      }
                    />
                  );
                })
              )}
            </div>
          );
        })}
      </main>

      {showAutoFinishBtn && !autoFinishing && (
        <button
          type="button"
          className="kl-autofinish-btn"
          onClick={() => setAutoFinishing(true)}
        >
          <Sparkles size={20} />
          <span>一键收牌</span>
        </button>
      )}

      {showNewModal && (
        <div
          className="kl-modal-backdrop"
          onClick={() => setShowNewModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="kl-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="kl-modal-title">开启新一局经典接龙</h2>
            <p className="kl-modal-sub">翻 1 张最轻松上手，适合日常休闲</p>
            <div className="kl-mode-list">
              {([1, 3] as KlondikeDrawMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`kl-mode-option ${
                    pickedMode === m ? 'kl-mode-option--active' : ''
                  }`}
                  onClick={() => setPickedMode(m)}
                >
                  <div className="kl-mode-title">
                    {m === 1 ? '翻 1 张 · 轻松' : '翻 3 张 · 经典'}
                  </div>
                  <div className="kl-mode-desc">
                    {m === 1
                      ? '每次翻开 1 张牌，成局率高更舒心'
                      : '每次翻开 3 张牌，经典耐玩有挑战'}
                  </div>
                </button>
              ))}
            </div>
            <div className="kl-modal-actions">
              <button
                type="button"
                className="kl-btn-secondary"
                onClick={() => setShowNewModal(false)}
              >
                继续当前局
              </button>
              <button
                type="button"
                className="kl-btn-primary"
                onClick={() => handleStartNew(pickedMode)}
              >
                开始新局
              </button>
            </div>
          </div>
        </div>
      )}

      {state.won && (
        <div className="kl-modal-backdrop" role="dialog" aria-modal="true">
          <div className="kl-modal">
            <div className="kl-win-trophy" aria-hidden="true">
              <Trophy size={38} />
            </div>
            <h2 className="kl-modal-title">恭喜通关经典接龙！</h2>
            <p className="kl-modal-sub">四副花色全部圆满收齐，太棒啦！</p>
            <div className="kl-win-stats">
              <div className="kl-win-stat-box">
                <span className="kl-win-stat-val">{state.score}</span>
                <span className="kl-win-stat-lbl">得分</span>
              </div>
              <div className="kl-win-stat-box">
                <span className="kl-win-stat-val">{state.moves}</span>
                <span className="kl-win-stat-lbl">步数</span>
              </div>
              <div className="kl-win-stat-box">
                <span className="kl-win-stat-val">
                  {formatDuration(state.elapsedSeconds)}
                </span>
                <span className="kl-win-stat-lbl">用时</span>
              </div>
            </div>
            <div className="kl-modal-actions">
              <button type="button" className="kl-btn-secondary" onClick={onBackHome}>
                返回首页
              </button>
              <button
                type="button"
                className="kl-btn-primary"
                onClick={() => handleStartNew(state.drawMode)}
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
