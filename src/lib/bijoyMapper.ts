// Authentic Bijoy 52 (Classic ANSI key positions) mapped directly to canonical Unicode Bangla.
// Supports normal + Shift layers, g-hasanta conjuncts/independent vowels, pre-base kar signs
// (ি, ে, ৈ) across conjunct clusters & phalas (্র, ্য), reph (Shift+A), and CapsLock safety.

export const BIJOY_NORMAL_MAP: Record<string, string> = {
  q: 'ঙ',
  w: 'য',
  e: 'ড',
  r: 'প',
  t: 'ট',
  y: 'চ',
  u: 'জ',
  i: 'হ',
  o: 'গ',
  p: 'ড়',
  a: 'ৃ',
  s: 'ু',
  d: 'ি',
  f: 'া',
  g: '্',
  h: 'ব',
  j: 'ক',
  k: 'ত',
  l: 'দ',
  z: '্র',
  x: 'ও',
  c: 'ে',
  v: 'র',
  b: 'ন',
  n: 'স',
  m: 'ম',
  '\\': 'ৎ',
  '`': '‘',
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

export const BIJOY_SHIFT_MAP: Record<string, string> = {
  Q: 'ং',
  W: 'য়',
  E: 'ঢ',
  R: 'ফ',
  T: 'ঠ',
  Y: 'ছ',
  U: 'ঝ',
  I: 'ঞ',
  O: 'ঘ',
  P: 'ঢ়',
  A: 'র্',
  S: 'ূ',
  D: 'ী',
  F: 'অ',
  G: '।',
  H: 'ভ',
  J: 'খ',
  K: 'থ',
  L: 'ধ',
  Z: '্য',
  X: 'ৌ',
  C: 'ৈ',
  V: 'ল',
  B: 'ণ',
  N: 'ষ',
  M: 'শ',
  '|': 'ঃ',
  '&': 'ঁ',
  '~': '\u200d',
  '>': '>',
  '<': '<',
};

const LINK_VOWEL_MAP: Record<string, string> = {
  f: 'আ',
  d: 'ই',
  D: 'ঈ',
  s: 'উ',
  S: 'ঊ',
  a: 'ঋ',
  c: 'এ',
  C: 'ঐ',
  x: 'ও',
  X: 'ঔ',
  F: 'অ',
};

const PRE_BASE_KARS = new Set(['ি', 'ে', 'ৈ']);
const ALL_KARS = new Set(['া', 'ি', 'ী', 'ু', 'ূ', 'ৃ', 'ে', 'ৈ', 'ো', 'ৌ']);
const HASANTA = '্';
const NUKTA = '\u09bc';

export interface BijoyState {
  text: string;
  pendingPreKar: string;
  pendingLink: boolean;
  lastPreKar: string; // remembers a just-committed pre-base kar so `g` pulls it across conjuncts
}

export function createInitialBijoyState(): BijoyState {
  return { text: '', pendingPreKar: '', pendingLink: false, lastPreKar: '' };
}

function isConsonantChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 0x0995 && code <= 0x09b9;
}

// Find start index of the trailing consonant (including nukta form like ড়/ঢ়/য়).
function findLastBaseConsonantIndex(chars: string[]): number {
  let idx = chars.length - 1;
  while (idx >= 0 && ALL_KARS.has(chars[idx])) {
    idx -= 1;
  }
  while (idx > 0) {
    if (chars[idx] === NUKTA && idx >= 1) {
      idx -= 1;
    }
    if (idx >= 2 && chars[idx - 1] === HASANTA && isConsonantChar(chars[idx - 2])) {
      idx -= 2;
      continue;
    }
    break;
  }
  return idx;
}

export function applyBijoyKey(
  state: BijoyState,
  rawKey: string,
  shiftKey: boolean,
): { state: BijoyState; handled: boolean } {
  if (rawKey === 'Backspace') {
    if (state.pendingLink) {
      const stripped = state.text.endsWith(HASANTA) ? state.text.slice(0, -1) : state.text;
      // If a pre-base kar was pulled off to build a conjunct, put it back on the consonant.
      if (state.pendingPreKar && stripped.length > 0) {
        return {
          state: {
            text: stripped + state.pendingPreKar,
            pendingPreKar: '',
            pendingLink: false,
            lastPreKar: state.pendingPreKar,
          },
          handled: true,
        };
      }
      return {
        state: { ...state, text: stripped, pendingLink: false, lastPreKar: '' },
        handled: true,
      };
    }
    if (state.pendingPreKar) {
      return {
        state: { ...state, pendingPreKar: '', lastPreKar: '' },
        handled: true,
      };
    }
    if (state.text.length === 0) {
      return { state, handled: true };
    }
    const chars = Array.from(state.text);
    chars.pop();
    return {
      state: { text: chars.join(''), pendingPreKar: '', pendingLink: false, lastPreKar: '' },
      handled: true,
    };
  }

  if (rawKey.length !== 1) {
    return { state, handled: false };
  }

  // Pass native Bangla Unicode chars straight through so OS IMEs aren't mangled.
  if (/[\u0980-\u09FF]/.test(rawKey)) {
    return { state, handled: false };
  }

  // Ignore accidental CapsLock for A-Z when Shift is not held.
  const key = !shiftKey && rawKey >= 'A' && rawKey <= 'Z' ? rawKey.toLowerCase() : rawKey;

  // Commit any dangling pre-base kar before whitespace or standard ASCII punctuation.
  if (key === ' ' || /^[.,;:'"()\-?!%/$@#*+=_\[\]{}]$/.test(key)) {
    const flushed = state.text + state.pendingPreKar + key;
    return {
      state: { text: flushed, pendingPreKar: '', pendingLink: false, lastPreKar: '' },
      handled: true,
    };
  }

  // Independent vowel shortcut after pressing 'g' (link/hasanta): g+f=আ, g+d=ই, etc.
  if (state.pendingLink && key in LINK_VOWEL_MAP) {
    const baseText = state.text.endsWith(HASANTA) ? state.text.slice(0, -1) : state.text;
    const restoredPreKar = state.pendingPreKar;
    const vowel = LINK_VOWEL_MAP[key];
    return {
      state: {
        text: baseText + restoredPreKar + vowel,
        pendingPreKar: '',
        pendingLink: false,
        lastPreKar: '',
      },
      handled: true,
    };
  }

  const mapped =
    shiftKey && key in BIJOY_SHIFT_MAP
      ? BIJOY_SHIFT_MAP[key]
      : key in BIJOY_NORMAL_MAP
        ? BIJOY_NORMAL_MAP[key]
        : key in BIJOY_SHIFT_MAP
          ? BIJOY_SHIFT_MAP[key]
          : key;

  // Flush any dangling pre-base kar before sentence-ending dari (Shift+G).
  if (mapped === '।') {
    return {
      state: {
        text: state.text + state.pendingPreKar + mapped,
        pendingPreKar: '',
        pendingLink: false,
        lastPreKar: '',
      },
      handled: true,
    };
  }

  // Handle 'g' link (hasanta). If a pre-base kar was just placed (e.g. d+j -> কি) and
  // the user presses g to extend a conjunct (d+j+g+N -> ক্ষি), defer that kar to the end.
  if (key === 'g' && !shiftKey) {
    if (state.lastPreKar && state.text.endsWith(state.lastPreKar)) {
      const withoutKar = state.text.slice(0, -state.lastPreKar.length);
      return {
        state: {
          text: withoutKar + HASANTA,
          pendingPreKar: state.lastPreKar,
          pendingLink: true,
          lastPreKar: '',
        },
        handled: true,
      };
    }
    return {
      state: {
        text: state.text + HASANTA,
        pendingPreKar: state.pendingPreKar,
        pendingLink: true,
        lastPreKar: '',
      },
      handled: true,
    };
  }

  // Handle অ + া -> আ
  if (mapped === 'া' && state.text.endsWith('অ') && !state.pendingPreKar) {
    return {
      state: {
        text: state.text.slice(0, -1) + 'আ',
        pendingPreKar: '',
        pendingLink: false,
        lastPreKar: '',
      },
      handled: true,
    };
  }

  // Handle Reph (Shift + A -> র্) placed before the trailing consonant cluster
  if (mapped === 'র্' && state.text.length > 0) {
    const chars = Array.from(state.text);
    const last = chars[chars.length - 1];
    if (isConsonantChar(last) || last === NUKTA || ALL_KARS.has(last)) {
      const insertIdx = Math.max(0, findLastBaseConsonantIndex(chars));
      chars.splice(insertIdx, 0, 'র', HASANTA);
      return {
        state: { text: chars.join(''), pendingPreKar: '', pendingLink: false, lastPreKar: '' },
        handled: true,
      };
    }
  }

  // Handle ra-phala (z -> ্র) and ya-phala (Shift+Z -> ্য): splice BEFORE any trailing kar sign
  // so sequences like d+r+z -> প্রি, c+k+z -> ত্রে, c+L+Z -> ধ্যে render accurately.
  if (mapped === '্র' || mapped === '্য') {
    const chars = Array.from(state.text);
    let insertIdx = chars.length;
    while (insertIdx > 0 && ALL_KARS.has(chars[insertIdx - 1])) {
      insertIdx -= 1;
    }
    if (insertIdx > 0 && (isConsonantChar(chars[insertIdx - 1]) || chars[insertIdx - 1] === NUKTA)) {
      const phalaChars = Array.from(mapped);
      chars.splice(insertIdx, 0, ...phalaChars);
      return {
        state: {
          text: chars.join(''),
          pendingPreKar: state.pendingPreKar,
          pendingLink: false,
          lastPreKar: insertIdx < chars.length - phalaChars.length ? chars[chars.length - 1] : '',
        },
        handled: true,
      };
    }
  }

  // Pre-base kar (ি, ে, ৈ) held in pending slot to mirror authentic Bijoy 52 key order.
  if (PRE_BASE_KARS.has(mapped)) {
    return {
      state: {
        text: state.text + state.pendingPreKar,
        pendingPreKar: mapped,
        pendingLink: false,
        lastPreKar: '',
      },
      handled: true,
    };
  }

  // Special case: ে + া = ো (authentic c + [consonant] + f)
  if (mapped === 'া' && state.text.endsWith('ে')) {
    return {
      state: {
        text: state.text.slice(0, -1) + 'ো',
        pendingPreKar: '',
        pendingLink: false,
        lastPreKar: '',
      },
      handled: true,
    };
  }

  if (mapped === 'া' && state.pendingPreKar === 'ে') {
    return {
      state: {
        text: state.text + 'ো',
        pendingPreKar: '',
        pendingLink: false,
        lastPreKar: '',
      },
      handled: true,
    };
  }

  // Special case: allow c + [consonant] + Shift+X as well as direct [consonant] + Shift+X for ৌ
  if (mapped === 'ৌ' && state.text.endsWith('ে')) {
    return {
      state: {
        text: state.text.slice(0, -1) + 'ৌ',
        pendingPreKar: '',
        pendingLink: false,
        lastPreKar: '',
      },
      handled: true,
    };
  }

  // When a consonant arrives while pendingPreKar is active: commit consonant + kar and remember lastPreKar
  // so a subsequent `g` (hasanta) can pull the kar past a conjunct (e.g. d+j+g+N -> ক্ষি).
  if (state.pendingPreKar) {
    const nextText = state.text + mapped;
    if (mapped === HASANTA || state.pendingLink) {
      return {
        state: {
          text: nextText + state.pendingPreKar,
          pendingPreKar: '',
          pendingLink: false,
          lastPreKar: state.pendingPreKar,
        },
        handled: true,
      };
    }
    return {
      state: {
        text: nextText + state.pendingPreKar,
        pendingPreKar: '',
        pendingLink: false,
        lastPreKar: state.pendingPreKar,
      },
      handled: true,
    };
  }

  return {
    state: {
      text: state.text + mapped,
      pendingPreKar: '',
      pendingLink: false,
      lastPreKar: '',
    },
    handled: true,
  };
}

// Lookup key hint for the interactive visual keyboard guide
export interface KeyHint {
  key: string; // lowercase physical key label e.g. 'j', 'n', 'f'
  shift: boolean;
  sequenceHint?: string; // optional multi-key combo hint like 'g + f'
}

const REVERSE_BIJOY_MAP: Record<string, KeyHint> = {};

for (const [k, ch] of Object.entries(BIJOY_NORMAL_MAP)) {
  if (!REVERSE_BIJOY_MAP[ch]) {
    REVERSE_BIJOY_MAP[ch] = { key: k.toLowerCase(), shift: false };
  }
}
for (const [k, ch] of Object.entries(BIJOY_SHIFT_MAP)) {
  if (!REVERSE_BIJOY_MAP[ch]) {
    const baseKey = k === '&' ? '7' : k === '|' ? '\\' : k === '~' ? '`' : k.toLowerCase();
    REVERSE_BIJOY_MAP[ch] = { key: baseKey, shift: true };
  }
}

// Explicit compound vowel hints in Bijoy 52
REVERSE_BIJOY_MAP['আ'] = { key: 'g', shift: false, sequenceHint: 'g + f' };
REVERSE_BIJOY_MAP['ই'] = { key: 'g', shift: false, sequenceHint: 'g + d' };
REVERSE_BIJOY_MAP['ঈ'] = { key: 'g', shift: false, sequenceHint: 'g + Shift+D' };
REVERSE_BIJOY_MAP['উ'] = { key: 'g', shift: false, sequenceHint: 'g + s' };
REVERSE_BIJOY_MAP['ঊ'] = { key: 'g', shift: false, sequenceHint: 'g + Shift+S' };
REVERSE_BIJOY_MAP['ঋ'] = { key: 'g', shift: false, sequenceHint: 'g + a' };
REVERSE_BIJOY_MAP['এ'] = { key: 'g', shift: false, sequenceHint: 'g + c' };
REVERSE_BIJOY_MAP['ঐ'] = { key: 'g', shift: false, sequenceHint: 'g + Shift+C' };
REVERSE_BIJOY_MAP['ঔ'] = { key: 'g', shift: false, sequenceHint: 'g + Shift+X' };
REVERSE_BIJOY_MAP['ো'] = { key: 'c', shift: false, sequenceHint: 'c + [C] + f' };
REVERSE_BIJOY_MAP['ড়'] = { key: 'p', shift: false };
REVERSE_BIJOY_MAP['ঢ়'] = { key: 'p', shift: true };
REVERSE_BIJOY_MAP['য়'] = { key: 'w', shift: true };
REVERSE_BIJOY_MAP['য়'] = { key: 'w', shift: true };
REVERSE_BIJOY_MAP['ড়'] = { key: 'p', shift: false };
REVERSE_BIJOY_MAP['ঢ়'] = { key: 'p', shift: true };

export function getBijoyHintForChar(targetChar: string): KeyHint | null {
  if (!targetChar) return null;
  if (targetChar === ' ') return { key: ' ', shift: false };
  if (targetChar in REVERSE_BIJOY_MAP) return REVERSE_BIJOY_MAP[targetChar];
  if (/^[.,;:'"()\-?!%/]$/.test(targetChar)) {
    const shiftedPunct = new Set([':', '"', '(', ')', '?', '!', '%']);
    return { key: targetChar, shift: shiftedPunct.has(targetChar) };
  }
  return null;
}

export function normalizeBanglaForCompare(input: string): string {
  // Unify decomposed vs precomposed nukta forms so OS IMEs and mappers compare fairly
  return input
    .normalize('NFC')
    .replace(/\u09a1\u09bc/g, 'ড়')
    .replace(/\u09a2\u09bc/g, 'ঢ়')
    .replace(/\u09af\u09bc/g, 'য়')
    .replace(/ড়/g, 'ড়')
    .replace(/ঢ়/g, 'ঢ়')
    .replace(/য়/g, 'য়');
}
