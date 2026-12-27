const SOUND_KEY = 'xianwan_sound_enabled';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function getSoundEnabled(): boolean {
  try {
    const val = localStorage.getItem(SOUND_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, String(enabled));
  } catch {
    // ignore storage errors
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
) {
  if (!getSoundEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Soft paper-like tap when selecting or placing a card */
export function playCardMove(): void {
  playTone(340, 0.08, 'triangle', 0.06, 0);
  playTone(460, 0.07, 'sine', 0.04, 0.02);
}

/** Gentle tap when selecting a card */
export function playCardSelect(): void {
  playTone(520, 0.06, 'sine', 0.045, 0);
}

/** Soft cascade when dealing a new row of 10 cards */
export function playDeal(): void {
  for (let i = 0; i < 4; i++) {
    playTone(280 + i * 55, 0.07, 'triangle', 0.045, i * 0.045);
  }
}

/** Warm ascending chime when a full K-to-A sequence is completed */
export function playSequenceComplete(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.28, 'sine', 0.075, idx * 0.085);
  });
}

/** Joyful gentle fanfare on winning the game */
export function playWinFanfare(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
  const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
  notes.forEach((n, idx) => {
    playTone(n, 0.4, 'sine', 0.085, delays[idx]);
  });
}

/** Soft muted nudge when an action isn't allowed (e.g. empty column on deal) */
export function playGentleNudge(): void {
  playTone(220, 0.12, 'sine', 0.05, 0);
}

/** Pleasant ascending warm bell tone for Mahjong/Match-3 matches and combos */
export function playCombo(step = 1): void {
  const clamped = Math.max(0, Math.min(step, 8));
  const freq = 523.25 * Math.pow(1.06, clamped);
  playTone(freq, 0.18, 'sine', 0.065, 0);
  playTone(freq * 1.25, 0.16, 'triangle', 0.035, 0.04);
}

/** Crisp low wooden tap for placing a Xiangqi piece */
export function playChessMove(): void {
  playTone(185, 0.065, 'triangle', 0.11, 0);
  playTone(320, 0.045, 'sine', 0.055, 0.008);
}

/** Slightly firmer double wooden clack for capturing a Xiangqi piece */
export function playChessCapture(): void {
  playTone(165, 0.075, 'triangle', 0.13, 0);
  playTone(290, 0.055, 'triangle', 0.08, 0.015);
  playTone(410, 0.06, 'sine', 0.06, 0.055);
}

/** Crisp soft whoosh-tap for swapping tiles in Match-3 */
export function playMatchSwap(): void {
  playTone(410, 0.065, 'sine', 0.05, 0);
  playTone(540, 0.075, 'triangle', 0.04, 0.03);
}

/** Sparkling chord when a Match-3 row/col/bomb special triggers */
export function playMatchSpecial(): void {
  playTone(587.33, 0.2, 'triangle', 0.07, 0);
  playTone(880, 0.24, 'sine', 0.065, 0.045);
  playTone(1174.66, 0.28, 'sine', 0.055, 0.09);
}
