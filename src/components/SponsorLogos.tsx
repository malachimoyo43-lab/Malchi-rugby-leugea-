import React from 'react';
import { OFFICIAL_SPONSORS, SponsorConfig } from '../data/sponsors';

export const MalachiTitleLockup: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <svg
      viewBox="0 0 640 165"
      className={compact ? 'w-64 h-auto' : 'w-[340px] sm:w-[460px] md:w-[540px] h-auto'}
      role="img"
      aria-label="Malachi Rugby League"
    >
      <defs>
        <linearGradient id="mrlGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="50%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#A16207" />
        </linearGradient>
        <linearGradient id="mrlEmerald" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
      </defs>

      {/* Heritage Shield Emblem */}
      <g transform="translate(14, 16)">
        <path
          d="M52 4 L98 20 L92 78 C88 106 72 124 52 134 C32 124 16 106 12 78 L6 20 Z"
          fill="#09150E"
          stroke="url(#mrlGold)"
          strokeWidth="3.5"
        />
        <path
          d="M52 14 L88 27 L83 76 C80 99 67 113 52 121 C37 113 24 99 21 76 L16 27 Z"
          fill="url(#mrlEmerald)"
          opacity="0.92"
        />
        {/* Rising Zimbabwe Bird / Rugby Ball Crest */}
        <ellipse
          cx="52"
          cy="66"
          rx="14"
          ry="24"
          transform="rotate(-24 52 66)"
          fill="#F8FAFC"
          stroke="#09150E"
          strokeWidth="2.5"
        />
        <path
          d="M44 55 L60 77 M49 52 L57 60 M47 72 L55 80"
          stroke="#09150E"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M28 96 L52 84 L76 96"
          fill="none"
          stroke="url(#mrlGold)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Wordmark Typography */}
      <text
        x="132"
        y="56"
        fill="url(#mrlGold)"
        fontFamily="Barlow Condensed, sans-serif"
        fontWeight="800"
        fontSize="22"
        letterSpacing="4.5"
      >
        ZIMBABWE RUGBY UNION SIMULATION
      </text>
      <text
        x="130"
        y="104"
        fill="#FFFFFF"
        fontFamily="Barlow Condensed, sans-serif"
        fontWeight="800"
        fontSize="56"
        letterSpacing="1.5"
      >
        MALACHI RUGBY
      </text>
      <text
        x="132"
        y="142"
        fill="#EAB308"
        fontFamily="Barlow Condensed, sans-serif"
        fontWeight="700"
        fontSize="30"
        letterSpacing="6"
      >
        LEAGUE · RISE. WORK. BUILD.
      </text>
    </svg>
  );
};

export const SponsorLogoCard: React.FC<{
  sponsor: SponsorConfig;
  compact?: boolean;
}> = ({ sponsor, compact = false }) => {
  return (
    <div
      className={`flex items-center gap-2.5 border border-white/10 bg-[#0c1611] ${
        compact ? 'px-3 py-2 rounded' : 'p-3.5 rounded-md'
      }`}
    >
      <svg viewBox="0 0 36 36" className={compact ? 'w-6 h-6 shrink-0' : 'w-8 h-8 shrink-0'}>
        <rect width="36" height="36" rx="4" fill={sponsor.primaryColor} />
        {sponsor.id.includes('foundation') ? (
          <path
            d="M18 7 L30 27 L23 27 L18 18 L13 27 L6 27 Z"
            fill={sponsor.accentColor}
          />
        ) : (
          <path
            d="M18 6 L30 18 L18 30 L6 18 Z"
            fill={sponsor.accentColor}
          />
        )}
      </svg>
      <div className="min-w-0">
        <div className="text-xs font-bold tracking-wide text-white truncate">
          {sponsor.name}
        </div>
        <div className="text-[11px] text-stone-400 truncate">
          {sponsor.placementLabel}
        </div>
      </div>
    </div>
  );
};

export const OfficialSponsorsStrip: React.FC = () => {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-stone-300/90">
      <span className="text-amber-400 font-semibold tracking-wider uppercase">
        Official Partners
      </span>
      {OFFICIAL_SPONSORS.map((sp, i) => (
        <React.Fragment key={sp.id}>
          {i > 0 && <span className="text-stone-600" aria-hidden="true">·</span>}
          <span className="whitespace-nowrap font-medium">{sp.name}</span>
        </React.Fragment>
      ))}
    </div>
  );
};
