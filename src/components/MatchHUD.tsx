import React, { useRef, useState } from 'react';
import {
  Camera,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GameSettings,
  MatchHudSnapshot,
  PlayerProfile,
  SetPlayId,
  TeamData,
  TrainingDrillType,
} from '../types/rugby';
import { OFFICIAL_SPONSORS } from '../data/sponsors';
import { TeamCrest } from './TeamCrest';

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
  onKick: (type: 'punt' | 'grubber' | 'drop' | 'touch') => void;
  onAction: () => void;
  onRuckSwitch: () => void;
  onFend: () => void;
  onSkill: () => void;
  onLineoutChoice: (depth: 1 | 2 | 3 | 4) => void;
  onPenaltyChoice: (choice: 'posts' | 'touch' | 'tap') => void;
  onSelectSetPlay: (play: SetPlayId) => void;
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
  onKick,
  onAction,
  onRuckSwitch,
  onFend,
  onSkill,
  onLineoutChoice,
  onPenaltyChoice,
  onSelectSetPlay,
}) => {
  const [showSubsTab, setShowSubsTab] = useState(false);
  const [onFieldPlayers, setOnFieldPlayers] = useState<PlayerProfile[]>(() =>
    homeTeam.players.slice(0, 15)
  );
  const [selectedFieldId, setSelectedFieldId] = useState<string>(homeTeam.players[0]?.id ?? '');
  const [usedBenchIds, setUsedBenchIds] = useState<string[]>([]);
  const [freshSubIds, setFreshSubIds] = useState<string[]>([]);
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const [stickSprinting, setStickSprinting] = useState(false);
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

  // Estimate per-player match stamina for tactical substitution awareness
  const matchElapsedRatio = Math.min(
    1,
    ((hud.half - 1) * hud.halfDurationSeconds + hud.clockSeconds) /
      Math.max(60, hud.halfDurationSeconds * 2)
  );

  return (
    <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* Top Broadcast Row: Scoreboard Left · Slim Context Strip Center · Controls Right */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Broadcast Scoreboard with Team Crests */}
        <div className="pointer-events-auto bg-[#060f0b]/94 border border-white/15 rounded-md overflow-hidden shadow-xl shrink-0">
          <div className="flex items-stretch font-display">
            {/* Home Team Block */}
            <div className="flex items-center gap-2 pl-2 pr-2.5 py-1 bg-[#0b1b13]">
              <TeamCrest team={homeTeam} size="sm" />
              <div className="leading-none">
                <div className="text-[10px] font-semibold tracking-wider text-amber-400/90 uppercase">
                  HOME
                </div>
                <div className="text-base sm:text-lg font-extrabold tracking-wide text-white">
                  {homeTeam.code}
                </div>
              </div>
              <div className="ml-1 min-w-[34px] h-7 px-1.5 rounded-xs bg-amber-500 text-stone-950 font-mono-num font-extrabold text-lg sm:text-xl flex items-center justify-center">
                {hud.stats.homeScore}
              </div>
            </div>

            <div className="w-px bg-white/15" />

            {/* Away Team Block */}
            <div className="flex items-center gap-2 pl-2.5 pr-2 py-1 bg-[#0b1b13]">
              <div className="mr-1 min-w-[34px] h-7 px-1.5 rounded-xs bg-white/12 text-white font-mono-num font-extrabold text-lg sm:text-xl flex items-center justify-center">
                {hud.stats.awayScore}
              </div>
              <div className="leading-none text-right">
                <div className="text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
                  AWAY
                </div>
                <div className="text-base sm:text-lg font-extrabold tracking-wide text-stone-100">
                  {awayTeam.code}
                </div>
              </div>
              <TeamCrest team={awayTeam} size="sm" />
            </div>

            {/* Match Clock & Half */}
            <div className="px-2.5 py-1 bg-[#040a07] border-l border-white/15 flex flex-col justify-center items-center min-w-[74px]">
              <span className="font-mono-num font-bold text-sm sm:text-base text-emerald-400 leading-none">
                {trainingDrill ? 'DRILL' : formatClock(hud.clockSeconds)}
              </span>
              <span className="text-[10px] font-bold tracking-wider text-stone-400 mt-0.5 leading-none">
                {trainingDrill
                  ? `${trainingScore} PTS`
                  : `${hud.half === 1 ? '1ST' : '2ND'} · ${Math.round(hud.halfDurationSeconds / 60)}M`}
              </span>
            </div>
          </div>

          {/* Slim Broadcast Sub-Strip: Phase + Live Carrier / Referee + Territory */}
          <div className="px-2.5 py-1 bg-[#040906] border-t border-white/10 flex items-center justify-between gap-3 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-amber-400 shrink-0">
                PHASE {hud.phaseCount}
              </span>
              <span className="text-stone-600" aria-hidden="true">|</span>
              <span className="text-stone-200 truncate max-w-[220px]">
                {hud.ballCarrierName || hud.refereeCall}
              </span>
            </div>
            <span className="font-mono-num text-[10px] text-emerald-400/90 shrink-0">
              TERR {hud.territoryPercentHome}%
            </span>
          </div>

          {/* Referee Advantage Active Indicator */}
          {hud.advantageTeam !== 'none' && (
            <div className="px-2.5 py-0.5 bg-amber-500 text-stone-950 text-[10px] font-extrabold tracking-wider flex items-center justify-between gap-2">
              <span>
                ADVANTAGE · {hud.advantageTeam === 'home' ? homeTeam.code : awayTeam.code}
              </span>
              <span>{hud.advantageReason}</span>
            </div>
          )}
        </div>

        {/* Top-Center Non-Blocking Context Strip (Ruck / Maul / Scrum / Lineout / Penalty / Conversion / Event Flash) */}
        <div className="flex-1 flex flex-col items-center gap-1.5 max-w-md mx-auto">
          {hud.bannerEvent && (
            <div
              className={`px-4 py-1 rounded border shadow-lg text-center ${
                hud.bannerEvent.teamSide === 'home'
                  ? 'bg-[#072b19]/95 border-amber-400/80'
                  : hud.bannerEvent.teamSide === 'away'
                  ? 'bg-[#10241c]/95 border-white/40'
                  : 'bg-[#09120e]/95 border-amber-500/60'
              }`}
            >
              <span className="font-display text-base sm:text-lg font-extrabold tracking-wider text-amber-400 mr-2">
                {hud.bannerEvent.title}
              </span>
              <span className="text-[11px] font-medium text-white">
                {hud.bannerEvent.subtitle}
              </span>
            </div>
          )}

          {/* Slim Top Ruck Breakdown Meter */}
          {hud.phase === 'RUCK' && (
            <div className="pointer-events-auto bg-[#07110d]/92 border border-amber-400/45 rounded px-3 py-1.5 w-64 text-center shadow-lg">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-amber-400 mb-1">
                <span>BREAKDOWN</span>
                <button
                  onClick={onRuckSwitch}
                  className="px-2 py-0.5 rounded bg-amber-500 text-stone-950 hover:bg-amber-400 whitespace-nowrap"
                >
                  CONTEST (F)
                </button>
              </div>
              <div className="h-2 bg-stone-800 rounded-xs overflow-hidden flex">
                <div
                  className="h-full bg-emerald-500 transition-all duration-75"
                  style={{ width: `${Math.round(((hud.ruckControl + 1) / 2) * 100)}%` }}
                />
                <div className="h-full flex-1 bg-rose-500/80" />
              </div>
            </div>
          )}

          {/* Slim Top Maul Drive Control Strip */}
          {hud.phase === 'MAUL' && (
            <div className="pointer-events-auto bg-[#07110d]/92 border border-amber-400/50 rounded px-3 py-1.5 text-center shadow-lg">
              <div className="text-[10px] font-bold tracking-wider text-amber-400 mb-1">
                ROLLING MAUL · {hud.possessionSide === 'home' ? homeTeam.code : awayTeam.code}
              </div>
              {hud.possessionSide === 'home' && (
                <div className="flex items-center justify-center gap-1.5">
                  <button
                    onClick={() => onPass('left')}
                    className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-[11px] font-bold text-white whitespace-nowrap"
                  >
                    Spin L (Q)
                  </button>
                  <button
                    onClick={onAction}
                    className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-[11px] font-bold text-stone-950 whitespace-nowrap"
                  >
                    Drive (Space)
                  </button>
                  <button
                    onClick={() => onPass('right')}
                    className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-[11px] font-bold text-white whitespace-nowrap"
                  >
                    Spin R (E)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Slim Top Scrum Meter */}
          {hud.phase === 'SCRUM' && (
            <div className="pointer-events-auto bg-[#07110d]/92 border border-amber-400/50 rounded px-3.5 py-1.5 w-72 text-center shadow-lg">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-display text-sm font-bold tracking-wider text-amber-400 uppercase">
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
                  className="px-2.5 py-0.5 rounded bg-amber-500 text-stone-950 font-bold text-[11px] hover:bg-amber-400 whitespace-nowrap"
                >
                  PUSH (SPACE)
                </button>
              </div>
              <div className="h-2 bg-stone-800 rounded-xs overflow-hidden flex">
                <div
                  className="h-full bg-emerald-500 transition-all duration-75"
                  style={{ width: `${Math.round(((hud.scrumPushBalance + 1) / 2) * 100)}%` }}
                />
                <div className="h-full flex-1 bg-rose-600/75" />
              </div>
            </div>
          )}

          {/* Slim Top Hooker Lineout Selector (1-4) */}
          {hud.phase === 'LINEOUT' && hud.lineoutTeam === 'home' && (
            <div className="pointer-events-auto bg-[#07110d]/92 border border-amber-400/50 rounded px-3 py-1.5 text-center shadow-lg">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span className="text-[10px] font-bold tracking-wider text-amber-400 mr-1">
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
                    className={`px-2.5 py-1 rounded text-[11px] font-bold whitespace-nowrap ${
                      highlight
                        ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                        : 'bg-emerald-700 hover:bg-emerald-600 text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Slim Top Penalty Decision */}
          {hud.phase === 'PENALTY_CHOICE' && hud.penaltyTeam === 'home' && (
            <div className="pointer-events-auto bg-[#07110d]/92 border border-amber-400/50 rounded px-3 py-1.5 text-center shadow-lg">
              <div className="text-[10px] font-bold tracking-wider text-amber-400 mb-1">
                PENALTY · {hud.penaltyReason}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onPenaltyChoice('posts')}
                  className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-[11px] font-bold text-stone-950 whitespace-nowrap"
                >
                  1 Posts (3)
                </button>
                <button
                  onClick={() => onPenaltyChoice('touch')}
                  className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-[11px] font-bold text-white whitespace-nowrap"
                >
                  2 Touch
                </button>
                <button
                  onClick={() => onPenaltyChoice('tap')}
                  className="px-2.5 py-1 rounded bg-stone-700 hover:bg-stone-600 text-[11px] font-bold text-white whitespace-nowrap"
                >
                  3 Tap &amp; Go
                </button>
              </div>
            </div>
          )}

          {/* Slim Top Goal Kick Meter */}
          {hud.phase === 'CONVERSION_KICK' && hud.conversionTeam === 'home' && hud.kickStep !== 'flight' && (
            <div className="pointer-events-auto bg-[#07110d]/92 border border-amber-400/50 rounded px-3.5 py-1.5 w-72 text-center shadow-lg">
              <div className="flex items-center justify-between text-[10px] text-stone-300 mb-1">
                <span className="font-bold text-amber-400">
                  {hud.kickStep === 'aim' ? 'LOCK AIM (SPACE)' : 'LOCK POWER (SPACE)'}
                </span>
                <button
                  onClick={onAction}
                  className="px-2 py-0.5 rounded bg-amber-500 text-stone-950 font-bold active:scale-95 transition-transform whitespace-nowrap"
                >
                  {hud.kickStep === 'aim' ? 'AIM' : 'KICK'}
                </button>
              </div>
              <div className="relative h-2 bg-stone-800 rounded-xs mb-1">
                <div className="absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-9 bg-emerald-500/35 border-x border-emerald-400/70" />
                <div
                  className="absolute top-0 bottom-0 w-1.5 bg-amber-400 rounded-xs"
                  style={{ left: `${((hud.kickAimAngle + 1) / 2) * 96}%` }}
                />
              </div>
              <div className="relative h-2 bg-stone-800 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.kickPower * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Slim Set Play Caller Bar */}
          {(hud.phase === 'OPEN_PLAY' || hud.phase === 'SCRUM' || hud.phase === 'RUCK') &&
            isAttacking && (
              <div className="pointer-events-auto bg-[#06110c]/88 border border-white/15 rounded px-1.5 py-1 flex items-center gap-1 shadow-md">
                <span className="text-[9px] font-bold tracking-wider text-amber-400/90 px-1 uppercase">
                  PLAY
                </span>
                {(
                  [
                    ['crash_ball', '1 Crash'],
                    ['miss_loop', '2 Loop'],
                    ['wide_spin', '3 Wide'],
                    ['chip_chase', '4 Chip'],
                  ] as [SetPlayId, string][]
                ).map(([playId, label]) => {
                  const active = hud.activeSetPlay === playId;
                  return (
                    <button
                      key={playId}
                      onClick={() => onSelectSetPlay(active ? 'standard' : playId)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all active:scale-95 whitespace-nowrap ${
                        active
                          ? 'bg-amber-500 text-stone-950 shadow'
                          : 'bg-white/8 text-stone-200 hover:bg-white/15'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            onClick={onCycleCamera}
            title="Cycle Camera (C)"
            className="h-8 px-2.5 rounded bg-[#060f0b]/92 border border-white/15 text-xs font-medium text-stone-200 hover:text-white hover:border-amber-400/60 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline capitalize">{hud.cameraMode}</span>
          </button>
          <button
            onClick={onToggleTouchControls}
            title="Toggle On-Screen Touch Controls"
            className={`h-8 px-2 rounded border text-xs font-medium flex items-center gap-1 transition-colors ${
              showTouchControls
                ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-300'
                : 'bg-[#060f0b]/92 border-white/15 text-stone-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onToggleMute}
            title="Mute / Unmute Audio"
            className="h-8 w-8 rounded bg-[#060f0b]/92 border border-white/15 text-stone-200 hover:text-white flex items-center justify-center transition-colors"
          >
            {settings.audioMasterMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
          </button>
          <button
            onClick={onTogglePause}
            title="Pause & Substitutions (Esc)"
            className="h-8 px-2.5 rounded bg-[#060f0b]/92 border border-white/15 text-xs font-semibold text-white hover:border-amber-400 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause</span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Dream League Style Left Stick + Live Commentary + Right A/B/C Action Arc */}
      <div className="flex items-end justify-between gap-3">
        {showTouchControls ? (
          /* Left Dream League Translucent Analog Stick with Player Stamina Strip */
          <div
            className="pointer-events-auto flex flex-col items-start gap-1.5 shrink-0"
            style={{
              transform: `scale(${settings.buttonScale})`,
              transformOrigin: 'bottom left',
            }}
          >
            <div className="bg-[#050c08]/78 border border-white/15 rounded px-2 py-0.5 flex items-center gap-2 text-[10px]">
              <span className="font-mono-num font-bold text-amber-400">
                #{hud.controlledPlayerNumber}
              </span>
              <span className="text-white font-semibold truncate max-w-[115px]">
                {hud.controlledPlayerName.split('·')[0]?.trim()}
              </span>
              <div className="w-12 h-1.5 bg-stone-800 rounded-full overflow-hidden">
                <div
                  className={`h-full ${
                    hud.controlledPlayerStamina > 45 ? 'bg-emerald-400' : 'bg-amber-400'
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
                  ? 'bg-amber-500/12 border-2 border-amber-400/75'
                  : 'bg-[#040a07]/45 border-2 border-white/30'
              }`}
            >
              <div className="absolute inset-3 rounded-full border border-white/15 pointer-events-none" />
              <div
                className={`w-12 h-12 rounded-full border-2 shadow-lg pointer-events-none transition-colors ${
                  stickSprinting
                    ? 'bg-amber-400/95 border-white'
                    : 'bg-white/85 border-white/90'
                }`}
                style={{
                  transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
                }}
              />
            </div>
          </div>
        ) : (
          <div className="bg-[#060f0b]/90 border border-white/15 rounded px-2.5 py-1.5 text-xs">
            <div className="font-bold text-white flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded-xs bg-amber-500 text-stone-950 font-mono-num text-[10px] font-extrabold">
                #{hud.controlledPlayerNumber}
              </span>
              <span>{hud.controlledPlayerName}</span>
            </div>
            <div className="w-36 h-1.5 bg-stone-800 rounded-full overflow-hidden mt-1">
              <div
                className="h-full bg-emerald-400"
                style={{ width: `${Math.round(hud.controlledPlayerStamina)}%` }}
              />
            </div>
          </div>
        )}

        {/* Slim Single-Line Commentary Bar */}
        <div className="hidden md:flex flex-1 max-w-md mx-auto bg-[#060f0b]/84 border border-white/12 rounded px-3 py-1.5 items-center gap-2 text-[11px]">
          <span className="text-amber-400 font-bold shrink-0">LIVE</span>
          <span className="text-stone-200 truncate">{hud.commentaryText}</span>
        </div>

        {/* Right Side Dream League Inspired Circular A / B / C Action Arc */}
        {showTouchControls ? (
          <div
            className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0 select-none"
            style={{
              transform: `scale(${settings.buttonScale})`,
              transformOrigin: 'bottom right',
            }}
          >
            {isAttacking ? (
              <>
                {/* Upper Rugby Skill & Directional Pass Mini-Arc */}
                <div className="flex items-center gap-1.5 pr-1">
                  <button
                    onPointerDown={() => onPass('left')}
                    className="w-10 h-10 rounded-full bg-[#06130d]/72 border border-emerald-400/55 text-white active:scale-90 active:bg-emerald-500 flex flex-col items-center justify-center transition-transform"
                  >
                    <span className="text-[10px] font-extrabold leading-none">L</span>
                    <span className="text-[7px] font-bold text-emerald-300 leading-none mt-0.5">PASS</span>
                  </button>
                  <button
                    onPointerDown={() => onFend()}
                    className="w-10 h-10 rounded-full bg-[#06130d]/72 border border-orange-400/55 text-orange-200 active:scale-90 active:bg-orange-500 active:text-stone-950 flex flex-col items-center justify-center transition-transform"
                  >
                    <span className="text-[9px] font-extrabold leading-none">FEND</span>
                  </button>
                  <button
                    onPointerDown={() => onAction()}
                    className="w-10 h-10 rounded-full bg-[#06130d]/72 border border-amber-400/65 text-amber-300 active:scale-90 active:bg-amber-400 active:text-stone-950 flex flex-col items-center justify-center transition-transform"
                  >
                    <span className="text-[9px] font-extrabold leading-none">STEP</span>
                  </button>
                  <button
                    onPointerDown={() => onSkill()}
                    className="w-10 h-10 rounded-full bg-[#06130d]/72 border border-fuchsia-400/55 text-fuchsia-200 active:scale-90 active:bg-fuchsia-500 flex flex-col items-center justify-center transition-transform"
                  >
                    <span className="text-[9px] font-extrabold leading-none">SPIN</span>
                  </button>
                  <button
                    onPointerDown={() => onKick('touch')}
                    className="w-10 h-10 rounded-full bg-[#06130d]/72 border border-cyan-400/55 text-cyan-200 active:scale-90 active:bg-cyan-500 flex flex-col items-center justify-center transition-transform"
                  >
                    <span className="text-[8px] font-extrabold leading-none">TOUCH</span>
                  </button>
                  <button
                    onPointerDown={() => onKick('drop')}
                    className="w-10 h-10 rounded-full bg-[#06130d]/72 border border-purple-400/55 text-purple-200 active:scale-90 active:bg-purple-500 flex flex-col items-center justify-center transition-transform"
                  >
                    <span className="text-[8px] font-extrabold leading-none">DROP</span>
                  </button>
                  <button
                    onPointerDown={() => onPass('right')}
                    className="w-10 h-10 rounded-full bg-[#06130d]/72 border border-emerald-400/55 text-white active:scale-90 active:bg-emerald-500 flex flex-col items-center justify-center transition-transform"
                  >
                    <span className="text-[10px] font-extrabold leading-none">R</span>
                    <span className="text-[7px] font-bold text-emerald-300 leading-none mt-0.5">PASS</span>
                  </button>
                </div>

                {/* Primary Dream League Curved Thumb Arc: C (Chip/Grubber) · B (Pass) · A (Kick) · Sprint */}
                <div className="flex items-end gap-2.5 pt-1">
                  <button
                    onPointerDown={() => onKick('grubber')}
                    className="w-14 h-14 rounded-full bg-[#06120c]/70 border-2 border-sky-400/75 text-white active:scale-90 active:bg-sky-500 flex flex-col items-center justify-center shadow-lg transition-transform"
                  >
                    <span className="font-display text-xl font-extrabold leading-none">C</span>
                    <span className="text-[8px] font-bold tracking-wider text-sky-300 leading-none mt-0.5">
                      GRUB
                    </span>
                  </button>
                  <button
                    onPointerDown={() => onSmartPass()}
                    className="w-[60px] h-[60px] mb-1.5 rounded-full bg-[#06120c]/72 border-2 border-emerald-400/85 text-white active:scale-90 active:bg-emerald-500 flex flex-col items-center justify-center shadow-lg transition-transform"
                  >
                    <span className="font-display text-2xl font-extrabold leading-none">B</span>
                    <span className="text-[8px] font-bold tracking-wider text-emerald-300 leading-none mt-0.5">
                      PASS
                    </span>
                  </button>
                  <button
                    onPointerDown={() => onKick('punt')}
                    className="w-16 h-16 mb-3 rounded-full bg-[#0a160f]/78 border-2 border-amber-400 text-amber-300 active:scale-90 active:bg-amber-400 active:text-stone-950 flex flex-col items-center justify-center shadow-xl transition-transform"
                  >
                    <span className="font-display text-2xl font-extrabold leading-none">A</span>
                    <span className="text-[8px] font-bold tracking-wider leading-none mt-0.5">
                      KICK
                    </span>
                  </button>
                  <button
                    onPointerDown={() => {
                      btnSprintRef.current = true;
                      syncSprint();
                    }}
                    onPointerUp={() => {
                      btnSprintRef.current = false;
                      syncSprint();
                    }}
                    onPointerCancel={() => {
                      btnSprintRef.current = false;
                      syncSprint();
                    }}
                    className="w-12 h-12 mb-6 rounded-full bg-emerald-600/80 border-2 border-white/60 text-white active:scale-90 active:bg-amber-400 active:text-stone-950 flex flex-col items-center justify-center shadow-lg transition-transform"
                  >
                    <span className="text-[9px] font-extrabold tracking-wide leading-none">RUN</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* Defense Upper Quick Jackal */}
                <div className="flex items-center gap-2 pr-1">
                  <button
                    onPointerDown={() => onFend()}
                    className="w-11 h-11 rounded-full bg-[#06130d]/72 border border-emerald-400/60 text-emerald-200 active:scale-90 active:bg-emerald-500 flex flex-col items-center justify-center transition-transform"
                  >
                    <span className="text-[8px] font-extrabold leading-none">JACKAL</span>
                  </button>
                </div>

                {/* Primary Dream League Defense Curved Arc: C (Switch) · B (Ruck/Press) · A (Tackle) · Sprint */}
                <div className="flex items-end gap-2.5 pt-1">
                  <button
                    onPointerDown={() => onRuckSwitch()}
                    className="w-14 h-14 rounded-full bg-[#06120c]/70 border-2 border-sky-400/75 text-white active:scale-90 active:bg-sky-500 flex flex-col items-center justify-center shadow-lg transition-transform"
                  >
                    <span className="font-display text-xl font-extrabold leading-none">C</span>
                    <span className="text-[8px] font-bold tracking-wider text-sky-300 leading-none mt-0.5">
                      SWITCH
                    </span>
                  </button>
                  <button
                    onPointerDown={() => onRuckSwitch()}
                    className="w-[60px] h-[60px] mb-1.5 rounded-full bg-[#06120c]/72 border-2 border-amber-400/80 text-white active:scale-90 active:bg-amber-400 active:text-stone-950 flex flex-col items-center justify-center shadow-lg transition-transform"
                  >
                    <span className="font-display text-2xl font-extrabold leading-none">B</span>
                    <span className="text-[8px] font-bold tracking-wider text-amber-300 leading-none mt-0.5">
                      RUCK
                    </span>
                  </button>
                  <button
                    onPointerDown={() => onAction()}
                    className="w-16 h-16 mb-3 rounded-full bg-rose-600/85 border-2 border-white/80 text-white active:scale-90 active:bg-rose-500 flex flex-col items-center justify-center shadow-xl transition-transform"
                  >
                    <span className="font-display text-2xl font-extrabold leading-none">A</span>
                    <span className="text-[8px] font-bold tracking-wider leading-none mt-0.5">
                      TACKLE
                    </span>
                  </button>
                  <button
                    onPointerDown={() => {
                      btnSprintRef.current = true;
                      syncSprint();
                    }}
                    onPointerUp={() => {
                      btnSprintRef.current = false;
                      syncSprint();
                    }}
                    onPointerCancel={() => {
                      btnSprintRef.current = false;
                      syncSprint();
                    }}
                    className="w-12 h-12 mb-6 rounded-full bg-emerald-600/80 border-2 border-white/60 text-white active:scale-90 active:bg-amber-400 active:text-stone-950 flex flex-col items-center justify-center shadow-lg transition-transform"
                  >
                    <span className="text-[9px] font-extrabold tracking-wide leading-none">RUN</span>
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="bg-[#060f0b]/90 border border-white/15 rounded px-2.5 py-1.5 text-[11px] font-mono-num text-stone-300 shrink-0">
            POSS {homePossPct}% / {awayPossPct}%
          </div>
        )}
      </div>

      {/* Pause / Half-Time / Full-Time Broadcast Modal */}
      {(isPaused || hud.phase === 'HALFTIME' || hud.phase === 'FULLTIME') && (
        <div className="pointer-events-auto absolute inset-0 z-40 bg-[#050a07]/90 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90%] bg-[#0d1712] border border-white/15 rounded-lg overflow-hidden flex flex-col">
            {/* Modal Header with Team Crests & Control Scale Picker */}
            <div className="px-6 py-4 bg-[#09110d] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TeamCrest team={homeTeam} size="md" />
                <div>
                  <div className="text-xs font-semibold text-amber-400 tracking-wider uppercase">
                    {hud.phase === 'FULLTIME'
                      ? 'Full-Time Match Summary'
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
                      className="flex items-center rounded bg-[#14221b] border border-white/15 overflow-hidden text-[11px]"
                      title="Touch Controls Button Size"
                    >
                      <span className="px-2 text-stone-400">Pad</span>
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
                            className={`px-2 py-1.5 font-bold ${
                              active
                                ? 'bg-amber-500 text-stone-950'
                                : 'text-stone-300 hover:bg-white/10'
                            }`}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => setShowSubsTab((v) => !v)}
                      className={`px-3 py-2 rounded text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                        showSubsTab
                          ? 'bg-amber-500 text-stone-950 border-amber-400'
                          : 'bg-[#14221b] text-stone-200 border-white/15 hover:border-amber-400'
                      }`}
                    >
                      <Users className="w-4 h-4" />
                      <span>Substitutions</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto rugby-scroll p-6">
              {showSubsTab && hud.phase !== 'FULLTIME' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-2">
                      1. Select On-Field Player to Replace
                    </h4>
                    <div className="space-y-1 max-h-64 overflow-y-auto rugby-scroll pr-1">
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
                                    ((100 - p.attributes.stamina) * 0.4)
                                )
                              );
                        return (
                          <button
                            key={p.id}
                            onClick={() => setSelectedFieldId(p.id)}
                            className={`w-full text-left px-3 py-2 rounded text-xs flex items-center justify-between gap-2 border ${
                              selectedFieldId === p.id
                                ? 'bg-emerald-900/70 border-amber-400 text-white'
                                : 'bg-[#09120d] border-white/10 text-stone-300 hover:border-white/30'
                            }`}
                          >
                            <span className="truncate">
                              #{p.positionNumber} {p.name} ({p.positionName})
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="w-14 h-1.5 bg-stone-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${
                                    estStamina > 65
                                      ? 'bg-emerald-400'
                                      : estStamina > 45
                                      ? 'bg-amber-400'
                                      : 'bg-rose-500'
                                  }`}
                                  style={{ width: `${estStamina}%` }}
                                />
                              </div>
                              <span className="font-mono-num text-amber-400">OVR {p.overall}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-2">
                      2. Choose Bench Replacement ({8 - usedBenchIds.length} Left)
                    </h4>
                    <div className="space-y-1 max-h-64 overflow-y-auto rugby-scroll pr-1">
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
                            className={`w-full text-left px-3 py-2 rounded text-xs flex items-center justify-between border ${
                              alreadyUsed
                                ? 'opacity-40 bg-stone-900 border-white/5 cursor-not-allowed'
                                : 'bg-[#09120d] border-white/10 text-stone-200 hover:border-emerald-400'
                            }`}
                          >
                            <span>
                              #{bench.positionNumber} {bench.name} ({bench.positionName})
                            </span>
                            <span className="font-mono-num text-emerald-400">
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
                  {hud.phase === 'FULLTIME' && (
                    <div className="p-4 rounded bg-[#09120d] border border-amber-400/35 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
                          Vusani Holdings Player of the Match
                        </div>
                        <div className="font-display text-2xl font-bold text-white">
                          {hud.playerOfTheMatch}
                        </div>
                      </div>
                      <div className="text-right text-xs text-stone-300">
                        <div>Post-Match Broadcast Presented By</div>
                        <div className="font-semibold text-amber-300">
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
                        <span className="font-mono-num font-bold text-emerald-400 w-12">
                          {homeVal}
                        </span>
                        <span className="text-stone-300 font-medium">{label}</span>
                        <span className="font-mono-num font-bold text-stone-200 w-12 text-right">
                          {awayVal}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="px-6 py-4 bg-[#09110d] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={onRestartMatch}
                  className="px-4 py-2 rounded bg-[#14221b] border border-white/15 text-xs font-semibold text-stone-200 hover:border-white/40 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart Match</span>
                </button>
                <button
                  onClick={onExitToMenu}
                  className="px-4 py-2 rounded bg-[#14221b] border border-white/15 text-xs font-semibold text-stone-200 hover:border-rose-400 whitespace-nowrap"
                >
                  Exit to Main Menu
                </button>
              </div>
              {hud.phase === 'HALFTIME' ? (
                <button
                  onClick={onResumeSecondHalf}
                  className="px-6 py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center gap-2 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Kick Off 2nd Half</span>
                </button>
              ) : hud.phase === 'FULLTIME' ? (
                <button
                  onClick={onExitToMenu}
                  className="px-6 py-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm whitespace-nowrap"
                >
                  Continue &amp; Save Results
                </button>
              ) : (
                <button
                  onClick={onTogglePause}
                  className="px-6 py-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center gap-2 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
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
