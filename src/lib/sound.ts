import type { SoundProfile } from '../types.ts';

const SOUND_STORAGE_KEY = 'lipitype_sound_v1';

export const SOUND_OPTIONS: Array<{ id: SoundProfile; labelEn: string; labelBn: string }> = [
  { id: 'off', labelEn: 'Off', labelBn: 'বন্ধ' },
  { id: 'mechanical', labelEn: 'Clicky', labelBn: 'মেকানিক্যাল' },
  { id: 'soft', labelEn: 'Thock', labelBn: 'সফট' },
  { id: 'typewriter', labelEn: 'Typewriter', labelBn: 'টাইপরাইটার' },
];

export function loadStoredSound(): SoundProfile {
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (raw === 'off' || raw === 'mechanical' || raw === 'soft' || raw === 'typewriter') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'mechanical';
}

export function saveStoredSound(profile: SoundProfile): void {
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, profile);
  } catch {
    // Ignore storage errors
  }
}

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.04);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.22));
  }
  noiseBuffer = buffer;
  return buffer;
}

export function playKeySound(profile: SoundProfile, kind: 'normal' | 'space' | 'backspace' | 'error' = 'normal'): void {
  if (profile === 'off') return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (kind === 'error') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.065);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
    return;
  }

  const jitter = 0.92 + Math.random() * 0.16;

  if (profile === 'mechanical') {
    // Crisp tactile switch click + subtle body thump
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (kind === 'space' ? 1400 : kind === 'backspace' ? 1850 : 2800) * jitter;
    bp.Q.value = 1.9;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(kind === 'space' ? 0.11 : 0.085, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((kind === 'space' ? 170 : 290) * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.032);
    oGain.gain.setValueAtTime(0.055, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
    return;
  }

  if (profile === 'soft') {
    // Warm lubricated PBT "thock"
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((kind === 'space' ? 130 : kind === 'backspace' ? 165 : 210) * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.048);
    gain.gain.setValueAtTime(kind === 'space' ? 0.095 : 0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
    return;
  }

  // Typewriter — sharp metal snap
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = (kind === 'space' ? 950 : 2200) * jitter;
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(kind === 'space' ? 0.14 : 0.12, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.034);
  noise.connect(hp);
  hp.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
}

export function playChime(profile: SoundProfile, kind: 'word' | 'complete' | 'gameover' = 'word'): void {
  if (profile === 'off') return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const playNote = (freq: number, offset: number, dur: number, vol = 0.055) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + offset);
    gain.gain.setValueAtTime(vol, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + dur + 0.01);
  };

  if (kind === 'word') {
    playNote(660, 0, 0.08, 0.04);
    playNote(880, 0.045, 0.12, 0.045);
    return;
  }
  if (kind === 'gameover') {
    playNote(320, 0, 0.14, 0.055);
    playNote(260, 0.12, 0.18, 0.055);
    playNote(195, 0.24, 0.26, 0.05);
    return;
  }
  // Complete fanfare
  playNote(523.25, 0, 0.14, 0.05);
  playNote(659.25, 0.09, 0.16, 0.05);
  playNote(783.99, 0.18, 0.22, 0.06);
  playNote(1046.5, 0.29, 0.34, 0.065);
}

export function playGameFx(
  profile: SoundProfile,
  kind: 'combo' | 'bomb' | 'gold' | 'freeze' | 'boss',
  combo = 1,
): void {
  if (profile === 'off') return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (freq: number, offset: number, dur: number, type: OscillatorType = 'sine', vol = 0.055) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + offset);
    gain.gain.setValueAtTime(vol, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + dur + 0.01);
  };

  if (kind === 'combo') {
    const semitones = Math.min(12, Math.max(0, combo - 1));
    const base = 520 * Math.pow(2, semitones / 12);
    tone(base, 0, 0.075, 'triangle', 0.045);
    tone(base * 1.25, 0.04, 0.11, 'sine', 0.045);
    return;
  }

  if (kind === 'bomb') {
    // Low punch + filtered noise boom
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.32);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);

    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.25);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.16, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    return;
  }

  if (kind === 'gold') {
    tone(783.99, 0, 0.09, 'triangle', 0.055);
    tone(1046.5, 0.06, 0.11, 'triangle', 0.055);
    tone(1318.5, 0.12, 0.18, 'sine', 0.06);
    return;
  }

  if (kind === 'freeze') {
    tone(1180, 0, 0.12, 'sine', 0.04);
    tone(940, 0.05, 0.14, 'sine', 0.04);
    tone(1420, 0.1, 0.22, 'sine', 0.035);
    return;
  }

  // Boss clear fanfare
  tone(440, 0, 0.11, 'triangle', 0.06);
  tone(554.37, 0.08, 0.11, 'triangle', 0.06);
  tone(659.25, 0.16, 0.14, 'triangle', 0.065);
  tone(880, 0.25, 0.34, 'sine', 0.075);
}
