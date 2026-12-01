import React from 'react';
import { ArrowLeft, Play, TrendingUp, Award, ShieldCheck } from 'lucide-react';
import {
  CareerProfile,
  CareerStageId,
  HairStyle,
  RugbyPositionNumber,
} from '../types/rugby';
import { OFFICIAL_SPONSORS } from '../data/sponsors';
import { POSITION_NAMES } from '../data/teams';
import { getCareerStageLabel } from '../data/storage';

interface CareerHubProps {
  career: CareerProfile;
  credits: number;
  onUpdateCareer: (updated: CareerProfile) => void;
  onPlayCareerMatch: (homeTeamId: string, awayTeamId: string) => void;
  onBack: () => void;
}

const STAGES: { id: CareerStageId; title: string; badge: string }[] = [
  { id: 'school', title: '1. School Rugby', badge: 'Prince Edward School' },
  { id: 'club', title: '2. Club Rugby', badge: 'Harare Sports Club' },
  { id: 'pro', title: '3. Pro Contract', badge: 'Continental Pro XV' },
  { id: 'international', title: '4. Zimbabwe Sables', badge: 'International Tests' },
  { id: 'world_cup', title: '5. Rugby World Cup', badge: 'World Championship' },
];

export const CareerHub: React.FC<CareerHubProps> = ({
  career,
  credits,
  onUpdateCareer,
  onPlayCareerMatch,
  onBack,
}) => {
  const stageMeta = getCareerStageLabel(career.stage);
  const activeSponsor =
    OFFICIAL_SPONSORS.find((s) => s.id === career.activeSponsorId) ?? OFFICIAL_SPONSORS[0];

  const upgradeAttribute = (key: keyof CareerProfile['attributes']) => {
    if (career.xp < 50) return;
    const curr = career.attributes[key];
    if (curr >= 99) return;
    const nextAttrs = { ...career.attributes, [key]: Math.min(99, curr + 2) };
    const nextOvr = Math.round(
      (nextAttrs.speed +
        nextAttrs.tackling +
        nextAttrs.strength +
        nextAttrs.handling +
        nextAttrs.positioning +
        nextAttrs.decisionMaking) /
        6
    );
    onUpdateCareer({
      ...career,
      xp: career.xp - 50,
      overall: nextOvr,
      attributes: nextAttrs,
    });
  };

  const advanceStageIfEligible = () => {
    if (!stageMeta.nextStage) return;
    if (career.matchesPlayed < stageMeta.matchesRequired) return;
    const nextMeta = getCareerStageLabel(stageMeta.nextStage);
    onUpdateCareer({
      ...career,
      stage: stageMeta.nextStage,
      clubName: nextMeta.subtitle.split('·')[0].trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#07100b] flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 bg-[#0b1610] border-b border-white/10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="px-3 py-1.5 rounded bg-[#13231a] border border-white/15 text-xs font-semibold text-stone-200 hover:border-amber-400 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
              CAREER MODE · SCHOOL TO THE WORLD CUP
            </h2>
            <p className="text-xs text-stone-400">{stageMeta.subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono-num">
          <span className="text-emerald-400 font-bold">XP {career.xp}</span>
          <span className="text-amber-400 font-bold">{credits.toLocaleString()} CR</span>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto rugby-scroll p-6 space-y-6 max-w-6xl w-full mx-auto">
        {/* 5-Stage Pathway Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {STAGES.map((st) => {
            const active = career.stage === st.id;
            return (
              <div
                key={st.id}
                className={`p-3 rounded border ${
                  active
                    ? 'bg-emerald-950/90 border-amber-400 text-white'
                    : 'bg-[#0c1711] border-white/10 text-stone-400'
                }`}
              >
                <div className="text-xs font-bold">{st.title}</div>
                <div className="text-[11px] opacity-80 mt-0.5 truncate">{st.badge}</div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Player Profile & Customisation */}
          <div className="p-5 rounded-md bg-[#0c1711] border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-white">
                Player Profile
              </h3>
              <span className="font-mono-num text-sm font-bold text-amber-400">
                OVR {career.overall} · POT {career.potential}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-stone-400 mb-1">Player Name</label>
                <input
                  type="text"
                  value={career.playerName}
                  onChange={(e) =>
                    onUpdateCareer({ ...career, playerName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded bg-[#07100b] border border-white/15 text-white font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-stone-400 mb-1">Position (1–15)</label>
                  <select
                    value={career.positionNumber}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        positionNumber: Number(e.target.value) as RugbyPositionNumber,
                      })
                    }
                    className="w-full px-2.5 py-2 rounded bg-[#07100b] border border-white/15 text-white"
                  >
                    {Object.entries(POSITION_NAMES).map(([num, label]) => (
                      <option key={num} value={num}>
                        #{num} {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-stone-400 mb-1">Hairstyle</label>
                  <select
                    value={career.appearance.hairStyle}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        appearance: {
                          ...career.appearance,
                          hairStyle: e.target.value as HairStyle,
                        },
                      })
                    }
                    className="w-full px-2.5 py-2 rounded bg-[#07100b] border border-white/15 text-white capitalize"
                  >
                    {(['buzz', 'fade', 'afro', 'dreads', 'cornrows', 'headband'] as HairStyle[]).map(
                      (hs) => (
                        <option key={hs} value={hs}>
                          {hs}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-center font-mono-num">
                <div>
                  <div className="text-lg font-bold text-white">{career.matchesPlayed}</div>
                  <div className="text-[11px] text-stone-400">Caps</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-emerald-400">{career.triesScored}</div>
                  <div className="text-[11px] text-stone-400">Tries</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-amber-400">{career.tacklesMade}</div>
                  <div className="text-[11px] text-stone-400">Tackles</div>
                </div>
              </div>
            </div>

            {/* Next Match CTA */}
            <div className="pt-2 space-y-2">
              <button
                onClick={() => onPlayCareerMatch(stageMeta.teamId, stageMeta.opponentId)}
                className="w-full py-3 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-lg font-extrabold tracking-wide flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>PLAY NEXT CAREER MATCH</span>
              </button>

              {stageMeta.nextStage && (
                <button
                  disabled={career.matchesPlayed < stageMeta.matchesRequired}
                  onClick={advanceStageIfEligible}
                  className={`w-full py-2 rounded text-xs font-bold border flex items-center justify-center gap-1.5 ${
                    career.matchesPlayed >= stageMeta.matchesRequired
                      ? 'bg-emerald-700 border-emerald-400 text-white hover:bg-emerald-600'
                      : 'bg-[#07100b] border-white/10 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>
                    {career.matchesPlayed >= stageMeta.matchesRequired
                      ? `Accept Promotion to ${stageMeta.nextStage.toUpperCase()}`
                      : `Play ${stageMeta.matchesRequired - career.matchesPlayed} more match(es) for call-up`}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Skill Development (XP Upgrades) */}
          <div className="p-5 rounded-md bg-[#0c1711] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span>Attribute Training</span>
              </h3>
              <span className="text-xs text-stone-400">50 XP / +2 Boost</span>
            </div>
            <div className="space-y-1.5 max-h-80 overflow-y-auto rugby-scroll pr-1">
              {(Object.keys(career.attributes) as Array<keyof CareerProfile['attributes']>).map(
                (key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between px-3 py-1.5 rounded bg-[#07100b] border border-white/5 text-xs"
                  >
                    <span className="capitalize text-stone-300">
                      {key.replace(/([A-Z])/g, ' $1')}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-bold text-white">
                        {career.attributes[key]}
                      </span>
                      <button
                        disabled={career.xp < 50 || career.attributes[key] >= 99}
                        onClick={() => upgradeAttribute(key)}
                        className="px-2 py-0.5 rounded bg-emerald-800 hover:bg-emerald-700 disabled:opacity-35 text-[11px] font-bold text-white"
                      >
                        +2
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Career Sponsor Offers */}
          <div className="p-5 rounded-md bg-[#0c1711] border border-white/10 space-y-3">
            <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>Career Sponsorships</span>
            </h3>
            <p className="text-xs text-stone-400">
              Active Partner: <strong className="text-amber-300">{activeSponsor.name}</strong> ({activeSponsor.tagline})
            </p>
            <div className="space-y-2 max-h-72 overflow-y-auto rugby-scroll pr-1">
              {OFFICIAL_SPONSORS.map((sp) => {
                const selected = career.activeSponsorId === sp.id;
                return (
                  <button
                    key={sp.id}
                    onClick={() => onUpdateCareer({ ...career, activeSponsorId: sp.id })}
                    className={`w-full text-left p-2.5 rounded border text-xs flex items-center justify-between transition-colors ${
                      selected
                        ? 'bg-emerald-950/90 border-amber-400 text-white'
                        : 'bg-[#07100b] border-white/10 text-stone-300 hover:border-white/30'
                    }`}
                  >
                    <div>
                      <div className="font-bold">{sp.name}</div>
                      <div className="text-[11px] text-stone-400">{sp.placementLabel}</div>
                    </div>
                    <span className="font-mono-num text-amber-400 font-bold">
                      +{sp.careerBonusCredits} CR
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
