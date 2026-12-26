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
