import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy, Dna, HelpCircle, Lock, Microscope, Play, Sparkles, X } from 'lucide-react';
import { BIOMIMICRY_NOTES, MARINE_BIO_TRIVIA } from '../game/i18n';
import {
  BIO_QUIZ_QUESTIONS,
  GENE_BANK_PERKS,
  GLOSSARY_TERMS,
  HYBRID_COMBOS,
  STARTING_SPECIES,
  STOLEN_TRAITS,
  SYNERGY_EVOLUTIONS,
} from '../game/species';
import { ACHIEVEMENT_DEFS, crossBreedSeeds, encodeSeedHash } from '../game/storage';
import type { PersistentSaveData, SavedSlugSeed, StolenTraitId } from '../game/types';

interface CodexModalProps {
  saveData: PersistentSaveData;
  onBuyGenePerk: (perkId: string) => void;
  onReplaySeed: (seedItem: SavedSlugSeed) => void;
  onSaveHybridSeed: (hybrid: SavedSlugSeed) => void;
  onAnswerQuiz: (questionId: string, dnaReward: number) => void;
  onClose: () => void;
}

const ANATOMY_HOTSPOTS = [
  {
    id: 'rhinophores',
    label: 'Rhinophores',
    x: 105,
    y: 78,
    summary: 'Paired chemosensory head horns tuned to dissolved amino-acid plumes and predator wakes.',
  },
  {
    id: 'radula',
    label: 'Buccal Radula',
    x: 56,
    y: 122,
    summary: 'Chitinous ribbon teeth and muscular pharynx that slice or pierce prey tissues without triggering nematocysts.',
  },
  {
    id: 'hepatopancreas',
    label: 'Hepatopancreas',
    x: 188,
    y: 120,
    summary: 'Branched digestive gland routing intact unfired cnidocysts and algal plastids directly into dorsal cerata.',
  },
  {
    id: 'cnidosac',
    label: 'Cnidosac Tips',
    x: 245,
    y: 52,
    summary: 'Muscular terminal sacs inside each ceras storing armed nematocysts ready for predator deterrence.',
  },
  {
    id: 'kleptoplast',
    label: 'Kleptoplast Veins',
    x: 285,
    y: 112,
    summary: 'Translucent solar capillaries keeping stolen chloroplasts photosynthetically active inside animal cells.',
  },
  {
    id: 'branchial',
    label: 'Branchial Plume',
    x: 345,
    y: 84,
    summary: 'Posterior respiratory gill crown performing cutaneous gas exchange and hydrothermal redox buffering.',
  },
] as const;

function wavelengthToCss(nm: number): string {
  if (nm < 490) return '#38bdf8';
  if (nm < 535) return '#2dd4bf';
  if (nm < 575) return '#4ade80';
  if (nm < 610) return '#facc15';
  if (nm < 645) return '#fb923c';
  return '#ef4444';
}

export const CodexModal: React.FC<CodexModalProps> = ({
  saveData,
  onBuyGenePerk,
  onReplaySeed,
  onSaveHybridSeed,
  onAnswerQuiz,
  onClose,
}) => {
  const [tab, setTab] = useState<'codex' | 'microbench' | 'tree' | 'anatomy' | 'quiz' | 'genes' | 'gallery'>('codex');
  const [selectedOrgan, setSelectedOrgan] = useState<string>('cnidosac');
  const [selectedGlossary, setSelectedGlossary] = useState<string>('Kleptocnidae');
  const [quizFeedback, setQuizFeedback] = useState<Record<string, { picked: number; correct: boolean }>>({});

  // 1000x Oil-Immersion Micro-Bench state
  const [benchTraitId, setBenchTraitId] = useState<StolenTraitId>('box_jelly');
  const [salinity, setSalinity] = useState(35.0);
  const [ph, setPh] = useState(8.1);
  const [osmoticMpa, setOsmoticMpa] = useState(1.1);
  const [wavelengthNm, setWavelengthNm] = useState(660);
  const [dischargeProgress, setDischargeProgress] = useState(0);
  const [firingActive, setFiringActive] = useState(false);
  const benchCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // DNA Gel Sequencer selection
  const [selectedGelTrait, setSelectedGelTrait] = useState<StolenTraitId>(
    saveData.discoveredTraits[0] ?? 'manowar'
  );

  // F1 Hybrid Cross-Breeding state
  const [parentAId, setParentAId] = useState<string>(saveData.reefGallery[0]?.id ?? '');
  const [parentBId, setParentBId] = useState<string>(saveData.reefGallery[1]?.id ?? saveData.reefGallery[0]?.id ?? '');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const allTraits = Object.values(STOLEN_TRAITS);
  const unlockedCount = saveData.discoveredTraits.length;
  const completionPct = Math.round((unlockedCount / allTraits.length) * 100);
  const trivia = MARINE_BIO_TRIVIA[Math.floor(Date.now() / 60000) % MARINE_BIO_TRIVIA.length];
  const organDetail = ANATOMY_HOTSPOTS.find((o) => o.id === selectedOrgan) ?? ANATOMY_HOTSPOTS[0];
  const benchTrait = STOLEN_TRAITS[benchTraitId];

  // Auto-trigger nematocyst discharge if osmotic shock > 1.85 MPa
  useEffect(() => {
    if (benchTrait.category !== 'algae' && osmoticMpa >= 1.85 && !firingActive && dischargeProgress === 0) {
      setFiringActive(true);
    }
  }, [benchTrait.category, dischargeProgress, firingActive, osmoticMpa]);

  // 1000x DIC Microscopy Canvas loop
  useEffect(() => {
    if (tab !== 'microbench') return;
    let raf = 0;
    let t = 0;
    const bubbles: Array<{ x: number; y: number; r: number; v: number }> = Array.from({ length: 18 }, (_, i) => ({
      x: 90 + ((i * 37) % 240),
      y: 80 + ((i * 53) % 120),
      r: 2 + (i % 4),
      v: 18 + (i % 5) * 6,
    }));

    const renderBench = () => {
      t += 0.016;
      const canvas = benchCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#09111a';
          ctx.fillRect(0, 0, w, h);

          // Circular DIC microscope vignette & illumination wavelength tint
          const illumCol = wavelengthToCss(wavelengthNm);
          ctx.save();
          ctx.beginPath();
          ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.46, 0, Math.PI * 2);
          ctx.clip();

          const bg = ctx.createRadialGradient(w * 0.48, h * 0.46, 20, w * 0.5, h * 0.5, w * 0.48);
          bg.addColorStop(0, '#1e293b');
          bg.addColorStop(0.75, '#0f172a');
          bg.addColorStop(1, '#020617');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // DIC optical shadow relief tint
          ctx.globalAlpha = 0.14;
          ctx.fillStyle = illumCol;
          ctx.fillRect(0, 0, w, h);
          ctx.globalAlpha = 1;

          // Subtle etched 10µm reticle scale bar
          ctx.strokeStyle = 'rgba(148,163,184,0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(w * 0.16, h * 0.85);
          ctx.lineTo(w * 0.34, h * 0.85);
          ctx.stroke();
          ctx.fillStyle = 'rgba(226,232,240,0.7)';
          ctx.font = '10px monospace';
          ctx.fillText('10 µm · 1000x DIC Oil', w * 0.16, h * 0.85 - 5);

          if (benchTrait.category === 'algae') {
            // Chloroplast photosynthetic rate depends on pigment vs wavelength & pH
            const optimalNm = benchTrait.id === 'red_rhodophyta' ? 545 : 655;
            const match = Math.max(0.12, 1 - Math.abs(wavelengthNm - optimalNm) / 145);
            const phFactor = Math.max(0.35, 1 - Math.abs(ph - 8.1) * 0.55);
            const o2Rate = match * phFactor;

            // Chloroplast cell membrane & stacked thylakoid grana
            ctx.save();
            ctx.translate(w * 0.5, h * 0.52);
            ctx.fillStyle = 'rgba(20, 83, 45, 0.45)';
            ctx.strokeStyle = benchTrait.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(0, 0, 108, 62, 0.08, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            for (let g = -3; g <= 3; g++) {
              ctx.fillStyle = benchTrait.color;
              ctx.globalAlpha = 0.35 + o2Rate * 0.55;
              for (let s = -1; s <= 1; s++) {
                ctx.beginPath();
                ctx.ellipse(g * 26, s * 14 + Math.sin(t * 2 + g) * 2, 11, 5, 0, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            ctx.restore();

            // Oxygen micro-bubbles streaming off plastid
            for (const b of bubbles) {
              b.y -= b.v * o2Rate * 0.035;
              if (b.y < 36) {
                b.y = h - 42;
                b.x = w * 0.3 + ((b.x + 41) % (w * 0.4));
              }
              ctx.globalAlpha = 0.25 + o2Rate * 0.7;
              ctx.strokeStyle = '#99f6e4';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.arc(b.x + Math.sin(t * 4 + b.y * 0.05) * 3, b.y, b.r * (0.6 + o2Rate * 0.6), 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#a7f3d0';
            ctx.font = 'bold 12px monospace';
            ctx.fillText(`O2 Flux: ${(o2Rate * 14.2).toFixed(1)} µmol/m²/s`, w * 0.56, 46);
          } else {
            // Nematocyst / Radular Harpoon capsule under osmotic pressure
            const ext = firingActive ? Math.min(1, dischargeProgress) : 0;
            const cx = w * 0.34;
            const cy = h * 0.52;

            // Capsule wall swelling with osmotic pressure
            const swell = 1 + (osmoticMpa - 1) * 0.06 + (salinity - 35) * 0.003;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.strokeStyle = benchTrait.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 46 * swell, 28 * swell, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Coiled internal tubule (uncoils upon discharge)
            ctx.strokeStyle = benchTrait.glowColor;
            ctx.lineWidth = 2;
            const coils = Math.max(1, Math.round(7 * (1 - ext * 0.85)));
            ctx.beginPath();
            for (let c = 0; c <= coils * 12; c++) {
              const a = (c / 12) * Math.PI * 2;
              const rx = cx + Math.cos(a) * 26 * (1 - ext * 0.4);
              const ry = cy + Math.sin(a) * 14 * (1 - ext * 0.4);
              if (c === 0) ctx.moveTo(rx, ry);
              else ctx.lineTo(rx, ry);
            }
            ctx.stroke();

            // Cnidocil sensory trigger hair
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(cx + 38, cy - 16);
            ctx.quadraticCurveTo(cx + 52, cy - 34 + Math.sin(t * 7) * 2, cx + 62, cy - 42);
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.font = '10px monospace';
            ctx.fillText('Cnidocil Hair (Click to Trigger)', cx - 24, cy - 48);

            // Everted venomous harpoon shaft + 5,000,000 g acceleration flare!
            if (ext > 0.02) {
              const reach = ext * 210;
              ctx.strokeStyle = benchTrait.glowColor;
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(cx + 42, cy);
              ctx.lineTo(cx + 42 + reach, cy + Math.sin(ext * 24) * 4);
              ctx.stroke();

              // Barbed stylets
              ctx.fillStyle = '#fb7185';
              for (let b = 0; b < 3; b++) {
                const bx = cx + 52 + reach * (0.3 + b * 0.25);
                ctx.beginPath();
                ctx.moveTo(bx, cy - 6);
                ctx.lineTo(bx + 10, cy);
                ctx.lineTo(bx, cy + 6);
                ctx.fill();
              }

              ctx.fillStyle = '#f9a8d4';
              ctx.font = 'bold 12px monospace';
              ctx.fillText(`Accel: ${(5.4 * (0.7 + osmoticMpa * 0.3)).toFixed(1)}M g (<700ns)`, w * 0.48, 46);
            }
          }
          ctx.restore();

          // Microscope brass rim
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.46, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      if (firingActive && dischargeProgress < 1) {
        setDischargeProgress((prev) => Math.min(1, prev + 0.028));
      }
      raf = requestAnimationFrame(renderBench);
    };
    raf = requestAnimationFrame(renderBench);
    return () => cancelAnimationFrame(raf);
  }, [benchTrait, dischargeProgress, firingActive, osmoticMpa, ph, salinity, tab, wavelengthNm]);

  const handleQuizChoice = (qId: string, idx: number, answerIdx: number) => {
    const correct = idx === answerIdx;
    setQuizFeedback((prev) => ({ ...prev, [qId]: { picked: idx, correct } }));
    if (correct && !saveData.answeredQuizIds.includes(qId)) {
      onAnswerQuiz(qId, 25);
    }
  };

  const handleSpliceHybrid = () => {
    const a = saveData.reefGallery.find((s) => s.id === parentAId);
    const b = saveData.reefGallery.find((s) => s.id === parentBId);
    if (!a || !b) return;
    const child = crossBreedSeeds(a, b);
    onSaveHybridSeed(child);
    setCopiedId(child.id);
  };

  const handleCopySeedUrl = (seedItem: SavedSlugSeed) => {
    const hash = encodeSeedHash(seedItem.species, seedItem.seed, seedItem.traits);
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(fullUrl);
      setCopiedId(seedItem.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const gelSpec = STOLEN_TRAITS[selectedGelTrait];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-700/80 bg-[#071320] overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-xl font-bold text-slate-100">Marine Codex & Gene Bank</h2>
            <span className="text-xs font-mono-tabular text-cyan-300">
              {saveData.dnaCurrency} DNA · {completionPct}% Discovered
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close codex"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="flex items-center gap-1 border-b border-slate-800 bg-slate-900/60 px-6 py-2 overflow-x-auto">
          {(
            [
              ['codex', 'Species Codex'],
              ['microbench', '1000x Micro-Bench'],
              ['tree', 'Hybrid Tree'],
              ['anatomy', 'Anatomy & DNA Gel'],
              ['quiz', 'Bio Quiz (+DNA)'],
              ['genes', 'Gene Bank'],
              ['gallery', 'Reef Gallery & F1'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {tab === 'codex' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {allTraits.map((t) => {
                const known = saveData.discoveredTraits.includes(t.id as StolenTraitId);
                return (
                  <div
                    key={t.id}
                    className={`rounded-xl border p-4 ${
                      known ? 'border-slate-700/80 bg-slate-900/60' : 'border-slate-800/70 bg-slate-950/50 opacity-65'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-slate-100">
                        {known ? t.name : 'Undiscovered Species'}
                      </h3>
                      <span className="text-xs text-slate-400 capitalize">
                        {t.category} · {t.rarity}
                      </span>
                    </div>
                    {known ? (
                      <>
                        <p className="text-xs italic text-cyan-300/90 mt-0.5">
                          {t.scientificName} ({t.taxonomist})
                        </p>
                        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono-tabular text-slate-400 border-y border-slate-800/80 py-1.5">
                          <span>Class: {t.nematocystClass}</span>
                          <span>Peak: {t.emissionNm}nm</span>
                          <span>Vector: {t.vectorRole}</span>
                          <span>Payload: {t.payloadRole}</span>
                          <span className="col-span-2 text-slate-300">Compound: {t.compoundName}</span>
                          <span className="col-span-2">Potency: {t.ld50Index}</span>
                        </div>
                        <p className="mt-2 text-xs text-slate-300 leading-relaxed">{t.description}</p>
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-amber-300/90 truncate">{t.overchargeDesc}</span>
                          <button
                            onClick={() => {
                              setBenchTraitId(t.id as StolenTraitId);
                              setFiringActive(false);
                              setDischargeProgress(0);
                              setTab('microbench');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-950/50 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-900/60 shrink-0"
                          >
                            <Microscope className="w-3 h-3" /> Inspect 1000x
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" /> Explore {t.biomeAffinity.join(' / ')} biomes to encounter.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'microbench' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-100">
                    1000x Oil-Immersion DIC Micro-Bench
                  </h3>
                  <p className="text-xs text-slate-400">
                    Manipulate salinity, pH, osmotic shock, or wavelength (nm) on stolen organelles in real time.
                  </p>
                </div>
                <select
                  value={benchTraitId}
                  onChange={(e) => {
                    setBenchTraitId(e.target.value as StolenTraitId);
                    setFiringActive(false);
                    setDischargeProgress(0);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100"
                >
                  {allTraits.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.category})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
                <div className="flex flex-col items-center">
                  <canvas
                    ref={benchCanvasRef}
                    width={420}
                    height={300}
                    onClick={() => {
                      if (benchTrait.category !== 'algae') {
                        setDischargeProgress(0);
                        setFiringActive(true);
                      }
                    }}
                    className="w-full max-w-[420px] rounded-xl border border-slate-700 cursor-pointer"
                  />
                  {benchTrait.category !== 'algae' && (
                    <div className="mt-2 flex gap-2">
                      <button
                        onClick={() => {
                          setDischargeProgress(0);
                          setFiringActive(true);
                        }}
                        className="rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-300"
                      >
                        Trigger Cnidocil (Slow-Mo 700ns)
                      </button>
                      <button
                        onClick={() => {
                          setFiringActive(false);
                          setDischargeProgress(0);
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                      >
                        Reset Capsule
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <div>
                    <div className="font-display font-semibold text-slate-100">{benchTrait.name}</div>
                    <div className="text-xs italic text-cyan-300">{benchTrait.scientificName} · {benchTrait.nematocystClass}</div>
                  </div>

                  <label className="block text-xs text-slate-300 space-y-1">
                    <span className="flex justify-between font-mono-tabular">
                      <span>Salinity (PSU)</span>
                      <span className="text-cyan-300">{salinity.toFixed(1)} PSU</span>
                    </span>
                    <input
                      type="range"
                      min={20}
                      max={55}
                      step={0.5}
                      value={salinity}
                      onChange={(e) => setSalinity(parseFloat(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </label>

                  <label className="block text-xs text-slate-300 space-y-1">
                    <span className="flex justify-between font-mono-tabular">
                      <span>Ocean pH (Aragonite Balance)</span>
                      <span className={ph < 7.8 ? 'text-rose-300' : 'text-emerald-300'}>{ph.toFixed(2)} pH</span>
                    </span>
                    <input
                      type="range"
                      min={7.4}
                      max={8.4}
                      step={0.05}
                      value={ph}
                      onChange={(e) => setPh(parseFloat(e.target.value))}
                      className="w-full accent-emerald-400"
                    />
                  </label>

                  <label className="block text-xs text-slate-300 space-y-1">
                    <span className="flex justify-between font-mono-tabular">
                      <span>Osmotic Capsule Pressure (MPa)</span>
                      <span className={osmoticMpa >= 1.85 ? 'text-amber-300' : 'text-slate-200'}>{osmoticMpa.toFixed(2)} MPa</span>
                    </span>
                    <input
                      type="range"
                      min={0.5}
                      max={2.6}
                      step={0.05}
                      value={osmoticMpa}
                      onChange={(e) => setOsmoticMpa(parseFloat(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                  </label>

                  <label className="block text-xs text-slate-300 space-y-1">
                    <span className="flex justify-between font-mono-tabular">
                      <span>Illumination Wavelength (nm)</span>
                      <span style={{ color: wavelengthToCss(wavelengthNm) }}>{wavelengthNm}nm</span>
                    </span>
                    <input
                      type="range"
                      min={460}
                      max={685}
                      step={5}
                      value={wavelengthNm}
                      onChange={(e) => setWavelengthNm(parseInt(e.target.value, 10))}
                      className="w-full accent-cyan-400"
                    />
                  </label>

                  <p className="text-[11px] text-slate-400 leading-relaxed border-t border-slate-800 pt-2">
                    {benchTrait.category === 'algae'
                      ? 'Green Caulerpa peaks near 660nm red photons; Red Rhodophyta phycoerythrin sustains O2 bubbling even in 510–578nm twilight.'
                      : 'Poly-gamma-glutamate swells with osmotic shock: exceeding 1.85 MPa triggers explosive nematocyst eversion.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'tree' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-100 mb-3">
                  Hybrid Biological Combos (Equip Any 2 Simultaneously)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {HYBRID_COMBOS.map((c) => {
                    const a = STOLEN_TRAITS[c.traits[0]];
                    const b = STOLEN_TRAITS[c.traits[1]];
                    const found = saveData.discoveredCombos.includes(c.id);
                    return (
                      <div key={c.id} className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-semibold text-slate-100">{c.name}</span>
                          <span className="text-xs font-mono-tabular text-cyan-300">
                            {found ? 'Discovered' : 'Recipe'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          {a.name} + {b.name}
                        </p>
                        <p className="mt-2 text-xs text-slate-300">{c.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="font-display text-base font-semibold text-slate-100 mb-3">
                  Weapon Synergy Evolutions (Eat Multiple in One Run)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {SYNERGY_EVOLUTIONS.map((s) => (
                    <div key={s.id} className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4">
                      <div className="flex items-center gap-2 text-amber-300 font-display font-semibold text-sm">
                        <Sparkles className="w-4 h-4" />
                        <span>{s.name}</span>
                      </div>
                      <p className="mt-2 text-xs text-slate-400">
                        Requires:{' '}
                        {Object.entries(s.requirements)
                          .map(([k, count]) => `${count}x ${STOLEN_TRAITS[k as StolenTraitId].name}`)
                          .join(' + ')}
                      </p>
                      <p className="mt-2 text-xs text-slate-300">{s.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'anatomy' && (
            <div className="space-y-6">
              {/* Interactive DNA Barcode & Gel Electrophoresis Sequencer */}
              <div className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-slate-100">
                    COI / 16S rRNA Horizontal Gene & Gel Electrophoresis Sequencer
                  </h3>
                  <span className="text-xs font-mono-tabular text-cyan-300">
                    Click DNA bands to inspect stolen loci
                  </span>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#040d18] p-3 space-y-2">
                  <div className="flex items-end gap-2 overflow-x-auto pb-1">
                    {saveData.discoveredTraits.map((tid) => {
                      const tr = STOLEN_TRAITS[tid];
                      const active = tid === selectedGelTrait;
                      const bandTop = ((tr.emissionNm - 450) / 240) * 44;
                      return (
                        <button
                          key={tid}
                          onClick={() => setSelectedGelTrait(tid)}
                          className={`flex flex-col items-center rounded border px-2 py-1.5 transition-colors shrink-0 ${
                            active ? 'border-cyan-400 bg-slate-800/90' : 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                          }`}
                        >
                          <div className="relative w-12 h-16 rounded bg-slate-950 border border-slate-800/80">
                            <span
                              className="absolute left-1.5 right-1.5 h-1.5 rounded-sm"
                              style={{ top: `${Math.max(4, Math.min(52, bandTop))}px`, backgroundColor: tr.glowColor }}
                            />
                            <span
                              className="absolute left-2.5 right-2.5 h-1 rounded-sm opacity-60"
                              style={{ top: `${Math.max(8, Math.min(56, bandTop + 10))}px`, backgroundColor: tr.color }}
                            />
                          </div>
                          <span className="mt-1 text-[10px] font-mono-tabular text-slate-300">{tr.lociTag}</span>
                        </button>
                      );
                    })}
                  </div>

                  {gelSpec && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2 text-xs">
                      <div>
                        <span className="font-semibold text-slate-100">{gelSpec.name}</span>{' '}
                        <span className="italic text-cyan-300">({gelSpec.scientificName})</span>
                        <span className="text-slate-400"> · {gelSpec.nematocystClass}</span>
                      </div>
                      <code className="rounded bg-slate-950 px-2 py-0.5 text-[11px] font-mono-tabular text-emerald-300">
                        5&apos;-{gelSpec.dnaBarcode}-3&apos;
                      </code>
                    </div>
                  )}
                </div>
              </div>

              {/* Interactive Anatomical Cutaway */}
              <div className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-slate-100">
                    Nudibranch Anatomical Cutaway (Click Organ Hotspots)
                  </h3>
                  <span className="text-xs font-mono-tabular text-cyan-300">Opisthobranchia Histology</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                  <div className="md:col-span-2 rounded-lg border border-slate-800 bg-[#040d18] p-3">
                    <svg viewBox="0 0 420 185" className="w-full h-auto">
                      <path
                        d="M 48 122 C 62 90, 125 82, 225 86 C 300 88, 358 104, 388 124 C 350 144, 240 148, 120 146 C 72 145, 52 135, 48 122 Z"
                        fill="rgba(34,211,238,0.16)"
                        stroke="#38bdf8"
                        strokeWidth="2"
                      />
                      <path
                        d="M 88 122 Q 190 116 320 120"
                        fill="none"
                        stroke="#22c55e"
                        strokeWidth="3"
                        strokeDasharray="5 3"
                      />
                      {[165, 200, 238, 275, 312].map((cx, i) => (
                        <g key={cx}>
                          <path
                            d={`M ${cx} 92 Q ${cx + 8} ${60 - (i % 2) * 8} ${cx + 14} ${48 + (i % 2) * 6}`}
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="6"
                            strokeLinecap="round"
                            opacity="0.7"
                          />
                          <circle cx={cx + 14} cy={48 + (i % 2) * 6} r="4.5" fill="#fb7185" />
                        </g>
                      ))}
                      <path d="M 96 96 L 106 72" stroke="#facc15" strokeWidth="4" strokeLinecap="round" />
                      <path d="M 110 95 L 121 75" stroke="#facc15" strokeWidth="4" strokeLinecap="round" />
                      <path d="M 336 104 L 348 80 M 338 106 L 360 88 M 334 106 L 336 78" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" />

                      {ANATOMY_HOTSPOTS.map((spot) => {
                        const active = spot.id === selectedOrgan;
                        return (
                          <g
                            key={spot.id}
                            className="cursor-pointer"
                            onClick={() => setSelectedOrgan(spot.id)}
                          >
                            <circle
                              cx={spot.x}
                              cy={spot.y}
                              r={active ? 10 : 7}
                              fill={active ? '#22d3ee' : '#0f172a'}
                              stroke="#22d3ee"
                              strokeWidth="2"
                            />
                            <text
                              x={spot.x}
                              y={spot.y - 13}
                              textAnchor="middle"
                              fill="#e2e8f0"
                              fontSize="9.5"
                              fontWeight={active ? 'bold' : 'normal'}
                            >
                              {spot.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                    <div className="text-xs font-mono-tabular text-cyan-300">Selected Structure</div>
                    <div className="font-display text-lg font-bold text-slate-100">{organDetail.label}</div>
                    <p className="text-xs text-slate-300 leading-relaxed">{organDetail.summary}</p>
                  </div>
                </div>
              </div>

              {/* Phylogenetic Cladogram */}
              <div className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4 space-y-3">
                <h3 className="font-display text-base font-semibold text-slate-100">
                  Phylogenetic Cladogram (Heterobranchia Lineages)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(['Sacoglossa', 'Aeolidida', 'Doridina'] as const).map((clade) => {
                    const members = STARTING_SPECIES.filter((s) => s.clade === clade);
                    return (
                      <div key={clade} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2">
                        <div className="text-xs font-bold text-cyan-300">Clade {clade}</div>
                        <p className="text-[11px] text-slate-400">
                          {clade === 'Sacoglossa' && 'Sap-sucking sea slugs retaining functional chloroplasts (Kleptoplasty).'}
                          {clade === 'Aeolidida' && 'Cerata-bearing predators sequestering cnidarian nematocysts (Kleptocnidae).'}
                          {clade === 'Doridina' && 'Mantle-skirt swimmers using chemical defenses & branchial plumes.'}
                        </p>
                        {members.map((m) => (
                          <div key={m.id} className="border-t border-slate-800 pt-1.5 text-xs">
                            <div className="font-semibold text-slate-100">{m.name}</div>
                            <div className="italic text-[11px] text-slate-400">
                              {m.scientificName} ({m.taxonomist})
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Biomimicry & Scientific Glossary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4 space-y-2.5">
                  <h3 className="font-display text-sm font-semibold text-slate-100">Biomimicry Applications</h3>
                  {BIOMIMICRY_NOTES.map((note) => (
                    <div key={note.concept} className="border-t border-slate-800 pt-2">
                      <div className="text-xs font-semibold text-amber-300">{note.concept}</div>
                      <p className="text-xs text-slate-300 mt-0.5">{note.application}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4 space-y-2.5">
                  <h3 className="font-display text-sm font-semibold text-slate-100">Glossary Reference</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.keys(GLOSSARY_TERMS).map((term) => (
                      <button
                        key={term}
                        onClick={() => setSelectedGlossary(term)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          selectedGlossary === term
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed pt-1">
                    <span className="font-semibold text-cyan-300">{selectedGlossary}:</span>{' '}
                    {GLOSSARY_TERMS[selectedGlossary]}
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'quiz' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-slate-100">
                  Marine Biology Research Quiz
                </h3>
                <span className="text-xs font-mono-tabular text-cyan-300">
                  {saveData.answeredQuizIds.length}/{BIO_QUIZ_QUESTIONS.length} Completed (+25 DNA each)
                </span>
              </div>
              <div className="space-y-4">
                {BIO_QUIZ_QUESTIONS.map((q) => {
                  const alreadyAwarded = saveData.answeredQuizIds.includes(q.id);
                  const fb = quizFeedback[q.id];
                  return (
                    <div key={q.id} className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold text-slate-100 flex items-start gap-2">
                          <HelpCircle className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                          <span>{q.question}</span>
                        </div>
                        {alreadyAwarded && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono-tabular text-emerald-300 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            +25 DNA
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, idx) => {
                          const isPicked = fb?.picked === idx;
                          const isRight = idx === q.answerIdx;
                          return (
                            <button
                              key={idx}
                              onClick={() => handleQuizChoice(q.id, idx, q.answerIdx)}
                              className={`text-left rounded-lg border px-3 py-2 text-xs transition-colors ${
                                isPicked && isRight
                                  ? 'border-emerald-400 bg-emerald-950/50 text-emerald-200'
                                  : isPicked && !isRight
                                  ? 'border-rose-400 bg-rose-950/40 text-rose-200'
                                  : alreadyAwarded && isRight
                                  ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                                  : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-cyan-400'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      {(fb?.correct || alreadyAwarded) && (
                        <p className="text-xs text-cyan-200/90 border-t border-slate-800 pt-2">{q.explanation}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'genes' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {GENE_BANK_PERKS.map((perk) => {
                  const lvl = saveData.geneLevels[perk.id] ?? 0;
                  const maxed = lvl >= perk.maxLevel;
                  const cost = perk.cost * (lvl + 1);
                  const canAfford = saveData.dnaCurrency >= cost;
                  return (
                    <div key={perk.id} className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="font-display font-semibold text-slate-100 flex items-center gap-2">
                            <Dna className="w-4 h-4 text-cyan-300" />
                            {perk.name}
                          </h3>
                          <span className="text-xs font-mono-tabular text-slate-400">
                            Rank {lvl}/{perk.maxLevel}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-slate-300">{perk.description}</p>
                      </div>
                      <button
                        disabled={maxed || !canAfford}
                        onClick={() => onBuyGenePerk(perk.id)}
                        className="mt-4 w-full rounded-lg bg-cyan-500 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 transition-colors"
                      >
                        {maxed ? 'Maxed' : `Synthesize (${cost} DNA)`}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-200 mb-3">Milestones</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Object.entries(ACHIEVEMENT_DEFS).map(([id, def]) => {
                    const done = saveData.achievements.includes(id);
                    return (
                      <div
                        key={id}
                        className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                          done ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-100' : 'border-slate-800 bg-slate-900/40 text-slate-400'
                        }`}
                      >
                        <div className="font-semibold">{def.title}</div>
                        <div className="mt-0.5 opacity-80">{def.desc}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'gallery' && (
            <div className="space-y-6">
              {/* F1 Hybrid Cross-Breeding Lab */}
              {saveData.reefGallery.length >= 2 && (
                <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/20 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-cyan-200">
                      F1 Hybrid Cross-Breeding Lab
                    </h3>
                    <span className="text-xs text-slate-400">Splice 2 runs into a shareable hybrid genome</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select
                      value={parentAId}
                      onChange={(e) => setParentAId(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                    >
                      {saveData.reefGallery.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} (#{s.seed})
                        </option>
                      ))}
                    </select>
                    <select
                      value={parentBId}
                      onChange={(e) => setParentBId(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                    >
                      {saveData.reefGallery.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} (#{s.seed})
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={handleSpliceHybrid}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300"
                    >
                      <Dna className="w-3.5 h-3.5" />
                      Splice F1 Offspring
                    </button>
                  </div>
                </div>
              )}

              <div>
                <h3 className="font-display text-base font-semibold text-slate-100 mb-3">Saved Reef Gallery Seeds</h3>
                {saveData.reefGallery.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No saved nudibranch seeds yet. Save your mutant form at the end of a run to cross-breed or share #seed URLs!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {saveData.reefGallery.map((item) => (
                      <div key={item.id} className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-display font-semibold text-slate-100 truncate">{item.name}</div>
                          {item.binomial && <div className="text-xs italic text-cyan-300 truncate">{item.binomial}</div>}
                          <div className="text-xs font-mono-tabular text-slate-400 mt-0.5">
                            Seed #{item.seed} · Wave {item.waveReached} · {item.score} pts
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => handleCopySeedUrl(item)}
                            title="Copy Shareable #seed URL"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                          >
                            <Copy className="w-3 h-3" />
                            {copiedId === item.id ? 'Copied' : 'URL'}
                          </button>
                          <button
                            onClick={() => onReplaySeed(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                          >
                            <Play className="w-3.5 h-3.5" />
                            Replay
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-800 pt-4">
                <h3 className="font-display text-base font-semibold text-slate-100 mb-3">Daily Reef Challenge Leaderboard</h3>
                {saveData.dailyLeaderboard.length === 0 ? (
                  <p className="text-xs text-slate-400">Complete a Daily Tide run to record your local score.</p>
                ) : (
                  <div className="space-y-1.5">
                    {saveData.dailyLeaderboard.map((entry, idx) => (
                      <div key={`${entry.date}-${idx}`} className="flex items-center justify-between rounded-lg bg-slate-900/60 px-3.5 py-2 text-xs font-mono-tabular">
                        <span className="text-slate-300">
                          #{idx + 1} · {entry.date} · {entry.species}
                        </span>
                        <span className="text-cyan-300">
                          Wave {entry.wave} · {entry.score} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Scientific Trivia Footer */}
        <div className="border-t border-slate-800 bg-slate-950/70 px-6 py-3 text-xs text-slate-400">
          <span className="text-cyan-300 font-semibold">Marine Biology Note:</span> {trivia.fact}{' '}
          <span className="opacity-75">({trivia.citation})</span>
        </div>
      </div>
    </div>
  );
};
