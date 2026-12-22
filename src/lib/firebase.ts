import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  CertificateRecord,
  Difficulty,
  GamificationSnapshot,
  InputMethod,
  LeaderboardEntry,
  SessionRecord,
  SoundProfile,
  TestResult,
  ThemeId,
  TypingMode,
  UiLang,
  UserProfile,
} from '../types.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function mapAuthErrorMessage(err: unknown, lang: UiLang): { message: string; showOpenNewTab: boolean } {
  const bn = lang === 'bn';
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/popup-blocked') {
    return {
      message: bn
        ? 'ব্রাউজার Google লগইন পপআপ ব্লক করেছে। পপআপ অনুমতি দিন অথবা নিচের লিংক দিয়ে নতুন ট্যাবে অ্যাপটি খুলে লগইন করুন।'
        : 'Your browser blocked the Google sign-in popup. Allow popups or open the app in a new tab to sign in.',
      showOpenNewTab: true,
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      message: bn
        ? `এই ডোমেইন (${host}) Firebase-এ অনুমোদিত নয়। Firebase Console → Authentication → Settings → Authorized domains-এ "${host}" যোগ করুন অথবা নিচের নতুন ট্যাবে খুলুন।`
        : `This domain (${host}) is not authorized for Google Sign-In yet. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`,
      showOpenNewTab: true,
    };
  }
  if (code === 'auth/operation-not-allowed') {
    return {
      message: bn
        ? 'Firebase Console → Authentication → Sign-in method থেকে Google প্রোভাইডার চালু (Enable) করুন।'
        : 'Enable Google Sign-In under Firebase Console → Authentication → Sign-in method.',
      showOpenNewTab: false,
    };
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      message: bn
        ? 'Google লগইন উইন্ডো বন্ধ করা হয়েছে। লগইন করতে আবার সাইন ইন বাটনে ক্লিক করুন।'
        : 'Sign-in window was closed. Click Sign In again when ready.',
      showOpenNewTab: true,
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      message: bn
        ? 'নেটওয়ার্ক সমস্যার কারণে Google লগইন সম্পন্ন হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
        : 'Network error during Google Sign-In. Check your connection and try again.',
      showOpenNewTab: false,
    };
  }
  if (code === 'auth/web-storage-unsupported' || code === 'auth/third-party-cookie-blocked') {
    return {
      message: bn
        ? 'প্রিভিউ ফ্রেমে থার্ড-পার্টি কুকি ব্লক থাকায় লগইন হচ্ছে না। নতুন ট্যাবে অ্যাপটি খুলে লগইন করুন।'
        : 'Cookies are restricted inside this embedded preview. Open the app in a new tab to sign in with Google.',
      showOpenNewTab: true,
    };
  }
  const fallback = err instanceof Error ? err.message : String(err);
  return {
    message: bn ? `লগইন করা যায়নি (${code || fallback})। নতুন ট্যাবে খুলে আবার চেষ্টা করুন।` : `Sign-in failed (${code || fallback}).`,
    showOpenNewTab: true,
  };
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function safeDisplayName(user: User): string {
  const raw = (user.displayName || user.email?.split('@')[0] || 'Typist').trim();
  return raw.slice(0, 50) || 'Typist';
}

function safePhotoUrl(user: User): string {
  return (user.photoURL || '').slice(0, 400);
}

function timestampToMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        ...data,
        completedLessons: Array.isArray(data.completedLessons) ? data.completedLessons : [],
        bestWpm: data.bestWpm || { english: 0, bijoy52: 0, unicode: 0 },
        totalTests: Number(data.totalTests || 0),
      };
    }

    const freshProfile: UserProfile = {
      uid: user.uid,
      displayName: safeDisplayName(user),
      photoURL: safePhotoUrl(user),
      uiLang: 'bn',
      preferredMode: 'english',
      preferredInputMethod: 'builtin',
      completedLessons: [],
      bestWpm: {
        english: 0,
        bijoy52: 0,
        unicode: 0,
      },
      totalTests: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, freshProfile);
    return {
      ...freshProfile,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  prefs: {
    uiLang?: UiLang;
    preferredMode?: TypingMode;
    preferredInputMethod?: InputMethod;
    theme?: ThemeId;
    soundProfile?: SoundProfile;
    dailyGoalMinutes?: number;
  },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...prefs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markLessonCompleted(
  uid: string,
  existingLessons: string[],
  lessonId: string,
): Promise<string[]> {
  if (existingLessons.includes(lessonId)) return existingLessons;
  const nextLessons = [...existingLessons, lessonId.slice(0, 64)].slice(0, 50);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      completedLessons: nextLessons,
      updatedAt: serverTimestamp(),
    });
    return nextLessons;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordCompletedTest(
  user: User,
  profile: UserProfile,
  result: TestResult,
  gamification?: GamificationSnapshot,
): Promise<{ isPersonalBest: boolean; updatedProfile: UserProfile; session: SessionRecord }> {
  const clampedWpm = Math.max(0, Math.min(300, Math.round(result.wpm)));
  const clampedRaw = Math.max(0, Math.min(350, Math.round(result.rawWpm)));
  const clampedAcc = Math.max(0, Math.min(100, Math.round(result.accuracy * 10) / 10));
  const clampedDuration = Math.max(15, Math.min(900, Math.round(result.durationSec)));
  const weakKeys = result.weakKeys.slice(0, 10).map((k) => String(k).slice(0, 16));
  const wpmSeries = result.wpmSeries.slice(0, 60).map((n) => Math.max(0, Math.min(350, Math.round(n))));

  const sessionId = makeDocId('s');
  const sessionPath = `users/${user.uid}/sessions/${sessionId}`;

  const sessionPayload = {
    uid: user.uid,
    mode: result.mode,
    inputMethod: result.inputMethod,
    difficulty: result.difficulty,
    durationSec: clampedDuration,
    wpm: clampedWpm,
    rawWpm: clampedRaw,
    accuracy: clampedAcc,
    correctChars: Math.max(0, Math.min(20000, Math.round(result.correctChars))),
    errorChars: Math.max(0, Math.min(20000, Math.round(result.errorChars))),
    totalChars: Math.max(0, Math.min(40000, Math.round(result.totalChars))),
    weakKeys,
    wpmSeries,
    passageTitle: String(result.passageTitle || 'Typing Session').slice(0, 120),
    passageHash: String(result.passageHash || 'hash').slice(0, 64),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', user.uid, 'sessions', sessionId), sessionPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, sessionPath);
  }

  const prevBest = profile.bestWpm?.[result.mode] ?? 0;
  const isPersonalBest = clampedWpm > prevBest;
  const nextBestMap = {
    english: profile.bestWpm?.english ?? 0,
    bijoy52: profile.bestWpm?.bijoy52 ?? 0,
    unicode: profile.bestWpm?.unicode ?? 0,
    [result.mode]: Math.max(prevBest, clampedWpm),
  };
  const nextTotalTests = Math.min(100000, (profile.totalTests || 0) + 1);

  const profilePatch: Record<string, unknown> = {
    bestWpm: nextBestMap,
    totalTests: nextTotalTests,
    updatedAt: serverTimestamp(),
  };
  if (gamification) {
    profilePatch.currentStreak = Math.max(0, Math.min(5000, Math.round(gamification.currentStreak)));
    profilePatch.longestStreak = Math.max(0, Math.min(5000, Math.round(gamification.longestStreak)));
    profilePatch.lastPracticeDate = String(gamification.lastPracticeDate || '').slice(0, 16);
    profilePatch.todayMinutes = Math.max(0, Math.min(1440, Math.round(gamification.todayMinutes * 10) / 10));
    profilePatch.xp = Math.max(0, Math.min(10000000, Math.round(gamification.xp)));
    profilePatch.earnedBadges = gamification.earnedBadges.slice(0, 30).map((b) => String(b).slice(0, 40));
  }

  try {
    await updateDoc(doc(db, 'users', user.uid), profilePatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
  }

  // Publish non-PII summary to public leaderboard if score has meaningful activity
  if (result.totalChars >= 10 && clampedWpm > 0) {
    const entryId = makeDocId('lb');
    const lbPath = `leaderboard/${entryId}`;
    try {
      await setDoc(doc(db, 'leaderboard', entryId), {
        uid: user.uid,
        displayName: safeDisplayName(user),
        photoURL: safePhotoUrl(user),
        mode: result.mode,
        difficulty: result.difficulty,
        durationSec: clampedDuration,
        wpm: clampedWpm,
        rawWpm: clampedRaw,
        accuracy: clampedAcc,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, lbPath);
    }
  }

  const sessionRecord: SessionRecord = {
    id: sessionId,
    uid: user.uid,
    mode: result.mode,
    inputMethod: result.inputMethod,
    difficulty: result.difficulty,
    durationSec: clampedDuration,
    wpm: clampedWpm,
    rawWpm: clampedRaw,
    accuracy: clampedAcc,
    correctChars: sessionPayload.correctChars,
    errorChars: sessionPayload.errorChars,
    totalChars: sessionPayload.totalChars,
    weakKeys,
    wpmSeries,
    passageTitle: sessionPayload.passageTitle,
    passageHash: sessionPayload.passageHash,
    createdAtMs: Date.now(),
  };

  return {
    isPersonalBest,
    updatedProfile: {
      ...profile,
      bestWpm: nextBestMap,
      totalTests: nextTotalTests,
      ...(gamification
        ? {
            currentStreak: gamification.currentStreak,
            longestStreak: gamification.longestStreak,
            lastPracticeDate: gamification.lastPracticeDate,
            todayMinutes: gamification.todayMinutes,
            xp: gamification.xp,
            earnedBadges: gamification.earnedBadges,
          }
        : {}),
    },
    session: sessionRecord,
  };
}

export async function recordGameResult(
  uid: string,
  gamification: GamificationSnapshot,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      currentStreak: Math.max(0, Math.min(5000, Math.round(gamification.currentStreak))),
      longestStreak: Math.max(0, Math.min(5000, Math.round(gamification.longestStreak))),
      lastPracticeDate: String(gamification.lastPracticeDate || '').slice(0, 16),
      todayMinutes: Math.max(0, Math.min(1440, Math.round(gamification.todayMinutes * 10) / 10)),
      xp: Math.max(0, Math.min(10000000, Math.round(gamification.xp))),
      earnedBadges: gamification.earnedBadges.slice(0, 30).map((b) => String(b).slice(0, 40)),
      gameBestScore: {
        english: Math.max(0, Math.min(1000000, Math.round(gamification.gameBestScore.english))),
        bijoy52: Math.max(0, Math.min(1000000, Math.round(gamification.gameBestScore.bijoy52))),
        unicode: Math.max(0, Math.min(1000000, Math.round(gamification.gameBestScore.unicode))),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCertificateRecord(
  uid: string,
  record: Omit<CertificateRecord, 'uid' | 'issuedAtMs'>,
): Promise<void> {
  const safeCertId = record.certId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (safeCertId.length < 4) return;
  const path = `certificates/${safeCertId}`;
  try {
    await setDoc(doc(db, 'certificates', safeCertId), {
      certId: safeCertId,
      uid,
      recipientName: String(record.recipientName || 'Typist').trim().slice(0, 60) || 'Typist',
      mode: record.mode,
      difficulty: record.difficulty,
      durationSec: Math.max(15, Math.min(900, Math.round(record.durationSec))),
      wpm: Math.max(0, Math.min(300, Math.round(record.wpm))),
      rawWpm: Math.max(0, Math.min(350, Math.round(record.rawWpm))),
      accuracy: Math.max(0, Math.min(100, Math.round(record.accuracy * 10) / 10)),
      tier: String(record.tier || 'Certified Proficiency').slice(0, 60),
      isExamPass: Boolean(record.isExamPass),
      issuedAt: serverTimestamp(),
    });
  } catch (error) {
    // Do not break printing if already published or offline
    console.warn('Certificate publish skipped:', path, error);
  }
}

export async function fetchCertificateRecord(certId: string): Promise<CertificateRecord | null> {
  const safeCertId = certId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (safeCertId.length < 4) return null;
  const path = `certificates/${safeCertId}`;
  try {
    const snap = await getDoc(doc(db, 'certificates', safeCertId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      certId: String(data.certId || safeCertId),
      uid: String(data.uid || ''),
      recipientName: String(data.recipientName || 'Typist'),
      mode: data.mode as TypingMode,
      difficulty: data.difficulty as Difficulty,
      durationSec: Number(data.durationSec || 60),
      wpm: Number(data.wpm || 0),
      rawWpm: Number(data.rawWpm || 0),
      accuracy: Number(data.accuracy || 0),
      tier: String(data.tier || ''),
      isExamPass: Boolean(data.isExamPass),
      issuedAtMs: timestampToMs(data.issuedAt),
    };
  } catch (error) {
    console.warn('Certificate fetch error:', path, error);
    return null;
  }
}

export async function fetchPersonalSessions(uid: string): Promise<SessionRecord[]> {
  const path = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'sessions'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid || uid),
        mode: data.mode as TypingMode,
        inputMethod: data.inputMethod as InputMethod,
        difficulty: data.difficulty as Difficulty,
        durationSec: Number(data.durationSec || 60),
        wpm: Number(data.wpm || 0),
        rawWpm: Number(data.rawWpm || 0),
        accuracy: Number(data.accuracy || 0),
        correctChars: Number(data.correctChars || 0),
        errorChars: Number(data.errorChars || 0),
        totalChars: Number(data.totalChars || 0),
        weakKeys: Array.isArray(data.weakKeys) ? data.weakKeys.map(String) : [],
        wpmSeries: Array.isArray(data.wpmSeries) ? data.wpmSeries.map(Number) : [],
        passageTitle: String(data.passageTitle || ''),
        passageHash: String(data.passageHash || ''),
        createdAtMs: timestampToMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchLeaderboard(filters: {
  mode: TypingMode;
  difficulty?: Difficulty | 'all';
  durationSec?: number | 'all';
}): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    // Query satisfies hardened list rule invariants (mode, difficulty, wpm bounds).
    const constraints = [
      where('mode', '==', filters.mode),
      where('wpm', '>=', 0),
      where('wpm', '<=', 300),
      limit(50),
    ];
    if (filters.difficulty && filters.difficulty !== 'all') {
      constraints.unshift(where('difficulty', '==', filters.difficulty));
    } else {
      constraints.unshift(where('difficulty', 'in', ['easy', 'medium', 'hard']));
    }

    const q = query(collection(db, path), ...constraints);
    const snap = await getDocs(q);
    let entries = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid || ''),
        displayName: String(data.displayName || 'Typist'),
        photoURL: data.photoURL ? String(data.photoURL) : undefined,
        mode: data.mode as TypingMode,
        difficulty: data.difficulty as Difficulty,
        durationSec: Number(data.durationSec || 60),
        wpm: Number(data.wpm || 0),
        rawWpm: Number(data.rawWpm || 0),
        accuracy: Number(data.accuracy || 0),
        createdAtMs: timestampToMs(data.createdAt),
      };
    });

    if (filters.durationSec && filters.durationSec !== 'all') {
      entries = entries.filter((e) => e.durationSec === filters.durationSec);
    }

    entries.sort((a, b) => {
      if (b.wpm !== a.wpm) return b.wpm - a.wpm;
      return b.accuracy - a.accuracy;
    });

    return entries.slice(0, 50);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
