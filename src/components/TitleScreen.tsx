import React from 'react';
import { BookOpen, Compass, Eye, Flame, FlaskConical, Play, Settings, Sparkles, X } from 'lucide-react';
import { motion } from 'motion/react';
import { TRANSLATIONS } from '../game/i18n';
import {
  ASCENSION_MODIFIERS,
  DAILY_MODIFIERS,
  SKIN_PALETTES,
  STARTING_SPECIES,
} from '../game/species';
import { getTodayDateKey, hashStringToSeed } from '../game/storage';
import type {
  AscensionModifierId,
  BodyPartId,
  DifficultyTier,
  GameMode,
  LanguageCode,
  PersistentSaveData,
  StartingSpeciesId,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  saveData: PersistentSaveData;
  language: LanguageCode;
  selectedSpecies: StartingSpeciesId;
  selectedDifficulty: DifficultyTier;
  selectedMode: GameMode;
  sharedSeedInfo?: { seed: number; species: StartingSpeciesId } | null;
  onClearSharedSeed?: () => void;
  onSelectSpecies: (id: StartingSpeciesId) => void;
  onSelectDifficulty: (d: DifficultyTier) => void;
  onSelectMode: (m: GameMode) => void;
  onSelectPalette: (paletteId: string, cost: number) => void;
  onSelectStarterPart: (partId: BodyPartId | '') => void;
  onToggleAscension: (id: AscensionModifierId) => void;
  onStartRun: () => void;
  onDiveSanctuary: () => void;
  onStartKioskMode: () => void;
  onOpenCodex: () => void;
  onOpenSettings: () => void;
}

const STARTER_PARTS: Array<{ id: BodyPartId | ''; label: string }> = [
  { id: '', label: 'None (Natural)' },
  { id: 'pelagic_sailfin', label: 'Sailfin (+22% Spd)' },
  { id: 'hammerhead_rhino', label: 'Hammerhead (2x Pull)' },
  { id: 'harpoon_snout', label: 'Harpoon Snout' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveData,
  language,
  selectedSpecies,
  selectedDifficulty,
  selectedMode,
  sharedSeedInfo,
  onClearSharedSeed,
  onSelectSpecies,
  onSelectDifficulty,
  onSelectMode,
  onSelectPalette,
  onSelectStarterPart,
  onToggleAscension,
  onStartRun,
  onDiveSanctuary,
  onStartKioskMode,
  onOpenCodex,
  onOpenSettings,
}) => {
  const t = TRANSLATIONS[language];
  const dailySeed = hashStringToSeed(getTodayDateKey());
  const dailyMod = DAILY_MODIFIERS[dailySeed % DAILY_MODIFIERS.length];
  const ascensionReady = saveData.ascensionUnlocked || saveData.discoveredBosses.length >= 4 || selectedMode === 'lab';
  const ascensionBonusPct = saveData.activeAscension.reduce((acc, id) => {
    const m = ASCENSION_MODIFIERS.find((x) => x.id === id);
    return acc + (m?.dnaBonusPct ?? 0);
  }, 0);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-b from-[#030b16]/72 via-[#030b16]/50 to-[#030b16]/88 p-5 md:p-8 overflow-y-auto">
      {/* Clean 3-zone Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          {t.title}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 font-mono-tabular whitespace-nowrap shrink-0">
          <span>Best: {saveData.bestScore.toLocaleString()}</span>
          <span aria-hidden="true">·</span>
          <span>{saveData.bestFormName}</span>
          <span aria-hidden="true">·</span>
          <span className="text-cyan-300">{saveData.dnaCurrency} DNA</span>
          <span aria-hidden="true">·</span>
          <span className="text-emerald-300">
            Sanctuary {saveData.restoredReefCount} Corals · {saveData.reefGallery.length} Gallery Slugs
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            onClick={onDiveSanctuary}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-950/75 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/75 whitespace-nowrap shrink-0"
          >
            <Compass className="w-3.5 h-3.5 text-emerald-300" />
            Dive Sanctuary
          </button>
          <button
            onClick={onStartKioskMode}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/85 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Eye className="w-3.5 h-3.5 text-cyan-300" />
            Exhibit Mode
          </button>
          <button
            onClick={onOpenCodex}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/85 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            {t.codex}
          </button>
          <button
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/85 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
            {t.settings}
          </button>
        </div>
      </header>

      {/* Main Focal Container */}
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="my-auto mx-auto w-full max-w-5xl py-6 space-y-5"
      >
        {sharedSeedInfo && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-cyan-400/50 bg-[#071a2b]/92 px-4 py-2.5 text-xs text-cyan-100">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>
                Shared Genome Seed Loaded: <strong className="font-mono-tabular">#{sharedSeedInfo.seed}</strong> ({sharedSeedInfo.species})
              </span>
            </div>
            {onClearSharedSeed && (
              <button
                onClick={onClearSharedSeed}
                className="inline-flex items-center gap-1 rounded border border-cyan-500/40 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-900/40"
              >
                <X className="w-3 h-3" /> Clear
              </button>
            )}
          </div>
        )}

        <div className="max-w-2xl">
          <p className="text-xs font-medium text-cyan-300">
            {t.subtitle} · Daily Tide: {dailyMod.name}
          </p>
          <h1 className="mt-1 font-display text-4xl md:text-5xl font-bold tracking-tight text-slate-50 text-balance">
            {t.title}: {t.subtitle}
          </h1>
          <p className="mt-2.5 text-sm md:text-base text-slate-300 leading-relaxed">{t.tagline}</p>
        </div>

        {/* Starting Species Selection */}
        <div>
          <h2 className="text-xs font-semibold text-slate-400 mb-2.5">{t.species}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {STARTING_SPECIES.map((sp) => {
              const active = sp.id === selectedSpecies;
              return (
                <button
                  key={sp.id}
                  onClick={() => onSelectSpecies(sp.id)}
                  className={`text-left rounded-xl border p-4 transition-colors ${
                    active
                      ? 'border-cyan-400 bg-slate-900/95'
                      : 'border-slate-800/90 bg-slate-950/85 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-slate-100">{sp.name}</span>
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: sp.primaryColor }}
                    />
                  </div>
                  <p className="text-xs italic text-slate-400">
                    {sp.scientificName} · {sp.clade}
                  </p>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">{sp.perkSummary}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode, Difficulty & Ascension Controls */}
        <div className="space-y-4 rounded-xl border border-slate-800/80 bg-[#071320]/90 p-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-wrap gap-5">
              <div>
                <div className="text-xs font-medium text-slate-400 mb-1.5">{t.mode}</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['standard', 'Standard'],
                      ['daily_sprint', '3-Min Sprint'],
                      ['daily', 'Daily Tide'],
                      ['pacifist', 'Solar Grazing'],
                      ['endless', saveData.endlessUnlocked ? 'Endless Abyss' : 'Endless (Wave 10)'],
                      ['boss_rush', saveData.bossRushUnlocked ? 'Boss Rush' : 'Boss Rush (4 Bosses)'],
                      ['lab', 'Lab Sandbox'],
                    ] as const
                  ).map(([m, label]) => {
                    const locked =
                      (m === 'endless' && !saveData.endlessUnlocked && saveData.bestWave < 10) ||
                      (m === 'boss_rush' && !saveData.bossRushUnlocked && saveData.discoveredBosses.length < 4);
                    return (
                      <button
                        key={m}
                        disabled={locked}
                        onClick={() => onSelectMode(m)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          selectedMode === m
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800 disabled:opacity-45'
                        }`}
                      >
                        {m === 'lab' && <FlaskConical className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />}
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400 mb-1.5">{t.difficulty}</div>
                <div className="flex gap-1.5">
                  {(
                    [
                      ['tidepool', 'Tidepool'],
                      ['coral_reef', 'Coral Reef'],
                      ['mariana_trench', 'Mariana Trench'],
                    ] as const
                  ).map(([d, label]) => (
                    <button
                      key={d}
                      onClick={() => onSelectDifficulty(d)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        selectedDifficulty === d
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={onStartRun}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-7 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              {t.startRun}
            </button>
          </div>

          {/* Skin Palettes & Starter Evolution */}
          <div className="border-t border-slate-800/80 pt-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Skin Palette:</span>
              {SKIN_PALETTES.map((pal) => {
                const owned = pal.cost === 0 || saveData.unlockedPalettes.includes(pal.id);
                const active = saveData.selectedPalette === pal.id;
                const canBuy = saveData.dnaCurrency >= pal.cost;
                return (
                  <button
                    key={pal.id}
                    disabled={!owned && !canBuy}
                    onClick={() => onSelectPalette(pal.id, owned ? 0 : pal.cost)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-cyan-400 bg-cyan-950/70 text-cyan-100'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600 disabled:opacity-45'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pal.colors[0] }} />
                    <span>{pal.name}</span>
                    {!owned && <span className="font-mono-tabular text-amber-300">{pal.cost}</span>}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400 whitespace-nowrap">Starter Organ:</span>
              <select
                value={saveData.starterPartId}
                onChange={(e) => onSelectStarterPart(e.target.value as BodyPartId | '')}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200"
              >
                {STARTER_PARTS.map((sp) => (
                  <option key={sp.id || 'none'} value={sp.id}>
                    {sp.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Abyssal Depth Modifiers (Ascension System) */}
          <div className="border-t border-slate-800/80 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-200">
                <Flame className="w-3.5 h-3.5 text-rose-400" />
                <span>Abyssal Ascension Modifiers</span>
                {!ascensionReady && (
                  <span className="text-[11px] font-normal text-slate-400">
                    (Beat all 4 Apex Bosses or test in Lab Sandbox)
                  </span>
                )}
              </div>
              {ascensionBonusPct > 0 && (
                <span className="text-xs font-mono-tabular text-amber-300">+{ascensionBonusPct}% DNA Reward</span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {ASCENSION_MODIFIERS.map((mod) => {
                const active = saveData.activeAscension.includes(mod.id);
                return (
                  <button
                    key={mod.id}
                    disabled={!ascensionReady}
                    onClick={() => onToggleAscension(mod.id)}
                    title={mod.desc}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-rose-400 bg-rose-950/60 text-rose-100'
                        : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 disabled:opacity-45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                      <span className="truncate">{mod.name}</span>
                      <span className="font-mono-tabular text-amber-300 shrink-0">+{mod.dnaBonusPct}%</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-2">{mod.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </motion.main>

      {/* Quiet controls hint */}
      <footer className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <span>Move: WASD / Mouse · Dash: Space · Radular Latch: Q · Siphon: F · Overdrive: E · Chimera: R</span>
        <span>Shortcuts: V 3D Organism Eye View · G Quadrat · C Codex · M Mute · P Pause</span>
      </footer>
    </div>
  );
};
