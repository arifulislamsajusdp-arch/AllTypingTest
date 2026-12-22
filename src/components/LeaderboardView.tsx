import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Briefcase,
  Crown,
  Flag,
  Flame,
  Gamepad2,
  Loader2,
  Share2,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchLeaderboard } from '../lib/firebase.ts';
import { BADGE_DEFS, getLevelInfo, type BadgeDef } from '../lib/gamification.ts';
import { getThemeMeta } from '../lib/themes.ts';
import { copy, DIFFICULTY_LABELS, MODE_LABELS, toBnDigits } from '../lib/i18n.ts';
import type { CertificatePayload } from './CertificateModal.tsx';
import type { ShareCardPayload } from '../lib/shareCard.ts';
import type {
  Difficulty,
  GamificationSnapshot,
  LeaderboardEntry,
  SessionRecord,
  ThemeId,
  TypingMode,
  UiLang,
} from '../types.ts';

const MODES: TypingMode[] = ['english', 'bijoy52', 'unicode'];
const DIFFICULTIES: Array<Difficulty | 'all'> = ['all', 'easy', 'medium', 'hard'];
const DURATIONS: Array<number | 'all'> = ['all', 60, 120, 180, 300];

const BadgeIcon: React.FC<{ name: BadgeDef['icon']; className?: string }> = ({ name, className = 'w-4 h-4' }) => {
  switch (name) {
    case 'flag': return <Flag className={className} />;
    case 'flame': return <Flame className={className} />;
    case 'zap': return <Zap className={className} />;
    case 'target': return <Target className={className} />;
    case 'award': return <Award className={className} />;
    case 'gamepad': return <Gamepad2 className={className} />;
    case 'briefcase': return <Briefcase className={className} />;
    case 'crown': return <Crown className={className} />;
  }
};

interface LeaderboardViewProps {
  uiLang: UiLang;
  activeMode: TypingMode;
  theme: ThemeId;
  currentUid: string | null;
  recipientName?: string;
  gamification: GamificationSnapshot;
  personalSessions: SessionRecord[];
  loadingPersonal: boolean;
  onStartTest: () => void;
  onPracticeWeakKeys?: (drillText: string) => void;
  onRequestSignIn: () => void;
  onOpenCertificate?: (payload: CertificatePayload) => void;
  onOpenShareCard?: (payload: ShareCardPayload) => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  uiLang,
  activeMode,
  theme,
  currentUid,
  recipientName = '',
  gamification,
  personalSessions,
  loadingPersonal,
  onStartTest,
  onPracticeWeakKeys,
  onRequestSignIn,
  onOpenCertificate,
  onOpenShareCard,
}) => {
  const t = copy(uiLang);
  const bn = uiLang === 'bn';
  const themeMeta = useMemo(() => getThemeMeta(theme), [theme]);

  const [subTab, setSubTab] = useState<'global' | 'personal'>('personal');
  const [filterMode, setFilterMode] = useState<TypingMode>(activeMode);
  const [filterDiff, setFilterDiff] = useState<Difficulty | 'all'>('all');
  const [filterDur, setFilterDur] = useState<number | 'all'>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loadingGlobal, setLoadingGlobal] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingGlobal(true);
    setGlobalError(null);
    fetchLeaderboard({
      mode: filterMode,
      difficulty: filterDiff,
      durationSec: filterDur,
    })
      .then((rows) => {
        if (active) setEntries(rows);
      })
      .catch((err) => {
        if (active) {
          setGlobalError(err instanceof Error ? err.message : t.leaderboard.errorLoad);
        }
      })
      .finally(() => {
        if (active) setLoadingGlobal(false);
      });
    return () => {
      active = false;
    };
  }, [filterMode, filterDiff, filterDur, t.leaderboard.errorLoad]);

  const personalStats = useMemo(() => {
    if (personalSessions.length === 0) {
      return { total: 0, bestWpm: 0, avgAcc: 0 };
    }
    const bestWpm = Math.max(...personalSessions.map((s) => s.wpm));
    const avgAcc =
      Math.round(
        (personalSessions.reduce((acc, s) => acc + s.accuracy, 0) / personalSessions.length) * 10,
      ) / 10;
    return { total: personalSessions.length, bestWpm, avgAcc };
  }, [personalSessions]);

  const weakKeyHeatmap = useMemo(() => {
    const counts = new Map<string, number>();
    personalSessions.forEach((s) => {
      s.weakKeys.forEach((k) => {
        if (k.trim()) counts.set(k, (counts.get(k) || 0) + 1);
      });
    });
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);
  }, [personalSessions]);

  const maxWeakCount = weakKeyHeatmap[0]?.[1] || 1;
  const lvl = getLevelInfo(gamification.xp);
  const goalPct = Math.min(
    100,
    Math.round((gamification.todayMinutes / Math.max(1, gamification.dailyGoalMinutes)) * 100),
  );

  const trendData = useMemo(() => {
    return [...personalSessions]
      .reverse()
      .map((s, idx) => ({
        run: `#${idx + 1}`,
        wpm: s.wpm,
        accuracy: s.accuracy,
      }));
  }, [personalSessions]);

  const formatDate = (ms: number) => {
    try {
      return new Intl.DateTimeFormat(bn ? 'bn-BD' : 'en-US', {
        month: 'short',
        day: 'numeric',
      }).format(new Date(ms));
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-semibold text-ink">{t.leaderboard.title}</h1>
          <p className="text-sm text-ink-muted">{t.leaderboard.subtitle}</p>
        </div>

        <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-hairline shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('personal')}
            className={[
              'inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
              subTab === 'personal' ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
            ].join(' ')}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            {t.leaderboard.tabPersonal}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('global')}
            className={[
              'inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
              subTab === 'global' ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
            ].join(' ')}
          >
            <Award className="w-3.5 h-3.5" />
            {t.leaderboard.tabGlobal}
          </button>
        </div>
      </div>

      {subTab === 'global' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-hairline">
              {MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFilterMode(m)}
                  className={[
                    'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                    filterMode === m ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
                  ].join(' ')}
                >
                  {MODE_LABELS[m][uiLang]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-hairline">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setFilterDiff(d)}
                  className={[
                    'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                    filterDiff === d ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
                  ].join(' ')}
                >
                  {d === 'all' ? t.leaderboard.allLevels : DIFFICULTY_LABELS[d][uiLang]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-hairline">
              {DURATIONS.map((sec) => (
                <button
                  key={String(sec)}
                  type="button"
                  onClick={() => setFilterDur(sec)}
                  className={[
                    'px-2.5 py-1.5 text-xs font-medium rounded-md tabular-nums transition-colors whitespace-nowrap shrink-0',
                    filterDur === sec ? 'bg-surface-active text-accent-soft' : 'text-ink-muted hover:text-ink',
                  ].join(' ')}
                >
                  {sec === 'all' ? t.leaderboard.allTimes : t.toolbar.minShort(sec / 60)}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-surface border border-hairline rounded-xl overflow-hidden">
            {loadingGlobal ? (
              <div className="flex items-center justify-center py-16 gap-2 text-sm text-ink-muted">
                <Loader2 className="w-4 h-4 animate-spin text-accent" />
                {t.leaderboard.loading}
              </div>
            ) : globalError ? (
              <div className="flex flex-col items-center justify-center py-14 gap-2 text-center px-4">
                <AlertCircle className="w-5 h-5 text-danger" />
                <p className="text-sm text-ink">{t.leaderboard.errorLoad}</p>
              </div>
            ) : entries.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-4 text-center px-4">
                <p className="text-sm text-ink-muted max-w-md">{t.leaderboard.emptyGlobal}</p>
                <button
                  type="button"
                  onClick={onStartTest}
                  className="px-4 py-2 rounded-lg bg-accent text-accent-ink text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
                >
                  {t.leaderboard.startTestCta}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-hairline text-xs text-ink-muted">
                      <th className="py-3 px-4 text-left font-medium w-16">{t.leaderboard.rank}</th>
                      <th className="py-3 px-4 text-left font-medium">{t.leaderboard.player}</th>
                      <th className="py-3 px-4 text-left font-medium">{t.leaderboard.level}</th>
                      <th className="py-3 px-4 text-right font-medium">{t.leaderboard.duration}</th>
                      <th className="py-3 px-4 text-right font-medium">{t.leaderboard.wpm}</th>
                      <th className="py-3 px-4 text-right font-medium">{t.leaderboard.accuracy}</th>
                      <th className="py-3 px-4 text-right font-medium">{t.leaderboard.date}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {entries.map((row, idx) => {
                      const isMe = currentUid && row.uid === currentUid;
                      return (
                        <tr
                          key={row.id}
                          className={isMe ? 'accent-tint-bg' : 'hover:bg-surface-raised transition-colors'}
                        >
                          <td className="py-3 px-4 font-mono tabular-nums text-ink-muted">
                            {bn ? toBnDigits(idx + 1) : idx + 1}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              {row.photoURL ? (
                                <img
                                  src={row.photoURL}
                                  alt={row.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 rounded-full object-cover border border-hairline shrink-0"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-surface-active text-accent-soft text-xs font-semibold flex items-center justify-center shrink-0">
                                  {row.displayName.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <span className="font-medium text-ink truncate max-w-[180px]">
                                {row.displayName}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-ink-muted">
                            {DIFFICULTY_LABELS[row.difficulty][uiLang]}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-ink-muted">
                            {t.toolbar.minShort(row.durationSec / 60)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-accent">
                            {bn ? toBnDigits(row.wpm) : row.wpm}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-success">
                            {bn ? `${toBnDigits(row.accuracy)}%` : `${row.accuracy}%`}
                          </td>
                          <td className="py-3 px-4 text-right text-xs text-ink-muted tabular-nums whitespace-nowrap">
                            {formatDate(row.createdAtMs)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Personal Analytics, Streak, Badges & History */
        <div className="space-y-6">
          {/* Gamification Row: Streak, Daily Goal & XP (visible for both guests & signed-in!) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-surface border border-hairline rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-ink-muted">{bn ? 'দৈনিক স্ট্রিক' : 'Daily Streak'}</div>
                <div className="text-3xl font-bold font-mono tabular-nums text-accent">
                  {bn ? toBnDigits(gamification.currentStreak) : gamification.currentStreak}
                  <span className="text-sm font-medium text-ink-muted ml-1.5">
                    {bn ? 'দিন' : 'days'}
                  </span>
                </div>
                <div className="text-xs text-ink-muted tabular-nums">
                  {bn
                    ? `সর্বোচ্চ: ${toBnDigits(gamification.longestStreak)} দিন`
                    : `Best: ${gamification.longestStreak} days`}
                </div>
              </div>
              <Flame className="w-9 h-9 text-accent/80 shrink-0" />
            </div>

            <div className="bg-surface border border-hairline rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="text-xs text-ink-muted">{bn ? 'আজকের লক্ষ্য' : 'Daily Goal'}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-ink">
                  {bn
                    ? `${toBnDigits(Math.round(gamification.todayMinutes))} / ${toBnDigits(gamification.dailyGoalMinutes)} মি.`
                    : `${Math.round(gamification.todayMinutes)} / ${gamification.dailyGoalMinutes} min`}
                </div>
                <div className="h-2 w-full bg-canvas rounded-full overflow-hidden">
                  <div
                    className="h-full bg-success transition-transform duration-300 origin-left"
                    style={{ transform: `scaleX(${goalPct / 100})` }}
                  />
                </div>
              </div>
              <div className="text-sm font-mono font-bold tabular-nums text-success shrink-0">
                {bn ? `${toBnDigits(goalPct)}%` : `${goalPct}%`}
              </div>
            </div>

            <div className="bg-surface border border-hairline rounded-xl p-5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-ink-muted">{bn ? 'লেভেল ও অভিজ্ঞতা' : 'Level & XP'}</span>
                <span className="text-xs font-mono font-semibold text-accent-soft tabular-nums">
                  {bn ? `${toBnDigits(gamification.xp)} XP` : `${gamification.xp} XP`}
                </span>
              </div>
              <div className="text-2xl font-bold text-ink tabular-nums">
                {bn ? `লেভেল ${toBnDigits(lvl.level)}` : `Level ${lvl.level}`}
              </div>
              <div className="space-y-1">
                <div className="h-2 w-full bg-canvas rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent transition-transform duration-300 origin-left"
                    style={{ transform: `scaleX(${lvl.pct / 100})` }}
                  />
                </div>
                <div className="text-[11px] text-ink-muted tabular-nums text-right">
                  {bn
                    ? `${toBnDigits(lvl.currentXp)} / ${toBnDigits(lvl.nextLevelXp)} XP পরবর্তী লেভেলে`
                    : `${lvl.currentXp} / ${lvl.nextLevelXp} XP to next level`}
                </div>
              </div>
            </div>
          </div>

          {/* Unlockable Badges Shelf */}
          <div className="bg-surface border border-hairline rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">
                {bn ? 'অর্জিত ব্যাজসমূহ' : 'Achievement Badges'}
              </h2>
              <span className="text-xs font-mono tabular-nums text-ink-muted">
                {gamification.earnedBadges.length}/{BADGE_DEFS.length}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {BADGE_DEFS.map((b) => {
                const unlocked = gamification.earnedBadges.includes(b.id);
                return (
                  <div
                    key={b.id}
                    className={[
                      'rounded-lg border p-3 flex items-start gap-2.5 transition-colors',
                      unlocked
                        ? 'accent-tint-bg accent-tint-border text-ink'
                        : 'bg-canvas border-hairline text-ink-dim opacity-70',
                    ].join(' ')}
                  >
                    <div className={`mt-0.5 shrink-0 ${unlocked ? 'text-accent' : 'text-ink-dim'}`}>
                      <BadgeIcon name={b.icon} />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold truncate">
                        {bn ? b.titleBn : b.titleEn}
                      </div>
                      <div className="text-[11px] text-ink-muted leading-snug">
                        {bn ? b.descBn : b.descEn}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Signed-in History, Trend Chart & Weak-Key Heatmap */}
          {!currentUid ? (
            <div className="bg-surface border border-hairline rounded-xl p-8 text-center space-y-4">
              <p className="text-sm text-ink-muted max-w-md mx-auto">{t.leaderboard.emptyPersonal}</p>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="px-4 py-2 rounded-lg bg-accent text-accent-ink text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
              >
                {t.auth.signIn}
              </button>
            </div>
          ) : loadingPersonal ? (
            <div className="bg-surface border border-hairline rounded-xl py-16 flex items-center justify-center gap-2 text-sm text-ink-muted">
              <Loader2 className="w-4 h-4 animate-spin text-accent" />
              {t.leaderboard.loading}
            </div>
          ) : personalSessions.length === 0 ? (
            <div className="bg-surface border border-hairline rounded-xl p-8 text-center space-y-4">
              <p className="text-sm text-ink-muted max-w-md mx-auto">{t.leaderboard.emptyPersonal}</p>
              <button
                type="button"
                onClick={onStartTest}
                className="px-4 py-2 rounded-lg bg-accent text-accent-ink text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
              >
                {t.leaderboard.startTestCta}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-surface border border-hairline rounded-xl p-5">
                  <div className="text-xs text-ink-muted mb-1">{t.leaderboard.totalTests}</div>
                  <div className="text-3xl font-semibold font-mono tabular-nums text-ink">
                    {bn ? toBnDigits(personalStats.total) : personalStats.total}
                  </div>
                </div>
                <div className="bg-surface border border-hairline rounded-xl p-5">
                  <div className="text-xs text-ink-muted mb-1">{t.leaderboard.bestWpm}</div>
                  <div className="text-3xl font-semibold font-mono tabular-nums text-accent">
                    {bn ? toBnDigits(personalStats.bestWpm) : personalStats.bestWpm}
                  </div>
                </div>
                <div className="bg-surface border border-hairline rounded-xl p-5">
                  <div className="text-xs text-ink-muted mb-1">{t.leaderboard.avgAccuracy}</div>
                  <div className="text-3xl font-semibold font-mono tabular-nums text-success">
                    {bn ? `${toBnDigits(personalStats.avgAcc)}%` : `${personalStats.avgAcc}%`}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-4">
                {/* Speed & Accuracy Trend Chart */}
                <div className="bg-surface border border-hairline rounded-xl p-6 space-y-3">
                  <h2 className="text-sm font-semibold text-ink">{t.leaderboard.trendTitle}</h2>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="progressGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={themeMeta.success} stopOpacity={0.32} />
                            <stop offset="95%" stopColor={themeMeta.success} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="run" stroke={themeMeta.inkMuted} fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis stroke={themeMeta.inkMuted} fontSize={11} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: themeMeta.surface,
                            border: `1px solid ${themeMeta.hairline}`,
                            borderRadius: '8px',
                            fontSize: '12px',
                            color: themeMeta.ink,
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="wpm"
                          name="WPM"
                          stroke={themeMeta.success}
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#progressGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Weak-Key Heatmap */}
                <div className="bg-surface border border-hairline rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <h2 className="text-sm font-semibold text-ink">
                      {bn ? 'দুর্বল কী হিটম্যাপ' : 'Weak-Key Heatmap'}
                    </h2>
                    {weakKeyHeatmap.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {weakKeyHeatmap.map(([keyChar, count]) => {
                          const intensity = count / maxWeakCount;
                          return (
                            <div
                              key={keyChar}
                              className="rounded-lg border px-3 py-2 text-center min-w-[48px]"
                              style={{
                                borderColor: `rgba(244, 63, 94, ${0.25 + intensity * 0.65})`,
                                backgroundColor: `rgba(244, 63, 94, ${0.08 + intensity * 0.2})`,
                              }}
                            >
                              <div className="font-bangla text-base font-semibold text-ink leading-none">
                                {keyChar}
                              </div>
                              <div className="text-[10px] font-mono tabular-nums text-ink-muted mt-1">
                                ×{bn ? toBnDigits(count) : count}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-ink-muted leading-relaxed">
                        {bn ? 'এখনো কোনো নিয়মিত ভুল কী পাওয়া যায়নি।' : 'No recurring weak keys recorded yet.'}
                      </p>
                    )}
                  </div>

                  {weakKeyHeatmap.length > 0 && onPracticeWeakKeys && (
                    <button
                      type="button"
                      onClick={() => {
                        const keys = weakKeyHeatmap.slice(0, 6).map(([k]) => k);
                        const drill = keys.flatMap((k) => [k, k, k]).join(' ');
                        onPracticeWeakKeys(`${drill} ${keys.join(' ')} ${drill}`);
                      }}
                      className="w-full py-2 rounded-lg bg-accent text-accent-ink hover:bg-accent-hover text-xs font-semibold transition-colors"
                    >
                      {bn ? 'দুর্বল কী নিয়ে ড্রিল শুরু করুন' : 'Practice Weak Keys Now'}
                    </button>
                  )}
                </div>
              </div>

              {/* Recent History Table */}
              <div className="bg-surface border border-hairline rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-hairline text-sm font-semibold text-ink">
                  {t.leaderboard.recentHistory}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-hairline text-xs text-ink-muted">
                        <th className="py-2.5 px-4 text-left font-medium">{t.leaderboard.mode}</th>
                        <th className="py-2.5 px-4 text-left font-medium">{t.leaderboard.level}</th>
                        <th className="py-2.5 px-4 text-right font-medium">{t.leaderboard.duration}</th>
                        <th className="py-2.5 px-4 text-right font-medium">{t.leaderboard.wpm}</th>
                        <th className="py-2.5 px-4 text-right font-medium">{t.leaderboard.accuracy}</th>
                        <th className="py-2.5 px-4 text-right font-medium">{t.leaderboard.date}</th>
                        {(onOpenCertificate || onOpenShareCard) && (
                          <th className="py-2.5 px-4 text-right font-medium">
                            {bn ? 'শেয়ার / সনদ' : 'Share / Cert'}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {personalSessions.slice(0, 20).map((s) => (
                        <tr key={s.id} className="hover:bg-surface-raised transition-colors">
                          <td className="py-2.5 px-4 text-ink">{MODE_LABELS[s.mode][uiLang]}</td>
                          <td className="py-2.5 px-4 text-xs text-ink-muted">{DIFFICULTY_LABELS[s.difficulty][uiLang]}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-ink-muted">
                            {t.toolbar.minShort(s.durationSec / 60)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-accent">
                            {bn ? toBnDigits(s.wpm) : s.wpm}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-success">
                            {bn ? `${toBnDigits(s.accuracy)}%` : `${s.accuracy}%`}
                          </td>
                          <td className="py-2.5 px-4 text-right text-xs text-ink-muted tabular-nums whitespace-nowrap">
                            {formatDate(s.createdAtMs)}
                          </td>
                          {(onOpenCertificate || onOpenShareCard) && (
                            <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-3">
                              {onOpenShareCard && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenShareCard({
                                      recipientName,
                                      mode: s.mode,
                                      difficulty: s.difficulty,
                                      durationSec: s.durationSec,
                                      wpm: s.wpm,
                                      rawWpm: s.rawWpm,
                                      accuracy: s.accuracy,
                                      streakDays: gamification.currentStreak,
                                      themeId: theme,
                                      uiLang,
                                      dateMs: s.createdAtMs,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink transition-colors"
                                  aria-label={bn ? 'শেয়ার কার্ড' : 'Share card'}
                                >
                                  <Share2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onOpenCertificate && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenCertificate({
                                      recipientName,
                                      mode: s.mode,
                                      difficulty: s.difficulty,
                                      durationSec: s.durationSec,
                                      wpm: s.wpm,
                                      rawWpm: s.rawWpm,
                                      accuracy: s.accuracy,
                                      correctChars: s.correctChars,
                                      errorChars: s.errorChars,
                                      issuedAtMs: s.createdAtMs,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover transition-colors"
                                >
                                  <Award className="w-3.5 h-3.5" />
                                  <span>{bn ? 'প্রিন্ট' : 'Print'}</span>
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
