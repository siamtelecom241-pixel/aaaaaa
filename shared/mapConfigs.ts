export type SharedMapId = 'valhalla_azure' | 'open_stunt' | 'extreme_drift';
export type SharedWeatherMode = 'sunny' | 'snow' | 'night';

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
  kind: 'tire' | 'pole' | 'cone' | 'pillar';
}

export interface BoxCollider {
  x: number;
  z: number;
  halfW: number;
  halfL: number;
  yaw: number;
  height: number; // Side walls block below height; vehicles above can drive on top!
  kind: 'platform' | 'wall';
}

export interface RampVolume {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  yaw: number; // direction car travels UP the ramp (+Z in local space)
  style?: 'hazard' | 'orange' | 'cyan' | 'gold' | 'crimson' | 'magenta';
}

export interface PlatformVolume {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  yaw: number;
  accentColor: number;
}

export interface CheckpointNode {
  x: number;
  z: number;
  radius: number;
}

export interface SpawnPoint {
  x: number;
  z: number;
  yaw: number;
}

export interface TargetSpec {
  x: number;
  z: number;
  maxHp: number;
}

export interface TireStackDef {
  x: number;
  z: number;
  height: number;
}

export interface PoleIslandDef {
  x: number;
  z: number;
  bannerColor: number;
}

export interface SkyArchDef {
  x: number;
  z: number;
  yaw: number;
  span: number;
  height: number;
  primaryColor: number;
  neonColor: number;
}

export interface PavilionDef {
  x: number;
  z: number;
  yaw: number;
  width: number;
  depth: number;
  height: number;
  bodyColor: number;
  accentColor: number;
}

export interface MapConfig {
  id: SharedMapId;
  name: string;
  halfExtent: number;
  defaultSpawn: SpawnPoint;
  spawnPoints: SpawnPoint[];
  tireStacks: TireStackDef[];
  poleIslands: PoleIslandDef[];
  coneCoords: Array<[number, number]>;
  skyArches: SkyArchDef[];
  pavilions: PavilionDef[];
  ramps: RampVolume[];
  platforms: PlatformVolume[];
  colliders: CircleCollider[];
  boxColliders: BoxCollider[];
  timeTrialCheckpoints: CheckpointNode[];
  obstacleGates: CheckpointNode[];
  targetLocations: TargetSpec[];
}

export const VALID_MAP_IDS: readonly SharedMapId[] = [
  'valhalla_azure',
  'open_stunt',
  'extreme_drift',
];

export const VALID_WEATHER_MODES: readonly SharedWeatherMode[] = [
  'sunny',
  'snow',
  'night',
];

export function sanitizeMapId(raw: unknown): SharedMapId {
  const s = String(raw ?? '');
  return (VALID_MAP_IDS as readonly string[]).includes(s)
    ? (s as SharedMapId)
    : 'valhalla_azure';
}

export function sanitizeWeatherMode(raw: unknown): SharedWeatherMode {
  const s = String(raw ?? '');
  return (VALID_WEATHER_MODES as readonly string[]).includes(s)
    ? (s as SharedWeatherMode)
    : 'sunny';
}

function buildTireClusters(
  clusters: Array<{ cx: number; cz: number; offsets: Array<[number, number, number]> }>
): { stacks: TireStackDef[]; colliders: CircleCollider[] } {
  const stacks: TireStackDef[] = [];
  const colliders: CircleCollider[] = [];
  for (const cl of clusters) {
    for (const [ox, oz, h] of cl.offsets) {
      const x = cl.cx + ox;
      const z = cl.cz + oz;
      stacks.push({ x, z, height: h });
      colliders.push({ x, z, radius: 1.05, kind: 'tire' });
    }
  }
  return { stacks, colliders };
}

// ============================================================================
// MAP 1: VALHALLA AZURE (Refined classic screenshot-inspired motorsport arena)
// ============================================================================
function createValhallaAzureConfig(): MapConfig {
  const halfExtent = 115;
  const clusterDefs: Array<{ cx: number; cz: number; offsets: Array<[number, number, number]> }> = [
    // Signature diamond 4-stack cluster near spawn
    { cx: 14, cz: -10, offsets: [[-1.4, -0.8, 3], [1.4, -0.6, 3], [0.0, 1.5, 4], [-0.2, -2.8, 3]] },
    // Left-side staggered chicane cluster
    { cx: -22, cz: -16, offsets: [[0, 0, 4], [2.1, 0.9, 3], [-2.0, -0.9, 3], [4.1, 1.8, 3]] },
    // Sweeping drift chicane clusters
    { cx: -38, cz: -28, offsets: [[0, 0, 4], [2.2, 0, 3], [-2.2, 0, 3]] },
    { cx: 42, cz: 34, offsets: [[0, 0, 4], [0, 2.2, 3], [0, -2.2, 3]] },
    { cx: -46, cz: 48, offsets: [[0, 0, 4], [2.0, 1.6, 3], [-2.0, -1.6, 3]] },
    { cx: 38, cz: -42, offsets: [[-3, 0, 3], [-1, 1.2, 4], [1, 1.2, 4], [3, 0, 3]] },
    { cx: 0, cz: 56, offsets: [[-5, 0, 3], [-2.5, 0.8, 4], [0, 1.1, 4], [2.5, 0.8, 4], [5, 0, 3]] },
    { cx: 66, cz: -4, offsets: [[0, -4, 3], [1.2, -1.5, 4], [1.2, 1.5, 4], [0, 4, 3]] },
    { cx: -72, cz: 12, offsets: [[0, -3.5, 3], [-1.2, -1, 4], [-1.2, 1.5, 4], [0, 4, 3]] },
  ];

  const slalomCoords: Array<[number, number]> = [
    [-16, 32],
    [16, 42],
    [28, -22],
    [-58, -58],
    [58, 62],
    [-68, 72],
    [76, -64],
  ];
  for (const [sx, sz] of slalomCoords) {
    clusterDefs.push({ cx: sx, cz: sz, offsets: [[-1.1, 0, 3], [1.1, 0.4, 3]] });
  }

  const { stacks, colliders } = buildTireClusters(clusterDefs);

  const poleIslands: PoleIslandDef[] = [
    { x: -18, z: -36, bannerColor: 0xeab308 },
    { x: 32, z: -32, bannerColor: 0xeab308 },
    { x: -40, z: 22, bannerColor: 0xeab308 },
    { x: 38, z: 62, bannerColor: 0xeab308 },
    { x: -68, z: -22, bannerColor: 0xeab308 },
    { x: 68, z: 28, bannerColor: 0xeab308 },
    { x: 0, z: -72, bannerColor: 0xeab308 },
    { x: 0, z: 82, bannerColor: 0xeab308 },
  ];
  for (const p of poleIslands) {
    colliders.push({ x: p.x, z: p.z, radius: 3.45, kind: 'pole' });
  }

  const coneCoords: Array<[number, number]> = [
    [-25, -17.5],
    [-19, -14.5],
    [11, -12],
    [16.5, -12],
    [-12, 16],
    [-4, 18],
    [4, 20],
    [12, 22],
    [20, 24],
    [28, 26],
    [-55, 36],
    [-48, 36],
    [48, -42],
    [55, -42],
    [-28, -56],
    [-20, -56],
    [-12, -56],
  ];
  for (const [cx, cz] of coneCoords) {
    colliders.push({ x: cx, z: cz, radius: 0.45, kind: 'cone' });
  }

  const ramps: RampVolume[] = [
    { x: -10, z: -48, width: 6.2, length: 9.0, height: 2.1, yaw: 0, style: 'hazard' },
    { x: 54, z: 0, width: 6.2, length: 9.0, height: 2.1, yaw: Math.PI / 2, style: 'hazard' },
    { x: -56, z: -2, width: 6.2, length: 9.0, height: 2.1, yaw: -Math.PI / 2, style: 'hazard' },
    { x: 14, z: 72, width: 6.2, length: 9.0, height: 2.1, yaw: Math.PI, style: 'hazard' },
  ];

  return {
    id: 'valhalla_azure',
    name: 'Valhalla Azure',
    halfExtent,
    defaultSpawn: { x: 0, z: 0, yaw: 0.28 },
    spawnPoints: [
      { x: -34, z: 4, yaw: Math.PI / 2 },
      { x: 34, z: 4, yaw: -Math.PI / 2 },
      { x: 0, z: -26, yaw: 0 },
      { x: -4, z: 34, yaw: Math.PI },
      { x: -42, z: -52, yaw: 0.7 },
      { x: 44, z: 14, yaw: -1.8 },
      { x: -24, z: 62, yaw: 2.8 },
      { x: 22, z: -60, yaw: -0.35 },
    ],
    tireStacks: stacks,
    poleIslands,
    coneCoords,
    skyArches: [],
    pavilions: [],
    ramps,
    platforms: [],
    colliders,
    boxColliders: [],
    timeTrialCheckpoints: [
      { x: 0, z: 32, radius: 5.5 },
      { x: 42, z: 54, radius: 5.5 },
      { x: 74, z: 12, radius: 5.5 },
      { x: 56, z: -56, radius: 5.5 },
      { x: 0, z: -86, radius: 5.5 },
      { x: -52, z: -64, radius: 5.5 },
      { x: -82, z: -12, radius: 5.5 },
      { x: -64, z: 52, radius: 5.5 },
      { x: -24, z: 78, radius: 5.5 },
      { x: 0, z: 4, radius: 6.0 },
    ],
    obstacleGates: [
      { x: -6, z: 18, radius: 4.8 },
      { x: 18, z: 26, radius: 4.8 },
      { x: 40, z: 16, radius: 4.8 },
      { x: 34, z: -18, radius: 4.8 },
      { x: 10, z: -36, radius: 4.8 },
      { x: -26, z: -32, radius: 4.8 },
      { x: -46, z: -8, radius: 4.8 },
      { x: -32, z: 28, radius: 4.8 },
      { x: -14, z: 52, radius: 4.8 },
      { x: 18, z: 58, radius: 4.8 },
    ],
    targetLocations: [
      { x: 0, z: 22, maxHp: 100 },
      { x: 22, z: 16, maxHp: 100 },
      { x: -24, z: 20, maxHp: 100 },
      { x: 36, z: -12, maxHp: 120 },
      { x: -38, z: -8, maxHp: 120 },
      { x: 18, z: -36, maxHp: 120 },
      { x: -22, z: -44, maxHp: 120 },
      { x: 58, z: 28, maxHp: 150 },
      { x: -58, z: 34, maxHp: 150 },
      { x: 54, z: -46, maxHp: 150 },
      { x: -52, z: -48, maxHp: 150 },
      { x: 0, z: 68, maxHp: 160 },
      { x: 78, z: 0, maxHp: 160 },
      { x: -78, z: 0, maxHp: 160 },
    ],
  };
}

// ============================================================================
// MAP 2: OPEN STUNT & JUMP ARENA (310m x 310m ultra-clean wide open stunt park)
// ============================================================================
function createOpenStuntConfig(): MapConfig {
  const halfExtent = 155;
  const colliders: CircleCollider[] = [];

  // Only outer-ring light poles well clear of central stunt & drift runways
  const poleIslands: PoleIslandDef[] = [
    { x: -112, z: -112, bannerColor: 0x06b6d4 },
    { x: 112, z: -112, bannerColor: 0xf97316 },
    { x: -112, z: 112, bannerColor: 0xfacc15 },
    { x: 112, z: 112, bannerColor: 0x06b6d4 },
    { x: 0, z: -124, bannerColor: 0xf97316 },
    { x: 0, z: 124, bannerColor: 0xf97316 },
    { x: -124, z: 0, bannerColor: 0x06b6d4 },
    { x: 124, z: 0, bannerColor: 0x06b6d4 },
  ];
  for (const p of poleIslands) {
    colliders.push({ x: p.x, z: p.z, radius: 3.45, kind: 'pole' });
  }

  // Minimal clean approach marker cones flanking the 4 mega launch ramps (never blocking center)
  const coneCoords: Array<[number, number]> = [
    [-9.5, -52], [9.5, -52],
    [-9.5, 52], [9.5, 52],
    [52, -9.5], [52, 9.5],
    [-52, -9.5], [-52, 9.5],
    [-82, -74], [-76, -80],
    [82, 74], [76, 80],
  ];
  for (const [cx, cz] of coneCoords) {
    colliders.push({ x: cx, z: cz, radius: 0.45, kind: 'cone' });
  }

  // 4 huge colorful wide grounded stunt launch ramps + 2 outer high-air jump ramps
  const ramps: RampVolume[] = [
    { x: 0, z: -40, width: 12.0, length: 15.0, height: 3.3, yaw: Math.PI, style: 'orange' },
    { x: 0, z: 40, width: 12.0, length: 15.0, height: 3.3, yaw: 0, style: 'cyan' },
    { x: 40, z: 0, width: 12.0, length: 15.0, height: 3.3, yaw: Math.PI / 2, style: 'gold' },
    { x: -40, z: 0, width: 12.0, length: 15.0, height: 3.3, yaw: -Math.PI / 2, style: 'crimson' },
    { x: -82, z: -82, width: 11.0, length: 14.0, height: 3.0, yaw: Math.PI * 0.25, style: 'cyan' },
    { x: 82, z: 82, width: 11.0, length: 14.0, height: 3.0, yaw: -Math.PI * 0.75, style: 'orange' },
  ];

  // Minimal outer-corner tire clusters for subtle slalom framing without cluttering center
  const { stacks, colliders: tireColliders } = buildTireClusters([
    { cx: -88, cz: 78, offsets: [[-2.5, 0, 3], [2.5, 0, 3]] },
    { cx: 88, cz: -78, offsets: [[-2.5, 0, 3], [2.5, 0, 3]] },
  ]);
  colliders.push(...tireColliders);

  return {
    id: 'open_stunt',
    name: 'Open Stunt & Jump Arena',
    halfExtent,
    defaultSpawn: { x: 0, z: -12, yaw: 0 },
    spawnPoints: [
      { x: -18, z: -18, yaw: Math.PI * 0.25 },
      { x: 18, z: 18, yaw: -Math.PI * 0.75 },
      { x: -18, z: 18, yaw: Math.PI * 0.75 },
      { x: 18, z: -18, yaw: -Math.PI * 0.25 },
      { x: 0, z: -85, yaw: 0 },
      { x: 0, z: 85, yaw: Math.PI },
      { x: -85, z: 0, yaw: Math.PI / 2 },
      { x: 85, z: 0, yaw: -Math.PI / 2 },
    ],
    tireStacks: stacks,
    poleIslands,
    coneCoords,
    skyArches: [
      { x: 0, z: -96, yaw: 0, span: 36, height: 12.5, primaryColor: 0xf97316, neonColor: 0x38bdf8 },
      { x: 0, z: 96, yaw: 0, span: 36, height: 12.5, primaryColor: 0x0284c7, neonColor: 0xfacc15 },
    ],
    pavilions: [],
    ramps,
    platforms: [],
    colliders,
    boxColliders: [],
    timeTrialCheckpoints: [
      { x: 0, z: 22, radius: 6.5 },
      { x: 0, z: 75, radius: 6.5 },
      { x: 75, z: 65, radius: 6.5 },
      { x: 92, z: 0, radius: 6.5 },
      { x: 75, z: -72, radius: 6.5 },
      { x: 0, z: -82, radius: 6.5 },
      { x: -72, z: -72, radius: 6.5 },
      { x: -92, z: 0, radius: 6.5 },
      { x: -72, z: 72, radius: 6.5 },
      { x: 0, z: 0, radius: 7.0 },
    ],
    obstacleGates: [
      { x: 0, z: 54, radius: 6.2 },
      { x: 58, z: 48, radius: 6.2 },
      { x: 64, z: 0, radius: 6.2 },
      { x: 54, z: -56, radius: 6.2 },
      { x: 0, z: -60, radius: 6.2 },
      { x: -58, z: -54, radius: 6.2 },
      { x: -64, z: 0, radius: 6.2 },
      { x: -54, z: 58, radius: 6.2 },
      { x: 24, z: 24, radius: 6.2 },
      { x: -24, z: -24, radius: 6.2 },
    ],
    targetLocations: [
      { x: 0, z: 16, maxHp: 100 },
      { x: 24, z: 28, maxHp: 100 },
      { x: -24, z: 28, maxHp: 100 },
      { x: 28, z: -24, maxHp: 120 },
      { x: -28, z: -24, maxHp: 120 },
      { x: 0, z: -72, maxHp: 120 },
      { x: 0, z: 72, maxHp: 120 },
      { x: 72, z: 0, maxHp: 140 },
      { x: -72, z: 0, maxHp: 140 },
      { x: 66, z: -66, maxHp: 150 },
      { x: -66, z: 66, maxHp: 150 },
      { x: 98, z: 42, maxHp: 160 },
      { x: -98, z: -42, maxHp: 160 },
      { x: 106, z: -24, maxHp: 160 },
    ],
  };
}

// ============================================================================
// MAP 3: EXTREME COLORFUL DRIFT & STUNT WORLD
// Multi-zone drift highway curves + 2 elevated stunt decks + approach ramps +
// colorful sky-arches & grandstands
// ============================================================================
function createExtremeDriftConfig(): MapConfig {
  const halfExtent = 145;
  const colliders: CircleCollider[] = [];
  const boxColliders: BoxCollider[] = [];

  // Two large elevated concrete & neon-accented stunt deck platforms
  // Connected flush on 3 sides by wide grounded approach ramps!
  const platforms: PlatformVolume[] = [
    {
      x: 0,
      z: -48,
      width: 22,
      length: 22,
      height: 3.2,
      yaw: 0,
      accentColor: 0x06b6d4,
    },
    {
      x: 0,
      z: 48,
      width: 24,
      length: 20,
      height: 3.8,
      yaw: 0,
      accentColor: 0xec4899,
    },
  ];

  for (const pl of platforms) {
    boxColliders.push({
      x: pl.x,
      z: pl.z,
      halfW: pl.width * 0.5,
      halfL: pl.length * 0.5,
      yaw: pl.yaw,
      height: pl.height,
      kind: 'platform',
    });
  }

  // Wide grounded ramps flush with Platform 1 (z=-48, h=3.2) & Platform 2 (z=48, h=3.8)
  // Plus 4 sweeping outer circuit mega stunt launch ramps
  const ramps: RampVolume[] = [
    // Platform 1 approaches (West, East, South -> North launch off z=-59!)
    { x: -18, z: -48, width: 10.0, length: 14.0, height: 3.2, yaw: Math.PI / 2, style: 'cyan' },
    { x: 18, z: -48, width: 10.0, length: 14.0, height: 3.2, yaw: -Math.PI / 2, style: 'cyan' },
    { x: 0, z: -30, width: 10.0, length: 14.0, height: 3.2, yaw: Math.PI, style: 'gold' },

    // Platform 2 approaches (West, East, North -> South launch off z=+58!)
    { x: -20, z: 48, width: 10.0, length: 16.0, height: 3.8, yaw: Math.PI / 2, style: 'magenta' },
    { x: 20, z: 48, width: 10.0, length: 16.0, height: 3.8, yaw: -Math.PI / 2, style: 'magenta' },
    { x: 0, z: 30, width: 10.0, length: 16.0, height: 3.8, yaw: 0, style: 'orange' },

    // Outer drift-circuit stunt jump ramps
    { x: -94, z: 0, width: 8.8, length: 12.0, height: 2.6, yaw: 0, style: 'orange' },
    { x: 94, z: 0, width: 8.8, length: 12.0, height: 2.6, yaw: Math.PI, style: 'crimson' },
    { x: -58, z: 0, width: 8.0, length: 11.0, height: 2.3, yaw: Math.PI, style: 'gold' },
    { x: 58, z: 0, width: 8.0, length: 11.0, height: 2.3, yaw: 0, style: 'cyan' },
  ];

  // Curated chicane & corner tire clusters framing the sweeping drift curves
  const { stacks, colliders: tireColliders } = buildTireClusters([
    { cx: -72, cz: -72, offsets: [[-2.4, 2.4, 4], [0, 0, 4], [2.4, -2.4, 4]] },
    { cx: 72, cz: -72, offsets: [[-2.4, -2.4, 4], [0, 0, 4], [2.4, 2.4, 4]] },
    { cx: -72, cz: 72, offsets: [[-2.4, -2.4, 4], [0, 0, 4], [2.4, 2.4, 4]] },
    { cx: 72, cz: 72, offsets: [[-2.4, 2.4, 4], [0, 0, 4], [2.4, -2.4, 4]] },
    { cx: -38, cz: -14, offsets: [[-1.3, 0, 3], [1.3, 0.8, 3]] },
    { cx: 38, cz: 14, offsets: [[-1.3, -0.8, 3], [1.3, 0, 3]] },
    { cx: -42, cz: 18, offsets: [[0, -1.3, 3], [0, 1.3, 3]] },
    { cx: 42, cz: -18, offsets: [[0, -1.3, 3], [0, 1.3, 3]] },
  ]);
  colliders.push(...tireColliders);

  // Colorful illuminated poles around circuit islands
  const poleIslands: PoleIslandDef[] = [
    { x: -64, z: -36, bannerColor: 0xec4899 },
    { x: 64, z: -36, bannerColor: 0x06b6d4 },
    { x: -64, z: 36, bannerColor: 0xfacc15 },
    { x: 64, z: 36, bannerColor: 0xec4899 },
    { x: -112, z: -96, bannerColor: 0x06b6d4 },
    { x: 112, z: -96, bannerColor: 0xf97316 },
    { x: -112, z: 96, bannerColor: 0xf97316 },
    { x: 112, z: 96, bannerColor: 0x06b6d4 },
  ];
  for (const p of poleIslands) {
    colliders.push({ x: p.x, z: p.z, radius: 3.45, kind: 'pole' });
  }

  const coneCoords: Array<[number, number]> = [
    [-28, -8], [-22, -8], [22, 8], [28, 8],
    [-82, -26], [-82, 26], [82, -26], [82, 26],
    [-28, -94], [28, -94], [-28, 94], [28, 94],
  ];
  for (const [cx, cz] of coneCoords) {
    colliders.push({ x: cx, z: cz, radius: 0.45, kind: 'cone' });
  }

  // Colorful sky-arches spanning drift straights (arch pillars sit cleanly off-centerline)
  const skyArches: SkyArchDef[] = [
    { x: 0, z: -96, yaw: 0, span: 32, height: 12.0, primaryColor: 0xec4899, neonColor: 0x22d3ee },
    { x: 0, z: 96, yaw: 0, span: 32, height: 12.0, primaryColor: 0x3b82f6, neonColor: 0xfacc15 },
    { x: -94, z: -48, yaw: Math.PI / 2, span: 28, height: 11.0, primaryColor: 0xf97316, neonColor: 0x38bdf8 },
    { x: 94, z: 48, yaw: Math.PI / 2, span: 28, height: 11.0, primaryColor: 0x22c55e, neonColor: 0xec4899 },
  ];
  for (const arch of skyArches) {
    const px = Math.cos(arch.yaw) * (arch.span * 0.5);
    const pz = -Math.sin(arch.yaw) * (arch.span * 0.5);
    colliders.push({ x: arch.x + px, z: arch.z + pz, radius: 1.5, kind: 'pillar' });
    colliders.push({ x: arch.x - px, z: arch.z - pz, radius: 1.5, kind: 'pillar' });
  }

  // Colorful modern grandstands & stunt park pavilions along outer perimeter apron
  const pavilions: PavilionDef[] = [
    { x: 0, z: -130, yaw: 0, width: 46, depth: 12, height: 9.5, bodyColor: 0x1e293b, accentColor: 0xec4899 },
    { x: 0, z: 130, yaw: Math.PI, width: 46, depth: 12, height: 9.5, bodyColor: 0x1e293b, accentColor: 0x06b6d4 },
    { x: -130, z: 0, yaw: Math.PI / 2, width: 46, depth: 12, height: 9.5, bodyColor: 0x1e293b, accentColor: 0xf97316 },
    { x: 130, z: 0, yaw: -Math.PI / 2, width: 46, depth: 12, height: 9.5, bodyColor: 0x1e293b, accentColor: 0x22c55e },
  ];
  for (const pv of pavilions) {
    boxColliders.push({
      x: pv.x,
      z: pv.z,
      halfW: pv.width * 0.5,
      halfL: pv.depth * 0.5,
      yaw: pv.yaw,
      height: pv.height,
      kind: 'wall',
    });
  }

  return {
    id: 'extreme_drift',
    name: 'Extreme Colorful Drift & Stunt World',
    halfExtent,
    defaultSpawn: { x: -16, z: 0, yaw: Math.PI / 2 },
    spawnPoints: [
      { x: -24, z: 0, yaw: Math.PI / 2 },
      { x: 24, z: 0, yaw: -Math.PI / 2 },
      { x: -94, z: -26, yaw: 0 },
      { x: 94, z: 26, yaw: Math.PI },
      { x: -42, z: -96, yaw: Math.PI / 2 },
      { x: 42, z: 96, yaw: -Math.PI / 2 },
      { x: -46, z: 86, yaw: 0.6 },
      { x: 46, z: -86, yaw: -2.5 },
    ],
    tireStacks: stacks,
    poleIslands,
    coneCoords,
    skyArches,
    pavilions,
    ramps,
    platforms,
    colliders,
    boxColliders,
    timeTrialCheckpoints: [
      { x: 44, z: 0, radius: 6.0 },
      { x: 94, z: -48, radius: 6.2 },
      { x: 48, z: -96, radius: 6.2 },
      { x: -48, z: -96, radius: 6.2 },
      { x: -94, z: -48, radius: 6.2 },
      { x: -94, z: 48, radius: 6.2 },
      { x: -48, z: 96, radius: 6.2 },
      { x: 48, z: 96, radius: 6.2 },
      { x: 94, z: 48, radius: 6.2 },
      { x: 0, z: 0, radius: 6.5 },
    ],
    obstacleGates: [
      { x: -32, z: -26, radius: 5.2 },
      { x: -34, z: 2, radius: 5.2 },
      { x: -32, z: 32, radius: 5.2 },
      { x: 0, z: 30, radius: 5.5 },
      { x: 32, z: 26, radius: 5.2 },
      { x: 34, z: -2, radius: 5.2 },
      { x: 32, z: -32, radius: 5.2 },
      { x: 0, z: -30, radius: 5.5 },
      { x: -58, z: -64, radius: 5.2 },
      { x: 58, z: 64, radius: 5.2 },
    ],
    targetLocations: [
      { x: 16, z: 0, maxHp: 100 },
      { x: -16, z: 12, maxHp: 100 },
      { x: 16, z: -12, maxHp: 100 },
      { x: -52, z: -28, maxHp: 120 },
      { x: 52, z: 28, maxHp: 120 },
      { x: -52, z: 36, maxHp: 120 },
      { x: 52, z: -36, maxHp: 120 },
      { x: -94, z: -66, maxHp: 150 },
      { x: 94, z: 66, maxHp: 150 },
      { x: 94, z: -66, maxHp: 150 },
      { x: -94, z: 66, maxHp: 150 },
      { x: 0, z: -108, maxHp: 160 },
      { x: 0, z: 108, maxHp: 160 },
      { x: -108, z: 0, maxHp: 160 },
    ],
  };
}

export const MAP_CONFIGS: Record<SharedMapId, MapConfig> = {
  valhalla_azure: createValhallaAzureConfig(),
  open_stunt: createOpenStuntConfig(),
  extreme_drift: createExtremeDriftConfig(),
};

export function getMapConfig(mapId: SharedMapId): MapConfig {
  return MAP_CONFIGS[mapId] ?? MAP_CONFIGS.valhalla_azure;
}

/**
 * Computes ground/ramp/platform surface height and forward incline pitch
 * at (x, z) for a vehicle with heading `yaw` and current elevation `currentY`.
 */
export function getSurfaceElevationAt(
  map: MapConfig,
  x: number,
  z: number,
  yaw: number,
  currentY = 0
): { height: number; slopePitch: number; onRamp: boolean; onPlatform: boolean } {
  let bestH = 0;
  let bestSlope = 0;
  let onRamp = false;
  let onPlatform = false;

  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);

  for (const r of map.ramps) {
    const dx = x - r.x;
    const dz = z - r.z;
    const cosY = Math.cos(-r.yaw);
    const sinY = Math.sin(-r.yaw);
    const lx = dx * cosY + dz * sinY;
    const lz = -dx * sinY + dz * cosY;

    const halfW = r.width * 0.5;
    const halfL = r.length * 0.5;
    if (Math.abs(lx) <= halfW && lz >= -halfL && lz <= halfL) {
      const t = (lz + halfL) / r.length;
      const h = t * r.height;
      if (h > bestH) {
        bestH = h;
        const rampDirX = Math.sin(r.yaw);
        const rampDirZ = Math.cos(r.yaw);
        const align = fwdX * rampDirX + fwdZ * rampDirZ;
        bestSlope = align * Math.atan2(r.height, r.length);
        onRamp = true;
      }
    }
  }

  for (const pl of map.platforms) {
    if (currentY < pl.height - 1.15 && !onRamp) continue;
    const dx = x - pl.x;
    const dz = z - pl.z;
    const cosY = Math.cos(-pl.yaw);
    const sinY = Math.sin(-pl.yaw);
    const lx = dx * cosY + dz * sinY;
    const lz = -dx * sinY + dz * cosY;

    if (Math.abs(lx) <= pl.width * 0.5 && Math.abs(lz) <= pl.length * 0.5) {
      if (pl.height >= bestH) {
        bestH = pl.height;
        bestSlope = 0;
        onPlatform = true;
        onRamp = false;
      }
    }
  }

  return { height: bestH, slopePitch: bestSlope, onRamp, onPlatform };
}

export function isPointInsideBox(
  x: number,
  z: number,
  bx: number,
  bz: number,
  halfW: number,
  halfL: number,
  yaw: number,
  margin = 0
): boolean {
  const dx = x - bx;
  const dz = z - bz;
  const cosY = Math.cos(-yaw);
  const sinY = Math.sin(-yaw);
  const lx = dx * cosY + dz * sinY;
  const lz = -dx * sinY + dz * cosY;
  return Math.abs(lx) <= halfW + margin && Math.abs(lz) <= halfL + margin;
}

export function isSpawnPointClear(map: MapConfig, pt: SpawnPoint): boolean {
  const limit = map.halfExtent - 5;
  if (Math.abs(pt.x) > limit || Math.abs(pt.z) > limit) return false;

  for (const c of map.colliders) {
    if (Math.hypot(c.x - pt.x, c.z - pt.z) < c.radius + 2.8) return false;
  }
  for (const b of map.boxColliders) {
    if (isPointInsideBox(pt.x, pt.z, b.x, b.z, b.halfW, b.halfL, b.yaw, 2.8)) return false;
  }
  for (const r of map.ramps) {
    if (isPointInsideBox(pt.x, pt.z, r.x, r.z, r.width * 0.5, r.length * 0.5, r.yaw, 2.5)) {
      return false;
    }
  }
  return true;
}

export function pickSafeSpawnPoint(
  mapId: SharedMapId,
  occupiedPositions: Array<{ x: number; z: number }>,
  preferredIndex?: number
): SpawnPoint {
  const map = getMapConfig(mapId);
  const points = map.spawnPoints;

  if (
    preferredIndex !== undefined &&
    preferredIndex >= 0 &&
    preferredIndex < points.length
  ) {
    const pt = points[preferredIndex];
    const clearOfCars = occupiedPositions.every((o) => Math.hypot(o.x - pt.x, o.z - pt.z) > 8);
    if (clearOfCars && isSpawnPointClear(map, pt)) return pt;
  }

  let best = points[0];
  let bestMinDist = -1;

  for (const pt of points) {
    if (!isSpawnPointClear(map, pt)) continue;

    let minDist = 9999;
    for (const o of occupiedPositions) {
      const d = Math.hypot(o.x - pt.x, o.z - pt.z);
      if (d < minDist) minDist = d;
    }
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      best = pt;
    }
  }
  return best;
}

export function hasClearLineOfSight(
  mapId: SharedMapId,
  x1: number,
  z1: number,
  x2: number,
  z2: number
): boolean {
  const map = getMapConfig(mapId);
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1) return true;

  for (const c of map.colliders) {
    if (c.kind === 'cone') continue;
    const t = Math.max(0, Math.min(1, ((c.x - x1) * dx + (c.z - z1) * dz) / lenSq));
    const px = x1 + dx * t;
    const pz = z1 + dz * t;
    const distSq = (c.x - px) * (c.x - px) + (c.z - pz) * (c.z - pz);
    if (distSq < (c.radius + 0.5) * (c.radius + 0.5)) {
      return false;
    }
  }

  // Also check elevated platforms / walls along midpoint steps
  for (const b of map.boxColliders) {
    const samples = 5;
    for (let s = 1; s < samples; s++) {
      const t = s / samples;
      if (isPointInsideBox(x1 + dx * t, z1 + dz * t, b.x, b.z, b.halfW, b.halfL, b.yaw, 0.35)) {
        return false;
      }
    }
  }

  return true;
}
