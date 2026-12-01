import {
  CareerProfile,
  GameSettings,
  SaveState,
  TournamentFixture,
  TournamentStanding,
  TournamentState,
} from '../types/rugby';
import { POSITION_NAMES } from './teams';

const STORAGE_KEY = 'malachi_rugby_league_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  resolution: '1080p',
  quality: 'medium',
  targetFps: 60,
  dynamicResolution: true,
  shadows: true,
  crowdQuality: 'high',
  antiAliasing: true,
  audioMasterMuted: false,
  audioCommentary: 0.8,
  audioCrowd: 0.75,
  audioEffects: 0.85,
  audioMusic: 0.45,
  audioAnnouncements: 0.75,
  touchControlsEnabled: 'auto',
  controlScheme: 'beginner',
  buttonScale: 1.0,
  sensitivity: 1.0,
  autoSwitchDefender: true,
  vibration: true,
  matchHalfMinutes: 2,
  weather: 'clear',
  timeOfDay: 'dusk',
};

export const DEFAULT_CAREER: CareerProfile = {
  playerName: 'Malachi Dube',
  positionNumber: 10,
  appearance: {
    skinTone: '#5D3723',
    hairColor: '#181412',
    hairStyle: 'fade',
    heightScale: 1.01,
    bulkScale: 0.98,
    bootColor: '#EAB308',
  },
  stage: 'school',
  clubName: 'Prince Edward Tigers',
  seasonWeek: 1,
  overall: 68,
  potential: 95,
  xp: 0,
  matchesPlayed: 0,
  triesScored: 0,
  tacklesMade: 0,
  trophiesWon: 0,
  activeSponsorId: 'vusani_youth_movement',
  attributes: {
    speed: 74,
    acceleration: 75,
    passing: 73,
    kicking: 74,
    tackling: 64,
    strength: 63,
    stamina: 72,
    agility: 74,
    handling: 73,
    positioning: 70,
    decisionMaking: 71,
    jumping: 62,
    scrummaging: 52,
    lineout: 54,
    defensiveAwareness: 66,
  },
  completedMilestones: [],
};

function createStandings(teamIds: string[]): TournamentStanding[] {
  return teamIds.map((teamId) => ({
    teamId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    bonusPoints: 0,
    tablePoints: 0,
  }));
}

function createRoundRobinFixtures(
  tournamentId: string,
  teamIds: string[]
): TournamentFixture[] {
  const fixtures: TournamentFixture[] = [];
  let idx = 1;
  for (let i = 0; i < teamIds.length; i++) {
    for (let j = i + 1; j < teamIds.length; j++) {
      fixtures.push({
        id: `${tournamentId}_f${idx++}`,
        round: `Round ${Math.ceil((idx - 1) / Math.max(1, Math.floor(teamIds.length / 2)))}`,
        homeTeamId: teamIds[i],
        awayTeamId: teamIds[j],
        played: false,
      });
    }
  }
  return fixtures;
}

export function createInitialTournaments(): Record<string, TournamentState> {
  const africanGoldCupTeams = [
    'zimbabwe',
    'south_africa',
    'kenya',
    'namibia',
    'uganda',
    'tunisia',
    'senegal',
    'madagascar',
  ];
  const africaShieldTeams = [
    'zimbabwe',
    'uganda',
    'namibia',
    'ivory_coast',
    'morocco',
    'senegal',
  ];
  const zimClubLeagueTeams = [
    'harare_sports_club',
    'old_georgians',
    'old_hararians',
    'matabeleland_warriors',
    'pitbulls_harare',
    'mutare_sports_club',
  ];
  const zimSchoolsLeagueTeams = [
    'prince_edward',
    'st_georges',
    'falcon_college',
    'peterhouse',
    'churchill',
    'st_johns',
    'cbc_bulawayo',
    'lomagundi',
  ];
  const worldCupTeams = [
    'zimbabwe',
    'south_africa',
    'new_zealand',
    'england',
    'france',
    'kenya',
    'namibia',
    'uganda',
  ];

  return {
    african_cup: {
      id: 'african_cup',
      name: 'Rugby Africa Gold Cup',
      type: 'african_cup',
      standings: createStandings(africanGoldCupTeams),
      fixtures: createRoundRobinFixtures('af', africanGoldCupTeams),
    },
    zim_club_league: {
      id: 'zim_club_league',
      name: 'Zimbabwe National Club League',
      type: 'zim_clubs',
      standings: createStandings(zimClubLeagueTeams),
      fixtures: createRoundRobinFixtures('zc', zimClubLeagueTeams),
    },
    zim_schools_league: {
      id: 'zim_schools_league',
      name: 'Zimbabwe Schools Rugby League',
      type: 'zim_schools',
      standings: createStandings(zimSchoolsLeagueTeams),
      fixtures: createRoundRobinFixtures('zs', zimSchoolsLeagueTeams),
    },
    africa_challenge: {
      id: 'africa_challenge',
      name: 'Africa Continental Shield',
      type: 'african_cup',
      standings: createStandings(africaShieldTeams),
      fixtures: createRoundRobinFixtures('as', africaShieldTeams),
    },
    world_cup: {
      id: 'world_cup',
      name: 'Rugby World Cup Finals',
      type: 'world_cup',
      standings: createStandings(worldCupTeams),
      fixtures: createRoundRobinFixtures('wc', worldCupTeams),
    },
  };
}

export function createDefaultSaveState(): SaveState {
  return {
    version: 1,
    lastSavedAt: new Date().toISOString(),
    credits: 600,
    unlockedItems: ['kit_classic', 'boots_obsidian', 'celebration_fistpump'],
    equippedKitStyle: 'kit_classic',
    equippedBootColor: '#EAB308',
    career: { ...DEFAULT_CAREER },
    tournaments: createInitialTournaments(),
    lifetimeStats: {
      matchesPlayed: 0,
      wins: 0,
      triesScored: 0,
      conversionsMade: 0,
      penaltiesKicked: 0,
      dropGoalsMade: 0,
      tacklesMade: 0,
    },
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadSaveState(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSaveState();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const defaults = createDefaultSaveState();
    const savedTourneys = parsed.tournaments ?? {};
    const mergedTourneys: Record<string, TournamentState> = { ...defaults.tournaments };
    for (const key of Object.keys(defaults.tournaments)) {
      const existing = savedTourneys[key];
      if (existing && existing.standings.length >= defaults.tournaments[key].standings.length) {
        mergedTourneys[key] = existing;
      }
    }
    const rawSettings = (parsed.settings ?? {}) as Partial<GameSettings> & { resolution?: string };
    const normalizedResolution = rawSettings.resolution === '1440p' ? '1440p' : '1080p';
    return {
      ...defaults,
      ...parsed,
      career: { ...defaults.career, ...(parsed.career ?? {}) },
      settings: {
        ...defaults.settings,
        ...rawSettings,
        resolution: normalizedResolution,
      },
      lifetimeStats: { ...defaults.lifetimeStats, ...(parsed.lifetimeStats ?? {}) },
      tournaments: mergedTourneys,
      unlockedItems: Array.isArray(parsed.unlockedItems)
        ? parsed.unlockedItems
        : defaults.unlockedItems,
    };
  } catch {
    return createDefaultSaveState();
  }
}

export function persistSaveState(state: SaveState): SaveState {
  const stamped: SaveState = {
    ...state,
    lastSavedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
  } catch {
    // Storage quota or private browsing fallback — keep in-memory state safely
  }
  return stamped;
}

export function getCareerStageLabel(stage: CareerProfile['stage']): {
  title: string;
  subtitle: string;
  teamId: string;
  opponentId: string;
  nextStage?: CareerProfile['stage'];
  matchesRequired: number;
} {
  switch (stage) {
    case 'school':
      return {
        title: 'Stage 1 · Zimbabwe School Rugby',
        subtitle: "Prince Edward School · Inter-School Rivalries vs St George's",
        teamId: 'prince_edward',
        opponentId: 'st_georges',
        nextStage: 'club',
        matchesRequired: 2,
      };
    case 'club':
      return {
        title: 'Stage 2 · Zimbabwe Club Rugby',
        subtitle: 'Harare Sports Club vs Old Georgians · National League',
        teamId: 'harare_sports_club',
        opponentId: 'old_georgians',
        nextStage: 'pro',
        matchesRequired: 4,
      };
    case 'pro':
      return {
        title: 'Stage 3 · International Pro Rugby',
        subtitle: 'Old Georgians XV · Continental Cup Invitational',
        teamId: 'old_georgians',
        opponentId: 'uganda',
        nextStage: 'international',
        matchesRequired: 6,
      };
    case 'international':
      return {
        title: 'Stage 4 · Zimbabwe Sables Test Rugby',
        subtitle: 'Zimbabwe National Team · African Cup & Test Series',
        teamId: 'zimbabwe',
        opponentId: 'kenya',
        nextStage: 'world_cup',
        matchesRequired: 8,
      };
    case 'world_cup':
      return {
        title: 'Stage 5 · Rugby World Cup',
        subtitle: 'Zimbabwe Sables vs South Africa · World Championship',
        teamId: 'zimbabwe',
        opponentId: 'south_africa',
        matchesRequired: 10,
      };
  }
}

export interface ShopItem {
  id: string;
  name: string;
  category: 'kit' | 'boots' | 'stadium' | 'celebration';
  price: number;
  description: string;
  colorSwatch: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'kit_classic',
    name: 'Sables Heritage Hoops',
    category: 'kit',
    price: 0,
    description: 'Traditional emerald and gold international test jersey.',
    colorSwatch: '#0B6E3B',
  },
  {
    id: 'kit_vusani_gold',
    name: 'Vusani Gold Edition Kit',
    category: 'kit',
    price: 450,
    description: 'Championship gold trim with emerald chevron weave.',
    colorSwatch: '#D4AF37',
  },
  {
    id: 'kit_pe_maroon',
    name: 'Prince Edward Centenary Trim',
    category: 'kit',
    price: 350,
    description: 'Schoolboy honour edition with deep maroon accents.',
    colorSwatch: '#6B1224',
  },
  {
    id: 'boots_obsidian',
    name: 'Obsidian Pro Studs',
    category: 'boots',
    price: 0,
    description: 'Lightweight carbon-plate soft-ground rugby boots.',
    colorSwatch: '#111827',
  },
  {
    id: 'boots_gold_strike',
    name: 'Malachi Gold Strike Boots',
    category: 'boots',
    price: 300,
    description: 'Metallic gold kicking boots for precision touch finders.',
    colorSwatch: '#EAB308',
  },
  {
    id: 'boots_emerald_blitz',
    name: 'Sables Emerald Sprint Boots',
    category: 'boots',
    price: 320,
    description: 'High-traction wingers boots in Zimbabwe emerald.',
    colorSwatch: '#10B981',
  },
  {
    id: 'stadium_pyro_flags',
    name: 'National Flag Banner Array',
    category: 'stadium',
    price: 400,
    description: 'Adds expanded national flag rigging around stadium stands.',
    colorSwatch: '#DC2626',
  },
  {
    id: 'celebration_fistpump',
    name: 'Champion Fist Pump',
    category: 'celebration',
    price: 0,
    description: 'Classic upright salute after grounding in-goal.',
    colorSwatch: '#38BDF8',
  },
  {
    id: 'celebration_swan_dive',
    name: 'Swan Dive Try Finish',
    category: 'celebration',
    price: 500,
    description: 'Signature full-stretch dive over the try line.',
    colorSwatch: '#F59E0B',
  },
];

export function formatPositionLabel(pos: number): string {
  return `#${pos} ${POSITION_NAMES[pos as keyof typeof POSITION_NAMES] ?? 'Utility'}`;
}
