import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lightbulb,
  PlusCircle,
  Shuffle,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BOARD_SIZE, CellPos, MatchState, TILE_LABELS, TileType } from './types';
import {
  createNewMatchGame,
  findMatchRuns,
  findValidSwap,
  loadMatchState,
  resolveBoardStep,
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
    case 0: // Peach / Coral Apple
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <path d="M24 11 C24 6 29 5 32 7 C29 11 26 12 24 11 Z" fill="#3B8E5B" />
          <circle cx="24" cy="27" r="15" fill="#E85A4F" />
          <circle cx="19" cy="22" r="4" fill="#FF9E96" fillOpacity="0.65" />
        </svg>
      );
    case 1: // Tangerine
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <ellipse cx="24" cy="27" rx="16" ry="14" fill="#F29436" />
          <ellipse cx="24" cy="13" rx="6" ry="3" fill="#4B9A5D" />
          <ellipse cx="18" cy="22" rx="4" ry="2.5" fill="#FFD194" fillOpacity="0.7" />
        </svg>
      );
    case 2: // Jade Leaf / Pear
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <path
            d="M24 8 C37 12 40 28 24 41 C8 28 11 12 24 8 Z"
            fill="#2E9666"
          />
          <path d="M24 13 L24 37" stroke="#A7E8C7" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 3: // Blueberry / Waterdrop
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <path
            d="M24 7 C33 20 38 25 38 31 A14 14 0 1 1 10 31 C10 25 15 20 24 7 Z"
            fill="#3B78C2"
          />
          <circle cx="19" cy="30" r="3.5" fill="#A6CEF7" fillOpacity="0.7" />
        </svg>
      );
    case 4: // Plum Blossom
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
    case 5: // Golden Star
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

      // Test swap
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
      let totalGained = 0;
      let wave = 1;
      let swapTargets: CellPos[] = [a, b];

      setState((prev) => ({
        ...prev,
        board: currBoard,
        movesLeft: Math.max(0, prev.movesLeft - 1),
      }));

      while (mountedRef.current) {
        const res = resolveBoardStep(currBoard, wave, swapTargets);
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
        totalGained += res.gainedScore;
        setClearingKeys(new Set());
        setState((prev) => ({
          ...prev,
          board: currBoard,
          score: prev.score + res.gainedScore,
        }));

        await wait(170);
        swapTargets = [];
        wave++;
      }

      if (!mountedRef.current) return;

      if (!findValidSwap(currBoard)) {
        currBoard = shuffleMatchBoard(currBoard);
        onShowToast('已自动为您重新排列');
      }

      setState((prev) => {
        const won = prev.score >= prev.targetScore;
        const lost = !won && prev.movesLeft <= 0;
        if (won) playWinFanfare();
        return {
          ...prev,
          board: currBoard,
          won,
          lost,
        };
      });

      void totalGained;
      setBusy(false);
    },
    [busy, state, onShowToast]
  );

  const handleCellClick = useCallback(
    (r: number, c: number) => {
      if (busy || state.won || state.lost) return;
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
    [busy, selected, state.won, state.lost, performSwap]
  );

  const handlePointerDown = (e: React.PointerEvent, r: number, c: number) => {
    if (busy || state.won || state.lost) return;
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
    if (tr >= 0 && tr < BOARD_SIZE && tc >= 0 && tc < BOARD_SIZE) {
      performSwap({ r: start.r, c: start.c }, { r: tr, c: tc });
    }
  };

  const handleHint = useCallback(() => {
    if (busy) return;
    const pair = findValidSwap(state.board);
    if (!pair) {
      setState((prev) => ({ ...prev, board: shuffleMatchBoard(prev.board) }));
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
    setState((prev) => ({ ...prev, board: shuffleMatchBoard(prev.board) }));
    onShowToast('已重新排列水果');
  }, [busy, state.won, state.lost, onShowToast]);

  const handleStartLevel = useCallback(
    (level: number) => {
      setState(createNewMatchGame(level));
      setSelected(null);
      setHintPair(null);
      setClearingKeys(new Set());
      setComboText(null);
      playCardSelect();
      onShowToast(`已进入第 ${level} 关`);
    },
    [onShowToast]
  );

  const progressPct = Math.min(100, Math.round((state.score / state.targetScore) * 100));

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
            onClick={() => handleStartLevel(state.level)}
          >
            <PlusCircle size={17} />
            <span>重来</span>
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
            <div className="mt-score-row">
              <span className="mt-score-label">第 {state.level} 关目标得分</span>
              <span className="mt-score-val">
                {state.score} / {state.targetScore}
              </span>
            </div>
            <div className="mt-progress-track">
              <div
                className="mt-progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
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
                if (!tile) return <div key={`e-${r}-${c}`} className="mt-cell-btn" />;
                const key = `${r},${c}`;
                const isSelected = selected?.r === r && selected?.c === c;
                const isHint =
                  hintPair !== null &&
                  ((hintPair[0].r === r && hintPair[0].c === c) ||
                    (hintPair[1].r === r && hintPair[1].c === c));
                const isClearing = clearingKeys.has(key);

                const classes = [
                  'mt-cell-btn',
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
                    aria-label={TILE_LABELS[tile.type]}
                  >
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

        <p className="mt-tip">点选或滑动交换相邻图案，三个及以上同款即可消除</p>
      </main>

      {state.won && (
        <div className="mt-modal-backdrop" role="dialog" aria-modal="true">
          <div className="mt-modal">
            <div className="mt-win-trophy" aria-hidden="true">
              <Trophy size={38} />
            </div>
            <h2 className="mt-modal-title">恭喜过关！</h2>
            <p className="mt-modal-sub">第 {state.level} 关轻松拿下，色彩好、手感棒！</p>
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
                onClick={() => handleStartLevel(state.level + 1)}
              >
                进入下一关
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
              本关得分 {state.score} / {state.targetScore}，再试一次一定能过关！
            </p>
            <div className="mt-modal-actions">
              <button type="button" className="mt-btn-secondary" onClick={onBackHome}>
                返回首页
              </button>
              <button
                type="button"
                className="mt-btn-primary"
                onClick={() => handleStartLevel(state.level)}
              >
                再试一次
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
