export type TypingMode = 'english' | 'bijoy52' | 'unicode';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type InputMethod = 'builtin' | 'system';
export type UiLang = 'bn' | 'en';
export type AppView = 'test' | 'learn' | 'leaderboard' | 'tips';
export type DurationSec = 60 | 120 | 180 | 300;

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
  passageTitle: string;
  passageHash: string;
  elapsedSec: number;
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
