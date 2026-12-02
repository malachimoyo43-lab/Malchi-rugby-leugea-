import React from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Play,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  CareerProfile,
  CareerStageId,
  FacialHairStyle,
  HairStyle,
  RugbyPositionNumber,
  TeamData,
} from '../types/rugby';
import { OFFICIAL_SPONSORS } from '../data/sponsors';
import {
  POSITION_NAMES,
  SKIN_TONE_SWATCHES,
  getTeamById,
} from '../data/teams';
import { getCareerStageLabel } from '../data/storage';
import { TeamCrest } from './TeamCrest';

interface CareerHubProps {
  career: CareerProfile;
  teams: TeamData[];
  credits: number;
  onUpdateCareer: (updated: CareerProfile) => void;
  onPlayCareerMatch: (homeTeamId: string, awayTeamId: string) => void;
  onBack: () => void;
}

const HAIR_COLORS = ['#181412', '#3B281B', '#6A462B', '#A16207'];

export const CareerHub: React.FC<CareerHubProps> = ({
  career,
  teams,
  credits,
  onUpdateCareer,
  onPlayCareerMatch,
  onBack,
}) => {
  const schoolTeams = teams.filter((t) => t.tier === 'school');
  const mySchool = getTeamById(teams, career.schoolTeamId);
  const stageMeta = getCareerStageLabel(career.stage, career.schoolTeamId, teams);
  const activeSponsor =
    OFFICIAL_SPONSORS.find((s) => s.id === career.activeSponsorId) ?? OFFICIAL_SPONSORS[0];

  const stages: { id: CareerStageId; title: string; badge: string }[] = [
    { id: 'school', title: '1. Age 16 · School', badge: mySchool.shortName },
    { id: 'club', title: '2. Harare Club Trials', badge: 'Harare Sports Club' },
    { id: 'international', title: '3. Scouted to Sables', badge: 'Zimbabwe Sables' },
    { id: 'pro', title: '4. Overseas Pro Club', badge: 'Pro XV Contract' },
    { id: 'world_cup', title: '5. Rugby World Cup', badge: 'World Championship' },
  ];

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
    const nextMeta = getCareerStageLabel(
      stageMeta.nextStage,
      career.schoolTeamId,
      teams
    );
    const callupNote = `Age ${nextMeta.targetAge} · PROMOTED! You earned your call-up to ${nextMeta.title.replace(/^Stage \d+ · /, '')}!`;
    onUpdateCareer({
      ...career,
      stage: stageMeta.nextStage,
      age: Math.max(career.age, nextMeta.targetAge),
      clubName: nextMeta.subtitle.split('·')[0].trim(),
      storyFeed: [callupNote, ...(career.storyFeed ?? [])].slice(0, 14),
    });
  };

  const heightMeters = (1.82 + (career.appearance.heightScale - 1.0) * 1.45).toFixed(2);

  return (
    <div className="fixed inset-0 z-30 bg-[#101010] flex flex-col">
      {/* Header */}
      <div className="px-5 py-3.5 bg-[#123D2A]/45 border-b border-[#D6AA45]/35 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl bg-[#101010] border border-[#D6AA45]/50 hover:border-[#D6AA45] text-xs font-bold text-white flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#D6AA45]" />
            <span>Menu</span>
          </button>
          <TeamCrest team={mySchool} size="md" />
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white tracking-wide uppercase">
              My Player Career · Age {career.age} to World Cup
            </h2>
            <p className="text-xs text-[#D6AA45] font-semibold">{stageMeta.subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono-num">
          <span className="px-3 py-1 rounded-lg bg-[#123D2A] border border-[#D6AA45]/50 text-[#D6AA45] font-extrabold">
            XP {career.xp}
          </span>
          <span className="px-3 py-1 rounded-lg bg-[#161616] border border-white/15 text-white font-bold">
            {credits.toLocaleString()} CR
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto rugby-scroll p-4 sm:p-6 space-y-5 max-w-7xl w-full mx-auto">
        {/* 5-Stage Career Pathway Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {stages.map((st) => {
            const active = career.stage === st.id;
            return (
              <div
                key={st.id}
                className={`p-3 rounded-xl border ${
                  active
                    ? 'bg-[#123D2A] border-[#D6AA45] text-white shadow-lg'
                    : 'bg-[#161616] border-white/10 text-stone-400'
                }`}
              >
                <div className={`text-xs font-extrabold ${active ? 'text-[#D6AA45]' : ''}`}>
                  {st.title}
                </div>
                <div className="text-[11px] opacity-90 mt-0.5 truncate">{st.badge}</div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Create Your Own Player Card */}
          <div className="p-5 rounded-2xl bg-[#161616] border border-[#D6AA45]/35 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold text-white uppercase">
                Create Your Player
              </h3>
              <span className="font-mono-num text-sm font-extrabold text-[#D6AA45]">
                OVR {career.overall} · AGE {career.age}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#D6AA45] font-bold mb-1">Player Name</label>
                <input
                  type="text"
                  value={career.playerName}
                  onChange={(e) =>
                    onUpdateCareer({ ...career, playerName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#101010] border border-white/15 text-white font-semibold"
                />
              </div>

              <div>
                <label className="block text-[#D6AA45] font-bold mb-1">Starting School Team</label>
                <select
                  value={career.schoolTeamId}
                  onChange={(e) => {
                    const chosen = getTeamById(teams, e.target.value);
                    onUpdateCareer({
                      ...career,
                      schoolTeamId: chosen.id,
                      clubName: career.stage === 'school' ? chosen.name : career.clubName,
                    });
                  }}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#101010] border border-white/15 text-white font-semibold"
                >
                  {schoolTeams.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#D6AA45] font-bold mb-1">Position (1–15)</label>
                  <select
                    value={career.positionNumber}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        positionNumber: Number(e.target.value) as RugbyPositionNumber,
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-[#101010] border border-white/15 text-white"
                  >
                    {Object.entries(POSITION_NAMES).map(([num, label]) => (
                      <option key={num} value={num}>
                        #{num} {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#D6AA45] font-bold mb-1">Hairstyle</label>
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
                    className="w-full px-2.5 py-2 rounded-xl bg-[#101010] border border-white/15 text-white capitalize"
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

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#D6AA45] font-bold mb-1">Face / Beard</label>
                  <select
                    value={career.appearance.facialHair ?? 'clean'}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        appearance: {
                          ...career.appearance,
                          facialHair: e.target.value as FacialHairStyle,
                        },
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-[#101010] border border-white/15 text-white capitalize"
                  >
                    <option value="clean">Clean Shaven</option>
                    <option value="stubble">Light Stubble</option>
                    <option value="beard">Full Beard</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#D6AA45] font-bold mb-1">
                    Height ({heightMeters}m)
                  </label>
                  <input
                    type="range"
                    min={0.91}
                    max={1.12}
                    step={0.01}
                    value={career.appearance.heightScale}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        appearance: {
                          ...career.appearance,
                          heightScale: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#D6AA45] mt-2"
                  />
                </div>
              </div>

              {/* Skin Tone & Hair Color Swatches */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <div className="text-[11px] text-[#D6AA45] font-bold mb-1">Skin Tone</div>
                  <div className="flex flex-wrap gap-1.5">
                    {SKIN_TONE_SWATCHES.map((sw) => (
                      <button
                        key={sw.color}
                        type="button"
                        title={sw.label}
                        onClick={() =>
                          onUpdateCareer({
                            ...career,
                            appearance: { ...career.appearance, skinTone: sw.color },
                          })
                        }
                        className={`w-5 h-5 rounded-full border-2 ${
                          career.appearance.skinTone === sw.color
                            ? 'border-[#D6AA45] scale-110'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: sw.color }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#D6AA45] font-bold mb-1">Hair Shade</div>
                  <div className="flex flex-wrap gap-1.5">
                    {HAIR_COLORS.map((hc) => (
                      <button
                        key={hc}
                        type="button"
                        onClick={() =>
                          onUpdateCareer({
                            ...career,
                            appearance: { ...career.appearance, hairColor: hc },
                          })
                        }
                        className={`w-5 h-5 rounded-full border-2 ${
                          career.appearance.hairColor === hc
                            ? 'border-[#D6AA45] scale-110'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: hc }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-center font-mono-num">
                <div>
                  <div className="text-lg font-extrabold text-white">{career.matchesPlayed}</div>
                  <div className="text-[10px] text-stone-400">Matches</div>
                </div>
                <div>
                  <div className="text-lg font-extrabold text-[#D6AA45]">{career.triesScored}</div>
                  <div className="text-[10px] text-stone-400">Tries</div>
                </div>
                <div>
                  <div className="text-lg font-extrabold text-white">{career.tacklesMade}</div>
                  <div className="text-[10px] text-stone-400">Tackles</div>
                </div>
              </div>
            </div>

            {/* Next Match CTA */}
            <div className="pt-1 space-y-2">
              <button
                onClick={() => onPlayCareerMatch(stageMeta.teamId, stageMeta.opponentId)}
                className="w-full py-3 rounded-xl bg-[#D6AA45] hover:brightness-110 text-[#101010] font-display text-lg font-extrabold tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>PLAY NEXT CAREER MATCH</span>
              </button>

              {stageMeta.nextStage && (
                <button
                  disabled={career.matchesPlayed < stageMeta.matchesRequired}
                  onClick={advanceStageIfEligible}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all ${
                    career.matchesPlayed >= stageMeta.matchesRequired
                      ? 'bg-[#123D2A] border-[#D6AA45] text-[#D6AA45] hover:brightness-110 active:scale-95'
                      : 'bg-[#101010] border-white/10 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>
                    {career.matchesPlayed >= stageMeta.matchesRequired
                      ? `Accept Call-Up to ${stageMeta.nextStage.toUpperCase()}`
                      : `Play ${stageMeta.matchesRequired - career.matchesPlayed} more match(es) for call-up`}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Skill Development (XP Upgrades) */}
          <div className="p-5 rounded-2xl bg-[#161616] border border-[#D6AA45]/35 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold text-white flex items-center gap-2 uppercase">
                <TrendingUp className="w-4 h-4 text-[#D6AA45]" />
                <span>Player Growth</span>
              </h3>
              <span className="text-xs text-[#D6AA45] font-bold">50 XP / +2 Boost</span>
            </div>
            <p className="text-[11px] text-stone-400">
              Your attributes also grow automatically after every Career match!
            </p>
            <div className="space-y-1.5 max-h-[385px] overflow-y-auto rugby-scroll pr-1">
              {(Object.keys(career.attributes) as Array<keyof CareerProfile['attributes']>).map(
                (key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#101010] border border-white/5 text-xs"
                  >
                    <span className="capitalize text-stone-200 font-medium">
                      {key.replace(/([A-Z])/g, ' $1')}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-bold text-[#D6AA45]">
                        {career.attributes[key]}
                      </span>
                      <button
                        disabled={career.xp < 50 || career.attributes[key] >= 99}
                        onClick={() => upgradeAttribute(key)}
                        className="px-2.5 py-0.5 rounded-lg bg-[#123D2A] border border-[#D6AA45]/50 hover:border-[#D6AA45] disabled:opacity-35 text-[11px] font-bold text-white"
                      >
                        +2
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Career Story Feed & Sponsorships */}
          <div className="space-y-5">
            <div className="p-5 rounded-2xl bg-[#161616] border border-[#D6AA45]/35 space-y-3">
              <h3 className="font-display text-xl font-extrabold text-white flex items-center gap-2 uppercase">
                <BookOpen className="w-4 h-4 text-[#D6AA45]" />
                <span>Career Story &amp; Scouts</span>
              </h3>
              <div className="space-y-2 max-h-48 overflow-y-auto rugby-scroll pr-1">
                {(career.storyFeed ?? []).map((entry, idx) => (
                  <div
                    key={`${idx}_${entry.slice(0, 12)}`}
                    className={`p-2.5 rounded-xl border text-xs leading-relaxed ${
                      idx === 0
                        ? 'bg-[#123D2A]/55 border-[#D6AA45] text-white font-semibold'
                        : 'bg-[#101010] border-white/10 text-stone-300'
                    }`}
                  >
                    {entry}
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#161616] border border-[#D6AA45]/35 space-y-3">
              <h3 className="font-display text-xl font-extrabold text-white flex items-center gap-2 uppercase">
                <ShieldCheck className="w-4 h-4 text-[#D6AA45]" />
                <span>Sponsorships</span>
              </h3>
              <p className="text-xs text-stone-300">
                Active: <strong className="text-[#D6AA45]">{activeSponsor.name}</strong>
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto rugby-scroll pr-1">
                {OFFICIAL_SPONSORS.map((sp) => {
                  const selected = career.activeSponsorId === sp.id;
                  return (
                    <button
                      key={sp.id}
                      onClick={() => onUpdateCareer({ ...career, activeSponsorId: sp.id })}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between transition-colors ${
                        selected
                          ? 'bg-[#123D2A] border-[#D6AA45] text-white'
                          : 'bg-[#101010] border-white/10 text-stone-300 hover:border-[#D6AA45]/45'
                      }`}
                    >
                      <span className="font-bold truncate pr-2">{sp.name}</span>
                      <span className="font-mono-num text-[#D6AA45] font-bold shrink-0">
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
    </div>
  );
};
