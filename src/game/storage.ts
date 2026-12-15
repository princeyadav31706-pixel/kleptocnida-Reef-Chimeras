import { STARTING_SPECIES } from './species';
import type {
  AscensionModifierId,
  PersistentSaveData,
  SavedSlugSeed,
  SettingsConfig,
  StartingSpeciesId,
  StolenTraitId,
} from './types';

const STORAGE_KEY = 'kleptocnida_save_v1';

export const DEFAULT_SETTINGS: SettingsConfig = {
  masterVolume: 0.75,
  musicVolume: 0.55,
  sfxVolume: 0.85,
  muted: false,
  movementMode: 'wasd',
  autoFire: true,
  autoAim: true,
  colorblindMode: false,
  reducedMotion: false,
  quality: 'high',
  language: 'en',
  coopEnabled: false,
  rovTelemetry: true,
  researchMode: false,
  showFluidVectors: false,
  minimalHud: false,
  cameraSensitivity3D: 1.0,
  invertPitch3D: false,
  slingshotTouch: true,
  oneHandIoMode: false,
  autoEvolve: true,
};

export const DEFAULT_SAVE: PersistentSaveData = {
  dnaCurrency: 60,
  geneLevels: {},
  discoveredTraits: ['manowar', 'fire_anemone', 'moon_jelly', 'emerald_caulerpa'],
  discoveredCombos: [],
  discoveredBosses: [],
  achievements: [],
  answeredQuizIds: [],
  restoredReefCount: 0,
  bestScore: 0,
  bestWave: 0,
  bestFormName: 'Juvenile Glaucus',
  endlessUnlocked: false,
  bossRushUnlocked: false,
  ascensionUnlocked: false,
  activeAscension: [],
  instantDropInDone: false,
  lastKillerKind: '',
  unlockedPalettes: ['reef_default'],
  selectedPalette: 'reef_default',
  starterPartId: '',
  dailyLeaderboard: [],
  reefGallery: [],
  ghostReplay: [],
  settings: { ...DEFAULT_SETTINGS },
};

export function loadSaveData(): PersistentSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<PersistentSaveData>;
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSaveData(data: PersistentSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function exportSaveString(data: PersistentSaveData): string {
  const payload = JSON.stringify(data);
  return btoa(unescape(encodeURIComponent(payload)));
}

export function importSaveString(encoded: string): PersistentSaveData | null {
  try {
    const json = decodeURIComponent(escape(atob(encoded.trim())));
    const parsed = JSON.parse(json) as Partial<PersistentSaveData>;
    if (typeof parsed !== 'object' || parsed === null) return null;
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return null;
  }
}

export function encodeSeedHash(
  species: StartingSpeciesId,
  seed: number,
  traits: StolenTraitId[] = [],
  ascension: AscensionModifierId[] = []
): string {
  const payload = `${species}|${seed >>> 0}|${traits.slice(0, 3).join(',')}|${ascension.join(',')}`;
  return `#seed=${encodeURIComponent(payload)}`;
}

export function decodeSeedHash(hash: string): {
  species: StartingSpeciesId;
  seed: number;
  traits: StolenTraitId[];
  ascension: AscensionModifierId[];
} | null {
  if (!hash || !hash.startsWith('#seed=')) return null;
  try {
    const raw = decodeURIComponent(hash.slice(6));
    const [sp, sd, tr, asc] = raw.split('|');
    const seed = parseInt(sd, 10);
    if (!sp || Number.isNaN(seed)) return null;
    return {
      species: sp as StartingSpeciesId,
      seed: seed >>> 0,
      traits: tr ? (tr.split(',').filter(Boolean) as StolenTraitId[]) : [],
      ascension: asc ? (asc.split(',').filter(Boolean) as AscensionModifierId[]) : [],
    };
  } catch {
    return null;
  }
}

export function crossBreedSeeds(a: SavedSlugSeed, b: SavedSlugSeed): SavedSlugSeed {
  const mixedSeed = ((a.seed ^ Math.imul(b.seed, 2654435761)) >>> 0) || 987654321;
  const mergedTraits = Array.from(new Set([...a.traits, ...b.traits])).slice(0, 3);
  const mergedColors = [a.colors[0] ?? '#22d3ee', b.colors[0] ?? '#fb7185', a.colors[1] ?? b.colors[1] ?? '#4ade80'];
  const species = mixedSeed % 2 === 0 ? a.species : b.species;
  return {
    id: `f1_${Date.now()}`,
    name: `F1 ${a.name.split(' ')[0]}×${b.name.split(' ')[0]}`,
    binomial: generateSpeciesBinomial(species, mergedTraits, mixedSeed),
    seed: mixedSeed,
    species,
    traits: mergedTraits,
    colors: mergedColors,
    waveReached: Math.max(a.waveReached, b.waveReached),
    score: Math.round((a.score + b.score) * 0.5),
    createdAt: Date.now(),
  };
}

export function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function hashStringToSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateSpeciesBinomial(speciesId: StartingSpeciesId, traits: StolenTraitId[], seed: number): string {
  const base = STARTING_SPECIES.find((s) => s.id === speciesId);
  const genus = base ? base.scientificName.split(' ')[0] : 'Chimaera';
  const roots: Record<StolenTraitId, string> = {
    manowar: 'physalid',
    fire_anemone: 'pyroactis',
    moon_jelly: 'aureliana',
    box_jelly: 'chironectes',
    cone_snail: 'conigera',
    sea_nettle: 'chrysaora',
    hydra: 'hydriana',
    gold_sponge: 'silicosa',
    arctic_jelly: 'cryocyanea',
    comb_jelly: 'ctenophora',
    sea_angel: 'clionis',
    emerald_caulerpa: 'chloroplastis',
    red_rhodophyta: 'phycoerytha',
    golden_kelp: 'macrocystis',
  };
  const suffix = traits.length > 0 ? roots[traits[0]] : 'pelagica';
  const tag = ['alpha', 'abyssalis', 'mirabilis', 'lux', 'marina'][seed % 5];
  return `${genus} ${suffix}-${tag}`;
}

export class SeededRNG {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0 || 123456789;
  }
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

export const ACHIEVEMENT_DEFS: Record<string, { title: string; desc: string }> = {
  solar_powered: {
    title: 'Solar Powered',
    desc: 'Restore 300 Vitality from sunlight via Kleptoplasty in a single run.',
  },
  apex_hunter: {
    title: 'Apex Slayer',
    desc: 'Defeat an Apex Reef Boss.',
  },
  chimera_master: {
    title: 'Living Chimera',
    desc: 'Trigger 3 different Hybrid Elemental Combos.',
  },
  deep_diver: {
    title: 'Abyssal Voyager',
    desc: 'Descend past 2,200m into the Abyssal Trench.',
  },
  graze_artist: {
    title: 'Hydrodynamic Reflex',
    desc: 'Perform 15 Near-Miss Grazes in a single run.',
  },
  leaf_sheep_secret: {
    title: 'Hidden Leaf Sheep',
    desc: 'Discover Golden Kelp in a sunlit shallow patch.',
  },
  reef_healer: {
    title: 'Reef Steward',
    desc: 'Restore bleached corals across runs via Apex Boss victories.',
  },
  parasite_rider: {
    title: 'Radular Rodeo',
    desc: 'Latch onto a stunned predator or Apex Boss to drain venom.',
  },
  chain_chemist: {
    title: 'Marine Alchemist',
    desc: 'Detonate a chemical cross-reaction across afflicted predators.',
  },
};
