import { AdaptiveAudioEngine } from './audio';
import {
  DAILY_MODIFIERS,
  EVOLUTION_UPGRADES,
  GROWTH_STAGE_NAMES,
  HYBRID_COMBOS,
  MICRO_CONTRACT_TEMPLATES,
  RIVAL_SLUG_PROFILES,
  SKIN_PALETTES,
  STARTING_SPECIES,
  STOLEN_TRAITS,
  SYNERGY_EVOLUTIONS,
} from './species';
import { ACHIEVEMENT_DEFS, SeededRNG, getTodayDateKey, hashStringToSeed } from './storage';
import type {
  BiomeId,
  BodyPartId,
  BossKind,
  CerataShape,
  DietMorphType,
  DifficultyTier,
  EvolutionUpgradeDef,
  FluorometerReading,
  GameMode,
  GhostSample,
  GrowthStage,
  HudSnapshot,
  InspectedCreature,
  LeaderboardEntry,
  MicroContract,
  OpticalFilterMode,
  PersistentSaveData,
  PredatorKind,
  QuadratVoucher,
  RivalArchetype,
  RunStats,
  SettingsConfig,
  StartingSpeciesId,
  StatusEffectType,
  StolenSlot,
  StolenTraitId,
  ThreatTier,
} from './types';
import { OrganismView3D } from './view3d';
import { WebGLCausticRenderer } from './webgl';
import {
  THERMOCLINE_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type OceanCurrent,
  type ParallaxProp,
  type Sunbeam,
  type WorldFeature,
  generateWorld,
  getBiomeAtY,
  getDepthMeters,
} from './world';

interface SpineNode {
  x: number;
  y: number;
  angle: number;
}

interface VerletCerata {
  segIdx: number;
  side: -1 | 1;
  x: number;
  y: number;
  px: number;
  py: number;
  shape: CerataShape;
  color: string;
  glowColor: string;
  scale: number;
}

interface DigestOrb {
  progress: number; // 0..1 head -> cerata
  color: string;
}

interface MucusNode {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  toxic: boolean;
}

interface PreyEntity {
  id: number;
  traitId: StolenTraitId | 'krill';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  shiny: boolean;
  isMimic: boolean;
  mimicRevealed: boolean;
  isOrb?: boolean;
  isPinata?: boolean;
  orbMg?: number;
  retractedTimer: number;
  pulsePhase: number;
  guardAngle: number;
  hasGuard: boolean;
  alive: boolean;
}

interface RivalSlug {
  id: string;
  name: string;
  scientific: string;
  archetype: RivalArchetype;
  traitId: StolenTraitId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  biomassMg: number;
  level: number;
  hp: number;
  maxHp: number;
  radius: number;
  primaryColor: string;
  secondaryColor: string;
  spine: SpineNode[];
  dashTimer: number;
  dashCooldown: number;
  hitFlash: number;
  respawnTimer: number;
  alive: boolean;
}

interface BoidFish {
  x: number;
  y: number;
  vx: number;
  vy: number;
  schoolId: number;
  color: string;
}

interface DashGhost {
  x: number;
  y: number;
  angle: number;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface PredatorEntity {
  id: number;
  kind: PredatorKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  state: 'patrol' | 'telegraph' | 'lunge' | 'stunned' | 'ambush_wait' | 'puffed';
  stateTimer: number;
  attackCooldown: number;
  telegraphAngle: number;
  statuses: Partial<Record<StatusEffectType, number>>;
  resistTrait: StolenTraitId | null;
  hitFlash: number;
  deathAnim: number; // 0 alive, >0 dying animation
  alive: boolean;
}

interface BossEntity {
  id: number;
  kind: BossKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  phase: number;
  maxPhases: number;
  attackTimer: number;
  patternIndex: number;
  lureX: number;
  lureY: number;
  hitFlash: number;
  alive: boolean;
}

interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  traitId: StolenTraitId | 'enemy_spine' | 'enemy_ink' | 'enemy_boulder' | 'enemy_arc';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  pierce: number;
  bounces: number;
  homing: boolean;
  overcharged: boolean;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'bubble' | 'spark' | 'glow' | 'silt' | 'oxygen' | 'ring';
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface Decal {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface StingingPolyp {
  x: number;
  y: number;
  life: number;
  cooldown: number;
  color: string;
}

interface AmbientCritter {
  kind: 'clownfish' | 'seahorse';
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  color: string;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  color: string;
  life: number;
  maxLife: number;
}

interface DecoyClone {
  x: number;
  y: number;
  angle: number;
  life: number;
  color: string;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onEvolutionDraft: (choices: EvolutionUpgradeDef[]) => void;
  onGameOver: (stats: RunStats, seed: number) => void;
  onPauseRequest: () => void;
  onUnlockProgress: (updateFn: (prev: PersistentSaveData) => PersistentSaveData) => void;
}

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [0.15, 0.8, 0.95];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function lerpColor(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgbNorm(a);
  const [br, bg, bb] = hexToRgbNorm(b);
  const r = Math.round((ar + (br - ar) * t) * 255);
  const g = Math.round((ag + (bg - ag) * t) * 255);
  const bl = Math.round((ab + (bb - ab) * t) * 255);
  return `rgb(${r},${g},${bl})`;
}

export class GameEngine {
  private canvas2d: HTMLCanvasElement;
  private canvasGl: HTMLCanvasElement;
  private canvas3d: HTMLCanvasElement;
  private ctx: Canvas2D;
  private webgl: WebGLCausticRenderer;
  private view3d: OrganismView3D;
  public audio: AdaptiveAudioEngine;
  private callbacks: EngineCallbacks;

  private settings: SettingsConfig;
  private saveData: PersistentSaveData;
  private rng = new SeededRNG(1337);
  private runSeed = 1337;

  private running = false;
  private paused = false;
  private demoMode = true;
  private photoMode = false;
  private kioskMode = false;
  private is3DView = false;
  private opticalFilter: OpticalFilterMode = 'standard';
  private timeScale = 1.0;
  private killCamTimer = 0;
  private rafId = 0;
  private lastTime = 0;
  private simTime = 0;
  private fps = 60;
  private hudTimer = 0;
  private hitStopTimer = 0;

  // 2D Eulerian Fluid Velocity Grid (32x32) + 64x64 RGBA Chemical/Dye Advection Texture
  private readonly fluidN = 32;
  private fluidVx = new Float32Array(32 * 32);
  private fluidVy = new Float32Array(32 * 32);
  private readonly dyeN = 64;
  private dyeGrid = new Uint8Array(new ArrayBuffer(64 * 64 * 4));
  private shockwave = { x: 0, y: 0, pulse: 0 };
  private sonarPulse = 0;
  private coralSpawnTimer = 42;
  private rosStress = 0;
  private radulaOut = 0;
  private nearestPreyAngle = 0;

  // World
  private features: WorldFeature[] = [];
  private sunbeams: Sunbeam[] = [];
  private currents: OceanCurrent[] = [];
  private parallaxProps: ParallaxProp[] = [];
  private critters: AmbientCritter[] = [];
  private polyps: StingingPolyp[] = [];
  private decoys: DecoyClone[] = [];
  private lightningBolts: LightningBolt[] = [];

  // Pools
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private decals: Decal[] = [];

  // Entities
  private prey: PreyEntity[] = [];
  private predators: PredatorEntity[] = [];
  private rivalSlugs: RivalSlug[] = [];
  private baitballs: BoidFish[] = [];
  private dashGhosts: DashGhost[] = [];
  private boss: BossEntity | null = null;
  private nextEntityId = 1;

  // Spatial Hash
  private readonly cellSize = 150;
  private preyGrid = new Map<number, PreyEntity[]>();
  private predGrid = new Map<number, PredatorEntity[]>();

  // Player state
  private mode: GameMode = 'standard';
  private difficulty: DifficultyTier = 'coral_reef';
  private speciesId: StartingSpeciesId = 'glaucus';
  private px = WORLD_WIDTH / 2;
  private py = 360;
  private pvx = 0;
  private pvy = 0;
  private pAngle = 0;
  private prevTurnAngle = 0;
  private spine: SpineNode[] = [];
  private cerata: VerletCerata[] = [];
  private digestOrbs: DigestOrb[] = [];
  private mucusWake: MucusNode[] = [];
  private colorHistory: string[] = ['#22d3ee', '#1d4ed8', '#e0f2fe'];

  private hp = 110;
  private maxHp = 110;
  private shieldHp = 0;
  private maxShieldHp = 60;
  private stamina = 100;
  private maxStamina = 100;
  private solarCharge = 35;
  private maxSolarCharge = 100;
  private chloroplastTimer = 0;
  private chloroplastMax = 60;
  private overdriveTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashBuffer = 0;
  private coyoteInvuln = 0;
  private hitFlash = 0;
  private chompAnim = 0;
  private siphonCooldown = 0;
  private overchargeHeld = 0;
  private anchored = false;
  private stationaryTime = 0;
  private inSunbeam = false;
  private inKelp = false;
  private surfaceSkim = false;
  private skimMineTimer = 0;
  private predatorDanger = 0;
  private aggroResetTimer = 0;
  private seaAngelBoost = 0;
  private combVisionTimer = 0;

  // Blueprint Combat, Ecology, Biogeochemistry & Scientific Instruments
  private feverGauge = 0;
  private feverTimer = 0;
  private latchPredatorId: number | null = null;
  private latchBoss = false;
  private latchTimer = 0;
  private tailWhipTimer = 0;
  private digestStomachTimer = 0;
  private lureMimicryTimer = 4.5;
  private inJetCurrent = false;
  private dielFrenzyActive = false;
  private dielSpawnTimer = 0;
  private phLevel = 8.1;
  private oxygenMgL = 7.4;
  private chemoOverlay = false;
  private fluorometerActive = false;
  private fluorometerReading: FluorometerReading | null = null;
  private quadratMode = false;
  private quadratVouchers: QuadratVoucher[] = [];
  private apertureBlur = 0;
  private contracts: MicroContract[] = [];
  private rareHarvestFlash: { traitId: StolenTraitId; timer: number } | null = null;
  private rareShownThisRun = new Set<StolenTraitId>();
  private highlightRing: string[] = [];
  private highlightSavedClip: string[] = [];
  private highlightRecTimer = 0;

  // .io Arena Progression, Streaks, Metamorphosis & Body Evolution
  private biomassMg = 45;
  private feedingStreak = 0;
  private feedingStreakTimer = 0;
  private bellyLoad = 0;
  private shotCounter = 0;
  private sprintTimeLeft: number | null = null;
  private tidalTimer = 0;
  private tidalSurgeActive = false;
  private dietDominantTimer = 0;
  private dietMasteryAura: string | null = null;
  private eelTailTimer = 0;
  private featherPlumeTimer = 0;
  private acidVentDebuffTimer = 0;
  private inspectedCreature: InspectedCreature | null = null;
  private slots: StolenSlot[] = [];
  private activeSlotIdx = 0;
  private upgradeStacks: Record<string, number> = {};
  private evolvedParts = new Set<BodyPartId>();
  private growthStage: GrowthStage = 1;
  private dietCounters = { jelly: 0, shell: 0, algae: 0, abyss: 0 };
  private dietMorph: DietMorphType = 'balanced';
  private harpoonSnoutTimer = 1.5;
  private crystalDomeTimer = 4.5;
  private metamorphFlashTimer = 0;
  private glowVeinsPulse = 0;
  private eatenCounts: Record<string, number> = {};
  private relics: string[] = [];
  private xp = 0;
  private xpNext = 80;
  private level = 1;
  private wave = 1;
  private waveTimer = 0;
  private score = 0;
  private comboMult = 1;
  private comboTimer = 0;
  private dayPhase = 0.25;
  private cloudCover = false;
  private cloudTimer = 35;
  private activeModifier = '';
  private doubleSunbeams = false;
  private bossDarkness = 0;
  private siltCloudTimer = 0;

  // Companion 2P Co-op & Cleaner Shrimp
  private p2 = { x: WORLD_WIDTH / 2 + 60, y: 360, angle: 0, fireTimer: 0 };
  private cleanerShrimp = { x: WORLD_WIDTH / 2 - 40, y: 360, scrubTimer: 0 };

  // Stats & Ghost recording
  private stats: RunStats = this.createEmptyStats();
  private ghostSamples: GhostSample[] = [];
  private ghostTimer = 0;
  private ghostPlaybackIdx = 0;

  // Camera
  private camX = WORLD_WIDTH / 2;
  private camY = 360;
  private camZoom = 1;
  private targetZoom = 1;
  private shakeTime = 0;
  private shakeMag = 0;

  // Input
  private keys = new Set<string>();
  private mouseScreen = { x: 0, y: 0, down: false, rightDown: false };
  private touchMove = { x: 0, y: 0, active: false };
  private touchAim = { x: 0, y: 0, active: false };

  // Toasts & Tutorial
  private toastId = 1;
  private toasts: HudSnapshot['toastQueue'] = [];
  private tutorialStep = 0;

  constructor(
    canvas2d: HTMLCanvasElement,
    canvasGl: HTMLCanvasElement,
    canvas3d: HTMLCanvasElement,
    settings: SettingsConfig,
    saveData: PersistentSaveData,
    callbacks: EngineCallbacks
  ) {
    this.canvas2d = canvas2d;
    this.canvasGl = canvasGl;
    this.canvas3d = canvas3d;
    const context = canvas2d.getContext('2d');
    if (!context) throw new Error('2D canvas unavailable');
    this.ctx = context;
    this.webgl = new WebGLCausticRenderer(canvasGl);
    this.view3d = new OrganismView3D(canvas3d);
    this.audio = new AdaptiveAudioEngine(settings);
    this.settings = settings;
    this.saveData = saveData;
    this.callbacks = callbacks;

    this.updateCanvasVisibility();
    this.initPools();
    this.startDemo();
  }

  private initPools(): void {
    this.projectiles = Array.from({ length: 360 }, () => ({
      active: false,
      fromPlayer: true,
      traitId: 'manowar',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 6,
      damage: 10,
      life: 0,
      maxLife: 1,
      pierce: 0,
      bounces: 0,
      homing: false,
      overcharged: false,
      color: '#38bdf8',
      trail: [],
    }));
    this.particles = Array.from({ length: 1400 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      color: '#38bdf8',
      alpha: 1,
      life: 0,
      maxLife: 1,
      kind: 'bubble',
    }));
    this.texts = Array.from({ length: 90 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -30,
      text: '',
      color: '#fff',
      life: 0,
      maxLife: 1,
      scale: 1,
    }));
    this.decals = Array.from({ length: 80 }, () => ({
      active: false,
      x: 0,
      y: 0,
      radius: 20,
      color: '#38bdf8',
      life: 0,
      maxLife: 1,
    }));
  }

  private createEmptyStats(): RunStats {
    return {
      wave: 1,
      level: 1,
      score: 0,
      kills: 0,
      preyEaten: 0,
      solarHealed: 0,
      carnivoryEnergy: 0,
      siphonEnergy: 0,
      closestCallHp: 999,
      nearMissCount: 0,
      maxDepthMeters: 0,
      chainReactions: 0,
      parries: 0,
      latches: 0,
      contractsCompleted: 0,
      damageByTrait: {},
      preyBreakdown: {},
      bossesDefeated: [],
      unlockedSynergies: [],
      activeCombos: [],
      timeline: [],
      fieldNotes: [],
      killerName: '',
      durationSec: 0,
    };
  }

  private updateCanvasVisibility(): void {
    if (this.is3DView) {
      this.canvas3d.style.display = 'block';
      this.canvasGl.style.display = 'none';
      this.canvas2d.style.display = 'none';
    } else {
      this.canvas3d.style.display = 'none';
      if (this.webgl.isSupported()) {
        this.canvasGl.style.display = 'block';
        this.canvas2d.style.display = 'block';
        this.canvas2d.style.opacity = '0';
        this.canvas2d.style.pointerEvents = 'none';
      } else {
        this.canvasGl.style.display = 'none';
        this.canvas2d.style.display = 'block';
        this.canvas2d.style.opacity = '1';
      }
    }
  }

  toggle3DView(): void {
    this.is3DView = !this.is3DView;
    if (this.is3DView) {
      this.view3d.resetCameraToWorldAngle(this.pAngle, this.px, this.py);
      this.pushToast('Organism Eye 3D', 'Swim with WASD, Steer with Mouse, V to switch back', 'discovery');
    } else {
      this.pushToast('2D Hydro-Shader View', 'Press V anytime for 3D Organism Eye Perspective', 'discovery');
    }
    this.updateCanvasVisibility();
    this.audio.playUiClick();
    this.emitHud();
  }

  setChemoOverlay(enabled: boolean): void {
    this.chemoOverlay = enabled;
    this.audio.playUiClick();
    this.emitHud();
  }

  setResearchMode(enabled: boolean): void {
    this.settings = { ...this.settings, researchMode: enabled };
    if (!enabled) {
      this.chemoOverlay = false;
      this.fluorometerActive = false;
      this.quadratMode = false;
    }
    this.audio.playUiClick();
    this.emitHud();
  }

  toggleAutoFire(): void {
    this.settings = { ...this.settings, autoFire: !this.settings.autoFire };
    this.audio.playUiClick();
    this.emitHud();
  }

  toggleAutoEvolve(): void {
    this.settings = { ...this.settings, autoEvolve: !this.settings.autoEvolve };
    this.audio.playUiClick();
    this.emitHud();
  }

  private pickBestEvolutionUpgrade(choices: EvolutionUpgradeDef[]): EvolutionUpgradeDef {
    let best = choices[0];
    let bestScore = -1e9;
    const hpRatio = this.hp / Math.max(1, this.maxHp);
    for (const u of choices) {
      let score = 0;
      if (u.partId && !this.evolvedParts.has(u.partId)) score += 35;
      if (u.id === 'part_solar_wings' && (this.speciesId === 'costasiella' || this.chloroplastTimer > 0)) score += 26;
      if (u.id === 'part_mantis_clubs' || u.id === 'part_twin_whip_tail' || u.id === 'part_harpoon_snout') score += 22;
      if ((u.id === 'aposematic_armor' || u.id === 'part_urchin_fortress' || u.id === 'part_nautilus_shell') && hpRatio < 0.72) {
        score += 24;
      }
      if (u.id === 'part_cone_quiver' || u.id === 'rapid_cnidocyte' || u.id === 'more_cerata') score += 20;
      if (u.id === 'part_angler_lure' || u.id === 'part_hammerhead_rhino') score += 16;
      if (u.category === 'kleptocnidae') score += 8;
      else if (u.category === 'mobility') score += 6;
      score += Math.random() * 2;
      if (score > bestScore) {
        bestScore = score;
        best = u;
      }
    }
    return best;
  }

  autoPickAndEnableAutoEvolve(choices?: EvolutionUpgradeDef[]): void {
    this.settings = { ...this.settings, autoEvolve: true };
    const pool = choices && choices.length > 0 ? choices : this.rollEvolutionChoices();
    if (pool.length > 0) {
      const best = this.pickBestEvolutionUpgrade(pool);
      this.applyEvolutionUpgrade(best.id, true);
    } else {
      this.paused = false;
      this.emitHud();
    }
  }

  setFluorometerActive(enabled: boolean): void {
    this.fluorometerActive = enabled;
    this.audio.playUiClick();
    this.emitHud();
  }

  setQuadratMode(enabled: boolean): void {
    this.quadratMode = enabled;
    this.audio.playUiClick();
    this.emitHud();
  }

  setWaterChemistry(ph: number, oxygen: number): void {
    this.phLevel = Math.max(7.6, Math.min(8.2, ph));
    this.oxygenMgL = Math.max(2.0, Math.min(8.5, oxygen));
    this.emitHud();
  }

  setApertureBlur(val: number): void {
    this.apertureBlur = Math.max(0, Math.min(1, val));
    this.emitHud();
  }

  getHighlightFrames(): string[] {
    return this.highlightSavedClip.length > 0 ? this.highlightSavedClip : this.highlightRing;
  }

  updateSettings(settings: SettingsConfig, saveData: PersistentSaveData): void {
    this.settings = settings;
    this.saveData = saveData;
    this.audio.updateSettings(settings);
    this.resize(window.innerWidth, window.innerHeight);
  }

  resize(width: number, height: number): void {
    const dpr = this.settings.quality === 'battery' ? 1 : Math.min(2, window.devicePixelRatio || 1);
    this.canvas2d.width = Math.max(1, Math.floor(width * dpr));
    this.canvas2d.height = Math.max(1, Math.floor(height * dpr));
    const qScale = this.settings.quality === 'ultra' ? 1.0 : this.settings.quality === 'high' ? 0.78 : 0.55;
    this.webgl.resize(width, height, qScale);
    this.view3d.resize(width, height);
  }

  startLoop(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.lastTime = performance.now();
    const loop = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.fps = Math.round(this.fps * 0.9 + (1 / Math.max(0.001, rawDt)) * 0.1);

      if (!this.paused) {
        const effScale = this.killCamTimer > 0 ? 0.32 : this.timeScale;
        if (this.killCamTimer > 0) this.killCamTimer = Math.max(0, this.killCamTimer - dt);
        this.step(dt * effScale);
      }
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stopLoop(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.view3d.dispose();
  }

  startDemo(kiosk = false): void {
    this.demoMode = true;
    this.kioskMode = kiosk;
    this.running = false;
    this.paused = false;
    this.timeScale = 1.0;
    this.killCamTimer = 0;
    this.setupRun(this.speciesId, 'standard', 'coral_reef', 424242, true);
  }

  setOpticalFilter(mode: OpticalFilterMode): void {
    this.opticalFilter = mode;
    this.audio.playUiClick();
    this.emitHud();
  }

  setTimeScale(scale: number): void {
    this.timeScale = Math.max(0.25, Math.min(2.0, scale));
    this.emitHud();
  }

  setKioskMode(enabled: boolean): void {
    this.startDemo(enabled);
  }

  getSpectrumData(target: Uint8Array): void {
    this.audio.getSpectrumData(target);
  }

  captureCompositePng(): string | null {
    if (this.is3DView) {
      return this.view3d.capturePng();
    }
    const glCanvas = this.canvasGl;
    if (this.webgl.isSupported() && glCanvas) {
      return glCanvas.toDataURL('image/png');
    }
    return this.canvas2d.toDataURL('image/png');
  }

  startRun(
    speciesId: StartingSpeciesId,
    mode: GameMode,
    difficulty: DifficultyTier,
    customSeed?: number
  ): void {
    this.audio.unlock();
    this.demoMode = false;
    this.running = true;
    this.paused = false;
    this.photoMode = false;

    const seed =
      mode === 'daily'
        ? hashStringToSeed(getTodayDateKey())
        : customSeed ?? Math.floor(Math.random() * 99999999);
    this.setupRun(speciesId, mode, difficulty, seed, false);
  }

  private setupRun(
    speciesId: StartingSpeciesId,
    mode: GameMode,
    difficulty: DifficultyTier,
    seed: number,
    isDemo: boolean
  ): void {
    this.speciesId = speciesId;
    this.mode = mode;
    this.difficulty = difficulty;
    this.runSeed = seed;
    this.rng = new SeededRNG(seed);

    const sp = STARTING_SPECIES.find((s) => s.id === speciesId) ?? STARTING_SPECIES[0];
    const geneHp = (this.saveData.geneLevels.dna_vitality ?? 0) * 15;

    this.px = WORLD_WIDTH * 0.5;
    this.py = mode === 'boss_rush' ? 1400 : 340;
    this.pvx = 0;
    this.pvy = 0;
    this.pAngle = 0;
    this.camX = this.px;
    this.camY = this.py;
    this.camZoom = 1;
    this.targetZoom = 1;

    this.maxHp = sp.baseHp + geneHp;
    this.hp = this.maxHp;
    this.shieldHp = 0;
    this.stamina = 100;
    this.solarCharge = 40;
    this.chloroplastTimer = 18;
    this.overdriveTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.coyoteInvuln = 0;
    this.siphonCooldown = 0;
    this.overchargeHeld = 0;

    this.xp = 0;
    this.xpNext = 80;
    this.level = 1;
    this.wave = 1;
    this.waveTimer = 0;
    this.score = 0;
    this.comboMult = 1;
    this.comboTimer = 0;
    this.dayPhase = 0.25;
    this.cloudCover = false;
    this.bossDarkness = 0;
    this.siltCloudTimer = 0;
    this.tutorialStep = isDemo ? 99 : 0;

    // Reset Blueprint combat & science states
    this.feverGauge = 0;
    this.feverTimer = 0;
    this.latchPredatorId = null;
    this.latchBoss = false;
    this.latchTimer = 0;
    this.tailWhipTimer = 0;
    this.digestStomachTimer = 0;
    this.rareHarvestFlash = null;
    this.rareShownThisRun.clear();
    this.highlightRing = [];
    this.highlightSavedClip = [];
    this.quadratVouchers = [];
    this.fluorometerReading = null;
    this.phLevel = this.saveData.activeAscension.includes('thermal_acidification') ? 7.75 : 8.1;
    this.oxygenMgL = 7.4;

    this.contracts = MICRO_CONTRACT_TEMPLATES.slice()
      .sort(() => this.rng.next() - 0.5)
      .slice(0, 3)
      .map((tpl) => ({ ...tpl, progress: 0, completed: false }));

    this.upgradeStacks = {};
    this.evolvedParts.clear();
    if (this.saveData.starterPartId && !isDemo) {
      this.evolvedParts.add(this.saveData.starterPartId);
    }
    this.growthStage = 1;
    this.biomassMg = 45;
    this.feedingStreak = 0;
    this.feedingStreakTimer = 0;
    this.bellyLoad = 0;
    this.shotCounter = 0;
    this.sprintTimeLeft = mode === 'daily_sprint' ? 180 : null;
    this.tidalTimer = 0;
    this.tidalSurgeActive = false;
    this.dietDominantTimer = 0;
    this.dietMasteryAura = null;
    this.inspectedCreature = null;
    this.maxShieldHp = this.evolvedParts.has('nautilus_shell') ? 100 : 60;
    this.dietCounters = { jelly: 0, shell: 0, algae: 0, abyss: 0 };
    this.dietMorph = 'balanced';
    this.harpoonSnoutTimer = 1.5;
    this.crystalDomeTimer = 4.5;
    this.metamorphFlashTimer = 0;
    this.glowVeinsPulse = 0;
    this.eatenCounts = {};
    this.relics = [];
    this.toasts = [];
    this.stats = this.createEmptyStats();
    this.ghostSamples = [];
    this.ghostTimer = 0;
    this.ghostPlaybackIdx = 0;

    const pal = SKIN_PALETTES.find((p) => p.id === this.saveData.selectedPalette);
    this.colorHistory = pal && pal.id !== 'reef_default' ? [...pal.colors] : [sp.primaryColor, sp.secondaryColor, sp.accentColor];
    const initTrait = STOLEN_TRAITS[sp.initialTrait];
    const ammoMult = (1 + (this.saveData.geneLevels.dna_ammo ?? 0) * 0.2) * (this.evolvedParts.has('cone_quiver') ? 1.4 : 1);
    this.slots = [
      {
        traitId: sp.initialTrait,
        ammo: Math.round(initTrait.ammoMax * ammoMult),
        maxAmmo: Math.round(initTrait.ammoMax * ammoMult),
        locked: false,
        shiny: false,
        potency: 1,
        cooldownTimer: 0,
      },
    ];
    this.activeSlotIdx = 0;

    if (mode === 'daily' || mode === 'daily_sprint') {
      const mod = DAILY_MODIFIERS[seed % DAILY_MODIFIERS.length];
      this.activeModifier = mode === 'daily_sprint' ? '3-Min Turbo Sprint' : mod.name;
      this.doubleSunbeams = mod.id === 'double_sunbeams' || mode === 'daily_sprint';
    } else {
      this.activeModifier = mode === 'pacifist' ? 'Solar Grazing' : mode === 'boss_rush' ? 'Boss Rush' : mode === 'lab' ? 'Sandbox Lab' : '';
      this.doubleSunbeams = mode === 'pacifist';
    }

    const world = generateWorld(seed, this.doubleSunbeams, this.saveData.restoredReefCount);
    this.features = world.features;
    this.sunbeams = world.sunbeams;
    this.currents = world.currents;
    this.parallaxProps = world.parallaxProps;
    this.fluidVx.fill(0);
    this.fluidVy.fill(0);
    this.dyeGrid.fill(0);
    this.shockwave.pulse = 0;
    this.sonarPulse = 0;
    this.rosStress = 0;

    this.prey = [];
    this.predators = [];
    this.rivalSlugs = [];
    this.baitballs = [];
    this.dashGhosts = [];
    this.boss = null;
    this.polyps = [];
    this.decoys = [];
    this.lightningBolts = [];
    this.mucusWake = [];
    this.digestOrbs = [];

    for (const p of this.projectiles) p.active = false;
    for (const pt of this.particles) pt.active = false;
    for (const t of this.texts) t.active = false;
    for (const d of this.decals) d.active = false;

    this.rebuildMorphology();

    // Ambient critters scale with restoredReefCount inside Title Sanctuary!
    const critterCount = 26 + Math.min(30, this.saveData.restoredReefCount * 6);
    this.critters = Array.from({ length: critterCount }, () => ({
      kind: this.rng.next() > 0.35 ? 'clownfish' : 'seahorse',
      x: this.rng.range(140, WORLD_WIDTH - 140),
      y: this.rng.range(100, 1600),
      vx: this.rng.range(-45, 45),
      vy: this.rng.range(-20, 20),
      phase: this.rng.range(0, 6.28),
      color: this.rng.next() > 0.35 ? '#fb923c' : '#facc15',
    }));

    // 30-Second Opening Dopamine Sprint Trail directly ahead of spawn
    if (!isDemo) {
      for (let i = 0; i < 12; i++) {
        const ang = (i * 0.25) - 0.8;
        const dist = 110 + i * 58;
        const traitPick: StolenTraitId | 'krill' = i === 3 ? 'moon_jelly' : i === 7 ? 'manowar' : i === 11 ? 'fire_anemone' : 'krill';
        this.prey.push({
          id: this.nextEntityId++,
          traitId: traitPick,
          x: Math.max(80, Math.min(WORLD_WIDTH - 80, this.px + Math.cos(ang) * dist)),
          y: Math.max(80, Math.min(WORLD_HEIGHT - 80, this.py + Math.sin(ang) * 45)),
          vx: 0,
          vy: 0,
          radius: traitPick === 'krill' ? 10 : 17,
          hp: 10,
          maxHp: 10,
          shiny: i === 11,
          isMimic: false,
          mimicRevealed: false,
          retractedTimer: 0,
          pulsePhase: i * 0.6,
          guardAngle: 0,
          hasGuard: false,
          alive: true,
        });
      }
    }

    for (let i = 0; i < 48; i++) {
      this.spawnPrey();
    }
    const initPredCount = mode === 'pacifist' ? 8 : isDemo ? 7 : 10;
    for (let i = 0; i < initPredCount; i++) {
      this.spawnPredator();
    }

    // Spawn 9 AI Rival Nudibranch Competitors for live .io Reef Food-Chain Arena
    for (let r = 0; r < 9; r++) {
      this.spawnRivalSlug(r, isDemo ? 50 : 40 + r * 28);
    }

    // Spawn 3 Schooling Boid Baitballs (16 shimmering silver anchovies each)
    for (let s = 0; s < 3; s++) {
      const cx = this.rng.range(450, WORLD_WIDTH - 450);
      const cy = this.rng.range(240, 1550);
      for (let b = 0; b < 16; b++) {
        this.baitballs.push({
          x: cx + this.rng.range(-55, 55),
          y: cy + this.rng.range(-55, 55),
          vx: this.rng.range(-40, 40),
          vy: this.rng.range(-40, 40),
          schoolId: s,
          color: b % 3 === 0 ? '#7dd3fc' : '#e2e8f0',
        });
      }
    }

    if (mode === 'boss_rush') {
      this.spawnBoss('crown_titan');
    }

    if (this.is3DView) {
      this.view3d.resetCameraToWorldAngle(this.pAngle, this.px, this.py);
    }

    this.emitHud();
  }

  private spawnRivalSlug(profileIdx: number, startMg: number): void {
    const prof = RIVAL_SLUG_PROFILES[profileIdx % RIVAL_SLUG_PROFILES.length];
    const rx = this.rng.range(220, WORLD_WIDTH - 220);
    const ry = this.rng.range(180, WORLD_HEIGHT - 280);
    const level = Math.max(1, Math.min(18, Math.floor(startMg / 35) + 1));
    const segCount = Math.min(18, 7 + level);
    const angle = this.rng.range(0, Math.PI * 2);
    const spine: SpineNode[] = [];
    for (let i = 0; i < segCount; i++) {
      spine.push({ x: rx - Math.cos(angle) * i * 11, y: ry - Math.sin(angle) * i * 11, angle });
    }
    this.rivalSlugs.push({
      id: `rival_${profileIdx}_${this.nextEntityId++}`,
      name: prof.name,
      scientific: prof.scientific,
      archetype: prof.archetype,
      traitId: prof.traitId,
      x: rx,
      y: ry,
      vx: Math.cos(angle) * 140,
      vy: Math.sin(angle) * 140,
      angle,
      biomassMg: startMg,
      level,
      hp: 85 + level * 14,
      maxHp: 85 + level * 14,
      radius: Math.min(34, 15 + level * 0.9),
      primaryColor: prof.primary,
      secondaryColor: prof.secondary,
      spine,
      dashTimer: 0,
      dashCooldown: this.rng.range(1, 3),
      hitFlash: 0,
      respawnTimer: 0,
      alive: true,
    });
  }

  private getGrowthStageForLevel(lvl: number): GrowthStage {
    if (lvl >= 20) return 5;
    if (lvl >= 13) return 4;
    if (lvl >= 8) return 3;
    if (lvl >= 4) return 2;
    return 1;
  }

  private getPredatorThreatTier(pr: PredatorEntity): ThreatTier {
    if (this.growthStage >= 5 && pr.radius <= 30) return 'swallow';
    if (this.growthStage >= 4 && pr.radius <= 24) return 'swallow';
    if (
      pr.kind === 'nemesis' ||
      pr.kind === 'mantis_shrimp' ||
      pr.hp > this.maxHp * 1.45 ||
      (this.growthStage === 1 && pr.hp > 95)
    ) {
      return 'apex';
    }
    return 'fight';
  }

  private updateDietMorph(): void {
    const { jelly, shell, algae, abyss } = this.dietCounters;
    const total = jelly + shell + algae + abyss;
    if (total < 3) {
      this.dietMorph = 'balanced';
      return;
    }
    const entries: Array<[DietMorphType, number]> = [
      ['neon_glass', jelly],
      ['chitin_plates', shell],
      ['emerald_veins', algae],
      ['obsidian_abyss', abyss],
    ];
    entries.sort((a, b) => b[1] - a[1]);
    this.dietMorph = entries[0][1] >= total * 0.36 ? entries[0][0] : 'balanced';
  }

  private rebuildMorphology(): void {
    const stageSegs =
      this.growthStage === 1
        ? 7 + Math.min(2, this.level - 1)
        : this.growthStage === 2
        ? 11 + Math.min(2, this.level - 4)
        : this.growthStage === 3
        ? 14 + Math.min(3, this.level - 8)
        : this.growthStage === 4
        ? 18 + Math.min(4, this.level - 13)
        : Math.min(26, 22 + Math.floor((this.level - 20) * 0.5));
    const segCount = stageSegs;
    const prev = this.spine;
    this.spine = [];
    for (let i = 0; i < segCount; i++) {
      if (prev[i]) {
        this.spine.push({ ...prev[i] });
      } else {
        this.spine.push({
          x: this.px - i * 11,
          y: this.py,
          angle: this.pAngle,
        });
      }
    }

    const extraCerata = (this.upgradeStacks.more_cerata ?? 0) * 2;
    const stagePairs = this.growthStage === 1 ? 1 : this.growthStage === 2 ? 3 : this.growthStage === 3 ? 5 : this.growthStage === 4 ? 7 : 9;
    const totalPairs = Math.min(11, stagePairs + Math.floor(extraCerata / 2));
    this.cerata = [];
    for (let p = 0; p < totalPairs; p++) {
      const segIdx = Math.min(segCount - 2, 2 + p);
      const slot = this.slots[p % Math.max(1, this.slots.length)];
      const trait = slot ? STOLEN_TRAITS[slot.traitId] : STOLEN_TRAITS.manowar;
      for (const side of [-1, 1] as const) {
        const node = this.spine[segIdx];
        this.cerata.push({
          segIdx,
          side,
          x: node.x,
          y: node.y,
          px: node.x,
          py: node.y,
          shape: trait.cerataShape,
          color: trait.color,
          glowColor: trait.glowColor,
          scale: 1,
        });
      }
    }
  }

  setPaused(p: boolean): void {
    this.paused = p;
    if (!p) this.photoMode = false;
  }

  togglePhotoMode(): void {
    this.photoMode = !this.photoMode;
    this.emitHud();
  }

  toggleSlotLock(idx: number): void {
    if (this.slots[idx]) {
      this.slots[idx].locked = !this.slots[idx].locked;
      this.audio.playUiClick();
      this.emitHud();
    }
  }

  selectSlot(idx: number): void {
    if (this.slots[idx]) {
      this.activeSlotIdx = idx;
      this.audio.playUiClick();
      this.emitHud();
    }
  }

  private rollEvolutionChoices(): EvolutionUpgradeDef[] {
    const available = EVOLUTION_UPGRADES.filter(
      (u) => (this.upgradeStacks[u.id] ?? 0) < u.maxStacks && (!u.partId || !this.evolvedParts.has(u.partId))
    );
    const unownedParts = available.filter((u) => !!u.partId).sort(() => Math.random() - 0.5);
    const others = available.filter((u) => !u.partId).sort(() => Math.random() - 0.5);
    const picks: EvolutionUpgradeDef[] = [];
    if (unownedParts.length > 0) picks.push(unownedParts[0]);
    if (unownedParts.length > 1) picks.push(unownedParts[1]);
    for (const cand of [...others, ...unownedParts.slice(2)]) {
      if (picks.length >= 3) break;
      if (!picks.some((x) => x.id === cand.id)) picks.push(cand);
    }
    return picks.slice(0, 3);
  }

  rerollEvolutionChoices(): EvolutionUpgradeDef[] {
    this.biomassMg = Math.max(20, Math.round(this.biomassMg * 0.92));
    this.xp = Math.max(0, this.xp - Math.round(this.xpNext * 0.15));
    this.audio.playUiClick();
    const picks = this.rollEvolutionChoices();
    this.emitHud();
    return picks;
  }

  applyEvolutionUpgrade(upgradeId: string, silentAuto = false): void {
    this.upgradeStacks[upgradeId] = (this.upgradeStacks[upgradeId] ?? 0) + 1;
    const def = EVOLUTION_UPGRADES.find((u) => u.id === upgradeId);
    if (def?.partId) {
      this.evolvedParts.add(def.partId);
    }
    if (upgradeId === 'aposematic_armor') {
      this.maxHp += 25;
      this.hp = Math.min(this.maxHp, this.hp + 25);
    }
    if (upgradeId === 'part_nautilus_shell') {
      this.maxShieldHp += 40;
      this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 40);
    }
    if (upgradeId === 'part_cone_quiver') {
      for (const s of this.slots) {
        s.maxAmmo = Math.round(s.maxAmmo * 1.4);
        s.ammo = s.maxAmmo;
      }
    }
    if (upgradeId === 'more_cerata' || def?.partId) {
      this.rebuildMorphology();
    }
    this.stats.timeline.push({
      wave: this.wave,
      timeSec: Math.round(this.stats.durationSec),
      event: def?.title ?? upgradeId,
      color: '#22d3ee',
    });
    this.paused = false;
    this.coyoteInvuln = Math.max(this.coyoteInvuln, silentAuto ? 0.65 : 1.5);
    this.targetZoom = this.getStageBaseZoom();
    if (silentAuto) {
      this.spawnRing(this.px, this.py, '#22d3ee', 28);
      this.spawnFloatingText(this.px, this.py - 34, `+ ${def?.title ?? 'Mutation'}`, '#67e8f9', 1.05);
      this.pushToast('Auto-Evolved', `${def?.title ?? upgradeId} grafted!`, 'discovery');
    }
    this.audio.playEvolutionFanfare();
    this.emitHud();
  }

  private getStageBaseZoom(): number {
    if (this.growthStage === 1) return 1.12;
    if (this.growthStage === 2) return 0.98;
    if (this.growthStage === 3) return 0.88;
    if (this.growthStage === 4) return 0.78;
    return 0.7;
  }

  // Lab Sandbox spawners
  labSpawnPrey(traitId: StolenTraitId, shiny = false): void {
    const angle = this.rng.range(0, Math.PI * 2);
    const x = Math.max(80, Math.min(WORLD_WIDTH - 80, this.px + Math.cos(angle) * 180));
    const y = Math.max(80, Math.min(WORLD_HEIGHT - 80, this.py + Math.sin(angle) * 180));
    const def = STOLEN_TRAITS[traitId];
    this.prey.push({
      id: this.nextEntityId++,
      traitId,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 17,
      hp: 20,
      maxHp: 20,
      shiny,
      isMimic: false,
      mimicRevealed: false,
      retractedTimer: 0,
      pulsePhase: 0,
      guardAngle: 0,
      hasGuard: false,
      alive: true,
    });
    this.pushToast('Lab Spawn', `${shiny ? 'Shiny ' : ''}${def.name}`, 'discovery');
  }

  labSpawnBoss(kind: BossKind): void {
    this.spawnBoss(kind);
  }

  // Input handlers
  handleKeyDown(code: string): void {
    this.keys.add(code);
    if (this.demoMode) return;
    if (code === 'KeyV') {
      this.toggle3DView();
      return;
    }
    if (code === 'KeyG') {
      this.setQuadratMode(!this.quadratMode);
      return;
    }
    if (code === 'KeyQ') {
      this.tryToggleLatch();
      return;
    }
    if (code === 'Space' || code === 'ShiftLeft') {
      if (this.latchPredatorId !== null || this.latchBoss) {
        this.latchPredatorId = null;
        this.latchBoss = false;
      }
      this.dashBuffer = 0.2;
    }
    if (code === 'KeyE') {
      this.triggerSmartSpecialAction();
      return;
    }
    if (code === 'KeyR') this.triggerChimeraUltimate();
    if (code === 'KeyF') this.triggerSiphonBeam();
    if (code === 'Digit1') this.selectSlot(0);
    if (code === 'Digit2') this.selectSlot(1);
    if (code === 'Digit3') this.selectSlot(2);
    if (code === 'Escape' || code === 'KeyP') {
      this.callbacks.onPauseRequest();
    }
  }

  handleKeyUp(code: string): void {
    this.keys.delete(code);
  }

  handleMouseMove(x: number, y: number): void {
    this.mouseScreen.x = x;
    this.mouseScreen.y = y;
  }

  handleMouseDown(button: number): void {
    this.audio.unlock();
    if (button === 0) {
      if (this.quadratMode && !this.demoMode && !this.paused) {
        this.captureQuadratVoucher();
      } else if (this.settings.researchMode && !this.demoMode && !this.paused) {
        this.inspectAtScreen(this.mouseScreen.x, this.mouseScreen.y);
      }
      this.mouseScreen.down = true;
    }
    if (button === 2) {
      this.mouseScreen.rightDown = true;
      if (!this.demoMode && !this.paused) {
        this.triggerSmartSpecialAction();
      }
    }
  }

  triggerSmartSpecialAction(): void {
    // 2-Button Mastery: Latch if near eligible target -> else Chimera Burst -> else Overdrive -> else Siphon
    const nearLatch =
      (this.boss && this.boss.alive && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < this.boss.radius + 78) ||
      this.predators.some(
        (pr) =>
          pr.alive &&
          pr.deathAnim <= 0 &&
          Math.hypot(pr.x - this.px, pr.y - this.py) < pr.radius + 75 &&
          (!!pr.statuses.paralysis || !!pr.statuses.chill || pr.radius >= 22)
      );
    if (nearLatch && this.latchPredatorId === null && !this.latchBoss) {
      this.tryToggleLatch();
      return;
    }
    if (this.slots.length >= 2) {
      this.triggerChimeraUltimate();
      return;
    }
    if (this.solarCharge >= 45 && this.overdriveTimer <= 0) {
      this.triggerOverdrive();
      return;
    }
    this.triggerSiphonBeam();
  }

  handleMouseUp(button: number): void {
    if (button === 0) {
      if (this.overchargeHeld >= 0.65 && !this.demoMode && !this.paused) {
        this.firePrimaryWeapon(true);
      }
      this.overchargeHeld = 0;
      this.mouseScreen.down = false;
    }
    if (button === 2) this.mouseScreen.rightDown = false;
  }

  tryToggleLatch(): void {
    if (this.latchPredatorId !== null || this.latchBoss) {
      this.latchPredatorId = null;
      this.latchBoss = false;
      return;
    }
    // Find nearest stunned or large predator or boss within 105px
    if (this.boss && this.boss.alive && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < this.boss.radius + 78) {
      this.latchBoss = true;
      this.latchTimer = 3.5;
      this.stats.latches++;
      this.unlockAchievement('parasite_rider');
      this.audio.playLatch();
      this.spawnFloatingText(this.px, this.py - 28, 'RADULAR LATCH!', '#fb7185', 1.2);
      return;
    }
    for (const pr of this.predators) {
      if (!pr.alive || pr.deathAnim > 0) continue;
      const d = Math.hypot(pr.x - this.px, pr.y - this.py);
      const isEligible = !!pr.statuses.paralysis || !!pr.statuses.chill || pr.radius >= 22;
      if (d < pr.radius + 75 && isEligible) {
        this.latchPredatorId = pr.id;
        this.latchTimer = 3.2;
        this.stats.latches++;
        this.unlockAchievement('parasite_rider');
        this.audio.playLatch();
        this.spawnFloatingText(this.px, this.py - 28, 'RADULAR LATCH!', '#fb7185', 1.15);
        this.advanceContract('radular_drain', 1);
        return;
      }
    }
  }

  setTouchMove(x: number, y: number, active: boolean): void {
    this.touchMove = { x, y, active };
  }

  setTouchAim(x: number, y: number, active: boolean): void {
    this.touchAim = { x, y, active };
  }

  triggerDash(): void {
    this.dashBuffer = 0.2;
  }

  triggerOverdrive(): void {
    if (this.solarCharge >= 45 && this.overdriveTimer <= 0) {
      this.solarCharge -= 45;
      this.overdriveTimer = 7.5;
      this.audio.playSolarChord();
      this.spawnFloatingText(this.px, this.py - 32, 'PHOTOSYNTHETIC OVERDRIVE!', '#4ade80', 1.25);
      if ((this.upgradeStacks.photo_efficiency ?? 0) > 0 || this.slots.some((s) => s.traitId === 'golden_kelp')) {
        this.decoys.push({
          x: this.px + 30,
          y: this.py,
          angle: this.pAngle,
          life: 6.5,
          color: this.colorHistory[0] ?? '#4ade80',
        });
      }
    }
  }

  triggerSiphonBeam(): void {
    if (this.siphonCooldown > 0) return;
    const range = 340 + (this.upgradeStacks.toxic_mucus ?? 0) * 70;
    let best: PredatorEntity | null = null;
    let bestDist = range;
    for (const pr of this.predators) {
      if (!pr.alive || pr.deathAnim > 0) continue;
      const isStunned = !!pr.statuses.paralysis || !!pr.statuses.blind || pr.state === 'stunned';
      const d = Math.hypot(pr.x - this.px, pr.y - this.py);
      if (d < bestDist && (isStunned || !best)) {
        best = pr;
        bestDist = d;
      }
    }
    if (!best) return;
    this.siphonCooldown = 3.2;
    const drain = best.statuses.paralysis ? 38 : 20;
    this.damagePredator(best, drain, 'siphon');
    const heal = Math.round(drain * 0.65);
    this.hp = Math.min(this.maxHp, this.hp + heal);
    this.stats.siphonEnergy += heal;
    this.lightningBolts.push({
      points: this.buildJaggedPoints(this.px, this.py, best.x, best.y),
      color: '#f43f5e',
      life: 0.35,
      maxLife: 0.35,
    });
    this.spawnFloatingText(this.px, this.py - 28, `+${heal} SIPHON`, '#fb7185', 1.1);
    this.audio.playShoot('box_jelly', 0);
  }

  triggerChimeraUltimate(): void {
    if (this.slots.length < 2) return;
    const unlockedSlots = this.slots.filter((s) => !s.locked);
    if (unlockedSlots.length === 0) return;

    // Consume unlocked slots for a massive Chimera Ultimate burst!
    const traitsUsed = unlockedSlots.map((s) => s.traitId);
    this.slots = this.slots.filter((s) => s.locked);
    if (this.slots.length === 0) {
      const sp = STARTING_SPECIES.find((s) => s.id === this.speciesId) ?? STARTING_SPECIES[0];
      const def = STOLEN_TRAITS[sp.initialTrait];
      this.slots.push({
        traitId: sp.initialTrait,
        ammo: def.ammoMax,
        maxAmmo: def.ammoMax,
        locked: false,
        shiny: false,
        potency: 1,
        cooldownTimer: 0,
      });
    }
    this.activeSlotIdx = 0;

    this.addShake(14, 0.35);
    this.hitStopTimer = 0.055;
    this.killCamTimer = 0.42;
    this.targetZoom = 1.18;
    this.audio.playBossSpawn();
    this.spawnFloatingText(this.px, this.py - 40, 'CHIMERA SYNTHESIS!', '#fbbf24', 1.45);
    if (this.highlightRing.length > 4) {
      this.highlightSavedClip = [...this.highlightRing];
    }

    this.spawnRing(this.px, this.py, '#22d3ee', 28);
    this.spawnRing(this.px, this.py, '#fbbf24', 20);
    for (const pr of this.predators) {
      if (!pr.alive || pr.deathAnim > 0) continue;
      if (Math.hypot(pr.x - this.px, pr.y - this.py) < 520) {
        this.damagePredator(pr, 130 * traitsUsed.length, 'chimera');
        pr.statuses.paralysis = 2.5;
        pr.statuses.burn = 3.5;
        this.lightningBolts.push({
          points: this.buildJaggedPoints(this.px, this.py, pr.x, pr.y),
          color: '#fbbf24',
          life: 0.4,
          maxLife: 0.4,
        });
      }
    }
    if (this.boss && this.boss.alive && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < 560) {
      this.damageBoss(165 * traitsUsed.length, 'chimera');
    }
    this.rebuildMorphology();
  }

  private addFever(amount: number): void {
    if (this.demoMode || this.feverTimer > 0) return;
    this.feverGauge = Math.min(100, this.feverGauge + amount);
    if (this.feverGauge >= 100) {
      this.feverGauge = 0;
      this.feverTimer = 8.0;
      this.audio.playFeverErupt();
      this.addShake(9, 0.25);
      this.spawnRing(this.px, this.py, '#fb7185', 26);
      this.spawnFloatingText(this.px, this.py - 36, 'APOSEMATIC FEVER! (2x DMG)', '#f43f5e', 1.35);
    }
  }

  private advanceContract(kind: MicroContract['kind'], amount: number): void {
    if (this.demoMode) return;
    for (const c of this.contracts) {
      if (c.completed || c.kind !== kind) continue;
      c.progress = Math.min(c.target, c.progress + amount);
      if (c.progress >= c.target) {
        c.completed = true;
        this.stats.contractsCompleted++;
        this.score += 350;
        this.callbacks.onUnlockProgress((prev) => ({
          ...prev,
          dnaCurrency: prev.dnaCurrency + c.rewardDna,
        }));
        this.pushToast('Field Contract Complete!', `${c.title} (+${c.rewardDna} DNA & Rare Bloom)`, 'achievement');
        // Spawn a reward shiny jelly right near player!
        const rareId = this.rng.pick(['box_jelly', 'cone_snail', 'sea_angel'] as StolenTraitId[]);
        this.prey.push({
          id: this.nextEntityId++,
          traitId: rareId,
          x: Math.max(80, Math.min(WORLD_WIDTH - 80, this.px + 120)),
          y: Math.max(80, Math.min(WORLD_HEIGHT - 80, this.py - 40)),
          vx: 0,
          vy: 0,
          radius: 19,
          hp: 20,
          maxHp: 20,
          shiny: true,
          isMimic: false,
          mimicRevealed: false,
          retractedTimer: 0,
          pulsePhase: 0,
          guardAngle: 0,
          hasGuard: false,
          alive: true,
        });
      }
    }
  }

  private step(dt: number): void {
    this.simTime += dt;
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      return;
    }

    if (!this.demoMode) {
      this.stats.durationSec += dt;
      if (this.sprintTimeLeft !== null) {
        this.sprintTimeLeft -= dt;
        if (this.sprintTimeLeft <= 0) {
          this.sprintTimeLeft = 0;
          this.endRun('3-Min Sprint Complete');
          return;
        }
      }
    }

    // Tidal Surge 90s Arena Cycle
    this.tidalTimer = (this.tidalTimer + dt) % 90;
    this.tidalSurgeActive = !this.demoMode && this.tidalTimer >= 72;

    // Day/Night & Cloud Cover cycle
    this.dayPhase = (this.dayPhase + dt * 0.0085) % 1;
    this.cloudTimer -= dt;
    if (this.cloudTimer <= 0) {
      this.cloudCover = !this.cloudCover;
      this.cloudTimer = this.cloudCover ? 16 : 36;
      if (this.cloudCover && !this.demoMode && this.settings.researchMode) {
        this.pushToast('Cloud Cover', 'Sunbeams dimmed — rely on Solar Charge & bioluminescence', 'warning');
      }
    }

    // Combo, Feeding Streak, Belly Load & Timers
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboMult = 1;
    }
    if (this.feedingStreakTimer > 0) {
      this.feedingStreakTimer -= dt;
      if (this.feedingStreakTimer <= 0) {
        this.feedingStreak = 0;
      }
    }
    if (this.bellyLoad > 0) {
      this.bellyLoad = Math.max(0, this.bellyLoad - dt * 0.25);
    }
    if (this.acidVentDebuffTimer > 0) {
      this.acidVentDebuffTimer = Math.max(0, this.acidVentDebuffTimer - dt);
    }
    if (this.dietMorph !== 'balanced' && !this.demoMode) {
      this.dietDominantTimer += dt;
      if (this.dietDominantTimer >= 30 && !this.dietMasteryAura) {
        const auraMap: Record<DietMorphType, string | null> = {
          balanced: null,
          neon_glass: 'Pelagic Glass Aura (+15% Speed)',
          chitin_plates: 'Armored Shell Aura (+15% Armor)',
          emerald_veins: 'Solar Symbiont Aura (+Solar Regen)',
          obsidian_abyss: 'Abyssal Shadow Aura (+15% Crit)',
        };
        this.dietMasteryAura = auraMap[this.dietMorph];
        if (this.dietMasteryAura) {
          this.spawnFloatingText(this.px, this.py - 38, this.dietMasteryAura.toUpperCase(), '#fde047', 1.2);
          this.audio.playEvolutionFanfare();
        }
      }
    } else {
      this.dietDominantTimer = Math.max(0, this.dietDominantTimer - dt * 0.5);
    }
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.dashBuffer > 0) this.dashBuffer -= dt;
    if (this.coyoteInvuln > 0) this.coyoteInvuln -= dt;
    if (this.siphonCooldown > 0) this.siphonCooldown -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt * 4;
    if (this.chompAnim > 0) this.chompAnim -= dt * 4;
    if (this.seaAngelBoost > 0) this.seaAngelBoost -= dt;
    if (this.combVisionTimer > 0) this.combVisionTimer -= dt;
    if (this.siltCloudTimer > 0) this.siltCloudTimer -= dt;
    if (this.aggroResetTimer > 0) this.aggroResetTimer -= dt;
    if (this.metamorphFlashTimer > 0) this.metamorphFlashTimer = Math.max(0, this.metamorphFlashTimer - dt);
    if (this.glowVeinsPulse > 0) this.glowVeinsPulse = Math.max(0, this.glowVeinsPulse - dt * 1.4);

    if (this.overdriveTimer > 0) {
      this.overdriveTimer -= dt;
    }

    // Fever, Latch, Tail Whip & Eversible Stomach timers
    if (this.feverTimer > 0) this.feverTimer = Math.max(0, this.feverTimer - dt);
    if (this.tailWhipTimer > 0) this.tailWhipTimer = Math.max(0, this.tailWhipTimer - dt);
    if (this.rareHarvestFlash) {
      this.rareHarvestFlash.timer -= dt;
      if (this.rareHarvestFlash.timer <= 0) this.rareHarvestFlash = null;
    }
    if (this.digestStomachTimer > 0) {
      this.digestStomachTimer = Math.max(0, this.digestStomachTimer - dt);
      this.hp = Math.min(this.maxHp, this.hp + 4.5 * dt);
    }

    // Chloroplast decay (Metabolic Tension: accelerates in abyssal darkness)
    if (this.chloroplastTimer > 0) {
      const depthDecay = this.py > 1600 && !this.inSunbeam ? 1.55 : 1.0;
      this.chloroplastTimer = Math.max(0, this.chloroplastTimer - dt * depthDecay);
    }

    // Diel Vertical Migration (Twilight Dusk Feeding Frenzy)
    const wasDiel = this.dielFrenzyActive;
    const ascNocturnal = this.saveData.activeAscension.includes('nocturnal_bloom');
    this.dielFrenzyActive = (this.dayPhase >= 0.56 && this.dayPhase <= 0.78) || ascNocturnal;
    if (this.dielFrenzyActive && !wasDiel && !this.demoMode && this.settings.researchMode) {
      this.pushToast('Diel Vertical Migration!', 'Deep-sea comb jellies & sea angels surge upward!', 'discovery');
    }
    if (this.dielFrenzyActive) {
      this.dielSpawnTimer -= dt;
      if (this.dielSpawnTimer <= 0 && this.prey.filter((p) => p.alive).length < 62) {
        this.dielSpawnTimer = 2.4;
        const migratory = this.rng.pick(['comb_jelly', 'sea_angel', 'arctic_jelly', 'moon_jelly'] as StolenTraitId[]);
        this.prey.push({
          id: this.nextEntityId++,
          traitId: migratory,
          x: this.rng.range(120, WORLD_WIDTH - 120),
          y: Math.min(WORLD_HEIGHT - 120, this.py + 340),
          vx: this.rng.range(-22, 22),
          vy: -68, // Migrating upward toward surface!
          radius: 17,
          hp: 20,
          maxHp: 20,
          shiny: this.rng.next() < 0.16,
          isMimic: false,
          mimicRevealed: false,
          retractedTimer: 0,
          pulsePhase: 0,
          guardAngle: 0,
          hasGuard: false,
          alive: true,
        });
      }
    }

    // Deep-UV Micro-contract tick
    if (!this.demoMode && this.opticalFilter === 'uv_fluorescence' && getDepthMeters(this.py) >= 1500) {
      this.advanceContract('deep_uv', dt);
    }

    // Wave progression
    if (!this.demoMode && this.mode !== 'lab') {
      this.waveTimer += dt;
      const waveLen = this.mode === 'boss_rush' ? 40 : 28;
      if (this.waveTimer >= waveLen) {
        this.waveTimer = 0;
        this.wave++;
        this.stats.wave = Math.max(this.stats.wave, this.wave);
        this.onNewWave();
      }
    }

    if (this.shockwave.pulse > 0) this.shockwave.pulse = Math.max(0, this.shockwave.pulse - dt * 1.9);
    if (this.sonarPulse > 0) this.sonarPulse = Math.max(0, this.sonarPulse - dt * 1.15);
    if (this.radulaOut > 0) this.radulaOut = Math.max(0, this.radulaOut - dt * 4.5);

    // Mass Coral Spawning event in Shallows / Labyrinth
    this.coralSpawnTimer -= dt;
    if (this.coralSpawnTimer <= 0) {
      this.coralSpawnTimer = 55;
      if (this.py < 1500 && !this.demoMode) {
        if (this.settings.researchMode) {
          this.pushToast('Mass Coral Spawning', 'Gamete bundles illuminate the water column!', 'discovery');
        }
        for (let i = 0; i < 24; i++) {
          this.spawnParticle(
            this.px + this.rng.range(-420, 420),
            this.py + this.rng.range(-120, 220),
            this.rng.range(-14, 14),
            -this.rng.range(24, 52),
            this.rng.range(3, 5),
            '#f472b6',
            3.5,
            'oxygen'
          );
        }
      }
    }

    // Rebuild spatial hashes & 2D Eulerian fluid + chemical dye field
    this.rebuildSpatialHashes();
    this.stepFluidGrid(dt);

    // Update Player movement, rivals, boid baitballs & morphology
    this.updatePlayer(dt);
    this.updateMorphology(dt);
    this.updateFeaturesAndEnvironment(dt);
    this.updatePrey(dt);
    this.updateRivalSlugs(dt);
    this.updateBaitballs(dt);
    this.updateDashGhosts(dt);
    this.updatePredators(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updatePolypsAndDecoys(dt);
    this.updateParticles(dt);

    // Interactive PAM Fluorometer scanning
    if (this.fluorometerActive && !this.demoMode) {
      this.updateFluorometerReading();
    } else {
      this.fluorometerReading = null;
    }

    // Camera look-ahead + smooth stage-based zoom pullback
    const w = this.canvas2d.width / (this.settings.quality === 'battery' ? 1 : Math.min(2, window.devicePixelRatio || 1));
    const h = this.canvas2d.height / (this.settings.quality === 'battery' ? 1 : Math.min(2, window.devicePixelRatio || 1));
    const lookX = !this.demoMode ? (this.mouseScreen.x - w * 0.5) * 0.16 : 0;
    const lookY = !this.demoMode ? (this.mouseScreen.y - h * 0.5) * 0.16 : 0;
    this.camX += (this.px + lookX - this.camX) * Math.min(1, dt * 5.5);
    this.camY += (this.py + lookY - this.camY) * Math.min(1, dt * 5.5);

    const baseZoom = this.getStageBaseZoom();
    this.targetZoom = baseZoom;
    const desiredZoom = this.killCamTimer > 0 ? baseZoom * 1.18 : this.boss ? Math.min(baseZoom, 0.84) : baseZoom;
    this.camZoom += (desiredZoom - this.camZoom) * Math.min(1, dt * 3.8);

    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
    }

    // Audio adaptation with 4-biome crossfade
    const biome = getBiomeAtY(this.py);
    this.audio.update(
      dt,
      biome,
      this.inSunbeam,
      !!this.boss,
      this.hp < this.maxHp * 0.25,
      Math.min(1, this.py / WORLD_HEIGHT),
      this.feverTimer > 0
    );

    // Lightweight 6s Highlight Clip Capture (every 0.35s)
    if (!this.demoMode && !this.is3DView) {
      this.highlightRecTimer += dt;
      if (this.highlightRecTimer >= 0.35) {
        this.highlightRecTimer = 0;
        const src = this.webgl.isSupported() ? this.canvasGl : this.canvas2d;
        try {
          const thumb = document.createElement('canvas');
          thumb.width = 240;
          thumb.height = 135;
          const tctx = thumb.getContext('2d');
          if (tctx) {
            tctx.drawImage(src, 0, 0, 240, 135);
            this.highlightRing.push(thumb.toDataURL('image/jpeg', 0.55));
            if (this.highlightRing.length > 16) this.highlightRing.shift();
          }
        } catch {
          // Ignore snapshot issues
        }
      }
    }

    // Ghost recording (every 0.25s)
    if (!this.demoMode) {
      this.ghostTimer += dt;
      if (this.ghostTimer >= 0.25 && this.ghostSamples.length < 240) {
        this.ghostTimer = 0;
        this.ghostSamples.push({
          x: Math.round(this.px),
          y: Math.round(this.py),
          angle: Number(this.pAngle.toFixed(2)),
          colors: [...this.colorHistory.slice(0, 3)],
        });
      }
    } else if (this.saveData.ghostReplay.length > 0) {
      this.ghostPlaybackIdx = (this.ghostPlaybackIdx + dt * 4) % this.saveData.ghostReplay.length;
    }

    // Periodic HUD snapshot (20Hz so React stays buttery smooth)
    this.hudTimer += dt;
    if (this.hudTimer >= 0.05) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private rebuildSpatialHashes(): void {
    this.preyGrid.clear();
    for (const p of this.prey) {
      if (!p.alive) continue;
      const key = this.cellKey(p.x, p.y);
      let arr = this.preyGrid.get(key);
      if (!arr) {
        arr = [];
        this.preyGrid.set(key, arr);
      }
      arr.push(p);
    }
    this.predGrid.clear();
    for (const pr of this.predators) {
      if (!pr.alive || pr.deathAnim > 0) continue;
      const key = this.cellKey(pr.x, pr.y);
      let arr = this.predGrid.get(key);
      if (!arr) {
        arr = [];
        this.predGrid.set(key, arr);
      }
      arr.push(pr);
    }
  }

  private stepFluidGrid(dt: number): void {
    const N = this.fluidN;
    const damp = Math.pow(0.28, dt);
    for (let i = 0; i < N * N; i++) {
      this.fluidVx[i] *= damp;
      this.fluidVy[i] *= damp;
    }
    // Fade & inject chemical plume / dye advection channels
    const dFade = Math.max(0.85, 1 - dt * 0.42);
    for (let i = 0; i < this.dyeGrid.length; i++) {
      if (this.dyeGrid[i] > 0) {
        this.dyeGrid[i] = Math.floor(this.dyeGrid[i] * dFade);
      }
    }

    // Inject player Noctiluca bioluminescent wake into Blue channel
    this.addFluidImpulse(this.px, this.py, this.pvx * 0.45, this.pvy * 0.45);
    if (Math.hypot(this.pvx, this.pvy) > 95) {
      this.injectDye(this.px, this.py, 0, 0, this.dashTimer > 0 ? 185 : 95, 0);
    }
    // Prey emit amino-acid scent plumes (Red channel) for rhinophore tracking!
    for (let i = 0; i < this.prey.length; i += 2) {
      const p = this.prey[i];
      if (p.alive) this.injectDye(p.x, p.y, 125, p.traitId.includes('caulerpa') || p.traitId.includes('kelp') ? 110 : 0, 0, 0);
    }
    for (const f of this.features) {
      if (f.kind === 'thermal_vent' || f.kind === 'white_smoker') {
        this.addFluidImpulse(f.x, f.y, Math.sin(this.simTime * 2 + f.id) * 45, -160);
        this.injectDye(f.x, f.y, 0, 0, 0, f.kind === 'thermal_vent' ? 140 : 40);
      } else if (f.kind === 'whirlpool') {
        const ang = this.simTime * 2.5 + f.id;
        this.addFluidImpulse(f.x, f.y, Math.cos(ang) * 140, Math.sin(ang) * 140);
      }
    }
  }

  private addFluidImpulse(wx: number, wy: number, dvx: number, dvy: number): void {
    const N = this.fluidN;
    const gx = Math.max(0, Math.min(N - 1, Math.floor((wx / WORLD_WIDTH) * N)));
    const gy = Math.max(0, Math.min(N - 1, Math.floor((wy / WORLD_HEIGHT) * N)));
    const idx = gy * N + gx;
    this.fluidVx[idx] = Math.max(-420, Math.min(420, this.fluidVx[idx] + dvx));
    this.fluidVy[idx] = Math.max(-420, Math.min(420, this.fluidVy[idx] + dvy));
  }

  private injectDye(wx: number, wy: number, r: number, g: number, b: number, a: number): void {
    const N = this.dyeN;
    const gx = Math.max(0, Math.min(N - 1, Math.floor((wx / WORLD_WIDTH) * N)));
    const gy = Math.max(0, Math.min(N - 1, Math.floor((wy / WORLD_HEIGHT) * N)));
    const idx = (gy * N + gx) * 4;
    if (r > 0) this.dyeGrid[idx] = Math.min(255, this.dyeGrid[idx] + r);
    if (g > 0) this.dyeGrid[idx + 1] = Math.min(255, this.dyeGrid[idx + 1] + g);
    if (b > 0) this.dyeGrid[idx + 2] = Math.min(255, this.dyeGrid[idx + 2] + b);
    if (a > 0) this.dyeGrid[idx + 3] = Math.min(255, this.dyeGrid[idx + 3] + a);
  }

  private sampleFluid(wx: number, wy: number): { vx: number; vy: number } {
    const N = this.fluidN;
    const gx = Math.max(0, Math.min(N - 1, Math.floor((wx / WORLD_WIDTH) * N)));
    const gy = Math.max(0, Math.min(N - 1, Math.floor((wy / WORLD_HEIGHT) * N)));
    const idx = gy * N + gx;
    return { vx: this.fluidVx[idx], vy: this.fluidVy[idx] };
  }

  private cellKey(x: number, y: number): number {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    return (cx & 0xffff) | ((cy & 0xffff) << 16);
  }

  private queryPredatorsNear(x: number, y: number, radius: number): PredatorEntity[] {
    const out: PredatorEntity[] = [];
    const minCx = Math.floor((x - radius) / this.cellSize);
    const maxCx = Math.floor((x + radius) / this.cellSize);
    const minCy = Math.floor((y - radius) / this.cellSize);
    const maxCy = Math.floor((y + radius) / this.cellSize);
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = (cx & 0xffff) | ((cy & 0xffff) << 16);
        const bucket = this.predGrid.get(key);
        if (!bucket) continue;
        for (const pr of bucket) {
          if (Math.hypot(pr.x - x, pr.y - y) <= radius + pr.radius) {
            out.push(pr);
          }
        }
      }
    }
    return out;
  }

  private onNewWave(): void {
    if (this.wave === 10 && !this.saveData.endlessUnlocked) {
      this.callbacks.onUnlockProgress((prev) => ({ ...prev, endlessUnlocked: true }));
      this.pushToast('Endless Abyss Unlocked', 'Survived to Wave 10!', 'achievement');
    }
    // Spawn Apex Bosses at Waves 3, 6, 9, 12 (or every 3 waves)
    if (!this.boss && this.wave % 3 === 0) {
      const bossOrder: BossKind[] = ['crown_titan', 'abyssal_angler', 'goliath_box_jelly', 'kraken_juvenile'];
      const kind = bossOrder[(Math.floor(this.wave / 3) - 1) % bossOrder.length];
      this.spawnBoss(kind);
    } else if (this.wave % 2 === 0) {
      // Prey Migration event!
      const streamTrait = this.rng.pick(['moon_jelly', 'sea_nettle', 'manowar', 'comb_jelly'] as StolenTraitId[]);
      const sideX = this.rng.next() > 0.5 ? 200 : WORLD_WIDTH - 200;
      const baseY = Math.max(180, Math.min(WORLD_HEIGHT - 220, this.py + this.rng.range(-250, 250)));
      for (let i = 0; i < 6; i++) {
        this.prey.push({
          id: this.nextEntityId++,
          traitId: streamTrait,
          x: sideX + (sideX < 500 ? -i * 45 : i * 45),
          y: baseY + this.rng.range(-80, 80),
          vx: sideX < 500 ? 115 : -115,
          vy: 0,
          radius: 17,
          hp: 20,
          maxHp: 20,
          shiny: i === 2,
          isMimic: false,
          mimicRevealed: false,
          retractedTimer: 0,
          pulsePhase: i,
          guardAngle: 0,
          hasGuard: false,
          alive: true,
        });
      }
      this.pushToast('Prey Migration', `A glowing stream of ${STOLEN_TRAITS[streamTrait].name} crosses the reef!`, 'discovery');
    }

    // Replenish predators & prey
    while (this.prey.filter((p) => p.alive).length < 44) {
      this.spawnPrey();
    }
    const targetPreds = this.mode === 'pacifist' ? 10 + this.wave : Math.min(34, 10 + this.wave * 2);
    while (this.predators.filter((p) => p.alive).length < targetPreds) {
      this.spawnPredator();
    }
  }

  private updatePlayer(dt: number): void {
    const sp = STARTING_SPECIES.find((s) => s.id === this.speciesId) ?? STARTING_SPECIES[0];
    const geneSpeed = 1 + (this.saveData.geneLevels.dna_speed ?? 0) * 0.06;
    const activeCombos = this.getActiveCombos();

    let moveX = 0;
    let moveY = 0;

    if (this.is3DView && !this.demoMode) {
      let forward = 0;
      let strafe = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
      if (this.touchMove.active) {
        forward = -this.touchMove.y;
        strafe = this.touchMove.x;
      }
      const steered = this.view3d.computeSwimDelta(forward, strafe, dt);
      moveX = steered.wx;
      moveY = steered.wy;
    } else if (this.demoMode) {
      // Autonomous AI showcase nudibranch
      const targetPrey = this.prey.find((p) => p.alive);
      if (targetPrey) {
        const dx = targetPrey.x - this.px;
        const dy = targetPrey.y - this.py;
        const len = Math.hypot(dx, dy) || 1;
        moveX = dx / len;
        moveY = dy / len;
      } else {
        moveX = Math.cos(this.simTime * 0.6);
        moveY = Math.sin(this.simTime * 0.4);
      }
    } else {
      // Keyboard + Gamepad + Touch + Mouse-Follow
      const useArrows = this.settings.movementMode === 'arrows';
      if (!useArrows) {
        if (this.keys.has('KeyA') || (!this.settings.coopEnabled && this.keys.has('ArrowLeft'))) moveX -= 1;
        if (this.keys.has('KeyD') || (!this.settings.coopEnabled && this.keys.has('ArrowRight'))) moveX += 1;
        if (this.keys.has('KeyW') || (!this.settings.coopEnabled && this.keys.has('ArrowUp'))) moveY -= 1;
        if (this.keys.has('KeyS') || (!this.settings.coopEnabled && this.keys.has('ArrowDown'))) moveY += 1;
      } else {
        if (this.keys.has('ArrowLeft')) moveX -= 1;
        if (this.keys.has('ArrowRight')) moveX += 1;
        if (this.keys.has('ArrowUp')) moveY -= 1;
        if (this.keys.has('ArrowDown')) moveY += 1;
      }

      if ((this.settings.movementMode === 'mouse_follow' || this.settings.oneHandIoMode) && moveX === 0 && moveY === 0) {
        const worldMouse = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
        const dx = worldMouse.x - this.px;
        const dy = worldMouse.y - this.py;
        const dist = Math.hypot(dx, dy);
        if (dist > 26) {
          moveX = dx / dist;
          moveY = dy / dist;
        }
      }
      if (this.settings.oneHandIoMode && this.mouseScreen.down && this.dashCooldown <= 0 && this.stamina >= 28) {
        this.dashBuffer = 0.2;
      }

      if (this.touchMove.active) {
        moveX = this.touchMove.x;
        moveY = this.touchMove.y;
      }

      // HTML5 Gamepad API support with rumble haptics
      const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
      const pad0 = pads[0];
      if (pad0) {
        if (Math.abs(pad0.axes[0]) > 0.18) moveX = pad0.axes[0];
        if (Math.abs(pad0.axes[1]) > 0.18) moveY = pad0.axes[1];
        if (pad0.buttons[0]?.pressed || pad0.buttons[4]?.pressed) this.dashBuffer = 0.2;
        if (pad0.buttons[7]?.pressed || Math.hypot(pad0.axes[2] ?? 0, pad0.axes[3] ?? 0) > 0.35) {
          this.firePrimaryWeapon(false);
        }
      }
    }

    const mLen = Math.hypot(moveX, moveY);
    if (mLen > 1) {
      moveX /= mLen;
      moveY /= mLen;
    }

    // Tutorial progression
    if (!this.demoMode && this.tutorialStep === 0 && mLen > 0.2) {
      this.tutorialStep = 1;
    }

    // Stationary anchor check (3x faster Kleptoplasty in sunbeams)
    if (mLen < 0.08 && this.dashTimer <= 0) {
      this.stationaryTime += dt;
      this.anchored = this.stationaryTime > 0.45 && this.inSunbeam;
    } else {
      this.stationaryTime = 0;
      this.anchored = false;
    }

    // Jet Dash with input buffering & coyote i-frames
    const dashCdMax = sp.dashCooldown * Math.pow(0.8, this.upgradeStacks.hydrodynamic_dash ?? 0);
    if (this.dashBuffer > 0 && this.dashCooldown <= 0 && this.stamina >= 28) {
      this.dashBuffer = 0;
      this.stamina -= 28;
      this.dashCooldown = dashCdMax;
      this.dashTimer = 0.24;
      this.coyoteInvuln = 0.34;
      const dashAngle = this.is3DView
        ? this.view3d.getLookAngle2D()
        : mLen > 0.1
        ? Math.atan2(moveY, moveX)
        : this.pAngle;
      this.pvx = Math.cos(dashAngle) * 780;
      this.pvy = Math.sin(dashAngle) * 780;
      this.audio.playDash(0);
      const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
      const vib = (pads[0] as unknown as { vibrationActuator?: { playEffect?: (t: string, p: object) => void } } | undefined)?.vibrationActuator;
      vib?.playEffect?.('dual-rumble', { duration: 120, weakMagnitude: 0.4, strongMagnitude: 0.7 });
      for (let i = 0; i < 8; i++) {
        this.spawnParticle(
          this.px - Math.cos(dashAngle) * 18,
          this.py - Math.sin(dashAngle) * 18,
          this.rng.range(-40, 40),
          this.rng.range(-40, 40),
          this.rng.range(3, 6),
          '#e0f2fe',
          0.6,
          'bubble'
        );
      }
      // Mantis Clubs: Jet Dash triggers a shell-cracking sonic smash wave!
      if (this.evolvedParts.has('mantis_clubs')) {
        this.shockwave = { x: this.px, y: this.py, pulse: 1.0 };
        this.spawnRing(this.px, this.py, '#e879f9', 26);
        this.audio.playCavitationShock(0);
        for (const pr of this.queryPredatorsNear(this.px, this.py, 118)) {
          this.damagePredator(pr, 38, 'mantis_clubs');
          pr.statuses.paralysis = Math.max(pr.statuses.paralysis ?? 0, 1.4);
        }
        if (this.boss && this.boss.alive && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < this.boss.radius + 95) {
          this.damageBoss(42, 'mantis_clubs');
        }
      }
      if (this.tutorialStep === 2) this.tutorialStep = 3;
    }

    // Stamina regen
    this.stamina = Math.min(this.maxStamina, this.stamina + dt * 22);

    // Harpoon Snout: auto-fires armor-piercing golden stinger every 2s
    if (this.evolvedParts.has('harpoon_snout') && !this.demoMode && this.mode !== 'pacifist') {
      this.harpoonSnoutTimer -= dt;
      if (this.harpoonSnoutTimer <= 0) {
        const tgt = this.queryPredatorsNear(this.px, this.py, 440)[0] ?? (this.boss?.alive ? this.boss : null);
        if (tgt) {
          this.harpoonSnoutTimer = 2.0;
          const ha = Math.atan2(tgt.y - this.py, tgt.x - this.px);
          this.spawnProjectile(true, 'cone_snail', this.px, this.py, Math.cos(ha) * 620, Math.sin(ha) * 620, 42, 1.1, '#fbbf24', true);
          this.audio.playShoot('cone_snail', 0);
        }
      }
    }

    // Crystal Dome: periodic 360° stun shockwave every 6s
    if (this.evolvedParts.has('crystal_dome') && !this.demoMode && this.mode !== 'pacifist') {
      this.crystalDomeTimer -= dt;
      if (this.crystalDomeTimer <= 0) {
        this.crystalDomeTimer = 6.0;
        this.spawnRing(this.px, this.py, '#67e8f9', 30);
        this.audio.playSonarPing(0);
        for (const pr of this.queryPredatorsNear(this.px, this.py, 195)) {
          this.damagePredator(pr, 28, 'crystal_dome');
          pr.statuses.paralysis = Math.max(pr.statuses.paralysis ?? 0, 1.8);
        }
      }
    }

    // Electric Eel Tail: automatic tail zap arc every 1.8s
    if (this.evolvedParts.has('electric_eel_tail') && !this.demoMode && this.mode !== 'pacifist') {
      this.eelTailTimer -= dt;
      if (this.eelTailTimer <= 0) {
        const tgt = this.queryPredatorsNear(this.px, this.py, 210)[0];
        if (tgt) {
          this.eelTailTimer = 1.8;
          this.damagePredator(tgt, 32, 'electric_eel_tail');
          tgt.statuses.paralysis = Math.max(tgt.statuses.paralysis ?? 0, 1.1);
          const tailNode = this.spine[this.spine.length - 1] ?? { x: this.px, y: this.py };
          this.lightningBolts.push({
            points: this.buildJaggedPoints(tailNode.x, tailNode.y, tgt.x, tgt.y),
            color: '#38bdf8',
            life: 0.25,
            maxLife: 0.25,
          });
        }
      }
    }

    // Sea Feather Plumes: periodic bioluminescent heal & blind mist every 2.6s
    if (this.evolvedParts.has('sea_feather_plumes') && !this.demoMode) {
      this.featherPlumeTimer -= dt;
      if (this.featherPlumeTimer <= 0) {
        this.featherPlumeTimer = 2.6;
        this.hp = Math.min(this.maxHp, this.hp + 5);
        for (const pr of this.queryPredatorsNear(this.px, this.py, 165)) {
          pr.statuses.blind = Math.max(pr.statuses.blind ?? 0, 1.2);
        }
      }
    }

    // Speed modifiers
    let speedMult = geneSpeed * (1 + (this.growthStage - 1) * 0.05);
    if (this.overdriveTimer > 0) speedMult *= 1.55;
    if (this.seaAngelBoost > 0) speedMult *= 1.35;
    if (this.surfaceSkim) speedMult *= 1.25;
    if (this.feverTimer > 0) speedMult *= 1.2;
    if (this.evolvedParts.has('pelagic_sailfin')) speedMult *= 1.22;
    if (this.dietMorph === 'neon_glass' && this.dietMasteryAura) speedMult *= 1.15;
    if (this.bellyLoad > 0.1 && !this.evolvedParts.has('puffer_belly')) speedMult *= 0.92;

    // Cold abyssal currents slow unless Arctic Jelly + Jet Current Highway slingshot!
    this.inJetCurrent = false;
    const hasAntifreeze = this.slots.some((s) => s.traitId === 'arctic_jelly');
    for (const cur of this.currents) {
      if (
        this.px >= cur.x &&
        this.px <= cur.x + cur.width &&
        this.py >= cur.y &&
        this.py <= cur.y + cur.height
      ) {
        this.inJetCurrent = true;
        this.pvx += cur.vx * dt * 2.4;
        this.pvy += cur.vy * dt * 2.4;
        speedMult *= cur.cold && !hasAntifreeze ? 0.72 : 1.45;
      }
    }

    // Radular Parasite Latching: ride host while draining venom!
    if (this.latchPredatorId !== null || this.latchBoss) {
      this.latchTimer -= dt;
      let hostX: number | null = null;
      let hostY: number | null = null;
      if (this.latchBoss && this.boss && this.boss.alive) {
        hostX = this.boss.x;
        hostY = this.boss.y;
        this.damageBoss(36 * dt, 'radular_latch');
      } else if (this.latchPredatorId !== null) {
        const host = this.predators.find((p) => p.id === this.latchPredatorId && p.alive && p.deathAnim <= 0);
        if (host) {
          hostX = host.x;
          hostY = host.y;
          this.damagePredator(host, 34 * dt, 'radular_latch');
          host.statuses.paralysis = Math.max(host.statuses.paralysis ?? 0, 0.35);
        }
      }
      if (hostX !== null && hostY !== null && this.latchTimer > 0) {
        this.px = hostX + Math.cos(this.simTime * 11) * 14;
        this.py = hostY + Math.sin(this.simTime * 11) * 14;
        this.coyoteInvuln = 0.25;
        this.radulaOut = 1;
        this.hp = Math.min(this.maxHp, this.hp + 9 * dt);
        const activeSlot = this.slots[this.activeSlotIdx] ?? this.slots[0];
        if (activeSlot) activeSlot.ammo = Math.min(activeSlot.maxAmmo, activeSlot.ammo + dt * 5);
      } else {
        this.latchPredatorId = null;
        this.latchBoss = false;
      }
    } else if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      if (Math.random() < 0.65) {
        const dgScale =
          this.growthStage === 1
            ? 0.72
            : this.growthStage === 2
            ? 1.0
            : this.growthStage === 3
            ? 1.24
            : this.growthStage === 4
            ? 1.48
            : 1.72;
        this.dashGhosts.push({
          x: this.px,
          y: this.py,
          angle: this.pAngle,
          color: this.colorHistory[0] ?? '#22d3ee',
          life: 0.36,
          maxLife: 0.36,
          scale: dgScale,
        });
        if (this.dashGhosts.length > 14) this.dashGhosts.shift();
      }
      if (this.evolvedParts.has('sawfish_rostrum')) {
        const tipX = this.px + Math.cos(this.pAngle) * 32;
        const tipY = this.py + Math.sin(this.pAngle) * 32;
        for (const pr of this.queryPredatorsNear(tipX, tipY, 55)) {
          this.damagePredator(pr, 45 * dt * 5, 'sawfish_rostrum');
          pr.statuses.corrosion = Math.max(pr.statuses.corrosion ?? 0, 1.5);
        }
      }
      if (this.slots.some((s) => s.traitId === 'fire_anemone') || this.evolvedParts.has('jet_nozzle')) {
        const emberCol = this.evolvedParts.has('jet_nozzle') ? '#f97316' : '#fb7185';
        this.spawnParticle(this.px, this.py, this.rng.range(-15, 15), this.rng.range(-15, 15), 11, emberCol, 0.8, 'glow');
        for (const pr of this.queryPredatorsNear(this.px, this.py, 52)) {
          this.damagePredator(pr, 20 * dt * 5, this.evolvedParts.has('jet_nozzle') ? 'jet_nozzle' : 'fire_anemone');
          pr.statuses.burn = 2.0;
        }
      }
    } else {
      const targetVx = moveX * sp.baseSpeed * speedMult;
      const targetVy = moveY * sp.baseSpeed * speedMult;
      const turnAccel = this.evolvedParts.has('ribbon_skirt') ? 13.5 : 9.5;
      this.pvx += (targetVx - this.pvx) * Math.min(1, dt * turnAccel);
      this.pvy += (targetVy - this.pvy) * Math.min(1, dt * turnAccel);
    }

    // Surface wave physics at y <= 24
    if (this.py <= 26) {
      if (this.py < 4) {
        this.pvy += 460 * dt;
        this.aggroResetTimer = 1.6;
      }
      this.surfaceSkim = sp.surfaceSkimBonus || this.py <= 26;
      if (this.surfaceSkim && this.slots.some((s) => s.traitId === 'manowar' || s.traitId === 'fire_anemone')) {
        this.skimMineTimer -= dt;
        if (this.skimMineTimer <= 0 && Math.hypot(this.pvx, this.pvy) > 80) {
          this.skimMineTimer = 0.45;
          this.spawnProjectile(true, 'manowar', this.px, this.py + 10, 0, 95, 18, 2.2, '#38bdf8', false);
        }
      }
    } else {
      this.surfaceSkim = false;
    }

    this.px = Math.max(36, Math.min(WORLD_WIDTH - 36, this.px + this.pvx * dt));
    this.py = Math.max(-18, Math.min(WORLD_HEIGHT - 40, this.py + this.pvy * dt));

    const speed = Math.hypot(this.pvx, this.pvy);
    const turnRate = this.evolvedParts.has('ribbon_skirt') ? 15.5 : 11;
    if (this.is3DView && !this.demoMode) {
      this.pAngle = this.view3d.getLookAngle2D();
    } else if (speed > 20) {
      const targetAngle = Math.atan2(this.pvy, this.pvx);
      let diff = targetAngle - this.pAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.prevTurnAngle = diff;
      this.pAngle += diff * Math.min(1, dt * turnRate);

      // Tail-Whip Projectile Deflection when turning sharply at high swim speed!
      if (Math.abs(diff) > 0.3 && speed > 175) {
        this.tailWhipTimer = 0.24;
        if (this.evolvedParts.has('ribbon_skirt') && this.decoys.length < 3 && Math.random() < 0.08) {
          this.decoys.push({
            x: this.px - Math.cos(this.pAngle) * 20,
            y: this.py - Math.sin(this.pAngle) * 20,
            angle: this.pAngle + Math.PI,
            life: 2.5,
            color: '#be123c',
          });
        }
      }
    } else {
      this.prevTurnAngle *= 0.85;
    }

    // Deflect nearby enemy spines back at hunters during a Tail-Whip or passively with Twin-Whip Tail!
    if ((this.tailWhipTimer > 0 || this.evolvedParts.has('twin_whip_tail')) && this.spine.length > 0) {
      const tail = this.spine[this.spine.length - 1];
      const whipRad =
        this.evolvedParts.has('twin_whip_tail')
          ? 96
          : (this.upgradeStacks.bilateral_split ?? 0) > 0
          ? 88
          : 58;
      for (const ep of this.projectiles) {
        if (ep.active && !ep.fromPlayer && Math.hypot(ep.x - tail.x, ep.y - tail.y) < whipRad) {
          ep.fromPlayer = true;
          ep.vx *= -1.5;
          ep.vy *= -1.5;
          ep.damage *= 2.2;
          ep.color = '#22d3ee';
          this.stats.parries++;
          this.addFever(25);
          this.advanceContract('tail_parry', 1);
          this.spawnFloatingText(tail.x, tail.y - 16, 'TAIL-WHIP PARRY!', '#22d3ee', 1.15);
          this.audio.playCavitationShock(0);
        }
      }
    }

    // Lure Mimicry mutation pulse in deep water
    if ((this.upgradeStacks.lure_mimicry ?? 0) > 0 && this.py > 1050 && !this.demoMode) {
      this.lureMimicryTimer -= dt;
      if (this.lureMimicryTimer <= 0) {
        this.lureMimicryTimer = 5.5;
        this.spawnRing(this.px, this.py, '#c084fc', 24);
        for (const pr of this.queryPredatorsNear(this.px, this.py, 240)) {
          pr.statuses.blind = Math.max(pr.statuses.blind ?? 0, 2.0);
        }
      }
    }

    // Depth record
    const depthM = getDepthMeters(this.py);
    if (depthM > this.stats.maxDepthMeters) {
      this.stats.maxDepthMeters = depthM;
      if (depthM >= 2200 && !this.demoMode) {
        this.unlockAchievement('deep_diver');
      }
    }

    // Drop shimmering mucus wake
    if (speed > 75 && Math.random() < (this.dashTimer > 0 ? 0.9 : 0.35)) {
      this.mucusWake.push({
        x: this.px - Math.cos(this.pAngle) * 26,
        y: this.py - Math.sin(this.pAngle) * 26,
        radius: this.dashTimer > 0 ? 22 : 14,
        life: 2.2,
        maxLife: 2.2,
        toxic: (this.upgradeStacks.toxic_mucus ?? 0) > 0,
      });
      if (this.mucusWake.length > 75) this.mucusWake.shift();
    }

    // Slot cooldowns & Gold Sponge shield regeneration
    for (const s of this.slots) {
      if (s.cooldownTimer > 0) {
        const wasCooling = s.cooldownTimer > 0;
        s.cooldownTimer = Math.max(0, s.cooldownTimer - dt);
        if (wasCooling && s.cooldownTimer === 0 && !this.demoMode) {
          this.audio.playCooldownReady();
        }
      }
    }
    if (this.slots.some((s) => s.traitId === 'gold_sponge')) {
      this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + dt * 4.5);
    } else {
      this.shieldHp = Math.max(0, this.shieldHp - dt * 6);
    }

    // Firing & Overcharge
    if (!this.demoMode && this.mode !== 'pacifist') {
      const wantsFire = this.mouseScreen.down || this.settings.autoFire || this.touchAim.active;
      if (this.mouseScreen.down && !this.settings.autoFire) {
        this.overchargeHeld += dt;
        if (this.overchargeHeld < 0.28) {
          this.firePrimaryWeapon(false);
        }
      } else if (wantsFire) {
        this.firePrimaryWeapon(false);
      }
    } else if (this.demoMode) {
      this.firePrimaryWeapon(false);
    }

    // Solar Leviathan auto-overdrive synergy
    if (this.solarCharge >= 99 && this.hasSynergy('solar_leviathan_evo') && this.overdriveTimer <= 0) {
      this.triggerOverdrive();
    }

    // Combo bonuses
    void activeCombos;

    // Co-op P2 & Cleaner Shrimp
    if (this.settings.coopEnabled && !this.demoMode) {
      let p2x = 0;
      let p2y = 0;
      if (this.keys.has('ArrowLeft')) p2x -= 1;
      if (this.keys.has('ArrowRight')) p2x += 1;
      if (this.keys.has('ArrowUp')) p2y -= 1;
      if (this.keys.has('ArrowDown')) p2y += 1;
      this.p2.x = Math.max(40, Math.min(WORLD_WIDTH - 40, this.p2.x + p2x * 260 * dt));
      this.p2.y = Math.max(20, Math.min(WORLD_HEIGHT - 40, this.p2.y + p2y * 260 * dt));
      if (p2x !== 0 || p2y !== 0) this.p2.angle = Math.atan2(p2y, p2x);
      this.p2.fireTimer -= dt;
      if (this.p2.fireTimer <= 0) {
        const near = this.queryPredatorsNear(this.p2.x, this.p2.y, 320)[0];
        if (near) {
          this.p2.fireTimer = 0.65;
          const a = Math.atan2(near.y - this.p2.y, near.x - this.p2.x);
          this.spawnProjectile(true, 'manowar', this.p2.x, this.p2.y, Math.cos(a) * 440, Math.sin(a) * 440, 14, 1.0, '#67e8f9', false);
        }
      }
    }

    // Symbiosis Cleaner Shrimp following player
    const sx = this.px - Math.cos(this.pAngle) * 46;
    const sy = this.py - Math.sin(this.pAngle) * 46;
    this.cleanerShrimp.x += (sx - this.cleanerShrimp.x) * Math.min(1, dt * 4);
    this.cleanerShrimp.y += (sy - this.cleanerShrimp.y) * Math.min(1, dt * 4);
  }

  private updateMorphology(dt: number): void {
    if (this.spine.length === 0) return;
    this.spine[0].x = this.px;
    this.spine[0].y = this.py;
    this.spine[0].angle = this.pAngle;

    const segDist = 11.5;
    for (let i = 1; i < this.spine.length; i++) {
      const prev = this.spine[i - 1];
      const cur = this.spine[i];
      // Tail-whipping momentum when turning sharply at high speed
      const whip = (i / this.spine.length) * this.prevTurnAngle * 8;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const a = Math.atan2(dy, dx) + whip * dt;
      cur.x = prev.x + Math.cos(a) * segDist;
      cur.y = prev.y + Math.sin(a) * segDist;
      cur.angle = a + Math.PI;
    }

    // Verlet integration for individual cerata plumes
    const activeSlot = this.slots[this.activeSlotIdx] ?? this.slots[0];
    const ammoRatio = activeSlot ? Math.max(0.35, activeSlot.ammo / Math.max(1, activeSlot.maxAmmo)) : 1;
    for (const c of this.cerata) {
      const anchor = this.spine[c.segIdx] ?? this.spine[0];
      const perpAngle = anchor.angle + (Math.PI / 2) * c.side;
      const targetX = anchor.x + Math.cos(perpAngle) * (15 * ammoRatio);
      const targetY = anchor.y + Math.sin(perpAngle) * (15 * ammoRatio);
      const vx = (c.x - c.px) * 0.82;
      const vy = (c.y - c.py) * 0.82;
      c.px = c.x;
      c.py = c.y;
      c.x += vx + (targetX - c.x) * 0.36;
      c.y += vy + (targetY - c.y) * 0.36;
      c.scale = ammoRatio;
    }

    // Digested orbs traveling down digestive tract
    for (let i = this.digestOrbs.length - 1; i >= 0; i--) {
      this.digestOrbs[i].progress += dt * 1.15;
      if (this.digestOrbs[i].progress >= 1) {
        this.digestOrbs.splice(i, 1);
      }
    }

    // Mucus wake decay + slow/corrode pursuing predators
    for (let i = this.mucusWake.length - 1; i >= 0; i--) {
      const m = this.mucusWake[i];
      m.life -= dt;
      if (m.life <= 0) {
        this.mucusWake.splice(i, 1);
        continue;
      }
      for (const pr of this.queryPredatorsNear(m.x, m.y, m.radius)) {
        pr.statuses.chill = Math.max(pr.statuses.chill ?? 0, 0.5);
        if (m.toxic) {
          this.damagePredator(pr, 8 * dt, 'toxic_mucus');
        }
      }
    }
  }

  private updateFeaturesAndEnvironment(dt: number): void {
    // Sunlight intensity based on depth + dayPhase + cloudCover
    const daySun = Math.max(0.15, Math.sin(this.dayPhase * Math.PI * 2) * 0.5 + 0.5);
    const cloudMult = this.cloudCover ? 0.38 : 1.0;
    const depthFade = Math.max(0, 1 - this.py / 1700);
    const sunIntensity = daySun * cloudMult * depthFade;

    this.inSunbeam = false;
    for (const sb of this.sunbeams) {
      if (this.py <= sb.bottomY && sunIntensity > 0.12) {
        const swayX = sb.x + Math.sin(this.simTime * 0.5 + sb.phase) * 35 + (this.py - sb.topY) * sb.angle;
        if (Math.abs(this.px - swayX) < sb.width * 0.55) {
          this.inSunbeam = true;
          break;
        }
      }
    }

    // Kleptoplasty photosynthesis when in sunbeam
    if (this.inSunbeam && (this.chloroplastTimer > 0 || this.speciesId === 'costasiella')) {
      const sp = STARTING_SPECIES.find((s) => s.id === this.speciesId) ?? STARTING_SPECIES[0];
      const geneSolar = 1 + (this.saveData.geneLevels.dna_solar ?? 0) * 0.15;
      const photoStack = 1 + (this.upgradeStacks.photo_efficiency ?? 0) * 0.4;
      const anchorMult = this.anchored ? 3.0 : 1.0;
      const gain = 14 * sunIntensity * sp.solarRateMult * geneSolar * photoStack * anchorMult * dt;
      this.solarCharge = Math.min(this.maxSolarCharge, this.solarCharge + gain);
      if (this.slots.some((s) => s.traitId === 'emerald_caulerpa') || this.speciesId === 'costasiella' || this.evolvedParts.has('solar_wings')) {
        const wingBonus = this.evolvedParts.has('solar_wings') ? 2.5 : 1.0;
        const healAmt = 5.5 * sunIntensity * anchorMult * geneSolar * wingBonus * dt;
        const before = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + healAmt);
        const deltaHeal = this.hp - before;
        this.stats.solarHealed += deltaHeal;
        if (this.anchored && this.queryPredatorsNear(this.px, this.py, 260).length > 0 && deltaHeal > 0) {
          this.advanceContract('solar_crab', deltaHeal);
        }
        if (this.stats.solarHealed >= 300 && !this.demoMode) {
          this.unlockAchievement('solar_powered');
        }
      }
    }

    this.inKelp = false;
    for (const f of this.features) {
      const dist = Math.hypot(this.px - f.x, this.py - f.y);
      if (f.kind === 'kelp_forest' && dist < f.radius) {
        this.inKelp = true;
      } else if (f.kind === 'cleaner_station' && dist < f.radius) {
        this.hp = Math.min(this.maxHp, this.hp + 9 * dt);
        this.rosStress = Math.max(0, this.rosStress - dt * 15);
      } else if (f.kind === 'whale_fall' && dist < f.radius) {
        this.hp = Math.min(this.maxHp, this.hp + 7 * dt);
        this.stamina = Math.min(this.maxStamina, this.stamina + 25 * dt);
        if (!this.demoMode && !this.stats.fieldNotes.some((n) => n.includes('Whale Fall'))) {
          this.stats.fieldNotes.push('Observed chemosynthetic Whale Fall oasis supporting benthic scavengers at >2,000m.');
        }
      } else if (f.kind === 'brine_pool' && dist < f.radius) {
        const pressureSafe = this.slots.some((s) => s.traitId === 'sea_angel' || s.traitId === 'box_jelly');
        if (!pressureSafe) {
          this.damagePlayer(15 * dt, 'Hypersaline Brine Pool');
        }
      } else if (f.kind === 'white_smoker' && dist < f.radius * 1.1) {
        this.solarCharge = Math.min(this.maxSolarCharge, this.solarCharge + 10 * dt);
      } else if (f.kind === 'brain_coral' && dist < f.radius + 18) {
        // Bouncy brain coral bumper
        const nx = (this.px - f.x) / (dist || 1);
        const ny = (this.py - f.y) / (dist || 1);
        this.px = f.x + nx * (f.radius + 19);
        this.py = f.y + ny * (f.radius + 19);
        this.pvx = nx * 260;
        this.pvy = ny * 260;
      } else if (f.kind === 'cave_wall' && dist < f.radius + 16) {
        const nx = (this.px - f.x) / (dist || 1);
        const ny = (this.py - f.y) / (dist || 1);
        this.px = f.x + nx * (f.radius + 17);
        this.py = f.y + ny * (f.radius + 17);
      } else if (f.kind === 'anemone_garden' && dist < f.radius) {
        if (this.slots.some((s) => s.traitId === 'fire_anemone')) {
          this.hp = Math.min(this.maxHp, this.hp + 6 * dt);
        }
      } else if (f.kind === 'red_tide' && dist < f.radius) {
        const poisonAdapted = this.slots.some((s) => s.traitId === 'box_jelly' || s.traitId === 'cone_snail');
        if (poisonAdapted) {
          this.hp = Math.min(this.maxHp, this.hp + 4 * dt);
        } else {
          this.damagePlayer(10 * dt, 'Toxic Red Tide');
        }
      } else if (f.kind === 'whirlpool' && dist < f.radius * 1.45) {
        const pull = (1 - dist / (f.radius * 1.45)) * 180;
        const ang = Math.atan2(f.y - this.py, f.x - this.px) + 0.9;
        this.pvx += Math.cos(ang) * pull * dt;
        this.pvy += Math.sin(ang) * pull * dt;
      } else if (f.kind === 'giant_clam') {
        f.timer += dt;
        f.active = (f.timer % 5.5) > 4.2;
        if (f.active && dist < f.radius) {
          this.damagePlayer(18, 'Giant Clam');
          this.pvx = (this.px - f.x) * 4;
          this.pvy = (this.py - f.y) * 4;
        }
      } else if (f.kind === 'thermal_vent') {
        f.timer += dt;
        f.active = (f.timer % 6.0) > 4.0;
        if (f.active && dist < f.radius * 1.3) {
          if (this.slots.some((s) => s.traitId === 'fire_anemone')) {
            this.solarCharge = Math.min(this.maxSolarCharge, this.solarCharge + 18 * dt);
          } else {
            this.damagePlayer(14 * dt, 'Hydrothermal Vent');
          }
        }
      } else if (f.kind === 'plastic_net' && f.hp > 0 && dist < f.radius) {
        this.pvx *= 0.72;
        this.pvy *= 0.72;
        if (this.dashTimer > 0) {
          f.hp -= 30;
          this.spawnFloatingText(f.x, f.y, 'CHEWED NET!', '#94a3b8', 0.95);
        }
      } else if (f.kind === 'plankton_bloom' && dist < f.radius && Math.hypot(this.pvx, this.pvy) > 60) {
        this.combVisionTimer = Math.max(this.combVisionTimer, 2.0);
        this.spawnParticle(this.px, this.py, this.rng.range(-25, 25), this.rng.range(-25, 25), 3.5, '#38bdf8', 0.9, 'glow');
      } else if (f.kind === 'rip_current' && dist < f.radius) {
        this.inJetCurrent = true;
        this.pvx += Math.cos(f.angle) * 420 * dt;
        this.pvy += Math.sin(f.angle) * 420 * dt;
      } else if (f.kind === 'noctiluca_bay' && dist < f.radius && Math.hypot(this.pvx, this.pvy) > 45) {
        this.solarCharge = Math.min(this.maxSolarCharge, this.solarCharge + 6 * dt);
        if (Math.random() < 0.35) {
          this.spawnParticle(this.px, this.py, this.rng.range(-20, 20), this.rng.range(-20, 20), 4, '#22d3ee', 0.8, 'glow');
        }
      } else if (f.kind === 'micro_cave' && dist < f.radius) {
        if (this.growthStage <= 2) {
          this.inKelp = true;
          this.hp = Math.min(this.maxHp, this.hp + 7 * dt);
        } else if (dist < f.radius + 14) {
          const nx = (this.px - f.x) / (dist || 1);
          const ny = (this.py - f.y) / (dist || 1);
          this.px = f.x + nx * (f.radius + 15);
          this.py = f.y + ny * (f.radius + 15);
        }
      } else if (f.kind === 'acid_vent' && dist < f.radius) {
        this.acidVentDebuffTimer = 3.0;
        for (const pr of this.queryPredatorsNear(f.x, f.y, f.radius * 1.2)) {
          pr.statuses.corrosion = Math.max(pr.statuses.corrosion ?? 0, 2.0);
        }
      }
    }

    // Tidal Surge 90s Arena Boundary Sweep nudges players gently inward
    if (this.tidalSurgeActive) {
      const margin = 380;
      if (this.px < margin) this.pvx += 220 * dt;
      if (this.px > WORLD_WIDTH - margin) this.pvx -= 220 * dt;
      if (this.py < margin) this.pvy += 220 * dt;
      if (this.py > WORLD_HEIGHT - margin) this.pvy -= 220 * dt;
    }

    // Noctiluca shear bioluminescence in dark water during fast swimming
    if (daySun < 0.45 && Math.hypot(this.pvx, this.pvy) > 150 && Math.random() < 0.35) {
      this.spawnParticle(this.px - Math.cos(this.pAngle) * 20, this.py - Math.sin(this.pAngle) * 20, 0, 0, 3, '#22d3ee', 0.7, 'glow');
    }
    this.rosStress = Math.max(0, Math.min(100, this.rosStress + (this.overdriveTimer > 0 ? 7 * dt : -4 * dt)));
  }

  private spawnPrey(): void {
    const y = this.rng.range(80, WORLD_HEIGHT - 120);
    const biome = getBiomeAtY(y);
    const candidates = (Object.keys(STOLEN_TRAITS) as StolenTraitId[]).filter((id) =>
      STOLEN_TRAITS[id].biomeAffinity.includes(biome)
    );
    const isKrill = this.rng.next() < 0.14;
    const traitId = isKrill ? 'krill' : this.rng.pick(candidates);
    const isPinata = !isKrill && this.rng.next() < 0.035;
    const shiny = isPinata || (!isKrill && this.rng.next() < 0.08);
    const isMimic = !isKrill && !isPinata && biome !== 'shallows' && this.rng.next() < 0.07;

    this.prey.push({
      id: this.nextEntityId++,
      traitId,
      x: this.rng.range(90, WORLD_WIDTH - 90),
      y,
      vx: this.rng.range(-24, 24),
      vy: this.rng.range(-24, 24),
      radius: isKrill ? 9 : isPinata ? 23 : shiny ? 20 : 16,
      hp: isKrill ? 5 : 22,
      maxHp: isKrill ? 5 : 22,
      shiny,
      isMimic,
      mimicRevealed: false,
      isPinata,
      retractedTimer: 0,
      pulsePhase: this.rng.range(0, 6.28),
      guardAngle: this.rng.range(0, 6.28),
      hasGuard: traitId === 'fire_anemone' && this.rng.next() < 0.35,
      alive: true,
    });
  }

  private updatePrey(dt: number): void {
    const sp = STARTING_SPECIES.find((s) => s.id === this.speciesId) ?? STARTING_SPECIES[0];
    const lureBonus = this.evolvedParts.has('angler_lure') ? 95 : 0;
    const hammerMult = this.evolvedParts.has('hammerhead_rhino') ? 2.0 : 1.0;
    const latchRadius = (68 + lureBonus) * hammerMult * (1 + (this.upgradeStacks.chemoreceptor ?? 0) * 0.25);
    let nearestUnconsumed: PreyEntity | null = null;
    let nearestDist = 520;

    for (const p of this.prey) {
      if (!p.alive) continue;
      p.pulsePhase += dt * 3;
      if (p.retractedTimer > 0) p.retractedTimer -= dt;
      if (p.hasGuard) p.guardAngle += dt * 2.2;

      if (p.isOrb) {
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.traitId === 'moon_jelly' || p.traitId === 'sea_nettle') {
        const pulse = Math.max(0.2, Math.sin(p.pulsePhase));
        p.x += Math.cos(p.pulsePhase * 0.2) * 28 * pulse * dt;
        p.y += Math.sin(p.pulsePhase * 0.15) * 28 * pulse * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      if (p.x < 60 || p.x > WORLD_WIDTH - 60) p.vx *= -1;
      if (p.y < 60 || p.y > WORLD_HEIGHT - 60) p.vy *= -1;

      const d = Math.hypot(p.x - this.px, p.y - this.py);
      if (d < nearestDist) {
        nearestDist = d;
        nearestUnconsumed = p;
      }

      if (p.isMimic && !p.mimicRevealed && d < 95) {
        p.mimicRevealed = true;
        p.alive = false;
        this.spawnFloatingText(p.x, p.y, 'MIMIC OCTOPUS!', '#f472b6', 1.15);
        this.predators.push({
          id: this.nextEntityId++,
          kind: 'moray_eel',
          x: p.x,
          y: p.y,
          vx: 0,
          vy: 0,
          angle: Math.atan2(this.py - p.y, this.px - p.x),
          radius: 22,
          hp: 65,
          maxHp: 65,
          speed: 230,
          damage: 15,
          state: 'lunge',
          stateTimer: 0.6,
          attackCooldown: 1.5,
          telegraphAngle: 0,
          statuses: {},
          resistTrait: null,
          hitFlash: 0,
          deathAnim: 0,
          alive: true,
        });
        continue;
      }

      const effRadius = (p.isOrb || p.traitId === 'krill') && this.evolvedParts.has('siphon_lasso') ? latchRadius * 2.2 : latchRadius;
      if (d < effRadius && p.retractedTimer <= 0) {
        const pullSpd = (this.evolvedParts.has('angler_lure') ? 11.5 : 8.5) * (this.evolvedParts.has('siphon_lasso') ? 1.45 : 1.0);
        p.x += (this.px - p.x) * Math.min(1, dt * pullSpd);
        p.y += (this.py - p.y) * Math.min(1, dt * pullSpd);
      }

      if (d < 30 + p.radius) {
        this.devourPrey(p);
      }
    }

    if (nearestUnconsumed) {
      this.nearestPreyAngle = Math.atan2(nearestUnconsumed.y - this.py, nearestUnconsumed.x - this.px);
    } else {
      this.nearestPreyAngle = this.pAngle;
    }
    void sp;

    if (this.prey.filter((p) => p.alive).length < 36) {
      this.spawnPrey();
    }
  }

  private devourPrey(p: PreyEntity): void {
    p.alive = false;
    this.chompAnim = 1;
    this.radulaOut = 1;
    this.glowVeinsPulse = 1.0;
    this.stats.preyEaten++;
    this.comboMult = Math.min(5, +(this.comboMult + 0.15).toFixed(2));
    this.comboTimer = 4.0;
    this.feedingStreakTimer = 2.5;
    this.feedingStreak = Math.min(10, this.feedingStreak + 1);
    const streakBonus = 1 + (this.feedingStreak - 1) * 0.15;
    const bellyScoreMult = this.bellyLoad > 0.1 ? 1.5 : 1.0;

    if (p.isOrb) {
      const mg = Math.round((p.orbMg ?? 18) * streakBonus);
      this.biomassMg += mg;
      this.hp = Math.min(this.maxHp, this.hp + 7);
      this.stamina = Math.min(this.maxStamina, this.stamina + 20);
      const activeSlot = this.slots[this.activeSlotIdx] ?? this.slots[0];
      if (activeSlot) activeSlot.ammo = Math.min(activeSlot.maxAmmo, activeSlot.ammo + 5);
      this.gainXp(24);
      this.score += Math.round(90 * this.comboMult * bellyScoreMult);
      this.audio.playEatPrey('cnidarian', this.feedingStreak);
      this.spawnFloatingText(p.x, p.y, `+${mg}mg ORB`, '#fbbf24', 1.05);
      return;
    }

    if (p.traitId === 'krill') {
      this.biomassMg += Math.round(12 * streakBonus);
      this.gainXp(18);
      this.stats.carnivoryEnergy += 18;
      this.stamina = Math.min(this.maxStamina, this.stamina + 25);
      this.hp = Math.min(this.maxHp, this.hp + 4);
      this.score += Math.round(28 * this.comboMult * bellyScoreMult);
      this.audio.playEatPrey('algae', this.feedingStreak);
      this.spawnFloatingText(p.x, p.y, `+18 XP`, '#34d399', 0.9);
      return;
    }

    const stolenId: StolenTraitId = p.traitId;
    const def = STOLEN_TRAITS[stolenId];
    this.eatenCounts[stolenId] = (this.eatenCounts[stolenId] ?? 0) + 1;
    this.stats.preyBreakdown[def.name] = (this.stats.preyBreakdown[def.name] ?? 0) + 1;
    this.bellyLoad = Math.min(1, this.bellyLoad + 0.45);
    this.biomassMg += Math.round((p.isPinata ? 65 : p.shiny ? 42 : 26) * streakBonus);

    if (p.isPinata) {
      this.spawnBiomassOrbBurst(p.x, p.y, 4, 16, '#fde047');
      this.spawnFloatingText(p.x, p.y - 30, 'RARE GENOME PINATA!', '#fde047', 1.35);
    }

    if (def.category === 'algae') this.dietCounters.algae += 1;
    else if (def.category === 'mollusc' || def.category === 'sponge') this.dietCounters.shell += 1;
    else this.dietCounters.jelly += 1;
    if (this.py > 1650) this.dietCounters.abyss += 1;
    this.updateDietMorph();

    if (def.category !== 'algae') {
      this.stats.carnivoryEnergy += 25;
      if (this.chloroplastTimer > 0) {
        this.chloroplastTimer = Math.min(this.chloroplastMax, this.chloroplastTimer + 6);
      }
    }
    if ((this.upgradeStacks.eversible_stomach ?? 0) > 0) {
      this.digestStomachTimer = 6.0;
    }
    this.hp = Math.min(this.maxHp, this.hp + (p.shiny ? 18 : 6));
    this.audio.playEatPrey(def.category, this.feedingStreak);

    if (!this.demoMode && this.settings.researchMode && (stolenId === 'box_jelly' || stolenId === 'cone_snail') && !this.rareShownThisRun.has(stolenId)) {
      this.rareShownThisRun.add(stolenId);
      this.rareHarvestFlash = { traitId: stolenId, timer: 2.2 };
    }

    this.colorHistory.unshift(def.color);
    if (this.colorHistory.length > 4) this.colorHistory.pop();
    this.digestOrbs.push({ progress: 0, color: def.glowColor });

    if (!this.demoMode && this.stats.fieldNotes.length < 12) {
      const note = `Sequenced ${def.scientificName} (${def.nematocystClass}) at ${getDepthMeters(this.py)}m.`;
      if (!this.stats.fieldNotes.includes(note)) {
        this.stats.fieldNotes.push(note);
      }
    }
    if (!this.demoMode && !this.saveData.discoveredTraits.includes(stolenId)) {
      this.callbacks.onUnlockProgress((prev) => ({
        ...prev,
        discoveredTraits: prev.discoveredTraits.includes(stolenId)
          ? prev.discoveredTraits
          : [...prev.discoveredTraits, stolenId],
      }));
      if (this.settings.researchMode) {
        this.pushToast('New Discovery!', `Stole ${def.name} (${def.scientificName})`, 'discovery');
      }
    }
    if (stolenId === 'golden_kelp' && !this.demoMode) {
      this.unlockAchievement('leaf_sheep_secret');
    }

    if (def.category === 'algae') {
      const sp = STARTING_SPECIES.find((s) => s.id === this.speciesId) ?? STARTING_SPECIES[0];
      const extraDuration = (this.upgradeStacks.photo_efficiency ?? 0) * 20;
      this.chloroplastMax = (60 + extraDuration) * (sp.id === 'costasiella' ? 1.5 : 1);
      this.chloroplastTimer = this.chloroplastMax;
      this.stamina = Math.min(this.maxStamina, this.stamina + 45);
      this.solarCharge = Math.min(this.maxSolarCharge, this.solarCharge + (p.shiny ? 35 : 14));
    }

    if (stolenId === 'sea_angel') this.seaAngelBoost = 6.0;
    if (stolenId === 'comb_jelly') {
      this.combVisionTimer = 8.0;
      this.sonarPulse = 1.0;
      this.audio.playSonarPing(0);
    }

    const ammoMult = (1 + (this.saveData.geneLevels.dna_ammo ?? 0) * 0.2) * (this.evolvedParts.has('cone_quiver') ? 1.4 : 1);
    const maxAmmo = Math.round(def.ammoMax * ammoMult);
    const existingIdx = this.slots.findIndex((s) => s.traitId === p.traitId);
    if (existingIdx >= 0) {
      // Cnidosac Overload: eating matching prey when already near full triggers 360° needle burst!
      if (this.slots[existingIdx].ammo >= this.slots[existingIdx].maxAmmo && !this.demoMode) {
        this.spawnRing(this.px, this.py, '#fb7185', 22);
        this.spawnFloatingText(this.px, this.py - 32, 'CNIDOSAC OVERLOAD!', '#fb7185', 1.15);
        for (let k = 0; k < 10; k++) {
          const ka = (k * Math.PI * 2) / 10;
          this.spawnProjectile(true, stolenId, this.px, this.py, Math.cos(ka) * 520, Math.sin(ka) * 520, def.damage * 1.1, 0.95, def.glowColor, true);
        }
      }
      this.slots[existingIdx].ammo = maxAmmo;
      if (p.shiny) {
        this.slots[existingIdx].shiny = true;
        this.slots[existingIdx].potency = 3;
      }
    } else if (this.slots.length < 3) {
      this.slots.push({
        traitId: p.traitId,
        ammo: maxAmmo,
        maxAmmo,
        locked: false,
        shiny: p.shiny,
        potency: p.shiny ? 3 : 1,
        cooldownTimer: 0,
      });
      this.activeSlotIdx = this.slots.length - 1;
    } else {
      const replaceIdx = this.slots.findIndex((s, i) => !s.locked && i !== this.activeSlotIdx);
      const fallbackIdx = this.slots.findIndex((s) => !s.locked);
      const targetIdx = replaceIdx >= 0 ? replaceIdx : fallbackIdx;
      if (targetIdx >= 0) {
        this.slots[targetIdx] = {
          traitId: p.traitId,
          ammo: maxAmmo,
          maxAmmo,
          locked: false,
          shiny: p.shiny,
          potency: p.shiny ? 3 : 1,
          cooldownTimer: 0,
        };
      }
    }

    this.checkCombosAndSynergies();
    this.rebuildMorphology();

    const xpGain = (p.isPinata ? 140 : p.shiny ? 95 : 32) * (1 + (this.upgradeStacks.chemoreceptor ?? 0) * 0.15);
    this.gainXp(xpGain);
    this.score += Math.round((p.isPinata ? 420 : p.shiny ? 240 : 60) * this.comboMult * bellyScoreMult);
    this.spawnFloatingText(p.x, p.y - 16, `+${def.name}`, def.glowColor, p.shiny ? 1.3 : 1.0);
    if (this.tutorialStep === 1) this.tutorialStep = 2;
  }

  private checkCombosAndSynergies(): void {
    const activeCombos = this.getActiveCombos();
    for (const c of activeCombos) {
      if (!this.stats.activeCombos.includes(c.id)) {
        this.stats.activeCombos.push(c.id);
        if (!this.demoMode) {
          if (this.settings.researchMode) {
            this.pushToast('Elemental Combo!', `${c.name}: ${c.description}`, 'combo');
          }
          this.callbacks.onUnlockProgress((prev) => ({
            ...prev,
            discoveredCombos: prev.discoveredCombos.includes(c.id) ? prev.discoveredCombos : [...prev.discoveredCombos, c.id],
          }));
          if (this.stats.activeCombos.length >= 3) {
            this.unlockAchievement('chimera_master');
          }
        }
      }
    }
    for (const syn of SYNERGY_EVOLUTIONS) {
      if (this.stats.unlockedSynergies.includes(syn.id)) continue;
      const met = Object.entries(syn.requirements).every(([k, count]) => (this.eatenCounts[k] ?? 0) >= (count ?? 1));
      if (met) {
        this.stats.unlockedSynergies.push(syn.id);
        this.pushToast('Synergy Evolution!', `${syn.name} awakened!`, 'achievement');
      }
    }
  }

  private getActiveCombos() {
    const ids = new Set(this.slots.map((s) => s.traitId));
    return HYBRID_COMBOS.filter((c) => ids.has(c.traits[0]) && ids.has(c.traits[1]));
  }

  private hasSynergy(id: string): boolean {
    return this.stats.unlockedSynergies.includes(id);
  }

  private gainXp(amount: number): void {
    this.xp += amount;
    if (this.xp >= this.xpNext && !this.demoMode) {
      this.xp -= this.xpNext;
      this.level++;
      this.stats.level = this.level;
      this.xpNext = Math.round(this.xpNext * 1.28);

      const nextStage = this.getGrowthStageForLevel(this.level);
      if (nextStage > this.growthStage) {
        this.growthStage = nextStage;
        this.metamorphFlashTimer = 1.8;
        this.coyoteInvuln = 1.5;
        this.maxHp += 20;
        this.hp = Math.min(this.maxHp, this.hp + 35);
        this.spawnRing(this.px, this.py, '#22d3ee', 34);
        this.spawnRing(this.px, this.py, '#fbbf24', 22);
        for (const pr of this.queryPredatorsNear(this.px, this.py, 220)) {
          const ka = Math.atan2(pr.y - this.py, pr.x - this.px);
          pr.vx += Math.cos(ka) * 420;
          pr.vy += Math.sin(ka) * 420;
        }
        this.addShake(9, 0.25);
        this.audio.playEvolutionFanfare();
        this.pushToast(
          `Metamorphosis: Stage ${nextStage}`,
          `Evolved into ${GROWTH_STAGE_NAMES[nextStage]}!`,
          'achievement'
        );
      }

      this.rebuildMorphology();

      const picks = this.rollEvolutionChoices();
      if (picks.length > 0) {
        if (this.settings.autoEvolve) {
          const best = this.pickBestEvolutionUpgrade(picks);
          this.applyEvolutionUpgrade(best.id, true);
        } else {
          this.paused = true;
          this.targetZoom = this.getStageBaseZoom() * 1.18;
          this.callbacks.onEvolutionDraft(picks);
        }
      }
    }
  }

  private firePrimaryWeapon(overcharged: boolean): void {
    const slot = this.slots[this.activeSlotIdx] ?? this.slots[0];
    if (!slot || slot.cooldownTimer > 0) return;

    const def = STOLEN_TRAITS[slot.traitId];
    const payloadDef = this.slots[1] ? STOLEN_TRAITS[this.slots[1].traitId] : def;
    const catalystDef = this.slots[2] ? STOLEN_TRAITS[this.slots[2].traitId] : null;
    const sp = STARTING_SPECIES.find((s) => s.id === this.speciesId) ?? STARTING_SPECIES[0];

    let cdMult = sp.id === 'pikachu' ? 0.8 : 1.0;
    if (this.slots.some((s) => s.traitId === 'golden_kelp')) cdMult *= 0.7;
    if (this.overdriveTimer > 0 || this.feverTimer > 0) cdMult *= 0.55;
    if (this.evolvedParts.has('cone_quiver')) cdMult *= 0.8;
    cdMult *= Math.pow(0.84, this.upgradeStacks.rapid_cnidocyte ?? 0);

    slot.cooldownTimer = def.cooldown * cdMult;

    this.shotCounter++;
    const isSnapCrit = !this.demoMode && this.shotCounter % 6 === 0;
    if (isSnapCrit) {
      overcharged = true;
      this.audio.playSnapCrit();
      this.spawnFloatingText(this.px, this.py - 28, '700ns SNAP CRIT!', '#fde047', 1.05);
    }

    const hasAmmo = slot.ammo > 0;
    const isVolatile = hasAmmo && slot.ammo >= slot.maxAmmo * 0.85;
    if (hasAmmo) {
      slot.ammo = Math.max(0, slot.ammo - (overcharged && !isSnapCrit ? 3 : 1));
    }

    // Aim direction (supports 3D Organism Eye look angle!)
    let aimAngle = this.pAngle;
    if (this.is3DView && !this.demoMode) {
      aimAngle = this.view3d.getLookAngle2D();
    } else if (this.touchAim.active) {
      aimAngle = Math.atan2(this.touchAim.y, this.touchAim.x);
    } else if (!this.demoMode && !this.settings.autoAim) {
      const wm = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
      aimAngle = Math.atan2(wm.y - this.py, wm.x - this.px);
    } else {
      let bestTarget: { x: number; y: number } | null = null;
      let bestDist = def.range * 1.25;
      for (const pr of this.predators) {
        if (!pr.alive || pr.deathAnim > 0) continue;
        const d = Math.hypot(pr.x - this.px, pr.y - this.py);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = pr;
        }
      }
      for (const r of this.rivalSlugs) {
        if (!r.alive) continue;
        const d = Math.hypot(r.x - this.px, r.y - this.py);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = r;
        }
      }
      if (this.boss && this.boss.alive) {
        const bd = Math.hypot(this.boss.x - this.px, this.boss.y - this.py);
        if (bd < bestDist) bestTarget = this.boss;
      }
      if (bestTarget) {
        aimAngle = Math.atan2(bestTarget.y - this.py, bestTarget.x - this.px);
      } else if (!this.demoMode) {
        const wm = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
        aimAngle = Math.atan2(wm.y - this.py, wm.x - this.px);
      }
    }

    // Damage calculation with Volatile Cnidosac (+40%), 700ns Snap Crit (2x), & Catalyst Sunbeam
    let dmg = def.damage * (hasAmmo ? 1 : 0.45) * (slot.shiny ? 1.85 : 1);
    if (isVolatile) dmg *= 1.4;
    if (isSnapCrit) dmg *= 1.85;
    if (this.dietMorph === 'obsidian_abyss' && this.dietMasteryAura) dmg *= 1.15;
    if (this.slots.some((s) => s.traitId === 'red_rhodophyta') && this.inSunbeam) dmg *= 1.25;
    if (catalystDef?.catalystRole === 'sunbeam' && this.inSunbeam) dmg *= 1.35;
    if (overcharged && !isSnapCrit) dmg *= 2.15;
    for (const c of this.getActiveCombos()) {
      dmg *= c.bonusDpsMult;
    }

    const activeColor = isSnapCrit ? '#fde047' : isVolatile ? '#fb7185' : payloadDef.color;
    this.audio.playShoot(slot.traitId, 0);

    // 3-Part Biological Weapon Synthesis (Vector × Payload × Catalyst)
    const vector = this.slots[0]?.traitId ? STOLEN_TRAITS[this.slots[0].traitId].vectorRole : def.vectorRole;
    if (vector === 'tether' || slot.traitId === 'manowar') {
      const maxTargets = (overcharged ? 6 : 3) + (this.upgradeStacks.chain_targets ?? 0) * 2;
      const range = def.range * (sp.id === 'glaucus' ? 1.25 : 1);
      const targets = this.queryPredatorsNear(this.px, this.py, range).slice(0, maxTargets);
      let prevX = this.px;
      let prevY = this.py;
      for (const t of targets) {
        this.damagePredator(t, dmg, slot.traitId);
        if (payloadDef.statusEffect) t.statuses[payloadDef.statusEffect] = 2.0;
        if (catalystDef?.catalystRole === 'siphon') this.hp = Math.min(this.maxHp, this.hp + 2);
        this.lightningBolts.push({
          points: this.buildJaggedPoints(prevX, prevY, t.x, t.y),
          color: activeColor,
          life: 0.24,
          maxLife: 0.24,
        });
        prevX = t.x;
        prevY = t.y;
      }
      for (const r of this.rivalSlugs) {
        if (r.alive && Math.hypot(r.x - this.px, r.y - this.py) < range) {
          this.damageRivalSlug(r, dmg * 0.85);
          this.lightningBolts.push({
            points: this.buildJaggedPoints(this.px, this.py, r.x, r.y),
            color: activeColor,
            life: 0.24,
            maxLife: 0.24,
          });
          break;
        }
      }
      if (this.boss && this.boss.alive && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < range) {
        const bx = this.boss.x;
        const by = this.boss.y;
        this.damageBoss(dmg, slot.traitId);
        this.lightningBolts.push({
          points: this.buildJaggedPoints(this.px, this.py, bx, by),
          color: activeColor,
          life: 0.24,
          maxLife: 0.24,
        });
      }
      if (targets.length === 0) {
        this.spawnProjectile(true, slot.traitId, this.px, this.py, Math.cos(aimAngle) * 520, Math.sin(aimAngle) * 520, dmg, 1.1, activeColor, overcharged);
      }
    } else if (slot.traitId === 'moon_jelly') {
      const ringCount = overcharged ? 3 : 1;
      for (let i = 0; i < ringCount; i++) {
        this.spawnRing(this.px, this.py, activeColor, 18 + i * 6);
      }
      const rad = overcharged ? def.range * 1.5 : def.range;
      for (const pr of this.queryPredatorsNear(this.px, this.py, rad)) {
        this.damagePredator(pr, dmg, 'moon_jelly');
        if (payloadDef.statusEffect) pr.statuses[payloadDef.statusEffect] = 2.2;
        const ang = Math.atan2(pr.y - this.py, pr.x - this.px);
        pr.vx += Math.cos(ang) * 280;
        pr.vy += Math.sin(ang) * 280;
      }
      for (const r of this.rivalSlugs) {
        if (r.alive && Math.hypot(r.x - this.px, r.y - this.py) < rad + r.radius) {
          this.damageRivalSlug(r, dmg);
        }
      }
      if (this.boss && this.boss.alive && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < rad + this.boss.radius) {
        this.damageBoss(dmg, 'moon_jelly');
      }
      for (const proj of this.projectiles) {
        if (proj.active && !proj.fromPlayer && Math.hypot(proj.x - this.px, proj.y - this.py) < rad) {
          proj.active = false;
        }
      }
    } else if (vector === 'polyp' && (slot.traitId === 'hydra' || this.slots.length >= 2)) {
      const count = overcharged ? 4 : 1;
      for (let i = 0; i < count; i++) {
        const ang = aimAngle + (i * Math.PI * 2) / count;
        this.polyps.push({
          x: this.px + Math.cos(ang) * 45,
          y: this.py + Math.sin(ang) * 45,
          life: 14,
          cooldown: 0.2,
          color: activeColor,
        });
      }
    } else if (vector === 'ribbon' || slot.traitId === 'sea_nettle') {
      const arcs = overcharged ? 7 : 3;
      for (let i = 0; i < arcs; i++) {
        const spread = (i - (arcs - 1) / 2) * 0.24;
        const a = aimAngle + spread;
        this.spawnProjectile(true, slot.traitId, this.px, this.py, Math.cos(a) * 470, Math.sin(a) * 470, dmg * 0.78, 1.0, activeColor, overcharged);
      }
    } else {
      const jetBoost = this.inJetCurrent ? 1.35 : 1.0;
      const speed = (vector === 'beam' || vector === 'harpoon' ? 780 : 540) * jetBoost;
      const count = overcharged && catalystDef?.catalystRole === 'homing' ? 6 : 1;
      for (let i = 0; i < count; i++) {
        const a = aimAngle + (i - (count - 1) / 2) * 0.22;
        this.spawnProjectile(true, slot.traitId, this.px, this.py, Math.cos(a) * speed, Math.sin(a) * speed, dmg, 1.4, activeColor, overcharged);
      }
    }
  }

  private spawnProjectile(
    fromPlayer: boolean,
    traitId: Projectile['traitId'],
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    maxLife: number,
    color: string,
    overcharged: boolean
  ): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    const catalystRole = this.slots[2] ? STOLEN_TRAITS[this.slots[2].traitId].catalystRole : null;
    slot.active = true;
    slot.fromPlayer = fromPlayer;
    slot.traitId = traitId;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.radius = overcharged ? 10 : traitId === 'enemy_boulder' ? 18 : 6;
    slot.damage = damage;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.pierce = traitId === 'box_jelly' || traitId === 'cone_snail' ? 3 + (this.upgradeStacks.chain_targets ?? 0) : 0;
    slot.bounces =
      traitId === 'arctic_jelly' ||
      traitId === 'comb_jelly' ||
      catalystRole === 'ricochet' ||
      this.hasSynergy('chimera_arsenal_evo')
        ? 2
        : 0;
    slot.homing = traitId === 'sea_angel' || catalystRole === 'homing';
    slot.overcharged = overcharged;
    slot.color = color;
    slot.trail = [{ x, y }];
  }

  private spawnPredator(): void {
    const angle = this.rng.range(0, Math.PI * 2);
    const dist = this.rng.range(420, 780); // Anti-spawn-camping protection!
    const x = Math.max(80, Math.min(WORLD_WIDTH - 80, this.px + Math.cos(angle) * dist));
    const y = Math.max(80, Math.min(WORLD_HEIGHT - 80, this.py + Math.sin(angle) * dist));
    const biome = getBiomeAtY(y);

    const pool: PredatorKind[] =
      biome === 'shallows'
        ? ['crab', 'pufferfish', 'barracuda', 'navanax']
        : biome === 'labyrinth'
        ? ['crab', 'moray_eel', 'lionfish', 'triggerfish', 'navanax']
        : biome === 'twilight'
        ? ['lionfish', 'barracuda', 'sea_turtle', 'mantis_shrimp']
        : ['moray_eel', 'mantis_shrimp', 'sea_turtle', 'nemesis'];

    const kind = this.wave >= 4 && this.rng.next() < 0.08 ? 'nemesis' : this.rng.pick(pool);
    const diffMult = this.difficulty === 'tidepool' ? 0.75 : this.difficulty === 'mariana_trench' ? 1.35 : 1.0;
    const waveScale = 1 + (this.wave - 1) * 0.14;

    const baseStats: Record<PredatorKind, { r: number; hp: number; spd: number; dmg: number }> = {
      crab: { r: 22, hp: 55, spd: 130, dmg: 14 },
      pufferfish: { r: 20, hp: 48, spd: 115, dmg: 12 },
      moray_eel: { r: 24, hp: 72, spd: 175, dmg: 18 },
      lionfish: { r: 23, hp: 62, spd: 120, dmg: 14 },
      triggerfish: { r: 22, hp: 68, spd: 145, dmg: 20 },
      mantis_shrimp: { r: 26, hp: 115, spd: 165, dmg: 24 },
      barracuda: { r: 21, hp: 52, spd: 195, dmg: 15 },
      sea_turtle: { r: 30, hp: 130, spd: 125, dmg: 16 },
      navanax: { r: 21, hp: 64, spd: 155, dmg: 16 },
      nemesis: { r: 28, hp: 160, spd: 165, dmg: 22 },
    };

    const st = baseStats[kind];
    // Dynamic difficulty: ease pressure if player < 10% HP
    const mercyMult = this.hp < this.maxHp * 0.1 ? 0.8 : 1.0;

    let resistTrait: StolenTraitId | null = null;
    if (kind === 'nemesis') {
      const topEntry = Object.entries(this.stats.damageByTrait).sort((a, b) => b[1] - a[1])[0];
      if (topEntry && topEntry[0] in STOLEN_TRAITS) {
        resistTrait = topEntry[0] as StolenTraitId;
      }
    }

    this.predators.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: st.r,
      hp: Math.round(st.hp * waveScale * diffMult * mercyMult),
      maxHp: Math.round(st.hp * waveScale * diffMult * mercyMult),
      speed: st.spd * (this.activeModifier === 'Predator Frenzy' ? 1.28 : 1),
      damage: Math.round(st.dmg * diffMult),
      state: kind === 'moray_eel' ? 'ambush_wait' : 'patrol',
      stateTimer: 0,
      attackCooldown: this.rng.range(1.0, 2.4),
      telegraphAngle: 0,
      statuses: {},
      resistTrait,
      hitFlash: 0,
      deathAnim: 0,
      alive: true,
    });
  }

  private spawnBoss(kind: BossKind): void {
    const names: Record<BossKind, string> = {
      crown_titan: 'Crown-of-Thorns Titan',
      abyssal_angler: 'Abyssal Anglerfish',
      goliath_box_jelly: 'Goliath Box-Jelly Leviathan',
      kraken_juvenile: 'Kraken Juvenile',
    };
    const hpMap: Record<BossKind, number> = {
      crown_titan: 1150,
      abyssal_angler: 1550,
      goliath_box_jelly: 2050,
      kraken_juvenile: 2700,
    };
    const diffMult = this.difficulty === 'tidepool' ? 0.78 : this.difficulty === 'mariana_trench' ? 1.35 : 1.0;
    const maxHp = Math.round(hpMap[kind] * diffMult);
    this.boss = {
      id: this.nextEntityId++,
      kind,
      name: names[kind],
      x: Math.max(200, Math.min(WORLD_WIDTH - 200, this.px + 380)),
      y: Math.max(200, Math.min(WORLD_HEIGHT - 200, this.py)),
      vx: 0,
      vy: 0,
      angle: Math.PI,
      radius: 62,
      hp: maxHp,
      maxHp,
      phase: 1,
      maxPhases: 3,
      attackTimer: 2.0,
      patternIndex: 0,
      lureX: this.px + 180,
      lureY: this.py,
      hitFlash: 0,
      alive: true,
    };
    this.audio.playBossSpawn();
    this.pushToast('Apex Predator', `${names[kind]} enters the reef!`, 'warning');
  }

  private updatePredators(dt: number): void {
    for (const pr of this.predators) {
      if (!pr.alive) continue;
      if (pr.deathAnim > 0) {
        pr.deathAnim -= dt * 2.2;
        if (pr.deathAnim <= 0) pr.alive = false;
        continue;
      }

      if (pr.hitFlash > 0) pr.hitFlash -= dt * 5;
      if (pr.attackCooldown > 0) pr.attackCooldown -= dt;

      // Status effects DoT & stun
      let speedMult = 1.0;
      if (pr.statuses.burn && pr.statuses.burn > 0) {
        pr.statuses.burn -= dt;
        pr.hp -= 12 * dt;
      }
      if (pr.statuses.corrosion && pr.statuses.corrosion > 0) {
        pr.statuses.corrosion -= dt;
        pr.hp -= 8 * dt;
      }
      if (pr.statuses.chill && pr.statuses.chill > 0) {
        pr.statuses.chill -= dt;
        speedMult *= 0.52;
      }
      if (pr.statuses.paralysis && pr.statuses.paralysis > 0) {
        pr.statuses.paralysis -= dt;
        speedMult = 0;
      }
      if (pr.statuses.blind && pr.statuses.blind > 0) {
        pr.statuses.blind -= dt;
      }

      // Chemical Chain-Reactions across afflicted enemies!
      if ((pr.statuses.paralysis ?? 0) > 0 && (pr.statuses.burn ?? 0) > 0) {
        pr.statuses.paralysis = 0;
        pr.statuses.burn = 0;
        this.triggerChemicalReaction(pr, 'electrolytic');
      } else if ((pr.statuses.corrosion ?? 0) > 0 && (pr.statuses.blind ?? 0) > 0) {
        pr.statuses.corrosion = 0;
        pr.statuses.blind = 0;
        this.triggerChemicalReaction(pr, 'acid_bomb');
      }

      if (pr.hp <= 0) {
        this.killPredator(pr);
        continue;
      }

      // Dynamic Dissolved Oxygen hypoxia slowdown for gill-breathing fish!
      if (this.oxygenMgL < 4.5 && (pr.kind === 'barracuda' || pr.kind === 'triggerfish' || pr.kind === 'lionfish')) {
        speedMult *= 0.72;
      }

      // Aposematic Fever OR Stage 4 Apex Leviathan intimidation makes smaller hunters scatter!
      const isFleeing = (this.feverTimer > 0 && pr.radius < 28) || (this.growthStage >= 4 && pr.radius <= 24);

      let targetX = this.px;
      let targetY = this.py;
      if (this.decoys.length > 0) {
        targetX = this.decoys[0].x;
        targetY = this.decoys[0].y;
      }

      const dToPlayer = Math.hypot(targetX - pr.x, targetY - pr.y);
      const canDetect = !this.inKelp && this.aggroResetTimer <= 0 && !pr.statuses.blind;
      if (dToPlayer < 130 && !isFleeing) {
        this.predatorDanger = Math.max(this.predatorDanger, 1 - dToPlayer / 130);
      }

      if (speedMult === 0) {
        pr.vx *= 0.85;
        pr.vy *= 0.85;
      } else if (isFleeing && dToPlayer < 460) {
        const fleeAng = Math.atan2(pr.y - targetY, pr.x - targetX);
        pr.vx = Math.cos(fleeAng) * pr.speed * 1.25 * speedMult;
        pr.vy = Math.sin(fleeAng) * pr.speed * 1.25 * speedMult;
        pr.angle = fleeAng;
      } else if (pr.state === 'telegraph') {
        pr.stateTimer -= dt;
        pr.vx *= 0.8;
        pr.vy *= 0.8;
        if (pr.stateTimer <= 0) {
          pr.state = 'lunge';
          pr.stateTimer = 0.45;
          const lungeSpd = pr.kind === 'mantis_shrimp' ? 540 : 420;
          pr.vx = Math.cos(pr.telegraphAngle) * lungeSpd;
          pr.vy = Math.sin(pr.telegraphAngle) * lungeSpd;
          if (pr.kind === 'mantis_shrimp') {
            this.shockwave = { x: pr.x, y: pr.y, pulse: 1.0 };
            this.audio.playCavitationShock(0);
            this.spawnRing(pr.x, pr.y, '#e879f9', 16);
          }
        }
      } else if (pr.state === 'lunge') {
        pr.stateTimer -= dt;
        if (pr.stateTimer <= 0) {
          pr.state = 'patrol';
          pr.attackCooldown = 2.0;
        }
      } else {
        // Predator-vs-Predator Ecology (Turtles hunt Jellies; Morays ambush Triggerfish!)
        let huntedTarget = false;
        if (pr.kind === 'sea_turtle') {
          const jelly = this.prey.find((p) => p.alive && (p.traitId === 'moon_jelly' || p.traitId === 'sea_nettle') && Math.hypot(p.x - pr.x, p.y - pr.y) < 180);
          if (jelly) {
            const jAng = Math.atan2(jelly.y - pr.y, jelly.x - pr.x);
            pr.vx = Math.cos(jAng) * pr.speed * speedMult;
            pr.vy = Math.sin(jAng) * pr.speed * speedMult;
            pr.angle = jAng;
            huntedTarget = true;
            if (Math.hypot(jelly.x - pr.x, jelly.y - pr.y) < pr.radius + jelly.radius) {
              jelly.alive = false;
            }
          }
        } else if (pr.kind === 'moray_eel') {
          const trig = this.predators.find((o) => o.alive && o.kind === 'triggerfish' && Math.hypot(o.x - pr.x, o.y - pr.y) < 150);
          if (trig) {
            const tAng = Math.atan2(trig.y - pr.y, trig.x - pr.x);
            pr.vx = Math.cos(tAng) * pr.speed * 1.15 * speedMult;
            pr.vy = Math.sin(tAng) * pr.speed * 1.15 * speedMult;
            pr.angle = tAng;
            huntedTarget = true;
            if (Math.hypot(trig.x - pr.x, trig.y - pr.y) < pr.radius + trig.radius + 6) {
              this.damagePredator(trig, 22 * dt * 4, 'moray_ambush');
            }
          }
        }

        if (!huntedTarget) {
          if (pr.kind === 'navanax' && this.mucusWake.length > 0 && canDetect) {
            const scent = this.mucusWake[0];
            const sang = Math.atan2(scent.y - pr.y, scent.x - pr.x);
            pr.vx = Math.cos(sang) * pr.speed * 1.15 * speedMult;
            pr.vy = Math.sin(sang) * pr.speed * 1.15 * speedMult;
            pr.angle = sang;
          } else if (canDetect && dToPlayer < 520) {
            const ang = Math.atan2(targetY - pr.y, targetX - pr.x);
            const flank = pr.kind === 'barracuda' ? (pr.id % 2 === 0 ? 0.55 : -0.55) : pr.kind === 'crab' ? Math.sin(this.simTime * 4) * 0.45 : 0;
            pr.vx = Math.cos(ang + flank) * pr.speed * speedMult;
            pr.vy = Math.sin(ang + flank) * pr.speed * speedMult;
            pr.angle = ang;

            if (pr.attackCooldown <= 0) {
              if (pr.kind === 'crab' || pr.kind === 'moray_eel' || pr.kind === 'mantis_shrimp' || pr.kind === 'triggerfish') {
                if (dToPlayer < 260) {
                  pr.state = 'telegraph';
                  pr.stateTimer = 0.55;
                  const lead = this.wave >= 4 ? 0.25 : 0;
                  pr.telegraphAngle = Math.atan2(targetY + this.pvy * lead - pr.y, targetX + this.pvx * lead - pr.x);
                }
              } else if (pr.kind === 'pufferfish') {
                pr.state = 'puffed';
                pr.radius = 34;
                pr.attackCooldown = 2.6;
                for (let s = 0; s < 8; s++) {
                  const sa = (s * Math.PI * 2) / 8;
                  this.spawnProjectile(false, 'enemy_spine', pr.x, pr.y, Math.cos(sa) * 260, Math.sin(sa) * 260, pr.damage * 0.7, 1.8, '#fde047', false);
                }
              } else if (pr.kind === 'lionfish') {
                pr.attackCooldown = 2.4;
                for (let s = -2; s <= 2; s++) {
                  const sa = ang + s * 0.22;
                  this.spawnProjectile(false, 'enemy_spine', pr.x, pr.y, Math.cos(sa) * 290, Math.sin(sa) * 290, pr.damage * 0.8, 2.0, '#fb7185', false);
                }
              }
            }
          } else {
            pr.vx += Math.cos(this.simTime + pr.id) * 20 * dt;
            pr.vy += Math.sin(this.simTime * 0.8 + pr.id) * 20 * dt;
          }
        }
      }

      if (pr.kind === 'pufferfish' && pr.state === 'puffed' && pr.attackCooldown < 1.2) {
        pr.state = 'patrol';
        pr.radius = 20;
      }

      pr.x = Math.max(40, Math.min(WORLD_WIDTH - 40, pr.x + pr.vx * dt));
      pr.y = Math.max(30, Math.min(WORLD_HEIGHT - 40, pr.y + pr.vy * dt));

      // Predator infighting (lunging predators slam crabs & other predators!)
      if (pr.state === 'lunge') {
        for (const other of this.queryPredatorsNear(pr.x, pr.y, pr.radius + 10)) {
          if (other.id !== pr.id) {
            this.damagePredator(other, pr.damage * 1.15, 'infight');
          }
        }
      }

      // Collision with player + Vampire Mandibles drain + Stage 4/5 Swallow + Near-Miss Graze!
      const playerDist = Math.hypot(this.px - pr.x, this.py - pr.y);
      if (playerDist < pr.radius + 20) {
        if (this.growthStage >= 4 && pr.radius <= (this.growthStage >= 5 ? 30 : 24) && this.dashTimer > 0) {
          this.killPredator(pr);
          this.hp = Math.min(this.maxHp, this.hp + 10);
          this.chompAnim = 1;
          continue;
        }
        if (!isFleeing) {
          this.damagePlayer(pr.damage, pr.kind.replace('_', ' '));
        }
        const mandibleBonus = this.evolvedParts.has('vampire_mandibles') ? 28 : 0;
        if (mandibleBonus > 0) {
          this.hp = Math.min(this.maxHp, this.hp + 8);
          this.chompAnim = 1;
        }
        const counterDmg = this.cerata.length * (this.feverTimer > 0 ? 5.5 : 2.5) + mandibleBonus;
        this.damagePredator(pr, counterDmg, mandibleBonus > 0 ? 'vampire_mandibles' : 'counter');
      } else if (playerDist < pr.radius + 58 && this.dashTimer > 0 && pr.attackCooldown > 1.35) {
        pr.attackCooldown = 1.25;
        this.stats.nearMissCount++;
        this.addFever(20);
        this.stamina = Math.min(this.maxStamina, this.stamina + this.maxStamina * 0.18);
        this.comboMult = Math.min(5, +(this.comboMult + 0.25).toFixed(2));
        this.comboTimer = 4.0;
        this.audio.playGrazeWhoosh();
        if (this.evolvedParts.has('vampire_cloak')) {
          this.damagePredator(pr, 16, 'vampire_cloak');
          pr.statuses.blind = Math.max(pr.statuses.blind ?? 0, 1.5);
          this.hp = Math.min(this.maxHp, this.hp + 6);
        }
        this.spawnFloatingText(this.px, this.py - 30, 'GRAZE +18% DASH!', '#22d3ee', 1.05);
        if (this.stats.nearMissCount >= 15 && !this.demoMode) {
          this.unlockAchievement('graze_artist');
        }
      }
    }

    this.predatorDanger = Math.max(0, this.predatorDanger - dt * 2.5);
  }

  private triggerChemicalReaction(origin: PredatorEntity, kind: 'electrolytic' | 'cryo_shatter' | 'acid_bomb'): void {
    this.stats.chainReactions++;
    this.addFever(18);
    this.advanceContract('chain_reaction', 1);
    this.unlockAchievement('chain_chemist');
    this.audio.playChainReaction();

    if (kind === 'electrolytic') {
      this.spawnFloatingText(origin.x, origin.y - 24, 'ELECTROLYTIC PLASMA ARC!', '#38bdf8', 1.2);
      this.damagePredator(origin, 54, 'chain_reaction');
      for (const n of this.queryPredatorsNear(origin.x, origin.y, 220).slice(0, 3)) {
        if (n.id !== origin.id) {
          this.damagePredator(n, 48, 'chain_reaction');
          this.lightningBolts.push({
            points: this.buildJaggedPoints(origin.x, origin.y, n.x, n.y),
            color: '#67e8f9',
            life: 0.3,
            maxLife: 0.3,
          });
        }
      }
    } else if (kind === 'cryo_shatter') {
      this.spawnFloatingText(origin.x, origin.y - 24, 'CRYO-SHATTER!', '#93c5fd', 1.25);
      this.damagePredator(origin, 65, 'chain_reaction');
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        this.spawnProjectile(true, 'arctic_jelly', origin.x, origin.y, Math.cos(a) * 460, Math.sin(a) * 460, 26, 0.85, '#93c5fd', false);
      }
    } else {
      this.spawnFloatingText(origin.x, origin.y - 24, 'DIGESTIVE ACID BOMB!', '#84cc16', 1.2);
      this.spawnRing(origin.x, origin.y, '#84cc16', 24);
      for (const n of this.queryPredatorsNear(origin.x, origin.y, 175)) {
        n.statuses.corrosion = 3.5;
        this.damagePredator(n, 42, 'chain_reaction');
      }
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b || !b.alive) {
      this.bossDarkness = Math.max(0, this.bossDarkness - dt * 1.5);
      return;
    }

    if (b.hitFlash > 0) b.hitFlash -= dt * 5;
    const hpRatio = b.hp / b.maxHp;
    const newPhase = hpRatio < 0.33 ? 3 : hpRatio < 0.66 ? 2 : 1;
    if (newPhase > b.phase) {
      b.phase = newPhase;
      this.killCamTimer = 0.4;
      this.addShake(11, 0.3);
      this.spawnFloatingText(b.x, b.y - 70, `PHASE ${newPhase}!`, '#fb7185', 1.35);
      this.spawnRing(b.x, b.y, '#fb7185', 30);
    }

    // Darkness for Abyssal Anglerfish
    const wantDark = b.kind === 'abyssal_angler' && b.phase >= 2 ? 0.92 : 0;
    this.bossDarkness += (wantDark - this.bossDarkness) * Math.min(1, dt * 2);

    const ang = Math.atan2(this.py - b.y, this.px - b.x);
    b.angle = ang;
    const dist = Math.hypot(this.px - b.x, this.py - b.y);
    const spd = (b.kind === 'abyssal_angler' ? 145 : 105) * (1 + (b.phase - 1) * 0.22);
    if (dist > 150) {
      b.vx += (Math.cos(ang) * spd - b.vx) * dt * 3;
      b.vy += (Math.sin(ang) * spd - b.vy) * dt * 3;
    }
    b.x = Math.max(120, Math.min(WORLD_WIDTH - 120, b.x + b.vx * dt));
    b.y = Math.max(120, Math.min(WORLD_HEIGHT - 120, b.y + b.vy * dt));

    b.lureX = b.x + Math.cos(this.simTime * 1.6) * 140;
    b.lureY = b.y + Math.sin(this.simTime * 1.2) * 140;

    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      b.attackTimer = Math.max(1.1, 2.3 - b.phase * 0.35);
      b.patternIndex++;
      if (b.kind === 'crown_titan') {
        const count = 8 + b.phase * 3;
        for (let i = 0; i < count; i++) {
          const sa = (i * Math.PI * 2) / count + b.patternIndex * 0.35;
          this.spawnProjectile(false, 'enemy_spine', b.x, b.y, Math.cos(sa) * 260, Math.sin(sa) * 260, 16, 2.4, '#f97316', false);
        }
      } else if (b.kind === 'abyssal_angler') {
        b.vx = Math.cos(ang) * 440;
        b.vy = Math.sin(ang) * 440;
        this.siltCloudTimer = 1.6;
        this.addShake(8, 0.25);
      } else if (b.kind === 'goliath_box_jelly') {
        for (let i = 0; i < 6 + b.phase * 2; i++) {
          const sa = ang + (i - 3) * 0.28;
          this.spawnProjectile(false, 'enemy_arc', b.x, b.y, Math.cos(sa) * 320, Math.sin(sa) * 320, 18, 2.5, '#2dd4bf', false);
        }
      } else if (b.kind === 'kraken_juvenile') {
        if (b.patternIndex % 2 === 0) {
          this.spawnProjectile(false, 'enemy_boulder', b.x, b.y, Math.cos(ang) * 310, Math.sin(ang) * 310, 26, 2.6, '#94a3b8', false);
        } else {
          for (let i = -2; i <= 2; i++) {
            const sa = ang + i * 0.22;
            this.spawnProjectile(false, 'enemy_ink', b.x, b.y, Math.cos(sa) * 250, Math.sin(sa) * 250, 14, 2.2, '#6366f1', false);
          }
        }
      }
    }

    if (dist < b.radius + 20) {
      this.damagePlayer(22, b.name);
    }
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      if (p.homing && p.fromPlayer) {
        const target = this.queryPredatorsNear(p.x, p.y, 260)[0] ?? (this.boss?.alive ? this.boss : null);
        if (target) {
          const ang = Math.atan2(target.y - p.y, target.x - p.x);
          const spd = Math.hypot(p.vx, p.vy);
          p.vx += (Math.cos(ang) * spd - p.vx) * dt * 6;
          p.vy += (Math.sin(ang) * spd - p.vy) * dt * 6;
        }
      }

      const prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Halocline / Thermocline refraction when crossing 1000m layer!
      if ((prevY < THERMOCLINE_Y && p.y >= THERMOCLINE_Y) || (prevY > THERMOCLINE_Y && p.y <= THERMOCLINE_Y)) {
        p.vy *= 0.88;
        p.vx += Math.sign(p.vx || 1) * 28;
        this.spawnParticle(p.x, THERMOCLINE_Y, 0, 0, 5, '#7dd3fc', 0.35, 'ring');
      }

      // Trail ribbon history
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 9) p.trail.shift();

      // Ricochet off world bounds / coral caves
      if (p.bounces > 0 && (p.x < 40 || p.x > WORLD_WIDTH - 40 || p.y < 20 || p.y > WORLD_HEIGHT - 40)) {
        if (p.x < 40 || p.x > WORLD_WIDTH - 40) p.vx *= -1;
        if (p.y < 20 || p.y > WORLD_HEIGHT - 40) p.vy *= -1;
        p.bounces--;
        if (p.fromPlayer) this.advanceContract('ricochet_kill', 1);
      }

      if (p.fromPlayer) {
        if (p.traitId === 'fire_anemone' || p.overcharged) {
          for (const ep of this.projectiles) {
            if (ep.active && !ep.fromPlayer && Math.hypot(ep.x - p.x, ep.y - p.y) < ep.radius + p.radius + 8) {
              ep.active = false;
              this.spawnParticle(ep.x, ep.y, 0, 0, 8, '#fde047', 0.35, 'spark');
            }
          }
        }

        for (const pr of this.queryPredatorsNear(p.x, p.y, p.radius + 8)) {
          // Cryo-Shatter check when Cone Snail harpoon hits chilled target!
          if ((pr.statuses.chill ?? 0) > 0 && p.traitId === 'cone_snail') {
            pr.statuses.chill = 0;
            this.triggerChemicalReaction(pr, 'cryo_shatter');
          }
          this.damagePredator(pr, p.damage, p.traitId);
          const traitDef = p.traitId in STOLEN_TRAITS ? STOLEN_TRAITS[p.traitId as StolenTraitId] : null;
          if (traitDef?.statusEffect) {
            pr.statuses[traitDef.statusEffect] = 2.6;
          }
          const kb = p.traitId === 'cone_snail' ? 320 : 120;
          const ka = Math.atan2(p.vy, p.vx);
          pr.vx += Math.cos(ka) * kb;
          pr.vy += Math.sin(ka) * kb;

          if (p.pierce > 0) {
            p.pierce--;
          } else {
            p.active = false;
            break;
          }
        }

        if (p.active && this.boss && this.boss.alive) {
          if (Math.hypot(this.boss.x - p.x, this.boss.y - p.y) < this.boss.radius + p.radius) {
            this.damageBoss(p.damage, p.traitId);
            p.active = false;
          }
        }
        if (p.active) {
          for (const r of this.rivalSlugs) {
            if (!r.alive) continue;
            if (Math.hypot(r.x - p.x, r.y - p.y) < r.radius + p.radius + 4) {
              this.damageRivalSlug(r, p.damage);
              if (p.pierce > 0) p.pierce--;
              else {
                p.active = false;
                break;
              }
            }
          }
        }
      } else {
        if (Math.hypot(this.px - p.x, this.py - p.y) < 18 + p.radius) {
          this.damagePlayer(p.damage, p.traitId === 'enemy_boulder' ? 'Kraken Boulder' : 'Venom Spine');
          p.active = false;
        }
      }
    }
  }

  private damagePredator(pr: PredatorEntity, amount: number, source: string): void {
    if (!pr.alive || pr.deathAnim > 0) return;
    if (pr.kind === 'sea_turtle' && source !== 'manowar' && source !== 'box_jelly' && source !== 'siphon' && source !== 'chimera') {
      amount *= 0.25;
    }
    if (pr.resistTrait && pr.resistTrait === source) {
      amount *= 0.45;
    }
    if (pr.statuses.corrosion && pr.statuses.corrosion > 0) {
      amount *= 1.25;
    }
    if (this.phLevel < 7.9 && (pr.kind === 'crab' || pr.kind === 'sea_turtle')) {
      amount *= 1.35;
    }
    if (this.feverTimer > 0 && pr.radius < 28) {
      amount *= 2.0;
    }

    pr.hp -= amount;
    pr.hitFlash = 1;
    this.stats.damageByTrait[source] = (this.stats.damageByTrait[source] ?? 0) + Math.round(amount);

    if (pr.hp <= 0) {
      this.killPredator(pr);
    }
  }

  private killPredator(pr: PredatorEntity): void {
    pr.deathAnim = 1;
    this.stats.kills++;
    this.addFever(14);
    this.comboMult = Math.min(5, +(this.comboMult + 0.1).toFixed(2));
    this.comboTimer = 4.0;
    this.hitStopTimer = Math.max(this.hitStopTimer, 0.028);
    if (pr.kind === 'crab' || pr.kind === 'sea_turtle') this.dietCounters.shell += 1;
    if (this.py > 1650) this.dietCounters.abyss += 1;
    this.updateDietMorph();

    // Trophic Vengeance bonus if slaying the predator species that ended last run!
    const isNemesisMatch =
      !this.demoMode &&
      this.saveData.lastKillerKind &&
      this.saveData.lastKillerKind.replace(/ /g, '_') === pr.kind;
    if (isNemesisMatch) {
      this.score += 350;
      this.biomassMg += 55;
      this.gainXp(45);
      this.spawnFloatingText(pr.x, pr.y - 34, 'TROPHIC VENGEANCE!', '#fb7185', 1.3);
      this.callbacks.onUnlockProgress((prev) => ({ ...prev, lastKillerKind: '' }));
    }

    const pts = Math.round((pr.kind === 'mantis_shrimp' || pr.kind === 'nemesis' ? 280 : 110) * this.comboMult);
    this.score += pts;
    this.biomassMg += 24;
    this.gainXp(26);
    this.injectDye(pr.x, pr.y, 200, 0, 0, 0);
    this.spawnDecal(pr.x, pr.y, pr.radius * 1.1, '#22d3ee');
    this.spawnFloatingText(pr.x, pr.y - 12, `+${pts}`, '#fde047', 1.0);
    if (Math.random() < 0.45) {
      this.prey.push({
        id: this.nextEntityId++,
        traitId: 'krill',
        x: pr.x,
        y: pr.y,
        vx: 0,
        vy: 0,
        radius: 10,
        hp: 5,
        maxHp: 5,
        shiny: false,
        isMimic: false,
        mimicRevealed: false,
        retractedTimer: 0,
        pulsePhase: 0,
        guardAngle: 0,
        hasGuard: false,
        alive: true,
      });
    }
  }

  private damageBoss(amount: number, source: string): void {
    const b = this.boss;
    if (!b || !b.alive) return;
    b.hp -= amount;
    b.hitFlash = 1;
    this.stats.damageByTrait[source] = (this.stats.damageByTrait[source] ?? 0) + Math.round(amount);

    if (b.hp <= 0) {
      b.alive = false;
      this.boss = null;
      this.stats.bossesDefeated.push(b.kind);
      this.score += 1500;
      this.gainXp(180);
      this.relics.push(`${b.name} Organ`);
      this.addShake(15, 0.45);
      this.hitStopTimer = 0.08;
      this.audio.playEvolutionFanfare();
      this.pushToast('Apex Relic Obtained!', `${b.name} defeated — bleached corals bloom back to life!`, 'achievement');

      // Environmental storytelling: bloom bleached corals!
      for (const f of this.features) {
        if (f.bleached) f.bleached = false;
      }

      if (!this.demoMode) {
        this.unlockAchievement('apex_hunter');
        this.unlockAchievement('reef_healer');
        this.callbacks.onUnlockProgress((prev) => {
          const bosses = prev.discoveredBosses.includes(b.kind) ? prev.discoveredBosses : [...prev.discoveredBosses, b.kind];
          return {
            ...prev,
            restoredReefCount: (prev.restoredReefCount ?? 0) + 1,
            discoveredBosses: bosses,
            bossRushUnlocked: bosses.length >= 4 || prev.bossRushUnlocked,
          };
        });
      }

      if (this.mode === 'boss_rush') {
        const order: BossKind[] = ['crown_titan', 'abyssal_angler', 'goliath_box_jelly', 'kraken_juvenile'];
        const nextIdx = this.stats.bossesDefeated.length;
        if (nextIdx < order.length) {
          this.spawnBoss(order[nextIdx]);
        }
      }
    }
  }

  private damagePlayer(amount: number, killerName: string): void {
    if (this.demoMode || this.coyoteInvuln > 0) return;

    const urchinArmor = this.evolvedParts.has('urchin_fortress') ? 0.75 : 1.0;
    const pufferArmor = this.evolvedParts.has('puffer_belly') ? 0.82 : 1.0;
    const auraArmor = this.dietMorph === 'chitin_plates' && this.dietMasteryAura ? 0.85 : 1.0;
    const armorMult = Math.max(0.28, (1 - (this.upgradeStacks.aposematic_armor ?? 0) * 0.12) * urchinArmor * pufferArmor * auraArmor);
    let dmg = amount * armorMult * (this.acidVentDebuffTimer > 0 ? 1.35 : 1.0);

    if (this.evolvedParts.has('urchin_fortress') || this.evolvedParts.has('puffer_belly')) {
      for (const pr of this.queryPredatorsNear(this.px, this.py, 72)) {
        this.damagePredator(pr, 32, 'urchin_fortress');
      }
      const burstCount = this.evolvedParts.has('puffer_belly') ? 8 : 4;
      for (let i = 0; i < burstCount; i++) {
        const ua = (i * Math.PI * 2) / burstCount + this.simTime;
        this.spawnProjectile(true, 'gold_sponge', this.px, this.py, Math.cos(ua) * 380, Math.sin(ua) * 380, 18, 0.75, '#c084fc', false);
      }
    }

    // Gold Sponge / Nautilus Shell shield absorbs & reflects puffer-spine explosions!
    if (this.shieldHp > 0) {
      const absorbed = Math.min(this.shieldHp, dmg);
      this.shieldHp -= absorbed;
      dmg -= absorbed;
      if (this.shieldHp <= 0.1) {
        this.audio.playShieldShatter();
        for (let i = 0; i < 8; i++) {
          const sa = (i * Math.PI * 2) / 8;
          this.spawnProjectile(true, 'gold_sponge', this.px, this.py, Math.cos(sa) * 420, Math.sin(sa) * 420, 26, 0.9, '#eab308', false);
        }
      }
    }

    if (dmg <= 0.2) return;
    this.hp -= dmg;
    this.coyoteInvuln = 0.45;
    this.hitFlash = 1;
    this.addShake(7, 0.18);

    if (dmg >= 16 && this.cerata.length > 2) {
      this.decoys.push({
        x: this.px - Math.cos(this.pAngle) * 24,
        y: this.py - Math.sin(this.pAngle) * 24,
        angle: this.pAngle + Math.PI,
        life: 4.5,
        color: this.colorHistory[0] ?? '#22d3ee',
      });
      this.spawnFloatingText(this.px, this.py - 28, 'CERATA AUTOTOMY DECOY!', '#f472b6', 0.95);
    }

    if (this.hp > 0 && this.hp < this.stats.closestCallHp) {
      this.stats.closestCallHp = Math.round(this.hp);
    }

    if (this.hp <= 0) {
      this.endRun(killerName);
    }
  }

  private endRun(killerName: string): void {
    this.hp = Math.max(0, this.hp);
    this.running = false;
    this.paused = true;
    this.stats.score = this.score;
    this.stats.killerName = killerName;
    this.finalizeRun();
  }

  private finalizeRun(): void {
    const geneGreed = 1 + (this.saveData.geneLevels.dna_greed ?? 0) * 0.15;
    const modBonus = this.activeModifier === 'Predator Frenzy' ? 1.5 : 1.0;
    const dnaEarned = Math.max(10, Math.round((this.score * 0.04 + this.wave * 12) * geneGreed * modBonus));
    const formName = `${STARTING_SPECIES.find((s) => s.id === this.speciesId)?.name ?? 'Nudibranch'} · Lv.${this.level}`;
    const killerKey = this.stats.killerName !== '3-Min Sprint Complete' ? this.stats.killerName.toLowerCase().replace(/ /g, '_') : '';

    this.callbacks.onUnlockProgress((prev) => {
      const newBest = Math.max(prev.bestScore, this.score);
      const dailyBoard =
        this.mode === 'daily' || this.mode === 'daily_sprint'
          ? [
              ...prev.dailyLeaderboard,
              { date: getTodayDateKey(), score: this.score, wave: this.wave, species: this.speciesId },
            ]
              .sort((a, b) => b.score - a.score)
              .slice(0, 10)
          : prev.dailyLeaderboard;

      const unlockedPalettes = [...prev.unlockedPalettes];
      if (this.growthStage >= 3 && !unlockedPalettes.includes('abyssal_neon')) unlockedPalettes.push('abyssal_neon');
      if (this.biomassMg >= 300 && !unlockedPalettes.includes('solar_jade')) unlockedPalettes.push('solar_jade');
      if (this.stats.kills >= 12 && !unlockedPalettes.includes('crimson_royalty')) unlockedPalettes.push('crimson_royalty');

      return {
        ...prev,
        dnaCurrency: prev.dnaCurrency + dnaEarned,
        bestScore: newBest,
        bestWave: Math.max(prev.bestWave, this.wave),
        bestFormName: this.score >= prev.bestScore ? formName : prev.bestFormName,
        lastKillerKind: killerKey || prev.lastKillerKind,
        unlockedPalettes,
        dailyLeaderboard: dailyBoard,
        ghostReplay: this.score >= prev.bestScore && this.ghostSamples.length > 10 ? this.ghostSamples : prev.ghostReplay,
      };
    });

    this.callbacks.onGameOver(this.stats, this.runSeed);
  }

  private spawnBiomassOrbBurst(x: number, y: number, count: number, mgEach: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count + this.rng.range(-0.25, 0.25);
      const spd = this.rng.range(60, 140);
      this.prey.push({
        id: this.nextEntityId++,
        traitId: 'moon_jelly',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        radius: 11,
        hp: 5,
        maxHp: 5,
        shiny: true,
        isMimic: false,
        mimicRevealed: false,
        isOrb: true,
        orbMg: mgEach,
        retractedTimer: 0,
        pulsePhase: i,
        guardAngle: 0,
        hasGuard: false,
        alive: true,
      });
    }
    this.spawnRing(x, y, color, 24);
  }

  private updateRivalSlugs(dt: number): void {
    const crownId = this.getCurrentCrownHolderId();
    for (let idx = 0; idx < this.rivalSlugs.length; idx++) {
      const r = this.rivalSlugs[idx];
      if (!r.alive) {
        r.respawnTimer -= dt;
        if (r.respawnTimer <= 0) {
          r.alive = true;
          r.x = this.rng.range(240, WORLD_WIDTH - 240);
          r.y = this.rng.range(200, WORLD_HEIGHT - 280);
          r.biomassMg = Math.max(45, Math.round(this.biomassMg * 0.75));
          r.level = Math.max(1, Math.min(18, Math.floor(r.biomassMg / 35) + 1));
          r.maxHp = 85 + r.level * 14;
          r.hp = r.maxHp;
          r.radius = Math.min(34, 15 + r.level * 0.9);
        }
        continue;
      }

      if (r.hitFlash > 0) r.hitFlash -= dt * 5;
      if (r.dashCooldown > 0) r.dashCooldown -= dt;
      if (r.dashTimer > 0) r.dashTimer -= dt;

      let targetX = r.x + Math.cos(this.simTime * 0.6 + idx * 1.3) * 140;
      let targetY = r.y + Math.sin(this.simTime * 0.5 + idx * 1.1) * 140;

      // Graze nearest prey or hunt weaker slugs/player
      let bestPrey: PreyEntity | null = null;
      let bestDist = 340;
      for (const p of this.prey) {
        if (!p.alive) continue;
        const d = Math.hypot(p.x - r.x, p.y - r.y);
        if (d < bestDist) {
          bestDist = d;
          bestPrey = p;
        }
      }

      const dPlayer = Math.hypot(this.px - r.x, this.py - r.y);
      if (r.archetype === 'stalker' && dPlayer < 360 && r.biomassMg > this.biomassMg * 1.1 && !this.demoMode) {
        targetX = this.px;
        targetY = this.py;
        if (r.dashCooldown <= 0 && dPlayer < 190) {
          r.dashCooldown = 3.5;
          r.dashTimer = 0.28;
        }
      } else if (dPlayer < 240 && r.biomassMg < this.biomassMg * 0.72) {
        targetX = r.x + (r.x - this.px);
        targetY = r.y + (r.y - this.py);
      } else if (bestPrey) {
        targetX = bestPrey.x;
        targetY = bestPrey.y;
      }

      const desAng = Math.atan2(targetY - r.y, targetX - r.x);
      let diff = desAng - r.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      r.angle += diff * Math.min(1, dt * 5.2);

      const spd = (r.dashTimer > 0 ? 340 : 148) + Math.min(40, r.level * 2);
      r.vx = Math.cos(r.angle) * spd;
      r.vy = Math.sin(r.angle) * spd;
      r.x = Math.max(80, Math.min(WORLD_WIDTH - 80, r.x + r.vx * dt));
      r.y = Math.max(80, Math.min(WORLD_HEIGHT - 80, r.y + r.vy * dt));

      if (r.spine.length > 0) {
        r.spine[0].x = r.x;
        r.spine[0].y = r.y;
        r.spine[0].angle = r.angle;
        for (let s = 1; s < r.spine.length; s++) {
          const prev = r.spine[s - 1];
          const cur = r.spine[s];
          const a = Math.atan2(cur.y - prev.y, cur.x - prev.x);
          cur.x = prev.x + Math.cos(a) * 11;
          cur.y = prev.y + Math.sin(a) * 11;
          cur.angle = a + Math.PI;
        }
      }

      // Rival consumes nearby prey & grows biomass
      if (bestPrey && bestDist < r.radius + 16) {
        bestPrey.alive = false;
        r.biomassMg += bestPrey.isOrb ? 18 : bestPrey.traitId === 'krill' ? 10 : 22;
        r.level = Math.max(1, Math.min(20, Math.floor(r.biomassMg / 35) + 1));
        r.radius = Math.min(34, 15 + r.level * 0.9);
      }

      // Head-vs-Cerata .io Snip Mechanic! Player dashing across rival spine severs biomass orbs!
      if (!this.demoMode && r.spine.length > 3) {
        const playerHeadDist = Math.hypot(this.px - r.x, this.py - r.y);
        if (playerHeadDist < r.radius + 18) {
          if (this.dashTimer > 0 || this.biomassMg >= r.biomassMg) {
            this.damageRivalSlug(r, 42);
          } else {
            this.damagePlayer(14, r.name);
          }
        } else if (this.dashTimer > 0) {
          for (let s = 2; s < r.spine.length; s++) {
            const seg = r.spine[s];
            if (Math.hypot(this.px - seg.x, this.py - seg.y) < 30) {
              this.damageRivalSlug(r, 65);
              this.spawnBiomassOrbBurst(seg.x, seg.y, 3, 18, r.primaryColor);
              this.audio.playRivalSteal();
              this.spawnFloatingText(seg.x, seg.y - 20, 'TAIL SNIP!', '#22d3ee', 1.2);
              break;
            }
          }
        }
      }

      // Award Crown kill bonus handled inside damageRivalSlug
      void crownId;
    }
  }

  private damageRivalSlug(r: RivalSlug, dmg: number): void {
    if (!r.alive) return;
    const wasCrown = r.id === this.getCurrentCrownHolderId();
    r.hp -= dmg;
    r.hitFlash = 1;
    if (r.hp <= 0) {
      r.alive = false;
      r.respawnTimer = 14;
      this.stats.kills++;
      this.biomassMg += Math.max(35, Math.round(r.biomassMg * 0.4));
      this.score += 420;
      this.spawnBiomassOrbBurst(r.x, r.y, 5, 22, r.primaryColor);
      this.audio.playRivalSteal();
      if (wasCrown && !this.demoMode) {
        this.hp = this.maxHp;
        this.gainXp(this.xpNext);
        this.spawnFloatingText(r.x, r.y - 36, 'CROWN STOLEN! +1 LVL', '#fde047', 1.45);
      } else {
        this.spawnFloatingText(r.x, r.y - 24, `DEVOURED ${r.name.toUpperCase()}!`, '#38bdf8', 1.2);
      }
    }
  }

  private getCurrentCrownHolderId(): string {
    let bestId = 'player';
    let bestMg = this.biomassMg;
    for (const r of this.rivalSlugs) {
      if (r.alive && r.biomassMg > bestMg) {
        bestMg = r.biomassMg;
        bestId = r.id;
      }
    }
    return bestId;
  }

  private updateBaitballs(dt: number): void {
    for (let i = 0; i < this.baitballs.length; i++) {
      const f = this.baitballs[i];
      let cx = 0;
      let cy = 0;
      let avx = 0;
      let avy = 0;
      let count = 0;
      for (let j = 0; j < this.baitballs.length; j++) {
        if (i === j || this.baitballs[j].schoolId !== f.schoolId) continue;
        const o = this.baitballs[j];
        cx += o.x;
        cy += o.y;
        avx += o.vx;
        avy += o.vy;
        count++;
        const dx = f.x - o.x;
        const dy = f.y - o.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < 24) {
          f.vx += (dx / d) * 180 * dt;
          f.vy += (dy / d) * 180 * dt;
        }
      }
      if (count > 0) {
        cx /= count;
        cy /= count;
        avx /= count;
        avy /= count;
        f.vx += (cx - f.x) * 1.4 * dt + (avx - f.vx) * 2.0 * dt;
        f.vy += (cy - f.y) * 1.4 * dt + (avy - f.vy) * 2.0 * dt;
      }
      // Part dramatically away from player dashes!
      const pdx = f.x - this.px;
      const pdy = f.y - this.py;
      const pd = Math.hypot(pdx, pdy);
      if (pd > 0 && pd < (this.dashTimer > 0 ? 190 : 110)) {
        f.vx += (pdx / pd) * 620 * dt;
        f.vy += (pdy / pd) * 620 * dt;
      }
      const spd = Math.hypot(f.vx, f.vy);
      if (spd > 195) {
        f.vx = (f.vx / spd) * 195;
        f.vy = (f.vy / spd) * 195;
      } else if (spd < 55) {
        f.vx += Math.cos(this.simTime + i) * 40 * dt;
        f.vy += Math.sin(this.simTime + i) * 40 * dt;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < 120 || f.x > WORLD_WIDTH - 120) f.vx *= -1;
      if (f.y < 100 || f.y > 1700) f.vy *= -1;
    }
  }

  private updateDashGhosts(dt: number): void {
    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      this.dashGhosts[i].life -= dt;
      if (this.dashGhosts[i].life <= 0) this.dashGhosts.splice(i, 1);
    }
  }

  inspectAtScreen(sx: number, sy: number): void {
    const wm = this.screenToWorld(sx, sy);
    let best: InspectedCreature | null = null;
    let bestD = 70;
    for (const p of this.prey) {
      if (!p.alive) continue;
      const d = Math.hypot(p.x - wm.x, p.y - wm.y);
      if (d < bestD) {
        bestD = d;
        const def = p.traitId === 'krill' ? null : STOLEN_TRAITS[p.traitId];
        best = {
          name: def ? def.name : 'Antarctic Krill',
          scientificName: def ? def.scientificName : 'Euphausia superba',
          diet: def ? def.category.toUpperCase() : 'PLANKTIVORE',
          traitNote: def ? def.description : 'High-energy lipid & nitrogen source for rapid biomass growth.',
          depthMeters: getDepthMeters(p.y),
        };
      }
    }
    for (const r of this.rivalSlugs) {
      if (!r.alive) continue;
      const d = Math.hypot(r.x - wm.x, r.y - wm.y);
      if (d < bestD) {
        bestD = d;
        best = {
          name: r.name,
          scientificName: r.scientific,
          diet: `RIVAL ${r.archetype.toUpperCase()}`,
          traitNote: `Biomass ${Math.round(r.biomassMg)}mg · Stolen trait: ${STOLEN_TRAITS[r.traitId].name}`,
          depthMeters: getDepthMeters(r.y),
          biomassMg: Math.round(r.biomassMg),
        };
      }
    }
    for (const pr of this.predators) {
      if (!pr.alive) continue;
      const d = Math.hypot(pr.x - wm.x, pr.y - wm.y);
      if (d < bestD + pr.radius) {
        bestD = d;
        best = {
          name: pr.kind.replace(/_/g, ' ').toUpperCase(),
          scientificName: `Reef ${pr.kind}`,
          diet: 'CARNIVOROUS APEX',
          traitNote: `HP ${Math.round(pr.hp)}/${pr.maxHp} · ${this.getPredatorThreatTier(pr).toUpperCase()} threat tier`,
          depthMeters: getDepthMeters(pr.y),
        };
      }
    }
    this.inspectedCreature = best;
    this.emitHud();
  }

  private updatePolypsAndDecoys(dt: number): void {
    for (let i = this.polyps.length - 1; i >= 0; i--) {
      const po = this.polyps[i];
      po.life -= dt;
      if (po.life <= 0) {
        this.polyps.splice(i, 1);
        continue;
      }
      po.cooldown -= dt;
      if (po.cooldown <= 0) {
        const target = this.queryPredatorsNear(po.x, po.y, 280)[0];
        if (target) {
          po.cooldown = 0.75;
          const a = Math.atan2(target.y - po.y, target.x - po.x);
          this.spawnProjectile(true, 'hydra', po.x, po.y, Math.cos(a) * 440, Math.sin(a) * 440, 18, 0.9, po.color, false);
        }
      }
    }

    for (let i = this.decoys.length - 1; i >= 0; i--) {
      this.decoys[i].life -= dt;
      if (this.decoys[i].life <= 0) this.decoys.splice(i, 1);
    }

    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      this.lightningBolts[i].life -= dt;
      if (this.lightningBolts[i].life <= 0) this.lightningBolts.splice(i, 1);
    }
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'bubble' || pt.kind === 'oxygen') {
        pt.vy -= 28 * dt;
      } else if (pt.kind === 'ring') {
        pt.size += 240 * dt;
      }
    }
    for (const t of this.texts) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) t.active = false;
      t.y += t.vy * dt;
    }
    for (const d of this.decals) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) d.active = false;
    }
    for (const c of this.critters) {
      const dist = Math.hypot(c.x - this.px, c.y - this.py);
      if (dist < 140 && this.dashTimer > 0) {
        const a = Math.atan2(c.y - this.py, c.x - this.px);
        c.vx = Math.cos(a) * 180;
        c.vy = Math.sin(a) * 180;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.phase += dt * 5;
      if (c.x < 80 || c.x > WORLD_WIDTH - 80) c.vx *= -1;
      if (c.y < 80 || c.y > 1800) c.vy *= -1;
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    maxLife: number,
    kind: Particle['kind']
  ): void {
    const p = this.particles.find((pt) => !pt.active);
    if (!p) return;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.color = color;
    p.alpha = 1;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.kind = kind;
  }

  private spawnRing(x: number, y: number, color: string, size: number): void {
    this.spawnParticle(x, y, 0, 0, size, color, 0.45, 'ring');
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale: number): void {
    const t = this.texts.find((ft) => !ft.active);
    if (!t) return;
    t.active = true;
    t.x = x;
    t.y = y;
    t.vy = -42;
    t.text = text;
    t.color = color;
    t.life = 1.0;
    t.maxLife = 1.0;
    t.scale = scale;
  }

  private spawnDecal(x: number, y: number, radius: number, color: string): void {
    const d = this.decals.find((dc) => !dc.active);
    if (!d) return;
    d.active = true;
    d.x = x;
    d.y = y;
    d.radius = radius;
    d.color = color;
    d.life = 4.5;
    d.maxLife = 4.5;
  }

  private buildJaggedPoints(x1: number, y1: number, x2: number, y2: number): Array<{ x: number; y: number }> {
    const pts = [{ x: x1, y: y1 }];
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push({
        x: x1 + (x2 - x1) * t + this.rng.range(-16, 16),
        y: y1 + (y2 - y1) * t + this.rng.range(-16, 16),
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  private addShake(mag: number, time: number): void {
    if (this.settings.reducedMotion) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, time);
  }

  private pushToast(title: string, subtitle: string, kind: HudSnapshot['toastQueue'][number]['kind']): void {
    this.toasts.push({ id: this.toastId++, title, subtitle, kind });
    if (this.toasts.length > 3) this.toasts.shift();
    setTimeout(() => {
      this.toasts.shift();
    }, 3800);
  }

  private unlockAchievement(id: string): void {
    if (this.saveData.achievements.includes(id)) return;
    const def = ACHIEVEMENT_DEFS[id];
    if (!def) return;
    this.callbacks.onUnlockProgress((prev) => ({
      ...prev,
      achievements: prev.achievements.includes(id) ? prev.achievements : [...prev.achievements, id],
    }));
    this.pushToast(`Milestone: ${def.title}`, def.desc, 'achievement');
  }

  private screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const dpr = this.settings.quality === 'battery' ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas2d.width / dpr;
    const h = this.canvas2d.height / dpr;
    return {
      x: (sx - w / 2) / this.camZoom + this.camX,
      y: (sy - h / 2) / this.camZoom + this.camY,
    };
  }

  // ==================== RENDERING ====================
  private updateFluorometerReading(): void {
    const wm = this.is3DView ? { x: this.px + Math.cos(this.pAngle) * 120, y: this.py + Math.sin(this.pAngle) * 120 } : this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
    let bestName = 'Seawater Column';
    let sci = 'Pelagic Particulate';
    let kind = 'water';
    let peakNm = 490;
    let fvFm = 0.72;
    let bleached = false;
    let bestD = 130;

    for (const f of this.features) {
      const d = Math.hypot(f.x - wm.x, f.y - wm.y);
      if (d < f.radius + 35 && d < bestD) {
        bestD = d;
        kind = f.kind;
        bleached = f.bleached;
        if (f.kind === 'brain_coral' || f.kind === 'staghorn') {
          bestName = f.bleached ? 'Bleached Coral' : 'Healthy Coral Colony';
          sci = f.kind === 'brain_coral' ? 'Diploria labyrinthiformis' : 'Acropora cervicornis';
          peakNm = 508;
          fvFm = f.bleached ? 0.18 : Math.max(0.55, 0.84 - Math.max(0, 8.1 - this.phLevel) * 0.4);
        } else if (f.kind === 'kelp_forest') {
          bestName = 'Giant Kelp Canopy';
          sci = 'Macrocystis pyrifera';
          peakNm = 682;
          fvFm = 0.81;
        }
      }
    }
    for (const p of this.prey) {
      if (!p.alive || p.traitId === 'krill') continue;
      const d = Math.hypot(p.x - wm.x, p.y - wm.y);
      if (d < p.radius + 45 && d < bestD) {
        bestD = d;
        const def = STOLEN_TRAITS[p.traitId];
        bestName = def.name;
        sci = def.scientificName;
        kind = def.category;
        peakNm = def.emissionNm;
        fvFm = def.category === 'algae' ? 0.85 : 0.74;
        bleached = false;
      }
    }
    const curve = Array.from({ length: 16 }, (_, idx) => {
      const nm = 400 + idx * 20;
      const diff = (nm - peakNm) / 36;
      const amp = bleached ? 0.25 : 0.95;
      return Math.max(0.04, Math.min(1, amp * Math.exp(-diff * diff)));
    });
    this.fluorometerReading = { targetName: bestName, scientificName: sci, kind, peakNm, fvFm: Number(fvFm.toFixed(2)), bleached, curve };
  }

  private captureQuadratVoucher(): void {
    const wm = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
    let capturedName = '';
    let sci = '';
    let col = '#22d3ee';
    for (const p of this.prey) {
      if (p.alive && p.traitId !== 'krill' && Math.hypot(p.x - wm.x, p.y - wm.y) < 55) {
        const def = STOLEN_TRAITS[p.traitId];
        capturedName = def.name;
        sci = def.scientificName;
        col = def.color;
        break;
      }
    }
    if (!capturedName) {
      for (const pr of this.predators) {
        if (pr.alive && Math.hypot(pr.x - wm.x, pr.y - wm.y) < 60) {
          capturedName = pr.kind.replace(/_/g, ' ');
          sci = `Reef ${pr.kind}`;
          col = '#fb7185';
          break;
        }
      }
    }
    if (!capturedName) return;
    const existing = this.quadratVouchers.find((v) => v.species === capturedName);
    if (existing) existing.count++;
    else this.quadratVouchers.push({ species: capturedName, scientificName: sci, count: 1, color: col, depthMeters: getDepthMeters(wm.y) });
    this.spawnFloatingText(wm.x, wm.y - 14, `VOUCHER: ${capturedName}`, '#22d3ee', 1.0);
    this.audio.playUiClick();
    this.emitHud();
  }

  private computeShannonIndex(): number {
    const total = this.quadratVouchers.reduce((s, v) => s + v.count, 0);
    if (total === 0) return 0;
    let h = 0;
    for (const v of this.quadratVouchers) {
      const pi = v.count / total;
      if (pi > 0) h -= pi * Math.log(pi);
    }
    return Number(h.toFixed(2));
  }

  private render(): void {
    const daySun = Math.max(0.15, Math.sin(this.dayPhase * Math.PI * 2) * 0.5 + 0.5);
    const sunIntensity = daySun * (this.cloudCover ? 0.38 : 1.0);
    const depthNorm = Math.min(1, this.py / WORLD_HEIGHT);

    // 3D First-Person Organism Eye Perspective Mode!
    if (this.is3DView) {
      const dpr3 = 1;
      const vw = this.canvas2d.width;
      const vh = this.canvas2d.height;
      const offX = this.mouseScreen.x ? (this.mouseScreen.x / Math.max(1, window.innerWidth)) * 2 - 1 : 0;
      const offY = this.mouseScreen.y ? (this.mouseScreen.y / Math.max(1, window.innerHeight)) * 2 - 1 : 0;
      void dpr3;
      void vw;
      void vh;
      this.view3d.render({
        time: this.simTime,
        dt: 1 / Math.max(30, this.fps),
        px: this.px,
        py: this.py,
        pvx: this.pvx,
        pvy: this.pvy,
        pAngle: this.pAngle,
        dashTimer: this.dashTimer,
        chompAnim: this.chompAnim,
        radulaOut: this.radulaOut,
        isLatched: this.latchPredatorId !== null || this.latchBoss,
        feverActive: this.feverTimer > 0,
        nearestPreyAngle: this.nearestPreyAngle - this.pAngle,
        playerColor: this.colorHistory[0] ?? '#22d3ee',
        secondaryColor: this.colorHistory[1] ?? '#1d4ed8',
        depthNorm,
        sunIntensity,
        biome: getBiomeAtY(this.py),
        opticalFilter: this.opticalFilter,
        mouseOffsetX: this.paused || this.demoMode ? 0 : offX,
        mouseOffsetY: this.paused || this.demoMode ? 0 : offY,
        sensitivity: this.settings.cameraSensitivity3D,
        invertPitch: this.settings.invertPitch3D,
        growthStage: this.growthStage,
        evolvedParts: Array.from(this.evolvedParts),
        dietMorph: this.dietMorph,
        prey: this.prey.filter((p) => p.alive).map((p) => ({
          id: p.id,
          x: p.x,
          y: p.y,
          radius: p.radius,
          color: p.traitId === 'krill' ? '#38bdf8' : STOLEN_TRAITS[p.traitId].color,
          shiny: p.shiny,
          traitId: p.traitId,
        })),
        predators: this.predators.filter((pr) => pr.alive && pr.deathAnim <= 0).map((pr) => ({
          id: pr.id,
          kind: pr.kind,
          x: pr.x,
          y: pr.y,
          angle: pr.angle,
          radius: pr.radius,
          hitFlash: pr.hitFlash,
          puffed: pr.state === 'puffed',
          paralyzed: (pr.statuses.paralysis ?? 0) > 0,
          latched: this.latchPredatorId === pr.id,
          fleeing: (this.feverTimer > 0 && pr.radius < 28) || (this.growthStage >= 4 && pr.radius <= 24),
          threatTier: this.getPredatorThreatTier(pr),
        })),
        boss: this.boss && this.boss.alive
          ? {
              kind: this.boss.kind,
              x: this.boss.x,
              y: this.boss.y,
              radius: this.boss.radius,
              hitFlash: this.boss.hitFlash,
              lureX: this.boss.lureX,
              lureY: this.boss.lureY,
            }
          : null,
        features: this.features.filter((f) => f.hp > 0).map((f) => ({
          id: f.id,
          kind: f.kind,
          x: f.x,
          y: f.y,
          radius: f.radius,
          color: f.color,
          bleached: f.bleached,
          active: f.active,
        })),
        projectiles: this.projectiles.filter((p) => p.active).map((p) => ({
          x: p.x,
          y: p.y,
          color: p.color,
          radius: p.radius,
        })),
        rivals: this.rivalSlugs
          .filter((r) => r.alive)
          .map((r) => ({
            id: r.id,
            name: r.name,
            x: r.x,
            y: r.y,
            angle: r.angle,
            radius: r.radius,
            primaryColor: r.primaryColor,
            secondaryColor: r.secondaryColor,
            isCrown: r.id === this.getCurrentCrownHolderId(),
            hitFlash: r.hitFlash,
          })),
        baitballs: this.baitballs.map((b) => ({
          x: b.x,
          y: b.y,
          vx: b.vx,
          vy: b.vy,
          color: b.color,
        })),
        playerHasCrown: this.getCurrentCrownHolderId() === 'player',
        sunbeamXs: this.sunbeams.map((s) => s.x),
      });
      return;
    }

    const ctx = this.ctx;
    const dpr = this.settings.quality === 'battery' ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const viewW = this.canvas2d.width / dpr;
    const viewH = this.canvas2d.height / dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!this.webgl.isSupported()) {
      const g = ctx.createLinearGradient(0, 0, 0, viewH);
      g.addColorStop(0, '#072b3b');
      g.addColorStop(1, '#030b16');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, viewW, viewH);
    } else {
      ctx.clearRect(0, 0, viewW, viewH);
    }

    // Parallax silhouettes (including deep-sea Magnapinna squid)
    for (const prop of this.parallaxProps) {
      const sx = (prop.x - this.camX * prop.depthFactor + viewW * 0.5) % (WORLD_WIDTH * 0.8);
      const sy = prop.y - this.camY * prop.depthFactor + viewH * 0.5;
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#0f172a';
      ctx.translate(sx, sy);
      ctx.scale(prop.scale, prop.scale);
      if (prop.kind === 'whale') {
        ctx.beginPath();
        ctx.ellipse(0, 0, 120, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'galleon') {
        ctx.fillRect(-75, -24, 150, 48);
      } else if (prop.kind === 'magnapinna') {
        ctx.beginPath();
        ctx.ellipse(0, -35, 22, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        for (let t = -2; t <= 2; t++) {
          ctx.beginPath();
          ctx.moveTo(t * 6, -22);
          ctx.lineTo(t * 14, 140);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Camera transform + shake
    const sxShake = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
    const syShake = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
    ctx.translate(viewW * 0.5 + sxShake, viewH * 0.5 + syShake);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    if (!this.settings.reducedMotion && this.dashTimer > 0) {
      ctx.rotate(this.prevTurnAngle * 0.06);
    }

    // Surface waves at y = 0
    if (this.camY < viewH) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = Math.max(0, this.camX - viewW); x <= Math.min(WORLD_WIDTH, this.camX + viewW); x += 36) {
        const wy = Math.sin(x * 0.014 + this.simTime * 2.5) * 9;
        if (x === Math.max(0, this.camX - viewW)) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Angled volumetric Sunbeams
    if (sunIntensity > 0.08) {
      for (const sb of this.sunbeams) {
        const topX = sb.x + Math.sin(this.simTime * 0.5 + sb.phase) * 35;
        const botX = topX + (sb.bottomY - sb.topY) * sb.angle;
        const grad = ctx.createLinearGradient(topX, sb.topY, botX, sb.bottomY);
        grad.addColorStop(0, `rgba(186, 230, 253, ${0.19 * sunIntensity})`);
        grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(topX - sb.width * 0.35, sb.topY);
        ctx.lineTo(topX + sb.width * 0.35, sb.topY);
        ctx.lineTo(botX + sb.width * 0.85, sb.bottomY);
        ctx.lineTo(botX - sb.width * 0.85, sb.bottomY);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Ocean currents & optional Eulerian fluid velocity vectors
    for (const cur of this.currents) {
      ctx.fillStyle = cur.cold ? 'rgba(147, 197, 253, 0.07)' : 'rgba(56, 189, 248, 0.06)';
      ctx.fillRect(cur.x, cur.y, cur.width, cur.height);
    }

    if (this.settings.showFluidVectors) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.4;
      const step = 110;
      const startX = Math.floor((this.camX - viewW * 0.6) / step) * step;
      const startY = Math.floor((this.camY - viewH * 0.6) / step) * step;
      for (let gx = startX; gx < this.camX + viewW * 0.6; gx += step) {
        for (let gy = startY; gy < this.camY + viewH * 0.6; gy += step) {
          const fv = this.sampleFluid(gx, gy);
          const mag = Math.hypot(fv.vx, fv.vy);
          if (mag > 4) {
            const len = Math.min(34, mag * 0.22);
            const ang = Math.atan2(fv.vy, fv.vx);
            ctx.beginPath();
            ctx.moveTo(gx, gy);
            ctx.lineTo(gx + Math.cos(ang) * len, gy + Math.sin(ang) * len);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // World Features (articulated coral ridges, contact AO, nocturnal polyps, kelp flow, iridescent clams, hydrothermal magma)
    const isNight = daySun < 0.42;
    const pSpeed = Math.hypot(this.pvx, this.pvy);
    for (const f of this.features) {
      if (f.hp <= 0) continue;
      if (Math.abs(f.x - this.camX) > viewW && Math.abs(f.y - this.camY) > viewH) continue;
      ctx.save();
      ctx.translate(f.x, f.y);

      // Ground contact ambient occlusion under solid benthic reefs
      if (
        f.kind === 'brain_coral' ||
        f.kind === 'staghorn' ||
        f.kind === 'giant_clam' ||
        f.kind === 'cave_wall' ||
        f.kind === 'thermal_vent' ||
        f.kind === 'white_smoker' ||
        f.kind === 'hollow_sponge' ||
        f.kind === 'sunken_ruin'
      ) {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
        ctx.beginPath();
        ctx.ellipse(6, 10, f.radius * 1.06, f.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (f.kind === 'kelp_forest') {
        ctx.fillStyle = 'rgba(22, 163, 74, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
        const fv = this.sampleFluid(f.x, f.y);
        const distPlayer = Math.hypot(this.px - f.x, this.py - f.y);
        const wakePush = distPlayer < f.radius + 60 && pSpeed > 40 ? Math.cos(this.pAngle) * 14 : 0;
        const fluidBias = Math.max(-22, Math.min(22, fv.vx * 0.15 + wakePush));
        for (let k = -2; k <= 2; k++) {
          const sway = Math.sin(this.simTime * 2.1 + k * 0.9 + f.id) * 18 + fluidBias;
          ctx.strokeStyle = k % 2 === 0 ? '#22c55e' : '#4ade80';
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(k * 16, f.radius * 0.65);
          ctx.quadraticCurveTo(k * 16 + sway, 0, k * 14 + sway * 1.15, -f.radius * 0.78);
          ctx.stroke();
          // Gas pneumatocyst bladders along frond
          ctx.fillStyle = '#bef264';
          ctx.beginPath();
          ctx.arc(k * 15 + sway * 0.5, -f.radius * 0.15, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (f.kind === 'brain_coral') {
        const baseCol = f.bleached ? '#cbd5e1' : f.color;
        const cGrad = ctx.createRadialGradient(-f.radius * 0.25, -f.radius * 0.28, f.radius * 0.12, 0, 0, f.radius);
        cGrad.addColorStop(0, f.bleached ? '#f8fafc' : lerpColor(baseCol, '#ffffff', 0.32));
        cGrad.addColorStop(1, f.bleached ? '#94a3b8' : lerpColor(baseCol, '#0f172a', 0.35));
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
        // Meandering brain gyri ridges
        ctx.strokeStyle = f.bleached ? 'rgba(100,116,139,0.45)' : 'rgba(15, 23, 42, 0.34)';
        ctx.lineWidth = 2.4;
        for (let g = -2; g <= 2; g++) {
          ctx.beginPath();
          ctx.moveTo(-f.radius * 0.58, g * f.radius * 0.22);
          ctx.bezierCurveTo(
            -f.radius * 0.2,
            g * f.radius * 0.22 - 12,
            f.radius * 0.2,
            g * f.radius * 0.22 + 12,
            f.radius * 0.58,
            g * f.radius * 0.22
          );
          ctx.stroke();
        }
        // Nocturnal feeding polyp fluorescence dots
        if (isNight && !f.bleached) {
          ctx.fillStyle = '#67e8f9';
          for (let p = 0; p < 7; p++) {
            const pa = (p / 7) * Math.PI * 2 + f.id;
            ctx.beginPath();
            ctx.arc(Math.cos(pa) * f.radius * 0.58, Math.sin(pa) * f.radius * 0.58, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.strokeStyle = isNight && !f.bleached ? '#67e8f9' : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = isNight ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (f.kind === 'staghorn') {
        const stemCol = f.bleached ? '#cbd5e1' : f.color;
        ctx.lineCap = 'round';
        for (let b = 0; b < 5; b++) {
          const ba = -Math.PI * 0.85 + (b / 4) * Math.PI * 0.7;
          const tipX = Math.cos(ba) * f.radius * 0.95;
          const tipY = Math.sin(ba) * f.radius * 0.95;
          ctx.strokeStyle = stemCol;
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(0, f.radius * 0.25);
          ctx.quadraticCurveTo(tipX * 0.45, tipY * 0.3, tipX, tipY);
          ctx.stroke();
          if (!f.bleached) {
            ctx.fillStyle = '#fef9c3';
            ctx.beginPath();
            ctx.arc(tipX, tipY, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (f.kind === 'cleaner_station') {
        ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Orbiting cleaner wrasse fish
        for (let w = 0; w < 3; w++) {
          const wa = this.simTime * (2.2 + w * 0.5) + w * 2.1 + f.id;
          const wx = Math.cos(wa) * f.radius * 0.55;
          const wy = Math.sin(wa * 1.2) * f.radius * 0.42;
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.ellipse(wx, wy, 7, 3, wa + Math.PI * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(wx - 2, wy - 1, 4, 2);
        }
      } else if (f.kind === 'brine_pool') {
        const bGrad = ctx.createRadialGradient(0, 0, f.radius * 0.2, 0, 0, f.radius);
        bGrad.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
        bGrad.addColorStop(0.8, 'rgba(56, 189, 248, 0.28)');
        bGrad.addColorStop(1, 'rgba(224, 242, 254, 0.75)');
        ctx.fillStyle = bGrad;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, f.radius, f.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (f.kind === 'whale_fall') {
        ctx.rotate(f.angle);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-f.radius * 0.75, 0);
        ctx.lineTo(f.radius * 0.75, 0);
        for (let r = -3; r <= 3; r++) {
          ctx.moveTo(r * 22, -32);
          ctx.quadraticCurveTo(r * 22 + 9, 0, r * 22, 32);
        }
        ctx.stroke();
        // Pink Osedax bone-worm plumes
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 1.6;
        for (let r = -2; r <= 2; r++) {
          const sw = Math.sin(this.simTime * 3 + r) * 5;
          ctx.beginPath();
          ctx.moveTo(r * 22, 0);
          ctx.lineTo(r * 22 + sw, -14);
          ctx.stroke();
        }
      } else if (f.kind === 'white_smoker') {
        const wGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, f.radius);
        wGrad.addColorStop(0, 'rgba(241, 245, 249, 0.55)');
        wGrad.addColorStop(1, 'rgba(148, 163, 184, 0.08)');
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'thermal_vent') {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(0, 0, f.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
        const tGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, f.radius);
        tGrad.addColorStop(0, f.active ? 'rgba(253, 224, 71, 0.9)' : 'rgba(249, 115, 22, 0.45)');
        tGrad.addColorStop(0.5, f.active ? 'rgba(249, 115, 22, 0.65)' : 'rgba(51, 65, 85, 0.4)');
        tGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'red_tide') {
        const rGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, f.radius);
        rGrad.addColorStop(0, 'rgba(220, 38, 38, 0.34)');
        rGrad.addColorStop(1, 'rgba(153, 27, 27, 0.04)');
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'anemone_garden') {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.2;
        for (let t = 0; t < 10; t++) {
          const ta = (t / 10) * Math.PI * 2 + Math.sin(this.simTime * 2.5 + t) * 0.25;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ta) * f.radius * 0.72, Math.sin(ta) * f.radius * 0.72);
          ctx.stroke();
        }
      } else if (f.kind === 'giant_clam') {
        ctx.fillStyle = '#4c1d95';
        ctx.strokeStyle = f.active ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, f.radius, f.radius * 0.68, f.angle, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Iridescent mantle rim & tiny eyespots
        ctx.fillStyle = f.active ? '#fb7185' : '#22d3ee';
        ctx.beginPath();
        ctx.ellipse(0, 0, f.radius * 0.68, f.radius * 0.36, f.angle, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'cave_wall') {
        const rockGrad = ctx.createRadialGradient(-f.radius * 0.28, -f.radius * 0.28, f.radius * 0.15, 0, 0, f.radius);
        rockGrad.addColorStop(0, '#475569');
        rockGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = rockGrad;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (f.kind === 'rip_current') {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.fillStyle = 'rgba(14, 165, 233, 0.13)';
        ctx.beginPath();
        ctx.ellipse(0, 0, f.radius, f.radius * 0.42, f.angle, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.rotate(f.angle);
        const flow = (this.simTime * 95) % 44;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
        ctx.lineWidth = 2.4;
        for (let k = -2; k <= 1; k++) {
          const cx = k * 34 + flow - 18;
          ctx.beginPath();
          ctx.moveTo(cx - 8, -9);
          ctx.lineTo(cx + 4, 0);
          ctx.lineTo(cx - 8, 9);
          ctx.stroke();
        }
        ctx.restore();
      } else if (f.kind === 'noctiluca_bay') {
        const pulse = 0.2 + 0.12 * Math.sin(this.simTime * 3 + f.id);
        ctx.fillStyle = `rgba(34, 211, 238, ${pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.6)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (f.kind === 'micro_cave') {
        ctx.fillStyle = this.growthStage <= 2 ? 'rgba(52, 211, 153, 0.2)' : 'rgba(30, 41, 59, 0.72)';
        ctx.strokeStyle = this.growthStage <= 2 ? '#34d399' : '#64748b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (f.kind === 'acid_vent') {
        ctx.fillStyle = 'rgba(163, 230, 53, 0.2)';
        ctx.strokeStyle = 'rgba(190, 242, 100, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Fizzing CO2 bubbles
        ctx.fillStyle = '#bef264';
        for (let b = 0; b < 4; b++) {
          const rise = ((this.simTime * 28 + b * 17) % (f.radius * 1.2)) - f.radius * 0.6;
          ctx.beginPath();
          ctx.arc((b - 1.5) * 14, -rise, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (f.kind === 'plastic_net') {
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = -f.radius * 0.7; x <= f.radius * 0.7; x += 14) {
          ctx.moveTo(x, -f.radius * 0.6);
          ctx.lineTo(x + 12, f.radius * 0.6);
          ctx.moveTo(-f.radius * 0.7, x * 0.7);
          ctx.lineTo(f.radius * 0.7, x * 0.7 + 10);
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = f.bleached ? 'rgba(203,213,225,0.4)' : 'rgba(148,163,184,0.26)';
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(226,232,240,0.35)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Tidal Surge shrinking boundary warning ring
    if (this.tidalSurgeActive) {
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.45 + 0.3 * Math.sin(this.simTime * 7)})`;
      ctx.lineWidth = 6;
      ctx.setLineDash([18, 12]);
      ctx.strokeRect(280, 220, WORLD_WIDTH - 560, WORLD_HEIGHT - 440);
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Dissolving Decals
    for (const d of this.decals) {
      if (!d.active) continue;
      ctx.save();
      ctx.globalAlpha = (d.life / d.maxLife) * 0.4;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Dash Ghost Afterimages
    for (const dg of this.dashGhosts) {
      ctx.save();
      ctx.globalAlpha = (dg.life / dg.maxLife) * 0.42;
      ctx.translate(dg.x, dg.y);
      ctx.rotate(dg.angle);
      ctx.fillStyle = dg.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24 * dg.scale, 10 * dg.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Continuous tapered translucent slime ribbon wake
    if (this.mucusWake.length > 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < this.mucusWake.length; i++) {
        const a = this.mucusWake[i - 1];
        const b = this.mucusWake[i];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 95) continue;
        const alpha = (b.life / b.maxLife) * 0.28;
        ctx.strokeStyle = b.toxic ? `rgba(132, 204, 22, ${alpha})` : `rgba(186, 230, 253, ${alpha})`;
        ctx.lineWidth = b.radius * (b.life / b.maxLife);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Sanctuary Saved Reef Gallery Nudibranchs swimming together in Title Demo!
    if (this.demoMode && this.saveData.reefGallery.length > 0) {
      for (let gi = 0; gi < Math.min(6, this.saveData.reefGallery.length); gi++) {
        const gItem = this.saveData.reefGallery[gi];
        const gx = ((gItem.seed % 1800) + 500 + Math.sin(this.simTime * 0.35 + gi * 1.4) * 260) % WORLD_WIDTH;
        const gy = 220 + gi * 95 + Math.cos(this.simTime * 0.45 + gi) * 45;
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.translate(gx, gy);
        ctx.rotate(Math.cos(this.simTime * 0.35 + gi * 1.4) >= 0 ? 0 : Math.PI);
        ctx.fillStyle = gItem.colors[0] ?? '#22d3ee';
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Ghost replay translucent bioluminescent silhouette racing ahead!
    if (this.saveData.ghostReplay.length > 2) {
      const idx = Math.floor(this.ghostPlaybackIdx) % this.saveData.ghostReplay.length;
      const g = this.saveData.ghostReplay[idx];
      ctx.save();
      ctx.globalAlpha = this.demoMode ? 0.35 : 0.25;
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      ctx.fillStyle = g.colors[0] ?? '#22d3ee';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ambient critters & Boid Baitball Schools
    for (const c of this.critters) {
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 7, 4, Math.atan2(c.vy, c.vx), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const bf of this.baitballs) {
      if (Math.abs(bf.x - this.camX) > viewW || Math.abs(bf.y - this.camY) > viewH) continue;
      ctx.fillStyle = bf.color;
      ctx.beginPath();
      ctx.ellipse(bf.x, bf.y, 6, 2.6, Math.atan2(bf.vy, bf.vx), 0, Math.PI * 2);
      ctx.fill();
    }

    // Polyps & Decoys
    for (const po of this.polyps) {
      ctx.fillStyle = po.color;
      ctx.beginPath();
      ctx.arc(po.x, po.y, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const dec of this.decoys) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = dec.color;
      ctx.beginPath();
      ctx.ellipse(dec.x, dec.y, 22, 10, dec.angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Prey with Cyan/Green Swallow-Whole Ring, Biomass Orbs, & Golden Pinatas
    for (const p of this.prey) {
      if (!p.alive) continue;
      if (Math.abs(p.x - this.camX) > viewW || Math.abs(p.y - this.camY) > viewH) continue;
      const color = p.isOrb
        ? '#fde047'
        : p.isPinata
        ? '#fef08a'
        : p.traitId === 'krill'
        ? '#38bdf8'
        : STOLEN_TRAITS[p.traitId].color;
      ctx.save();
      ctx.translate(p.x, p.y);

      if (p.isOrb) {
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#22d3ee';
        ctx.fillStyle = '#67e8f9';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (p.isPinata) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 9 + Math.sin(this.simTime * 7) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.52)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 6 + Math.sin(p.pulsePhase) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (this.settings.colorblindMode) {
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -p.radius - 9);
        ctx.lineTo(p.radius + 9, 0);
        ctx.lineTo(0, p.radius + 9);
        ctx.lineTo(-p.radius - 9, 0);
        ctx.closePath();
        ctx.stroke();
      }

      if (p.shiny || p.isPinata || this.opticalFilter === 'uv_fluorescence') {
        ctx.shadowBlur = 16;
        ctx.shadowColor = p.shiny || p.isPinata ? '#fde047' : color;
      }
      const pulseR = p.radius * (0.9 + 0.1 * Math.sin(p.pulsePhase));
      if (p.traitId === 'krill') {
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.ellipse(0, 0, pulseR * 1.15, pulseR * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pulseR, -2);
        ctx.lineTo(pulseR + 7, -6);
        ctx.moveTo(pulseR, 2);
        ctx.lineTo(pulseR + 7, 6);
        ctx.stroke();
      } else {
        // Translucent contractile cnidarian bell + lacy oral arms + 4-leaf internal gonads
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        for (let t = -1; t <= 1; t++) {
          ctx.beginPath();
          ctx.moveTo(t * pulseR * 0.35, pulseR * 0.15);
          ctx.quadraticCurveTo(
            t * pulseR * 0.55 + Math.sin(p.pulsePhase + t) * 4,
            pulseR * 0.75,
            t * pulseR * 0.45,
            pulseR * 1.35
          );
          ctx.stroke();
        }
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(0, 0, pulseR, Math.PI, 0);
        ctx.quadraticCurveTo(0, pulseR * 0.32, -pulseR, 0);
        ctx.fill();
        ctx.globalAlpha = 1;
        // 4-leaf internal gonad clover
        ctx.fillStyle = '#fef08a';
        for (let g = 0; g < 4; g++) {
          const ga = (g / 4) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(ga) * pulseR * 0.28, -pulseR * 0.35 + Math.sin(ga) * pulseR * 0.18, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle metallic glint tell on sneaky mimics
        if (p.isMimic && !p.mimicRevealed && Math.sin(this.simTime * 11 + p.id) > 0.7) {
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-4, -pulseR * 0.4);
          ctx.lineTo(4, -pulseR * 0.4);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = this.settings.colorblindMode ? '#ffffff' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = this.settings.colorblindMode ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      if (p.hasGuard) {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(Math.cos(p.guardAngle) * 28, Math.sin(p.guardAngle) * 28, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // AI Rival Nudibranchs (Agar/Slither Arena Competitors)
    this.drawRivalSlugs(ctx, viewW, viewH);

    // Procedural Rigged Predators
    for (const pr of this.predators) {
      if (!pr.alive) continue;
      if (Math.abs(pr.x - this.camX) > viewW || Math.abs(pr.y - this.camY) > viewH) continue;
      this.drawProceduralPredator(ctx, pr);
    }

    // Procedural Rigged Boss
    if (this.boss && this.boss.alive) {
      this.drawProceduralBoss(ctx, this.boss);
    }

    // Cleaner shrimp + Co-op P2
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(this.cleanerShrimp.x, this.cleanerShrimp.y, 7, 0, Math.PI * 2);
    ctx.fill();

    if (this.settings.coopEnabled && !this.demoMode) {
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.ellipse(this.p2.x, this.p2.y, 18, 9, this.p2.angle, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Nudibranch (Anatomical mantle, pedal foot, perfoliate rhinophores, eversible radula, cnidosac cerata)
    this.drawPlayerNudibranch(ctx);

    // Projectiles with ribbon trails
    for (const p of this.projectiles) {
      if (!p.active) continue;
      if (p.trail.length > 1) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.radius * 0.9;
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let i = 1; i < p.trail.length; i++) {
          ctx.lineTo(p.trail[i].x, p.trail[i].y);
        }
        ctx.stroke();
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lightning bolts
    for (const bolt of this.lightningBolts) {
      ctx.save();
      ctx.globalAlpha = bolt.life / bolt.maxLife;
      ctx.strokeStyle = bolt.color;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      bolt.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      if (!pt.active) continue;
      ctx.save();
      ctx.globalAlpha = pt.life / pt.maxLife;
      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating combat / discovery texts
    for (const ft of this.texts) {
      if (!ft.active) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `700 ${Math.round(14 * ft.scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Benthic 1m x 1m Research Quadrat Transect Grid Overlay!
    if (this.quadratMode && !this.demoMode) {
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
      ctx.lineWidth = 1.25;
      const qStep = 140;
      const qStartX = Math.floor((this.camX - viewW) / qStep) * qStep;
      const qStartY = Math.floor((this.camY - viewH) / qStep) * qStep;
      for (let qx = qStartX; qx < this.camX + viewW; qx += qStep) {
        ctx.beginPath();
        ctx.moveTo(qx, this.camY - viewH);
        ctx.lineTo(qx, this.camY + viewH);
        ctx.stroke();
      }
      for (let qy = qStartY; qy < this.camY + viewH; qy += qStep) {
        ctx.beginPath();
        ctx.moveTo(this.camX - viewW, qy);
        ctx.lineTo(this.camX + viewW, qy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Silt cloud overlay
    if (this.siltCloudTimer > 0) {
      ctx.fillStyle = `rgba(148, 163, 184, ${Math.min(0.45, this.siltCloudTimer * 0.25)})`;
      ctx.fillRect(this.camX - viewW, this.camY - viewH, viewW * 2, viewH * 2);
    }

    ctx.restore();

    // 2.5D Foreground Parallax Blurred Sea-Fans & Plankton Silhouettes (1.24x scroll depth)
    if (this.settings.quality !== 'battery') {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgba(2, 10, 22, 0.24)';
      for (let i = 0; i < 4; i++) {
        const fx = ((i * 680 - this.camX * 1.24) % (viewW + 420) + (viewW + 420)) % (viewW + 420) - 210;
        const fy = i % 2 === 0 ? viewH + 14 : -14;
        const dir = i % 2 === 0 ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(fx - 34, fy);
        ctx.quadraticCurveTo(fx + Math.sin(this.simTime * 0.9 + i) * 24, fy + dir * 78, fx + 34, fy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Dynamic cursor reticle & Overcharge / Cooldown ring in screen space
    if (!this.demoMode && !this.paused && this.mouseScreen.x > 0 && this.mouseScreen.y > 0) {
      const activeSlot = this.slots[this.activeSlotIdx] ?? this.slots[0];
      const traitDef = activeSlot ? STOLEN_TRAITS[activeSlot.traitId] : null;
      const mx = this.mouseScreen.x;
      const my = this.mouseScreen.y;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = this.fluorometerActive ? '#4ade80' : traitDef ? traitDef.glowColor : '#22d3ee';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.arc(mx, my, 12, 0, Math.PI * 2);
      ctx.stroke();

      if (this.overchargeHeld > 0.08) {
        const pct = Math.min(1, this.overchargeHeld / 0.65);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(mx, my, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Unified Multi-Pass WebGL2 Compositor: upload Canvas2D entities + dye plume field into shader!
    if (this.webgl.isSupported()) {
      const pScreenX = (this.px - this.camX) * this.camZoom + viewW * 0.5;
      const pScreenY = (this.py - this.camY) * this.camZoom + viewH * 0.5;
      const shockScreenX = (this.shockwave.x - this.camX) * this.camZoom + viewW * 0.5;
      const shockScreenY = (this.shockwave.y - this.camY) * this.camZoom + viewH * 0.5;
      const thermoScreenY = ((THERMOCLINE_Y - this.camY) * this.camZoom + viewH * 0.5) / Math.max(1, viewH);

      this.webgl.render({
        time: this.simTime,
        camX: this.camX,
        camY: this.camY,
        depthNorm,
        sunIntensity,
        dayPhase: this.dayPhase,
        tidalSurge: this.tidalSurgeActive ? 1 : 0,
        inSunbeam: this.inSunbeam ? 1 : 0,
        playerScreenX: Math.max(0, Math.min(1, pScreenX / Math.max(1, viewW))),
        playerScreenY: Math.max(0, Math.min(1, pScreenY / Math.max(1, viewH))),
        playerColor: hexToRgbNorm(this.colorHistory[0] ?? '#22d3ee'),
        dashPulse: this.dashTimer > 0 ? this.dashTimer / 0.24 : 0,
        shockwaveX: Math.max(0, Math.min(1, shockScreenX / Math.max(1, viewW))),
        shockwaveY: Math.max(0, Math.min(1, shockScreenY / Math.max(1, viewH))),
        shockwavePulse: this.shockwave.pulse,
        lowHpPulse: this.hp < this.maxHp * 0.25 ? 0.5 + 0.5 * Math.sin(this.simTime * 7) : 0,
        bossDarkness: this.bossDarkness,
        opticalFilter: this.opticalFilter,
        sonarPulse: this.sonarPulse,
        thermoclineYScreen: thermoScreenY,
        feverPulse: this.feverTimer > 0 ? Math.min(1, this.feverTimer / 2) : 0,
        chemoOverlay: this.chemoOverlay,
        apertureBlur: this.photoMode ? this.apertureBlur : 0,
        qualityScale: 1,
        entityCanvas: this.canvas2d,
        dyeGrid: this.dyeGrid,
        dyeSize: this.dyeN,
      });
    }
  }

  private drawRivalSlugs(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    const crownId = this.getCurrentCrownHolderId();
    for (const r of this.rivalSlugs) {
      if (!r.alive || r.spine.length < 3) continue;
      if (Math.abs(r.x - this.camX) > viewW + 120 || Math.abs(r.y - this.camY) > viewH + 120) continue;

      ctx.save();
      const isSmaller = r.biomassMg < this.biomassMg * 0.88;
      const isCrown = r.id === crownId;

      // Food-chain ring vs rival biomass
      ctx.strokeStyle = isCrown
        ? 'rgba(250, 204, 21, 0.85)'
        : isSmaller
        ? 'rgba(52, 211, 153, 0.65)'
        : 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = isCrown ? 2.8 : 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius + 10, 0, Math.PI * 2);
      ctx.stroke();

      // Continuous tapered spline body
      for (let i = r.spine.length - 1; i >= 0; i--) {
        const s = r.spine[i];
        const t = i / (r.spine.length - 1);
        const segR = Math.max(4, Math.sin(Math.pow(t, 0.6) * Math.PI) * (r.radius * 0.62));
        ctx.fillStyle = r.hitFlash > 0 ? '#ffffff' : i % 2 === 0 ? r.primaryColor : r.secondaryColor;
        ctx.beginPath();
        ctx.arc(s.x, s.y, segR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dorsal rhinophores
      const head = r.spine[0];
      for (const side of [-1, 1]) {
        const ra = head.angle + side * 0.55;
        ctx.strokeStyle = r.secondaryColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(head.x, head.y);
        ctx.lineTo(head.x + Math.cos(ra) * 14, head.y + Math.sin(ra) * 14);
        ctx.stroke();
      }

      // Golden #1 Reef Crown over leader
      if (isCrown) {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.5;
        const cy = head.y - r.radius - 16 + Math.sin(this.simTime * 5) * 2.5;
        ctx.beginPath();
        ctx.moveTo(head.x - 11, cy + 7);
        ctx.lineTo(head.x - 13, cy - 5);
        ctx.lineTo(head.x - 5, cy + 1);
        ctx.lineTo(head.x, cy - 8);
        ctx.lineTo(head.x + 5, cy + 1);
        ctx.lineTo(head.x + 13, cy - 5);
        ctx.lineTo(head.x + 11, cy + 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Clean Rival Nameplate + Biomass
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isCrown ? '#fde047' : '#e2e8f0';
      ctx.fillText(`${r.name} · ${Math.round(r.biomassMg)}mg`, r.x, r.y + r.radius + 18);
      ctx.restore();
    }
  }

  private drawProceduralPredator(ctx: CanvasRenderingContext2D, pr: PredatorEntity): void {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(pr.x + 6, pr.y + 12, pr.radius, pr.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (pr.state === 'telegraph') {
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y);
      ctx.lineTo(pr.x + Math.cos(pr.telegraphAngle) * 240, pr.y + Math.sin(pr.telegraphAngle) * 240);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.translate(pr.x, pr.y);
    if (pr.deathAnim > 0) {
      ctx.globalAlpha = pr.deathAnim;
      ctx.scale(pr.deathAnim, pr.deathAnim);
    }

    // Instant Food-Chain Color-Coded Aura Ring + Colorblind Geometry (Circle = Swallow, Triangle = Fight, Hexagon = Apex)
    const tier = this.getPredatorThreatTier(pr);
    ctx.save();
    if (tier === 'swallow') {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tier === 'fight') {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (this.settings.colorblindMode) {
        const rr = pr.radius + 10;
        ctx.moveTo(0, -rr);
        ctx.lineTo(rr * 0.9, rr * 0.75);
        ctx.lineTo(-rr * 0.9, rr * 0.75);
        ctx.closePath();
      } else {
        ctx.arc(0, 0, pr.radius + 7, 0, Math.PI * 2);
      }
      ctx.stroke();
    } else {
      const pulseR = pr.radius + 9 + Math.sin(this.simTime * 8 + pr.id) * 2.2;
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.58 + 0.35 * Math.sin(this.simTime * 8 + pr.id)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      if (this.settings.colorblindMode) {
        for (let k = 0; k < 6; k++) {
          const ha = (k * Math.PI) / 3;
          const hx = Math.cos(ha) * (pulseR + 3);
          const hy = Math.sin(ha) * (pulseR + 3);
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
      } else {
        ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
    ctx.restore();

    ctx.rotate(pr.angle);

    const colMap: Record<PredatorKind, string> = {
      crab: '#ef4444',
      pufferfish: '#facc15',
      moray_eel: '#84cc16',
      lionfish: '#fb7185',
      triggerfish: '#38bdf8',
      mantis_shrimp: '#c084fc',
      barracuda: '#94a3b8',
      sea_turtle: '#10b981',
      navanax: '#1e1b4b',
      nemesis: '#f43f5e',
    };
    const fillCol = pr.hitFlash > 0 ? '#ffffff' : colMap[pr.kind];

    if (pr.kind === 'crab') {
      // 8-Leg IK Stepping Crab + Snapping Chelipeds & Eyestalks
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 3;
      for (let leg = 0; leg < 4; leg++) {
        const phase = Math.sin(this.simTime * 11 + leg * 1.4 + pr.id) * 6;
        for (const side of [-1, 1]) {
          const bx = -10 + leg * 6;
          const by = side * pr.radius * 0.7;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + phase * 0.5, by + side * 14);
          ctx.lineTo(bx + phase, by + side * 22);
          ctx.stroke();
        }
      }
      // Articulated snapping cheliped pincers
      const snap = pr.state === 'lunge' ? 0.45 : 0.18 + Math.sin(this.simTime * 5 + pr.id) * 0.1;
      for (const side of [-1, 1]) {
        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.arc(pr.radius * 0.95, side * pr.radius * 0.72, 6.5, snap, Math.PI * 2 - snap);
        ctx.lineTo(pr.radius * 0.95, side * pr.radius * 0.72);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr.radius * 0.9, pr.radius * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(pr.radius * 0.72, -6, 2.8, 0, Math.PI * 2);
      ctx.arc(pr.radius * 0.72, 6, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (pr.kind === 'moray_eel') {
      // Sinusoidal Moray Eel + Dorsal Fin Crest + Pharyngeal Second Jaw on lunge
      ctx.strokeStyle = fillCol;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pr.radius * 0.8, 0);
      for (let s = 1; s <= 5; s++) {
        const sy = Math.sin(this.simTime * 9 - s * 0.9 + pr.id) * 8;
        ctx.lineTo(pr.radius * 0.8 - s * 11, sy);
      }
      ctx.stroke();
      // Mucus dorsal highlight
      ctx.strokeStyle = 'rgba(236, 253, 245, 0.48)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pr.radius * 0.7, -2);
      for (let s = 1; s <= 4; s++) {
        ctx.lineTo(pr.radius * 0.7 - s * 11, Math.sin(this.simTime * 9 - s * 0.9 + pr.id) * 8 - 2);
      }
      ctx.stroke();
      if (pr.state === 'lunge') {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(pr.radius * 1.35, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pr.kind === 'lionfish') {
      // 18-Spine Fanned Lionfish Silhouette with Alternating Cream-Crimson Tiger Bands
      for (let spIdx = 0; spIdx < 18; spIdx++) {
        const sa = -Math.PI * 0.75 + (spIdx / 17) * Math.PI * 1.5;
        ctx.strokeStyle = spIdx % 2 === 0 ? '#ffe4e6' : '#f43f5e';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(sa) * (pr.radius * 1.68), Math.sin(sa) * (pr.radius * 1.68));
        ctx.stroke();
      }
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff1f2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -pr.radius * 0.65);
      ctx.lineTo(-4, pr.radius * 0.65);
      ctx.moveTo(4, -pr.radius * 0.65);
      ctx.lineTo(4, pr.radius * 0.65);
      ctx.stroke();
    } else if (pr.kind === 'mantis_shrimp') {
      // Iridescent Mantis Armor Plates + Glowing Cocking Smasher Knuckles
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr.radius * 1.3, pr.radius * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      for (let seg = -2; seg <= 1; seg++) {
        ctx.beginPath();
        ctx.arc(seg * 6, 0, pr.radius * 0.65, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
      }
      const cock = pr.state === 'telegraph' ? -6 : pr.state === 'lunge' ? 14 : 0;
      ctx.fillStyle = pr.state === 'telegraph' ? '#fde047' : '#f472b6';
      ctx.beginPath();
      ctx.arc(pr.radius + cock, -8, 7, 0, Math.PI * 2);
      ctx.arc(pr.radius + cock, 8, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (pr.kind === 'sea_turtle') {
      // Hexagonal Scutes Carapace + Flapping Swim Flippers
      const flap = Math.sin(this.simTime * 5 + pr.id) * 0.25;
      ctx.fillStyle = '#047857';
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(4, side * pr.radius * 0.72);
        ctx.rotate(side * (0.45 + flap));
        ctx.beginPath();
        ctx.ellipse(0, side * 8, 6, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = fillCol;
      ctx.strokeStyle = '#064e3b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr.radius * 1.15, pr.radius * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 0.48, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pr.kind === 'navanax') {
      // Rival predatory sea slug with electric blue & gold marginal spots
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr.radius * 1.35, pr.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-6, -4, 2.2, 0, Math.PI * 2);
      ctx.arc(4, 4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      if (pr.kind === 'barracuda') {
        const bGrad = ctx.createLinearGradient(0, -pr.radius * 0.5, 0, pr.radius * 0.5);
        bGrad.addColorStop(0, '#475569');
        bGrad.addColorStop(0.5, '#f1f5f9');
        bGrad.addColorStop(1, '#94a3b8');
        ctx.fillStyle = pr.hitFlash > 0 ? '#ffffff' : bGrad;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr.radius * 1.58, pr.radius * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Forked tail fin
        ctx.beginPath();
        ctx.moveTo(-pr.radius * 1.45, 0);
        ctx.lineTo(-pr.radius * 1.95, -10);
        ctx.lineTo(-pr.radius * 1.75, 0);
        ctx.lineTo(-pr.radius * 1.95, 10);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = fillCol;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (pr.kind === 'pufferfish' && pr.state === 'puffed') {
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        for (let k = 0; k < 12; k++) {
          const ka = (k * Math.PI * 2) / 12;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ka) * pr.radius, Math.sin(ka) * pr.radius);
          ctx.lineTo(Math.cos(ka) * (pr.radius + 11), Math.sin(ka) * (pr.radius + 11));
          ctx.stroke();
        }
      }
    }

    if (pr.statuses.paralysis && pr.statuses.paralysis > 0) {
      ctx.rotate(-pr.angle);
      ctx.fillStyle = '#fde047';
      for (let s = 0; s < 3; s++) {
        const sa = this.simTime * 6 + (s * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(sa) * 16, -pr.radius - 10 + Math.sin(sa) * 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawProceduralBoss(ctx: CanvasRenderingContext2D, b: BossEntity): void {
    ctx.save();
    ctx.translate(b.x, b.y);
    if (b.kind === 'crown_titan') {
      // 21-arm Crown-of-Thorns Titan
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 6;
      for (let a = 0; a < 21; a++) {
        const ang = (a * Math.PI * 2) / 21 + this.simTime * 0.35;
        const wiggle = Math.sin(this.simTime * 4 + a) * 12;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * (b.radius + 26 + wiggle), Math.sin(ang) * (b.radius + 26 + wiggle));
        ctx.stroke();
      }
    } else if (b.kind === 'goliath_box_jelly') {
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.78)';
      ctx.lineWidth = 3.2;
      for (let t = -3; t <= 3; t++) {
        ctx.beginPath();
        ctx.moveTo(t * 14, b.radius * 0.4);
        ctx.quadraticCurveTo(t * 18 + Math.sin(this.simTime * 3 + t) * 24, b.radius + 45, t * 20, b.radius + 95);
        ctx.stroke();
      }
    } else if (b.kind === 'kraken_juvenile') {
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (let t = 0; t < 8; t++) {
        const ta = (t / 8) * Math.PI * 2 + this.simTime * 0.25;
        const sw = Math.sin(this.simTime * 4 + t) * 18;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(
          Math.cos(ta) * b.radius * 1.1 + sw,
          Math.sin(ta) * b.radius * 1.1,
          Math.cos(ta) * (b.radius + 54),
          Math.sin(ta) * (b.radius + 54)
        );
        ctx.stroke();
      }
    }
    ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : b.kind === 'goliath_box_jelly' ? 'rgba(20, 184, 166, 0.72)' : '#be123c';
    ctx.strokeStyle = b.phase >= 2 ? '#fb7185' : '#fde047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (b.kind === 'goliath_box_jelly') {
      ctx.roundRect(-b.radius * 0.85, -b.radius * 0.85, b.radius * 1.7, b.radius * 1.7, 16);
    } else {
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    // Phase 2+ glowing battle cracks across boss carapace
    if (b.phase >= 2) {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-b.radius * 0.55, -b.radius * 0.2);
      ctx.lineTo(0, b.radius * 0.12);
      ctx.lineTo(b.radius * 0.5, -b.radius * 0.3);
      ctx.stroke();
    }
    ctx.restore();

    if (b.kind === 'abyssal_angler') {
      ctx.save();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.quadraticCurveTo((b.x + b.lureX) * 0.5, b.y - 60, b.lureX, b.lureY);
      ctx.stroke();
      ctx.fillStyle = '#67e8f9';
      ctx.shadowBlur = 24;
      ctx.shadowColor = '#22d3ee';
      ctx.beginPath();
      ctx.arc(b.lureX, b.lureY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawPlayerNudibranch(ctx: CanvasRenderingContext2D): void {
    if (this.spine.length < 3) return;
    ctx.save();

    const stageScale =
      this.growthStage === 1
        ? 0.72
        : this.growthStage === 2
        ? 1.0
        : this.growthStage === 3
        ? 1.24
        : this.growthStage === 4
        ? 1.48
        : 1.72;
    const hasRibbon = this.evolvedParts.has('ribbon_skirt');
    const widthMult = stageScale * (hasRibbon ? 1.28 : 1.0);

    // Metamorphosis Flash Aura or Stage 4/5 Apex Intimidation Halo
    if (this.metamorphFlashTimer > 0) {
      const f = this.metamorphFlashTimer / 1.2;
      ctx.strokeStyle = `rgba(103, 232, 249, ${Math.min(1, f * 0.9)})`;
      ctx.lineWidth = 5 * f + 2;
      ctx.beginPath();
      ctx.arc(this.px, this.py, 58 + (1 - f) * 70, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.growthStage >= 5) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.px, this.py, 68 + Math.sin(this.simTime * 4) * 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.growthStage >= 4) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.px, this.py, 56 + Math.sin(this.simTime * 4) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Dynamic shadow on seabed
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(this.px + 8, this.py + 16, 36 * stageScale, 16 * stageScale, this.pAngle, 0, Math.PI * 2);
    ctx.fill();

    if (this.shieldHp > 1) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.px, this.py, 42 * stageScale, 0, Math.PI * 2);
      ctx.stroke();
    }

    const leftPts: Array<{ x: number; y: number }> = [];
    const rightPts: Array<{ x: number; y: number }> = [];
    const speed = Math.hypot(this.pvx, this.pvy);
    const squash = this.dashTimer > 0 ? 0.74 : 1.0;

    for (let i = 0; i < this.spine.length; i++) {
      const s = this.spine[i];
      const t = i / (this.spine.length - 1);
      const bellySwell = Math.exp(-Math.pow((t - 0.45) * 3.6, 2)) * this.bellyLoad * 8.5;
      const baseW = (Math.sin(Math.pow(t, 0.65) * Math.PI) * 17 * widthMult + bellySwell) * squash;
      const skirtWave = hasRibbon ? Math.sin(this.simTime * 9 - i * 1.4) * 5.2 : 0;
      const ripple =
        Math.sin(this.simTime * (4 + speed * 0.025) - i * 0.85) * (3.2 + Math.min(5, speed * 0.014)) + skirtWave;
      const w = baseW + ripple;
      const nx = -Math.sin(s.angle);
      const ny = Math.cos(s.angle);
      leftPts.push({ x: s.x + nx * w, y: s.y + ny * w });
      rightPts.push({ x: s.x - nx * w, y: s.y - ny * w });
    }

    // Evolved Side Part: Vampire Cloak (webbed crimson-violet side wings)
    if (this.evolvedParts.has('vampire_cloak') && this.spine.length > 5) {
      const s1 = this.spine[1];
      const sMid = this.spine[Math.floor(this.spine.length * 0.62)];
      ctx.save();
      ctx.fillStyle = 'rgba(88, 28, 135, 0.56)';
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        const nx = -Math.sin(s1.angle) * side;
        const ny = Math.cos(s1.angle) * side;
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.quadraticCurveTo(
          (s1.x + sMid.x) * 0.5 + nx * 38 * stageScale,
          (s1.y + sMid.y) * 0.5 + ny * 38 * stageScale,
          sMid.x,
          sMid.y
        );
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Evolved Side Part: Puffer Belly Sacs (amber inflated belly & spines)
    if (this.evolvedParts.has('puffer_belly') && this.spine.length > 4) {
      const mid = this.spine[Math.floor(this.spine.length * 0.45)];
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.36)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(mid.x, mid.y, 24 * stageScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + mid.angle;
        ctx.beginPath();
        ctx.moveTo(mid.x + Math.cos(a) * 22 * stageScale, mid.y + Math.sin(a) * 22 * stageScale);
        ctx.lineTo(mid.x + Math.cos(a) * 30 * stageScale, mid.y + Math.sin(a) * 30 * stageScale);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Evolved Side Part: Solar Wings (emerald translucent fern fins flanking mid-body)
    if (this.evolvedParts.has('solar_wings') && this.spine.length > 4) {
      const mid = this.spine[Math.floor(this.spine.length * 0.42)];
      const flare = (this.inSunbeam ? 1.45 : 1.0) * stageScale;
      const nx = -Math.sin(mid.angle);
      const ny = Math.cos(mid.angle);
      ctx.save();
      ctx.fillStyle = 'rgba(74, 222, 128, 0.48)';
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.6;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(
          mid.x + nx * side * 24 * flare,
          mid.y + ny * side * 24 * flare,
          20 * flare,
          10 * flare,
          mid.angle + side * 0.6,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Evolved Tail Part: Jet Nozzle (fiery rear exhaust cone behind tail)
    if (this.evolvedParts.has('jet_nozzle')) {
      const tail = this.spine[this.spine.length - 1];
      const bx = tail.x - Math.cos(tail.angle) * 8;
      const by = tail.y - Math.sin(tail.angle) * 8;
      const coneLen = (this.dashTimer > 0 ? 34 : 16) * stageScale;
      ctx.save();
      ctx.fillStyle = this.dashTimer > 0 ? '#fb923c' : '#ea580c';
      ctx.beginPath();
      ctx.moveTo(tail.x - Math.sin(tail.angle) * 5, tail.y + Math.cos(tail.angle) * 5);
      ctx.lineTo(bx - Math.cos(tail.angle) * coneLen, by - Math.sin(tail.angle) * coneLen);
      ctx.lineTo(tail.x + Math.sin(tail.angle) * 5, tail.y - Math.cos(tail.angle) * 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Evolved Tail Part: Twin-Whip Tail (bifurcated glowing cyan-gold whip tails)
    if (this.evolvedParts.has('twin_whip_tail')) {
      const tail = this.spine[this.spine.length - 1];
      const whip = Math.sin(this.simTime * 10) * 0.35;
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const wa = tail.angle + Math.PI + side * 0.48 + whip;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.quadraticCurveTo(
          tail.x + Math.cos(wa + side * 0.25) * 18 * stageScale,
          tail.y + Math.sin(wa + side * 0.25) * 18 * stageScale,
          tail.x + Math.cos(wa) * 34 * stageScale,
          tail.y + Math.sin(wa) * 34 * stageScale
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // Evolved Tail Part: Electric Eel Tail (cobalt glowing caudal fin + crackling spark)
    if (this.evolvedParts.has('electric_eel_tail')) {
      const tail = this.spine[this.spine.length - 1];
      const wag = Math.sin(this.simTime * 12) * 0.35;
      const ta = tail.angle + Math.PI + wag;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5 * stageScale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(tail.x + Math.cos(ta) * 38 * stageScale, tail.y + Math.sin(ta) * 38 * stageScale);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(tail.x + Math.cos(ta) * 38 * stageScale, tail.y + Math.sin(ta) * 38 * stageScale, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Evolved Tail Part: Siphonophore Lasso (coiled trailing electric tether loop)
    if (this.evolvedParts.has('siphon_lasso')) {
      const tail = this.spine[this.spine.length - 1];
      const sw = Math.sin(this.simTime * 5) * 10;
      const lx = tail.x - Math.cos(tail.angle) * 30 * stageScale;
      const ly = tail.y - Math.sin(tail.angle) * 30 * stageScale + sw;
      ctx.save();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.quadraticCurveTo(tail.x - Math.cos(tail.angle) * 16, tail.y - sw, lx, ly);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(lx, ly, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Creeping pedal sole layer beneath ruffled mantle skirt
    ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
    ctx.beginPath();
    ctx.ellipse(this.px, this.py, 26 * stageScale, 9 * stageScale, this.pAngle, 0, Math.PI * 2);
    ctx.fill();

    // Continuous mantle spline path with Diet Morph & Glaucus countershading
    const bodyGrad = ctx.createLinearGradient(
      this.spine[0].x,
      this.spine[0].y,
      this.spine[this.spine.length - 1].x,
      this.spine[this.spine.length - 1].y
    );
    let c0 = this.surfaceSkim && this.speciesId === 'glaucus' ? '#e0f2fe' : this.colorHistory[0] ?? '#22d3ee';
    let c1 = this.colorHistory[1] ?? c0;
    let c2 = this.colorHistory[2] ?? c1;
    if (this.dietMorph === 'obsidian_abyss') {
      c0 = lerpColor(c0, '#1e1b4b', 0.45);
      c1 = '#0f172a';
      c2 = lerpColor(c2, '#a855f7', 0.55);
    } else if (this.dietMorph === 'neon_glass') {
      c0 = lerpColor(c0, '#67e8f9', 0.5);
      c1 = lerpColor(c1, '#38bdf8', 0.45);
    }
    bodyGrad.addColorStop(0, this.hitFlash > 0 ? '#ffffff' : c0);
    bodyGrad.addColorStop(0.55, c1);
    bodyGrad.addColorStop(1, c2);

    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i < leftPts.length; i++) {
      const prev = leftPts[i - 1];
      const cur = leftPts[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5);
    }
    for (let i = rightPts.length - 1; i >= 0; i--) {
      const cur = rightPts[i];
      const next = rightPts[Math.max(0, i - 1)];
      ctx.quadraticCurveTo(cur.x, cur.y, (cur.x + next.x) * 0.5, (cur.y + next.y) * 0.5);
    }
    ctx.closePath();

    ctx.fillStyle = bodyGrad;
    if (this.dietMorph === 'neon_glass') ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Translucent mucus/slime outer rim highlight + Ribbon Skirt crimson rim + Aposematic Fever strobe
    const feverStrobe = this.feverTimer > 0 && Math.sin(this.simTime * 24) > 0;
    ctx.strokeStyle =
      feverStrobe || (this.predatorDanger > 0.35 && Math.sin(this.simTime * 18) > 0)
        ? '#fb7185'
        : hasRibbon
        ? '#f43f5e'
        : this.dietMorph === 'neon_glass'
        ? '#67e8f9'
        : 'rgba(224, 242, 254, 0.78)';
    ctx.lineWidth = hasRibbon || feverStrobe ? 4.4 : 3;
    ctx.stroke();

    // Wet specular highlight ridge down dorsal crest
    if (this.spine.length > 3) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 2.2 * stageScale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.spine[0].x, this.spine[0].y);
      for (let i = 1; i < Math.min(this.spine.length - 1, 6); i++) {
        ctx.lineTo(this.spine[i].x, this.spine[i].y);
      }
      ctx.stroke();
    }

    // Visible pulsing translucent dorsal heart organ
    if (this.spine.length > 3) {
      const heartNode = this.spine[2];
      const beat = 1 + Math.max(0, Math.sin(this.simTime * 8.5)) * 0.35;
      ctx.fillStyle = this.feverTimer > 0 ? '#fde047' : 'rgba(244, 63, 94, 0.72)';
      ctx.beginPath();
      ctx.arc(heartNode.x, heartNode.y, 4.2 * beat * stageScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Diet Morph: Chitin Armored Dorsal Plates
    if (this.dietMorph === 'chitin_plates') {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.65)';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      for (let i = 1; i < this.spine.length - 1; i += 2) {
        const s = this.spine[i];
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, 7 * stageScale, 11 * widthMult, s.angle, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Diet Morph: Obsidian Abyssal Warning Spots
    if (this.dietMorph === 'obsidian_abyss') {
      for (let i = 1; i < this.spine.length - 1; i++) {
        const s = this.spine[i];
        ctx.fillStyle = i % 2 === 0 ? '#22d3ee' : '#f43f5e';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.2 * stageScale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Internal branched hepatic diverticula / chloroplast veins + eat glow pulse
    if (this.chloroplastTimer > 0 || this.dietMorph === 'emerald_veins' || this.glowVeinsPulse > 0) {
      const pulseAlpha = Math.min(1, 0.55 + this.glowVeinsPulse * 0.45);
      ctx.strokeStyle =
        this.glowVeinsPulse > 0.1
          ? `rgba(103, 232, 249, ${pulseAlpha})`
          : `rgba(74, 222, 128, ${pulseAlpha})`;
      ctx.lineWidth = 2 + this.glowVeinsPulse * 2.5;
      ctx.beginPath();
      ctx.moveTo(this.spine[1].x, this.spine[1].y);
      for (let i = 2; i < this.spine.length - 1; i++) {
        ctx.lineTo(this.spine[i].x, this.spine[i].y);
      }
      ctx.stroke();
    }

    // Evolved Back Part: Urchin Fortress (bristling violet spines radiating from spine sides)
    if (this.evolvedParts.has('urchin_fortress')) {
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2.2;
      for (let i = 1; i < this.spine.length - 1; i += 2) {
        const s = this.spine[i];
        for (const side of [-1, 1]) {
          const sa = s.angle + side * 1.45;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x + Math.cos(sa) * 26 * stageScale, s.y + Math.sin(sa) * 26 * stageScale);
          ctx.stroke();
        }
      }
    }

    // Evolved Back Part: Crystal Dome (translucent glowing cyan dome on dorsal center)
    if (this.evolvedParts.has('crystal_dome')) {
      const mid = this.spine[Math.floor(this.spine.length * 0.38)];
      ctx.save();
      ctx.fillStyle = 'rgba(103, 232, 249, 0.42)';
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mid.x, mid.y, 13 * stageScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Evolved Back Part: Pelagic Sailfin Crest
    if (this.evolvedParts.has('pelagic_sailfin')) {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const sStart = this.spine[1];
      const sMid = this.spine[Math.floor(this.spine.length * 0.55)];
      const nx = -Math.sin(sStart.angle);
      const ny = Math.cos(sStart.angle);
      ctx.moveTo(sStart.x, sStart.y);
      ctx.quadraticCurveTo(
        (sStart.x + sMid.x) * 0.5 + nx * 24 * stageScale,
        (sStart.y + sMid.y) * 0.5 + ny * 24 * stageScale,
        sMid.x,
        sMid.y
      );
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Evolved Back Part: Nautilus Armor Shell
    if (this.evolvedParts.has('nautilus_shell')) {
      const mid = this.spine[Math.floor(this.spine.length * 0.48)];
      ctx.save();
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(mid.x, mid.y, 13 * stageScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mid.x + 2, mid.y, 6 * stageScale, 0, Math.PI * 1.6);
      ctx.stroke();
      ctx.restore();
    }

    // Evolved Back Part: Sea Feather Plumes
    if (this.evolvedParts.has('sea_feather_plumes')) {
      ctx.save();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.6;
      for (let i = 2; i < this.spine.length - 1; i += 2) {
        const s = this.spine[i];
        for (const side of [-1, 1]) {
          const fa = s.angle + side * 1.2 + Math.sin(this.simTime * 7 + i) * 0.15;
          const fx = s.x + Math.cos(fa) * 20 * stageScale;
          const fy = s.y + Math.sin(fa) * 20 * stageScale;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(fx, fy);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Evolved Back Part: Cone Snail Quiver
    if (this.evolvedParts.has('cone_quiver')) {
      const mid = this.spine[Math.floor(this.spine.length * 0.52)];
      ctx.save();
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.4;
      for (const side of [-1, 1]) {
        const qa = mid.angle + side * 1.3;
        ctx.beginPath();
        ctx.arc(mid.x + Math.cos(qa) * 13 * stageScale, mid.y + Math.sin(qa) * 13 * stageScale, 5 * stageScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Digested nematocyst orbs traveling down digestive tract with peristalsis
    for (const orb of this.digestOrbs) {
      const idx = Math.min(this.spine.length - 1, Math.floor(orb.progress * (this.spine.length - 1)));
      const s = this.spine[idx];
      ctx.fillStyle = orb.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4.8 * stageScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Verlet-integrated dorsal cerata plumes + ammo-scaled terminal Cnidosac bulbs + volatile sparks
    const heliotropicExpand = (this.inSunbeam && this.speciesId === 'costasiella' ? 1.28 : 1.0) * stageScale;
    const activeSlotObj = this.slots[this.activeSlotIdx] ?? this.slots[0];
    const ammoFrac = activeSlotObj ? activeSlotObj.ammo / Math.max(1, activeSlotObj.maxAmmo) : 0.7;
    const volatileSpark = ammoFrac >= 0.85;
    for (const c of this.cerata) {
      const anchor = this.spine[c.segIdx] ?? this.spine[0];
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      const dx = c.x - anchor.x;
      const dy = c.y - anchor.y;
      const tipX = anchor.x + dx * (1.2 * c.scale * heliotropicExpand);
      const tipY = anchor.y + dy * (1.2 * c.scale * heliotropicExpand);
      if (c.shape === 'barb' || c.shape === 'dart') {
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(anchor.x + dx * 0.4 + 4, anchor.y + dy * 0.4 + 4);
      } else {
        ctx.quadraticCurveTo(anchor.x + dx * 0.7 + 5, anchor.y + dy * 0.7 - 5, tipX, tipY);
        ctx.quadraticCurveTo(anchor.x + dx * 0.5 - 5, anchor.y + dy * 0.5 + 5, anchor.x, anchor.y);
      }
      ctx.fill();
      ctx.stroke();

      // Cnidosac tip bulb scaling with stored slot ammo + volatile red-hot spark
      ctx.fillStyle = volatileSpark && Math.sin(this.simTime * 22 + c.segIdx) > 0.25 ? '#fde047' : c.glowColor;
      ctx.beginPath();
      ctx.arc(tipX, tipY, (1.8 + ammoFrac * 1.4) * c.scale * stageScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dual perfoliate lamellate rhinophores twitching toward nearest prey (or Hammerhead sensory lobes!)
    const head = this.spine[0];
    const dangerRetract = this.predatorDanger > 0.5 ? 0.55 : 1.0;
    const scentBias = Math.sin(this.nearestPreyAngle - head.angle) * 0.16;
    const twitch = Math.sin(this.simTime * 9) * 0.12 + scentBias;
    if (this.evolvedParts.has('hammerhead_rhino')) {
      ctx.save();
      ctx.strokeStyle = c0;
      ctx.lineWidth = 7 * stageScale;
      ctx.lineCap = 'round';
      const nx = -Math.sin(head.angle);
      const ny = Math.cos(head.angle);
      const span = 24 * stageScale;
      ctx.beginPath();
      ctx.moveTo(head.x - nx * span, head.y - ny * span);
      ctx.lineTo(head.x + nx * span, head.y + ny * span);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(head.x - nx * span, head.y - ny * span, 4.2, 0, Math.PI * 2);
      ctx.arc(head.x + nx * span, head.y + ny * span, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      for (const side of [-1, 1]) {
        const ra = head.angle + side * 0.55 + twitch;
        const rLen = (this.growthStage === 1 ? 12 : 20 * stageScale) * dangerRetract;
        const rx = head.x + Math.cos(head.angle) * 6;
        const ry = head.y + Math.sin(head.angle) * 6;
        const rtx = head.x + Math.cos(ra) * rLen;
        const rty = head.y + Math.sin(ra) * rLen;
        ctx.strokeStyle = c0;
        ctx.lineWidth = 4 * Math.max(0.75, stageScale * 0.85);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rtx, rty);
        ctx.stroke();
      }
    }

    // Evolved Head Parts: Harpoon Snout, Sawfish Rostrum, Mantis Clubs, Angler Lure, Vampire Mandibles
    if (this.evolvedParts.has('harpoon_snout')) {
      ctx.save();
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(head.x + Math.cos(head.angle) * 28 * stageScale, head.y + Math.sin(head.angle) * 28 * stageScale);
      ctx.lineTo(head.x + Math.cos(head.angle + 0.35) * 10, head.y + Math.sin(head.angle + 0.35) * 10);
      ctx.lineTo(head.x + Math.cos(head.angle - 0.35) * 10, head.y + Math.sin(head.angle - 0.35) * 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (this.evolvedParts.has('sawfish_rostrum')) {
      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(head.angle);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.fillRect(10 * stageScale, -3.5, 28 * stageScale, 7);
      for (let t = 0; t < 4; t++) {
        const tx = (14 + t * 6) * stageScale;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(tx, -7, 2.2, 4);
        ctx.fillRect(tx, 3, 2.2, 4);
      }
      ctx.restore();
    }

    if (this.evolvedParts.has('mantis_clubs')) {
      const jut = this.dashTimer > 0 ? 12 : 0;
      ctx.fillStyle = '#f472b6';
      ctx.strokeStyle = '#831843';
      ctx.lineWidth = 1.5;
      for (const side of [-1, 1]) {
        const ca = head.angle + side * 0.72;
        const cx = head.x + Math.cos(ca) * (16 * stageScale + jut);
        const cy = head.y + Math.sin(ca) * (16 * stageScale + jut);
        ctx.beginPath();
        ctx.arc(cx, cy, 6.2 * stageScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    if (this.evolvedParts.has('vampire_mandibles')) {
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const ma = head.angle + side * 0.42;
        ctx.beginPath();
        ctx.moveTo(head.x + Math.cos(ma) * 10, head.y + Math.sin(ma) * 10);
        ctx.quadraticCurveTo(
          head.x + Math.cos(head.angle + side * 0.6) * 22 * stageScale,
          head.y + Math.sin(head.angle + side * 0.6) * 22 * stageScale,
          head.x + Math.cos(head.angle + side * 0.14) * 24 * stageScale,
          head.y + Math.sin(head.angle + side * 0.14) * 24 * stageScale
        );
        ctx.stroke();
      }
    }

    if (this.evolvedParts.has('angler_lure')) {
      const bob = Math.sin(this.simTime * 5) * 4;
      const lx = head.x + Math.cos(head.angle) * (28 * stageScale) - Math.sin(head.angle) * bob;
      const ly = head.y + Math.sin(head.angle) * (28 * stageScale) + Math.cos(head.angle) * bob;
      ctx.save();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(head.x, head.y);
      ctx.quadraticCurveTo(head.x + Math.cos(head.angle) * 14, head.y + Math.sin(head.angle) * 14 - 8, lx, ly);
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(lx, ly, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Metabolic Frenzy Streak ring around mouth
    if (this.feedingStreak >= 2) {
      const mx = head.x + Math.cos(head.angle) * 14 * stageScale;
      const my = head.y + Math.sin(head.angle) * 14 * stageScale;
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.45 + 0.35 * Math.sin(this.simTime * 12)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 12 + Math.min(8, this.feedingStreak), 0, Math.PI * 2 * (this.feedingStreakTimer / 2.5));
      ctx.stroke();
    }

    // Golden #1 Reef Crown + orbiting pearl satellites over player head when holding top Biomass
    if (this.getCurrentCrownHolderId() === 'player') {
      const cy = head.y - 26 * stageScale + Math.sin(this.simTime * 5) * 2;
      ctx.save();
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(head.x - 10, cy + 6);
      ctx.lineTo(head.x - 12, cy - 5);
      ctx.lineTo(head.x - 4, cy + 1);
      ctx.lineTo(head.x, cy - 8);
      ctx.lineTo(head.x + 4, cy + 1);
      ctx.lineTo(head.x + 12, cy - 5);
      ctx.lineTo(head.x + 10, cy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (let p = 0; p < 3; p++) {
        const pa = this.simTime * 3.5 + (p * Math.PI * 2) / 3;
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(head.x + Math.cos(pa) * 16, cy + Math.sin(pa) * 5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Oral hood & eversible rasping radula teeth ribbon
    if (this.chompAnim > 0.05 || this.radulaOut > 0.05) {
      const mExt = Math.max(this.chompAnim, this.radulaOut);
      const rx = head.x + Math.cos(head.angle) * (14 + this.radulaOut * 6);
      const ry = head.y + Math.sin(head.angle) * (14 + this.radulaOut * 6);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.beginPath();
      ctx.arc(rx, ry, 7 * mExt, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef2f2';
      for (let tooth = -1; tooth <= 1; tooth++) {
        const ta = head.angle + tooth * 0.45;
        ctx.beginPath();
        ctx.arc(rx + Math.cos(ta) * 4 * mExt, ry + Math.sin(ta) * 4 * mExt, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Rear branchial crown breathing when stationary (and Stage 4/5 Apex crown)
    if (speed < 25 || this.growthStage >= 4) {
      const tail = this.spine[this.spine.length - 1];
      const breath = (6 + Math.sin(this.simTime * 3.2) * 2.5) * stageScale;
      ctx.strokeStyle = lerpColor(c0, '#ffffff', 0.4);
      ctx.lineWidth = 2;
      for (let b = -2; b <= 2; b++) {
        const ba = tail.angle + Math.PI + b * 0.42;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(tail.x + Math.cos(ba) * breath, tail.y + Math.sin(ba) * breath);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private emitHud(): void {
    const activeCombos = this.getActiveCombos();
    const activeSynergies = SYNERGY_EVOLUTIONS.filter((s) => this.hasSynergy(s.id));
    const slot0 = this.slots[this.activeSlotIdx] ?? this.slots[0];
    const dps = slot0 ? Math.round((STOLEN_TRAITS[slot0.traitId].damage / STOLEN_TRAITS[slot0.traitId].cooldown) * (slot0.shiny ? 1.85 : 1)) : 0;

    // ROV Oceanographic Telemetry calculations
    const depthMeters = getDepthMeters(this.py);
    const pressureAtm = Number((1 + depthMeters / 10).toFixed(1));
    const temperatureC = Number(Math.max(1.8, 28 - depthMeters * 0.018).toFixed(1));
    const salinityPsu = Number((35.0 + (depthMeters > 2400 ? 18.5 : depthMeters * 0.0005)).toFixed(1));
    const daySun = Math.max(0.15, Math.sin(this.dayPhase * Math.PI * 2) * 0.5 + 0.5);
    const parIrradiance = Math.round(
      1400 * daySun * (this.cloudCover ? 0.38 : 1.0) * Math.exp(-depthMeters * 0.008) * (this.inSunbeam ? 1.45 : 0.7)
    );
    const fvFmRatio = Number((this.chloroplastTimer > 0 ? Math.max(0.45, 0.82 - this.rosStress * 0.0025) : 0).toFixed(2));
    const dragCoeff = Number((this.dashTimer > 0 ? 0.04 : 0.14 + this.cerata.length * 0.008).toFixed(3));
    const bleachedCount = this.features.filter((f) => f.bleached).length;
    const totalCorals = Math.max(1, this.features.filter((f) => f.kind === 'brain_coral' || f.kind === 'staghorn').length);
    const reefHealthPct = Math.round(((totalCorals - bleachedCount) / totalCorals) * 100);

    // Minimap entities & offscreen indicators
    const minimapEntities: HudSnapshot['minimapEntities'] = [
      { x: this.px, y: this.py, kind: 'player', color: '#ffffff' },
    ];
    const offscreenIndicators: HudSnapshot['offscreenIndicators'] = [];

    for (const sb of this.sunbeams) {
      minimapEntities.push({ x: sb.x, y: (sb.topY + sb.bottomY) * 0.4, kind: 'sunbeam', color: '#fde047' });
    }
    for (const p of this.prey) {
      if (p.alive && p.shiny) {
        minimapEntities.push({ x: p.x, y: p.y, kind: 'rare_prey', color: '#fbbf24' });
        const d = Math.hypot(p.x - this.px, p.y - this.py);
        if (d > 480 && offscreenIndicators.length < 3) {
          offscreenIndicators.push({
            angle: Math.atan2(p.y - this.py, p.x - this.px),
            kind: 'rare_prey',
            label: 'Shiny Prey',
            color: '#fbbf24',
            distance: Math.round(d),
          });
        }
      }
    }
    if (this.boss && this.boss.alive) {
      minimapEntities.push({ x: this.boss.x, y: this.boss.y, kind: 'boss', color: '#f43f5e' });
      const d = Math.hypot(this.boss.x - this.px, this.boss.y - this.py);
      if (d > 380) {
        offscreenIndicators.push({
          angle: Math.atan2(this.boss.y - this.py, this.boss.x - this.px),
          kind: 'boss',
          label: this.boss.name,
          color: '#f43f5e',
          distance: Math.round(d),
        });
      }
    }

    const latchObj =
      this.latchBoss && this.boss && this.boss.alive
        ? { name: this.boss.name, hpPct: Math.round((this.boss.hp / this.boss.maxHp) * 100), progress: this.latchTimer / 3.5 }
        : this.latchPredatorId !== null
        ? (() => {
            const p = this.predators.find((pr) => pr.id === this.latchPredatorId && pr.alive);
            return p ? { name: p.kind.replace(/_/g, ' '), hpPct: Math.round((p.hp / p.maxHp) * 100), progress: this.latchTimer / 3.2 } : null;
          })()
        : null;

    const canLatchTarget =
      !latchObj &&
      ((this.boss && this.boss.alive && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < this.boss.radius + 78) ||
        this.predators.some((pr) => pr.alive && pr.deathAnim <= 0 && Math.hypot(pr.x - this.px, pr.y - this.py) < pr.radius + 75 && (!!pr.statuses.paralysis || !!pr.statuses.chill || pr.radius >= 22)));

    const activeSlotObj = this.slots[this.activeSlotIdx] ?? this.slots[0];
    const volatileCnidosac = !!activeSlotObj && activeSlotObj.ammo >= activeSlotObj.maxAmmo * 0.85;
    const synthesisSummary =
      this.slots.length >= 2
        ? {
            vector: STOLEN_TRAITS[this.slots[0].traitId].vectorRole,
            payload: STOLEN_TRAITS[this.slots[1].traitId].payloadRole,
            catalyst: this.slots[2] ? STOLEN_TRAITS[this.slots[2].traitId].catalystRole : 'pure',
          }
        : null;

    // Live Top-5 Reef Food-Chain Leaderboard & #1 Crown Holder
    const rawBoard: LeaderboardEntry[] = [
      {
        id: 'player',
        name: 'You',
        biomassMg: Math.round(this.biomassMg),
        isPlayer: true,
        isCrown: false,
        level: this.level,
        color: this.colorHistory[0] ?? '#22d3ee',
      },
      ...this.rivalSlugs
        .filter((r) => r.alive)
        .map((r) => ({
          id: r.id,
          name: r.name,
          biomassMg: Math.round(r.biomassMg),
          isPlayer: false,
          isCrown: false,
          level: r.level,
          color: r.primaryColor,
        })),
    ];
    rawBoard.sort((a, b) => b.biomassMg - a.biomassMg);
    if (rawBoard[0]) rawBoard[0].isCrown = true;
    const leaderboard = rawBoard.slice(0, 5);
    const playerHasCrown = rawBoard[0]?.id === 'player';
    const crownHolderName = rawBoard[0]?.name ?? 'You';

    if (!playerHasCrown && rawBoard[0]) {
      const crownRival = this.rivalSlugs.find((r) => r.id === rawBoard[0].id && r.alive);
      if (crownRival) {
        const d = Math.hypot(crownRival.x - this.px, crownRival.y - this.py);
        if (d > 420 && offscreenIndicators.length < 4) {
          offscreenIndicators.push({
            angle: Math.atan2(crownRival.y - this.py, crownRival.x - this.px),
            kind: 'rare_prey',
            label: `Crown: ${crownRival.name}`,
            color: '#fde047',
            distance: Math.round(d),
          });
        }
      }
    }

    const trophicCounts = {
      producers: this.prey.filter((p) => p.alive && (p.traitId === 'krill' || p.traitId === 'emerald_caulerpa' || p.traitId === 'red_rhodophyta' || p.traitId === 'golden_kelp')).length,
      grazers: this.prey.filter((p) => p.alive && p.traitId !== 'krill' && p.traitId !== 'emerald_caulerpa' && p.traitId !== 'red_rhodophyta' && p.traitId !== 'golden_kelp').length,
      predators: this.predators.filter((pr) => pr.alive).length,
      rivals: this.rivalSlugs.filter((r) => r.alive).length,
    };

    this.callbacks.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      solarCharge: Math.round(this.solarCharge),
      maxSolarCharge: this.maxSolarCharge,
      chloroplastTimer: Math.round(this.chloroplastTimer),
      chloroplastMax: Math.round(this.chloroplastMax),
      overdriveActive: this.overdriveTimer > 0,
      anchored: this.anchored,
      surfaceSkimming: this.surfaceSkim,
      inSunbeam: this.inSunbeam,
      inKelpStealth: this.inKelp,
      shieldHp: Math.round(this.shieldHp),
      maxShieldHp: this.maxShieldHp,
      xp: Math.round(this.xp),
      xpNext: this.xpNext,
      level: this.level,
      wave: this.wave,
      biome: getBiomeAtY(this.py),
      depthMeters,
      dayPhase: this.dayPhase,
      cloudCover: this.cloudCover,
      activeModifier: this.activeModifier,
      score: this.score,
      comboMult: this.comboMult,
      overchargeProgress: Math.min(1, this.overchargeHeld / 0.65),
      siphonCooldown: Number(this.siphonCooldown.toFixed(1)),
      chimeraReady: this.slots.length >= 2,
      slots: this.slots.map((s) => ({ ...s })),
      activeSlotIdx: this.activeSlotIdx,
      activeCombos,
      activeSynergies,
      relics: [...this.relics],
      colors: [...this.colorHistory],
      speciesId: this.speciesId,
      cerataCount: this.cerata.length,
      bodyLengthMm: 22 + this.level * 5,
      dpsEstimate: dps,
      armorRating: (this.upgradeStacks.aposematic_armor ?? 0) * 12,
      speedRating: Math.round(Math.hypot(this.pvx, this.pvy)),
      fps: this.fps,
      opticalFilter: this.opticalFilter,
      timeScale: this.timeScale,
      kioskMode: this.kioskMode,
      is3DView: this.is3DView,
      feverGauge: Math.round(this.feverGauge),
      feverActive: this.feverTimer > 0,
      volatileCnidosac,
      isLatched: !!latchObj,
      canLatchTarget: !!canLatchTarget,
      latchTarget: latchObj,
      dielFrenzyActive: this.dielFrenzyActive,
      inJetCurrent: this.inJetCurrent,
      chemoOverlay: this.chemoOverlay,
      fluorometerActive: this.fluorometerActive,
      fluorometerReading: this.fluorometerReading,
      quadratMode: this.quadratMode,
      quadratVouchers: [...this.quadratVouchers],
      shannonIndex: this.computeShannonIndex(),
      apertureBlur: this.apertureBlur,
      phLevel: Number(this.phLevel.toFixed(2)),
      oxygenMgL: Number(this.oxygenMgL.toFixed(1)),
      contracts: this.contracts.map((c) => ({ ...c })),
      rareHarvestFlash: this.rareHarvestFlash ? { ...this.rareHarvestFlash } : null,
      synthesisSummary,
      highlightReady: this.highlightSavedClip.length > 0 || this.highlightRing.length > 4,
      rov: {
        pressureAtm,
        temperatureC,
        salinityPsu,
        parIrradiance,
        fvFmRatio,
        dragCoeff,
        rosStress: Math.round(this.rosStress),
        reefHealthPct,
        phLevel: Number(this.phLevel.toFixed(2)),
        oxygenMgL: Number(this.oxygenMgL.toFixed(1)),
      },
      fieldNotes: [...this.stats.fieldNotes],
      boss: this.boss
        ? {
            name: this.boss.name,
            kind: this.boss.kind,
            hp: Math.max(0, Math.round(this.boss.hp)),
            maxHp: this.boss.maxHp,
            phase: this.boss.phase,
            maxPhases: this.boss.maxPhases,
          }
        : null,
      minimapEntities,
      worldBounds: { width: WORLD_WIDTH, height: WORLD_HEIGHT },
      playerPos: { x: this.px, y: this.py },
      offscreenIndicators,
      toastQueue: [...this.toasts],
      tutorialStep: this.tutorialStep,
      photoMode: this.photoMode,
      researchMode: this.settings.researchMode,
      autoFire: this.settings.autoFire,
      autoEvolve: this.settings.autoEvolve,
      growthStage: this.growthStage,
      growthStageName: GROWTH_STAGE_NAMES[this.growthStage],
      evolvedParts: Array.from(this.evolvedParts),
      dietMorph: this.dietMorph,
      biomassMg: Math.round(this.biomassMg),
      feedingStreak: this.feedingStreak,
      feedingStreakTimer: Number(this.feedingStreakTimer.toFixed(2)),
      bellyLoad: Number(this.bellyLoad.toFixed(2)),
      playerHasCrown,
      crownHolderName,
      leaderboard,
      sprintTimeLeft: this.sprintTimeLeft === null ? null : Math.max(0, Math.ceil(this.sprintTimeLeft)),
      tidalSurgePct: Math.round((this.tidalTimer / 90) * 100),
      dietMasteryAura: this.dietMasteryAura,
      nemesisTarget: this.saveData.lastKillerKind || '',
      oneHandIoMode: this.settings.oneHandIoMode,
      trophicCounts,
      inspectedCreature: this.inspectedCreature,
    });
  }
}

type Canvas2D = CanvasRenderingContext2D;
