import React, { useState } from 'react';
import { ArrowLeft, ArrowLeftRight } from 'lucide-react';
import {
  HairStyle,
  PlayerAttributes,
  PlayerProfile,
  TeamData,
  TeamTactics,
} from '../types/rugby';

interface TeamManagementModalProps {
  teams: TeamData[];
  onUpdateTeam: (updatedTeam: TeamData) => void;
  onBack: () => void;
}

export const TeamManagementModal: React.FC<TeamManagementModalProps> = ({
  teams,
  onUpdateTeam,
  onBack,
}) => {
  const [selectedTeamId, setSelectedTeamId] = useState(teams[0]?.id ?? 'zimbabwe');
  const team = teams.find((t) => t.id === selectedTeamId) ?? teams[0];
  const [selectedPlayerIdx, setSelectedPlayerIdx] = useState(0);
  const [swapStarterIdx, setSwapStarterIdx] = useState<number | null>(null);

  const player = team.players[selectedPlayerIdx] ?? team.players[0];

  const computeStartingRating = (players: PlayerProfile[]): number =>
    Math.round(
      players.slice(0, 15).reduce((sum, p) => sum + p.overall, 0) /
        Math.max(1, Math.min(15, players.length))
    );

  const handleSwapWithBench = (benchIdx: number) => {
    if (swapStarterIdx === null) return;
    const nextPlayers = [...team.players];
    const starter = { ...nextPlayers[swapStarterIdx] };
    const bench = { ...nextPlayers[benchIdx] };
    const starterPos = starter.positionNumber;
    const starterPosName = starter.positionName;
    starter.positionNumber = bench.positionNumber;
    starter.positionName = bench.positionName;
    bench.positionNumber = starterPos;
    bench.positionName = starterPosName;
    nextPlayers[swapStarterIdx] = bench;
    nextPlayers[benchIdx] = starter;
    onUpdateTeam({
      ...team,
      players: nextPlayers,
      rating: computeStartingRating(nextPlayers),
    });
    setSwapStarterIdx(null);
  };

  const updatePlayer = (patch: Partial<PlayerProfile>) => {
    const nextPlayers = team.players.map((p, i) =>
      i === selectedPlayerIdx ? { ...p, ...patch } : p
    );
    onUpdateTeam({
      ...team,
      players: nextPlayers,
      rating: computeStartingRating(nextPlayers),
    });
  };

  const updateAttr = (key: keyof PlayerAttributes, val: number) => {
    const nextAttrs = { ...player.attributes, [key]: val };
    const nextOvr = Math.round(
      (nextAttrs.speed +
        nextAttrs.tackling +
        nextAttrs.strength +
        nextAttrs.handling +
        nextAttrs.positioning +
        nextAttrs.decisionMaking) /
        6
    );
    updatePlayer({ attributes: nextAttrs, overall: nextOvr });
  };

  const updateTactics = (patch: Partial<TeamTactics>) => {
    onUpdateTeam({ ...team, tactics: { ...team.tactics, ...patch } });
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#07100b] flex flex-col">
      <div className="px-6 py-4 bg-[#0b1610] border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="px-3 py-1.5 rounded bg-[#13231a] border border-white/15 text-xs font-semibold text-stone-200 hover:border-amber-400 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>
          <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
            TEAM MANAGEMENT & PLAYER EDITOR
          </h2>
        </div>

        <select
          value={team.id}
          onChange={(e) => {
            setSelectedTeamId(e.target.value);
            setSelectedPlayerIdx(0);
            setSwapStarterIdx(null);
          }}
          className="px-3 py-2 rounded bg-[#07100b] border border-white/15 text-xs font-bold text-white"
        >
          <optgroup label="African & Test Nations">
            {teams
              .filter((t) => t.tier === 'international')
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (OVR {t.rating})
                </option>
              ))}
          </optgroup>
          <optgroup label="Zimbabwe Rugby Clubs">
            {teams
              .filter((t) => t.tier === 'club')
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (OVR {t.rating})
                </option>
              ))}
          </optgroup>
          <optgroup label="Zimbabwe Schoolboy Teams">
            {teams
              .filter((t) => t.tier === 'school')
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (OVR {t.rating})
                </option>
              ))}
          </optgroup>
        </select>
      </div>

      <div className="flex-1 overflow-y-auto rugby-scroll p-6 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Squad List: Starters & Bench */}
        <div className="p-4 rounded-md bg-[#0c1711] border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">
              Matchday 23 Squad
            </h3>
            <span className="text-[11px] text-amber-400">
              {swapStarterIdx !== null ? 'Pick bench player to swap' : 'Click Swap to rotate'}
            </span>
          </div>
          <div className="space-y-1 max-h-[460px] overflow-y-auto rugby-scroll pr-1">
            <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider pt-1">
              Starting XV (1–15)
            </div>
            {team.players.slice(0, 15).map((p, idx) => (
              <div
                key={p.id}
                onClick={() => setSelectedPlayerIdx(idx)}
                className={`px-2.5 py-1.5 rounded text-xs flex items-center justify-between cursor-pointer border ${
                  selectedPlayerIdx === idx
                    ? 'bg-emerald-950/90 border-amber-400 text-white'
                    : 'bg-[#07100b] border-white/10 text-stone-300'
                }`}
              >
                <span className="truncate">
                  #{p.positionNumber} {p.name}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-num text-amber-400">{p.overall}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSwapStarterIdx(swapStarterIdx === idx ? null : idx);
                    }}
                    className={`p-1 rounded border ${
                      swapStarterIdx === idx
                        ? 'bg-amber-500 text-stone-950 border-amber-400'
                        : 'border-white/15 text-stone-400 hover:text-white'
                    }`}
                    title="Swap with bench"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}

            <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider pt-3">
              Replacements Bench (16–23)
            </div>
            {team.players.slice(15).map((p, bIdx) => {
              const realIdx = 15 + bIdx;
              return (
                <div
                  key={p.id}
                  onClick={() => {
                    if (swapStarterIdx !== null) handleSwapWithBench(realIdx);
                    else setSelectedPlayerIdx(realIdx);
                  }}
                  className={`px-2.5 py-1.5 rounded text-xs flex items-center justify-between cursor-pointer border ${
                    swapStarterIdx !== null
                      ? 'bg-amber-950/50 border-amber-400/60 text-white hover:bg-amber-900/60'
                      : selectedPlayerIdx === realIdx
                      ? 'bg-emerald-950/90 border-amber-400 text-white'
                      : 'bg-[#07100b] border-white/10 text-stone-400'
                  }`}
                >
                  <span className="truncate">
                    #{16 + bIdx} {p.name} ({p.positionName})
                  </span>
                  <span className="font-mono-num text-emerald-400">{p.overall}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Player Editor */}
        <div className="p-4 rounded-md bg-[#0c1711] border border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">Player Editor</h3>
            <span className="font-mono-num text-sm font-bold text-amber-400">
              OVR {player.overall}
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-stone-400 mb-1">Full Name</label>
              <input
                type="text"
                value={player.name}
                onChange={(e) => updatePlayer({ name: e.target.value })}
                className="w-full px-3 py-1.5 rounded bg-[#07100b] border border-white/15 text-white font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-stone-400 mb-1">Hairstyle</label>
                <select
                  value={player.appearance.hairStyle}
                  onChange={(e) =>
                    updatePlayer({
                      appearance: {
                        ...player.appearance,
                        hairStyle: e.target.value as HairStyle,
                      },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-[#07100b] border border-white/15 text-white capitalize"
                >
                  {(['buzz', 'fade', 'afro', 'dreads', 'cornrows', 'headband'] as HairStyle[]).map(
                    (hs) => (
                      <option key={hs} value={hs}>
                        {hs}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-stone-400 mb-1">Boot Color</label>
                <input
                  type="color"
                  value={player.appearance.bootColor}
                  onChange={(e) =>
                    updatePlayer({
                      appearance: { ...player.appearance, bootColor: e.target.value },
                    })
                  }
                  className="w-full h-8 rounded bg-[#07100b] border border-white/15 cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto rugby-scroll pr-1 pt-2 border-t border-white/10">
              {(Object.keys(player.attributes) as Array<keyof PlayerAttributes>).map((k) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <span className="capitalize text-stone-300 w-32 truncate">
                    {k.replace(/([A-Z])/g, ' $1')}
                  </span>
                  <input
                    type="range"
                    min={45}
                    max={99}
                    value={player.attributes[k]}
                    onChange={(e) => updateAttr(k, Number(e.target.value))}
                    className="flex-1 accent-amber-400"
                  />
                  <span className="font-mono-num font-bold text-white w-7 text-right">
                    {player.attributes[k]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Team Tactics */}
        <div className="p-4 rounded-md bg-[#0c1711] border border-white/10 space-y-4">
          <h3 className="font-display text-lg font-bold text-white">Team Tactics</h3>
          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-stone-400 mb-1.5">Attacking Formation Width</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['narrow', 'balanced', 'wide'] as const).map((w) => (
                  <button
                    key={w}
                    onClick={() => updateTactics({ attackWidth: w })}
                    className={`py-2 rounded font-bold capitalize border ${
                      team.tactics.attackWidth === w
                        ? 'bg-emerald-700 border-amber-400 text-white'
                        : 'bg-[#07100b] border-white/10 text-stone-300'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-stone-400 mb-1.5">Defensive Line Speed</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['drift', 'balanced', 'blitz'] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => updateTactics({ defenseLineSpeed: d })}
                    className={`py-2 rounded font-bold capitalize border ${
                      team.tactics.defenseLineSpeed === d
                        ? 'bg-emerald-700 border-amber-400 text-white'
                        : 'bg-[#07100b] border-white/10 text-stone-300'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-stone-400 mb-1.5">Tactical Kicking Frequency</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'balanced', 'high'] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => updateTactics({ kickingFrequency: k })}
                    className={`py-2 rounded font-bold capitalize border ${
                      team.tactics.kickingFrequency === k
                        ? 'bg-emerald-700 border-amber-400 text-white'
                        : 'bg-[#07100b] border-white/10 text-stone-300'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded bg-[#07100b] border border-white/10 text-stone-300 leading-relaxed">
              <div className="font-bold text-amber-400 mb-1">Home Stadium</div>
              <div>{team.stadiumName}</div>
              <div className="mt-2 text-stone-400">
                Kit Pattern: <span className="capitalize text-white">{team.homeKit.pattern}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
