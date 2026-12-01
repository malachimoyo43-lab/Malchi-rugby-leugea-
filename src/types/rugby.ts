export type RugbyPositionNumber =
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
  | 9 | 10 | 11 | 12 | 13 | 14 | 15;

export type PositionGroup = 'forward' | 'back';

export interface PlayerAttributes {
  speed: number;
  acceleration: number;
  passing: number;
  kicking: number;
  tackling: number;
  strength: number;
  stamina: number;
  agility: number;
  handling: number;
  positioning: number;
  decisionMaking: number;
  jumping: number;
  scrummaging: number;
  lineout: number;
  defensiveAwareness: number;
}

export type HairStyle = 'buzz' | 'fade' | 'afro' | 'dreads' | 'cornrows' | 'headband';

export interface PlayerAppearance {
  skinTone: string;
  hairColor: string;
  hairStyle: HairStyle;
  heightScale: number;
  bulkScale: number;
  bootColor: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  age: number;
  nationality: string;
  positionNumber: RugbyPositionNumber;
  positionName: string;
  group: PositionGroup;
  club: string;
  overall: number;
  potential: number;
  attributes: PlayerAttributes;
  appearance: PlayerAppearance;
  careerTries: number;
  careerTackles: number;
  careerMatches: number;
}

export interface TeamKit {
  primary: string;
  secondary: string;
  accent: string;
  shorts: string;
  socks: string;
  collar: string;
  pattern: 'hoops' | 'sash' | 'solid' | 'stripes';
}

export interface TeamTactics {
  attackWidth: 'narrow' | 'balanced' | 'wide';
  defenseLineSpeed: 'drift' | 'balanced' | 'blitz';
  kickingFrequency: 'low' | 'balanced' | 'high';
}

export interface TeamData {
  id: string;
  name: string;
  shortName: string;
  code: string;
  tier: 'school' | 'club' | 'pro' | 'international';
  country: string;
  rating: number;
  homeKit: TeamKit;
  awayKit: TeamKit;
  flagColors: [string, string, string];
  stadiumName: string;
  players: PlayerProfile[]; // 15 starters + up to 8 bench
  tactics: TeamTactics;
}

export type SetPlayId = 'standard' | 'crash_ball' | 'miss_loop' | 'wide_spin' | 'chip_chase';

export type MatchPhase =
  | 'PRE_MATCH'
  | 'KICKOFF'
  | 'OPEN_PLAY'
  | 'TACKLE_GROUND'
  | 'RUCK'
  | 'MAUL'
  | 'SCRUM'
  | 'LINEOUT'
  | 'PENALTY_CHOICE'
  | 'CONVERSION_KICK'
  | 'DROP_OUT_22'
  | 'TRY_CELEBRATION'
  | 'HALFTIME'
  | 'FULLTIME';

export type WeatherCondition = 'clear' | 'overcast' | 'rain';
export type TimeOfDay = 'day' | 'dusk' | 'night';
export type CameraMode = 'broadcast' | 'follow' | 'tactical' | 'closeup';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type ResolutionPreset = '1080p' | '1440p';
export type ControlScheme = 'beginner' | 'advanced';

export interface GameSettings {
  resolution: ResolutionPreset;
  quality: GraphicsQuality;
  targetFps: 60 | 30;
  dynamicResolution: boolean;
  shadows: boolean;
  crowdQuality: 'low' | 'high';
  antiAliasing: boolean;
  audioMasterMuted: boolean;
  audioCommentary: number;
  audioCrowd: number;
  audioEffects: number;
  audioMusic: number;
  audioAnnouncements: number;
  touchControlsEnabled: 'auto' | 'always' | 'off';
  controlScheme: ControlScheme;
  buttonScale: number;
  sensitivity: number;
  autoSwitchDefender: boolean;
  vibration: boolean;
  matchHalfMinutes: 1 | 2 | 3 | 5 | 10 | 40;
  weather: WeatherCondition;
  timeOfDay: TimeOfDay;
}

export interface MatchStats {
  homeScore: number;
  awayScore: number;
  homeTries: number;
  awayTries: number;
  homeConversions: number;
  awayConversions: number;
  homePenalties: number;
  awayPenalties: number;
  homeDropGoals: number;
  awayDropGoals: number;
  homePossessionSeconds: number;
  awayPossessionSeconds: number;
  homeTackles: number;
  awayTackles: number;
  homeMissedTackles: number;
  awayMissedTackles: number;
  homeLineBreaks: number;
  awayLineBreaks: number;
  homeKicks: number;
  awayKicks: number;
  homeRucksWon: number;
  awayRucksWon: number;
  homeScrumsWon: number;
  awayScrumsWon: number;
  homeLineoutsWon: number;
  awayLineoutsWon: number;
  homePenaltiesConceded: number;
  awayPenaltiesConceded: number;
  homeYellowCards: number;
  awayYellowCards: number;
  homeRedCards: number;
  awayRedCards: number;
}

export interface MatchHudSnapshot {
  phase: MatchPhase;
  half: 1 | 2;
  clockSeconds: number;
  halfDurationSeconds: number;
  possessionSide: 'home' | 'away' | 'none';
  phaseCount: number;
  ruckControl: number; // -1 (away) to +1 (home)
  scrumStage: 'crouch' | 'bind' | 'set' | 'push' | 'out';
  scrumPushBalance: number; // -1 to +1
  scrumTimingWindow: boolean;
  lineoutTeam: 'home' | 'away';
  lineoutMarkZ: number;
  penaltyTeam: 'home' | 'away';
  penaltyReason: string;
  conversionTeam: 'home' | 'away';
  kickAimAngle: number; // -1 to +1
  kickPower: number; // 0 to 1
  kickStep: 'aim' | 'power' | 'flight';
  windSpeed: number;
  windDirDeg: number;
  advantageTeam: 'home' | 'away' | 'none';
  advantageReason: string;
  controlledPlayerName: string;
  controlledPlayerNumber: number;
  controlledPlayerStamina: number;
  ballCarrierName: string;
  ballCarrierTeam: 'home' | 'away' | 'none';
  territoryPercentHome: number;
  commentaryText: string;
  refereeCall: string;
  stats: MatchStats;
  cameraMode: CameraMode;
  fps: number;
  bannerEvent: {
    title: string;
    subtitle: string;
    teamSide: 'home' | 'away' | 'neutral';
  } | null;
  playerOfTheMatch: string;
  activeSetPlay: SetPlayId;
}

export type CareerStageId =
  | 'school'
  | 'club'
  | 'pro'
  | 'international'
  | 'world_cup';

export interface CareerProfile {
  playerName: string;
  positionNumber: RugbyPositionNumber;
  appearance: PlayerAppearance;
  stage: CareerStageId;
  clubName: string;
  seasonWeek: number;
  overall: number;
  potential: number;
  xp: number;
  matchesPlayed: number;
  triesScored: number;
  tacklesMade: number;
  trophiesWon: number;
  activeSponsorId: string;
  attributes: PlayerAttributes;
  completedMilestones: string[];
}

export interface TournamentStanding {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  pointsFor: number;
  pointsAgainst: number;
  bonusPoints: number;
  tablePoints: number;
}

export interface TournamentFixture {
  id: string;
  round: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore?: number;
  awayScore?: number;
  played: boolean;
}

export interface TournamentState {
  id: string;
  name: string;
  type: 'african_cup' | 'world_cup' | 'zim_clubs' | 'zim_schools' | 'custom';
  standings: TournamentStanding[];
  fixtures: TournamentFixture[];
  championId?: string;
}

export interface SaveState {
  version: number;
  lastSavedAt: string;
  credits: number;
  unlockedItems: string[];
  equippedKitStyle: string;
  equippedBootColor: string;
  career: CareerProfile;
  tournaments: Record<string, TournamentState>;
  lifetimeStats: {
    matchesPlayed: number;
    wins: number;
    triesScored: number;
    conversionsMade: number;
    penaltiesKicked: number;
    dropGoalsMade: number;
    tacklesMade: number;
  };
  settings: GameSettings;
}

export type ActiveScreen =
  | 'title'
  | 'playing'
  | 'career'
  | 'tournaments'
  | 'training'
  | 'team_mgmt'
  | 'shop'
  | 'stats'
  | 'settings';

export type TrainingDrillType =
  | 'passing'
  | 'tackling'
  | 'goal_kicking'
  | 'scrum'
  | 'lineout'
  | 'ruck';
