import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Keyboard,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
import { postJson } from '../lib/api.ts';
import {
  copy,
  DIFFICULTY_LABELS,
  MODE_LABELS,
  toBnDigits,
} from '../lib/i18n.ts';
import {
  computeMetrics,
  downsampleSeries,
  splitGraphemes,
  topWeakKeys,
} from '../lib/scoring.ts';
import { VirtualKeyboard } from './VirtualKeyboard.tsx';
import type {
  Difficulty,
  DurationSec,
  InputMethod,
  PassageData,
  TestResult,
  TypingMode,
  UiLang,
} from '../types.ts';

const DURATIONS: DurationSec[] = [60, 120, 180, 300];
const MODES: TypingMode[] = ['english', 'bijoy52', 'unicode'];
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

interface TypingTestViewProps {
  uiLang: UiLang;
  onToggleLang: (lang: UiLang) => void;
  mode: TypingMode;
  onModeChange: (mode: TypingMode) => void;
  inputMethod: InputMethod;
  onInputMethodChange: (method: InputMethod) => void;
  isSignedIn: boolean;
  onRequestSignIn: () => void;
  onTestCompleted: (result: TestResult) => Promise<{ saved: boolean; isPersonalBest: boolean }>;
  pendingDrillText?: string | null;
  onClearPendingDrill?: () => void;
}

const STARTER_PASSAGES: Record<TypingMode, Record<Difficulty, PassageData>> = {
  english: {
    easy: {
      title: 'Calm Morning Practice',
      text: 'good morning and welcome to your typing practice. keep your fingers relaxed on the home row and type with a steady gentle pace. accuracy always comes before speed when learning a new rhythm. breathe evenly and let each word flow naturally across the screen.',
      topicTag: 'starter-en-easy',
      wordCount: 44,
      passageHash: 'starter-en-easy',
      mode: 'english',
      difficulty: 'easy',
      durationSec: 60,
    },
    medium: {
      title: 'Building Daily Typing Rhythm',
      text: 'Consistent practice turns hesitant keystrokes into effortless muscle memory. When you look steadily at the passage instead of glancing down at the keyboard, both your accuracy and confidence climb together. Start every morning with a calm minute of focused typing, keeping your wrists level and shoulders relaxed.',
      topicTag: 'starter-en-medium',
      wordCount: 47,
      passageHash: 'starter-en-medium',
      mode: 'english',
      difficulty: 'medium',
      durationSec: 60,
    },
    hard: {
      title: 'Precision Benchmark (2026-Q4)',
      text: 'Report #408 (ISO-9001): Total accuracy reached 97.4%, up from 91.2% in 2025! At 09:45 AM, the CEO confirmed $12,450.00 in Q4 upgrades — including: (a) low-latency switches; (b) ergonomic wrist-rests; and (c) UNESCO-certified bilingual guides.',
      topicTag: 'starter-en-hard',
      wordCount: 36,
      passageHash: 'starter-en-hard',
      mode: 'english',
      difficulty: 'hard',
      durationSec: 60,
    },
  },
  bijoy52: {
    easy: {
      title: 'সহজ বাংলা অনুশীলন',
      text: 'আমার সোনার বাংলা। সকালের রোদ আজ খুব মিষ্টি। আমরা প্রতিদিন মন দিয়ে বাংলা টাইপ শিখি। ধীরে ও নির্ভুলভাবে লিখলে গতি আপনা আপনি বাড়বে।',
      topicTag: 'starter-bn-easy',
      wordCount: 22,
      passageHash: 'starter-bn-easy',
      mode: 'bijoy52',
      difficulty: 'easy',
      durationSec: 60,
    },
    medium: {
      title: 'নিয়মিত বাংলা টাইপিং অনুশীলন',
      text: 'বিজয় ৫২ কিবোর্ডে দক্ষ হতে হলে প্রতিদিন অন্তত দশ মিনিট ধৈর্য ধরে অনুশীলন করা জরুরি। সঠিক আঙুল ব্যবহার করলে ও কিবোর্ডের দিকে না তাকালে দ্রুতই আপনার গতি এবং নির্ভুলতা উল্লেখযোগ্যভাবে বৃদ্ধি পাবে।',
      topicTag: 'starter-bn-medium',
      wordCount: 32,
      passageHash: 'starter-bn-medium',
      mode: 'bijoy52',
      difficulty: 'medium',
      durationSec: 60,
    },
    hard: {
      title: 'উচ্চতর দক্ষতা যাচাই (২০২৬)',
      text: 'প্রতিবেদন-২০২৬: দাপ্তরিক কাজে সঠিকতা ৯৮.৫% নিশ্চিত করা আবশ্যক। সকাল ১০:৩০ ঘটিকায় শিক্ষা, বিজ্ঞান ও প্রযুক্তির সমন্বিত অগ্রযাত্রা নিয়ে (কর্মক্ষেত্রে দায়িত্বশীলতা ও দক্ষতা) আলোচনা অনুষ্ঠিত হয়েছে; লক্ষ্যমাত্রা পূরণে সময়ানুবর্তিতা অপরিহার্য।',
      topicTag: 'starter-bn-hard',
      wordCount: 30,
      passageHash: 'starter-bn-hard',
      mode: 'bijoy52',
      difficulty: 'hard',
      durationSec: 60,
    },
  },
  unicode: {
    easy: {
      title: 'সহজ ইউনিকোড অনুশীলন',
      text: 'আমি বাংলা লিখি। আকাশ আজ নীল ও সুন্দর। প্রতিদিন একটু একটু অনুশীলন করলে হাত অনেক দ্রুত ও সহজ হয়ে যাবে।',
      topicTag: 'starter-uc-easy',
      wordCount: 20,
      passageHash: 'starter-uc-easy',
      mode: 'unicode',
      difficulty: 'easy',
      durationSec: 60,
    },
    medium: {
      title: 'বাংলা ইউনিকোড গতির চর্চা',
      text: 'বাংলা ইউনিকোড টাইপিং এখন শিক্ষা, অফিস ও অনলাইন লেখার অন্যতম গুরুত্বপূর্ণ দক্ষতা। নিয়মিত ফোনেটিক বা বিজয় পদ্ধতিতে চর্চা করলে বানান শুদ্ধ থাকে এবং মনের ভাব দ্রুত প্রকাশ করা সম্ভব হয়।',
      topicTag: 'starter-uc-medium',
      wordCount: 30,
      passageHash: 'starter-uc-medium',
      mode: 'unicode',
      difficulty: 'medium',
      durationSec: 60,
    },
    hard: {
      title: 'বিশ্লেষণধর্মী ইউনিকোড পরীক্ষা (২০২৬)',
      text: 'তথ্যসূত্র ২০২৬ (পর্ব-৪): জটিল যুক্তবর্ণ যেমন শিক্ষা, বিজ্ঞান, স্বাধীনতা, দায়িত্ব ও দক্ষতার সঠিক প্রয়োগ জরুরি। জরিপে দেখা গেছে ৯৬.২% ক্ষেত্রে নিয়মিত অনুশীলনই গতি ৫০+ শব্দ/মিনিটে পৌঁছে দেয়!',
      topicTag: 'starter-uc-hard',
      wordCount: 28,
      passageHash: 'starter-uc-hard',
      mode: 'unicode',
      difficulty: 'hard',
      durationSec: 60,
    },
  },
};

export const TypingTestView: React.FC<TypingTestViewProps> = ({
  uiLang,
  onToggleLang,
  mode,
  onModeChange,
  inputMethod,
  onInputMethodChange,
  isSignedIn,
  onRequestSignIn,
  onTestCompleted,
}) => {
  const t = copy(uiLang);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [durationSec, setDurationSec] = useState<DurationSec>(60);
  const [passage, setPassage] = useState<PassageData>(() => STARTER_PASSAGES[mode].medium);
  const [loadingPassage, setLoadingPassage] = useState(false);
  const [passageError, setPassageError] = useState<string | null>(null);
  const [recentTopics, setRecentTopics] = useState<string[]>([]);

  // Typing runtime state
  const [typedText, setTypedText] = useState('');
  const [bijoyState, setBijoyState] = useState<BijoyState>(createInitialBijoyState);
  const [phoneticCommitted, setPhoneticCommitted] = useState('');
  const [phoneticBuffer, setPhoneticBuffer] = useState('');

  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(durationSec);
  const [finished, setFinished] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isPersonalBest, setIsPersonalBest] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(mode === 'bijoy52');
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  const errorCountsRef = useRef<Record<string, number>>({});
  const wpmSeriesRef = useRef<number[]>([]);
  const lastSampleSecRef = useRef<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeCharRef = useRef<HTMLSpanElement>(null);
  const composingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const resetTypingState = useCallback((nextDuration: number) => {
    setTypedText('');
    setBijoyState(createInitialBijoyState());
    setPhoneticCommitted('');
    setPhoneticBuffer('');
    setStartedAt(null);
    setTimeLeft(nextDuration);
    setFinished(false);
    setResult(null);
    setSaveState('idle');
    setIsPersonalBest(false);
    errorCountsRef.current = {};
    wpmSeriesRef.current = [];
    lastSampleSecRef.current = 0;
  }, []);

  const startedAtRef = useRef<number | null>(null);
  useEffect(() => {
    startedAtRef.current = startedAt;
  }, [startedAt]);

  const fetchFreshPassage = useCallback(
    async (
      targetMode: TypingMode,
      targetDiff: Difficulty,
      targetDur: DurationSec,
      options?: { keepCurrentWhileLoading?: boolean },
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoadingPassage(true);
      setPassageError(null);
      if (!options?.keepCurrentWhileLoading) {
        setPassage(STARTER_PASSAGES[targetMode][targetDiff]);
        resetTypingState(targetDur);
      }
      try {
        const response = await postJson<PassageData>(
          '/api/passages/generate',
          {
            mode: targetMode,
            difficulty: targetDiff,
            durationSec: targetDur,
            recentTopics,
          },
          {
            signal: controller.signal,
            uiLang,
            fallbackError: t.test.passageError,
          },
        );
        if (controller.signal.aborted) return;
        if (!response.ok || !response.data) {
          throw new Error(response.error || t.test.passageError);
        }
        const data = response.data;
        // Swap seamlessly unless the user already started typing on the starter passage
        if (!options?.keepCurrentWhileLoading || startedAtRef.current === null) {
          setPassage(data);
          if (!options?.keepCurrentWhileLoading) {
            resetTypingState(targetDur);
          }
        }
        setRecentTopics((prev) => [data.topicTag, ...prev.filter((x) => x !== data.topicTag)].slice(0, 14));
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : t.test.passageError;
        setPassageError(msg);
      } finally {
        if (!controller.signal.aborted) {
          setLoadingPassage(false);
        }
      }
    },
    [recentTopics, resetTypingState, t.test.passageError, uiLang],
  );

  // Initial load & reload on mode / difficulty / duration change
  const lastConfigRef = useRef<string>('');
  useEffect(() => {
    const key = `${mode}|${difficulty}|${durationSec}`;
    if (lastConfigRef.current === key) return;
    lastConfigRef.current = key;
    if (mode === 'bijoy52') setShowKeyboard(true);
    setPassage(STARTER_PASSAGES[mode][difficulty]);
    resetTypingState(durationSec);
    requestAnimationFrame(() => inputRef.current?.focus());
    fetchFreshPassage(mode, difficulty, durationSec, { keepCurrentWhileLoading: true });
  }, [mode, difficulty, durationSec, fetchFreshPassage, resetTypingState]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Auto-focus typing input when user starts pressing printable keys anywhere
  useEffect(() => {
    const onWinKeyDown = (e: KeyboardEvent) => {
      if (finished || loadingPassage || !passage) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const activeEl = document.activeElement;
      if (activeEl === inputRef.current) return;
      if (
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key.length === 1 || e.key === 'Backspace') {
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onWinKeyDown);
    return () => window.removeEventListener('keydown', onWinKeyDown);
  }, [finished, loadingPassage, passage]);

  const effectiveTyped = useMemo(() => {
    if (mode === 'bijoy52' && inputMethod === 'builtin') {
      return bijoyState.text;
    }
    if (mode === 'unicode' && inputMethod === 'builtin') {
      return phoneticCommitted + transliteratePhoneticWord(phoneticBuffer);
    }
    return typedText;
  }, [mode, inputMethod, bijoyState.text, phoneticCommitted, phoneticBuffer, typedText]);

  const inputDisplayValue =
    mode === 'bijoy52' && inputMethod === 'builtin'
      ? bijoyState.text + bijoyState.pendingPreKar
      : effectiveTyped;

  const targetGraphemes = useMemo(
    () => (passage ? splitGraphemes(passage.text) : []),
    [passage],
  );

  const typedGraphemes = useMemo(
    () => splitGraphemes(effectiveTyped),
    [effectiveTyped],
  );

  const elapsedSec = useMemo(() => {
    if (!startedAt) return 0;
    return Math.min(durationSec, Math.max(0.5, (Date.now() - startedAt) / 1000));
  }, [startedAt, timeLeft, durationSec]);

  const liveMetrics = useMemo(() => {
    if (!passage || !startedAt) {
      return { correctChars: 0, errorChars: 0, totalChars: 0, accuracy: 100, rawWpm: 0, netWpm: 0 };
    }
    return computeMetrics(passage.text, effectiveTyped, elapsedSec);
  }, [passage, effectiveTyped, startedAt, elapsedSec]);

  const finalizeTest = useCallback(
    async (finalTyped: string, finalElapsed: number) => {
      if (!passage || finished) return;
      setFinished(true);
      const errMap = new Map<string, number>();
      const metrics = computeMetrics(passage.text, finalTyped, Math.max(1, finalElapsed), errMap);

      // Merge per-keystroke errors and final mismatch map
      const mergedErrors: Record<string, number> = { ...errorCountsRef.current };
      errMap.forEach((count, key) => {
        mergedErrors[key] = (mergedErrors[key] || 0) + count;
      });

      const finalSeries = downsampleSeries(
        wpmSeriesRef.current.length > 0 ? [...wpmSeriesRef.current, metrics.netWpm] : [metrics.netWpm],
        40,
      );

      const testResult: TestResult = {
        mode,
        inputMethod: mode === 'english' ? 'system' : inputMethod,
        difficulty,
        durationSec,
        wpm: metrics.netWpm,
        rawWpm: metrics.rawWpm,
        accuracy: metrics.accuracy,
        correctChars: metrics.correctChars,
        errorChars: metrics.errorChars,
        totalChars: metrics.totalChars,
        weakKeys: topWeakKeys(mergedErrors, 6),
        wpmSeries: finalSeries,
        passageTitle: passage.title,
        passageHash: passage.passageHash,
        elapsedSec: Math.round(finalElapsed),
      };

      setResult(testResult);

      if (isSignedIn) {
        setSaveState('saving');
        try {
          const outcome = await onTestCompleted(testResult);
          setIsPersonalBest(outcome.isPersonalBest);
          setSaveState(outcome.saved ? 'saved' : 'error');
        } catch {
          setSaveState('error');
        }
      }
    },
    [passage, finished, mode, inputMethod, difficulty, durationSec, isSignedIn, onTestCompleted],
  );

  // Countdown timer
  useEffect(() => {
    if (!startedAt || finished) return;
    const id = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      const remaining = Math.max(0, durationSec - elapsed);
      setTimeLeft(remaining);

      if (elapsed > lastSampleSecRef.current && passage) {
        lastSampleSecRef.current = elapsed;
        const m = computeMetrics(passage.text, effectiveTyped, elapsed);
        wpmSeriesRef.current.push(m.netWpm);
      }

      if (remaining === 0) {
        window.clearInterval(id);
        finalizeTest(effectiveTyped, durationSec);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [startedAt, finished, durationSec, passage, effectiveTyped, finalizeTest]);

  // Complete automatically when user finishes entire passage early
  useEffect(() => {
    if (!passage || !startedAt || finished) return;
    if (typedGraphemes.length >= targetGraphemes.length && targetGraphemes.length > 0) {
      const elapsed = Math.max(1, (Date.now() - startedAt) / 1000);
      finalizeTest(effectiveTyped, elapsed);
    }
  }, [passage, startedAt, finished, typedGraphemes.length, targetGraphemes.length, effectiveTyped, finalizeTest]);

  // Auto-scroll active caret inside typing stage
  useEffect(() => {
    activeCharRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [typedGraphemes.length]);

  const markStarted = () => {
    if (!startedAt && !finished && passage) {
      setStartedAt(Date.now());
    }
  };

  const trackMismatch = (nextTyped: string) => {
    if (!passage) return;
    const normTyped = splitGraphemes(nextTyped);
    const idx = normTyped.length - 1;
    if (idx >= 0 && idx < targetGraphemes.length) {
      const expected = targetGraphemes[idx];
      if (normTyped[idx] !== expected && expected.trim()) {
        errorCountsRef.current[expected] = (errorCountsRef.current[expected] || 0) + 1;
      }
    }
  };

  const flashKey = (key: string) => {
    setActiveKey(key);
    window.setTimeout(() => {
      setActiveKey((prev) => (prev === key ? null : prev));
    }, 110);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (finished) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Unidentified' || e.nativeEvent.isComposing) return;

    flashKey(e.key);

    if (e.key === 'Tab') {
      e.preventDefault();
      fetchFreshPassage(mode, difficulty, durationSec);
      return;
    }

    // Never intercept native Bangla Unicode characters typed via OS IME (Bijoy/Avro/Gboard)
    if (e.key.length === 1 && /[\u0980-\u09FF]/.test(e.key)) {
      return;
    }

    // Built-in Bijoy 52 interceptor
    if (mode === 'bijoy52' && inputMethod === 'builtin') {
      const normalizedKey = normalizeKeyForBijoy(e.key, e.shiftKey);
      const res = applyBijoyKey(bijoyState, normalizedKey, e.shiftKey);
      if (res.handled) {
        e.preventDefault();
        markStarted();
        setBijoyState(res.state);
        if (normalizedKey !== 'Backspace') trackMismatch(res.state.text);
      }
      return;
    }

    // Built-in Phonetic Unicode interceptor
    if (mode === 'unicode' && inputMethod === 'builtin') {
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (phoneticBuffer.length > 0) {
          setPhoneticBuffer((prev) => prev.slice(0, -1));
        } else {
          const chars = Array.from(phoneticCommitted);
          chars.pop();
          setPhoneticCommitted(chars.join(''));
        }
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        markStarted();
        const converted = transliteratePhoneticWord(phoneticBuffer);
        const nextCommitted = phoneticCommitted + converted + ' ';
        setPhoneticCommitted(nextCommitted);
        setPhoneticBuffer('');
        trackMismatch(nextCommitted);
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        markStarted();
        if (/^[a-zA-Z0-9.`^:]$/.test(e.key)) {
          const nextBuf = phoneticBuffer + e.key;
          setPhoneticBuffer(nextBuf);
          trackMismatch(phoneticCommitted + transliteratePhoneticWord(nextBuf));
        } else {
          const converted = transliteratePhoneticWord(phoneticBuffer);
          const nextCommitted = phoneticCommitted + converted + e.key;
          setPhoneticCommitted(nextCommitted);
          setPhoneticBuffer('');
          trackMismatch(nextCommitted);
        }
      }
    }
  };

  const handleDirectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (finished) return;
    if (composingRef.current) {
      setTypedText(e.target.value);
      return;
    }

    const rawVal = e.target.value;

    // Mobile virtual keyboard, paste, or OS Bangla IME fallback for built-in Bijoy 52 / Phonetic Unicode
    if (mode === 'bijoy52' && inputMethod === 'builtin') {
      const next = applyBijoyDirectChange(bijoyState, inputDisplayValue, rawVal);
      if (next.text !== bijoyState.text || next.pendingPreKar !== bijoyState.pendingPreKar) {
        markStarted();
        setBijoyState(next);
        if (next.text.length > bijoyState.text.length) {
          trackMismatch(next.text);
        }
      }
      return;
    }

    if (mode === 'unicode' && inputMethod === 'builtin') {
      const next = applyPhoneticDirectChange(phoneticCommitted, phoneticBuffer, inputDisplayValue, rawVal);
      const nextEffective = next.committed + transliteratePhoneticWord(next.buffer);
      if (next.committed !== phoneticCommitted || next.buffer !== phoneticBuffer) {
        markStarted();
        setPhoneticCommitted(next.committed);
        setPhoneticBuffer(next.buffer);
        if (nextEffective.length > effectiveTyped.length) {
          trackMismatch(nextEffective);
        }
      }
      return;
    }

    const val = normalizeBanglaForCompare(rawVal);
    if (!startedAt && val.length > 0) {
      markStarted();
    }
    if (val.length > typedText.length) {
      trackMismatch(val);
    }
    setTypedText(val);
  };

  const nextTargetChar = targetGraphemes[typedGraphemes.length] ?? '';

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    const str = `${m}:${s < 10 ? '0' : ''}${s}`;
    return uiLang === 'bn' ? toBnDigits(str) : str;
  };

  const sparkData = useMemo(() => {
    if (!result) return [];
    return result.wpmSeries.map((val, i) => ({ idx: i + 1, wpm: val }));
  }, [result]);

  const inputBannerText =
    mode === 'bijoy52'
      ? inputMethod === 'builtin'
        ? t.test.inputHintBijoyBuiltin
        : t.test.inputHintSystem
      : mode === 'unicode'
        ? inputMethod === 'builtin'
          ? t.test.inputHintUnicodeBuiltin
          : t.test.inputHintSystem
        : '';

  return (
    <div className="space-y-6">
      {/* Compact Workspace Toolbar */}
      <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Typing Mode */}
          <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-[#1F2A3E]">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onModeChange(m)}
                className={[
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                  mode === m
                    ? 'bg-[#1D2840] text-[#FDE68A]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]',
                ].join(' ')}
              >
                {MODE_LABELS[m][uiLang]}
              </button>
            ))}
          </div>

          {/* Difficulty */}
          <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-[#1F2A3E]">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                title={uiLang === 'bn' ? DIFFICULTY_LABELS[d].descBn : DIFFICULTY_LABELS[d].descEn}
                className={[
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                  difficulty === d
                    ? 'bg-[#1D2840] text-[#FDE68A]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]',
                ].join(' ')}
              >
                {DIFFICULTY_LABELS[d][uiLang]}
              </button>
            ))}
          </div>

          {/* Timer Duration */}
          <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-[#1F2A3E]">
            {DURATIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setDurationSec(sec)}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium rounded-md tabular-nums transition-colors whitespace-nowrap shrink-0',
                  durationSec === sec
                    ? 'bg-[#1D2840] text-[#FDE68A]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]',
                ].join(' ')}
              >
                {t.toolbar.minShort(sec / 60)}
              </button>
            ))}
          </div>
        </div>

        {/* Utility right cluster: Bilingual + New Text */}
        <div className="flex items-center gap-2 shrink-0">
          {mode !== 'english' && (
            <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-[#1F2A3E]">
              <button
                type="button"
                onClick={() => onInputMethodChange('builtin')}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                  inputMethod === 'builtin' ? 'bg-[#1D2840] text-[#E2E8F0]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
                ].join(' ')}
              >
                {uiLang === 'bn' ? 'বিল্ট-ইন' : 'Built-in'}
              </button>
              <button
                type="button"
                onClick={() => onInputMethodChange('system')}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                  inputMethod === 'system' ? 'bg-[#1D2840] text-[#E2E8F0]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
                ].join(' ')}
              >
                {uiLang === 'bn' ? 'সিস্টেম' : 'System'}
              </button>
            </div>
          )}

          {/* Bilingual Toggle */}
          <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-[#1F2A3E]">
            <button
              type="button"
              onClick={() => onToggleLang('bn')}
              className={[
                'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                uiLang === 'bn' ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
              ].join(' ')}
            >
              বাং
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={[
                'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                uiLang === 'en' ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
              ].join(' ')}
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Live Metrics Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 px-1">
        <div className="flex flex-wrap items-end gap-8">
          <div>
            <div className="text-xs text-[#94A3B8] mb-0.5">{t.test.liveTime}</div>
            <div className="text-3xl font-semibold font-mono tabular-nums text-[#F59E0B] leading-none">
              {formatTimer(timeLeft)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#94A3B8] mb-0.5">{t.test.liveWpm}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#E2E8F0] leading-none">
              {uiLang === 'bn' ? toBnDigits(liveMetrics.netWpm) : liveMetrics.netWpm}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#94A3B8] mb-0.5">{t.test.liveRaw}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#94A3B8] leading-none">
              {uiLang === 'bn' ? toBnDigits(liveMetrics.rawWpm) : liveMetrics.rawWpm}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#94A3B8] mb-0.5">{t.test.liveAcc}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#10B981] leading-none">
              {uiLang === 'bn' ? `${toBnDigits(liveMetrics.accuracy)}%` : `${liveMetrics.accuracy}%`}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#94A3B8] mb-0.5">{t.test.liveErr}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#F43F5E] leading-none">
              {uiLang === 'bn' ? toBnDigits(liveMetrics.errorChars) : liveMetrics.errorChars}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowKeyboard((s) => !s)}
            className={[
              'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0',
              showKeyboard
                ? 'bg-[#1D2840] border-[#2E3D58] text-[#FDE68A]'
                : 'bg-[#121826] border-[#1F2A3E] text-[#94A3B8] hover:text-[#E2E8F0]',
            ].join(' ')}
          >
            <Keyboard className="w-3.5 h-3.5" />
            {t.test.toggleKb}
          </button>

          <button
            type="button"
            onClick={() => fetchFreshPassage(mode, difficulty, durationSec)}
            disabled={loadingPassage}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#F59E0B] text-[#0B0F17] hover:bg-[#FBBF24] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingPassage ? 'animate-spin' : ''}`} />
            {t.toolbar.newPassage}
          </button>
        </div>
      </div>

      {/* Main Typing Stage */}
      {!finished ? (
        <div className="space-y-3">
          {/* Notice if background AI passage request failed */}
          {passageError && (
            <div className="bg-[#121826] border border-[#F43F5E]/40 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#FECDD3]">
                <AlertCircle className="w-4 h-4 text-[#F43F5E] shrink-0" />
                <span>{t.test.passageError} {passageError}</span>
              </div>
              <button
                type="button"
                onClick={() => fetchFreshPassage(mode, difficulty, durationSec)}
                className="inline-flex items-center gap-1.5 text-[#F59E0B] font-semibold hover:underline whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.test.retry}
              </button>
            </div>
          )}

          {/* Scrollable Passage Display */}
          <div
            onClick={() => inputRef.current?.focus()}
            className={[
              'bg-[#121826] border rounded-xl p-6 sm:p-8 min-h-[190px] max-h-[270px] overflow-y-auto cursor-text transition-colors',
              isFocused ? 'border-[#F59E0B]/60' : 'border-[#1F2A3E]',
            ].join(' ')}
          >
            {/* Quiet metadata line above passage */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-[#1F2A3E] text-xs text-[#94A3B8]">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-medium text-[#CBD5E1] truncate">{passage.title}</span>
                <span aria-hidden="true">·</span>
                <span>{DIFFICULTY_LABELS[difficulty][uiLang]}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {uiLang === 'bn' ? `${toBnDigits(passage.wordCount)} শব্দ` : `${passage.wordCount} words`}
                </span>
                {loadingPassage && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5 text-[#FDE68A]">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      {t.test.loadingPassage}
                    </span>
                  </>
                )}
              </div>
              {mode === 'bijoy52' && inputMethod === 'builtin' && bijoyState.pendingPreKar && (
                <div className="text-[#FDE68A] font-bangla text-sm">
                  {t.test.pendingKar}: {bijoyState.pendingPreKar}
                </div>
              )}
              {mode === 'unicode' && inputMethod === 'builtin' && phoneticBuffer && (
                <div className="text-[#FDE68A] font-mono text-xs">
                  {phoneticBuffer} → {transliteratePhoneticWord(phoneticBuffer)}
                </div>
              )}
            </div>

            <div
              className={[
                'select-none break-words whitespace-pre-wrap',
                mode === 'english'
                  ? 'font-stage-en text-[22px] leading-[1.75]'
                  : 'font-stage-bn text-[25px] leading-[1.9]',
              ].join(' ')}
            >
              {targetGraphemes.map((ch, idx) => {
                const isCurrent = idx === typedGraphemes.length;
                const typedCh = typedGraphemes[idx];
                const isTyped = idx < typedGraphemes.length;
                const isCorrect = isTyped && typedCh === ch;

                return (
                  <span
                    key={idx}
                    ref={isCurrent ? activeCharRef : undefined}
                    className={[
                      'relative inline',
                      !isTyped
                        ? 'text-[#64748B]'
                        : isCorrect
                          ? 'text-[#E2E8F0]'
                          : 'text-[#F43F5E] underline decoration-[#F43F5E] decoration-2 underline-offset-4 bg-[#F43F5E]/15 rounded-[2px]',
                    ].join(' ')}
                  >
                    {isCurrent && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-[1px] top-[0.12em] bottom-[0.12em] w-[2px] bg-[#F59E0B] caret-blink rounded-full"
                      />
                    )}
                    {ch}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Always-visible, always-enabled typing box pinned right beneath the passage */}
          <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-3 space-y-1.5">
            <label htmlFor="lipitype-main-input" className="block text-xs text-[#94A3B8] px-1">
              {uiLang === 'bn' ? 'এখানে টাইপ করুন' : 'Type here'}
            </label>
            <input
              id="lipitype-main-input"
              ref={inputRef}
              type="text"
              autoFocus
              value={inputDisplayValue}
              onChange={handleDirectChange}
              onKeyDown={handleKeyDown}
              onCompositionStart={() => { composingRef.current = true; }}
              onCompositionEnd={(e) => {
                composingRef.current = false;
                const rawVal = e.currentTarget.value;
                if (mode === 'english' || inputMethod === 'system') {
                  const val = normalizeBanglaForCompare(rawVal);
                  setTypedText(val);
                  if (val.length > 0) markStarted();
                  return;
                }
                if (hasBanglaChars(e.data || rawVal)) {
                  if (mode === 'bijoy52') {
                    const next = applyBijoyDirectChange(bijoyState, inputDisplayValue, rawVal);
                    setBijoyState(next);
                    if (next.text.length > 0) markStarted();
                  } else if (mode === 'unicode') {
                    const next = applyPhoneticDirectChange(phoneticCommitted, phoneticBuffer, inputDisplayValue, rawVal);
                    setPhoneticCommitted(next.committed);
                    setPhoneticBuffer(next.buffer);
                    if (next.committed.length > 0 || next.buffer.length > 0) markStarted();
                  }
                }
              }}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder={t.test.clickToFocus}
              aria-label="Typing input field"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className={[
                'w-full bg-[#0B0F17] border-2 border-[#2E3D58] focus:border-[#F59E0B] rounded-lg px-4 py-3 text-[#E2E8F0] placeholder:text-[#64748B] outline-none transition-colors',
                mode === 'english' ? 'font-stage-en text-lg' : 'font-stage-bn text-xl',
              ].join(' ')}
            />
          </div>
        </div>
      ) : result ? (
        /* Completion Summary Card */
        <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1F2A3E] pb-5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                <span>{MODE_LABELS[result.mode][uiLang]}</span>
                <span aria-hidden="true">·</span>
                <span>{DIFFICULTY_LABELS[result.difficulty][uiLang]}</span>
                <span aria-hidden="true">·</span>
                <span>{t.toolbar.minShort(result.durationSec / 60)}</span>
              </div>
              <h2 className="text-2xl font-semibold text-[#E2E8F0]">{t.result.title}</h2>
            </div>
            <div className="flex items-center gap-3">
              {isPersonalBest && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#10B981]">
                  <Trophy className="w-4 h-4" />
                  <span>{t.result.personalBest}</span>
                </div>
              )}
              {saveState === 'saving' && (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t.result.saving}
                </span>
              )}
              {saveState === 'saved' && (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#10B981]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t.result.saved}
                </span>
              )}
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="text-xs font-medium text-[#F59E0B] hover:underline whitespace-nowrap"
                >
                  {t.result.savePrompt}
                </button>
              )}
            </div>
          </div>

          {/* Primary Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div>
              <div className="text-xs text-[#94A3B8] mb-1">{t.result.netWpm}</div>
              <div className="text-4xl font-semibold font-mono tabular-nums text-[#F59E0B]">
                {uiLang === 'bn' ? toBnDigits(result.wpm) : result.wpm}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#94A3B8] mb-1">{t.result.rawWpm}</div>
              <div className="text-4xl font-semibold font-mono tabular-nums text-[#E2E8F0]">
                {uiLang === 'bn' ? toBnDigits(result.rawWpm) : result.rawWpm}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#94A3B8] mb-1">{t.result.accuracy}</div>
              <div className="text-4xl font-semibold font-mono tabular-nums text-[#10B981]">
                {uiLang === 'bn' ? `${toBnDigits(result.accuracy)}%` : `${result.accuracy}%`}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#94A3B8] mb-1">{t.result.characters}</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#CBD5E1] pt-1.5">
                {uiLang === 'bn'
                  ? `${toBnDigits(result.correctChars)} / ${toBnDigits(result.errorChars)}`
                  : `${result.correctChars} / ${result.errorChars}`}
              </div>
            </div>
          </div>

          {/* Speed Curve */}
          {sparkData.length > 1 && (
            <div className="pt-2">
              <div className="text-xs text-[#94A3B8] mb-2">{t.result.curveLabel}</div>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sparkData} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="amberWpmGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="idx" stroke="#475569" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#475569" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B0F17',
                        border: '1px solid #1F2A3E',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#E2E8F0',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="wpm"
                      stroke="#F59E0B"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#amberWpmGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Weak Keys */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#1F2A3E] pt-5">
            <div className="space-y-1">
              <div className="text-xs text-[#94A3B8]">{t.result.weakKeys}</div>
              {result.weakKeys.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {result.weakKeys.map((k, i) => (
                    <span
                      key={`${k}-${i}`}
                      className="px-2.5 py-1 rounded bg-[#0B0F17] border border-[#1F2A3E] font-bangla text-[#F43F5E]"
                    >
                      {k}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#10B981]">{t.result.noWeakKeys}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  resetTypingState(durationSec);
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-[#2E3D58] text-[#E2E8F0] hover:bg-[#172033] transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.result.repeatSame}
              </button>
              <button
                type="button"
                onClick={() => fetchFreshPassage(mode, difficulty, durationSec)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#F59E0B] text-[#0B0F17] hover:bg-[#FBBF24] transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t.result.nextFresh}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Quiet contextual helper line under stage */}
      {!finished && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] px-1">
          <span>{inputBannerText || t.test.heroHint}</span>
          <button
            type="button"
            onClick={() => {
              resetTypingState(durationSec);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
            className="inline-flex items-center gap-1.5 hover:text-[#E2E8F0] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.test.restart}
          </button>
        </div>
      )}

      {/* Optional On-Screen Keyboard Guide */}
      {showKeyboard && !finished && (
        <VirtualKeyboard
          mode={mode}
          uiLang={uiLang}
          nextChar={nextTargetChar}
          activePressedKey={activeKey}
        />
      )}
    </div>
  );
};
