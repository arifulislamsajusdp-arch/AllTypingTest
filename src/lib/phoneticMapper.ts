// Built-in Phonetic Bangla Unicode mapper (Avro-inspired) so learners can type Bangla Unicode
// directly in the browser without installing external IME software.

interface Rule {
  roman: string;
  bangla: string;
  isVowel?: boolean;
  kar?: string;
}

// Ordered longest-match first
const PHONETIC_RULES: Rule[] = [
  // Common conjunct / multi-char shortcuts
  { roman: 'ksh', bangla: 'ক্ষ' },
  { roman: 'kh', bangla: 'খ' },
  { roman: 'gh', bangla: 'ঘ' },
  { roman: 'ch', bangla: 'ছ' },
  { roman: 'jh', bangla: 'ঝ' },
  { roman: 'ng', bangla: 'ং' },
  { roman: 'Ng', bangla: 'ঙ' },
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
  { roman: 'OI', bangla: 'ঐ', isVowel: true, kar: 'ৈ' },
  { roman: 'OU', bangla: 'ঔ', isVowel: true, kar: 'ৌ' },
  { roman: 'oi', bangla: 'ঐ', isVowel: true, kar: 'ৈ' },
  { roman: 'ou', bangla: 'ঔ', isVowel: true, kar: 'ৌ' },
  { roman: 'ee', bangla: 'ঈ', isVowel: true, kar: 'ী' },
  { roman: 'oo', bangla: 'উ', isVowel: true, kar: 'ু' },
  { roman: 'aa', bangla: 'আ', isVowel: true, kar: 'া' },
  { roman: 'rri', bangla: 'ঋ', isVowel: true, kar: 'ৃ' },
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
  { roman: 'w', bangla: 'ও', isVowel: true, kar: 'ো' },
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
  { roman: '.', bangla: '।' },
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
    let matched: Rule | null = null;
    for (const rule of PHONETIC_RULES) {
      if (romanWord.startsWith(rule.roman, i)) {
        matched = rule;
        break;
      }
    }

    if (!matched) {
      const ch = romanWord[i];
      result += ch;
      afterConsonant = false;
      i += 1;
      continue;
    }

    if (matched.isVowel) {
      if (afterConsonant) {
        result += matched.kar ?? '';
        afterConsonant = false;
      } else {
        result += matched.bangla;
        afterConsonant = false;
      }
    } else {
      result += matched.bangla;
      // Treat pure consonants as eligible for following vowel kar signs
      const isModifier = ['ং', 'ঁ', 'ঃ', '্', '্য', '।'].includes(matched.bangla) || /^[০-৯]$/.test(matched.bangla);
      afterConsonant = !isModifier;
    }

    i += matched.roman.length;
  }

  return result;
}

export function getPhoneticHintForChar(targetChar: string): string | null {
  if (!targetChar) return null;
  if (targetChar === ' ') return 'Space';
  const found = PHONETIC_RULES.find((r) => r.bangla === targetChar || r.kar === targetChar);
  return found ? found.roman : targetChar;
}
