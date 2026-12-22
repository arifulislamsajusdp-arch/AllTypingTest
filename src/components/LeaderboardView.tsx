import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Award, Loader2, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchLeaderboard } from '../lib/firebase.ts';
import { copy, DIFFICULTY_LABELS, MODE_LABELS, toBnDigits } from '../lib/i18n.ts';
import type { CertificatePayload } from './CertificateModal.tsx';
import type {
  Difficulty,
  LeaderboardEntry,
  SessionRecord,
  TypingMode,
  UiLang,
} from '../types.ts';

const MODES: TypingMode[] = ['english', 'bijoy52', 'unicode'];
const DIFFICULTIES: Array<Difficulty | 'all'> = ['all', 'easy', 'medium', 'hard'];
const DURATIONS: Array<number | 'all'> = ['all', 60, 120, 180, 300];

interface LeaderboardViewProps {
  uiLang: UiLang;
  activeMode: TypingMode;
  currentUid: string | null;
  recipientName?: string;
  personalSessions: SessionRecord[];
  loadingPersonal: boolean;
  onStartTest: () => void;
  onRequestSignIn: () => void;
  onOpenCertificate?: (payload: CertificatePayload) => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  uiLang,
  activeMode,
  currentUid,
  recipientName = '',
  personalSessions,
  loadingPersonal,
  onStartTest,
  onRequestSignIn,
  onOpenCertificate,
}) => {
  const t = copy(uiLang);
  const [subTab, setSubTab] = useState<'global' | 'personal'>('global');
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
      return new Intl.DateTimeFormat(uiLang === 'bn' ? 'bn-BD' : 'en-US', {
        month: 'short',
        day: 'numeric',
      }).format(new Date(ms));
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-semibold text-[#E2E8F0]">{t.leaderboard.title}</h1>
          <p className="text-sm text-[#94A3B8]">{t.leaderboard.subtitle}</p>
        </div>

        {/* Sub-view segmented tabs */}
        <div className="flex items-center gap-1 bg-[#121826] p-1 rounded-lg border border-[#1F2A3E] shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('global')}
            className={[
              'inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
              subTab === 'global' ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
            ].join(' ')}
          >
            <Award className="w-3.5 h-3.5" />
            {t.leaderboard.tabGlobal}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('personal')}
            className={[
              'inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
              subTab === 'personal' ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
            ].join(' ')}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            {t.leaderboard.tabPersonal}
          </button>
        </div>
      </div>

      {subTab === 'global' ? (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 bg-[#121826] p-1 rounded-lg border border-[#1F2A3E]">
              {MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFilterMode(m)}
                  className={[
                    'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                    filterMode === m ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
                  ].join(' ')}
                >
                  {MODE_LABELS[m][uiLang]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-[#121826] p-1 rounded-lg border border-[#1F2A3E]">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setFilterDiff(d)}
                  className={[
                    'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                    filterDiff === d ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
                  ].join(' ')}
                >
                  {d === 'all' ? t.leaderboard.allLevels : DIFFICULTY_LABELS[d][uiLang]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-[#121826] p-1 rounded-lg border border-[#1F2A3E]">
              {DURATIONS.map((sec) => (
                <button
                  key={String(sec)}
                  type="button"
                  onClick={() => setFilterDur(sec)}
                  className={[
                    'px-2.5 py-1.5 text-xs font-medium rounded-md tabular-nums transition-colors whitespace-nowrap shrink-0',
                    filterDur === sec ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
                  ].join(' ')}
                >
                  {sec === 'all' ? t.leaderboard.allTimes : t.toolbar.minShort(sec / 60)}
                </button>
              ))}
            </div>
          </div>

          {/* Ranked Table */}
          <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl overflow-hidden">
            {loadingGlobal ? (
              <div className="flex items-center justify-center py-16 gap-2 text-sm text-[#94A3B8]">
                <Loader2 className="w-4 h-4 animate-spin text-[#F59E0B]" />
                {t.leaderboard.loading}
              </div>
            ) : globalError ? (
              <div className="flex flex-col items-center justify-center py-14 gap-2 text-center px-4">
                <AlertCircle className="w-5 h-5 text-[#F43F5E]" />
                <p className="text-sm text-[#E2E8F0]">{t.leaderboard.errorLoad}</p>
              </div>
            ) : entries.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-4 text-center px-4">
                <p className="text-sm text-[#94A3B8] max-w-md">{t.leaderboard.emptyGlobal}</p>
                <button
                  type="button"
                  onClick={onStartTest}
                  className="px-4 py-2 rounded-lg bg-[#F59E0B] text-[#0B0F17] text-xs font-semibold hover:bg-[#FBBF24] transition-colors whitespace-nowrap"
                >
                  {t.leaderboard.startTestCta}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#1F2A3E] text-xs text-[#94A3B8]">
                      <th className="py-3 px-4 text-left font-medium w-16">{t.leaderboard.rank}</th>
                      <th className="py-3 px-4 text-left font-medium">{t.leaderboard.player}</th>
                      <th className="py-3 px-4 text-left font-medium">{t.leaderboard.level}</th>
                      <th className="py-3 px-4 text-right font-medium">{t.leaderboard.duration}</th>
                      <th className="py-3 px-4 text-right font-medium">{t.leaderboard.wpm}</th>
                      <th className="py-3 px-4 text-right font-medium">{t.leaderboard.accuracy}</th>
                      <th className="py-3 px-4 text-right font-medium">{t.leaderboard.date}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F2A3E]">
                    {entries.map((row, idx) => {
                      const isMe = currentUid && row.uid === currentUid;
                      return (
                        <tr
                          key={row.id}
                          className={isMe ? 'bg-[#F59E0B]/10' : 'hover:bg-[#172033] transition-colors'}
                        >
                          <td className="py-3 px-4 font-mono tabular-nums text-[#CBD5E1]">
                            {uiLang === 'bn' ? toBnDigits(idx + 1) : idx + 1}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              {row.photoURL ? (
                                <img
                                  src={row.photoURL}
                                  alt={row.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 rounded-full object-cover border border-[#1F2A3E] shrink-0"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-[#1D2840] text-[#FDE68A] text-xs font-semibold flex items-center justify-center shrink-0">
                                  {row.displayName.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <span className="font-medium text-[#E2E8F0] truncate max-w-[180px]">
                                {row.displayName}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#94A3B8]">
                            {DIFFICULTY_LABELS[row.difficulty][uiLang]}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#94A3B8]">
                            {t.toolbar.minShort(row.durationSec / 60)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#F59E0B]">
                            {uiLang === 'bn' ? toBnDigits(row.wpm) : row.wpm}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#10B981]">
                            {uiLang === 'bn' ? `${toBnDigits(row.accuracy)}%` : `${row.accuracy}%`}
                          </td>
                          <td className="py-3 px-4 text-right text-xs text-[#94A3B8] tabular-nums whitespace-nowrap">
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
        /* Personal Progress View */
        <div className="space-y-6">
          {!currentUid ? (
            <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-10 text-center space-y-4">
              <p className="text-sm text-[#94A3B8] max-w-md mx-auto">{t.leaderboard.emptyPersonal}</p>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="px-4 py-2 rounded-lg bg-[#F59E0B] text-[#0B0F17] text-xs font-semibold hover:bg-[#FBBF24] transition-colors whitespace-nowrap"
              >
                {t.auth.signIn}
              </button>
            </div>
          ) : loadingPersonal ? (
            <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl py-16 flex items-center justify-center gap-2 text-sm text-[#94A3B8]">
              <Loader2 className="w-4 h-4 animate-spin text-[#F59E0B]" />
              {t.leaderboard.loading}
            </div>
          ) : personalSessions.length === 0 ? (
            <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-10 text-center space-y-4">
              <p className="text-sm text-[#94A3B8] max-w-md mx-auto">{t.leaderboard.emptyPersonal}</p>
              <button
                type="button"
                onClick={onStartTest}
                className="px-4 py-2 rounded-lg bg-[#F59E0B] text-[#0B0F17] text-xs font-semibold hover:bg-[#FBBF24] transition-colors whitespace-nowrap"
              >
                {t.leaderboard.startTestCta}
              </button>
            </div>
          ) : (
            <>
              {/* Compact Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-5">
                  <div className="text-xs text-[#94A3B8] mb-1">{t.leaderboard.totalTests}</div>
                  <div className="text-3xl font-semibold font-mono tabular-nums text-[#E2E8F0]">
                    {uiLang === 'bn' ? toBnDigits(personalStats.total) : personalStats.total}
                  </div>
                </div>
                <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-5">
                  <div className="text-xs text-[#94A3B8] mb-1">{t.leaderboard.bestWpm}</div>
                  <div className="text-3xl font-semibold font-mono tabular-nums text-[#F59E0B]">
                    {uiLang === 'bn' ? toBnDigits(personalStats.bestWpm) : personalStats.bestWpm}
                  </div>
                </div>
                <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-5">
                  <div className="text-xs text-[#94A3B8] mb-1">{t.leaderboard.avgAccuracy}</div>
                  <div className="text-3xl font-semibold font-mono tabular-nums text-[#10B981]">
                    {uiLang === 'bn' ? `${toBnDigits(personalStats.avgAcc)}%` : `${personalStats.avgAcc}%`}
                  </div>
                </div>
              </div>

              {/* Trend Chart */}
              <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl p-6 space-y-3">
                <h2 className="text-sm font-semibold text-[#E2E8F0]">{t.leaderboard.trendTitle}</h2>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="progressGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="run" stroke="#475569" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="#475569" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B0F17',
                          border: '1px solid #1F2A3E',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: '#E2E8F0',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="wpm"
                        stroke="#10B981"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#progressGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Recent History Table */}
              <div className="bg-[#121826] border border-[#1F2A3E] rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#1F2A3E] text-sm font-semibold text-[#E2E8F0]">
                  {t.leaderboard.recentHistory}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#1F2A3E] text-xs text-[#94A3B8]">
                        <th className="py-2.5 px-4 text-left font-medium">{t.leaderboard.mode}</th>
                        <th className="py-2.5 px-4 text-left font-medium">{t.leaderboard.level}</th>
                        <th className="py-2.5 px-4 text-right font-medium">{t.leaderboard.duration}</th>
                        <th className="py-2.5 px-4 text-right font-medium">{t.leaderboard.wpm}</th>
                        <th className="py-2.5 px-4 text-right font-medium">{t.leaderboard.accuracy}</th>
                        <th className="py-2.5 px-4 text-right font-medium">{t.leaderboard.date}</th>
                        {onOpenCertificate && (
                          <th className="py-2.5 px-4 text-right font-medium">
                            {uiLang === 'bn' ? 'সনদ' : 'Cert'}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F2A3E]">
                      {personalSessions.slice(0, 20).map((s) => (
                        <tr key={s.id} className="hover:bg-[#172033] transition-colors">
                          <td className="py-2.5 px-4 text-[#E2E8F0]">{MODE_LABELS[s.mode][uiLang]}</td>
                          <td className="py-2.5 px-4 text-xs text-[#94A3B8]">{DIFFICULTY_LABELS[s.difficulty][uiLang]}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#94A3B8]">
                            {t.toolbar.minShort(s.durationSec / 60)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#F59E0B]">
                            {uiLang === 'bn' ? toBnDigits(s.wpm) : s.wpm}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#10B981]">
                            {uiLang === 'bn' ? `${toBnDigits(s.accuracy)}%` : `${s.accuracy}%`}
                          </td>
                          <td className="py-2.5 px-4 text-right text-xs text-[#94A3B8] tabular-nums whitespace-nowrap">
                            {formatDate(s.createdAtMs)}
                          </td>
                          {onOpenCertificate && (
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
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
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#F59E0B] hover:text-[#FBBF24] transition-colors"
                              >
                                <Award className="w-3.5 h-3.5" />
                                <span>{uiLang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
                              </button>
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
