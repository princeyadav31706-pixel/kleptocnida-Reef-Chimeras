import React from 'react';
import { STOLEN_TRAITS } from '../game/species';
import type { BodyPartId, DietMorphType, GrowthStage, StolenSlot } from '../game/types';

interface SlugPortraitProps {
  colors: string[];
  slots: StolenSlot[];
  chloroplastActive: boolean;
  growthStage?: GrowthStage;
  evolvedParts?: BodyPartId[];
  dietMorph?: DietMorphType;
  hasCrown?: boolean;
  size?: number;
}

export const SlugPortrait: React.FC<SlugPortraitProps> = ({
  colors,
  slots,
  chloroplastActive,
  growthStage = 2,
  evolvedParts = [],
  dietMorph = 'balanced',
  hasCrown = false,
  size = 56,
}) => {
  const c0 = colors[0] ?? '#22d3ee';
  const c1 = colors[1] ?? c0;
  const c2 = colors[2] ?? c1;
  const gradId = `slug-grad-${c0.replace(/[^a-zA-Z0-9]/g, '')}-${growthStage}`;
  const has = (id: BodyPartId) => evolvedParts.includes(id);
  const wScale = growthStage === 1 ? 0.78 : growthStage === 2 ? 1.0 : growthStage === 3 ? 1.12 : growthStage === 4 ? 1.22 : 1.3;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-label="Current mutated nudibranch portrait"
      className="shrink-0 rounded-lg border border-slate-700/80 bg-[#05101d]"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={dietMorph === 'obsidian_abyss' ? '#312e81' : c0} />
          <stop offset="55%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
      </defs>

      {/* Vampire Cloak */}
      {has('vampire_cloak') && (
        <ellipse cx="32" cy="34" rx="18" ry="18" fill="rgba(88,28,135,0.52)" stroke="#fb7185" strokeWidth="1.2" />
      )}

      {/* Solar Wings */}
      {has('solar_wings') && (
        <g opacity="0.82">
          <ellipse cx="17" cy="32" rx="8" ry="11" fill="#4ade80" stroke="#86efac" strokeWidth="1" />
          <ellipse cx="47" cy="32" rx="8" ry="11" fill="#4ade80" stroke="#86efac" strokeWidth="1" />
        </g>
      )}

      {/* Cerata plumes */}
      {slots.map((slot, idx) => {
        const def = STOLEN_TRAITS[slot.traitId];
        const y = 22 + idx * 10;
        const glow = slot.ammo >= slot.maxAmmo * 0.85 ? '#fb7185' : def.glowColor;
        return (
          <g key={`${slot.traitId}-${idx}`} fill={def.color} stroke="#0f172a" strokeWidth="1.1">
            <ellipse cx="18" cy={y} rx={6.5 * wScale} ry="3.4" transform={`rotate(-25 18 ${y})`} />
            <ellipse cx="46" cy={y} rx={6.5 * wScale} ry="3.4" transform={`rotate(25 46 ${y})`} />
            <circle cx="13" cy={y - 2} r="1.8" fill={glow} stroke="none" />
            <circle cx="51" cy={y - 2} r="1.8" fill={glow} stroke="none" />
          </g>
        );
      })}

      {/* Urchin Spines */}
      {has('urchin_fortress') && (
        <g stroke="#c084fc" strokeWidth="1.5" strokeLinecap="round">
          <line x1="22" y1="24" x2="11" y2="18" />
          <line x1="42" y1="24" x2="53" y2="18" />
          <line x1="21" y1="36" x2="10" y2="39" />
          <line x1="43" y1="36" x2="54" y2="39" />
        </g>
      )}

      {/* Twin-Whip Tail / Jet Nozzle */}
      {has('twin_whip_tail') && (
        <g stroke="#22d3ee" strokeWidth="1.8" fill="none" strokeLinecap="round">
          <path d="M31 52 Q23 58 18 61" />
          <path d="M33 52 Q41 58 46 61" />
        </g>
      )}
      {has('jet_nozzle') && <polygon points="28,51 32,61 36,51" fill="#fb923c" />}

      {/* Mantle body */}
      <path
        d={`M32 12 C${38 + wScale * 2} 12, ${41 + wScale * 3} 24, ${38 + wScale * 2} 38 C37 47, 34 52, 32 54 C30 52, 27 47, ${26 - wScale * 2} 38 C${23 - wScale * 3} 24, ${26 - wScale * 2} 12, 32 12 Z`}
        fill={`url(#${gradId})`}
        stroke={has('ribbon_skirt') ? '#f43f5e' : growthStage >= 5 ? '#fde047' : '#e0f2fe'}
        strokeWidth={has('ribbon_skirt') ? 2.2 : 1.4}
      />

      {/* Nautilus Shell or Crystal Dome */}
      {has('nautilus_shell') && (
        <circle cx="32" cy="34" r="6.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.4" />
      )}
      {has('crystal_dome') && (
        <circle cx="32" cy="31" r="6" fill="rgba(103,232,249,0.55)" stroke="#a5f3fc" strokeWidth="1.4" />
      )}

      {/* Internal chloroplast vein */}
      {(chloroplastActive || dietMorph === 'emerald_veins') && (
        <path d="M32 18 L32 45 M32 27 L27 31 M32 34 L37 38" stroke="#4ade80" strokeWidth="1.8" strokeLinecap="round" />
      )}

      {/* Rhinophores / Hammerhead */}
      {has('hammerhead_rhino') ? (
        <g>
          <line x1="20" y1="12" x2="44" y2="12" stroke={c0} strokeWidth="3" strokeLinecap="round" />
          <circle cx="20" cy="12" r="2" fill="#fde047" />
          <circle cx="44" cy="12" r="2" fill="#fde047" />
        </g>
      ) : (
        <path d="M28 14 L23 7 M36 14 L41 7" stroke={c0} strokeWidth="2.4" strokeLinecap="round" />
      )}

      {/* Harpoon / Sawfish / Angler */}
      {has('harpoon_snout') && <polygon points="30,12 32,3 34,12" fill="#fbbf24" />}
      {has('sawfish_rostrum') && <rect x="30.5" y="2" width="3" height="11" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="0.7" />}
      {has('angler_lure') && (
        <g>
          <path d="M32 13 Q37 4 42 7" stroke="#67e8f9" strokeWidth="1.2" fill="none" />
          <circle cx="43" cy="7" r="2.6" fill="#22d3ee" />
        </g>
      )}

      {/* #1 Crown */}
      {hasCrown && (
        <polygon points="26,8 27,3 30,6 32,2 34,6 37,3 38,8" fill="#fde047" stroke="#78350f" strokeWidth="0.8" />
      )}
    </svg>
  );
};
