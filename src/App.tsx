import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveScreen,
  CareerProfile,
  GameSettings,
  MatchHudSnapshot,
  PlayerProfile,
  SaveState,
  TeamData,
  TeamTactics,
  TimeOfDay,
  TournamentFixture,
  TrainingDrillType,
  WeatherCondition,
} from './types/rugby';
import { INITIAL_TEAMS, deriveTeamTactics, getTeamById, isDerbyMatch } from './data/teams';
import {
  createDefaultSaveState,
  createInitialTournaments,
  createSchoolsTournamentState,
  getCareerStageLabel,
  loadSaveState,
  persistSaveState,
} from './data/storage';
import { AudioEngine } from './game/AudioEngine';
import { RugbyEngine } from './game/RugbyEngine';
import { TitleScreen } from './components/TitleScreen';
import { MatchHUD } from './components/MatchHUD';

const CareerHub = lazy(() =>
  import('./components/CareerHub').then((m) => ({ default: m.CareerHub }))
);
const TournamentsHub = lazy(() =>
  import('./components/TournamentsHub').then((m) => ({ default: m.TournamentsHub }))
);
const TeamManagementModal = lazy(() =>
  import('./components/TeamManagementModal').then((m) => ({ default: m.TeamManagementModal }))
);
const TrainingGroundScreen = lazy(() =>
  import('./components/TrainingShopSettings').then((m) => ({ default: m.TrainingGroundScreen }))
);
const ShopAndSponsorsScreen = lazy(() =>
  import('./components/TrainingShopSettings').then((m) => ({ default: m.ShopAndSponsorsScreen }))
);
const StatisticsScreen = lazy(() =>
  import('./components/TrainingShopSettings').then((m) => ({ default: m.StatisticsScreen }))
);
const SettingsScreen = lazy(() =>
  import('./components/TrainingShopSettings').then((m) => ({ default: m.SettingsScreen }))
);

const INITIAL_HUD: MatchHudSnapshot = {
  phase: 'PRE_MATCH',
  half: 1,
  clockSeconds: 0,
  halfDurationSeconds: 120,
  possessionSide: 'home',
  phaseCount: 1,
  ruckControl: 0,
  scrumStage: 'crouch',
  scrumPushBalance: 0,
  scrumTimingWindow: false,
  lineoutTeam: 'home',
  lineoutMarkZ: 0,
  penaltyTeam: 'home',
  penaltyReason: '',
  conversionTeam: 'home',
  kickAimAngle: 0,
  kickPower: 0.5,
  kickStep: 'aim',
  windSpeed: 2.5,
  windDirDeg: 40,
  advantageTeam: 'none',
  advantageReason: '',
  controlledPlayerName: '',
  controlledPlayerNumber: 0,
  controlledPlayerStamina: 100,
  ballCarrierName: '',
  ballCarrierTeam: 'none',
  territoryPercentHome: 50,
  commentaryText: '',
  refereeCall: 'Match Officials Ready',
  stats: {
    homeScore: 0,
    awayScore: 0,
    homeTries: 0,
    awayTries: 0,
    homeConversions: 0,
    awayConversions: 0,
    homePenalties: 0,
    awayPenalties: 0,
    homeDropGoals: 0,
    awayDropGoals: 0,
    homePossessionSeconds: 0,
    awayPossessionSeconds: 0,
    homeTackles: 0,
    awayTackles: 0,
    homeMissedTackles: 0,
    awayMissedTackles: 0,
    homeLineBreaks: 0,
    awayLineBreaks: 0,
    homeKicks: 0,
    awayKicks: 0,
    homeRucksWon: 0,
    awayRucksWon: 0,
    homeScrumsWon: 0,
    awayScrumsWon: 0,
    homeLineoutsWon: 0,
    awayLineoutsWon: 0,
    homePenaltiesConceded: 0,
    awayPenaltiesConceded: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,
  },
  cameraMode: 'broadcast',
  fps: 60,
  bannerEvent: null,
  playerOfTheMatch: '',
  activeSetPlay: 'standard',
  passDistanceMode: 'short',
  homeTactics: INITIAL_TEAMS[0].tactics,
  scrumPlay: 'flash_10',
  lineoutCombo: 'off_top',
  kickHeightMode: 'high',
  kickoffReady: false,
  kickoffZone: 'deep_center',
  awaitingTouchTarget: false,
  touchTargetMode: 'penalty',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RugbyEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);

  const [saveState, setSaveState] = useState<SaveState>(() => loadSaveState());
  const [teams, setTeams] = useState<TeamData[]>(() => {
    const initialSave = loadSaveState();
    const overrides = initialSave.teamTacticsOverrides ?? {};
    const baseList = initialSave.customSchool
      ? [...INITIAL_TEAMS, initialSave.customSchool]
      : INITIAL_TEAMS;
    return baseList.map((t) =>
      overrides[t.id] ? { ...t, tactics: deriveTeamTactics(overrides[t.id]) } : t
    );
  });
  const [homeTeamId, setHomeTeamId] = useState('zimbabwe');
  const [awayTeamId, setAwayTeamId] = useState('south_africa');
  const [screen, setScreen] = useState<ActiveScreen>('title');
  const [hud, setHud] = useState<MatchHudSnapshot>(INITIAL_HUD);
  const [isPaused, setIsPaused] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [isPortraitViewport, setIsPortraitViewport] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  );
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const [activeMatchOrigin, setActiveMatchOrigin] = useState<
    | { type: 'quick' }
    | { type: 'career' }
    | { type: 'tournament'; tournamentId: string; fixtureId: string }
    | { type: 'training'; drill: TrainingDrillType }
  >({ type: 'quick' });
  const [matchInstanceKey, setMatchInstanceKey] = useState(1);
  const [activeHomeTeamOverride, setActiveHomeTeamOverride] = useState<TeamData | null>(null);
  const [trainingScore, setTrainingScore] = useState(0);
  const [savedNoticeVisible, setSavedNoticeVisible] = useState(false);

  // Refs for keyboard loop access without re-mounting WebGL
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;
  const hudPhaseRef = useRef(hud.phase);
  hudPhaseRef.current = hud.phase;
  const heldKeysRef = useRef<Set<string>>(new Set());

  const showSavedNotice = useCallback(() => {
    setSavedNoticeVisible(true);
    window.setTimeout(() => setSavedNoticeVisible(false), 2200);
  }, []);

  const updateSave = useCallback((updater: (prev: SaveState) => SaveState, notify = false) => {
    setSaveState((prev) => persistSaveState(updater(prev)));
    if (notify) showSavedNotice();
  }, [showSavedNotice]);

  const playUiTap = useCallback(() => {
    audioRef.current?.playUiClick('tap');
  }, []);

  const playUiConfirm = useCallback(() => {
    audioRef.current?.playUiClick('confirm');
  }, []);

  // Initialize Three.js RugbyEngine once on mount
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const audio = new AudioEngine();
    audio.applySettings(saveState.settings);
    audioRef.current = audio;

    const home = getTeamById(teams, homeTeamId);
    const away = getTeamById(teams, awayTeamId);

    const engine = new RugbyEngine(container, home, away, saveState.settings, audio, {
      onHudUpdate: (snap) => setHud(snap),
      onTrainingEvent: (pts) => {
        setTrainingScore((s) => s + pts);
      },
      onContextLost: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enforce landscape layout & orientation lock on resize/orientation change with exact full-screen fill
  useEffect(() => {
    const updateOrientation = () => {
      const vw = window.visualViewport?.width ?? window.innerWidth;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      const portrait = vh > vw;
      setIsPortraitViewport(portrait);
      setViewportSize({ width: Math.round(vw), height: Math.round(vh) });
      requestAnimationFrame(() => {
        engineRef.current?.handleResize();
      });
    };

    const tryLockLandscape = () => {
      const orient = window.screen?.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      orient?.lock?.('landscape').catch(() => {});
    };

    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    window.visualViewport?.addEventListener('resize', updateOrientation);
    window.addEventListener('pointerdown', tryLockLandscape, { once: true });
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      window.visualViewport?.removeEventListener('resize', updateOrientation);
      window.removeEventListener('pointerdown', tryLockLandscape);
    };
  }, []);

  // Sync team selection on Title Screen preview
  useEffect(() => {
    if (screen === 'title' && engineRef.current) {
      engineRef.current.setTeams(
        getTeamById(teams, homeTeamId),
        getTeamById(teams, awayTeamId)
      );
    }
  }, [homeTeamId, awayTeamId, teams, screen]);

  // Sync settings into engine & audio
  useEffect(() => {
    engineRef.current?.applySettings(saveState.settings);
  }, [saveState.settings]);

  const startMatch = useCallback(
    (
      hId: string,
      aId: string,
      origin: typeof activeMatchOrigin
    ) => {
      const baseHome = getTeamById(teams, hId);
      let resolvedHome = baseHome;
      if (origin.type === 'career') {
        const car = saveState.career;
        resolvedHome = {
          ...baseHome,
          players: baseHome.players.map((p, idx) =>
            idx < 15 && p.positionNumber === car.positionNumber
              ? {
                  ...p,
                  name: car.playerName.trim() || p.name,
                  age: car.age,
                  overall: car.overall,
                  attributes: { ...car.attributes },
                  appearance: {
                    ...car.appearance,
                    bootColor: saveState.equippedBootColor || car.appearance.bootColor,
                  },
                }
              : p
          ),
        };
      }
      setHomeTeamId(hId);
      setAwayTeamId(aId);
      setActiveMatchOrigin(origin);
      setActiveHomeTeamOverride(origin.type === 'career' ? resolvedHome : null);
      setMatchInstanceKey((k) => k + 1);
      setIsPaused(false);
      setScreen('playing');
      engineRef.current?.setPaused(false);
      engineRef.current?.startNewMatch(
        resolvedHome,
        getTeamById(teams, aId)
      );
    },
    [teams, saveState.career, saveState.equippedBootColor]
  );

  const handleStartQuickMatch = useCallback(() => {
    startMatch(homeTeamId, awayTeamId, { type: 'quick' });
  }, [homeTeamId, awayTeamId, startMatch]);

  // Keyboard controls (continuous held movement + edge-triggered rugby actions)
  useEffect(() => {
    const syncHeldMovement = () => {
      const keys = heldKeysRef.current;
      let mx = 0;
      let my = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my -= 1;
      engineRef.current?.setJoystick(mx, my);
      engineRef.current?.setSprint(keys.has('ShiftLeft') || keys.has('ShiftRight'));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (screenRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStartQuickMatch();
        return;
      }

      if (screenRef.current !== 'playing') return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        setIsPaused((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
        return;
      }

      if (pausedRef.current) return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }

      heldKeysRef.current.add(e.code);
      syncHeldMovement();

      if (!e.repeat) {
        const eng = engineRef.current;
        if (!eng) return;
        if (e.code === 'KeyQ') eng.triggerPass('left');
        else if (e.code === 'KeyE') eng.triggerPass('right');
        else if (e.code === 'KeyJ') eng.togglePassDistanceMode();
        else if (e.code === 'KeyR') eng.triggerKick('punt');
        else if (e.code === 'KeyB') eng.triggerKick('touch');
        else if (e.code === 'KeyT') eng.triggerKick('grubber');
        else if (e.code === 'KeyG') eng.triggerKick('drop');
        else if (e.code === 'KeyH') eng.toggleKickHeightMode();
        else if (e.code === 'Space') eng.triggerAction();
        else if (e.code === 'KeyF') eng.triggerRuckOrSwitch();
        else if (e.code === 'KeyV') eng.triggerFend();
        else if (e.code === 'KeyX') eng.triggerSkill();
        else if (e.code === 'KeyC') eng.cycleCameraMode();
        else if (e.code === 'Digit1') {
          if (hudPhaseRef.current === 'LINEOUT') eng.chooseLineout(1);
          else if (hudPhaseRef.current === 'PENALTY_CHOICE') eng.choosePenaltyOption('posts');
          else eng.setSetPlay('crash_ball');
        } else if (e.code === 'Digit2') {
          if (hudPhaseRef.current === 'LINEOUT') eng.chooseLineout(2);
          else if (hudPhaseRef.current === 'PENALTY_CHOICE') eng.choosePenaltyOption('touch');
          else eng.setSetPlay('miss_loop');
        } else if (e.code === 'Digit3') {
          if (hudPhaseRef.current === 'LINEOUT') eng.chooseLineout(3);
          else if (hudPhaseRef.current === 'PENALTY_CHOICE') eng.choosePenaltyOption('tap');
          else eng.setSetPlay('wide_spin');
        } else if (e.code === 'Digit4') {
          if (hudPhaseRef.current === 'LINEOUT') eng.chooseLineout(4);
          else eng.setSetPlay('chip_chase');
        } else if (e.code === 'Digit5') {
          eng.setSetPlay('standard');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
      syncHeldMovement();
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
      syncHeldMovement();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleStartQuickMatch]);

  const recordMatchAndExit = () => {
    const stats = hud.stats;
    const isFullTime = hud.phase === 'FULLTIME';
    const won = stats.homeScore > stats.awayScore;

    if (activeMatchOrigin.type === 'training') {
      const earnedXp = Math.max(25, trainingScore);
      const earnedCr = Math.round(earnedXp * 1.5);
      updateSave((prev) => ({
        ...prev,
        credits: prev.credits + earnedCr,
        career: { ...prev.career, xp: prev.career.xp + earnedXp },
      }));
    } else if (isFullTime || stats.homeScore > 0 || stats.awayScore > 0) {
      const rewardCr = won ? 260 : 120;
      const earnedXp = won ? 85 : 45;

      updateSave((prev) => {
        const nextTournaments = { ...prev.tournaments };
        if (activeMatchOrigin.type === 'tournament') {
          const tourney = nextTournaments[activeMatchOrigin.tournamentId];
          if (tourney) {
            nextTournaments[activeMatchOrigin.tournamentId] = applyFixtureResult(
              tourney,
              activeMatchOrigin.fixtureId,
              stats.homeScore,
              stats.awayScore
            );
          }
        }

        let nextCareer = prev.career;
        if (activeMatchOrigin.type === 'career') {
          const car = prev.career;
          const opp = getTeamById(teams, awayTeamId);
          const tries = stats.homeTries;
          const tackles = stats.homeTackles;
          const nextMatches = car.matchesPlayed + 1;
          const attrA: keyof CareerProfile['attributes'] =
            tries > 0 ? 'speed' : tackles >= 5 ? 'tackling' : 'handling';
          const attrB: keyof CareerProfile['attributes'] =
            car.positionNumber <= 8 ? 'strength' : 'kicking';
          const boostA = won || tries > 0 ? 2 : 1;
          const boostB = 1;
          const nextAttrs = {
            ...car.attributes,
            [attrA]: Math.min(99, car.attributes[attrA] + boostA),
            [attrB]: Math.min(99, car.attributes[attrB] + boostB),
          };
          const nextOverall = Math.round(
            (nextAttrs.speed +
              nextAttrs.tackling +
              nextAttrs.strength +
              nextAttrs.handling +
              nextAttrs.positioning +
              nextAttrs.decisionMaking) /
              6
          );
          const formatAttr = (k: string) => k.charAt(0).toUpperCase() + k.slice(1);
          const headline =
            car.stage === 'school'
              ? `Age ${car.age} · ${
                  tries > 0
                    ? `You scored ${tries} ${tries === 1 ? 'try' : 'tries'}`
                    : `${won ? 'Big win' : 'Strong shift'}`
                } vs ${opp.shortName} (${stats.homeScore}-${stats.awayScore}) — Zimbabwe Sables scouts are watching you! (${formatAttr(attrA)} +${boostA}, ${formatAttr(attrB)} +${boostB})`
              : `Age ${car.age} · ${won ? 'Victory' : 'Battle'} vs ${opp.shortName} (${stats.homeScore}-${stats.awayScore}) with ${tries} tries & ${tackles} team tackles. (${formatAttr(attrA)} +${boostA}, ${formatAttr(attrB)} +${boostB})`;

          nextCareer = {
            ...car,
            xp: car.xp + earnedXp,
            matchesPlayed: nextMatches,
            triesScored: car.triesScored + tries,
            tacklesMade: car.tacklesMade + tackles,
            trophiesWon:
              car.stage === 'world_cup' && won ? car.trophiesWon + 1 : car.trophiesWon,
            overall: nextOverall,
            attributes: nextAttrs,
            storyFeed: [headline, ...(car.storyFeed ?? [])].slice(0, 14),
          };
        }

        return {
          ...prev,
          credits: prev.credits + rewardCr,
          tournaments: nextTournaments,
          career: nextCareer,
          lifetimeStats: {
            matchesPlayed: prev.lifetimeStats.matchesPlayed + 1,
            wins: prev.lifetimeStats.wins + (won ? 1 : 0),
            triesScored: prev.lifetimeStats.triesScored + stats.homeTries,
            conversionsMade: prev.lifetimeStats.conversionsMade + stats.homeConversions,
            penaltiesKicked: prev.lifetimeStats.penaltiesKicked + stats.homePenalties,
            dropGoalsMade: prev.lifetimeStats.dropGoalsMade + stats.homeDropGoals,
            tacklesMade: prev.lifetimeStats.tacklesMade + stats.homeTackles,
          },
        };
      }, true);
    }

    setIsPaused(false);
    setActiveHomeTeamOverride(null);
    engineRef.current?.setTitleBackdropMode(true);
    setScreen(
      activeMatchOrigin.type === 'career'
        ? 'career'
        : activeMatchOrigin.type === 'tournament'
        ? 'tournaments'
        : activeMatchOrigin.type === 'training'
        ? 'training'
        : 'title'
    );
  };

  const handleSimulateTournamentFixture = (tournamentId: string, fixtureId: string) => {
    updateSave((prev) => {
      const tourney = prev.tournaments[tournamentId];
      if (!tourney) return prev;
      const fix = tourney.fixtures.find((f) => f.id === fixtureId);
      if (!fix || fix.played) return prev;
      const hTeam = getTeamById(teams, fix.homeTeamId);
      const aTeam = getTeamById(teams, fix.awayTeamId);
      const hPts = Math.max(
        5,
        Math.round(14 + (hTeam.rating - aTeam.rating) * 0.65 + Math.random() * 20)
      );
      const aPts = Math.max(
        3,
        Math.round(12 + (aTeam.rating - hTeam.rating) * 0.65 + Math.random() * 18)
      );
      return {
        ...prev,
        tournaments: {
          ...prev.tournaments,
          [tournamentId]: applyFixtureResult(tourney, fixtureId, hPts, aPts),
        },
      };
    });
  };

  const handleSimulateRound = (tournamentId: string) => {
    updateSave((prev) => {
      let tourney = prev.tournaments[tournamentId];
      if (!tourney) return prev;
      const nextUnplayed = tourney.fixtures.find((f) => !f.played);
      if (!nextUnplayed) return prev;
      const targetRound = nextUnplayed.round;
      for (const fix of tourney.fixtures) {
        if (!fix.played && fix.round === targetRound) {
          const hTeam = getTeamById(teams, fix.homeTeamId);
          const aTeam = getTeamById(teams, fix.awayTeamId);
          const hPts = Math.max(
            5,
            Math.round(14 + (hTeam.rating - aTeam.rating) * 0.65 + Math.random() * 20)
          );
          const aPts = Math.max(
            3,
            Math.round(12 + (aTeam.rating - hTeam.rating) * 0.65 + Math.random() * 18)
          );
          tourney = applyFixtureResult(tourney, fix.id, hPts, aPts);
        }
      }
      return {
        ...prev,
        tournaments: {
          ...prev.tournaments,
          [tournamentId]: tourney,
        },
      };
    });
  };

  const handleSaveCustomSchool = (school: TeamData) => {
    playUiConfirm();
    setTeams((prev) => {
      const exists = prev.some((t) => t.id === school.id);
      return exists
        ? prev.map((t) => (t.id === school.id ? school : t))
        : [...prev, school];
    });
    updateSave((prev) => {
      const schoolsTourney = prev.tournaments.zim_schools_league;
      const hasAnyPlayed = schoolsTourney?.fixtures.some((f) => f.played);
      const nextSchools = !schoolsTourney || !hasAnyPlayed
        ? createSchoolsTournamentState(true)
        : schoolsTourney.standings.some((s) => s.teamId === school.id)
        ? schoolsTourney
        : {
            ...schoolsTourney,
            standings: [
              ...schoolsTourney.standings,
              {
                teamId: school.id,
                played: 0,
                won: 0,
                drawn: 0,
                lost: 0,
                pointsFor: 0,
                pointsAgainst: 0,
                bonusPoints: 0,
                tablePoints: 0,
              },
            ],
            fixtures: [
              ...schoolsTourney.fixtures,
              ...schoolsTourney.standings.map((s, idx) => ({
                id: `zs_custom_${idx + 1}`,
                round: `Round ${12 + Math.floor(idx / 4)}`,
                homeTeamId: idx % 2 === 0 ? school.id : s.teamId,
                awayTeamId: idx % 2 === 0 ? s.teamId : school.id,
                played: false,
                stage: 'regular' as const,
                isDerby: false,
              })),
            ],
          };
      return {
        ...prev,
        customSchool: school,
        tournaments: {
          ...prev.tournaments,
          zim_schools_league: nextSchools,
        },
      };
    }, true);
  };

  const handleResetTournament = (tournamentId: string) => {
    const fresh = createInitialTournaments(Boolean(saveState.customSchool));
    if (!fresh[tournamentId]) return;
    updateSave((prev) => ({
      ...prev,
      tournaments: { ...prev.tournaments, [tournamentId]: fresh[tournamentId] },
    }));
  };

  const handleUpdateTeamTactics = useCallback(
    (teamId: string, nextTactics: TeamTactics) => {
      const normalized = deriveTeamTactics(nextTactics);
      setTeams((prev) =>
        prev.map((t) => (t.id === teamId ? { ...t, tactics: normalized } : t))
      );
      setActiveHomeTeamOverride((prev) =>
        prev && prev.id === teamId ? { ...prev, tactics: normalized } : prev
      );
      updateSave((prev) => ({
        ...prev,
        teamTacticsOverrides: {
          ...(prev.teamTacticsOverrides ?? {}),
          [teamId]: normalized,
        },
      }));
      if (teamId === homeTeamId) {
        engineRef.current?.updateTeamTactics('home', normalized);
      } else if (teamId === awayTeamId) {
        engineRef.current?.updateTeamTactics('away', normalized);
      }
    },
    [homeTeamId, awayTeamId, updateSave]
  );

  const homeTeam = activeHomeTeamOverride ?? getTeamById(teams, homeTeamId);
  const awayTeam = getTeamById(teams, awayTeamId);
  const careerMeta = getCareerStageLabel(
    saveState.career.stage,
    saveState.career.schoolTeamId,
    teams
  );

  return (
    <div
      className={
        isPortraitViewport
          ? 'landscape-forced'
          : 'fixed inset-0 w-full h-full overflow-hidden bg-[#08100c]'
      }
      style={
        isPortraitViewport
          ? { width: viewportSize.height, height: viewportSize.width }
          : undefined
      }
    >
      {/* Isolated Three.js WebGL Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 z-0" />

      {contextLost && (
        <div className="absolute inset-0 z-50 bg-[#060d09]/95 flex items-center justify-center p-6 text-center">
          <div className="max-w-md space-y-3">
            <h2 className="font-display text-3xl font-bold text-amber-400">
              3D Graphics Context Restoring
            </h2>
            <p className="text-sm text-stone-300">
              Your match progress is safely preserved while the graphics pipeline recovers.
            </p>
          </div>
        </div>
      )}

      {screen === 'title' && (
        <TitleScreen
          teams={teams}
          homeTeamId={homeTeamId}
          awayTeamId={awayTeamId}
          settings={saveState.settings}
          credits={saveState.credits}
          careerSummary={`${careerMeta.title} · ${saveState.career.playerName}`}
          kickHeightMode={hud.kickHeightMode}
          onSelectHomeTeam={(id) => {
            playUiTap();
            setHomeTeamId(id);
          }}
          onSelectAwayTeam={(id) => {
            playUiTap();
            setAwayTeamId(id);
          }}
          onUpdateHomeTactics={(tactics) => {
            playUiTap();
            handleUpdateTeamTactics(homeTeamId, tactics);
          }}
          onUpdateMatchConditions={(timeOfDay: TimeOfDay, weather: WeatherCondition) => {
            playUiTap();
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, timeOfDay, weather },
            }));
          }}
          onUpdateHalfMinutes={(matchHalfMinutes: 1 | 2 | 3) => {
            playUiTap();
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, matchHalfMinutes },
            }));
          }}
          onToggleKickHeight={() => {
            playUiTap();
            engineRef.current?.toggleKickHeightMode();
          }}
          onStartQuickMatch={() => {
            playUiConfirm();
            handleStartQuickMatch();
          }}
          onNavigate={(nextScreen) => {
            playUiTap();
            setScreen(nextScreen);
          }}
        />
      )}

      {screen === 'playing' && (
        <MatchHUD
          key={matchInstanceKey}
          hud={hud}
          homeTeam={homeTeam}
          awayTeam={awayTeam}
          settings={saveState.settings}
          isPaused={isPaused}
          isRotatedPortrait={isPortraitViewport}
          trainingDrill={
            activeMatchOrigin.type === 'training' ? activeMatchOrigin.drill : null
          }
          trainingScore={trainingScore}
          onTogglePause={() => {
            playUiTap();
            const next = !isPaused;
            setIsPaused(next);
            engineRef.current?.setPaused(next);
          }}
          onCycleCamera={() => {
            playUiTap();
            engineRef.current?.cycleCameraMode();
          }}
          onSelectCamera={(mode) => {
            playUiTap();
            engineRef.current?.setCameraMode(mode);
          }}
          onToggleMute={() => {
            playUiTap();
            updateSave((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                audioMasterMuted: !prev.settings.audioMasterMuted,
              },
            }));
          }}
          onToggleTouchControls={() => {
            playUiTap();
            updateSave((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                touchControlsEnabled:
                  prev.settings.touchControlsEnabled === 'always' ? 'off' : 'always',
              },
            }));
          }}
          onUpdateButtonScale={(buttonScale) => {
            playUiTap();
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, buttonScale },
            }));
          }}
          onResumeSecondHalf={() => {
            playUiConfirm();
            engineRef.current?.resumeSecondHalf();
          }}
          onRestartMatch={() => {
            playUiConfirm();
            setIsPaused(false);
            setMatchInstanceKey((k) => k + 1);
            if (activeMatchOrigin.type === 'training') {
              setTrainingScore(0);
              engineRef.current?.startTrainingDrill(activeMatchOrigin.drill);
            } else {
              engineRef.current?.startNewMatch(homeTeam, awayTeam);
            }
          }}
          onExitToMenu={() => {
            playUiTap();
            recordMatchAndExit();
          }}
          onSubstitute={(onFieldId: string, bench: PlayerProfile) => {
            playUiConfirm();
            engineRef.current?.substitutePlayer('home', onFieldId, bench);
          }}
          onJoystickMove={(x, y) => engineRef.current?.setJoystick(x, y)}
          onSprint={(held) => engineRef.current?.setSprint(held)}
          onPass={(dir) => {
            playUiTap();
            engineRef.current?.triggerPass(dir);
          }}
          onSmartPass={() => {
            playUiTap();
            engineRef.current?.triggerSmartPass();
          }}
          onTogglePassDistance={() => {
            engineRef.current?.togglePassDistanceMode();
          }}
          onKick={(type) => {
            playUiConfirm();
            engineRef.current?.triggerKick(type);
          }}
          onToggleKickHeight={() => {
            engineRef.current?.toggleKickHeightMode();
          }}
          onSelectKickoffZone={(zone) => {
            engineRef.current?.setKickoffZone(zone);
          }}
          onLaunchKickoff={() => {
            engineRef.current?.launchSelectedKickoff();
          }}
          onSelectTouchTarget={(side, depth) => {
            engineRef.current?.selectTouchTarget(side, depth);
          }}
          onCancelTouchTarget={() => {
            engineRef.current?.cancelTouchTarget();
          }}
          onAction={() => {
            playUiTap();
            engineRef.current?.triggerAction();
          }}
          onRuckSwitch={() => {
            playUiTap();
            engineRef.current?.triggerRuckOrSwitch();
          }}
          onFend={() => {
            playUiTap();
            engineRef.current?.triggerFend();
          }}
          onSkill={() => {
            playUiTap();
            engineRef.current?.triggerSkill();
          }}
          onLineoutChoice={(d) => {
            playUiConfirm();
            engineRef.current?.chooseLineout(d);
          }}
          onPenaltyChoice={(c) => {
            playUiConfirm();
            engineRef.current?.choosePenaltyOption(c);
          }}
          onSelectSetPlay={(play) => {
            playUiTap();
            engineRef.current?.setSetPlay(play);
          }}
          onSelectScrumPlay={(play) => {
            playUiTap();
            engineRef.current?.setScrumPlay(play);
          }}
          onSelectLineoutCombo={(combo) => {
            playUiTap();
            engineRef.current?.setLineoutCombo(combo);
          }}
          onUpdateHomeTactics={(tactics) => {
            playUiTap();
            handleUpdateTeamTactics(homeTeam.id, tactics);
          }}
        />
      )}

      <Suspense fallback={null}>
        {screen === 'career' && (
          <CareerHub
            career={saveState.career}
            teams={teams}
            credits={saveState.credits}
            onUpdateCareer={(career: CareerProfile) =>
              updateSave((prev) => ({ ...prev, career }))
            }
            onPlayCareerMatch={(hId, aId) => startMatch(hId, aId, { type: 'career' })}
            onBack={() => setScreen('title')}
          />
        )}

        {screen === 'tournaments' && (
          <TournamentsHub
            tournaments={saveState.tournaments}
            teams={teams}
            customSchool={saveState.customSchool ?? null}
            onSaveCustomSchool={handleSaveCustomSchool}
            onPlayFixture={(tournamentId: string, fixture: TournamentFixture) =>
              startMatch(fixture.homeTeamId, fixture.awayTeamId, {
                type: 'tournament',
                tournamentId,
                fixtureId: fixture.id,
              })
            }
            onSimulateFixture={handleSimulateTournamentFixture}
            onSimulateRound={handleSimulateRound}
            onResetTournament={handleResetTournament}
            onBack={() => setScreen('title')}
          />
        )}

        {screen === 'training' && (
          <TrainingGroundScreen
            onStartDrill={(drill) => {
              setTrainingScore(0);
              setActiveHomeTeamOverride(null);
              setMatchInstanceKey((k) => k + 1);
              setActiveMatchOrigin({ type: 'training', drill });
              setIsPaused(false);
              setScreen('playing');
              engineRef.current?.startTrainingDrill(drill);
            }}
            onBack={() => setScreen('title')}
          />
        )}

        {screen === 'team_mgmt' && (
          <TeamManagementModal
            teams={teams}
            onUpdateTeam={(updated) => {
              setTeams((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
              updateSave((prev) => ({
                ...prev,
                teamTacticsOverrides: {
                  ...(prev.teamTacticsOverrides ?? {}),
                  [updated.id]: deriveTeamTactics(updated.tactics),
                },
              }));
            }}
            onBack={() => setScreen('title')}
          />
        )}

        {screen === 'shop' && (
          <ShopAndSponsorsScreen
            saveState={saveState}
            onUnlockItem={(itemId, price, colorSwatch, category) => {
              updateSave((prev) => {
                const owned = prev.unlockedItems.includes(itemId);
                if (!owned && prev.credits < price) return prev;
                return {
                  ...prev,
                  credits: owned ? prev.credits : prev.credits - price,
                  unlockedItems: owned ? prev.unlockedItems : [...prev.unlockedItems, itemId],
                  equippedKitStyle: category === 'kit' ? itemId : prev.equippedKitStyle,
                  equippedBootColor: category === 'boots' ? colorSwatch : prev.equippedBootColor,
                };
              });
            }}
            onBack={() => setScreen('title')}
          />
        )}

        {screen === 'stats' && (
          <StatisticsScreen saveState={saveState} onBack={() => setScreen('title')} />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            settings={saveState.settings}
            lastSavedAt={saveState.lastSavedAt}
            onUpdateSettings={(nextSettings: GameSettings) => {
              playUiTap();
              updateSave((prev) => ({ ...prev, settings: nextSettings }));
            }}
            onManualSave={() => {
              playUiConfirm();
              updateSave((prev) => ({ ...prev }), true);
            }}
            onResetSave={() => {
              playUiConfirm();
              const fresh = createDefaultSaveState();
              setSaveState(persistSaveState(fresh));
              showSavedNotice();
            }}
            onBack={() => {
              playUiTap();
              setScreen('title');
            }}
          />
        )}
      </Suspense>

      {savedNoticeVisible && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-5 py-2 rounded-xl bg-[#123D2A] border border-[#D6AA45] text-white font-display text-sm font-bold tracking-wider uppercase shadow-2xl">
          Game Saved
        </div>
      )}
    </div>
  );
}

function applyFixtureResult(
  tourney: SaveState['tournaments'][string],
  fixtureId: string,
  homeScore: number,
  awayScore: number
) {
  const fix = tourney.fixtures.find((f) => f.id === fixtureId);
  if (!fix || fix.played) return tourney;

  const updatedFixtures = tourney.fixtures.map((f) =>
    f.id === fixtureId ? { ...f, played: true, homeScore, awayScore } : f
  );

  const isPlayoffMatch = fix.stage === 'semi' || fix.stage === 'final';
  const updatedStandings = isPlayoffMatch
    ? tourney.standings
    : tourney.standings.map((row) => {
        if (row.teamId !== fix.homeTeamId && row.teamId !== fix.awayTeamId) return row;
        const isHome = row.teamId === fix.homeTeamId;
        const pf = isHome ? homeScore : awayScore;
        const pa = isHome ? awayScore : homeScore;
        const won = pf > pa ? 1 : 0;
        const drawn = pf === pa ? 1 : 0;
        const lost = pf < pa ? 1 : 0;
        const bp = (pf >= 24 ? 1 : 0) + (lost && pa - pf <= 7 ? 1 : 0);
        const pts = won * 4 + drawn * 2 + bp;
        return {
          ...row,
          played: row.played + 1,
          won: row.won + won,
          drawn: row.drawn + drawn,
          lost: row.lost + lost,
          pointsFor: row.pointsFor + pf,
          pointsAgainst: row.pointsAgainst + pa,
          bonusPoints: row.bonusPoints + bp,
          tablePoints: row.tablePoints + pts,
        };
      });

  const ranked = [...updatedStandings].sort(
    (a, b) =>
      b.tablePoints - a.tablePoints ||
      b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst)
  );

  let finalFixtures = updatedFixtures;
  let playoffStage = tourney.playoffStage ?? 'regular';
  let championId = tourney.championId;

  if (tourney.type === 'zim_schools') {
    const regularDone = updatedFixtures
      .filter((f) => f.stage !== 'semi' && f.stage !== 'final')
      .every((f) => f.played);
    const semis = updatedFixtures.filter((f) => f.stage === 'semi');
    const finals = updatedFixtures.filter((f) => f.stage === 'final');

    if (regularDone && semis.length === 0 && ranked.length >= 4) {
      playoffStage = 'semis';
      finalFixtures = [
        ...updatedFixtures,
        {
          id: `${tourney.id}_sf1`,
          round: 'Semi-Final 1',
          homeTeamId: ranked[0].teamId,
          awayTeamId: ranked[3].teamId,
          played: false,
          stage: 'semi',
          isDerby: isDerbyMatch(ranked[0].teamId, ranked[3].teamId).isDerby,
        },
        {
          id: `${tourney.id}_sf2`,
          round: 'Semi-Final 2',
          homeTeamId: ranked[1].teamId,
          awayTeamId: ranked[2].teamId,
          played: false,
          stage: 'semi',
          isDerby: isDerbyMatch(ranked[1].teamId, ranked[2].teamId).isDerby,
        },
      ];
    } else if (semis.length === 2 && semis.every((s) => s.played) && finals.length === 0) {
      playoffStage = 'final';
      const w1 =
        (semis[0].homeScore ?? 0) >= (semis[0].awayScore ?? 0)
          ? semis[0].homeTeamId
          : semis[0].awayTeamId;
      const w2 =
        (semis[1].homeScore ?? 0) >= (semis[1].awayScore ?? 0)
          ? semis[1].homeTeamId
          : semis[1].awayTeamId;
      finalFixtures = [
        ...updatedFixtures,
        {
          id: `${tourney.id}_final`,
          round: 'Grand Final',
          homeTeamId: w1,
          awayTeamId: w2,
          played: false,
          stage: 'final',
          isDerby: isDerbyMatch(w1, w2).isDerby,
        },
      ];
    } else if (finals.length === 1 && finals[0].played) {
      championId =
        (finals[0].homeScore ?? 0) >= (finals[0].awayScore ?? 0)
          ? finals[0].homeTeamId
          : finals[0].awayTeamId;
    }
  } else if (updatedFixtures.every((f) => f.played)) {
    championId = ranked[0]?.teamId;
  }

  return {
    ...tourney,
    fixtures: finalFixtures,
    standings: updatedStandings,
    playoffStage,
    championId,
  };
}
