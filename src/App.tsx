import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Award, LogOut } from 'lucide-react';
import {
  auth,
  ensureUserProfile,
  fetchPersonalSessions,
  mapAuthErrorMessage,
  markLessonCompleted,
  recordCompletedTest,
  recordGameResult,
  signInWithGoogle,
  signOutUser,
  testConnection,
  updateUserPreferences,
} from './lib/firebase.ts';
import { applyThemeToDocument, loadStoredTheme } from './lib/themes.ts';
import { loadStoredSound, saveStoredSound } from './lib/sound.ts';
import {
  applyGameToGamification,
  applyTestToGamification,
  BADGE_DEFS,
  extractGamificationFromProfile,
  loadGuestGamification,
  saveGuestGamification,
} from './lib/gamification.ts';
import { copy } from './lib/i18n.ts';
import type { ShareCardPayload } from './lib/shareCard.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { StudioControlsStrip } from './components/StudioControlsStrip.tsx';
import { TypingTestView } from './components/TypingTestView.tsx';
import { WordRainGame } from './components/WordRainGame.tsx';
import { LearnView } from './components/LearnView.tsx';
import { LeaderboardView } from './components/LeaderboardView.tsx';
import { TipsView } from './components/TipsView.tsx';
import { CertificateModal, type CertificatePayload } from './components/CertificateModal.tsx';
import { ShareCardModal } from './components/ShareCardModal.tsx';
import { CertificateVerifyView } from './components/CertificateVerifyView.tsx';
import type {
  AppView,
  GamificationSnapshot,
  InputMethod,
  SessionRecord,
  SoundProfile,
  TestResult,
  ThemeId,
  TypingMode,
  UiLang,
  UserProfile,
} from './types.ts';

function readInitialVerifyId(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const v = params.get('verify');
  return v && v.trim().length >= 4 ? v.trim() : null;
}

function AppShell() {
  const [verifyCertId, setVerifyCertId] = useState<string | null>(() => readInitialVerifyId());
  const [view, setView] = useState<AppView>('test');
  const [uiLang, setUiLang] = useState<UiLang>('bn');
  const [mode, setMode] = useState<TypingMode>('english');
  const [inputMethod, setInputMethod] = useState<InputMethod>('builtin');
  const [theme, setTheme] = useState<ThemeId>(() => loadStoredTheme());
  const [soundProfile, setSoundProfile] = useState<SoundProfile>(() => loadStoredSound());
  const [guestGamification, setGuestGamification] = useState<GamificationSnapshot>(() =>
    loadGuestGamification(),
  );

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [personalSessions, setPersonalSessions] = useState<SessionRecord[]>([]);
  const [loadingPersonal, setLoadingPersonal] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<{ message: string; showOpenNewTab: boolean } | null>(null);
  const [activeCertificate, setActiveCertificate] = useState<CertificatePayload | null>(null);
  const [activeShareCard, setActiveShareCard] = useState<ShareCardPayload | null>(null);
  const [pendingDrillText, setPendingDrillText] = useState<string | null>(null);
  const [badgeToast, setBadgeToast] = useState<string | null>(null);

  const t = copy(uiLang);

  // Sync theme token class onto <html>
  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  // Test Firestore connection once on boot
  useEffect(() => {
    testConnection();
  }, []);

  // Auth listener & profile hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          setAuthError(null);
          const prof = await ensureUserProfile(nextUser);
          setProfile(prof);
          setUiLang(prof.uiLang || 'bn');
          setMode(prof.preferredMode || 'english');
          setInputMethod(prof.preferredInputMethod || 'builtin');
          if (prof.theme) setTheme(prof.theme);
          if (prof.soundProfile) setSoundProfile(prof.soundProfile);
          setLoadingPersonal(true);
          const sessions = await fetchPersonalSessions(nextUser.uid);
          setPersonalSessions(sessions);
        } catch (err) {
          console.error('Failed to hydrate user data:', err);
          setAuthError({
            message: err instanceof Error ? err.message : 'Could not load your profile from cloud storage.',
            showOpenNewTab: false,
          });
        } finally {
          setLoadingPersonal(false);
        }
      } else {
        setProfile(null);
        setPersonalSessions([]);
      }
    });
    return () => unsub();
  }, []);

  const gamification = useMemo(
    () => (profile ? extractGamificationFromProfile(profile) : guestGamification),
    [profile, guestGamification],
  );

  const announceBadges = useCallback(
    (newBadges: string[]) => {
      if (newBadges.length === 0) return;
      const first = BADGE_DEFS.find((b) => b.id === newBadges[0]);
      if (!first) return;
      const msg =
        uiLang === 'bn'
          ? `নতুন ব্যাজ অর্জন: ${first.titleBn}!`
          : `Badge Unlocked: ${first.titleEn}!`;
      setBadgeToast(msg);
      window.setTimeout(() => setBadgeToast(null), 4000);
    },
    [uiLang],
  );

  const handleSignIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
      setAuthError(mapAuthErrorMessage(err, uiLang));
    } finally {
      setSigningIn(false);
    }
  }, [uiLang]);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    await signOutUser();
  }, []);

  const handleLangChange = useCallback(
    (next: UiLang) => {
      setUiLang(next);
      if (user && profile) {
        updateUserPreferences(user.uid, { uiLang: next }).catch(console.error);
      }
    },
    [user, profile],
  );

  const handleModeChange = useCallback(
    (next: TypingMode) => {
      setMode(next);
      if (user && profile) {
        updateUserPreferences(user.uid, { preferredMode: next }).catch(console.error);
      }
    },
    [user, profile],
  );

  const handleInputMethodChange = useCallback(
    (next: InputMethod) => {
      setInputMethod(next);
      if (user && profile) {
        updateUserPreferences(user.uid, { preferredInputMethod: next }).catch(console.error);
      }
    },
    [user, profile],
  );

  const handleThemeChange = useCallback(
    (next: ThemeId) => {
      setTheme(next);
      if (user && profile) {
        updateUserPreferences(user.uid, { theme: next }).catch(console.error);
      }
    },
    [user, profile],
  );

  const handleSoundChange = useCallback(
    (next: SoundProfile) => {
      setSoundProfile(next);
      saveStoredSound(next);
      if (user && profile) {
        updateUserPreferences(user.uid, { soundProfile: next }).catch(console.error);
      }
    },
    [user, profile],
  );

  const handleCompleteLesson = useCallback(
    async (lessonId: string) => {
      if (!user || !profile) return;
      try {
        const updated = await markLessonCompleted(user.uid, profile.completedLessons, lessonId);
        setProfile({ ...profile, completedLessons: updated });
      } catch (err) {
        console.error('Could not save lesson progress:', err);
      }
    },
    [user, profile],
  );

  const handleTestCompleted = useCallback(
    async (result: TestResult): Promise<{ saved: boolean; isPersonalBest: boolean; xpEarned: number }> => {
      const { next, xpEarned, newBadges } = applyTestToGamification(gamification, result);
      announceBadges(newBadges);

      if (!user || !profile) {
        setGuestGamification(next);
        saveGuestGamification(next);
        return { saved: false, isPersonalBest: false, xpEarned };
      }

      const outcome = await recordCompletedTest(user, profile, result, next);
      setProfile(outcome.updatedProfile);
      setPersonalSessions((prev) => [outcome.session, ...prev].slice(0, 50));
      return { saved: true, isPersonalBest: outcome.isPersonalBest, xpEarned };
    },
    [announceBadges, gamification, user, profile],
  );

  const handleGameOver = useCallback(
    (payload: { mode: TypingMode; score: number; wordsCleared: number }) => {
      const { next, xpEarned, isHighScore, newBadges } = applyGameToGamification(
        gamification,
        payload.mode,
        payload.score,
        payload.wordsCleared,
      );
      announceBadges(newBadges);

      if (!user || !profile) {
        setGuestGamification(next);
        saveGuestGamification(next);
      } else {
        setProfile({
          ...profile,
          currentStreak: next.currentStreak,
          longestStreak: next.longestStreak,
          lastPracticeDate: next.lastPracticeDate,
          todayMinutes: next.todayMinutes,
          xp: next.xp,
          earnedBadges: next.earnedBadges,
          gameBestScore: next.gameBestScore,
        });
        recordGameResult(user.uid, next).catch(console.error);
      }
      return { xpEarned, isHighScore };
    },
    [announceBadges, gamification, profile, user],
  );

  const handleExitVerify = () => {
    setVerifyCertId(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('verify');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'test', label: t.nav.test },
    { id: 'game', label: t.nav.game },
    { id: 'learn', label: t.nav.learn },
    { id: 'leaderboard', label: t.nav.leaderboard },
    { id: 'tips', label: t.nav.tips },
  ];

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div className={`min-h-screen bg-canvas text-ink flex flex-col ${uiLang === 'bn' ? 'font-bangla' : ''}`}>
      {/* Clean 3-zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 bg-canvas/95 backdrop-blur-sm border-b border-hairline">
        <div className="max-w-[1160px] mx-auto px-5 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand mark + wordmark */}
          <button
            type="button"
            onClick={() => {
              if (verifyCertId) handleExitVerify();
              setView('test');
            }}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-ink hover:text-accent transition-colors whitespace-nowrap shrink-0"
          >
            <img
              src="/favicon.svg"
              alt=""
              width={26}
              height={26}
              className="w-[26px] h-[26px] rounded-md shrink-0"
            />
            <span>{t.brand}</span>
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="flex items-center gap-5 sm:gap-7 text-sm font-medium overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (verifyCertId) handleExitVerify();
                  setView(item.id);
                }}
                className={[
                  'py-1 border-b-2 transition-colors whitespace-nowrap shrink-0',
                  !verifyCertId && view === item.id
                    ? 'border-accent text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            {!authReady ? (
              <div className="w-20 h-9 rounded-lg bg-surface" />
            ) : user ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={t.auth.signOut}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-hairline bg-surface hover:bg-surface-raised text-xs font-medium text-ink transition-colors whitespace-nowrap shrink-0"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-surface-active text-accent-soft flex items-center justify-center text-[10px] font-semibold">
                    {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'User'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-ink-muted" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-accent text-accent-ink hover:bg-accent-hover disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {signingIn ? t.auth.signingIn : t.auth.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Secondary Workspace Controls Strip (Streak, Daily Goal, Sound, 4 Themes) */}
      {!verifyCertId && (
        <StudioControlsStrip
          uiLang={uiLang}
          theme={theme}
          onThemeChange={handleThemeChange}
          soundProfile={soundProfile}
          onSoundChange={handleSoundChange}
          gamification={gamification}
          onOpenProgress={() => setView('leaderboard')}
        />
      )}

      {/* Main Content */}
      <main className="no-print flex-1 max-w-[1160px] w-full mx-auto px-5 py-7 sm:py-8">
        {badgeToast && (
          <div className="mb-4 bg-surface border border-accent/60 rounded-xl px-4 py-2.5 flex items-center gap-2 text-sm text-ink animate-pop-in">
            <Award className="w-4 h-4 text-accent shrink-0" />
            <span className="font-medium">{badgeToast}</span>
          </div>
        )}

        {authError && (
          <div className="mb-5 text-sm text-danger-soft bg-surface border border-danger/50 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="flex-1 min-w-[220px] leading-relaxed">{authError.message}</span>
            <div className="flex items-center gap-3 shrink-0">
              {authError.showOpenNewTab && currentUrl && (
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-accent text-accent-ink text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
                >
                  {t.test.openNewTab}
                </a>
              )}
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-xs text-ink-muted hover:text-ink whitespace-nowrap"
              >
                {t.test.dismiss}
              </button>
            </div>
          </div>
        )}

        {verifyCertId ? (
          <CertificateVerifyView
            certId={verifyCertId}
            uiLang={uiLang}
            onBack={handleExitVerify}
          />
        ) : view === 'test' ? (
          <TypingTestView
            uiLang={uiLang}
            onToggleLang={handleLangChange}
            mode={mode}
            onModeChange={handleModeChange}
            inputMethod={inputMethod}
            onInputMethodChange={handleInputMethodChange}
            theme={theme}
            soundProfile={soundProfile}
            streakDays={gamification.currentStreak}
            isSignedIn={Boolean(user)}
            recipientName={profile?.displayName || user?.displayName || ''}
            personalSessions={personalSessions}
            onRequestSignIn={handleSignIn}
            onTestCompleted={handleTestCompleted}
            onOpenCertificate={setActiveCertificate}
            onOpenShareCard={setActiveShareCard}
            pendingDrillText={pendingDrillText}
            onClearPendingDrill={() => setPendingDrillText(null)}
          />
        ) : view === 'game' ? (
          <WordRainGame
            uiLang={uiLang}
            mode={mode}
            onModeChange={handleModeChange}
            inputMethod={inputMethod}
            onInputMethodChange={handleInputMethodChange}
            soundProfile={soundProfile}
            highScore={gamification.gameBestScore[mode] ?? 0}
            onGameOver={handleGameOver}
          />
        ) : view === 'learn' ? (
          <LearnView
            uiLang={uiLang}
            mode={mode}
            onModeChange={handleModeChange}
            inputMethod={inputMethod}
            onInputMethodChange={handleInputMethodChange}
            completedLessons={profile?.completedLessons || []}
            onCompleteLesson={handleCompleteLesson}
          />
        ) : view === 'leaderboard' ? (
          <LeaderboardView
            uiLang={uiLang}
            activeMode={mode}
            theme={theme}
            currentUid={user?.uid || null}
            recipientName={profile?.displayName || user?.displayName || ''}
            gamification={gamification}
            personalSessions={personalSessions}
            loadingPersonal={loadingPersonal}
            onStartTest={() => setView('test')}
            onPracticeWeakKeys={(drillText) => {
              setPendingDrillText(drillText);
              setView('test');
            }}
            onRequestSignIn={handleSignIn}
            onOpenCertificate={setActiveCertificate}
            onOpenShareCard={setActiveShareCard}
          />
        ) : (
          <TipsView
            uiLang={uiLang}
            mode={mode}
            onModeChange={handleModeChange}
            personalSessions={personalSessions}
          />
        )}
      </main>

      {/* Quiet minimal footer */}
      <footer className="no-print border-t border-hairline py-4 px-5 text-xs text-ink-dim">
        <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>LipiType Studio · English, Bijoy 52 &amp; Bangla Unicode</span>
          <span>{!user ? t.auth.guestNote : ''}</span>
        </div>
      </footer>

      {activeCertificate && (
        <CertificateModal
          data={activeCertificate}
          defaultLang={uiLang}
          currentUid={user?.uid || null}
          onClose={() => setActiveCertificate(null)}
        />
      )}

      {activeShareCard && (
        <ShareCardModal
          data={activeShareCard}
          uiLang={uiLang}
          onClose={() => setActiveShareCard(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
