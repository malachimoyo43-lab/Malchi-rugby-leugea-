import React, { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Camera,
  Flame,
  Footprints,
  Gamepad2,
  MoveUpRight,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  CameraMode,
  GameSettings,
  KickoffZoneId,
  LineoutComboId,
  MatchHudSnapshot,
  PlayerProfile,
  ScrumPlayId,
  SetPlayId,
  TeamData,
  TeamTactics,
  TouchKickDepth,
  TouchKickSide,
  TrainingDrillType,
} from '../types/rugby';
import { OFFICIAL_SPONSORS } from '../data/sponsors';
import { TeamCrest } from './TeamCrest';
import { TacticsPanel } from './TacticsPanel';

const CAMERA_OPTIONS: Array<{ id: CameraMode; label: string; desc: string }> = [
  { id: 'broadcast', label: 'Broadcast', desc: 'Classic side TV camera' },
  { id: 'end_on', label: 'End-On Attack', desc: 'Behind team looking upfield' },
  { id: 'follow', label: 'Action Follow', desc: 'Close dynamic chase view' },
  { id: 'touchline', label: 'Touchline Low', desc: 'Fast sideline pitch angle' },
  { id: 'wide_tv', label: 'Wide Stadium', desc: 'See full wings & overlaps' },
  { id: 'tactical', label: 'Tactical High', desc: 'Elevated strategy view' },
  { id: 'closeup', label: 'Hero Close-Up', desc: 'Tight carrier shoulder cam' },
];

const KICKOFF_ZONES: Array<{ id: KickoffZoneId; label: string }> = [
  { id: 'deep_left', label: 'Deep Left' },
  { id: 'short_left', label: '10m Left' },
  { id: 'deep_center', label: 'Center' },
  { id: 'short_right', label: '10m Right' },
  { id: 'deep_right', label: 'Deep Right' },
];

interface MatchHUDProps {
  hud: MatchHudSnapshot;
  homeTeam: TeamData;
  awayTeam: TeamData;
  settings: GameSettings;
  isPaused: boolean;
  isRotatedPortrait?: boolean;
  trainingDrill: TrainingDrillType | null;
  trainingScore: number;
  onTogglePause: () => void;
  onCycleCamera: () => void;
  onSelectCamera: (mode: CameraMode) => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onUpdateButtonScale: (scale: number) => void;
  onResumeSecondHalf: () => void;
  onRestartMatch: () => void;
  onExitToMenu: () => void;
  onSubstitute: (onFieldId: string, bench: PlayerProfile) => void;
  onJoystickMove: (x: number, y: number) => void;
  onSprint: (held: boolean) => void;
  onPass: (dir: 'left' | 'right') => void;
  onSmartPass: () => void;
  onTogglePassDistance: () => void;
  onKick: (type: 'punt' | 'grubber' | 'drop' | 'touch') => void;
  onToggleKickHeight: () => void;
  onSelectKickoffZone: (zone: KickoffZoneId) => void;
  onLaunchKickoff: () => void;
  onSelectTouchTarget: (side: TouchKickSide, depth: TouchKickDepth) => void;
  onCancelTouchTarget: () => void;
  onAction: () => void;
  onRuckSwitch: () => void;
  onFend: () => void;
  onSkill: () => void;
  onLineoutChoice: (depth: 1 | 2 | 3 | 4) => void;
  onPenaltyChoice: (choice: 'posts' | 'touch' | 'tap') => void;
  onSelectSetPlay: (play: SetPlayId) => void;
  onSelectScrumPlay: (play: ScrumPlayId) => void;
  onSelectLineoutCombo: (combo: LineoutComboId) => void;
  onUpdateHomeTactics: (tactics: TeamTactics) => void;
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MatchHUD: React.FC<MatchHUDProps> = ({
  hud,
  homeTeam,
  awayTeam,
  settings,
  isPaused,
  isRotatedPortrait = false,
  trainingDrill,
  trainingScore,
  onTogglePause,
  onCycleCamera,
  onSelectCamera,
  onToggleMute,
  onToggleTouchControls,
  onUpdateButtonScale,
  onResumeSecondHalf,
  onRestartMatch,
  onExitToMenu,
  onSubstitute,
  onJoystickMove,
  onSprint,
  onPass,
  onSmartPass,
  onTogglePassDistance,
  onKick,
  onToggleKickHeight,
  onSelectKickoffZone,
  onLaunchKickoff,
  onSelectTouchTarget,
  onCancelTouchTarget,
  onAction,
  onRuckSwitch,
  onFend: _onFend,
  onSkill: _onSkill,
  onLineoutChoice,
  onPenaltyChoice,
  onSelectSetPlay,
  onSelectScrumPlay,
  onSelectLineoutCombo,
  onUpdateHomeTactics,
}) => {
  const [modalTab, setModalTab] = useState<'stats' | 'tactics' | 'subs'>('stats');
  const [showCameraMenu, setShowCameraMenu] = useState(false);
  const [showPlaysMenu, setShowPlaysMenu] = useState(false);
  const [onFieldPlayers, setOnFieldPlayers] = useState<PlayerProfile[]>(() =>
    homeTeam.players.slice(0, 15)
  );
  const [selectedFieldId, setSelectedFieldId] = useState<string>(homeTeam.players[0]?.id ?? '');
  const [usedBenchIds, setUsedBenchIds] = useState<string[]>([]);
  const [freshSubIds, setFreshSubIds] = useState<string[]>([]);
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const [stickSprinting, setStickSprinting] = useState(false);
  const [btnSprintActive, setBtnSprintActive] = useState(false);
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const stickSprintRef = useRef(false);
  const btnSprintRef = useRef(false);

  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const showTouchControls =
    settings.touchControlsEnabled === 'always' ||
    (settings.touchControlsEnabled === 'auto' && isTouchDevice);

  const totalPoss = Math.max(
    1,
    hud.stats.homePossessionSeconds + hud.stats.awayPossessionSeconds
  );
  const homePossPct = Math.round((hud.stats.homePossessionSeconds / totalPoss) * 100);
  const awayPossPct = 100 - homePossPct;

  const syncSprint = () => {
    onSprint(stickSprintRef.current || btnSprintRef.current);
  };

  const handleStickPointer = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = (isRotatedPortrait ? rect.height : rect.width) * 0.4;

    let dx = isRotatedPortrait ? clientY - cy : clientX - cx;
    let dy = isRotatedPortrait ? -(clientX - cx) : clientY - cy;

    const dist = Math.hypot(dx, dy);
    const autoSprint = dist >= maxR * 0.86;
    if (stickSprintRef.current !== autoSprint) {
      stickSprintRef.current = autoSprint;
      setStickSprinting(autoSprint);
      syncSprint();
    }

    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickOffset({ x: dx, y: dy });
    onJoystickMove((dx / maxR) * settings.sensitivity, (-dy / maxR) * settings.sensitivity);
  };

  const resetStick = () => {
    stickPointerIdRef.current = null;
    stickSprintRef.current = false;
    setStickSprinting(false);
    syncSprint();
    setStickOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const isAttacking =
    hud.ballCarrierTeam === 'home' ||
    (hud.ballCarrierTeam === 'none' && hud.possessionSide === 'home');

  const isSprintingNow = stickSprinting || btnSprintActive;

  const matchElapsedRatio = Math.min(
    1,
    ((hud.half - 1) * hud.halfDurationSeconds + hud.clockSeconds) /
      Math.max(60, hud.halfDurationSeconds * 2)
  );

  return (
    <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* Subtle Sprint Speed-Lines Perimeter Vignette */}
      {isSprintingNow && hud.phase === 'OPEN_PLAY' && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(16,16,16,0) 62%, rgba(214,170,69,0.14) 88%, rgba(18,61,42,0.28) 100%)',
          }}
        />
      )}

      {/* Top Row: Pro Broadcast Scoreboard · Context Set-Piece Strip · Utility Buttons */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        {/* Top-Left Pro International Rugby Scoreboard (#101010 · #123D2A · #D6AA45 · #FFFFFF) */}
        <div className="pointer-events-auto bg-[#101010]/94 border border-[#D6AA45]/55 rounded-xl overflow-hidden shadow-2xl shrink-0">
          <div className="flex items-stretch font-display">
            {/* Home Team + Crest + Gold Scoreplate */}
            <div className="flex items-center gap-2 pl-2.5 pr-2.5 py-1.5 bg-[#123D2A]">
              <TeamCrest team={homeTeam} size="sm" />
              <div className="leading-none">
                <div className="text-[9px] font-bold tracking-widest text-[#D6AA45] uppercase">
                  HOME
                </div>
                <div className="text-base sm:text-lg font-extrabold tracking-wider text-white">
                  {homeTeam.code}
                </div>
              </div>
              <div className="ml-1 min-w-[36px] h-8 px-2 rounded-lg bg-[#D6AA45] text-[#101010] font-mono-num font-extrabold text-lg sm:text-xl flex items-center justify-center shadow-inner">
                {hud.stats.homeScore}
              </div>
            </div>

            {/* Central Match Timer & Half Indicator */}
            <div className="px-3 py-1.5 bg-[#101010] border-x border-[#D6AA45]/35 flex flex-col justify-center items-center min-w-[82px]">
              <span className="font-mono-num font-extrabold text-sm sm:text-base text-white leading-none">
                {trainingDrill ? 'DRILL' : formatClock(hud.clockSeconds)}
              </span>
              <span className="text-[10px] font-bold tracking-wider text-[#D6AA45] mt-0.5 leading-none uppercase">
                {trainingDrill
                  ? `${trainingScore} PTS`
                  : `${hud.half === 1 ? '1ST HALF' : '2ND HALF'}`}
              </span>
            </div>

            {/* Away Team + Score + Crest */}
            <div className="flex items-center gap-2 pl-2.5 pr-2.5 py-1.5 bg-[#181818]">
              <div className="mr-1 min-w-[36px] h-8 px-2 rounded-lg bg-white/12 border border-white/20 text-white font-mono-num font-extrabold text-lg sm:text-xl flex items-center justify-center">
                {hud.stats.awayScore}
              </div>
              <div className="leading-none text-right">
                <div className="text-[9px] font-bold tracking-widest text-stone-400 uppercase">
                  AWAY
                </div>
                <div className="text-base sm:text-lg font-extrabold tracking-wider text-white">
                  {awayTeam.code}
                </div>
              </div>
              <TeamCrest team={awayTeam} size="sm" />
            </div>
          </div>

          {/* Slim Broadcast Sub-Strip: Phase + Live Carrier / Referee + Territory */}
          <div className="px-3 py-1 bg-[#101010] border-t border-[#D6AA45]/25 flex items-center justify-between gap-3 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-[#D6AA45] shrink-0">
                PHASE {hud.phaseCount}
              </span>
              <span className="text-stone-600" aria-hidden="true">|</span>
              <span className="text-white font-medium truncate max-w-[210px]">
                {hud.ballCarrierName || hud.refereeCall}
              </span>
            </div>
            <span className="font-mono-num text-[10px] font-semibold text-[#D6AA45] shrink-0">
              TERR {hud.territoryPercentHome}%
            </span>
          </div>

          {/* Referee Advantage Bar */}
          {hud.advantageTeam !== 'none' && (
            <div className="px-3 py-0.5 bg-[#C62828] text-white text-[10px] font-extrabold tracking-wider flex items-center justify-between gap-2">
              <span>
                ADVANTAGE · {hud.advantageTeam === 'home' ? homeTeam.code : awayTeam.code}
              </span>
              <span>{hud.advantageReason}</span>
            </div>
          )}
        </div>

        {/* Top-Center Context Action Strip */}
        <div className="flex-1 flex flex-col items-center gap-1.5 max-w-md mx-auto">
          {hud.bannerEvent && (
            <div
              className={`px-4 py-1.5 rounded-xl border-2 shadow-xl text-center ${
                hud.bannerEvent.teamSide === 'home'
                  ? 'bg-[#123D2A]/95 border-[#D6AA45]'
                  : hud.bannerEvent.teamSide === 'away'
                  ? 'bg-[#C62828]/92 border-white/60'
                  : 'bg-[#101010]/95 border-[#D6AA45]/80'
              }`}
            >
              <span className="font-display text-base sm:text-lg font-extrabold tracking-wider text-[#D6AA45] mr-2">
                {hud.bannerEvent.title}
              </span>
              <span className="text-[11px] font-semibold text-white">
                {hud.bannerEvent.subtitle}
              </span>
            </div>
          )}

          {/* Ruck Breakdown Meter */}
          {hud.phase === 'RUCK' && (
            <div className="pointer-events-auto bg-[#101010]/94 border border-[#D6AA45]/70 rounded-xl px-3.5 py-2 w-64 text-center shadow-xl">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-[#D6AA45] mb-1">
                <span>BREAKDOWN</span>
                <button
                  onClick={onRuckSwitch}
                  className="px-2.5 py-0.5 rounded-lg bg-[#D6AA45] text-[#101010] font-extrabold active:scale-95 transition-transform whitespace-nowrap"
                >
                  CONTEST (F)
                </button>
              </div>
              <div className="h-2.5 bg-[#1e1e1e] rounded-full overflow-hidden flex">
                <div
                  className="h-full bg-[#123D2A] transition-all duration-75 border-r border-[#D6AA45]"
                  style={{ width: `${Math.round(((hud.ruckControl + 1) / 2) * 100)}%` }}
                />
                <div className="h-full flex-1 bg-[#C62828]/85" />
              </div>
            </div>
          )}

          {/* Maul Control Strip */}
          {hud.phase === 'MAUL' && (
            <div className="pointer-events-auto bg-[#101010]/94 border border-[#D6AA45]/70 rounded-xl px-3.5 py-2 text-center shadow-xl">
              <div className="text-[10px] font-bold tracking-wider text-[#D6AA45] mb-1">
                ROLLING MAUL · {hud.possessionSide === 'home' ? homeTeam.code : awayTeam.code}
              </div>
              {hud.possessionSide === 'home' && (
                <div className="flex items-center justify-center gap-1.5">
                  <button
                    onClick={() => onPass('left')}
                    className="px-2.5 py-1 rounded-lg bg-[#123D2A] border border-[#D6AA45]/50 text-[11px] font-bold text-white active:scale-95 whitespace-nowrap"
                  >
                    Spin L (Q)
                  </button>
                  <button
                    onClick={onAction}
                    className="px-2.5 py-1 rounded-lg bg-[#D6AA45] text-[11px] font-extrabold text-[#101010] active:scale-95 whitespace-nowrap"
                  >
                    Drive (Space)
                  </button>
                  <button
                    onClick={() => onPass('right')}
                    className="px-2.5 py-1 rounded-lg bg-[#123D2A] border border-[#D6AA45]/50 text-[11px] font-bold text-white active:scale-95 whitespace-nowrap"
                  >
                    Spin R (E)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Scrum Engagement Meter + Tactical Exit Call */}
          {hud.phase === 'SCRUM' && (
            <div className="pointer-events-auto bg-[#101010]/94 border border-[#D6AA45]/70 rounded-xl px-3.5 py-2 w-80 text-center shadow-xl space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-extrabold tracking-wider text-[#D6AA45] uppercase">
                  {hud.scrumStage === 'crouch'
                    ? 'CROUCH'
                    : hud.scrumStage === 'bind'
                    ? 'BIND'
                    : hud.scrumStage === 'set'
                    ? 'SET · ENGAGE!'
                    : 'DRIVE!'}
                </span>
                <button
                  onClick={onAction}
                  className="px-2.5 py-0.5 rounded-lg bg-[#D6AA45] text-[#101010] font-extrabold text-[11px] active:scale-95 whitespace-nowrap"
                >
                  PUSH (SPACE)
                </button>
              </div>
              <div className="h-2.5 bg-[#1e1e1e] rounded-full overflow-hidden flex">
                <div
                  className="h-full bg-[#123D2A] transition-all duration-75 border-r border-[#D6AA45]"
                  style={{ width: `${Math.round(((hud.scrumPushBalance + 1) / 2) * 100)}%` }}
                />
                <div className="h-full flex-1 bg-[#C62828]/85" />
              </div>
              {hud.possessionSide === 'home' && (
                <div className="flex items-center justify-center gap-1 pt-0.5">
                  {(
                    [
                      ['flash_10', 'Flash #10'],
                      ['8_pick', '#8 Pick'],
                      ['9_snipe', '#9 Snipe'],
                    ] as [ScrumPlayId, string][]
                  ).map(([optId, lbl]) => (
                    <button
                      key={optId}
                      onClick={() => onSelectScrumPlay(optId)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors whitespace-nowrap ${
                        hud.scrumPlay === optId
                          ? 'bg-[#D6AA45] text-[#101010]'
                          : 'bg-[#1a1a1a] border border-white/15 text-stone-200 hover:border-[#D6AA45]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Hooker Lineout Selector + Attacking Combo */}
          {hud.phase === 'LINEOUT' && hud.lineoutTeam === 'home' && (
            <div className="pointer-events-auto bg-[#101010]/94 border border-[#D6AA45]/70 rounded-xl px-3.5 py-2 text-center shadow-xl space-y-1.5">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span className="text-[10px] font-bold tracking-wider text-[#D6AA45] mr-1">
                  #2 HOOKER THROW
                </span>
                {(
                  [
                    [1, '1 Front', false],
                    [2, '2 Middle', false],
                    [3, '3 Tail', false],
                    [4, '4 Over-Top', true],
                  ] as const
                ).map(([depth, label, highlight]) => (
                  <button
                    key={depth}
                    onClick={() => onLineoutChoice(depth)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold active:scale-95 transition-transform whitespace-nowrap ${
                      highlight
                        ? 'bg-[#D6AA45] text-[#101010]'
                        : 'bg-[#123D2A] border border-[#D6AA45]/50 text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-center gap-1">
                {(
                  [
                    ['off_top', 'Off Top'],
                    ['maul_drive', 'Maul Drive'],
                    ['wide_spin', 'Wide Spin'],
                  ] as [LineoutComboId, string][]
                ).map(([comboId, lbl]) => (
                  <button
                    key={comboId}
                    onClick={() => onSelectLineoutCombo(comboId)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors whitespace-nowrap ${
                      hud.lineoutCombo === comboId
                        ? 'bg-[#D6AA45] text-[#101010]'
                        : 'bg-[#1a1a1a] border border-white/15 text-stone-200 hover:border-[#D6AA45]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Interactive Kickoff Direction & Height Selector */}
          {hud.phase === 'KICKOFF' && hud.kickoffReady && (
            <div className="pointer-events-auto bg-[#101010]/94 border border-[#D6AA45]/80 rounded-xl px-3.5 py-2.5 text-center shadow-2xl space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-extrabold tracking-wider text-[#D6AA45] uppercase">
                  CHOOSE KICKOFF PLACEMENT
                </span>
                <button
                  onClick={onToggleKickHeight}
                  className="px-2.5 py-0.5 rounded-lg bg-[#123D2A] border border-[#D6AA45]/60 text-[10px] font-extrabold text-[#D6AA45] uppercase whitespace-nowrap"
                >
                  {hud.kickHeightMode} KICK
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1">
                {KICKOFF_ZONES.map((z) => {
                  const active = hud.kickoffZone === z.id;
                  return (
                    <button
                      key={z.id}
                      onClick={() => onSelectKickoffZone(z.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all active:scale-95 whitespace-nowrap ${
                        active
                          ? 'bg-[#D6AA45] text-[#101010] font-extrabold'
                          : 'bg-[#1a1a1a] border border-white/15 text-white hover:border-[#D6AA45]/60'
                      }`}
                    >
                      {z.label}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={onLaunchKickoff}
                className="w-full py-1.5 rounded-lg bg-[#D6AA45] hover:brightness-110 text-[#101010] font-display text-sm font-extrabold tracking-wider uppercase active:scale-95"
              >
                KICK OFF (SPACE)
              </button>
            </div>
          )}

          {/* Interactive Kick-for-Touch Target Selector */}
          {hud.awaitingTouchTarget && (
            <div className="pointer-events-auto bg-[#101010]/95 border border-[#D6AA45]/85 rounded-xl px-3.5 py-2.5 text-center shadow-2xl space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-extrabold tracking-wider text-[#D6AA45] uppercase">
                  {hud.touchTargetMode === 'penalty'
                    ? 'PENALTY TOUCH FINDER · PICK TARGET'
                    : 'KICK FOR TOUCH · PICK SIDELINE TARGET'}
                </span>
                <button
                  onClick={onCancelTouchTarget}
                  className="px-2 py-0.5 rounded bg-[#1d1d1d] text-[10px] font-bold text-stone-300 hover:text-white"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => onSelectTouchTarget('left', 'safe')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#123D2A] border border-[#D6AA45]/50 text-[11px] font-bold text-white hover:border-[#D6AA45] active:scale-95 whitespace-nowrap"
                >
                  Left · Safe Touch
                </button>
                <button
                  onClick={() => onSelectTouchTarget('right', 'safe')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#123D2A] border border-[#D6AA45]/50 text-[11px] font-bold text-white hover:border-[#D6AA45] active:scale-95 whitespace-nowrap"
                >
                  Right · Safe Touch
                </button>
                <button
                  onClick={() => onSelectTouchTarget('left', 'corner')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#D6AA45] text-[11px] font-extrabold text-[#101010] active:scale-95 whitespace-nowrap"
                >
                  Left · 5m Corner
                </button>
                <button
                  onClick={() => onSelectTouchTarget('right', 'corner')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#D6AA45] text-[11px] font-extrabold text-[#101010] active:scale-95 whitespace-nowrap"
                >
                  Right · 5m Corner
                </button>
              </div>
            </div>
          )}

          {/* Penalty Decision */}
          {hud.phase === 'PENALTY_CHOICE' && hud.penaltyTeam === 'home' && !hud.awaitingTouchTarget && (
            <div className="pointer-events-auto bg-[#101010]/94 border border-[#D6AA45]/70 rounded-xl px-3.5 py-2 text-center shadow-xl">
              <div className="text-[10px] font-bold tracking-wider text-[#D6AA45] mb-1">
                PENALTY · {hud.penaltyReason}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onPenaltyChoice('posts')}
                  className="px-3 py-1 rounded-lg bg-[#D6AA45] text-[#101010] text-[11px] font-extrabold active:scale-95 whitespace-nowrap"
                >
                  1 Posts (3)
                </button>
                <button
                  onClick={() => onPenaltyChoice('touch')}
                  className="px-3 py-1 rounded-lg bg-[#123D2A] border border-[#D6AA45]/50 text-[11px] font-bold text-white active:scale-95 whitespace-nowrap"
                >
                  2 Touch
                </button>
                <button
                  onClick={() => onPenaltyChoice('tap')}
                  className="px-3 py-1 rounded-lg bg-[#1b1b1b] border border-white/25 text-[11px] font-bold text-white active:scale-95 whitespace-nowrap"
                >
                  3 Tap &amp; Go
                </button>
              </div>
            </div>
          )}

          {/* Goal Kick Aim & Power Meter */}
          {hud.phase === 'CONVERSION_KICK' && hud.conversionTeam === 'home' && hud.kickStep !== 'flight' && (
            <div className="pointer-events-auto bg-[#101010]/94 border border-[#D6AA45]/70 rounded-xl px-3.5 py-2 w-72 text-center shadow-xl">
              <div className="flex items-center justify-between text-[10px] text-white mb-1">
                <span className="font-bold text-[#D6AA45]">
                  {hud.kickStep === 'aim' ? 'LOCK AIM (SPACE)' : 'LOCK POWER (SPACE)'}
                </span>
                <button
                  onClick={onAction}
                  className="px-3 py-0.5 rounded-lg bg-[#D6AA45] text-[#101010] font-extrabold active:scale-95 transition-transform whitespace-nowrap"
                >
                  {hud.kickStep === 'aim' ? 'AIM' : 'KICK'}
                </button>
              </div>
              <div className="relative h-2.5 bg-[#1d1d1d] rounded-full mb-1.5 overflow-hidden">
                <div className="absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-9 bg-[#123D2A] border-x border-[#D6AA45]/80" />
                <div
                  className="absolute top-0 bottom-0 w-1.5 bg-[#D6AA45] rounded-full"
                  style={{ left: `${((hud.kickAimAngle + 1) / 2) * 96}%` }}
                />
              </div>
              <div className="relative h-2.5 bg-[#1d1d1d] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#D6AA45]"
                  style={{ width: `${Math.round(hud.kickPower * 100)}%` }}
                />
              </div>
            </div>
          )}

        </div>

        {/* Top-Right Compact Utility Controls + Camera Angle Picker */}
        <div className="pointer-events-auto relative flex items-center gap-1.5 shrink-0">
          {(hud.phase === 'OPEN_PLAY' ||
            hud.phase === 'SCRUM' ||
            hud.phase === 'RUCK' ||
            hud.phase === 'LINEOUT') &&
            isAttacking && (
              <div className="relative">
                <button
                  onClick={() => {
                    setShowPlaysMenu((v) => !v);
                    setShowCameraMenu(false);
                  }}
                  title="Complete Rugby Tactical Plays"
                  className={`h-9 px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all active:scale-95 whitespace-nowrap ${
                    hud.activeSetPlay !== 'standard' || showPlaysMenu
                      ? 'bg-[#123D2A] border-[#D6AA45] text-[#D6AA45]'
                      : 'bg-[#101010]/92 border-[#D6AA45]/45 text-white hover:border-[#D6AA45]'
                  }`}
                >
                  <span>PLAYS</span>
                </button>
                {showPlaysMenu && (
                  <div className="absolute right-0 top-11 w-56 max-h-[68vh] overflow-y-auto rugby-scroll rounded-xl bg-[#101010] border border-[#D6AA45] p-1.5 shadow-2xl space-y-1 z-50">
                    <div className="px-2 py-0.5 text-[10px] font-extrabold text-[#D6AA45] uppercase tracking-wider">
                      Backline &amp; Pod Plays
                    </div>
                    {(
                      [
                        ['standard', 'Standard Formation'],
                        ['crash_ball', '1 · Crash Ball'],
                        ['pick_and_go', 'Pick & Go Pods'],
                        ['switch_pass', 'Switch / Scissor'],
                        ['dummy_runner', 'Dummy Runner'],
                        ['inside_pass', 'Inside Cutback'],
                        ['miss_loop', '2 · Miss Loop'],
                        ['miss_pass', 'Skip / Miss Pass'],
                        ['wide_spin', '3 · Wide Spin'],
                        ['overlap_attack', 'Fullback Overlap'],
                        ['grubber_play', 'Grubber Play'],
                        ['chip_chase', '4 · Chip & Chase'],
                        ['cross_field_kick', 'Cross-Field Kick'],
                      ] as [SetPlayId, string][]
                    ).map(([playId, label]) => (
                      <button
                        key={playId}
                        onClick={() => {
                          onSelectSetPlay(playId);
                          setShowPlaysMenu(false);
                        }}
                        className={`w-full text-left px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                          hud.activeSetPlay === playId
                            ? 'bg-[#D6AA45] text-[#101010]'
                            : 'text-white hover:bg-[#123D2A]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                    <div className="pt-1 mt-1 border-t border-white/10 px-2 py-0.5 text-[10px] font-extrabold text-[#D6AA45] uppercase tracking-wider">
                      Scrum Option
                    </div>
                    <div className="grid grid-cols-3 gap-1 px-1">
                      {(
                        [
                          ['flash_10', '#10 Flash'],
                          ['8_pick', '#8 Pick'],
                          ['9_snipe', '#9 Snipe'],
                        ] as [ScrumPlayId, string][]
                      ).map(([sId, lbl]) => (
                        <button
                          key={sId}
                          onClick={() => onSelectScrumPlay(sId)}
                          className={`py-1 rounded text-[10px] font-bold whitespace-nowrap ${
                            hud.scrumPlay === sId
                              ? 'bg-[#D6AA45] text-[#101010]'
                              : 'bg-[#181818] text-stone-200 hover:bg-[#123D2A]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <div className="pt-1 mt-1 border-t border-white/10 px-2 py-0.5 text-[10px] font-extrabold text-[#D6AA45] uppercase tracking-wider">
                      Lineout Call
                    </div>
                    <div className="grid grid-cols-3 gap-1 px-1 pb-0.5">
                      {(
                        [
                          ['off_top', 'Off Top'],
                          ['maul_drive', 'Maul'],
                          ['wide_spin', 'Wide'],
                        ] as [LineoutComboId, string][]
                      ).map(([lId, lbl]) => (
                        <button
                          key={lId}
                          onClick={() => onSelectLineoutCombo(lId)}
                          className={`py-1 rounded text-[10px] font-bold whitespace-nowrap ${
                            hud.lineoutCombo === lId
                              ? 'bg-[#D6AA45] text-[#101010]'
                              : 'bg-[#181818] text-stone-200 hover:bg-[#123D2A]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

          <div className="relative">
            <button
              onClick={() => {
                setShowCameraMenu((v) => !v);
                setShowPlaysMenu(false);
              }}
              title="Select Camera Angle (C to cycle)"
              className={`h-9 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap ${
                showCameraMenu
                  ? 'bg-[#123D2A] border-[#D6AA45] text-[#D6AA45]'
                  : 'bg-[#101010]/92 border-[#D6AA45]/45 hover:border-[#D6AA45] text-white'
              }`}
            >
              <Camera className="w-4 h-4 text-[#D6AA45]" />
              <span className="hidden sm:inline">
                {CAMERA_OPTIONS.find((c) => c.id === hud.cameraMode)?.label ?? 'Camera'}
              </span>
            </button>
            {showCameraMenu && (
              <div className="absolute right-0 top-11 w-56 rounded-xl bg-[#101010] border border-[#D6AA45] p-1.5 shadow-2xl space-y-1 z-50">
                <div className="flex items-center justify-between px-2 py-1 text-[10px] font-bold text-[#D6AA45] uppercase tracking-wider">
                  <span>Camera Angles</span>
                  <button
                    onClick={() => onCycleCamera()}
                    className="underline hover:text-white"
                  >
                    Next (C)
                  </button>
                </div>
                {CAMERA_OPTIONS.map((cam) => {
                  const active = hud.cameraMode === cam.id;
                  return (
                    <button
                      key={cam.id}
                      onClick={() => {
                        onSelectCamera(cam.id);
                        setShowCameraMenu(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between ${
                        active
                          ? 'bg-[#D6AA45] text-[#101010] font-extrabold'
                          : 'text-white hover:bg-[#123D2A] font-semibold'
                      }`}
                    >
                      <span>{cam.label}</span>
                      <span
                        className={`text-[10px] ${
                          active ? 'text-[#101010]/80' : 'text-stone-400'
                        }`}
                      >
                        {cam.desc.split(' ').slice(0, 2).join(' ')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            onClick={onToggleTouchControls}
            title="Toggle On-Screen Touch Controls"
            className={`h-9 px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all active:scale-95 ${
              showTouchControls
                ? 'bg-[#123D2A] border-[#D6AA45] text-[#D6AA45]'
                : 'bg-[#101010]/92 border-[#D6AA45]/40 text-white'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleMute}
            title="Mute / Unmute Audio"
            className="h-9 w-9 rounded-xl bg-[#101010]/92 border border-[#D6AA45]/45 hover:border-[#D6AA45] text-white flex items-center justify-center transition-all active:scale-95"
          >
            {settings.audioMasterMuted ? (
              <VolumeX className="w-4 h-4 text-[#C62828]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#D6AA45]" />
            )}
          </button>
          <button
            onClick={onTogglePause}
            title="Pause & Substitutions (Esc)"
            className="h-9 px-3 rounded-xl bg-[#123D2A] border border-[#D6AA45]/75 hover:border-[#D6AA45] text-xs font-extrabold text-white flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap"
          >
            <Pause className="w-4 h-4 text-[#D6AA45]" />
            <span>PAUSE</span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Analog Stick + Live Commentary + Distinct Circular Touchscreen Action Pad */}
      <div className="relative z-10 flex items-end justify-between gap-3">
        {showTouchControls ? (
          /* Left Translucent Analog Stick with Player Stamina Strip */
          <div
            className="pointer-events-auto flex flex-col items-start gap-1.5 shrink-0"
            style={{
              transform: `scale(${settings.buttonScale})`,
              transformOrigin: 'bottom left',
            }}
          >
            <div className="bg-[#101010]/85 border border-[#D6AA45]/45 rounded-xl px-2.5 py-1 flex items-center gap-2 text-[10px]">
              <span className="font-mono-num font-extrabold text-[#D6AA45]">
                #{hud.controlledPlayerNumber}
              </span>
              <span className="text-white font-semibold truncate max-w-[115px]">
                {hud.controlledPlayerName.split('·')[0]?.trim()}
              </span>
              <div className="w-12 h-1.5 bg-[#222] rounded-full overflow-hidden">
                <div
                  className={`h-full ${
                    hud.controlledPlayerStamina > 45 ? 'bg-[#D6AA45]' : 'bg-[#C62828]'
                  }`}
                  style={{ width: `${Math.round(hud.controlledPlayerStamina)}%` }}
                />
              </div>
            </div>

            <div
              ref={stickBaseRef}
              onPointerDown={(e) => {
                stickPointerIdRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                handleStickPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (stickPointerIdRef.current === e.pointerId || e.buttons > 0) {
                  handleStickPointer(e.clientX, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                if (stickPointerIdRef.current === e.pointerId) resetStick();
              }}
              onPointerCancel={resetStick}
              className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-full flex items-center justify-center touch-none transition-colors ${
                stickSprinting
                  ? 'bg-[#123D2A]/45 border-2 border-[#D6AA45]'
                  : 'bg-[#101010]/55 border-2 border-white/40'
              }`}
            >
              <div className="absolute inset-3 rounded-full border border-[#D6AA45]/30 pointer-events-none" />
              <div
                className={`w-12 h-12 rounded-full border-2 shadow-xl pointer-events-none transition-colors ${
                  stickSprinting
                    ? 'bg-[#D6AA45] border-white'
                    : 'bg-white/90 border-[#D6AA45]'
                }`}
                style={{
                  transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
                }}
              />
            </div>
          </div>
        ) : (
          <div className="bg-[#101010]/90 border border-[#D6AA45]/45 rounded-xl px-3 py-1.5 text-xs">
            <div className="font-bold text-white flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-[#D6AA45] text-[#101010] font-mono-num text-[10px] font-extrabold">
                #{hud.controlledPlayerNumber}
              </span>
              <span>{hud.controlledPlayerName}</span>
            </div>
            <div className="w-36 h-1.5 bg-[#222] rounded-full overflow-hidden mt-1">
              <div
                className="h-full bg-[#D6AA45]"
                style={{ width: `${Math.round(hud.controlledPlayerStamina)}%` }}
              />
            </div>
          </div>
        )}

        {/* Slim Bottom-Center Commentary Strip */}
        <div className="hidden md:flex flex-1 max-w-md mx-auto bg-[#101010]/85 border border-[#D6AA45]/35 rounded-xl px-3 py-1.5 items-center gap-2 text-[11px]">
          <span className="text-[#D6AA45] font-extrabold tracking-wider shrink-0">LIVE</span>
          <span className="text-white truncate">{hud.commentaryText}</span>
        </div>

        {/* Right Side Dream-League Styled Unified Thumb Cluster (Compact 2x2 Grid + 1 Kick Height Chip) */}
        {showTouchControls ? (
          <div
            className="pointer-events-auto flex flex-col items-end gap-2 shrink-0 select-none"
            style={{
              transform: `scale(${settings.buttonScale})`,
              transformOrigin: 'bottom right',
            }}
          >
            {isAttacking ? (
              <>
                {/* Docked Pass Distance + Touch Aim + Kick Height Row */}
                <div className="flex items-center gap-1.5">
                  <button
                    onPointerDown={() => onTogglePassDistance()}
                    title="Switch Short Support Pass or Long Skip Pass (J)"
                    className={`px-2.5 py-1 rounded-full border text-[10px] font-extrabold tracking-wider flex items-center gap-1 transition-transform active:scale-95 shadow-lg whitespace-nowrap ${
                      hud.passDistanceMode === 'long'
                        ? 'bg-[#D6AA45] border-white text-[#101010]'
                        : 'bg-[#101010]/90 border-[#D6AA45] text-[#D6AA45]'
                    }`}
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    <span className="uppercase">PASS: {hud.passDistanceMode}</span>
                  </button>
                  <button
                    onPointerDown={() => onKick('touch')}
                    title="Aim & Kick to Touch (B)"
                    className={`px-2.5 py-1 rounded-full border text-[10px] font-extrabold tracking-wider transition-transform active:scale-95 shadow-lg whitespace-nowrap ${
                      hud.awaitingTouchTarget
                        ? 'bg-[#D6AA45] border-white text-[#101010]'
                        : 'bg-[#123D2A]/90 border-[#D6AA45]/60 text-white'
                    }`}
                  >
                    TOUCH
                  </button>
                  <button
                    onPointerDown={() => onToggleKickHeight()}
                    title="Toggle High or Low Kick (H)"
                    className="px-3 py-1 rounded-full bg-[#101010]/90 border border-[#D6AA45] text-[#D6AA45] text-[10px] font-extrabold tracking-wider flex items-center gap-1 transition-transform active:scale-95 shadow-lg whitespace-nowrap"
                  >
                    <ArrowUpDown className="w-3 h-3" />
                    <span className="uppercase">KICK: {hud.kickHeightMode}</span>
                  </button>
                </div>

                {/* Clean Aligned 2x2 Primary Attack Buttons */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onPointerDown={() => onKick('punt')}
                    className="w-16 h-16 rounded-full bg-[#101010]/88 border-2 border-[#D6AA45] text-white transition-all duration-100 active:scale-90 active:ring-2 active:ring-[#D6AA45] flex flex-col items-center justify-center shadow-xl"
                  >
                    <Footprints className="w-5 h-5 text-[#D6AA45] stroke-[2.3]" />
                    <span className="text-[10px] font-extrabold tracking-wider text-[#D6AA45] leading-none mt-1">
                      KICK
                    </span>
                  </button>

                  <button
                    onPointerDown={() => {
                      btnSprintRef.current = true;
                      setBtnSprintActive(true);
                      syncSprint();
                    }}
                    onPointerUp={() => {
                      btnSprintRef.current = false;
                      setBtnSprintActive(false);
                      syncSprint();
                    }}
                    onPointerCancel={() => {
                      btnSprintRef.current = false;
                      setBtnSprintActive(false);
                      syncSprint();
                    }}
                    className={`w-16 h-16 rounded-full border-2 transition-all duration-100 active:scale-90 flex flex-col items-center justify-center shadow-xl ${
                      btnSprintActive
                        ? 'bg-[#D6AA45] border-white text-[#101010] ring-2 ring-[#D6AA45]'
                        : 'bg-[#123D2A]/88 border-white/80 text-white'
                    }`}
                  >
                    <Zap className="w-5 h-5 stroke-[2.4]" />
                    <span className="text-[10px] font-extrabold tracking-wider leading-none mt-1">
                      SPRINT
                    </span>
                  </button>

                  <button
                    onPointerDown={() => onSmartPass()}
                    className="w-16 h-16 rounded-full bg-[#123D2A]/92 border-2 border-[#D6AA45] text-white transition-all duration-100 active:scale-90 active:ring-2 active:ring-[#D6AA45] flex flex-col items-center justify-center shadow-xl"
                  >
                    <ArrowLeftRight className="w-5 h-5 text-[#D6AA45] stroke-[2.5]" />
                    <span className="text-[10px] font-extrabold tracking-wider leading-none mt-1">
                      PASS
                    </span>
                  </button>

                  <button
                    onPointerDown={() => onAction()}
                    className="w-16 h-16 rounded-full bg-[#D6AA45]/92 border-2 border-white text-[#101010] transition-all duration-100 active:scale-90 active:ring-2 active:ring-[#D6AA45] flex flex-col items-center justify-center shadow-xl"
                  >
                    <MoveUpRight className="w-5 h-5 stroke-[2.5]" />
                    <span className="text-[10px] font-extrabold tracking-wider leading-none mt-1">
                      DIVE
                    </span>
                  </button>
                </div>
              </>
            ) : (
              /* Clean Aligned 2x2 Primary Defense Buttons — Exact Same Thumb Positions */
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onPointerDown={() => onRuckSwitch()}
                  className="w-16 h-16 rounded-full bg-[#123D2A]/90 border-2 border-[#D6AA45] text-white transition-all duration-100 active:scale-90 active:ring-2 active:ring-[#D6AA45] flex flex-col items-center justify-center shadow-xl"
                >
                  <Flame className="w-5 h-5 text-[#D6AA45] stroke-[2.3]" />
                  <span className="text-[10px] font-extrabold tracking-wider leading-none mt-1">
                    RUCK
                  </span>
                </button>

                <button
                  onPointerDown={() => {
                    btnSprintRef.current = true;
                    setBtnSprintActive(true);
                    syncSprint();
                  }}
                  onPointerUp={() => {
                    btnSprintRef.current = false;
                    setBtnSprintActive(false);
                    syncSprint();
                  }}
                  onPointerCancel={() => {
                    btnSprintRef.current = false;
                    setBtnSprintActive(false);
                    syncSprint();
                  }}
                  className={`w-16 h-16 rounded-full border-2 transition-all duration-100 active:scale-90 flex flex-col items-center justify-center shadow-xl ${
                    btnSprintActive
                      ? 'bg-[#D6AA45] border-white text-[#101010] ring-2 ring-[#D6AA45]'
                      : 'bg-[#123D2A]/88 border-white/80 text-white'
                  }`}
                >
                  <Zap className="w-5 h-5 stroke-[2.4]" />
                  <span className="text-[10px] font-extrabold tracking-wider leading-none mt-1">
                    SPRINT
                  </span>
                </button>

                <button
                  onPointerDown={() => onRuckSwitch()}
                  className="w-16 h-16 rounded-full bg-[#101010]/88 border-2 border-[#D6AA45] text-white transition-all duration-100 active:scale-90 active:ring-2 active:ring-[#D6AA45] flex flex-col items-center justify-center shadow-xl"
                >
                  <RefreshCw className="w-5 h-5 text-[#D6AA45] stroke-[2.4]" />
                  <span className="text-[10px] font-extrabold tracking-wider leading-none mt-1">
                    SWITCH
                  </span>
                </button>

                <button
                  onPointerDown={() => onAction()}
                  className="w-16 h-16 rounded-full bg-[#C62828]/92 border-2 border-white text-white transition-all duration-100 active:scale-90 active:border-[#D6AA45] active:ring-2 active:ring-[#D6AA45] flex flex-col items-center justify-center shadow-xl"
                >
                  <ShieldAlert className="w-6 h-6 stroke-[2.4]" />
                  <span className="text-[10px] font-extrabold tracking-wider leading-none mt-1">
                    TACKLE
                  </span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            <button
              onClick={onTogglePassDistance}
              title="Toggle Short or Long Pass (J)"
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-extrabold uppercase whitespace-nowrap ${
                hud.passDistanceMode === 'long'
                  ? 'bg-[#D6AA45] border-white text-[#101010]'
                  : 'bg-[#101010]/90 border-[#D6AA45]/55 text-[#D6AA45]'
              }`}
            >
              PASS: {hud.passDistanceMode} (J)
            </button>
            <div className="bg-[#101010]/90 border border-[#D6AA45]/45 rounded-xl px-3 py-1.5 text-[11px] font-mono-num text-white shrink-0">
              POSS {homePossPct}% / {awayPossPct}%
            </div>
          </div>
        )}
      </div>

      {/* Pause / Half-Time / Full-Time Broadcast Modal */}
      {(isPaused || hud.phase === 'HALFTIME' || hud.phase === 'FULLTIME') && (
        <div className="pointer-events-auto absolute inset-0 z-40 bg-[#101010]/92 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90%] bg-[#161616] border border-[#D6AA45]/55 rounded-2xl overflow-hidden flex flex-col shadow-2xl">
            <div className="px-6 py-4 bg-[#123D2A]/55 border-b border-[#D6AA45]/35 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TeamCrest team={homeTeam} size="md" />
                <div>
                  <div className="text-xs font-bold text-[#D6AA45] tracking-wider uppercase">
                    {hud.phase === 'FULLTIME'
                      ? 'Full-Time Match Summary · Game Saved'
                      : hud.phase === 'HALFTIME'
                      ? 'Half-Time Interval'
                      : 'Match Paused · Tactical Desk'}
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    {homeTeam.name} {hud.stats.homeScore} — {hud.stats.awayScore} {awayTeam.name}
                  </div>
                </div>
                <TeamCrest team={awayTeam} size="md" />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hud.phase !== 'FULLTIME' && (
                  <>
                    <div
                      className="flex items-center rounded-xl bg-[#101010] border border-[#D6AA45]/40 overflow-hidden text-[11px]"
                      title="Touch Controls Button Size"
                    >
                      <span className="px-2.5 text-stone-300 font-semibold">Pad</span>
                      {([
                        [0.85, 'S'],
                        [1.0, 'M'],
                        [1.2, 'L'],
                      ] as const).map(([scale, lbl]) => {
                        const active = Math.abs(settings.buttonScale - scale) < 0.08;
                        return (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => onUpdateButtonScale(scale)}
                            className={`px-2.5 py-1.5 font-bold transition-colors ${
                              active
                                ? 'bg-[#D6AA45] text-[#101010]'
                                : 'text-stone-200 hover:bg-[#123D2A]'
                            }`}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>

                    <div
                      className="flex items-center rounded-xl bg-[#101010] border border-[#D6AA45]/40 overflow-hidden text-xs font-bold"
                      role="tablist"
                      aria-label="Match Desk Sections"
                    >
                      <button
                        type="button"
                        onClick={() => setModalTab('stats')}
                        className={`px-3.5 py-2 transition-colors whitespace-nowrap ${
                          modalTab === 'stats'
                            ? 'bg-[#D6AA45] text-[#101010]'
                            : 'text-white hover:bg-[#123D2A]'
                        }`}
                      >
                        Stats
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalTab('tactics')}
                        className={`px-3.5 py-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          modalTab === 'tactics'
                            ? 'bg-[#D6AA45] text-[#101010]'
                            : 'text-white hover:bg-[#123D2A]'
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>Tactics</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalTab('subs')}
                        className={`px-3.5 py-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          modalTab === 'subs'
                            ? 'bg-[#D6AA45] text-[#101010]'
                            : 'text-white hover:bg-[#123D2A]'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>Subs</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto rugby-scroll p-6">
              {modalTab === 'tactics' && hud.phase !== 'FULLTIME' ? (
                <div className="space-y-3">
                  <div className="text-xs font-bold text-[#D6AA45] uppercase tracking-wider">
                    Live Matchday Gameplan · {homeTeam.name}
                  </div>
                  <TacticsPanel
                    tactics={hud.homeTactics}
                    onChange={onUpdateHomeTactics}
                  />
                </div>
              ) : modalTab === 'subs' && hud.phase !== 'FULLTIME' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="text-xs font-bold text-[#D6AA45] uppercase tracking-wider mb-2">
                      1. Select On-Field Player to Replace
                    </h4>
                    <div className="space-y-1.5 max-h-64 overflow-y-auto rugby-scroll pr-1">
                      {onFieldPlayers.map((p) => {
                        const isFreshSub = freshSubIds.includes(p.id);
                        const estStamina =
                          p.positionNumber === hud.controlledPlayerNumber
                            ? Math.round(hud.controlledPlayerStamina)
                            : isFreshSub
                            ? 100
                            : Math.max(
                                32,
                                Math.round(
                                  100 -
                                    matchElapsedRatio * (p.group === 'forward' ? 46 : 34) -
                                    (100 - p.attributes.stamina) * 0.4
                                )
                              );
                        return (
                          <button
                            key={p.id}
                            onClick={() => setSelectedFieldId(p.id)}
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 border transition-colors ${
                              selectedFieldId === p.id
                                ? 'bg-[#123D2A] border-[#D6AA45] text-white'
                                : 'bg-[#101010] border-white/15 text-stone-200 hover:border-[#D6AA45]/60'
                            }`}
                          >
                            <span className="truncate font-semibold">
                              #{p.positionNumber} {p.name} ({p.positionName})
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="w-14 h-1.5 bg-[#262626] rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${
                                    estStamina > 65
                                      ? 'bg-[#123D2A]'
                                      : estStamina > 45
                                      ? 'bg-[#D6AA45]'
                                      : 'bg-[#C62828]'
                                  }`}
                                  style={{ width: `${estStamina}%` }}
                                />
                              </div>
                              <span className="font-mono-num text-[#D6AA45] font-bold">
                                OVR {p.overall}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#D6AA45] uppercase tracking-wider mb-2">
                      2. Choose Bench Replacement ({8 - usedBenchIds.length} Left)
                    </h4>
                    <div className="space-y-1.5 max-h-64 overflow-y-auto rugby-scroll pr-1">
                      {homeTeam.players.slice(15).map((bench) => {
                        const alreadyUsed = usedBenchIds.includes(bench.id);
                        return (
                          <button
                            key={bench.id}
                            disabled={alreadyUsed}
                            onClick={() => {
                              const outgoing = onFieldPlayers.find((fp) => fp.id === selectedFieldId);
                              if (!outgoing) return;
                              onSubstitute(selectedFieldId, bench);
                              setOnFieldPlayers((prev) =>
                                prev.map((fp) =>
                                  fp.id === selectedFieldId
                                    ? {
                                        ...bench,
                                        positionNumber: outgoing.positionNumber,
                                        positionName: outgoing.positionName,
                                        group: outgoing.group,
                                      }
                                    : fp
                                )
                              );
                              setSelectedFieldId(bench.id);
                              setUsedBenchIds((prev) => [...prev, bench.id]);
                              setFreshSubIds((prev) => [...prev, bench.id]);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between border transition-colors ${
                              alreadyUsed
                                ? 'opacity-40 bg-[#121212] border-white/10 cursor-not-allowed'
                                : 'bg-[#101010] border-white/15 text-white hover:border-[#D6AA45]'
                            }`}
                          >
                            <span className="font-semibold">
                              #{bench.positionNumber} {bench.name} ({bench.positionName})
                            </span>
                            <span className="font-mono-num text-[#D6AA45] font-bold">
                              {alreadyUsed ? 'ON FIELD' : `100% · OVR ${bench.overall}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {hud.phase !== 'FULLTIME' && (
                    <div className="p-3 rounded-xl bg-[#101010] border border-[#D6AA45]/35 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#D6AA45]">
                        Camera Angle
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {CAMERA_OPTIONS.map((cam) => (
                          <button
                            key={cam.id}
                            onClick={() => onSelectCamera(cam.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                              hud.cameraMode === cam.id
                                ? 'bg-[#D6AA45] text-[#101010]'
                                : 'bg-[#181818] border border-white/10 text-stone-200 hover:border-[#D6AA45]/60'
                            }`}
                          >
                            {cam.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {hud.phase === 'FULLTIME' && (
                    <div className="p-4 rounded-xl bg-[#123D2A]/50 border border-[#D6AA45] flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-xs text-[#D6AA45] font-bold uppercase tracking-wider">
                          Vusani Holdings Man of the Match
                        </div>
                        <div className="font-display text-2xl font-extrabold text-white">
                          {hud.playerOfTheMatch}
                        </div>
                      </div>
                      <div className="text-right text-xs text-stone-200">
                        <div>Post-Match Broadcast Presented By</div>
                        <div className="font-semibold text-[#D6AA45]">
                          {OFFICIAL_SPONSORS.slice(0, 4).map((s) => s.name).join(' · ')}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Match Statistics Table */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-xs">
                    {[
                      ['Tries (5 pts)', hud.stats.homeTries, hud.stats.awayTries],
                      ['Conversions (2 pts)', hud.stats.homeConversions, hud.stats.awayConversions],
                      ['Penalty Goals (3 pts)', hud.stats.homePenalties, hud.stats.awayPenalties],
                      ['Drop Goals (3 pts)', hud.stats.homeDropGoals, hud.stats.awayDropGoals],
                      ['Possession %', `${homePossPct}%`, `${awayPossPct}%`],
                      ['Tackles Made', hud.stats.homeTackles, hud.stats.awayTackles],
                      ['Line Breaks', hud.stats.homeLineBreaks, hud.stats.awayLineBreaks],
                      ['Tactical Kicks', hud.stats.homeKicks, hud.stats.awayKicks],
                      ['Rucks Won', hud.stats.homeRucksWon, hud.stats.awayRucksWon],
                      ['Scrums Won', hud.stats.homeScrumsWon, hud.stats.awayScrumsWon],
                      ['Lineouts Won', hud.stats.homeLineoutsWon, hud.stats.awayLineoutsWon],
                      ['Penalties Conceded', hud.stats.homePenaltiesConceded, hud.stats.awayPenaltiesConceded],
                    ].map(([label, homeVal, awayVal]) => (
                      <div
                        key={String(label)}
                        className="flex items-center justify-between py-1.5 border-b border-white/10"
                      >
                        <span className="font-mono-num font-bold text-[#D6AA45] w-12">
                          {homeVal}
                        </span>
                        <span className="text-stone-200 font-medium">{label}</span>
                        <span className="font-mono-num font-bold text-white w-12 text-right">
                          {awayVal}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="px-6 py-4 bg-[#101010] border-t border-[#D6AA45]/30 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={onRestartMatch}
                  className="px-4 py-2.5 rounded-xl bg-[#181818] border border-[#D6AA45]/45 hover:border-[#D6AA45] text-xs font-bold text-white flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#D6AA45]" />
                  <span>Restart Match</span>
                </button>
                <button
                  onClick={onExitToMenu}
                  className="px-4 py-2.5 rounded-xl bg-[#C62828]/20 border border-[#C62828]/70 hover:bg-[#C62828]/40 text-xs font-bold text-white transition-all active:scale-95 whitespace-nowrap"
                >
                  Exit to Main Menu
                </button>
              </div>
              {hud.phase === 'HALFTIME' ? (
                <button
                  onClick={onResumeSecondHalf}
                  className="px-6 py-2.5 rounded-xl bg-[#D6AA45] hover:brightness-110 text-[#101010] font-display font-extrabold text-base tracking-wider uppercase flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Kick Off 2nd Half</span>
                </button>
              ) : hud.phase === 'FULLTIME' ? (
                <button
                  onClick={onExitToMenu}
                  className="px-6 py-2.5 rounded-xl bg-[#123D2A] border border-[#D6AA45] text-white font-display font-extrabold text-base tracking-wider uppercase transition-all active:scale-95 whitespace-nowrap"
                >
                  Continue &amp; Save Results
                </button>
              ) : (
                <button
                  onClick={onTogglePause}
                  className="px-6 py-2.5 rounded-xl bg-[#123D2A] border border-[#D6AA45] text-white font-display font-extrabold text-base tracking-wider uppercase flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current text-[#D6AA45]" />
                  <span>Resume Match</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
