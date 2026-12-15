import { SeededRNG } from './storage';
import type { BiomeId, WorldFeatureKind } from './types';

export const WORLD_WIDTH = 3400;
export const WORLD_HEIGHT = 3200; // y = 0..3200 maps to 0m..3000m depth
export const THERMOCLINE_Y = 1067; // 1000m thermocline boundary

export interface WorldFeature {
  id: number;
  kind: WorldFeatureKind;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  angle: number;
  timer: number;
  active: boolean;
  bleached: boolean;
  color: string;
}

export interface Sunbeam {
  id: number;
  x: number;
  topY: number;
  bottomY: number;
  width: number;
  angle: number;
  phase: number;
}

export interface OceanCurrent {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  cold: boolean;
}

export interface ParallaxProp {
  kind: 'whale' | 'galleon' | 'kelp_silhouette' | 'magnapinna';
  x: number;
  y: number;
  scale: number;
  speed: number;
  depthFactor: number;
}

export function getBiomeAtY(y: number): BiomeId {
  if (y < 760) return 'shallows';
  if (y < 1580) return 'labyrinth';
  if (y < 2380) return 'twilight';
  return 'abyss';
}

export function getDepthMeters(y: number): number {
  return Math.max(0, Math.round((y / WORLD_HEIGHT) * 3000));
}

export function generateWorld(
  seed: number,
  doubleSunbeams: boolean,
  restoredReefCount = 0
): {
  features: WorldFeature[];
  sunbeams: Sunbeam[];
  currents: OceanCurrent[];
  parallaxProps: ParallaxProp[];
} {
  const rng = new SeededRNG(seed);
  const features: WorldFeature[] = [];
  let nextId = 1;
  const bleachThreshold = Math.min(0.92, 0.55 + restoredReefCount * 0.1);

  // Sunlit Shallows & Brain Corals
  for (let i = 0; i < 14; i++) {
    features.push({
      id: nextId++,
      kind: 'brain_coral',
      x: rng.range(180, WORLD_WIDTH - 180),
      y: rng.range(140, 1450),
      radius: rng.range(42, 68),
      hp: 999,
      maxHp: 999,
      angle: rng.range(0, Math.PI * 2),
      timer: 0,
      active: true,
      bleached: false,
      color: '#ec4899',
    });
  }

  for (let i = 0; i < 12; i++) {
    features.push({
      id: nextId++,
      kind: 'kelp_forest',
      x: rng.range(160, WORLD_WIDTH - 160),
      y: rng.range(160, 1100),
      radius: rng.range(72, 105),
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: rng.range(0, 6),
      active: true,
      bleached: false,
      color: '#16a34a',
    });
  }

  for (let i = 0; i < 8; i++) {
    features.push({
      id: nextId++,
      kind: 'plastic_net',
      x: rng.range(220, WORLD_WIDTH - 220),
      y: rng.range(90, 640),
      radius: rng.range(46, 62),
      hp: 45,
      maxHp: 45,
      angle: rng.range(0, Math.PI),
      timer: 0,
      active: true,
      bleached: false,
      color: '#94a3b8',
    });
  }

  // Cleaner Shrimp Symbiosis Stations
  for (let i = 0; i < 5; i++) {
    features.push({
      id: nextId++,
      kind: 'cleaner_station',
      x: rng.range(300, WORLD_WIDTH - 300),
      y: rng.range(260, 1450),
      radius: 58,
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: 0,
      active: true,
      bleached: false,
      color: '#2dd4bf',
    });
  }

  // Coral Labyrinth & Caves
  for (let i = 0; i < 14; i++) {
    features.push({
      id: nextId++,
      kind: 'staghorn',
      x: rng.range(200, WORLD_WIDTH - 200),
      y: rng.range(520, 1750),
      radius: rng.range(38, 56),
      hp: 65,
      maxHp: 65,
      angle: rng.range(0, Math.PI * 2),
      timer: 0,
      active: true,
      bleached: rng.next() > bleachThreshold,
      color: '#f97316',
    });
  }

  for (let i = 0; i < 10; i++) {
    features.push({
      id: nextId++,
      kind: 'hollow_sponge',
      x: rng.range(240, WORLD_WIDTH - 240),
      y: rng.range(580, 1800),
      radius: rng.range(40, 58),
      hp: 80,
      maxHp: 80,
      angle: rng.range(0, Math.PI * 2),
      timer: 0,
      active: true,
      bleached: false,
      color: '#eab308',
    });
  }

  for (let i = 0; i < 8; i++) {
    features.push({
      id: nextId++,
      kind: 'anemone_garden',
      x: rng.range(220, WORLD_WIDTH - 220),
      y: rng.range(350, 1550),
      radius: rng.range(64, 84),
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: 0,
      active: true,
      bleached: false,
      color: '#fb7185',
    });
  }

  for (let i = 0; i < 7; i++) {
    features.push({
      id: nextId++,
      kind: 'giant_clam',
      x: rng.range(260, WORLD_WIDTH - 260),
      y: rng.range(650, 1850),
      radius: 44,
      hp: 999,
      maxHp: 999,
      angle: rng.range(-0.3, 0.3),
      timer: rng.range(0, 4),
      active: false,
      bleached: false,
      color: '#a855f7',
    });
  }

  for (let i = 0; i < 10; i++) {
    features.push({
      id: nextId++,
      kind: 'cave_wall',
      x: rng.range(300, WORLD_WIDTH - 300),
      y: rng.range(820, 2100),
      radius: rng.range(66, 98),
      hp: 999,
      maxHp: 999,
      angle: rng.range(0, Math.PI * 2),
      timer: 0,
      active: true,
      bleached: false,
      color: '#334155',
    });
  }

  for (let i = 0; i < 4; i++) {
    features.push({
      id: nextId++,
      kind: 'whirlpool',
      x: rng.range(360, WORLD_WIDTH - 360),
      y: rng.range(700, 2300),
      radius: rng.range(115, 145),
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: 0,
      active: true,
      bleached: false,
      color: '#38bdf8',
    });
  }

  // Twilight Ruins & Plankton
  for (let i = 0; i < 5; i++) {
    features.push({
      id: nextId++,
      kind: 'sunken_ruin',
      x: rng.range(350, WORLD_WIDTH - 350),
      y: rng.range(1420, 2340),
      radius: 95,
      hp: 999,
      maxHp: 999,
      angle: rng.range(-0.25, 0.25),
      timer: 0,
      active: true,
      bleached: false,
      color: '#94a3b8',
    });
  }

  for (let i = 0; i < 7; i++) {
    features.push({
      id: nextId++,
      kind: 'plankton_bloom',
      x: rng.range(240, WORLD_WIDTH - 240),
      y: rng.range(1200, 2600),
      radius: rng.range(85, 120),
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: 0,
      active: true,
      bleached: false,
      color: '#22d3ee',
    });
  }

  for (let i = 0; i < 5; i++) {
    features.push({
      id: nextId++,
      kind: 'red_tide',
      x: rng.range(260, WORLD_WIDTH - 260),
      y: rng.range(950, 2100),
      radius: rng.range(92, 128),
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: 0,
      active: true,
      bleached: false,
      color: '#dc2626',
    });
  }

  // Abyssal Black Smokers, White Smokers, Brine Pools & Whale Fall Oasis
  for (let i = 0; i < 6; i++) {
    features.push({
      id: nextId++,
      kind: 'thermal_vent',
      x: rng.range(220, WORLD_WIDTH - 220),
      y: rng.range(2280, WORLD_HEIGHT - 120),
      radius: 58,
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: rng.range(0, 5),
      active: false,
      bleached: false,
      color: '#f97316',
    });
  }

  for (let i = 0; i < 4; i++) {
    features.push({
      id: nextId++,
      kind: 'white_smoker',
      x: rng.range(280, WORLD_WIDTH - 280),
      y: rng.range(2350, WORLD_HEIGHT - 160),
      radius: 52,
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: rng.range(0, 5),
      active: true,
      bleached: false,
      color: '#e2e8f0',
    });
  }

  for (let i = 0; i < 3; i++) {
    features.push({
      id: nextId++,
      kind: 'brine_pool',
      x: rng.range(360, WORLD_WIDTH - 360),
      y: rng.range(2760, WORLD_HEIGHT - 90),
      radius: 115,
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: 0,
      active: true,
      bleached: false,
      color: '#38bdf8',
    });
  }

  features.push({
    id: nextId++,
    kind: 'whale_fall',
    x: rng.range(800, WORLD_WIDTH - 800),
    y: rng.range(2550, 2900),
    radius: 130,
    hp: 999,
    maxHp: 999,
    angle: rng.range(-0.15, 0.15),
    timer: 0,
    active: true,
    bleached: false,
    color: '#cbd5e1',
  });

  // Rip-Current 3x Boost Tunnels
  for (let i = 0; i < 5; i++) {
    features.push({
      id: nextId++,
      kind: 'rip_current',
      x: rng.range(450, WORLD_WIDTH - 450),
      y: rng.range(260, 2400),
      radius: 110,
      hp: 999,
      maxHp: 999,
      angle: rng.range(-Math.PI, Math.PI),
      timer: rng.range(0, 6),
      active: true,
      bleached: false,
      color: '#38bdf8',
    });
  }

  // Bioluminescent Noctiluca Dinoflagellate Bays
  for (let i = 0; i < 3; i++) {
    features.push({
      id: nextId++,
      kind: 'noctiluca_bay',
      x: rng.range(380, WORLD_WIDTH - 380),
      y: rng.range(600, 1900),
      radius: rng.range(120, 155),
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: 0,
      active: true,
      bleached: false,
      color: '#22d3ee',
    });
  }

  // Micro-Cave Shortcuts (small Stage 1-2 slugs slip through cleanly!)
  for (let i = 0; i < 4; i++) {
    features.push({
      id: nextId++,
      kind: 'micro_cave',
      x: rng.range(420, WORLD_WIDTH - 420),
      y: rng.range(520, 2000),
      radius: 62,
      hp: 999,
      maxHp: 999,
      angle: rng.range(0, Math.PI),
      timer: 0,
      active: true,
      bleached: false,
      color: '#64748b',
    });
  }

  // Acidic CO2 Seep Vents (50% armor melt zone)
  for (let i = 0; i < 3; i++) {
    features.push({
      id: nextId++,
      kind: 'acid_vent',
      x: rng.range(340, WORLD_WIDTH - 340),
      y: rng.range(1100, 2550),
      radius: 82,
      hp: 999,
      maxHp: 999,
      angle: 0,
      timer: 0,
      active: true,
      bleached: false,
      color: '#a3e635',
    });
  }

  // Sunbeams
  const sunCount = doubleSunbeams ? 14 : 8;
  const sunbeams: Sunbeam[] = [];
  for (let i = 0; i < sunCount; i++) {
    const x = ((i + 0.5) / sunCount) * WORLD_WIDTH + rng.range(-120, 120);
    sunbeams.push({
      id: i + 1,
      x: Math.max(150, Math.min(WORLD_WIDTH - 150, x)),
      topY: 0,
      bottomY: rng.range(900, 1550),
      width: rng.range(120, 175),
      angle: rng.range(-0.18, 0.18),
      phase: rng.range(0, Math.PI * 2),
    });
  }

  // Directional Currents
  const currents: OceanCurrent[] = [
    { x: 200, y: 380, width: 700, height: 150, vx: 115, vy: 12, cold: false },
    { x: 1800, y: 920, width: 780, height: 170, vx: -135, vy: 20, cold: false },
    { x: 750, y: 1720, width: 850, height: 180, vx: 145, vy: -15, cold: true },
    { x: 1950, y: 2450, width: 900, height: 190, vx: -155, vy: 10, cold: true },
  ];

  // Parallax Silhouettes
  const parallaxProps: ParallaxProp[] = [
    { kind: 'whale', x: 600, y: 1550, scale: 1.4, speed: 18, depthFactor: 0.35 },
    { kind: 'whale', x: 2400, y: 2150, scale: 1.8, speed: -14, depthFactor: 0.3 },
    { kind: 'galleon', x: 1500, y: 1900, scale: 1.2, speed: 0, depthFactor: 0.45 },
    { kind: 'magnapinna', x: 1200, y: 2650, scale: 1.3, speed: 9, depthFactor: 0.32 },
    { kind: 'kelp_silhouette', x: 420, y: 650, scale: 1.1, speed: 0, depthFactor: 0.5 },
    { kind: 'kelp_silhouette', x: 2680, y: 780, scale: 1.3, speed: 0, depthFactor: 0.5 },
  ];

  return { features, sunbeams, currents, parallaxProps };
}
