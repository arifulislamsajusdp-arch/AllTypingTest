import type { GamificationSnapshot, TestResult, TypingMode, UserProfile } from '../types.ts';

export interface BadgeDef {
  id: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  icon: 'flag' | 'flame' | 'zap' | 'target' | 'award' | 'gamepad' | 'briefcase' | 'crown';
}

export const BADGE_DEFS: BadgeDef[] = [
  {
    id: 'first_test',
    titleEn: 'First Step',
    titleBn: 'প্রথম ধাপ',
    descEn: 'Complete your first typing test',
    descBn: 'প্রথম টাইপিং টেস্ট সম্পন্ন করুন',
    icon: 'flag',
  },
  {
    id: 'streak_7',
    titleEn: '7-Day Streak',
    titleBn: '৭ দিনের ধারাবাহিকতা',
    descEn: 'Practice 7 consecutive days',
    descBn: 'টানা ৭ দিন অনুশীলন করুন',
    icon: 'flame',
  },
  {
    id: 'speed_50',
    titleEn: 'Swift Hands',
    titleBn: 'দ্রুতগতি (৫০+)',
    descEn: 'Reach 50+ Net WPM in any mode',
    descBn: 'যেকোনো মোডে ৫০+ নিট WPM অর্জন করুন',
    icon: 'zap',
  },
  {
    id: 'accuracy_98',
    titleEn: 'Sharp Eye',
    titleBn: 'নির্ভুলতা ৯৮%+',
    descEn: 'Finish a test with 98%+ accuracy',
    descBn: '৯৮% বা তার বেশি সঠিকতায় টেস্ট শেষ করুন',
    icon: 'target',
  },
  {
    id: 'bijoy_pro',
    titleEn: 'Bijoy Master',
    titleBn: 'বিজয় মাস্টার',
    descEn: 'Score 30+ WPM in Bijoy 52',
    descBn: 'বিজয় ৫২ মোডে ৩০+ WPM অর্জন করুন',
    icon: 'award',
  },
  {
    id: 'unicode_pro',
    titleEn: 'Unicode Pro',
    titleBn: 'ইউনিকোড প্রো',
    descEn: 'Score 30+ WPM in Bangla Unicode',
    descBn: 'বাংলা ইউনিকোডে ৩০+ WPM অর্জন করুন',
    icon: 'crown',
  },
  {
    id: 'exam_ready',
    titleEn: 'Exam Ready',
    titleBn: 'পরীক্ষায় উত্তীর্ণ',
    descEn: 'Pass a BCS, Bank, or NTRCA mock exam',
    descBn: 'যেকোনো সরকারি চাকরি মক পরীক্ষায় উত্তীর্ণ হোন',
    icon: 'briefcase',
  },
  {
    id: 'game_ace',
    titleEn: 'Rain Catcher',
    titleBn: 'গেম চ্যাম্পিয়ন',
    descEn: 'Score 500+ points in Word Rain',
    descBn: 'ওয়ার্ড রেইন গেমে ৫০০+ স্কোর করুন',
    icon: 'gamepad',
  },
];

const GUEST_STORAGE_KEY = 'lipitype_gamification_v1';

export function todayDateStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return todayDateStr(d);
}

export function defaultGamification(): GamificationSnapshot {
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastPracticeDate: '',
    todayMinutes: 0,
    dailyGoalMinutes: 10,
    xp: 0,
    earnedBadges: [],
    gameBestScore: { english: 0, bijoy52: 0, unicode: 0 },
  };
}

export function loadGuestGamification(): GamificationSnapshot {
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return defaultGamification();
    const parsed = JSON.parse(raw) as Partial<GamificationSnapshot>;
    const today = todayDateStr();
    return {
      currentStreak: Number(parsed.currentStreak || 0),
      longestStreak: Number(parsed.longestStreak || 0),
      lastPracticeDate: typeof parsed.lastPracticeDate === 'string' ? parsed.lastPracticeDate : '',
      todayMinutes: parsed.lastPracticeDate === today ? Number(parsed.todayMinutes || 0) : 0,
      dailyGoalMinutes: Math.max(5, Math.min(120, Number(parsed.dailyGoalMinutes || 10))),
      xp: Number(parsed.xp || 0),
      earnedBadges: Array.isArray(parsed.earnedBadges) ? parsed.earnedBadges.map(String).slice(0, 30) : [],
      gameBestScore: {
        english: Number(parsed.gameBestScore?.english || 0),
        bijoy52: Number(parsed.gameBestScore?.bijoy52 || 0),
        unicode: Number(parsed.gameBestScore?.unicode || 0),
      },
    };
  } catch {
    return defaultGamification();
  }
}

export function saveGuestGamification(snap: GamificationSnapshot): void {
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage errors
  }
}

export function extractGamificationFromProfile(profile: UserProfile | null): GamificationSnapshot {
  if (!profile) return loadGuestGamification();
  const today = todayDateStr();
  return {
    currentStreak: Number(profile.currentStreak || 0),
    longestStreak: Number(profile.longestStreak || 0),
    lastPracticeDate: profile.lastPracticeDate || '',
    todayMinutes: profile.lastPracticeDate === today ? Number(profile.todayMinutes || 0) : 0,
    dailyGoalMinutes: Math.max(5, Math.min(120, Number(profile.dailyGoalMinutes || 10))),
    xp: Number(profile.xp || 0),
    earnedBadges: Array.isArray(profile.earnedBadges) ? profile.earnedBadges.slice(0, 30) : [],
    gameBestScore: {
      english: Number(profile.gameBestScore?.english || 0),
      bijoy52: Number(profile.gameBestScore?.bijoy52 || 0),
      unicode: Number(profile.gameBestScore?.unicode || 0),
    },
  };
}

export function computeXpForTest(result: TestResult): number {
  const base = Math.max(10, Math.round(result.elapsedSec / 6));
  const speedBonus = Math.min(60, Math.round(result.wpm * 0.7));
  const accBonus = result.accuracy >= 98 ? 25 : result.accuracy >= 95 ? 15 : result.accuracy >= 90 ? 8 : 0;
  const examBonus = result.examPassed ? 40 : 0;
  return base + speedBonus + accBonus + examBonus;
}

export function getLevelInfo(xp: number): { level: number; currentXp: number; nextLevelXp: number; pct: number } {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(Math.sqrt(safeXp / 100)) + 1;
  const prevFloor = Math.pow(level - 1, 2) * 100;
  const nextFloor = Math.pow(level, 2) * 100;
  const currentXp = safeXp - prevFloor;
  const nextLevelXp = Math.max(100, nextFloor - prevFloor);
  const pct = Math.min(100, Math.round((currentXp / nextLevelXp) * 100));
  return { level, currentXp, nextLevelXp, pct };
}

export function applyTestToGamification(
  current: GamificationSnapshot,
  result: TestResult,
): { next: GamificationSnapshot; xpEarned: number; newBadges: string[] } {
  const today = todayDateStr();
  const yesterday = yesterdayDateStr();

  let currentStreak = current.currentStreak;
  if (current.lastPracticeDate === today) {
    currentStreak = Math.max(1, currentStreak);
  } else if (current.lastPracticeDate === yesterday) {
    currentStreak = currentStreak + 1;
  } else {
    currentStreak = 1;
  }
  const longestStreak = Math.max(current.longestStreak, currentStreak);
  const minutesAdded = Math.max(0.5, result.elapsedSec / 60);
  const prevToday = current.lastPracticeDate === today ? current.todayMinutes : 0;
  const todayMinutes = Math.round((prevToday + minutesAdded) * 10) / 10;

  const xpEarned = computeXpForTest(result);
  const nextXp = Math.min(10_000_000, current.xp + xpEarned);

  const badgeSet = new Set(current.earnedBadges);
  const beforeSize = badgeSet.size;
  badgeSet.add('first_test');
  if (currentStreak >= 7) badgeSet.add('streak_7');
  if (result.wpm >= 50) badgeSet.add('speed_50');
  if (result.accuracy >= 98 && result.totalChars >= 40) badgeSet.add('accuracy_98');
  if (result.mode === 'bijoy52' && result.wpm >= 30) badgeSet.add('bijoy_pro');
  if (result.mode === 'unicode' && result.wpm >= 30) badgeSet.add('unicode_pro');
  if (result.examPassed) badgeSet.add('exam_ready');

  const earnedBadges = [...badgeSet].slice(0, 30);
  const newBadges = earnedBadges.length > beforeSize
    ? earnedBadges.filter((b) => !current.earnedBadges.includes(b))
    : [];

  return {
    next: {
      ...current,
      currentStreak,
      longestStreak,
      lastPracticeDate: today,
      todayMinutes,
      xp: nextXp,
      earnedBadges,
    },
    xpEarned,
    newBadges,
  };
}

export function applyGameToGamification(
  current: GamificationSnapshot,
  mode: TypingMode,
  score: number,
  wordsCleared: number,
): { next: GamificationSnapshot; xpEarned: number; isHighScore: boolean; newBadges: string[] } {
  const today = todayDateStr();
  const yesterday = yesterdayDateStr();

  let currentStreak = current.currentStreak;
  if (current.lastPracticeDate === today) {
    currentStreak = Math.max(1, currentStreak);
  } else if (current.lastPracticeDate === yesterday) {
    currentStreak = currentStreak + 1;
  } else {
    currentStreak = 1;
  }
  const longestStreak = Math.max(current.longestStreak, currentStreak);
  const prevToday = current.lastPracticeDate === today ? current.todayMinutes : 0;
  const todayMinutes = Math.round((prevToday + Math.max(0.5, wordsCleared * 0.08)) * 10) / 10;

  const xpEarned = Math.min(120, Math.max(8, Math.round(score / 15)));
  const prevBest = current.gameBestScore?.[mode] ?? 0;
  const isHighScore = score > prevBest;
  const gameBestScore = {
    english: current.gameBestScore?.english ?? 0,
    bijoy52: current.gameBestScore?.bijoy52 ?? 0,
    unicode: current.gameBestScore?.unicode ?? 0,
    [mode]: Math.max(prevBest, score),
  };

  const badgeSet = new Set(current.earnedBadges);
  if (score >= 500) badgeSet.add('game_ace');
  if (currentStreak >= 7) badgeSet.add('streak_7');
  const earnedBadges = [...badgeSet].slice(0, 30);
  const newBadges = earnedBadges.filter((b) => !current.earnedBadges.includes(b));

  return {
    next: {
      ...current,
      currentStreak,
      longestStreak,
      lastPracticeDate: today,
      todayMinutes,
      xp: Math.min(10_000_000, current.xp + xpEarned),
      earnedBadges,
      gameBestScore,
    },
    xpEarned,
    isHighScore,
    newBadges,
  };
}
