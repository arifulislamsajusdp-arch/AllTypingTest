import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Pause, Play, RotateCcw, Snowflake, Trophy, Zap } from 'lucide-react';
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
import { playChime, playKeySound } from '../lib/sound.ts';
import { WORD_RAIN_BANK } from '../lib/wordBank.ts';
import { DIFFICULTY_LABELS, MODE_LABELS, toBnDigits } from '../lib/i18n.ts';
import type { Difficulty, InputMethod, SoundProfile, TypingMode, UiLang } from '../types.ts';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface FallingWord {
  id: number;
  text: string;
  xPct: number;
  yPx: number;
  speedPxPerSec: number;
  isFreeze: boolean;
}

interface PopBurst {
  id: number;
  xPct: number;
  yPx: number;
  label: string;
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

const ARENA_HEIGHT = 380;
const MODES: TypingMode[] = ['english', 'bijoy52', 'unicode'];
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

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
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [words, setWords] = useState<FallingWord[]>([]);
  const [bursts, setBursts] = useState<PopBurst[]>([]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [wordsCleared, setWordsCleared] = useState(0);
  const [wave, setWave] = useState(1);
  const [freezeRemainingSec, setFreezeRemainingSec] = useState(0);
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
  const composingRef = useRef(false);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const comboRef = useRef(0);
  const clearedRef = useRef(0);
  const waveRef = useRef(1);
  const finishedOnceRef = useRef(false);

  const clearInput = useCallback(() => {
    setPlainInput('');
    setBijoyState(createInitialBijoyState());
    setPhoneticCommitted('');
    setPhoneticBuffer('');
  }, []);

  const pickWord = useCallback(
    (targetMode: TypingMode, targetDiff: Difficulty) => {
      const pool = WORD_RAIN_BANK[targetMode][targetDiff];
      return pool[Math.floor(Math.random() * pool.length)];
    },
    [],
  );

  const endGame = useCallback(() => {
    if (finishedOnceRef.current) return;
    finishedOnceRef.current = true;
    setPhase('GAME_OVER');
    playChime(soundProfile, 'gameover');
    const meta = onGameOver({
      mode,
      score: scoreRef.current,
      wordsCleared: clearedRef.current,
    });
    setSummaryMeta(meta);
  }, [mode, onGameOver, soundProfile]);

  const startGame = useCallback(() => {
    finishedOnceRef.current = false;
    nextIdRef.current = 1;
    spawnTimerRef.current = 0;
    lastFrameRef.current = performance.now();
    freezeUntilRef.current = 0;
    scoreRef.current = 0;
    livesRef.current = 3;
    comboRef.current = 0;
    clearedRef.current = 0;
    waveRef.current = 1;

    setScore(0);
    setLives(3);
    setCombo(0);
    setMaxCombo(0);
    setWordsCleared(0);
    setWave(1);
    setFreezeRemainingSec(0);
    setSummaryMeta(null);
    setBursts([]);
    clearInput();

    // Seed two starter words immediately so the arena feels alive on frame 1
    setWords([
      {
        id: nextIdRef.current++,
        text: pickWord(mode, difficulty),
        xPct: 24,
        yPx: 22,
        speedPxPerSec: difficulty === 'easy' ? 28 : difficulty === 'medium' ? 38 : 48,
        isFreeze: false,
      },
      {
        id: nextIdRef.current++,
        text: pickWord(mode, difficulty),
        xPct: 68,
        yPx: -26,
        speedPxPerSec: difficulty === 'easy' ? 26 : difficulty === 'medium' ? 36 : 46,
        isFreeze: false,
      },
    ]);

    setPhase('PLAYING');
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [clearInput, difficulty, mode, pickWord]);

  // Main animation loop (delta-time clamped, cleaned up cleanly on pause/unmount)
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    lastFrameRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.001, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      const isFrozen = now < freezeUntilRef.current;
      const remainFreeze = isFrozen ? Math.ceil((freezeUntilRef.current - now) / 1000) : 0;
      setFreezeRemainingSec((prev) => (prev !== remainFreeze ? remainFreeze : prev));

      const speedMult = isFrozen ? 0.25 : 1 + (waveRef.current - 1) * 0.14;
      const spawnInterval = Math.max(
        1.15,
        (difficulty === 'easy' ? 2.6 : difficulty === 'medium' ? 2.2 : 1.85) - (waveRef.current - 1) * 0.16,
      );

      spawnTimerRef.current += dt;
      const shouldSpawn = spawnTimerRef.current >= spawnInterval;
      if (shouldSpawn) {
        spawnTimerRef.current = 0;
      }

      setWords((prev) => {
        let missed = 0;
        const kept: FallingWord[] = [];
        for (const w of prev) {
          const nextY = w.yPx + w.speedPxPerSec * speedMult * dt;
          if (nextY >= ARENA_HEIGHT - 36) {
            missed += 1;
          } else {
            kept.push({ ...w, yPx: nextY });
          }
        }

        if (missed > 0) {
          comboRef.current = 0;
          setCombo(0);
          livesRef.current = Math.max(0, livesRef.current - missed);
          setLives(livesRef.current);
          playKeySound(soundProfile, 'error');
          if (livesRef.current <= 0) {
            window.setTimeout(endGame, 0);
          }
        }

        if (shouldSpawn && kept.length < 7 && livesRef.current > 0) {
          const isFreeze = Math.random() < 0.14 && !kept.some((x) => x.isFreeze);
          const baseSpeed = difficulty === 'easy' ? 27 : difficulty === 'medium' ? 37 : 47;
          kept.push({
            id: nextIdRef.current++,
            text: pickWord(mode, difficulty),
            xPct: 12 + Math.random() * 72,
            yPx: -24,
            speedPxPerSec: baseSpeed + Math.random() * 14,
            isFreeze,
          });
        }
        return kept;
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [difficulty, endGame, mode, phase, pickWord, soundProfile]);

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

  // Check for instant word match whenever typed buffer updates
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const trimmed = effectiveTyped.trim();
    if (!trimmed) return;

    const matchIndex = words.findIndex((w) => w.text === trimmed);
    if (matchIndex !== -1) {
      const target = words[matchIndex];
      setWords((prev) => prev.filter((w) => w.id !== target.id));
      clearInput();

      comboRef.current += 1;
      setCombo(comboRef.current);
      setMaxCombo((prev) => Math.max(prev, comboRef.current));

      clearedRef.current += 1;
      setWordsCleared(clearedRef.current);

      const nextWave = Math.floor(clearedRef.current / 8) + 1;
      if (nextWave !== waveRef.current) {
        waveRef.current = nextWave;
        setWave(nextWave);
      }

      const gained = target.text.length * 10 + comboRef.current * 5 + (target.isFreeze ? 25 : 0);
      scoreRef.current += gained;
      setScore(scoreRef.current);

      if (target.isFreeze) {
        freezeUntilRef.current = performance.now() + 5000;
        setFreezeRemainingSec(5);
      }

      const burstId = Date.now() + Math.random();
      setBursts((prev) => [
        ...prev,
        {
          id: burstId,
          xPct: target.xPct,
          yPx: target.yPx,
          label: target.isFreeze ? (bn ? 'ফ্রিজ! +২৫' : 'FREEZE! +25') : `+${bn ? toBnDigits(gained) : gained}`,
        },
      ]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== burstId));
      }, 420);

      playChime(soundProfile, 'word');
    }
  }, [bn, clearInput, effectiveTyped, phase, soundProfile, words]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (phase !== 'PLAYING') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Unidentified' || e.nativeEvent.isComposing) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      setPhase('PAUSED');
      return;
    }

    if (e.key === 'Backspace') {
      playKeySound(soundProfile, 'backspace');
    } else if (e.key === ' ') {
      playKeySound(soundProfile, 'space');
    } else if (e.key.length === 1) {
      playKeySound(soundProfile, 'normal');
    }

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
        if (/^[a-zA-Z0-9.`^:]$/.test(e.key)) {
          setPhoneticBuffer((p) => p + e.key);
        } else {
          setPhoneticCommitted((p) => p + transliteratePhoneticWord(phoneticBuffer) + e.key);
          setPhoneticBuffer('');
        }
      }
    }
  };

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header & Mode Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-semibold text-ink">
            {bn ? 'ওয়ার্ড রেইন (Word Rain)' : 'Word Rain Typing Arcade'}
          </h1>
          <p className="text-sm text-ink-muted">
            {bn
              ? 'উপর থেকে পড়া শব্দগুলো নিচে পৌঁছানোর আগেই টাইপ করে পপ করুন — নীল বরফ শব্দ সব শব্দ ধীর করে দেবে।'
              : 'Type falling words before they hit the floor. Catch icy words to slow time for 5 seconds.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50',
                  mode === m ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {MODE_LABELS[m][uiLang]}
              </button>
            ))}
          </div>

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
            <div className="text-[11px] text-ink-muted">{bn ? 'সেরা স্কোর' : 'Best'}</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-ink">
              {bn ? toBnDigits(highScore) : highScore}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted">{bn ? 'কম্বো' : 'Combo'}</div>
            <div
              key={combo}
              className={`text-xl font-semibold font-mono tabular-nums text-success inline-flex items-center gap-1 ${combo > 1 ? 'animate-combo-bump' : ''}`}
            >
              <Zap className="w-4 h-4" />
              x{bn ? toBnDigits(combo) : combo}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted">{bn ? 'ওয়েভ' : 'Wave'}</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-ink">
              {bn ? toBnDigits(wave) : wave}
            </div>
          </div>
          {freezeRemainingSec > 0 && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400">
              <Snowflake className="w-4 h-4" />
              <span>{bn ? `ফ্রিজ ${toBnDigits(freezeRemainingSec)} সে.` : `Slow ${freezeRemainingSec}s`}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="inline-flex items-center gap-1" aria-label={bn ? `${lives} লাইফ বাকি` : `${lives} lives remaining`}>
            {[0, 1, 2].map((i) => (
              <Heart
                key={i}
                className={`w-5 h-5 transition-transform duration-150 ${
                  i < lives ? 'text-danger fill-danger scale-100' : 'text-ink-dim scale-90 opacity-40'
                }`}
              />
            ))}
          </div>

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
        className="relative w-full rounded-xl border border-hairline bg-surface overflow-hidden select-none"
        style={{ height: `${ARENA_HEIGHT}px` }}
        onClick={() => {
          if (phase === 'PLAYING') inputRef.current?.focus();
        }}
      >
        {/* Subtle horizontal speed lane guide lines */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1 border-t border-danger/60 bg-danger/20"
        />

        {/* Active Falling Words */}
        {phase !== 'TITLE_MENU' &&
          words.map((w) => {
            const matchesPrefix = effectiveTyped.length > 0 && w.text.startsWith(effectiveTyped.trim());
            return (
              <div
                key={w.id}
                className={[
                  'absolute -translate-x-1/2 px-3.5 py-1.5 rounded-lg border font-semibold whitespace-nowrap will-change-transform transition-colors',
                  mode === 'english' ? 'font-stage-en text-lg' : 'font-stage-bn text-xl',
                  w.isFreeze
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                    : matchesPrefix
                      ? 'bg-surface-active border-accent text-accent-soft'
                      : 'bg-canvas/90 border-hairline-strong text-ink',
                ].join(' ')}
                style={{
                  left: `${w.xPct}%`,
                  transform: `translate3d(-50%, ${w.yPx}px, 0)`,
                }}
              >
                {w.isFreeze && <Snowflake className="inline w-3.5 h-3.5 mr-1 -mt-0.5 text-sky-400" />}
                {w.text}
              </div>
            );
          })}

        {/* Pop Score Bursts */}
        {bursts.map((b) => (
          <div
            key={b.id}
            className="absolute text-sm font-bold font-mono text-accent pointer-events-none animate-word-burst"
            style={{ left: `${b.xPct}%`, top: `${b.yPx}px` }}
          >
            {b.label}
          </div>
        ))}

        {/* Title Overlay */}
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-canvas/70 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-6 gap-4 animate-pop-in">
            <h2 className="text-3xl font-bold text-ink">
              {bn ? 'শব্দ বৃষ্টির জন্য প্রস্তুত?' : 'Ready for Word Rain?'}
            </h2>
            <p className="text-sm text-ink-muted max-w-md leading-relaxed">
              {bn
                ? 'তিনটি লাইফ নিয়ে শুরু করুন। প্রতিটি সঠিক শব্দে কম্বো ও XP বাড়বে। ইংরেজি, বিজয় ৫২ ও ইউনিকোড — তিন মোডেই খেলা যাবে।'
                : 'Start with 3 lives. Chain words for combo multipliers and XP. Full English, Bijoy 52, and Phonetic Unicode support built in.'}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-accent text-accent-ink hover:bg-accent-hover text-sm font-semibold transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              {bn ? 'গেম শুরু করুন' : 'Start Game'}
            </button>
          </div>
        )}

        {/* Pause Overlay */}
        {phase === 'PAUSED' && (
          <div className="absolute inset-0 bg-canvas/75 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 gap-4 animate-pop-in">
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
          <div className="absolute inset-0 bg-canvas/85 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 gap-5 animate-pop-in">
            <div className="space-y-1">
              {summaryMeta?.isHighScore && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-success mb-1">
                  <Trophy className="w-4 h-4" />
                  <span>{bn ? 'নতুন সর্বোচ্চ স্কোর!' : 'New High Score!'}</span>
                </div>
              )}
              <h2 className="text-3xl font-bold text-ink">{bn ? 'গেম শেষ!' : 'Game Over'}</h2>
            </div>

            <div className="grid grid-cols-3 gap-6 max-w-md w-full py-3 border-y border-hairline">
              <div>
                <div className="text-xs text-ink-muted">{bn ? 'স্কোর' : 'Score'}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-accent">
                  {bn ? toBnDigits(score) : score}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">{bn ? 'শব্দ' : 'Words'}</div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-ink">
                  {bn ? toBnDigits(wordsCleared) : wordsCleared}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">{bn ? 'সেরা কম্বো' : 'Max Combo'}</div>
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
            {bn ? 'শব্দ টাইপ করুন (মিললেই সাথে সাথে পপ হবে)' : 'Type any falling word — it clears automatically on match'}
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
          placeholder={bn ? 'এখানে টাইপ করুন...' : 'Start typing a word...'}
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
    </div>
  );
};
