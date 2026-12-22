// Built-in Phonetic Bangla Unicode mapper (Avro-inspired) so learners can type Bangla Unicode
// directly in the browser without installing external IME software.

interface Rule {
  roman: string;
  bangla: string;
  isVowel?: boolean;
  kar?: string;
}

// Ordered longest-match first so conjuncts and aspirated consonants win over single letters.
const PHONETIC_RULES: Rule[] = [
  // Multi-char conjuncts & special sequences
  { roman: 'ksh', bangla: 'ক্ষ' },
  { roman: 'kkh', bangla: 'ক্ষ' },
  { roman: 'jNG', bangla: 'জ্ঞ' },
  { roman: 'ngkh', bangla: 'ঙ্খ' },
  { roman: 'nggh', bangla: 'ঙ্ঘ' },
  { roman: 'ngg', bangla: 'ঙ্গ' },
  { roman: 'ngk', bangla: 'ঙ্ক' },
  { roman: 'cch', bangla: 'চ্ছ' },
  { roman: 'chh', bangla: 'ছ' },
  { roman: 'STh', bangla: 'ষ্ঠ' },
  { roman: 'sth', bangla: 'স্থ' },
  { roman: 'ndh', bangla: 'ন্ধ' },
  { roman: 'nth', bangla: 'ন্থ' },
  { roman: 'nTh', bangla: 'ণ্ঠ' },
  { roman: 'nDh', bangla: 'ণ্ঢ' },
  { roman: 'shw', bangla: 'শ্ব' },
  { roman: 'shr', bangla: 'শ্র' },
  { roman: 'shl', bangla: 'শ্ল' },
  { roman: 'dhw', bangla: 'ধ্ব' },
  { roman: 'dhr', bangla: 'ধ্র' },
  { roman: 'bhr', bangla: 'ভ্র' },
  { roman: 'ddh', bangla: 'দ্ধ' },
  { roman: 'mbh', bangla: 'ম্ভ' },
  { roman: 'rri', bangla: 'ঋ', isVowel: true, kar: 'ৃ' },

  // Two-char aspirated consonants & unambiguous conjuncts
  { roman: 'kh', bangla: 'খ' },
  { roman: 'gh', bangla: 'ঘ' },
  { roman: 'ch', bangla: 'ছ' },
  { roman: 'jh', bangla: 'ঝ' },
  { roman: 'gg', bangla: 'জ্ঞ' },
  { roman: 'GG', bangla: 'জ্ঞ' },
  { roman: 'ng', bangla: 'ং' },
  { roman: 'Ng', bangla: 'ঙ' },
  { roman: 'NG', bangla: 'ঞ' },
  { roman: 'NY', bangla: 'ঞ' },
  { roman: 'Th', bangla: 'ঠ' },
  { roman: 'Dh', bangla: 'ঢ' },
  { roman: 'th', bangla: 'থ' },
  { roman: 'dh', bangla: 'ধ' },
  { roman: 'ph', bangla: 'ফ' },
  { roman: 'bh', bangla: 'ভ' },
  { roman: 'sh', bangla: 'শ' },
  { roman: 'Sh', bangla: 'ষ' },
  { roman: 'rr', bangla: 'ড়' },
  { roman: 'Rh', bangla: 'ঢ়' },
  { roman: 'rh', bangla: 'ড়' },
  { roman: 'kt', bangla: 'ক্ত' },
  { roman: 'kr', bangla: 'ক্র' },
  { roman: 'kl', bangla: 'ক্ল' },
  { roman: 'gr', bangla: 'গ্র' },
  { roman: 'gl', bangla: 'গ্ল' },
  { roman: 'gn', bangla: 'গ্ন' },
  { roman: 'tt', bangla: 'ত্ত' },
  { roman: 'tr', bangla: 'ত্র' },
  { roman: 'tw', bangla: 'ত্ব' },
  { roman: 'dd', bangla: 'দ্দ' },
  { roman: 'dr', bangla: 'দ্র' },
  { roman: 'dw', bangla: 'দ্ব' },
  { roman: 'nt', bangla: 'ন্ত' },
  { roman: 'nd', bangla: 'ন্দ' },
  { roman: 'nT', bangla: 'ন্ট' },
  { roman: 'nD', bangla: 'ন্ড' },
  { roman: 'nn', bangla: 'ন্ন' },
  { roman: 'nm', bangla: 'ন্ম' },
  { roman: 'ns', bangla: 'ন্স' },
  { roman: 'pr', bangla: 'প্র' },
  { roman: 'pl', bangla: 'প্ল' },
  { roman: 'pt', bangla: 'প্ত' },
  { roman: 'pp', bangla: 'প্প' },
  { roman: 'bd', bangla: 'ব্দ' },
  { roman: 'br', bangla: 'ব্র' },
  { roman: 'bl', bangla: 'ব্ল' },
  { roman: 'bw', bangla: 'ব্ব' },
  { roman: 'mp', bangla: 'ম্প' },
  { roman: 'mb', bangla: 'ম্ব' },
  { roman: 'mm', bangla: 'ম্ম' },
  { roman: 'll', bangla: 'ল্ল' },
  { roman: 'st', bangla: 'স্ত' },
  { roman: 'sr', bangla: 'স্র' },
  { roman: 'sp', bangla: 'স্প' },
  { roman: 'sk', bangla: 'স্ক' },
  { roman: 'sm', bangla: 'স্ম' },
  { roman: 'sn', bangla: 'স্ন' },
  { roman: 'sw', bangla: 'স্ব' },
  { roman: 'sT', bangla: 'স্ট' },
  { roman: 'ST', bangla: 'ষ্ট' },
  { roman: 'OI', bangla: 'ঐ', isVowel: true, kar: 'ৈ' },
  { roman: 'OU', bangla: 'ঔ', isVowel: true, kar: 'ৌ' },
  { roman: 'oi', bangla: 'ঐ', isVowel: true, kar: 'ৈ' },
  { roman: 'ou', bangla: 'ঔ', isVowel: true, kar: 'ৌ' },
  { roman: 'ee', bangla: 'ঈ', isVowel: true, kar: 'ী' },
  { roman: 'oo', bangla: 'উ', isVowel: true, kar: 'ু' },
  { roman: 'aa', bangla: 'আ', isVowel: true, kar: 'া' },
  { roman: '^^', bangla: 'ঁ' },
  { roman: '::', bangla: 'ঃ' },

  // Single chars
  { roman: 'k', bangla: 'ক' },
  { roman: 'g', bangla: 'গ' },
  { roman: 'c', bangla: 'চ' },
  { roman: 'j', bangla: 'জ' },
  { roman: 'T', bangla: 'ট' },
  { roman: 'D', bangla: 'ড' },
  { roman: 'N', bangla: 'ণ' },
  { roman: 't', bangla: 'ত' },
  { roman: 'd', bangla: 'দ' },
  { roman: 'n', bangla: 'ন' },
  { roman: 'p', bangla: 'প' },
  { roman: 'f', bangla: 'ফ' },
  { roman: 'b', bangla: 'ব' },
  { roman: 'v', bangla: 'ভ' },
  { roman: 'm', bangla: 'ম' },
  { roman: 'z', bangla: 'য' },
  { roman: 'r', bangla: 'র' },
  { roman: 'l', bangla: 'ল' },
  { roman: 'S', bangla: 'শ' },
  { roman: 's', bangla: 'স' },
  { roman: 'h', bangla: 'হ' },
  { roman: 'R', bangla: 'ড়' },
  { roman: 'y', bangla: 'য়' },
  { roman: 'Y', bangla: 'য়' },
  { roman: 'q', bangla: 'ক' },
  { roman: 'x', bangla: 'ক্স' },
  { roman: 'Z', bangla: '্য' },

  // Vowels
  { roman: 'o', bangla: 'অ', isVowel: true, kar: '' },
  { roman: 'a', bangla: 'আ', isVowel: true, kar: 'া' },
  { roman: 'i', bangla: 'ই', isVowel: true, kar: 'ি' },
  { roman: 'I', bangla: 'ঈ', isVowel: true, kar: 'ী' },
  { roman: 'u', bangla: 'উ', isVowel: true, kar: 'ু' },
  { roman: 'U', bangla: 'ঊ', isVowel: true, kar: 'ূ' },
  { roman: 'e', bangla: 'এ', isVowel: true, kar: 'ে' },
  { roman: 'E', bangla: 'এ', isVowel: true, kar: 'ে' },
  { roman: 'O', bangla: 'ও', isVowel: true, kar: 'ো' },

  // Punctuation & Bangla digits
  { roman: '`', bangla: '্' },
  { roman: '0', bangla: '০' },
  { roman: '1', bangla: '১' },
  { roman: '2', bangla: '২' },
  { roman: '3', bangla: '৩' },
  { roman: '4', bangla: '৪' },
  { roman: '5', bangla: '৫' },
  { roman: '6', bangla: '৬' },
  { roman: '7', bangla: '৭' },
  { roman: '8', bangla: '৮' },
  { roman: '9', bangla: '৯' },
];

export function transliteratePhoneticWord(romanWord: string): string {
  if (!romanWord) return '';
  let result = '';
  let i = 0;
  let afterConsonant = false;

  while (i < romanWord.length) {
    const ch = romanWord[i];

    // Keep '.' as decimal point right after a digit (e.g. 97.2 -> ৯৭.২); otherwise emit dari (।).
    if (ch === '.') {
      const prevOut = result.length > 0 ? result[result.length - 1] : '';
      const isDecimal = /[0-9০-৯]/.test(prevOut);
      result += isDecimal ? '.' : '।';
      afterConsonant = false;
      i += 1;
      continue;
    }

    // Treat 'w' as ba-phala (্ব) after a consonant, and standalone 'ও' otherwise.
    if (ch === 'w') {
      if (afterConsonant) {
        result += '্ব';
        afterConsonant = true;
      } else {
        result += 'ও';
        afterConsonant = false;
      }
      i += 1;
      continue;
    }

    let matched: Rule | null = null;
    for (const rule of PHONETIC_RULES) {
      if (romanWord.startsWith(rule.roman, i)) {
        // Avoid consuming 'r' in consonant+'rri' sequences (e.g. prri -> পৃ, krri -> কৃ)
        if (
          rule.roman.length === 2 &&
          rule.roman.endsWith('r') &&
          romanWord.startsWith('rri', i + 1)
        ) {
          continue;
        }
        matched = rule;
        break;
      }
    }

    if (!matched) {
      result += ch;
      afterConsonant = false;
      i += 1;
      continue;
    }

    if (matched.isVowel) {
      if (afterConsonant) {
        result += matched.kar ?? '';
      } else {
        result += matched.bangla;
      }
      afterConsonant = false;
    } else {
      result += matched.bangla;
      const isModifier =
        ['ং', 'ঁ', 'ঃ', '্', '।'].includes(matched.bangla) ||
        /^[০-৯]$/.test(matched.bangla);
      afterConsonant = !isModifier;
    }

    i += matched.roman.length;
  }

  return result;
}

export function getPhoneticHintForChar(targetChar: string): string | null {
  if (!targetChar) return null;
  if (targetChar === ' ') return 'Space';
  if (targetChar === '।') return '.';
  if (targetChar === 'ও') return 'O';
  if (targetChar === 'ো') return 'O';
  const found = PHONETIC_RULES.find((r) => r.bangla === targetChar || r.kar === targetChar);
  return found ? found.roman : targetChar;
}
