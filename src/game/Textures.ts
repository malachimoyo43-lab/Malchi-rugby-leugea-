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
  const w = mowingLines ? 1024 : 512;
  const h = mowingLines ? 2048 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (mowingLines) {
    // Bright vibrant broadcast green mowed grass bands (24 bands along 120m length)
    const bandCount = 24;
    const bandH = h / bandCount;
    for (let i = 0; i < bandCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#238F3D' : '#31AD4E';
      ctx.fillRect(0, i * bandH, w, bandH + 1);
    }

    // Subtle cross-mow directional sheen near central channel
    const stripeW = w / 14;
    for (let s = 0; s < 14; s++) {
      ctx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.02)';
      ctx.fillRect(s * stripeW, 0, stripeW, h);
    }

    // Fine organic turf blade texture
    ctx.fillStyle = 'rgba(255,255,255,0.036)';
    for (let i = 0; i < 6500; i++) {
      const gx = Math.random() * w;
      const gy = Math.random() * h;
      ctx.fillRect(gx, gy, 1.5, 4.0);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.028)';
    for (let i = 0; i < 6500; i++) {
      const gx = Math.random() * w;
      const gy = Math.random() * h;
      ctx.fillRect(gx, gy, 1.5, 3.2);
    }
  } else {
    // Low Mode: Clean bright flat green turf without mowing lines for fast rendering
    ctx.fillStyle = '#2A9A45';
    ctx.fillRect(0, 0, w, h);
  }

  const toX = (m: number) => ((m + 35) / 70) * w;
  const toY = (m: number) => ((m + 60) / 120) * h;

  if (mowingLines) {
    const wearSpots: Array<[number, number, number]> = [
      [0, 0, 26],
      [0, -28, 18],
      [0, 28, 18],
      [-12, -14, 15],
      [12, 14, 15],
    ];
    for (const [wx, wy, rad] of wearSpots) {
      const grad = ctx.createRadialGradient(toX(wx), toY(wy), 2, toX(wx), toY(wy), rad);
      grad.addColorStop(0, 'rgba(116, 108, 60, 0.11)');
      grad.addColorStop(1, 'rgba(116, 108, 60, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(toX(wx), toY(wy), rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle in-goal differentiation (Z in [-60,-50] and [50,60]) keeping turf bright
  ctx.fillStyle = 'rgba(12, 54, 24, 0.14)';
  ctx.fillRect(0, 0, w, toY(-50));
  ctx.fillRect(0, toY(50), w, h - toY(50));

  // Center pitch Vusani Holdings turf watermark
  const scaleFactor = w / 1024;
  ctx.save();
  ctx.translate(toX(0), toY(0));
  ctx.scale(scaleFactor, scaleFactor);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 44px "Barlow Condensed", sans-serif';
  ctx.fillText('VUSANI HOLDINGS', 0, -18);
  ctx.font = '700 22px "Barlow Condensed", sans-serif';
  ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
  ctx.fillText('MALACHI RUGBY LEAGUE', 0, 20);
  ctx.restore();

  // Bright pure-white pitch markings
  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2.5, 4.8 * scaleFactor);

  // Outer perimeter (touchlines & dead-ball lines)
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Solid transverse lines: Try lines (±50), 22m lines (±28), Halfway (0)
  const solidZ = [-50, -28, 0, 28, 50];
  for (const z of solidZ) {
    const py = toY(z);
    ctx.beginPath();
    ctx.lineWidth = (z === 0 || Math.abs(z) === 50 ? 5.8 : 4.2) * scaleFactor;
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();
  }

  // Dashed 10m lines (±10) and 5m-from-try lines (±45)
  const dashedZ = [-45, -10, 10, 45];
  ctx.lineWidth = 3.6 * scaleFactor;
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
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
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

  ctx.fillStyle = '#06110B';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 184);

  ctx.fillStyle = homePrimary;
  ctx.fillRect(14, 14, 150, 114);
  ctx.fillStyle = awayPrimary;
  ctx.fillRect(348, 14, 150, 114);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 54px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(homeCode, 89, 72);
  ctx.fillText(awayCode, 423, 72);

  ctx.fillStyle = '#FACC15';
  ctx.font = '800 26px "Barlow Condensed", sans-serif';
  ctx.fillText('TEST MATCH', 256, 52);
  ctx.fillStyle = '#E5E7EB';
  ctx.font = '700 20px "Barlow Condensed", sans-serif';
  ctx.fillText('15-A-SIDE RUGBY UNION', 256, 92);

  ctx.fillStyle = '#0B2316';
  ctx.fillRect(14, 138, 484, 40);
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 20px "Barlow Condensed", sans-serif';
  ctx.fillText(stadiumName.toUpperCase(), 256, 159);

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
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

    // Subtle fabric weave
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1);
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
 * Generates a realistic 4-panel leather rugby ball texture with stitched laces and Zimbabwe gold trim.
 */
export function createRugbyBallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Off-white match leather base with subtle grain
  ctx.fillStyle = '#F4F6F4';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle dimpled grip dots across panels
  ctx.fillStyle = 'rgba(15, 23, 20, 0.08)';
  for (let y = 10; y < 246; y += 8) {
    for (let x = 8; x < 504; x += 8) {
      ctx.fillRect(x + ((y / 8) % 2) * 3, y, 2, 2);
    }
  }

  // 4-panel seams
  ctx.strokeStyle = 'rgba(20, 32, 25, 0.42)';
  ctx.lineWidth = 3;
  for (const sy of [64, 128, 192]) {
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(512, sy);
    ctx.stroke();
  }

  // Green & Gold championship end-bands and branding stripe
  ctx.fillStyle = '#0E5A36';
  ctx.fillRect(0, 108, 512, 16);
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(0, 124, 512, 6);

  // Stitched laces on top seam
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(196, 64);
  ctx.lineTo(316, 64);
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  for (let lx = 206; lx <= 306; lx += 16) {
    ctx.beginPath();
    ctx.moveTo(lx, 54);
    ctx.lineTo(lx, 74);
    ctx.stroke();
  }

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
}
