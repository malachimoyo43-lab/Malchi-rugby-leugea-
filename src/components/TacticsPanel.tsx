import React from 'react';
import {
  AttackFormation,
  DefensiveSystem,
  KickingStrategy,
  OverallStrategy,
  PlayingTempo,
  TeamTactics,
} from '../types/rugby';
import { syncLegacyTactics } from '../data/teams';

interface TacticsPanelProps {
  tactics: TeamTactics;
  onChange: (next: TeamTactics) => void;
  compact?: boolean;
}

const OVERALL_STRATEGIES: Array<{ id: OverallStrategy; label: string; desc: string }> = [
  { id: 'balanced', label: 'Balanced', desc: 'Adapt between phases & territory' },
  { id: 'territorial', label: 'Territorial', desc: 'Pin opposition deep with tactical kicks' },
  { id: 'expansive', label: 'Expansive', desc: 'Stretch wings & wide phase play' },
  { id: 'forward_dominance', label: 'Forward Power', desc: 'Heavy carries, scrums & driving mauls' },
  { id: 'counter_attack', label: 'Counter-Attack', desc: 'Run turnovers & deep kicks back fast' },
];

const ATTACK_FORMATIONS: Array<{ id: AttackFormation; label: string; desc: string }> = [
  { id: '1-3-3-1', label: '1-3-3-1 Pods', desc: 'Two edge links & twin midfield 3-man pods' },
  { id: '2-4-2', label: '2-4-2 Balance', desc: '4-forward core pod & twin 2-man edge links' },
  { id: 'wide_attack', label: 'Wide Attack', desc: 'Backline hugs touchlines to create overlaps' },
  { id: 'forward_heavy', label: 'Forward Heavy', desc: 'Tight narrow pods smashing gainline' },
];

const DEFENSIVE_SYSTEMS: Array<{ id: DefensiveSystem; label: string; desc: string }> = [
  { id: 'drift', label: 'Drift', desc: 'Slide outside & shepherd attackers wide' },
  { id: 'blitz', label: 'Blitz', desc: 'Fast line speed pressuring #10 & #12' },
  { id: 'umbrella', label: 'Umbrella', desc: 'Edges press in to cut off wide passes' },
  { id: 'goal_line', label: 'Goal-Line', desc: 'Tight brick wall protecting tryline' },
  { id: 'short_side', label: 'Short-Side', desc: 'Extra flanker & #9 locking blindside' },
];

const PLAYING_TEMPOS: Array<{ id: PlayingTempo; label: string }> = [
  { id: 'controlled', label: 'Controlled' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'fast_offload', label: 'Fast Offload' },
];

const KICKING_STRATEGIES: Array<{ id: KickingStrategy; label: string }> = [
  { id: 'minimal', label: 'Run It' },
  { id: 'box_exit', label: 'Box Exit' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'contestable_chase', label: 'Up & Under' },
  { id: 'territorial_pin', label: 'Corner Pin' },
];

const FORMATION_DOTS: Record<AttackFormation, Array<[number, number, 'F' | 'B']>> = {
  '1-3-3-1': [
    [16, 40, 'F'],
    [35, 34, 'F'],
    [40, 38, 'F'],
    [45, 34, 'F'],
    [59, 36, 'F'],
    [64, 41, 'F'],
    [69, 36, 'F'],
    [84, 42, 'F'],
    [44, 51, 'B'],
    [54, 59, 'B'],
    [67, 65, 'B'],
    [78, 71, 'B'],
    [11, 70, 'B'],
    [89, 70, 'B'],
    [50, 86, 'B'],
  ],
  '2-4-2': [
    [17, 42, 'F'],
    [22, 46, 'F'],
    [41, 34, 'F'],
    [47, 36, 'F'],
    [53, 36, 'F'],
    [59, 34, 'F'],
    [78, 42, 'F'],
    [83, 46, 'F'],
    [46, 51, 'B'],
    [56, 59, 'B'],
    [68, 65, 'B'],
    [79, 71, 'B'],
    [10, 70, 'B'],
    [90, 70, 'B'],
    [50, 86, 'B'],
  ],
  wide_attack: [
    [38, 34, 'F'],
    [50, 33, 'F'],
    [62, 34, 'F'],
    [29, 41, 'F'],
    [71, 41, 'F'],
    [18, 46, 'F'],
    [82, 46, 'F'],
    [50, 44, 'F'],
    [48, 52, 'B'],
    [58, 58, 'B'],
    [70, 64, 'B'],
    [81, 69, 'B'],
    [8, 67, 'B'],
    [92, 67, 'B'],
    [50, 83, 'B'],
  ],
  forward_heavy: [
    [40, 32, 'F'],
    [50, 31, 'F'],
    [60, 32, 'F'],
    [44, 38, 'F'],
    [56, 38, 'F'],
    [34, 41, 'F'],
    [66, 41, 'F'],
    [50, 43, 'F'],
    [47, 50, 'B'],
    [56, 59, 'B'],
    [64, 65, 'B'],
    [73, 71, 'B'],
    [19, 71, 'B'],
    [81, 71, 'B'],
    [50, 87, 'B'],
  ],
};

export const TacticsPanel: React.FC<TacticsPanelProps> = ({
  tactics,
  onChange,
  compact = false,
}) => {
  const applyPatch = (patch: Partial<TeamTactics>) => {
    onChange(syncLegacyTactics({ ...tactics, ...patch }));
  };

  const dots = FORMATION_DOTS[tactics.attackFormation] ?? FORMATION_DOTS['1-3-3-1'];
  const activeStrategy = OVERALL_STRATEGIES.find((s) => s.id === tactics.overallStrategy);
  const activeFormation = ATTACK_FORMATIONS.find((f) => f.id === tactics.attackFormation);
  const activeDefense = DEFENSIVE_SYSTEMS.find((d) => d.id === tactics.defensiveSystem);

  return (
    <div className={compact ? 'space-y-3 text-xs' : 'space-y-4 text-xs'}>
      {/* Live Tactical Mini-Pitch Visualizer */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3 rounded-xl bg-[#101010] border border-[#D6AA45]/35 items-center">
        <div className="sm:col-span-5">
          <svg
            viewBox="0 0 100 100"
            className="w-full max-w-[200px] mx-auto aspect-[4/3] rounded-lg bg-[#123D2A] border border-[#D6AA45]/45"
            aria-label={`Attacking shape ${tactics.attackFormation}`}
          >
            <line x1="6" y1="22" x2="94" y2="22" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
            <line x1="6" y1="50" x2="94" y2="50" stroke="rgba(255,255,255,0.2)" strokeDasharray="3 2" strokeWidth="0.9" />
            <line x1="6" y1="78" x2="94" y2="78" stroke="rgba(255,255,255,0.2)" strokeWidth="0.8" />
            {/* Opponent Defensive Line Representation */}
            {tactics.defensiveSystem === 'blitz' && (
              <path d="M 14 20 L 86 20" stroke="#C62828" strokeWidth="2.2" fill="none" />
            )}
            {tactics.defensiveSystem === 'drift' && (
              <path d="M 12 18 Q 50 16 88 24" stroke="#C62828" strokeWidth="2" strokeDasharray="4 2" fill="none" />
            )}
            {tactics.defensiveSystem === 'umbrella' && (
              <path d="M 12 24 Q 50 15 88 24" stroke="#C62828" strokeWidth="2" fill="none" />
            )}
            {tactics.defensiveSystem === 'goal_line' && (
              <path d="M 22 17 L 78 17" stroke="#C62828" strokeWidth="2.8" fill="none" />
            )}
            {tactics.defensiveSystem === 'short_side' && (
              <path d="M 12 22 L 38 18 L 86 21" stroke="#C62828" strokeWidth="2.2" fill="none" />
            )}
            {dots.map(([cx, cy, role], idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={role === 'F' ? 2.7 : 2.3}
                fill={role === 'F' ? '#D6AA45' : '#FFFFFF'}
                stroke="#101010"
                strokeWidth="0.7"
              />
            ))}
          </svg>
        </div>

        <div className="sm:col-span-7 space-y-1.5">
          <div className="font-display text-sm font-extrabold text-[#D6AA45] uppercase tracking-wider">
            {activeStrategy?.label} Gameplan
          </div>
          <p className="text-[11px] text-stone-200 leading-snug">
            <span className="text-white font-semibold">Attack:</span> {activeFormation?.desc}.
          </p>
          <p className="text-[11px] text-stone-200 leading-snug">
            <span className="text-white font-semibold">Defence:</span> {activeDefense?.desc}.
          </p>
          <div className="text-[10px] text-stone-400 pt-0.5">
            Gold circles = Forward pods (1-8) · White = Backline (9-15)
          </div>
        </div>
      </div>

      {/* 1. Overall Strategy */}
      <div>
        <div className="text-[11px] font-bold text-[#D6AA45] uppercase tracking-wider mb-1.5">
          Overall Strategy
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {OVERALL_STRATEGIES.map((opt) => {
            const active = tactics.overallStrategy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => applyPatch({ overallStrategy: opt.id })}
                title={opt.desc}
                className={`px-2 py-2 rounded-xl font-bold border transition-all active:scale-95 whitespace-nowrap text-center ${
                  active
                    ? 'bg-[#D6AA45] border-[#FFFFFF]/40 text-[#101010]'
                    : 'bg-[#101010] border-white/15 text-stone-200 hover:border-[#D6AA45]/65'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Attacking Formation */}
      <div>
        <div className="text-[11px] font-bold text-[#D6AA45] uppercase tracking-wider mb-1.5">
          Attacking Formation
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {ATTACK_FORMATIONS.map((opt) => {
            const active = tactics.attackFormation === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => applyPatch({ attackFormation: opt.id })}
                title={opt.desc}
                className={`px-2.5 py-2 rounded-xl font-bold border transition-all active:scale-95 whitespace-nowrap text-center ${
                  active
                    ? 'bg-[#123D2A] border-[#D6AA45] text-[#D6AA45] ring-1 ring-[#D6AA45]/60'
                    : 'bg-[#101010] border-white/15 text-stone-200 hover:border-[#D6AA45]/65'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Defensive System */}
      <div>
        <div className="text-[11px] font-bold text-[#D6AA45] uppercase tracking-wider mb-1.5">
          Defensive System
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {DEFENSIVE_SYSTEMS.map((opt) => {
            const active = tactics.defensiveSystem === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => applyPatch({ defensiveSystem: opt.id })}
                title={opt.desc}
                className={`px-2 py-2 rounded-xl font-bold border transition-all active:scale-95 whitespace-nowrap text-center ${
                  active
                    ? 'bg-[#C62828] border-[#FFFFFF]/50 text-white'
                    : 'bg-[#101010] border-white/15 text-stone-200 hover:border-[#D6AA45]/65'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Playing Tempo + 5. Kicking Strategy */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div className="text-[11px] font-bold text-[#D6AA45] uppercase tracking-wider mb-1.5">
            Playing Tempo
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {PLAYING_TEMPOS.map((opt) => {
              const active = tactics.playingTempo === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyPatch({ playingTempo: opt.id })}
                  className={`px-2 py-2 rounded-xl font-bold border transition-all active:scale-95 whitespace-nowrap text-center ${
                    active
                      ? 'bg-[#123D2A] border-[#D6AA45] text-white'
                      : 'bg-[#101010] border-white/15 text-stone-300 hover:border-[#D6AA45]/65'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-bold text-[#D6AA45] uppercase tracking-wider mb-1.5">
            Kicking Strategy
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1">
            {KICKING_STRATEGIES.map((opt) => {
              const active = tactics.kickingStrategy === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyPatch({ kickingStrategy: opt.id })}
                  className={`px-1.5 py-2 rounded-xl text-[11px] font-bold border transition-all active:scale-95 whitespace-nowrap text-center ${
                    active
                      ? 'bg-[#D6AA45] border-[#FFFFFF]/40 text-[#101010]'
                      : 'bg-[#101010] border-white/15 text-stone-300 hover:border-[#D6AA45]/65'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
