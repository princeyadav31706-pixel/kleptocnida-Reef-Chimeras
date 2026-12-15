import React from 'react';
import { ArrowRight, Dna, Flame, RefreshCw, Shield, Sun, Zap } from 'lucide-react';
import { GROWTH_STAGE_NAMES } from '../game/species';
import type { BodyPartId, DietMorphType, EvolutionUpgradeDef, GrowthStage } from '../game/types';

interface EvolutionModalProps {
  choices: EvolutionUpgradeDef[];
  level: number;
  growthStage?: GrowthStage;
  evolvedParts?: BodyPartId[];
  colors?: string[];
  dietMorph?: DietMorphType;
  title: string;
  subtitle: string;
  onSelect: (upgradeId: string) => void;
  onReroll?: () => void;
  onAutoPickBest?: () => void;
}

const SLOT_LABELS: Record<NonNullable<EvolutionUpgradeDef['bodySlot']>, string> = {
  head: 'Head',
  back: 'Back',
  sides: 'Sides',
  tail: 'Tail',
};

const MiniBodyPreview: React.FC<{
  colors: string[];
  parts: BodyPartId[];
  highlightPart?: BodyPartId;
  stage: GrowthStage;
  dietMorph: DietMorphType;
}> = ({ colors, parts, highlightPart, stage, dietMorph }) => {
  const c0 = colors[0] ?? '#22d3ee';
  const c1 = colors[1] ?? c0;
  const has = (id: BodyPartId) => parts.includes(id);
  const isNew = (id: BodyPartId) => highlightPart === id;
  const bodyRx = stage === 1 ? 15 : stage === 2 ? 19 : stage === 3 ? 22 : stage === 4 ? 25 : 27;
  const bodyRy = stage === 1 ? 8 : stage === 2 ? 10 : stage === 3 ? 12 : stage === 4 ? 14 : 15;

  return (
    <svg viewBox="0 0 96 48" className="w-24 h-12 shrink-0" aria-hidden="true">
      {/* Vampire Cloak */}
      {has('vampire_cloak') && (
        <ellipse
          cx="46"
          cy="24"
          rx="20"
          ry="18"
          fill="rgba(88,28,135,0.55)"
          stroke={isNew('vampire_cloak') ? '#fef08a' : '#fb7185'}
          strokeWidth="1.4"
        />
      )}

      {/* Solar Wings */}
      {has('solar_wings') && (
        <g opacity={isNew('solar_wings') ? 1 : 0.72}>
          <ellipse
            cx="46"
            cy="11"
            rx="12"
            ry="5"
            fill="#4ade80"
            stroke={isNew('solar_wings') ? '#fef08a' : '#86efac'}
            strokeWidth={isNew('solar_wings') ? 1.8 : 1}
          />
          <ellipse
            cx="46"
            cy="37"
            rx="12"
            ry="5"
            fill="#4ade80"
            stroke={isNew('solar_wings') ? '#fef08a' : '#86efac'}
            strokeWidth={isNew('solar_wings') ? 1.8 : 1}
          />
        </g>
      )}

      {/* Sea Feather Plumes */}
      {has('sea_feather_plumes') && (
        <g stroke={isNew('sea_feather_plumes') ? '#fef08a' : '#e0f2fe'} strokeWidth="1.5" strokeLinecap="round">
          <line x1="36" y1="14" x2="31" y2="6" />
          <line x1="48" y1="12" x2="46" y2="4" />
          <line x1="36" y1="34" x2="31" y2="42" />
          <line x1="48" y1="36" x2="46" y2="44" />
        </g>
      )}

      {/* Jet Nozzle */}
      {has('jet_nozzle') && (
        <polygon
          points="24,20 8,24 24,28"
          fill="#fb923c"
          stroke={isNew('jet_nozzle') ? '#fef08a' : '#ea580c'}
          strokeWidth={isNew('jet_nozzle') ? 1.6 : 1}
        />
      )}

      {/* Twin-Whip Tail */}
      {has('twin_whip_tail') && (
        <g stroke={isNew('twin_whip_tail') ? '#fef08a' : '#22d3ee'} strokeWidth="2.2" fill="none" strokeLinecap="round">
          <path d="M26 23 Q15 16 7 14" />
          <path d="M26 25 Q15 32 7 34" />
        </g>
      )}

      {/* Electric Eel Tail */}
      {has('electric_eel_tail') && (
        <g>
          <path d="M24 24 Q14 20 6 24" stroke="#38bdf8" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <circle cx="6" cy="24" r="2.5" fill="#fde047" />
        </g>
      )}

      {/* Siphonophore Lasso */}
      {has('siphon_lasso') && (
        <g stroke={isNew('siphon_lasso') ? '#fef08a' : '#67e8f9'} strokeWidth="1.6" fill="none">
          <path d="M24 26 Q13 35 10 38" />
          <circle cx="9" cy="39" r="3.5" />
        </g>
      )}

      {/* Main mantle */}
      <ellipse
        cx="48"
        cy="24"
        rx={bodyRx}
        ry={bodyRy}
        fill={dietMorph === 'obsidian_abyss' ? '#1e1b4b' : c0}
        stroke={
          has('ribbon_skirt')
            ? isNew('ribbon_skirt')
              ? '#fef08a'
              : '#f43f5e'
            : stage >= 5
            ? '#fde047'
            : '#e0f2fe'
        }
        strokeWidth={has('ribbon_skirt') ? 2.8 : 1.5}
      />
      <ellipse cx="43" cy="24" rx={bodyRx * 0.55} ry={bodyRy * 0.52} fill={c1} opacity="0.65" />

      {/* Puffer Belly Sacs */}
      {has('puffer_belly') && (
        <circle
          cx="47"
          cy="24"
          r="11"
          fill="rgba(250,204,21,0.35)"
          stroke={isNew('puffer_belly') ? '#fef08a' : '#eab308'}
          strokeWidth="1.4"
        />
      )}

      {/* Rhinophores or Hammerhead Scent Horns */}
      {has('hammerhead_rhino') ? (
        <g>
          <line x1="68" y1="12" x2="68" y2="36" stroke={c0} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="68" cy="12" r="2.2" fill="#fde047" />
          <circle cx="68" cy="36" r="2.2" fill="#fde047" />
        </g>
      ) : (
        <path d="M64 19 L72 13 M64 29 L72 35" stroke={c0} strokeWidth="2.2" strokeLinecap="round" />
      )}

      {/* Pelagic Sailfin Crest */}
      {has('pelagic_sailfin') && (
        <path
          d="M34 15 Q48 3 62 17"
          fill="rgba(56,189,248,0.45)"
          stroke={isNew('pelagic_sailfin') ? '#fef08a' : '#bae6fd'}
          strokeWidth="1.5"
        />
      )}

      {/* Urchin Fortress */}
      {has('urchin_fortress') && (
        <g stroke={isNew('urchin_fortress') ? '#fef08a' : '#c084fc'} strokeWidth="1.8" strokeLinecap="round">
          <line x1="40" y1="15" x2="36" y2="7" />
          <line x1="50" y1="14" x2="50" y2="5" />
          <line x1="40" y1="33" x2="36" y2="41" />
          <line x1="50" y1="34" x2="50" y2="43" />
        </g>
      )}

      {/* Nautilus Shell */}
      {has('nautilus_shell') && (
        <g>
          <circle
            cx="47"
            cy="24"
            r="8"
            fill="#fef3c7"
            stroke={isNew('nautilus_shell') ? '#fef08a' : '#d97706'}
            strokeWidth="1.6"
          />
          <circle cx="48" cy="24" r="3.5" fill="none" stroke="#b45309" strokeWidth="1.2" />
        </g>
      )}

      {/* Cone Snail Quiver */}
      {has('cone_quiver') && (
        <g fill="#fb923c" stroke="#431407" strokeWidth="1">
          <circle cx="52" cy="14" r="3.2" />
          <circle cx="52" cy="34" r="3.2" />
        </g>
      )}

      {/* Crystal Dome */}
      {has('crystal_dome') && (
        <circle
          cx="49"
          cy="24"
          r="7"
          fill="rgba(103,232,249,0.55)"
          stroke={isNew('crystal_dome') ? '#fef08a' : '#a5f3fc'}
          strokeWidth="1.8"
        />
      )}

      {/* Harpoon Snout */}
      {has('harpoon_snout') && (
        <polygon
          points="66,20 84,24 66,28"
          fill="#fbbf24"
          stroke={isNew('harpoon_snout') ? '#ffffff' : '#78350f'}
          strokeWidth="1.3"
        />
      )}

      {/* Sawfish Serrated Snout */}
      {has('sawfish_rostrum') && (
        <g>
          <rect x="68" y="21.5" width="22" height="5" fill="#cbd5e1" stroke="#38bdf8" strokeWidth="1" />
          <line x1="73" y1="19" x2="73" y2="29" stroke="#f8fafc" strokeWidth="1.4" />
          <line x1="79" y1="19" x2="79" y2="29" stroke="#f8fafc" strokeWidth="1.4" />
          <line x1="85" y1="19" x2="85" y2="29" stroke="#f8fafc" strokeWidth="1.4" />
        </g>
      )}

      {/* Mantis Clubs */}
      {has('mantis_clubs') && (
        <g fill="#f472b6" stroke={isNew('mantis_clubs') ? '#fef08a' : '#831843'} strokeWidth="1.3">
          <circle cx="69" cy="15" r="4.2" />
          <circle cx="69" cy="33" r="4.2" />
        </g>
      )}

      {/* Vampire Mandibles */}
      {has('vampire_mandibles') && (
        <g stroke={isNew('vampire_mandibles') ? '#fef08a' : '#f43f5e'} strokeWidth="2.2" fill="none" strokeLinecap="round">
          <path d="M68 19 Q77 20 79 23" />
          <path d="M68 29 Q77 28 79 25" />
        </g>
      )}

      {/* Angler Lure */}
      {has('angler_lure') && (
        <g>
          <path d="M64 21 Q74 8 83 14" stroke="#67e8f9" strokeWidth="1.5" fill="none" />
          <circle
            cx="84"
            cy="14"
            r="3.8"
            fill="#22d3ee"
            stroke={isNew('angler_lure') ? '#fef08a' : '#cffafe'}
            strokeWidth="1.2"
          />
        </g>
      )}
    </svg>
  );
};

export const EvolutionModal: React.FC<EvolutionModalProps> = ({
  choices,
  level,
  growthStage = 2,
  evolvedParts = [],
  colors = ['#22d3ee', '#3b82f6'],
  dietMorph = 'balanced',
  title,
  subtitle,
  onSelect,
  onReroll,
  onAutoPickBest,
}) => {
  const iconFor = (cat: EvolutionUpgradeDef['category']) => {
    switch (cat) {
      case 'morphology':
        return <Dna className="w-5 h-5 text-cyan-300" />;
      case 'kleptocnidae':
        return <Flame className="w-5 h-5 text-rose-300" />;
      case 'kleptoplasty':
        return <Sun className="w-5 h-5 text-emerald-300" />;
      case 'mobility':
        return <Zap className="w-5 h-5 text-amber-300" />;
      default:
        return <Shield className="w-5 h-5 text-slate-300" />;
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/92 p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-700/80 bg-[#071320] p-6 md:p-8 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-mono-tabular text-cyan-300">
              Level {level} · Stage {growthStage} ({GROWTH_STAGE_NAMES[growthStage]})
            </p>
            <h2 className="font-display text-2xl font-bold text-slate-100">{title}</h2>
            <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onAutoPickBest && (
              <button
                onClick={onAutoPickBest}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/60 bg-emerald-950/70 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/70 whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5" />
                Auto-Pick &amp; Turn On Auto-Evolve
              </button>
            )}
            {onReroll && (
              <button
                onClick={onReroll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-950/60 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-900/60 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Mutate Reroll (-15% XP)
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {choices.map((c) => {
            const afterParts = c.partId && !evolvedParts.includes(c.partId)
              ? [...evolvedParts, c.partId]
              : evolvedParts;
            const slotLabel = c.bodySlot ? SLOT_LABELS[c.bodySlot] : c.category;

            return (
              <button
                key={c.id}
                onClick={() => onSelect(c.id)}
                className="group flex flex-col justify-between text-left rounded-xl border border-slate-700/80 bg-slate-900/85 p-5 hover:border-cyan-400/75 hover:bg-slate-800/90 transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    {iconFor(c.category)}
                    <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300/90">
                      {slotLabel}
                    </span>
                  </div>

                  {/* Before -> After Visible Body Evolution Silhouette */}
                  {c.partId && (
                    <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-800 bg-[#040d18] px-2 py-1.5">
                      <MiniBodyPreview
                        colors={colors}
                        parts={evolvedParts}
                        stage={growthStage}
                        dietMorph={dietMorph}
                      />
                      <ArrowRight className="w-4 h-4 text-cyan-400 shrink-0" />
                      <MiniBodyPreview
                        colors={colors}
                        parts={afterParts}
                        highlightPart={c.partId}
                        stage={growthStage}
                        dietMorph={dietMorph}
                      />
                    </div>
                  )}

                  <h3 className="mt-3.5 font-display text-lg font-semibold text-slate-100 group-hover:text-cyan-200 transition-colors">
                    {c.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">{c.description}</p>
                </div>
                <div className="mt-5 pt-3 border-t border-slate-800 text-xs font-semibold text-cyan-300">
                  {c.partId ? 'Graft Body Part' : 'Select Mutation'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
