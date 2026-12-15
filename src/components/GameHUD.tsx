import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Camera,
  CheckCircle2,
  Compass,
  Crosshair,
  Crown,
  Download,
  Droplets,
  EyeOff,
  Flame,
  FlaskConical,
  Gauge,
  Grid,
  Lock,
  Pause,
  Play,
  Settings,
  Sun,
  Timer,
  Unlock,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { TRANSLATIONS } from '../game/i18n';
import { DIET_MORPH_LABELS, STOLEN_TRAITS } from '../game/species';
import type {
  BossKind,
  GameMode,
  HudSnapshot,
  LanguageCode,
  OpticalFilterMode,
  StolenTraitId,
} from '../game/types';
import { SlugPortrait } from './SlugPortrait';

const OPTICAL_FILTER_LABELS: Array<{ id: OpticalFilterMode; label: string }> = [
  { id: 'standard', label: 'Standard' },
  { id: 'uv_fluorescence', label: '395nm UV' },
  { id: 'polarized', label: 'Polarized' },
  { id: 'sem', label: 'SEM' },
  { id: 'haeckel', label: 'Haeckel' },
];

interface GameHUDProps {
  hud: HudSnapshot;
  mode: GameMode;
  language: LanguageCode;
  paused: boolean;
  muted: boolean;
  rovTelemetry: boolean;
  minimalHud: boolean;
  slingshotTouch: boolean;
  onSelectSlot: (idx: number) => void;
  onToggleSlotLock: (idx: number) => void;
  onOverdrive: () => void;
  onSiphon: () => void;
  onChimera: () => void;
  onDash: () => void;
  onSmartSpecial: () => void;
  onToggleResearchMode: () => void;
  onToggleAutoFire: () => void;
  onToggleAutoEvolve: () => void;
  onToggle3D: () => void;
  onToggleLatch: () => void;
  onToggleChemo: () => void;
  onToggleFluorometer: () => void;
  onToggleQuadrat: () => void;
  onSetChemistry: (ph: number, oxygen: number) => void;
  onSetAperture: (val: number) => void;
  onPauseToggle: () => void;
  onPhotoModeToggle: () => void;
  onSetOpticalFilter: (mode: OpticalFilterMode) => void;
  onSetTimeScale: (scale: number) => void;
  onCaptureComposite: () => void;
  onExitKioskMode: () => void;
  getSpectrumData: (target: Uint8Array) => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onMainMenu: () => void;
  onLabSpawnPrey: (id: StolenTraitId, shiny?: boolean) => void;
  onLabSpawnBoss: (kind: BossKind) => void;
  onTouchMove: (x: number, y: number, active: boolean) => void;
  onTouchAim: (x: number, y: number, active: boolean) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  mode,
  language,
  paused,
  muted,
  rovTelemetry,
  minimalHud,
  slingshotTouch,
  onSelectSlot,
  onToggleSlotLock,
  onOverdrive,
  onSiphon,
  onChimera,
  onDash,
  onSmartSpecial,
  onToggleResearchMode,
  onToggleAutoFire,
  onToggleAutoEvolve,
  onToggle3D,
  onToggleLatch,
  onToggleChemo,
  onToggleFluorometer,
  onToggleQuadrat,
  onSetChemistry,
  onSetAperture,
  onPauseToggle,
  onPhotoModeToggle,
  onSetOpticalFilter,
  onSetTimeScale,
  onCaptureComposite,
  onExitKioskMode,
  getSpectrumData,
  onOpenSettings,
  onToggleMute,
  onMainMenu,
  onLabSpawnPrey,
  onLabSpawnBoss,
  onTouchMove,
  onTouchAim,
}) => {
  const t = TRANSLATIONS[language];
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
  const [labOpen, setLabOpen] = useState(false);
  const [chemOpen, setChemOpen] = useState(false);

  const showScience = hud.researchMode && !minimalHud;

  const spectroCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const leftPadRef = useRef<{ id: number | null; ox: number; oy: number; mag: number }>({
    id: null,
    ox: 0,
    oy: 0,
    mag: 0,
  });
  const rightPadRef = useRef<{ id: number | null; ox: number; oy: number }>({ id: null, ox: 0, oy: 0 });

  // Live hydrophone spectrogram (active in Research Mode)
  useEffect(() => {
    if (!showScience || hud.photoMode || hud.kioskMode) return;
    const buf = new Uint8Array(32);
    const id = window.setInterval(() => {
      const c = spectroCanvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      getSpectrumData(buf);
      ctx.fillStyle = '#040d18';
      ctx.fillRect(0, 0, c.width, c.height);
      const bars = 16;
      const bw = Math.floor(c.width / bars);
      for (let i = 0; i < bars; i++) {
        const val = buf[i] / 255;
        const h = Math.max(2, Math.round(val * (c.height - 4)));
        ctx.fillStyle = i < 5 ? '#38bdf8' : i < 11 ? '#2dd4bf' : '#fbbf24';
        ctx.fillRect(i * bw + 1, c.height - h - 1, Math.max(2, bw - 2), h);
      }
    }, 55);
    return () => window.clearInterval(id);
  }, [getSpectrumData, hud.kioskMode, hud.photoMode, showScience]);

  // PAM Fluorometer mini-oscilloscope (400-720nm spectral curve)
  useEffect(() => {
    const c = pamCanvasRef.current;
    if (!c || !hud.fluorometerActive || !hud.fluorometerReading) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const { curve } = hud.fluorometerReading;
    ctx.fillStyle = '#040d18';
    ctx.fillRect(0, 0, c.width, c.height);

    // Wavelength axis ticks (450..700nm)
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 1;
    for (let x = 20; x < c.width; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, c.height);
      ctx.stroke();
    }

    if (curve.length > 1) {
      ctx.beginPath();
      curve.forEach((val, i) => {
        const px = (i / (curve.length - 1)) * (c.width - 8) + 4;
        const py = c.height - 6 - Math.max(0, Math.min(1, val)) * (c.height - 14);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = hud.fluorometerReading.bleached ? '#fb7185' : '#2dd4bf';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }, [hud.fluorometerActive, hud.fluorometerReading]);

  const exportQuadratCsv = () => {
    const rows = [
      ['Species', 'ScientificName', 'VoucherCount', 'DepthMeters'],
      ...hud.quadratVouchers.map((v) => [v.species, v.scientificName, String(v.count), String(v.depthMeters)]),
      ['ShannonWiener_H', '', String(hud.shannonIndex), ''],
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `benthic_quadrat_survey_H${hud.shannonIndex.toFixed(2)}.csv`;
    link.href = url;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const biomeName = t[`biome_${hud.biome}`] ?? hud.biome;
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const solarPct = Math.max(0, Math.min(100, (hud.solarCharge / Math.max(1, hud.maxSolarCharge)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpNext)) * 100));

  if (hud.kioskMode) {
    return (
      <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="rounded-xl border border-slate-700/70 bg-[#071320]/90 px-4 py-2.5">
            <div className="text-xs font-mono-tabular text-cyan-300">
              {biomeName} · {hud.depthMeters}m · {hud.rov.temperatureC.toFixed(1)}°C
            </div>
            <div className="font-display text-base font-bold text-slate-100 mt-0.5">
              Living Reef Ecosystem Exhibit
            </div>
          </div>

          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              onClick={onToggle3D}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/50 bg-[#071320]/90 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Box className="w-3.5 h-3.5" />
              {hud.is3DView ? '2D Shader (V)' : '3D Eye (V)'}
            </button>
            <button
              onClick={onExitKioskMode}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-950/92 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <EyeOff className="w-3.5 h-3.5 text-cyan-300" />
              Exit Exhibit
            </button>
          </div>
        </div>

        <div className="pointer-events-auto mx-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#071320]/92 p-2">
          {OPTICAL_FILTER_LABELS.map((f) => (
            <button
              key={f.id}
              onClick={() => onSetOpticalFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                hud.opticalFilter === f.id
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (hud.photoMode) {
    return (
      <div className="fixed inset-0 z-30 pointer-events-none flex items-end justify-center pb-6 px-4">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-slate-700 bg-[#071320]/94 p-3">
          <div className="flex items-center gap-1 border-r border-slate-700/80 pr-2">
            {OPTICAL_FILTER_LABELS.map((f) => (
              <button
                key={f.id}
                onClick={() => onSetOpticalFilter(f.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  hud.opticalFilter === f.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 border-r border-slate-700/80 pr-3 text-xs text-slate-300">
            <span>Aperture DoF</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={hud.apertureBlur}
              onChange={(e) => onSetAperture(parseFloat(e.target.value))}
              className="w-20 accent-cyan-400"
            />
          </label>

          <div className="flex items-center gap-1 border-r border-slate-700/80 pr-2 font-mono-tabular">
            {[0.25, 0.5, 1.0].map((s) => (
              <button
                key={s}
                onClick={() => onSetTimeScale(s)}
                className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  Math.abs(hud.timeScale - s) < 0.05
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <button
            onClick={onCaptureComposite}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Capture PNG
          </button>

          <button
            onClick={onPhotoModeToggle}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5 text-cyan-300" />
            Exit Photo Mode
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 md:p-5">
      {/* 3D Organism Eye First-Person Reticle */}
      {hud.is3DView && !paused && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div className="relative w-12 h-12 flex items-center justify-center">
            <span className="w-2 h-2 rounded-full bg-cyan-300/85 ring-4 ring-cyan-400/20" />
            <span className="absolute top-0 left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-cyan-300/60" />
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-cyan-300/60" />
            <span className="absolute left-0 top-1/2 -translate-y-1/2 h-0.5 w-2.5 bg-cyan-300/60" />
            <span className="absolute right-0 top-1/2 -translate-y-1/2 h-0.5 w-2.5 bg-cyan-300/60" />
          </div>
        </div>
      )}

      {/* Top Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Clean Arcade Evolution Card (+ Science ROV/Bounties in Research Mode) */}
        <div className="space-y-2 max-w-xs sm:max-w-md">
          <div className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-700/70 bg-[#071320]/90 p-3">
            <SlugPortrait
              colors={hud.colors}
              slots={hud.slots}
              chloroplastActive={hud.chloroplastTimer > 0}
              growthStage={hud.growthStage}
              evolvedParts={hud.evolvedParts}
              dietMorph={hud.dietMorph}
              hasCrown={hud.playerHasCrown}
              size={52}
            />
            <div className="min-w-[185px] space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
                <span className="font-semibold text-slate-100 inline-flex items-center gap-1">
                  {hud.playerHasCrown && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                  Stage {hud.growthStage} · {hud.growthStageName}
                </span>
                <span className="text-cyan-300">Lv.{hud.level}</span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>
                  {DIET_MORPH_LABELS[hud.dietMorph]}
                  {showScience ? ` · ${biomeName} · ${hud.depthMeters}m` : ''}
                </span>
                <span className="font-mono-tabular text-amber-300">{hud.biomassMg} mg</span>
              </div>

              {/* Health Bar */}
              <div>
                <div className="flex justify-between text-[11px] font-mono-tabular text-slate-300">
                  <span>
                    Health {hud.hp}/{hud.maxHp}
                    {hud.shieldHp > 0 ? ` (+${hud.shieldHp})` : ''}
                  </span>
                  {showScience && <span className="text-slate-400">{hud.bodyLengthMm}mm</span>}
                </div>
                <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-emerald-400 transition-all duration-150"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>

              {/* Dash + XP / Evolution Progress */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[10px] font-mono-tabular text-cyan-200">
                    <span>Dash</span>
                    <span>{hud.stamina}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-cyan-400 transition-all duration-150"
                      style={{ width: `${stamPct}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-mono-tabular text-violet-200">
                    <span>Evolve</span>
                    <span>{Math.round(xpPct)}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-violet-400 transition-all duration-150"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Research Mode Extra Meters (Solar + Aposematic Fever + Telemetry flags) */}
              {showScience && (
                <>
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <div>
                      <div className="flex justify-between text-[10px] font-mono-tabular text-amber-200">
                        <span>Solar</span>
                        <span>{hud.solarCharge}%</span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-400 transition-all duration-150"
                          style={{ width: `${solarPct}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-mono-tabular text-rose-300">
                        <span>{hud.feverActive ? 'FEVER 2x' : 'Fever'}</span>
                        <span>{hud.feverGauge}%</span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-rose-400 transition-all duration-150"
                          style={{ width: `${Math.min(100, hud.feverGauge)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[10px] text-slate-300">
                    {hud.inSunbeam && <span className="text-amber-300">Sunlit {hud.anchored ? '(3x Anchor)' : ''}</span>}
                    {hud.inKelpStealth && <span className="text-emerald-300">Kelp Stealth</span>}
                    {hud.surfaceSkimming && <span className="text-cyan-300">Surface Skim</span>}
                    {hud.inJetCurrent && <span className="text-sky-300">Jet Current 3x</span>}
                    {hud.dielFrenzyActive && <span className="text-fuchsia-300 font-semibold">Diel Migration</span>}
                    {hud.overdriveActive && <span className="text-lime-300 font-semibold">Overdrive</span>}
                    {hud.volatileCnidosac && <span className="text-rose-300 font-semibold">Volatile +40%</span>}
                  </div>
                </>
              )}

              {!showScience && (hud.feverActive || hud.overdriveActive || hud.inJetCurrent || hud.feedingStreak >= 2 || hud.bellyLoad > 0.15 || hud.dietMasteryAura) && (
                <div className="flex flex-wrap gap-2 text-[10px] font-semibold">
                  {hud.feedingStreak >= 2 && (
                    <span className="text-amber-300 font-mono-tabular">FRENZY x{hud.feedingStreak}</span>
                  )}
                  {hud.bellyLoad > 0.15 && (
                    <span className="text-cyan-300 font-mono-tabular">BELLY +50% PTS</span>
                  )}
                  {hud.dietMasteryAura && <span className="text-emerald-300">{hud.dietMasteryAura}</span>}
                  {hud.feverActive && <span className="text-rose-300">FEVER 2x DMG</span>}
                  {hud.overdriveActive && <span className="text-lime-300">OVERDRIVE</span>}
                  {hud.inJetCurrent && <span className="text-sky-300">CURRENT 3x</span>}
                </div>
              )}
              {hud.nemesisTarget && !showScience && (
                <div className="text-[10px] text-rose-300/90">
                  Vengeance Target: <span className="capitalize font-semibold">{hud.nemesisTarget.replace(/_/g, ' ')}</span>
                </div>
              )}
            </div>
          </div>

          {/* ROV Oceanographic Telemetry Strip (Research Mode only) */}
          {showScience && rovTelemetry && (
            <div className="hidden sm:flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-slate-800/80 bg-[#040d18]/90 px-3 py-1.5 text-[11px] font-mono-tabular text-slate-300">
              <span>{hud.rov.pressureAtm.toFixed(1)} bar</span>
              <span aria-hidden="true">·</span>
              <span>{hud.rov.temperatureC.toFixed(1)}°C</span>
              <span aria-hidden="true">·</span>
              <span className={hud.phLevel < 7.85 ? 'text-rose-300' : 'text-cyan-300'}>pH {hud.phLevel.toFixed(2)}</span>
              <span aria-hidden="true">·</span>
              <span className={hud.oxygenMgL < 4.5 ? 'text-amber-300' : 'text-emerald-300'}>DO {hud.oxygenMgL.toFixed(1)}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">PAR {hud.rov.parIrradiance}</span>
              <span aria-hidden="true">·</span>
              <span>Reef {hud.rov.reefHealthPct}%</span>
            </div>
          )}

          {/* Field Research Micro-Contracts & Trophic Web (Research Mode only) */}
          {showScience && (
            <div className="hidden lg:block rounded-xl border border-slate-800/80 bg-[#071320]/88 px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400">
                <span>Web: {hud.trophicCounts.producers} Prod · {hud.trophicCounts.grazers} Prey</span>
                <span>{hud.trophicCounts.predators} Hunt · {hud.trophicCounts.rivals} Rivals</span>
              </div>
              {hud.inspectedCreature && (
                <div className="border-t border-slate-800 pt-1.5 text-[11px] space-y-0.5">
                  <div className="font-semibold text-cyan-200">
                    {hud.inspectedCreature.name}{' '}
                    <span className="italic text-slate-400 font-normal">({hud.inspectedCreature.scientificName})</span>
                  </div>
                  <div className="text-[10px] text-slate-300">
                    {hud.inspectedCreature.diet} · {hud.inspectedCreature.depthMeters}m
                  </div>
                  <div className="text-[10px] text-amber-300/90">{hud.inspectedCreature.traitNote}</div>
                </div>
              )}
              {hud.contracts.length > 0 && (
                <div className="border-t border-slate-800 pt-1.5 space-y-1">
                  <div className="text-[10px] font-semibold text-cyan-300">Field Research Bounties</div>
                  {hud.contracts.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className={c.completed ? 'line-through text-emerald-300/80' : 'text-slate-300'}>
                        {c.completed && <CheckCircle2 className="inline w-3 h-3 mr-1 text-emerald-400" />}
                        {c.title}
                      </span>
                      <span className="font-mono-tabular text-amber-300 shrink-0">
                        {c.completed ? `+${c.rewardDna}` : `${Math.round(c.progress)}/${c.target}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Boss Health Bar + Latch Prompt */}
        <div className="flex flex-col items-center gap-2 w-full max-w-md">
          {hud.boss && (
            <div className="hidden md:flex flex-col items-center w-full rounded-xl border border-rose-500/40 bg-[#120914]/92 px-4 py-2.5">
              <div className="flex items-center justify-between w-full text-xs font-semibold text-rose-200">
                <span>{hud.boss.name}</span>
                <span className="font-mono-tabular">
                  Phase {hud.boss.phase}/{hud.boss.maxPhases} · {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="relative mt-1.5 h-2.5 w-full rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-amber-400 transition-all duration-150"
                  style={{ width: `${(hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100}%` }}
                />
                <span className="absolute top-0 bottom-0 left-1/3 w-px bg-slate-950/90" />
                <span className="absolute top-0 bottom-0 left-2/3 w-px bg-slate-950/90" />
              </div>
            </div>
          )}

          {(hud.canLatchTarget || hud.isLatched) && (
            <button
              onClick={onToggleLatch}
              className={`pointer-events-auto rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                hud.isLatched
                  ? 'border-rose-400 bg-rose-950/90 text-rose-100'
                  : 'border-amber-400 bg-amber-950/90 text-amber-100 hover:bg-amber-900/90'
              }`}
            >
              {hud.isLatched && hud.latchTarget
                ? `Riding ${hud.latchTarget.name} (${hud.latchTarget.hpPct}% HP) · Space/E Detach`
                : 'Close Range! Press [E] or Right-Click to Latch'}
            </button>
          )}
        </div>

        {/* Top-Right: Score, Quick Toggles (3D Eye, Research Mode, Audio, Settings, Pause) */}
        <div className="pointer-events-auto flex items-start gap-2.5">
          {!minimalHud && (
            <div className="hidden sm:flex flex-col items-end gap-1 rounded-xl border border-slate-700/70 bg-[#071320]/90 px-3 py-2 text-right font-mono-tabular">
              <div className="text-[11px] text-slate-400">
                Wave {hud.wave}
                {showScience ? ` · ${hud.fps} FPS` : ''}
              </div>
              <div className="text-base font-bold text-slate-100">{hud.score.toLocaleString()}</div>
              {hud.comboMult > 1 && <div className="text-[11px] text-amber-300">{hud.comboMult}x Combo</div>}
              {showScience && (
                <canvas
                  ref={spectroCanvasRef}
                  width={96}
                  height={24}
                  title="Live Hydrophone Acoustic Spectrogram"
                  className="mt-0.5 rounded border border-slate-800/80 block"
                />
              )}
            </div>
          )}

          {/* Sonar Minimap (Research Mode only) */}
          {showScience && (
            <div className="hidden md:block relative w-24 h-24 rounded-xl border border-slate-700/70 bg-[#040d18]/92 overflow-hidden">
              {hud.minimapEntities.map((m, idx) => {
                const mx = (m.x / hud.worldBounds.width) * 96;
                const my = (m.y / hud.worldBounds.height) * 96;
                return (
                  <span
                    key={idx}
                    className="absolute rounded-full"
                    style={{
                      left: `${mx}px`,
                      top: `${my}px`,
                      width: m.kind === 'boss' ? '6px' : m.kind === 'player' ? '5px' : '3px',
                      height: m.kind === 'boss' ? '6px' : m.kind === 'player' ? '5px' : '3px',
                      backgroundColor: m.color,
                      transform: 'translate(-50%, -50%)',
                    }}
                  />
                );
              })}
            </div>
          )}

          <div className="flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                onClick={onToggle3D}
                title="Toggle 3D Organism Eye Perspective (V)"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  hud.is3DView
                    ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                    : 'border-cyan-500/50 bg-[#071320]/90 text-cyan-200 hover:bg-slate-800'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                {hud.is3DView ? '2D (V)' : '3D Eye (V)'}
              </button>
              <button
                onClick={onToggleResearchMode}
                title="Toggle Science Lab HUD, Telemetry & Instruments"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  hud.researchMode
                    ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                    : 'border-slate-700 bg-[#071320]/90 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                Research
              </button>
              <button
                onClick={onToggleAutoFire}
                title="Toggle Smart Auto-Fire"
                className={`hidden sm:inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  hud.autoFire
                    ? 'border-cyan-500/50 bg-cyan-950/80 text-cyan-200 hover:bg-cyan-900/70'
                    : 'border-slate-700 bg-[#071320]/90 text-slate-400 hover:bg-slate-800'
                }`}
              >
                Fire: {hud.autoFire ? 'Auto' : 'Manual'}
              </button>
              <button
                onClick={onToggleAutoEvolve}
                title="Auto-pick best mutation on level up without pausing"
                className={`hidden md:inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  hud.autoEvolve
                    ? 'border-violet-400/60 bg-violet-950/80 text-violet-200 hover:bg-violet-900/70'
                    : 'border-slate-700 bg-[#071320]/90 text-slate-400 hover:bg-slate-800'
                }`}
              >
                Evolve: {hud.autoEvolve ? 'Auto' : 'Pick'}
              </button>
              <button
                onClick={onToggleMute}
                aria-label="Toggle mute"
                className="rounded-lg border border-slate-700 bg-slate-900/90 p-2 text-slate-200 hover:bg-slate-800 shrink-0"
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                onClick={onOpenSettings}
                aria-label="Open settings"
                className="rounded-lg border border-slate-700 bg-slate-900/90 p-2 text-slate-200 hover:bg-slate-800 shrink-0"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                onClick={onPauseToggle}
                aria-label="Pause simulation"
                className="rounded-lg border border-slate-700 bg-slate-900/90 p-2 text-slate-200 hover:bg-slate-800 shrink-0"
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
            </div>

            {/* Scientific Instruments Strip (Research Mode or Sandbox Lab) */}
            {(hud.researchMode || mode === 'lab') && (
              <div className="flex flex-wrap justify-end gap-1">
                {hud.researchMode && (
                  <>
                    <button
                      onClick={onToggleChemo}
                      title="Chemoreception Concentration Overlay (∇C)"
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        hud.chemoOverlay
                          ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                          : 'border-slate-700 bg-[#071320]/90 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Wind className="w-3 h-3" /> Chemo ∇C
                    </button>
                    <button
                      onClick={onToggleFluorometer}
                      title="PAM Fluorometer & Spectral Laser Probe"
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        hud.fluorometerActive
                          ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                          : 'border-slate-700 bg-[#071320]/90 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Activity className="w-3 h-3" /> PAM Probe
                    </button>
                    <button
                      onClick={onToggleQuadrat}
                      title="ROV Benthic Quadrat Survey (G)"
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        hud.quadratMode
                          ? 'border-amber-400 bg-amber-400 text-slate-950'
                          : 'border-slate-700 bg-[#071320]/90 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Grid className="w-3 h-3" /> Quadrat (G)
                    </button>
                    <button
                      onClick={() => setChemOpen((v) => !v)}
                      title="Biogeochemistry Controls (pH / Dissolved O2)"
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        chemOpen
                          ? 'border-violet-400 bg-violet-400 text-slate-950'
                          : 'border-slate-700 bg-[#071320]/90 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Droplets className="w-3 h-3" /> pH/DO
                    </button>
                  </>
                )}
                {mode === 'lab' && (
                  <button
                    onClick={() => setLabOpen((v) => !v)}
                    className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-950/90 px-2 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-900 whitespace-nowrap shrink-0"
                  >
                    <FlaskConical className="w-3 h-3" /> Spawner
                  </button>
                )}
              </div>
            )}

            {/* Live .io Reef Food-Chain Leaderboard + Daily Sprint / Tidal Surge */}
            {!minimalHud && hud.leaderboard.length > 0 && (
              <div className="hidden sm:block w-52 rounded-xl border border-slate-700/70 bg-[#071320]/90 px-3 py-2 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-semibold text-cyan-300">
                  <span>Reef Ladder (Biomass)</span>
                  {hud.sprintTimeLeft !== null ? (
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-amber-300">
                      <Timer className="w-3 h-3" />
                      {Math.floor(hud.sprintTimeLeft / 60)}:{String(hud.sprintTimeLeft % 60).padStart(2, '0')}
                    </span>
                  ) : hud.tidalSurgePct >= 80 ? (
                    <span className="font-mono-tabular text-rose-300">TIDAL SURGE</span>
                  ) : (
                    <span className="font-mono-tabular text-slate-400">Tide {hud.tidalSurgePct}%</span>
                  )}
                </div>
                <div className="space-y-0.5 text-[11px] font-mono-tabular">
                  {hud.leaderboard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between gap-1.5 rounded px-1.5 py-0.5 ${
                        entry.isPlayer ? 'bg-cyan-500/20 text-cyan-200 font-bold' : 'text-slate-300'
                      }`}
                    >
                      <span className="truncate flex items-center gap-1">
                        <span className="text-slate-500 w-3.5">{idx + 1}.</span>
                        {entry.isCrown && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
                        <span className="truncate">{entry.name}</span>
                      </span>
                      <span className="text-amber-300 shrink-0">{entry.biomassMg}mg</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive PAM Fluorometer Curve Oscilloscope */}
      {hud.researchMode && hud.fluorometerActive && (
        <div className="pointer-events-auto fixed right-4 top-36 z-30 w-64 rounded-xl border border-cyan-500/40 bg-[#071320]/94 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-cyan-300">
            <span>PAM Fluorometer (400–720nm)</span>
            <span className="font-mono-tabular">
              Fv/Fm {hud.fluorometerReading ? hud.fluorometerReading.fvFm.toFixed(2) : '—'}
            </span>
          </div>
          <canvas ref={pamCanvasRef} width={232} height={74} className="w-full rounded border border-slate-800 block" />
          <div className="text-[11px] text-slate-300">
            {hud.fluorometerReading ? (
              <>
                <div className="font-semibold text-slate-100">{hud.fluorometerReading.targetName}</div>
                <div className="italic text-cyan-300/90">
                  {hud.fluorometerReading.scientificName} · {hud.fluorometerReading.peakNm}nm
                  {hud.fluorometerReading.bleached ? ' (Bleaching!)' : ''}
                </div>
              </>
            ) : (
              'Hover cursor over corals, kelp, or glowing jellies to scan fluorescence.'
            )}
          </div>
        </div>
      )}

      {/* ROV Benthic Quadrat Survey Drawer */}
      {hud.researchMode && hud.quadratMode && (
        <div className="pointer-events-auto fixed left-4 top-48 z-30 w-64 rounded-xl border border-amber-500/40 bg-[#071320]/94 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-300">
            <span>1m × 1m Benthic Quadrat</span>
            <span className="font-mono-tabular">H&apos; = {hud.shannonIndex.toFixed(2)}</span>
          </div>
          <p className="text-[11px] text-slate-400">Click organisms in the reef to capture biodiversity vouchers.</p>
          <div className="max-h-28 overflow-y-auto space-y-1 text-[11px]">
            {hud.quadratVouchers.length === 0 ? (
              <div className="text-slate-500">No vouchers captured yet.</div>
            ) : (
              hud.quadratVouchers.map((v, i) => (
                <div key={i} className="flex items-center justify-between text-slate-200">
                  <span className="truncate">{v.species}</span>
                  <span className="font-mono-tabular text-cyan-300 shrink-0">×{v.count}</span>
                </div>
              ))
            )}
          </div>
          {hud.quadratVouchers.length > 0 && (
            <button
              onClick={exportQuadratCsv}
              className="w-full rounded-lg bg-amber-400 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              Export Survey CSV
            </button>
          )}
        </div>
      )}

      {/* Biogeochemistry pH & DO Controls */}
      {hud.researchMode && chemOpen && (
        <div className="pointer-events-auto fixed right-4 top-60 z-30 w-60 rounded-xl border border-violet-500/40 bg-[#071320]/94 p-3 space-y-2.5">
          <div className="text-xs font-semibold text-violet-200">Marine Biogeochemistry</div>
          <label className="block text-[11px] text-slate-300 space-y-1">
            <span className="flex justify-between font-mono-tabular">
              <span>Aragonite pH</span>
              <span className={hud.phLevel < 7.85 ? 'text-rose-300' : 'text-cyan-300'}>{hud.phLevel.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={7.6}
              max={8.2}
              step={0.05}
              value={hud.phLevel}
              onChange={(e) => onSetChemistry(parseFloat(e.target.value), hud.oxygenMgL)}
              className="w-full accent-violet-400"
            />
          </label>
          <label className="block text-[11px] text-slate-300 space-y-1">
            <span className="flex justify-between font-mono-tabular">
              <span>Dissolved O2 (mg/L)</span>
              <span className={hud.oxygenMgL < 4.5 ? 'text-amber-300' : 'text-emerald-300'}>{hud.oxygenMgL.toFixed(1)}</span>
            </span>
            <input
              type="range"
              min={2.0}
              max={8.5}
              step={0.2}
              value={hud.oxygenMgL}
              onChange={(e) => onSetChemistry(hud.phLevel, parseFloat(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </label>
        </div>
      )}

      {/* Rare Harvest 700ns Nematocyst Micro-Diagram Flash (Research Mode only) */}
      {hud.researchMode && hud.rareHarvestFlash && (
        <div className="fixed bottom-28 right-5 z-30 w-60 rounded-xl border border-cyan-400/60 bg-[#071320]/95 p-3 shadow-xl">
          <div className="text-[11px] font-bold text-cyan-300">
            Rare Harvest: {STOLEN_TRAITS[hud.rareHarvestFlash.traitId].name}
          </div>
          <div className="text-[10px] font-mono-tabular text-amber-300">700ns Discharge (&gt;5,000,000 g)</div>
          <svg viewBox="0 0 180 48" className="w-full h-11 mt-1">
            <ellipse cx="32" cy="24" rx="22" ry="13" fill="#0f172a" stroke="#22d3ee" strokeWidth="2" />
            <line x1="54" y1="24" x2="164" y2="24" stroke="#f43f5e" strokeWidth="3" strokeDasharray="6 3" />
            <polygon points="164,18 176,24 164,30" fill="#fbbf24" />
          </svg>
        </div>
      )}

      {/* Off-screen directional arrows */}
      {!minimalHud && hud.offscreenIndicators.length > 0 && (
        <div className="flex justify-center gap-4 text-xs font-mono-tabular">
          {hud.offscreenIndicators.map((ind, i) => (
            <div
              key={i}
              className="rounded-lg border border-slate-700/70 bg-slate-950/85 px-3 py-1 flex items-center gap-2"
              style={{ color: ind.color }}
            >
              <span className="inline-block" style={{ transform: `rotate(${ind.angle}rad)` }}>
                ➜
              </span>
              <span>
                {ind.label} ({Math.round(ind.distance / 10)}m)
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Toast Notifications */}
      {hud.toastQueue.length > 0 && (
        <div className="fixed top-28 right-4 z-30 space-y-2 max-w-xs">
          {hud.toastQueue.map((toast) => (
            <div
              key={toast.id}
              className="rounded-xl border border-cyan-500/40 bg-[#071320]/95 px-4 py-2.5 shadow-lg"
            >
              <div className="text-xs font-bold text-cyan-300">{toast.title}</div>
              <div className="text-xs text-slate-200 mt-0.5">{toast.subtitle}</div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive First-30s Mini-Tutorial or 3D Hint */}
      {!minimalHud && hud.tutorialStep < 3 && (
        <div className="mx-auto rounded-xl border border-cyan-500/40 bg-[#071320]/92 px-4 py-2 text-xs text-cyan-100">
          {hud.tutorialStep === 0 && 'Swim using WASD or Mouse/Touch to glide across the reef. Press V for 3D Organism Eye View!'}
          {hud.tutorialStep === 1 && 'Approach glowing jellyfish or algae to devour them and steal their stinging weapons.'}
          {hud.tutorialStep === 2 && 'Press Space (or Dash button) to Jet Dash and leave a slowing mucus wake.'}
        </div>
      )}
      {hud.is3DView && hud.tutorialStep >= 3 && (
        <div className="mx-auto rounded-lg border border-cyan-500/35 bg-[#071320]/85 px-3 py-1 text-[11px] text-cyan-200 flex items-center gap-2">
          <Compass className="w-3.5 h-3.5" />
          <span>3D Organism Eye View · Move Cursor to Steer · WASD Swim · Click Shoot · Q Latch · V 2D View</span>
        </div>
      )}

      {/* Lab Sandbox Spawner Drawer */}
      {mode === 'lab' && labOpen && (
        <div className="pointer-events-auto fixed right-4 top-36 z-30 w-64 max-h-96 overflow-y-auto rounded-xl border border-slate-700 bg-[#071320]/95 p-3 space-y-2">
          <div className="text-xs font-semibold text-cyan-300">Spawn Prey Trait</div>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(STOLEN_TRAITS) as StolenTraitId[]).map((tid) => (
              <button
                key={tid}
                onClick={() => onLabSpawnPrey(tid, false)}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 hover:border-cyan-400 truncate"
              >
                {STOLEN_TRAITS[tid].name}
              </button>
            ))}
          </div>
          <div className="text-xs font-semibold text-rose-300 pt-2">Spawn Apex Boss</div>
          <div className="grid grid-cols-1 gap-1.5">
            {(
              [
                ['crown_titan', 'Crown-of-Thorns Titan'],
                ['abyssal_angler', 'Abyssal Anglerfish'],
                ['goliath_box_jelly', 'Box-Jelly Leviathan'],
                ['kraken_juvenile', 'Kraken Juvenile'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => onLabSpawnBoss(k)}
                className="rounded border border-rose-800/60 bg-rose-950/50 px-2 py-1 text-[11px] text-rose-200 hover:bg-rose-900/60"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Row: Mobile Touch Joysticks + Stolen Slots & Modular Synthesis */}
      <div className="flex items-end justify-between gap-3">
        {/* Mobile Left Move Stick (with optional Pull-to-Slingshot Dash) */}
        <div
          className="pointer-events-auto md:hidden w-24 h-24 rounded-full border border-slate-600/60 bg-slate-900/60 flex items-center justify-center text-[10px] text-slate-300 touch-none text-center px-1"
          onTouchStart={(e) => {
            const touch = e.changedTouches[0];
            leftPadRef.current = { id: touch.identifier, ox: touch.clientX, oy: touch.clientY, mag: 0 };
          }}
          onTouchMove={(e) => {
            for (const touch of Array.from(e.changedTouches)) {
              if (touch.identifier === leftPadRef.current.id) {
                const dx = Math.max(-1, Math.min(1, (touch.clientX - leftPadRef.current.ox) / 36));
                const dy = Math.max(-1, Math.min(1, (touch.clientY - leftPadRef.current.oy) / 36));
                leftPadRef.current.mag = Math.hypot(dx, dy);
                onTouchMove(dx, dy, true);
              }
            }
          }}
          onTouchEnd={() => {
            if (slingshotTouch && leftPadRef.current.mag > 0.78) {
              onDash();
            }
            leftPadRef.current.id = null;
            leftPadRef.current.mag = 0;
            onTouchMove(0, 0, false);
          }}
        >
          {slingshotTouch ? 'Swim / Pull Dash' : 'Move'}
        </div>

        {/* Center: 3 Big Glowing Power Icons + 2-Button Mastery */}
        <div className="pointer-events-auto mx-auto flex flex-col items-center gap-1.5">
          {showScience && hud.synthesisSummary && (
            <div className="rounded-lg border border-cyan-500/35 bg-[#071320]/90 px-3 py-0.5 text-[11px] font-mono-tabular text-cyan-200">
              Chimera Synthesis: <strong className="text-amber-300">{hud.synthesisSummary.vector}</strong> ×{' '}
              <strong className="text-rose-300">{hud.synthesisSummary.payload}</strong> ×{' '}
              <strong className="text-emerald-300">{hud.synthesisSummary.catalyst}</strong>
            </div>
          )}

          {showScience && hud.activeCombos.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 text-[11px] font-semibold text-amber-300">
              {hud.activeCombos.map((c) => (
                <span key={c.id}>{c.name}</span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2.5 rounded-2xl border border-slate-700/75 bg-[#071320]/92 px-3 py-2">
            {/* 3 Big Glowing Stolen Power Icons */}
            {[0, 1, 2].map((idx) => {
              const slot = hud.slots[idx];
              const trait = slot ? STOLEN_TRAITS[slot.traitId] : null;
              const isActive = idx === hud.activeSlotIdx;
              const ammoPct = slot ? Math.max(0, Math.min(100, (slot.ammo / Math.max(1, slot.maxAmmo)) * 100)) : 0;
              return (
                <div key={idx} className="relative">
                  <button
                    onClick={() => slot && onSelectSlot(idx)}
                    onMouseEnter={() => setHoveredSlot(idx)}
                    onMouseLeave={() => setHoveredSlot(null)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all ${
                      slot
                        ? isActive
                          ? 'border-cyan-300 bg-slate-800/95 ring-1 ring-cyan-400/50'
                          : 'border-cyan-500/35 bg-slate-900/90 hover:border-cyan-300'
                        : 'border-slate-800 bg-slate-950/60 opacity-45'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-full shrink-0 border border-white/30"
                      style={{
                        background: trait
                          ? `radial-gradient(circle at 35% 35%, ${trait.glowColor}, ${trait.color})`
                          : '#1e293b',
                        boxShadow: trait ? `0 0 14px ${trait.glowColor}` : 'none',
                      }}
                    />
                    <div className="w-16 sm:w-20">
                      <div className="text-xs font-bold text-slate-100 truncate">
                        {trait ? trait.name : `Slot ${idx + 1}`}
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded-full bg-slate-950 overflow-hidden">
                        <div
                          className="h-full transition-all duration-150"
                          style={{
                            width: `${ammoPct}%`,
                            backgroundColor: trait ? trait.glowColor : '#475569',
                          }}
                        />
                      </div>
                    </div>
                  </button>
                  {slot && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSlotLock(idx);
                      }}
                      title={slot.locked ? 'Unlock Slot' : 'Lock Slot'}
                      className="absolute -top-2 -right-2 rounded-full border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:text-cyan-300"
                    >
                      {slot.locked ? <Lock className="w-3 h-3 text-amber-300" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  )}

                  {hoveredSlot === idx && trait && (
                    <div className="absolute bottom-full mb-2 left-0 w-56 rounded-xl border border-slate-700 bg-[#071320] p-3 text-xs shadow-xl z-30">
                      <div className="font-bold text-slate-100">{trait.name}</div>
                      {hud.researchMode && (
                        <div className="text-[11px] italic text-cyan-300">{trait.compoundName}</div>
                      )}
                      <p className="mt-1 text-slate-300">{trait.description}</p>
                      <p className="mt-1 text-amber-300">{trait.overchargeDesc}</p>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Core 2-Button Mastery: Jet Dash [Space] + Smart Special [E / Right-Click] */}
            <div className="flex items-center gap-1.5 pl-2 border-l border-slate-800">
              <button
                onClick={onDash}
                title="Jet Dash / Ram (Space)"
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/50 bg-cyan-950/70 px-3 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-900/70 whitespace-nowrap shrink-0"
              >
                <Zap className="w-3.5 h-3.5 text-cyan-300" />
                Dash <span className="hidden sm:inline text-cyan-400/80 font-mono-tabular">[Space]</span>
              </button>
              <button
                onClick={onSmartSpecial}
                title="Smart Chimera Burst / Latch (E or Right-Click)"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  hud.canLatchTarget || hud.isLatched
                    ? 'border-rose-400 bg-rose-950/85 text-rose-100'
                    : hud.chimeraReady
                    ? 'border-amber-400 bg-amber-950/80 text-amber-200 hover:bg-amber-900/80'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-amber-300" />
                {hud.isLatched
                  ? 'Detach'
                  : hud.canLatchTarget
                  ? 'Latch!'
                  : hud.chimeraReady
                  ? 'Chimera Burst'
                  : hud.solarCharge >= 45
                  ? 'Overdrive'
                  : 'Siphon'}{' '}
                <span className="hidden sm:inline text-slate-400 font-mono-tabular">[E]</span>
              </button>

              {/* Granular Science Controls shown in Research Mode */}
              {hud.researchMode && (
                <div className="hidden lg:flex items-center gap-1 pl-1 border-l border-slate-800">
                  {(hud.canLatchTarget || hud.isLatched) && (
                    <button
                      onClick={onToggleLatch}
                      title="Radular Parasite Latch (Q)"
                      className="rounded-lg border border-amber-500/60 bg-amber-950/70 px-2 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-900/70 whitespace-nowrap"
                    >
                      <Crosshair className="w-3.5 h-3.5 inline mr-1" />
                      Q
                    </button>
                  )}
                  <button
                    onClick={onOverdrive}
                    disabled={hud.solarCharge < 45}
                    title="Photosynthetic Overdrive"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-xs font-semibold text-emerald-300 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Sun className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={onSiphon}
                    disabled={hud.siphonCooldown > 0}
                    title="Siphon Beam (F)"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-xs font-semibold text-rose-300 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                  >
                    F {hud.siphonCooldown > 0 ? `${hud.siphonCooldown}s` : ''}
                  </button>
                  <button
                    onClick={onChimera}
                    disabled={!hud.chimeraReady}
                    title="Digest & Synthesize Chimera (R)"
                    className="rounded-lg border border-amber-500/50 bg-amber-950/60 px-2 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-900/60 disabled:opacity-40 whitespace-nowrap"
                  >
                    R
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Right Aim & Fire Stick */}
        <div
          className="pointer-events-auto md:hidden w-24 h-24 rounded-full border border-cyan-500/50 bg-cyan-950/45 flex items-center justify-center text-[10px] text-cyan-200 touch-none"
          onTouchStart={(e) => {
            const touch = e.changedTouches[0];
            rightPadRef.current = { id: touch.identifier, ox: touch.clientX, oy: touch.clientY };
            if (navigator.vibrate) navigator.vibrate(10);
          }}
          onTouchMove={(e) => {
            for (const touch of Array.from(e.changedTouches)) {
              if (touch.identifier === rightPadRef.current.id) {
                const dx = Math.max(-1, Math.min(1, (touch.clientX - rightPadRef.current.ox) / 36));
                const dy = Math.max(-1, Math.min(1, (touch.clientY - rightPadRef.current.oy) / 36));
                onTouchAim(dx, dy, true);
              }
            }
          }}
          onTouchEnd={() => {
            rightPadRef.current.id = null;
            onTouchAim(0, 0, false);
          }}
        >
          Aim / Fire
        </div>
      </div>

      {/* Pause Overlay with Build Inspector, Optical Filters, Time Scale & Photo Mode */}
      {paused && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/92 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#071320] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-xl font-bold text-slate-100">{t.pause}</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={onToggle3D}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-slate-800"
                >
                  <Box className="w-3.5 h-3.5" />
                  {hud.is3DView ? '2D View' : '3D Eye'}
                </button>
                <button
                  onClick={onPhotoModeToggle}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-slate-800"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {t.photoMode}
                </button>
              </div>
            </div>

            {/* Scientific Optical Lens & Time Scale */}
            <div className="space-y-3">
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-1.5">Optical Filter Lens</div>
                <div className="flex flex-wrap gap-1.5">
                  {OPTICAL_FILTER_LABELS.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => onSetOpticalFilter(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        hud.opticalFilter === f.id
                          ? 'bg-cyan-400 text-slate-950'
                          : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-amber-300" />
                  Simulation Time Scale
                </span>
                <div className="flex gap-1.5 font-mono-tabular">
                  {[0.25, 0.5, 1.0].map((s) => (
                    <button
                      key={s}
                      onClick={() => onSetTimeScale(s)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        Math.abs(hud.timeScale - s) < 0.05
                          ? 'bg-amber-400 text-slate-950'
                          : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Build Inspector */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-300">{t.inspector}</div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular text-slate-300">
                <div>Est. Primary DPS: {hud.dpsEstimate}</div>
                <div>Cerata Plumes: {hud.cerataCount}</div>
                <div>Armor Resistance: {hud.armorRating}%</div>
                <div>Current Speed: {hud.speedRating}</div>
                <div>Hydrodynamic Drag: {hud.rov.dragCoeff.toFixed(2)}</div>
                <div>Oxidative ROS: {hud.rov.rosStress}%</div>
              </div>
              {hud.relics.length > 0 && (
                <div className="pt-2 text-xs text-amber-300">Relics: {hud.relics.join(' · ')}</div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={onPauseToggle}
                className="flex-1 rounded-lg bg-cyan-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300"
              >
                {t.continueRun}
              </button>
              <button
                onClick={onOpenSettings}
                className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                {t.settings}
              </button>
              <button
                onClick={onMainMenu}
                className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                {t.mainMenu}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
