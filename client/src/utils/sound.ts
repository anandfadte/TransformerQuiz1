import { useAppStore } from '../store/useAppStore';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (!useAppStore.getState().soundEnabled) return null;
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', delay = 0, gainVal = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
  gain.gain.setValueAtTime(gainVal, ctx.currentTime + delay);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + delay);
  osc.stop(ctx.currentTime + delay + duration);
}

export const soundFx = {
  playCorrect: () => {
    playTone(523.25, 0.14, 'triangle', 0, 0.09);
    playTone(659.25, 0.16, 'triangle', 0.1, 0.09);
    playTone(783.99, 0.25, 'triangle', 0.2, 0.1);
  },
  playIncorrect: () => {
    playTone(240, 0.18, 'sawtooth', 0, 0.06);
    playTone(190, 0.28, 'sawtooth', 0.14, 0.06);
  },
  playTick: () => {
    playTone(880, 0.05, 'sine', 0, 0.03);
  },
  playJoin: () => {
    playTone(440, 0.1, 'sine', 0, 0.05);
    playTone(660, 0.12, 'sine', 0.08, 0.05);
  },
  playPodium: () => {
    playTone(523.25, 0.18, 'triangle', 0, 0.1);
    playTone(659.25, 0.18, 'triangle', 0.14, 0.1);
    playTone(783.99, 0.18, 'triangle', 0.28, 0.1);
    playTone(1046.5, 0.45, 'triangle', 0.42, 0.12);
  },
};
