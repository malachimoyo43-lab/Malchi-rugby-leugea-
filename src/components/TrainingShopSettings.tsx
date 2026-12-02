import React from 'react';
import {
  ArrowLeft,
  Play,
  Check,
  ShieldCheck,
  Save,
  RotateCcw,
  Monitor,
  Volume2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  GameSettings,
  ResolutionPreset,
  SaveState,
  TrainingDrillType,
} from '../types/rugby';
import { OFFICIAL_SPONSORS } from '../data/sponsors';
import { SHOP_ITEMS } from '../data/storage';
import { SponsorLogoCard } from './SponsorLogos';

export const TrainingGroundScreen: React.FC<{
  onStartDrill: (drill: TrainingDrillType) => void;
  onBack: () => void;
}> = ({ onStartDrill, onBack }) => {
  const drills: Array<{
    id: TrainingDrillType;
    title: string;
    desc: string;
    reward: string;
  }> = [
    {
      id: 'passing',
      title: 'Attacking & Spin Passing',
      desc: 'Spread possession cleanly along the backline with Q / E passes and support running.',
      reward: '+35 Career XP per session',
    },
    {
      id: 'tackling',
      title: 'Defensive Line & Tackling',
      desc: 'Close down space, track runners, and execute legal tackles with Space.',
      reward: '+35 Career XP per session',
    },
    {
      id: 'goal_kicking',
      title: 'Conversions & Penalty Kicking',
      desc: 'Master the 2-step aim & power arc against crosswinds to split the uprights.',
      reward: '+40 Career XP per session',
    },
    {
      id: 'scrum',
      title: '8-Player Scrum Engagement',
      desc: 'Time Crouch · Bind · Set and drive your forward pack to secure possession.',
      reward: '+35 Career XP per session',
    },
    {
      id: 'lineout',
      title: 'Lineout Throw & Lift',
      desc: 'Call Short, Middle, or Long throws to your locks and ignite rolling mauls.',
      reward: '+30 Career XP per session',
    },
    {
      id: 'ruck',
      title: 'Ruck Breakdown & Counter-Ruck',
      desc: 'Bind over the tackled ball and mash F / Ruck to secure clean phase possession.',
      reward: '+35 Career XP per session',
    },
  ];

  return (
    <div className="fixed inset-0 z-30 bg-[#101010] flex flex-col text-white">
      <div className="px-6 py-4 bg-[#123D2A]/35 border-b border-[#D6AA45]/35 flex items-center gap-4">
        <button
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-[#123D2A] border border-[#D6AA45]/50 hover:border-[#D6AA45] text-xs font-bold text-white flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-[#D6AA45]" />
          <span>MENU</span>
        </button>
        <div>
          <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
            TRAINING GROUND & RUGBY UNION TUTORIALS
          </h2>
          <p className="text-xs text-stone-300">
            Practice core 15-a-side Rugby Union skills in live 3D and earn Career XP
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto rugby-scroll p-6 max-w-6xl w-full mx-auto space-y-6">
        <div className="p-4 rounded-xl bg-[#123D2A]/25 border border-[#D6AA45]/30 text-xs text-stone-200 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <div className="font-bold text-[#D6AA45] mb-1">1. Open Play & Possession</div>
            <p>
              Rugby Union has <strong>no six-tackle limit</strong>. Retain possession across endless phases through tackles, rucks, and mauls until a score, kick, or turnover.
            </p>
          </div>
          <div>
            <div className="font-bold text-[#D6AA45] mb-1">2. Passing & Kicking</div>
            <p>
              Passes must travel flat or backward (<strong>Q / E</strong>). Use <strong>R</strong> for territory punts, <strong>H</strong> for High/Low height, <strong>T</strong> for grubbers, and <strong>G</strong> for 3-point drop goals.
            </p>
          </div>
          <div>
            <div className="font-bold text-[#D6AA45] mb-1">3. Set Pieces</div>
            <p>
              Knock-ons and forward passes award an 8-player <strong>Scrum</strong>. Balls crossing touchlines award a contested <strong>Lineout</strong>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {drills.map((d) => (
            <div
              key={d.id}
              className="p-5 rounded-xl bg-[#161616] border border-[#D6AA45]/25 hover:border-[#D6AA45]/60 flex flex-col justify-between gap-4 transition-colors"
            >
              <div>
                <h3 className="font-display text-xl font-bold text-white">{d.title}</h3>
                <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">{d.desc}</p>
                <div className="text-[11px] font-semibold text-[#D6AA45] mt-2">
                  {d.reward}
                </div>
              </div>
              <button
                onClick={() => onStartDrill(d.id)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#123D2A] hover:bg-[#19543b] border border-[#D6AA45]/55 hover:border-[#D6AA45] text-white font-display font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2 transition-all active:scale-[0.97]"
              >
                <Play className="w-4 h-4 text-[#D6AA45] fill-current" />
                <span>Launch 3D Drill</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ShopAndSponsorsScreen: React.FC<{
  saveState: SaveState;
  onUnlockItem: (itemId: string, price: number, colorSwatch: string, category: string) => void;
  onBack: () => void;
}> = ({ saveState, onUnlockItem, onBack }) => {
  return (
    <div className="fixed inset-0 z-30 bg-[#101010] flex flex-col text-white">
      <div className="px-6 py-4 bg-[#123D2A]/35 border-b border-[#D6AA45]/35 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="px-4 py-2 rounded-xl bg-[#123D2A] border border-[#D6AA45]/50 hover:border-[#D6AA45] text-xs font-bold text-white flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#D6AA45]" />
            <span>MENU</span>
          </button>
          <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
            CLUB SHOP & OFFICIAL SPONSORS
          </h2>
        </div>
        <div className="font-mono-num text-sm font-bold text-[#D6AA45]">
          {saveState.credits.toLocaleString()} CR
        </div>
      </div>

      <div className="flex-1 overflow-y-auto rugby-scroll p-6 max-w-6xl w-full mx-auto space-y-8">
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-xl font-bold text-white">
              Cosmetic Kits, Boots & Celebrations
            </h3>
            <span className="text-xs text-stone-400">
              Earned through gameplay · Zero pay-to-win
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SHOP_ITEMS.map((item) => {
              const owned = saveState.unlockedItems.includes(item.id);
              const equipped =
                saveState.equippedKitStyle === item.id ||
                saveState.equippedBootColor === item.colorSwatch;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-[#161616] border border-[#D6AA45]/25 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="w-9 h-9 rounded-lg border border-[#D6AA45]/40 shrink-0"
                      style={{ backgroundColor: item.colorSwatch }}
                    />
                    <div>
                      <div className="text-sm font-bold text-white">{item.name}</div>
                      <div className="text-[11px] text-[#D6AA45] capitalize">
                        {item.category}
                      </div>
                      <p className="text-xs text-stone-400 mt-1">{item.description}</p>
                    </div>
                  </div>

                  <button
                    disabled={!owned && saveState.credits < item.price}
                    onClick={() =>
                      onUnlockItem(item.id, item.price, item.colorSwatch, item.category)
                    }
                    className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all active:scale-[0.97] ${
                      equipped
                        ? 'bg-[#123D2A] border-[#D6AA45] text-[#D6AA45]'
                        : owned
                        ? 'bg-[#1f1f1f] border-[#D6AA45]/45 text-white hover:border-[#D6AA45]'
                        : saveState.credits >= item.price
                        ? 'bg-[#D6AA45] border-[#D6AA45] text-[#101010] hover:brightness-110'
                        : 'bg-[#181818] text-stone-500 border-white/10 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>EQUIPPED</span>
                      </>
                    ) : owned ? (
                      <span>EQUIP</span>
                    ) : (
                      <span>UNLOCK · {item.price} CR</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="font-display text-xl font-bold text-white mb-3">
            Official Partner & Jersey Sponsor Ecosystem
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {OFFICIAL_SPONSORS.map((sp) => (
              <SponsorLogoCard key={sp.id} sponsor={sp} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const StatisticsScreen: React.FC<{
  saveState: SaveState;
  onBack: () => void;
}> = ({ saveState, onBack }) => {
  const s = saveState.lifetimeStats;
  const c = saveState.career;
  const rows = [
    ['Matches Played', s.matchesPlayed],
    ['Matches Won', s.wins],
    ['Win Percentage', s.matchesPlayed > 0 ? `${Math.round((s.wins / s.matchesPlayed) * 100)}%` : '0%'],
    ['Total Tries Scored', s.triesScored],
    ['Conversions Made', s.conversionsMade],
    ['Penalty Goals Kicked', s.penaltiesKicked],
    ['Drop Goals Made', s.dropGoalsMade],
    ['Total Tackles Completed', s.tacklesMade],
    ['Career Stage', c.stage.toUpperCase()],
    ['Career Rating', `${c.overall} OVR`],
  ];

  return (
    <div className="fixed inset-0 z-30 bg-[#101010] flex flex-col text-white">
      <div className="px-6 py-4 bg-[#123D2A]/35 border-b border-[#D6AA45]/35 flex items-center gap-4">
        <button
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-[#123D2A] border border-[#D6AA45]/50 hover:border-[#D6AA45] text-xs font-bold text-white flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-[#D6AA45]" />
          <span>MENU</span>
        </button>
        <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
          MATCH & CAREER STATISTICS
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto rugby-scroll p-6 max-w-4xl w-full mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rows.map(([label, val]) => (
            <div
              key={String(label)}
              className="p-4 rounded-xl bg-[#161616] border border-[#D6AA45]/25 flex items-center justify-between"
            >
              <span className="text-xs font-medium text-stone-300">{label}</span>
              <span className="font-mono-num text-xl font-bold text-[#D6AA45]">{val}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const SettingsScreen: React.FC<{
  settings: GameSettings;
  lastSavedAt: string;
  onUpdateSettings: (next: GameSettings) => void;
  onManualSave: () => void;
  onResetSave: () => void;
  onBack: () => void;
}> = ({ settings, lastSavedAt, onUpdateSettings, onManualSave, onResetSave, onBack }) => {
  return (
    <div className="fixed inset-0 z-30 bg-[#101010] flex flex-col text-white">
      <div className="px-6 py-4 bg-[#123D2A]/35 border-b border-[#D6AA45]/35 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="px-4 py-2 rounded-xl bg-[#123D2A] border border-[#D6AA45]/50 hover:border-[#D6AA45] text-xs font-bold text-white flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#D6AA45]" />
            <span>MENU</span>
          </button>
          <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
            GRAPHICS, AUDIO, CONTROLS & SAVE DATA
          </h2>
        </div>

        <div className="px-3.5 py-1.5 rounded-xl bg-[#123D2A] border border-[#D6AA45] text-xs font-bold text-[#D6AA45] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" />
          <span>HIGH QUALITY EDITION · 60 FPS</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto rugby-scroll p-6 max-w-6xl w-full mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
        {/* Graphics — Single Locked HIGH QUALITY Mode */}
        <div className="p-5 rounded-xl bg-[#161616] border border-[#D6AA45]/30 space-y-4">
          <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
            <Monitor className="w-5 h-5 text-[#D6AA45]" />
            <span>Graphics & Resolution</span>
          </h3>

          <div className="p-3.5 rounded-xl bg-[#123D2A]/55 border border-[#D6AA45] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-base font-extrabold text-white tracking-wide">
                HIGH QUALITY
              </span>
              <span className="font-mono-num text-[11px] font-bold text-[#D6AA45]">
                60 FPS · LOCKED
              </span>
            </div>
            <p className="text-[11px] text-stone-200 leading-relaxed">
              Maximum fidelity active: detailed 3D stadium, bright mowing turf, soft shadows, animated crowd, flags, confetti, floodlight glow, and slow-mo try replays.
            </p>
          </div>

          <div>
            <label className="block text-stone-300 font-semibold mb-2">
              Display Resolution Target
            </label>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  ['1080p', '1080p Full HD (Default)', '1920 × 1080 · Fast & Razor-Sharp'],
                  ['1440p', '1440p QHD (High Mode)', '2560 × 1440 · Maximum Clarity'],
                ] as Array<[ResolutionPreset, string, string]>
              ).map(([preset, title, sub]) => {
                const active = settings.resolution === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, resolution: preset })}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all active:scale-[0.98] ${
                      active
                        ? 'bg-[#123D2A] border-[#D6AA45] text-white ring-1 ring-[#D6AA45]/70'
                        : 'bg-[#101010] border-white/15 text-stone-300 hover:border-[#D6AA45]/60'
                    }`}
                  >
                    <div className="font-bold text-xs">{title}</div>
                    <div className="text-[11px] text-[#D6AA45] mt-0.5">{sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center justify-between py-1.5 px-1">
            <div>
              <div className="text-stone-200 font-semibold">Adaptive Resolution Scaling</div>
              <div className="text-[10px] text-stone-400">
                Maintains smooth 60 FPS without reducing High visuals
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.dynamicResolution}
              onChange={(e) =>
                onUpdateSettings({ ...settings, dynamicResolution: e.target.checked })
              }
              className="accent-[#D6AA45] w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between py-1.5 px-1">
            <span className="text-stone-200 font-semibold">Anti-Aliasing</span>
            <input
              type="checkbox"
              checked={settings.antiAliasing}
              onChange={(e) =>
                onUpdateSettings({ ...settings, antiAliasing: e.target.checked })
              }
              className="accent-[#D6AA45] w-4 h-4"
            />
          </label>
        </div>

        {/* Audio */}
        <div className="p-5 rounded-xl bg-[#161616] border border-[#D6AA45]/30 space-y-4">
          <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-[#D6AA45]" />
            <span>Audio & Stadium Sound</span>
          </h3>
          <label className="flex items-center justify-between py-1">
            <span className="text-stone-200 font-semibold">Master Mute</span>
            <input
              type="checkbox"
              checked={settings.audioMasterMuted}
              onChange={(e) =>
                onUpdateSettings({ ...settings, audioMasterMuted: e.target.checked })
              }
              className="accent-[#D6AA45] w-4 h-4"
            />
          </label>

          {(
            [
              ['audioCommentary', 'Commentary'],
              ['audioCrowd', 'Stadium Crowd'],
              ['audioEffects', 'Match Effects & Whistle'],
              ['audioMusic', 'Menu Music'],
              ['audioAnnouncements', 'PA Announcements'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <div className="flex justify-between text-stone-300">
                <span>{label}</span>
                <span className="font-mono-num text-[#D6AA45]">
                  {Math.round(settings[key] * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings[key]}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, [key]: Number(e.target.value) })
                }
                className="w-full accent-[#D6AA45]"
              />
            </div>
          ))}
        </div>

        {/* Controls & Match Rules & Save */}
        <div className="p-5 rounded-xl bg-[#161616] border border-[#D6AA45]/30 space-y-4">
          <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-[#D6AA45]" />
            <span>Controls, Rules & Save</span>
          </h3>

          <div>
            <label className="block text-stone-300 font-semibold mb-1">
              Match Game Time (2 Halves)
            </label>
            <select
              value={settings.matchHalfMinutes}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  matchHalfMinutes: Number(e.target.value) as 1 | 2 | 3 | 5 | 10 | 40,
                })
              }
              className="w-full px-3 py-2.5 rounded-xl bg-[#101010] border border-[#D6AA45]/35 text-white focus:border-[#D6AA45] focus:outline-none"
            >
              <option value={1}>2 Minutes Total (2 × 1 min halves)</option>
              <option value={2}>4 Minutes Total (2 × 2 min halves · Standard)</option>
              <option value={3}>6 Minutes Total (2 × 3 min halves)</option>
              <option value={5}>10 Minutes Total (2 × 5 min halves)</option>
              <option value={10}>20 Minutes Total (2 × 10 min halves)</option>
              <option value={40}>80 Minutes Total (2 × 40 min full sim)</option>
            </select>
          </div>

          <div>
            <label className="block text-stone-300 font-semibold mb-1">
              Touch Controls Overlay
            </label>
            <select
              value={settings.touchControlsEnabled}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  touchControlsEnabled: e.target.value as 'auto' | 'always' | 'off',
                })
              }
              className="w-full px-3 py-2.5 rounded-xl bg-[#101010] border border-[#D6AA45]/35 text-white focus:border-[#D6AA45] focus:outline-none"
            >
              <option value="auto">Auto-Detect Touchscreen</option>
              <option value="always">Always Show Mobile Pad</option>
              <option value="off">Off (Keyboard Only)</option>
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-stone-300">
              <span>Touch Button Scale</span>
              <span className="font-mono-num text-[#D6AA45]">
                {settings.buttonScale.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.3}
              step={0.05}
              value={settings.buttonScale}
              onChange={(e) =>
                onUpdateSettings({ ...settings, buttonScale: Number(e.target.value) })
              }
              className="w-full accent-[#D6AA45]"
            />
          </div>

          <label className="flex items-center justify-between py-1">
            <span className="text-stone-200 font-semibold">Auto-Switch Nearest Defender</span>
            <input
              type="checkbox"
              checked={settings.autoSwitchDefender}
              onChange={(e) =>
                onUpdateSettings({ ...settings, autoSwitchDefender: e.target.checked })
              }
              className="accent-[#D6AA45] w-4 h-4"
            />
          </label>

          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="text-[11px] text-stone-400">
              Offline Auto-Save · Last saved {new Date(lastSavedAt).toLocaleTimeString()}
            </div>
            <div className="flex gap-2">
              <button
                onClick={onManualSave}
                className="flex-1 py-2.5 rounded-xl bg-[#123D2A] hover:bg-[#19543b] border border-[#D6AA45]/60 hover:border-[#D6AA45] text-white font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.97]"
              >
                <Save className="w-4 h-4 text-[#D6AA45]" />
                <span>SAVE NOW</span>
              </button>
              <button
                onClick={onResetSave}
                className="px-3.5 py-2.5 rounded-xl bg-[#C62828]/20 border border-[#C62828]/70 text-white hover:bg-[#C62828]/40 flex items-center justify-center gap-1.5 font-bold transition-all active:scale-[0.97]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>RESET</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
