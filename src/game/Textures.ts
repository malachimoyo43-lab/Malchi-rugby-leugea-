import * as THREE from 'three';
import {
  drawSponsorBadgeOnCanvas,
  getSponsorByPlacement,
  OFFICIAL_SPONSORS,
} from '../data/sponsors';
import { TeamKit } from '../types/rugby';

function applyTextureDefaults(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an accurate Rugby Union 120m x 70m pitch texture.
 * Pitch coordinates in world: X in [-35, +35] (width 70m), Z in [-60, +60] (length 120m).
 * UV mapping: u -> X (-35..+35), v -> Z (-60..+60).
 */
export function createRugbyPitchTexture(
  maxAnisotropy: number,
  mowingLines = true
): THREE.CanvasTexture {
  const w = 1536;
  const h = 3072;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const scaleFactor = w / 1024;

  // Rich international broadcast emerald-green mowed grass bands (24 bands along 120m length)
  const bandCount = 24;
  const bandH = h / bandCount;
  for (let i = 0; i < bandCount; i++) {
    ctx.fillStyle = mowingLines && i % 2 === 0 ? '#1F6D28' : '#298332';
    ctx.fillRect(0, i * bandH, w, bandH + 2);
  }

  // Subtle longitudinal cross-cut sheen across pitch channels
  const stripeW = w / 14;
  for (let s = 0; s < 14; s++) {
    ctx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.026)' : 'rgba(0,0,0,0.022)';
    ctx.fillRect(s * stripeW, 0, stripeW, h);
  }

  // Subtle organic turf variation (seeded deterministic patches for lush depth)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 42; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const rx = (50 + rand() * 140) * scaleFactor;
    const ry = (70 + rand() * 180) * scaleFactor;
    const grad = ctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(54, 152, 62, 0.08)' : 'rgba(18, 72, 28, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - rx, py - ry, rx * 2, ry * 2);
  }

  // Multi-tone dense natural grass blades for crisp close-up texture
  ctx.fillStyle = 'rgba(255,255,255,0.036)';
  for (let i = 0; i < 14000; i++) {
    ctx.fillRect(rand() * w, rand() * h, 1.4 * scaleFactor, 4.4 * scaleFactor);
  }
  ctx.fillStyle = 'rgba(130, 210, 95, 0.045)';
  for (let i = 0; i < 8000; i++) {
    ctx.fillRect(rand() * w, rand() * h, 1.2 * scaleFactor, 3.6 * scaleFactor);
  }
  ctx.fillStyle = 'rgba(8, 28, 12, 0.042)';
  for (let i = 0; i < 12000; i++) {
    ctx.fillRect(rand() * w, rand() * h, 1.4 * scaleFactor, 3.8 * scaleFactor);
  }

  const toX = (m: number) => ((m + 35) / 70) * w;
  const toY = (m: number) => ((m + 60) / 120) * h;

  // Natural worn brown turf scuff patches around scrum channels, halfway, 22m & try lines
  const wearSpots: Array<[number, number, number, number]> = [
    [0, 0, 32, 0.16],
    [-2.5, -1.5, 22, 0.11],
    [2.5, 1.5, 22, 0.11],
    [0, -28, 26, 0.14],
    [0, 28, 26, 0.14],
    [-14, -28, 18, 0.1],
    [14, 28, 18, 0.1],
    [-12, -14, 17, 0.12],
    [12, 14, 17, 0.12],
    [0, -49.5, 28, 0.17],
    [0, 49.5, 28, 0.17],
    [-14, -49.5, 20, 0.13],
    [14, 49.5, 20, 0.13],
    [-4, -22, 14, 0.09],
    [4, 22, 14, 0.09],
  ];
  for (const [wx, wy, rad, alpha] of wearSpots) {
    const cx = toX(wx);
    const cy = toY(wy);
    const rPx = rad * scaleFactor;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rPx);
    grad.addColorStop(0, `rgba(102, 76, 42, ${alpha})`);
    grad.addColorStop(0.55, `rgba(108, 82, 46, ${alpha * 0.55})`);
    grad.addColorStop(1, 'rgba(108, 82, 46, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    ctx.fill();

    // Subtle mud/cleat flecks inside worn zone
    ctx.fillStyle = 'rgba(72, 50, 26, 0.16)';
    for (let f = 0; f < 22; f++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * rPx * 0.65;
      ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2.2 * scaleFactor, 3.2 * scaleFactor);
    }
  }

  // Subtle in-goal differentiation (Z in [-60,-50] and [50,60])
  ctx.fillStyle = 'rgba(10, 48, 22, 0.14)';
  ctx.fillRect(0, 0, w, toY(-50));
  ctx.fillRect(0, toY(50), w, h - toY(50));

  // Center pitch Vusani Holdings turf watermark
  ctx.save();
  ctx.translate(toX(0), toY(0));
  ctx.scale(scaleFactor, scaleFactor);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 44px "Barlow Condensed", sans-serif';
  ctx.fillText('VUSANI HOLDINGS', 0, -18);
  ctx.font = '700 22px "Barlow Condensed", sans-serif';
  ctx.fillStyle = 'rgba(250, 204, 21, 0.36)';
  ctx.fillText('MALACHI RUGBY LEAGUE', 0, 20);
  ctx.restore();

  // Bright pure-white pitch markings
  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(3, 4.8 * scaleFactor);

  // Outer perimeter (touchlines & dead-ball lines)
  ctx.strokeRect(2 * scaleFactor, 2 * scaleFactor, w - 4 * scaleFactor, h - 4 * scaleFactor);

  // Solid transverse lines: Try lines (±50, thickest), 22m lines (±28), Halfway (0)
  const solidZ = [-50, -28, 0, 28, 50];
  for (const z of solidZ) {
    const py = toY(z);
    ctx.beginPath();
    ctx.lineWidth = (Math.abs(z) === 50 ? 6.6 : z === 0 ? 5.6 : 4.4) * scaleFactor;
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();
  }

  // Dashed 10m lines (±10) and 5m-from-try lines (±45)
  const dashedZ = [-45, -10, 10, 45];
  ctx.lineWidth = 3.8 * scaleFactor;
  for (const z of dashedZ) {
    const py = toY(z);
    ctx.setLineDash([18 * scaleFactor, 16 * scaleFactor]);
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();
  }

  // 5m and 15m touchline dashed lines running lengthwise between try lines (-50 to +50)
  const longDashesX = [-30, -20, 20, 30];
  for (const x of longDashesX) {
    const px = toX(x);
    ctx.setLineDash([16 * scaleFactor, 22 * scaleFactor]);
    ctx.beginPath();
    ctx.moveTo(px, toY(-50));
    ctx.lineTo(px, toY(50));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Kickoff center mark
  ctx.beginPath();
  ctx.arc(toX(0), toY(0), 6.8 * scaleFactor, 0, Math.PI * 2);
  ctx.fill();

  // Turf yardage numerals
  ctx.font = `800 ${Math.round(32 * scaleFactor)}px "Barlow Condensed", sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.textAlign = 'center';
  for (const [z, label] of [
    [-28, '22'],
    [28, '22'],
    [-10, '10'],
    [10, '10'],
    [0, '50'],
  ] as const) {
    ctx.fillText(label, toX(-25), toY(z) - 18 * scaleFactor);
    ctx.fillText(label, toX(25), toY(z) - 18 * scaleFactor);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureDefaults(tex, maxAnisotropy, true);
}

/**
 * Generates linear PBR roughness & bump maps for turf micro-depth and rain puddles/sheen.
 */
export function createPitchSurfaceMaps(
  maxAnisotropy: number,
  isWet: boolean
): { roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 1024;

  // Roughness canvas (darker = glossier wet reflection, lighter = matte grass)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;

  const bandCount = 24;
  const bandH = h / bandCount;
  for (let i = 0; i < bandCount; i++) {
    if (isWet) {
      rCtx.fillStyle = i % 2 === 0 ? '#525252' : '#646464';
    } else {
      rCtx.fillStyle = i % 2 === 0 ? '#b8b8b8' : '#cfcfcf';
    }
    rCtx.fillRect(0, i * bandH, w, bandH + 1);
  }

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (isWet) {
    // Organic rain puddles reflecting floodlights & sky
    for (let i = 0; i < 34; i++) {
      const px = rand() * w;
      const py = rand() * h;
      const rad = 18 + rand() * 52;
      const g = rCtx.createRadialGradient(px, py, 2, px, py, rad);
      g.addColorStop(0, 'rgba(26, 26, 26, 0.85)');
      g.addColorStop(0.65, 'rgba(46, 46, 46, 0.45)');
      g.addColorStop(1, 'rgba(80, 80, 80, 0)');
      rCtx.fillStyle = g;
      rCtx.beginPath();
      rCtx.arc(px, py, rad, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  // Bump canvas (vertical blade grain + worn scrimmage hollows)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  bCtx.fillStyle = 'rgba(210, 210, 210, 0.28)';
  for (let i = 0; i < 9000; i++) {
    bCtx.fillRect(rand() * w, rand() * h, 1.2, 3.0);
  }
  bCtx.fillStyle = 'rgba(50, 50, 50, 0.25)';
  for (let i = 0; i < 8000; i++) {
    bCtx.fillRect(rand() * w, rand() * h, 1.2, 2.5);
  }

  return {
    roughnessMap: applyTextureDefaults(new THREE.CanvasTexture(rCanvas), maxAnisotropy, false),
    bumpMap: applyTextureDefaults(new THREE.CanvasTexture(bCanvas), maxAnisotropy, false),
  };
}

/**
 * Generates an atmospheric gradient sky-dome texture for day, dusk, night, overcast & rain.
 */
export function createSkyDomeTexture(
  timeOfDay: 'day' | 'dusk' | 'night',
  weather: 'clear' | 'overcast' | 'rain'
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (timeOfDay === 'day') {
    if (weather === 'clear') {
      grad.addColorStop(0.0, '#1D5EA8');
      grad.addColorStop(0.32, '#4E97D9');
      grad.addColorStop(0.54, '#A8D4F5');
      grad.addColorStop(0.68, '#D9EEFB');
      grad.addColorStop(1.0, '#1C3E22');
    } else {
      grad.addColorStop(0.0, '#374754');
      grad.addColorStop(0.36, '#586A78');
      grad.addColorStop(0.58, '#7A8C99');
      grad.addColorStop(1.0, '#1D2F23');
    }
  } else if (timeOfDay === 'dusk') {
    grad.addColorStop(0.0, '#111936');
    grad.addColorStop(0.28, '#2C325C');
    grad.addColorStop(0.45, weather === 'clear' ? '#8C4866' : '#4E4B63');
    grad.addColorStop(0.55, weather === 'clear' ? '#EC8F4E' : '#6B5B6E');
    grad.addColorStop(0.63, weather === 'clear' ? '#FDE68A' : '#585866');
    grad.addColorStop(1.0, '#122118');
  } else {
    grad.addColorStop(0.0, '#030712');
    grad.addColorStop(0.35, '#091224');
    grad.addColorStop(0.54, '#132440');
    grad.addColorStop(0.64, '#1D334E');
    grad.addColorStop(1.0, '#07120C');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  let seed = 8812;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Subtle stars at clear night/dusk zenith
  if (timeOfDay === 'night' && weather === 'clear') {
    for (let i = 0; i < 160; i++) {
      const sx = rand() * w;
      const sy = rand() * h * 0.36;
      const a = 0.25 + rand() * 0.55;
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }
  }

  // Atmospheric cloud streaks in upper hemisphere
  const cloudCount = weather === 'clear' ? 18 : 34;
  for (let i = 0; i < cloudCount; i++) {
    const cx = rand() * w;
    const cy = h * (0.14 + rand() * 0.32);
    const rx = 28 + rand() * 78;
    const ry = 5 + rand() * 14;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const cg = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
    const col =
      timeOfDay === 'dusk'
        ? weather === 'clear'
          ? 'rgba(253, 186, 116, 0.22)'
          : 'rgba(130, 130, 150, 0.22)'
        : timeOfDay === 'night'
        ? 'rgba(56, 82, 122, 0.16)'
        : weather === 'clear'
        ? 'rgba(255, 255, 255, 0.22)'
        : 'rgba(200, 212, 224, 0.18)';
    cg.addColorStop(0, col);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp upper roof fascia branding displaying all official league sponsors.
 */
export function createRoofFasciaSponsorTexture(
  teamLabel: string,
  primaryHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09150F';
  ctx.fillRect(0, 0, 2048, 128);
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 2048, 14);
  ctx.fillStyle = '#D6AA45';
  ctx.fillRect(0, 114, 2048, 14);

  const items = [
    teamLabel.toUpperCase(),
    'VUSANI HOLDINGS',
    'MALACHI RUGBY LEAGUE',
    'VUSANI BANKING',
    'RISE FOUNDATION',
    'MALACHI FOUNDATION',
    'VUSANI YOUTH MOVEMENT',
    'VUSANI BUSINESS ASSISTANT',
    'VUSANI CONSTRUCTION',
  ];
  const slotW = 2048 / items.length;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  items.forEach((txt, i) => {
    const cx = i * slotW + slotW * 0.5;
    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#D6AA45';
    ctx.font = '800 22px "Barlow Condensed", sans-serif';
    ctx.fillText(txt, cx, 64);
    if (i > 0) {
      ctx.fillStyle = 'rgba(214, 170, 69, 0.35)';
      ctx.fillRect(i * slotW, 24, 2, 80);
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  return applyTextureDefaults(tex, maxAnisotropy, true);
}

/**
 * Generates a player tunnel entrance portal graphic.
 */
export function createTunnelBannerTexture(
  teamName: string,
  primaryHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#09130D';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 512, 16);
  ctx.strokeStyle = '#D6AA45';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#D6AA45';
  ctx.font = '800 24px "Barlow Condensed", sans-serif';
  ctx.fillText('VUSANI HOLDINGS · PLAYERS TUNNEL', 256, 46);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "Barlow Condensed", sans-serif';
  ctx.fillText(teamName.toUpperCase(), 256, 88);

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
}

export interface JumboScreenState {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  homeCode: string;
  homePrimary: string;
  awayCode: string;
  awayPrimary: string;
  stadiumName: string;
}

export function updateJumboScreenCanvas(
  jumbo: JumboScreenState,
  homeScore: number,
  awayScore: number,
  clockSeconds: number,
  half: 1 | 2
): void {
  const { ctx, texture, homeCode, homePrimary, awayCode, awayPrimary, stadiumName } = jumbo;

  ctx.fillStyle = '#06110B';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#D6AA45';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 184);

  ctx.fillStyle = homePrimary;
  ctx.fillRect(14, 14, 150, 114);
  ctx.fillStyle = awayPrimary;
  ctx.fillRect(348, 14, 150, 114);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px "Barlow Condensed", sans-serif';
  ctx.fillText(homeCode, 89, 42);
  ctx.fillText(awayCode, 423, 42);

  ctx.fillStyle = '#FACC15';
  ctx.font = '800 56px "Barlow Condensed", sans-serif';
  ctx.fillText(String(homeScore), 89, 92);
  ctx.fillText(String(awayScore), 423, 92);

  const mins = Math.floor(clockSeconds / 60);
  const secs = Math.floor(clockSeconds % 60);
  const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 42px "Barlow Condensed", sans-serif';
  ctx.fillText(clockStr, 256, 56);
  ctx.fillStyle = '#D6AA45';
  ctx.font = '800 20px "Barlow Condensed", sans-serif';
  ctx.fillText(`${half === 1 ? '1ST HALF' : '2ND HALF'} · MALACHI LEAGUE`, 256, 98);

  ctx.fillStyle = '#0B2316';
  ctx.fillRect(14, 138, 484, 40);
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 18px "Barlow Condensed", sans-serif';
  ctx.fillText(`${stadiumName.toUpperCase()} · VUSANI HOLDINGS`, 256, 159);

  texture.needsUpdate = true;
}

export function createJumboScreenTexture(
  homeCode: string,
  homePrimary: string,
  awayCode: string,
  awayPrimary: string,
  stadiumName: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const texture = applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
  const state: JumboScreenState = {
    canvas,
    ctx,
    texture,
    homeCode,
    homePrimary,
    awayCode,
    awayPrimary,
    stadiumName,
  };
  updateJumboScreenCanvas(state, 0, 0, 0, 1);
  return texture;
}

export function createJumboScreenState(
  homeCode: string,
  homePrimary: string,
  awayCode: string,
  awayPrimary: string,
  stadiumName: string,
  maxAnisotropy: number
): JumboScreenState {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const texture = applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
  const state: JumboScreenState = {
    canvas,
    ctx,
    texture,
    homeCode,
    homePrimary,
    awayCode,
    awayPrimary,
    stadiumName,
  };
  updateJumboScreenCanvas(state, 0, 0, 0, 1);
  return state;
}

/**
 * Generates a realistic Rugby Jersey texture wrapped around torso cylinder/box:
 * Front half (left half of UV X: 0..0.5 -> actually let's map Box/Cylinder cleanly:
 * On a torso BoxGeometry, we can supply dedicated Front, Back, Side materials OR a UV-mapped canvas).
 * Let's return dedicated Front & Back CanvasTextures for ultra-sharp crispness on numbers & sponsor logos!
 */
export function createJerseyFaceTextures(
  kit: TeamKit,
  shirtNumber: number,
  maxAnisotropy: number
): {
  frontMap: THREE.CanvasTexture;
  backMap: THREE.CanvasTexture;
  sideMap: THREE.CanvasTexture;
  sleeveLeftMap: THREE.CanvasTexture;
  sleeveRightMap: THREE.CanvasTexture;
  shortsMap: THREE.CanvasTexture;
} {
  const drawBasePattern = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = kit.primary;
    ctx.fillRect(0, 0, w, h);

    if (kit.pattern === 'hoops') {
      ctx.fillStyle = kit.secondary;
      const band = h / 7;
      for (let i = 1; i < 7; i += 2) {
        ctx.fillRect(0, i * band, w, band * 0.55);
      }
    } else if (kit.pattern === 'stripes') {
      ctx.fillStyle = kit.secondary;
      const sw = w / 7;
      for (let i = 1; i < 7; i += 2) {
        ctx.fillRect(i * sw, 0, sw * 0.65, h);
      }
    } else if (kit.pattern === 'sash') {
      ctx.save();
      ctx.fillStyle = kit.secondary;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.35, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(w * 0.65, h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Subtle breathable rugby weave + diagonal/vertical chest & torso cloth fold shading
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < h; y += 5) {
      ctx.fillRect(0, y, w, 1);
    }
    const chestGrad = ctx.createLinearGradient(0, 0, 0, h);
    chestGrad.addColorStop(0, 'rgba(255,255,255,0.09)');
    chestGrad.addColorStop(0.38, 'rgba(255,255,255,0.01)');
    chestGrad.addColorStop(0.75, 'rgba(0,0,0,0.08)');
    chestGrad.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = chestGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle fabric crease folds near ribs/waist
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 3;
    for (const fy of [0.58, 0.72, 0.84]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.14, h * fy);
      ctx.quadraticCurveTo(w * 0.5, h * (fy + 0.03), w * 0.86, h * (fy - 0.01));
      ctx.stroke();
    }
    // Collar V trim
    ctx.fillStyle = kit.collar;
    ctx.beginPath();
    ctx.moveTo(w * 0.32, 0);
    ctx.lineTo(w * 0.68, 0);
    ctx.lineTo(w * 0.5, h * 0.12);
    ctx.closePath();
    ctx.fill();
  };

  // FRONT TORSO (Vusani Holdings main chest + Vusani Youth Movement secondary front)
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = 256;
  frontCanvas.height = 320;
  const fCtx = frontCanvas.getContext('2d')!;
  drawBasePattern(fCtx, 256, 320);

  // Small chest crest + number badge
  fCtx.fillStyle = kit.accent;
  fCtx.beginPath();
  fCtx.arc(54, 72, 18, 0, Math.PI * 2);
  fCtx.fill();
  fCtx.fillStyle = '#0B1215';
  fCtx.font = '800 18px "Barlow Condensed", sans-serif';
  fCtx.textAlign = 'center';
  fCtx.textBaseline = 'middle';
  fCtx.fillText(String(shirtNumber), 54, 73);

  // Secondary front sponsor (Vusani Youth Movement)
  const youthSponsor = getSponsorByPlacement('front_secondary');
  drawSponsorBadgeOnCanvas(fCtx, youthSponsor, 108, 52, 132, 38, {
    compact: true,
    bgFill: true,
  });

  // Main chest sponsor (Vusani Holdings)
  const mainSponsor = getSponsorByPlacement('front_main');
  drawSponsorBadgeOnCanvas(fCtx, mainSponsor, 22, 128, 212, 68, {
    compact: false,
    bgFill: true,
  });

  // BACK TORSO (Rise Foundation upper back + Bold Number + Vusani Banking lower back)
  const backCanvas = document.createElement('canvas');
  backCanvas.width = 256;
  backCanvas.height = 320;
  const bCtx = backCanvas.getContext('2d')!;
  drawBasePattern(bCtx, 256, 320);

  const upperBack = getSponsorByPlacement('back_upper');
  drawSponsorBadgeOnCanvas(bCtx, upperBack, 28, 28, 200, 42, {
    compact: true,
    bgFill: true,
  });

  // Crisp Shirt Number with high-contrast outline
  bCtx.font = '800 132px "Barlow Condensed", sans-serif';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.lineWidth = 8;
  bCtx.strokeStyle = '#090D0B';
  bCtx.strokeText(String(shirtNumber), 128, 152);
  bCtx.fillStyle = '#FFFFFF';
  bCtx.fillText(String(shirtNumber), 128, 152);

  const lowerBack = getSponsorByPlacement('back_lower');
  drawSponsorBadgeOnCanvas(bCtx, lowerBack, 28, 240, 200, 46, {
    compact: true,
    bgFill: true,
  });

  // SIDE TORSO
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 128;
  sideCanvas.height = 256;
  const sCtx = sideCanvas.getContext('2d')!;
  drawBasePattern(sCtx, 128, 256);

  // LEFT SLEEVE (Vusani Business Assistant)
  const slCanvas = document.createElement('canvas');
  slCanvas.width = 128;
  slCanvas.height = 128;
  const slCtx = slCanvas.getContext('2d')!;
  slCtx.fillStyle = kit.primary;
  slCtx.fillRect(0, 0, 128, 128);
  slCtx.fillStyle = kit.accent;
  slCtx.fillRect(0, 108, 128, 20);
  drawSponsorBadgeOnCanvas(
    slCtx,
    getSponsorByPlacement('sleeve_left'),
    8,
    36,
    112,
    46,
    { compact: true, bgFill: true }
  );

  // RIGHT SLEEVE (Malachi Foundation)
  const srCanvas = document.createElement('canvas');
  srCanvas.width = 128;
  srCanvas.height = 128;
  const srCtx = srCanvas.getContext('2d')!;
  srCtx.fillStyle = kit.primary;
  srCtx.fillRect(0, 0, 128, 128);
  srCtx.fillStyle = kit.accent;
  srCtx.fillRect(0, 108, 128, 20);
  drawSponsorBadgeOnCanvas(
    srCtx,
    getSponsorByPlacement('sleeve_right'),
    8,
    36,
    112,
    46,
    { compact: true, bgFill: true }
  );

  // SHORTS (Vusani Construction)
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  shCtx.fillStyle = kit.shorts;
  shCtx.fillRect(0, 0, 128, 128);
  shCtx.fillStyle = kit.accent;
  shCtx.fillRect(0, 114, 128, 14);
  drawSponsorBadgeOnCanvas(
    shCtx,
    getSponsorByPlacement('shorts'),
    10,
    56,
    108,
    38,
    { compact: true, bgFill: true }
  );

  return {
    frontMap: applyTextureDefaults(new THREE.CanvasTexture(frontCanvas), maxAnisotropy),
    backMap: applyTextureDefaults(new THREE.CanvasTexture(backCanvas), maxAnisotropy),
    sideMap: applyTextureDefaults(new THREE.CanvasTexture(sideCanvas), maxAnisotropy),
    sleeveLeftMap: applyTextureDefaults(new THREE.CanvasTexture(slCanvas), maxAnisotropy),
    sleeveRightMap: applyTextureDefaults(new THREE.CanvasTexture(srCanvas), maxAnisotropy),
    shortsMap: applyTextureDefaults(new THREE.CanvasTexture(shCanvas), maxAnisotropy),
  };
}

/**
 * Generates a scrolling LED perimeter hoarding texture showcasing all 7 official sponsors.
 */
export function createSponsorHoardingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const count = OFFICIAL_SPONSORS.length;
  const slotW = canvas.width / count;

  OFFICIAL_SPONSORS.forEach((sponsor, idx) => {
    drawSponsorBadgeOnCanvas(ctx, sponsor, idx * slotW + 2, 4, slotW - 4, 120, {
      compact: false,
      bgFill: true,
    });
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return applyTextureDefaults(tex, maxAnisotropy, true);
}

/**
 * Generates a striped national flag CanvasTexture.
 */
export function createFlagTexture(
  colors: [string, string, string],
  label: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = colors[0];
  ctx.fillRect(0, 0, 256, 54);
  ctx.fillStyle = colors[1];
  ctx.fillRect(0, 54, 256, 52);
  ctx.fillStyle = colors[2];
  ctx.fillRect(0, 106, 256, 54);

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(68, 52, 120, 56);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 80);

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
}

/**
 * Generates a realistic 4-panel white match rugby ball texture with VUSANI HOLDINGS branding, Zimbabwe green/gold trim & high-contrast laces.
 */
export function createRugbyBallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Clean pearl-white match leather base with subtle shading towards seams
  const ballGrad = ctx.createLinearGradient(0, 0, 0, 512);
  ballGrad.addColorStop(0, '#E8ECEF');
  ballGrad.addColorStop(0.25, '#FFFFFF');
  ballGrad.addColorStop(0.5, '#F8FAFC');
  ballGrad.addColorStop(0.75, '#FFFFFF');
  ballGrad.addColorStop(1, '#E2E8F0');
  ctx.fillStyle = ballGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle moulded rubber grip dimples for realistic texture without muddying the white
  ctx.fillStyle = 'rgba(100, 116, 139, 0.14)';
  for (let y = 12; y < 500; y += 12) {
    for (let x = 12; x < 1012; x += 12) {
      ctx.fillRect(x + ((y / 12) % 2) * 5, y, 3.2, 3.2);
    }
  }

  // Dark green & gold tip bands at both ends of the rugby ball (left/right U gradient poles)
  ctx.fillStyle = '#123D2A';
  ctx.fillRect(0, 0, 135, 512);
  ctx.fillRect(889, 0, 135, 512);
  ctx.fillStyle = '#D6AA45';
  ctx.fillRect(135, 0, 18, 512);
  ctx.fillRect(871, 0, 18, 512);

  // Crisp 4-panel dark seams
  ctx.strokeStyle = 'rgba(16, 24, 20, 0.55)';
  ctx.lineWidth = 4;
  for (const sy of [128, 256, 384]) {
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(1024, sy);
    ctx.stroke();
  }

  // Bold "VUSANI HOLDINGS" sponsor typography printed across opposite main panels
  const drawSponsorPanel = (centerY: number) => {
    ctx.save();
    ctx.translate(512, centerY);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Gold accent rule above & below
    ctx.fillStyle = '#D6AA45';
    ctx.fillRect(-195, -28, 390, 4);
    ctx.fillRect(-195, 24, 390, 4);

    ctx.fillStyle = '#101010';
    ctx.font = '900 44px "Barlow Condensed", Arial, sans-serif';
    ctx.fillText('VUSANI HOLDINGS', 0, -2);
    ctx.restore();
  };

  drawSponsorPanel(192);
  drawSponsorPanel(320);
  drawSponsorPanel(448);

  // High-contrast stitched lace placket along top seam (y=64)
  ctx.fillStyle = '#123D2A';
  ctx.fillRect(360, 44, 304, 40);
  ctx.strokeStyle = '#D6AA45';
  ctx.lineWidth = 3;
  ctx.strokeRect(360, 44, 304, 40);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(380, 64);
  ctx.lineTo(644, 64);
  ctx.stroke();
  for (let lx = 398; lx <= 626; lx += 28) {
    ctx.beginPath();
    ctx.moveTo(lx, 49);
    ctx.lineTo(lx, 79);
    ctx.stroke();
  }

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
}
