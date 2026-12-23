import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bomb,
  Clock,
  Crown,
  Flame,
  Gauge,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  applyBijoyKey,
  createInitialBijoyState,
  normalizeBanglaForCompare,
  type BijoyState,
} from '../lib/bijoyMapper.ts';
import { transliteratePhoneticWord } from '../lib/phoneticMapper.ts';
import {
  applyBijoyDirectChange,
  applyPhoneticDirectChange,
  hasBanglaChars,
  normalizeKeyForBijoy,
} from '../lib/inputHelpers.ts';
import { playChime, playGameFx, playKeySound } from '../lib/sound.ts';
import { BOSS_WORD_BANK, WORD_RAIN_BANK } from '../lib/wordBank.ts';
import { DIFFICULTY_LABELS, MODE_LABELS, toBnDigits } from '../lib/i18n.ts';
import type { Difficulty, InputMethod, SoundProfile, TypingMode, UiLang } from '../types.ts';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type GameType = 'classic' | 'timeAttack';
type SpeedTier = 'normal' | 'fast' | 'turbo';
type WordKind = 'normal' | 'freeze' | 'bomb' | 'gold' | 'boss';

interface FallingWord {
  id: number;
  text: string;
  xPct: number;
  yPx: number;
  speedPxPerSec: number;
  kind: WordKind;
}

interface PopBurst {
  id: number;
  xPct: number;
  yPx: number;
  label: string;
  colorClass: string;
  isShockwave?: boolean;
}

interface TopScoreEntry {
  id: string;
  mode: TypingMode;
  gameType: GameType;
  speedTier: SpeedTier;
  score: number;
  wpm: number;
  wave: number;
  wordsCleared: number;
  maxCombo: number;
  dateMs: number;
}

interface WordRainGameProps {
  uiLang: UiLang;
  mode: TypingMode;
  onModeChange: (mode: TypingMode) => void;
  inputMethod: InputMethod;
  onInputMethodChange: (method: InputMethod) => void;
  soundProfile: SoundProfile;
  highScore: number;
  onGameOver: (payload: { mode: TypingMode; score: number; wordsCleared: number }) => {
    xpEarned: number;
    isHighScore: boolean;
  };
}

const ARENA_HEIGHT = 410;
const DANGER_Y = ARENA_HEIGHT * 0.72;
const TIME_ATTACK_SECONDS = 60;
const TOP10_STORAGE_KEY = 'lipitype_wordrain_top10_v2';
const MODES: TypingMode[] = ['english', 'bijoy52', 'unicode'];
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const SPEED_TIERS: SpeedTier[] = ['normal', 'fast', 'turbo'];
const LANES = [12, 24.5, 37, 50, 63, 75.5, 88];

const SPEED_CONFIG: Record<
  SpeedTier,
  {
    labelEn: string;
    labelBn: string;
    initialWords: number;
    maxWords: number;
    baseSpeedMult: number;
    spawnStartSec: number;
    spawnMinSec: number;
  }
> = {
  normal: {
    labelEn: 'Normal',
    labelBn: 'স্বাভাবিক',
    initialWords: 4,
    maxWords: 9,
    baseSpeedMult: 1.35,
    spawnStartSec: 1.45,
    spawnMinSec: 0.85,
  },
  fast: {
    labelEn: 'Fast',
    labelBn: 'দ্রুত',
    initialWords: 5,
    maxWords: 11,
    baseSpeedMult: 1.85,
    spawnStartSec: 1.1,
    spawnMinSec: 0.65,
  },
  turbo: {
    labelEn: 'Turbo',
    labelBn: 'টার্বো',
    initialWords: 6,
    maxWords: 12,
    baseSpeedMult: 2.45,
    spawnStartSec: 0.82,
    spawnMinSec: 0.48,
  },
};

function getComboMultiplier(combo: number): number {
  if (combo >= 15) return 3;
  if (combo >= 10) return 2;
  if (combo >= 5) return 1.5;
  return 1;
}

function loadTopScores(): TopScoreEntry[] {
  try {
    const raw = window.localStorage.getItem(TOP10_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

function saveTopScores(entries: TopScoreEntry[]): void {
  try {
    window.localStorage.setItem(TOP10_STORAGE_KEY, JSON.stringify(entries.slice(0, 10)));
  } catch {
    // Ignore storage unavailability
  }
}

function pickSafeLane(existingWords: FallingWord[]): number {
  const openLanes = LANES.filter(
    (lane) => !existingWords.some((w) => Math.abs(w.xPct - lane) < 11 && w.yPx < 92),
  );
  const pool = openLanes.length > 0 ? openLanes : LANES;
  const base = pool[Math.floor(Math.random() * pool.length)];
  return Math.max(10, Math.min(90, base + (Math.random() * 3.2 - 1.6)));
}

export const WordRainGame: React.FC<WordRainGameProps> = ({
  uiLang,
  mode,
  onModeChange,
  inputMethod,
  onInputMethodChange,
  soundProfile,
  highScore,
  onGameOver,
}) => {
  const bn = uiLang === 'bn';
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [gameType, setGameType] = useState<GameType>('classic');
  const [speedTier, setSpeedTier] = useState<SpeedTier>('fast');
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');

  const [words, setWords] = useState<FallingWord[]>([]);
  const [bursts, setBursts] = useState<PopBurst[]>([]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [wordsCleared, setWordsCleared] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);
  const [wave, setWave] = useState(1);
  const [timeLeft, setTimeLeft] = useState(TIME_ATTACK_SECONDS);
  const [freezeRemainingSec, setFreezeRemainingSec] = useState(0);
  const [bossBanner, setBossBanner] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const [madeTop10, setMadeTop10] = useState(false);
  const [topScores, setTopScores] = useState<TopScoreEntry[]>(() => loadTopScores());
  const [summaryMeta, setSummaryMeta] = useState<{ xpEarned: number; isHighScore: boolean } | null>(null);

  // Input buffers reusing Bijoy 52 & Phonetic Unicode
  const [plainInput, setPlainInput] = useState('');
  const [bijoyState, setBijoyState] = useState<BijoyState>(createInitialBijoyState);
  const [phoneticCommitted, setPhoneticCommitted] = useState('');
  const [phoneticBuffer, setPhoneticBuffer] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);
  const nextIdRef = useRef(1);
  const spawnTimerRef = useRef(0);
  const lastFrameRef = useRef(0);
  const freezeUntilRef = useRef(0);
  const startedAtRef = useRef(0);
  const elapsedPlaySecRef = useRef(0);
  const clearedCharsRef = useRef(0);
  const composingRef = useRef(false);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const clearedRef = useRef(0);
  const waveRef = useRef(1);
  const lastBossWaveRef = useRef(0);
  const finishedOnceRef = useRef(false);
  const recentWordsRef = useRef<string[]>([]);

  const clearInput = useCallback(() => {
    setPlainInput('');
    setBijoyState(createInitialBijoyState());
    setPhoneticCommitted('');
    setPhoneticBuffer('');
  }, []);

  const pickWord = useCallback(
    (targetMode: TypingMode, targetDiff: Difficulty, isBoss = false) => {
      const pool = isBoss ? BOSS_WORD_BANK[targetMode] : WORD_RAIN_BANK[targetMode][targetDiff];
      const candidates = pool.filter((w) => !recentWordsRef.current.includes(w));
      const finalPool = candidates.length > 0 ? candidates : pool;
      const chosen = finalPool[Math.floor(Math.random() * finalPool.length)];
      recentWordsRef.current = [chosen, ...recentWordsRef.current].slice(0, 12);
      return chosen;
    },
    [],
  );

  const createWord = useCallback(
    (
      existingWords: FallingWord[],
      overrideKind?: WordKind,
      initialY?: number,
    ): FallingWord => {
      const cfg = SPEED_CONFIG[speedTier];
      let kind: WordKind = overrideKind || 'normal';
      if (!overrideKind) {
        const roll = Math.random();
        if (roll < 0.09 && !existingWords.some((w) => w.kind === 'bomb')) {
          kind = 'bomb';
        } else if (roll < 0.19 && !existingWords.some((w) => w.kind === 'gold')) {
          kind = 'gold';
        } else if (roll < 0.29 && !existingWords.some((w) => w.kind === 'freeze')) {
          kind = 'freeze';
        }
      }

      const diffBase = difficulty === 'easy' ? 28 : difficulty === 'medium' ? 35 : 42;
      const speedMult = kind === 'boss' ? 0.62 : kind === 'gold' ? 1.18 : 1;
      return {
        id: nextIdRef.current++,
        text: pickWord(mode, difficulty, kind === 'boss'),
        xPct: kind === 'boss' ? 50 : pickSafeLane(existingWords),
        yPx: initialY ?? -28,
        speedPxPerSec: (diffBase + Math.random() * 14) * cfg.baseSpeedMult * speedMult,
        kind,
      };
    },
    [difficulty, mode, pickWord, speedTier],
  );

  const pushBurst = useCallback((xPct: number, yPx: number, label: string, colorClass: string, isShockwave = false) => {
    const burstId = Date.now() + Math.random();
    setBursts((prev) => [...prev.slice(-14), { id: burstId, xPct, yPx, label, colorClass, isShockwave }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== burstId));
    }, 480);
  }, []);

  const triggerShake = useCallback(() => {
    setShaking(false);
    window.requestAnimationFrame(() => {
      setShaking(true);
      window.setTimeout(() => setShaking(false), 300);
    });
  }, []);

  const endGame = useCallback(() => {
    if (finishedOnceRef.current) return;
    finishedOnceRef.current = true;
    setPhase('GAME_OVER');
    playChime(soundProfile, 'gameover');

    const finalElapsedMin = Math.max(0.08, elapsedPlaySecRef.current / 60);
    const finalWpm = Math.round(clearedCharsRef.current / 5 / finalElapsedMin);
    setLiveWpm(finalWpm);

    const entry: TopScoreEntry = {
      id: `wr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      mode,
      gameType,
      speedTier,
      score: scoreRef.current,
      wpm: finalWpm,
      wave: waveRef.current,
      wordsCleared: clearedRef.current,
      maxCombo: maxComboRef.current,
      dateMs: Date.now(),
    };

    if (scoreRef.current > 0) {
      const existing = loadTopScores();
      const merged = [...existing, entry]
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
      setMadeTop10(merged.some((x) => x.id === entry.id));
      setTopScores(merged);
      saveTopScores(merged);
    } else {
      setMadeTop10(false);
    }

    const meta = onGameOver({
      mode,
      score: scoreRef.current,
      wordsCleared: clearedRef.current,
    });
    setSummaryMeta(meta);
  }, [gameType, mode, onGameOver, soundProfile, speedTier]);

  const startGame = useCallback(() => {
    const cfg = SPEED_CONFIG[speedTier];
    finishedOnceRef.current = false;
    nextIdRef.current = 1;
    spawnTimerRef.current = 0;
    lastFrameRef.current = performance.now();
    startedAtRef.current = performance.now();
    elapsedPlaySecRef.current = 0;
    clearedCharsRef.current = 0;
    freezeUntilRef.current = 0;
    scoreRef.current = 0;
    livesRef.current = 3;
    comboRef.current = 0;
    maxComboRef.current = 0;
    clearedRef.current = 0;
    waveRef.current = 1;
    lastBossWaveRef.current = 0;
    recentWordsRef.current = [];

    setScore(0);
    setLives(3);
    setCombo(0);
    setMaxCombo(0);
    setWordsCleared(0);
    setLiveWpm(0);
    setWave(1);
    setTimeLeft(TIME_ATTACK_SECONDS);
    setFreezeRemainingSec(0);
    setBossBanner(null);
    setMadeTop10(false);
    setSummaryMeta(null);
    setBursts([]);
    clearInput();

    // Seed dense opening wave immediately so action starts on frame 1
    const seeded: FallingWord[] = [];
    for (let i = 0; i < cfg.initialWords; i += 1) {
      const yOffset = -18 - i * 44 + (i < 2 ? 46 : 0);
      seeded.push(createWord(seeded, i === 0 ? 'normal' : undefined, yOffset));
    }
    setWords(seeded);

    setPhase('PLAYING');
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [clearInput, createWord, speedTier]);

  // Main animation loop (delta-time clamped, GPU transform rendering)
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    lastFrameRef.current = performance.now();
    const cfg = SPEED_CONFIG[speedTier];

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.001, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;
      elapsedPlaySecRef.current += dt;

      if (gameType === 'timeAttack') {
        const remain = Math.max(0, Math.ceil(TIME_ATTACK_SECONDS - elapsedPlaySecRef.current));
        setTimeLeft((prev) => (prev !== remain ? remain : prev));
        if (remain <= 0) {
          endGame();
          return;
        }
      }

      if (elapsedPlaySecRef.current > 1.2) {
        const curWpm = Math.round(clearedCharsRef.current / 5 / (elapsedPlaySecRef.current / 60));
        setLiveWpm((prev) => (prev !== curWpm ? curWpm : prev));
      }

      const isFrozen = now < freezeUntilRef.current;
      const remainFreeze = isFrozen ? Math.ceil((freezeUntilRef.current - now) / 1000) : 0;
      setFreezeRemainingSec((prev) => (prev !== remainFreeze ? remainFreeze : prev));

      const speedWaveFactor = 1 + (waveRef.current - 1) * 0.1;
      const speedMult = isFrozen ? 0.2 : speedWaveFactor;
      const spawnInterval = Math.max(
        cfg.spawnMinSec,
        cfg.spawnStartSec - (waveRef.current - 1) * 0.08,
      );

      spawnTimerRef.current += dt;
      const shouldSpawn = spawnTimerRef.current >= spawnInterval;
      if (shouldSpawn) spawnTimerRef.current = 0;

      setWords((prev) => {
        let missed = 0;
        const kept: FallingWord[] = [];
        for (const w of prev) {
          const nextY = w.yPx + w.speedPxPerSec * speedMult * dt;
          if (nextY >= ARENA_HEIGHT - 36) {
            missed += w.kind === 'boss' ? 2 : 1;
          } else {
            kept.push({ ...w, yPx: nextY });
          }
        }

        if (missed > 0) {
          comboRef.current = 0;
          setCombo(0);
          playKeySound(soundProfile, 'error');
          if (gameType === 'classic') {
            livesRef.current = Math.max(0, livesRef.current - missed);
            setLives(livesRef.current);
            if (livesRef.current <= 0) {
              window.setTimeout(endGame, 0);
            }
          }
        }

        if (shouldSpawn && kept.length < cfg.maxWords && (gameType === 'timeAttack' || livesRef.current > 0)) {
          kept.push(createWord(kept));
        }
        return kept;
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [createWord, endGame, gameType, phase, soundProfile, speedTier]);

  const effectiveTyped =
    mode === 'bijoy52' && inputMethod === 'builtin'
      ? bijoyState.text
      : mode === 'unicode' && inputMethod === 'builtin'
        ? phoneticCommitted + transliteratePhoneticWord(phoneticBuffer)
        : plainInput;

  const inputDisplayValue =
    mode === 'bijoy52' && inputMethod === 'builtin'
      ? bijoyState.text + bijoyState.pendingPreKar
      : effectiveTyped;

  // Target lock word for laser beam (prioritizes lowest matching word)
  const lockedWord = useMemo(() => {
    const trimmed = effectiveTyped.trim();
    if (!trimmed || phase !== 'PLAYING') return null;
    const matches = words.filter((w) => w.text.startsWith(trimmed));
    if (matches.length === 0) return null;
    matches.sort((a, b) => b.yPx - a.yPx);
    return matches[0];
  }, [effectiveTyped, phase, words]);

  const hasDangerWord = useMemo(
    () => phase === 'PLAYING' && words.some((w) => w.yPx >= DANGER_Y),
    [phase, words],
  );

  const advanceWaveIfNeeded = useCallback(() => {
    const nextWave = Math.floor(clearedRef.current / 9) + 1;
    if (nextWave > waveRef.current) {
      waveRef.current = nextWave;
      setWave(nextWave);

      // Every 2 waves spawns a Boss word!
      if (nextWave % 2 === 0 && lastBossWaveRef.current !== nextWave) {
        lastBossWaveRef.current = nextWave;
        setBossBanner(
          bn ? `বস ওয়েভ ${toBnDigits(nextWave)}! বড় শব্দটি ধ্বংস করুন!` : `BOSS WAVE ${nextWave}! Clear the Boss Word!`,
        );
        window.setTimeout(() => setBossBanner(null), 2600);
        setWords((prev) => [...prev, createWord(prev, 'boss', -34)]);
      }
    }
  }, [bn, createWord]);

  // Match typed word immediately
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const trimmed = effectiveTyped.trim();
    if (!trimmed) return;

    const matchIndex = words.findIndex((w) => w.text === trimmed);
    if (matchIndex === -1) return;

    const target = words[matchIndex];
    clearInput();

    comboRef.current += 1;
    setCombo(comboRef.current);
    if (comboRef.current > maxComboRef.current) {
      maxComboRef.current = comboRef.current;
      setMaxCombo(comboRef.current);
    }

    const mult = getComboMultiplier(comboRef.current);

    if (target.kind === 'bomb') {
      // Detonate every word currently on screen!
      const clearedAllCount = words.length;
      const totalChars = words.reduce((acc, w) => acc + w.text.length, 0);
      clearedRef.current += clearedAllCount;
      clearedCharsRef.current += totalChars;
      setWordsCleared(clearedRef.current);

      const bonusPts = Math.round(clearedAllCount * 45 * mult);
      scoreRef.current += bonusPts;
      setScore(scoreRef.current);

      words.forEach((w) => {
        pushBurst(
          w.xPct,
          w.yPx,
          `+${bn ? toBnDigits(Math.round(45 * mult)) : Math.round(45 * mult)}`,
          'text-danger',
          w.id === target.id,
        );
      });
      pushBurst(
        target.xPct,
        target.yPx,
        bn ? `বোমা! +${toBnDigits(bonusPts)}` : `BOOM! +${bonusPts}`,
        'text-accent-soft',
        true,
      );
      setWords([]);
      triggerShake();
      playGameFx(soundProfile, 'bomb');
      advanceWaveIfNeeded();
      return;
    }

    // Normal / Freeze / Gold / Boss removal
    setWords((prev) => prev.filter((w) => w.id !== target.id));
    clearedRef.current += 1;
    clearedCharsRef.current += target.text.length;
    setWordsCleared(clearedRef.current);

    const basePts = target.text.length * 12;
    let gained = Math.round(basePts * mult);
    let burstLabel = `+${bn ? toBnDigits(gained) : gained}`;
    let burstColor = 'text-accent';

    if (target.kind === 'gold') {
      gained = Math.round(basePts * 3 * mult);
      if (gameType === 'classic' && livesRef.current < 4) {
        livesRef.current += 1;
        setLives(livesRef.current);
        burstLabel = bn ? `গোল্ড! +১ লাইফ` : `GOLD! +1 LIFE`;
      } else {
        gained += 100;
        burstLabel = bn ? `গোল্ড! +${toBnDigits(gained)}` : `GOLD! +${gained}`;
      }
      burstColor = 'text-amber-300';
      playGameFx(soundProfile, 'gold');
    } else if (target.kind === 'freeze') {
      freezeUntilRef.current = performance.now() + 5000;
      setFreezeRemainingSec(5);
      gained += 30;
      burstLabel = bn ? `ফ্রিজ ৫সে.` : `FREEZE 5s`;
      burstColor = 'text-sky-300';
      playGameFx(soundProfile, 'freeze');
    } else if (target.kind === 'boss') {
      gained = Math.round(target.text.length * 30 * mult) + 150;
      burstLabel = bn ? `বস ক্লিয়ার! +${toBnDigits(gained)}` : `BOSS! +${gained}`;
      burstColor = 'text-purple-300';
      triggerShake();
      playGameFx(soundProfile, 'boss');
    } else {
      playGameFx(soundProfile, 'combo', comboRef.current);
    }

    scoreRef.current += gained;
    setScore(scoreRef.current);
    pushBurst(target.xPct, target.yPx, burstLabel, burstColor, target.kind === 'boss' || target.kind === 'gold');
    advanceWaveIfNeeded();
  }, [advanceWaveIfNeeded, bn, clearInput, effectiveTyped, gameType, phase, pushBurst, soundProfile, triggerShake, words]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (phase !== 'PLAYING') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Unidentified' || e.nativeEvent.isComposing) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      setPhase('PAUSED');
      return;
    }

    if (e.key === 'Backspace') playKeySound(soundProfile, 'backspace');
    else if (e.key === ' ') playKeySound(soundProfile, 'space');
    else if (e.key.length === 1) playKeySound(soundProfile, 'normal');

    if (e.key.length === 1 && hasBanglaChars(e.key)) return;

    if (mode === 'bijoy52' && inputMethod === 'builtin') {
      const normalizedKey = normalizeKeyForBijoy(e.key, e.shiftKey);
      const res = applyBijoyKey(bijoyState, normalizedKey, e.shiftKey);
      if (res.handled) {
        e.preventDefault();
        setBijoyState(res.state);
      }
      return;
    }

    if (mode === 'unicode' && inputMethod === 'builtin') {
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (phoneticBuffer.length > 0) setPhoneticBuffer((p) => p.slice(0, -1));
        else {
          const chars = Array.from(phoneticCommitted);
          chars.pop();
          setPhoneticCommitted(chars.join(''));
        }
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        setPhoneticCommitted((p) => p + transliteratePhoneticWord(phoneticBuffer));
        setPhoneticBuffer('');
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        if (/^[a-zA-Z0-9.`^:]$/.test(e.key)) setPhoneticBuffer((p) => p + e.key);
        else {
          setPhoneticCommitted((p) => p + transliteratePhoneticWord(phoneticBuffer) + e.key);
          setPhoneticBuffer('');
        }
      }
    }
  };

  const comboMult = getComboMultiplier(combo);

  const wordStyle = (kind: WordKind, isLocked: boolean) => {
    if (isLocked) return 'bg-surface-active border-accent text-accent-soft scale-[1.06] z-20';
    if (kind === 'bomb') return 'bg-danger/20 border-danger text-danger-soft font-bold';
    if (kind === 'gold') return 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold';
    if (kind === 'freeze') return 'bg-sky-500/20 border-sky-400 text-sky-300 font-semibold';
    if (kind === 'boss') return 'bg-purple-500/20 border-purple-400 text-purple-200 font-bold text-xl sm:text-2xl px-4 py-2';
    return 'bg-canvas/95 border-hairline-strong text-ink';
  };

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-semibold text-ink">
            {bn ? 'ওয়ার্ড রেইন (Word Rain 2.0)' : 'Word Rain Arcade'}
          </h1>
          <p className="text-sm text-ink-muted">
            {bn
              ? 'দ্রুত পড়া শব্দ পপ করুন · বোমা সব শব্দ পরিষ্কার করবে · গোল্ড ৩× পয়েন্ট ও +১ লাইফ · ফ্রিজ সময় ধীর করবে।'
              : 'Fast arcade typing — Bomb clears screen, Gold gives 3× + Life, Freeze slows time, Boss waves pay big.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Typing Mode */}
          <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-hairline">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                disabled={phase === 'PLAYING'}
                onClick={() => {
                  onModeChange(m);
                  clearInput();
                }}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50',
                  mode === m ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {MODE_LABELS[m][uiLang]}
              </button>
            ))}
          </div>

          {/* Game Type: Classic vs Time Attack */}
          <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-hairline">
            <button
              type="button"
              disabled={phase === 'PLAYING'}
              onClick={() => setGameType('classic')}
              className={[
                'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50',
                gameType === 'classic' ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              {bn ? 'ক্লাসিক' : 'Classic'}
            </button>
            <button
              type="button"
              disabled={phase === 'PLAYING'}
              onClick={() => setGameType('timeAttack')}
              className={[
                'inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50',
                gameType === 'timeAttack' ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              <Clock className="w-3 h-3" />
              {bn ? '৬০ সে.' : '60s'}
            </button>
          </div>

          {/* Speed Selector */}
          <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-hairline">
            <Gauge className="w-3.5 h-3.5 text-ink-dim ml-1.5 mr-0.5 shrink-0" />
            {SPEED_TIERS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={phase === 'PLAYING'}
                onClick={() => setSpeedTier(s)}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50',
                  speedTier === s ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {bn ? SPEED_CONFIG[s].labelBn : SPEED_CONFIG[s].labelEn}
              </button>
            ))}
          </div>

          {/* Difficulty */}
          <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-hairline">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                disabled={phase === 'PLAYING'}
                onClick={() => setDifficulty(d)}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50',
                  difficulty === d ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {DIFFICULTY_LABELS[d][uiLang]}
              </button>
            ))}
          </div>

          {mode !== 'english' && (
            <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-hairline">
              <button
                type="button"
                disabled={phase === 'PLAYING'}
                onClick={() => onInputMethodChange('builtin')}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                  inputMethod === 'builtin' ? 'bg-surface-active text-ink' : 'text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {bn ? 'বিল্ট-ইন' : 'Built-in'}
              </button>
              <button
                type="button"
                disabled={phase === 'PLAYING'}
                onClick={() => onInputMethodChange('system')}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                  inputMethod === 'system' ? 'bg-surface-active text-ink' : 'text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {bn ? 'সিস্টেম' : 'System'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* HUD Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-surface border border-hairline rounded-xl px-5 py-3">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <div className="text-[11px] text-ink-muted">{bn ? 'স্কোর' : 'Score'}</div>
            <div className="text-xl font-bold font-mono tabular-nums text-accent">
              {bn ? toBnDigits(score) : score}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted">{bn ? 'লাইভ WPM' : 'Live WPM'}</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-ink">
              {bn ? toBnDigits(liveWpm) : liveWpm}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted">{bn ? 'কম্বো' : 'Combo'}</div>
            <div
              key={combo}
              className={[
                'text-xl font-semibold font-mono tabular-nums inline-flex items-center gap-1',
                combo >= 10 ? 'text-amber-300' : combo >= 5 ? 'text-accent' : 'text-success',
                combo > 1 ? 'animate-combo-bump' : '',
              ].join(' ')}
            >
              {combo >= 10 ? <Flame className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
              <span>x{bn ? toBnDigits(combo) : combo}</span>
              {comboMult > 1 && (
                <span className="text-[11px] text-accent-soft ml-0.5">
                  ({comboMult}×)
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted">{bn ? 'ওয়েভ' : 'Wave'}</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-ink">
              {bn ? toBnDigits(wave) : wave}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted">{bn ? 'সেরা' : 'Best'}</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-ink-muted">
              {bn ? toBnDigits(Math.max(highScore, score)) : Math.max(highScore, score)}
            </div>
          </div>
          {freezeRemainingSec > 0 && (
            <div className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400">
              <Snowflake className="w-4 h-4" />
              <span>{bn ? `${toBnDigits(freezeRemainingSec)} সে.` : `${freezeRemainingSec}s`}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          {gameType === 'classic' ? (
            <div className="inline-flex items-center gap-1" aria-label={bn ? `${lives} লাইফ বাকি` : `${lives} lives remaining`}>
              {Array.from({ length: Math.max(3, lives) }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-5 h-5 transition-transform duration-150 ${
                    i < lives ? 'text-danger fill-danger scale-100' : 'text-ink-dim scale-90 opacity-40'
                  }`}
                />
              ))}
            </div>
          ) : (
            <div className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-lg font-bold ${timeLeft <= 10 ? 'text-danger animate-danger-pulse' : 'text-accent'}`}>
              <Clock className="w-4 h-4" />
              <span>{bn ? `${toBnDigits(timeLeft)}সে.` : `${timeLeft}s`}</span>
            </div>
          )}

          {phase === 'PLAYING' && (
            <button
              type="button"
              onClick={() => setPhase('PAUSED')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-hairline-strong text-xs font-medium text-ink hover:bg-surface-raised transition-colors"
            >
              <Pause className="w-3.5 h-3.5" />
              {bn ? 'বিরতি' : 'Pause'}
            </button>
          )}
        </div>
      </div>

      {/* Arena Canvas */}
      <div
        className={[
          'relative w-full rounded-xl border bg-surface overflow-hidden select-none transition-colors',
          hasDangerWord ? 'border-danger/70' : freezeRemainingSec > 0 ? 'border-sky-400/60' : 'border-hairline',
          shaking ? 'animate-bomb-shake' : '',
        ].join(' ')}
        style={{ height: `${ARENA_HEIGHT}px` }}
        onClick={() => {
          if (phase === 'PLAYING') inputRef.current?.focus();
        }}
      >
        {/* Freeze subtle ambient tint */}
        {freezeRemainingSec > 0 && (
          <div aria-hidden="true" className="absolute inset-0 bg-sky-500/5 pointer-events-none" />
        )}

        {/* Danger Zone floor gradient & warning label */}
        <div
          aria-hidden="true"
          className={[
            'absolute inset-x-0 bottom-0 transition-opacity duration-200 pointer-events-none',
            hasDangerWord ? 'opacity-100 animate-danger-pulse' : 'opacity-40',
          ].join(' ')}
          style={{
            height: `${ARENA_HEIGHT - DANGER_Y}px`,
            background: hasDangerWord
              ? 'linear-gradient(to top, rgba(244, 63, 94, 0.24), rgba(244, 63, 94, 0))'
              : 'linear-gradient(to top, rgba(244, 63, 94, 0.08), rgba(244, 63, 94, 0))',
          }}
        />
        {hasDangerWord && (
          <div className="absolute right-3 bottom-3 inline-flex items-center gap-1 text-[11px] font-semibold text-danger pointer-events-none">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{bn ? 'সতর্কতা!' : 'DANGER'}</span>
          </div>
        )}

        {/* Boss Wave Banner */}
        {bossBanner && phase === 'PLAYING' && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-purple-600/90 text-white text-xs font-semibold shadow-lg animate-pop-in">
            <Crown className="w-3.5 h-3.5" />
            <span>{bossBanner}</span>
          </div>
        )}

        {/* SVG Laser Target Lock Line */}
        {lockedWord && phase === 'PLAYING' && (
          <svg
            aria-hidden="true"
            viewBox={`0 0 100 ${ARENA_HEIGHT}`}
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
          >
            <line
              x1="50"
              y1={ARENA_HEIGHT - 2}
              x2={lockedWord.xPct}
              y2={Math.max(12, lockedWord.yPx + 18)}
              stroke="var(--brand-accent)"
              strokeWidth="0.45"
              strokeDasharray="2 1.2"
              opacity="0.78"
            />
          </svg>
        )}

        {/* Active Falling Words */}
        {phase !== 'TITLE_MENU' &&
          words.map((w) => {
            const isLocked = lockedWord?.id === w.id;
            return (
              <div
                key={w.id}
                className={[
                  'absolute rounded-lg border px-3 py-1.5 whitespace-nowrap will-change-transform transition-colors flex items-center gap-1.5',
                  mode === 'english' ? 'font-stage-en text-base sm:text-lg' : 'font-stage-bn text-lg sm:text-xl',
                  wordStyle(w.kind, isLocked),
                ].join(' ')}
                style={{
                  left: `${w.xPct}%`,
                  transform: `translate3d(-50%, ${w.yPx}px, 0)`,
                }}
              >
                {w.kind === 'bomb' && <Bomb className="w-3.5 h-3.5 shrink-0" />}
                {w.kind === 'gold' && <Star className="w-3.5 h-3.5 fill-current shrink-0" />}
                {w.kind === 'freeze' && <Snowflake className="w-3.5 h-3.5 shrink-0" />}
                {w.kind === 'boss' && <Crown className="w-4 h-4 shrink-0" />}
                <span>{w.text}</span>
              </div>
            );
          })}

        {/* Pop Score & Shockwave Bursts */}
        {bursts.map((b) => (
          <React.Fragment key={b.id}>
            {b.isShockwave && (
              <div
                aria-hidden="true"
                className="absolute w-14 h-14 rounded-full border-2 border-accent pointer-events-none animate-shockwave"
                style={{ left: `${b.xPct}%`, top: `${b.yPx + 16}px` }}
              />
            )}
            <div
              className={`absolute text-sm font-bold font-mono pointer-events-none animate-word-burst whitespace-nowrap ${b.colorClass}`}
              style={{ left: `${b.xPct}%`, top: `${b.yPx}px` }}
            >
              {b.label}
            </div>
          </React.Fragment>
        ))}

        {/* Bottom laser origin anchor */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-10 h-1.5 rounded-t-full bg-accent/80 pointer-events-none"
        />

        {/* Title Overlay */}
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-canvas/75 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-6 gap-4 animate-pop-in">
            <h2 className="text-3xl font-bold text-ink">
              {bn ? 'দ্রুত টাইপ করে শব্দ বৃষ্টি থামান!' : 'Fast Arcade Word Rain'}
            </h2>
            <p className="text-sm text-ink-muted max-w-lg leading-relaxed">
              {bn
                ? 'এখন আরও বেশি ও দ্রুত শব্দ! ক্লাসিক (৩ লাইফ) অথবা ৬০ সেকেন্ডের টাইম অ্যাটাক বেছে নিন এবং বোমা, গোল্ড, ফ্রিজ ও বস ওয়েভ আনলক করুন।'
                : 'Dense, fast-paced waves across English, Bijoy 52 & Unicode. Pick Classic or 60s Time Attack, choose your speed tier, and hunt Bomb, Gold, Freeze & Boss words.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1"><Bomb className="w-3.5 h-3.5 text-danger" /> {bn ? 'বোমা = সব ক্লিয়ার' : 'Bomb = Clear All'}</span>
              <span className="inline-flex items-center gap-1"><Star className="w-3.5 h-3.5 text-amber-400" /> {bn ? 'গোল্ড = ৩× + লাইফ' : 'Gold = 3× + Life'}</span>
              <span className="inline-flex items-center gap-1"><Snowflake className="w-3.5 h-3.5 text-sky-400" /> {bn ? 'ফ্রিজ = ধীর ৫সে.' : 'Freeze = Slow 5s'}</span>
              <span className="inline-flex items-center gap-1"><Crown className="w-3.5 h-3.5 text-purple-400" /> {bn ? 'বস = বড় বোনাস' : 'Boss = Mega XP'}</span>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 px-7 py-2.5 rounded-lg bg-accent text-accent-ink hover:bg-accent-hover text-sm font-semibold transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              {bn ? 'গেম শুরু করুন' : 'Start Game'}
            </button>
          </div>
        )}

        {/* Pause Overlay */}
        {phase === 'PAUSED' && (
          <div className="absolute inset-0 bg-canvas/80 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 gap-4 animate-pop-in">
            <h2 className="text-2xl font-semibold text-ink">{bn ? 'গেম বিরতিতে' : 'Game Paused'}</h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  lastFrameRef.current = performance.now();
                  setPhase('PLAYING');
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-accent text-accent-ink hover:bg-accent-hover text-sm font-semibold transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                {bn ? 'চালিয়ে যান' : 'Resume'}
              </button>
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-hairline-strong text-ink hover:bg-surface-raised text-sm font-medium transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                {bn ? 'নতুন গেম' : 'Restart'}
              </button>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-canvas/88 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 gap-4 animate-pop-in">
            <div className="space-y-1">
              {(summaryMeta?.isHighScore || madeTop10) && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                  <Trophy className="w-4 h-4" />
                  <span>
                    {summaryMeta?.isHighScore
                      ? bn ? 'নতুন সর্বোচ্চ স্কোর!' : 'New High Score!'
                      : bn ? 'টপ-১০ তালিকায় স্থান পেয়েছেন!' : 'Entered Top-10 Board!'}
                  </span>
                </div>
              )}
              <h2 className="text-3xl font-bold text-ink">
                {gameType === 'timeAttack'
                  ? bn ? 'সময় শেষ!' : 'Time Up!'
                  : bn ? 'গেম শেষ!' : 'Game Over'}
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 max-w-lg w-full py-3 border-y border-hairline">
              <div>
                <div className="text-xs text-ink-muted">{bn ? 'স্কোর' : 'Score'}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-accent">
                  {bn ? toBnDigits(score) : score}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">WPM</div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-ink">
                  {bn ? toBnDigits(liveWpm) : liveWpm}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">{bn ? 'শব্দ' : 'Words'}</div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-ink">
                  {bn ? toBnDigits(wordsCleared) : wordsCleared}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">{bn ? 'কম্বো' : 'Combo'}</div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-success">
                  x{bn ? toBnDigits(maxCombo) : maxCombo}
                </div>
              </div>
            </div>

            {summaryMeta && (
              <p className="text-xs text-ink-muted">
                {bn ? `অর্জিত XP: +${toBnDigits(summaryMeta.xpEarned)}` : `XP Earned: +${summaryMeta.xpEarned} XP`}
              </p>
            )}

            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-accent text-accent-ink hover:bg-accent-hover text-sm font-semibold transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              {bn ? 'আবার খেলুন' : 'Play Again'}
            </button>
          </div>
        )}
      </div>

      {/* Game Typing Input */}
      <div className="bg-surface border border-hairline rounded-xl p-3 space-y-1.5">
        <div className="flex items-center justify-between text-xs text-ink-muted px-1">
          <label htmlFor="word-rain-input">
            {lockedWord
              ? bn ? `লক্ষ্য লক: ${lockedWord.text}` : `Target locked: ${lockedWord.text}`
              : bn ? 'শব্দ টাইপ করুন (মিললেই সাথে সাথে পপ হবে · Esc = বিরতি)' : 'Type any falling word to lock & blast · Esc to pause'}
          </label>
          {mode === 'bijoy52' && inputMethod === 'builtin' && bijoyState.pendingPreKar && (
            <span className="text-accent-soft font-bangla">
              {bn ? 'অপেক্ষমাণ কার' : 'Pending'}: {bijoyState.pendingPreKar}
            </span>
          )}
          {mode === 'unicode' && inputMethod === 'builtin' && phoneticBuffer && (
            <span className="text-accent-soft font-mono">
              {phoneticBuffer} → {transliteratePhoneticWord(phoneticBuffer)}
            </span>
          )}
        </div>
        <input
          id="word-rain-input"
          ref={inputRef}
          type="text"
          disabled={phase !== 'PLAYING'}
          value={inputDisplayValue}
          onKeyDown={handleKeyDown}
          onCompositionStart={() => { composingRef.current = true; }}
          onCompositionEnd={(e) => {
            composingRef.current = false;
            const rawVal = e.currentTarget.value;
            if (mode === 'english' || inputMethod === 'system') {
              setPlainInput(normalizeBanglaForCompare(rawVal));
            } else if (hasBanglaChars(e.data || rawVal)) {
              if (mode === 'bijoy52') setBijoyState(applyBijoyDirectChange(bijoyState, inputDisplayValue, rawVal));
              else {
                const next = applyPhoneticDirectChange(phoneticCommitted, phoneticBuffer, inputDisplayValue, rawVal);
                setPhoneticCommitted(next.committed);
                setPhoneticBuffer(next.buffer);
              }
            }
          }}
          onChange={(e) => {
            if (composingRef.current) {
              setPlainInput(e.target.value);
              return;
            }
            const rawVal = e.target.value;
            if (mode === 'bijoy52' && inputMethod === 'builtin') {
              setBijoyState(applyBijoyDirectChange(bijoyState, inputDisplayValue, rawVal));
              return;
            }
            if (mode === 'unicode' && inputMethod === 'builtin') {
              const next = applyPhoneticDirectChange(phoneticCommitted, phoneticBuffer, inputDisplayValue, rawVal);
              setPhoneticCommitted(next.committed);
              setPhoneticBuffer(next.buffer);
              return;
            }
            setPlainInput(normalizeBanglaForCompare(rawVal));
          }}
          placeholder={bn ? 'এখানে টাইপ করুন...' : 'Type a falling word...'}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className={[
            'w-full bg-canvas border-2 border-hairline-strong focus:border-accent rounded-lg px-4 py-3 text-ink placeholder:text-ink-dim outline-none transition-colors disabled:opacity-50',
            mode === 'english' ? 'font-stage-en text-lg' : 'font-stage-bn text-xl',
          ].join(' ')}
        />
      </div>

      {/* Persisted Local Top-10 High Scoreboard */}
      {topScores.length > 0 && (
        <div className="bg-surface border border-hairline rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-hairline flex items-center justify-between">
            <span className="text-sm font-semibold text-ink">
              {bn ? 'ওয়ার্ড রেইন টপ-১০ স্কোরবোর্ড' : 'Word Rain Top-10 Board'}
            </span>
            <span className="text-xs text-ink-muted tabular-nums">
              {topScores.length}/10
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-hairline text-xs text-ink-muted">
                  <th className="py-2.5 px-4 text-left font-medium w-12">#</th>
                  <th className="py-2.5 px-4 text-left font-medium">{bn ? 'মোড' : 'Mode'}</th>
                  <th className="py-2.5 px-4 text-left font-medium">{bn ? 'টাইপ ও গতি' : 'Type · Speed'}</th>
                  <th className="py-2.5 px-4 text-right font-medium">{bn ? 'স্কোর' : 'Score'}</th>
                  <th className="py-2.5 px-4 text-right font-medium">WPM</th>
                  <th className="py-2.5 px-4 text-right font-medium">{bn ? 'ওয়েভ' : 'Wave'}</th>
                  <th className="py-2.5 px-4 text-right font-medium">{bn ? 'তারিখ' : 'Date'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {topScores.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-surface-raised transition-colors">
                    <td className="py-2 px-4 font-mono tabular-nums text-ink-muted">
                      {bn ? toBnDigits(idx + 1) : idx + 1}
                    </td>
                    <td className="py-2 px-4 text-ink">{MODE_LABELS[row.mode][uiLang]}</td>
                    <td className="py-2 px-4 text-xs text-ink-muted">
                      {row.gameType === 'timeAttack' ? (bn ? '৬০ সে.' : '60s') : (bn ? 'ক্লাসিক' : 'Classic')}
                      {' · '}
                      {bn ? SPEED_CONFIG[row.speedTier].labelBn : SPEED_CONFIG[row.speedTier].labelEn}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-accent">
                      {bn ? toBnDigits(row.score) : row.score}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-success">
                      {bn ? toBnDigits(row.wpm) : row.wpm}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-ink-muted">
                      {bn ? toBnDigits(row.wave) : row.wave}
                    </td>
                    <td className="py-2 px-4 text-right text-xs text-ink-muted tabular-nums whitespace-nowrap">
                      {new Intl.DateTimeFormat(bn ? 'bn-BD' : 'en-US', { month: 'short', day: 'numeric' }).format(new Date(row.dateMs))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
