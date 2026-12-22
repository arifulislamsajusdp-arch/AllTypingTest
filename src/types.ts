export type TypingMode = 'english' | 'bijoy52' | 'unicode';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type InputMethod = 'builtin' | 'system';
export type UiLang = 'bn' | 'en';
export type AppView = 'test' | 'game' | 'learn' | 'leaderboard' | 'tips';
export type DurationSec = 60 | 120 | 180 | 300 | 600;
export type ThemeId = 'midnight' | 'light' | 'forest' | 'ocean';
export type SoundProfile = 'off' | 'mechanical' | 'soft' | 'typewriter';
export type ExamPresetId = 'none' | 'bcs' | 'bank' | 'ntrca';

export interface ExamPreset {
  id: Exclude<ExamPresetId, 'none'>;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
  durationSec: DurationSec;
  minWpm: Record<TypingMode, number>;
  minAccuracy: number;
  strictNoBackspaceDefault: boolean;
}

export interface PassageData {
  title: string;
  text: string;
  topicTag: string;
  wordCount: number;
  passageHash: string;
  mode: TypingMode;
  difficulty: Difficulty;
  durationSec: number;
}

export interface TipItem {
  id: string;
  title: string;
  category: string;
  advice: string;
  drillText: string;
  targetMetric: string;
}

export interface TestResult {
  mode: TypingMode;
  inputMethod: InputMethod;
  difficulty: Difficulty;
  durationSec: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  correctChars: number;
  errorChars: number;
  totalChars: number;
  weakKeys: string[];
  wpmSeries: number[];
  rawWpmSeries?: number[];
  passageTitle: string;
  passageHash: string;
  elapsedSec: number;
  examPreset?: ExamPresetId;
  examPassed?: boolean;
  xpEarned?: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  uiLang: UiLang;
  preferredMode: TypingMode;
  preferredInputMethod: InputMethod;
  completedLessons: string[];
  bestWpm: {
    english: number;
    bijoy52: number;
    unicode: number;
  };
  totalTests: number;
  theme?: ThemeId;
  soundProfile?: SoundProfile;
  dailyGoalMinutes?: number;
  currentStreak?: number;
  longestStreak?: number;
  lastPracticeDate?: string;
  todayMinutes?: number;
  xp?: number;
  earnedBadges?: string[];
  gameBestScore?: {
    english: number;
    bijoy52: number;
    unicode: number;
  };
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SessionRecord {
  id: string;
  uid: string;
  mode: TypingMode;
  inputMethod: InputMethod;
  difficulty: Difficulty;
  durationSec: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  correctChars: number;
  errorChars: number;
  totalChars: number;
  weakKeys: string[];
  wpmSeries: number[];
  passageTitle: string;
  passageHash: string;
  createdAtMs: number;
}

export interface LeaderboardEntry {
  id: string;
  uid: string;
  displayName: string;
  photoURL?: string;
  mode: TypingMode;
  difficulty: Difficulty;
  durationSec: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  createdAtMs: number;
}

export interface CertificateRecord {
  certId: string;
  uid: string;
  recipientName: string;
  mode: TypingMode;
  difficulty: Difficulty;
  durationSec: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  tier: string;
  isExamPass: boolean;
  issuedAtMs: number;
}

export interface LessonItem {
  id: string;
  mode: TypingMode;
  order: number;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  keysFocus: string[];
  drillText: string;
  level: Difficulty;
}

export interface GamificationSnapshot {
  currentStreak: number;
  longestStreak: number;
  lastPracticeDate: string;
  todayMinutes: number;
  dailyGoalMinutes: number;
  xp: number;
  earnedBadges: string[];
  gameBestScore: {
    english: number;
    bijoy52: number;
    unicode: number;
  };
}
