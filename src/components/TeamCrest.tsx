import React from 'react';
import { BadgeEmblem, TeamData } from '../types/rugby';

interface TeamCrestProps {
  team: TeamData;
  size?: 'sm' | 'md' | 'lg';
}

function renderEmblemMotif(emblem: BadgeEmblem | undefined, accent: string) {
  switch (emblem) {
    case 'tiger':
      return (
        <g stroke={accent} strokeWidth="2.1" strokeLinecap="round" fill="none" opacity="0.92">
          <path d="M12 10 L17 20" />
          <path d="M20 9 L20 20" />
          <path d="M28 10 L23 20" />
        </g>
      );
    case 'dragon':
      return (
        <path
          d="M20 8 L28 15 L24 20 L20 17 L16 20 L12 15 Z"
          fill={accent}
          opacity="0.92"
        />
      );
    case 'crown':
      return (
        <path
          d="M11 19 L13 10 L17 15 L20 8 L23 15 L27 10 L29 19 Z"
          fill={accent}
          opacity="0.94"
        />
      );
    case 'eagle':
    case 'falcon':
      return (
        <path
          d="M9 13 Q15 9 20 16 Q25 9 31 13 Q26 19 20 20 Q14 19 9 13 Z"
          fill={accent}
          opacity="0.94"
        />
      );
    case 'ram':
      return (
        <g stroke={accent} strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.94">
          <path d="M19 16 C14 10 9 12 11 17" />
          <path d="M21 16 C26 10 31 12 29 17" />
        </g>
      );
    case 'spartan':
      return (
        <path
          d="M15 20 L15 13 C15 9 25 9 25 13 L25 20 L22 20 L22 15 L18 15 L18 20 Z"
          fill={accent}
          opacity="0.94"
        />
      );
    case 'panther':
    case 'lion':
      return (
        <g fill={accent} opacity="0.92">
          <circle cx="20" cy="14" r="4.8" />
          <path d="M14 11 L16 8 L18 11 M22 11 L24 8 L26 11" />
        </g>
      );
    case 'bulldog':
      return (
        <g fill={accent} opacity="0.94">
          <rect x="13" y="10" width="14" height="9" rx="3" />
          <circle cx="17" cy="14" r="1.3" fill="#101010" />
          <circle cx="23" cy="14" r="1.3" fill="#101010" />
        </g>
      );
    case 'star':
      return (
        <path
          d="M20 8 L22.2 13.5 L28 13.8 L23.5 17.4 L25 22.8 L20 19.6 L15 22.8 L16.5 17.4 L12 13.8 L17.8 13.5 Z"
          fill={accent}
          opacity="0.95"
        />
      );
    default:
      return (
        <path
          d="M20 9 L28 13 L26 20 L20 22 L14 20 L12 13 Z"
          fill={accent}
          opacity="0.88"
        />
      );
  }
}

export const TeamCrest: React.FC<TeamCrestProps> = ({ team, size = 'md' }) => {
  const dims =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-14 h-14' : 'w-9 h-9';
  const fontSize = size === 'sm' ? 11.5 : size === 'lg' ? 12.5 : 12;

  return (
    <svg
      viewBox="0 0 40 44"
      className={`${dims} shrink-0`}
      role="img"
      aria-label={`${team.name} crest`}
    >
      <path
        d="M20 2 L37 8 L35 24 C33 34 27 40 20 42 C13 40 7 34 5 24 L3 8 Z"
        fill={team.homeKit.primary}
        stroke={team.homeKit.accent}
        strokeWidth="2.4"
      />
      <path
        d="M8 10 L32 10 L31 15 L9 15 Z"
        fill={team.homeKit.secondary}
        opacity="0.28"
      />
      {renderEmblemMotif(team.badgeEmblem, team.homeKit.accent)}
      <rect
        x="6.5"
        y="22.5"
        width="27"
        height="12.5"
        rx="2.5"
        fill="#101010"
        stroke={team.homeKit.accent}
        strokeWidth="0.9"
      />
      <text
        x="20"
        y="31.8"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="Barlow Condensed, sans-serif"
        fontWeight="800"
        fontSize={fontSize}
        letterSpacing="0.5"
      >
        {team.code}
      </text>
    </svg>
  );
};
