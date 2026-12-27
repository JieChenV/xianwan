import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Lightbulb,
  PlusCircle,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CHESS_MODE_META,
  ChessMode,
  ChessMove,
  ChessState,
  PIECE_LABEL,
} from './types';
import {
  chooseBestMove,
  createNewChessGame,
  executeChessMove,
  getLegalMoves,
  loadChessState,
  saveChessState,
  undoChessTurn,
} from './engine';
import {
  playCardSelect,
  playChessCapture,
  playChessMove,
  playGentleNudge,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/chess.css';

interface ChessGameProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackHome: () => void;
  onShowToast: (msg: string) => void;
}

const RULE_ITEMS: Array<{ red: string; black: string; name: string; desc: string }> = [
  {
    red: '帅',
    black: '将',
    name: '帅 / 将',
    desc: '只能在九宫格内上下左右每次走 1 步，不能出九宫。',
  },
  {
    red: '仕',
    black: '士',
    name: '仕 / 士',
    desc: '只能在九宫格内沿斜线每次走 1 步。',
  },
  {
    red: '相',
    black: '象',
    name: '相 / 象',
    desc: '走「田」字斜对角，不能过河；田字正中有棋子（塞象眼）时不能走。',
  },
  {
    red: '马',
    black: '马',
    name: '马',
    desc: '走「日」字；紧邻前进方向有棋子（蹩马腿）时不能跳。',
  },
  {
    red: '车',
    black: '车',
    name: '车',
    desc: '横竖直走不限格数，不能越子，遇到对方棋子可直接吃掉。',
  },
  {
    red: '炮',
    black: '炮',
    name: '炮',
    desc: '不吃子时像车一样直走；吃子时必须隔着正好 1 个棋子（炮架）打过去。',
  },
  {
    red: '兵',
    black: '卒',
    name: '兵 / 卒',
    desc: '过河前只能向前走 1 步；过河后可向前、向左或向右走 1 步，不能后退。',
  },
];

// Convert board coordinates (r: 0..9, c: 0..8) to SVG viewBox (0..900, 0..1000)
const gridX = (c: number) => (c + 0.5) * 100;
const gridY = (r: number) => (r + 0.5) * 100;

export const ChessGame: React.FC<ChessGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<ChessState>(
    () => loadChessState() ?? createNewChessGame('ai-easy')
  );
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [hintMove, setHintMove] = useState<ChessMove | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [pickedMode, setPickedMode] = useState<ChessMode>(state.mode);
  const aiTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveChessState(state);
  }, [state]);

  // Computer replies when it's Black's turn
  useEffect(() => {
    if (state.winner || state.turn !== 'black') return;
    aiTimerRef.current = window.setTimeout(() => {
      const depth = state.mode === 'ai-easy' ? 2 : 3;
      const move = chooseBestMove(
        state.board,
        'black',
        depth,
        state.mode === 'ai-easy',
        {
          moveCount: state.moves,
          positionCounts: state.positionCounts,
        }
      );
      if (!move) return;
      const res = executeChessMove(state, move);
      if (!res) return;
      setState(res.state);
      if (res.state.winner) {
        playGentleNudge();
      } else if (res.captured) {
        playChessCapture();
      } else {
        playChessMove();
      }
      if (res.state.inCheck === 'red') {
        onShowToast('⚠️ 小心，黑方将军啦！');
      }
    }, 340);

    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, [state, onShowToast]);

  const legalMovesForSelected = useMemo(() => {
    if (!selected || state.turn !== 'red' || state.winner) return [];
    return getLegalMoves(state.board, selected.r, selected.c);
  }, [selected, state.board, state.turn, state.winner]);

  const legalTargetMap = useMemo(() => {
    const map = new Map<string, ChessMove>();
    for (const m of legalMovesForSelected) {
      map.set(`${m.toR},${m.toC}`, m);
    }
    return map;
  }, [legalMovesForSelected]);

  const handleIntersectionClick = useCallback(
    (r: number, c: number) => {
      if (state.winner || state.turn !== 'red') return;
      setHintMove(null);

      const key = `${r},${c}`;
      const move = legalTargetMap.get(key);
      if (move) {
        const res = executeChessMove(state, move);
        if (res) {
          setSelected(null);
          setState(res.state);
          if (res.state.winner === 'red') {
            playWinFanfare();
          } else if (res.captured) {
            playChessCapture();
          } else {
            playChessMove();
          }
          if (res.state.inCheck === 'black' && !res.state.winner) {
            onShowToast('⚔️ 好棋！将军！');
          }
          return;
        }
      }

      const piece = state.board[r][c];
      if (piece && piece.side === 'red') {
        if (selected?.r === r && selected?.c === c) {
          setSelected(null);
        } else {
          playCardSelect();
          setSelected({ r, c });
        }
      } else {
        setSelected(null);
      }
    },
    [state, selected, legalTargetMap, onShowToast]
  );

  const handleUndo = useCallback(() => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    const prev = undoChessTurn(state);
    if (!prev) return;
    playCardSelect();
    setSelected(null);
    setHintMove(null);
    setState(prev);
  }, [state]);

  const handleHint = useCallback(() => {
    if (state.winner || state.turn !== 'red') return;
    const best = chooseBestMove(state.board, 'red', 3, false, {
      positionCounts: state.positionCounts,
    });
    if (!best) return;
    playCardSelect();
    setSelected({ r: best.fromR, c: best.fromC });
    setHintMove(best);
  }, [state]);

  const handleStartNew = useCallback((mode: ChessMode) => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    const fresh = createNewChessGame(mode);
    setState(fresh);
    setSelected(null);
    setHintMove(null);
    setShowNewModal(false);
    playChessMove();
  }, []);

  return (
    <div className="ch-shell">
      <header className="ch-topbar">
        <div className="ch-topbar-left">
          <button type="button" className="ch-back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>首页</span>
          </button>
          <div className="ch-title-pill">
            <span>中国象棋</span>
            <span className="ch-mode-tag">{CHESS_MODE_META[state.mode].shortLabel}</span>
          </div>
        </div>

        <div className="ch-topbar-actions">
          <button
            type="button"
            className="ch-action-btn"
            onClick={() => setShowRulesModal(true)}
          >
            <BookOpen size={17} />
            <span>规则</span>
          </button>
          <button
            type="button"
            className="ch-action-btn"
            onClick={handleUndo}
            disabled={state.history.length === 0}
          >
            <Undo2 size={17} />
            <span>悔棋</span>
          </button>
          <button type="button" className="ch-action-btn" onClick={handleHint}>
            <Lightbulb size={17} />
            <span>提示</span>
          </button>
          <button
            type="button"
            className="ch-action-btn"
            onClick={() => {
              setPickedMode(state.mode);
              setShowNewModal(true);
            }}
          >
            <PlusCircle size={17} />
            <span>新局</span>
          </button>
          <button
            type="button"
            className="ch-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      <main className="ch-main">
        <div className="ch-status-bar">
          <div className="ch-turn-badge">
            <span
              className={`ch-turn-dot ${
                state.turn === 'red' ? 'ch-turn-dot--red' : 'ch-turn-dot--black'
              }`}
            />
            <span>
              {state.turn === 'red' ? '轮到您（红方）' : '黑方思考中…'}
            </span>
          </div>
          {state.inCheck && !state.winner ? (
            <span className="ch-check-pill">将军！</span>
          ) : (
            <span style={{ fontSize: '13px', color: '#7a5c42' }}>
              第 {state.moves} 手
            </span>
          )}
        </div>

        <div className="ch-board-wrap">
          <svg
            className="ch-board-svg"
            viewBox="0 0 900 1000"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Outer decorative frame */}
            <rect
              x="44"
              y="44"
              width="812"
              height="912"
              fill="none"
              stroke="#5c3b1e"
              strokeWidth="4"
            />
            <g stroke="#5c3b1e" strokeWidth="2.4">
              {Array.from({ length: 10 }).map((_, r) => (
                <line
                  key={`h-${r}`}
                  x1={gridX(0)}
                  y1={gridY(r)}
                  x2={gridX(8)}
                  y2={gridY(r)}
                />
              ))}
              {Array.from({ length: 9 }).map((_, c) =>
                c === 0 || c === 8 ? (
                  <line
                    key={`v-${c}`}
                    x1={gridX(c)}
                    y1={gridY(0)}
                    x2={gridX(c)}
                    y2={gridY(9)}
                  />
                ) : (
                  <React.Fragment key={`v-${c}`}>
                    <line
                      x1={gridX(c)}
                      y1={gridY(0)}
                      x2={gridX(c)}
                      y2={gridY(4)}
                    />
                    <line
                      x1={gridX(c)}
                      y1={gridY(5)}
                      x2={gridX(c)}
                      y2={gridY(9)}
                    />
                  </React.Fragment>
                )
              )}
              <line x1={gridX(3)} y1={gridY(0)} x2={gridX(5)} y2={gridY(2)} />
              <line x1={gridX(5)} y1={gridY(0)} x2={gridX(3)} y2={gridY(2)} />
              <line x1={gridX(3)} y1={gridY(7)} x2={gridX(5)} y2={gridY(9)} />
              <line x1={gridX(5)} y1={gridY(7)} x2={gridX(3)} y2={gridY(9)} />
            </g>

            <g
              fill="#5c3b1e"
              fillOpacity="0.82"
              fontFamily="'Noto Serif SC', serif"
              fontSize="44"
              fontWeight="700"
              textAnchor="middle"
              dominantBaseline="central"
            >
              <text x="260" y="500">楚 河</text>
              <text x="640" y="500">汉 界</text>
            </g>
          </svg>

          <div className="ch-overlay" role="grid" aria-label="中国象棋棋盘">
            {Array.from({ length: 10 }).map((_, r) =>
              Array.from({ length: 9 }).map((__, c) => {
                const piece = state.board[r][c];
                const isSelected = selected?.r === r && selected?.c === c;
                const isLegalTarget = legalTargetMap.has(`${r},${c}`);
                const isLastTo =
                  state.lastMove?.toR === r && state.lastMove?.toC === c;
                const isLastFrom =
                  state.lastMove?.fromR === r && state.lastMove?.fromC === c;
                const isHintFrom =
                  hintMove?.fromR === r && hintMove?.fromC === c;
                const isHintTo = hintMove?.toR === r && hintMove?.toC === c;

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    className="ch-intersection"
                    style={{
                      left: `${((c + 0.5) / 9) * 100}%`,
                      top: `${((r + 0.5) / 10) * 100}%`,
                    }}
                    onClick={() => handleIntersectionClick(r, c)}
                    aria-label={
                      piece
                        ? `${piece.side === 'red' ? '红' : '黑'}${
                            PIECE_LABEL[piece.side][piece.type]
                          }`
                        : `空位 ${r},${c}`
                    }
                  >
                    {piece ? (
                      <div
                        className={[
                          'ch-piece',
                          `ch-piece--${piece.side}`,
                          isSelected ? 'ch-piece--selected' : '',
                          isLastTo ? 'ch-piece--last' : '',
                          isHintFrom ? 'ch-piece--hint-from' : '',
                          isLegalTarget ? 'ch-piece--capture' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <span className="ch-piece-char">
                          {PIECE_LABEL[piece.side][piece.type]}
                        </span>
                      </div>
                    ) : isLegalTarget ? (
                      <span
                        className={`ch-move-dot ${isHintTo ? 'ch-move-dot--hint' : ''}`}
                      />
                    ) : isLastFrom ? (
                      <span className="ch-last-from" />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </main>

      {showRulesModal && (
        <div
          className="ch-modal-backdrop"
          onClick={() => setShowRulesModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="中国象棋规则说明"
        >
          <div className="ch-modal ch-rules-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="ch-modal-title">中国象棋规则</h2>
            <p className="ch-modal-sub">
              红先黑后，轮流走棋，将死对方帅/将（或令对方无棋可走）即获胜。双方帅与将不能在同一直线上直接照面。
            </p>

            <div className="ch-rules-list">
              {RULE_ITEMS.map((item) => (
                <div key={item.name} className="ch-rule-row">
                  <div className="ch-rule-badges" aria-hidden="true">
                    <span className="ch-rule-chip ch-rule-chip--red">{item.red}</span>
                    {item.black !== item.red && (
                      <span className="ch-rule-chip ch-rule-chip--black">{item.black}</span>
                    )}
                  </div>
                  <div className="ch-rule-text">
                    <strong>{item.name}：</strong>
                    <span>{item.desc}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="ch-modal-actions">
              <button
                type="button"
                className="ch-btn-primary"
                onClick={() => setShowRulesModal(false)}
              >
                知道了
              </button>
            </div>
          </div>
        </div>
      )}

      {showNewModal && (
        <div
          className="ch-modal-backdrop"
          onClick={() => setShowNewModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="ch-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="ch-modal-title">开启新一局象棋</h2>
            <p className="ch-modal-sub">选择对手难度</p>

            <div className="ch-option-list">
              {(['ai-easy', 'ai-normal'] as ChessMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`ch-option ${pickedMode === m ? 'ch-option--active' : ''}`}
                  onClick={() => setPickedMode(m)}
                >
                  <div className="ch-option-title">{CHESS_MODE_META[m].label}</div>
                  <div className="ch-option-desc">{CHESS_MODE_META[m].desc}</div>
                </button>
              ))}
            </div>

            <div className="ch-modal-actions">
              <button
                type="button"
                className="ch-btn-secondary"
                onClick={() => setShowNewModal(false)}
              >
                继续当前局
              </button>
              <button
                type="button"
                className="ch-btn-primary"
                onClick={() => handleStartNew(pickedMode)}
              >
                开始对局
              </button>
            </div>
          </div>
        </div>
      )}

      {state.winner && (
        <div className="ch-modal-backdrop" role="dialog" aria-modal="true">
          <div className="ch-modal">
            <div className="ch-win-trophy" aria-hidden="true">
              <Trophy size={38} />
            </div>
            <h2 className="ch-modal-title">
              {state.winner === 'red'
                ? '红方大胜，好棋！'
                : state.winner === 'draw'
                  ? '旗鼓相当，和棋！'
                  : '黑方胜出，再战一局'}
            </h2>
            <p className="ch-modal-sub">
              {state.winner === 'red'
                ? `共走了 ${state.moves} 手，精彩绝杀！`
                : state.winner === 'draw'
                  ? state.drawReason ?? '双方势均力敌，握手言和。'
                  : '差一点就赢啦，换个思路再试试吧！'}
            </p>
            <div className="ch-modal-actions">
              <button type="button" className="ch-btn-secondary" onClick={onBackHome}>
                返回首页
              </button>
              <button
                type="button"
                className="ch-btn-primary"
                onClick={() => handleStartNew(state.mode)}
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
