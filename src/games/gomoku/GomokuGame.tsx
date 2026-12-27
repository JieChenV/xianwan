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
  GOMOKU_DIFF_META,
  GOMOKU_SIZE,
  GomokuDifficulty,
  GomokuState,
} from './types';
import {
  chooseGomokuMove,
  createNewGomokuGame,
  executeGomokuMove,
  loadGomokuState,
  saveGomokuState,
  undoGomokuTurn,
} from './engine';
import {
  playCardSelect,
  playChessMove,
  playGentleNudge,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/gomoku.css';

interface GomokuGameProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackHome: () => void;
  onShowToast: (msg: string) => void;
}

const STAR_POINTS: Array<[number, number]> = [
  [3, 3],
  [3, 11],
  [7, 7],
  [11, 3],
  [11, 11],
];

// Map 0..14 to SVG viewBox 0..1500
const coord = (idx: number) => (idx + 0.5) * 100;

/** Returns true if placing `stone` at (r, c) creates an active 4-in-a-row threat with at least one open end */
function hasFourThreat(
  board: number[][],
  r: number,
  c: number,
  stone: 1 | 2
): boolean {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (const [dr, dc] of dirs) {
    let count = 1;
    let openEnds = 0;

    let rr = r + dr;
    let cc = c + dc;
    while (rr >= 0 && rr < GOMOKU_SIZE && cc >= 0 && cc < GOMOKU_SIZE && board[rr][cc] === stone) {
      count++;
      rr += dr;
      cc += dc;
    }
    if (rr >= 0 && rr < GOMOKU_SIZE && cc >= 0 && cc < GOMOKU_SIZE && board[rr][cc] === 0) {
      openEnds++;
    }

    rr = r - dr;
    cc = c - dc;
    while (rr >= 0 && rr < GOMOKU_SIZE && cc >= 0 && cc < GOMOKU_SIZE && board[rr][cc] === stone) {
      count++;
      rr -= dr;
      cc -= dc;
    }
    if (rr >= 0 && rr < GOMOKU_SIZE && cc >= 0 && cc < GOMOKU_SIZE && board[rr][cc] === 0) {
      openEnds++;
    }

    if (count === 4 && openEnds >= 1) return true;
  }
  return false;
}

export const GomokuGame: React.FC<GomokuGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<GomokuState>(
    () => loadGomokuState() ?? createNewGomokuGame('easy')
  );
  const [hintPos, setHintPos] = useState<[number, number] | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [pickedDiff, setPickedDiff] = useState<GomokuDifficulty>(state.difficulty);
  const aiTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveGomokuState(state);
  }, [state]);

  // AI plays White after a gentle natural pause
  useEffect(() => {
    if (state.winner !== 0 || state.turn !== 2) return;
    aiTimerRef.current = window.setTimeout(() => {
      const copy = state.board.map((row) => [...row]);
      const move = chooseGomokuMove(copy, 2, state.difficulty);
      if (!move) return;
      const next = executeGomokuMove(state, move[0], move[1]);
      if (!next) return;
      setState(next);
      if (next.winner === 2) {
        playGentleNudge();
      } else {
        playChessMove();
        if (hasFourThreat(next.board, move[0], move[1], 2)) {
          onShowToast('⚠️ 小心！白棋已经四连啦，快堵住！');
        }
      }
    }, 320);

    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, [state, onShowToast]);

  const winSet = useMemo(
    () => new Set(state.winLine.map(([r, c]) => `${r},${c}`)),
    [state.winLine]
  );

  const handleCellClick = useCallback(
    (r: number, c: number) => {
      if (state.winner !== 0 || state.turn !== 1) return;
      if (state.board[r][c] !== 0) return;

      setHintPos(null);
      const next = executeGomokuMove(state, r, c);
      if (!next) return;
      setState(next);
      if (next.winner === 1) {
        playWinFanfare();
      } else {
        playChessMove();
        if (hasFourThreat(next.board, r, c, 1)) {
          onShowToast('🔥 漂亮！四连啦，再下一子就赢！');
        }
      }
    },
    [state, onShowToast]
  );

  const handleUndo = () => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    const prev = undoGomokuTurn(state);
    if (!prev) return;
    playCardSelect();
    setHintPos(null);
    setState(prev);
  };

  const handleHint = () => {
    if (state.winner !== 0 || state.turn !== 1) return;
    const copy = state.board.map((row) => [...row]);
    const suggested = chooseGomokuMove(copy, 1, 'normal');
    if (!suggested) return;
    playCardSelect();
    setHintPos(suggested);
  };

  const handleStartNew = (diff: GomokuDifficulty) => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setState(createNewGomokuGame(diff));
    setHintPos(null);
    setShowNewModal(false);
    playChessMove();
  };

  return (
    <div className="gm-shell">
      <header className="gm-topbar">
        <div className="gm-topbar-left">
          <button type="button" className="gm-back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>首页</span>
          </button>
          <div className="gm-title-pill">
            <span>五子棋</span>
            <span className="gm-diff-tag">
              {GOMOKU_DIFF_META[state.difficulty].shortLabel}
            </span>
          </div>
        </div>

        <div className="gm-topbar-actions">
          <button
            type="button"
            className="gm-action-btn"
            onClick={handleUndo}
            disabled={state.history.length === 0}
          >
            <Undo2 size={17} />
            <span>悔棋</span>
          </button>
          <button type="button" className="gm-action-btn" onClick={handleHint}>
            <Lightbulb size={17} />
            <span>提示</span>
          </button>
          <button
            type="button"
            className="gm-action-btn"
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
            className="gm-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      <main className="gm-main">
        <div className="gm-status-bar">
          <div className="gm-turn-badge">
            <span
              className={`gm-stone-dot ${
                state.turn === 1 ? 'gm-stone-dot--black' : 'gm-stone-dot--white'
              }`}
            />
            <span>
              {state.turn === 1 ? '轮到您（黑棋）' : '白棋思考中…'}
            </span>
          </div>
          <span style={{ fontSize: '13px', color: '#7a5c42' }}>
            第 {state.moves} 手
          </span>
        </div>

        <div className="gm-board-wrap">
          <svg
            className="gm-board-svg"
            viewBox="0 0 1500 1500"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <g stroke="#5c3e1f" strokeWidth="3">
              {Array.from({ length: GOMOKU_SIZE }).map((_, i) => (
                <React.Fragment key={i}>
                  <line x1={coord(0)} y1={coord(i)} x2={coord(14)} y2={coord(i)} />
                  <line x1={coord(i)} y1={coord(0)} x2={coord(i)} y2={coord(14)} />
                </React.Fragment>
              ))}
            </g>
            {STAR_POINTS.map(([r, c]) => (
              <circle
                key={`${r}-${c}`}
                cx={coord(c)}
                cy={coord(r)}
                r="11"
                fill="#5c3e1f"
              />
            ))}
          </svg>

          <div className="gm-overlay" role="grid" aria-label="五子棋棋盘">
            {state.board.map((row, r) =>
              row.map((stone, c) => {
                const isLast =
                  state.lastMove?.r === r && state.lastMove?.c === c;
                const isWin = winSet.has(`${r},${c}`);
                const isHint =
                  hintPos !== null && hintPos[0] === r && hintPos[1] === c;

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    className={`gm-cell-btn ${
                      stone !== 0 ? 'gm-cell-btn--has-stone' : ''
                    }`}
                    style={{
                      left: `${((c + 0.5) / GOMOKU_SIZE) * 100}%`,
                      top: `${((r + 0.5) / GOMOKU_SIZE) * 100}%`,
                    }}
                    onClick={() => handleCellClick(r, c)}
                    aria-label={
                      stone === 1
                        ? `黑棋 ${r + 1},${c + 1}`
                        : stone === 2
                          ? `白棋 ${r + 1},${c + 1}`
                          : `空位 ${r + 1},${c + 1}`
                    }
                  >
                    {stone !== 0 ? (
                      <div
                        className={[
                          'gm-stone',
                          stone === 1 ? 'gm-stone--black' : 'gm-stone--white',
                          isWin ? 'gm-stone--win' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {isLast && (
                          <>
                            <span className="gm-last-marker" />
                            <span className="gm-stone-ripple" aria-hidden="true" />
                          </>
                        )}
                      </div>
                    ) : isHint ? (
                      <span className="gm-hint-ring" />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </main>

      {showNewModal && (
        <div
          className="gm-modal-backdrop"
          onClick={() => setShowNewModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="gm-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="gm-modal-title">开启新一局五子棋</h2>
            <p className="gm-modal-sub">选择对手难度</p>
            <div className="gm-diff-list">
              {(['easy', 'normal'] as GomokuDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`gm-diff-option ${
                    pickedDiff === d ? 'gm-diff-option--active' : ''
                  }`}
                  onClick={() => setPickedDiff(d)}
                >
                  <div className="gm-diff-title">{GOMOKU_DIFF_META[d].label}</div>
                  <div className="gm-diff-desc">{GOMOKU_DIFF_META[d].desc}</div>
                </button>
              ))}
            </div>
            <div className="gm-modal-actions">
              <button
                type="button"
                className="gm-btn-secondary"
                onClick={() => setShowNewModal(false)}
              >
                继续当前局
              </button>
              <button
                type="button"
                className="gm-btn-primary"
                onClick={() => handleStartNew(pickedDiff)}
              >
                开始对弈
              </button>
            </div>
          </div>
        </div>
      )}

      {state.winner !== 0 && (
        <div className="gm-modal-backdrop" role="dialog" aria-modal="true">
          <div className="gm-modal">
            <div className="gm-win-trophy" aria-hidden="true">
              <Trophy size={36} />
            </div>
            <h2 className="gm-modal-title">
              {state.winner === 1
                ? '恭喜您赢啦！'
                : state.winner === 2
                  ? '白棋胜出，再来一局吧'
                  : '旗鼓相当，平局！'}
            </h2>
            <p className="gm-modal-sub">
              {state.winner === 1
                ? `共落子 ${state.moves} 手，五子连珠真漂亮！`
                : '差一点就赢啦，换个落子试试！'}
            </p>
            <div className="gm-modal-actions">
              <button type="button" className="gm-btn-secondary" onClick={onBackHome}>
                返回首页
              </button>
              <button
                type="button"
                className="gm-btn-primary"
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
