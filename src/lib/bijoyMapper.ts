// Authentic Bijoy 52 (Classic ANSI key positions) mapped directly to canonical Unicode Bangla.
// Supports normal + Shift layers, g-hasanta conjuncts/independent vowels, and pre-base kar signs (ি, ে, ৈ).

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

export interface BijoyState {
  text: string;
  pendingPreKar: string;
  pendingLink: boolean;
}

export function createInitialBijoyState(): BijoyState {
  return { text: '', pendingPreKar: '', pendingLink: false };
}

function isConsonant(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 0x0995 && code <= 0x09b9 || ch === 'ড়' || ch === 'ঢ়' || ch === 'য়';
}

export function applyBijoyKey(
  state: BijoyState,
  key: string,
  shiftKey: boolean,
): { state: BijoyState; handled: boolean } {
  if (key === 'Backspace') {
    if (state.pendingLink) {
      return {
        state: { ...state, text: state.text.slice(0, -1), pendingLink: false },
        handled: true,
      };
    }
    if (state.pendingPreKar) {
      return {
        state: { ...state, pendingPreKar: '' },
        handled: true,
      };
    }
    if (state.text.length === 0) {
      return { state, handled: true };
    }
    // Remove last code unit or combined precomposed char pair gracefully
    const chars = Array.from(state.text);
    chars.pop();
    return {
      state: { ...state, text: chars.join('') },
      handled: true,
    };
  }

  if (key.length !== 1) {
    return { state, handled: false };
  }

  // Commit any dangling pre-base kar before whitespace or punctuation
  if (key === ' ' || /^[.,;:'"()\-?!%/$@#*+=_\[\]{}]$/.test(key)) {
    const flushed = state.text + state.pendingPreKar + key;
    return {
      state: { text: flushed, pendingPreKar: '', pendingLink: false },
      handled: true,
    };
  }

  // Independent vowel shortcut after pressing 'g' (hasanta/link)
  if (state.pendingLink && key in LINK_VOWEL_MAP) {
    const baseText = state.text.endsWith('্') ? state.text.slice(0, -1) : state.text;
    const vowel = LINK_VOWEL_MAP[key];
    return {
      state: {
        text: baseText + vowel,
        pendingPreKar: '',
        pendingLink: false,
      },
      handled: true,
    };
  }

  const mapped = shiftKey && key in BIJOY_SHIFT_MAP
    ? BIJOY_SHIFT_MAP[key]
    : key in BIJOY_NORMAL_MAP
      ? BIJOY_NORMAL_MAP[key]
      : key in BIJOY_SHIFT_MAP
        ? BIJOY_SHIFT_MAP[key]
        : key;

  // Handle 'g' link (hasanta)
  if (key === 'g' && !shiftKey) {
    return {
      state: {
        text: state.text + '্',
        pendingPreKar: state.pendingPreKar,
        pendingLink: true,
      },
      handled: true,
    };
  }

  // Handle অ + া -> আ
  if (mapped === 'া' && state.text.endsWith('অ')) {
    return {
      state: {
        text: state.text.slice(0, -1) + 'আ',
        pendingPreKar: '',
        pendingLink: false,
      },
      handled: true,
    };
  }

  // Handle Reph (Shift + A -> র্) placed before previous consonant
  if (mapped === 'র্' && state.text.length > 0) {
    const chars = Array.from(state.text);
    const last = chars[chars.length - 1];
    if (isConsonant(last) || ['া', 'ি', 'ী', 'ু', 'ূ', 'ৃ', 'ে', 'ৈ', 'ো', 'ৌ'].includes(last)) {
      let insertIdx = chars.length - 1;
      // Walk back over vowel sign to place reph before the base consonant
      if (['া', 'ি', 'ী', 'ু', 'ূ', 'ৃ', 'ে', 'ৈ', 'ো', 'ৌ'].includes(chars[insertIdx]) && insertIdx > 0) {
        insertIdx -= 1;
      }
      chars.splice(insertIdx, 0, 'র', '্');
      return {
        state: { text: chars.join(''), pendingPreKar: '', pendingLink: false },
        handled: true,
      };
    }
  }

  // Pre-base kar (ি, ে, ৈ) held in pending slot to mirror authentic Bijoy 52 key order
  if (PRE_BASE_KARS.has(mapped)) {
    // If previous char is already a consonant and user typed post-kar style (e.g. ক + ি), accept it cleanly
    return {
      state: {
        text: state.text,
        pendingPreKar: mapped,
        pendingLink: false,
      },
      handled: true,
    };
  }

  // Special case: ে + া = ো, ে + ৌ = ৌ
  if (mapped === 'া' && state.text.endsWith('ে')) {
    return {
      state: {
        text: state.text.slice(0, -1) + 'ো',
        pendingPreKar: '',
        pendingLink: false,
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
      },
      handled: true,
    };
  }

  // When a consonant arrives while pendingPreKar is active: commit consonant + kar
  if (state.pendingPreKar) {
    // If user is building a conjunct (e.g. d + j + g + N -> ক্ষি), attach kar after conjunct completes
    const nextText = state.text + mapped;
    if (mapped === '্' || state.pendingLink) {
      return {
        state: {
          text: nextText,
          pendingPreKar: state.pendingPreKar,
          pendingLink: mapped === '্',
        },
        handled: true,
      };
    }
    return {
      state: {
        text: nextText + state.pendingPreKar,
        pendingPreKar: '',
        pendingLink: false,
      },
      handled: true,
    };
  }

  return {
    state: {
      text: state.text + mapped,
      pendingPreKar: '',
      pendingLink: false,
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
  // ASCII fallback punctuation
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
