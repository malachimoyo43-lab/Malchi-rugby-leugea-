import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveScreen,
  CareerProfile,
  GameSettings,
  MatchHudSnapshot,
  PlayerProfile,
  SaveState,
  TeamData,
  TimeOfDay,
  TournamentFixture,
  TrainingDrillType,
  WeatherCondition,
} from './types/rugby';
import { INITIAL_TEAMS, getTeamById } from './data/teams';
import {
  createDefaultSaveState,
  createInitialTournaments,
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
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RugbyEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);

  const [saveState, setSaveState] = useState<SaveState>(() => loadSaveState());
  const [teams, setTeams] = useState<TeamData[]>(() => INITIAL_TEAMS);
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

  // Refs for keyboard loop access without re-mounting WebGL
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;
  const hudPhaseRef = useRef(hud.phase);
  hudPhaseRef.current = hud.phase;
  const heldKeysRef = useRef<Set<string>>(new Set());

  const updateSave = useCallback((updater: (prev: SaveState) => SaveState) => {
    setSaveState((prev) => persistSaveState(updater(prev)));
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
        else if (e.code === 'KeyR') eng.triggerKick('punt');
        else if (e.code === 'KeyB') eng.triggerKick('touch');
        else if (e.code === 'KeyT') eng.triggerKick('grubber');
        else if (e.code === 'KeyG') eng.triggerKick('drop');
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

        return {
          ...prev,
          credits: prev.credits + rewardCr,
          tournaments: nextTournaments,
          career:
            activeMatchOrigin.type === 'career'
              ? {
                  ...prev.career,
                  xp: prev.career.xp + earnedXp,
                  matchesPlayed: prev.career.matchesPlayed + 1,
                  triesScored: prev.career.triesScored + stats.homeTries,
                  tacklesMade: prev.career.tacklesMade + stats.homeTackles,
                }
              : prev.career,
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
      });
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

  const handleResetTournament = (tournamentId: string) => {
    const fresh = createInitialTournaments();
    if (!fresh[tournamentId]) return;
    updateSave((prev) => ({
      ...prev,
      tournaments: { ...prev.tournaments, [tournamentId]: fresh[tournamentId] },
    }));
  };

  const homeTeam = activeHomeTeamOverride ?? getTeamById(teams, homeTeamId);
  const awayTeam = getTeamById(teams, awayTeamId);
  const careerMeta = getCareerStageLabel(saveState.career.stage);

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
          onSelectHomeTeam={setHomeTeamId}
          onSelectAwayTeam={setAwayTeamId}
          onUpdateMatchConditions={(timeOfDay: TimeOfDay, weather: WeatherCondition) =>
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, timeOfDay, weather },
            }))
          }
          onUpdateHalfMinutes={(matchHalfMinutes: 1 | 2 | 3) =>
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, matchHalfMinutes },
            }))
          }
          onStartQuickMatch={handleStartQuickMatch}
          onNavigate={setScreen}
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
            const next = !isPaused;
            setIsPaused(next);
            engineRef.current?.setPaused(next);
          }}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onToggleMute={() =>
            updateSave((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                audioMasterMuted: !prev.settings.audioMasterMuted,
              },
            }))
          }
          onToggleTouchControls={() =>
            updateSave((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                touchControlsEnabled:
                  prev.settings.touchControlsEnabled === 'always' ? 'off' : 'always',
              },
            }))
          }
          onUpdateButtonScale={(buttonScale) =>
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, buttonScale },
            }))
          }
          onResumeSecondHalf={() => engineRef.current?.resumeSecondHalf()}
          onRestartMatch={() => {
            setIsPaused(false);
            setMatchInstanceKey((k) => k + 1);
            if (activeMatchOrigin.type === 'training') {
              setTrainingScore(0);
              engineRef.current?.startTrainingDrill(activeMatchOrigin.drill);
            } else {
              engineRef.current?.startNewMatch(homeTeam, awayTeam);
            }
          }}
          onExitToMenu={recordMatchAndExit}
          onSubstitute={(onFieldId: string, bench: PlayerProfile) => {
            engineRef.current?.substitutePlayer('home', onFieldId, bench);
          }}
          onJoystickMove={(x, y) => engineRef.current?.setJoystick(x, y)}
          onSprint={(held) => engineRef.current?.setSprint(held)}
          onPass={(dir) => engineRef.current?.triggerPass(dir)}
          onSmartPass={() => engineRef.current?.triggerSmartPass()}
          onKick={(type) => engineRef.current?.triggerKick(type)}
          onAction={() => engineRef.current?.triggerAction()}
          onRuckSwitch={() => engineRef.current?.triggerRuckOrSwitch()}
          onFend={() => engineRef.current?.triggerFend()}
          onSkill={() => engineRef.current?.triggerSkill()}
          onLineoutChoice={(d) => engineRef.current?.chooseLineout(d)}
          onPenaltyChoice={(c) => engineRef.current?.choosePenaltyOption(c)}
          onSelectSetPlay={(play) => engineRef.current?.setSetPlay(play)}
        />
      )}

      <Suspense fallback={null}>
        {screen === 'career' && (
          <CareerHub
            career={saveState.career}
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
            onPlayFixture={(tournamentId: string, fixture: TournamentFixture) =>
              startMatch(fixture.homeTeamId, fixture.awayTeamId, {
                type: 'tournament',
                tournamentId,
                fixtureId: fixture.id,
              })
            }
            onSimulateFixture={handleSimulateTournamentFixture}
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
            onUpdateTeam={(updated) =>
              setTeams((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
            }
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
            onUpdateSettings={(nextSettings: GameSettings) =>
              updateSave((prev) => ({ ...prev, settings: nextSettings }))
            }
            onManualSave={() => updateSave((prev) => ({ ...prev }))}
            onResetSave={() => {
              const fresh = createDefaultSaveState();
              setSaveState(persistSaveState(fresh));
            }}
            onBack={() => setScreen('title')}
          />
        )}
      </Suspense>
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

  const updatedStandings = tourney.standings.map((row) => {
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

  const allDone = updatedFixtures.every((f) => f.played);
  let championId = tourney.championId;
  if (allDone) {
    const top = [...updatedStandings].sort(
      (a, b) => b.tablePoints - a.tablePoints || b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst)
    )[0];
    championId = top?.teamId;
  }

  return {
    ...tourney,
    fixtures: updatedFixtures,
    standings: updatedStandings,
    championId,
  };
}
