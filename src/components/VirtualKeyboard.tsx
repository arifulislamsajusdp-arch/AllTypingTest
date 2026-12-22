import React from 'react';
import { BIJOY_NORMAL_MAP, BIJOY_SHIFT_MAP, getBijoyHintForChar } from '../lib/bijoyMapper.ts';
import { getPhoneticHintForChar } from '../lib/phoneticMapper.ts';
import type { TypingMode, UiLang } from '../types.ts';

interface KeyDef {
  code: string;
  label: string;
  shiftLabel?: string;
  width?: string;
  finger: string;
}

const KEY_ROWS: KeyDef[][] = [
  [
    { code: '`', label: '`', shiftLabel: '~', finger: 'L Pinky' },
    { code: '1', label: '1', shiftLabel: '!', finger: 'L Pinky' },
    { code: '2', label: '2', shiftLabel: '@', finger: 'L Ring' },
    { code: '3', label: '3', shiftLabel: '#', finger: 'L Middle' },
    { code: '4', label: '4', shiftLabel: '$', finger: 'L Index' },
    { code: '5', label: '5', shiftLabel: '%', finger: 'L Index' },
    { code: '6', label: '6', shiftLabel: '^', finger: 'R Index' },
    { code: '7', label: '7', shiftLabel: '&', finger: 'R Index' },
    { code: '8', label: '8', shiftLabel: '*', finger: 'R Middle' },
    { code: '9', label: '9', shiftLabel: '(', finger: 'R Ring' },
    { code: '0', label: '0', shiftLabel: ')', finger: 'R Pinky' },
    { code: '-', label: '-', shiftLabel: '_', finger: 'R Pinky' },
    { code: '=', label: '=', shiftLabel: '+', finger: 'R Pinky' },
  ],
  [
    { code: 'q', label: 'Q', finger: 'L Pinky' },
    { code: 'w', label: 'W', finger: 'L Ring' },
    { code: 'e', label: 'E', finger: 'L Middle' },
    { code: 'r', label: 'R', finger: 'L Index' },
    { code: 't', label: 'T', finger: 'L Index' },
    { code: 'y', label: 'Y', finger: 'R Index' },
    { code: 'u', label: 'U', finger: 'R Index' },
    { code: 'i', label: 'I', finger: 'R Middle' },
    { code: 'o', label: 'O', finger: 'R Ring' },
    { code: 'p', label: 'P', finger: 'R Pinky' },
    { code: '[', label: '[', shiftLabel: '{', finger: 'R Pinky' },
    { code: ']', label: ']', shiftLabel: '}', finger: 'R Pinky' },
    { code: '\\', label: '\\', shiftLabel: '|', finger: 'R Pinky' },
  ],
  [
    { code: 'a', label: 'A', finger: 'L Pinky' },
    { code: 's', label: 'S', finger: 'L Ring' },
    { code: 'd', label: 'D', finger: 'L Middle' },
    { code: 'f', label: 'F', finger: 'L Index' },
    { code: 'g', label: 'G', finger: 'L Index' },
    { code: 'h', label: 'H', finger: 'R Index' },
    { code: 'j', label: 'J', finger: 'R Index' },
    { code: 'k', label: 'K', finger: 'R Middle' },
    { code: 'l', label: 'L', finger: 'R Ring' },
    { code: ';', label: ';', shiftLabel: ':', finger: 'R Pinky' },
    { code: "'", label: "'", shiftLabel: '"', finger: 'R Pinky' },
  ],
  [
    { code: 'ShiftL', label: 'Shift', width: 'w-20', finger: 'L Pinky' },
    { code: 'z', label: 'Z', finger: 'L Pinky' },
    { code: 'x', label: 'X', finger: 'L Ring' },
    { code: 'c', label: 'C', finger: 'L Middle' },
    { code: 'v', label: 'V', finger: 'L Index' },
    { code: 'b', label: 'B', finger: 'L Index' },
    { code: 'n', label: 'N', finger: 'R Index' },
    { code: 'm', label: 'M', finger: 'R Index' },
    { code: ',', label: ',', shiftLabel: '<', finger: 'R Middle' },
    { code: '.', label: '.', shiftLabel: '>', finger: 'R Ring' },
    { code: '/', label: '/', shiftLabel: '?', finger: 'R Pinky' },
    { code: 'ShiftR', label: 'Shift', width: 'w-20', finger: 'R Pinky' },
  ],
];

const FINGER_BN: Record<string, string> = {
  'L Pinky': 'বাম কনিষ্ঠা',
  'L Ring': 'বাম অনামিকা',
  'L Middle': 'বাম মধ্যমা',
  'L Index': 'বাম তর্জনী',
  'R Index': 'ডান তর্জনী',
  'R Middle': 'ডান মধ্যমা',
  'R Ring': 'ডান অনামিকা',
  'R Pinky': 'ডান কনিষ্ঠা',
  Thumb: 'বৃদ্ধাঙ্গুলি',
};

const SHIFTED_SYMBOL_TO_BASE: Record<string, string> = {
  '!': '1',
  '@': '2',
  '#': '3',
  '$': '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
  '_': '-',
  '+': '=',
  '{': '[',
  '}': ']',
  '|': '\\',
  ':': ';',
  '"': "'",
  '<': ',',
  '>': '.',
  '?': '/',
  '~': '`',
};

function getTargetKeyInfo(char: string, mode: TypingMode): { key: string; shift: boolean; combo?: string } | null {
  if (!char) return null;
  if (char === ' ') return { key: ' ', shift: false };

  if (mode === 'bijoy52') {
    const hint = getBijoyHintForChar(char);
    if (!hint) return null;
    return { key: hint.key, shift: hint.shift, combo: hint.sequenceHint };
  }

  if (mode === 'unicode') {
    const phonetic = getPhoneticHintForChar(char);
    if (!phonetic) return null;
    if (phonetic === 'Space') return { key: ' ', shift: false };
    const first = phonetic[0];
    if (first in SHIFTED_SYMBOL_TO_BASE) {
      return { key: SHIFTED_SYMBOL_TO_BASE[first], shift: true, combo: phonetic };
    }
    const isUpper = first >= 'A' && first <= 'Z';
    return { key: first.toLowerCase(), shift: isUpper, combo: phonetic };
  }

  if (mode === 'english') {
    if (char in SHIFTED_SYMBOL_TO_BASE) {
      return { key: SHIFTED_SYMBOL_TO_BASE[char], shift: true };
    }
    const isUpper = char >= 'A' && char <= 'Z';
    return { key: char.toLowerCase(), shift: isUpper };
  }

  return null;
}

function findFingerForKey(keyCode: string): string {
  if (keyCode === ' ') return 'Thumb';
  for (const row of KEY_ROWS) {
    for (const k of row) {
      if (k.code === keyCode) return k.finger;
    }
  }
  return 'Index';
}

interface VirtualKeyboardProps {
  mode: TypingMode;
  uiLang: UiLang;
  nextChar?: string;
  activePressedKey?: string | null;
}

export const VirtualKeyboard: React.FC<VirtualKeyboardProps> = ({
  mode,
  uiLang,
  nextChar = '',
  activePressedKey = null,
}) => {
  const hint = getTargetKeyInfo(nextChar, mode);
  const needShift = Boolean(hint?.shift);
  const targetKey = hint?.key ?? null;
  const fingerEn = targetKey ? findFingerForKey(targetKey) : '';
  const fingerLabel = uiLang === 'bn' ? (FINGER_BN[fingerEn] || fingerEn) : fingerEn;

  const isBijoy = mode === 'bijoy52';

  return (
    <div className="w-full bg-[#121826] border border-[#1F2A3E] rounded-xl p-4 select-none">
      {/* Compact live guidance strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs text-[#94A3B8]">
        <div className="flex items-center gap-2 min-w-0">
          {nextChar ? (
            <>
              <span>{uiLang === 'bn' ? 'পরবর্তী অক্ষর' : 'Next'}</span>
              <span className="font-bangla text-sm font-semibold text-[#FDE68A]">
                {nextChar === ' ' ? (uiLang === 'bn' ? 'স্পেস' : 'Space') : nextChar}
              </span>
              {targetKey && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[#E2E8F0]">
                    {hint?.combo
                      ? hint.combo
                      : needShift
                        ? `Shift + ${targetKey === ' ' ? 'Space' : targetKey.toUpperCase()}`
                        : targetKey === ' '
                          ? 'Space'
                          : targetKey.toUpperCase()}
                  </span>
                </>
              )}
              {fingerLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{fingerLabel}</span>
                </>
              )}
            </>
          ) : (
            <span>
              {isBijoy
                ? uiLang === 'bn'
                  ? 'বিজয় ৫২ লেআউট — উপরে Shift ও নিচে সাধারণ বর্ণ দেখানো হয়েছে।'
                  : 'Bijoy 52 legend — Shift character on top-right, normal character below.'
                : mode === 'unicode'
                  ? uiLang === 'bn'
                    ? 'ফোনেটিক ইউনিকোড মোড — যেমন: k=ক, kh=খ, g=গ, a=া/আ।'
                    : 'Phonetic Unicode legend — type by sound (e.g., k=ক, kh=খ, g=গ).'
                  : uiLang === 'bn'
                    ? 'হোম রো নির্দেশক: F ও J কী-তে দুই তর্জনী রাখুন।'
                    : 'Home row anchor: rest index fingers on F and J.'}
            </span>
          )}
        </div>
        {isBijoy && (
          <div className="text-[#94A3B8] whitespace-nowrap shrink-0">
            {uiLang === 'bn' ? 'g = ্ (লিংক) · Shift+G = ।' : 'g = ্ (link) · Shift+G = ।'}
          </div>
        )}
      </div>

      {/* Key Grid */}
      <div className="space-y-1.5 overflow-x-auto pb-1">
        {KEY_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex items-center justify-center gap-1.5 min-w-[680px]">
            {row.map((k) => {
              const isShiftKey = k.code === 'ShiftL' || k.code === 'ShiftR';
              const isTarget =
                (targetKey === k.code) ||
                (isShiftKey && needShift);
              const isPressed =
                activePressedKey !== null &&
                (activePressedKey.toLowerCase() === k.code.toLowerCase() ||
                  (isShiftKey && activePressedKey === 'Shift'));
              const isHome = k.code === 'f' || k.code === 'j';

              const bijoyNormal = isBijoy ? BIJOY_NORMAL_MAP[k.code] : undefined;
              const bijoyShift = isBijoy
                ? BIJOY_SHIFT_MAP[k.code.length === 1 ? k.code.toUpperCase() : k.code] ||
                  (k.code === '7' ? BIJOY_SHIFT_MAP['&'] : undefined) ||
                  (k.code === '\\' ? BIJOY_SHIFT_MAP['|'] : undefined)
                : undefined;

              return (
                <div
                  key={k.code}
                  className={[
                    k.width || 'w-11',
                    'h-11 rounded-md border flex flex-col justify-between p-1.5 transition-all duration-100 shrink-0',
                    isPressed
                      ? 'bg-[#F59E0B] border-[#FBBF24] text-[#0B0F17] scale-[0.96]'
                      : isTarget
                        ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FEF3C7]'
                        : 'bg-[#0B0F17] border-[#1F2A3E] text-[#CBD5E1]',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between text-[10px] leading-none">
                    <span className={isPressed ? 'text-[#0B0F17]/80 font-mono' : 'text-[#64748B] font-mono'}>
                      {isShiftKey ? '' : k.label}
                    </span>
                    {bijoyShift && (
                      <span
                        className={[
                          'font-bangla text-[11px] leading-none',
                          isPressed
                            ? 'text-[#0B0F17]'
                            : isTarget && needShift
                              ? 'text-[#FBBF24] font-semibold'
                              : 'text-[#94A3B8]',
                        ].join(' ')}
                      >
                        {bijoyShift}
                      </span>
                    )}
                    {!isBijoy && k.shiftLabel && (
                      <span className="font-mono text-[9px] text-[#64748B]">{k.shiftLabel}</span>
                    )}
                  </div>

                  <div className="flex items-end justify-between leading-none">
                    {isShiftKey ? (
                      <span className="text-[11px] font-medium mx-auto">Shift</span>
                    ) : isBijoy ? (
                      <span
                        className={[
                          'font-bangla text-sm font-medium ml-auto',
                          isPressed ? 'text-[#0B0F17]' : isTarget && !needShift ? 'text-[#FDE68A]' : 'text-[#E2E8F0]',
                        ].join(' ')}
                      >
                        {bijoyNormal || ''}
                      </span>
                    ) : (
                      <span className="font-mono text-xs font-medium mx-auto text-inherit">
                        {isHome ? `${k.label}` : ''}
                      </span>
                    )}
                  </div>
                  {isHome && !isPressed && (
                    <div className="w-2.5 h-[2px] rounded-full bg-[#F59E0B]/70 mx-auto -mb-0.5" />
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {/* Spacebar */}
        <div className="flex items-center justify-center min-w-[680px]">
          <div
            className={[
              'w-72 h-9 rounded-md border flex items-center justify-center text-xs font-medium transition-all duration-100',
              activePressedKey === ' '
                ? 'bg-[#F59E0B] border-[#FBBF24] text-[#0B0F17] scale-[0.98]'
                : targetKey === ' '
                  ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FEF3C7]'
                  : 'bg-[#0B0F17] border-[#1F2A3E] text-[#64748B]',
            ].join(' ')}
          >
            Space
          </div>
        </div>
      </div>
    </div>
  );
};
