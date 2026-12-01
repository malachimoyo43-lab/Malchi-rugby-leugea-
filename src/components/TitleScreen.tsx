import React, { useState } from 'react';
import {
  Play,
  Trophy,
  GraduationCap,
  Users,
  BarChart3,
  ShoppingBag,
  Settings,
  Dumbbell,
  ChevronRight,
  Shield,
} from 'lucide-react';
import {
  ActiveScreen,
  GameSettings,
  TeamData,
  TimeOfDay,
  WeatherCondition,
} from '../types/rugby';
import { MalachiTitleLockup, OfficialSponsorsStrip } from './SponsorLogos';
import { TeamCrest } from './TeamCrest';
import coverAthleteImg from '../assets/images/malachi_cover_athlete.webp';

interface TitleScreenProps {
  teams: TeamData[];
  homeTeamId: string;
  awayTeamId: string;
  settings: GameSettings;
  credits: number;
  careerSummary: string;
  onSelectHomeTeam: (id: string) => void;
  onSelectAwayTeam: (id: string) => void;
  onUpdateMatchConditions: (timeOfDay: TimeOfDay, weather: WeatherCondition) => void;
  onUpdateHalfMinutes: (halfMinutes: 1 | 2 | 3) => void;
  onStartQuickMatch: () => void;
  onNavigate: (screen: ActiveScreen) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  teams,
  homeTeamId,
  awayTeamId,
  settings,
  credits,
  careerSummary,
  onSelectHomeTeam,
  onSelectAwayTeam,
  onUpdateMatchConditions,
  onUpdateHalfMinutes,
  onStartQuickMatch,
  onNavigate,
}) => {
  const [coverLoadError, setCoverLoadError] = useState(false);
  const homeTeam = teams.find((t) => t.id === homeTeamId) ?? teams[0];
  const awayTeam = teams.find((t) => t.id === awayTeamId) ?? teams[1];

  const renderTeamOptions = () => (
    <>
      <optgroup label="African & Test Nations">
        {teams
          .filter((t) => t.tier === 'international')
          .map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.rating})
            </option>
          ))}
      </optgroup>
      <optgroup label="Zimbabwe Rugby Clubs">
        {teams
          .filter((t) => t.tier === 'club')
          .map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.rating})
            </option>
          ))}
      </optgroup>
      <optgroup label="Zimbabwe Schoolboy Teams">
        {teams
          .filter((t) => t.tier === 'school')
          .map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.rating})
            </option>
          ))}
      </optgroup>
    </>
  );

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 bg-gradient-to-r from-[#050c08]/88 via-[#050c08]/46 to-[#050c08]/84 overflow-y-auto rugby-scroll">
      {/* Top Bar: Brand Lockup · Clean Unboxed Metadata · 3 Utility Actions */}
      <header className="flex flex-wrap items-center justify-between gap-3 max-w-7xl w-full mx-auto shrink-0">
        <div className="flex items-center gap-5 min-w-0">
          <MalachiTitleLockup compact />
          <div className="hidden lg:flex items-center gap-2 text-xs text-stone-300">
            <span>15-a-Side Rugby Union</span>
            <span className="text-stone-500" aria-hidden="true">·</span>
            <span className="text-amber-400 font-semibold">{careerSummary}</span>
            <span className="text-stone-500" aria-hidden="true">·</span>
            <span className="font-mono-num text-emerald-400 font-bold">
              {credits.toLocaleString()} CR
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs shrink-0">
          <span className="lg:hidden font-mono-num text-amber-300 font-bold mr-1">
            {credits.toLocaleString()} CR
          </span>
          <button
            onClick={() => onNavigate('stats')}
            className="px-3 py-2 rounded bg-[#0c1712]/90 border border-white/15 text-stone-200 hover:border-amber-400 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Stats</span>
          </button>
          <button
            onClick={() => onNavigate('shop')}
            className="px-3 py-2 rounded bg-[#0c1712]/90 border border-white/15 text-stone-200 hover:border-amber-400 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
            <span>Sponsors</span>
          </button>
          <button
            onClick={() => onNavigate('settings')}
            className="px-3 py-2 rounded bg-[#0c1712]/90 border border-white/15 text-stone-200 hover:border-amber-400 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      {/* 3-Column Sports Cover Hub: Quick Match · Cover Athlete Showcase · Competition Modes */}
      <main className="max-w-7xl w-full mx-auto flex-1 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch my-2 min-h-0">
        {/* Left Column: Primary Quick Match Staging Card */}
        <section className="md:col-span-5 p-3.5 sm:p-4 rounded-md bg-[#08130e]/92 border border-white/15 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-display text-sm font-bold text-amber-400 uppercase tracking-wider truncate">
              Quick Match · {homeTeam.stadiumName}
            </span>
            <span className="font-mono-num text-[11px] text-stone-400 shrink-0">
              {settings.resolution.toUpperCase()} · {settings.targetFps} FPS
            </span>
          </div>

          {/* Home vs Away Crest Matchup Banner */}
          <div className="flex items-center justify-between gap-3 py-2.5 px-3 rounded bg-[#050d09] border border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamCrest team={homeTeam} size="lg" />
              <div className="min-w-0">
                <div className="text-[11px] text-stone-400">Home</div>
                <div className="font-display text-lg font-extrabold text-white truncate leading-tight">
                  {homeTeam.shortName}
                </div>
                <div className="font-mono-num text-[11px] text-emerald-400 font-semibold">
                  OVR {homeTeam.rating}
                </div>
              </div>
            </div>

            <div className="font-display text-base font-extrabold text-amber-400 px-2 shrink-0">
              VS
            </div>

            <div className="flex items-center gap-2.5 min-w-0 text-right">
              <div className="min-w-0">
                <div className="text-[11px] text-stone-400">Away</div>
                <div className="font-display text-lg font-extrabold text-white truncate leading-tight">
                  {awayTeam.shortName}
                </div>
                <div className="font-mono-num text-[11px] text-amber-300 font-semibold">
                  OVR {awayTeam.rating}
                </div>
              </div>
              <TeamCrest team={awayTeam} size="lg" />
            </div>
          </div>

          {/* Team Selection Dropdowns */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-stone-400 mb-1">
                Select Home Team
              </label>
              <select
                value={homeTeamId}
                onChange={(e) => onSelectHomeTeam(e.target.value)}
                className="w-full px-2.5 py-2 rounded bg-[#060d09] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-amber-400"
              >
                {renderTeamOptions()}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-stone-400 mb-1">
                Select Away Team
              </label>
              <select
                value={awayTeamId}
                onChange={(e) => onSelectAwayTeam(e.target.value)}
                className="w-full px-2.5 py-2 rounded bg-[#060d09] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-amber-400"
              >
                {renderTeamOptions()}
              </select>
            </div>
          </div>

          {/* Time, Weather & Match Length */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <select
                aria-label="Match Time of Day"
                value={settings.timeOfDay}
                onChange={(e) =>
                  onUpdateMatchConditions(e.target.value as TimeOfDay, settings.weather)
                }
                className="px-2.5 py-2 rounded bg-[#060d09] border border-white/15 text-stone-200 focus:outline-none focus:border-amber-400"
              >
                <option value="day">Day</option>
                <option value="dusk">Dusk</option>
                <option value="night">Night</option>
              </select>
              <select
                aria-label="Match Weather"
                value={settings.weather}
                onChange={(e) =>
                  onUpdateMatchConditions(settings.timeOfDay, e.target.value as WeatherCondition)
                }
                className="px-2.5 py-2 rounded bg-[#060d09] border border-white/15 text-stone-200 focus:outline-none focus:border-amber-400"
              >
                <option value="clear">Clear</option>
                <option value="overcast">Overcast</option>
                <option value="rain">Rain</option>
              </select>
            </div>

            <div
              className="flex items-center rounded bg-[#060d09] border border-white/15 overflow-hidden text-xs"
              role="group"
              aria-label="Match Duration"
            >
              {(
                [
                  [1, '2m'],
                  [2, '4m'],
                  [3, '6m'],
                ] as const
              ).map(([halfMin, label]) => {
                const active = settings.matchHalfMinutes === halfMin;
                return (
                  <button
                    key={halfMin}
                    type="button"
                    onClick={() => onUpdateHalfMinutes(halfMin)}
                    title={`${halfMin * 2} Minute Match (2 × ${halfMin} min halves)`}
                    className={`px-3 py-2 font-mono-num font-bold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-300 hover:bg-white/10'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Match Launch Button */}
          <button
            onClick={onStartQuickMatch}
            className="w-full py-2.5 px-5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-lg font-extrabold tracking-wider flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>KICK OFF · {homeTeam.code} vs {awayTeam.code}</span>
          </button>
        </section>

        {/* Center Column: Full Uncropped Cover Star Athlete Portrait */}
        <section className="md:col-span-4 relative min-h-[260px] h-full rounded-md overflow-hidden border border-amber-400/40 bg-[radial-gradient(ellipse_at_center,#102d1d_0%,#06110b_62%,#030805_100%)] flex flex-col justify-between shadow-2xl">
          <div className="relative flex-1 min-h-[220px] flex items-end justify-center overflow-hidden pt-1">
            {!coverLoadError ? (
              <img
                src={coverAthleteImg}
                alt="Malachi Rugby cover athlete in green and gold rugby jersey with arms folded"
                referrerPolicy="no-referrer"
                onError={() => setCoverLoadError(true)}
                className="w-full h-full max-h-full object-contain object-bottom drop-shadow-[0_12px_28px_rgba(0,0,0,0.85)]"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                <Shield className="w-12 h-12 text-amber-400 mb-2" />
                <div className="font-display text-xl font-extrabold text-white tracking-wide">
                  MALACHI RUGBY
                </div>
              </div>
            )}
          </div>
          <div className="px-3.5 py-2 bg-[#040a07]/92 border-t border-white/10 flex items-center justify-between gap-2 shrink-0">
            <span className="font-display text-sm font-extrabold text-white tracking-wide truncate">
              Malachi Rugby Union
            </span>
            <span className="text-[11px] font-semibold text-amber-400 tracking-wide whitespace-nowrap shrink-0">
              Cover Edition
            </span>
          </div>
        </section>

        {/* Right Column: 4 Core Competition & Management Modes */}
        <section className="md:col-span-3 flex flex-col justify-between gap-2.5">
          <button
            onClick={() => onNavigate('career')}
            className="group text-left p-3.5 rounded-md bg-[#08130e]/92 border border-emerald-500/35 hover:border-amber-400 transition-colors flex items-center justify-between gap-2.5 flex-1"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <GraduationCap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-white tracking-wide leading-tight">
                  Career Mode
                </h2>
                <p className="text-[11px] text-stone-300 mt-0.5 truncate">
                  {careerSummary}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-500 group-hover:text-amber-400 shrink-0 transition-colors" />
          </button>

          <button
            onClick={() => onNavigate('tournaments')}
            className="group text-left p-3.5 rounded-md bg-[#08130e]/92 border border-white/15 hover:border-amber-400 transition-colors flex items-center justify-between gap-2.5 flex-1"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Trophy className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-white tracking-wide leading-tight">
                  Tournament
                </h2>
                <p className="text-[11px] text-stone-300 mt-0.5 truncate">
                  African Cup, Zim Clubs &amp; World Cup
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-500 group-hover:text-amber-400 shrink-0 transition-colors" />
          </button>

          <button
            onClick={() => onNavigate('training')}
            className="group text-left p-3.5 rounded-md bg-[#08130e]/92 border border-white/15 hover:border-amber-400 transition-colors flex items-center justify-between gap-2.5 flex-1"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Dumbbell className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-white tracking-wide leading-tight">
                  Training
                </h2>
                <p className="text-[11px] text-stone-300 mt-0.5 truncate">
                  Scrums, Lineouts, Rucks &amp; Kicking
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-500 group-hover:text-amber-400 shrink-0 transition-colors" />
          </button>

          <button
            onClick={() => onNavigate('team_mgmt')}
            className="group text-left p-3.5 rounded-md bg-[#08130e]/92 border border-white/15 hover:border-amber-400 transition-colors flex items-center justify-between gap-2.5 flex-1"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Users className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-white tracking-wide leading-tight">
                  Team Management
                </h2>
                <p className="text-[11px] text-stone-300 mt-0.5 truncate">
                  Starting XV, Bench &amp; Tactics
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-500 group-hover:text-amber-400 shrink-0 transition-colors" />
          </button>
        </section>
      </main>

      {/* Bottom Footer: Official Sponsors Strip */}
      <footer className="max-w-7xl w-full mx-auto pt-2 border-t border-white/10 shrink-0">
        <OfficialSponsorsStrip />
      </footer>
    </div>
  );
};
