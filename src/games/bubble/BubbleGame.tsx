import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  RotateCcw,
  Repeat2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BOARD_H,
  BOARD_W,
  BUBBLE_R,
  cellCenter,
  clampAimAngle,
  computeAimPath,
  createNewBubbleGame,
  DANGER_Y,
  detectBubbleCollision,
  findSnapCell,
  LAUNCH_X,
  LAUNCH_Y,
  loadBubbleState,
  resolveShotLanding,
  saveBubbleState,
  swapLauncherBubbles,
  undoBubbleShot,
} from './engine';
import {
  BUBBLE_PALETTE,
  BubbleColor,
  BubbleDifficulty,
  BubbleState,
  DIFFICULTY_CONFIG,
} from './types';
import {
  playCardMove,
  playCardSelect,
  playCombo,
  playGentleNudge,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/bubble.css';

interface BubbleGameProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackHome: () => void;
  onShowToast: (message: string) => void;
}

interface FlyingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColor;
}

interface FallingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColor;
  alpha: number;
}

interface PopParticle {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
  ring: boolean;
  vx: number;
  vy: number;
}

const NEXT_BUBBLE_X = LAUNCH_X - 96;
const NEXT_BUBBLE_Y = LAUNCH_Y + 8;
const NEXT_BUBBLE_HIT_R = 32;
const SHOT_SPEED = 760; // logical px / sec

function drawEmblem(
  ctx: CanvasRenderingContext2D,
  symbol: string,
  x: number,
  y: number,
  r: number
) {
  ctx.save();
  ctx.translate(x, y + r * 0.04);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.beginPath();

  const s = r * 0.36;
  if (symbol === 'heart') {
    ctx.moveTo(0, s * 0.9);
    ctx.bezierCurveTo(-s * 1.3, s * 0.1, -s * 1.1, -s * 1.0, 0, -s * 0.25);
    ctx.bezierCurveTo(s * 1.1, -s * 1.0, s * 1.3, s * 0.1, 0, s * 0.9);
    ctx.fill();
  } else if (symbol === 'star') {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const b = a + Math.PI / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * s, Math.sin(a) * s);
      else ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
      ctx.lineTo(Math.cos(b) * s * 0.48, Math.sin(b) * s * 0.48);
    }
    ctx.closePath();
    ctx.fill();
  } else if (symbol === 'leaf') {
    ctx.ellipse(0, 0, s * 0.56, s * 0.95, Math.PI / 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (symbol === 'drop') {
    ctx.moveTo(0, -s * 1.05);
    ctx.quadraticCurveTo(s * 0.95, s * 0.15, 0, s * 0.9);
    ctx.quadraticCurveTo(-s * 0.95, s * 0.15, 0, -s * 1.05);
    ctx.fill();
  } else if (symbol === 'diamond') {
    ctx.moveTo(0, -s * 1.0);
    ctx.lineTo(s * 0.78, 0);
    ctx.lineTo(0, s * 1.0);
    ctx.lineTo(-s * 0.78, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    // petal / flower dot
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.moveTo(Math.cos(a) * s * 0.45 + s * 0.34, Math.sin(a) * s * 0.45);
      ctx.arc(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.45, s * 0.34, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  ctx.restore();
}

function drawBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colorId: BubbleColor,
  alpha = 1
) {
  const p = BUBBLE_PALETTE[colorId] ?? BUBBLE_PALETTE[0];
  ctx.save();
  ctx.globalAlpha = alpha;

  // Soft contact shadow
  ctx.beginPath();
  ctx.arc(x, y + 2, r - 0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(7, 30, 35, 0.24)';
  ctx.fill();

  // Main glossy sphere gradient
  const grad = ctx.createRadialGradient(
    x - r * 0.32,
    y - r * 0.34,
    r * 0.1,
    x,
    y,
    r
  );
  grad.addColorStop(0, p.light);
  grad.addColorStop(0.45, p.base);
  grad.addColorStop(1, p.dark);

  ctx.beginPath();
  ctx.arc(x, y, r - 0.6, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Delicate outer rim
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.stroke();

  // Inner mini emblem for effortless senior color distinction
  drawEmblem(ctx, p.symbol, x, y, r);

  // Top-left specular highlight
  ctx.beginPath();
  ctx.ellipse(x - r * 0.34, y - r * 0.38, r * 0.3, r * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fill();

  // Bottom bounce glint
  ctx.beginPath();
  ctx.arc(x + r * 0.26, y + r * 0.42, r * 0.12, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fill();

  ctx.restore();
}

export const BubbleGame: React.FC<BubbleGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [gameState, setGameState] = useState<BubbleState>(() => {
    const saved = loadBubbleState();
    return saved ?? createNewBubbleGame('easy', { level: 1 });
  });
  const [showNewModal, setShowNewModal] = useState(false);
  const [selectedDiff, setSelectedDiff] = useState<BubbleDifficulty>(
    gameState.difficulty
  );

  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasFrameRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Refs synced for smooth 60fps canvas animation without React re-renders
  const stateRef = useRef<BubbleState>(gameState);
  const aimAngleRef = useRef<number>(-Math.PI / 2);
  const isPointerDownRef = useRef<boolean>(false);
  const isTouchRef = useRef<boolean>(false);
  const showAimRef = useRef<boolean>(true);
  const flyingRef = useRef<FlyingBubble | null>(null);
  const fallingRef = useRef<FallingBubble[]>([]);
  const particlesRef = useRef<PopParticle[]>([]);
  const ceilingFlashRef = useRef<number>(0);

  useEffect(() => {
    stateRef.current = gameState;
    saveBubbleState(gameState);
  }, [gameState]);

  // Fit canvas cleanly inside available viewport with exact logical aspect ratio
  useEffect(() => {
    const wrap = stageWrapRef.current;
    const frame = canvasFrameRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !frame || !canvas) return;

    const aspect = BOARD_W / BOARD_H;
    const updateSize = () => {
      const rect = wrap.getBoundingClientRect();
      const maxW = Math.max(260, rect.width);
      const maxH = Math.max(340, rect.height);
      let displayW = maxW;
      let displayH = displayW / aspect;
      if (displayH > maxH) {
        displayH = maxH;
        displayW = displayH * aspect;
      }
      frame.style.width = `${Math.floor(displayW)}px`;
      frame.style.height = `${Math.floor(displayH)}px`;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(BOARD_W * dpr);
      canvas.height = Math.round(BOARD_H * dpr);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  const spawnPopEffects = useCallback(
    (items: { r: number; c: number; color: BubbleColor }[], rowParity: 0 | 1) => {
      for (const item of items) {
        const pos = cellCenter(item.r, item.c, rowParity, BUBBLE_R);
        const pal = BUBBLE_PALETTE[item.color] ?? BUBBLE_PALETTE[0];
        particlesRef.current.push({
          x: pos.x,
          y: pos.y,
          r: BUBBLE_R * 0.65,
          maxR: BUBBLE_R * 1.65,
          color: pal.light,
          alpha: 0.9,
          ring: true,
          vx: 0,
          vy: 0,
        });
        for (let i = 0; i < 4; i++) {
          const ang = (Math.PI * 2 * i) / 4 + Math.random() * 0.7;
          const spd = 60 + Math.random() * 90;
          particlesRef.current.push({
            x: pos.x,
            y: pos.y,
            r: 3 + Math.random() * 2.5,
            maxR: 0,
            color: i % 2 === 0 ? '#ffffff' : pal.light,
            alpha: 0.95,
            ring: false,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 20,
          });
        }
      }
    },
    []
  );

  const spawnFallingEffects = useCallback(
    (items: { r: number; c: number; color: BubbleColor }[], rowParity: 0 | 1) => {
      for (const item of items) {
        const pos = cellCenter(item.r, item.c, rowParity, BUBBLE_R);
        fallingRef.current.push({
          x: pos.x,
          y: pos.y,
          vx: (Math.random() - 0.5) * 110,
          vy: -60 - Math.random() * 60,
          color: item.color,
          alpha: 1,
        });
      }
    },
    []
  );

  // Main 60fps Canvas render & physics loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dpr = canvas.width / BOARD_W;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const st = stateRef.current;

        // 1. Update flying projectile with sub-step collision
        const fly = flyingRef.current;
        if (fly) {
          const subSteps = 6;
          const subDt = dt / subSteps;
          let landed = false;

          for (let s = 0; s < subSteps; s++) {
            fly.x += fly.vx * subDt;
            fly.y += fly.vy * subDt;

            // Side-wall elastic reflection
            if (fly.x < BUBBLE_R) {
              fly.x = BUBBLE_R + (BUBBLE_R - fly.x);
              fly.vx = Math.abs(fly.vx);
            } else if (fly.x > BOARD_W - BUBBLE_R) {
              fly.x = BOARD_W - BUBBLE_R - (fly.x - (BOARD_W - BUBBLE_R));
              fly.vx = -Math.abs(fly.vx);
            }

            const hit = detectBubbleCollision(
              fly.x,
              fly.y,
              st.grid,
              st.rowParity,
              BUBBLE_R
            );
            if (hit.hit) {
              const snap = findSnapCell(
                fly.x,
                Math.max(BUBBLE_R, fly.y),
                st.grid,
                st.rowParity,
                BUBBLE_R
              );
              const oldParity = st.rowParity;
              const outcome = resolveShotLanding(st, snap.r, snap.c);
              flyingRef.current = null;
              landed = true;

              if (outcome.popped.length > 0) {
                spawnPopEffects(outcome.popped, oldParity);
                if (outcome.dropped.length > 0) {
                  spawnFallingEffects(outcome.dropped, oldParity);
                }
                const step = Math.min(8, Math.floor(outcome.comboSize / 2));
                playCombo(step);
                if (outcome.dropped.length >= 3) {
                  onShowToast(`漂亮！消掉 ${outcome.popped.length} 个，震落 ${outcome.dropped.length} 个！`);
                }
              } else {
                playCardMove();
                if (outcome.ceilingDropped) {
                  ceilingFlashRef.current = 1;
                  playGentleNudge();
                  onShowToast('上方新添了一排泡泡');
                }
              }

              if (outcome.state.won) {
                playWinFanfare();
              } else if (outcome.state.lost) {
                playGentleNudge();
              }

              stateRef.current = outcome.state;
              setGameState(outcome.state);
              break;
            }
          }

          // Defensive bounds check
          if (!landed && (fly.y < -BUBBLE_R || fly.y > BOARD_H + 40)) {
            flyingRef.current = null;
          }
        }

        // 2. Update falling floating bubbles
        if (fallingRef.current.length > 0) {
          const nextFalling: FallingBubble[] = [];
          for (const fb of fallingRef.current) {
            fb.vy += 680 * dt;
            fb.x += fb.vx * dt;
            fb.y += fb.vy * dt;
            if (fb.y > BOARD_H - 40) {
              fb.alpha -= dt * 3.5;
            }
            if (fb.y < BOARD_H + 40 && fb.alpha > 0.05) {
              nextFalling.push(fb);
            }
          }
          fallingRef.current = nextFalling;
        }

        // 3. Update pop particles
        if (particlesRef.current.length > 0) {
          const nextP: PopParticle[] = [];
          for (const pt of particlesRef.current) {
            if (pt.ring) {
              pt.r += (pt.maxR - pt.r) * Math.min(1, dt * 11);
              pt.alpha -= dt * 3.2;
            } else {
              pt.x += pt.vx * dt;
              pt.y += pt.vy * dt;
              pt.vy += 180 * dt;
              pt.alpha -= dt * 2.6;
            }
            if (pt.alpha > 0.04) nextP.push(pt);
          }
          particlesRef.current = nextP;
        }

        if (ceilingFlashRef.current > 0) {
          ceilingFlashRef.current = Math.max(0, ceilingFlashRef.current - dt * 2.6);
        }

        // === DRAW SCENE ===
        const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
        bg.addColorStop(0, '#124653');
        bg.addColorStop(0.58, '#1b606e');
        bg.addColorStop(1, '#247582');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, BOARD_W, BOARD_H);

        // Subtle serene light beams in background
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.beginPath();
        ctx.moveTo(60, 0);
        ctx.lineTo(190, 0);
        ctx.lineTo(120, BOARD_H);
        ctx.lineTo(0, BOARD_H);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(280, 0);
        ctx.lineTo(395, 0);
        ctx.lineTo(440, BOARD_H);
        ctx.lineTo(310, BOARD_H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Top ceiling bar flash when a new row descends
        if (ceilingFlashRef.current > 0) {
          ctx.fillStyle = `rgba(255, 224, 150, ${ceilingFlashRef.current * 0.25})`;
          ctx.fillRect(0, 0, BOARD_W, 54);
        }

        // Danger line above row 11
        ctx.save();
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 218, 128, 0.55)';
        ctx.beginPath();
        ctx.moveTo(10, DANGER_Y);
        ctx.lineTo(BOARD_W - 10, DANGER_Y);
        ctx.stroke();
        ctx.restore();

        // Subtle launcher platform arc
        ctx.save();
        ctx.fillStyle = 'rgba(9, 36, 42, 0.26)';
        ctx.fillRect(0, LAUNCH_Y - 10, BOARD_W, BOARD_H - LAUNCH_Y + 10);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, LAUNCH_Y - 10);
        ctx.lineTo(BOARD_W, LAUNCH_Y - 10);
        ctx.stroke();
        ctx.restore();

        // Grid bubbles
        const curSt = stateRef.current;
        for (let r = 0; r < curSt.grid.length; r++) {
          const row = curSt.grid[r];
          for (let c = 0; c < row.length; c++) {
            const color = row[c];
            if (color === null) continue;
            const pos = cellCenter(r, c, curSt.rowParity, BUBBLE_R);
            drawBubble(ctx, pos.x, pos.y, BUBBLE_R, color);
          }
        }

        // Dotted wall-bounce aim assist + target ghost ring
        if (!curSt.won && !curSt.lost && !flyingRef.current && showAimRef.current) {
          const aim = computeAimPath(
            LAUNCH_X,
            LAUNCH_Y,
            aimAngleRef.current,
            curSt.grid,
            curSt.rowParity,
            BOARD_W,
            BUBBLE_R
          );
          const pal = BUBBLE_PALETTE[curSt.currentColor] ?? BUBBLE_PALETTE[0];

          ctx.save();
          ctx.strokeStyle = 'rgba(255, 252, 238, 0.78)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.setLineDash([4, 10]);
          ctx.beginPath();
          for (let i = 0; i < aim.points.length; i++) {
            const pt = aim.points[i];
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.stroke();
          ctx.restore();

          // Clear small halo before drawing ghost ring so dots don't cut through center
          ctx.save();
          ctx.beginPath();
          ctx.arc(aim.endX, aim.endY, BUBBLE_R - 1, 0, Math.PI * 2);
          ctx.fillStyle = '#185664';
          ctx.fill();
          ctx.restore();

          // Ghost target ring at snapped cell
          ctx.save();
          ctx.beginPath();
          ctx.arc(aim.endX, aim.endY, BUBBLE_R - 2, 0, Math.PI * 2);
          ctx.fillStyle = `${pal.base}72`;
          ctx.fill();
          ctx.strokeStyle = pal.light;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([5, 5]);
          ctx.stroke();
          ctx.restore();
        }

        // Flying bubble
        if (flyingRef.current) {
          drawBubble(
            ctx,
            flyingRef.current.x,
            flyingRef.current.y,
            BUBBLE_R,
            flyingRef.current.color
          );
        }

        // Falling floating bubbles
        for (const fb of fallingRef.current) {
          drawBubble(ctx, fb.x, fb.y, BUBBLE_R, fb.color, fb.alpha);
        }

        // Pop sparkles & expanding rings
        for (const pt of particlesRef.current) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.alpha);
          if (pt.ring) {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
            ctx.strokeStyle = pt.color;
            ctx.lineWidth = 3;
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
            ctx.fillStyle = pt.color;
            ctx.fill();
          }
          ctx.restore();
        }

        // Rotating cannon barrel
        ctx.save();
        ctx.translate(LAUNCH_X, LAUNCH_Y);
        ctx.rotate(aimAngleRef.current + Math.PI / 2);
        const barrelGrad = ctx.createLinearGradient(-13, 0, 13, 0);
        barrelGrad.addColorStop(0, '#c6e2e4');
        barrelGrad.addColorStop(0.5, '#fffdf7');
        barrelGrad.addColorStop(1, '#9fc7ca');
        ctx.fillStyle = barrelGrad;
        ctx.strokeStyle = '#184b54';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-10, -56, 20, 52, 8);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Cannon base cradle
        ctx.save();
        ctx.beginPath();
        ctx.arc(LAUNCH_X, LAUNCH_Y, 31, 0, Math.PI * 2);
        const baseGrad = ctx.createRadialGradient(
          LAUNCH_X - 8,
          LAUNCH_Y - 8,
          4,
          LAUNCH_X,
          LAUNCH_Y,
          31
        );
        baseGrad.addColorStop(0, '#ffffff');
        baseGrad.addColorStop(0.7, '#d9ecee');
        baseGrad.addColorStop(1, '#8fb8bc');
        ctx.fillStyle = baseGrad;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#174d56';
        ctx.stroke();
        ctx.restore();

        // Current loaded bubble
        if (!curSt.won && !curSt.lost && !flyingRef.current) {
          drawBubble(ctx, LAUNCH_X, LAUNCH_Y, BUBBLE_R, curSt.currentColor);
        }

        // Clickable "Next Bubble" swap cradle on left
        ctx.save();
        ctx.beginPath();
        ctx.arc(NEXT_BUBBLE_X, NEXT_BUBBLE_Y, 27, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 253, 249, 0.22)';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(255, 253, 249, 0.48)';
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 253, 249, 0.9)';
        ctx.font = '600 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('点此换球', NEXT_BUBBLE_X, NEXT_BUBBLE_Y + 41);
        ctx.restore();

        if (!curSt.won) {
          drawBubble(
            ctx,
            NEXT_BUBBLE_X,
            NEXT_BUBBLE_Y,
            BUBBLE_R * 0.82,
            curSt.nextColor
          );
        }

        // Miss-counter dots on right (shows how many misses before ceiling adds a row)
        const dotCount = curSt.maxMisses;
        const startX = LAUNCH_X + 64;
        const spacing = 19;
        ctx.save();
        ctx.fillStyle = 'rgba(255, 253, 249, 0.86)';
        ctx.font = '600 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `再错 ${curSt.missesLeft} 次降排`,
          startX + ((dotCount - 1) * spacing) / 2,
          LAUNCH_Y + 26
        );
        for (let i = 0; i < dotCount; i++) {
          const dx = startX + i * spacing;
          const dy = LAUNCH_Y + 4;
          const active = i < curSt.missesLeft;
          ctx.beginPath();
          ctx.arc(dx, dy, 6.2, 0, Math.PI * 2);
          ctx.fillStyle = active ? '#ffe285' : 'rgba(255, 255, 255, 0.2)';
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = active
            ? 'rgba(130, 82, 8, 0.55)'
            : 'rgba(255, 255, 255, 0.35)';
          ctx.stroke();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [onShowToast, spawnFallingEffects, spawnPopEffects]);

  const toBoardCoords = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * BOARD_W;
    const y = ((clientY - rect.top) / rect.height) * BOARD_H;
    return { x, y };
  }, []);

  const isHitNextBubble = (x: number, y: number) => {
    const dx = x - NEXT_BUBBLE_X;
    const dy = y - NEXT_BUBBLE_Y;
    return dx * dx + dy * dy <= NEXT_BUBBLE_HIT_R * NEXT_BUBBLE_HIT_R;
  };

  const handleSwap = useCallback(() => {
    if (flyingRef.current) return;
    const st = stateRef.current;
    if (st.won || st.lost) return;
    const next = swapLauncherBubbles(st);
    if (next !== st) {
      playCardSelect();
      stateRef.current = next;
      setGameState(next);
    } else {
      onShowToast('两颗泡泡颜色一样哦');
    }
  }, [onShowToast]);

  const fireBubble = useCallback((rawAngle: number) => {
    const st = stateRef.current;
    if (st.won || st.lost || flyingRef.current) return;
    const angle = clampAimAngle(rawAngle);
    aimAngleRef.current = angle;
    playCardSelect();
    flyingRef.current = {
      x: LAUNCH_X + Math.cos(angle) * 26,
      y: LAUNCH_Y + Math.sin(angle) * 26,
      vx: Math.cos(angle) * SHOT_SPEED,
      vy: Math.sin(angle) * SHOT_SPEED,
      color: st.currentColor,
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = toBoardCoords(e.clientX, e.clientY);
    if (!pos) return;
    if (isHitNextBubble(pos.x, pos.y)) {
      handleSwap();
      return;
    }
    isTouchRef.current = e.pointerType === 'touch';
    isPointerDownRef.current = true;
    showAimRef.current = true;
    if (pos.y < LAUNCH_Y - 12) {
      aimAngleRef.current = clampAimAngle(
        Math.atan2(pos.y - LAUNCH_Y, pos.x - LAUNCH_X)
      );
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = toBoardCoords(e.clientX, e.clientY);
    if (!pos) return;
    if (pos.y < LAUNCH_Y - 12) {
      aimAngleRef.current = clampAimAngle(
        Math.atan2(pos.y - LAUNCH_Y, pos.x - LAUNCH_X)
      );
      showAimRef.current = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    const pos = toBoardCoords(e.clientX, e.clientY);
    if (!pos) return;
    if (isHitNextBubble(pos.x, pos.y)) return;
    if (pos.y < LAUNCH_Y - 12) {
      fireBubble(Math.atan2(pos.y - LAUNCH_Y, pos.x - LAUNCH_X));
    } else if (!isTouchRef.current) {
      fireBubble(aimAngleRef.current);
    }
  };

  const handleUndo = () => {
    if (flyingRef.current) return;
    const prev = undoBubbleShot(stateRef.current);
    if (!prev) {
      playGentleNudge();
      onShowToast('还没有可以撤销的一步');
      return;
    }
    playGentleNudge();
    fallingRef.current = [];
    particlesRef.current = [];
    stateRef.current = prev;
    setGameState(prev);
  };

  const startFreshGame = (
    diff: BubbleDifficulty,
    level: number,
    carryScore = 0
  ) => {
    flyingRef.current = null;
    fallingRef.current = [];
    particlesRef.current = [];
    const next = createNewBubbleGame(diff, {
      level,
      excludePatternId: stateRef.current.patternId,
      carryScore,
    });
    stateRef.current = next;
    setGameState(next);
    setSelectedDiff(diff);
    setShowNewModal(false);
    playCardSelect();
    onShowToast(`第 ${next.level} 关 · ${next.patternName}`);
  };

  const cfg = DIFFICULTY_CONFIG[gameState.difficulty];

  return (
    <div className="bb-shell">
      <header className="bb-topbar">
        <div className="bb-topbar-left">
          <button
            type="button"
            className="bb-back-btn"
            onClick={onBackHome}
            aria-label="返回首页"
          >
            <ArrowLeft size={18} />
            <span className="bb-btn-label">首页</span>
          </button>

          <div className="bb-title-pill">
            <span>轻松泡泡龙</span>
            <span className="bb-level-tag">第 {gameState.level} 关</span>
          </div>
        </div>

        <div className="bb-topbar-actions">
          <button
            type="button"
            className="bb-action-btn"
            onClick={handleUndo}
            disabled={gameState.history.length === 0}
            aria-label="撤销"
          >
            <RotateCcw size={17} />
            <span className="bb-btn-label">撤销</span>
          </button>

          <button
            type="button"
            className="bb-action-btn bb-action-btn--swap"
            onClick={handleSwap}
            disabled={gameState.won || gameState.lost}
            aria-label="换球"
          >
            <Repeat2 size={17} />
            <span className="bb-btn-label">换球</span>
          </button>

          <button
            type="button"
            className="bb-action-btn"
            onClick={() => {
              setSelectedDiff(gameState.difficulty);
              setShowNewModal(true);
            }}
            aria-label="新局"
          >
            <RefreshCw size={17} />
            <span className="bb-btn-label">新局</span>
          </button>

          <button
            type="button"
            className="bb-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      <main className="bb-main">
        <div className="bb-hud">
          <div className="bb-hud-left">
            <span className="bb-pattern-chip">{gameState.patternName}</span>
            <span className="bb-diff-chip">
              {cfg.label} · {gameState.colorCount}色
            </span>
          </div>

          <div className="bb-scores">
            <div className="bb-score-item">
              <span className="bb-score-label">得分</span>
              <span className="bb-score-value">{gameState.score}</span>
            </div>
            <div className="bb-score-item">
              <span className="bb-score-label">最高</span>
              <span className="bb-score-value bb-score-value--best">
                {gameState.bestScore}
              </span>
            </div>
          </div>
        </div>

        <div className="bb-stage-wrap" ref={stageWrapRef}>
          <div className="bb-canvas-frame" ref={canvasFrameRef}>
            <canvas
              ref={canvasRef}
              className="bb-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              aria-label="泡泡龙游戏画布"
            />
          </div>
        </div>

        <div className="bb-hint-line">
          瞄准虚线可反弹墙壁，3 个同色消除，点左下角换球
        </div>
      </main>

      {/* New Game / Difficulty Modal */}
      {showNewModal && (
        <div
          className="bb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="开始新局"
        >
          <div className="bb-modal">
            <h2 className="bb-modal-title">选择难度开新局</h2>
            <p className="bb-modal-sub">
              无倒计时，可随时撤销和换球，每关随机新阵型。
            </p>

            <div className="bb-diff-list">
              {(['easy', 'normal'] as BubbleDifficulty[]).map((diffId) => {
                const d = DIFFICULTY_CONFIG[diffId];
                const active = selectedDiff === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    className={`bb-diff-option ${
                      active ? 'bb-diff-option--active' : ''
                    }`}
                    onClick={() => setSelectedDiff(diffId)}
                  >
                    <strong>{d.label}</strong>
                    <span>{d.desc}</span>
                  </button>
                );
              })}
            </div>

            <div className="bb-modal-actions">
              <button
                type="button"
                className="bb-btn-primary"
                onClick={() => startFreshGame(selectedDiff, 1, 0)}
              >
                随机换新关
              </button>
              <button
                type="button"
                className="bb-btn-secondary"
                onClick={() => setShowNewModal(false)}
              >
                继续当前局
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Win Modal */}
      {gameState.won && (
        <div
          className="bb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="过关恭喜"
        >
          <div className="bb-modal">
            <div className="bb-modal-emoji" aria-hidden="true">
              🎉
            </div>
            <h2 className="bb-modal-title">漂亮！全部清空啦</h2>
            <p className="bb-modal-sub">
              已顺利通过第 {gameState.level} 关「{gameState.patternName}」
            </p>
            <div className="bb-modal-stats">
              <div className="bb-modal-stat">
                <span>当前得分</span>
                <strong>{gameState.score}</strong>
              </div>
              <div className="bb-modal-stat">
                <span>历史最高</span>
                <strong>{gameState.bestScore}</strong>
              </div>
            </div>
            <div className="bb-modal-actions">
              <button
                type="button"
                className="bb-btn-primary"
                onClick={() =>
                  startFreshGame(
                    gameState.difficulty,
                    gameState.level + 1,
                    gameState.score
                  )
                }
              >
                下一关（换新阵型）
              </button>
              <button
                type="button"
                className="bb-btn-secondary"
                onClick={onBackHome}
              >
                返回首页
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lost Modal */}
      {gameState.lost && (
        <div
          className="bb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="泡泡碰线"
        >
          <div className="bb-modal">
            <div className="bb-modal-emoji" aria-hidden="true">
              🫧
            </div>
            <h2 className="bb-modal-title">泡泡碰到虚线啦</h2>
            <p className="bb-modal-sub">
              没关系，可以撤销一步继续玩，或者轻松重开新阵型。
            </p>
            <div className="bb-modal-stats">
              <div className="bb-modal-stat">
                <span>本局得分</span>
                <strong>{gameState.score}</strong>
              </div>
              <div className="bb-modal-stat">
                <span>历史最高</span>
                <strong>{gameState.bestScore}</strong>
              </div>
            </div>
            <div className="bb-modal-actions">
              {gameState.history.length > 0 && (
                <button
                  type="button"
                  className="bb-btn-primary"
                  onClick={handleUndo}
                >
                  撤销一步继续
                </button>
              )}
              <button
                type="button"
                className="bb-btn-secondary"
                onClick={() =>
                  startFreshGame(gameState.difficulty, gameState.level, 0)
                }
              >
                再来一局
              </button>
              <button
                type="button"
                className="bb-btn-secondary"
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
