import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  Briefcase,
  CheckCircle2,
  Ghost,
  Keyboard,
  Loader2,
  RefreshCw,
  RotateCcw,
  Share2,
  Trophy,
  XCircle,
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
import { pickInstantPassage } from '../lib/passageBank.ts';
import { EXAM_PRESETS, evaluateExamPass, getExamPreset, pickExamPassage } from '../lib/exam.ts';
import { playChime, playKeySound } from '../lib/sound.ts';
import { getThemeMeta } from '../lib/themes.ts';
import type { CertificatePayload } from './CertificateModal.tsx';
import type { ShareCardPayload } from '../lib/shareCard.ts';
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
  ExamPresetId,
  InputMethod,
  PassageData,
  SessionRecord,
  SoundProfile,
  TestResult,
  ThemeId,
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
  theme: ThemeId;
  soundProfile: SoundProfile;
  streakDays: number;
  isSignedIn: boolean;
  recipientName?: string;
  personalSessions: SessionRecord[];
  onRequestSignIn: () => void;
  onTestCompleted: (result: TestResult) => Promise<{ saved: boolean; isPersonalBest: boolean; xpEarned: number }>;
  onOpenCertificate?: (payload: CertificatePayload) => void;
  onOpenShareCard?: (payload: ShareCardPayload) => void;
  pendingDrillText?: string | null;
  onClearPendingDrill?: () => void;
}

export const TypingTestView: React.FC<TypingTestViewProps> = ({
  uiLang,
  onToggleLang,
  mode,
  onModeChange,
  inputMethod,
  onInputMethodChange,
  theme,
  soundProfile,
  streakDays,
  isSignedIn,
  recipientName = '',
  personalSessions,
  onRequestSignIn,
  onTestCompleted,
  onOpenCertificate,
  onOpenShareCard,
  pendingDrillText,
  onClearPendingDrill,
}) => {
  const t = copy(uiLang);
  const bn = uiLang === 'bn';
  const themeMeta = useMemo(() => getThemeMeta(theme), [theme]);

  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [durationSec, setDurationSec] = useState<DurationSec>(60);
  const [examPresetId, setExamPresetId] = useState<ExamPresetId>('none');
  const [strictNoBackspace, setStrictNoBackspace] = useState(false);
  const [ghostEnabled, setGhostEnabled] = useState(true);

  const [passage, setPassage] = useState<PassageData>(() =>
    pickInstantPassage(mode, 'medium', 60),
  );
  const [loadingPassage, setLoadingPassage] = useState(false);
  const [passageError, setPassageError] = useState<string | null>(null);
  const recentTopicsRef = useRef<string[]>([]);
  const recentHashesRef = useRef<string[]>([]);
  const prefetchQueueRef = useRef<Record<string, PassageData[]>>({});
  const prefetchInFlightRef = useRef<Record<string, boolean>>({});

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
  const [lastXpEarned, setLastXpEarned] = useState(0);
  const [showKeyboard, setShowKeyboard] = useState(mode === 'bijoy52');
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  const errorCountsRef = useRef<Record<string, number>>({});
  const wpmSeriesRef = useRef<number[]>([]);
  const rawSeriesRef = useRef<number[]>([]);
  const lastSampleSecRef = useRef<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeCharRef = useRef<HTMLSpanElement>(null);
  const composingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  // Best ghost session in current mode
  const ghostBest = useMemo(() => {
    const candidates = personalSessions.filter((s) => s.mode === mode && s.wpm > 0);
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.wpm - a.wpm);
    return candidates[0];
  }, [personalSessions, mode]);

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
    setLastXpEarned(0);
    errorCountsRef.current = {};
    wpmSeriesRef.current = [];
    rawSeriesRef.current = [];
    lastSampleSecRef.current = 0;
  }, []);

  // Consume targeted weak-key drill passed from Analytics
  useEffect(() => {
    if (!pendingDrillText) return;
    setExamPresetId('none');
    setPassage({
      title: bn ? 'দুর্বল কী অনুশীলন ড্রিল' : 'Targeted Weak-Key Drill',
      text: pendingDrillText,
      topicTag: 'weak-keys',
      wordCount: pendingDrillText.split(/\s+/).length,
      passageHash: `drill-${Date.now()}`,
      mode,
      difficulty,
      durationSec: 60,
    });
    setDurationSec(60);
    resetTypingState(60);
    onClearPendingDrill?.();
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [bn, difficulty, mode, onClearPendingDrill, pendingDrillText, resetTypingState]);

  const prefetchFreshPassage = useCallback(
    (targetMode: TypingMode, targetDiff: Difficulty, targetDur: DurationSec) => {
      if (targetDur > 300) return;
      const cacheKey = `${targetMode}|${targetDiff}|${targetDur}`;
      const existing = prefetchQueueRef.current[cacheKey] || [];
      if (existing.length >= 2 || prefetchInFlightRef.current[cacheKey]) return;

      prefetchInFlightRef.current[cacheKey] = true;
      postJson<PassageData>(
        '/api/passages/generate',
        {
          mode: targetMode,
          difficulty: targetDiff,
          durationSec: targetDur,
          recentTopics: recentTopicsRef.current,
        },
        { uiLang },
      )
        .then((response) => {
          if (!response.ok || !response.data) return;
          const data = response.data;
          if (recentHashesRef.current.includes(data.passageHash)) return;
          prefetchQueueRef.current[cacheKey] = [
            ...(prefetchQueueRef.current[cacheKey] || []),
            data,
          ].slice(0, 3);
          recentTopicsRef.current = [
            data.topicTag,
            ...recentTopicsRef.current.filter((x) => x !== data.topicTag),
          ].slice(0, 14);
        })
        .catch(() => {})
        .finally(() => {
          prefetchInFlightRef.current[cacheKey] = false;
        });
    },
    [uiLang],
  );

  const fetchFreshPassage = useCallback(
    (targetMode: TypingMode, targetDiff: Difficulty, targetDur: DurationSec, targetExam: ExamPresetId = examPresetId) => {
      abortRef.current?.abort();
      setLoadingPassage(false);
      setPassageError(null);

      if (targetExam !== 'none') {
        const examPassage = pickExamPassage(targetMode, targetDur);
        setPassage(examPassage);
        resetTypingState(targetDur);
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }

      const cacheKey = `${targetMode}|${targetDiff}|${targetDur}`;
      const queue = prefetchQueueRef.current[cacheKey];
      let nextPassage: PassageData;

      if (queue && queue.length > 0) {
        nextPassage = queue.shift()!;
        prefetchQueueRef.current[cacheKey] = queue;
      } else {
        nextPassage = pickInstantPassage(
          targetMode,
          targetDiff,
          targetDur,
          recentHashesRef.current,
        );
      }

      recentHashesRef.current = [
        nextPassage.passageHash,
        ...recentHashesRef.current.filter((h) => h !== nextPassage.passageHash),
      ].slice(0, 20);
      recentTopicsRef.current = [
        nextPassage.topicTag,
        ...recentTopicsRef.current.filter((x) => x !== nextPassage.topicTag),
      ].slice(0, 14);

      setPassage(nextPassage);
      resetTypingState(targetDur);
      requestAnimationFrame(() => inputRef.current?.focus());

      prefetchFreshPassage(targetMode, targetDiff, targetDur);
    },
    [examPresetId, prefetchFreshPassage, resetTypingState],
  );

  const lastConfigRef = useRef<string>('');
  useEffect(() => {
    const key = `${mode}|${difficulty}|${durationSec}|${examPresetId}`;
    if (lastConfigRef.current === key) return;
    lastConfigRef.current = key;
    if (mode === 'bijoy52') setShowKeyboard(true);
    fetchFreshPassage(mode, difficulty, durationSec, examPresetId);
  }, [mode, difficulty, durationSec, examPresetId, fetchFreshPassage]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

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

  // Ghost target pace comparison
  const ghostDelta = useMemo(() => {
    if (!ghostEnabled || !ghostBest || !startedAt) return null;
    const progressRatio = Math.min(1, elapsedSec / Math.max(1, durationSec));
    const series = ghostBest.wpmSeries || [];
    const targetWpm =
      series.length > 0
        ? series[Math.min(series.length - 1, Math.floor(progressRatio * series.length))]
        : ghostBest.wpm;
    return {
      ghostWpm: ghostBest.wpm,
      delta: liveMetrics.netWpm - targetWpm,
      targetPct: Math.min(100, Math.round(progressRatio * 100)),
    };
  }, [durationSec, elapsedSec, ghostBest, ghostEnabled, liveMetrics.netWpm, startedAt]);

  const finalizeTest = useCallback(
    async (finalTyped: string, finalElapsed: number) => {
      if (!passage || finished) return;
      setFinished(true);
      playChime(soundProfile, 'complete');

      const errMap = new Map<string, number>();
      const metrics = computeMetrics(passage.text, finalTyped, Math.max(1, finalElapsed), errMap);

      const mergedErrors: Record<string, number> = { ...errorCountsRef.current };
      errMap.forEach((count, key) => {
        mergedErrors[key] = (mergedErrors[key] || 0) + count;
      });

      const finalSeries = downsampleSeries(
        wpmSeriesRef.current.length > 0 ? [...wpmSeriesRef.current, metrics.netWpm] : [metrics.netWpm],
        40,
      );
      const finalRawSeries = downsampleSeries(
        rawSeriesRef.current.length > 0 ? [...rawSeriesRef.current, metrics.rawWpm] : [metrics.rawWpm],
        40,
      );

      const examCheck = evaluateExamPass(examPresetId, mode, metrics.netWpm, metrics.accuracy);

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
        rawWpmSeries: finalRawSeries,
        passageTitle: passage.title,
        passageHash: passage.passageHash,
        elapsedSec: Math.round(finalElapsed),
        examPreset: examPresetId,
        examPassed: examCheck ? examCheck.passed : undefined,
      };

      setResult(testResult);
      setSaveState('saving');
      try {
        const outcome = await onTestCompleted(testResult);
        setIsPersonalBest(outcome.isPersonalBest);
        setLastXpEarned(outcome.xpEarned);
        setSaveState(isSignedIn ? (outcome.saved ? 'saved' : 'error') : 'idle');
      } catch {
        setSaveState(isSignedIn ? 'error' : 'idle');
      }
    },
    [passage, finished, soundProfile, examPresetId, mode, inputMethod, difficulty, durationSec, isSignedIn, onTestCompleted],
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
        rawSeriesRef.current.push(m.rawWpm);
      }

      if (remaining === 0) {
        window.clearInterval(id);
        finalizeTest(effectiveTyped, durationSec);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [startedAt, finished, durationSec, passage, effectiveTyped, finalizeTest]);

  useEffect(() => {
    if (!passage || !startedAt || finished) return;
    if (typedGraphemes.length >= targetGraphemes.length && targetGraphemes.length > 0) {
      const elapsed = Math.max(1, (Date.now() - startedAt) / 1000);
      finalizeTest(effectiveTyped, elapsed);
    }
  }, [passage, startedAt, finished, typedGraphemes.length, targetGraphemes.length, effectiveTyped, finalizeTest]);

  useEffect(() => {
    activeCharRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [typedGraphemes.length]);

  const markStarted = () => {
    if (!startedAt && !finished && passage) {
      setStartedAt(Date.now());
    }
  };

  const trackMismatch = (nextTyped: string): boolean => {
    if (!passage) return false;
    const normTyped = splitGraphemes(nextTyped);
    const idx = normTyped.length - 1;
    if (idx >= 0 && idx < targetGraphemes.length) {
      const expected = targetGraphemes[idx];
      if (normTyped[idx] !== expected && expected.trim()) {
        errorCountsRef.current[expected] = (errorCountsRef.current[expected] || 0) + 1;
        return true;
      }
    }
    return false;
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

    // Optional strict no-backspace rule in Exam Mode
    if (e.key === 'Backspace' && examPresetId !== 'none' && strictNoBackspace) {
      e.preventDefault();
      playKeySound(soundProfile, 'error');
      return;
    }

    flashKey(e.key);

    if (e.key === 'Tab') {
      e.preventDefault();
      fetchFreshPassage(mode, difficulty, durationSec, examPresetId);
      return;
    }

    if (e.key.length === 1 && /[\u0980-\u09FF]/.test(e.key)) {
      playKeySound(soundProfile, 'normal');
      return;
    }

    if (mode === 'bijoy52' && inputMethod === 'builtin') {
      const normalizedKey = normalizeKeyForBijoy(e.key, e.shiftKey);
      const res = applyBijoyKey(bijoyState, normalizedKey, e.shiftKey);
      if (res.handled) {
        e.preventDefault();
        markStarted();
        setBijoyState(res.state);
        if (normalizedKey === 'Backspace') {
          playKeySound(soundProfile, 'backspace');
        } else {
          const isErr = trackMismatch(res.state.text);
          playKeySound(soundProfile, isErr ? 'error' : e.key === ' ' ? 'space' : 'normal');
        }
      }
      return;
    }

    if (mode === 'unicode' && inputMethod === 'builtin') {
      if (e.key === 'Backspace') {
        e.preventDefault();
        playKeySound(soundProfile, 'backspace');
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
        const isErr = trackMismatch(nextCommitted);
        playKeySound(soundProfile, isErr ? 'error' : 'space');
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        markStarted();
        if (/^[a-zA-Z0-9.`^:]$/.test(e.key)) {
          const nextBuf = phoneticBuffer + e.key;
          setPhoneticBuffer(nextBuf);
          const isErr = trackMismatch(phoneticCommitted + transliteratePhoneticWord(nextBuf));
          playKeySound(soundProfile, isErr ? 'error' : 'normal');
        } else {
          const converted = transliteratePhoneticWord(phoneticBuffer);
          const nextCommitted = phoneticCommitted + converted + e.key;
          setPhoneticCommitted(nextCommitted);
          setPhoneticBuffer('');
          const isErr = trackMismatch(nextCommitted);
          playKeySound(soundProfile, isErr ? 'error' : 'normal');
        }
      }
      return;
    }

    if (e.key === 'Backspace') playKeySound(soundProfile, 'backspace');
    else if (e.key === ' ') playKeySound(soundProfile, 'space');
    else if (e.key.length === 1) playKeySound(soundProfile, 'normal');
  };

  const handleDirectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (finished) return;
    if (composingRef.current) {
      setTypedText(e.target.value);
      return;
    }

    const rawVal = e.target.value;
    if (examPresetId !== 'none' && strictNoBackspace && rawVal.length < inputDisplayValue.length) {
      return;
    }

    if (mode === 'bijoy52' && inputMethod === 'builtin') {
      const next = applyBijoyDirectChange(bijoyState, inputDisplayValue, rawVal);
      if (next.text !== bijoyState.text || next.pendingPreKar !== bijoyState.pendingPreKar) {
        markStarted();
        setBijoyState(next);
        if (next.text.length > bijoyState.text.length) trackMismatch(next.text);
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
        if (nextEffective.length > effectiveTyped.length) trackMismatch(nextEffective);
      }
      return;
    }

    const val = normalizeBanglaForCompare(rawVal);
    if (!startedAt && val.length > 0) markStarted();
    if (val.length > typedText.length) trackMismatch(val);
    setTypedText(val);
  };

  const handleSelectExamPreset = (nextId: ExamPresetId) => {
    setExamPresetId(nextId);
    if (nextId !== 'none') {
      const preset = getExamPreset(nextId);
      if (preset) {
        setDurationSec(preset.durationSec);
        setDifficulty('medium');
      }
    } else {
      setDurationSec(60);
      setStrictNoBackspace(false);
    }
  };

  const launchWeakKeyDrill = (keys: string[]) => {
    if (keys.length === 0) return;
    const repeated = keys.flatMap((k) => [k, k, k]).join(' ');
    setExamPresetId('none');
    setPassage({
      title: bn ? 'দুর্বল কী অনুশীলন' : 'Weak-Key Drill',
      text: `${repeated} ${keys.join(' ')} ${repeated}`,
      topicTag: 'weak-keys',
      wordCount: keys.length * 7,
      passageHash: `wk-${Date.now()}`,
      mode,
      difficulty,
      durationSec: 60,
    });
    setDurationSec(60);
    resetTypingState(60);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const nextTargetChar = targetGraphemes[typedGraphemes.length] ?? '';
  const activeExam = getExamPreset(examPresetId);
  const examVerdict = result && result.examPreset && result.examPreset !== 'none'
    ? evaluateExamPass(result.examPreset, result.mode, result.wpm, result.accuracy)
    : null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    const str = `${m}:${s < 10 ? '0' : ''}${s}`;
    return bn ? toBnDigits(str) : str;
  };

  const sparkData = useMemo(() => {
    if (!result) return [];
    const raw = result.rawWpmSeries || [];
    return result.wpmSeries.map((val, i) => ({
      idx: i + 1,
      wpm: val,
      raw: raw[i] ?? val,
    }));
  }, [result]);

  const inputBannerText =
    activeExam
      ? bn
        ? `${activeExam.labelBn} · ${activeExam.descBn}`
        : `${activeExam.labelEn} · ${activeExam.descEn}`
      : mode === 'bijoy52'
        ? inputMethod === 'builtin'
          ? t.test.inputHintBijoyBuiltin
          : t.test.inputHintSystem
        : mode === 'unicode'
          ? inputMethod === 'builtin'
            ? t.test.inputHintUnicodeBuiltin
            : t.test.inputHintSystem
          : '';

  const typedProgressPct = targetGraphemes.length > 0
    ? Math.min(100, Math.round((typedGraphemes.length / targetGraphemes.length) * 100))
    : 0;

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Compact Workspace Toolbar */}
      <div className="bg-surface border border-hairline rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Typing Mode */}
          <div className="flex items-center gap-1 bg-canvas p-1 rounded-lg border border-hairline">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onModeChange(m)}
                className={[
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                  mode === m ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {MODE_LABELS[m][uiLang]}
              </button>
            ))}
          </div>

          {/* Difficulty (hidden when exam preset active) */}
          {examPresetId === 'none' && (
            <div className="flex items-center gap-1 bg-canvas p-1 rounded-lg border border-hairline">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  title={bn ? DIFFICULTY_LABELS[d].descBn : DIFFICULTY_LABELS[d].descEn}
                  className={[
                    'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                    difficulty === d ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
                  ].join(' ')}
                >
                  {DIFFICULTY_LABELS[d][uiLang]}
                </button>
              ))}
            </div>
          )}

          {/* Duration */}
          <div className="flex items-center gap-1 bg-canvas p-1 rounded-lg border border-hairline">
            {(examPresetId !== 'none' ? ([300, 600] as DurationSec[]) : DURATIONS).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setDurationSec(sec)}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium rounded-md tabular-nums transition-colors whitespace-nowrap shrink-0',
                  durationSec === sec ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {t.toolbar.minShort(sec / 60)}
              </button>
            ))}
          </div>

          {/* Govt Job Exam Selector */}
          <label className="inline-flex items-center gap-1.5 bg-canvas border border-hairline rounded-lg px-2.5 py-1.5 text-xs text-ink-muted">
            <Briefcase className={`w-3.5 h-3.5 shrink-0 ${examPresetId !== 'none' ? 'text-accent' : 'text-ink-dim'}`} />
            <select
              value={examPresetId}
              onChange={(e) => handleSelectExamPreset(e.target.value as ExamPresetId)}
              aria-label={bn ? 'চাকরি পরীক্ষা মোড' : 'Job Exam Mode'}
              className="bg-transparent text-xs font-medium text-ink outline-none cursor-pointer"
            >
              <option value="none" className="bg-surface text-ink">
                {bn ? 'সাধারণ টেস্ট' : 'Standard'}
              </option>
              {EXAM_PRESETS.map((p) => (
                <option key={p.id} value={p.id} className="bg-surface text-ink">
                  {bn ? p.labelBn : p.labelEn}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Utility right cluster: Input Method + Bilingual */}
        <div className="flex items-center gap-2 shrink-0">
          {mode !== 'english' && (
            <div className="flex items-center gap-1 bg-canvas p-1 rounded-lg border border-hairline">
              <button
                type="button"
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

          <div className="flex items-center gap-1 bg-canvas p-1 rounded-lg border border-hairline">
            <button
              type="button"
              onClick={() => onToggleLang('bn')}
              className={[
                'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                uiLang === 'bn' ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              বাং
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={[
                'px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                uiLang === 'en' ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Live Metrics Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 px-1">
        <div className="flex flex-wrap items-end gap-7">
          <div>
            <div className="text-xs text-ink-muted mb-0.5">{t.test.liveTime}</div>
            <div className="text-3xl font-semibold font-mono tabular-nums text-accent leading-none">
              {formatTimer(timeLeft)}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-muted mb-0.5">{t.test.liveWpm}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-ink leading-none">
              {bn ? toBnDigits(liveMetrics.netWpm) : liveMetrics.netWpm}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-muted mb-0.5">{t.test.liveRaw}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-ink-muted leading-none">
              {bn ? toBnDigits(liveMetrics.rawWpm) : liveMetrics.rawWpm}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-muted mb-0.5">{t.test.liveAcc}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-success leading-none">
              {bn ? `${toBnDigits(liveMetrics.accuracy)}%` : `${liveMetrics.accuracy}%`}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-muted mb-0.5">{t.test.liveErr}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-danger leading-none">
              {bn ? toBnDigits(liveMetrics.errorChars) : liveMetrics.errorChars}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {examPresetId !== 'none' && !finished && (
            <button
              type="button"
              onClick={() => setStrictNoBackspace((s) => !s)}
              className={[
                'px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0',
                strictNoBackspace
                  ? 'bg-danger/15 border-danger/50 text-danger'
                  : 'bg-surface border-hairline text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              {bn ? 'ব্যাকস্পেস বন্ধ' : 'No Backspace'}
            </button>
          )}

          {ghostBest && (
            <button
              type="button"
              onClick={() => setGhostEnabled((g) => !g)}
              title={bn ? 'সর্বোচ্চ স্কোরের সাথে রেস' : 'Race your personal best'}
              className={[
                'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0',
                ghostEnabled
                  ? 'bg-surface-active border-hairline-strong text-accent-soft'
                  : 'bg-surface border-hairline text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              <Ghost className="w-3.5 h-3.5" />
              {bn ? `ঘোস্ট (${toBnDigits(ghostBest.wpm)})` : `Ghost (${ghostBest.wpm})`}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowKeyboard((s) => !s)}
            className={[
              'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0',
              showKeyboard
                ? 'bg-surface-active border-hairline-strong text-accent-soft'
                : 'bg-surface border-hairline text-ink-muted hover:text-ink',
            ].join(' ')}
          >
            <Keyboard className="w-3.5 h-3.5" />
            {t.test.toggleKb}
          </button>

          <button
            type="button"
            onClick={() => fetchFreshPassage(mode, difficulty, durationSec, examPresetId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-accent text-accent-ink hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t.toolbar.newPassage}
          </button>
        </div>
      </div>

      {/* Subtle Ghost Pace Track */}
      {!finished && ghostEnabled && ghostBest && (
        <div className="bg-surface border border-hairline rounded-lg px-4 py-2 flex items-center gap-3 text-xs">
          <Ghost className="w-3.5 h-3.5 text-accent shrink-0" />
          <div className="relative flex-1 h-2 bg-canvas rounded-full overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-accent transition-transform duration-200 origin-left"
              style={{ width: `${typedProgressPct}%` }}
            />
            {ghostDelta && (
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 w-1 bg-success transition-all duration-200"
                style={{ left: `${ghostDelta.targetPct}%` }}
              />
            )}
          </div>
          <span className="font-mono tabular-nums whitespace-nowrap text-ink-muted">
            {ghostDelta ? (
              <span className={ghostDelta.delta >= 0 ? 'text-success font-semibold' : 'text-danger font-semibold'}>
                {ghostDelta.delta >= 0 ? `+${bn ? toBnDigits(ghostDelta.delta) : ghostDelta.delta}` : bn ? toBnDigits(ghostDelta.delta) : ghostDelta.delta} WPM
              </span>
            ) : (
              bn ? `লক্ষ্য: ${toBnDigits(ghostBest.wpm)} WPM` : `PB Target: ${ghostBest.wpm} WPM`
            )}
          </span>
        </div>
      )}

      {/* Main Typing Stage */}
      {!finished ? (
        <div className="space-y-3">
          {passageError && (
            <div className="bg-surface border border-danger/40 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-danger-soft">
                <AlertCircle className="w-4 h-4 text-danger shrink-0" />
                <span>{t.test.passageError} {passageError}</span>
              </div>
              <button
                type="button"
                onClick={() => fetchFreshPassage(mode, difficulty, durationSec, examPresetId)}
                className="inline-flex items-center gap-1.5 text-accent font-semibold hover:underline whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.test.retry}
              </button>
            </div>
          )}

          <div
            onClick={() => inputRef.current?.focus()}
            className={[
              'bg-surface border rounded-xl p-6 sm:p-8 min-h-[190px] max-h-[270px] overflow-y-auto cursor-text transition-colors',
              isFocused ? 'border-accent/60' : 'border-hairline',
            ].join(' ')}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-hairline text-xs text-ink-muted">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-medium text-ink truncate">{passage.title}</span>
                <span aria-hidden="true">·</span>
                <span>{activeExam ? (bn ? activeExam.labelBn : activeExam.labelEn) : DIFFICULTY_LABELS[difficulty][uiLang]}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {bn ? `${toBnDigits(passage.wordCount)} শব্দ` : `${passage.wordCount} words`}
                </span>
                {loadingPassage && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5 text-accent-soft">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      {t.test.loadingPassage}
                    </span>
                  </>
                )}
              </div>
              {mode === 'bijoy52' && inputMethod === 'builtin' && bijoyState.pendingPreKar && (
                <div className="text-accent-soft font-bangla text-sm">
                  {t.test.pendingKar}: {bijoyState.pendingPreKar}
                </div>
              )}
              {mode === 'unicode' && inputMethod === 'builtin' && phoneticBuffer && (
                <div className="text-accent-soft font-mono text-xs">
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
                        ? 'text-ink-dim'
                        : isCorrect
                          ? 'text-ink'
                          : 'text-danger underline decoration-danger decoration-2 underline-offset-4 bg-danger/15 rounded-[2px]',
                    ].join(' ')}
                  >
                    {isCurrent && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-[1px] top-[0.12em] bottom-[0.12em] w-[2px] bg-accent caret-blink rounded-full"
                      />
                    )}
                    {ch}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="bg-surface border border-hairline rounded-xl p-3 space-y-1.5">
            <label htmlFor="lipitype-main-input" className="block text-xs text-ink-muted px-1">
              {bn ? 'এখানে টাইপ করুন' : 'Type here'}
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
                'w-full bg-canvas border-2 border-hairline-strong focus:border-accent rounded-lg px-4 py-3 text-ink placeholder:text-ink-dim outline-none transition-colors',
                mode === 'english' ? 'font-stage-en text-lg' : 'font-stage-bn text-xl',
              ].join(' ')}
            />
          </div>
        </div>
      ) : result ? (
        /* Completion Summary Card */
        <div className="bg-surface border border-hairline rounded-xl p-6 sm:p-8 space-y-6 animate-pop-in">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <span>{MODE_LABELS[result.mode][uiLang]}</span>
                <span aria-hidden="true">·</span>
                <span>{DIFFICULTY_LABELS[result.difficulty][uiLang]}</span>
                <span aria-hidden="true">·</span>
                <span>{t.toolbar.minShort(result.durationSec / 60)}</span>
                {lastXpEarned > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-accent font-mono font-semibold">
                      +{bn ? toBnDigits(lastXpEarned) : lastXpEarned} XP
                    </span>
                  </>
                )}
              </div>
              <h2 className="text-2xl font-semibold text-ink">{t.result.title}</h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isPersonalBest && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                  <Trophy className="w-4 h-4" />
                  <span>{t.result.personalBest}</span>
                </div>
              )}
              {saveState === 'saving' && (
                <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t.result.saving}
                </span>
              )}
              {saveState === 'saved' && (
                <span className="inline-flex items-center gap-1.5 text-xs text-success">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t.result.saved}
                </span>
              )}
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="text-xs font-medium text-accent hover:underline whitespace-nowrap"
                >
                  {t.result.savePrompt}
                </button>
              )}
            </div>
          </div>

          {/* Exam Pass / Fail Benchmark Verdict */}
          {examVerdict && activeExam && (
            <div
              className={[
                'rounded-xl border px-4 py-3.5 flex flex-wrap items-center justify-between gap-3',
                examVerdict.passed
                  ? 'bg-success/10 border-success/40'
                  : 'bg-danger/10 border-danger/40',
              ].join(' ')}
            >
              <div className="flex items-center gap-2.5">
                {examVerdict.passed ? (
                  <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-danger shrink-0" />
                )}
                <div>
                  <div className={`text-sm font-semibold ${examVerdict.passed ? 'text-success' : 'text-danger'}`}>
                    {examVerdict.passed
                      ? bn ? `${activeExam.labelBn} — উত্তীর্ণ (PASSED)` : `${activeExam.labelEn} — PASSED`
                      : bn ? `${activeExam.labelBn} — আরও অনুশীলন প্রয়োজন` : `${activeExam.labelEn} — Needs More Practice`}
                  </div>
                  <div className="text-xs text-ink-muted">
                    {bn
                      ? `প্রয়োজনীয় মানদণ্ড: ${toBnDigits(examVerdict.requiredWpm)} WPM ও ${toBnDigits(examVerdict.requiredAccuracy)}% সঠিকতা`
                      : `Benchmark: ${examVerdict.requiredWpm} WPM & ${examVerdict.requiredAccuracy}% accuracy`}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Primary Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div>
              <div className="text-xs text-ink-muted mb-1">{t.result.netWpm}</div>
              <div className="text-4xl font-semibold font-mono tabular-nums text-accent">
                {bn ? toBnDigits(result.wpm) : result.wpm}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted mb-1">{t.result.rawWpm}</div>
              <div className="text-4xl font-semibold font-mono tabular-nums text-ink">
                {bn ? toBnDigits(result.rawWpm) : result.rawWpm}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted mb-1">{t.result.accuracy}</div>
              <div className="text-4xl font-semibold font-mono tabular-nums text-success">
                {bn ? `${toBnDigits(result.accuracy)}%` : `${result.accuracy}%`}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted mb-1">{t.result.characters}</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-ink pt-1.5">
                {bn
                  ? `${toBnDigits(result.correctChars)} / ${toBnDigits(result.errorChars)}`
                  : `${result.correctChars} / ${result.errorChars}`}
              </div>
            </div>
          </div>

          {/* Net vs Raw Speed Chart */}
          {sparkData.length > 1 && (
            <div className="pt-2">
              <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
                <span>{t.result.curveLabel}</span>
                <span className="inline-flex items-center gap-3">
                  <span className="text-accent font-medium">{bn ? 'নিট WPM' : 'Net WPM'}</span>
                  <span className="text-ink-muted">{bn ? 'র WPM' : 'Raw WPM'}</span>
                </span>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sparkData} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}>
                    <defs>
                      <linearGradient id="accentWpmGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={themeMeta.accent} stopOpacity={0.32} />
                        <stop offset="95%" stopColor={themeMeta.accent} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="idx" stroke={themeMeta.inkMuted} fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke={themeMeta.inkMuted} fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: themeMeta.surface,
                        border: `1px solid ${themeMeta.hairline}`,
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: themeMeta.ink,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="raw"
                      name={bn ? 'র WPM' : 'Raw WPM'}
                      stroke={themeMeta.inkMuted}
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      fill="none"
                    />
                    <Area
                      type="monotone"
                      dataKey="wpm"
                      name={bn ? 'নিট WPM' : 'Net WPM'}
                      stroke={themeMeta.accent}
                      strokeWidth={2.2}
                      fillOpacity={1}
                      fill="url(#accentWpmGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Weak Keys + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-5">
            <div className="space-y-2">
              <div className="text-xs text-ink-muted">{t.result.weakKeys}</div>
              {result.weakKeys.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {result.weakKeys.map((k, i) => (
                    <span
                      key={`${k}-${i}`}
                      className="px-2.5 py-1 rounded bg-canvas border border-hairline font-bangla text-danger"
                    >
                      {k}
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => launchWeakKeyDrill(result.weakKeys)}
                    className="text-xs font-semibold text-accent hover:underline ml-1 whitespace-nowrap"
                  >
                    {bn ? 'এগুলো ড্রিল করুন' : 'Practice Weak Keys'}
                  </button>
                </div>
              ) : (
                <p className="text-sm text-success">{t.result.noWeakKeys}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {onOpenShareCard && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenShareCard({
                      recipientName,
                      mode: result.mode,
                      difficulty: result.difficulty,
                      durationSec: result.durationSec,
                      wpm: result.wpm,
                      rawWpm: result.rawWpm,
                      accuracy: result.accuracy,
                      streakDays,
                      examPassed: Boolean(examVerdict?.passed),
                      themeId: theme,
                      uiLang,
                      dateMs: Date.now(),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-hairline-strong text-ink hover:bg-surface-raised transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {bn ? 'শেয়ার কার্ড' : 'Share Card'}
                </button>
              )}
              {onOpenCertificate && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenCertificate({
                      recipientName,
                      mode: result.mode,
                      difficulty: result.difficulty,
                      durationSec: result.durationSec,
                      wpm: result.wpm,
                      rawWpm: result.rawWpm,
                      accuracy: result.accuracy,
                      correctChars: result.correctChars,
                      errorChars: result.errorChars,
                      issuedAtMs: Date.now(),
                      isExamPass: Boolean(examVerdict?.passed),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border accent-tint-border text-accent-soft hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <Award className="w-3.5 h-3.5" />
                  {t.result.viewCertificate}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  resetTypingState(durationSec);
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-hairline-strong text-ink hover:bg-surface-raised transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.result.repeatSame}
              </button>
              <button
                type="button"
                onClick={() => fetchFreshPassage(mode, difficulty, durationSec, examPresetId)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-accent text-accent-ink hover:bg-accent-hover transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t.result.nextFresh}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Quiet helper line */}
      {!finished && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted px-1">
          <span>{inputBannerText || t.test.heroHint}</span>
          <button
            type="button"
            onClick={() => {
              resetTypingState(durationSec);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
            className="inline-flex items-center gap-1.5 hover:text-ink transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.test.restart}
          </button>
        </div>
      )}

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
