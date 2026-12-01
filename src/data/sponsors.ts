export type SponsorPlacement =
  | 'front_main'
  | 'front_secondary'
  | 'sleeve_left'
  | 'sleeve_right'
  | 'back_upper'
  | 'back_lower'
  | 'shorts';

export interface SponsorConfig {
  id: string;
  name: string;
  shortTag: string;
  placement: SponsorPlacement;
  placementLabel: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  careerBonusCredits: number;
}

export const OFFICIAL_SPONSORS: SponsorConfig[] = [
  {
    id: 'vusani_holdings',
    name: 'Vusani Holdings',
    shortTag: 'VUSANI HOLDINGS',
    placement: 'front_main',
    placementLabel: 'Main Chest Sponsor',
    tagline: 'Building Tomorrow Together',
    primaryColor: '#0A2540',
    accentColor: '#D4AF37',
    textColor: '#FFFFFF',
    careerBonusCredits: 450,
  },
  {
    id: 'vusani_youth_movement',
    name: 'Vusani Youth Movement',
    shortTag: 'VUSANI YOUTH',
    placement: 'front_secondary',
    placementLabel: 'Secondary Front Sponsor',
    tagline: 'Empowering Rising Talent',
    primaryColor: '#0B6E3B',
    accentColor: '#FACC15',
    textColor: '#FFFFFF',
    careerBonusCredits: 250,
  },
  {
    id: 'vusani_business_assistant',
    name: 'Vusani Business Assistant',
    shortTag: 'VUSANI ASSIST',
    placement: 'sleeve_left',
    placementLabel: 'Left Sleeve',
    tagline: 'Smart Enterprise Solutions',
    primaryColor: '#1E293B',
    accentColor: '#38BDF8',
    textColor: '#F8FAFC',
    careerBonusCredits: 220,
  },
  {
    id: 'malachi_foundation',
    name: 'Malachi Foundation',
    shortTag: 'MALACHI FOUNDATION',
    placement: 'sleeve_right',
    placementLabel: 'Right Sleeve',
    tagline: 'Rise. Work. Build.',
    primaryColor: '#3B0764',
    accentColor: '#EAB308',
    textColor: '#FFFFFF',
    careerBonusCredits: 300,
  },
  {
    id: 'rise_foundation',
    name: 'Rise Foundation',
    shortTag: 'RISE FOUNDATION',
    placement: 'back_upper',
    placementLabel: 'Upper Back',
    tagline: 'Community & Sport Pathways',
    primaryColor: '#7C2D12',
    accentColor: '#FBBF24',
    textColor: '#FFFFFF',
    careerBonusCredits: 240,
  },
  {
    id: 'vusani_banking',
    name: 'Vusani Banking',
    shortTag: 'VUSANI BANKING',
    placement: 'back_lower',
    placementLabel: 'Lower Back',
    tagline: 'Trusted Financial Strength',
    primaryColor: '#064E3B',
    accentColor: '#34D399',
    textColor: '#FFFFFF',
    careerBonusCredits: 320,
  },
  {
    id: 'vusani_construction',
    name: 'Vusani Construction',
    shortTag: 'VUSANI BUILD',
    placement: 'shorts',
    placementLabel: 'Shorts Sponsor',
    tagline: 'Foundations of Champions',
    primaryColor: '#27272A',
    accentColor: '#F59E0B',
    textColor: '#FAFAFA',
    careerBonusCredits: 280,
  },
];

export function getSponsorByPlacement(placement: SponsorPlacement): SponsorConfig {
  return (
    OFFICIAL_SPONSORS.find((s) => s.placement === placement) ?? OFFICIAL_SPONSORS[0]
  );
}

/**
 * Draws a crisp procedural vector emblem + wordmark for any official sponsor onto a 2D Canvas.
 * Used on 3D jerseys, shorts, goalpost pads, and stadium LED advertising boards.
 */
export function drawSponsorBadgeOnCanvas(
  ctx: CanvasRenderingContext2D,
  sponsor: SponsorConfig,
  x: number,
  y: number,
  w: number,
  h: number,
  options?: { invertText?: boolean; compact?: boolean; bgFill?: boolean }
): void {
  const invert = options?.invertText ?? false;
  const compact = options?.compact ?? false;

  ctx.save();
  if (options?.bgFill) {
    ctx.fillStyle = sponsor.primaryColor;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = sponsor.accentColor;
    ctx.fillRect(x, y + h - Math.max(3, h * 0.08), w, Math.max(3, h * 0.08));
  }

  const fg = invert ? '#0F172A' : sponsor.textColor;
  const accent = sponsor.accentColor;

  // Geometric Shield / Chevron emblem on the left
  const iconSize = Math.min(h * 0.62, w * 0.22);
  const iconX = x + w * (compact ? 0.14 : 0.08);
  const iconY = y + h * 0.5;

  ctx.fillStyle = accent;
  ctx.beginPath();
  if (sponsor.id === 'malachi_foundation' || sponsor.id === 'rise_foundation') {
    // Rising chevron mark
    ctx.moveTo(iconX, iconY - iconSize * 0.45);
    ctx.lineTo(iconX + iconSize * 0.48, iconY + iconSize * 0.35);
    ctx.lineTo(iconX + iconSize * 0.18, iconY + iconSize * 0.35);
    ctx.lineTo(iconX, iconY + iconSize * 0.02);
    ctx.lineTo(iconX - iconSize * 0.18, iconY + iconSize * 0.35);
    ctx.lineTo(iconX - iconSize * 0.48, iconY + iconSize * 0.35);
  } else {
    // Architectural shield / Vusani diamond
    ctx.moveTo(iconX, iconY - iconSize * 0.45);
    ctx.lineTo(iconX + iconSize * 0.44, iconY);
    ctx.lineTo(iconX, iconY + iconSize * 0.45);
    ctx.lineTo(iconX - iconSize * 0.44, iconY);
  }
  ctx.closePath();
  ctx.fill();

  // Sponsor Wordmark
  ctx.fillStyle = fg;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const fontSize = Math.max(10, Math.floor(h * (compact ? 0.36 : 0.34)));
  ctx.font = `800 ${fontSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const textX = iconX + iconSize * 0.68;
  const label = compact ? sponsor.shortTag : sponsor.name.toUpperCase();
  ctx.fillText(label, textX, y + h * (compact ? 0.5 : 0.42), w - (textX - x) - 8);

  if (!compact && h >= 44) {
    ctx.fillStyle = accent;
    ctx.font = `600 ${Math.max(9, Math.floor(h * 0.18))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      sponsor.tagline.toUpperCase(),
      textX,
      y + h * 0.72,
      w - (textX - x) - 8
    );
  }

  ctx.restore();
}
