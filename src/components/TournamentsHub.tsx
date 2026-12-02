import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  FastForward,
  Flame,
  Play,
  PlusCircle,
  RotateCcw,
  School,
  Trophy,
  X,
} from 'lucide-react';
import {
  BadgeEmblem,
  TeamData,
  TournamentFixture,
  TournamentState,
} from '../types/rugby';
import {
  BADGE_EMBLEM_OPTIONS,
  createCustomSchoolTeam,
  getTeamById,
  isDerbyMatch,
} from '../data/teams';
import { TeamCrest } from './TeamCrest';

interface TournamentsHubProps {
  tournaments: Record<string, TournamentState>;
  teams: TeamData[];
  customSchool: TeamData | null;
  onSaveCustomSchool: (school: TeamData) => void;
  onPlayFixture: (tournamentId: string, fixture: TournamentFixture) => void;
  onSimulateFixture: (tournamentId: string, fixtureId: string) => void;
  onSimulateRound: (tournamentId: string) => void;
  onResetTournament: (tournamentId: string) => void;
  onBack: () => void;
}

const KIT_PALETTES = [
  '#123D2A',
  '#6B1224',
  '#1E3A8A',
  '#C62828',
  '#101010',
  '#D6AA45',
  '#0F766E',
  '#7C2D12',
  '#FFFFFF',
];

export const TournamentsHub: React.FC<TournamentsHubProps> = ({
  tournaments,
  teams,
  customSchool,
  onSaveCustomSchool,
  onPlayFixture,
  onSimulateFixture,
  onSimulateRound,
  onResetTournament,
  onBack,
}) => {
  const keys = Object.keys(tournaments);
  const [selectedId, setSelectedId] = useState<string>(
    tournaments.zim_schools_league ? 'zim_schools_league' : keys[0] ?? 'african_cup'
  );
  const [fixtureFilter, setFixtureFilter] = useState<'upcoming' | 'derbies' | 'played'>('upcoming');
  const [showCreator, setShowCreator] = useState(false);

  const [schoolName, setSchoolName] = useState(customSchool?.name ?? 'Bulawayo Royals XV');
  const [schoolShort, setSchoolShort] = useState(customSchool?.shortName ?? 'Royals');
  const [schoolCode, setSchoolCode] = useState(customSchool?.code ?? 'ROY');
  const [stadiumName, setStadiumName] = useState(
    customSchool?.stadiumName ?? 'Queens Park Turf, Bulawayo'
  );
  const [primaryColor, setPrimaryColor] = useState(
    customSchool?.homeKit.primary ?? '#123D2A'
  );
  const [secondaryColor, setSecondaryColor] = useState(
    customSchool?.homeKit.secondary ?? '#D6AA45'
  );
  const [accentColor, setAccentColor] = useState(
    customSchool?.homeKit.accent ?? '#FFFFFF'
  );
  const [badgeEmblem, setBadgeEmblem] = useState<BadgeEmblem>(
    customSchool?.badgeEmblem ?? 'lion'
  );

  const active = tournaments[selectedId] ?? tournaments[keys[0]];

  const sortedStandings = useMemo(
    () =>
      [...(active?.standings ?? [])].sort((a, b) => {
        if (b.tablePoints !== a.tablePoints) return b.tablePoints - a.tablePoints;
        return b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst);
      }),
    [active?.standings]
  );

  const previewSchoolTeam = useMemo(
    () =>
      createCustomSchoolTeam({
        name: schoolName,
        shortName: schoolShort,
        code: schoolCode,
        stadiumName,
        primaryColor,
        secondaryColor,
        accentColor,
        badgeEmblem,
      }),
    [schoolName, schoolShort, schoolCode, stadiumName, primaryColor, secondaryColor, accentColor, badgeEmblem]
  );

  const playoffFixtures = (active?.fixtures ?? []).filter(
    (f) => f.stage === 'semi' || f.stage === 'final'
  );
  const filteredFixtures = (active?.fixtures ?? []).filter((f) => {
    if (fixtureFilter === 'upcoming') return !f.played;
    if (fixtureFilter === 'played') return f.played;
    return f.isDerby || isDerbyMatch(f.homeTeamId, f.awayTeamId).isDerby;
  });

  const isSchoolsLeague = active?.type === 'zim_schools';

  return (
    <div className="fixed inset-0 z-30 bg-[#101010] flex flex-col">
      {/* Header */}
      <div className="px-4 sm:px-6 py-3 bg-[#123D2A]/40 border-b border-[#D6AA45]/35 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl bg-[#101010] border border-[#D6AA45]/50 hover:border-[#D6AA45] text-xs font-bold text-white flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#D6AA45]" />
            <span>Menu</span>
          </button>
          <div>
            <h2 className="font-display text-lg sm:text-2xl font-extrabold text-white tracking-wider uppercase">
              Leagues &amp; Zimbabwe Schools Cup
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowCreator(true)}
            className="px-3.5 py-2 rounded-xl bg-[#D6AA45] hover:brightness-110 text-[#101010] text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{customSchool ? 'Edit My School' : 'Create School Team'}</span>
          </button>
        </div>
      </div>

      {/* Tournament Tabs */}
      <div className="px-4 sm:px-6 py-2.5 bg-[#151515] border-b border-white/10 flex flex-wrap items-center gap-2">
        {keys.map((id) => {
          const isSelected = selectedId === id;
          return (
            <button
              key={id}
              onClick={() => setSelectedId(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-[#123D2A] border-[#D6AA45] text-[#D6AA45]'
                  : 'bg-[#101010] border-white/10 text-stone-300 hover:border-[#D6AA45]/45 hover:text-white'
              }`}
            >
              {tournaments[id].name}
            </button>
          );
        })}
      </div>

      {active && (
        <div className="flex-1 overflow-y-auto rugby-scroll p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
          {/* Champion Banner */}
          {active.championId && (
            <div className="p-4 rounded-2xl bg-[#123D2A] border-2 border-[#D6AA45] flex flex-wrap items-center justify-between gap-4 shadow-xl">
              <div className="flex items-center gap-3">
                <TeamCrest team={getTeamById(teams, active.championId)} size="lg" />
                <div>
                  <div className="text-[11px] text-[#D6AA45] font-extrabold uppercase tracking-widest flex items-center gap-1.5">
                    <Trophy className="w-4 h-4" />
                    <span>Tournament Champions</span>
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    {getTeamById(teams, active.championId).name}
                  </div>
                </div>
              </div>
              <button
                onClick={() => onResetTournament(active.id)}
                className="px-4 py-2.5 rounded-xl bg-[#D6AA45] text-[#101010] font-extrabold text-xs flex items-center gap-1.5 active:scale-95 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Start New Season</span>
              </button>
            </div>
          )}

          {/* Schools Top-4 Semi-Finals & Final Bracket */}
          {isSchoolsLeague && (
            <div className="p-4 rounded-2xl bg-[#161616] border border-[#D6AA45]/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <School className="w-4 h-4 text-[#D6AA45]" />
                  <span className="font-display text-base font-extrabold text-white tracking-wider uppercase">
                    Schools Championship Playoffs · Top 4 Advance
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#D6AA45]">
                  {playoffFixtures.length === 0
                    ? 'Finish regular season to unlock Semi-Finals (#1 vs #4, #2 vs #3)'
                    : active.playoffStage === 'semis'
                    ? 'SEMI-FINALS LIVE'
                    : 'CHAMPIONSHIP FINAL'}
                </span>
              </div>

              {playoffFixtures.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {playoffFixtures.map((pf) => {
                    const h = getTeamById(teams, pf.homeTeamId);
                    const a = getTeamById(teams, pf.awayTeamId);
                    return (
                      <div
                        key={pf.id}
                        className={`p-3 rounded-xl border ${
                          pf.stage === 'final'
                            ? 'bg-[#123D2A]/55 border-[#D6AA45]'
                            : 'bg-[#101010] border-[#D6AA45]/45'
                        } space-y-2`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-extrabold text-[#D6AA45] uppercase">
                          <span>{pf.round}</span>
                          <span>{pf.played ? 'FINAL SCORE' : 'KNOCKOUT'}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <TeamCrest team={h} size="sm" />
                            <span className="truncate">{h.shortName}</span>
                          </div>
                          <span className="font-mono-num text-[#D6AA45] shrink-0">
                            {pf.played ? `${pf.homeScore} — ${pf.awayScore}` : 'VS'}
                          </span>
                          <div className="flex items-center gap-1.5 min-w-0 justify-end">
                            <span className="truncate">{a.shortName}</span>
                            <TeamCrest team={a} size="sm" />
                          </div>
                        </div>
                        {!pf.played && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              onClick={() => onPlayFixture(active.id, pf)}
                              className="flex-1 py-1.5 rounded-lg bg-[#123D2A] border border-[#D6AA45]/60 text-white text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95"
                            >
                              <Play className="w-3 h-3 fill-current text-[#D6AA45]" />
                              <span>Play</span>
                            </button>
                            <button
                              onClick={() => onSimulateFixture(active.id, pf.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#1c1c1c] border border-white/15 text-stone-200 text-[11px] font-bold active:scale-95"
                            >
                              Sim
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                sortedStandings.length >= 4 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="px-3 py-2 rounded-xl bg-[#101010] border border-white/10 flex items-center justify-between">
                      <span className="text-[#D6AA45] font-bold">Projected SF1:</span>
                      <span className="text-white font-semibold">
                        #1 {getTeamById(teams, sortedStandings[0].teamId).shortName} vs #4{' '}
                        {getTeamById(teams, sortedStandings[3].teamId).shortName}
                      </span>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-[#101010] border border-white/10 flex items-center justify-between">
                      <span className="text-[#D6AA45] font-bold">Projected SF2:</span>
                      <span className="text-white font-semibold">
                        #2 {getTeamById(teams, sortedStandings[1].teamId).shortName} vs #3{' '}
                        {getTeamById(teams, sortedStandings[2].teamId).shortName}
                      </span>
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
            {/* Standings Table */}
            <div className="lg:col-span-3 p-5 rounded-2xl bg-[#161616] border border-[#D6AA45]/30">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-white uppercase tracking-wide">
                    {active.name}
                  </h3>
                  {isSchoolsLeague && (
                    <p className="text-[11px] text-[#D6AA45] font-semibold">
                      Top 4 Schools qualify for Semi-Finals
                    </p>
                  )}
                </div>
                <button
                  onClick={() => onResetTournament(active.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#101010] border border-white/15 hover:border-[#D6AA45] text-xs font-bold text-stone-200 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3 text-[#D6AA45]" />
                  <span>Reset Season</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-stone-400 border-b border-white/15">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2">Team</th>
                      <th className="py-2 text-right">P</th>
                      <th className="py-2 text-right">W</th>
                      <th className="py-2 text-right">D</th>
                      <th className="py-2 text-right">L</th>
                      <th className="py-2 text-right">PD</th>
                      <th className="py-2 text-right">BP</th>
                      <th className="py-2 text-right text-[#D6AA45]">PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedStandings.map((row, idx) => {
                      const team = getTeamById(teams, row.teamId);
                      const diff = row.pointsFor - row.pointsAgainst;
                      const inTop4 = isSchoolsLeague && idx < 4;
                      return (
                        <tr
                          key={row.teamId}
                          className={`border-b border-white/5 ${
                            inTop4 ? 'bg-[#123D2A]/28 text-white' : 'text-stone-200'
                          }`}
                        >
                          <td className="py-2 pr-2 font-mono-num">
                            <span
                              className={`inline-flex items-center justify-center w-5 h-5 rounded text-[11px] font-bold ${
                                inTop4
                                  ? 'bg-[#D6AA45] text-[#101010]'
                                  : 'text-stone-400'
                              }`}
                            >
                              {idx + 1}
                            </span>
                          </td>
                          <td className="py-2 font-semibold">
                            <div className="flex items-center gap-2">
                              <TeamCrest team={team} size="sm" />
                              <span className="truncate">{team.name}</span>
                              {team.isCustom && (
                                <span className="px-1.5 py-0.5 rounded bg-[#D6AA45]/20 border border-[#D6AA45]/50 text-[9px] font-bold text-[#D6AA45]">
                                  YOURS
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2 text-right font-mono-num">{row.played}</td>
                          <td className="py-2 text-right font-mono-num">{row.won}</td>
                          <td className="py-2 text-right font-mono-num">{row.drawn}</td>
                          <td className="py-2 text-right font-mono-num">{row.lost}</td>
                          <td className="py-2 text-right font-mono-num">
                            {diff >= 0 ? `+${diff}` : diff}
                          </td>
                          <td className="py-2 text-right font-mono-num">{row.bonusPoints}</td>
                          <td className="py-2 text-right font-mono-num font-extrabold text-[#D6AA45]">
                            {row.tablePoints}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Fixtures Panel */}
            <div className="lg:col-span-2 p-5 rounded-2xl bg-[#161616] border border-[#D6AA45]/30 space-y-3 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl font-extrabold text-white uppercase">
                  Fixtures
                </h3>
                <button
                  onClick={() => onSimulateRound(active.id)}
                  className="px-3 py-1 rounded-lg bg-[#123D2A] border border-[#D6AA45]/60 text-[11px] font-bold text-[#D6AA45] hover:border-[#D6AA45] flex items-center gap-1 active:scale-95 whitespace-nowrap"
                >
                  <FastForward className="w-3 h-3" />
                  <span>Sim Next Round</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['upcoming', 'Upcoming'],
                    ['derbies', 'Derbies'],
                    ['played', 'Results'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setFixtureFilter(key)}
                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap ${
                      fixtureFilter === key
                        ? 'bg-[#D6AA45] text-[#101010] border-[#D6AA45]'
                        : 'bg-[#101010] text-stone-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5 max-h-[450px] overflow-y-auto rugby-scroll pr-1 flex-1">
                {filteredFixtures.length === 0 ? (
                  <div className="py-10 text-center text-xs text-stone-400">
                    No fixtures in this filter yet.
                  </div>
                ) : (
                  filteredFixtures.map((fix) => {
                    const home = getTeamById(teams, fix.homeTeamId);
                    const away = getTeamById(teams, fix.awayTeamId);
                    const derby = isDerbyMatch(home.id, away.id);
                    return (
                      <div
                        key={fix.id}
                        className={`p-3 rounded-xl border text-xs space-y-2 ${
                          derby.isSuperDerby
                            ? 'bg-[#C62828]/18 border-[#D6AA45]'
                            : derby.isDerby
                            ? 'bg-[#123D2A]/35 border-[#D6AA45]/55'
                            : 'bg-[#101010] border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-bold text-stone-400">
                            {fix.round} · {home.stadiumName.split(',')[0]}
                          </span>
                          {derby.isDerby ? (
                            <span
                              className={`px-2 py-0.5 rounded font-extrabold flex items-center gap-1 ${
                                derby.isSuperDerby
                                  ? 'bg-[#C62828] text-white'
                                  : 'bg-[#D6AA45] text-[#101010]'
                              }`}
                            >
                              <Flame className="w-3 h-3" />
                              <span>{derby.isSuperDerby ? 'BIGGEST DERBY' : 'DERBY'}</span>
                            </span>
                          ) : (
                            <span className="text-stone-400">
                              {fix.played ? 'Final' : 'Scheduled'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 font-bold text-white">
                          <div className="flex items-center gap-2 min-w-0">
                            <TeamCrest team={home} size="sm" />
                            <span className="truncate">{home.shortName}</span>
                          </div>
                          <span className="font-mono-num text-[#D6AA45] font-extrabold shrink-0">
                            {fix.played ? `${fix.homeScore} — ${fix.awayScore}` : 'VS'}
                          </span>
                          <div className="flex items-center gap-2 min-w-0 justify-end">
                            <span className="truncate">{away.shortName}</span>
                            <TeamCrest team={away} size="sm" />
                          </div>
                        </div>

                        {!fix.played && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              onClick={() => onPlayFixture(active.id, fix)}
                              className="flex-1 py-1.5 rounded-lg bg-[#123D2A] border border-[#D6AA45]/60 hover:border-[#D6AA45] text-white font-bold flex items-center justify-center gap-1 active:scale-95"
                            >
                              <Play className="w-3 h-3 fill-current text-[#D6AA45]" />
                              <span>Play Match</span>
                            </button>
                            <button
                              onClick={() => onSimulateFixture(active.id, fix.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#1a1a1a] border border-white/15 text-stone-200 hover:border-[#D6AA45] flex items-center gap-1 active:scale-95"
                            >
                              <FastForward className="w-3 h-3 text-[#D6AA45]" />
                              <span>Sim</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Your Own School Team Modal */}
      {showCreator && (
        <div className="fixed inset-0 z-50 bg-[#101010]/92 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[92vh] bg-[#161616] border-2 border-[#D6AA45] rounded-2xl overflow-hidden flex flex-col shadow-2xl">
            <div className="px-5 py-3.5 bg-[#123D2A]/60 border-b border-[#D6AA45]/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <TeamCrest team={previewSchoolTeam} size="md" />
                <div>
                  <h3 className="font-display text-xl font-extrabold text-white uppercase">
                    Create Your Own School Team
                  </h3>
                  <p className="text-[11px] text-[#D6AA45]">
                    Compete in Zimbabwe Schools Rugby League &amp; Career Mode
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCreator(false)}
                className="p-1.5 rounded-lg bg-[#101010] border border-white/15 text-stone-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto rugby-scroll space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[#D6AA45] font-bold mb-1">School Name</label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="e.g. Bulawayo Royals XV"
                    className="w-full px-3 py-2 rounded-xl bg-[#101010] border border-white/20 text-white font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[#D6AA45] font-bold mb-1">3-Letter Code</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={schoolCode}
                    onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-xl bg-[#101010] border border-white/20 text-white font-mono-num font-bold uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#D6AA45] font-bold mb-1">Short Display Name</label>
                  <input
                    type="text"
                    value={schoolShort}
                    onChange={(e) => setSchoolShort(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#101010] border border-white/20 text-white font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[#D6AA45] font-bold mb-1">Home Ground</label>
                  <input
                    type="text"
                    value={stadiumName}
                    onChange={(e) => setStadiumName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#101010] border border-white/20 text-white font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(
                  [
                    ['Primary Jersey', primaryColor, setPrimaryColor],
                    ['Hoops / Secondary', secondaryColor, setSecondaryColor],
                    ['Badge Trim', accentColor, setAccentColor],
                  ] as const
                ).map(([label, curr, setter]) => (
                  <div key={label} className="p-2.5 rounded-xl bg-[#101010] border border-white/10">
                    <div className="text-[#D6AA45] font-bold mb-1.5">{label}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {KIT_PALETTES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setter(c)}
                          className={`w-5 h-5 rounded-full border-2 ${
                            curr === c ? 'border-[#D6AA45] scale-110' : 'border-white/25'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <div className="text-[#D6AA45] font-bold mb-1.5">School Crest Emblem</div>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {BADGE_EMBLEM_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBadgeEmblem(opt.id)}
                      className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition-colors ${
                        badgeEmblem === opt.id
                          ? 'bg-[#D6AA45] text-[#101010] border-[#D6AA45]'
                          : 'bg-[#101010] text-stone-200 border-white/15 hover:border-[#D6AA45]/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#101010] border-t border-[#D6AA45]/35 flex items-center justify-end gap-2">
              <button
                onClick={() => setShowCreator(false)}
                className="px-4 py-2 rounded-xl bg-[#1a1a1a] border border-white/15 text-xs font-bold text-stone-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onSaveCustomSchool(previewSchoolTeam);
                  setSelectedId('zim_schools_league');
                  setShowCreator(false);
                }}
                className="px-5 py-2 rounded-xl bg-[#D6AA45] text-[#101010] font-display text-sm font-extrabold uppercase tracking-wider active:scale-95"
              >
                Save &amp; Join Schools League
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
