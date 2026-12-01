import React from 'react';
import { TeamData } from '../types/rugby';

interface TeamCrestProps {
  team: TeamData;
  size?: 'sm' | 'md' | 'lg';
}

export const TeamCrest: React.FC<TeamCrestProps> = ({ team, size = 'md' }) => {
  const dims =
    size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-12 h-12' : 'w-8 h-8';
  const fontSize = size === 'sm' ? 12 : size === 'lg' ? 13 : 12;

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
        strokeWidth="2.2"
      />
      <path
        d="M8 12 L32 12 L31 18 L9 18 Z"
        fill={team.flagColors[0]}
        opacity="0.9"
      />
      <path
        d="M9 18 L31 18 L30 23 L10 23 Z"
        fill={team.flagColors[1]}
        opacity="0.9"
      />
      <rect
        x="7"
        y="22"
        width="26"
        height="13"
        rx="2"
        fill="rgba(5, 11, 8, 0.84)"
      />
      <text
        x="20"
        y="31.5"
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
