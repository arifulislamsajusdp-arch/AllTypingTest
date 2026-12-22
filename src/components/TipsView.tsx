import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, X } from 'lucide-react';
import {
  applyBijoyKey,
  createInitialBijoyState,
  normalizeBanglaForCompare,
  type BijoyState,
} from '../lib/bijoyMapper.ts';
import { transliteratePhoneticWord } from '../lib/phoneticMapper.ts';
import { copy, MODE_LABELS, toBnDigits } from '../lib/i18n.ts';
import { splitGraphemes } from '../lib/scoring.ts';
import type { SessionRecord, TipItem, TypingMode, UiLang } from '../types.ts';

const MODES: TypingMode[] = ['english', 'bijoy52', 'unicode'];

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
  const [tips, setTips] = useState<TipItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [recentTitles, setRecentTitles] = useState<string[]>([]);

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
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/tips/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: targetMode,
            uiLang: targetLang,
            avgWpm: statsSnapshot.avgWpm,
            avgAccuracy: statsSnapshot.avgAccuracy,
            weakKeys: statsSnapshot.weakKeys,
            recentTipTitles: recentTitles,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || t.tips.error);
        }
        const nextTips = (data.tips || []) as TipItem[];
        setTips(nextTips);
        setUpdatedAt(data.generatedAt || new Date().toISOString());
        setRecentTitles((prev) =>
          [...nextTips.map((x) => x.title), ...prev].slice(0, 12),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : t.tips.error);
      } finally {
        setLoading(false);
      }
    },
    [recentTitles, statsSnapshot, t.tips.error],
  );

  const lastKeyRef = useRef('');
  useEffect(() => {
    const key = `${mode}|${uiLang}`;
    if (lastKeyRef.current === key) return;
    lastKeyRef.current = key;
    refreshTips(mode, uiLang);
  }, [mode, uiLang, refreshTips]);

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
        {updatedAt && (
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
        )}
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
