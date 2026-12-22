import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import {
  auth,
  ensureUserProfile,
  fetchPersonalSessions,
  mapAuthErrorMessage,
  markLessonCompleted,
  recordCompletedTest,
  signInWithGoogle,
  signOutUser,
  testConnection,
  updateUserPreferences,
} from './lib/firebase.ts';
import { copy } from './lib/i18n.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { TypingTestView } from './components/TypingTestView.tsx';
import { LearnView } from './components/LearnView.tsx';
import { LeaderboardView } from './components/LeaderboardView.tsx';
import { TipsView } from './components/TipsView.tsx';
import { CertificateModal, type CertificatePayload } from './components/CertificateModal.tsx';
import type {
  AppView,
  InputMethod,
  SessionRecord,
  TestResult,
  TypingMode,
  UiLang,
  UserProfile,
} from './types.ts';

function AppShell() {
  const [view, setView] = useState<AppView>('test');
  const [uiLang, setUiLang] = useState<UiLang>('bn');
  const [mode, setMode] = useState<TypingMode>('english');
  const [inputMethod, setInputMethod] = useState<InputMethod>('builtin');

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [personalSessions, setPersonalSessions] = useState<SessionRecord[]>([]);
  const [loadingPersonal, setLoadingPersonal] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<{ message: string; showOpenNewTab: boolean } | null>(null);
  const [activeCertificate, setActiveCertificate] = useState<CertificatePayload | null>(null);

  const t = copy(uiLang);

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
    async (result: TestResult): Promise<{ saved: boolean; isPersonalBest: boolean }> => {
      if (!user || !profile) {
        return { saved: false, isPersonalBest: false };
      }
      const outcome = await recordCompletedTest(user, profile, result);
      setProfile(outcome.updatedProfile);
      setPersonalSessions((prev) => [outcome.session, ...prev].slice(0, 50));
      return { saved: true, isPersonalBest: outcome.isPersonalBest };
    },
    [user, profile],
  );

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'test', label: t.nav.test },
    { id: 'learn', label: t.nav.learn },
    { id: 'leaderboard', label: t.nav.leaderboard },
    { id: 'tips', label: t.nav.tips },
  ];

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div className={`min-h-screen bg-[#0B0F17] text-[#E2E8F0] flex flex-col ${uiLang === 'bn' ? 'font-bangla' : ''}`}>
      {/* Clean 3-zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 bg-[#0B0F17]/95 backdrop-blur-sm border-b border-[#1F2A3E]">
        <div className="max-w-[1160px] mx-auto px-5 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand logo mark + wordmark */}
          <button
            type="button"
            onClick={() => setView('test')}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#E2E8F0] hover:text-[#FDE68A] transition-colors whitespace-nowrap shrink-0"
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

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="flex items-center gap-5 sm:gap-7 text-sm font-medium overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={[
                  'py-1 border-b-2 transition-colors whitespace-nowrap shrink-0',
                  view === item.id
                    ? 'border-[#F59E0B] text-[#E2E8F0]'
                    : 'border-transparent text-[#94A3B8] hover:text-[#E2E8F0]',
                ].join(' ')}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            {!authReady ? (
              <div className="w-20 h-9 rounded-lg bg-[#121826]" />
            ) : user ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={t.auth.signOut}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#1F2A3E] bg-[#121826] hover:bg-[#172033] text-xs font-medium text-[#E2E8F0] transition-colors whitespace-nowrap shrink-0"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-[#1D2840] text-[#FDE68A] flex items-center justify-center text-[10px] font-semibold">
                    {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'User'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-[#94A3B8]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#F59E0B] text-[#0B0F17] hover:bg-[#FBBF24] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {signingIn ? t.auth.signingIn : t.auth.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="no-print flex-1 max-w-[1160px] w-full mx-auto px-5 py-7 sm:py-9">
        {authError && (
          <div className="mb-5 text-sm text-[#FECDD3] bg-[#121826] border border-[#F43F5E]/50 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="flex-1 min-w-[220px] leading-relaxed">{authError.message}</span>
            <div className="flex items-center gap-3 shrink-0">
              {authError.showOpenNewTab && currentUrl && (
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-[#F59E0B] text-[#0B0F17] text-xs font-semibold hover:bg-[#FBBF24] transition-colors whitespace-nowrap"
                >
                  {t.test.openNewTab}
                </a>
              )}
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-xs text-[#94A3B8] hover:text-[#E2E8F0] whitespace-nowrap"
              >
                {t.test.dismiss}
              </button>
            </div>
          </div>
        )}

        {view === 'test' && (
          <TypingTestView
            uiLang={uiLang}
            onToggleLang={handleLangChange}
            mode={mode}
            onModeChange={handleModeChange}
            inputMethod={inputMethod}
            onInputMethodChange={handleInputMethodChange}
            isSignedIn={Boolean(user)}
            recipientName={profile?.displayName || user?.displayName || ''}
            onRequestSignIn={handleSignIn}
            onTestCompleted={handleTestCompleted}
            onOpenCertificate={setActiveCertificate}
          />
        )}

        {view === 'learn' && (
          <LearnView
            uiLang={uiLang}
            mode={mode}
            onModeChange={handleModeChange}
            inputMethod={inputMethod}
            onInputMethodChange={handleInputMethodChange}
            completedLessons={profile?.completedLessons || []}
            onCompleteLesson={handleCompleteLesson}
          />
        )}

        {view === 'leaderboard' && (
          <LeaderboardView
            uiLang={uiLang}
            activeMode={mode}
            currentUid={user?.uid || null}
            recipientName={profile?.displayName || user?.displayName || ''}
            personalSessions={personalSessions}
            loadingPersonal={loadingPersonal}
            onStartTest={() => setView('test')}
            onRequestSignIn={handleSignIn}
            onOpenCertificate={setActiveCertificate}
          />
        )}

        {view === 'tips' && (
          <TipsView
            uiLang={uiLang}
            mode={mode}
            onModeChange={handleModeChange}
            personalSessions={personalSessions}
          />
        )}
      </main>

      {/* Quiet minimal footer */}
      <footer className="no-print border-t border-[#1F2A3E] py-4 px-5 text-xs text-[#64748B]">
        <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>LipiType Studio · English, Bijoy 52 &amp; Bangla Unicode</span>
          <span>{!user ? t.auth.guestNote : ''}</span>
        </div>
      </footer>

      {activeCertificate && (
        <CertificateModal
          data={activeCertificate}
          defaultLang={uiLang}
          onClose={() => setActiveCertificate(null)}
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
