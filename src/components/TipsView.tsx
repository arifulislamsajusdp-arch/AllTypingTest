import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, X } from 'lucide-react';
import {
  applyBijoyKey,
  createInitialBijoyState,
  normalizeBanglaForCompare,
  type BijoyState,
} from '../lib/bijoyMapper.ts';
import { transliteratePhoneticWord } from '../lib/phoneticMapper.ts';
import { postJson } from '../lib/api.ts';
import { copy, MODE_LABELS, toBnDigits } from '../lib/i18n.ts';
import { splitGraphemes } from '../lib/scoring.ts';
import type { SessionRecord, TipItem, TypingMode, UiLang } from '../types.ts';

const MODES: TypingMode[] = ['english', 'bijoy52', 'unicode'];

const STARTER_TIPS: Record<TypingMode, Record<UiLang, TipItem[]>> = {
  english: {
    bn: [
      {
        id: 'starter-en-bn-1',
        title: 'হোম রো-তে আঙুল ফিরিয়ে আনুন',
        category: 'ভঙ্গিমা',
        advice: 'প্রতিটি কী চাপার পর আঙুলগুলো ASDF ও JKL; সারিতে ফিরিয়ে আনুন। এতে কিবোর্ডের দিকে না তাকিয়েই পরের অক্ষরে যাওয়া সহজ হয়।',
        drillText: 'asdf jkl; sad dad fall ask',
        targetMetric: '৯৮% সঠিকতা',
      },
      {
        id: 'starter-en-bn-2',
        title: 'গতির আগে ছন্দ ও নির্ভুলতা',
        category: 'ছন্দ',
        advice: 'হঠাৎ খুব দ্রুত না লিখে সমান তালে টাইপ করুন। কম ভুল হলে ব্যাকস্পেস কম চাপতে হয় এবং নিট WPM দ্রুত বাড়ে।',
        drillText: 'steady hands build lasting speed today',
        targetMetric: '+৫ WPM',
      },
      {
        id: 'starter-en-bn-3',
        title: 'বিপরীত হাতের Shift ব্যবহার করুন',
        category: 'Shift',
        advice: 'বড় হাতের অক্ষর বাম হাতের হলে ডান হাতের কনিষ্ঠ আঙুলে Shift ধরুন। এতে হাতের চাপ কমে এবং ছন্দ ভাঙে না।',
        drillText: 'Dhaka London Tokyo Paris New York',
        targetMetric: 'সমান গতি',
      },
      {
        id: 'starter-en-bn-4',
        title: 'সংখ্যা ও চিহ্নের আলাদা অনুশীলন',
        category: 'সংখ্যা',
        advice: 'উপরের সারির সংখ্যা ও বিরামচিহ্ন প্রতিদিন ২ মিনিট অনুশীলন করুন। কঠিন টেস্টে এতে সবচেয়ে বেশি সময় বাঁচে।',
        drillText: 'Order #42: 98.5% ready at 10:30!',
        targetMetric: '৯৫% সঠিকতা',
      },
    ],
    en: [
      {
        id: 'starter-en-en-1',
        title: 'Anchor Back to the Home Row',
        category: 'Posture',
        advice: 'Return your fingertips lightly to ASDF and JKL; after every reach. Consistent anchoring eliminates blind searching and boosts flow.',
        drillText: 'asdf jkl; sad dad fall ask',
        targetMetric: '98% Accuracy',
      },
      {
        id: 'starter-en-en-2',
        title: 'Prioritize Even Rhythm Over Bursts',
        category: 'Rhythm',
        advice: 'Avoid sprinting easy words and stalling on hard ones. A steady pace reduces backspaces and raises net WPM immediately.',
        drillText: 'steady hands build lasting speed today',
        targetMetric: '+5 WPM',
      },
      {
        id: 'starter-en-en-3',
        title: 'Use Opposite-Hand Shift',
        category: 'Shift',
        advice: 'Hold Shift with the opposite pinky when typing capital letters or symbols. It keeps both wrists neutral during fast prose.',
        drillText: 'Dhaka London Tokyo Paris New York',
        targetMetric: 'Clean Flow',
      },
      {
        id: 'starter-en-en-4',
        title: 'Drill Numbers and Punctuation',
        category: 'Numbers',
        advice: 'Dedicate two short minutes daily to top-row digits and symbols. Those keys account for the biggest drops on hard tests.',
        drillText: 'Order #42: 98.5% ready at 10:30!',
        targetMetric: '95% Accuracy',
      },
    ],
  },
  bijoy52: {
    bn: [
      {
        id: 'starter-bj-bn-1',
        title: 'হসন্ত (g) যুক্তবর্ণে থামবেন না',
        category: 'যুক্তবর্ণ',
        advice: 'যুক্তবর্ণ লিখতে প্রথম অক্ষরের পর g চেপে দ্রুত পরের অক্ষর দিন। একটানা ছন্দে অনুশীলন করলে জটিল শব্দ সহজ হয়ে যায়।',
        drillText: 'বিজ্ঞান শিক্ষা প্রযুক্তি দক্ষতা ও স্বাধীনতা',
        targetMetric: '+৪ WPM',
      },
      {
        id: 'starter-bj-bn-2',
        title: 'আগে বসা কার-চিহ্নে অভ্যস্ত হোন',
        category: 'কার-চিহ্ন',
        advice: 'বিজয় ৫২ লেআউটে ই-কার (d), এ-কার (c) ও ঐ-কার (Shift+C) ব্যঞ্জনবর্ণের আগে চাপতে হয়। নিয়মিত চর্চায় এটি স্বয়ংক্রিয় হয়ে যাবে।',
        drillText: 'আমি প্রতিদিন নিয়মিত বাংলা লেখা শিখি',
        targetMetric: '৯৬% সঠিকতা',
      },
      {
        id: 'starter-bj-bn-3',
        title: 'লিঙ্ক (g) দিয়ে স্বরবর্ণ অনুশীলন',
        category: 'স্বরবর্ণ',
        advice: 'g+f = আ, g+d = ই, g+s = উ এবং g+c = এ। একই ছন্দে জোড়া কী চাপলে বানান ভুল অনেক কমে।',
        drillText: 'আমাদের আকাশ আজ অনেক সুন্দর',
        targetMetric: 'কম ভুল',
      },
      {
        id: 'starter-bj-bn-4',
        title: 'Shift লেয়ারের ব্যঞ্জনবর্ণ চর্চা',
        category: 'Shift',
        advice: 'খ (Shift+J), ঘ (Shift+O), ধ (Shift+L) ও শ (Shift+M) আলাদাভাবে চর্চা করুন। বিপরীত হাতে Shift ধরলে গতি বাড়বে।',
        drillText: 'সকালের খবর শুনে মন খুশি হলো',
        targetMetric: '৯৫% সঠিকতা',
      },
    ],
    en: [
      {
        id: 'starter-bj-en-1',
        title: 'Flow Through g-Hasanta Conjuncts',
        category: 'Conjuncts',
        advice: 'Link consonants smoothly with g without pausing between strokes. Muscle memory turns complex Bangla words into single motions.',
        drillText: 'বিজ্ঞান শিক্ষা প্রযুক্তি দক্ষতা ও স্বাধীনতা',
        targetMetric: '+4 WPM',
      },
      {
        id: 'starter-bj-en-2',
        title: 'Master Pre-Base Vowel Signs',
        category: 'Kar Signs',
        advice: 'In Bijoy 52, press i-kar (d), e-kar (c), and oi-kar (Shift+C) before the consonant. Practice short words until timing feels automatic.',
        drillText: 'আমি প্রতিদিন নিয়মিত বাংলা লেখা শিখি',
        targetMetric: '96% Accuracy',
      },
      {
        id: 'starter-bj-en-3',
        title: 'Drill Link-Key Vowels Together',
        category: 'Vowels',
        advice: 'Memorize g+f (আ), g+d (ই), g+s (উ), and g+c (এ) as quick two-key chords to avoid hesitation at word starts.',
        drillText: 'আমাদের আকাশ আজ অনেক সুন্দর',
        targetMetric: 'Fewer Errors',
      },
      {
        id: 'starter-bj-en-4',
        title: 'Practice Shifted Consonants',
        category: 'Shift',
        advice: 'Drill high-frequency shifted keys like খ (J), ঘ (O), ধ (L), and শ (M) using opposite-hand Shift for smoother cadence.',
        drillText: 'সকালের খবর শুনে মন খুশি হলো',
        targetMetric: '95% Accuracy',
      },
    ],
  },
  unicode: {
    bn: [
      {
        id: 'starter-uc-bn-1',
        title: 'একই বানানের ছন্দ ধরে রাখুন',
        category: 'ছন্দ',
        advice: 'ফোনেটিক ইউনিকোডে প্রতিটি শব্দের শেষে স্পেস দিয়ে পরের শব্দ শুরু করুন। মাঝপথে সংশোধন কমালে গতি দ্রুত বাড়ে।',
        drillText: 'বাংলা ভাষায় দ্রুত ও শুদ্ধভাবে লিখি',
        targetMetric: '+৫ WPM',
      },
      {
        id: 'starter-uc-bn-2',
        title: 'সাধারণ যুক্তবর্ণের শর্টকাট জানুন',
        category: 'যুক্তবর্ণ',
        advice: 'প্রায়ই ব্যবহৃত শব্দ যেমন শিক্ষা, বিজ্ঞান, বাংলাদেশ বারবার লিখে অভ্যস্ত হোন। এতে ভাবনার সময় কমে যায়।',
        drillText: 'শিক্ষা বিজ্ঞান ও দক্ষতা উন্নয়নের চর্চা',
        targetMetric: '৯৭% সঠিকতা',
      },
      {
        id: 'starter-uc-bn-3',
        title: 'বিরামচিহ্নের পর একটানা এগিয়ে যান',
        category: 'নির্ভুলতা',
        advice: 'দাঁড়ি ও কমার পর থেমে না থেকে পরের শব্দের প্রথম অক্ষর আগেই দেখে নিন। চোখে এগিয়ে পড়লে টাইপিং মসৃণ হয়।',
        drillText: 'সময়ানুবর্তিতা, ধৈর্য ও অনুশীলনই সাফল্যের চাবিকাঠি।',
        targetMetric: 'মসৃণ গতি',
      },
      {
        id: 'starter-uc-bn-4',
        title: 'বাংলা সংখ্যা ও তারিখের চর্চা',
        category: 'সংখ্যা',
        advice: 'সাল, সময় ও শতাংশ বাংলায় লেখার অভ্যাস করুন। দাপ্তরিক ও কঠিন পরীক্ষায় এতে ভালো সুবিধা পাওয়া যায়।',
        drillText: 'প্রতিবেদন ২০২৬: ৯৮% কাজ সকাল ১০টায় শেষ।',
        targetMetric: '৯৫% সঠিকতা',
      },
    ],
    en: [
      {
        id: 'starter-uc-en-1',
        title: 'Commit Words Cleanly on Space',
        category: 'Rhythm',
        advice: 'Type each phonetic word steadily and commit with Space without second-guessing mid-word. Clean commits sharply reduce stalls.',
        drillText: 'বাংলা ভাষায় দ্রুত ও শুদ্ধভাবে লিখি',
        targetMetric: '+5 WPM',
      },
      {
        id: 'starter-uc-en-2',
        title: 'Automate Frequent Conjunct Words',
        category: 'Conjuncts',
        advice: 'Repeat core analytical words so tricky spellings become instant reflexes rather than conscious decisions.',
        drillText: 'শিক্ষা বিজ্ঞান ও দক্ষতা উন্নয়নের চর্চা',
        targetMetric: '97% Accuracy',
      },
      {
        id: 'starter-uc-en-3',
        title: 'Read One Word Ahead',
        category: 'Accuracy',
        advice: 'Scan past commas and dari while finishing the current word. Look-ahead reading removes pauses at sentence boundaries.',
        drillText: 'সময়ানুবর্তিতা, ধৈর্য ও অনুশীলনই সাফল্যের চাবিকাঠি।',
        targetMetric: 'Smooth Flow',
      },
      {
        id: 'starter-uc-en-4',
        title: 'Include Bangla Digits Daily',
        category: 'Numbers',
        advice: 'Weave dates, times, and percentages into short drills so top-row numbers never slow down your hard tests.',
        drillText: 'প্রতিবেদন ২০২৬: ৯৮% কাজ সকাল ১০টায় শেষ।',
        targetMetric: '95% Accuracy',
      },
    ],
  },
};

interface TipsViewProps {
  uiLang: UiLang;
  mode: TypingMode;
  onModeChange: (mode: TypingMode) => void;
  personalSessions: SessionRecord[];
}

export const TipsView: React.FC<TipsViewProps> = ({
  uiLang,
  mode,
  onModeChange,
  personalSessions,
}) => {
  const t = copy(uiLang);
  const [tips, setTips] = useState<TipItem[]>(() => STARTER_TIPS[mode][uiLang]);
  const [isStarter, setIsStarter] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const recentTitlesRef = useRef<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  // Inline quick drill state
  const [activeDrill, setActiveDrill] = useState<TipItem | null>(null);
  const [drillTyped, setDrillTyped] = useState('');
  const [bijoyState, setBijoyState] = useState<BijoyState>(createInitialBijoyState);
  const [phoneticCommitted, setPhoneticCommitted] = useState('');
  const [phoneticBuffer, setPhoneticBuffer] = useState('');
  const drillInputRef = useRef<HTMLInputElement>(null);

  const statsSnapshot = useMemo(() => {
    const modeSessions = personalSessions.filter((s) => s.mode === mode);
    if (modeSessions.length === 0) {
      return { avgWpm: 0, avgAccuracy: 0, weakKeys: [] as string[] };
    }
    const avgWpm = Math.round(modeSessions.reduce((a, s) => a + s.wpm, 0) / modeSessions.length);
    const avgAccuracy = Math.round(modeSessions.reduce((a, s) => a + s.accuracy, 0) / modeSessions.length);
    const counts = new Map<string, number>();
    modeSessions.forEach((s) => {
      s.weakKeys.forEach((k) => counts.set(k, (counts.get(k) || 0) + 1));
    });
    const weakKeys = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([k]) => k);
    return { avgWpm, avgAccuracy, weakKeys };
  }, [personalSessions, mode]);

  const refreshTips = useCallback(
    async (targetMode: TypingMode, targetLang: UiLang) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
      try {
        const result = await postJson<{ tips?: TipItem[]; generatedAt?: string }>(
          '/api/tips/refresh',
          {
            mode: targetMode,
            uiLang: targetLang,
            avgWpm: statsSnapshot.avgWpm,
            avgAccuracy: statsSnapshot.avgAccuracy,
            weakKeys: statsSnapshot.weakKeys,
            recentTipTitles: recentTitlesRef.current,
          },
          {
            signal: controller.signal,
            uiLang: targetLang,
            fallbackError: copy(targetLang).tips.error,
          },
        );
        if (controller.signal.aborted) return;
        if (!result.ok || !result.data) {
          throw new Error(result.error || copy(targetLang).tips.error);
        }
        const nextTips = Array.isArray(result.data.tips) ? result.data.tips : [];
        if (nextTips.length === 0) {
          throw new Error(copy(targetLang).tips.error);
        }
        setTips(nextTips);
        setIsStarter(false);
        setUpdatedAt(result.data.generatedAt || new Date().toISOString());
        recentTitlesRef.current = [
          ...nextTips.map((x) => x.title),
          ...recentTitlesRef.current,
        ].slice(0, 12);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : copy(targetLang).tips.error);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [statsSnapshot],
  );

  const lastKeyRef = useRef('');
  useEffect(() => {
    const key = `${mode}|${uiLang}`;
    if (lastKeyRef.current === key) return;
    lastKeyRef.current = key;
    setTips(STARTER_TIPS[mode][uiLang]);
    setIsStarter(true);
    setUpdatedAt(null);
    refreshTips(mode, uiLang);
  }, [mode, uiLang, refreshTips]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const openDrill = (tip: TipItem) => {
    setActiveDrill(tip);
    setDrillTyped('');
    setBijoyState(createInitialBijoyState());
    setPhoneticCommitted('');
    setPhoneticBuffer('');
    requestAnimationFrame(() => drillInputRef.current?.focus());
  };

  const effectiveDrill =
    mode === 'bijoy52'
      ? bijoyState.text
      : mode === 'unicode'
        ? phoneticCommitted + transliteratePhoneticWord(phoneticBuffer)
        : drillTyped;

  const targetGraphemes = splitGraphemes(activeDrill?.drillText || '');
  const typedGraphemes = splitGraphemes(effectiveDrill);
  const drillComplete = activeDrill && typedGraphemes.length >= targetGraphemes.length && targetGraphemes.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-semibold text-[#E2E8F0]">{t.tips.title}</h1>
          <p className="text-sm text-[#94A3B8]">{t.tips.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-[#121826] p-1 rounded-lg border border-[#1F2A3E]">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onModeChange(m);
                  setActiveDrill(null);
                }}
                className={[
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                  mode === m ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
                ].join(' ')}
              >
                {MODE_LABELS[m][uiLang]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => refreshTips(mode, uiLang)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#F59E0B] text-[#0B0F17] hover:bg-[#FBBF24] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? t.tips.refreshing : t.tips.refresh}
          </button>
        </div>
      </div>

      {/* Stats Context Line */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8] px-1">
        <span>{t.tips.basedOn}:</span>
        <span className="font-mono tabular-nums text-[#E2E8F0]">
          {statsSnapshot.avgWpm > 0
            ? `${uiLang === 'bn' ? toBnDigits(statsSnapshot.avgWpm) : statsSnapshot.avgWpm} WPM`
            : '—'}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums text-[#10B981]">
          {statsSnapshot.avgAccuracy > 0
            ? `${uiLang === 'bn' ? toBnDigits(statsSnapshot.avgAccuracy) : statsSnapshot.avgAccuracy}%`
            : '—'}
        </span>
        {statsSnapshot.weakKeys.length > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[#F43F5E] font-bangla">
              {statsSnapshot.weakKeys.join(' ')}
            </span>
          </>
        )}
        {updatedAt ? (
          <>
            <span aria-hidden="true">·</span>
            <span>
              {t.tips.updatedLabel}{' '}
              {new Intl.DateTimeFormat(uiLang === 'bn' ? 'bn-BD' : 'en-US', {
                hour: 'numeric',
                minute: '2-digit',
              }).format(new Date(updatedAt))}
            </span>
          </>
        ) : isStarter ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[#CBD5E1]">{t.tips.starterTipsNote}</span>
          </>
        ) : null}
      </div>

      {/* Inline Quick Drill Box */}
      {activeDrill && (
        <div className="bg-[#121826] border border-[#F59E0B]/50 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-medium text-[#FDE68A]">
              {t.tips.drillActive} · {activeDrill.title}
            </div>
            <button
              type="button"
              onClick={() => setActiveDrill(null)}
              className="text-xs text-[#94A3B8] hover:text-[#E2E8F0] inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              {t.tips.closeDrill}
            </button>
          </div>
          <div
            onClick={() => drillInputRef.current?.focus()}
            className="bg-[#0B0F17] border border-[#1F2A3E] rounded-lg p-4 space-y-3 cursor-text"
          >
            <div
              className={[
                'select-none break-words',
                mode === 'english' ? 'font-stage-en text-xl' : 'font-stage-bn text-2xl leading-[1.8]',
              ].join(' ')}
            >
              {targetGraphemes.map((ch, idx) => {
                const isTyped = idx < typedGraphemes.length;
                const isCurrent = idx === typedGraphemes.length;
                const isCorrect = isTyped && typedGraphemes[idx] === ch;
                return (
                  <span
                    key={idx}
                    className={[
                      'relative inline',
                      !isTyped
                        ? 'text-[#64748B]'
                        : isCorrect
                          ? 'text-[#10B981]'
                          : 'text-[#F43F5E] underline decoration-[#F43F5E]',
                    ].join(' ')}
                  >
                    {isCurrent && (
                      <span className="absolute -left-[1px] top-[0.12em] bottom-[0.12em] w-[2px] bg-[#F59E0B] caret-blink rounded-full" />
                    )}
                    {ch}
                  </span>
                );
              })}
            </div>
            <input
              ref={drillInputRef}
              type="text"
              value={effectiveDrill}
              onChange={(e) => {
                const rawVal = e.target.value;
                if (mode === 'bijoy52') {
                  if (rawVal.length < effectiveDrill.length) {
                    const res = applyBijoyKey(bijoyState, 'Backspace', false);
                    setBijoyState(res.state);
                  } else {
                    const added = rawVal.slice(-1);
                    if (added) {
                      const res = applyBijoyKey(bijoyState, added, added >= 'A' && added <= 'Z');
                      setBijoyState(res.state);
                    }
                  }
                  return;
                }
                if (mode === 'unicode') {
                  if (rawVal.length < effectiveDrill.length) {
                    if (phoneticBuffer.length > 0) setPhoneticBuffer((p) => p.slice(0, -1));
                    else {
                      const arr = Array.from(phoneticCommitted);
                      arr.pop();
                      setPhoneticCommitted(arr.join(''));
                    }
                  } else {
                    const added = rawVal.slice(-1);
                    if (added === ' ') {
                      setPhoneticCommitted((p) => p + transliteratePhoneticWord(phoneticBuffer) + ' ');
                      setPhoneticBuffer('');
                    } else if (/^[a-zA-Z0-9.`^:]$/.test(added)) {
                      setPhoneticBuffer((p) => p + added);
                    } else if (added) {
                      setPhoneticCommitted((p) => p + transliteratePhoneticWord(phoneticBuffer) + added);
                      setPhoneticBuffer('');
                    }
                  }
                  return;
                }
                setDrillTyped(normalizeBanglaForCompare(rawVal));
              }}
              onKeyDown={(e) => {
                if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Unidentified' || e.nativeEvent.isComposing) return;
                if (mode === 'bijoy52') {
                  const res = applyBijoyKey(bijoyState, e.key, e.shiftKey);
                  if (res.handled) {
                    e.preventDefault();
                    setBijoyState(res.state);
                  }
                } else if (mode === 'unicode') {
                  if (e.key === 'Backspace') {
                    e.preventDefault();
                    if (phoneticBuffer.length > 0) setPhoneticBuffer((p) => p.slice(0, -1));
                    else {
                      const arr = Array.from(phoneticCommitted);
                      arr.pop();
                      setPhoneticCommitted(arr.join(''));
                    }
                  } else if (e.key === ' ') {
                    e.preventDefault();
                    setPhoneticCommitted((p) => p + transliteratePhoneticWord(phoneticBuffer) + ' ');
                    setPhoneticBuffer('');
                  } else if (e.key.length === 1) {
                    e.preventDefault();
                    if (/^[a-zA-Z0-9.`^:]$/.test(e.key)) setPhoneticBuffer((p) => p + e.key);
                    else {
                      setPhoneticCommitted((p) => p + transliteratePhoneticWord(phoneticBuffer) + e.key);
                      setPhoneticBuffer('');
                    }
                  }
                }
              }}
              placeholder={t.test.clickToFocus}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className={[
                'w-full bg-[#121826] border border-[#2E3D58] focus:border-[#F59E0B] rounded-lg px-3.5 py-2 text-[#E2E8F0] placeholder:text-[#64748B] outline-none transition-colors',
                mode === 'english' ? 'font-stage-en text-base' : 'font-stage-bn text-lg',
              ].join(' ')}
              aria-label="Quick drill typing input"
            />
          </div>
          {drillComplete && (
            <div className="flex items-center gap-1.5 text-xs text-[#10B981]">
              <CheckCircle2 className="w-4 h-4" />
              <span>{uiLang === 'bn' ? 'ড্রিল সম্পন্ন হয়েছে!' : 'Drill completed!'}</span>
            </div>
          )}
        </div>
      )}

      {/* Tips Grid */}
      {error && (
        <div className="bg-[#121826] border border-[#F43F5E]/40 rounded-xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-[#E2E8F0]">
            <AlertCircle className="w-4 h-4 text-[#F43F5E] shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => refreshTips(mode, uiLang)}
            className="text-xs font-semibold text-[#F59E0B] hover:underline whitespace-nowrap"
          >
            {t.test.retry}
          </button>
        </div>
      )}

      {loading && tips.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-44 rounded-xl bg-[#121826] border border-[#1F2A3E] animate-pulse p-5" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tips.map((tip) => (
            <div
              key={tip.id}
              className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                  <span className="text-[#FDE68A]">{tip.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tip.targetMetric}</span>
                </div>
                <h2 className="text-lg font-semibold text-[#E2E8F0] leading-snug">{tip.title}</h2>
                <p className="text-sm text-[#94A3B8] leading-relaxed">{tip.advice}</p>
              </div>

              <div className="pt-3 border-t border-[#1F2A3E] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#CBD5E1] font-bangla truncate max-w-[260px]">
                  {tip.drillText}
                </span>
                <button
                  type="button"
                  onClick={() => openDrill(tip)}
                  className="text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24] transition-colors whitespace-nowrap shrink-0"
                >
                  {t.tips.practiceDrill}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
