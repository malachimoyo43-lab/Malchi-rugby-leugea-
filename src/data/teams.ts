import {
  AttackFormation,
  BadgeEmblem,
  DefensiveSystem,
  HairStyle,
  KickingStrategy,
  OverallStrategy,
  PlayerAttributes,
  PlayerProfile,
  PlayingTempo,
  PositionGroup,
  RugbyPositionNumber,
  TeamData,
  TeamTactics,
} from '../types/rugby';

export function syncLegacyTactics(t: TeamTactics): TeamTactics {
  const attackWidth: TeamTactics['attackWidth'] =
    t.attackFormation === 'wide_attack'
      ? 'wide'
      : t.attackFormation === 'forward_heavy'
      ? 'narrow'
      : t.overallStrategy === 'expansive'
      ? 'wide'
      : 'balanced';
  const defenseLineSpeed: TeamTactics['defenseLineSpeed'] =
    t.defensiveSystem === 'blitz' || t.defensiveSystem === 'goal_line'
      ? 'blitz'
      : t.defensiveSystem === 'drift'
      ? 'drift'
      : 'balanced';
  const kickingFrequency: TeamTactics['kickingFrequency'] =
    t.kickingStrategy === 'minimal'
      ? 'low'
      : t.kickingStrategy === 'territorial_pin' || t.kickingStrategy === 'contestable_chase'
      ? 'high'
      : 'balanced';
  return {
    ...t,
    attackWidth,
    defenseLineSpeed,
    kickingFrequency,
  };
}

const TEAM_TACTICAL_PRESETS: Record<string, Partial<TeamTactics>> = {
  zimbabwe: {
    overallStrategy: 'expansive',
    attackFormation: '1-3-3-1',
    defensiveSystem: 'drift',
    playingTempo: 'fast_offload',
    kickingStrategy: 'balanced',
  },
  south_africa: {
    overallStrategy: 'forward_dominance',
    attackFormation: 'forward_heavy',
    defensiveSystem: 'blitz',
    playingTempo: 'controlled',
    kickingStrategy: 'contestable_chase',
  },
  new_zealand: {
    overallStrategy: 'expansive',
    attackFormation: 'wide_attack',
    defensiveSystem: 'umbrella',
    playingTempo: 'fast_offload',
    kickingStrategy: 'balanced',
  },
  england: {
    overallStrategy: 'territorial',
    attackFormation: '2-4-2',
    defensiveSystem: 'blitz',
    playingTempo: 'controlled',
    kickingStrategy: 'box_exit',
  },
  france: {
    overallStrategy: 'counter_attack',
    attackFormation: '2-4-2',
    defensiveSystem: 'drift',
    playingTempo: 'fast_offload',
    kickingStrategy: 'territorial_pin',
  },
  kenya: {
    overallStrategy: 'counter_attack',
    attackFormation: 'wide_attack',
    defensiveSystem: 'blitz',
    playingTempo: 'fast_offload',
    kickingStrategy: 'minimal',
  },
  prince_edward: {
    overallStrategy: 'expansive',
    attackFormation: '1-3-3-1',
    defensiveSystem: 'blitz',
    playingTempo: 'fast_offload',
    kickingStrategy: 'balanced',
  },
  st_georges: {
    overallStrategy: 'territorial',
    attackFormation: '2-4-2',
    defensiveSystem: 'drift',
    playingTempo: 'balanced',
    kickingStrategy: 'box_exit',
  },
};

export function deriveTeamTactics(
  partial?: Partial<TeamTactics>,
  teamId?: string
): TeamTactics {
  const preset = teamId ? TEAM_TACTICAL_PRESETS[teamId] : undefined;
  const legacyWidth = partial?.attackWidth;
  const legacyDef = partial?.defenseLineSpeed;
  const legacyKick = partial?.kickingFrequency;

  const attackFormation: AttackFormation =
    partial?.attackFormation ??
    preset?.attackFormation ??
    (legacyWidth === 'wide'
      ? 'wide_attack'
      : legacyWidth === 'narrow'
      ? 'forward_heavy'
      : '1-3-3-1');

  const defensiveSystem: DefensiveSystem =
    partial?.defensiveSystem ??
    preset?.defensiveSystem ??
    (legacyDef === 'blitz' ? 'blitz' : legacyDef === 'drift' ? 'drift' : 'umbrella');

  const kickingStrategy: KickingStrategy =
    partial?.kickingStrategy ??
    (legacyKick === 'high'
      ? 'territorial_pin'
      : legacyKick === 'low'
      ? 'minimal'
      : 'balanced');

  const overallStrategy: OverallStrategy =
    partial?.overallStrategy ??
    preset?.overallStrategy ??
    (attackFormation === 'wide_attack'
      ? 'expansive'
      : attackFormation === 'forward_heavy'
      ? 'forward_dominance'
      : kickingStrategy === 'territorial_pin'
      ? 'territorial'
      : 'balanced');

  const playingTempo: PlayingTempo =
    partial?.playingTempo ??
    preset?.playingTempo ??
    (overallStrategy === 'expansive' || overallStrategy === 'counter_attack'
      ? 'fast_offload'
      : overallStrategy === 'forward_dominance'
      ? 'controlled'
      : 'balanced');

  return syncLegacyTactics({
    overallStrategy,
    attackFormation,
    defensiveSystem,
    playingTempo,
    kickingStrategy,
    attackWidth: legacyWidth ?? 'balanced',
    defenseLineSpeed: legacyDef ?? 'balanced',
    kickingFrequency: legacyKick ?? 'balanced',
  });
}

export const BADGE_EMBLEM_OPTIONS: Array<{ id: BadgeEmblem; label: string }> = [
  { id: 'tiger', label: 'Tiger' },
  { id: 'dragon', label: 'Dragon' },
  { id: 'bulldog', label: 'Bulldog' },
  { id: 'crown', label: 'Crown' },
  { id: 'ram', label: 'Ram' },
  { id: 'falcon', label: 'Falcon' },
  { id: 'lion', label: 'Lion' },
  { id: 'panther', label: 'Panther' },
  { id: 'spartan', label: 'Spartan' },
  { id: 'eagle', label: 'Eagle' },
  { id: 'shield', label: 'Shield' },
  { id: 'star', label: 'Star' },
];

export const SKIN_TONE_SWATCHES: Array<{ color: string; label: string }> = [
  { color: '#3D2317', label: 'Deep Umber' },
  { color: '#4A2C1D', label: 'Rich Espresso' },
  { color: '#5D3723', label: 'Warm Chestnut' },
  { color: '#7F4F32', label: 'Caramel Bronze' },
  { color: '#C58C65', label: 'Golden Tan' },
  { color: '#E2B495', label: 'Fair Olive' },
];

export const POSITION_NAMES: Record<RugbyPositionNumber, string> = {
  1: 'Loosehead Prop',
  2: 'Hooker',
  3: 'Tighthead Prop',
  4: 'Lock',
  5: 'Lock',
  6: 'Blindside Flanker',
  7: 'Openside Flanker',
  8: 'Number Eight',
  9: 'Scrum-half',
  10: 'Fly-half',
  11: 'Left Wing',
  12: 'Inside Centre',
  13: 'Outside Centre',
  14: 'Right Wing',
  15: 'Fullback',
};

const SKIN_TONES_ZIM = ['#4A2C1D', '#5D3723', '#6E4229', '#3D2317', '#7F4F32', '#C58C65'];
const SKIN_TONES_SA = ['#4A2C1D', '#5D3723', '#D9A78A', '#C88D6B', '#6E4229', '#E6B89C'];
const SKIN_TONES_GLOBAL = ['#E6B89C', '#D9A78A', '#8D5524', '#5D3723', '#C68642', '#4A2C1D'];

const HAIR_STYLES: HairStyle[] = ['buzz', 'fade', 'afro', 'dreads', 'cornrows', 'headband'];

function buildAttributesForPosition(
  pos: RugbyPositionNumber,
  baseRating: number,
  seed: number
): PlayerAttributes {
  const jitter = (offset: number) =>
    Math.max(45, Math.min(99, Math.round(baseRating + ((seed * (offset + 3)) % 9) - 4)));

  const isProp = pos === 1 || pos === 3;
  const isHooker = pos === 2;
  const isLock = pos === 4 || pos === 5;
  const isFlanker = pos === 6 || pos === 7;
  const isEight = pos === 8;
  const isHalf = pos === 9;
  const isFly = pos === 10;
  const isWing = pos === 11 || pos === 14;
  const isCentre = pos === 12 || pos === 13;
  const isFullback = pos === 15;

  return {
    speed: jitter(isWing ? 18 : isFullback || isCentre ? 13 : isHalf || isFly ? 9 : isFlanker || isEight ? -8 : isLock ? -15 : -20),
    acceleration: jitter(isWing || isHalf ? 15 : isFly || isCentre ? 11 : isFlanker ? -4 : isProp ? -18 : -11),
    passing: jitter(isHalf ? 16 : isFly ? 15 : isCentre ? 10 : isFullback ? 7 : isHooker ? 3 : -10),
    kicking: jitter(isFly ? 18 : isFullback ? 15 : isHalf ? 10 : -24),
    tackling: jitter(isFlanker ? 16 : isEight || isProp ? 12 : isLock || isCentre ? 9 : isWing ? -7 : -3),
    strength: jitter(isProp ? 21 : isLock || isEight ? 16 : isHooker || isFlanker ? 12 : isCentre ? 1 : isWing || isHalf ? -12 : -8),
    stamina: jitter(isFlanker || isHalf ? 12 : isCentre || isFullback ? 7 : isProp ? -8 : 2),
    agility: jitter(isWing || isFly ? 16 : isFullback || isHalf ? 14 : isProp ? -19 : isLock ? -14 : -4),
    handling: jitter(isFly || isCentre ? 12 : isFullback || isHalf ? 10 : isProp ? -6 : 0),
    positioning: jitter(isFullback || isFly ? 13 : isHalf || isFlanker ? 9 : 3),
    decisionMaking: jitter(isHalf || isFly ? 15 : isEight || isFullback ? 10 : 2),
    jumping: jitter(isLock ? 18 : isEight || isFlanker ? 11 : isFullback ? 6 : -14),
    scrummaging: jitter(isProp ? 22 : isHooker ? 18 : isLock ? 13 : isEight || isFlanker ? 8 : -28),
    lineout: jitter(isLock ? 19 : isHooker ? 16 : isFlanker || isEight ? 9 : -24),
    defensiveAwareness: jitter(isFlanker || isCentre ? 12 : isFullback ? 9 : 2),
  };
}

function getProportions(pos: RugbyPositionNumber, seed: number): { height: number; bulk: number } {
  const v = ((seed % 7) - 3) * 0.012;
  if (pos === 1 || pos === 3) return { height: 0.98 + v, bulk: 1.32 + v }; // Heavy powerhouse props
  if (pos === 2) return { height: 0.95 + v, bulk: 1.24 + v };                // Thick compact hooker
  if (pos === 4 || pos === 5) return { height: 1.14 + v, bulk: 1.18 + v }; // Towering muscular locks
  if (pos === 6 || pos === 7 || pos === 8) return { height: 1.05 + v, bulk: 1.18 + v }; // Big athletic loose forwards
  if (pos === 9) return { height: 0.91 + v, bulk: 0.84 + v };                // Compact, nimble scrum-half
  if (pos === 10 || pos === 15) return { height: 0.99 + v, bulk: 0.88 + v }; // Lean playmakers
  if (pos === 11 || pos === 14) return { height: 0.99 + v, bulk: 0.86 + v }; // Lean fast wingers
  return { height: 1.01 + v, bulk: 0.96 + v };                               // Sculpted strong centres
}

function createRoster(
  teamId: string,
  clubName: string,
  nationality: string,
  names: string[],
  baseRating: number,
  skinPool: string[],
  bootAccent: string
): PlayerProfile[] {
  const roster: PlayerProfile[] = [];
  for (let i = 0; i < 23; i++) {
    const posNum = ((i % 15) + 1) as RugbyPositionNumber;
    const group: PositionGroup = posNum <= 8 ? 'forward' : 'back';
    const seed = teamId.charCodeAt(0) * 17 + i * 31;
    const { height, bulk } = getProportions(posNum, seed);
    const attrs = buildAttributesForPosition(posNum, baseRating - (i >= 15 ? 4 : 0), seed);
    const overall = Math.round(
      (attrs.speed +
        attrs.tackling +
        attrs.strength +
        attrs.handling +
        attrs.positioning +
        attrs.decisionMaking) /
        6
    );
    roster.push({
      id: `${teamId}_p${i + 1}`,
      name: names[i] ?? `${nationality} Player ${i + 1}`,
      age: 18 + ((seed + i) % 13),
      nationality,
      positionNumber: posNum,
      positionName: POSITION_NAMES[posNum],
      group,
      club: clubName,
      overall,
      potential: Math.min(99, overall + 6 + (seed % 6)),
      attributes: attrs,
      appearance: {
        skinTone: skinPool[(i + seed) % skinPool.length],
        hairColor: i % 9 === 0 && skinPool === SKIN_TONES_SA ? '#8D6E42' : '#181412',
        hairStyle: HAIR_STYLES[(i + seed) % HAIR_STYLES.length],
        heightScale: height,
        bulkScale: bulk,
        bootColor: i % 3 === 0 ? bootAccent : '#111827',
      },
      careerTries: (seed % 14),
      careerTackles: 20 + (seed % 85),
      careerMatches: 8 + (seed % 45),
    });
  }
  return roster;
}

const ZIMBABWE_NAMES = [
  'Tyran Fagan', 'Liam Larkan', 'Cleopas Kundiona', 'Kudakwashe Nyakufaringwa', 'Godfrey Muzanargwo',
  'Tinotenda Mavesere', 'Aiden Burnett', 'Jason Fraser', 'Hilton Mudariki', 'Ian Prior',
  'Edward Sigauke', 'Kudzai Mashawi', 'Brandon Mudzekenyedzi', 'Tapiwa Mafura', 'Tadiwanashe Hwata',
  'Victor Mupunga', 'Bryan Chiang', 'Bornwell Gwinji', 'Simba Mandioma', 'Tonderai Chiwambutsa',
  'Panashe Zuze', 'Takudzwa Musingwini', 'Shayne Makombe',
];

const SOUTH_AFRICA_NAMES = [
  'Ox Nche', 'Bongi Mbonambi', 'Frans Malherbe', 'Eben Etzebeth', 'RG Snyman',
  'Siya Kolisi', 'Pieter-Steph du Toit', 'Jasper Wiese', 'Cobus Reinach', 'Handre Pollard',
  'Kurt-Lee Arendse', 'Damian de Allende', 'Jesse Kriel', 'Cheslin Kolbe', 'Damian Willemse',
  'Malcolm Marx', 'Thomas du Toit', 'Vincent Koch', 'Ruan Nortje', 'Kwagga Smith',
  'Grant Williams', 'Sacha Feinberg-Mngomezulu', 'Aphelele Fassi',
];

const PRINCE_EDWARD_NAMES = [
  'Tafadzwa Mutasa', 'Kudzai Chigwada', 'Farai Chikomba', 'Munashe Ndlovu', 'Tanaka Sibanda',
  'Tinashe Mpofu', 'Ngoni Chakabva', 'Denzel Madziva', 'Tatenda Moyo', 'Malachi Dube',
  'Anesu Gumbo', 'Ruvimbo Chitando', 'Panashe Katsande', 'Blessing Mhandu', 'Chiedza Nyoni',
  'Tawanda Garwe', 'Simbarashe Hove', 'Kundai Makoni', 'Ropafadzo Bhebhe', 'Takunda Marere',
  'Nyasha Shumba', 'Tendai Mutero', 'Nigel Kamanga',
];

const HARARE_CLUB_NAMES = [
  'Kudzai Mutombo', 'Farai Zengeni', 'Panashe Gono', 'Tadiwa Mupfumi', 'Munyaradzi Chirisa',
  'Tafara Ncube', 'Tapiwa Dhlamini', 'Takudzwa Kumalo', 'Brian Ndiweni', 'Matthew McNab',
  'Shingirai Katsamba', 'Rufaro Chivasa', 'Kudakwashe Chari', 'Dion Khumalo', 'Tarisai Chigumbura',
  'Tendai Chibanda', 'Mthokozisi Siziba', 'Anorld Muzenda', 'Clever Muringani', 'Vusa Nkomo',
  'Gavin Chikosi', 'Bongani Sibanda', 'Zvikomborero Nyamande',
];

const ST_GEORGES_NAMES = [
  'Sean Chikwanha', 'Tariro Mupita', 'David Matongo', 'Lukas Banda', 'Craig Mhlanga',
  'Caleb Zinyoro', 'Rory Chikwanda', 'Dylan Muchenje', 'Ethan Maposa', 'Jordan Mukondiwa',
  'Liam Chigora', 'Kieran Mutandwa', 'Nathan Nyathi', 'Tinashe Charamba', 'Rohan Patel',
  'Samson Phiri', 'Kundai Makwavarara', 'Tawana Sithole', 'Mark Chibwe', 'Alex Moyo',
  'Chamu Chimbwanda', 'Victor Chitate', 'Owen Mtetwa',
];

const KENYA_NAMES = [
  'Ephraim Oduor', 'Eugene Sifuna', 'Wilhite Musukusi', 'Malcolm Onsando', 'Hillary Odhiambo',
  'George Nyambua', 'Dan Sikuta', 'Elkeans Musonye', 'Samuel Asati', 'Jone Kubu',
  'John Okoth', 'Walter Okoth', 'Bryceson Adaka', 'Derrick Ashihundu', 'Timothy Omela',
  'Griffin Musila', 'Edward Mwaura', 'Ian Njenga', 'Thomas Okeyo', 'Jeanson Misoga',
  'Brian Wahinya', 'Ntabeni Dukisa', 'BelDad Ogeta',
];

const NAMIBIA_NAMES = [
  'Jason Benade', 'Torsten van Jaarsveld', 'Johan Coetzee', 'Tiaan de Klerk', 'PJ van Lill',
  'Prince Gaoseb', 'Wian Conradie', 'Richard Hardwick', 'Damian Stevens', 'Tiaan Swanepoel',
  'JC Greyling', 'Le Roux Malan', 'Johan Deysel', 'Divan Rossouw', 'Cliven Loubser',
  'Louis van der Westhuizen', 'Desiderius Sethie', 'Aranos Coetzee', 'Adriaan Ludick', 'Max Katjijeko',
  'Jacques Theron', 'Andre van den Berg', 'Alcino Izaacs',
];

const NEW_ZEALAND_NAMES = [
  'Ethan de Groot', 'Codie Taylor', 'Tyrel Lomax', 'Scott Barrett', 'Tupou Vaa\'i',
  'Wallace Sititi', 'Ardie Savea', 'Sam Cane', 'Cam Roigard', 'Beauden Barrett',
  'Caleb Clarke', 'Jordie Barrett', 'Rieko Ioane', 'Mark Tele\'a', 'Will Jordan',
  'Asafo Aumua', 'Tamaiti Williams', 'Pasilio Tosi', 'Patrick Tuipulotu', 'Samipeni Finau',
  'Cortez Ratima', 'Damian McKenzie', 'Anton Lienert-Brown',
];

const ENGLAND_NAMES = [
  'Ellis Genge', 'Jamie George', 'Will Stuart', 'Maro Itoje', 'George Martin',
  'Chandler Cunningham-South', 'Tom Curry', 'Ben Earl', 'Alex Mitchell', 'Marcus Smith',
  'Tommy Freeman', 'Ollie Lawrence', 'Henry Slade', 'Immanuel Feyi-Waboso', 'George Furbank',
  'Luke Cowan-Dickie', 'Fin Baxter', 'Dan Cole', 'Nick Isiekwe', 'Sam Underhill',
  'Harry Randall', 'George Ford', 'Elliot Daly',
];

const FRANCE_NAMES = [
  'Jean-Baptiste Gros', 'Peato Mauvaka', 'Tevita Tatafu', 'Thibaud Flament', 'Emmanuel Meafou',
  'Francois Cros', 'Paul Boudehent', 'Gregory Alldritt', 'Antoine Dupont', 'Thomas Ramos',
  'Louis Bielle-Biarrey', 'Yoram Moefana', 'Gael Fickou', 'Damian Penaud', 'Leo Barre',
  'Julien Marchand', 'Reda Wardi', 'Georges-Henri Colombe', 'Mickael Guillard', 'Charles Ollivon',
  'Nolann Le Garrec', 'Matthieu Jalibert', 'Emilien Gailleton',
];

const UGANDA_NAMES = [
  'Asuman Mugerwa', 'Faragi Odugo', 'Collins Kimbowa', 'Charles Uhuru', 'Robert Aziku',
  'Brian Asaba', 'Desire Ayera', 'Pius Ogena', 'Aaron Ofoyrwoth', 'Ivan Magomu',
  'Solomon Okia', 'Ian Munyani', 'Michael Wokorach', 'Adrian Kasito', 'Philip Wokorach',
  'Santos Ssenteza', 'Nathan Bwambale', 'Eliphaz Emong', 'Mark Omoding', 'Conrad Wanyama',
  'Liam Walker', 'Joseph Aredo', 'Shakib Mugisha',
];

const TUNISIA_NAMES = [
  'Kamel Ben Hmida', 'Amine Haddad', 'Yassine Gharbi', 'Nabil Khemiri', 'Walid Trabelsi',
  'Sami Bouazizi', 'Bilel Mansour', 'Mehdi Ayari', 'Houssem Jaziri', 'Chamseddine Khalifa',
  'Wael Chouchane', 'Aymen Ben Ali', 'Nader Miled', 'Rayen Toumi', 'Skander Belhaj',
  'Sofiene Dridi', 'Malek Amri', 'Firas Oueslati', 'Anis Mabrouk', 'Zied Rezgui',
  'Oussama Jouini', 'Rami Khelil', 'Mohamed Nasri',
];

const SENEGAL_NAMES = [
  'Ousmane Diallo', 'Mamadou Ndiaye', 'Cheikh Diop', 'Ibrahima Faye', 'Pape Sarr',
  'Moussa Fall', 'Abdoulaye Mane', 'Boubacar Gueye', 'Demba Ba', 'Lamine Diatta',
  'Sadio Cisse', 'Modou Sow', 'Alioune Sy', 'Babacar Mbaye', 'Youssouf Kane',
  'Malick Thiam', 'Bamba Niang', 'Serigne Seck', 'Oumar Wade', 'Khadim Diaw',
  'Ismaila Toure', 'Adama Camara', 'Tidiane Samb',
];

const IVORY_COAST_NAMES = [
  'Kouame Koffi', 'Moussa Kone', 'Ibrahim Traore', 'Serge Aurier', 'Yaya Toure',
  'Didier Zokora', 'Cheick Tiote', 'Franck Kessie', 'Jean-Michael Seri', 'Max Gradel',
  'Gervinho Yao', 'Wilfried Bony', 'Salomon Kalou', 'Nicolas Pepe', 'Seko Fofana',
  'Eric Bailly', 'Odilon Kossounou', 'Siyaka Coulibaly', 'Lacina Ouattara', 'Benoit Sangare',
  'Hamed Diomande', 'Christian Kouame', 'Amad Diallo',
];

const MADAGASCAR_NAMES = [
  'Hery Rakoto', 'Tolotra Randria', 'Fetra Rasolo', 'Tiana Raharison', 'Mamy Andria',
  'Nantenaina Rabe', 'Faniry Ratsimba', 'Lova Rajaona', 'Tahina Razafy', 'Andry Rakotomalala',
  'Rija Randrianarisoa', 'Sitraka Ranaivo', 'Tantely Rasoanirina', 'Zo Rabemananjara', 'Kanto Ravelo',
  'Hasina Rafeno', 'Miora Rakotozafy', 'Ny Aina Ramaroson', 'Vola Andriamanana', 'Toky Ramanantsoa',
  'Manitra Andriantsiferana', 'Faly Rakotonirina', 'Njaka Rajaonarison',
];

const MOROCCO_NAMES = [
  'Youssef El Amrani', 'Karim Benjelloun', 'Samir Berrada', 'Hamza El Idrissi', 'Noureddine Tazi',
  'Rachid Chraibi', 'Tarik El Fassi', 'Mehdi Benani', 'Amine Lahlou', 'Adil Chafik',
  'Bilal El Khannouss', 'Soufiane Rahimi', 'Hakim Ziyech', 'Achraf Dari', 'Romain Saiss',
  'Walid Cheddira', 'Azzedine Ounahi', 'Noussair Mazraoui', 'Selim Amallah', 'Zakaria Aboukhlal',
  'Anass Zaroury', 'Abdelhamid Sabiri', 'Yassine Bounou',
];

const OLD_GEORGIANS_NAMES = [
  'Brendon Mandivenga', 'Matthew Mandioma', 'Farai Mudariki', 'Tinashe Moyo', 'Tapiwa Tsomondo',
  'Ngonidzashe Chibuwe', 'Connor Pritchard', 'Biselele Tshamala', 'Tawanda Mhora', 'Lenience Tambwera',
  'Kudzai Munangi', 'Takudzwa Chieza', 'Riaan O\'Neill', 'Shayne Makombe', 'Tadius Dzandiwandira',
  'Panashe Dube', 'Tonderai Chikwanda', 'Munashe Mashumba', 'Simba Chigogo', 'Tinotenda Ndlovu',
  'Denzel Zimuto', 'Ashley Sithole', 'Tafadzwa Mapfumo',
];

const OLD_HARARIANS_NAMES = [
  'Tonderai Chirengende', 'Tatenda Marume', 'David Makanda', 'Panashe Mutize', 'Nyasha Tarusenga',
  'Nyamufukudza Tinashe', 'Dylan Coetzee', 'Martin Mangongo', 'Kuda Chiwanza', 'Tadiwa Gonese',
  'Brighton Chivandire', 'Mclean Muhambi', 'Tarisai Mugariri', 'Takunda Chibanga', 'Anesu Mupfumi',
  'Gideon Chikono', 'Blessed Nyamwanza', 'Pardon Moyo', 'Tanaka Mukonoweshuro', 'Simbarashe Gumbo',
  'Brian Murwira', 'Zvikomborero Banda', 'Craig Chinyoka',
];

const MATABELELAND_WARRIORS_NAMES = [
  'Sakhile Mguni', 'Bhekinkosi Ncube', 'Nkosilathi Sibanda', 'Thabo Ndlovu', 'Mthulisi Dube',
  'Lungile Nyathi', 'Sibusiso Moyo', 'Mandla Khumalo', 'Tawanda Ncube', 'Lwandile Tshuma',
  'Bongani Mpofu', 'Kudzai Nkomo', 'Mthokozisi Gumede', 'Nqobile Siziba', 'Philani Mlotshwa',
  'Vusumuzi Nkala', 'Jabulani Ndebele', 'Bhekimpilo Mlalazi', 'Themba Ngwenya', 'Dumisani Nyoni',
  'Khulekani Masuku', 'Mbuso Maphosa', 'Siphosethu Bhebhe',
];

const PITBULLS_NAMES = [
  'Takudzwa Chigwada', 'Munashe Zinyama', 'Kudzai Mutukwa', 'Tafadzwa Mhandu', 'Panashe Chari',
  'Farai Chakabva', 'Tatenda Chiweshe', 'Nigel Muchenje', 'Rufaro Chigumbura', 'Tinashe Nyamande',
  'Shingirai Nyoni', 'Denzel Katsande', 'Brandon Chikosi', 'Tapiwa Musara', 'Tawanda Garwe',
  'Vusa Mutasa', 'Kundai Makoni', 'Blessed Mukondiwa', 'Anorld Hwata', 'Simba Mutandwa',
  'Craig Mhlanga', 'Jordan Maposa', 'Rory Sithole',
];

const MUTARE_SC_NAMES = [
  'Tarisai Makombe', 'Tendai Mutero', 'Munashe Chitando', 'Farai Chikomba', 'Kudakwashe Hove',
  'Panashe Gumbo', 'Tinashe Marere', 'Takunda Shumba', 'Blessed Kamanga', 'Ropafadzo Mutasa',
  'Nyasha Bhebhe', 'Denzel Madziva', 'Tatenda Mhandu', 'Chiedza Nyamande', 'Anesu Chikwanha',
  'Tawanda Mupita', 'Simbarashe Matongo', 'Kudzai Zinyoro', 'Vusa Banda', 'Brian Chikwanda',
  'Dylan Mukondiwa', 'Ethan Chigora', 'Liam Nyathi',
];

const FALCON_NAMES = [
  'Declan Streak', 'Callum Pritchard', 'Connor Evans', 'Rory Van Wyk', 'Ethan Streak',
  'Dylan Sibanda', 'Liam Ncube', 'Jordan Moyo', 'Tadiwa Mguni', 'Luke Ndlovu',
  'Matthew Khumalo', 'Caleb Nyathi', 'Kieran Mpofu', 'Owen Tshuma', 'Sean Dube',
  'Nkosilathi Siziba', 'Thabo Gumede', 'Craig Mlotshwa', 'Aiden Masuku', 'Brendon Ngwenya',
  'Bongani Nkala', 'Tariro Maphosa', 'Nathan Bhebhe',
];

const PETERHOUSE_NAMES = [
  'Oliver Streak', 'Henry Wood', 'Samuel Chigumbura', 'Max Muchenje', 'Benjamin Nyoni',
  'Daniel Mutasa', 'Thomas Chikwanda', 'Alexander Moyo', 'Sebastian Gumbo', 'William Katsande',
  'Harry Sithole', 'Charlie Makoni', 'George Marere', 'Edward Shumba', 'Jack Maposa',
  'Oscar Chikwanha', 'Leo Mupita', 'Theo Matongo', 'Arthur Zinyoro', 'Lucas Banda',
  'Noah Chibwe', 'Theo Charamba', 'Gabriel Mtetwa',
];

const CHURCHILL_NAMES = [
  'Tadiwanashe Moyo', 'Panashe Ndlovu', 'Kudzai Chikomba', 'Munashe Sibanda', 'Tanaka Mpofu',
  'Tinashe Chakabva', 'Denzel Mhandu', 'Tatenda Nyamande', 'Anesu Garwe', 'Rufaro Makoni',
  'Blessed Hove', 'Tawanda Marere', 'Simbarashe Shumba', 'Kundai Mutasa', 'Nyasha Chigwada',
  'Tendai Mutero', 'Nigel Kamanga', 'Farai Chitando', 'Takunda Gumbo', 'Shingirai Bhebhe',
  'Kudakwashe Madziva', 'Brandon Mupfumi', 'Vusa Chirisa',
];

const ST_JOHNS_NAMES = [
  'James Mackenzie', 'Joshua Chikosi', 'Matthew Chari', 'Christopher Nyathi', 'Michael Mhlanga',
  'Andrew Mukondiwa', 'Nicholas Mutandwa', 'Ryan Makwavarara', 'Cameron Chimbwanda', 'Tyler Chitate',
  'Keegan Sithole', 'Connor Mtetwa', 'Liam Chigora', 'Ethan Charamba', 'Dylan Maposa',
  'Caleb Zinyoro', 'Rory Chikwanda', 'Sean Chikwanha', 'Lukas Banda', 'Craig Patel',
  'David Phiri', 'Mark Chibwe', 'Jordan Moyo',
];

const CBC_BULAWAYO_NAMES = [
  'Thamsanqa Ncube', 'Siyabonga Moyo', 'Bheki Ndlovu', 'Mvelo Dube', 'Khotso Sibanda',
  'Lukhanyo Khumalo', 'Andile Mpofu', 'Ndumiso Nyathi', 'Tawanda Tshuma', 'Sipho Mguni',
  'Mpendulo Siziba', 'Nkosi Gumede', 'Bonginkosi Mlotshwa', 'Zibusiso Nkala', 'Jabulani Ndebele',
  'Mandla Ngwenya', 'Dumisani Masuku', 'Mthabisi Maphosa', 'Kuda Bhebhe', 'Sakhile Mlalazi',
  'Lwandile Nkomo', 'Themba Nyoni', 'Lungelo Gumbo',
];

const LOMAGUNDI_NAMES = [
  'Pieter Van Der Merwe', 'Johan Botha', 'Tafadzwa Chari', 'Munashe Katsande', 'Panashe Mutize',
  'Denzel Hove', 'Kudzai Marere', 'Tadiwa Chikwanha', 'Brendon Mupita', 'Wian Du Plessis',
  'Riaan Coetzee', 'Stefan Fourie', 'Tanaka Moyo', 'Blessed Nyoni', 'Farai Garwe',
  'Tatenda Shumba', 'Kundai Makoni', 'Nyasha Chibwe', 'Anesu Banda', 'Tawanda Mhlanga',
  'Craig Zinyoro', 'Liam Mukondiwa', 'Dylan Sithole',
];

const GATEWAY_NAMES = [
  'Tendai Moyo', 'Kudzai Chikwanha', 'Rory Chikwanda', 'Tanaka Ndlovu', 'Caleb Gumbo',
  'Ethan Mpofu', 'Nathan Sibanda', 'Tadiwa Mhandu', 'Liam Mutasa', 'Panashe Chigora',
  'Dylan Nyathi', 'Takunda Marere', 'Jordan Katsande', 'Munashe Sithole', 'Anesu Shumba',
  'Blessed Makoni', 'Tawanda Chari', 'Nigel Muchenje', 'Tatenda Garwe', 'Kundai Bhebhe',
  'Farai Zinyoro', 'Rufaro Hove', 'Denzel Mukondiwa',
];

const HELLENIC_NAMES = [
  'Nikos Papadopoulos', 'Alexandros Moyo', 'Stefanos Sibanda', 'Luke Chibwe', 'Matthew Mutasa',
  'Chris Georgiou', 'Andreas Chikomba', 'Jonathan Ndlovu', 'Costa Marere', 'Sebastian Katsande',
  'Theo Mpofu', 'Daniel Sithole', 'Michael Mhandu', 'Joshua Banda', 'Nicholas Nyathi',
  'Thomas Gumbo', 'Liam Charamba', 'Rohan Chigora', 'Caleb Patel', 'David Zinyoro',
  'Simon Phiri', 'Kieran Makoni', 'Owen Mtetwa',
];

const EAGLESVALE_NAMES = [
  'Tinashe Chikwava', 'Munashe Mudzengerere', 'Kudakwashe Nyoni', 'Panashe Masimba', 'Simba Chari',
  'Farai Chakabva', 'Tatenda Mutasa', 'Denzel Muchenje', 'Takunda Sithole', 'Tendai Mpofu',
  'Tadiwa Gumbo', 'Anesu Ndlovu', 'Rufaro Chigwada', 'Blessed Sibanda', 'Kundai Garwe',
  'Nyasha Shumba', 'Tawanda Moyo', 'Chiedza Marere', 'Ngoni Mhandu', 'Vusa Makoni',
  'Brian Chikomba', 'Shingirai Bhebhe', 'Nigel Hove',
];

type RawTeamData = Omit<TeamData, 'tactics'> & { tactics: Partial<TeamTactics> };

const RAW_INITIAL_TEAMS: RawTeamData[] = [
  {
    id: 'zimbabwe',
    name: 'Zimbabwe Sables',
    shortName: 'Zimbabwe',
    code: 'ZIM',
    tier: 'international',
    country: 'Zimbabwe',
    rating: 83,
    homeKit: {
      primary: '#128E4C',
      secondary: '#FFFFFF',
      accent: '#FACC15',
      shorts: '#FFFFFF',
      socks: '#128E4C',
      collar: '#FACC15',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#128E4C',
      accent: '#DC2626',
      shorts: '#128E4C',
      socks: '#F8FAFC',
      collar: '#128E4C',
      pattern: 'sash',
    },
    flagColors: ['#006400', '#FFD200', '#D40000'],
    badgeEmblem: 'eagle',
    stadiumName: 'Harare National Sports Stadium',
    players: createRoster('zimbabwe', 'Zimbabwe Sables', 'Zimbabwe', ZIMBABWE_NAMES, 83, SKIN_TONES_ZIM, '#FACC15'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'balanced', kickingFrequency: 'balanced' },
  },
  {
    id: 'south_africa',
    name: 'South Africa',
    shortName: 'South Africa',
    code: 'RSA',
    tier: 'international',
    country: 'South Africa',
    rating: 90,
    homeKit: {
      primary: '#0D6B3F',
      secondary: '#FACC15',
      accent: '#FACC15',
      shorts: '#FFFFFF',
      socks: '#0D6B3F',
      collar: '#FACC15',
      pattern: 'solid',
    },
    awayKit: {
      primary: '#F1F5F9',
      secondary: '#0D6B3F',
      accent: '#FACC15',
      shorts: '#0D6B3F',
      socks: '#F1F5F9',
      collar: '#0D6B3F',
      pattern: 'sash',
    },
    flagColors: ['#007A4D', '#FFB612', '#DE3831'],
    badgeEmblem: 'shield',
    stadiumName: 'Cape Town Stadium',
    players: createRoster('south_africa', 'South Africa', 'South Africa', SOUTH_AFRICA_NAMES, 89, SKIN_TONES_SA, '#D4AF37'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'blitz', kickingFrequency: 'high' },
  },
  {
    id: 'prince_edward',
    name: 'Prince Edward Tigers',
    shortName: 'Prince Edward',
    code: 'PES',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 73,
    homeKit: {
      primary: '#6B1224',
      secondary: '#FACC15',
      accent: '#FACC15',
      shorts: '#1F2937',
      socks: '#6B1224',
      collar: '#FACC15',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#6B1224',
      accent: '#FACC15',
      shorts: '#6B1224',
      socks: '#F8FAFC',
      collar: '#6B1224',
      pattern: 'stripes',
    },
    flagColors: ['#6B1224', '#FACC15', '#1F2937'],
    badgeEmblem: 'tiger',
    stadiumName: 'Jubilee Field, Harare',
    players: createRoster('prince_edward', 'Prince Edward School', 'Zimbabwe', PRINCE_EDWARD_NAMES, 73, SKIN_TONES_ZIM, '#FACC15'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'balanced', kickingFrequency: 'low' },
  },
  {
    id: 'st_georges',
    name: "St George's Dragons",
    shortName: "St George's",
    code: 'SGC',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 73,
    homeKit: {
      primary: '#1E3A8A',
      secondary: '#FBBF24',
      accent: '#FFFFFF',
      shorts: '#FFFFFF',
      socks: '#1E3A8A',
      collar: '#FBBF24',
      pattern: 'stripes',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#1E3A8A',
      accent: '#FBBF24',
      shorts: '#1E3A8A',
      socks: '#FFFFFF',
      collar: '#1E3A8A',
      pattern: 'sash',
    },
    flagColors: ['#1E3A8A', '#FBBF24', '#FFFFFF'],
    badgeEmblem: 'dragon',
    stadiumName: 'Hartmann Hill Field, Harare',
    players: createRoster('st_georges', "St George's College", 'Zimbabwe', ST_GEORGES_NAMES, 73, SKIN_TONES_ZIM, '#38BDF8'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'balanced', kickingFrequency: 'balanced' },
  },
  {
    id: 'harare_sports_club',
    name: 'Harare Sports Club',
    shortName: 'Harare SC',
    code: 'HSC',
    tier: 'club',
    country: 'Zimbabwe',
    rating: 78,
    homeKit: {
      primary: '#0F294A',
      secondary: '#38BDF8',
      accent: '#FFFFFF',
      shorts: '#0F172A',
      socks: '#0F294A',
      collar: '#38BDF8',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#E2E8F0',
      secondary: '#0F294A',
      accent: '#38BDF8',
      shorts: '#0F294A',
      socks: '#E2E8F0',
      collar: '#0F294A',
      pattern: 'solid',
    },
    flagColors: ['#0F294A', '#38BDF8', '#FFFFFF'],
    stadiumName: 'Harare Sports Club Ground',
    players: createRoster('harare_sports_club', 'Harare Sports Club', 'Zimbabwe', HARARE_CLUB_NAMES, 78, SKIN_TONES_ZIM, '#38BDF8'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'blitz', kickingFrequency: 'balanced' },
  },
  {
    id: 'kenya',
    name: 'Kenya Simbas',
    shortName: 'Kenya',
    code: 'KEN',
    tier: 'international',
    country: 'Kenya',
    rating: 80,
    homeKit: {
      primary: '#B91C1C',
      secondary: '#111827',
      accent: '#15803D',
      shorts: '#111827',
      socks: '#B91C1C',
      collar: '#FFFFFF',
      pattern: 'sash',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#B91C1C',
      accent: '#15803D',
      shorts: '#111827',
      socks: '#FFFFFF',
      collar: '#B91C1C',
      pattern: 'sash',
    },
    flagColors: ['#111827', '#B91C1C', '#15803D'],
    stadiumName: 'RFUEA Ground, Nairobi',
    players: createRoster('kenya', 'Kenya Simbas', 'Kenya', KENYA_NAMES, 80, SKIN_TONES_ZIM, '#EF4444'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'balanced', kickingFrequency: 'low' },
  },
  {
    id: 'namibia',
    name: 'Namibia Welwitschias',
    shortName: 'Namibia',
    code: 'NAM',
    tier: 'international',
    country: 'Namibia',
    rating: 79,
    homeKit: {
      primary: '#1D4ED8',
      secondary: '#DC2626',
      accent: '#FFFFFF',
      shorts: '#1E3A8A',
      socks: '#1D4ED8',
      collar: '#DC2626',
      pattern: 'solid',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#1D4ED8',
      accent: '#DC2626',
      shorts: '#1D4ED8',
      socks: '#F8FAFC',
      collar: '#1D4ED8',
      pattern: 'stripes',
    },
    flagColors: ['#1D4ED8', '#DC2626', '#16A34A'],
    stadiumName: 'Hage Geingob Stadium',
    players: createRoster('namibia', 'Namibia', 'Namibia', NAMIBIA_NAMES, 79, SKIN_TONES_SA, '#3B82F6'),
    tactics: { attackWidth: 'narrow', defenseLineSpeed: 'balanced', kickingFrequency: 'high' },
  },
  {
    id: 'new_zealand',
    name: 'New Zealand',
    shortName: 'New Zealand',
    code: 'NZL',
    tier: 'international',
    country: 'New Zealand',
    rating: 91,
    homeKit: {
      primary: '#111827',
      secondary: '#E5E7EB',
      accent: '#FFFFFF',
      shorts: '#111827',
      socks: '#111827',
      collar: '#FFFFFF',
      pattern: 'solid',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#111827',
      accent: '#9CA3AF',
      shorts: '#111827',
      socks: '#F8FAFC',
      collar: '#111827',
      pattern: 'solid',
    },
    flagColors: ['#111827', '#1E3A8A', '#DC2626'],
    stadiumName: 'Eden Park',
    players: createRoster('new_zealand', 'New Zealand', 'New Zealand', NEW_ZEALAND_NAMES, 90, SKIN_TONES_GLOBAL, '#FFFFFF'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'blitz', kickingFrequency: 'balanced' },
  },
  {
    id: 'england',
    name: 'England',
    shortName: 'England',
    code: 'ENG',
    tier: 'international',
    country: 'England',
    rating: 87,
    homeKit: {
      primary: '#F8FAFC',
      secondary: '#B91C1C',
      accent: '#0F172A',
      shorts: '#FFFFFF',
      socks: '#0F172A',
      collar: '#B91C1C',
      pattern: 'solid',
    },
    awayKit: {
      primary: '#1E293B',
      secondary: '#DC2626',
      accent: '#F8FAFC',
      shorts: '#1E293B',
      socks: '#1E293B',
      collar: '#DC2626',
      pattern: 'sash',
    },
    flagColors: ['#FFFFFF', '#B91C1C', '#1E293B'],
    stadiumName: 'Twickenham',
    players: createRoster('england', 'England', 'England', ENGLAND_NAMES, 87, SKIN_TONES_GLOBAL, '#DC2626'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'blitz', kickingFrequency: 'high' },
  },
  {
    id: 'france',
    name: 'France',
    shortName: 'France',
    code: 'FRA',
    tier: 'international',
    country: 'France',
    rating: 89,
    homeKit: {
      primary: '#1E40AF',
      secondary: '#FFFFFF',
      accent: '#DC2626',
      shorts: '#FFFFFF',
      socks: '#DC2626',
      collar: '#FFFFFF',
      pattern: 'solid',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#1E40AF',
      accent: '#DC2626',
      shorts: '#1E40AF',
      socks: '#FFFFFF',
      collar: '#1E40AF',
      pattern: 'stripes',
    },
    flagColors: ['#1E40AF', '#FFFFFF', '#DC2626'],
    stadiumName: 'Stade de France',
    players: createRoster('france', 'France', 'France', FRANCE_NAMES, 89, SKIN_TONES_GLOBAL, '#3B82F6'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'balanced', kickingFrequency: 'balanced' },
  },
  // --- ADDITIONAL AFRICAN COUNTRIES ---
  {
    id: 'uganda',
    name: 'Uganda Rugby Cranes',
    shortName: 'Uganda',
    code: 'UGA',
    tier: 'international',
    country: 'Uganda',
    rating: 78,
    homeKit: {
      primary: '#D97706',
      secondary: '#111827',
      accent: '#DC2626',
      shorts: '#111827',
      socks: '#D97706',
      collar: '#DC2626',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#111827',
      secondary: '#F59E0B',
      accent: '#DC2626',
      shorts: '#111827',
      socks: '#F59E0B',
      collar: '#F59E0B',
      pattern: 'sash',
    },
    flagColors: ['#111827', '#FACC15', '#DC2626'],
    stadiumName: 'Legends Rugby Grounds, Kampala',
    players: createRoster('uganda', 'Uganda Rugby Cranes', 'Uganda', UGANDA_NAMES, 78, SKIN_TONES_ZIM, '#FACC15'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'balanced', kickingFrequency: 'low' },
  },
  {
    id: 'tunisia',
    name: 'Tunisia Eagles',
    shortName: 'Tunisia',
    code: 'TUN',
    tier: 'international',
    country: 'Tunisia',
    rating: 76,
    homeKit: {
      primary: '#DC2626',
      secondary: '#FFFFFF',
      accent: '#FFFFFF',
      shorts: '#FFFFFF',
      socks: '#DC2626',
      collar: '#FFFFFF',
      pattern: 'solid',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#DC2626',
      accent: '#DC2626',
      shorts: '#DC2626',
      socks: '#FFFFFF',
      collar: '#DC2626',
      pattern: 'sash',
    },
    flagColors: ['#DC2626', '#FFFFFF', '#DC2626'],
    stadiumName: 'Stade El Menzah, Tunis',
    players: createRoster('tunisia', 'Tunisia Eagles', 'Tunisia', TUNISIA_NAMES, 76, SKIN_TONES_SA, '#DC2626'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'balanced', kickingFrequency: 'balanced' },
  },
  {
    id: 'senegal',
    name: 'Senegal Lions',
    shortName: 'Senegal',
    code: 'SEN',
    tier: 'international',
    country: 'Senegal',
    rating: 76,
    homeKit: {
      primary: '#15803D',
      secondary: '#FACC15',
      accent: '#DC2626',
      shorts: '#15803D',
      socks: '#FACC15',
      collar: '#FACC15',
      pattern: 'sash',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#15803D',
      accent: '#FACC15',
      shorts: '#15803D',
      socks: '#FFFFFF',
      collar: '#15803D',
      pattern: 'stripes',
    },
    flagColors: ['#15803D', '#FACC15', '#DC2626'],
    stadiumName: 'Stade Iba Mar Diop, Dakar',
    players: createRoster('senegal', 'Senegal Lions', 'Senegal', SENEGAL_NAMES, 76, SKIN_TONES_ZIM, '#16A34A'),
    tactics: { attackWidth: 'narrow', defenseLineSpeed: 'blitz', kickingFrequency: 'low' },
  },
  {
    id: 'ivory_coast',
    name: "Côte d'Ivoire Elephants",
    shortName: "Côte d'Ivoire",
    code: 'CIV',
    tier: 'international',
    country: "Côte d'Ivoire",
    rating: 75,
    homeKit: {
      primary: '#EA580C',
      secondary: '#FFFFFF',
      accent: '#15803D',
      shorts: '#FFFFFF',
      socks: '#EA580C',
      collar: '#15803D',
      pattern: 'solid',
    },
    awayKit: {
      primary: '#15803D',
      secondary: '#FFFFFF',
      accent: '#EA580C',
      shorts: '#15803D',
      socks: '#FFFFFF',
      collar: '#EA580C',
      pattern: 'sash',
    },
    flagColors: ['#EA580C', '#FFFFFF', '#15803D'],
    stadiumName: 'Stade Félix Houphouët-Boigny, Abidjan',
    players: createRoster('ivory_coast', "Côte d'Ivoire", "Côte d'Ivoire", IVORY_COAST_NAMES, 75, SKIN_TONES_ZIM, '#EA580C'),
    tactics: { attackWidth: 'narrow', defenseLineSpeed: 'balanced', kickingFrequency: 'balanced' },
  },
  {
    id: 'madagascar',
    name: 'Madagascar Makis',
    shortName: 'Madagascar',
    code: 'MAD',
    tier: 'international',
    country: 'Madagascar',
    rating: 76,
    homeKit: {
      primary: '#B91C1C',
      secondary: '#15803D',
      accent: '#FFFFFF',
      shorts: '#FFFFFF',
      socks: '#15803D',
      collar: '#FFFFFF',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#15803D',
      accent: '#B91C1C',
      shorts: '#15803D',
      socks: '#FFFFFF',
      collar: '#B91C1C',
      pattern: 'stripes',
    },
    flagColors: ['#FFFFFF', '#B91C1C', '#15803D'],
    stadiumName: 'Stade Maki, Antananarivo',
    players: createRoster('madagascar', 'Madagascar Makis', 'Madagascar', MADAGASCAR_NAMES, 76, SKIN_TONES_SA, '#15803D'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'balanced', kickingFrequency: 'low' },
  },
  {
    id: 'morocco',
    name: 'Morocco Atlas Lions',
    shortName: 'Morocco',
    code: 'MAR',
    tier: 'international',
    country: 'Morocco',
    rating: 77,
    homeKit: {
      primary: '#991B1B',
      secondary: '#15803D',
      accent: '#FACC15',
      shorts: '#15803D',
      socks: '#991B1B',
      collar: '#15803D',
      pattern: 'solid',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#991B1B',
      accent: '#15803D',
      shorts: '#991B1B',
      socks: '#FFFFFF',
      collar: '#15803D',
      pattern: 'sash',
    },
    flagColors: ['#991B1B', '#15803D', '#FACC15'],
    stadiumName: 'Stade COC, Casablanca',
    players: createRoster('morocco', 'Morocco Atlas Lions', 'Morocco', MOROCCO_NAMES, 77, SKIN_TONES_SA, '#15803D'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'blitz', kickingFrequency: 'balanced' },
  },
  // --- ZIMBABWE CLUB RUGBY TEAMS ---
  {
    id: 'old_georgians',
    name: 'Old Georgians',
    shortName: 'Old Georgians',
    code: 'OGS',
    tier: 'club',
    country: 'Zimbabwe',
    rating: 79,
    homeKit: {
      primary: '#1E3A8A',
      secondary: '#FFFFFF',
      accent: '#FACC15',
      shorts: '#FFFFFF',
      socks: '#1E3A8A',
      collar: '#FFFFFF',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#1E3A8A',
      accent: '#FACC15',
      shorts: '#1E3A8A',
      socks: '#FFFFFF',
      collar: '#1E3A8A',
      pattern: 'sash',
    },
    flagColors: ['#1E3A8A', '#FFFFFF', '#FACC15'],
    stadiumName: 'Groombridge Sports Field, Harare',
    players: createRoster('old_georgians', 'Old Georgians', 'Zimbabwe', OLD_GEORGIANS_NAMES, 79, SKIN_TONES_ZIM, '#3B82F6'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'balanced', kickingFrequency: 'balanced' },
  },
  {
    id: 'old_hararians',
    name: 'Old Hararians',
    shortName: 'Old Hararians',
    code: 'OHS',
    tier: 'club',
    country: 'Zimbabwe',
    rating: 78,
    homeKit: {
      primary: '#065F46',
      secondary: '#FACC15',
      accent: '#FFFFFF',
      shorts: '#111827',
      socks: '#065F46',
      collar: '#FACC15',
      pattern: 'stripes',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#065F46',
      accent: '#FACC15',
      shorts: '#065F46',
      socks: '#F8FAFC',
      collar: '#065F46',
      pattern: 'solid',
    },
    flagColors: ['#065F46', '#FACC15', '#111827'],
    stadiumName: 'Old Hararians Club, Milton Park',
    players: createRoster('old_hararians', 'Old Hararians', 'Zimbabwe', OLD_HARARIANS_NAMES, 78, SKIN_TONES_ZIM, '#10B981'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'blitz', kickingFrequency: 'balanced' },
  },
  {
    id: 'matabeleland_warriors',
    name: 'Matabeleland Warriors',
    shortName: 'Warriors BYO',
    code: 'MAT',
    tier: 'club',
    country: 'Zimbabwe',
    rating: 77,
    homeKit: {
      primary: '#7C2D12',
      secondary: '#FBBF24',
      accent: '#FFFFFF',
      shorts: '#111827',
      socks: '#7C2D12',
      collar: '#FBBF24',
      pattern: 'sash',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#7C2D12',
      accent: '#FBBF24',
      shorts: '#7C2D12',
      socks: '#F8FAFC',
      collar: '#7C2D12',
      pattern: 'hoops',
    },
    flagColors: ['#7C2D12', '#FBBF24', '#111827'],
    stadiumName: 'Hartsfield Rugby Ground, Bulawayo',
    players: createRoster('matabeleland_warriors', 'Matabeleland Warriors', 'Zimbabwe', MATABELELAND_WARRIORS_NAMES, 77, SKIN_TONES_ZIM, '#F59E0B'),
    tactics: { attackWidth: 'narrow', defenseLineSpeed: 'blitz', kickingFrequency: 'low' },
  },
  {
    id: 'pitbulls_harare',
    name: 'Pitbulls Harare',
    shortName: 'Pitbulls',
    code: 'PIT',
    tier: 'club',
    country: 'Zimbabwe',
    rating: 76,
    homeKit: {
      primary: '#18181B',
      secondary: '#EF4444',
      accent: '#FACC15',
      shorts: '#18181B',
      socks: '#EF4444',
      collar: '#EF4444',
      pattern: 'solid',
    },
    awayKit: {
      primary: '#EF4444',
      secondary: '#18181B',
      accent: '#FFFFFF',
      shorts: '#18181B',
      socks: '#18181B',
      collar: '#FFFFFF',
      pattern: 'stripes',
    },
    flagColors: ['#18181B', '#EF4444', '#FACC15'],
    stadiumName: 'Belgravia Sports Club, Harare',
    players: createRoster('pitbulls_harare', 'Pitbulls Harare', 'Zimbabwe', PITBULLS_NAMES, 76, SKIN_TONES_ZIM, '#EF4444'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'balanced', kickingFrequency: 'low' },
  },
  {
    id: 'mutare_sports_club',
    name: 'Mutare Sports Club',
    shortName: 'Mutare SC',
    code: 'MUT',
    tier: 'club',
    country: 'Zimbabwe',
    rating: 75,
    homeKit: {
      primary: '#0369A1',
      secondary: '#FFFFFF',
      accent: '#F59E0B',
      shorts: '#0F172A',
      socks: '#0369A1',
      collar: '#F59E0B',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#0369A1',
      accent: '#F59E0B',
      shorts: '#0369A1',
      socks: '#FFFFFF',
      collar: '#0369A1',
      pattern: 'sash',
    },
    flagColors: ['#0369A1', '#FFFFFF', '#F59E0B'],
    stadiumName: 'Mutare Sports Club Ground',
    players: createRoster('mutare_sports_club', 'Mutare Sports Club', 'Zimbabwe', MUTARE_SC_NAMES, 75, SKIN_TONES_ZIM, '#38BDF8'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'balanced', kickingFrequency: 'balanced' },
  },
  // --- ZIMBABWE SCHOOLBOY RUGBY TEAMS ---
  {
    id: 'falcon_college',
    name: 'Falcon College',
    shortName: 'Falcon',
    code: 'FAL',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 73,
    homeKit: {
      primary: '#1E293B',
      secondary: '#38BDF8',
      accent: '#FFFFFF',
      shorts: '#FFFFFF',
      socks: '#1E293B',
      collar: '#38BDF8',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#1E293B',
      accent: '#38BDF8',
      shorts: '#1E293B',
      socks: '#FFFFFF',
      collar: '#1E293B',
      pattern: 'sash',
    },
    flagColors: ['#1E293B', '#38BDF8', '#FFFFFF'],
    badgeEmblem: 'falcon',
    stadiumName: 'Esigodini Main Field, Bulawayo',
    players: createRoster('falcon_college', 'Falcon College', 'Zimbabwe', FALCON_NAMES, 73, SKIN_TONES_SA, '#38BDF8'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'blitz', kickingFrequency: 'balanced' },
  },
  {
    id: 'peterhouse',
    name: 'Peterhouse Boys',
    shortName: 'Peterhouse',
    code: 'PHB',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 73,
    homeKit: {
      primary: '#7F1D1D',
      secondary: '#FFFFFF',
      accent: '#D4AF37',
      shorts: '#FFFFFF',
      socks: '#7F1D1D',
      collar: '#D4AF37',
      pattern: 'stripes',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#7F1D1D',
      accent: '#D4AF37',
      shorts: '#7F1D1D',
      socks: '#FFFFFF',
      collar: '#7F1D1D',
      pattern: 'solid',
    },
    flagColors: ['#7F1D1D', '#FFFFFF', '#D4AF37'],
    badgeEmblem: 'crown',
    stadiumName: 'Calder Field, Marondera',
    players: createRoster('peterhouse', 'Peterhouse Boys', 'Zimbabwe', PETERHOUSE_NAMES, 73, SKIN_TONES_SA, '#D4AF37'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'balanced', kickingFrequency: 'balanced' },
  },
  {
    id: 'churchill',
    name: 'Churchill Bulldogs',
    shortName: 'Churchill',
    code: 'CHU',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 72,
    homeKit: {
      primary: '#111827',
      secondary: '#FFFFFF',
      accent: '#EAB308',
      shorts: '#111827',
      socks: '#FFFFFF',
      collar: '#EAB308',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#111827',
      accent: '#EAB308',
      shorts: '#111827',
      socks: '#F8FAFC',
      collar: '#111827',
      pattern: 'stripes',
    },
    flagColors: ['#111827', '#FFFFFF', '#EAB308'],
    badgeEmblem: 'bulldog',
    stadiumName: 'Churchill High Field, Eastlea',
    players: createRoster('churchill', 'Churchill School', 'Zimbabwe', CHURCHILL_NAMES, 72, SKIN_TONES_ZIM, '#EAB308'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'blitz', kickingFrequency: 'low' },
  },
  {
    id: 'st_johns',
    name: "St John's College",
    shortName: "St John's",
    code: 'SJC',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 72,
    homeKit: {
      primary: '#064E3B',
      secondary: '#FFFFFF',
      accent: '#FBBF24',
      shorts: '#FFFFFF',
      socks: '#064E3B',
      collar: '#FFFFFF',
      pattern: 'sash',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#064E3B',
      accent: '#FBBF24',
      shorts: '#064E3B',
      socks: '#FFFFFF',
      collar: '#064E3B',
      pattern: 'hoops',
    },
    flagColors: ['#064E3B', '#FFFFFF', '#FBBF24'],
    badgeEmblem: 'ram',
    stadiumName: 'Rolf Valley Field, Harare',
    players: createRoster('st_johns', "St John's College", 'Zimbabwe', ST_JOHNS_NAMES, 72, SKIN_TONES_SA, '#10B981'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'balanced', kickingFrequency: 'balanced' },
  },
  {
    id: 'cbc_bulawayo',
    name: 'CBC Bulawayo',
    shortName: 'CBC BYO',
    code: 'CBC',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 70,
    homeKit: {
      primary: '#0F766E',
      secondary: '#F8FAFC',
      accent: '#FACC15',
      shorts: '#0F172A',
      socks: '#0F766E',
      collar: '#F8FAFC',
      pattern: 'stripes',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: '#0F766E',
      accent: '#FACC15',
      shorts: '#0F766E',
      socks: '#F8FAFC',
      collar: '#0F766E',
      pattern: 'solid',
    },
    flagColors: ['#0F766E', '#F8FAFC', '#FACC15'],
    badgeEmblem: 'shield',
    stadiumName: 'Christian Brothers Field, Bulawayo',
    players: createRoster('cbc_bulawayo', 'CBC Bulawayo', 'Zimbabwe', CBC_BULAWAYO_NAMES, 70, SKIN_TONES_ZIM, '#14B8A6'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'balanced', kickingFrequency: 'low' },
  },
  {
    id: 'lomagundi',
    name: 'Lomagundi College',
    shortName: 'Lomagundi',
    code: 'LOM',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 70,
    homeKit: {
      primary: '#4338CA',
      secondary: '#FACC15',
      accent: '#FFFFFF',
      shorts: '#FFFFFF',
      socks: '#4338CA',
      collar: '#FACC15',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#4338CA',
      accent: '#FACC15',
      shorts: '#4338CA',
      socks: '#FFFFFF',
      collar: '#4338CA',
      pattern: 'sash',
    },
    flagColors: ['#4338CA', '#FACC15', '#FFFFFF'],
    badgeEmblem: 'lion',
    stadiumName: 'Lomagundi Field, Chinhoyi',
    players: createRoster('lomagundi', 'Lomagundi College', 'Zimbabwe', LOMAGUNDI_NAMES, 70, SKIN_TONES_SA, '#FACC15'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'balanced', kickingFrequency: 'low' },
  },
  {
    id: 'gateway',
    name: 'Gateway Panthers',
    shortName: 'Gateway',
    code: 'GTW',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 71,
    homeKit: {
      primary: '#047857',
      secondary: '#FACC15',
      accent: '#FFFFFF',
      shorts: '#111827',
      socks: '#047857',
      collar: '#FACC15',
      pattern: 'sash',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#047857',
      accent: '#FACC15',
      shorts: '#047857',
      socks: '#FFFFFF',
      collar: '#047857',
      pattern: 'hoops',
    },
    flagColors: ['#047857', '#FACC15', '#111827'],
    badgeEmblem: 'panther',
    stadiumName: 'Gateway Field, Emerald Hill Harare',
    players: createRoster('gateway', 'Gateway High School', 'Zimbabwe', GATEWAY_NAMES, 71, SKIN_TONES_ZIM, '#FACC15'),
    tactics: { attackWidth: 'wide', defenseLineSpeed: 'blitz', kickingFrequency: 'low' },
  },
  {
    id: 'hellenic',
    name: 'Hellenic Spartans',
    shortName: 'Hellenic',
    code: 'HEL',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 71,
    homeKit: {
      primary: '#0369A1',
      secondary: '#FFFFFF',
      accent: '#FACC15',
      shorts: '#FFFFFF',
      socks: '#0369A1',
      collar: '#FACC15',
      pattern: 'stripes',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#0369A1',
      accent: '#FACC15',
      shorts: '#0369A1',
      socks: '#FFFFFF',
      collar: '#0369A1',
      pattern: 'solid',
    },
    flagColors: ['#0369A1', '#FFFFFF', '#FACC15'],
    badgeEmblem: 'spartan',
    stadiumName: 'Hellenic Academy Field, Harare',
    players: createRoster('hellenic', 'Hellenic Academy', 'Zimbabwe', HELLENIC_NAMES, 71, SKIN_TONES_SA, '#38BDF8'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'balanced', kickingFrequency: 'balanced' },
  },
  {
    id: 'eaglesvale',
    name: 'Eaglesvale Eagles',
    shortName: 'Eaglesvale',
    code: 'EGL',
    tier: 'school',
    country: 'Zimbabwe',
    rating: 71,
    homeKit: {
      primary: '#14532D',
      secondary: '#D6AA45',
      accent: '#C62828',
      shorts: '#111827',
      socks: '#14532D',
      collar: '#D6AA45',
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#FFFFFF',
      secondary: '#14532D',
      accent: '#D6AA45',
      shorts: '#14532D',
      socks: '#FFFFFF',
      collar: '#14532D',
      pattern: 'sash',
    },
    flagColors: ['#14532D', '#D6AA45', '#C62828'],
    badgeEmblem: 'eagle',
    stadiumName: 'Eaglesvale Field, Willowvale Harare',
    players: createRoster('eaglesvale', 'Eaglesvale High School', 'Zimbabwe', EAGLESVALE_NAMES, 71, SKIN_TONES_ZIM, '#D6AA45'),
    tactics: { attackWidth: 'balanced', defenseLineSpeed: 'blitz', kickingFrequency: 'low' },
  },
];

export const INITIAL_TEAMS: TeamData[] = RAW_INITIAL_TEAMS.map((team) => ({
  ...team,
  tactics: deriveTeamTactics(team.tactics, team.id),
}));

export function createCustomSchoolTeam(config: {
  name: string;
  shortName: string;
  code: string;
  stadiumName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  badgeEmblem: BadgeEmblem;
}): TeamData {
  const cleanName = config.name.trim() || 'Harare Academy XV';
  const cleanShort = config.shortName.trim() || cleanName.split(' ')[0] || 'Academy';
  const cleanCode = (config.code.trim() || cleanShort.slice(0, 3)).toUpperCase().slice(0, 3);
  const customNames = [
    'Takudzwa Dube', 'Panashe Moyo', 'Kudzai Ndlovu', 'Munashe Sibanda', 'Farai Chikomba',
    'Tanaka Mpofu', 'Tinashe Ncube', 'Denzel Mhandu', 'Tatenda Gumbo', 'Malachi Chari',
    'Anesu Nyathi', 'Rufaro Marere', 'Blessed Katsande', 'Tawanda Sithole', 'Chiedza Shumba',
    'Simbarashe Hove', 'Kundai Makoni', 'Nyasha Bhebhe', 'Tendai Mutasa', 'Nigel Garwe',
    'Vusa Muchenje', 'Brandon Chigora', 'Shingirai Banda',
  ];
  return {
    id: 'custom_school',
    name: cleanName,
    shortName: cleanShort,
    code: cleanCode,
    tier: 'school',
    country: 'Zimbabwe',
    rating: 72,
    homeKit: {
      primary: config.primaryColor,
      secondary: config.secondaryColor,
      accent: config.accentColor,
      shorts: '#111827',
      socks: config.primaryColor,
      collar: config.accentColor,
      pattern: 'hoops',
    },
    awayKit: {
      primary: '#F8FAFC',
      secondary: config.primaryColor,
      accent: config.accentColor,
      shorts: config.primaryColor,
      socks: '#F8FAFC',
      collar: config.primaryColor,
      pattern: 'sash',
    },
    flagColors: [config.primaryColor, config.secondaryColor, config.accentColor],
    badgeEmblem: config.badgeEmblem,
    isCustom: true,
    stadiumName: config.stadiumName.trim() || `${cleanShort} Home Field, Zimbabwe`,
    players: createRoster('custom_school', cleanName, 'Zimbabwe', customNames, 72, SKIN_TONES_ZIM, config.accentColor),
    tactics: deriveTeamTactics({
      overallStrategy: 'expansive',
      attackFormation: '1-3-3-1',
      defensiveSystem: 'drift',
      playingTempo: 'fast_offload',
      kickingStrategy: 'balanced',
    }),
  };
}

export function isDerbyMatch(homeId: string, awayId: string): { isDerby: boolean; label: string; isSuperDerby: boolean } {
  const pair = [homeId, awayId].sort().join('__');
  if (pair === 'prince_edward__st_georges') {
    return {
      isDerby: true,
      isSuperDerby: true,
      label: "THE BIGGEST DERBY · PRINCE EDWARD VS ST GEORGE'S",
    };
  }
  if (
    pair === 'churchill__prince_edward' ||
    pair === 'st_georges__st_johns' ||
    pair === 'falcon_college__peterhouse' ||
    pair === 'gateway__hellenic' ||
    pair === 'churchill__eaglesvale'
  ) {
    return {
      isDerby: true,
      isSuperDerby: false,
      label: 'ZIMBABWE SCHOOLS RIVALRY DERBY',
    };
  }
  if (homeId === 'custom_school' || awayId === 'custom_school') {
    return {
      isDerby: false,
      isSuperDerby: false,
      label: '',
    };
  }
  return { isDerby: false, isSuperDerby: false, label: '' };
}

export function getTeamById(teams: TeamData[], id: string): TeamData {
  return teams.find((t) => t.id === id) ?? teams[0];
}
