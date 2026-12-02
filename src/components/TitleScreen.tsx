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
  ArrowUpRight,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  ActiveScreen,
  GameSettings,
  KickHeightMode,
  TeamData,
  TeamTactics,
  TimeOfDay,
  WeatherCondition,
} from '../types/rugby';
import { MalachiTitleLockup, OfficialSponsorsStrip } from './SponsorLogos';
import { TeamCrest } from './TeamCrest';
import { TacticsPanel } from './TacticsPanel';
import coverAthleteImg from '../assets/images/malachi_cover_athlete.webp';

interface TitleScreenProps {
  teams: TeamData[];
  homeTeamId: string;
  awayTeamId: string;
  settings: GameSettings;
  credits: number;
  careerSummary: string;
  kickHeightMode: KickHeightMode;
  onSelectHomeTeam: (id: string) => void;
  onSelectAwayTeam: (id: string) => void;
  onUpdateHomeTactics: (tactics: TeamTactics) => void;
  onUpdateMatchConditions: (timeOfDay: TimeOfDay, weather: WeatherCondition) => void;
  onUpdateHalfMinutes: (halfMinutes: 1 | 2 | 3) => void;
  onToggleKickHeight: () => void;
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
  kickHeightMode,
  onSelectHomeTeam,
  onSelectAwayTeam,
  onUpdateHomeTactics,
  onUpdateMatchConditions,
  onUpdateHalfMinutes,
  onToggleKickHeight,
  onStartQuickMatch,
  onNavigate,
}) => {
  const [coverLoadError, setCoverLoadError] = useState(false);
  const [showPreMatchTactics, setShowPreMatchTactics] = useState(false);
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
    <div className="absolute inset-0 z-20 bg-[#101010] overflow-hidden flex flex-col justify-between">
      {/* Full-Screen Zimbabwe Sables Cover Photograph Background */}
      {!coverLoadError ? (
        <img
          src={coverAthleteImg}
          alt="Zimbabwe Sables cover star wearing green and gold rugby jersey with arms folded"
          referrerPolicy="no-referrer"
          onError={() => setCoverLoadError(true)}
          className="absolute inset-0 w-full h-full object-cover object-[76%_18%] pointer-events-none select-none"
        />
      ) : (
        <div className="absolute inset-0 bg-[#123D2A]/40 flex items-center justify-end pr-16 pointer-events-none">
          <Shield className="w-28 h-28 text-[#D6AA45]/30" />
        </div>
      )}

      {/* Left-weighted contrast scrim keeping right-side athlete sharp & unobscured */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(16,16,16,0.95) 0%, rgba(16,16,16,0.82) 44%, rgba(16,16,16,0.28) 72%, rgba(16,16,16,0.08) 100%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-24 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(16,16,16,0) 0%, rgba(16,16,16,0.92) 100%)',
        }}
      />

      {/* Main Content Layer */}
      <div className="relative z-10 flex flex-col justify-between h-full p-3 sm:p-5 overflow-y-auto rugby-scroll">
        {/* Top Console Navigation Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 max-w-7xl w-full mx-auto shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <MalachiTitleLockup compact />
            <div className="hidden lg:flex items-center gap-2.5 text-xs text-stone-200">
              <span className="font-semibold text-[#D6AA45]">{careerSummary}</span>
              <span className="text-stone-500" aria-hidden="true">·</span>
              <span className="font-mono-num text-white font-bold">
                {credits.toLocaleString()} CR
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs shrink-0">
            <span className="lg:hidden font-mono-num text-[#D6AA45] font-bold mr-1">
              {credits.toLocaleString()} CR
            </span>
            <button
              onClick={() => onNavigate('stats')}
              className="px-4 py-2.5 rounded-xl bg-[#101010]/90 hover:bg-[#123D2A] border border-[#D6AA45]/45 hover:border-[#D6AA45] hover:ring-1 hover:ring-[#D6AA45]/70 text-white font-display text-sm font-bold tracking-wider uppercase flex items-center gap-2 transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 shadow-lg"
            >
              <BarChart3 className="w-4 h-4 text-[#D6AA45]" />
              <span>Stats</span>
            </button>
            <button
              onClick={() => onNavigate('shop')}
              className="px-4 py-2.5 rounded-xl bg-[#101010]/90 hover:bg-[#123D2A] border border-[#D6AA45]/45 hover:border-[#D6AA45] hover:ring-1 hover:ring-[#D6AA45]/70 text-white font-display text-sm font-bold tracking-wider uppercase flex items-center gap-2 transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 shadow-lg"
            >
              <ShoppingBag className="w-4 h-4 text-[#D6AA45]" />
              <span>Sponsors</span>
            </button>
            <button
              onClick={() => onNavigate('settings')}
              className="px-4 py-2.5 rounded-xl bg-[#123D2A]/95 hover:bg-[#195239] border border-[#D6AA45]/70 hover:border-[#D6AA45] hover:ring-1 hover:ring-[#D6AA45]/80 text-white font-display text-sm font-bold tracking-wider uppercase flex items-center gap-2 transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 shadow-lg"
            >
              <Settings className="w-4 h-4 text-[#D6AA45]" />
              <span>Settings</span>
            </button>
          </div>
        </header>

        {/* Left Console Command Column — Right Side Open for Cover Star */}
        <main className="max-w-7xl w-full mx-auto flex-1 flex items-center my-2 min-h-0">
          <div className="w-full md:w-[60%] lg:w-[53%] max-w-[630px] flex flex-col gap-3">
            {/* Quick Match Broadcast Staging Card */}
            <section className="p-3.5 sm:p-4 rounded-xl bg-[#101010]/92 border border-[#D6AA45]/45 shadow-2xl space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-display text-sm font-extrabold text-[#D6AA45] uppercase tracking-wider truncate">
                  Exhibition Match · {homeTeam.stadiumName}
                </span>
                <span className="font-mono-num text-[11px] font-bold text-white/90 shrink-0">
                  HIGH · {settings.resolution.toUpperCase()} · 60 FPS
                </span>
              </div>

              {/* Home vs Away Crest Header */}
              <div className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-[#123D2A]/45 border border-[#D6AA45]/30">
                <div className="flex items-center gap-2.5 min-w-0">
                  <TeamCrest team={homeTeam} size="lg" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-[#D6AA45] uppercase tracking-wider">
                      HOME
                    </div>
                    <div className="font-display text-lg sm:text-xl font-extrabold text-white truncate leading-tight">
                      {homeTeam.shortName}
                    </div>
                    <div className="font-mono-num text-[11px] text-white/80 font-semibold">
                      OVR {homeTeam.rating}
                    </div>
                  </div>
                </div>

                <div className="font-display text-lg font-extrabold text-[#D6AA45] px-2 shrink-0">
                  VS
                </div>

                <div className="flex items-center gap-2.5 min-w-0 text-right">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                      AWAY
                    </div>
                    <div className="font-display text-lg sm:text-xl font-extrabold text-white truncate leading-tight">
                      {awayTeam.shortName}
                    </div>
                    <div className="font-mono-num text-[11px] text-[#D6AA45] font-semibold">
                      OVR {awayTeam.rating}
                    </div>
                  </div>
                  <TeamCrest team={awayTeam} size="lg" />
                </div>
              </div>

              {/* Team Selectors */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                    Home Squad
                  </label>
                  <select
                    value={homeTeamId}
                    onChange={(e) => onSelectHomeTeam(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#101010] border border-[#D6AA45]/35 text-xs font-semibold text-white focus:outline-none focus:border-[#D6AA45]"
                  >
                    {renderTeamOptions()}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                    Away Squad
                  </label>
                  <select
                    value={awayTeamId}
                    onChange={(e) => onSelectAwayTeam(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#101010] border border-[#D6AA45]/35 text-xs font-semibold text-white focus:outline-none focus:border-[#D6AA45]"
                  >
                    {renderTeamOptions()}
                  </select>
                </div>
              </div>

              {/* Match Conditions + Kick Height + Match Length */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Match Time of Day"
                    value={settings.timeOfDay}
                    onChange={(e) =>
                      onUpdateMatchConditions(e.target.value as TimeOfDay, settings.weather)
                    }
                    className="px-2.5 py-2 rounded-xl bg-[#101010] border border-[#D6AA45]/35 text-white font-semibold focus:outline-none focus:border-[#D6AA45]"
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
                    className="px-2.5 py-2 rounded-xl bg-[#101010] border border-[#D6AA45]/35 text-white font-semibold focus:outline-none focus:border-[#D6AA45]"
                  >
                    <option value="clear">Clear</option>
                    <option value="overcast">Overcast</option>
                    <option value="rain">Rain</option>
                  </select>
                  <button
                    type="button"
                    onClick={onToggleKickHeight}
                    title="Default Kickoff & Punt Trajectory (High vs Low)"
                    className="px-2.5 py-2 rounded-xl bg-[#123D2A] border border-[#D6AA45]/55 hover:border-[#D6AA45] text-white font-bold flex items-center gap-1 transition-all active:scale-95 whitespace-nowrap shrink-0"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#D6AA45]" />
                    <span>KICK: {kickHeightMode.toUpperCase()}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPreMatchTactics(true)}
                    title="Configure Strategy, Formation, Defence, Tempo & Kicking"
                    className="px-2.5 py-2 rounded-xl bg-[#101010] border border-[#D6AA45]/75 hover:bg-[#123D2A] hover:border-[#D6AA45] text-[#D6AA45] font-bold flex items-center gap-1 transition-all active:scale-95 whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>TACTICS · {homeTeam.tactics.attackFormation.toUpperCase()}</span>
                  </button>
                </div>

                <div
                  className="flex items-center rounded-xl bg-[#101010] border border-[#D6AA45]/35 overflow-hidden"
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
                        className={`px-3 py-2 font-mono-num font-bold transition-all whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#D6AA45] text-[#101010]'
                            : 'text-stone-200 hover:bg-[#123D2A]/60'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary Luxury Console KICK OFF CTA */}
              <button
                onClick={onStartQuickMatch}
                className="w-full py-3 px-5 rounded-xl bg-[#D6AA45] hover:brightness-110 border-2 border-[#FFFFFF]/35 text-[#101010] font-display text-xl font-extrabold tracking-widest uppercase flex items-center justify-center gap-2.5 shadow-xl transition-all duration-150 active:scale-[0.97] whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>KICK OFF · {homeTeam.code} VS {awayTeam.code}</span>
              </button>
            </section>

            {/* 2x2 Rounded Rectangular Competition & Squad Navigation Grid */}
            <section className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => onNavigate('career')}
                className="group text-left p-3.5 rounded-xl bg-[#123D2A]/90 hover:bg-[#184f37] border border-[#D6AA45]/55 hover:border-[#D6AA45] hover:ring-1 hover:ring-[#D6AA45]/80 transition-all duration-150 active:scale-[0.97] flex items-center justify-between gap-2.5 shadow-xl"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#101010]/70 border border-[#D6AA45]/50 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5 text-[#D6AA45]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base font-extrabold text-white tracking-wider uppercase leading-tight">
                      Career Mode
                    </div>
                    <div className="text-[11px] text-stone-200 truncate">
                      {careerSummary}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#D6AA45] shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>

              <button
                onClick={() => onNavigate('tournaments')}
                className="group text-left p-3.5 rounded-xl bg-[#101010]/90 hover:bg-[#123D2A]/90 border border-[#D6AA45]/45 hover:border-[#D6AA45] hover:ring-1 hover:ring-[#D6AA45]/80 transition-all duration-150 active:scale-[0.97] flex items-center justify-between gap-2.5 shadow-xl"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#123D2A] border border-[#D6AA45]/50 flex items-center justify-center shrink-0">
                    <Trophy className="w-5 h-5 text-[#D6AA45]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base font-extrabold text-white tracking-wider uppercase leading-tight">
                      Tournaments
                    </div>
                    <div className="text-[11px] text-stone-300 truncate">
                      African Cup &amp; World Cup
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#D6AA45] shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>

              <button
                onClick={() => onNavigate('training')}
                className="group text-left p-3.5 rounded-xl bg-[#101010]/90 hover:bg-[#123D2A]/90 border border-[#D6AA45]/45 hover:border-[#D6AA45] hover:ring-1 hover:ring-[#D6AA45]/80 transition-all duration-150 active:scale-[0.97] flex items-center justify-between gap-2.5 shadow-xl"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#123D2A] border border-[#D6AA45]/50 flex items-center justify-center shrink-0">
                    <Dumbbell className="w-5 h-5 text-[#D6AA45]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base font-extrabold text-white tracking-wider uppercase leading-tight">
                      Training Ground
                    </div>
                    <div className="text-[11px] text-stone-300 truncate">
                      Scrums, Lineouts &amp; Kicks
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#D6AA45] shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>

              <button
                onClick={() => onNavigate('team_mgmt')}
                className="group text-left p-3.5 rounded-xl bg-[#101010]/90 hover:bg-[#123D2A]/90 border border-[#D6AA45]/45 hover:border-[#D6AA45] hover:ring-1 hover:ring-[#D6AA45]/80 transition-all duration-150 active:scale-[0.97] flex items-center justify-between gap-2.5 shadow-xl"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#123D2A] border border-[#D6AA45]/50 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-[#D6AA45]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base font-extrabold text-white tracking-wider uppercase leading-tight">
                      Squad &amp; Tactics
                    </div>
                    <div className="text-[11px] text-stone-300 truncate">
                      Starting XV &amp; Gameplan
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#D6AA45] shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            </section>
          </div>
        </main>

        {/* Bottom Sponsors & Zimbabwe Edition Footer */}
        <footer className="max-w-7xl w-full mx-auto pt-2 border-t border-[#D6AA45]/25 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <OfficialSponsorsStrip />
          <span className="text-[11px] font-display font-bold tracking-wider uppercase text-[#D6AA45]">
            Zimbabwe Sables Edition
          </span>
        </footer>
      </div>

      {/* Pre-Match Tactical Gameplan Modal */}
      {showPreMatchTactics && (
        <div className="fixed inset-0 z-40 bg-[#101010]/90 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[90vh] bg-[#161616] border border-[#D6AA45]/65 rounded-2xl overflow-hidden flex flex-col shadow-2xl">
            <div className="px-5 py-3.5 bg-[#123D2A]/65 border-b border-[#D6AA45]/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <TeamCrest team={homeTeam} size="sm" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-[#D6AA45] uppercase tracking-wider">
                    Pre-Match Tactical Desk
                  </div>
                  <div className="font-display text-xl font-extrabold text-white truncate">
                    {homeTeam.name} Gameplan
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPreMatchTactics(false)}
                className="px-3 py-1.5 rounded-xl bg-[#D6AA45] text-[#101010] font-display text-sm font-extrabold uppercase flex items-center gap-1.5 active:scale-95 whitespace-nowrap"
              >
                <X className="w-4 h-4" />
                <span>Done</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto rugby-scroll p-5">
              <TacticsPanel tactics={homeTeam.tactics} onChange={onUpdateHomeTactics} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
