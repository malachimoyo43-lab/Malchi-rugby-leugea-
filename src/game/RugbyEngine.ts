import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraMode,
  GameSettings,
  MatchHudSnapshot,
  MatchPhase,
  MatchStats,
  PlayerProfile,
  SetPlayId,
  TeamData,
  TeamKit,
  TrainingDrillType,
} from '../types/rugby';
import { AudioEngine } from './AudioEngine';
import {
  animatePlayerPose,
  ArticulatedPlayerRig,
  buildArticulatedPlayer,
  PlayerAnimPose,
} from './PlayerMesh';
import { buildRugbyStadium, StadiumResources } from './StadiumBuilder';
import { createRugbyBallTexture } from './Textures';

export interface SimPlayer {
  id: string;
  teamSide: 'home' | 'away';
  profile: PlayerProfile;
  rig: ArticulatedPlayerRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  facing: number;
  turnLean: number;
  pose: PlayerAnimPose;
  animPhase: number;
  stamina: number;
  actionTimer: number;
  actionDuration: number;
  yellowCardTimer: number;
  redCarded: boolean;
  isOnField: boolean;
  homeFormationOffset: THREE.Vector2;
}

export interface InputState {
  moveX: number; // -1..+1 screen-relative
  moveY: number; // -1..+1 screen-relative (positive = up on screen)
  sprintHeld: boolean;
  justPassLeft: boolean;
  justPassRight: boolean;
  justKickPunt: boolean;
  justKickGrubber: boolean;
  justKickTouch: boolean;
  justDropGoal: boolean;
  justAction: boolean; // Tackle / Sidestep / Try Dive / Scrum Push / Kick Meter Step
  justRuckContest: boolean; // F / Ruck / Switch
  justFend: boolean; // Big Hand-off
  justSkill: boolean; // Dummy / Spin Skill
  lineoutChoice: 1 | 2 | 3 | 4 | null;
  penaltyChoice: 'posts' | 'touch' | 'tap' | null;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _crowdMat = new THREE.Matrix4();
const _crowdPos = new THREE.Vector3();

function dampAngle(current: number, target: number, lambda: number, dt: number): { angle: number; delta: number } {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const factor = 1 - Math.exp(-lambda * dt);
  return { angle: current + diff * factor, delta: diff };
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function hexColorDistance(hexA: string, hexB: string): number {
  const a = new THREE.Color(hexA);
  const b = new THREE.Color(hexB);
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function pickNonClashingAwayKit(homeKit: TeamKit, awayTeam: TeamData): TeamKit {
  const homeDist = hexColorDistance(homeKit.primary, awayTeam.homeKit.primary);
  const awayDist = hexColorDistance(homeKit.primary, awayTeam.awayKit.primary);
  // Prefer away kit unless away kit clashes closely (e.g. white vs white) and awayTeam's home kit contrasts strongly
  if (awayDist < 0.38 && homeDist > awayDist + 0.15) {
    return awayTeam.homeKit;
  }
  return awayTeam.awayKit;
}

function createInitialStats(): MatchStats {
  return {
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
  };
}

export class RugbyEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private audio: AudioEngine;
  private stadium: StadiumResources | null = null;

  private homeTeam: TeamData;
  private awayTeam: TeamData;
  private awayActiveKit: TeamKit;
  private settings: GameSettings;

  private players: SimPlayer[] = [];
  private refereeRig: ArticulatedPlayerRig | null = null;
  private refereePos = new THREE.Vector3(6, 0, 4);
  private touchJudgeLeft: ArticulatedPlayerRig | null = null;
  private touchJudgeRight: ArticulatedPlayerRig | null = null;
  private touchJudgePosL = new THREE.Vector3(-36.2, 0, 0);
  private touchJudgePosR = new THREE.Vector3(36.2, 0, 0);
  private ballMesh: THREE.Mesh;
  private ballTexture: THREE.CanvasTexture;
  private ballShadow: THREE.Mesh;
  private offsideLineMesh: THREE.Mesh;

  private ballPos = new THREE.Vector3(0, 0.35, 0);
  private ballVel = new THREE.Vector3();
  private ballSpin = 0;
  private ballOwner: SimPlayer | null = null;
  private lastTouchedTeam: 'home' | 'away' = 'home';
  private passGraceTimer = 0;
  private tackleGraceTimer = 0;
  private passSourceTeam: 'home' | 'away' | null = null;
  private passSourcePlayer: SimPlayer | null = null;
  private passSourceZ = 0;
  private isPassInFlight = false;
  private isKickInFlight = false;
  private kickIsGoalAttempt = false;
  private kickGoalType: 'conversion' | 'penalty' | 'drop' = 'conversion';
  private kickShooterTeam: 'home' | 'away' = 'home';

  private controlledPlayer: SimPlayer | null = null;
  private phase: MatchPhase = 'PRE_MATCH';
  private isTitleBackdrop = true;
  private isPaused = false;
  private trainingDrill: TrainingDrillType | null = null;

  private half: 1 | 2 = 1;
  private clockSeconds = 0;
  private phaseCount = 1;
  private possessionSide: 'home' | 'away' | 'none' = 'home';
  private phaseTimer = 0;
  private hitstopTimer = 0;
  private cameraShake = 0;

  // Set piece states
  private ruckOrigin = new THREE.Vector3();
  private ruckControl = 0; // -1 away .. +1 home
  private ruckWinner: 'home' | 'away' = 'home';
  private ruckPenaltyChecked = false;
  private maulTimer = 0;

  private scrumOrigin = new THREE.Vector3();
  private scrumFeedTeam: 'home' | 'away' = 'home';
  private scrumStage: 'crouch' | 'bind' | 'set' | 'push' | 'out' = 'crouch';
  private scrumStageTimer = 0;
  private scrumPushBalance = 0;

  private lineoutTeam: 'home' | 'away' = 'home';
  private lineoutMarkZ = 0;
  private lineoutSideX = 35;
  private lineoutStageTimer = 0;
  private lineoutTotalTimer = 2.0;
  private lineoutTargetDepth: 1 | 2 | 3 | 4 = 2;

  private penaltyTeam: 'home' | 'away' = 'home';
  private penaltyReason = '';
  private penaltyOrigin = new THREE.Vector3();

  private conversionTeam: 'home' | 'away' = 'home';
  private tryScorer: SimPlayer | null = null;
  private kickTeePos = new THREE.Vector3(0, 0.16, -24);
  private kickAimAngle = 0;
  private kickAimDir = 1;
  private kickPower = 0.5;
  private kickPowerDir = 1;
  private kickStep: 'aim' | 'power' | 'flight' = 'aim';
  private windSpeed = 2.5;
  private windDirDeg = 40;

  private advantageTeam: 'home' | 'away' | 'none' = 'none';
  private advantageReason = '';
  private advantageTimer = 0;
  private advantageOrigin = new THREE.Vector3();

  private commentaryText = 'Welcome to Harare National Sports Stadium for Zimbabwe vs South Africa.';
  private refereeCall = 'Match Officials Ready';
  private bannerEvent: MatchHudSnapshot['bannerEvent'] = null;
  private bannerTimer = 0;
  private crowdExcitement = 0;
  private confettiTimer = 0;

  private stats: MatchStats = createInitialStats();
  private activeSetPlay: SetPlayId = 'standard';
  private setPlayTimer = 0;
  private cameraMode: CameraMode = 'broadcast';
  private camPosCurrent = new THREE.Vector3(23, 12, 2.5);
  private camTargetCurrent = new THREE.Vector3(0, 1, 0);
  private currentFov = 42;
  private dynamicResScale = 1.0;
  private dynamicResCheckTimer = 0;
  private resizeObserver: ResizeObserver | null = null;

  private input: InputState = {
    moveX: 0,
    moveY: 0,
    sprintHeld: false,
    justPassLeft: false,
    justPassRight: false,
    justKickPunt: false,
    justKickGrubber: false,
    justKickTouch: false,
    justDropGoal: false,
    justAction: false,
    justRuckContest: false,
    justFend: false,
    justSkill: false,
    lineoutChoice: null,
    penaltyChoice: null,
  };

  private frameId = 0;
  private lastTime = performance.now();
  private fpsSamples: number[] = [];
  private currentFps = 60;
  private totalElapsed = 0;
  private hudEmitTimer = 0;
  private disposed = false;

  private onHudUpdate: (snapshot: MatchHudSnapshot) => void;
  private onTrainingEvent?: (points: number, label: string) => void;
  private onContextLost?: (lost: boolean) => void;

  constructor(
    container: HTMLElement,
    homeTeam: TeamData,
    awayTeam: TeamData,
    settings: GameSettings,
    audio: AudioEngine,
    callbacks: {
      onHudUpdate: (snapshot: MatchHudSnapshot) => void;
      onTrainingEvent?: (points: number, label: string) => void;
      onContextLost?: (lost: boolean) => void;
    }
  ) {
    this.container = container;
    this.homeTeam = homeTeam;
    this.awayTeam = awayTeam;
    this.awayActiveKit = pickNonClashingAwayKit(homeTeam.homeKit, awayTeam);
    this.settings = { ...settings };
    this.audio = audio;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onTrainingEvent = callbacks.onTrainingEvent;
    this.onContextLost = callbacks.onContextLost;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && settings.antiAliasing,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyResolutionAndQuality();

    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.onContextLost?.(true);
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.onContextLost?.(false);
    });

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 450);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camTargetCurrent);

    // Rugby ball (authentic Size 5 prolate spheroid with 4-panel leather & lace texture)
    const ballGeo = new THREE.SphereGeometry(0.145, 18, 14);
    ballGeo.scale(0.86, 0.86, 1.44);
    this.ballTexture = createRugbyBallTexture(this.renderer.capabilities.getMaxAnisotropy());
    const ballMat = new THREE.MeshStandardMaterial({
      map: this.ballTexture,
      roughness: 0.45,
      metalness: 0.04,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    const ballShadowGeo = new THREE.CircleGeometry(0.22, 12);
    const ballShadowMat = new THREE.MeshBasicMaterial({
      color: 0x050a07,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.ballShadow = new THREE.Mesh(ballShadowGeo, ballShadowMat);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.02;
    this.scene.add(this.ballShadow);

    // Offside indicator line (subtle translucent laser across pitch during rucks)
    const offGeo = new THREE.PlaneGeometry(70, 0.25);
    const offMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.offsideLineMesh = new THREE.Mesh(offGeo, offMat);
    this.offsideLineMesh.rotation.x = -Math.PI / 2;
    this.offsideLineMesh.position.y = 0.025;
    this.offsideLineMesh.visible = false;
    this.scene.add(this.offsideLineMesh);

    this.rebuildWorld();
    this.startKickoff('home');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    this.startLoop();
  }

  public handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.applyResolutionAndQuality();
  };

  public applySettings(settings: GameSettings): void {
    const needsRebuild =
      settings.weather !== this.settings.weather ||
      settings.timeOfDay !== this.settings.timeOfDay ||
      settings.crowdQuality !== this.settings.crowdQuality ||
      settings.quality !== this.settings.quality ||
      settings.shadows !== this.settings.shadows;
    this.settings = { ...settings };
    this.applyResolutionAndQuality();
    this.audio.applySettings(settings);
    if (needsRebuild) {
      this.rebuildStadiumOnly();
    }
  }

  private applyResolutionAndQuality(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const maxDpr = this.settings.resolution === '1440p' ? 2.0 : 1.4;
    const scale = this.settings.dynamicResolution ? this.dynamicResScale : 1.0;
    const dpr = this.isSoftwareGl
      ? 1
      : Math.max(0.85, Math.min(window.devicePixelRatio || 1, maxDpr) * scale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && this.settings.shadows && this.settings.quality !== 'low';
  }

  private rebuildStadiumOnly(): void {
    this.stadium?.dispose();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.stadium = buildRugbyStadium(this.scene, this.homeTeam, this.awayTeam, {
      maxAnisotropy: maxAniso,
      crowdQuality: this.settings.crowdQuality,
      quality: this.settings.quality,
      timeOfDay: this.settings.timeOfDay,
      weather: this.settings.weather,
      shadows: !this.isSoftwareGl && this.settings.shadows,
    });
  }

  private clearPlayers(): void {
    for (const p of this.players) {
      this.scene.remove(p.rig.root);
      p.rig.disposables.forEach((d) => d.dispose());
    }
    this.players = [];
    if (this.refereeRig) {
      this.scene.remove(this.refereeRig.root);
      this.refereeRig.disposables.forEach((d) => d.dispose());
      this.refereeRig = null;
    }
    if (this.touchJudgeLeft) {
      this.scene.remove(this.touchJudgeLeft.root);
      this.touchJudgeLeft.disposables.forEach((d) => d.dispose());
      this.touchJudgeLeft = null;
    }
    if (this.touchJudgeRight) {
      this.scene.remove(this.touchJudgeRight.root);
      this.touchJudgeRight.disposables.forEach((d) => d.dispose());
      this.touchJudgeRight = null;
    }
  }

  public setTeams(homeTeam: TeamData, awayTeam: TeamData): void {
    this.homeTeam = homeTeam;
    this.awayTeam = awayTeam;
    this.rebuildWorld();
    if (this.isTitleBackdrop) {
      this.startKickoff('home');
    }
  }

  private rebuildWorld(): void {
    this.awayActiveKit = pickNonClashingAwayKit(this.homeTeam.homeKit, this.awayTeam);
    this.rebuildStadiumOnly();
    this.clearPlayers();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const spawnTeam = (team: TeamData, side: 'home' | 'away') => {
      const kit = side === 'home' ? team.homeKit : this.awayActiveKit;
      for (let i = 0; i < 15; i++) {
        const prof = team.players[i];
        const rig = buildArticulatedPlayer(prof, kit, maxAniso, false);
        this.scene.add(rig.root);
        const offset = this.getFormationOffset(prof.positionNumber);
        const sim: SimPlayer = {
          id: `${side}_${prof.id}`,
          teamSide: side,
          profile: prof,
          rig,
          pos: new THREE.Vector3(offset.x, 0, side === 'home' ? 10 + offset.y : -10 - offset.y),
          vel: new THREE.Vector3(),
          facing: side === 'home' ? Math.PI : 0,
          turnLean: 0,
          pose: 'idle',
          animPhase: Math.random() * Math.PI * 2,
          stamina: 100,
          actionTimer: 0,
          actionDuration: 0.4,
          yellowCardTimer: 0,
          redCarded: false,
          isOnField: true,
          homeFormationOffset: offset,
        };
        rig.root.position.copy(sim.pos);
        this.players.push(sim);
      }
    };

    spawnTeam(this.homeTeam, 'home');
    spawnTeam(this.awayTeam, 'away');

    // Referee & Two Touch Judges (Assistant Referees with Touch Flags)
    this.refereeRig = buildArticulatedPlayer(
      this.homeTeam.players[9],
      this.homeTeam.homeKit,
      maxAniso,
      true
    );
    this.scene.add(this.refereeRig.root);

    const buildTouchJudge = (sideX: number) => {
      const tj = buildArticulatedPlayer(this.homeTeam.players[10], this.homeTeam.homeKit, maxAniso, true);
      const poleGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.75, 6);
      const flagGeo = new THREE.PlaneGeometry(0.32, 0.24);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      const flagMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(0, -0.35, 0.25);
      pole.rotation.x = Math.PI * 0.35;
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(0, -0.24, 0.56);
      tj.rightArm.add(pole, flag);
      tj.disposables.push(poleGeo, flagGeo, poleMat, flagMat);
      tj.root.position.set(sideX, 0, 0);
      this.scene.add(tj.root);
      return tj;
    };
    this.touchJudgeLeft = buildTouchJudge(-36.2);
    this.touchJudgeRight = buildTouchJudge(36.2);

    this.resetKickoffPositions('home');
  }

  private getFormationOffset(posNum: number): THREE.Vector2 {
    switch (posNum) {
      case 1: return new THREE.Vector2(-7.5, 2.2);   // Loosehead Prop - tight pod left
      case 2: return new THREE.Vector2(0, 2.0);      // Hooker - tight pod center
      case 3: return new THREE.Vector2(7.5, 2.2);    // Tighthead Prop - tight pod right
      case 4: return new THREE.Vector2(-4.2, 4.2);   // Lock - second pod left
      case 5: return new THREE.Vector2(4.2, 4.2);    // Lock - second pod right
      case 6: return new THREE.Vector2(-14.0, 5.5);  // Blindside Flanker
      case 7: return new THREE.Vector2(14.0, 5.5);   // Openside Flanker (breakdown hunter)
      case 8: return new THREE.Vector2(0, 7.5);      // Number 8 - carrier pod
      case 9: return new THREE.Vector2(0, 3.2);      // Scrum-half - immediately behind ball/ruck
      case 10: return new THREE.Vector2(7.0, 6.2);   // Fly-half - first receiver
      case 11: return new THREE.Vector2(-28.0, 9.5); // Left Wing - touchline width
      case 12: return new THREE.Vector2(13.5, 7.8);  // Inside Centre
      case 13: return new THREE.Vector2(20.5, 9.5);  // Outside Centre
      case 14: return new THREE.Vector2(28.0, 9.5);  // Right Wing - touchline width
      case 15: return new THREE.Vector2(0, 18.0);    // Fullback - deep sweeper / counter
      default: return new THREE.Vector2(0, 8.0);
    }
  }

  public startNewMatch(homeTeam: TeamData, awayTeam: TeamData): void {
    this.homeTeam = homeTeam;
    this.awayTeam = awayTeam;
    this.trainingDrill = null;
    this.isTitleBackdrop = false;
    this.isPaused = false;
    this.stats = createInitialStats();
    this.half = 1;
    this.clockSeconds = 0;
    this.phaseCount = 1;
    this.windSpeed = 1.5 + Math.random() * 4.5;
    this.windDirDeg = Math.round(Math.random() * 360);
    this.rebuildWorld();
    this.audio.startStadiumAmbience();
    this.audio.playWhistle('long');
    this.audio.playCrowdCheer('roar');
    this.triggerBanner(`${homeTeam.shortName} vs ${awayTeam.shortName}`, '1st Half Kickoff · 15-a-side Rugby Union', 'neutral');
    this.commentaryText = `Whistle blows! ${homeTeam.shortName} kick off against ${awayTeam.shortName} in front of a roaring crowd.`;
    this.startKickoff('home');
    this.emitHud();
  }

  public startTrainingDrill(drill: TrainingDrillType): void {
    this.trainingDrill = drill;
    this.isTitleBackdrop = false;
    this.isPaused = false;
    this.stats = createInitialStats();
    this.half = 1;
    this.clockSeconds = 0;
    this.audio.startStadiumAmbience();

    if (drill === 'goal_kicking') {
      this.setupConversion('home', new THREE.Vector3((Math.random() - 0.5) * 26, 0, -50));
      this.kickTeePos.set((Math.random() - 0.5) * 22, 0.16, -24);
      this.commentaryText = 'Training Ground: Goal Kicking — Align angle and power through the posts!';
    } else if (drill === 'scrum') {
      this.setupScrum('home', new THREE.Vector3(0, 0, 0), 'Scrum Practice');
      this.commentaryText = 'Training Ground: Scrum Engagement — Wait for SET then push!';
    } else if (drill === 'lineout') {
      this.setupLineout('home', 0, 35);
      this.commentaryText = 'Training Ground: Lineout — Choose Short, Middle, or Long throw!';
    } else if (drill === 'ruck') {
      this.resetKickoffPositions('home');
      const carrier = this.getTeamPlayers('home').find((p) => p.profile.positionNumber === 8)!;
      carrier.pos.set(0, 0, -5);
      this.ballPos.set(0, 0.25, -5);
      this.setupRuck(carrier);
      this.commentaryText = 'Training Ground: Ruck Breakdown — Press F / Ruck to secure clean ball!';
    } else {
      this.startKickoff('home');
      this.commentaryText =
        drill === 'tackling'
          ? 'Training Ground: Defensive Tackling — Close space and press Space to tackle!'
          : 'Training Ground: Attacking & Passing — Move forward and press Q/E to spread the ball wide!';
    }
    this.emitHud();
  }

  public setTitleBackdropMode(enabled: boolean): void {
    this.isTitleBackdrop = enabled;
    if (enabled) {
      this.isPaused = false;
      this.trainingDrill = null;
      this.startKickoff('home');
    }
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.emitHud();
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['broadcast', 'follow', 'tactical', 'closeup'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.setCameraMode(next);
  }

  public substitutePlayer(teamSide: 'home' | 'away', onFieldId: string, benchProfile: PlayerProfile): boolean {
    const target = this.players.find((p) => p.teamSide === teamSide && p.profile.id === onFieldId);
    if (!target) return false;
    const team = teamSide === 'home' ? this.homeTeam : this.awayTeam;
    const kit = teamSide === 'home' ? team.homeKit : this.awayActiveKit;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const tacticalProfile: PlayerProfile = {
      ...benchProfile,
      positionNumber: target.profile.positionNumber,
      positionName: target.profile.positionName,
      group: target.profile.group,
    };

    const posClone = target.pos.clone();
    this.scene.remove(target.rig.root);
    target.rig.disposables.forEach((d) => d.dispose());

    const newRig = buildArticulatedPlayer(tacticalProfile, kit, maxAniso, false);
    newRig.root.position.copy(posClone);
    newRig.root.rotation.y = target.facing;
    this.scene.add(newRig.root);

    target.profile = tacticalProfile;
    target.rig = newRig;
    target.stamina = 100;
    this.commentaryText = `Tactical Substitution: ${tacticalProfile.name} (#${tacticalProfile.positionNumber}) enters for ${team.shortName}.`;
    this.emitHud();
    return true;
  }

  public setJoystick(x: number, y: number): void {
    this.input.moveX = THREE.MathUtils.clamp(x, -1, 1);
    this.input.moveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setSprint(held: boolean): void {
    this.input.sprintHeld = held;
  }

  public triggerPass(dir: 'left' | 'right'): void {
    if (dir === 'left') this.input.justPassLeft = true;
    else this.input.justPassRight = true;
  }

  public triggerSmartPass(): void {
    const cp = this.ballOwner?.teamSide === 'home' ? this.ballOwner : this.controlledPlayer;
    if (!cp) {
      this.input.justPassRight = true;
      return;
    }
    const move = this.getScreenRelativeWorldMove();
    if (Math.abs(move.x) > 0.25) {
      if (move.x < 0) this.input.justPassLeft = true;
      else this.input.justPassRight = true;
      return;
    }
    const leftTarget = this.findPassTarget(cp, 'left');
    const rightTarget = this.findPassTarget(cp, 'right');
    if (leftTarget && !rightTarget) {
      this.input.justPassLeft = true;
    } else if (rightTarget && !leftTarget) {
      this.input.justPassRight = true;
    } else if (leftTarget && rightTarget) {
      // Prefer throwing inside/open field away from nearest touchline
      if (cp.pos.x > 6) this.input.justPassLeft = true;
      else if (cp.pos.x < -6) this.input.justPassRight = true;
      else if (leftTarget.pos.distanceToSquared(cp.pos) <= rightTarget.pos.distanceToSquared(cp.pos)) {
        this.input.justPassLeft = true;
      } else {
        this.input.justPassRight = true;
      }
    } else {
      if (cp.pos.x > 0) this.input.justPassLeft = true;
      else this.input.justPassRight = true;
    }
  }

  public triggerKick(type: 'punt' | 'grubber' | 'drop' | 'touch'): void {
    if (type === 'punt') this.input.justKickPunt = true;
    else if (type === 'grubber') this.input.justKickGrubber = true;
    else if (type === 'touch') this.input.justKickTouch = true;
    else this.input.justDropGoal = true;
  }

  public triggerAction(): void {
    this.input.justAction = true;
  }

  public triggerRuckOrSwitch(): void {
    this.input.justRuckContest = true;
  }

  public triggerFend(): void {
    this.input.justFend = true;
  }

  public triggerSkill(): void {
    this.input.justSkill = true;
  }

  public chooseLineout(depth: 1 | 2 | 3 | 4): void {
    this.input.lineoutChoice = depth;
  }

  public choosePenaltyOption(choice: 'posts' | 'touch' | 'tap'): void {
    this.input.penaltyChoice = choice;
  }

  public setSetPlay(play: SetPlayId): void {
    this.activeSetPlay = play;
    this.setPlayTimer = play === 'standard' ? 0 : 6.0;
    const labels: Record<SetPlayId, string> = {
      standard: 'Standard Pod Structure',
      crash_ball: 'Crash Ball (Pod Hard Line)',
      miss_loop: 'Miss-10 Loop Switch',
      wide_spin: 'Wide Backline Spin',
      chip_chase: 'Chip & Chase',
    };
    this.commentaryText = `Tactical Call: ${labels[play]}!`;
    this.emitHud();
  }

  private triggerBanner(
    title: string,
    subtitle: string,
    teamSide: 'home' | 'away' | 'neutral'
  ): void {
    this.bannerEvent = { title, subtitle, teamSide };
    this.bannerTimer = 3.2;
  }

  private getTeamPlayers(side: 'home' | 'away'): SimPlayer[] {
    return this.players.filter((p) => p.teamSide === side && p.isOnField && !p.redCarded && p.yellowCardTimer <= 0);
  }

  private resetKickoffPositions(kickingSide: 'home' | 'away'): void {
    const kickBackSign = kickingSide === 'home' ? 1 : -1; // Behind halfway line for kicking side
    const recvSign = -kickBackSign; // Across halfway line for receiving side

    for (const p of this.players) {
      p.vel.set(0, 0, 0);
      p.pose = 'idle';
      p.actionTimer = 0;
      const num = p.profile.positionNumber;

      if (p.teamSide === kickingSide) {
        // Every kicking-team player is strictly ONSIDE behind halfway (z = 0)!
        if (num === 10) {
          // Kicker starts 3.6m behind the tee for realistic run-up
          p.pos.set(0, 0, kickBackSign * 3.6);
        } else if (num === 15) {
          p.pos.set(0, 0, kickBackSign * 13.5);
        } else if (num === 9) {
          p.pos.set(-4.5, 0, kickBackSign * 3.0);
        } else if (num <= 8) {
          // Forward chase line right behind halfway
          const forwardSlots = [-18, -12, -6, -1.5, 4.5, 10, 15, 20];
          const fx = forwardSlots[num - 1] ?? 0;
          p.pos.set(fx, 0, kickBackSign * (1.1 + (num % 2) * 0.45));
        } else {
          // Wings & Centres spaced across chasing line
          const backPos: Record<number, [number, number]> = {
            11: [-27, 1.3],
            12: [-8, 2.4],
            13: [8, 2.4],
            14: [27, 1.3],
          };
          const [bx, bz] = backPos[num] ?? [0, 3.0];
          p.pos.set(bx, 0, kickBackSign * bz);
        }
        p.facing = kickingSide === 'home' ? Math.PI : 0;
      } else {
        // Receiving team positioned legally 10m+ behind halfway in catching pods + back three!
        const recvLayout: Record<number, [number, number]> = {
          1: [-2.5, 12.2],
          2: [0, 13.5],
          3: [2.5, 12.2],
          4: [-11.5, 14.5],
          5: [11.5, 14.5],
          6: [-16.0, 16.5],
          7: [16.0, 16.5],
          8: [0, 17.5],
          9: [-3.5, 21.5],
          10: [5.5, 23.0],
          12: [-12.0, 24.5],
          13: [13.5, 24.5],
          11: [-25.0, 32.0],
          14: [25.0, 32.0],
          15: [0, 38.0],
        };
        const [rx, rz] = recvLayout[num] ?? [0, 22];
        p.pos.set(kickingSide === 'home' ? rx : -rx, 0, recvSign * rz);
        p.facing = kickingSide === 'home' ? 0 : Math.PI;
      }

      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.facing;
      animatePlayerPose(p.rig, p.pose, p.animPhase, false, 0);
    }
  }

  private startKickoff(kickingSide: 'home' | 'away'): void {
    this.phase = 'KICKOFF';
    this.phaseTimer = 0.85;
    this.ballOwner = null;
    this.isPassInFlight = false;
    this.isKickInFlight = false;
    this.kickIsGoalAttempt = false;
    this.tackleGraceTimer = 0.65;
    this.possessionSide = kickingSide;
    this.activeSetPlay = 'standard';
    this.setPlayTimer = 0;
    this.resetKickoffPositions(kickingSide);
    this.ballPos.set(0, 0.24, 0);
    this.ballVel.set(0, 0, 0);
    this.controlledPlayer =
      this.getTeamPlayers('home').find((p) => p.profile.positionNumber === 8) ??
      this.getTeamPlayers('home')[0];
    this.emitHud();
  }

  private updateKickoff(dt: number): void {
    this.phaseTimer -= dt;
    const kickingSide: 'home' | 'away' = this.possessionSide === 'away' ? 'away' : 'home';
    const kickBackSign = kickingSide === 'home' ? 1 : -1;
    const kicker =
      this.getTeamPlayers(kickingSide).find((p) => p.profile.positionNumber === 10) ??
      this.getTeamPlayers(kickingSide)[0];

    const progress = THREE.MathUtils.clamp(1 - this.phaseTimer / 0.85, 0, 1);

    for (const p of this.players) {
      if (!p.isOnField || p.redCarded || p.yellowCardTimer > 0) continue;
      if (p === kicker) {
        const targetZ = THREE.MathUtils.lerp(kickBackSign * 3.6, kickBackSign * 0.45, Math.min(1, progress / 0.82));
        p.pos.set(0, 0, targetZ);
        p.facing = kickingSide === 'home' ? Math.PI : 0;
        p.pose = this.phaseTimer <= 0.18 ? 'kick' : 'run';
        p.animPhase += dt * 11;
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.facing;
        animatePlayerPose(p.rig, p.pose, p.animPhase, false, 0.8);
      } else {
        p.pose = 'idle';
        p.animPhase += dt * 2.5;
        animatePlayerPose(p.rig, 'idle', p.animPhase, false, 0);
      }
    }

    if (this.phaseTimer <= 0) {
      this.launchKickoffBall(kickingSide);
    }
  }

  private launchKickoffBall(kickingSide: 'home' | 'away'): void {
    this.phase = 'OPEN_PLAY';
    this.phaseCount = 1;
    this.isKickInFlight = true;
    this.kickIsGoalAttempt = false;
    this.passGraceTimer = 0.45;
    const kicker =
      this.getTeamPlayers(kickingSide).find((p) => p.profile.positionNumber === 10) ?? null;
    this.passSourcePlayer = kicker;
    this.passSourceTeam = kickingSide;
    const attackDir = kickingSide === 'home' ? -1 : 1;
    // Deep hang-time kickoff dropping cleanly around the 10m-22m receiving pods
    this.ballPos.set(0, 0.48, 0);
    this.ballVel.set((Math.random() - 0.5) * 6.5, 13.4, attackDir * 16.5);
    this.lastTouchedTeam = kickingSide;
    this.audio.playKick(0.95);
    this.audio.playWhistle('short');
    if (kickingSide === 'home') this.stats.homeKicks++;
    else this.stats.awayKicks++;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      if (!this.isSoftwareGl && this.settings.targetFps === 30 && rawDt < 0.031) {
        this.frameId = requestAnimationFrame(tick);
        return;
      }
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05) * 1.22;

      if (rawDt > 0) {
        const instFps = 1 / rawDt;
        this.fpsSamples.push(instFps);
        if (this.fpsSamples.length > 24) this.fpsSamples.shift();
        this.currentFps = Math.round(
          this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length
        );
      }

      // Android / mobile dynamic resolution auto-scaling for stable 60 FPS
      if (!this.isSoftwareGl && this.settings.dynamicResolution) {
        this.dynamicResCheckTimer += rawDt;
        if (this.dynamicResCheckTimer >= 2.2 && this.fpsSamples.length >= 16) {
          this.dynamicResCheckTimer = 0;
          const targetFloor = this.settings.targetFps === 60 ? 50 : 25;
          if (this.currentFps < targetFloor && this.dynamicResScale > 0.72) {
            this.dynamicResScale = Math.max(0.72, this.dynamicResScale - 0.12);
            this.applyResolutionAndQuality();
          } else if (this.currentFps >= targetFloor + 7 && this.dynamicResScale < 1.0) {
            this.dynamicResScale = Math.min(1.0, this.dynamicResScale + 0.08);
            this.applyResolutionAndQuality();
          }
        }
      }

      const isUltraTrySlowMo =
        this.settings.quality === 'ultra' &&
        this.phase === 'TRY_CELEBRATION' &&
        this.phaseTimer > 1.75;
      const simDt = isUltraTrySlowMo ? dt * 0.44 : dt;

      this.totalElapsed += simDt;
      this.updateSimulation(simDt);
      this.updateCamera(dt);
      this.updateStadiumVisuals(simDt);
      this.renderer.render(this.scene, this.camera);

      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.08) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 32);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateStadiumVisuals(dt: number): void {
    if (!this.stadium) return;
    // Scroll LED sponsor hoardings smoothly
    this.stadium.hoardingTexture.offset.x = (this.stadium.hoardingTexture.offset.x + dt * 0.045) % 1;

    // Gentle wind ripple on flags (High & Medium)
    for (let i = 0; i < this.stadium.flags.length; i++) {
      this.stadium.flags[i].rotation.y = Math.sin(this.totalElapsed * 3.1 + i) * 0.16;
    }

    // Rain particle fall
    if (this.stadium.rainPoints) {
      const posAttr = this.stadium.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) - dt * 26;
        if (y < 0) y = 44;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    // Try confetti burst (High & Ultra)
    if (this.stadium.confettiPoints && this.stadium.confettiVelocities && this.confettiTimer > 0) {
      this.confettiTimer -= dt;
      const posAttr = this.stadium.confettiPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const vels = this.stadium.confettiVelocities;
      for (let i = 0; i < posAttr.count; i++) {
        const ix = i * 3;
        vels[ix + 1] -= 4.8 * dt;
        vels[ix] *= 1 - 0.8 * dt;
        vels[ix + 2] *= 1 - 0.8 * dt;
        const nx = posAttr.getX(i) + (vels[ix] + Math.sin(this.totalElapsed * 6 + i) * 0.9) * dt;
        const ny = Math.max(0.08, posAttr.getY(i) + vels[ix + 1] * dt);
        const nz = posAttr.getZ(i) + vels[ix + 2] * dt;
        posAttr.setXYZ(i, nx, ny, nz);
      }
      posAttr.needsUpdate = true;
      if (this.confettiTimer <= 0) {
        this.stadium.confettiPoints.visible = false;
      }
    }

    // Crowd cheering animation (static on Low mode, continuous live cheer on Medium/High/Ultra)
    if (this.settings.quality !== 'low') {
      if (this.crowdExcitement > 0) {
        this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.42);
      }
      const cheerAmp = 0.08 + this.crowdExcitement * 0.34;
      const step = this.crowdExcitement > 0.1 ? 2 : 4;
      const count = Math.min(this.stadium.crowdCount, this.stadium.crowdBaseMatrices.length);
      for (let i = 0; i < count; i += step) {
        _crowdMat.copy(this.stadium.crowdBaseMatrices[i]);
        _crowdPos.setFromMatrixPosition(_crowdMat);
        _crowdPos.y += Math.abs(Math.sin(this.totalElapsed * (this.crowdExcitement > 0.1 ? 9.5 : 4.2) + i)) * cheerAmp;
        _crowdMat.setPosition(_crowdPos);
        this.stadium.crowdMesh.setMatrixAt(i, _crowdMat);
      }
      this.stadium.crowdMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateSimulation(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerEvent = null;
    }

    if (this.isTitleBackdrop && this.phase === 'PRE_MATCH') {
      this.startKickoff('home');
    }

    if (this.isPaused || this.phase === 'HALFTIME' || this.phase === 'FULLTIME') {
      this.clearEdgeInputs();
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    const halfDuration = this.settings.matchHalfMinutes * 60;
    if (
      !this.trainingDrill &&
      !this.isTitleBackdrop &&
      (this.phase === 'OPEN_PLAY' ||
        this.phase === 'RUCK' ||
        this.phase === 'MAUL' ||
        this.phase === 'SCRUM' ||
        this.phase === 'LINEOUT')
    ) {
      this.clockSeconds += dt;
      if (this.possessionSide === 'home') this.stats.homePossessionSeconds += dt;
      else if (this.possessionSide === 'away') this.stats.awayPossessionSeconds += dt;

      // End half cleanly only on dead open-play ball or overrun cap, never mid-scrum/mid-lineout/mid-conversion
      if (
        this.clockSeconds >= halfDuration &&
        this.phase === 'OPEN_PLAY' &&
        !this.ballOwner &&
        !this.isKickInFlight &&
        !this.isPassInFlight &&
        this.ballVel.lengthSq() < 1.5
      ) {
        this.handleHalfOrFullTime();
        return;
      }
      if (this.clockSeconds >= halfDuration + 18 && this.phase === 'OPEN_PLAY') {
        this.handleHalfOrFullTime();
        return;
      }
    }

    // Yellow card timers
    for (const p of this.players) {
      if (p.yellowCardTimer > 0) {
        p.yellowCardTimer -= dt;
        if (p.yellowCardTimer <= 0) {
          p.yellowCardTimer = 0;
          p.rig.root.visible = true;
          this.commentaryText = `${p.profile.name} returns from the sin-bin.`;
        }
      }
    }

    if (this.passGraceTimer > 0) this.passGraceTimer -= dt;
    if (this.tackleGraceTimer > 0) this.tackleGraceTimer -= dt;
    if (this.setPlayTimer > 0) {
      this.setPlayTimer -= dt;
      if (this.setPlayTimer <= 0) {
        this.setPlayTimer = 0;
        this.activeSetPlay = 'standard';
      }
    }
    if (this.advantageTimer > 0) {
      this.advantageTimer -= dt;
      if (this.advantageTeam !== 'none') {
        const advAttackDir = this.advantageTeam === 'home' ? -1 : 1;
        const gained = (this.ballPos.z - this.advantageOrigin.z) * advAttackDir;
        if (gained > 12.5 && this.ballOwner?.teamSide === this.advantageTeam) {
          this.advantageTeam = 'none';
          this.advantageReason = '';
          this.advantageTimer = 0;
          this.commentaryText = 'Advantage over! Clean territorial gain made.';
        } else if (this.advantageTimer <= 0) {
          const advTeam = this.advantageTeam;
          const advReason = this.advantageReason || 'Offside Advantage';
          this.advantageTeam = 'none';
          this.advantageReason = '';
          this.audio.playWhistle('penalty');
          this.awardPenalty(advTeam, this.advantageOrigin.clone(), advReason);
          return;
        }
      }
    }

    switch (this.phase) {
      case 'KICKOFF':
        this.updateKickoff(dt);
        break;
      case 'OPEN_PLAY':
        this.updateOpenPlay(dt);
        break;
      case 'TACKLE_GROUND':
        this.updateTackleGround(dt);
        break;
      case 'RUCK':
        this.updateRuck(dt);
        break;
      case 'MAUL':
        this.updateMaul(dt);
        break;
      case 'SCRUM':
        this.updateScrum(dt);
        break;
      case 'LINEOUT':
        this.updateLineout(dt);
        break;
      case 'PENALTY_CHOICE':
        this.updatePenaltyChoice(dt);
        break;
      case 'CONVERSION_KICK':
        this.updateConversionKick(dt);
        break;
      case 'DROP_OUT_22':
        this.update22DropOut(dt);
        break;
      case 'TRY_CELEBRATION':
        this.updateTryCelebration(dt);
        break;
      default:
        break;
    }

    // Update Referee & Touch Judges positions and animations
    if (this.refereeRig) {
      const targetX = THREE.MathUtils.clamp(this.ballPos.x + 6, -32, 32);
      const targetZ = THREE.MathUtils.clamp(this.ballPos.z + 5, -52, 52);
      this.refereePos.x = THREE.MathUtils.damp(this.refereePos.x, targetX, 3.2, dt);
      this.refereePos.z = THREE.MathUtils.damp(this.refereePos.z, targetZ, 3.2, dt);
      this.refereeRig.root.position.copy(this.refereePos);
      this.refereeRig.root.lookAt(this.ballPos.x, 0, this.ballPos.z);
      const refMoving = Math.hypot(targetX - this.refereePos.x, targetZ - this.refereePos.z) > 0.6;
      animatePlayerPose(
        this.refereeRig,
        refMoving ? 'run' : 'idle',
        this.totalElapsed * 7,
        false,
        refMoving ? 0.6 : 0
      );
    }

    const updateTouchJudge = (tj: ArticulatedPlayerRig | null, pos: THREE.Vector3, sideX: number) => {
      if (!tj) return;
      const targetZ = THREE.MathUtils.clamp(this.ballPos.z, -50, 50);
      const moving = Math.abs(targetZ - pos.z) > 0.45;
      pos.x = sideX;
      pos.z = THREE.MathUtils.damp(pos.z, targetZ, 3.8, dt);
      tj.root.position.copy(pos);
      tj.root.lookAt(0, 0, pos.z);
      animatePlayerPose(tj, moving ? 'run' : 'idle', this.totalElapsed * 6.5, false, moving ? 0.55 : 0);
    };
    updateTouchJudge(this.touchJudgeLeft, this.touchJudgePosL, -36.2);
    updateTouchJudge(this.touchJudgeRight, this.touchJudgePosR, 36.2);

    // Update Ball orientation, spin & Shadow
    if (this.ballOwner) {
      this.ballOwner.rig.root.updateMatrixWorld(true);
      this.ballOwner.rig.ballAnchor.getWorldPosition(this.ballPos);
      this.ballOwner.rig.ballAnchor.getWorldQuaternion(this.ballMesh.quaternion);
      this.ballMesh.position.copy(this.ballPos);
    } else {
      this.ballMesh.position.copy(this.ballPos);
      if (this.ballVel.lengthSq() > 0.4) {
        if (this.isPassInFlight) {
          this.ballMesh.rotation.y = Math.atan2(this.ballVel.x, this.ballVel.z);
          this.ballMesh.rotation.z += dt * 16;
        } else {
          this.ballMesh.rotation.y = Math.atan2(this.ballVel.x, this.ballVel.z);
          this.ballMesh.rotation.x += dt * (this.isKickInFlight ? 14 : 7);
        }
      }
    }
    this.ballShadow.position.set(this.ballPos.x, 0.02, this.ballPos.z);
    const shadowScale = THREE.MathUtils.clamp(1 - this.ballPos.y * 0.04, 0.45, 1.0);
    this.ballShadow.scale.setScalar(shadowScale);

    // Sync selection rings
    for (const p of this.players) {
      p.rig.selectionRing.visible =
        p === this.controlledPlayer || p === this.ballOwner;
      if (p.rig.selectionRing.visible) {
        const mat = p.rig.selectionRing.material as THREE.MeshBasicMaterial;
        mat.color.setHex(p === this.ballOwner ? 0xfacc15 : 0x38bdf8);
      }
    }

    this.clearEdgeInputs();
  }

  private clearEdgeInputs(): void {
    this.input.justPassLeft = false;
    this.input.justPassRight = false;
    this.input.justKickPunt = false;
    this.input.justKickGrubber = false;
    this.input.justKickTouch = false;
    this.input.justDropGoal = false;
    this.input.justAction = false;
    this.input.justRuckContest = false;
    this.input.justFend = false;
    this.input.justSkill = false;
    this.input.lineoutChoice = null;
    this.input.penaltyChoice = null;
  }

  private handleHalfOrFullTime(): void {
    if (this.half === 1) {
      this.half = 2;
      this.phase = 'HALFTIME';
      this.audio.playWhistle('long');
      this.triggerBanner(
        'HALF-TIME',
        `${this.homeTeam.shortName} ${this.stats.homeScore} — ${this.stats.awayScore} ${this.awayTeam.shortName}`,
        'neutral'
      );
      this.commentaryText = 'Half-time whistle! Both squads head to the dressing rooms for tactical adjustments.';
    } else {
      this.phase = 'FULLTIME';
      this.audio.playWhistle('long');
      this.audio.playCrowdCheer('roar');
      this.triggerBanner(
        'FULL-TIME',
        `${this.homeTeam.shortName} ${this.stats.homeScore} — ${this.stats.awayScore} ${this.awayTeam.shortName}`,
        this.stats.homeScore >= this.stats.awayScore ? 'home' : 'away'
      );
      this.commentaryText = 'Full-time! What a contest of international 15-a-side Rugby Union.';
    }
    this.emitHud();
  }

  public resumeSecondHalf(): void {
    if (this.phase !== 'HALFTIME') return;
    this.clockSeconds = 0;
    this.audio.playWhistle('long');
    this.commentaryText = 'Second half underway! Away side kicks off.';
    this.startKickoff('away');
    this.emitHud();
  }

  private getScreenRelativeWorldMove(): THREE.Vector3 {
    this.camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    if (_camForward.lengthSq() < 0.0001) _camForward.set(0, 0, -1);
    _camForward.normalize();
    _camRight.crossVectors(_camForward, _upAxis).normalize();

    _v1
      .set(0, 0, 0)
      .addScaledVector(_camRight, this.input.moveX)
      .addScaledVector(_camForward, this.input.moveY);
    if (_v1.lengthSq() > 1) _v1.normalize();
    return _v1;
  }

  private updateOpenPlay(dt: number): void {
    // Select best controlled home player
    if (this.ballOwner && this.ballOwner.teamSide === 'home') {
      this.controlledPlayer = this.ballOwner;
    } else if (
      !this.controlledPlayer ||
      !this.controlledPlayer.isOnField ||
      this.controlledPlayer.yellowCardTimer > 0 ||
      this.input.justRuckContest ||
      (this.settings.autoSwitchDefender && this.ballOwner?.teamSide === 'away')
    ) {
      const homeField = this.getTeamPlayers('home');
      let best: SimPlayer | null = null;
      let bestDist = Infinity;
      for (const p of homeField) {
        if (this.input.justRuckContest && p === this.controlledPlayer) continue;
        const d = p.pos.distanceToSquared(this.ballPos);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      if (best) this.controlledPlayer = best;
    }

    // Update free ball flight & physics
    if (!this.ballOwner) {
      this.ballVel.y -= 9.81 * dt;
      // Subtle wind drift on kicks
      if (this.isKickInFlight) {
        const windRad = THREE.MathUtils.degToRad(this.windDirDeg);
        this.ballVel.x += Math.cos(windRad) * this.windSpeed * 0.14 * dt;
        this.ballVel.z += Math.sin(windRad) * this.windSpeed * 0.14 * dt;
      }

      this.ballPos.addScaledVector(this.ballVel, dt);

      // Check goal attempt (Drop goal / Conversion / Penalty)
      if (this.kickIsGoalAttempt) {
        const targetZ = this.kickShooterTeam === 'home' ? -50 : 50;
        const crossed =
          this.kickShooterTeam === 'home'
            ? this.ballPos.z <= targetZ
            : this.ballPos.z >= targetZ;
        if (crossed) {
          this.kickIsGoalAttempt = false;
          const betweenPosts = Math.abs(this.ballPos.x) <= 2.75 && this.ballPos.y >= 3.0;
          this.resolveGoalKickOutcome(betweenPosts);
          return;
        }
      }

      // Ground bounce
      if (this.ballPos.y <= 0.18) {
        this.ballPos.y = 0.18;
        // A drop goal cannot score after bouncing on the turf
        this.kickIsGoalAttempt = false;
        if (Math.abs(this.ballVel.y) > 1.8) {
          // Rugby ball unpredictable bounce!
          this.ballVel.y = -this.ballVel.y * 0.56;
          this.ballVel.x = this.ballVel.x * 0.72 + (Math.random() - 0.5) * 1.4;
          this.ballVel.z = this.ballVel.z * 0.72;
        } else {
          this.ballVel.y = 0;
          this.ballVel.x *= 0.92;
          this.ballVel.z *= 0.92;
        }
      }

      // Check Touchline (|X| >= 35)
      if (Math.abs(this.ballPos.x) >= 35) {
        this.kickIsGoalAttempt = false;
        if (this.isClockExpired()) {
          this.handleHalfOrFullTime();
          return;
        }
        const sideX = Math.sign(this.ballPos.x) * 35;
        const markZ = THREE.MathUtils.clamp(this.ballPos.z, -45, 45);
        const throwingTeam: 'home' | 'away' =
          this.lastTouchedTeam === 'home' ? 'away' : 'home';
        this.audio.playWhistle('short');
        this.commentaryText = `Ball into touch! Lineout to ${throwingTeam === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName}.`;
        this.setupLineout(throwingTeam, markZ, sideX);
        return;
      }

      // Check Dead-Ball / 22m Drop-out (|Z| >= 60)
      if (Math.abs(this.ballPos.z) >= 60) {
        this.kickIsGoalAttempt = false;
        if (this.isClockExpired()) {
          this.handleHalfOrFullTime();
          return;
        }
        const defendingSide: 'home' | 'away' = this.ballPos.z < 0 ? 'away' : 'home';
        this.audio.playWhistle('short');
        this.commentaryText = `Ball dead in-goal! 22-metre drop-out to ${defendingSide === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName}.`;
        this.setup22DropOut(defendingSide);
        return;
      }

      // Check ball pickup by players
      for (const p of this.players) {
        if (!p.isOnField || p.redCarded || p.yellowCardTimer > 0) continue;
        // Only prevent the player who JUST passed the ball from immediately catching their own pass
        if (this.passGraceTimer > 0 && p === this.passSourcePlayer) continue;
        const distSq =
          (p.pos.x - this.ballPos.x) ** 2 + (p.pos.z - this.ballPos.z) ** 2;
        if (distSq < 1.85 * 1.85 && this.ballPos.y < 2.8) {
          // Check Forward Pass rule only on genuine forward throws (> 2.4m forward)
          if (this.isPassInFlight && p.teamSide === this.passSourceTeam) {
            const attackDir = p.teamSide === 'home' ? -1 : 1;
            const forwardGain = (this.ballPos.z - this.passSourceZ) * attackDir;
            if (forwardGain > 2.4) {
              this.awardScrum(
                p.teamSide === 'home' ? 'away' : 'home',
                this.ballPos.clone(),
                'Forward Pass'
              );
              return;
            }
          }

          // Knock-on only on rare contested high-ball kick catches under heavy pressure
          const opponentPressing = this.players.some(
            (opp) =>
              opp.teamSide !== p.teamSide &&
              opp.isOnField &&
              opp.pos.distanceToSquared(p.pos) < 2.2
          );
          if (
            this.isKickInFlight &&
            opponentPressing &&
            this.ballVel.length() > 19 &&
            Math.random() < 0.03
          ) {
            this.awardScrum(
              p.teamSide === 'home' ? 'away' : 'home',
              this.ballPos.clone(),
              'Knock-on'
            );
            return;
          }

          this.ballOwner = p;
          this.passSourcePlayer = null;
          this.ballVel.set(0, 0, 0);
          this.possessionSide = p.teamSide;
          this.lastTouchedTeam = p.teamSide;
          const wasInFlight = this.isPassInFlight || this.isKickInFlight;
          this.isPassInFlight = false;
          this.isKickInFlight = false;
          this.kickIsGoalAttempt = false;
          this.tackleGraceTimer = 0.5;
          if (wasInFlight) {
            p.pose = 'catch';
            p.actionTimer = 0.24;
            p.actionDuration = 0.24;
          }
          if (p.teamSide === 'home') {
            this.controlledPlayer = p;
          }
          if (this.trainingDrill === 'passing' && this.passSourceTeam === 'home') {
            this.onTrainingEvent?.(15, 'Clean Catch');
          }
          break;
        }
      }
    }

    // Controlled player actions (User Input) — skipped during live AI-vs-AI Title Backdrop
    if (this.controlledPlayer && !this.isTitleBackdrop) {
      const cp = this.controlledPlayer;
      const moveVec = this.getScreenRelativeWorldMove();
      const hasBall = this.ballOwner === cp;
      const isForward = cp.profile.group === 'forward';

      if (hasBall) {
        if (this.input.justPassLeft) {
          this.executePass(cp, 'left');
        } else if (this.input.justPassRight) {
          this.executePass(cp, 'right');
        } else if (this.input.justKickPunt) {
          this.executeTacticalKick(cp, 'punt');
        } else if (this.input.justKickTouch) {
          this.executeTacticalKick(cp, 'punt', true);
        } else if (this.input.justKickGrubber) {
          this.executeTacticalKick(cp, 'grubber');
        } else if (this.input.justDropGoal) {
          this.executeDropGoal(cp);
        } else if (this.input.justAction && cp.pos.z <= -44.5) {
          // Diving Try Surge across the try line!
          cp.actionTimer = 0.6;
          cp.actionDuration = 0.6;
          cp.pose = 'try_dive';
          cp.vel.set(moveVec.x * 4, 0, -14.5);
          this.commentaryText = `${cp.profile.name} launches for the corner!`;
        } else if (this.input.justAction && cp.actionTimer <= 0) {
          // BIG SIDE-STEP / GOOSE-STEP SKILL — breaks defenders' ankles within 3.8m!
          cp.actionTimer = 0.36;
          cp.actionDuration = 0.36;
          cp.pose = 'sidestep';
          const stepSide = moveVec.x !== 0 ? Math.sign(moveVec.x) : (cp.pos.x > 0 ? -1 : 1);
          const agilityBonus = (cp.profile.attributes.agility / 100) * (isForward ? 2.5 : 5.2);
          cp.vel.x += stepSide * (6.8 + agilityBonus);
          cp.vel.z -= isForward ? 6.2 : 5.6;
          for (const opp of this.getTeamPlayers('away')) {
            if (opp.pos.distanceTo(cp.pos) < 3.9 && opp.profile.attributes.defensiveAwareness < cp.profile.attributes.agility + 14) {
              opp.actionTimer = 0.58;
              opp.actionDuration = 0.58;
              opp.vel.x -= stepSide * 3.8;
              this.commentaryText = `Electric step by ${cp.profile.name} leaves ${opp.profile.name} grasping at air!`;
            }
          }
        } else if (this.input.justFend && cp.actionTimer <= 0) {
          // BIG FEND / STIFF-ARM HAND-OFF
          cp.actionTimer = 0.55;
          cp.actionDuration = 0.55;
          cp.pose = 'fend';
          cp.vel.z -= isForward ? 3.8 : 2.2;
          let knocked = false;
          for (const opp of this.getTeamPlayers('away')) {
            if (opp.pos.distanceTo(cp.pos) < 2.9 && opp.actionTimer <= 0.1) {
              if (cp.profile.attributes.strength + (isForward ? 18 : 6) + Math.random() * 18 > opp.profile.attributes.tackling + 8) {
                opp.actionTimer = 0.92;
                opp.actionDuration = 0.92;
                opp.pose = 'tackled_ground';
                opp.vel.set(-Math.sin(opp.facing) * 7.2, 0, 5.5);
                this.cameraShake = 0.4;
                this.audio.playTackleImpact(0.72);
                knocked = true;
              }
            }
          }
          this.commentaryText = knocked
            ? `MASSIVE FEND! ${cp.profile.name} bounces a defender straight into the turf!`
            : `${cp.profile.name} thrusts out the stiff-arm fend!`;
        } else if (this.input.justSkill && cp.actionTimer <= 0) {
          // DUMMY PASS / SPIN SKILL — freezes rushing defenders!
          cp.actionTimer = 0.42;
          cp.actionDuration = 0.42;
          cp.pose = 'dummy';
          cp.vel.z -= 4.8;
          for (const opp of this.getTeamPlayers('away')) {
            const d = opp.pos.distanceTo(cp.pos);
            if (d < 5.8 && opp.actionTimer <= 0) {
              opp.actionTimer = 0.52;
              opp.actionDuration = 0.52;
              opp.vel.multiplyScalar(0.2);
              opp.pose = 'idle';
            }
          }
          this.commentaryText = `Outrageous dummy by ${cp.profile.name} freezes the blitz defence!`;
        }
      } else {
        // Defence: Targeted Lock-On Dive Tackle!
        if (this.input.justAction && cp.actionTimer <= 0) {
          cp.actionTimer = 0.40;
          cp.actionDuration = 0.40;
          cp.pose = 'tackle';
          const target = this.ballOwner
            ? _v3.copy(this.ballOwner.pos).addScaledVector(this.ballOwner.vel, 0.14)
            : this.ballPos;
          _v2.subVectors(target, cp.pos).setY(0);
          if (_v2.lengthSq() > 0.01) {
            _v2.normalize();
            const lungeSpd = isForward ? 16.2 : 17.6;
            cp.vel.copy(_v2).multiplyScalar(lungeSpd);
            cp.facing = Math.atan2(cp.vel.x, cp.vel.z);
          }
        }
      }

      // Huge realistic gap between fast agile Backs (#9-#15) and powerful Forwards (#1-#8) + smart slow-down control
      const groupBase = isForward ? 5.9 : 7.6;
      const baseSpd = groupBase + (cp.profile.attributes.speed / 100) * (isForward ? 2.8 : 4.4);
      const sprinting = this.input.sprintHeld && cp.stamina > 6;
      const staminaPenalty = cp.stamina < 30 ? 0.78 : 1.0;

      // Smart automatic pace modulation: slow slightly right under a loose ball to gather cleanly, or jockey near carrier
      const distToBall = cp.pos.distanceTo(this.ballPos);
      let contextPace = 1.0;
      if (!hasBall && !this.ballOwner && distToBall < 3.0 && this.ballPos.y > 0.9) {
        contextPace = 0.72;
      } else if (!hasBall && this.ballOwner && !sprinting && cp.pos.distanceTo(this.ballOwner.pos) < 4.5) {
        contextPace = 0.82;
      }

      const spd =
        baseSpd *
        (sprinting ? (isForward ? 1.24 : 1.38) : 1.0) *
        (hasBall ? 0.98 : 1.04) *
        staminaPenalty *
        contextPace;
      const accelDamp = isForward ? 10 : 16;

      if (cp.actionTimer <= 0 || cp.pose === 'catch') {
        if (moveVec.lengthSq() > 0.02) {
          cp.vel.x = THREE.MathUtils.damp(cp.vel.x, moveVec.x * spd, accelDamp, dt);
          cp.vel.z = THREE.MathUtils.damp(cp.vel.z, moveVec.z * spd, accelDamp, dt);
          const targetFacing = Math.atan2(cp.vel.x, cp.vel.z);
          const turned = dampAngle(cp.facing, targetFacing, 15, dt);
          cp.facing = turned.angle;
          cp.turnLean = THREE.MathUtils.damp(cp.turnLean, THREE.MathUtils.clamp(turned.delta * 1.4, -0.35, 0.35), 10, dt);
          const mag = Math.hypot(cp.vel.x, cp.vel.z);
          if (cp.pose !== 'catch') {
            cp.pose = sprinting && mag > 7.8 ? 'sprint' : 'run';
          }
          if (sprinting) cp.stamina = Math.max(0, cp.stamina - dt * (isForward ? 13 : 8.5));
        } else {
          cp.vel.x = THREE.MathUtils.damp(cp.vel.x, 0, 15, dt);
          cp.vel.z = THREE.MathUtils.damp(cp.vel.z, 0, 15, dt);
          cp.turnLean = THREE.MathUtils.damp(cp.turnLean, 0, 12, dt);
          if (cp.pose !== 'catch') cp.pose = 'idle';
        }
      }
      if (!sprinting) {
        cp.stamina = Math.min(100, cp.stamina + dt * (isForward ? 9.5 : 12));
      }
    }

    // Update all AI players (all 30 in live backdrop mode, 29 others during active play)
    for (const p of this.players) {
      if (!p.isOnField || p.redCarded || p.yellowCardTimer > 0) continue;
      if (p.actionTimer > 0) p.actionTimer -= dt;
      if (this.isTitleBackdrop || p !== this.controlledPlayer) {
        this.updateAIPlayer(p, dt);
      }

      // Integrate position & clamp inside pitch + in-goal
      p.pos.x = THREE.MathUtils.clamp(p.pos.x + p.vel.x * dt, -36.5, 36.5);
      p.pos.z = THREE.MathUtils.clamp(p.pos.z + p.vel.z * dt, -59, 59);
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.facing;

      const speedMag = Math.hypot(p.vel.x, p.vel.z);
      p.animPhase += dt * (2.5 + speedMag * 1.45);
      const actProg =
        p.actionTimer > 0 && p.actionDuration > 0
          ? THREE.MathUtils.clamp(1 - p.actionTimer / p.actionDuration, 0, 1)
          : 0.5;
      animatePlayerPose(
        p.rig,
        p.pose,
        p.animPhase,
        p === this.ballOwner,
        THREE.MathUtils.clamp(speedMag / 8.5, 0, 1),
        p.turnLean,
        actProg
      );
    }

    // Soft player-to-player spacing separation scaled to muscular rugby player silhouettes
    for (let i = 0; i < this.players.length; i++) {
      const a = this.players[i];
      if (!a.isOnField || a.redCarded || a.yellowCardTimer > 0) continue;
      for (let j = i + 1; j < this.players.length; j++) {
        const b = this.players[j];
        if (!b.isOnField || b.redCarded || b.yellowCardTimer > 0) continue;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.0001 && dSq < 1.0) {
          const d = Math.sqrt(dSq);
          const push = (1.0 - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.pos.x -= nx * push;
          a.pos.z -= nz * push;
          b.pos.x += nx * push;
          b.pos.z += nz * push;
          a.rig.root.position.copy(a.pos);
          b.rig.root.position.copy(b.pos);
        }
      }
    }

    // Ball locked accurately to carrier's hands/arm carry anchor + Check Try Scoring, Touchline, & Tackles
    if (this.ballOwner) {
      const bo = this.ballOwner;
      bo.rig.root.updateMatrixWorld(true);
      bo.rig.ballAnchor.getWorldPosition(this.ballPos);

      // Touchline check for ball carrier
      if (Math.abs(bo.pos.x) >= 35) {
        if (this.isClockExpired()) {
          this.ballOwner = null;
          this.handleHalfOrFullTime();
          return;
        }
        const sideX = Math.sign(bo.pos.x) * 35;
        const markZ = THREE.MathUtils.clamp(bo.pos.z, -45, 45);
        const throwingTeam: 'home' | 'away' = bo.teamSide === 'home' ? 'away' : 'home';
        this.ballOwner = null;
        this.audio.playWhistle('short');
        this.commentaryText = `${bo.profile.name} bundled into touch! Lineout to ${throwingTeam === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName}.`;
        this.setupLineout(throwingTeam, markZ, sideX);
        return;
      }

      // Try scoring check (Home scores at Z <= -50, Away scores at Z >= +50)
      const scoredTry =
        (bo.teamSide === 'home' && bo.pos.z <= -50) ||
        (bo.teamSide === 'away' && bo.pos.z >= 50);

      if (scoredTry) {
        this.scoreTry(bo);
        return;
      }

      // Collision / Tackle check against opposing defenders (respect post-set-piece grace)
      if (this.tackleGraceTimer <= 0) {
        for (const def of this.players) {
          if (def.teamSide === bo.teamSide || !def.isOnField || def.redCarded || def.yellowCardTimer > 0) {
            continue;
          }
          // Stunned / wrong-footed defender cannot immediately tackle while recovering!
          if (def.pose === 'tackled_ground' && def.actionTimer > 0.25) continue;

          const distSq =
            (def.pos.x - bo.pos.x) ** 2 + (def.pos.z - bo.pos.z) ** 2;
          const tackleReach = def.pose === 'tackle' ? 1.85 : 1.15;
          if (distSq < tackleReach * tackleReach) {
            // Forward vs Back contact power difference + Active Fend / Step / Dummy contest!
            const carrierGroupBonus = bo.profile.group === 'forward' ? 14 : 0;
            const tacklerGroupBonus = def.profile.group === 'forward' ? 12 : 0;
            const activeFendBonus = bo.pose === 'fend' ? 24 : bo.actionTimer > 0 ? 15 : 0;
            const fendSuccess =
              (bo.actionTimer > 0 || (bo.profile.group === 'forward' && def.profile.group === 'back')) &&
              bo.profile.attributes.strength + carrierGroupBonus + activeFendBonus + Math.random() * 20 >
                def.profile.attributes.tackling + tacklerGroupBonus + 22;

            if (fendSuccess) {
              def.actionTimer = 0.85;
              def.actionDuration = 0.85;
              def.pose = 'tackled_ground';
              def.vel.set(-Math.sin(def.facing) * 6.0, 0, -Math.cos(def.facing) * 6.0);
              if (bo.profile.group === 'forward') {
                bo.pos.z += (bo.teamSide === 'home' ? -1 : 1) * 0.9;
              }
              if (bo.teamSide === 'home') this.stats.homeLineBreaks++;
              else this.stats.awayLineBreaks++;
              if (def.teamSide === 'home') this.stats.homeMissedTackles++;
              else this.stats.awayMissedTackles++;
              this.audio.playTackleImpact(0.55);
              this.commentaryText = `${bo.profile.name} shrugs off ${def.profile.name} with sheer power!`;
              continue;
            }

            // Offload in the tackle if carrier has high passing/handling & trailing support!
            if (bo.profile.attributes.handling > 74 && Math.random() < 0.20) {
              const dir: 'left' | 'right' = bo.pos.x > 0 ? 'left' : 'right';
              const offloadMate = this.findPassTarget(bo, dir) ?? this.findPassTarget(bo, dir === 'left' ? 'right' : 'left');
              if (offloadMate && offloadMate.pos.distanceTo(bo.pos) < 10.5) {
                this.executePass(bo, offloadMate.pos.x < bo.pos.x ? 'left' : 'right');
                this.commentaryText = `Sensational offload out of the tackle by ${bo.profile.name}!`;
                return;
              }
            }

            // Check High Tackle infringement -> Play Referee Advantage first if carrier's team keeps ball or award penalty
            if (def.pose === 'tackle' && Math.random() < 0.045) {
              this.audio.playWhistle('penalty');
              this.audio.playTackleImpact(0.9);
              const isYellow = Math.random() < 0.35;
              if (isYellow) {
                def.yellowCardTimer = 45;
                def.rig.root.visible = false;
                if (def.teamSide === 'home') this.stats.homeYellowCards++;
                else this.stats.awayYellowCards++;
                this.awardPenalty(
                  bo.teamSide,
                  bo.pos.clone(),
                  'High Tackle · Yellow Card!'
                );
                return;
              }
              if (this.advantageTeam === 'none') {
                this.advantageTeam = bo.teamSide;
                this.advantageReason = 'High Tackle';
                this.advantageTimer = 4.2;
                this.advantageOrigin.copy(bo.pos);
                this.refereeCall = `Penalty Advantage · ${bo.teamSide === 'home' ? this.homeTeam.code : this.awayTeam.code}`;
                this.commentaryText = `High tackle! Referee plays advantage for ${bo.teamSide === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName}!`;
                continue;
              } else {
                this.awardPenalty(bo.teamSide, bo.pos.clone(), 'High Tackle');
                return;
              }
            }

            // Check if Maul forms (heavy forward held upright with support nearby)
            const supportNearby = this.players.some(
              (s) =>
                s !== bo &&
                s.teamSide === bo.teamSide &&
                s.profile.group === 'forward' &&
                s.pos.distanceToSquared(bo.pos) < 8.5
            );
            if (bo.profile.group === 'forward' && supportNearby && def.pose !== 'tackle' && Math.random() < 0.28) {
              this.setupMaul(bo, def);
              return;
            }

            // Clean Tackle!
            this.executeTackle(bo, def);
            return;
          }
        }
      }
    }
  }

  private updateAIPlayer(p: SimPlayer, dt: number): void {
    const attackDir = p.teamSide === 'home' ? -1 : 1;
    const num = p.profile.positionNumber;
    const isForward = p.profile.group === 'forward';
    // Stark speed gap: nimble Backs fly in open field, heavy Forwards rumble & control close quarters
    const groupBase = isForward ? 5.65 : 7.45;
    const baseSpd = groupBase + (p.profile.attributes.speed / 100) * (isForward ? 2.65 : 4.35);
    const fatigueFactor = p.stamina < 32 ? 0.78 : 1.0;

    // If AI holds the ball -> Position-Specific Rugby Decisions (#1-#15), Set Plays, Fends, Steps & Kicking
    if (p === this.ballOwner) {
      let targetX = p.pos.x;
      const targetZ = p.pos.z + attackDir * 15;

      // Scan defender congestion in Left / Center / Right forward cones
      let nearestDefDist = Infinity;
      let nearestDefX = 0;
      let leftPressure = 0;
      let centerPressure = 0;
      let rightPressure = 0;

      for (const opp of this.players) {
        if (opp.teamSide === p.teamSide || !opp.isOnField || opp.redCarded || opp.yellowCardTimer > 0) continue;
        const dz = (opp.pos.z - p.pos.z) * attackDir;
        if (dz > -0.5 && dz < 14) {
          const dx = opp.pos.x - p.pos.x;
          const d = Math.hypot(dx, dz);
          if (d < nearestDefDist) {
            nearestDefDist = d;
            nearestDefX = opp.pos.x;
          }
          const weight = 1 / Math.max(1.5, d);
          if (dx < -2.2) leftPressure += weight;
          else if (dx > 2.2) rightPressure += weight;
          else centerPressure += weight;
        }
      }

      const isTightFive = num >= 1 && num <= 5;
      const isLooseFwd = num >= 6 && num <= 8;
      const isPlaymaker = num === 9 || num === 10;
      const isWing = num === 11 || num === 14;

      // Position-specific running lines: tight five punch straight gain-line; backs target outside/wide seams
      if (Math.abs(p.pos.x) > 29.5) {
        targetX = isWing ? p.pos.x - Math.sign(p.pos.x) * 2.5 : p.pos.x - Math.sign(p.pos.x) * 6;
      } else if (isTightFive) {
        targetX = p.pos.x + (centerPressure > 0.35 ? (leftPressure <= rightPressure ? -1.8 : 1.8) : 0);
      } else if (isWing) {
        const laneSign = p.pos.x >= 0 ? 1 : -1;
        targetX = nearestDefDist < 4.5 ? p.pos.x + (p.pos.x > nearestDefX ? 4.5 : -4.5) : p.pos.x + laneSign * 1.4;
      } else if (centerPressure > 0.24) {
        targetX = leftPressure <= rightPressure ? p.pos.x - 5.5 : p.pos.x + 5.5;
      }

      // Active Set Play triggers when AI carries on the set-play team
      if (this.setPlayTimer > 0 && p.teamSide === this.possessionSide) {
        if (this.activeSetPlay === 'chip_chase' && (num === 10 || num === 12 || num === 13) && nearestDefDist < 7.5 && centerPressure > 0.25) {
          this.executeTacticalKick(p, 'grubber');
          return;
        }
        if ((this.activeSetPlay === 'wide_spin' || this.activeSetPlay === 'miss_loop') && isPlaymaker && nearestDefDist < 10.0) {
          const dir = leftPressure <= rightPressure ? 'left' : 'right';
          const support = this.findPassTarget(p, dir) ?? this.findPassTarget(p, dir === 'left' ? 'right' : 'left');
          if (support) {
            this.executePass(p, support.pos.x < p.pos.x ? 'left' : 'right');
            return;
          }
        }
      }

      // Territory clearance punt from #10 Fly-half or #15 Fullback (or #9 box kick) inside own 22m under pressure
      if (
        (num === 10 || num === 15 || (num === 9 && p.pos.z * attackDir < -26)) &&
        p.pos.z * attackDir < -14 &&
        nearestDefDist < 7.2 &&
        centerPressure > 0.24
      ) {
        this.executeTacticalKick(p, 'punt', true);
        return;
      }

      // Scrum-half (#9) distributes sharply to #10 / pods unless a clear fringe snipe gap opens
      if (num === 9 && nearestDefDist < 8.5) {
        const dir = p.pos.x >= 0 ? 'left' : 'right';
        const target = this.findPassTarget(p, dir) ?? this.findPassTarget(p, dir === 'left' ? 'right' : 'left');
        if (target) {
          this.executePass(p, target.pos.x < p.pos.x ? 'left' : 'right');
          return;
        }
      }

      // Position-weighted decision under defensive pressure
      if (nearestDefDist < (isPlaymaker ? 6.2 : 4.8)) {
        const openSide: 'left' | 'right' = nearestDefX > p.pos.x ? 'left' : 'right';
        const support = this.findPassTarget(p, openSide) ?? this.findPassTarget(p, openSide === 'left' ? 'right' : 'left');

        // Tight Five rarely pass unless heavily wall-locked; Loose Forwards offload; #10/#12/#13 ship wide early; Wings finish!
        const passThreshold = isTightFive
          ? 0.46
          : isLooseFwd
          ? 0.34
          : isWing
          ? 0.40
          : num === 10
          ? 0.14
          : 0.20;
        const maxPopDist = isTightFive ? 7.5 : 26;

        if (support && centerPressure > passThreshold && support.pos.distanceTo(p.pos) <= maxPopDist) {
          const dir = support.pos.x < p.pos.x ? 'left' : 'right';
          this.executePass(p, dir);
          return;
        }
        if ((num === 10 || num === 12 || num === 15) && p.pos.z * attackDir > 10 && centerPressure > 0.34) {
          this.executeTacticalKick(p, 'grubber');
          return;
        }
        // Position-authentic combat skills when squared up (< 3.6m)
        if (p.actionTimer <= 0 && nearestDefDist < 3.6) {
          if (isForward) {
            p.actionTimer = 0.48;
            p.actionDuration = 0.48;
            p.pose = 'fend';
          } else {
            p.actionTimer = 0.34;
            p.actionDuration = 0.34;
            p.pose = 'sidestep';
            targetX += p.pos.x > nearestDefX ? 7.8 : -7.8;
          }
        }
        targetX += p.pos.x > nearestDefX ? (isForward ? 1.8 : 5.8) : (isForward ? -1.8 : -5.8);
      }

      // Drop goal attempt in pocket inside opponent 22m under heavy goal-line defence (#10 / #12)
      if (
        p.pos.z * attackDir > 30 &&
        Math.abs(p.pos.x) < 11 &&
        (num === 10 || num === 12) &&
        centerPressure > 0.42
      ) {
        this.executeDropGoal(p);
        return;
      }

      const hasOpenSpace = nearestDefDist > 6.5;
      const carrierPace = hasOpenSpace ? (isForward ? 1.08 : 1.26) : nearestDefDist < 2.8 ? 0.88 : 1.05;
      if (p.actionTimer <= 0) {
        p.pose = hasOpenSpace || isWing ? 'sprint' : 'run';
      }
      _v2.set(THREE.MathUtils.clamp(targetX, -32.5, 32.5) - p.pos.x, 0, targetZ - p.pos.z).normalize();
      p.vel.x = THREE.MathUtils.damp(p.vel.x, _v2.x * baseSpd * carrierPace * fatigueFactor, isForward ? 8 : 13, dt);
      p.vel.z = THREE.MathUtils.damp(p.vel.z, _v2.z * baseSpd * carrierPace * fatigueFactor, isForward ? 8 : 13, dt);
      const turned = dampAngle(p.facing, Math.atan2(p.vel.x, p.vel.z), 12, dt);
      p.facing = turned.angle;
      p.turnLean = THREE.MathUtils.damp(p.turnLean, THREE.MathUtils.clamp(turned.delta * 1.4, -0.35, 0.35), 10, dt);
      p.stamina = Math.max(0, p.stamina - dt * (hasOpenSpace ? (isForward ? 9 : 6) : 3));
      return;
    }

    // AI Without Ball — Strict Position-Specific 15-a-Side Rugby Union Roles!
    const teamHasBall = this.ballOwner?.teamSide === p.teamSide || this.possessionSide === p.teamSide;
    const teamTactics = p.teamSide === 'home' ? this.homeTeam.tactics : this.awayTeam.tactics;
    let goalX = p.pos.x;
    let goalZ = p.pos.z;
    let forceSpeedMul: number | null = null;

    if (!this.ballOwner) {
      // Loose ball / kick chase: designated kick chasers (#6, #7, #11, #14) & #15 deep cover / nearest player chase
      const distToBall = p.pos.distanceTo(this.ballPos);
      let closerTeammates = 0;
      for (const mate of this.players) {
        if (mate === p || mate.teamSide !== p.teamSide || !mate.isOnField || mate.redCarded || mate.yellowCardTimer > 0) continue;
        if (mate.pos.distanceToSquared(this.ballPos) < distToBall * distToBall) closerTeammates++;
      }
      const isKickChaser = num === 6 || num === 7 || num === 11 || num === 14 || num === 15;
      if (closerTeammates < 2 || (this.isKickInFlight && isKickChaser && distToBall < 28)) {
        goalX = this.ballPos.x;
        goalZ = this.ballPos.z;
        if (distToBall < 2.8 && this.ballPos.y > 1.2) {
          forceSpeedMul = 0.45;
        } else if (this.isKickInFlight && isKickChaser) {
          forceSpeedMul = 1.24;
        }
      } else {
        const off = p.homeFormationOffset;
        goalX = THREE.MathUtils.clamp(this.ballPos.x * 0.35 + off.x, -33, 33);
        goalZ = THREE.MathUtils.clamp(this.ballPos.z - attackDir * (4.0 + off.y * 0.45), -49, 49);
      }
    } else if (teamHasBall && this.ballOwner) {
      const bo = this.ballOwner;
      const playActive = this.setPlayTimer > 0 && p.teamSide === this.possessionSide;
      const spreadDir = bo.pos.x > 3 ? -1 : 1;

      if (playActive && this.activeSetPlay === 'crash_ball') {
        if (num === 12 || num === 8) {
          goalX = THREE.MathUtils.clamp(bo.pos.x + spreadDir * 3.5, -30, 30);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 1.4, -52, 52);
          forceSpeedMul = 1.18;
        } else if (num <= 5) {
          goalX = THREE.MathUtils.clamp(bo.pos.x + (num - 3) * 2.1, -31, 31);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 2.2, -52, 52);
        } else {
          goalX = THREE.MathUtils.clamp(bo.pos.x + p.homeFormationOffset.x * 0.65, -32, 32);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 4.4, -52, 52);
        }
      } else if (playActive && this.activeSetPlay === 'miss_loop') {
        if (num === 12) {
          goalX = THREE.MathUtils.clamp(bo.pos.x + spreadDir * 5.0, -31, 31);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 1.8, -52, 52);
          forceSpeedMul = 1.15;
        } else if (num === 13 || num === 15) {
          const slot = num === 13 ? 13.0 : 20.0;
          goalX = THREE.MathUtils.clamp(bo.pos.x + spreadDir * slot, -32, 32);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 3.2, -52, 52);
          forceSpeedMul = 1.20;
        } else if (num === 11 || num === 14) {
          goalX = p.teamSide === 'home' ? (num === 11 ? -30 : 30) : (num === 11 ? 30 : -30);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 3.2, -52, 52);
        } else {
          goalX = THREE.MathUtils.clamp(bo.pos.x + (num - 5) * 2.4, -31, 31);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 3.6, -52, 52);
        }
      } else if (playActive && this.activeSetPlay === 'wide_spin') {
        if (num >= 10) {
          const wideSlot = num === 10 ? 5.8 : num === 12 ? 12.2 : num === 13 ? 19.2 : num === 15 ? 25.5 : 30.5;
          goalX = THREE.MathUtils.clamp(bo.pos.x + spreadDir * wideSlot, -32, 32);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 3.0, -52, 52);
          forceSpeedMul = 1.22;
        } else {
          goalX = THREE.MathUtils.clamp(bo.pos.x + (num - 4) * 2.4, -30, 30);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 3.4, -52, 52);
        }
      } else if (playActive && this.activeSetPlay === 'chip_chase') {
        // Stay strictly ONSIDE behind ball carrier until ball is actually kicked!
        if (num === 11 || num === 14 || num === 13 || num === 15) {
          goalX = THREE.MathUtils.clamp(bo.pos.x + (num === 11 ? -13 : num === 14 ? 13 : 6), -31, 31);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 1.4, -52, 52);
          forceSpeedMul = 1.18;
        } else {
          goalX = THREE.MathUtils.clamp(bo.pos.x + (num - 5) * 2.4, -31, 31);
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 3.2, -52, 52);
        }
      } else if (num === 9) {
        // #9 Scrum-half shadows closely on inside hip to clear every breakdown instantly
        goalX = THREE.MathUtils.clamp(bo.pos.x + (bo.pos.x > 0 ? -1.9 : 1.9), -32, 32);
        goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 2.3, -52, 52);
      } else if (num <= 3) {
        // #1, #2, #3 Front Row pod closely guards ruck/contact lane behind carrier
        goalX = THREE.MathUtils.clamp(bo.pos.x + (num - 2) * 2.4, -31, 31);
        goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 2.1, -52, 52);
      } else if (num === 4 || num === 5) {
        // #4, #5 Locks operate as second-wave forward pod either shoulder
        goalX = THREE.MathUtils.clamp(bo.pos.x + (num === 4 ? -4.8 : 4.8), -31, 31);
        goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 3.0, -52, 52);
      } else if (num === 6 || num === 7) {
        // #6 Blindside & #7 Openside Flankers run tight link/breakdown support hips
        const flankSide = num === 6 ? -spreadDir * 3.6 : spreadDir * 3.8;
        goalX = THREE.MathUtils.clamp(bo.pos.x + flankSide, -32, 32);
        goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 2.2, -52, 52);
      } else if (num === 8) {
        // #8 Number Eight trails off carrier shoulder as heavy strike runner
        goalX = THREE.MathUtils.clamp(bo.pos.x + spreadDir * 2.6, -31, 31);
        goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 2.8, -52, 52);
      } else if (num === 10) {
        // #10 Fly-half holds first-receiver pocket ready to orchestrate
        goalX = THREE.MathUtils.clamp(bo.pos.x + spreadDir * 6.5, -31, 31);
        goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 3.3, -52, 52);
      } else if (num === 12 || num === 13) {
        // #12 Inside & #13 Outside Centres run staggered outside attack lines
        const centreSlot = num === 12 ? 12.6 : 19.2;
        goalX = THREE.MathUtils.clamp(bo.pos.x + spreadDir * centreSlot, -31.5, 31.5);
        goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * (num === 12 ? 4.3 : 5.4), -52, 52);
      } else if (num === 11 || num === 14) {
        // #11 Left Wing & #14 Right Wing maintain full 5m touchline width
        const wingX = num === 11 ? -29.5 : 29.5;
        goalX = p.teamSide === 'home' ? wingX : -wingX;
        goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 4.0, -52, 52);
      } else {
        // #15 Fullback chimes behind outside channel / sweeps counter
        goalX = THREE.MathUtils.clamp(bo.pos.x * 0.45 + spreadDir * 14.0, -31, 31);
        goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 8.2, -52, 52);
      }
    } else if (this.ballOwner) {
      // SOLID STRUCTURED RUGBY DEFENSE: Ball-relative dynamic positional wall + 2-man tackle pinch + #15 cover sweep!
      const bo = this.ballOwner;
      const distToCarrier = p.pos.distanceTo(bo.pos);
      const carrierAheadOfLine = (p.pos.z - bo.pos.z) * attackDir > 1.8;

      let closerDefs = 0;
      for (const mate of this.players) {
        if (mate === p || mate.teamSide !== p.teamSide || !mate.isOnField || mate.redCarded || mate.yellowCardTimer > 0) continue;
        if (mate.profile.positionNumber === 15) continue;
        if (mate.pos.distanceToSquared(bo.pos) < distToCarrier * distToCarrier) closerDefs++;
      }

      const blitzOffset = teamTactics.defenseLineSpeed === 'blitz' ? 2.2 : teamTactics.defenseLineSpeed === 'drift' ? 3.8 : 3.0;
      const lineZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * blitzOffset, -51, 51);
      const isPrimaryTackler = closerDefs < 2 && distToCarrier < 11.5;

      if (num === 15) {
        // #15 Fullback sweeps deep backfield covering kicks & shoots up only on clean break or < 13m
        goalX = THREE.MathUtils.clamp(bo.pos.x * 0.70, -26, 26);
        goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 14.5, -54, 54);
        if (distToCarrier < 12.8 || carrierAheadOfLine) {
          goalX = THREE.MathUtils.clamp(bo.pos.x + bo.vel.x * 0.25, -34, 34);
          goalZ = THREE.MathUtils.clamp(bo.pos.z + bo.vel.z * 0.25, -55, 55);
          forceSpeedMul = 1.28;
        }
      } else if (isPrimaryTackler) {
        // 2 nearest defenders shoot forward to chop tackle the ball carrier
        goalX = THREE.MathUtils.clamp(bo.pos.x + bo.vel.x * 0.20, -34, 34);
        goalZ = THREE.MathUtils.clamp(bo.pos.z + bo.vel.z * 0.20, -55, 55);
        forceSpeedMul = distToCarrier > 4.5 ? 1.18 : distToCarrier >= 2.4 ? 0.84 : 1.15;
        if (distToCarrier < 2.6 && p.actionTimer <= 0 && Math.random() < 0.28) {
          p.actionTimer = 0.44;
          p.actionDuration = 0.44;
          p.pose = 'tackle';
          _v3.set(goalX - p.pos.x, 0, goalZ - p.pos.z).normalize();
          p.vel.copy(_v3).multiplyScalar(15.4);
          p.facing = Math.atan2(p.vel.x, p.vel.z);
          return;
        }
      } else {
        // Ball-relative "Number-Up" Defensive Wall spanning tight pillars, blind/open flankers, midfield centres & wing edges
        const openSideSign = bo.pos.x >= 0 ? -1 : 1;
        if (num === 11 || num === 14) {
          const edgeSign = (num === 11 ? -1 : 1) * (p.teamSide === 'home' ? 1 : -1);
          goalX = THREE.MathUtils.clamp(bo.pos.x * 0.25 + edgeSign * 24.5, -32.5, 32.5);
        } else if (num === 9) {
          // #9 Scrum-half acts as defensive bootleg/pillar sweeper right behind the gain-line
          goalX = THREE.MathUtils.clamp(bo.pos.x - openSideSign * 1.2, -32, 32);
        } else if (num === 10 || num === 12 || num === 13) {
          const midIdx = num === 10 ? 1 : num === 12 ? 2 : 3;
          goalX = THREE.MathUtils.clamp(bo.pos.x + openSideSign * (4.5 + midIdx * 5.2), -32, 32);
        } else if (num === 6 || num === 7) {
          const flankX = num === 6 ? -openSideSign * 6.5 : openSideSign * 5.8;
          goalX = THREE.MathUtils.clamp(bo.pos.x + flankX, -32, 32);
        } else {
          // #1, #2, #3, #4, #5, #8 Tight pillar wall anchored directly across the ball channel
          const pillarOffsets: Record<number, number> = {
            1: -5.2,
            4: -2.6,
            2: -0.6,
            3: 0.6,
            5: 2.6,
            8: 5.2,
          };
          goalX = THREE.MathUtils.clamp(bo.pos.x + (pillarOffsets[num] ?? 0), -32, 32);
        }

        goalZ =
          num <= 5 || num === 8
            ? lineZ
            : THREE.MathUtils.clamp(lineZ - attackDir * (num === 9 ? 2.6 : 0.9), -52, 52);
        if (carrierAheadOfLine) {
          goalZ = THREE.MathUtils.clamp(bo.pos.z - attackDir * 4.5, -53, 53);
          forceSpeedMul = 1.18;
        }
      }
    }

    if (p.actionTimer > 0 && p.pose !== 'tackle' && p.pose !== 'catch') return;

    _v2.set(goalX - p.pos.x, 0, goalZ - p.pos.z);
    const dist = _v2.length();
    if (dist > 0.65) {
      _v2.divideScalar(dist);
      const defaultSpeedMul = dist > 9 ? (isForward ? 1.04 : 1.18) : dist < 2.4 ? 0.58 : 0.88;
      const speedMul = (forceSpeedMul ?? defaultSpeedMul) * fatigueFactor;
      p.vel.x = THREE.MathUtils.damp(p.vel.x, _v2.x * baseSpd * speedMul, isForward ? 7 : 10, dt);
      p.vel.z = THREE.MathUtils.damp(p.vel.z, _v2.z * baseSpd * speedMul, isForward ? 7 : 10, dt);
      const turned = dampAngle(p.facing, Math.atan2(p.vel.x, p.vel.z), 12, dt);
      p.facing = turned.angle;
      p.turnLean = THREE.MathUtils.damp(p.turnLean, THREE.MathUtils.clamp(turned.delta * 1.4, -0.35, 0.35), 10, dt);
      if (p.pose !== 'catch') {
        p.pose = speedMul > 1.03 ? 'sprint' : 'run';
      }
      if (speedMul > 1.03) {
        p.stamina = Math.max(0, p.stamina - dt * (isForward ? 8.5 : 5.5));
      } else {
        p.stamina = Math.min(100, p.stamina + dt * 5);
      }
    } else {
      p.vel.x = THREE.MathUtils.damp(p.vel.x, 0, 11, dt);
      p.vel.z = THREE.MathUtils.damp(p.vel.z, 0, 11, dt);
      const restFacing = p.teamSide === 'home' ? Math.PI : 0;
      p.facing = dampAngle(p.facing, restFacing, 10, dt).angle;
      p.turnLean = THREE.MathUtils.damp(p.turnLean, 0, 10, dt);
      if (p.pose !== 'catch') p.pose = 'idle';
      p.stamina = Math.min(100, p.stamina + dt * 11);
    }
  }

  private findPassTarget(passer: SimPlayer, dir: 'left' | 'right'): SimPlayer | null {
    const dirSign = passer.teamSide === 'home' ? (dir === 'left' ? -1 : 1) : (dir === 'left' ? 1 : -1);
    const attackDir = passer.teamSide === 'home' ? -1 : 1;
    let best: SimPlayer | null = null;
    let bestUtility = -Infinity;

    for (const mate of this.players) {
      if (mate === passer || mate.teamSide !== passer.teamSide || !mate.isOnField || mate.redCarded || mate.yellowCardTimer > 0) {
        continue;
      }
      const dx = mate.pos.x - passer.pos.x;
      const dz = (mate.pos.z - passer.pos.z) * attackDir;
      // Strict flat/backward Rugby Union pass eligibility & directional check
      if (dx * dirSign > 0.6 && dz <= 1.6) {
        const d = Math.hypot(dx, dz);
        if (d < 1.4 || d > 28) continue;
        // Prefer wide receivers in space + bonus if running miss_loop skip pass to #13/#15
        let nearestOpp = 14;
        for (const opp of this.players) {
          if (opp.teamSide === passer.teamSide || !opp.isOnField) continue;
          const od = opp.pos.distanceTo(mate.pos);
          if (od < nearestOpp) nearestOpp = od;
        }
        const skipBonus =
          this.activeSetPlay === 'miss_loop' &&
          (mate.profile.positionNumber === 13 || mate.profile.positionNumber === 15)
            ? 8
            : 0;
        const utility = nearestOpp * 1.4 - d * 0.45 + skipBonus;
        if (utility > bestUtility) {
          bestUtility = utility;
          best = mate;
        }
      }
    }
    return best;
  }

  private executePass(passer: SimPlayer, dir: 'left' | 'right'): void {
    const target = this.findPassTarget(passer, dir);
    const attackDir = passer.teamSide === 'home' ? -1 : 1;
    const dirSign = passer.teamSide === 'home' ? (dir === 'left' ? -1 : 1) : (dir === 'left' ? 1 : -1);

    passer.pose = 'pass';
    passer.actionTimer = 0.28;
    passer.actionDuration = 0.28;
    this.ballOwner = null;
    this.isPassInFlight = true;
    this.isKickInFlight = false;
    this.passGraceTimer = 0.3;
    this.passSourceTeam = passer.teamSide;
    this.passSourcePlayer = passer;
    this.passSourceZ = passer.pos.z;

    if (target) {
      const dist = passer.pos.distanceTo(target.pos);
      const flightTime = THREE.MathUtils.clamp(dist / 22, 0.16, 0.55);
      const aimX = target.pos.x + target.vel.x * flightTime * 0.55;
      // Ensure pass lands cleanly behind passer's plane so legal Rugby Union backward pass holds!
      const rawZ = target.pos.z + target.vel.z * flightTime * 0.3;
      const legalZ =
        passer.teamSide === 'home'
          ? Math.max(rawZ, passer.pos.z + 0.55)
          : Math.min(rawZ, passer.pos.z - 0.55);
      this.ballVel.set(
        (aimX - this.ballPos.x) / flightTime,
        0.5 * 9.81 * flightTime + 0.2,
        (legalZ - this.ballPos.z) / flightTime
      );
      if (passer.teamSide === 'home') {
        this.controlledPlayer = target;
      }
    } else {
      this.ballVel.set(dirSign * 15, 3.2, -attackDir * 2.5);
    }

    this.audio.playPass();
    this.commentaryText = `${passer.profile.name} (#${passer.profile.positionNumber}) fires a crisp pass ${dir}.`;
  }

  private executeTacticalKick(kicker: SimPlayer, type: 'punt' | 'grubber', aimForTouch = false): void {
    const attackDir = kicker.teamSide === 'home' ? -1 : 1;
    kicker.pose = 'kick';
    kicker.actionTimer = 0.45;
    kicker.actionDuration = 0.45;
    this.ballOwner = null;
    this.passSourcePlayer = kicker;
    this.isKickInFlight = true;
    this.isPassInFlight = false;
    this.passGraceTimer = 0.4;
    this.passSourceTeam = kicker.teamSide;

    if (type === 'punt') {
      const kickSkill = kicker.profile.attributes.kicking / 100;
      const power = 20 + kickSkill * 8;
      // Aim toward touchline when clearing or near sideline so real Lineouts occur!
      const nearTouch = aimForTouch || Math.abs(kicker.pos.x) > 16;
      const targetTouchX = kicker.pos.x >= 0 ? 37 : -37;
      const vx = nearTouch ? (targetTouchX - kicker.pos.x) * 0.72 : (kicker.pos.x > 0 ? 5.5 : -5.5);
      this.ballVel.set(vx, 12.2, attackDir * (nearTouch ? power * 0.85 : power));
      this.commentaryText = nearTouch
        ? `${kicker.profile.name} (#${kicker.profile.positionNumber}) clears toward the touchline!`
        : `${kicker.profile.name} (#${kicker.profile.positionNumber}) drives a booming tactical punt downfield!`;
    } else {
      this.ballVel.set((Math.random() - 0.5) * 3, 4.0, attackDir * 15.5);
      this.commentaryText = `${kicker.profile.name} threads a clever grubber kick behind the defensive line!`;
    }

    if (kicker.teamSide === 'home') this.stats.homeKicks++;
    else this.stats.awayKicks++;
    this.audio.playKick(0.85);
  }

  private executeDropGoal(kicker: SimPlayer): void {
    if (
      (kicker.teamSide === 'home' && kicker.pos.z <= -50) ||
      (kicker.teamSide === 'away' && kicker.pos.z >= 50)
    ) {
      this.scoreTry(kicker);
      return;
    }
    const attackDir = kicker.teamSide === 'home' ? -1 : 1;
    const targetZ = kicker.teamSide === 'home' ? -50 : 50;
    const dz = targetZ - kicker.pos.z;
    if (Math.abs(dz) > 48) {
      this.executeTacticalKick(kicker, 'punt');
      return;
    }
    kicker.pose = 'kick';
    kicker.actionTimer = 0.5;
    kicker.actionDuration = 0.5;
    this.ballOwner = null;
    this.isKickInFlight = true;
    this.kickIsGoalAttempt = true;
    this.kickGoalType = 'drop';
    this.kickShooterTeam = kicker.teamSide;
    this.passGraceTimer = 0.5;

    const flightTime = THREE.MathUtils.clamp(Math.abs(dz) / 21, 0.7, 1.9);
    const accuracyErr = (1 - kicker.profile.attributes.kicking / 100) * 3.5;
    const aimX = (Math.random() - 0.5) * accuracyErr;
    this.ballVel.set(
      (aimX - kicker.pos.x) / flightTime,
      0.5 * 9.81 * flightTime + 4.8 / flightTime,
      dz / flightTime
    );
    if (kicker.teamSide === 'home') this.stats.homeKicks++;
    else this.stats.awayKicks++;
    this.audio.playKick(0.95);
    this.commentaryText = `${kicker.profile.name} snaps a drop goal attempt at the posts!`;
    void attackDir;
  }

  private isClockExpired(): boolean {
    return (
      !this.trainingDrill &&
      !this.isTitleBackdrop &&
      this.clockSeconds >= this.settings.matchHalfMinutes * 60
    );
  }

  private executeTackle(carrier: SimPlayer, tackler: SimPlayer): void {
    this.ballOwner = null;
    this.hitstopTimer = 0.055; // Crisp 55ms impact hitstop
    this.cameraShake = 0.55;
    this.audio.playTackleImpact(0.92);

    if (tackler.teamSide === 'home') this.stats.homeTackles++;
    else this.stats.awayTackles++;
    if (this.trainingDrill === 'tackling' && tackler.teamSide === 'home') {
      this.onTrainingEvent?.(20, 'Dominant Tackle');
    }

    carrier.actionTimer = 0;
    tackler.actionTimer = 0;
    carrier.pose = 'tackled_ground';
    tackler.pose = 'tackled_ground';
    carrier.vel.set(0, 0, 0);
    tackler.vel.set(0, 0, 0);

    // Tackled inside own in-goal area -> 5-metre Scrum to attacking team (no illegal in-goal ruck)
    const inOwnInGoal =
      (carrier.teamSide === 'home' && carrier.pos.z >= 50) ||
      (carrier.teamSide === 'away' && carrier.pos.z <= -50);
    if (inOwnInGoal) {
      const fiveMetreZ = carrier.teamSide === 'home' ? 45 : -45;
      this.awardScrum(
        tackler.teamSide,
        new THREE.Vector3(THREE.MathUtils.clamp(carrier.pos.x, -25, 25), 0, fiveMetreZ),
        'Held Up / Tackled In-Goal'
      );
      return;
    }

    this.possessionSide = carrier.teamSide;
    this.ruckOrigin.copy(carrier.pos);
    this.ballPos.set(carrier.pos.x, 0.22, carrier.pos.z);

    this.phase = 'TACKLE_GROUND';
    this.phaseTimer = 0.28;
    this.commentaryText = `Big hit by ${tackler.profile.name} on ${carrier.profile.name}! Ruck forming.`;
  }

  private updateTackleGround(dt: number): void {
    this.phaseTimer -= dt;
    for (const p of this.players) {
      if (!p.isOnField || p.redCarded || p.yellowCardTimer > 0) continue;
      if (p.pose === 'tackled_ground') {
        p.animPhase += dt * 4;
        animatePlayerPose(p.rig, 'tackled_ground', p.animPhase, false, 0.2);
      }
    }
    if (this.phaseTimer <= 0) {
      // Transition cleanly into Rugby Union Ruck
      const carrier = this.getTeamPlayers(this.possessionSide === 'away' ? 'away' : 'home')
        .sort((a, b) => a.pos.distanceToSquared(this.ruckOrigin) - b.pos.distanceToSquared(this.ruckOrigin))[0];
      if (carrier) {
        this.setupRuck(carrier);
      } else {
        this.phase = 'OPEN_PLAY';
      }
    }
  }

  private setupRuck(tackledPlayer: SimPlayer): void {
    this.phase = 'RUCK';
    this.phaseTimer = 1.65;
    this.phaseCount++;
    this.ruckOrigin.copy(tackledPlayer.pos);
    this.ruckControl = tackledPlayer.teamSide === 'home' ? 0.35 : -0.35;
    this.ruckWinner = tackledPlayer.teamSide;
    this.ruckPenaltyChecked = false;

    // Show offside line at ruck hindmost foot
    this.offsideLineMesh.visible = true;
    this.offsideLineMesh.position.z = this.ruckOrigin.z;
    this.commentaryText = `Phase ${this.phaseCount} breakdown! Flankers and tight five race into the ruck.`;
    this.emitHud();
  }

  private updateRuck(dt: number): void {
    this.phaseTimer -= dt;
    const possSide = this.possessionSide === 'away' ? 'away' : 'home';
    const defSide: 'home' | 'away' = possSide === 'home' ? 'away' : 'home';

    // Real breakdown: Flankers (#6, #7) & nearest forwards (#8, #2, #4, #5, #1, #3) race into ruck; backs & remaining forwards set shape!
    const ruckRoleWeight = (posNum: number) =>
      posNum === 6 || posNum === 7 ? 0.42 : posNum <= 8 ? 0.65 : 2.2;

    const boundSet = new Set<SimPlayer>();
    const bindBreakdown = (side: 'home' | 'away', offsetZ: number) => {
      const list = this.getTeamPlayers(side)
        .filter((p) => p.profile.positionNumber !== 9 && p.profile.positionNumber !== 10 && p.profile.positionNumber !== 15)
        .sort((a, b) => {
          const da = a.pos.distanceToSquared(this.ruckOrigin) * ruckRoleWeight(a.profile.positionNumber);
          const db = b.pos.distanceToSquared(this.ruckOrigin) * ruckRoleWeight(b.profile.positionNumber);
          return da - db;
        })
        .slice(0, 3);
      list.forEach((p, idx) => {
        boundSet.add(p);
        const tx = this.ruckOrigin.x + (idx === 0 ? 0 : idx === 1 ? -0.78 : 0.78);
        const tz = this.ruckOrigin.z + offsetZ;
        p.pos.x = THREE.MathUtils.damp(p.pos.x, tx, 10, dt);
        p.pos.z = THREE.MathUtils.damp(p.pos.z, tz, 10, dt);
        p.facing = side === 'home' ? Math.PI : 0;
        p.pose = 'ruck_bind';
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.facing;
        animatePlayerPose(p.rig, 'ruck_bind', this.totalElapsed * 6, false, 0.7);
      });
    };

    bindBreakdown('home', 0.85);
    bindBreakdown('away', -0.85);

    // Organize ALL remaining 24 players cleanly according to position during the breakdown!
    const openSideSign = this.ruckOrigin.x > 4 ? -1 : 1;
    const alignNonRuckPlayers = (side: 'home' | 'away') => {
      const isAttack = side === possSide;
      const backSign = side === 'home' ? 1 : -1;
      for (const p of this.getTeamPlayers(side)) {
        if (boundSet.has(p)) continue;
        const num = p.profile.positionNumber;
        let tx = p.pos.x;
        let tz = p.pos.z;

        if (num === 9) {
          tx = this.ruckOrigin.x;
          tz = THREE.MathUtils.clamp(this.ruckOrigin.z + backSign * (isAttack ? 2.0 : 2.8), -52, 52);
        } else if (num === 10) {
          tx = THREE.MathUtils.clamp(this.ruckOrigin.x + openSideSign * 7.8, -29, 29);
          tz = THREE.MathUtils.clamp(this.ruckOrigin.z + backSign * (isAttack ? 4.2 : 1.6), -52, 52);
        } else if (num === 12 || num === 13) {
          const offset = num === 12 ? 14.0 : 20.5;
          tx = THREE.MathUtils.clamp(this.ruckOrigin.x + openSideSign * offset, -30, 30);
          tz = THREE.MathUtils.clamp(this.ruckOrigin.z + backSign * (isAttack ? (num === 12 ? 5.2 : 6.2) : 1.6), -52, 52);
        } else if (num === 11 || num === 14) {
          const wingX = (num === 11 ? -29.5 : 29.5) * (side === 'home' ? 1 : -1);
          tx = wingX;
          tz = THREE.MathUtils.clamp(this.ruckOrigin.z + backSign * (isAttack ? 4.6 : 1.6), -52, 52);
        } else if (num === 15) {
          tx = THREE.MathUtils.clamp(this.ruckOrigin.x * 0.65, -26, 26);
          tz = THREE.MathUtils.clamp(this.ruckOrigin.z + backSign * (isAttack ? 9.5 : 14.5), -54, 54);
        } else {
          // Guard / pillar forwards fan tightly beside the ruck
          const guardSlot = num <= 3 ? (num - 2) * 3.2 : (num - 5.5) * 2.8;
          tx = THREE.MathUtils.clamp(this.ruckOrigin.x + guardSlot, -32, 32);
          tz = THREE.MathUtils.clamp(this.ruckOrigin.z + backSign * (isAttack ? 2.8 : 1.5), -52, 52);
        }

        const moveDist = Math.hypot(tx - p.pos.x, tz - p.pos.z);
        p.pos.x = THREE.MathUtils.damp(p.pos.x, tx, 6.5, dt);
        p.pos.z = THREE.MathUtils.damp(p.pos.z, tz, 6.5, dt);
        p.facing = dampAngle(p.facing, side === 'home' ? Math.PI : 0, 10, dt).angle;
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.facing;
        p.animPhase += dt * (moveDist > 0.7 ? 7.5 : 2.5);
        animatePlayerPose(p.rig, moveDist > 0.7 ? 'run' : 'idle', p.animPhase, false, moveDist > 0.7 ? 0.55 : 0);
      }
    };

    alignNonRuckPlayers('home');
    alignNonRuckPlayers('away');

    // Real Breakdown Contest: Press F / Ruck / Space to clear out or jackal!
    if (this.input.justRuckContest || this.input.justAction) {
      this.ruckControl = THREE.MathUtils.clamp(this.ruckControl + 0.28, -1, 1);
      this.audio.playTackleImpact(0.35);
      if (possSide === 'home' && this.ruckControl > 0.55) {
        this.phaseTimer = Math.min(this.phaseTimer, 0.18);
      }
    }

    // Natural jackal/counter-ruck pressure from defending flankers & heavy forwards
    const homeFwdPower = this.getTeamPlayers('home')
      .filter((p) => p.profile.group === 'forward')
      .reduce((acc, p) => acc + p.profile.attributes.strength, 0) / 800;
    const awayFwdPower = this.getTeamPlayers('away')
      .filter((p) => p.profile.group === 'forward')
      .reduce((acc, p) => acc + p.profile.attributes.strength, 0) / 800;
    const aiPressure = (awayFwdPower - homeFwdPower) * 0.45 + (possSide === 'home' ? 0.14 : -0.14);
    this.ruckControl = THREE.MathUtils.clamp(this.ruckControl - aiPressure * dt, -1, 1);
    this.ruckWinner = this.ruckControl >= 0 ? 'home' : 'away';

    // Mid-breakdown Penalty check (Holding On / Hands in the Ruck / Not Rolling Away)
    if (!this.ruckPenaltyChecked && this.phaseTimer < 0.75) {
      this.ruckPenaltyChecked = true;
      const roll = Math.random();
      // If jackal strongly flips the breakdown, high chance of "Holding On" penalty!
      if (this.ruckWinner !== possSide && Math.abs(this.ruckControl) > 0.3 && roll < 0.42) {
        this.offsideLineMesh.visible = false;
        this.audio.playWhistle('penalty');
        this.awardPenalty(defSide, this.ruckOrigin.clone(), 'Holding On at Breakdown');
        return;
      }
      // Over-eager defending jackal pinged for Hands in the Ruck / Side Entry!
      if (roll < 0.11) {
        this.offsideLineMesh.visible = false;
        this.audio.playWhistle('penalty');
        this.awardPenalty(possSide, this.ruckOrigin.clone(), 'Hands in the Ruck');
        return;
      }
    }

    if (this.phaseTimer <= 0) {
      this.offsideLineMesh.visible = false;
      const winner = this.ruckWinner;
      if (winner === 'home') this.stats.homeRucksWon++;
      else this.stats.awayRucksWon++;

      const turnover = winner !== possSide;
      if (turnover) {
        this.commentaryText = `Turnover at the breakdown! ${winner === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName} win the jackal and steal ball!`;
        this.audio.playCrowdCheer('cheer');
      } else {
        this.commentaryText = `Phase ${this.phaseCount}: Clean presentation! Ball recycled for ${winner === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName}.`;
      }

      if (this.trainingDrill === 'ruck' && winner === 'home') {
        this.onTrainingEvent?.(25, 'Ruck Secured');
        this.phaseTimer = 1.25;
        this.ruckControl = 0.25;
        return;
      }

      this.possessionSide = winner;
      this.phase = 'OPEN_PLAY';
      this.tackleGraceTimer = 0.85;
      if (this.activeSetPlay !== 'standard') {
        this.setPlayTimer = 5.0;
      }
      const winnerSH =
        this.getTeamPlayers(winner).find((p) => p.profile.positionNumber === 9) ??
        this.getTeamPlayers(winner)[0];
      const crashTarget =
        this.activeSetPlay === 'crash_ball'
          ? this.getTeamPlayers(winner).find((p) => p.profile.positionNumber === 12 || p.profile.positionNumber === 8)
          : this.getTeamPlayers(winner).find((p) => p.profile.positionNumber === 10);

      if (winnerSH) {
        winnerSH.actionTimer = 0;
        if (turnover) {
          // Ensure winning scrum-half arrives cleanly behind the breakdown to distribute turnover ball
          winnerSH.pos.set(
            THREE.MathUtils.clamp(this.ruckOrigin.x, -32, 32),
            0,
            THREE.MathUtils.clamp(this.ruckOrigin.z + (winner === 'home' ? 1.8 : -1.8), -48, 48)
          );
          winnerSH.rig.root.position.copy(winnerSH.pos);
        }
        this.ballOwner = winnerSH;
        this.ballPos.set(winnerSH.pos.x, 1.15, winnerSH.pos.z);
        if (winner === 'home') {
          this.controlledPlayer = winnerSH;
        }
        const legalBehindPlane =
          crashTarget &&
          ((winner === 'home' && crashTarget.pos.z >= winnerSH.pos.z - 0.4) ||
            (winner === 'away' && crashTarget.pos.z <= winnerSH.pos.z + 0.4));
        if (crashTarget && legalBehindPlane && Math.abs(crashTarget.pos.x - winnerSH.pos.x) > 3.0) {
          this.executePass(winnerSH, crashTarget.pos.x < winnerSH.pos.x ? 'left' : 'right');
        }
      }
    }
  }

  private setupMaul(carrier: SimPlayer, tackler: SimPlayer): void {
    this.phase = 'MAUL';
    this.maulTimer = 2.6;
    this.ballOwner = carrier;
    this.possessionSide = carrier.teamSide;
    this.ruckOrigin.copy(carrier.pos);
    this.commentaryText = `Maul formed! ${carrier.teamSide === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName} pack drives forward!`;
    void tackler;
  }

  private updateMaul(dt: number): void {
    this.maulTimer -= dt;
    const attackDir = this.possessionSide === 'home' ? -1 : 1;
    const pushSpeed =
      this.possessionSide === 'home'
        ? this.input.justAction
          ? 4.1
          : 2.2
        : 2.0;

    // Allow player to spin ball out of maul early with Q / E!
    if (this.possessionSide === 'home' && this.ballOwner && (this.input.justPassLeft || this.input.justPassRight)) {
      this.phase = 'OPEN_PLAY';
      this.executePass(this.ballOwner, this.input.justPassLeft ? 'left' : 'right');
      return;
    }

    this.ruckOrigin.x = THREE.MathUtils.clamp(this.ruckOrigin.x, -33.5, 33.5);
    this.ruckOrigin.z = THREE.MathUtils.clamp(this.ruckOrigin.z + attackDir * pushSpeed * dt, -52, 52);
    if (this.ballOwner) {
      this.ballOwner.pos.copy(this.ruckOrigin);
      this.ballPos.set(this.ruckOrigin.x, 1.15, this.ruckOrigin.z);
    }

    // Bind nearby forwards tightly in maul wedge
    for (const p of this.players) {
      if (!p.isOnField || p.redCarded || p.yellowCardTimer > 0) continue;
      if (p.profile.group === 'forward' && p.pos.distanceToSquared(this.ruckOrigin) < 64) {
        p.pos.x = THREE.MathUtils.damp(p.pos.x, this.ruckOrigin.x + ((p.profile.positionNumber % 3) - 1) * 0.72, 6, dt);
        p.pos.z = THREE.MathUtils.damp(p.pos.z, this.ruckOrigin.z + (p.teamSide === 'home' ? 0.85 : -0.85), 6, dt);
        p.pose = 'ruck_bind';
        p.rig.root.position.copy(p.pos);
        animatePlayerPose(p.rig, 'ruck_bind', this.totalElapsed * 5.2, p === this.ballOwner, 0.75);
      }
    }

    // Check rolling maul try!
    if (
      this.ballOwner &&
      ((this.possessionSide === 'home' && this.ruckOrigin.z <= -50) ||
        (this.possessionSide === 'away' && this.ruckOrigin.z >= 50))
    ) {
      this.scoreTry(this.ballOwner);
      return;
    }

    if (this.maulTimer <= 0) {
      this.phase = 'OPEN_PLAY';
      if (this.ballOwner) {
        const dir: 'left' | 'right' = this.ballOwner.pos.x > 0 ? 'left' : 'right';
        this.executePass(this.ballOwner, dir);
      }
    }
  }

  private awardScrum(feedTeam: 'home' | 'away', origin: THREE.Vector3, reason: string): void {
    if (this.isClockExpired()) {
      this.handleHalfOrFullTime();
      return;
    }
    this.audio.playWhistle('short');
    this.setupScrum(feedTeam, origin, reason);
  }

  private setupScrum(feedTeam: 'home' | 'away', origin: THREE.Vector3, reason: string): void {
    this.phase = 'SCRUM';
    this.ballOwner = null;
    this.isPassInFlight = false;
    this.isKickInFlight = false;
    this.scrumFeedTeam = feedTeam;
    this.possessionSide = feedTeam;
    this.scrumOrigin.set(
      THREE.MathUtils.clamp(origin.x, -26, 26),
      0,
      THREE.MathUtils.clamp(origin.z, -43, 43)
    );
    this.scrumStage = 'crouch';
    this.scrumStageTimer = 0.35;
    this.scrumPushBalance = feedTeam === 'home' ? 0.1 : -0.1;
    this.refereeCall = `Scrum (${reason}) · Feed: ${feedTeam === 'home' ? this.homeTeam.code : this.awayTeam.code}`;
    this.commentaryText = `Referee awards a scrum to ${feedTeam === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName} (${reason}).`;
    this.triggerBanner('SCRUM', `${reason} · ${feedTeam === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName} Feed`, feedTeam);
    this.audio.playScrumCue(330);
    this.emitHud();
  }

  private awardPenaltyTry(team: 'home' | 'away', reason: string): void {
    this.ballOwner = null;
    this.isPassInFlight = false;
    this.isKickInFlight = false;
    this.audio.playWhistle('try');
    this.audio.playCrowdCheer('roar');
    this.crowdExcitement = 1.0;

    if (team === 'home') {
      this.stats.homeScore += 7;
      this.stats.homeTries++;
      this.stats.homeConversions++;
    } else {
      this.stats.awayScore += 7;
      this.stats.awayTries++;
      this.stats.awayConversions++;
    }

    const scorerName = team === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName;
    const restartingSide: 'home' | 'away' = team === 'home' ? 'away' : 'home';
    this.triggerBanner(
      'PENALTY TRY! · +7 PTS',
      `${scorerName} awarded Penalty Try (${reason})`,
      team
    );
    this.commentaryText = `PENALTY TRY! ${scorerName} awarded an automatic 7 points after ${reason.toLowerCase()}!`;
    this.startKickoff(restartingSide);
    this.emitHud();
  }

  private updateScrum(dt: number): void {
    this.scrumStageTimer -= dt;

    // Position 8 forwards per team in authentic 3-4-1 Rugby Union pack!
    const placePack = (side: 'home' | 'away', gap: number) => {
      const sign = side === 'home' ? 1 : -1;
      const offsets: Record<number, [number, number]> = {
        1: [-0.85 * sign, 0.7 * sign],
        2: [0, 0.7 * sign],
        3: [0.85 * sign, 0.7 * sign],
        4: [-0.45 * sign, 1.55 * sign],
        5: [0.45 * sign, 1.55 * sign],
        6: [-1.25 * sign, 1.65 * sign],
        7: [1.25 * sign, 1.65 * sign],
        8: [0, 2.35 * sign],
      };

      for (const p of this.getTeamPlayers(side)) {
        const num = p.profile.positionNumber;
        if (num <= 8) {
          const [ox, oz] = offsets[num];
          const tx = this.scrumOrigin.x + ox;
          const tz = this.scrumOrigin.z + oz + sign * gap - this.scrumPushBalance * 1.4;
          p.pos.x = THREE.MathUtils.damp(p.pos.x, tx, 10, dt);
          p.pos.z = THREE.MathUtils.damp(p.pos.z, tz, 10, dt);
          p.facing = side === 'home' ? Math.PI : 0;
          p.pose = 'scrum_bind';
          p.rig.root.position.copy(p.pos);
          p.rig.root.rotation.y = p.facing;
          animatePlayerPose(p.rig, 'scrum_bind', this.totalElapsed * 4, false, 0.5);
        } else if (num === 9) {
          const shXOffset = side === this.scrumFeedTeam ? -2.5 : 2.5;
          p.pos.x = THREE.MathUtils.damp(p.pos.x, THREE.MathUtils.clamp(this.scrumOrigin.x + shXOffset, -33, 33), 8, dt);
          p.pos.z = THREE.MathUtils.damp(p.pos.z, this.scrumOrigin.z + sign * 2.4, 8, dt);
          p.rig.root.position.copy(p.pos);
          animatePlayerPose(p.rig, 'idle', this.totalElapsed * 3, false, 0);
        } else {
          // Backline aligned wide & clear behind 5m offside line
          const backOff = this.getFormationOffset(num);
          p.pos.x = THREE.MathUtils.damp(p.pos.x, THREE.MathUtils.clamp(this.scrumOrigin.x * 0.25 + backOff.x * sign, -33, 33), 7, dt);
          p.pos.z = THREE.MathUtils.damp(p.pos.z, THREE.MathUtils.clamp(this.scrumOrigin.z + sign * (6.2 + backOff.y * 0.35), -52, 52), 7, dt);
          p.rig.root.position.copy(p.pos);
          animatePlayerPose(p.rig, 'idle', this.totalElapsed * 3, false, 0);
        }
      }
    };

    const packGap = this.scrumStage === 'crouch' ? 0.55 : this.scrumStage === 'bind' ? 0.28 : 0.0;
    placePack('home', packGap);
    placePack('away', packGap);
    this.ballPos.set(this.scrumOrigin.x, 0.22, this.scrumOrigin.z - this.scrumPushBalance * 1.4);

    if (this.scrumStage === 'crouch' && this.scrumStageTimer <= 0) {
      this.scrumStage = 'bind';
      this.scrumStageTimer = 0.35;
      this.refereeCall = 'BIND!';
      this.audio.playScrumCue(440);
    } else if (this.scrumStage === 'bind' && this.scrumStageTimer <= 0) {
      this.scrumStage = 'set';
      this.scrumStageTimer = 0.55;
      this.refereeCall = 'SET! Press SPACE to Engage!';
      this.audio.playScrumCue(587);
    } else if (this.scrumStage === 'set') {
      if (this.input.justAction) {
        this.scrumPushBalance = THREE.MathUtils.clamp(this.scrumPushBalance + 0.32, -1, 1);
        this.audio.playTackleImpact(0.75);
      }
      if (this.scrumStageTimer <= 0) {
        this.scrumStage = 'push';
        this.scrumStageTimer = 1.25;
        this.refereeCall = 'BALL IN! Mash SPACE to Push!';
        this.audio.playTackleImpact(0.85);
      }
    } else if (this.scrumStage === 'push') {
      if (this.input.justAction || this.input.justRuckContest) {
        this.scrumPushBalance = THREE.MathUtils.clamp(this.scrumPushBalance + 0.22, -1, 1);
      }
      // Opposition pushes, balanced so normal scrums exit cleanly into open running play
      const aiPush = (this.awayTeam.rating - this.homeTeam.rating) * 0.012 + 0.16;
      this.scrumPushBalance = THREE.MathUtils.clamp(this.scrumPushBalance - aiPush * dt, -1, 1);

      if (this.scrumStageTimer <= 0) {
        // Penalty Try ONLY on extreme scrum collapse inside defending 15m; elsewhere award Penalty Kick!
        if (!this.trainingDrill && this.scrumPushBalance <= -0.78) {
          this.stats.awayScrumsWon++;
          if (this.scrumOrigin.z > 35) {
            this.awardPenaltyTry('away', 'Scrum Collapse Near Try Line');
          } else {
            this.audio.playWhistle('penalty');
            this.awardPenalty('away', this.scrumOrigin.clone(), 'Scrum Collapsed');
          }
          return;
        }
        if (!this.trainingDrill && this.scrumPushBalance >= 0.85) {
          this.stats.homeScrumsWon++;
          if (this.scrumOrigin.z < -35) {
            this.awardPenaltyTry('home', 'Pack Dominance Near Try Line');
          } else {
            this.audio.playWhistle('penalty');
            this.awardPenalty('home', this.scrumOrigin.clone(), 'Scrum Dominance');
          }
          return;
        }

        const winner: 'home' | 'away' =
          this.scrumPushBalance >= -0.35 ? this.scrumFeedTeam : this.scrumFeedTeam === 'home' ? 'away' : 'home';
        if (winner === 'home') this.stats.homeScrumsWon++;
        else this.stats.awayScrumsWon++;

        if (this.trainingDrill === 'scrum') {
          this.onTrainingEvent?.(winner === 'home' ? 30 : 10, winner === 'home' ? 'Scrum Dominance' : 'Scrum Completed');
          this.setupScrum('home', new THREE.Vector3(0, 0, 0), 'Scrum Practice');
          return;
        }

        // Clean transition out to #10 Fly-half (or #8 on Crash Ball) in open space so play flows!
        this.possessionSide = winner;
        this.phase = 'OPEN_PLAY';
        this.tackleGraceTimer = 1.05;
        if (winner === 'away') {
          const aiPlays: SetPlayId[] = ['crash_ball', 'miss_loop', 'wide_spin', 'chip_chase'];
          this.activeSetPlay = aiPlays[Math.floor(Math.random() * aiPlays.length)];
          this.setPlayTimer = 5.5;
        } else if (this.activeSetPlay !== 'standard') {
          this.setPlayTimer = 5.5;
        }
        const firstReceiver =
          this.activeSetPlay === 'crash_ball'
            ? this.getTeamPlayers(winner).find((p) => p.profile.positionNumber === 8) ??
              this.getTeamPlayers(winner).find((p) => p.profile.positionNumber === 12)
            : this.getTeamPlayers(winner).find((p) => p.profile.positionNumber === 10);
        const carrier =
          firstReceiver ??
          this.getTeamPlayers(winner).find((p) => p.profile.positionNumber === 9) ??
          this.getTeamPlayers(winner)[0];
        if (carrier) {
          const sign = winner === 'home' ? 1 : -1;
          carrier.pos.set(
            THREE.MathUtils.clamp(this.scrumOrigin.x + (this.activeSetPlay === 'crash_ball' ? 2.5 : 6.5), -30, 30),
            0,
            THREE.MathUtils.clamp(this.scrumOrigin.z + sign * 4.2, -48, 48)
          );
          carrier.vel.set(0, 0, -sign * 4.5);
          this.ballOwner = carrier;
          this.ballPos.set(carrier.pos.x, 1.15, carrier.pos.z);
          if (winner === 'home') this.controlledPlayer = carrier;
          this.audio.playPass();
          this.commentaryText = `Clean heel out of the scrum! ${carrier.profile.name} takes it at speed!`;
        }
      }
    }
  }

  private setupLineout(throwingTeam: 'home' | 'away', markZ: number, sideX: number): void {
    this.phase = 'LINEOUT';
    this.ballOwner = null;
    this.isPassInFlight = false;
    this.isKickInFlight = false;
    this.lineoutTeam = throwingTeam;
    this.possessionSide = throwingTeam;
    this.lineoutMarkZ = markZ;
    this.lineoutSideX = sideX;
    this.lineoutTotalTimer = this.isTitleBackdrop ? 1.3 : throwingTeam === 'home' ? 3.2 : 1.5;
    this.lineoutStageTimer = this.lineoutTotalTimer;
    const depths: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];
    this.lineoutTargetDepth = depths[Math.floor(Math.random() * depths.length)];
    this.refereeCall = `Lineout · Hooker Throw (${throwingTeam === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName})`;
    this.triggerBanner('LINEOUT', `${throwingTeam === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName} Hooker Throw-In`, throwingTeam);
    this.emitHud();
  }

  private updateLineout(dt: number): void {
    const dirSign = this.lineoutSideX > 0 ? -1 : 1; // Inward toward pitch center
    const targetPodDist =
      this.lineoutTargetDepth === 1
        ? 7.2
        : this.lineoutTargetDepth === 2
        ? 11.2
        : this.lineoutTargetDepth === 3
        ? 15.2
        : 20.5;
    const isThrowing = this.lineoutStageTimer < 0.78;

    const arrangeTeam = (side: 'home' | 'away', zOffset: number) => {
      for (const p of this.getTeamPlayers(side)) {
        const num = p.profile.positionNumber;
        let pose: PlayerAnimPose = 'idle';
        if (num === 2 && side === this.lineoutTeam) {
          // Hooker (#2) stands on touchline throwing overhead!
          p.pos.set(this.lineoutSideX, 0, this.lineoutMarkZ);
          p.facing = Math.atan2(dirSign, 0);
          pose = 'lineout_throw';
        } else if (num >= 1 && num <= 8) {
          const slot =
            num === 1 ? 0 : num === 4 ? 1 : num === 5 ? 2 : num === 6 ? 3 : num === 7 ? 4 : num === 3 ? 5 : 6;
          const isJumping =
            isThrowing &&
            ((this.lineoutTargetDepth === 1 && num === 4) ||
              (this.lineoutTargetDepth === 2 && num === 5) ||
              (this.lineoutTargetDepth === 3 && (num === 6 || num === 8)));
          const isLifter = isThrowing && (num === 1 || num === 3);
          const liftPodDist =
            this.lineoutTargetDepth === 1 ? 7.2 : this.lineoutTargetDepth === 2 ? 11.2 : 15.2;
          const tx = isLifter
            ? this.lineoutSideX + dirSign * (liftPodDist + (num === 1 ? -1.1 : 1.1))
            : this.lineoutSideX + dirSign * (5.5 + slot * 2.0);
          p.pos.x = THREE.MathUtils.damp(p.pos.x, tx, 9, dt);
          p.pos.z = THREE.MathUtils.damp(p.pos.z, this.lineoutMarkZ + zOffset, 9, dt);
          p.facing = Math.atan2(-dirSign, 0);
          pose = isJumping ? 'lineout_jump' : isLifter ? 'catch' : 'idle';
        } else if (num === 9) {
          p.pos.x = THREE.MathUtils.damp(p.pos.x, this.lineoutSideX + dirSign * 4.5, 8, dt);
          p.pos.z = THREE.MathUtils.damp(p.pos.z, this.lineoutMarkZ + (side === 'home' ? 2.8 : -2.8), 8, dt);
          p.facing = side === 'home' ? Math.PI : 0;
        } else if (num === 15) {
          p.pos.x = THREE.MathUtils.damp(p.pos.x, 0, 7, dt);
          p.pos.z = THREE.MathUtils.damp(p.pos.z, this.lineoutMarkZ + (side === 'home' ? 15.5 : -15.5), 7, dt);
          p.facing = side === 'home' ? Math.PI : 0;
        } else {
          // Backline spreads across pitch in authentic echelon ready for Over-Top or Wide Spin!
          const backSlot = num === 10 ? 1 : num === 12 ? 2 : num === 13 ? 3 : num === 11 || num === 14 ? 5 : 4;
          const depth = 9.2 + backSlot * 1.1;
          p.pos.x = THREE.MathUtils.damp(
            p.pos.x,
            THREE.MathUtils.clamp(this.lineoutSideX + dirSign * (17 + backSlot * 5.2), -31.5, 31.5),
            7,
            dt
          );
          p.pos.z = THREE.MathUtils.damp(
            p.pos.z,
            THREE.MathUtils.clamp(this.lineoutMarkZ + (side === 'home' ? depth : -depth), -51, 51),
            7,
            dt
          );
          p.facing = side === 'home' ? Math.PI : 0;
        }
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.facing;
        animatePlayerPose(p.rig, pose, this.totalElapsed * 5.2, pose === 'lineout_throw', 0);
      }
    };

    arrangeTeam('home', 0.9);
    arrangeTeam('away', -0.9);

    // Animate ball throwing arc from #2 Hooker's hands!
    if (isThrowing) {
      const throwT = THREE.MathUtils.clamp(1 - this.lineoutStageTimer / 0.78, 0, 1);
      const startX = this.lineoutSideX;
      const endX = this.lineoutSideX + dirSign * targetPodDist;
      const arcY = 2.0 + Math.sin(throwT * Math.PI) * (this.lineoutTargetDepth === 4 ? 3.5 : 2.6);
      this.ballPos.set(THREE.MathUtils.lerp(startX, endX, throwT), arcY, this.lineoutMarkZ);
    } else {
      this.ballPos.set(this.lineoutSideX, 2.05, this.lineoutMarkZ);
    }

    if (this.lineoutTeam === 'home' && this.input.lineoutChoice && this.lineoutStageTimer > 0.78) {
      this.lineoutTargetDepth = this.input.lineoutChoice;
      this.lineoutStageTimer = 0.78;
      this.audio.playPass();
    }

    this.lineoutStageTimer -= dt;
    if (this.lineoutStageTimer <= 0) {
      const stealChance = this.lineoutTeam === 'home' ? 0.14 : 0.20;
      const winner: 'home' | 'away' =
        Math.random() < stealChance
          ? this.lineoutTeam === 'home'
            ? 'away'
            : 'home'
          : this.lineoutTeam;

      if (winner === 'home') this.stats.homeLineoutsWon++;
      else this.stats.awayLineoutsWon++;

      if (this.trainingDrill === 'lineout') {
        this.onTrainingEvent?.(winner === 'home' ? 25 : 10, winner === 'home' ? 'Clean Lineout Take' : 'Lineout Contested');
        this.setupLineout('home', 0, 35);
        return;
      }

      this.possessionSide = winner;
      this.phase = 'OPEN_PLAY';
      this.tackleGraceTimer = 1.0;
      if (winner === 'away') {
        const aiPlays: SetPlayId[] = ['crash_ball', 'miss_loop', 'wide_spin', 'chip_chase'];
        this.activeSetPlay = aiPlays[Math.floor(Math.random() * aiPlays.length)];
        this.setPlayTimer = 5.2;
      } else if (this.activeSetPlay !== 'standard') {
        this.setPlayTimer = 5.2;
      }

      const receiver =
        this.lineoutTargetDepth === 4
          ? this.getTeamPlayers(winner).find((p) => p.profile.positionNumber === 10 || p.profile.positionNumber === 12)
          : this.getTeamPlayers(winner).find((p) => p.profile.positionNumber === 10) ??
            this.getTeamPlayers(winner).find((p) => p.profile.positionNumber === 9);
      const finalRecv = receiver ?? this.getTeamPlayers(winner)[0];
      if (finalRecv) {
        this.ballOwner = finalRecv;
        this.ballPos.set(finalRecv.pos.x, 1.15, finalRecv.pos.z);
        if (winner === 'home') this.controlledPlayer = finalRecv;
      }
      this.audio.playPass();
      this.commentaryText =
        this.lineoutTargetDepth === 4
          ? `Hooker throws long over the top! ${winner === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName} attack at pace!`
          : `Clean lineout take off the top! ${winner === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName} spin it wide!`;
    }
  }

  private awardPenalty(team: 'home' | 'away', origin: THREE.Vector3, reason: string): void {
    this.phase = 'PENALTY_CHOICE';
    this.ballOwner = null;
    this.penaltyTeam = team;
    this.penaltyReason = reason;
    this.penaltyOrigin.copy(origin);
    this.possessionSide = team;
    if (team === 'home') this.stats.awayPenaltiesConceded++;
    else this.stats.homePenaltiesConceded++;

    this.phaseTimer = team === 'away' ? 1.8 : 8.0;
    this.refereeCall = `Penalty to ${team === 'home' ? this.homeTeam.code : this.awayTeam.code} · ${reason}`;
    this.commentaryText = `Penalty awarded to ${team === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName} (${reason}).`;
    this.triggerBanner('PENALTY', `${reason} · ${team === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName}`, team);
    this.emitHud();
  }

  private updatePenaltyChoice(dt: number): void {
    this.phaseTimer -= dt;
    let choice = this.input.penaltyChoice;

    if ((this.penaltyTeam === 'away' || this.isTitleBackdrop) && this.phaseTimer <= (this.isTitleBackdrop ? 7.2 : 0)) {
      const targetZ = this.penaltyTeam === 'home' ? -50 : 50;
      const distToPosts = Math.abs(targetZ - this.penaltyOrigin.z);
      choice = distToPosts < 42 ? 'posts' : Math.random() < 0.6 ? 'touch' : 'tap';
    } else if (this.penaltyTeam === 'home' && this.phaseTimer <= 0 && !choice) {
      choice = 'tap';
    }

    if (!choice) return;

    if (choice === 'posts') {
      this.setupPenaltyGoalKick(this.penaltyTeam, this.penaltyOrigin);
    } else if (choice === 'touch') {
      const attackDir = this.penaltyTeam === 'home' ? -1 : 1;
      const gainZ = THREE.MathUtils.clamp(this.penaltyOrigin.z + attackDir * 22, -45, 45);
      this.audio.playKick(0.9);
      this.commentaryText = `Penalty kicked to touch! Lineout to ${this.penaltyTeam === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName}.`;
      this.setupLineout(this.penaltyTeam, gainZ, 35);
    } else {
      // Tap & Go!
      this.phase = 'OPEN_PLAY';
      this.tackleGraceTimer = 0.85;
      const runner =
        this.getTeamPlayers(this.penaltyTeam).find((p) => p.profile.positionNumber === 9) ??
        this.getTeamPlayers(this.penaltyTeam)[0];
      if (runner) {
        runner.pos.set(
          THREE.MathUtils.clamp(this.penaltyOrigin.x, -31, 31),
          0,
          THREE.MathUtils.clamp(this.penaltyOrigin.z, -45, 45)
        );
        this.ballOwner = runner;
        this.ballPos.set(runner.pos.x, 1.15, runner.pos.z);
        if (this.penaltyTeam === 'home') this.controlledPlayer = runner;
      }
      this.audio.playWhistle('short');
      this.commentaryText = 'Quick tap and go!';
    }
  }

  private scoreTry(scorer: SimPlayer): void {
    const team = scorer.teamSide;
    this.ballOwner = null;
    this.isPassInFlight = false;
    this.isKickInFlight = false;
    this.audio.playWhistle('try');
    this.audio.playCrowdCheer('roar');
    this.crowdExcitement = 1.0;
    this.cameraShake = 0.45;

    if (team === 'home') {
      this.stats.homeScore += 5;
      this.stats.homeTries++;
    } else {
      this.stats.awayScore += 5;
      this.stats.awayTries++;
    }

    this.conversionTeam = team;
    this.tryScorer = scorer;
    this.kickTeePos.set(
      THREE.MathUtils.clamp(scorer.pos.x, -28, 28),
      0.16,
      team === 'home' ? -28 : 28
    );

    this.phase = 'TRY_CELEBRATION';
    this.phaseTimer = 3.1;
    scorer.pose = 'try_dive';
    scorer.vel.set(0, 0, team === 'home' ? -5.5 : 5.5);

    if (this.stadium?.confettiPoints && this.stadium.confettiVelocities) {
      const posAttr = this.stadium.confettiPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const vels = this.stadium.confettiVelocities;
      for (let i = 0; i < posAttr.count; i++) {
        const ix = i * 3;
        posAttr.setXYZ(
          i,
          scorer.pos.x + (Math.random() - 0.5) * 4,
          1.4 + Math.random() * 2.5,
          scorer.pos.z + (Math.random() - 0.5) * 4
        );
        vels[ix] = (Math.random() - 0.5) * 14;
        vels[ix + 1] = 6 + Math.random() * 9.5;
        vels[ix + 2] = (Math.random() - 0.5) * 14;
      }
      posAttr.needsUpdate = true;
      this.stadium.confettiPoints.visible = true;
      this.confettiTimer = 3.1;
    }

    this.triggerBanner(
      'TRY!',
      `${scorer.profile.name} (#${scorer.profile.positionNumber}) Dives Over! · +5 PTS`,
      team
    );
    this.commentaryText = `SENSATIONAL DIVING TRY! ${scorer.profile.name} flies through the air to ground it for ${team === 'home' ? this.homeTeam.shortName : this.awayTeam.shortName}!`;
    this.emitHud();
  }

  private updateTryCelebration(dt: number): void {
    this.phaseTimer -= dt;
    const isDiving = this.phaseTimer > 2.25;
    const scorer = this.tryScorer;

    for (const p of this.getTeamPlayers(this.conversionTeam)) {
      if (p === scorer && isDiving) {
        // Superman dive slide across the try line!
        p.pos.z = THREE.MathUtils.clamp(p.pos.z + (this.conversionTeam === 'home' ? -3.4 : 3.4) * dt, -58, 58);
        p.rig.root.position.copy(p.pos);
        p.animPhase += dt * 6;
        animatePlayerPose(p.rig, 'try_dive', p.animPhase, true, 0.9);
        this.ballPos.set(p.pos.x, 0.25, p.pos.z + (this.conversionTeam === 'home' ? -0.9 : 0.9));
      } else {
        // Teammates rush in to celebrate around the scorer!
        if (scorer && p !== scorer && p.pos.distanceTo(scorer.pos) > 3.2) {
          _v2.subVectors(scorer.pos, p.pos).setY(0).normalize();
          p.pos.addScaledVector(_v2, 6.2 * dt);
          p.facing = Math.atan2(_v2.x, _v2.z);
          p.rig.root.position.copy(p.pos);
          p.rig.root.rotation.y = p.facing;
          p.animPhase += dt * 9;
          animatePlayerPose(p.rig, 'run', p.animPhase, false, 0.8);
        } else {
          p.animPhase += dt * 4.5;
          animatePlayerPose(p.rig, 'celebrate', p.animPhase, false, 0);
        }
      }
    }

    const defSide: 'home' | 'away' = this.conversionTeam === 'home' ? 'away' : 'home';
    for (const p of this.getTeamPlayers(defSide)) {
      p.animPhase += dt * 2.5;
      animatePlayerPose(p.rig, 'idle', p.animPhase, false, 0);
    }

    if (this.phaseTimer <= 0) {
      this.tryScorer = null;
      this.setupConversion(this.conversionTeam, this.kickTeePos);
    }
  }

  private positionGoalKickPlayers(
    kickingSide: 'home' | 'away',
    teePos: THREE.Vector3,
    isConversion: boolean
  ): void {
    const kickBackSign = kickingSide === 'home' ? 1 : -1;
    const targetGoalZ = kickingSide === 'home' ? -50.4 : 50.4;
    // On conversion, defenders wait behind their try line; on penalty, 10.5m ahead of tee (clamped at try line)
    const defZ = isConversion
      ? targetGoalZ
      : kickingSide === 'home'
      ? Math.max(targetGoalZ, teePos.z - 10.5)
      : Math.min(targetGoalZ, teePos.z + 10.5);

    const kicker =
      this.getTeamPlayers(kickingSide).find((p) => p.profile.positionNumber === 10) ??
      this.getTeamPlayers(kickingSide)[0];

    let kickTeammateIdx = 0;
    let defIdx = 0;

    for (const p of this.players) {
      p.vel.set(0, 0, 0);
      p.pose = 'idle';
      p.actionTimer = 0;

      if (p === kicker) {
        p.pos.set(teePos.x, 0, THREE.MathUtils.clamp(teePos.z + kickBackSign * 3.4, -56, 56));
        p.facing = kickingSide === 'home' ? Math.PI : 0;
      } else if (p.teamSide === kickingSide) {
        // Kicking teammates line up neatly behind the tee/kicker
        const spreadX = -21 + kickTeammateIdx * 3.0;
        const rowOffset = kickTeammateIdx % 2 === 0 ? 5.8 : 7.2;
        p.pos.set(
          THREE.MathUtils.clamp(spreadX, -30, 30),
          0,
          THREE.MathUtils.clamp(teePos.z + kickBackSign * rowOffset, -55, 55)
        );
        p.facing = kickingSide === 'home' ? Math.PI : 0;
        kickTeammateIdx++;
      } else {
        // All 15 defending players lined up cleanly on their goal line (or 10m back)
        const defX = -21 + defIdx * 3.0;
        p.pos.set(THREE.MathUtils.clamp(defX, -29, 29), 0, defZ);
        p.facing = kickingSide === 'home' ? 0 : Math.PI;
        defIdx++;
      }

      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.facing;
      animatePlayerPose(p.rig, 'idle', p.animPhase, false, 0);
    }
  }

  private setupConversion(team: 'home' | 'away', teePos: THREE.Vector3): void {
    this.phase = 'CONVERSION_KICK';
    this.kickGoalType = 'conversion';
    this.conversionTeam = team;
    this.kickShooterTeam = team;
    this.kickTeePos.copy(teePos);
    this.kickAimAngle = 0;
    this.kickAimDir = 1;
    this.kickPower = 0.55;
    this.kickPowerDir = 1;
    this.kickStep = 'aim';
    this.phaseTimer = team === 'away' ? 1.4 : 15;
    this.ballPos.copy(this.kickTeePos);
    this.ballVel.set(0, 0, 0);
    this.positionGoalKickPlayers(team, teePos, true);
    this.emitHud();
  }

  private setupPenaltyGoalKick(team: 'home' | 'away', origin: THREE.Vector3): void {
    const tee = new THREE.Vector3(
      THREE.MathUtils.clamp(origin.x, -26, 26),
      0.16,
      THREE.MathUtils.clamp(origin.z, -40, 40)
    );
    this.setupConversion(team, tee);
    this.kickGoalType = 'penalty';
    this.positionGoalKickPlayers(team, tee, false);
  }

  private updateConversionKick(dt: number): void {
    const kicker =
      this.getTeamPlayers(this.conversionTeam).find((p) => p.profile.positionNumber === 10) ??
      this.getTeamPlayers(this.conversionTeam)[0];

    for (const p of this.players) {
      if (!p.isOnField || p.redCarded || p.yellowCardTimer > 0) continue;
      if (p === kicker && this.kickStep === 'flight') {
        p.animPhase += dt * 10;
        p.pos.x = THREE.MathUtils.damp(p.pos.x, this.kickTeePos.x, 12, dt);
        p.pos.z = THREE.MathUtils.damp(
          p.pos.z,
          this.kickTeePos.z + (this.conversionTeam === 'home' ? 0.5 : -0.5),
          12,
          dt
        );
        p.rig.root.position.copy(p.pos);
        animatePlayerPose(p.rig, 'kick', p.animPhase, false, 0.85);
      } else {
        p.animPhase += dt * 2.5;
        animatePlayerPose(p.rig, 'idle', p.animPhase, false, 0);
      }
    }

    if (this.kickStep === 'aim') {
      this.kickAimAngle += this.kickAimDir * dt * 1.45;
      if (this.kickAimAngle > 1) {
        this.kickAimAngle = 1;
        this.kickAimDir = -1;
      } else if (this.kickAimAngle < -1) {
        this.kickAimAngle = -1;
        this.kickAimDir = 1;
      }

      if (this.conversionTeam === 'home' && !this.isTitleBackdrop && this.input.justAction) {
        this.kickStep = 'power';
      } else if (this.conversionTeam === 'away' || this.isTitleBackdrop) {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= (this.isTitleBackdrop ? 13.8 : 0)) {
          this.launchSetPieceGoalKick((Math.random() - 0.5) * 0.28, 0.78);
        }
      }
    } else if (this.kickStep === 'power') {
      this.kickPower += this.kickPowerDir * dt * 1.65;
      if (this.kickPower > 1) {
        this.kickPower = 1;
        this.kickPowerDir = -1;
      } else if (this.kickPower < 0.25) {
        this.kickPower = 0.25;
        this.kickPowerDir = 1;
      }
      if (this.input.justAction) {
        this.launchSetPieceGoalKick(this.kickAimAngle, this.kickPower);
      }
    } else if (this.kickStep === 'flight') {
      this.ballVel.y -= 9.81 * dt;
      const windRad = THREE.MathUtils.degToRad(this.windDirDeg);
      this.ballVel.x += Math.cos(windRad) * this.windSpeed * 0.16 * dt;
      this.ballVel.z += Math.sin(windRad) * this.windSpeed * 0.16 * dt;
      this.ballPos.addScaledVector(this.ballVel, dt);
      this.ballMesh.rotation.x += dt * 12;

      const targetZ = this.conversionTeam === 'home' ? -50 : 50;
      const crossed =
        this.conversionTeam === 'home'
          ? this.ballPos.z <= targetZ
          : this.ballPos.z >= targetZ;

      if (crossed) {
        const good = Math.abs(this.ballPos.x) <= 2.75 && this.ballPos.y >= 3.0;
        this.resolveGoalKickOutcome(good);
      } else if (this.ballPos.y <= 0.16) {
        this.resolveGoalKickOutcome(false);
      }
    }
  }

  private launchSetPieceGoalKick(aim: number, power: number): void {
    this.kickStep = 'flight';
    const targetZ = this.conversionTeam === 'home' ? -50 : 50;
    const dz = targetZ - this.kickTeePos.z;
    const speed = 15 + power * 14;
    const flightTime = THREE.MathUtils.clamp(Math.abs(dz) / speed, 0.9, 2.2);
    const targetX = aim * 8.5;
    this.ballVel.set(
      (targetX - this.kickTeePos.x) / flightTime,
      0.5 * 9.81 * flightTime + (1.4 + power * 5.4) / flightTime,
      dz / flightTime
    );
    if (this.conversionTeam === 'home') this.stats.homeKicks++;
    else this.stats.awayKicks++;
    this.audio.playKick(power);
  }

  private resolveGoalKickOutcome(good: boolean): void {
    const team = this.kickShooterTeam;
    const pts = this.kickGoalType === 'conversion' ? 2 : 3;

    if (good) {
      this.audio.playCrowdCheer('roar');
      this.crowdExcitement = 0.85;
      if (team === 'home') {
        this.stats.homeScore += pts;
        if (this.kickGoalType === 'conversion') this.stats.homeConversions++;
        else if (this.kickGoalType === 'penalty') this.stats.homePenalties++;
        else this.stats.homeDropGoals++;
      } else {
        this.stats.awayScore += pts;
        if (this.kickGoalType === 'conversion') this.stats.awayConversions++;
        else if (this.kickGoalType === 'penalty') this.stats.awayPenalties++;
        else this.stats.awayDropGoals++;
      }
      this.triggerBanner(
        'KICK GOOD!',
        `+${pts} Points (${this.kickGoalType.toUpperCase()})`,
        team
      );
      this.commentaryText = `The flags go up! Clean strike through the uprights for +${pts} points!`;
    } else {
      this.triggerBanner('KICK MISSED', 'Wide of the uprights', 'neutral');
      this.commentaryText = 'The kick drifts wide of the posts.';
    }

    if (this.trainingDrill === 'goal_kicking') {
      if (good) this.onTrainingEvent?.(30, 'Goal Kick Converted');
      this.setupConversion('home', new THREE.Vector3((Math.random() - 0.5) * 24, 0, -24));
      return;
    }

    if (this.isClockExpired()) {
      this.handleHalfOrFullTime();
      return;
    }

    if (this.kickGoalType === 'conversion' || good) {
      const restartingTeam: 'home' | 'away' = team === 'home' ? 'away' : 'home';
      this.startKickoff(restartingTeam);
    } else {
      const defendingSide: 'home' | 'away' = team === 'home' ? 'away' : 'home';
      this.setup22DropOut(defendingSide);
    }
  }

  private setup22DropOut(kickingSide: 'home' | 'away'): void {
    this.phase = 'DROP_OUT_22';
    this.ballOwner = null;
    this.isPassInFlight = false;
    this.isKickInFlight = false;
    this.possessionSide = kickingSide;
    this.phaseTimer = 0.85;
    const lineZ = kickingSide === 'home' ? 28 : -28; // Authentic 22m line
    const kickBackSign = kickingSide === 'home' ? 1 : -1;
    this.ballPos.set(0, 0.26, lineZ);
    this.ballVel.set(0, 0, 0);

    // Position all 30 players cleanly for the 22m Drop-Out
    for (const p of this.players) {
      p.vel.set(0, 0, 0);
      p.pose = 'idle';
      p.actionTimer = 0;
      const num = p.profile.positionNumber;

      if (p.teamSide === kickingSide) {
        if (num === 10) {
          p.pos.set(0, 0, lineZ + kickBackSign * 3.0);
        } else {
          const xSlot = -24 + ((num - 1) / 14) * 48;
          p.pos.set(xSlot, 0, lineZ + kickBackSign * (1.2 + (num % 3) * 0.8));
        }
        p.facing = kickingSide === 'home' ? Math.PI : 0;
      } else {
        // Receiving team positioned legally ahead across halfway / 10m receiving zones
        const off = p.homeFormationOffset;
        const recvDepth = num >= 11 ? 18 : num >= 9 ? 12 : 6.5;
        p.pos.set(
          THREE.MathUtils.clamp(kickingSide === 'home' ? off.x : -off.x, -31, 31),
          0,
          THREE.MathUtils.clamp(lineZ - kickBackSign * (10 + recvDepth), -48, 48)
        );
        p.facing = kickingSide === 'home' ? 0 : Math.PI;
      }
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.facing;
      animatePlayerPose(p.rig, 'idle', p.animPhase, false, 0);
    }

    this.emitHud();
  }

  private update22DropOut(dt: number): void {
    this.phaseTimer -= dt;
    const kickingSide: 'home' | 'away' = this.possessionSide === 'away' ? 'away' : 'home';
    const lineZ = kickingSide === 'home' ? 28 : -28;
    const kickBackSign = kickingSide === 'home' ? 1 : -1;
    const kicker =
      this.getTeamPlayers(kickingSide).find((p) => p.profile.positionNumber === 10) ??
      this.getTeamPlayers(kickingSide)[0];
    const progress = THREE.MathUtils.clamp(1 - this.phaseTimer / 0.85, 0, 1);

    for (const p of this.players) {
      if (!p.isOnField || p.redCarded || p.yellowCardTimer > 0) continue;
      if (p === kicker) {
        p.pos.set(0, 0, THREE.MathUtils.lerp(lineZ + kickBackSign * 3.0, lineZ + kickBackSign * 0.4, Math.min(1, progress / 0.82)));
        p.pose = this.phaseTimer <= 0.18 ? 'kick' : 'run';
        p.animPhase += dt * 10;
        p.rig.root.position.copy(p.pos);
        animatePlayerPose(p.rig, p.pose, p.animPhase, false, 0.8);
      } else {
        p.animPhase += dt * 2.5;
        animatePlayerPose(p.rig, 'idle', p.animPhase, false, 0);
      }
    }

    if (this.phaseTimer <= 0) {
      this.launch22DropOut(kickingSide);
    }
  }

  private launch22DropOut(kickingSide: 'home' | 'away'): void {
    this.phase = 'OPEN_PLAY';
    this.isKickInFlight = true;
    this.passGraceTimer = 0.45;
    const kicker =
      this.getTeamPlayers(kickingSide).find((p) => p.profile.positionNumber === 10) ?? null;
    this.passSourcePlayer = kicker;
    this.passSourceTeam = kickingSide;
    const attackDir = kickingSide === 'home' ? -1 : 1;
    this.ballPos.set(0, 0.55, kickingSide === 'home' ? 28 : -28);
    this.ballVel.set((Math.random() - 0.5) * 6, 11.4, attackDir * 17.5);
    this.audio.playKick(0.85);
    if (kickingSide === 'home') this.stats.homeKicks++;
    else this.stats.awayKicks++;
  }

  private updateCamera(dt: number): void {
    const focus = this.ballOwner ? this.ballOwner.pos : this.ballPos;
    const velX = this.ballOwner ? this.ballOwner.vel.x : this.ballVel.x * 0.35;
    const velZ = this.ballOwner ? this.ballOwner.vel.z : this.ballVel.z * 0.35;
    const leadX = THREE.MathUtils.clamp(velX * 0.42, -5.5, 5.5);
    const leadZ = THREE.MathUtils.clamp(velZ * 0.45, -7.5, 7.5);
    const redZone = Math.abs(focus.z) > 28;
    const tightSetPiece =
      this.phase === 'RUCK' ||
      this.phase === 'SCRUM' ||
      this.phase === 'MAUL' ||
      this.phase === 'LINEOUT';

    const desiredPos = _v1;
    const desiredTarget = _v2;

    if (this.isTitleBackdrop) {
      desiredPos.set(
        THREE.MathUtils.clamp(focus.x * 0.45 + 24, 14, 38),
        12.5,
        THREE.MathUtils.clamp(focus.z + 3, -50, 50)
      );
      desiredTarget.set(focus.x * 0.65, 1.1, focus.z);
    } else if (this.phase === 'TRY_CELEBRATION' && this.tryScorer) {
      const s = this.tryScorer.pos;
      const sideSign = s.x > 0 ? -1 : 1;
      desiredPos.set(
        s.x + sideSign * 5.4,
        2.5,
        THREE.MathUtils.clamp(s.z + (this.conversionTeam === 'home' ? 5.4 : -5.4), -56, 56)
      );
      desiredTarget.set(s.x, 1.0, s.z);
    } else if (this.phase === 'CONVERSION_KICK') {
      const behindSign = this.conversionTeam === 'home' ? 1 : -1;
      desiredPos.set(this.kickTeePos.x * 0.9, 2.9, this.kickTeePos.z + behindSign * 8.2);
      desiredTarget.set(0, 3.6, this.conversionTeam === 'home' ? -50 : 50);
    } else if (this.cameraMode === 'broadcast') {
      const zoomDist = this.isKickInFlight ? 27.5 : tightSetPiece ? 18.0 : redZone ? 20.5 : 22.8;
      const zoomHeight = this.isKickInFlight ? 14.2 : tightSetPiece ? 9.4 : redZone ? 10.6 : 11.8;
      desiredPos.set(
        THREE.MathUtils.clamp(focus.x * 0.54 + zoomDist, 14, 42),
        zoomHeight,
        THREE.MathUtils.clamp(focus.z + leadZ * 0.55 + 2.4, -52, 52)
      );
      desiredTarget.set(
        focus.x * 0.84 + leadX * 0.35,
        1.05 + Math.min(2.0, focus.y * 0.25),
        focus.z + leadZ * 0.45
      );
    } else if (this.cameraMode === 'follow') {
      const dir = this.possessionSide === 'away' ? -1 : 1;
      const zoomDist = tightSetPiece ? 8.2 : redZone ? 9.5 : 11.0;
      const zoomHeight = tightSetPiece ? 4.8 : 5.8;
      desiredPos.set(focus.x * 0.8 + leadX * 0.2, zoomHeight, focus.z + dir * zoomDist);
      desiredTarget.set(focus.x + leadX * 0.35, 1.15, focus.z - dir * 5.2 + leadZ * 0.3);
    } else if (this.cameraMode === 'tactical') {
      desiredPos.set(
        THREE.MathUtils.clamp(focus.x * 0.4 + 21, 12, 34),
        22,
        THREE.MathUtils.clamp(focus.z + leadZ * 0.4, -44, 44)
      );
      desiredTarget.set(focus.x * 0.5, 0.5, focus.z + leadZ * 0.3);
    } else {
      desiredPos.set(focus.x + 5.2, 2.6, focus.z + 5.8);
      desiredTarget.set(focus.x + leadX * 0.25, 1.15, focus.z + leadZ * 0.25);
    }

    this.camPosCurrent.x = THREE.MathUtils.damp(this.camPosCurrent.x, desiredPos.x, 6.2, dt);
    this.camPosCurrent.y = THREE.MathUtils.damp(this.camPosCurrent.y, desiredPos.y, 6.2, dt);
    this.camPosCurrent.z = THREE.MathUtils.damp(this.camPosCurrent.z, desiredPos.z, 6.2, dt);

    this.camTargetCurrent.x = THREE.MathUtils.damp(this.camTargetCurrent.x, desiredTarget.x, 8.0, dt);
    this.camTargetCurrent.y = THREE.MathUtils.damp(this.camTargetCurrent.y, desiredTarget.y, 8.0, dt);
    this.camTargetCurrent.z = THREE.MathUtils.damp(this.camTargetCurrent.z, desiredTarget.z, 8.0, dt);

    // Dynamic action FOV: closer hero framing, subtle zoom-in on set pieces & wider peripheral view on kicks
    let targetFov = 42;
    if (this.phase === 'TRY_CELEBRATION') targetFov = 38;
    else if (this.isKickInFlight) targetFov = 46;
    else if (this.input.sprintHeld && this.ballOwner?.teamSide === 'home') targetFov = 45;
    else if (tightSetPiece) targetFov = 37;
    else if (redZone) targetFov = 39;

    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 4.5, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.cameraShake > 0.01) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
      _v3.set(
        (Math.random() - 0.5) * this.cameraShake,
        (Math.random() - 0.5) * this.cameraShake,
        0
      );
      this.camera.position.copy(this.camPosCurrent).add(_v3);
    } else {
      this.camera.position.copy(this.camPosCurrent);
    }
    this.camera.lookAt(this.camTargetCurrent);
  }

  private emitHud(): void {
    const cp = this.controlledPlayer;
    const territoryPercentHome = Math.round(
      THREE.MathUtils.clamp(((50 - this.ballPos.z) / 100) * 100, 5, 95)
    );
    const homeBest = this.getTeamPlayers('home')[8] ?? this.getTeamPlayers('home')[0];
    const awayBest = this.getTeamPlayers('away')[8] ?? this.getTeamPlayers('away')[0];
    const potm =
      this.stats.homeScore >= this.stats.awayScore
        ? `${homeBest?.profile.name ?? 'Hilton Mudariki'} (${this.homeTeam.code})`
        : `${awayBest?.profile.name ?? 'Siya Kolisi'} (${this.awayTeam.code})`;

    this.onHudUpdate({
      phase: this.phase,
      half: this.half,
      clockSeconds: this.clockSeconds,
      halfDurationSeconds: this.settings.matchHalfMinutes * 60,
      possessionSide: this.possessionSide,
      phaseCount: this.phaseCount,
      ruckControl: this.ruckControl,
      scrumStage: this.scrumStage,
      scrumPushBalance: this.scrumPushBalance,
      scrumTimingWindow: this.scrumStage === 'set' || this.scrumStage === 'push',
      lineoutTeam: this.lineoutTeam,
      lineoutMarkZ: this.lineoutMarkZ,
      penaltyTeam: this.penaltyTeam,
      penaltyReason: this.penaltyReason,
      conversionTeam: this.conversionTeam,
      kickAimAngle: this.kickAimAngle,
      kickPower: this.kickPower,
      kickStep: this.kickStep,
      windSpeed: this.windSpeed,
      windDirDeg: this.windDirDeg,
      advantageTeam: this.advantageTeam,
      advantageReason: this.advantageReason,
      controlledPlayerName: cp ? `${cp.profile.name} · ${cp.profile.positionName}` : '',
      controlledPlayerNumber: cp?.profile.positionNumber ?? 0,
      controlledPlayerStamina: cp?.stamina ?? 100,
      ballCarrierName: this.ballOwner ? `${this.ballOwner.profile.name} (#${this.ballOwner.profile.positionNumber} ${this.ballOwner.profile.positionName})` : '',
      ballCarrierTeam: this.ballOwner?.teamSide ?? 'none',
      territoryPercentHome,
      commentaryText: this.commentaryText,
      refereeCall: this.refereeCall,
      stats: { ...this.stats },
      cameraMode: this.cameraMode,
      fps: this.currentFps,
      bannerEvent: this.bannerEvent,
      playerOfTheMatch: potm,
      activeSetPlay: this.activeSetPlay,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.clearPlayers();
    this.stadium?.dispose();
    this.ballMesh.geometry.dispose();
    this.ballTexture.dispose();
    (this.ballMesh.material as THREE.Material).dispose();
    this.ballShadow.geometry.dispose();
    (this.ballShadow.material as THREE.Material).dispose();
    this.offsideLineMesh.geometry.dispose();
    (this.offsideLineMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
