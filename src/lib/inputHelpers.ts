import {
  applyBijoyKey,
  normalizeBanglaForCompare,
  type BijoyState,
} from './bijoyMapper.ts';
import { transliteratePhoneticWord } from './phoneticMapper.ts';

const BANGLA_REGEX = /[\u0980-\u09FF]/;

export function hasBanglaChars(str: string): boolean {
  return BANGLA_REGEX.test(str);
}

// Normalize CapsLock so accidental CapsLock without Shift doesn't trigger Shift-layer Bangla keys.
export function normalizeKeyForBijoy(key: string, shiftKey: boolean): string {
  if (!shiftKey && key.length === 1 && key >= 'A' && key <= 'Z') {
    return key.toLowerCase();
  }
  return key;
}

// Computes the newly inserted suffix between previous displayed input value and current raw value.
export function getInsertedText(prevDisplayed: string, nextRaw: string): string {
  if (nextRaw.startsWith(prevDisplayed)) {
    return nextRaw.slice(prevDisplayed.length);
  }
  // Fallback: find longest common prefix
  let i = 0;
  const max = Math.min(prevDisplayed.length, nextRaw.length);
  while (i < max && prevDisplayed[i] === nextRaw[i]) {
    i += 1;
  }
  return nextRaw.slice(i);
}

// Safely handles onChange events for built-in Bijoy 52 (mobile keyboards, paste, or OS Bangla IME).
export function applyBijoyDirectChange(
  state: BijoyState,
  prevDisplayed: string,
  rawVal: string,
): BijoyState {
  if (rawVal.length < prevDisplayed.length) {
    return applyBijoyKey(state, 'Backspace', false).state;
  }
  const added = getInsertedText(prevDisplayed, rawVal);
  if (!added) return state;

  // If the OS IME or clipboard supplied native Bangla Unicode directly, commit it as-is.
  if (hasBanglaChars(added)) {
    const cleanAdded = normalizeBanglaForCompare(added);
    return {
      text: state.text + state.pendingPreKar + cleanAdded,
      pendingPreKar: '',
      pendingLink: false,
      lastPreKar: '',
    };
  }

  let next = state;
  for (const ch of added) {
    const isUpper = ch >= 'A' && ch <= 'Z';
    next = applyBijoyKey(next, ch, isUpper).state;
  }
  return next;
}

// Safely handles onChange events for built-in Phonetic Unicode (mobile keyboards, paste, or OS Bangla IME).
export function applyPhoneticDirectChange(
  committed: string,
  buffer: string,
  prevDisplayed: string,
  rawVal: string,
): { committed: string; buffer: string } {
  if (rawVal.length < prevDisplayed.length) {
    if (buffer.length > 0) {
      return { committed, buffer: buffer.slice(0, -1) };
    }
    const arr = Array.from(committed);
    arr.pop();
    return { committed: arr.join(''), buffer: '' };
  }

  const added = getInsertedText(prevDisplayed, rawVal);
  if (!added) return { committed, buffer };

  // If OS IME or clipboard supplied native Bangla Unicode directly, flush buffer + commit cleanly.
  if (hasBanglaChars(added)) {
    const cleanAdded = normalizeBanglaForCompare(added);
    return {
      committed: committed + transliteratePhoneticWord(buffer) + cleanAdded,
      buffer: '',
    };
  }

  let nextCommitted = committed;
  let nextBuffer = buffer;
  for (const ch of added) {
    if (ch === ' ') {
      nextCommitted += transliteratePhoneticWord(nextBuffer) + ' ';
      nextBuffer = '';
    } else if (/^[a-zA-Z0-9.`^:]$/.test(ch)) {
      nextBuffer += ch;
    } else {
      nextCommitted += transliteratePhoneticWord(nextBuffer) + ch;
      nextBuffer = '';
    }
  }
  return { committed: nextCommitted, buffer: nextBuffer };
}
