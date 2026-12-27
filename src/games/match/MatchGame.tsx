import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import {
  BOARD_SIZE,
  CellPos,
  MatchState,
  MatchTile,
  SpecialKind,
  TILE_LABELS,
  TileType,
} from './types';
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
  playMatchSpecial,
  playMatchSwap,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/match.css';

interface MatchGameProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackHome: () => void;
  onShowToast: (msg: string) => void;
}

const TILE_COLORS: Record<TileType, string[]> = {
  0: ['#ff8d85', '#e85349', '#ffd4d0'],
  1: ['#ffba66', '#f28b29', '#ffe5bd'],
  2: ['#7ae0ad', '#2ca067', '#ccf7e1'],
  3: ['#7fc2ff', '#286bc0', '#d1e9ff'],
  4: ['#d699e0', '#9650a3', '#f4d9f8'],
  5: ['#ffe270', '#e6a519', '#fff4bf'],
};

const TileGlyph: React.FC<{ type: TileType }> = React.memo(({ type }) => {
  switch (type) {
    case 0:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <defs>
            <radialGradient id="mt-g0" cx="35%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#FFA89E" />
              <stop offset="52%" stopColor="#E9554A" />
              <stop offset="100%" stopColor="#B82B23" />
            </radialGradient>
          </defs>
          <path d="M24 12 C24 6 30 5 34 8 C30 12 27 13 24 12 Z" fill="#3C9961" />
          <circle cx="24" cy="27" r="15.5" fill="url(#mt-g0)" stroke="#B02C24" strokeOpacity="0.3" strokeWidth="1" />
          <ellipse cx="18.5" cy="21" rx="4.8" ry="2.8" transform="rotate(-28 18.5 21)" fill="#FFFFFF" fillOpacity="0.62" />
        </svg>
      );
    case 1:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <defs>
            <radialGradient id="mt-g1" cx="35%" cy="28%" r="68%">
              <stop offset="0%" stopColor="#FFD28E" />
              <stop offset="55%" stopColor="#F38D26" />
              <stop offset="100%" stopColor="#C15E0C" />
            </radialGradient>
          </defs>
          <ellipse cx="24" cy="27.5" rx="16.5" ry="14.2" fill="url(#mt-g1)" stroke="#B85C0F" strokeOpacity="0.3" strokeWidth="1" />
          <ellipse cx="24" cy="13" rx="6.5" ry="3.2" fill="#469F5B" />
          <ellipse cx="18" cy="21.5" rx="4.8" ry="2.6" transform="rotate(-20 18 21.5)" fill="#FFFFFF" fillOpacity="0.62" />
        </svg>
      );
    case 2:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <defs>
            <linearGradient id="mt-g2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#5CD397" />
              <stop offset="55%" stopColor="#289965" />
              <stop offset="100%" stopColor="#166642" />
            </linearGradient>
          </defs>
          <path d="M24 7 C38 11.5 41 28 24 41.5 C7 28 10 11.5 24 7 Z" fill="url(#mt-g2)" stroke="#155D3C" strokeOpacity="0.3" strokeWidth="1" />
          <path d="M24 12.5 L24 37.5" stroke="#C8F7DF" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M24 20 L30 16.5 M24 26.5 L18 23" stroke="#C8F7DF" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.78" />
        </svg>
      );
    case 3:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <defs>
            <radialGradient id="mt-g3" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#92CEFF" />
              <stop offset="52%" stopColor="#2B72C9" />
              <stop offset="100%" stopColor="#184385" />
            </radialGradient>
          </defs>
          <path
            d="M24 6.5 C33.5 19.5 38.5 25 38.5 31 A14.5 14.5 0 1 1 9.5 31 C9.5 25 14.5 19.5 24 6.5 Z"
            fill="url(#mt-g3)"
            stroke="#17407E"
            strokeOpacity="0.3"
            strokeWidth="1"
          />
          <ellipse cx="18.5" cy="29.5" rx="4.2" ry="2.8" transform="rotate(-35 18.5 29.5)" fill="#FFFFFF" fillOpacity="0.68" />
        </svg>
      );
    case 4:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <defs>
            <radialGradient id="mt-g4" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#DF9EEA" />
              <stop offset="58%" stopColor="#9D54AA" />
              <stop offset="100%" stopColor="#6D2D7A" />
            </radialGradient>
          </defs>
          <g fill="url(#mt-g4)">
            <circle cx="24" cy="14" r="7.8" />
            <circle cx="34" cy="21" r="7.8" />
            <circle cx="30" cy="33" r="7.8" />
            <circle cx="18" cy="33" r="7.8" />
            <circle cx="14" cy="21" r="7.8" />
          </g>
          <circle cx="24" cy="24" r="6.4" fill="#FFE047" stroke="#D99B0E" strokeWidth="1.2" />
          <circle cx="22.2" cy="22.2" r="2" fill="#FFFDF5" fillOpacity="0.75" />
        </svg>
      );
    case 5:
    default:
      return (
        <svg viewBox="0 0 48 48" className="mt-tile-svg" aria-hidden="true">
          <defs>
            <radialGradient id="mt-g5" cx="40%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#FFF099" />
              <stop offset="55%" stopColor="#F0B524" />
              <stop offset="100%" stopColor="#C17D0A" />
            </radialGradient>
          </defs>
          <polygon
            points="24,5.5 29.8,17.5 43,19.2 33.2,28.4 35.8,41.6 24,35.1 12.2,41.6 14.8,28.4 5,19.2 18.2,17.5"
            fill="url(#mt-g5)"
            stroke="#B97808"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="21" cy="20" r="3" fill="#FFFFFF" fillOpacity="0.52" />
        </svg>
      );
  }
});
TileGlyph.displayName = 'TileGlyph';

interface ParticleFx {
  id: string;
  xPct: number;
  yPct: number;
  tx: number;
  ty: number;
  size: number;
  color: string;
  ice: boolean;
  rot: number;
}

interface BeamFx {
  id: string;
  kind: SpecialKind;
  r: number;
  c: number;
}

interface FloatScoreFx {
  id: string;
  xPct: number;
  yPct: number;
  text: string;
}

interface DragLiveState {
  r: number;
  c: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  pointerId: number;
  triggered: boolean;
}

const wait = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

let fxSeq = 1;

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
  const [clearingIds, setClearingIds] = useState<Set<string>>(new Set());
  const [swappingIds, setSwappingIds] = useState<Set<string>>(new Set());
  const [spawnDropRows, setSpawnDropRows] = useState<Record<string, number>>({});
  const [bounceOffset, setBounceOffset] = useState<Record<string, { dx: number; dy: number }>>({});
  const [dragLive, setDragLive] = useState<DragLiveState | null>(null);
  const [busy, setBusy] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [hudPulseKey, setHudPulseKey] = useState(0);
  const [comboText, setComboText] = useState<string | null>(null);
  const [particles, setParticles] = useState<ParticleFx[]>([]);
  const [beams, setBeams] = useState<BeamFx[]>([]);
  const [floatScores, setFloatScores] = useState<FloatScoreFx[]>([]);
  const [showNewModal, setShowNewModal] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(false);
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

  // Trigger subtle micro-shake on big blasts
  const triggerShake = useCallback(() => {
    setShaking(false);
    window.requestAnimationFrame(() => {
      if (!mountedRef.current) return;
      setShaking(true);
      window.setTimeout(() => {
        if (mountedRef.current) setShaking(false);
      }, 240);
    });
  }, []);

  // Spawn colorful burst particles + ice shards + special beams + floating score
  const spawnWaveFx = useCallback(
    (
      clearedCells: Array<{ r: number; c: number; type: TileType; hadIce: boolean }>,
      triggeredSpecials: Array<{ r: number; c: number; kind: SpecialKind }>,
      gainedScore: number
    ) => {
      const newParticles: ParticleFx[] = [];
      let sumR = 0;
      let sumC = 0;

      for (const cell of clearedCells) {
        sumR += cell.r;
        sumC += cell.c;
        const xPct = (cell.c + 0.5) * 12.5;
        const yPct = (cell.r + 0.5) * 12.5;
        const palette = TILE_COLORS[cell.type] ?? TILE_COLORS[0];
        const count = cell.hadIce ? 5 : 4;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.65;
          const dist = 20 + Math.random() * 28;
          newParticles.push({
            id: `p-${fxSeq++}`,
            xPct,
            yPct,
            tx: Math.round(Math.cos(angle) * dist),
            ty: Math.round(Math.sin(angle) * dist),
            size: 6 + Math.round(Math.random() * 5),
            color: palette[i % palette.length],
            ice: false,
            rot: Math.round((Math.random() - 0.5) * 260),
          });
        }
        if (cell.hadIce) {
          for (let i = 0; i < 4; i++) {
            const angle = (Math.PI * 2 * i) / 4 + Math.random() * 0.5;
            const dist = 24 + Math.random() * 26;
            newParticles.push({
              id: `ice-${fxSeq++}`,
              xPct,
              yPct,
              tx: Math.round(Math.cos(angle) * dist),
              ty: Math.round(Math.sin(angle) * dist),
              size: 7 + Math.round(Math.random() * 4),
              color: '#bae6fd',
              ice: true,
              rot: Math.round(Math.random() * 300),
            });
          }
        }
      }

      if (newParticles.length > 0) {
        const ids = new Set(newParticles.map((p) => p.id));
        setParticles((prev) => [...prev, ...newParticles]);
        window.setTimeout(() => {
          if (mountedRef.current) {
            setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
          }
        }, 460);
      }

      if (triggeredSpecials.length > 0) {
        const newBeams: BeamFx[] = triggeredSpecials.map((sp) => ({
          id: `b-${fxSeq++}`,
          kind: sp.kind,
          r: sp.r,
          c: sp.c,
        }));
        const bIds = new Set(newBeams.map((b) => b.id));
        setBeams((prev) => [...prev, ...newBeams]);
        window.setTimeout(() => {
          if (mountedRef.current) {
            setBeams((prev) => prev.filter((b) => !bIds.has(b.id)));
          }
        }, 400);
      }

      if (clearedCells.length > 0 && gainedScore > 0) {
        const avgC = sumC / clearedCells.length;
        const avgR = sumR / clearedCells.length;
        const scoreFx: FloatScoreFx = {
          id: `fs-${fxSeq++}`,
          xPct: (avgC + 0.5) * 12.5,
          yPct: (avgR + 0.5) * 12.5,
          text: `+${gainedScore}`,
        };
        setFloatScores((prev) => [...prev, scoreFx]);
        window.setTimeout(() => {
          if (mountedRef.current) {
            setFloatScores((prev) => prev.filter((f) => f.id !== scoreFx.id));
          }
        }, 700);
      }
    },
    []
  );

  const performSwap = useCallback(
    async (a: CellPos, b: CellPos) => {
      if (busy || state.won || state.lost) return;
      if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return;

      const tileA = state.board[a.r]?.[a.c];
      const tileB = state.board[b.r]?.[b.c];
      if (!tileA || !tileB) return;

      setHintPair(null);
      setSelected(null);
      setDragLive(null);

      const swapped = state.board.map((row) => row.map((t) => (t ? { ...t } : null)));
      swapped[a.r][a.c] = tileB;
      swapped[b.r][b.c] = tileA;

      const bothSpecial = tileA.special !== 'none' && tileB.special !== 'none';
      const hasMatch = bothSpecial || findMatchRuns(swapped).length > 0;

      if (!hasMatch) {
        // Tactile spring bounce-back animation instead of jarring error toast!
        setBusy(true);
        playGentleNudge();
        const cellPx = (stageRef.current?.clientWidth ?? 360) / BOARD_SIZE;
        const dCol = (b.c - a.c) * cellPx * 0.42;
        const dRow = (b.r - a.r) * cellPx * 0.42;
        setSwappingIds(new Set([tileA.id, tileB.id]));
        setBounceOffset({
          [tileA.id]: { dx: dCol, dy: dRow },
          [tileB.id]: { dx: -dCol, dy: -dRow },
        });
        await wait(125);
        if (!mountedRef.current) return;
        setBounceOffset({});
        await wait(160);
        if (!mountedRef.current) return;
        setSwappingIds(new Set());
        setBusy(false);
        return;
      }

      setBusy(true);
      playMatchSwap();

      let currBoard = swapped;
      let currIce = state.ice.map((row) => [...row]);
      let currScore = state.score;
      let currGoal = state.goal;
      let goalAchieved = false;
      let wave = 1;
      let swapTargets: CellPos[] = [a, b];
      let forceCells: CellPos[] = bothSpecial ? [a, b] : [];
      const nextMovesLeft = Math.max(0, state.movesLeft - 1);

      // Smoothly animate the two swapped tiles sliding across each other
      setSwappingIds(new Set([tileA.id, tileB.id]));
      setState((prev) => ({
        ...prev,
        board: currBoard,
        movesLeft: nextMovesLeft,
      }));
      await wait(175);
      if (!mountedRef.current) return;
      setSwappingIds(new Set());

      while (mountedRef.current) {
        const res = resolveBoardStep(
          currBoard,
          state.mask,
          currIce,
          wave,
          swapTargets,
          forceCells
        );
        if (!res.hadMatches) break;

        // Collect IDs of tiles about to pop for squash-and-pop animation
        const popIds = new Set<string>();
        for (const k of res.clearedKeys) {
          const [rr, cc] = k.split(',').map(Number);
          const t = currBoard[rr]?.[cc];
          if (t) popIds.add(t.id);
        }

        setClearingIds(popIds);
        spawnWaveFx(res.clearedCells, res.triggeredSpecials, res.gainedScore);

        if (res.triggeredSpecials.length > 0) {
          playMatchSpecial();
          triggerShake();
        } else {
          playCombo(wave);
          if (wave >= 2) triggerShake();
        }

        if (wave >= 2) {
          const label =
            wave === 2 ? '✨ 连击 ×2' : wave === 3 ? '🌟 太棒了 ×3' : `🔥 精彩绝伦 ×${wave}`;
          setComboText(label);
          window.setTimeout(() => {
            if (mountedRef.current) setComboText(null);
          }, 1200);
        }

        await wait(205);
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

        // Stage newly spawned tiles above the board so they drop in smoothly
        setClearingIds(new Set());
        setSpawnDropRows(res.spawnDropRows);
        setHudPulseKey((k) => k + 1);
        setState((prev) => ({
          ...prev,
          board: currBoard,
          ice: currIce,
          score: currScore,
          goal: currGoal,
        }));

        // Next frame: release spawn offsets so CSS spring gravity glides them down!
        await new Promise<void>((resolve) =>
          window.requestAnimationFrame(() =>
            window.requestAnimationFrame(() => resolve())
          )
        );
        if (!mountedRef.current) return;
        setSpawnDropRows({});

        await wait(255);
        swapTargets = [];
        forceCells = [];
        wave++;
      }

      if (!mountedRef.current) return;

      if (!findValidSwap(currBoard)) {
        currBoard = shuffleMatchBoard(currBoard, state.mask);
        onShowToast('🔄 已自动为您重新排列');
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
    [busy, state, onShowToast, spawnWaveFx, triggerShake]
  );

  const handleTileClick = useCallback(
    (r: number, c: number) => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        return;
      }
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

  const handleTilePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    r: number,
    c: number
  ) => {
    if (busy || state.won || state.lost || !state.mask[r]?.[c]) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragLive({
      r,
      c,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      pointerId: e.pointerId,
      triggered: false,
    });
  };

  const handleTilePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragLive || dragLive.pointerId !== e.pointerId || dragLive.triggered || busy) {
      return;
    }
    const rawDx = e.clientX - dragLive.startX;
    const rawDy = e.clientY - dragLive.startY;
    const dist = Math.hypot(rawDx, rawDy);

    // Trigger swap IMMEDIATELY on drag >= 18px (super snappy on phones!)
    if (dist >= 18) {
      let tr = dragLive.r;
      let tc = dragLive.c;
      if (Math.abs(rawDx) > Math.abs(rawDy)) {
        tc += rawDx > 0 ? 1 : -1;
      } else {
        tr += rawDy > 0 ? 1 : -1;
      }
      suppressClickRef.current = true;
      setDragLive(null);
      if (
        tr >= 0 &&
        tr < BOARD_SIZE &&
        tc >= 0 &&
        tc < BOARD_SIZE &&
        state.mask[tr]?.[tc]
      ) {
        performSwap({ r: dragLive.r, c: dragLive.c }, { r: tr, c: tc });
      }
      return;
    }

    // Subtle live finger-follow nudge before swap threshold
    const clamp = (v: number) => Math.max(-14, Math.min(14, v));
    const dx = Math.abs(rawDx) >= Math.abs(rawDy) ? clamp(rawDx * 0.75) : 0;
    const dy = Math.abs(rawDy) > Math.abs(rawDx) ? clamp(rawDy * 0.75) : 0;
    setDragLive((prev) => (prev ? { ...prev, dx, dy } : null));
  };

  const handleTilePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragLive && dragLive.pointerId === e.pointerId) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      setDragLive(null);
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
    setClearingIds(new Set());
    setSwappingIds(new Set());
    setSpawnDropRows({});
    setBounceOffset({});
    setComboText(null);
    setShowNewModal(false);
    playCardSelect();
  };

  const handleStartRandomLevel = (nextLevel: boolean) => {
    const fresh = createNewMatchGame(nextLevel ? state.level + 1 : state.level, {
      excludeMapId: state.mapId,
      excludeGoalType: state.goal.type,
    });
    setState(fresh);
    setSelected(null);
    setHintPair(null);
    setClearingIds(new Set());
    setSwappingIds(new Set());
    setSpawnDropRows({});
    setBounceOffset({});
    setComboText(null);
    setShowNewModal(false);
    playCardSelect();
  };

  // Compute organic outer-corner radii for the sculpted jade board silhouette
  const cornerRadii = useMemo(() => {
    const m = state.mask;
    const has = (r: number, c: number) => Boolean(m[r]?.[c]);
    return Array.from({ length: BOARD_SIZE }, (_, r) =>
      Array.from({ length: BOARD_SIZE }, (__, c) => {
        if (!has(r, c)) return '0px';
        const top = has(r - 1, c);
        const bottom = has(r + 1, c);
        const left = has(r, c - 1);
        const right = has(r, c + 1);
        const tl = !top && !left ? '16px' : '0px';
        const tr = !top && !right ? '16px' : '0px';
        const br = !bottom && !right ? '16px' : '0px';
        const bl = !bottom && !left ? '16px' : '0px';
        return `${tl} ${tr} ${br} ${bl}`;
      })
    );
  }, [state.mask]);

  // Flatten active board tiles for stable-key GPU-accelerated rendering
  const activeTiles = useMemo(() => {
    const list: Array<{ tile: MatchTile; r: number; c: number }> = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const tile = state.board[r]?.[c];
        if (tile && state.mask[r]?.[c]) {
          list.push({ tile, r, c });
        }
      }
    }
    return list;
  }, [state.board, state.mask]);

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
                      key={`${item.tileType}-${hudPulseKey}`}
                      className={`mt-collect-pill ${
                        done ? 'mt-collect-pill--done' : ''
                      } ${hudPulseKey > 0 ? 'mt-collect-pill--pulse' : ''}`}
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
                        Math.round(
                          (state.goal.cleared / Math.max(1, state.goal.total)) * 100
                        )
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
                        Math.round(
                          (state.score / Math.max(1, state.goal.target)) * 100
                        )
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

        <div className={`mt-board-wrap ${shaking ? 'mt-board-wrap--shake' : ''}`}>
          <div className="mt-stage" ref={stageRef}>
            {/* Layer 1: Seamless sculpted jade-wood board silhouette */}
            <div className="mt-silhouette-layer" aria-hidden="true">
              {state.mask.map((row, r) =>
                row.map((playable, c) => (
                  <div
                    key={`sil-${r}-${c}`}
                    className={`mt-sil-cell ${playable ? 'mt-sil-cell--active' : ''}`}
                    style={playable ? { borderRadius: cornerRadii[r][c] } : undefined}
                  />
                ))
              )}
            </div>

            {/* Layer 2: Recessed garden slots & gleaming frost plates (cutouts fully open!) */}
            <div className="mt-slots-layer" aria-hidden="true">
              {state.mask.map((row, r) =>
                row.map((playable, c) => {
                  if (!playable) {
                    return <div key={`cut-${r}-${c}`} className="mt-slot-cutout" />;
                  }
                  const hasIce = (state.ice[r]?.[c] ?? 0) > 0;
                  const isAlt = (r + c) % 2 === 1;
                  return (
                    <div key={`slot-${r}-${c}`} className="mt-slot-cell">
                      <div
                        className={[
                          'mt-slot-inner',
                          isAlt ? 'mt-slot-inner--alt' : '',
                          hasIce ? 'mt-slot-inner--ice' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {hasIce && (
                          <>
                            <span className="mt-ice-glint" />
                            <span className="mt-ice-glint mt-ice-glint--sm" />
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Layer 3: GPU-accelerated absolute tiles for smooth swaps & elastic gravity drops */}
            <div className="mt-tiles-layer" role="grid" aria-label="开心消消乐棋盘">
              {activeTiles.map(({ tile, r, c }) => {
                const isSelected = selected?.r === r && selected?.c === c;
                const isHint =
                  hintPair !== null &&
                  ((hintPair[0].r === r && hintPair[0].c === c) ||
                    (hintPair[1].r === r && hintPair[1].c === c));
                const isClearing = clearingIds.has(tile.id);
                const isSwapping = swappingIds.has(tile.id);
                const spawnDrop = spawnDropRows[tile.id] ?? 0;
                const bounce = bounceOffset[tile.id];
                const isDraggingThis =
                  dragLive !== null && dragLive.r === r && dragLive.c === c;
                const dx = (bounce?.dx ?? 0) + (isDraggingThis ? dragLive.dx : 0);
                const dy = (bounce?.dy ?? 0) + (isDraggingThis ? dragLive.dy : 0);
                const renderRow = r - spawnDrop;
                const hasIce = (state.ice[r]?.[c] ?? 0) > 0;

                const moverClasses = [
                  'mt-tile-mover',
                  spawnDrop > 0 ? 'mt-tile-mover--instant' : '',
                  isSwapping ? 'mt-tile-mover--swapping' : '',
                  isDraggingThis ? 'mt-tile-mover--dragging' : '',
                  isSelected ? 'mt-tile-mover--selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                const innerClasses = [
                  'mt-tile-inner',
                  isSelected ? 'mt-tile-inner--selected' : '',
                  isHint ? 'mt-tile-inner--hint' : '',
                  isClearing ? 'mt-tile-inner--clearing' : '',
                  tile.special === 'row' ? 'mt-tile-inner--special-row' : '',
                  tile.special === 'col' ? 'mt-tile-inner--special-col' : '',
                  tile.special === 'bomb' ? 'mt-tile-inner--special-bomb' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <div
                    key={tile.id}
                    className={moverClasses}
                    style={{
                      transform: `translate3d(calc(${c * 100}% + ${dx}px), calc(${
                        renderRow * 100
                      }% + ${dy}px), 0)`,
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${TILE_LABELS[tile.type]}${hasIce ? '（薄冰）' : ''}`}
                    onPointerDown={(e) => handleTilePointerDown(e, r, c)}
                    onPointerMove={handleTilePointerMove}
                    onPointerUp={handleTilePointerUp}
                    onPointerCancel={handleTilePointerUp}
                    onClick={() => handleTileClick(r, c)}
                  >
                    <div className={innerClasses}>
                      <TileGlyph type={tile.type} />
                      {tile.special !== 'none' && (
                        <span className="mt-special-badge" aria-hidden="true">
                          {tile.special === 'row'
                            ? '↔'
                            : tile.special === 'col'
                              ? '↕'
                              : '✦'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Layer 4: Juicy FX (particles, ice shards, beams, shockwaves, floating scores) */}
            <div className="mt-fx-layer" aria-hidden="true">
              {beams.map((b) =>
                b.kind === 'bomb' ? (
                  <div
                    key={b.id}
                    className="mt-shockwave"
                    style={{
                      left: `${(b.c + 0.5) * 12.5}%`,
                      top: `${(b.r + 0.5) * 12.5}%`,
                    }}
                  />
                ) : (
                  <div
                    key={b.id}
                    className={`mt-beam ${
                      b.kind === 'row' ? 'mt-beam--row' : 'mt-beam--col'
                    }`}
                    style={
                      b.kind === 'row'
                        ? { top: `${(b.r + 0.5) * 12.5}%` }
                        : { left: `${(b.c + 0.5) * 12.5}%` }
                    }
                  />
                )
              )}

              {particles.map((p) => (
                <span
                  key={p.id}
                  className={`mt-particle ${p.ice ? 'mt-particle--ice' : ''}`}
                  style={
                    {
                      left: `${p.xPct}%`,
                      top: `${p.yPct}%`,
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      backgroundColor: p.color,
                      '--tx': `${p.tx}px`,
                      '--ty': `${p.ty}px`,
                      '--rot': `${p.rot}deg`,
                    } as React.CSSProperties
                  }
                />
              ))}

              {floatScores.map((fs) => (
                <span
                  key={fs.id}
                  className="mt-float-score"
                  style={{ left: `${fs.xPct}%`, top: `${fs.yPct}%` }}
                >
                  {fs.text}
                </span>
              ))}
            </div>
          </div>

          {comboText && (
            <div className="mt-combo-banner" key={comboText}>
              {comboText}
            </div>
          )}
        </div>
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
            <p className="mt-modal-sub">重玩本关或换一关继续</p>
            <div className="mt-modal-actions mt-modal-actions--stack">
              <button
                type="button"
                className="mt-btn-primary"
                onClick={() => handleStartRandomLevel(false)}
              >
                换一关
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
            <p className="mt-modal-sub">「{state.mapName}」挑战成功！</p>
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
                下一关
              </button>
            </div>
          </div>
        </div>
      )}

      {state.lost && (
        <div className="mt-modal-backdrop" role="dialog" aria-modal="true">
          <div className="mt-modal">
            <h2 className="mt-modal-title">就差一点点啦</h2>
            <p className="mt-modal-sub">步数用完啦，再来一次吧</p>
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
                换一关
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
