import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  applyBijoyKey,
  createInitialBijoyState,
  normalizeBanglaForCompare,
  type BijoyState,
} from '../lib/bijoyMapper.ts';
import { transliteratePhoneticWord } from '../lib/phoneticMapper.ts';
import { LESSONS } from '../lib/lessons.ts';
import { copy, DIFFICULTY_LABELS, MODE_LABELS, toBnDigits } from '../lib/i18n.ts';
import { splitGraphemes } from '../lib/scoring.ts';
import { VirtualKeyboard } from './VirtualKeyboard.tsx';
import type { InputMethod, TypingMode, UiLang } from '../types.ts';

const MODES: TypingMode[] = ['english', 'bijoy52', 'unicode'];

interface LearnViewProps {
  uiLang: UiLang;
  mode: TypingMode;
  onModeChange: (mode: TypingMode) => void;
  inputMethod: InputMethod;
  onInputMethodChange: (method: InputMethod) => void;
  completedLessons: string[];
  onCompleteLesson: (lessonId: string) => void;
}

export const LearnView: React.FC<LearnViewProps> = ({
  uiLang,
  mode,
  onModeChange,
  inputMethod,
  onInputMethodChange,
  completedLessons,
  onCompleteLesson,
}) => {
  const t = copy(uiLang);
  const trackLessons = useMemo(
    () => LESSONS.filter((l) => l.mode === mode),
    [mode],
  );
  const [selectedId, setSelectedId] = useState<string>(trackLessons[0]?.id ?? '');
  const activeLesson = useMemo(
    () => trackLessons.find((l) => l.id === selectedId) || trackLessons[0],
    [trackLessons, selectedId],
  );

  const [typedText, setTypedText] = useState('');
  const [bijoyState, setBijoyState] = useState<BijoyState>(createInitialBijoyState);
  const [phoneticCommitted, setPhoneticCommitted] = useState('');
  const [phoneticBuffer, setPhoneticBuffer] = useState('');
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const resetDrill = () => {
    setTypedText('');
    setBijoyState(createInitialBijoyState());
    setPhoneticCommitted('');
    setPhoneticBuffer('');
    setDone(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const selectLesson = (id: string) => {
    setSelectedId(id);
    resetDrill();
  };

  const handleModeSwitch = (next: TypingMode) => {
    onModeChange(next);
    const first = LESSONS.find((l) => l.mode === next);
    if (first) setSelectedId(first.id);
    resetDrill();
  };

  const effectiveTyped =
    mode === 'bijoy52' && inputMethod === 'builtin'
      ? bijoyState.text
      : mode === 'unicode' && inputMethod === 'builtin'
        ? phoneticCommitted + transliteratePhoneticWord(phoneticBuffer)
        : typedText;

  const targetGraphemes = useMemo(
    () => splitGraphemes(activeLesson?.drillText || ''),
    [activeLesson],
  );
  const typedGraphemes = useMemo(
    () => splitGraphemes(effectiveTyped),
    [effectiveTyped],
  );

  const nextChar = targetGraphemes[typedGraphemes.length] ?? '';
  const progressPct = targetGraphemes.length > 0
    ? Math.min(100, Math.round((typedGraphemes.length / targetGraphemes.length) * 100))
    : 0;

  const checkDone = (nextValue: string) => {
    if (!activeLesson) return;
    if (splitGraphemes(nextValue).length >= targetGraphemes.length && !done) {
      setDone(true);
      onCompleteLesson(activeLesson.id);
    }
  };

  const flashKey = (key: string) => {
    setActiveKey(key);
    window.setTimeout(() => setActiveKey((p) => (p === key ? null : p)), 110);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    flashKey(e.key);

    if (mode === 'bijoy52' && inputMethod === 'builtin') {
      const res = applyBijoyKey(bijoyState, e.key, e.shiftKey);
      if (res.handled) {
        e.preventDefault();
        setBijoyState(res.state);
        checkDone(res.state.text);
      }
      return;
    }

    if (mode === 'unicode' && inputMethod === 'builtin') {
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (phoneticBuffer.length > 0) {
          setPhoneticBuffer((p) => p.slice(0, -1));
        } else {
          const arr = Array.from(phoneticCommitted);
          arr.pop();
          setPhoneticCommitted(arr.join(''));
        }
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        const nextCommitted = phoneticCommitted + transliteratePhoneticWord(phoneticBuffer) + ' ';
        setPhoneticCommitted(nextCommitted);
        setPhoneticBuffer('');
        checkDone(nextCommitted);
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        if (/^[a-zA-Z0-9.`^:]$/.test(e.key)) {
          const nextBuf = phoneticBuffer + e.key;
          setPhoneticBuffer(nextBuf);
          checkDone(phoneticCommitted + transliteratePhoneticWord(nextBuf));
        } else {
          const nextCommitted = phoneticCommitted + transliteratePhoneticWord(phoneticBuffer) + e.key;
          setPhoneticCommitted(nextCommitted);
          setPhoneticBuffer('');
          checkDone(nextCommitted);
        }
      }
    }
  };

  const goNextLesson = () => {
    if (!activeLesson) return;
    const idx = trackLessons.findIndex((l) => l.id === activeLesson.id);
    const next = trackLessons[(idx + 1) % trackLessons.length];
    if (next) selectLesson(next.id);
  };

  return (
    <div className="space-y-6">
      {/* Header row + Mode switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-semibold text-[#E2E8F0]">{t.learn.title}</h1>
          <p className="text-sm text-[#94A3B8]">{t.learn.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-[#121826] p-1 rounded-lg border border-[#1F2A3E]">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleModeSwitch(m)}
                className={[
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                  mode === m ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
                ].join(' ')}
              >
                {MODE_LABELS[m][uiLang]}
              </button>
            ))}
          </div>

          {mode !== 'english' && (
            <div className="flex items-center gap-1 bg-[#121826] p-1 rounded-lg border border-[#1F2A3E]">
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
        </div>
      </div>

      {/* Two-zone sandbox layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6 items-start">
        {/* Lesson Sidebar */}
        <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl divide-y divide-[#1F2A3E] overflow-hidden">
          <div className="px-4 py-3 text-xs font-medium text-[#94A3B8] flex items-center justify-between">
            <span>{t.learn.lessons}</span>
            <span className="tabular-nums">
              {completedLessons.filter((id) => trackLessons.some((l) => l.id === id)).length}/{trackLessons.length}
            </span>
          </div>
          {trackLessons.map((lesson) => {
            const isSelected = lesson.id === activeLesson?.id;
            const isDone = completedLessons.includes(lesson.id);
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => selectLesson(lesson.id)}
                className={[
                  'w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-2',
                  isSelected ? 'bg-[#1D2840]' : 'hover:bg-[#172033]',
                ].join(' ')}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-medium text-[#E2E8F0] truncate">
                    {uiLang === 'bn' ? `${toBnDigits(lesson.order)}. ${lesson.titleBn}` : `${lesson.order}. ${lesson.titleEn}`}
                  </div>
                  <div className="text-xs text-[#94A3B8]">
                    {DIFFICULTY_LABELS[lesson.level][uiLang]}
                  </div>
                </div>
                {isDone && (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>

        {/* Interactive Drill Stage + Virtual Keyboard */}
        {activeLesson && (
          <div className="space-y-4 min-w-0">
            <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1F2A3E] pb-4">
                <div className="space-y-1 max-w-xl">
                  <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                    <span>{MODE_LABELS[mode][uiLang]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{DIFFICULTY_LABELS[activeLesson.level][uiLang]}</span>
                  </div>
                  <h2 className="text-xl font-semibold text-[#E2E8F0]">
                    {uiLang === 'bn' ? activeLesson.titleBn : activeLesson.titleEn}
                  </h2>
                  <p className="text-sm text-[#94A3B8]">
                    {uiLang === 'bn' ? activeLesson.summaryBn : activeLesson.summaryEn}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={resetDrill}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#2E3D58] text-[#CBD5E1] hover:bg-[#172033] transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t.learn.resetDrill}
                  </button>
                  <button
                    type="button"
                    onClick={goNextLesson}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#F59E0B] text-[#0B0F17] hover:bg-[#FBBF24] transition-colors whitespace-nowrap"
                  >
                    {t.learn.practiceNext}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Drill Display */}
              <div
                onClick={() => inputRef.current?.focus()}
                className="bg-[#0B0F17] border border-[#1F2A3E] rounded-lg p-5 space-y-4 cursor-text"
              >
                <div
                  className={[
                    'select-none break-words whitespace-pre-wrap',
                    mode === 'english'
                      ? 'font-stage-en text-2xl leading-[1.7]'
                      : 'font-stage-bn text-[28px] leading-[1.9]',
                  ].join(' ')}
                >
                  {targetGraphemes.map((ch, idx) => {
                    const isCurrent = idx === typedGraphemes.length;
                    const isTyped = idx < typedGraphemes.length;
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
                              : 'text-[#F43F5E] underline decoration-[#F43F5E] decoration-2 underline-offset-4',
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
                  ref={inputRef}
                  type="text"
                  value={effectiveTyped}
                  onChange={(e) => {
                    const rawVal = e.target.value;
                    if (mode === 'bijoy52' && inputMethod === 'builtin') {
                      if (rawVal.length < effectiveTyped.length) {
                        const res = applyBijoyKey(bijoyState, 'Backspace', false);
                        setBijoyState(res.state);
                      } else {
                        const added = rawVal.slice(-1);
                        if (added) {
                          const res = applyBijoyKey(bijoyState, added, added >= 'A' && added <= 'Z');
                          setBijoyState(res.state);
                          checkDone(res.state.text);
                        }
                      }
                      return;
                    }
                    if (mode === 'unicode' && inputMethod === 'builtin') {
                      if (rawVal.length < effectiveTyped.length) {
                        if (phoneticBuffer.length > 0) setPhoneticBuffer((p) => p.slice(0, -1));
                        else {
                          const arr = Array.from(phoneticCommitted);
                          arr.pop();
                          setPhoneticCommitted(arr.join(''));
                        }
                      } else {
                        const added = rawVal.slice(-1);
                        if (added === ' ') {
                          const next = phoneticCommitted + transliteratePhoneticWord(phoneticBuffer) + ' ';
                          setPhoneticCommitted(next);
                          setPhoneticBuffer('');
                          checkDone(next);
                        } else if (/^[a-zA-Z0-9.`^:]$/.test(added)) {
                          const nextBuf = phoneticBuffer + added;
                          setPhoneticBuffer(nextBuf);
                          checkDone(phoneticCommitted + transliteratePhoneticWord(nextBuf));
                        } else if (added) {
                          const next = phoneticCommitted + transliteratePhoneticWord(phoneticBuffer) + added;
                          setPhoneticCommitted(next);
                          setPhoneticBuffer('');
                          checkDone(next);
                        }
                      }
                      return;
                    }
                    const val = normalizeBanglaForCompare(rawVal);
                    setTypedText(val);
                    checkDone(val);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={t.test.clickToFocus}
                  aria-label="Lesson typing drill input"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className={[
                    'w-full bg-[#121826] border border-[#2E3D58] focus:border-[#F59E0B] rounded-lg px-4 py-2.5 text-[#E2E8F0] placeholder:text-[#64748B] outline-none transition-colors',
                    mode === 'english' ? 'font-stage-en text-lg' : 'font-stage-bn text-xl',
                  ].join(' ')}
                />
              </div>

              {/* Progress bar + Status */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span>
                    {done
                      ? t.learn.lessonDoneMsg
                      : mode === 'bijoy52' && inputMethod === 'builtin' && bijoyState.pendingPreKar
                        ? `${t.test.pendingKar}: ${bijoyState.pendingPreKar}`
                        : mode === 'unicode' && inputMethod === 'builtin' && phoneticBuffer
                          ? `${phoneticBuffer} → ${transliteratePhoneticWord(phoneticBuffer)}`
                          : uiLang === 'bn'
                            ? 'টাইপ করতে উপরের বক্সে ক্লিক করুন'
                            : 'Click the box above and follow the highlighted key below'}
                  </span>
                  <span className="tabular-nums font-mono text-[#E2E8F0]">
                    {uiLang === 'bn' ? `${toBnDigits(progressPct)}%` : `${progressPct}%`}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#0B0F17] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${done ? 'bg-[#10B981]' : 'bg-[#F59E0B]'}`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Interactive Virtual Keyboard Guide */}
            <VirtualKeyboard
              mode={mode}
              uiLang={uiLang}
              nextChar={done ? '' : nextChar}
              activePressedKey={activeKey}
            />
          </div>
        )}
      </div>
    </div>
  );
};
