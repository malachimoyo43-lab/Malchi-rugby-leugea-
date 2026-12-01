import React from 'react';
import {
  ArrowLeft,
  Play,
  Check,
  Sparkles,
  Save,
  RotateCcw,
} from 'lucide-react';
import {
  GameSettings,
  GraphicsQuality,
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
    <div className="fixed inset-0 z-30 bg-[#07100b] flex flex-col">
      <div className="px-6 py-4 bg-[#0b1610] border-b border-white/10 flex items-center gap-4">
        <button
          onClick={onBack}
          className="px-3 py-1.5 rounded bg-[#13231a] border border-white/15 text-xs font-semibold text-stone-200 hover:border-amber-400 flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Menu</span>
        </button>
        <div>
          <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
            TRAINING GROUND & RUGBY UNION TUTORIALS
          </h2>
          <p className="text-xs text-stone-400">
            Practice core 15-a-side Rugby Union skills in live 3D and earn Career XP
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto rugby-scroll p-6 max-w-6xl w-full mx-auto space-y-6">
        <div className="p-4 rounded-md bg-[#0c1711] border border-white/10 text-xs text-stone-300 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <div className="font-bold text-amber-400 mb-1">1. Open Play & Possession</div>
            <p>
              Rugby Union has <strong>no six-tackle limit</strong>. Retain possession across endless phases through tackles, rucks, and mauls until a score, kick, or turnover.
            </p>
          </div>
          <div>
            <div className="font-bold text-amber-400 mb-1">2. Passing & Kicking</div>
            <p>
              Passes must travel flat or backward (<strong>Q / E</strong>). Use <strong>R</strong> for territory punts, <strong>T</strong> for grubbers, and <strong>G</strong> for 3-point drop goals.
            </p>
          </div>
          <div>
            <div className="font-bold text-amber-400 mb-1">3. Set Pieces</div>
            <p>
              Knock-ons and forward passes award an 8-player <strong>Scrum</strong>. Balls crossing touchlines award a contested <strong>Lineout</strong>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {drills.map((d) => (
            <div
              key={d.id}
              className="p-5 rounded-md bg-[#0c1711] border border-white/10 flex flex-col justify-between gap-4"
            >
              <div>
                <h3 className="font-display text-xl font-bold text-white">{d.title}</h3>
                <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">{d.desc}</p>
                <div className="text-[11px] font-semibold text-emerald-400 mt-2">
                  {d.reward}
                </div>
              </div>
              <button
                onClick={() => onStartDrill(d.id)}
                className="w-full py-2.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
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
    <div className="fixed inset-0 z-30 bg-[#07100b] flex flex-col">
      <div className="px-6 py-4 bg-[#0b1610] border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="px-3 py-1.5 rounded bg-[#13231a] border border-white/15 text-xs font-semibold text-stone-200 hover:border-amber-400 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>
          <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
            CLUB SHOP & OFFICIAL SPONSORS
          </h2>
        </div>
        <div className="font-mono-num text-sm font-bold text-amber-400">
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
                  className="p-4 rounded-md bg-[#0c1711] border border-white/10 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="w-9 h-9 rounded border border-white/20 shrink-0"
                      style={{ backgroundColor: item.colorSwatch }}
                    />
                    <div>
                      <div className="text-sm font-bold text-white">{item.name}</div>
                      <div className="text-[11px] text-amber-400 capitalize">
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
                    className={`w-full py-2 rounded text-xs font-bold flex items-center justify-center gap-1.5 ${
                      equipped
                        ? 'bg-emerald-900 border border-emerald-400 text-emerald-200'
                        : owned
                        ? 'bg-[#14221b] border border-white/20 text-white hover:border-amber-400'
                        : saveState.credits >= item.price
                        ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                        : 'bg-stone-900 text-stone-500 border border-white/5 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Equipped</span>
                      </>
                    ) : owned ? (
                      <span>Equip</span>
                    ) : (
                      <span>Unlock · {item.price} CR</span>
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
    <div className="fixed inset-0 z-30 bg-[#07100b] flex flex-col">
      <div className="px-6 py-4 bg-[#0b1610] border-b border-white/10 flex items-center gap-4">
        <button
          onClick={onBack}
          className="px-3 py-1.5 rounded bg-[#13231a] border border-white/15 text-xs font-semibold text-stone-200 hover:border-amber-400 flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Menu</span>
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
              className="p-4 rounded-md bg-[#0c1711] border border-white/10 flex items-center justify-between"
            >
              <span className="text-xs font-medium text-stone-300">{label}</span>
              <span className="font-mono-num text-xl font-bold text-amber-400">{val}</span>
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
  const applyQualityPreset = (quality: GraphicsQuality) => {
    const presetConfigs: Record<GraphicsQuality, Partial<GameSettings>> = {
      low: {
        quality: 'low',
        resolution: '1080p',
        targetFps: 30,
        shadows: false,
        crowdQuality: 'low',
        antiAliasing: false,
      },
      medium: {
        quality: 'medium',
        resolution: '1080p',
        targetFps: 60,
        shadows: true,
        crowdQuality: 'high',
        antiAliasing: true,
      },
      high: {
        quality: 'high',
        resolution: '1440p',
        targetFps: 60,
        shadows: true,
        crowdQuality: 'high',
        antiAliasing: true,
      },
      ultra: {
        quality: 'ultra',
        resolution: '1440p',
        targetFps: 60,
        shadows: true,
        crowdQuality: 'high',
        antiAliasing: true,
      },
    };
    onUpdateSettings({
      ...settings,
      ...presetConfigs[quality],
      dynamicResolution: true,
    });
  };

  const autoRecommend = () => {
    const cores = navigator.hardwareConcurrency || 4;
    const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
    const quality: GraphicsQuality =
      isMobile && cores <= 4 ? 'medium' : cores >= 8 ? 'high' : 'medium';
    applyQualityPreset(quality);
  };

  const presetCards: Array<{
    id: GraphicsQuality;
    title: string;
    spec: string;
    detail: string;
  }> = [
    {
      id: 'low',
      title: 'Low',
      spec: '1080p · 30 FPS',
      detail: 'Static coloured crowd, shadows off, flat bright pitch',
    },
    {
      id: 'medium',
      title: 'Medium (Recommended)',
      spec: '1080p · 60 FPS',
      detail: 'Cheering crowd, soft shadows, bright mowing lines',
    },
    {
      id: 'high',
      title: 'High (Best Look)',
      spec: '1440p · 60 FPS',
      detail: 'Flags, try confetti, shiny grass & night floodlight glow',
    },
    {
      id: 'ultra',
      title: 'Ultra',
      spec: '1440p · 60 FPS',
      detail: 'All High effects + slow-mo try finish & extra glow',
    },
  ];

  return (
    <div className="fixed inset-0 z-30 bg-[#07100b] flex flex-col">
      <div className="px-6 py-4 bg-[#0b1610] border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="px-3 py-1.5 rounded bg-[#13231a] border border-white/15 text-xs font-semibold text-stone-200 hover:border-amber-400 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>
          <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
            GRAPHICS, AUDIO, CONTROLS & SAVE DATA
          </h2>
        </div>

        <button
          onClick={autoRecommend}
          className="px-3 py-1.5 rounded bg-emerald-800 hover:bg-emerald-700 text-xs font-bold text-white flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>Auto-Recommend Hardware Preset</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto rugby-scroll p-6 max-w-6xl w-full mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
        {/* Graphics */}
        <div className="p-5 rounded-md bg-[#0c1711] border border-white/10 space-y-4">
          <h3 className="font-display text-xl font-bold text-white">Graphics & Performance</h3>

          <div>
            <label className="block text-stone-400 mb-1.5">Quality Mode</label>
            <div className="grid grid-cols-1 gap-1.5">
              {presetCards.map((tier) => {
                const active = settings.quality === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => applyQualityPreset(tier.id)}
                    className={`w-full text-left px-3 py-2 rounded-md border transition-colors ${
                      active
                        ? 'bg-emerald-950/90 border-amber-400 text-white'
                        : 'bg-[#07100b] border-white/10 text-stone-300 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs">{tier.title}</span>
                      <span className="font-mono-num text-[11px] text-amber-300 font-semibold">
                        {tier.spec}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-400 mt-0.5">{tier.detail}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-stone-400 mb-1">Resolution (1080p / 1440p)</label>
            <select
              value={settings.resolution}
              onChange={(e) =>
                onUpdateSettings({ ...settings, resolution: e.target.value as ResolutionPreset })
              }
              className="w-full px-3 py-2 rounded bg-[#07100b] border border-white/15 text-white"
            >
              <option value="1080p">1080p Full HD · 1920 × 1080 (Default)</option>
              <option value="1440p">1440p QHD · 2560 × 1440 (High Mode)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-stone-400 mb-1">Frame Rate Cap</label>
              <select
                value={settings.targetFps}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, targetFps: Number(e.target.value) as 60 | 30 })
                }
                className="w-full px-2.5 py-2 rounded bg-[#07100b] border border-white/15 text-white"
              >
                <option value={60}>60 FPS</option>
                <option value={30}>30 FPS (Battery Saver)</option>
              </select>
            </div>
            <div>
              <label className="block text-stone-400 mb-1">Crowd Density</label>
              <select
                value={settings.crowdQuality}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    crowdQuality: e.target.value as 'low' | 'high',
                  })
                }
                className="w-full px-2.5 py-2 rounded bg-[#07100b] border border-white/15 text-white"
              >
                <option value="high">Full Colourful Crowd</option>
                <option value="low">Compact Crowd</option>
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between py-1">
            <span className="text-stone-300">Dynamic Shadows</span>
            <input
              type="checkbox"
              checked={settings.shadows}
              onChange={(e) => onUpdateSettings({ ...settings, shadows: e.target.checked })}
              className="accent-amber-400"
            />
          </label>
          <label className="flex items-center justify-between py-1">
            <span className="text-stone-300">Anti-Aliasing</span>
            <input
              type="checkbox"
              checked={settings.antiAliasing}
              onChange={(e) =>
                onUpdateSettings({ ...settings, antiAliasing: e.target.checked })
              }
              className="accent-amber-400"
            />
          </label>
        </div>

        {/* Audio */}
        <div className="p-5 rounded-md bg-[#0c1711] border border-white/10 space-y-4">
          <h3 className="font-display text-xl font-bold text-white">Audio & Stadium Sound</h3>
          <label className="flex items-center justify-between py-1">
            <span className="text-stone-300">Master Mute</span>
            <input
              type="checkbox"
              checked={settings.audioMasterMuted}
              onChange={(e) =>
                onUpdateSettings({ ...settings, audioMasterMuted: e.target.checked })
              }
              className="accent-amber-400"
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
                <span className="font-mono-num">{Math.round(settings[key] * 100)}%</span>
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
                className="w-full accent-amber-400"
              />
            </div>
          ))}
        </div>

        {/* Controls & Match Rules & Save */}
        <div className="p-5 rounded-md bg-[#0c1711] border border-white/10 space-y-4">
          <h3 className="font-display text-xl font-bold text-white">Controls, Rules & Save</h3>

          <div>
            <label className="block text-stone-400 mb-1">Match Game Time (2 Halves)</label>
            <select
              value={settings.matchHalfMinutes}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  matchHalfMinutes: Number(e.target.value) as 1 | 2 | 3 | 5 | 10 | 40,
                })
              }
              className="w-full px-3 py-2 rounded bg-[#07100b] border border-white/15 text-white"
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
            <label className="block text-stone-400 mb-1">Touch Controls Overlay</label>
            <select
              value={settings.touchControlsEnabled}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  touchControlsEnabled: e.target.value as 'auto' | 'always' | 'off',
                })
              }
              className="w-full px-3 py-2 rounded bg-[#07100b] border border-white/15 text-white"
            >
              <option value="auto">Auto-Detect Touchscreen</option>
              <option value="always">Always Show Mobile Pad</option>
              <option value="off">Off (Keyboard Only)</option>
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-stone-300">
              <span>Touch Button Scale</span>
              <span className="font-mono-num">{settings.buttonScale.toFixed(2)}×</span>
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
              className="w-full accent-amber-400"
            />
          </div>

          <label className="flex items-center justify-between py-1">
            <span className="text-stone-300">Auto-Switch Nearest Defender</span>
            <input
              type="checkbox"
              checked={settings.autoSwitchDefender}
              onChange={(e) =>
                onUpdateSettings({ ...settings, autoSwitchDefender: e.target.checked })
              }
              className="accent-amber-400"
            />
          </label>

          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="text-[11px] text-stone-400">
              Offline Auto-Save · Last saved {new Date(lastSavedAt).toLocaleTimeString()}
            </div>
            <div className="flex gap-2">
              <button
                onClick={onManualSave}
                className="flex-1 py-2 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center justify-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Now</span>
              </button>
              <button
                onClick={onResetSave}
                className="px-3 py-2 rounded bg-[#14221b] border border-rose-500/40 text-rose-300 hover:bg-rose-950 flex items-center justify-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
