import type { Difficulty, TypingMode, UiLang } from '../types.ts';

export const MODE_LABELS: Record<TypingMode, { en: string; bn: string }> = {
  english: { en: 'English', bn: 'ইংরেজি' },
  bijoy52: { en: 'Bijoy 52', bn: 'বিজয় ৫২' },
  unicode: { en: 'Unicode', bn: 'ইউনিকোড' },
};

export const DIFFICULTY_LABELS: Record<Difficulty, { en: string; bn: string; descEn: string; descBn: string }> = {
  easy: {
    en: 'Easy',
    bn: 'সহজ',
    descEn: 'Simple words, minimal punctuation',
    descBn: 'সহজ শব্দ, কম বিরামচিহ্ন',
  },
  medium: {
    en: 'Medium',
    bn: 'মাঝারি',
    descEn: 'Capitalization, natural sentences',
    descBn: 'স্বাভাবিক বাক্য ও সাধারণ যুক্তবর্ণ',
  },
  hard: {
    en: 'Very Hard',
    bn: 'খুব কঠিন',
    descEn: 'Mixed case, numbers, symbols',
    descBn: 'ছোট-বড় অক্ষর, সংখ্যা ও চিহ্ন',
  },
};

export function copy(lang: UiLang) {
  const bn = lang === 'bn';
  return {
    brand: 'LipiType',
    nav: {
      test: bn ? 'টেস্ট' : 'Test',
      game: bn ? 'গেম' : 'Game',
      learn: bn ? 'শিখুন' : 'Learn',
      leaderboard: bn ? 'র‍্যাংকিং' : 'Rankings',
      tips: bn ? 'টিপস' : 'Tips',
    },
    auth: {
      signIn: bn ? 'সাইন ইন' : 'Sign In',
      signOut: bn ? 'সাইন আউট' : 'Sign Out',
      guestNote: bn
        ? 'লগইন ছাড়াই প্র্যাকটিস করুন। লিডারবোর্ডে স্কোর রাখতে Google দিয়ে সাইন ইন করুন।'
        : 'Practice freely as a guest. Sign in with Google to save scores and join the leaderboard.',
      signingIn: bn ? 'সংযুক্ত হচ্ছে...' : 'Signing in...',
    },
    toolbar: {
      mode: bn ? 'মোড' : 'Mode',
      difficulty: bn ? 'কঠিনত্ব' : 'Level',
      duration: bn ? 'সময়' : 'Time',
      input: bn ? 'কিবোর্ড' : 'Input',
      builtin: bn ? 'বিল্ট-ইন ম্যাপার' : 'Built-in Mapper',
      system: bn ? 'সিস্টেম সফটওয়্যার' : 'System Software',
      minShort: (m: number) => (bn ? `${toBnDigits(m)} মি.` : `${m} min`),
      newPassage: bn ? 'নতুন লেখা' : 'New Text',
    },
    test: {
      heroHint: bn
        ? 'টাইপ শুরু করলেই সময় গণনা শুরু হবে — প্রতিবার স্বয়ংক্রিয়ভাবে নতুন লেখা আসে।'
        : 'Timer starts on your first keystroke — every session loads fresh, non-repeating text.',
      loadingPassage: bn ? 'নতুন লেখা তৈরি হচ্ছে...' : 'Generating a fresh passage...',
      passageError: bn ? 'নতুন লেখা আনা যায়নি।' : 'Could not load a fresh passage.',
      retry: bn ? 'আবার চেষ্টা করুন' : 'Retry',
      restart: bn ? 'পুনরায় শুরু' : 'Restart',
      clickToFocus: bn ? 'এখানে ক্লিক করে টাইপ শুরু করুন...' : 'Click here and start typing...',
      pendingKar: bn ? 'অপেক্ষমাণ কার' : 'Pending vowel sign',
      openNewTab: bn ? 'নতুন ট্যাবে খুলুন' : 'Open in new tab',
      dismiss: bn ? 'বন্ধ করুন' : 'Dismiss',
      liveWpm: bn ? 'WPM' : 'WPM',
      liveRaw: bn ? 'র WPM' : 'Raw',
      liveAcc: bn ? 'সঠিকতা' : 'Accuracy',
      liveTime: bn ? 'বাকি সময়' : 'Time Left',
      liveErr: bn ? 'ভুল' : 'Errors',
      inputHintBijoyBuiltin: bn
        ? 'বিল্ট-ইন বিজয় ৫২ চালু — ইংরেজি কিবোর্ডে টাইপ করুন (যেমন: d+j = কি, j+g+Shift+N = ক্ষ)।'
        : 'Built-in Bijoy 52 active — type on standard English keys (e.g., d+j = কি, j+g+Shift+N = ক্ষ).',
      inputHintUnicodeBuiltin: bn
        ? 'বিল্ট-ইন ফোনেটিক ইউনিকোড চালু — উচ্চারণ অনুযায়ী লিখুন (যেমন: ami bangla = আমি বাংলা)।'
        : 'Built-in Phonetic Unicode active — type phonetically (e.g., ami bangla = আমি বাংলা).',
      inputHintSystem: bn
        ? 'সিস্টেম সফটওয়্যার মোড — আপনার পিসির বিজয় ৫২, অভ্র বা উইন্ডোজ বাংলা চালু রাখুন।'
        : 'System software mode — enable your installed Bijoy 52 Unicode, Avro, or OS Bangla keyboard.',
      toggleKb: bn ? 'কিবোর্ড গাইড' : 'Key Guide',
    },
    result: {
      title: bn ? 'টেস্ট সম্পন্ন' : 'Session Complete',
      personalBest: bn ? 'নতুন ব্যক্তিগত রেকর্ড' : 'New Personal Best',
      netWpm: bn ? 'নিট WPM' : 'Net WPM',
      rawWpm: bn ? 'র WPM' : 'Raw WPM',
      accuracy: bn ? 'সঠিকতা' : 'Accuracy',
      characters: bn ? 'অক্ষর (সঠিক / ভুল)' : 'Chars (Correct / Error)',
      weakKeys: bn ? 'যেসব কী-তে বেশি ভুল হয়েছে' : 'Weak Keys to Practice',
      noWeakKeys: bn ? 'চমৎকার! কোনো নির্দিষ্ট কী-তে বারবার ভুল হয়নি।' : 'Clean run! No recurring weak keys detected.',
      saved: bn ? 'লিডারবোর্ড ও ইতিহাসে সংরক্ষিত' : 'Saved to History & Leaderboard',
      saving: bn ? 'সংরক্ষণ হচ্ছে...' : 'Saving score...',
      savePrompt: bn ? 'স্কোর সংরক্ষণ করতে সাইন ইন করুন' : 'Sign in to save score',
      nextFresh: bn ? 'পরবর্তী নতুন লেখা' : 'Next Fresh Passage',
      repeatSame: bn ? 'একই লেখায় আবার' : 'Retry Same Text',
      viewCertificate: bn ? 'সার্টিফিকেট ও প্রিন্ট' : 'Certificate & Print',
      curveLabel: bn ? 'সময় অনুযায়ী গতি (WPM)' : 'Speed Over Time (WPM)',
    },
    learn: {
      title: bn ? 'ধাপে ধাপে টাইপিং শিক্ষা' : 'Structured Typing Lab',
      subtitle: bn
        ? 'ইংরেজি, বিজয় ৫২ এবং ইউনিকোড লেআউটের মৌলিক থেকে যুক্তবর্ণ ও সংখ্যা পর্যন্ত অনুশীলন করুন।'
        : 'Master home row, vowel signs, conjuncts, numbers, and symbols with live key highlighting.',
      lessons: bn ? 'লেসন তালিকা' : 'Lessons',
      completed: bn ? 'সম্পন্ন' : 'Completed',
      nextKey: bn ? 'পরবর্তী কী' : 'Next Key',
      shiftKey: bn ? 'Shift ধরে চাপুন' : 'Hold Shift',
      finger: bn ? 'আঙুল' : 'Finger',
      markComplete: bn ? 'সম্পন্ন হিসেবে চিহ্নিত' : 'Mark Complete',
      lessonDoneMsg: bn ? 'লেসন সম্পন্ন হয়েছে! পরবর্তী লেসনে এগিয়ে যান।' : 'Lesson completed! Move to the next drill.',
      resetDrill: bn ? 'রিসেট' : 'Reset',
      practiceNext: bn ? 'পরবর্তী লেসন' : 'Next Lesson',
      normalLayer: bn ? 'সাধারণ লেয়ার' : 'Normal Layer',
      shiftLayer: bn ? 'Shift লেয়ার' : 'Shift Layer',
    },
    leaderboard: {
      title: bn ? 'লিডারবোর্ড ও অগ্রগতি' : 'Leaderboard & Progress',
      subtitle: bn
        ? 'বৈশ্বিক র‍্যাংকিংয়ের সাথে নিজের গতির উন্নতি তুলনা করুন।'
        : 'Compare top global runs and monitor your personal WPM trajectory over time.',
      tabGlobal: bn ? 'বৈশ্বিক র‍্যাংকিং' : 'Global Rankings',
      tabPersonal: bn ? 'আমার অগ্রগতি' : 'My Progress',
      rank: bn ? 'ক্রম' : 'Rank',
      player: bn ? 'টাইপিস্ট' : 'Typist',
      mode: bn ? 'মোড' : 'Mode',
      level: bn ? 'লেভেল' : 'Level',
      duration: bn ? 'সময়' : 'Time',
      wpm: bn ? 'WPM' : 'WPM',
      accuracy: bn ? 'সঠিকতা' : 'Accuracy',
      date: bn ? 'তারিখ' : 'Date',
      emptyGlobal: bn
        ? 'এই ফিল্টারে এখনো কোনো স্কোর নেই। প্রথম রেকর্ড গড়ুন!'
        : 'No scores for this filter yet. Set the first benchmark!',
      emptyPersonal: bn
        ? 'আপনার ব্যক্তিগত ইতিহাস দেখতে সাইন ইন করে প্রথম টেস্ট সম্পন্ন করুন।'
        : 'Sign in and complete a test to build your personal progress chart.',
      totalTests: bn ? 'মোট টেস্ট' : 'Total Tests',
      bestWpm: bn ? 'সর্বোচ্চ WPM' : 'Best WPM',
      avgAccuracy: bn ? 'গড় সঠিকতা' : 'Avg Accuracy',
      recentHistory: bn ? 'সাম্প্রতিক সেশন' : 'Recent Sessions',
      trendTitle: bn ? 'সময়ের সাথে WPM প্রবণতা' : 'WPM Progress Over Time',
      allLevels: bn ? 'সব লেভেল' : 'All Levels',
      allTimes: bn ? 'সব সময়' : 'All Times',
      loading: bn ? 'তথ্য লোড হচ্ছে...' : 'Loading rankings...',
      startTestCta: bn ? 'টেস্ট শুরু করুন' : 'Start a Test',
      errorLoad: bn ? 'র‍্যাংকিং লোড করতে সমস্যা হয়েছে।' : 'Could not load rankings right now.',
    },
    tips: {
      title: bn ? 'স্পিড কোচ ও নিয়মিত টিপস' : 'Speed Coach & Live Tips',
      subtitle: bn
        ? 'আপনার WPM, সঠিকতা ও ভুল কী বিশ্লেষণ করে নিয়মিত নতুন অনুশীলন টিপস পান।'
        : 'Get freshly tailored drills and technique updates tuned to your speed, accuracy, and weak keys.',
      refresh: bn ? 'নতুন টিপস আনুন' : 'Refresh Tips',
      refreshing: bn ? 'আপডেট হচ্ছে...' : 'Updating tips...',
      practiceDrill: bn ? 'এই ড্রিল প্র্যাকটিস করুন' : 'Practice This Drill',
      drillActive: bn ? 'ড্রিল বক্স' : 'Quick Drill',
      closeDrill: bn ? 'বন্ধ করুন' : 'Close',
      error: bn ? 'নতুন টিপস লোড করা যায়নি।' : 'Could not fetch updated tips.',
      updatedLabel: bn ? 'আপডেট হয়েছে' : 'Updated',
      basedOn: bn ? 'আপনার সাম্প্রতিক গড়' : 'Based on your stats',
      starterTipsNote: bn
        ? 'আরও ব্যক্তিগত টিপস পেতে “নতুন টিপস আনুন” বাটনে ক্লিক করুন।'
        : 'Click “Refresh Tips” anytime for a fresh AI-generated coaching set.',
    },
  };
}

export function toBnDigits(input: string | number): string {
  const map: Record<string, string> = {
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
  return String(input).replace(/[0-9]/g, (d) => map[d] || d);
}
