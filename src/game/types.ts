export type GameScreenState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'EVOLUTION_DRAFT'
  | 'GAME_OVER';

export type GameMode =
  | 'standard'
  | 'daily'
  | 'daily_sprint'
  | 'endless'
  | 'boss_rush'
  | 'pacifist'
  | 'lab';

export type DifficultyTier = 'tidepool' | 'coral_reef' | 'mariana_trench';

export type LanguageCode = 'en' | 'hi' | 'es' | 'ja';

export type QualityLevel = 'battery' | 'high' | 'ultra';

export type BiomeId = 'shallows' | 'labyrinth' | 'twilight' | 'abyss';

export type OpticalFilterMode =
  | 'standard'
  | 'uv_fluorescence'
  | 'polarized'
  | 'sem'
  | 'haeckel';

export type NematocystClass =
  | 'Stenotele (Penetrant)'
  | 'Desmoneme (Entangler)'
  | 'Isorhiza (Glutinant)'
  | 'Radular Harpoon'
  | 'Siliceous Spicule'
  | 'Kleptoplast (Plastid)';

export type StartingSpeciesId =
  | 'glaucus'
  | 'costasiella'
  | 'spanish_dancer'
  | 'pikachu';

export type StolenTraitId =
  | 'manowar'
  | 'fire_anemone'
  | 'moon_jelly'
  | 'box_jelly'
  | 'cone_snail'
  | 'sea_nettle'
  | 'hydra'
  | 'gold_sponge'
  | 'arctic_jelly'
  | 'comb_jelly'
  | 'sea_angel'
  | 'emerald_caulerpa'
  | 'red_rhodophyta'
  | 'golden_kelp';

export type VectorRole = 'tether' | 'beam' | 'harpoon' | 'ribbon' | 'polyp';
export type PayloadRole = 'cardiotoxin' | 'paralysis' | 'burn' | 'cryo' | 'acid';
export type CatalystRole = 'ricochet' | 'sunbeam' | 'homing' | 'spicule_burst' | 'siphon';

export type AscensionModifierId =
  | 'thermal_acidification'
  | 'nocturnal_bloom'
  | 'microplastic_nets'
  | 'hyper_apexes';

export type CerataShape =
  | 'sac'
  | 'barb'
  | 'bell'
  | 'filament'
  | 'dart'
  | 'ribbon'
  | 'stalk'
  | 'plate'
  | 'crystal'
  | 'ctene'
  | 'wing'
  | 'frond';

export type StatusEffectType = 'paralysis' | 'corrosion' | 'blind' | 'burn' | 'chill';

export type GrowthStage = 1 | 2 | 3 | 4 | 5;
export type BodySlot = 'head' | 'back' | 'sides' | 'tail';
export type BodyPartId =
  | 'harpoon_snout'
  | 'mantis_clubs'
  | 'angler_lure'
  | 'vampire_mandibles'
  | 'crystal_dome'
  | 'urchin_fortress'
  | 'solar_wings'
  | 'ribbon_skirt'
  | 'twin_whip_tail'
  | 'jet_nozzle'
  | 'hammerhead_rhino'
  | 'pelagic_sailfin'
  | 'electric_eel_tail'
  | 'nautilus_shell'
  | 'sawfish_rostrum'
  | 'vampire_cloak'
  | 'sea_feather_plumes'
  | 'puffer_belly'
  | 'cone_quiver'
  | 'siphon_lasso';
export type DietMorphType =
  | 'balanced'
  | 'neon_glass'
  | 'chitin_plates'
  | 'emerald_veins'
  | 'obsidian_abyss';
export type ThreatTier = 'swallow' | 'fight' | 'apex';

export type PredatorKind =
  | 'crab'
  | 'pufferfish'
  | 'moray_eel'
  | 'lionfish'
  | 'triggerfish'
  | 'mantis_shrimp'
  | 'barracuda'
  | 'sea_turtle'
  | 'navanax'
  | 'nemesis';

export type BossKind =
  | 'crown_titan'
  | 'abyssal_angler'
  | 'goliath_box_jelly'
  | 'kraken_juvenile';

export type WorldFeatureKind =
  | 'brain_coral'
  | 'staghorn'
  | 'hollow_sponge'
  | 'anemone_garden'
  | 'kelp_forest'
  | 'giant_clam'
  | 'thermal_vent'
  | 'white_smoker'
  | 'brine_pool'
  | 'whale_fall'
  | 'cleaner_station'
  | 'red_tide'
  | 'plastic_net'
  | 'sunken_ruin'
  | 'plankton_bloom'
  | 'whirlpool'
  | 'cave_wall'
  | 'rip_current'
  | 'noctiluca_bay'
  | 'micro_cave'
  | 'acid_vent';

export type RivalArchetype = 'grazer' | 'ambusher' | 'stalker';

export interface LeaderboardEntry {
  id: string;
  name: string;
  biomassMg: number;
  isPlayer: boolean;
  isCrown: boolean;
  level: number;
  color: string;
}

export interface InspectedCreature {
  name: string;
  scientificName: string;
  diet: string;
  traitNote: string;
  depthMeters: number;
  biomassMg?: number;
}

export interface StartingSpeciesDef {
  id: StartingSpeciesId;
  name: string;
  scientificName: string;
  taxonomist: string;
  clade: 'Aeolidida' | 'Sacoglossa' | 'Doridina';
  description: string;
  perkSummary: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  baseSpeed: number;
  baseHp: number;
  dashCooldown: number;
  solarRateMult: number;
  surfaceSkimBonus: boolean;
  initialTrait: StolenTraitId;
}

export interface StolenTraitDef {
  id: StolenTraitId;
  name: string;
  scientificName: string;
  taxonomist: string;
  category: 'cnidarian' | 'mollusc' | 'sponge' | 'algae';
  nematocystClass: NematocystClass;
  compoundName: string;
  ld50Index: string;
  emissionNm: number;
  distribution: string;
  cerataShape: CerataShape;
  vectorRole: VectorRole;
  payloadRole: PayloadRole;
  catalystRole: CatalystRole;
  lociTag: string;
  dnaBarcode: string;
  color: string;
  glowColor: string;
  damage: number;
  cooldown: number;
  ammoMax: number;
  range: number;
  statusEffect?: StatusEffectType;
  rarity: 'common' | 'uncommon' | 'rare' | 'secret';
  description: string;
  overchargeDesc: string;
  biomeAffinity: BiomeId[];
}

export interface HybridComboDef {
  id: string;
  name: string;
  traits: [StolenTraitId, StolenTraitId];
  description: string;
  color: string;
  bonusDpsMult: number;
  effectKey: string;
}

export interface SynergyEvolutionDef {
  id: string;
  name: string;
  requirements: Partial<Record<StolenTraitId, number>>;
  description: string;
  color: string;
}

export interface EvolutionUpgradeDef {
  id: string;
  title: string;
  category: 'morphology' | 'kleptocnidae' | 'kleptoplasty' | 'mobility';
  bodySlot?: BodySlot;
  partId?: BodyPartId;
  description: string;
  maxStacks: number;
}

export interface GeneBankPerkDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  maxLevel: number;
}

export interface MicroContract {
  id: string;
  title: string;
  kind: 'solar_crab' | 'ricochet_kill' | 'deep_uv' | 'chain_reaction' | 'tail_parry' | 'radular_drain';
  progress: number;
  target: number;
  completed: boolean;
  rewardDna: number;
}

export interface StolenSlot {
  traitId: StolenTraitId;
  ammo: number;
  maxAmmo: number;
  locked: boolean;
  shiny: boolean;
  potency: number;
  cooldownTimer: number;
}

export interface EvolutionTimelineEntry {
  wave: number;
  timeSec: number;
  event: string;
  color: string;
}

export interface RunStats {
  wave: number;
  level: number;
  score: number;
  kills: number;
  preyEaten: number;
  solarHealed: number;
  carnivoryEnergy: number;
  siphonEnergy: number;
  closestCallHp: number;
  nearMissCount: number;
  maxDepthMeters: number;
  chainReactions: number;
  parries: number;
  latches: number;
  contractsCompleted: number;
  damageByTrait: Record<string, number>;
  preyBreakdown: Record<string, number>;
  bossesDefeated: BossKind[];
  unlockedSynergies: string[];
  activeCombos: string[];
  timeline: EvolutionTimelineEntry[];
  fieldNotes: string[];
  killerName: string;
  durationSec: number;
}

export interface SavedSlugSeed {
  id: string;
  name: string;
  binomial: string;
  seed: number;
  species: StartingSpeciesId;
  traits: StolenTraitId[];
  colors: string[];
  waveReached: number;
  score: number;
  createdAt: number;
}

export interface GhostSample {
  x: number;
  y: number;
  angle: number;
  colors: string[];
}

export interface FluorometerReading {
  targetName: string;
  scientificName: string;
  kind: string;
  peakNm: number;
  fvFm: number;
  bleached: boolean;
  curve: number[];
}

export interface QuadratVoucher {
  species: string;
  scientificName: string;
  count: number;
  color: string;
  depthMeters: number;
}

export interface SettingsConfig {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  movementMode: 'wasd' | 'arrows' | 'mouse_follow';
  autoFire: boolean;
  autoAim: boolean;
  colorblindMode: boolean;
  reducedMotion: boolean;
  quality: QualityLevel;
  language: LanguageCode;
  coopEnabled: boolean;
  rovTelemetry: boolean;
  researchMode: boolean;
  showFluidVectors: boolean;
  minimalHud: boolean;
  cameraSensitivity3D: number;
  invertPitch3D: boolean;
  slingshotTouch: boolean;
  oneHandIoMode: boolean;
  autoEvolve: boolean;
}

export interface PersistentSaveData {
  dnaCurrency: number;
  geneLevels: Record<string, number>;
  discoveredTraits: StolenTraitId[];
  discoveredCombos: string[];
  discoveredBosses: BossKind[];
  achievements: string[];
  answeredQuizIds: string[];
  restoredReefCount: number;
  bestScore: number;
  bestWave: number;
  bestFormName: string;
  endlessUnlocked: boolean;
  bossRushUnlocked: boolean;
  ascensionUnlocked: boolean;
  activeAscension: AscensionModifierId[];
  instantDropInDone: boolean;
  lastKillerKind: string;
  unlockedPalettes: string[];
  selectedPalette: string;
  starterPartId: BodyPartId | '';
  dailyLeaderboard: Array<{ date: string; score: number; wave: number; species: StartingSpeciesId }>;
  reefGallery: SavedSlugSeed[];
  ghostReplay: GhostSample[];
  settings: SettingsConfig;
}

export interface RovTelemetry {
  pressureAtm: number;
  temperatureC: number;
  salinityPsu: number;
  parIrradiance: number;
  fvFmRatio: number;
  dragCoeff: number;
  rosStress: number;
  reefHealthPct: number;
  phLevel: number;
  oxygenMgL: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  solarCharge: number;
  maxSolarCharge: number;
  chloroplastTimer: number;
  chloroplastMax: number;
  overdriveActive: boolean;
  anchored: boolean;
  surfaceSkimming: boolean;
  inSunbeam: boolean;
  inKelpStealth: boolean;
  shieldHp: number;
  maxShieldHp: number;
  xp: number;
  xpNext: number;
  level: number;
  wave: number;
  biome: BiomeId;
  depthMeters: number;
  dayPhase: number;
  cloudCover: boolean;
  activeModifier: string;
  score: number;
  comboMult: number;
  overchargeProgress: number;
  siphonCooldown: number;
  chimeraReady: boolean;
  slots: StolenSlot[];
  activeSlotIdx: number;
  activeCombos: HybridComboDef[];
  activeSynergies: SynergyEvolutionDef[];
  relics: string[];
  colors: string[];
  speciesId: StartingSpeciesId;
  cerataCount: number;
  bodyLengthMm: number;
  dpsEstimate: number;
  armorRating: number;
  speedRating: number;
  fps: number;
  opticalFilter: OpticalFilterMode;
  timeScale: number;
  kioskMode: boolean;
  is3DView: boolean;
  feverGauge: number;
  feverActive: boolean;
  volatileCnidosac: boolean;
  isLatched: boolean;
  canLatchTarget: boolean;
  latchTarget: { name: string; hpPct: number; progress: number } | null;
  dielFrenzyActive: boolean;
  inJetCurrent: boolean;
  chemoOverlay: boolean;
  fluorometerActive: boolean;
  fluorometerReading: FluorometerReading | null;
  quadratMode: boolean;
  quadratVouchers: QuadratVoucher[];
  shannonIndex: number;
  apertureBlur: number;
  phLevel: number;
  oxygenMgL: number;
  contracts: MicroContract[];
  rareHarvestFlash: { traitId: StolenTraitId; timer: number } | null;
  synthesisSummary: { vector: string; payload: string; catalyst: string } | null;
  highlightReady: boolean;
  rov: RovTelemetry;
  fieldNotes: string[];
  boss: {
    name: string;
    kind: BossKind;
    hp: number;
    maxHp: number;
    phase: number;
    maxPhases: number;
  } | null;
  minimapEntities: Array<{
    x: number;
    y: number;
    kind: 'player' | 'boss' | 'rare_prey' | 'sunbeam' | 'predator';
    color: string;
  }>;
  worldBounds: { width: number; height: number };
  playerPos: { x: number; y: number };
  offscreenIndicators: Array<{
    angle: number;
    kind: 'boss' | 'sunbeam' | 'rare_prey';
    label: string;
    color: string;
    distance: number;
  }>;
  toastQueue: Array<{ id: number; title: string; subtitle: string; kind: 'discovery' | 'achievement' | 'combo' | 'warning' }>;
  tutorialStep: number;
  photoMode: boolean;
  researchMode: boolean;
  autoFire: boolean;
  autoEvolve: boolean;
  growthStage: GrowthStage;
  growthStageName: string;
  evolvedParts: BodyPartId[];
  dietMorph: DietMorphType;
  biomassMg: number;
  feedingStreak: number;
  feedingStreakTimer: number;
  bellyLoad: number;
  playerHasCrown: boolean;
  crownHolderName: string;
  leaderboard: LeaderboardEntry[];
  sprintTimeLeft: number | null;
  tidalSurgePct: number;
  dietMasteryAura: string | null;
  nemesisTarget: string;
  oneHandIoMode: boolean;
  trophicCounts: { producers: number; grazers: number; predators: number; rivals: number };
  inspectedCreature: InspectedCreature | null;
}
