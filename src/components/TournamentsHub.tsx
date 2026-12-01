import React, { useState } from 'react';
import { ArrowLeft, Play, FastForward, RotateCcw, Trophy } from 'lucide-react';
import { TeamData, TournamentFixture, TournamentState } from '../types/rugby';
import { getTeamById } from '../data/teams';

interface TournamentsHubProps {
  tournaments: Record<string, TournamentState>;
  teams: TeamData[];
  onPlayFixture: (tournamentId: string, fixture: TournamentFixture) => void;
  onSimulateFixture: (tournamentId: string, fixtureId: string) => void;
  onResetTournament: (tournamentId: string) => void;
  onBack: () => void;
}

export const TournamentsHub: React.FC<TournamentsHubProps> = ({
  tournaments,
  teams,
  onPlayFixture,
  onSimulateFixture,
  onResetTournament,
  onBack,
}) => {
  const keys = Object.keys(tournaments);
  const [selectedId, setSelectedId] = useState<string>(keys[0] ?? 'african_cup');
  const active = tournaments[selectedId] ?? tournaments[keys[0]];

  const sortedStandings = [...(active?.standings ?? [])].sort((a, b) => {
    if (b.tablePoints !== a.tablePoints) return b.tablePoints - a.tablePoints;
    return (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst);
  });

  return (
    <div className="fixed inset-0 z-30 bg-[#07100b] flex flex-col">
      <div className="px-5 py-3.5 bg-[#0b1610] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="px-3 py-1.5 rounded bg-[#13231a] border border-white/15 text-xs font-semibold text-stone-200 hover:border-amber-400 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white tracking-wide">
            LEAGUES &amp; TOURNAMENTS
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#07100b] rounded border border-white/10">
          {keys.map((id) => (
            <button
              key={id}
              onClick={() => setSelectedId(id)}
              className={`px-2.5 py-1.5 rounded text-[11px] font-bold transition-colors whitespace-nowrap ${
                selectedId === id
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              {tournaments[id].name}
            </button>
          ))}
        </div>
      </div>

      {active && (
        <div className="flex-1 overflow-y-auto rugby-scroll p-6 max-w-6xl w-full mx-auto space-y-6">
          {active.championId && (
            <div className="p-4 rounded bg-emerald-950/80 border border-amber-400 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Trophy className="w-6 h-6 text-amber-400" />
                <div>
                  <div className="text-xs text-amber-300 font-bold uppercase">
                    Tournament Champions
                  </div>
                  <div className="font-display text-2xl font-extrabold text-white">
                    {getTeamById(teams, active.championId).name}
                  </div>
                </div>
              </div>
              <button
                onClick={() => onResetTournament(active.id)}
                className="px-4 py-2 rounded bg-amber-500 text-stone-950 font-bold text-xs flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Start New Edition</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Standings Table */}
            <div className="lg:col-span-3 p-5 rounded-md bg-[#0c1711] border border-white/10">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-xl font-bold text-white">
                  {active.name} Standings
                </h3>
                <button
                  onClick={() => onResetTournament(active.id)}
                  className="text-xs text-stone-400 hover:text-amber-400 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Draw</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-stone-400 border-b border-white/10">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2">Team</th>
                      <th className="py-2 text-right">P</th>
                      <th className="py-2 text-right">W</th>
                      <th className="py-2 text-right">D</th>
                      <th className="py-2 text-right">L</th>
                      <th className="py-2 text-right">PD</th>
                      <th className="py-2 text-right">BP</th>
                      <th className="py-2 text-right text-amber-400">PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedStandings.map((row, idx) => {
                      const team = getTeamById(teams, row.teamId);
                      const diff = row.pointsFor - row.pointsAgainst;
                      return (
                        <tr
                          key={row.teamId}
                          className="border-b border-white/5 text-stone-200"
                        >
                          <td className="py-2.5 pr-2 font-mono-num text-stone-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 font-semibold flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: team.homeKit.primary }}
                            />
                            <span>{team.name}</span>
                          </td>
                          <td className="py-2.5 text-right font-mono-num">{row.played}</td>
                          <td className="py-2.5 text-right font-mono-num">{row.won}</td>
                          <td className="py-2.5 text-right font-mono-num">{row.drawn}</td>
                          <td className="py-2.5 text-right font-mono-num">{row.lost}</td>
                          <td className="py-2.5 text-right font-mono-num">
                            {diff >= 0 ? `+${diff}` : diff}
                          </td>
                          <td className="py-2.5 text-right font-mono-num">{row.bonusPoints}</td>
                          <td className="py-2.5 text-right font-mono-num font-bold text-amber-400">
                            {row.tablePoints}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Fixtures */}
            <div className="lg:col-span-2 p-5 rounded-md bg-[#0c1711] border border-white/10 space-y-3">
              <h3 className="font-display text-xl font-bold text-white">Fixtures</h3>
              <div className="space-y-2 max-h-[420px] overflow-y-auto rugby-scroll pr-1">
                {active.fixtures.map((fix) => {
                  const home = getTeamById(teams, fix.homeTeamId);
                  const away = getTeamById(teams, fix.awayTeamId);
                  return (
                    <div
                      key={fix.id}
                      className="p-3 rounded bg-[#07100b] border border-white/10 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11px] text-stone-400">
                        <span>{fix.round}</span>
                        <span>{fix.played ? 'Final' : 'Scheduled'}</span>
                      </div>
                      <div className="flex items-center justify-between font-bold text-white">
                        <span>{home.shortName}</span>
                        <span className="font-mono-num text-amber-400">
                          {fix.played ? `${fix.homeScore} — ${fix.awayScore}` : 'vs'}
                        </span>
                        <span>{away.shortName}</span>
                      </div>
                      {!fix.played && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => onPlayFixture(active.id, fix)}
                            className="flex-1 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center justify-center gap-1"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Play Match</span>
                          </button>
                          <button
                            onClick={() => onSimulateFixture(active.id, fix.id)}
                            className="px-3 py-1.5 rounded bg-[#14221b] border border-white/15 text-stone-200 hover:border-amber-400 flex items-center gap-1"
                          >
                            <FastForward className="w-3 h-3" />
                            <span>Sim</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
