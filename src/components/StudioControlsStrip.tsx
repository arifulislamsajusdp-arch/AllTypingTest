import React from 'react';
import { Flame, Palette, Volume2, VolumeX } from 'lucide-react';
import { THEMES } from '../lib/themes.ts';
import { SOUND_OPTIONS, playKeySound } from '../lib/sound.ts';
import { getLevelInfo } from '../lib/gamification.ts';
import { toBnDigits } from '../lib/i18n.ts';
import type { GamificationSnapshot, SoundProfile, ThemeId, UiLang } from '../types.ts';

interface StudioControlsStripProps {
  uiLang: UiLang;
  theme: ThemeId;
  onThemeChange: (next: ThemeId) => void;
  soundProfile: SoundProfile;
  onSoundChange: (next: SoundProfile) => void;
  gamification: GamificationSnapshot;
  onOpenProgress: () => void;
}

export const StudioControlsStrip: React.FC<StudioControlsStripProps> = ({
  uiLang,
  theme,
  onThemeChange,
  soundProfile,
  onSoundChange,
  gamification,
  onOpenProgress,
}) => {
  const bn = uiLang === 'bn';
  const lvl = getLevelInfo(gamification.xp);
  const goalPct = Math.min(
    100,
    Math.round((gamification.todayMinutes / Math.max(1, gamification.dailyGoalMinutes)) * 100),
  );

  return (
    <div className="no-print border-b border-hairline bg-surface/60">
      <div className="max-w-[1160px] mx-auto px-5 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Left: Daily Streak, Goal & Level */}
        <button
          type="button"
          onClick={onOpenProgress}
          className="inline-flex flex-wrap items-center gap-3 text-ink-muted hover:text-ink transition-colors text-left"
        >
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Flame className={`w-3.5 h-3.5 ${gamification.currentStreak > 0 ? 'text-accent' : 'text-ink-dim'}`} />
            <span className="font-mono tabular-nums font-semibold text-ink">
              {bn ? toBnDigits(gamification.currentStreak) : gamification.currentStreak}
            </span>
            <span>{bn ? 'দিনের স্ট্রিক' : 'day streak'}</span>
          </span>
          <span aria-hidden="true" className="text-ink-dim">·</span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span>{bn ? 'লেভেল' : 'Lvl'}</span>
            <span className="font-mono tabular-nums font-semibold text-ink">
              {bn ? toBnDigits(lvl.level) : lvl.level}
            </span>
            <span className="text-ink-dim tabular-nums">
              ({bn ? toBnDigits(gamification.xp) : gamification.xp} XP)
            </span>
          </span>
          <span aria-hidden="true" className="text-ink-dim hidden sm:inline">·</span>
          <span className="hidden sm:inline-flex items-center gap-2 whitespace-nowrap">
            <span>{bn ? 'আজকের লক্ষ্য' : 'Daily goal'}</span>
            <span className="w-16 h-1.5 rounded-full bg-hairline overflow-hidden inline-block">
              <span
                className="block h-full bg-success transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${goalPct / 100})` }}
              />
            </span>
            <span className="font-mono tabular-nums text-ink">
              {bn ? `${toBnDigits(Math.round(gamification.todayMinutes))}/${toBnDigits(gamification.dailyGoalMinutes)} মি.` : `${Math.round(gamification.todayMinutes)}/${gamification.dailyGoalMinutes}m`}
            </span>
          </span>
        </button>

        {/* Right: Sound & Theme Selectors */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Sound preset selector */}
          <label className="inline-flex items-center gap-1.5 text-ink-muted">
            {soundProfile === 'off' ? (
              <VolumeX className="w-3.5 h-3.5 text-ink-dim shrink-0" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-accent shrink-0" />
            )}
            <span className="sr-only">{bn ? 'কিবোর্ড সাউন্ড' : 'Typing sound'}</span>
            <select
              value={soundProfile}
              onChange={(e) => {
                const next = e.target.value as SoundProfile;
                onSoundChange(next);
                if (next !== 'off') playKeySound(next, 'normal');
              }}
              aria-label={bn ? 'কিবোর্ড সাউন্ড' : 'Typing sound'}
              className="bg-transparent text-xs font-medium text-ink hover:text-accent cursor-pointer outline-none py-0.5 pr-1"
            >
              {SOUND_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-surface text-ink">
                  {bn ? opt.labelBn : opt.labelEn}
                </option>
              ))}
            </select>
          </label>

          <span aria-hidden="true" className="text-ink-dim">|</span>

          {/* Theme swatches */}
          <div className="inline-flex items-center gap-1.5" role="group" aria-label={bn ? 'থিম নির্বাচন' : 'Theme selector'}>
            <Palette className="w-3.5 h-3.5 text-ink-muted mr-0.5 shrink-0" />
            {THEMES.map((item) => {
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onThemeChange(item.id)}
                  title={bn ? item.labelBn : item.labelEn}
                  aria-label={bn ? item.labelBn : item.labelEn}
                  aria-pressed={active}
                  className={[
                    'w-5 h-5 rounded-full border transition-transform duration-150 flex items-center justify-center shrink-0',
                    active ? 'scale-110 border-accent ring-2 ring-accent/40' : 'border-hairline-strong hover:scale-105',
                  ].join(' ')}
                  style={{ backgroundColor: item.canvas }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: item.accent }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
