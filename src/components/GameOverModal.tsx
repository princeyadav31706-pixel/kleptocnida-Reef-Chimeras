import React, { useEffect, useState } from 'react';
import { Copy, Download, FileImage, Film, FileSpreadsheet, RotateCcw, Save } from 'lucide-react';
import { getQuickTipForKiller } from '../game/i18n';
import { EVOLUTION_UPGRADES, GROWTH_STAGE_NAMES, STOLEN_TRAITS } from '../game/species';
import { encodeSeedHash, generateSpeciesBinomial } from '../game/storage';
import type {
  BodyPartId,
  GrowthStage,
  QuadratVoucher,
  RunStats,
  SavedSlugSeed,
  StartingSpeciesId,
  StolenSlot,
} from '../game/types';
import { SlugPortrait } from './SlugPortrait';

interface GameOverModalProps {
  stats: RunStats;
  seed: number;
  speciesId: StartingSpeciesId;
  colors: string[];
  slots: StolenSlot[];
  evolvedParts?: BodyPartId[];
  growthStage?: GrowthStage;
  highlightFrames: string[];
  quadratVouchers: QuadratVoucher[];
  shannonIndex: number;
  onQuickRestart: () => void;
  onMainMenu: () => void;
  onSaveSeed: (entry: SavedSlugSeed) => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  stats,
  seed,
  speciesId,
  colors,
  slots,
  evolvedParts = [],
  growthStage = 1,
  highlightFrames,
  quadratVouchers,
  shannonIndex,
  onQuickRestart,
  onMainMenu,
  onSaveSeed,
}) => {
  const binomial = generateSpeciesBinomial(
    speciesId,
    slots.map((s) => s.traitId),
    seed
  );
  const [slugName, setSlugName] = useState(`Reef Chimera #${seed % 1000}`);
  const [saved, setSaved] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [clipFrameIdx, setClipFrameIdx] = useState(0);
  const [selectedBand, setSelectedBand] = useState<number>(0);

  useEffect(() => {
    if (highlightFrames.length <= 1) return;
    const id = window.setInterval(() => {
      setClipFrameIdx((prev) => (prev + 1) % highlightFrames.length);
    }, 180);
    return () => window.clearInterval(id);
  }, [highlightFrames.length]);

  const exportMutantCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const g = ctx.createLinearGradient(0, 0, 640, 360);
    g.addColorStop(0, '#072b3b');
    g.addColorStop(1, '#030b16');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 640, 360);

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, 608, 328);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(slugName, 40, 58);

    ctx.fillStyle = '#a5f3fc';
    ctx.font = 'italic 16px serif';
    ctx.fillText(binomial, 40, 82);

    ctx.fillStyle = '#67e8f9';
    ctx.font = '14px monospace';
    ctx.fillText(`Seed #${seed}  ·  Wave ${stats.wave}  ·  Score ${stats.score}`, 40, 108);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px sans-serif';
    ctx.fillText(`Max Depth: ${stats.maxDepthMeters}m  ·  Prey: ${stats.preyEaten}  ·  Reactions: ${stats.chainReactions}`, 40, 146);
    ctx.fillText(`Solar: ${Math.round(stats.solarHealed)} HP  ·  Parries: ${stats.parries}  ·  Latches: ${stats.latches}`, 40, 172);

    colors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(62 + i * 38, 224, 14, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px sans-serif';
    ctx.fillText(
      `Final Traits: ${slots.map((s) => STOLEN_TRAITS[s.traitId].name).join(' · ') || 'None'}`,
      40,
      280
    );
    ctx.fillText('Kleptocnida: Reef Chimera', 40, 320);

    const link = document.createElement('a');
    link.download = `${slugName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_card.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const exportHaeckelPlate = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#f2e8d2';
    ctx.fillRect(0, 0, 720, 960);

    ctx.strokeStyle = '#3b2f21';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(28, 28, 664, 904);
    ctx.lineWidth = 1;
    ctx.strokeRect(36, 36, 648, 888);

    ctx.fillStyle = '#2d2419';
    ctx.font = 'italic 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Kunstformen der Natur — Tafel ${(seed % 99) + 1}`, 360, 74);

    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText(binomial, 360, 114);

    ctx.font = '14px Georgia, serif';
    ctx.fillStyle = '#574634';
    ctx.fillText(`Specimen: ${slugName} · Depth ${stats.maxDepthMeters}m`, 360, 140);

    ctx.save();
    ctx.translate(360, 440);
    const ringCount = 12;
    ctx.strokeStyle = '#3b2f21';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < ringCount; i++) {
      const ang = (i / ringCount) * Math.PI * 2;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(32, -85, 22, -165, 0, -210);
      ctx.bezierCurveTo(-22, -165, -32, -85, 0, -18);
      ctx.fillStyle = colors[i % colors.length] ?? '#22d3ee';
      ctx.globalAlpha = 0.24;
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.ellipse(0, 0, 54, 128, 0, 0, Math.PI * 2);
    ctx.fillStyle = colors[0] ?? '#22d3ee';
    ctx.globalAlpha = 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#2d2419';
    ctx.stroke();

    for (let k = -4; k <= 4; k++) {
      ctx.beginPath();
      ctx.ellipse(-34, k * 20, 22, 7, -0.35, 0, Math.PI * 2);
      ctx.ellipse(34, k * 20, 22, 7, 0.35, 0, Math.PI * 2);
      ctx.strokeStyle = '#3b2f21';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#2d2419';
    ctx.font = 'italic 15px Georgia, serif';
    ctx.fillText('Sequestered Organelles & Nematocyst Morphology:', 64, 745);
    ctx.font = '14px Georgia, serif';
    const traitList = slots.map((s) => `${STOLEN_TRAITS[s.traitId].name} (${STOLEN_TRAITS[s.traitId].compoundName})`);
    (traitList.length > 0 ? traitList : ['Unarmed Pelagic Mantle']).forEach((line, idx) => {
      ctx.fillText(`Fig. ${idx + 1}. ${line}`, 72, 775 + idx * 24);
    });

    ctx.textAlign = 'center';
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = '#6b5742';
    ctx.fillText(`Kleptocnida Naturalist Archive · Seed #${seed} · Wave ${stats.wave}`, 360, 895);

    const link = document.createElement('a');
    link.download = `haeckel_plate_${slugName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const exportHighlightSheet = async () => {
    if (highlightFrames.length === 0) return;
    const cols = Math.min(4, highlightFrames.length);
    const rows = Math.ceil(highlightFrames.length / cols);
    const fw = 240;
    const fh = 135;
    const canvas = document.createElement('canvas');
    canvas.width = cols * fw;
    canvas.height = rows * fh + 42;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#040d18';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`${slugName} · 6-Second Chimera Highlight Sequence (Seed #${seed})`, 14, 26);

    await Promise.all(
      highlightFrames.map(
        (src, idx) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => {
              const x = (idx % cols) * fw;
              const y = 42 + Math.floor(idx / cols) * fh;
              ctx.drawImage(img, x, y, fw, fh);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = src;
          })
      )
    );
    const link = document.createElement('a');
    link.download = `highlight_reel_${seed}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const exportFieldReport = (format: 'json' | 'csv') => {
    const slugFile = `ecological_report_${seed}`;
    let blob: Blob;
    if (format === 'json') {
      const report = {
        specimen: slugName,
        binomial,
        seed,
        speciesId,
        stats,
        traits: slots.map((s) => ({
          id: s.traitId,
          lociTag: STOLEN_TRAITS[s.traitId].lociTag,
          barcode: STOLEN_TRAITS[s.traitId].dnaBarcode,
          scientificName: STOLEN_TRAITS[s.traitId].scientificName,
        })),
        shannonDiversityIndex: shannonIndex,
        quadratVouchers,
      };
      blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    } else {
      const rows = [
        ['Specimen', slugName],
        ['Binomial', binomial],
        ['Seed', String(seed)],
        ['Wave', String(stats.wave)],
        ['MaxDepth_m', String(stats.maxDepthMeters)],
        ['Score', String(stats.score)],
        ['ChainReactions', String(stats.chainReactions)],
        ['TailWhipParries', String(stats.parries)],
        ['RadularLatches', String(stats.latches)],
        ['ShannonIndex_H', String(shannonIndex)],
        ...quadratVouchers.map((q) => [`Voucher_${q.species}`, `${q.count} @ ${q.depthMeters}m`]),
      ];
      const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      blob = new Blob([csv], { type: 'text/csv' });
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `${slugFile}.${format}`;
    link.href = url;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopySeedUrl = () => {
    const hash = encodeSeedHash(
      speciesId,
      seed,
      slots.map((s) => s.traitId)
    );
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(fullUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    }
  };

  const handleSaveToGallery = () => {
    if (saved) return;
    onSaveSeed({
      id: `${Date.now()}`,
      name: slugName.trim() || `Chimera #${seed % 1000}`,
      binomial,
      seed,
      species: speciesId,
      traits: slots.map((s) => s.traitId),
      colors,
      waveReached: stats.wave,
      score: stats.score,
      createdAt: Date.now(),
    });
    setSaved(true);
  };

  const topDamageEntries = Object.entries(stats.damageByTrait)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const solarE = Math.round(stats.solarHealed);
  const carnE = Math.round(stats.carnivoryEnergy);
  const siphE = Math.round(stats.siphonEnergy);
  const totalE = Math.max(1, solarE + carnE + siphE);

  const selectedTrait = slots[selectedBand] ? STOLEN_TRAITS[slots[selectedBand].traitId] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-4">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#071320] p-6 md:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-4">
            <SlugPortrait colors={colors} slots={slots} chloroplastActive={false} size={64} />
            <div>
              <p className="text-xs font-mono-tabular text-rose-300">
                Dissolved by {stats.killerName || 'Abyssal Reef'} · Seed #{seed}
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-100">Biomass Dissolved</h2>
              <p className="text-xs italic text-cyan-300">{binomial}</p>
            </div>
          </div>
          <div className="text-right font-mono-tabular">
            <div className="text-2xl font-bold text-cyan-300">{stats.score.toLocaleString()} pts</div>
            <div className="text-xs text-slate-400">
              Wave {stats.wave} · Level {stats.level} · {stats.maxDepthMeters}m Depth
            </div>
          </div>
        </div>

        {/* Summary metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-tabular">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-xs text-slate-400">Chain Reactions</div>
            <div className="mt-1 text-lg font-bold text-emerald-300">{stats.chainReactions}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-xs text-slate-400">Parries / Latches</div>
            <div className="mt-1 text-lg font-bold text-amber-300">
              {stats.parries} / {stats.latches}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-xs text-slate-400">Prey Devoured</div>
            <div className="mt-1 text-lg font-bold text-cyan-300">{stats.preyEaten}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-xs text-slate-400">Shannon Index H&apos;</div>
            <div className="mt-1 text-lg font-bold text-slate-100">{shannonIndex.toFixed(2)}</div>
          </div>
        </div>

        {/* COI DNA Barcode & Gel Electrophoresis Strip */}
        {slots.length > 0 && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span>Chimera COI / 16S DNA Electrophoresis Gel Strip</span>
              <span className="font-mono-tabular text-cyan-300">Click band to inspect clade</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {slots.map((s, idx) => {
                const tr = STOLEN_TRAITS[s.traitId];
                const topPx = ((tr.emissionNm - 460) / 230) * 32;
                return (
                  <button
                    key={idx}
                    onClick={() => setSelectedBand(idx)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs ${
                      selectedBand === idx
                        ? 'border-cyan-400 bg-slate-800'
                        : 'border-slate-700 bg-slate-950/70 hover:border-slate-500'
                    }`}
                  >
                    <div className="relative w-3 h-10 rounded bg-slate-950 border border-slate-700 shrink-0">
                      <span
                        className="absolute left-0.5 right-0.5 h-1.5 rounded-sm"
                        style={{ top: `${Math.max(2, Math.min(30, topPx))}px`, backgroundColor: tr.glowColor }}
                      />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-100">{tr.name}</div>
                      <div className="text-[10px] font-mono-tabular text-cyan-300">{tr.lociTag}</div>
                    </div>
                  </button>
                );
              })}
            </div>
            {selectedTrait && (
              <div className="text-[11px] font-mono-tabular text-slate-400 border-t border-slate-800 pt-2 flex flex-wrap justify-between gap-2">
                <span>
                  Locus: <strong className="text-slate-200">{selectedTrait.scientificName}</strong> ({selectedTrait.nematocystClass})
                </span>
                <span className="text-emerald-300">5&apos;-{selectedTrait.dnaBarcode}-3&apos;</span>
              </div>
            )}
          </div>
        )}

        {/* 6-Second Highlight Clip Buffer Preview */}
        {highlightFrames.length > 0 && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 flex flex-col sm:flex-row items-center gap-4">
            <img
              src={highlightFrames[clipFrameIdx % highlightFrames.length]}
              alt="Run highlight clip frame"
              className="w-44 h-24 object-cover rounded-lg border border-cyan-500/40 bg-slate-950 shrink-0"
            />
            <div className="flex-1 space-y-1.5">
              <div className="text-xs font-semibold text-cyan-200 flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5" /> Auto-Captured 6-Second Highlight Reel ({highlightFrames.length} frames)
              </div>
              <p className="text-xs text-slate-400">
                Captured automatically from your peak combat moment for sharing alongside your Haeckel Plate.
              </p>
              <button
                onClick={exportHighlightSheet}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/50"
              >
                <Download className="w-3.5 h-3.5" /> Export Highlight Contact Sheet
              </button>
            </div>
          </div>
        )}

        {/* Metabolic Energy Budget */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>Metabolic Energy Budget</span>
            <span className="font-mono-tabular text-slate-400">
              Solar {Math.round((solarE / totalE) * 100)}% · Carnivory {Math.round((carnE / totalE) * 100)}% · Siphon {Math.round((siphE / totalE) * 100)}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden flex">
            <div className="h-full bg-emerald-400" style={{ width: `${(solarE / totalE) * 100}%` }} />
            <div className="h-full bg-cyan-400" style={{ width: `${(carnE / totalE) * 100}%` }} />
            <div className="h-full bg-rose-400" style={{ width: `${(siphE / totalE) * 100}%` }} />
          </div>
        </div>

        {/* Damage by Trait + Evolution Timeline */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <h3 className="text-xs font-semibold text-slate-300 mb-3">Damage Dealt by Trait</h3>
            {topDamageEntries.length === 0 ? (
              <p className="text-xs text-slate-500">No combat damage recorded.</p>
            ) : (
              <div className="space-y-2 text-xs font-mono-tabular">
                {topDamageEntries.map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between">
                    <span className="text-slate-300">
                      {key in STOLEN_TRAITS ? STOLEN_TRAITS[key as keyof typeof STOLEN_TRAITS].name : key}
                    </span>
                    <span className="text-cyan-300">{val}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 max-h-40 overflow-y-auto">
            <h3 className="text-xs font-semibold text-slate-300 mb-3">Evolution Timeline</h3>
            {stats.timeline.length === 0 ? (
              <p className="text-xs text-slate-500">No level-up mutations selected this run.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {stats.timeline.map((t, i) => (
                  <div key={i} className="flex items-center justify-between text-slate-300">
                    <span>{t.event}</span>
                    <span className="font-mono-tabular text-slate-500">Wave {t.wave}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Evolution Genealogy & Revenge Nemesis Summary */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-300">
            <span>
              Evolution Genealogy: Stage {growthStage} ({GROWTH_STAGE_NAMES[growthStage]})
            </span>
            {stats.killerName && stats.killerName !== '3-Min Sprint Complete' && (
              <span className="font-mono-tabular text-rose-300">
                Trophic Vengeance Next Run: {stats.killerName} (+Bonus)
              </span>
            )}
          </div>
          {evolvedParts.length > 0 ? (
            <div className="flex flex-wrap gap-2 text-xs text-cyan-200">
              {evolvedParts.map((pid) => {
                const up = EVOLUTION_UPGRADES.find((u) => u.partId === pid);
                return (
                  <span key={pid} className="rounded border border-cyan-500/35 bg-cyan-950/35 px-2 py-0.5">
                    {up ? up.title : pid.replace(/_/g, ' ')}
                  </span>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Base larval morphology (no grafted body parts).</p>
          )}
        </div>

        {/* Tailored Quick Tip */}
        <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/20 px-4 py-3 text-xs text-cyan-100">
          {getQuickTipForKiller(stats.killerName)}
        </div>

        {/* Name & Save Seed / Export Cards & Reports */}
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={slugName}
              onChange={(e) => setSlugName(e.target.value)}
              maxLength={32}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
              placeholder="Name your nudibranch form..."
            />
            <button
              onClick={handleSaveToGallery}
              disabled={saved}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              {saved ? 'Saved to Gallery' : 'Save Seed'}
            </button>
            <button
              onClick={handleCopySeedUrl}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-slate-700 whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedUrl ? 'Seed URL Copied!' : 'Copy #seed URL'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={exportMutantCard}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              Mutant Card
            </button>
            <button
              onClick={exportHaeckelPlate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/50"
            >
              <FileImage className="w-3.5 h-3.5" />
              Haeckel Plate
            </button>
            <button
              onClick={() => exportFieldReport('json')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export JSON Field Report
            </button>
            <button
              onClick={() => exportFieldReport('csv')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export CSV Summary
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
          <button
            onClick={onMainMenu}
            className="w-full sm:w-auto rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
          >
            Main Menu
          </button>
          <button
            onClick={onQuickRestart}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-400 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Instant Rematch (Space / R)
          </button>
        </div>
      </div>
    </div>
  );
};
