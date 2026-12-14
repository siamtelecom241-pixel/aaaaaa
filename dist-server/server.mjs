// server.ts
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { WebSocketServer } from "ws";

// server/matchmaker.ts
import crypto from "node:crypto";

// shared/mapConfigs.ts
var VALID_MAP_IDS = [
  "valhalla_azure",
  "open_stunt",
  "extreme_drift"
];
var VALID_WEATHER_MODES = [
  "sunny",
  "snow",
  "night"
];
function sanitizeMapId(raw) {
  const s = String(raw ?? "");
  return VALID_MAP_IDS.includes(s) ? s : "valhalla_azure";
}
function sanitizeWeatherMode(raw) {
  const s = String(raw ?? "");
  return VALID_WEATHER_MODES.includes(s) ? s : "sunny";
}
function buildTireClusters(clusters) {
  const stacks = [];
  const colliders = [];
  for (const cl of clusters) {
    for (const [ox, oz, h] of cl.offsets) {
      const x = cl.cx + ox;
      const z = cl.cz + oz;
      stacks.push({ x, z, height: h });
      colliders.push({ x, z, radius: 1.05, kind: "tire" });
    }
  }
  return { stacks, colliders };
}
function createValhallaAzureConfig() {
  const halfExtent = 115;
  const clusterDefs = [
    // Signature diamond 4-stack cluster near spawn
    { cx: 14, cz: -10, offsets: [[-1.4, -0.8, 3], [1.4, -0.6, 3], [0, 1.5, 4], [-0.2, -2.8, 3]] },
    // Left-side staggered chicane cluster
    { cx: -22, cz: -16, offsets: [[0, 0, 4], [2.1, 0.9, 3], [-2, -0.9, 3], [4.1, 1.8, 3]] },
    // Sweeping drift chicane clusters
    { cx: -38, cz: -28, offsets: [[0, 0, 4], [2.2, 0, 3], [-2.2, 0, 3]] },
    { cx: 42, cz: 34, offsets: [[0, 0, 4], [0, 2.2, 3], [0, -2.2, 3]] },
    { cx: -46, cz: 48, offsets: [[0, 0, 4], [2, 1.6, 3], [-2, -1.6, 3]] },
    { cx: 38, cz: -42, offsets: [[-3, 0, 3], [-1, 1.2, 4], [1, 1.2, 4], [3, 0, 3]] },
    { cx: 0, cz: 56, offsets: [[-5, 0, 3], [-2.5, 0.8, 4], [0, 1.1, 4], [2.5, 0.8, 4], [5, 0, 3]] },
    { cx: 66, cz: -4, offsets: [[0, -4, 3], [1.2, -1.5, 4], [1.2, 1.5, 4], [0, 4, 3]] },
    { cx: -72, cz: 12, offsets: [[0, -3.5, 3], [-1.2, -1, 4], [-1.2, 1.5, 4], [0, 4, 3]] }
  ];
  const slalomCoords = [
    [-16, 32],
    [16, 42],
    [28, -22],
    [-58, -58],
    [58, 62],
    [-68, 72],
    [76, -64]
  ];
  for (const [sx, sz] of slalomCoords) {
    clusterDefs.push({ cx: sx, cz: sz, offsets: [[-1.1, 0, 3], [1.1, 0.4, 3]] });
  }
  const { stacks, colliders } = buildTireClusters(clusterDefs);
  const poleIslands = [
    { x: -18, z: -36, bannerColor: 15381256 },
    { x: 32, z: -32, bannerColor: 15381256 },
    { x: -40, z: 22, bannerColor: 15381256 },
    { x: 38, z: 62, bannerColor: 15381256 },
    { x: -68, z: -22, bannerColor: 15381256 },
    { x: 68, z: 28, bannerColor: 15381256 },
    { x: 0, z: -72, bannerColor: 15381256 },
    { x: 0, z: 82, bannerColor: 15381256 }
  ];
  for (const p of poleIslands) {
    colliders.push({ x: p.x, z: p.z, radius: 3.45, kind: "pole" });
  }
  const coneCoords = [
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
    [-12, -56]
  ];
  for (const [cx, cz] of coneCoords) {
    colliders.push({ x: cx, z: cz, radius: 0.45, kind: "cone" });
  }
  const ramps = [
    { x: -10, z: -48, width: 6.2, length: 9, height: 2.1, yaw: 0, style: "hazard" },
    { x: 54, z: 0, width: 6.2, length: 9, height: 2.1, yaw: Math.PI / 2, style: "hazard" },
    { x: -56, z: -2, width: 6.2, length: 9, height: 2.1, yaw: -Math.PI / 2, style: "hazard" },
    { x: 14, z: 72, width: 6.2, length: 9, height: 2.1, yaw: Math.PI, style: "hazard" }
  ];
  return {
    id: "valhalla_azure",
    name: "Valhalla Azure",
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
      { x: 22, z: -60, yaw: -0.35 }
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
      { x: 0, z: 4, radius: 6 }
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
      { x: 18, z: 58, radius: 4.8 }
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
      { x: -78, z: 0, maxHp: 160 }
    ]
  };
}
function createOpenStuntConfig() {
  const halfExtent = 155;
  const colliders = [];
  const poleIslands = [
    { x: -112, z: -112, bannerColor: 440020 },
    { x: 112, z: -112, bannerColor: 16347926 },
    { x: -112, z: 112, bannerColor: 16436245 },
    { x: 112, z: 112, bannerColor: 440020 },
    { x: 0, z: -124, bannerColor: 16347926 },
    { x: 0, z: 124, bannerColor: 16347926 },
    { x: -124, z: 0, bannerColor: 440020 },
    { x: 124, z: 0, bannerColor: 440020 }
  ];
  for (const p of poleIslands) {
    colliders.push({ x: p.x, z: p.z, radius: 3.45, kind: "pole" });
  }
  const coneCoords = [
    [-9.5, -52],
    [9.5, -52],
    [-9.5, 52],
    [9.5, 52],
    [52, -9.5],
    [52, 9.5],
    [-52, -9.5],
    [-52, 9.5],
    [-82, -74],
    [-76, -80],
    [82, 74],
    [76, 80]
  ];
  for (const [cx, cz] of coneCoords) {
    colliders.push({ x: cx, z: cz, radius: 0.45, kind: "cone" });
  }
  const ramps = [
    { x: 0, z: -40, width: 12, length: 15, height: 3.3, yaw: Math.PI, style: "orange" },
    { x: 0, z: 40, width: 12, length: 15, height: 3.3, yaw: 0, style: "cyan" },
    { x: 40, z: 0, width: 12, length: 15, height: 3.3, yaw: Math.PI / 2, style: "gold" },
    { x: -40, z: 0, width: 12, length: 15, height: 3.3, yaw: -Math.PI / 2, style: "crimson" },
    { x: -82, z: -82, width: 11, length: 14, height: 3, yaw: Math.PI * 0.25, style: "cyan" },
    { x: 82, z: 82, width: 11, length: 14, height: 3, yaw: -Math.PI * 0.75, style: "orange" }
  ];
  const { stacks, colliders: tireColliders } = buildTireClusters([
    { cx: -88, cz: 78, offsets: [[-2.5, 0, 3], [2.5, 0, 3]] },
    { cx: 88, cz: -78, offsets: [[-2.5, 0, 3], [2.5, 0, 3]] }
  ]);
  colliders.push(...tireColliders);
  return {
    id: "open_stunt",
    name: "Open Stunt & Jump Arena",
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
      { x: 85, z: 0, yaw: -Math.PI / 2 }
    ],
    tireStacks: stacks,
    poleIslands,
    coneCoords,
    skyArches: [
      { x: 0, z: -96, yaw: 0, span: 36, height: 12.5, primaryColor: 16347926, neonColor: 3718648 },
      { x: 0, z: 96, yaw: 0, span: 36, height: 12.5, primaryColor: 165063, neonColor: 16436245 }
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
      { x: 0, z: 0, radius: 7 }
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
      { x: -24, z: -24, radius: 6.2 }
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
      { x: 106, z: -24, maxHp: 160 }
    ]
  };
}
function createExtremeDriftConfig() {
  const halfExtent = 145;
  const colliders = [];
  const boxColliders = [];
  const platforms = [
    {
      x: 0,
      z: -48,
      width: 22,
      length: 22,
      height: 3.2,
      yaw: 0,
      accentColor: 440020
    },
    {
      x: 0,
      z: 48,
      width: 24,
      length: 20,
      height: 3.8,
      yaw: 0,
      accentColor: 15485081
    }
  ];
  for (const pl of platforms) {
    boxColliders.push({
      x: pl.x,
      z: pl.z,
      halfW: pl.width * 0.5,
      halfL: pl.length * 0.5,
      yaw: pl.yaw,
      height: pl.height,
      kind: "platform"
    });
  }
  const ramps = [
    // Platform 1 approaches (West, East, South -> North launch off z=-59!)
    { x: -18, z: -48, width: 10, length: 14, height: 3.2, yaw: Math.PI / 2, style: "cyan" },
    { x: 18, z: -48, width: 10, length: 14, height: 3.2, yaw: -Math.PI / 2, style: "cyan" },
    { x: 0, z: -30, width: 10, length: 14, height: 3.2, yaw: Math.PI, style: "gold" },
    // Platform 2 approaches (West, East, North -> South launch off z=+58!)
    { x: -20, z: 48, width: 10, length: 16, height: 3.8, yaw: Math.PI / 2, style: "magenta" },
    { x: 20, z: 48, width: 10, length: 16, height: 3.8, yaw: -Math.PI / 2, style: "magenta" },
    { x: 0, z: 30, width: 10, length: 16, height: 3.8, yaw: 0, style: "orange" },
    // Outer drift-circuit stunt jump ramps
    { x: -94, z: 0, width: 8.8, length: 12, height: 2.6, yaw: 0, style: "orange" },
    { x: 94, z: 0, width: 8.8, length: 12, height: 2.6, yaw: Math.PI, style: "crimson" },
    { x: -58, z: 0, width: 8, length: 11, height: 2.3, yaw: Math.PI, style: "gold" },
    { x: 58, z: 0, width: 8, length: 11, height: 2.3, yaw: 0, style: "cyan" }
  ];
  const { stacks, colliders: tireColliders } = buildTireClusters([
    { cx: -72, cz: -72, offsets: [[-2.4, 2.4, 4], [0, 0, 4], [2.4, -2.4, 4]] },
    { cx: 72, cz: -72, offsets: [[-2.4, -2.4, 4], [0, 0, 4], [2.4, 2.4, 4]] },
    { cx: -72, cz: 72, offsets: [[-2.4, -2.4, 4], [0, 0, 4], [2.4, 2.4, 4]] },
    { cx: 72, cz: 72, offsets: [[-2.4, 2.4, 4], [0, 0, 4], [2.4, -2.4, 4]] },
    { cx: -38, cz: -14, offsets: [[-1.3, 0, 3], [1.3, 0.8, 3]] },
    { cx: 38, cz: 14, offsets: [[-1.3, -0.8, 3], [1.3, 0, 3]] },
    { cx: -42, cz: 18, offsets: [[0, -1.3, 3], [0, 1.3, 3]] },
    { cx: 42, cz: -18, offsets: [[0, -1.3, 3], [0, 1.3, 3]] }
  ]);
  colliders.push(...tireColliders);
  const poleIslands = [
    { x: -64, z: -36, bannerColor: 15485081 },
    { x: 64, z: -36, bannerColor: 440020 },
    { x: -64, z: 36, bannerColor: 16436245 },
    { x: 64, z: 36, bannerColor: 15485081 },
    { x: -112, z: -96, bannerColor: 440020 },
    { x: 112, z: -96, bannerColor: 16347926 },
    { x: -112, z: 96, bannerColor: 16347926 },
    { x: 112, z: 96, bannerColor: 440020 }
  ];
  for (const p of poleIslands) {
    colliders.push({ x: p.x, z: p.z, radius: 3.45, kind: "pole" });
  }
  const coneCoords = [
    [-28, -8],
    [-22, -8],
    [22, 8],
    [28, 8],
    [-82, -26],
    [-82, 26],
    [82, -26],
    [82, 26],
    [-28, -94],
    [28, -94],
    [-28, 94],
    [28, 94]
  ];
  for (const [cx, cz] of coneCoords) {
    colliders.push({ x: cx, z: cz, radius: 0.45, kind: "cone" });
  }
  const skyArches = [
    { x: 0, z: -96, yaw: 0, span: 32, height: 12, primaryColor: 15485081, neonColor: 2282478 },
    { x: 0, z: 96, yaw: 0, span: 32, height: 12, primaryColor: 3900150, neonColor: 16436245 },
    { x: -94, z: -48, yaw: Math.PI / 2, span: 28, height: 11, primaryColor: 16347926, neonColor: 3718648 },
    { x: 94, z: 48, yaw: Math.PI / 2, span: 28, height: 11, primaryColor: 2278750, neonColor: 15485081 }
  ];
  for (const arch of skyArches) {
    const px = Math.cos(arch.yaw) * (arch.span * 0.5);
    const pz = -Math.sin(arch.yaw) * (arch.span * 0.5);
    colliders.push({ x: arch.x + px, z: arch.z + pz, radius: 1.5, kind: "pillar" });
    colliders.push({ x: arch.x - px, z: arch.z - pz, radius: 1.5, kind: "pillar" });
  }
  const pavilions = [
    { x: 0, z: -130, yaw: 0, width: 46, depth: 12, height: 9.5, bodyColor: 1976635, accentColor: 15485081 },
    { x: 0, z: 130, yaw: Math.PI, width: 46, depth: 12, height: 9.5, bodyColor: 1976635, accentColor: 440020 },
    { x: -130, z: 0, yaw: Math.PI / 2, width: 46, depth: 12, height: 9.5, bodyColor: 1976635, accentColor: 16347926 },
    { x: 130, z: 0, yaw: -Math.PI / 2, width: 46, depth: 12, height: 9.5, bodyColor: 1976635, accentColor: 2278750 }
  ];
  for (const pv of pavilions) {
    boxColliders.push({
      x: pv.x,
      z: pv.z,
      halfW: pv.width * 0.5,
      halfL: pv.depth * 0.5,
      yaw: pv.yaw,
      height: pv.height,
      kind: "wall"
    });
  }
  return {
    id: "extreme_drift",
    name: "Extreme Colorful Drift & Stunt World",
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
      { x: 46, z: -86, yaw: -2.5 }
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
      { x: 44, z: 0, radius: 6 },
      { x: 94, z: -48, radius: 6.2 },
      { x: 48, z: -96, radius: 6.2 },
      { x: -48, z: -96, radius: 6.2 },
      { x: -94, z: -48, radius: 6.2 },
      { x: -94, z: 48, radius: 6.2 },
      { x: -48, z: 96, radius: 6.2 },
      { x: 48, z: 96, radius: 6.2 },
      { x: 94, z: 48, radius: 6.2 },
      { x: 0, z: 0, radius: 6.5 }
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
      { x: 58, z: 64, radius: 5.2 }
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
      { x: -108, z: 0, maxHp: 160 }
    ]
  };
}
var MAP_CONFIGS = {
  valhalla_azure: createValhallaAzureConfig(),
  open_stunt: createOpenStuntConfig(),
  extreme_drift: createExtremeDriftConfig()
};
function getMapConfig(mapId) {
  return MAP_CONFIGS[mapId] ?? MAP_CONFIGS.valhalla_azure;
}
function getSurfaceElevationAt(map, x, z, yaw, currentY = 0) {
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
function isPointInsideBox(x, z, bx, bz, halfW, halfL, yaw, margin = 0) {
  const dx = x - bx;
  const dz = z - bz;
  const cosY = Math.cos(-yaw);
  const sinY = Math.sin(-yaw);
  const lx = dx * cosY + dz * sinY;
  const lz = -dx * sinY + dz * cosY;
  return Math.abs(lx) <= halfW + margin && Math.abs(lz) <= halfL + margin;
}
function isSpawnPointClear(map, pt) {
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
function pickSafeSpawnPoint(mapId, occupiedPositions, preferredIndex) {
  const map = getMapConfig(mapId);
  const points = map.spawnPoints;
  if (preferredIndex !== void 0 && preferredIndex >= 0 && preferredIndex < points.length) {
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
function hasClearLineOfSight(mapId, x1, z1, x2, z2) {
  const map = getMapConfig(mapId);
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1) return true;
  for (const c of map.colliders) {
    if (c.kind === "cone") continue;
    const t = Math.max(0, Math.min(1, ((c.x - x1) * dx + (c.z - z1) * dz) / lenSq));
    const px = x1 + dx * t;
    const pz = z1 + dz * t;
    const distSq = (c.x - px) * (c.x - px) + (c.z - pz) * (c.z - pz);
    if (distSq < (c.radius + 0.5) * (c.radius + 0.5)) {
      return false;
    }
  }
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

// server/arenaData.ts
var SERVER_CAR_SPECS = {
  apex_gt: {
    id: "apex_gt",
    name: "APEX GT-R",
    topSpeed: 56,
    acceleration: 28,
    driftControl: 0.92,
    nitroPower: 1.48,
    weapon: {
      fireInterval: 0.13,
      projectileSpeed: 125,
      energyCost: 4.5,
      rechargeRate: 18,
      boltColor: 16436245,
      muzzleCount: 2
    }
  },
  crimson_288: {
    id: "crimson_288",
    name: "ROSSO 288 GT",
    topSpeed: 60,
    acceleration: 30,
    driftControl: 0.9,
    nitroPower: 1.52,
    weapon: {
      fireInterval: 0.19,
      projectileSpeed: 132,
      energyCost: 7,
      rechargeRate: 17,
      boltColor: 16739125,
      muzzleCount: 2
    }
  },
  azure_vanquish: {
    id: "azure_vanquish",
    name: "VALHALLA AZURE",
    topSpeed: 63,
    acceleration: 32,
    driftControl: 0.94,
    nitroPower: 1.56,
    weapon: {
      fireInterval: 0.11,
      projectileSpeed: 144,
      energyCost: 4.8,
      rechargeRate: 21,
      boltColor: 3718648,
      muzzleCount: 2
    }
  },
  verdant_v12: {
    id: "verdant_v12",
    name: "VANTAGE LIME GT",
    topSpeed: 66,
    acceleration: 34,
    driftControl: 0.93,
    nitroPower: 1.6,
    weapon: {
      fireInterval: 0.16,
      projectileSpeed: 160,
      energyCost: 6.5,
      rechargeRate: 19,
      boltColor: 4906624,
      muzzleCount: 2
    }
  },
  owl_sp600: {
    id: "owl_sp600",
    name: "HYPERION SP-600",
    topSpeed: 70,
    acceleration: 37,
    driftControl: 0.95,
    nitroPower: 1.68,
    weapon: {
      fireInterval: 0.14,
      projectileSpeed: 165,
      energyCost: 7.5,
      rechargeRate: 23,
      boltColor: 16347926,
      muzzleCount: 4
    }
  }
};
var DEFAULT_VALHALLA_MAP = getMapConfig("valhalla_azure");
var ARENA_HALF_EXTENT = DEFAULT_VALHALLA_MAP.halfExtent;
var ARENA_SPAWN_POINTS = DEFAULT_VALHALLA_MAP.spawnPoints;
var SERVER_COLLIDERS = DEFAULT_VALHALLA_MAP.colliders;

// server/botAI.ts
var BOT_ROSTER = [
  {
    carId: "crimson_288",
    carColor: "#dc2626",
    stripeColor: "#f8fafc",
    difficulty: "Aggressive"
  },
  {
    carId: "azure_vanquish",
    carColor: "#0284c7",
    stripeColor: "none",
    difficulty: "Tactical"
  },
  {
    carId: "verdant_v12",
    carColor: "#65a30d",
    stripeColor: "#141416",
    difficulty: "Interceptor"
  },
  {
    carId: "owl_sp600",
    carColor: "#f1f5f9",
    stripeColor: "#1e3a8a",
    difficulty: "Tactical"
  },
  {
    carId: "apex_gt",
    carColor: "#f97316",
    stripeColor: "#141416",
    difficulty: "Aggressive"
  }
];
var GAMER_NICKNAMES = [
  "ShadowRider",
  "NitroKing",
  "DriftMaster",
  "TurboWolf",
  "SpeedHunter",
  "ApexViper",
  "CrimsonFox",
  "PhantomDrift",
  "BlazeRunner",
  "NeonVortex",
  "VelocityX",
  "StormBreaker",
  "ViperStrike",
  "MidnightAce",
  "FrostByte",
  "IronClaw",
  "SonicFury",
  "GhostRacer",
  "RogueTorque",
  "HyperNova",
  "RazorEdge",
  "CobaltHawk",
  "TitanBoost",
  "PulseStriker",
  "WildfireGT",
  "TurboFang",
  "AeroGhost",
  "SkidLegend",
  "NightStalker",
  "Overdrive99"
];
var FALLBACK_PREFIXES = ["Swift", "Dark", "Cyber", "Crimson", "Nitro", "Hyper", "Stealth", "Volt"];
var FALLBACK_SUFFIXES = ["Drifter", "Falcon", "Knight", "Racer", "Striker", "Pilot", "Wolf", "Viper"];
function pickUniqueBotNames(count, excludedNames) {
  const usedLower = /* @__PURE__ */ new Set();
  for (const name of excludedNames) {
    usedLower.add(name.trim().toLowerCase());
  }
  const pool = [...GAMER_NICKNAMES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = [];
  for (const candidate of pool) {
    if (chosen.length >= count) break;
    const key = candidate.toLowerCase();
    if (!usedLower.has(key)) {
      usedLower.add(key);
      chosen.push(candidate);
    }
  }
  let guard = 0;
  while (chosen.length < count && guard < 100) {
    guard++;
    const p = FALLBACK_PREFIXES[Math.floor(Math.random() * FALLBACK_PREFIXES.length)];
    const s = FALLBACK_SUFFIXES[Math.floor(Math.random() * FALLBACK_SUFFIXES.length)];
    const num = Math.floor(10 + Math.random() * 89);
    const candidate = `${p}${s}${num}`;
    const key = candidate.toLowerCase();
    if (!usedLower.has(key)) {
      usedLower.add(key);
      chosen.push(candidate);
    }
  }
  return chosen;
}
function createBotBrain(difficulty) {
  return {
    difficulty,
    aimSkill: difficulty === "Interceptor" ? 0.91 : difficulty === "Tactical" ? 0.84 : 0.79,
    preferredRange: difficulty === "Aggressive" ? 18 : difficulty === "Tactical" ? 28 : 24,
    roamAngle: Math.random() * Math.PI * 2,
    roamTimer: 2 + Math.random() * 3,
    stuckTimer: 0,
    reverseTimer: 0,
    reverseDir: Math.random() > 0.5 ? 1 : -1,
    evadeTimer: 0,
    evadeDir: Math.random() > 0.5 ? 1 : -1,
    nitro: 100,
    burstTimer: 0.9,
    burstPauseTimer: 0
  };
}
function normalizeAngle(a) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}
function probeObstacleDistance(map, x, z, rayYaw, maxDist) {
  const dx = Math.sin(rayYaw);
  const dz = Math.cos(rayYaw);
  let closest = maxDist;
  const bound = map.halfExtent - 4;
  if (Math.abs(dx) > 0.01) {
    const tWallX = ((dx > 0 ? bound : -bound) - x) / dx;
    if (tWallX > 0 && tWallX < closest) closest = tWallX;
  }
  if (Math.abs(dz) > 0.01) {
    const tWallZ = ((dz > 0 ? bound : -bound) - z) / dz;
    if (tWallZ > 0 && tWallZ < closest) closest = tWallZ;
  }
  for (const c of map.colliders) {
    if (c.kind === "cone") continue;
    const ox = c.x - x;
    const oz = c.z - z;
    const proj = ox * dx + oz * dz;
    if (proj < 0 || proj > closest) continue;
    const perpSq = ox * ox + oz * oz - proj * proj;
    const hitR = c.radius + 2.1;
    if (perpSq < hitR * hitR) {
      const hitDist = Math.max(0, proj - Math.sqrt(hitR * hitR - perpSq));
      if (hitDist < closest) closest = hitDist;
    }
  }
  for (const b of map.boxColliders) {
    for (let d = 3; d <= closest; d += 3) {
      if (isPointInsideBox(x + dx * d, z + dz * d, b.x, b.z, b.halfW, b.halfL, b.yaw, 2)) {
        closest = Math.min(closest, d);
        break;
      }
    }
  }
  return closest;
}
function thinkBotAI(map, bot, brain, allParticipants, incomingDangerPos, dt) {
  const speed = Math.hypot(bot.vx, bot.vz);
  brain.roamTimer -= dt;
  if (brain.roamTimer <= 0) {
    brain.roamTimer = 2.4 + Math.random() * 2.8;
    brain.roamAngle += (Math.random() - 0.5) * 1.9;
  }
  if (incomingDangerPos && brain.evadeTimer <= 0) {
    brain.evadeTimer = 1.1 + Math.random() * 0.6;
    brain.evadeDir = Math.random() > 0.5 ? 1 : -1;
  }
  if (brain.evadeTimer > 0) brain.evadeTimer -= dt;
  let target = null;
  let bestScore = Infinity;
  for (const other of allParticipants) {
    if (other.id === bot.id || !other.alive || other.eliminated) continue;
    const d = Math.hypot(other.x - bot.x, other.z - bot.z);
    const shieldPenalty = other.shieldTimer > 0 ? 45 : 0;
    const hpBonus = (200 - other.hp) * 0.14;
    const losBonus = hasClearLineOfSight(map.id, bot.x, bot.z, other.x, other.z) ? -12 : 14;
    const score = d + shieldPenalty - hpBonus + losBonus;
    if (score < bestScore) {
      bestScore = score;
      target = other;
    }
  }
  if (speed < 2.2 && brain.reverseTimer <= 0) {
    brain.stuckTimer += dt;
    if (brain.stuckTimer > 1.15) {
      brain.stuckTimer = 0;
      brain.reverseTimer = 0.9;
      brain.reverseDir = Math.random() > 0.5 ? 1 : -1;
    }
  } else {
    brain.stuckTimer = Math.max(0, brain.stuckTimer - dt * 1.5);
  }
  if (brain.reverseTimer > 0) {
    brain.reverseTimer -= dt;
    return {
      throttle: false,
      brake: true,
      steerLeft: brain.reverseDir > 0,
      steerRight: brain.reverseDir < 0,
      drift: false,
      boost: false,
      fire: false,
      aimDirX: Math.sin(bot.yaw),
      aimDirZ: Math.cos(bot.yaw)
    };
  }
  let goalX = Math.sin(brain.roamAngle) * 48;
  let goalZ = Math.cos(brain.roamAngle) * 48;
  let targetDist = 999;
  let leadX = bot.x + Math.sin(bot.yaw) * 20;
  let leadZ = bot.z + Math.cos(bot.yaw) * 20;
  if (target) {
    targetDist = Math.hypot(target.x - bot.x, target.z - bot.z);
    const spec = SERVER_CAR_SPECS[bot.carId];
    const leadT = Math.min(0.65, targetDist / spec.weapon.projectileSpeed) * brain.aimSkill;
    leadX = target.x + target.vx * leadT;
    leadZ = target.z + target.vz * leadT;
    if (brain.evadeTimer > 0) {
      const toTx = (target.x - bot.x) / Math.max(1, targetDist);
      const toTz = (target.z - bot.z) / Math.max(1, targetDist);
      const perpX = -toTz * brain.evadeDir;
      const perpZ = toTx * brain.evadeDir;
      goalX = bot.x + (toTx * 0.4 + perpX * 0.9) * 32;
      goalZ = bot.z + (toTz * 0.4 + perpZ * 0.9) * 32;
    } else if (brain.difficulty === "Tactical" && targetDist < brain.preferredRange) {
      const toTx = (target.x - bot.x) / Math.max(1, targetDist);
      const toTz = (target.z - bot.z) / Math.max(1, targetDist);
      const orbitDir = brain.roamAngle > Math.PI ? 1 : -1;
      goalX = target.x - toTz * 24 * orbitDir;
      goalZ = target.z + toTx * 24 * orbitDir;
    } else {
      goalX = leadX;
      goalZ = leadZ;
    }
  }
  const safeLimit = map.halfExtent - 14;
  goalX = Math.max(-safeLimit, Math.min(safeLimit, goalX));
  goalZ = Math.max(-safeLimit, Math.min(safeLimit, goalZ));
  const desiredYaw = Math.atan2(goalX - bot.x, goalZ - bot.z);
  let yawDiff = normalizeAngle(desiredYaw - bot.yaw);
  const rayFront = probeObstacleDistance(map, bot.x, bot.z, bot.yaw, 18);
  const rayLeft = probeObstacleDistance(map, bot.x, bot.z, bot.yaw + 0.48, 16);
  const rayRight = probeObstacleDistance(map, bot.x, bot.z, bot.yaw - 0.48, 16);
  if (rayFront < 14 || rayLeft < 9 || rayRight < 9) {
    const turnBias = rayLeft > rayRight ? 1.15 : -1.15;
    yawDiff = turnBias;
  }
  const steerLeft = yawDiff > 0.08;
  const steerRight = yawDiff < -0.08;
  const sharpTurn = Math.abs(yawDiff) > 0.72;
  const brake = rayFront < 6.5 && speed > 14;
  const throttle = !brake;
  const drift = (sharpTurn && speed > 18 || brain.evadeTimer > 0 && speed > 16) && rayFront > 10;
  const boost = brain.nitro > 30 && !sharpTurn && rayFront > 18 && (target !== null && targetDist > 36 || brain.evadeTimer > 0.4);
  const aimYaw = Math.atan2(leadX - bot.x, leadZ - bot.z);
  const aimErr = (1 - brain.aimSkill) * 0.14 * Math.sin(brain.roamAngle * 3.1);
  const finalAimYaw = aimYaw + aimErr;
  const aimDirX = Math.sin(finalAimYaw);
  const aimDirZ = Math.cos(finalAimYaw);
  const aimAngleDiff = Math.abs(normalizeAngle(aimYaw - bot.yaw));
  let wantsFire = false;
  if (target && target.shieldTimer <= 0 && targetDist < 66 && aimAngleDiff < 0.42 && hasClearLineOfSight(map.id, bot.x, bot.z, target.x, target.z)) {
    if (brain.burstPauseTimer > 0) {
      brain.burstPauseTimer -= dt;
    } else {
      wantsFire = true;
      brain.burstTimer -= dt;
      if (brain.burstTimer <= 0) {
        brain.burstTimer = 0.7 + Math.random() * 0.9;
        brain.burstPauseTimer = 0.25 + Math.random() * 0.35;
      }
    }
  }
  return {
    throttle,
    brake,
    steerLeft,
    steerRight,
    drift,
    boost,
    fire: wantsFire,
    aimDirX,
    aimDirZ
  };
}
function stepBotPhysics(map, bot, brain, ctrl, dt) {
  const spec = SERVER_CAR_SPECS[bot.carId];
  const fwdX = Math.sin(bot.yaw);
  const fwdZ = Math.cos(bot.yaw);
  const leftX = Math.cos(bot.yaw);
  const leftZ = -Math.sin(bot.yaw);
  const forwardSpeed = bot.vx * fwdX + bot.vz * fwdZ;
  const lateralSpeed = bot.vx * leftX + bot.vz * leftZ;
  const totalSpeed = Math.hypot(bot.vx, bot.vz);
  const wantsBoost = ctrl.boost && brain.nitro > 2;
  bot.isBoosting = wantsBoost;
  if (wantsBoost) {
    brain.nitro = Math.max(0, brain.nitro - 25 * dt);
  } else {
    brain.nitro = Math.min(100, brain.nitro + (bot.isDrifting ? 16 : 9) * dt);
  }
  const rawSteer = (ctrl.steerLeft ? 1 : 0) - (ctrl.steerRight ? 1 : 0);
  const steerTarget = rawSteer * 0.56;
  bot.steer += (steerTarget - bot.steer) * (1 - Math.exp(-10 * dt));
  const boostMult = wantsBoost ? spec.nitroPower : 1;
  const maxFwd = spec.topSpeed * (wantsBoost ? 1.32 : 0.94);
  let accel = 0;
  if (ctrl.throttle) accel += spec.acceleration * boostMult * 0.92;
  if (ctrl.brake) accel -= forwardSpeed > 2 ? 40 : 18;
  let nextFwd = forwardSpeed + accel * dt;
  nextFwd *= Math.exp((!ctrl.throttle && !ctrl.brake ? -0.95 : -0.22) * dt);
  nextFwd = Math.max(-16, Math.min(maxFwd, nextFwd));
  const speedFactor = Math.min(1, totalSpeed / 12);
  const dirSign = forwardSpeed >= -0.8 ? 1 : -1;
  const driftTurn = ctrl.drift ? 1.3 : 1;
  bot.yaw += bot.steer * 2.5 * (0.35 + 0.65 * speedFactor) * driftTurn * dirSign * dt;
  const nFwdX = Math.sin(bot.yaw);
  const nFwdZ = Math.cos(bot.yaw);
  const nLeftX = Math.cos(bot.yaw);
  const nLeftZ = -Math.sin(bot.yaw);
  const activeGrip = ctrl.drift ? 1.7 : 7.2 * spec.driftControl;
  const nextLat = lateralSpeed * Math.exp(-activeGrip * dt);
  const bleed = ctrl.drift ? Math.exp(-0.38 * dt) : 1;
  bot.vx = nFwdX * nextFwd * bleed + nLeftX * nextLat;
  bot.vz = nFwdZ * nextFwd * bleed + nLeftZ * nextLat;
  bot.isDrifting = (ctrl.drift || Math.abs(nextLat) > 5) && totalSpeed > 8;
  bot.x += bot.vx * dt;
  bot.z += bot.vz * dt;
  const surf = getSurfaceElevationAt(map, bot.x, bot.z, bot.yaw, bot.y);
  bot.y = surf.height;
  bot.bodyPitch += ((ctrl.throttle ? -0.03 : ctrl.brake ? 0.04 : 0) - surf.slopePitch * 0.7 - bot.bodyPitch) * 0.2;
  bot.bodyRoll += (-lateralSpeed * 0.011 - bot.bodyRoll) * 0.2;
  const limit = map.halfExtent - 2.8;
  if (Math.abs(bot.x) > limit) {
    bot.x = Math.sign(bot.x) * limit;
    bot.vx *= -0.45;
  }
  if (Math.abs(bot.z) > limit) {
    bot.z = Math.sign(bot.z) * limit;
    bot.vz *= -0.45;
  }
  for (const b of map.boxColliders) {
    if (b.kind === "platform" && (bot.y >= b.height - 1.1 || surf.onRamp)) continue;
    const dx = bot.x - b.x;
    const dz = bot.z - b.z;
    const cosY = Math.cos(-b.yaw);
    const sinY = Math.sin(-b.yaw);
    const lx = dx * cosY + dz * sinY;
    const lz = -dx * sinY + dz * cosY;
    const clampedX = Math.max(-b.halfW, Math.min(b.halfW, lx));
    const clampedZ = Math.max(-b.halfL, Math.min(b.halfL, lz));
    const diffX = lx - clampedX;
    const diffZ = lz - clampedZ;
    const distSq = diffX * diffX + diffZ * diffZ;
    const r = 1.65;
    if (distSq < r * r && distSq > 1e-4) {
      const dist = Math.sqrt(distSq);
      const localNx = diffX / dist;
      const localNz = diffZ / dist;
      const cosFwd = Math.cos(b.yaw);
      const sinFwd = Math.sin(b.yaw);
      const nx = localNx * cosFwd + localNz * sinFwd;
      const nz = -localNx * sinFwd + localNz * cosFwd;
      bot.x += nx * (r - dist);
      bot.z += nz * (r - dist);
      const vn = bot.vx * nx + bot.vz * nz;
      if (vn < 0) {
        bot.vx -= 1.4 * vn * nx;
        bot.vz -= 1.4 * vn * nz;
      }
    }
  }
  for (const c of map.colliders) {
    if (bot.y > 2.2 && c.kind !== "pole" && c.kind !== "pillar") continue;
    const dx = bot.x - c.x;
    const dz = bot.z - c.z;
    const minDist = 1.65 + c.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist && distSq > 1e-4) {
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const nz = dz / dist;
      bot.x += nx * (minDist - dist);
      bot.z += nz * (minDist - dist);
      const vn = bot.vx * nx + bot.vz * nz;
      if (vn < 0) {
        bot.vx -= 1.4 * vn * nx;
        bot.vz -= 1.4 * vn * nz;
      }
    }
  }
}

// server/combatRoom.ts
var MAX_PLAYERS = 4;
var MAX_HP = 200;
var DAMAGE_PER_HIT = 10;
var MAX_LIVES = 4;
var MATCHMAKING_SECONDS = 10;
var RESPAWN_DELAY_SECONDS = 3;
var RESPAWN_SHIELD_SECONDS = 2.5;
var AUTO_FIRE_MIN_COOLDOWN = 0.2;
var MISSILE_MAX_AMMO = 3;
var MISSILE_COOLDOWN_SECONDS = 4.5;
var MISSILE_RELOAD_SECONDS = 7.5;
var MISSILE_DAMAGE = 40;
var MISSILE_SPEED = 74;
var MISSILE_TURN_RATE = 3.4;
var MISSILE_LOCK_RANGE = 95;
var MISSILE_MAX_AGE = 3;
var CombatRoom = class {
  constructor(roomId, mapId, weatherMode, onEmptyOrEnded) {
    this.phase = "searching";
    this.participants = [];
    this.projectiles = [];
    this.missiles = [];
    this.nextProjectileId = 1;
    this.nextMissileId = 1;
    this.countdownSec = MATCHMAKING_SECONDS;
    this.countdownAccum = 0;
    this.startingDelay = 0;
    this.matchElapsedSec = 0;
    this.tickInterval = null;
    this.lastTickMs = Date.now();
    this.roomId = roomId;
    this.mapId = mapId;
    this.weatherMode = weatherMode;
    this.mapConfig = getMapConfig(mapId);
    this.onEmptyOrEnded = onEmptyOrEnded;
    this.startLoop();
  }
  hasHumanSpace() {
    return this.phase === "searching" && this.participants.filter((p) => !p.isBot).length < MAX_PLAYERS;
  }
  getRealPlayerCount() {
    return this.participants.filter((p) => !p.isBot && p.connected).length;
  }
  addHumanPlayer(req) {
    if (!this.hasHumanSpace()) return null;
    const existing = this.participants.find((p) => p.sessionToken === req.sessionToken);
    if (existing) {
      existing.socket = req.socket;
      existing.connected = true;
      existing.disconnectGraceTimer = 0;
      this.broadcastLobby();
      return existing;
    }
    const slotIdx = this.participants.length;
    const spawns = this.mapConfig.spawnPoints;
    const spawn = spawns[slotIdx % spawns.length];
    const validCar = SERVER_CAR_SPECS[req.carId] ? req.carId : "apex_gt";
    const participant = {
      id: req.id,
      sessionToken: req.sessionToken,
      socket: req.socket,
      connected: true,
      disconnectGraceTimer: 0,
      name: req.name,
      carId: validCar,
      carColor: req.carColor || "#f5b800",
      stripeColor: req.stripeColor || "none",
      isBot: false,
      x: spawn.x,
      y: 0,
      z: spawn.z,
      yaw: spawn.yaw,
      vx: 0,
      vz: 0,
      steer: 0,
      stuntPitch: 0,
      stuntRoll: 0,
      bodyPitch: 0,
      bodyRoll: 0,
      isDrifting: false,
      isBoosting: false,
      hp: MAX_HP,
      maxHp: MAX_HP,
      livesRemaining: MAX_LIVES,
      knockouts: 0,
      eliminations: 0,
      damageDealt: 0,
      alive: true,
      eliminated: false,
      respawnTimer: 0,
      shieldTimer: 2,
      weaponEnergy: 100,
      weaponCooldown: 0,
      missileAmmo: MISSILE_MAX_AMMO,
      missileCooldown: 0,
      missileReloadTimer: 0,
      barrelIndex: 0,
      lastStateTime: Date.now(),
      underFirePos: null,
      underFireTimer: 0
    };
    this.participants.push(participant);
    this.broadcastLobby();
    if (this.participants.length >= MAX_PLAYERS) {
      this.beginStartingSequence();
    }
    return participant;
  }
  reconnectHuman(sessionToken, socket) {
    const p = this.participants.find((x) => x.sessionToken === sessionToken && !x.isBot);
    if (!p || this.phase === "ended") return null;
    p.socket = socket;
    p.connected = true;
    p.disconnectGraceTimer = 0;
    if (this.phase === "searching" || this.phase === "starting") {
      this.broadcastLobby();
    } else if (this.phase === "active") {
      this.sendTo(p, {
        type: "match:start",
        roomId: this.roomId,
        mapId: this.mapId,
        weatherMode: this.weatherMode,
        localPlayerId: p.id,
        participants: this.serializeLobbyParticipants(),
        spawn: { x: p.x, y: p.y, z: p.z, yaw: p.yaw }
      });
    }
    return p;
  }
  handleDisconnect(participantId, immediateLeave = false) {
    const idx = this.participants.findIndex((p2) => p2.id === participantId);
    if (idx === -1) return;
    const p = this.participants[idx];
    p.socket = null;
    p.connected = false;
    if (this.phase === "searching" || this.phase === "starting") {
      this.participants.splice(idx, 1);
      if (this.participants.filter((x) => !x.isBot).length === 0) {
        this.destroy();
        return;
      }
      if (this.phase === "starting") {
        this.phase = "searching";
      }
      this.broadcastLobby();
      return;
    }
    if (this.phase === "active") {
      if (immediateLeave) {
        this.abandonParticipant(p);
      } else {
        p.disconnectGraceTimer = 8;
      }
    }
  }
  abandonParticipant(p) {
    if (!p.eliminated) {
      p.alive = false;
      p.eliminated = true;
      p.hp = 0;
      p.livesRemaining = 0;
      this.broadcast({
        type: "combat:knockout",
        event: {
          victimId: p.id,
          victimName: p.name,
          attackerId: null,
          attackerName: null,
          livesRemaining: 0,
          permanentlyEliminated: true,
          respawnSec: 0,
          x: p.x,
          y: p.y,
          z: p.z
        }
      });
    }
    if (this.getRealPlayerCount() === 0) {
      this.destroy();
      return;
    }
    this.checkWinner();
  }
  beginStartingSequence() {
    if (this.phase !== "searching") return;
    const missingSlots = Math.max(0, MAX_PLAYERS - this.participants.length);
    const botNames = pickUniqueBotNames(
      missingSlots,
      this.participants.map((p) => p.name)
    );
    const templates = [...BOT_ROSTER];
    for (let i = templates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [templates[i], templates[j]] = [templates[j], templates[i]];
    }
    let botNum = 0;
    while (this.participants.length < MAX_PLAYERS) {
      const template = templates[botNum % templates.length];
      const uniqueName = botNames[botNum] ?? `Racer${botNum + 1}`;
      botNum++;
      const spawns = this.mapConfig.spawnPoints;
      const spawn = spawns[this.participants.length % spawns.length];
      this.participants.push({
        id: `bot_${this.roomId}_${botNum}`,
        sessionToken: `bot_${botNum}`,
        socket: null,
        connected: true,
        disconnectGraceTimer: 0,
        name: uniqueName,
        carId: template.carId,
        carColor: template.carColor,
        stripeColor: template.stripeColor,
        isBot: true,
        botDifficulty: template.difficulty,
        botBrain: createBotBrain(template.difficulty),
        x: spawn.x,
        y: 0,
        z: spawn.z,
        yaw: spawn.yaw,
        vx: 0,
        vz: 0,
        steer: 0,
        stuntPitch: 0,
        stuntRoll: 0,
        bodyPitch: 0,
        bodyRoll: 0,
        isDrifting: false,
        isBoosting: false,
        hp: MAX_HP,
        maxHp: MAX_HP,
        livesRemaining: MAX_LIVES,
        knockouts: 0,
        eliminations: 0,
        damageDealt: 0,
        alive: true,
        eliminated: false,
        respawnTimer: 0,
        shieldTimer: 2,
        weaponEnergy: 100,
        weaponCooldown: 0,
        missileAmmo: MISSILE_MAX_AMMO,
        missileCooldown: 0,
        missileReloadTimer: 0,
        barrelIndex: 0,
        lastStateTime: Date.now(),
        underFirePos: null,
        underFireTimer: 0
      });
    }
    this.phase = "starting";
    this.startingDelay = 1.25;
    this.broadcastLobby();
  }
  startMatchNow() {
    this.phase = "active";
    this.matchElapsedSec = 0;
    const spawns = this.mapConfig.spawnPoints;
    this.participants.forEach((p, idx) => {
      const sp = spawns[idx % spawns.length];
      p.x = sp.x;
      p.y = 0;
      p.z = sp.z;
      p.yaw = sp.yaw;
      p.vx = 0;
      p.vz = 0;
      p.hp = MAX_HP;
      p.livesRemaining = MAX_LIVES;
      p.knockouts = 0;
      p.eliminations = 0;
      p.damageDealt = 0;
      p.alive = true;
      p.eliminated = false;
      p.shieldTimer = 2;
      p.weaponEnergy = 100;
      p.weaponCooldown = 0;
      p.missileAmmo = MISSILE_MAX_AMMO;
      p.missileCooldown = 0;
      p.missileReloadTimer = 0;
    });
    const lobbyList = this.serializeLobbyParticipants();
    for (const p of this.participants) {
      if (!p.isBot && p.socket) {
        this.sendTo(p, {
          type: "match:start",
          roomId: this.roomId,
          mapId: this.mapId,
          weatherMode: this.weatherMode,
          localPlayerId: p.id,
          participants: lobbyList,
          spawn: { x: p.x, y: p.y, z: p.z, yaw: p.yaw }
        });
      }
    }
  }
  handleClientState(participantId, payload) {
    if (this.phase !== "active") return;
    const p = this.participants.find((x) => x.id === participantId && !x.isBot);
    if (!p || !p.alive || p.eliminated) return;
    const now = Date.now();
    const dtSec = Math.max(0.016, Math.min(0.25, (now - p.lastStateTime) / 1e3));
    p.lastStateTime = now;
    const nx = Number(payload.x);
    const ny = Number(payload.y);
    const nz = Number(payload.z);
    const nyaw = Number(payload.yaw);
    const nvx = Number(payload.vx);
    const nvz = Number(payload.vz);
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz) || !Number.isFinite(nyaw) || !Number.isFinite(nvx) || !Number.isFinite(nvz)) {
      return;
    }
    const spec = SERVER_CAR_SPECS[p.carId];
    const maxAllowedSpeed = spec.topSpeed * 1.55;
    const stepDist = Math.hypot(nx - p.x, nz - p.z);
    const maxStep = maxAllowedSpeed * dtSec + 8;
    if (stepDist > maxStep) {
      return;
    }
    const limit = this.mapConfig.halfExtent - 2;
    p.x = Math.max(-limit, Math.min(limit, nx));
    p.y = Math.max(0, Math.min(28, ny));
    p.z = Math.max(-limit, Math.min(limit, nz));
    p.yaw = nyaw;
    p.vx = Math.max(-maxAllowedSpeed, Math.min(maxAllowedSpeed, nvx));
    p.vz = Math.max(-maxAllowedSpeed, Math.min(maxAllowedSpeed, nvz));
    p.steer = Number.isFinite(Number(payload.steer)) ? Math.max(-1, Math.min(1, Number(payload.steer))) : 0;
    p.stuntPitch = Number.isFinite(Number(payload.stuntPitch)) ? Number(payload.stuntPitch) : 0;
    p.stuntRoll = Number.isFinite(Number(payload.stuntRoll)) ? Number(payload.stuntRoll) : 0;
    p.bodyPitch = Number.isFinite(Number(payload.bodyPitch)) ? Number(payload.bodyPitch) : 0;
    p.bodyRoll = Number.isFinite(Number(payload.bodyRoll)) ? Number(payload.bodyRoll) : 0;
    p.isDrifting = Boolean(payload.isDrifting);
    p.isBoosting = Boolean(payload.isBoosting);
  }
  handleClientFire(participantId, payload) {
    if (this.phase !== "active") return;
    const p = this.participants.find((x) => x.id === participantId && !x.isBot);
    if (!p || !p.alive || p.eliminated) return;
    const dx = Number(payload.dirX);
    const dy = Number(payload.dirY);
    const dz = Number(payload.dirZ);
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dz)) return;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.01) return;
    this.tryFireWeapon(p, dx / len, Math.max(-0.2, Math.min(0.25, dy / len)), dz / len);
  }
  handleClientMissile(participantId) {
    if (this.phase !== "active") return;
    const p = this.participants.find((x) => x.id === participantId && !x.isBot);
    if (!p || !p.alive || p.eliminated) return;
    if (p.missileCooldown > 0.02 || p.missileAmmo <= 0) return;
    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);
    let bestTarget = null;
    let bestScore = Infinity;
    for (const other of this.participants) {
      if (other.id === p.id || !other.alive || other.eliminated) continue;
      const dx = other.x - p.x;
      const dz = other.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > MISSILE_LOCK_RANGE || dist < 1.5) continue;
      const dot = dx / dist * fwdX + dz / dist * fwdZ;
      const shieldPenalty = other.shieldTimer > 0 ? 120 : 0;
      const alignBonus = dot > 0.25 ? (1 - dot) * 28 : 48;
      const score = dist + alignBonus + shieldPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestTarget = other;
      }
    }
    if (!bestTarget) return;
    p.missileAmmo = Math.max(0, p.missileAmmo - 1);
    p.missileCooldown = MISSILE_COOLDOWN_SECONDS;
    const launchX = p.x + fwdX * 2.1;
    const launchY = Math.max(0.75, p.y + 0.85);
    const launchZ = p.z + fwdZ * 2.1;
    const tx = bestTarget.x - launchX;
    const tz = bestTarget.z - launchZ;
    const tLen = Math.max(0.01, Math.hypot(tx, tz));
    const dirX = tx / tLen;
    const dirZ = tz / tLen;
    this.missiles.push({
      id: this.nextMissileId++,
      ownerId: p.id,
      targetId: bestTarget.id,
      x: launchX,
      y: launchY,
      z: launchZ,
      vx: dirX * MISSILE_SPEED,
      vy: 0,
      vz: dirZ * MISSILE_SPEED,
      age: 0,
      maxAge: MISSILE_MAX_AGE
    });
    this.broadcast({
      type: "combat:missile_launch",
      event: {
        ownerId: p.id,
        targetId: bestTarget.id,
        x: Number(launchX.toFixed(2)),
        y: Number(launchY.toFixed(2)),
        z: Number(launchZ.toFixed(2))
      }
    });
  }
  tryFireWeapon(p, dirX, dirY, dirZ) {
    const spec = SERVER_CAR_SPECS[p.carId];
    const w = spec.weapon;
    if (p.weaponCooldown > 0.02 || p.weaponEnergy < w.energyCost) return;
    p.weaponCooldown = Math.max(AUTO_FIRE_MIN_COOLDOWN, w.fireInterval);
    p.weaponEnergy = Math.max(0, p.weaponEnergy - w.energyCost);
    const lateralSign = p.barrelIndex % 2 === 0 ? -1 : 1;
    p.barrelIndex++;
    const lateralOffset = 0.62 * lateralSign;
    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);
    const rightX = -Math.cos(p.yaw);
    const rightZ = Math.sin(p.yaw);
    const muzzleX = p.x + fwdX * 1.9 + rightX * lateralOffset;
    const muzzleY = Math.max(0.55, p.y + 0.62);
    const muzzleZ = p.z + fwdZ * 1.9 + rightZ * lateralOffset;
    const carSpeedAlong = p.vx * dirX + p.vz * dirZ;
    const boltSpeed = w.projectileSpeed + Math.max(0, carSpeedAlong * 0.35);
    const projectileId = this.nextProjectileId++;
    this.projectiles.push({
      id: projectileId,
      ownerId: p.id,
      x: muzzleX,
      y: muzzleY,
      z: muzzleZ,
      vx: dirX * boltSpeed,
      vy: dirY * boltSpeed,
      vz: dirZ * boltSpeed,
      color: w.boltColor,
      age: 0,
      maxAge: 1.25
    });
    if (this.projectiles.length > 140) {
      this.projectiles.shift();
    }
    this.broadcast({
      type: "combat:fire",
      event: {
        shooterId: p.id,
        projectileId,
        x: Number(muzzleX.toFixed(2)),
        y: Number(muzzleY.toFixed(2)),
        z: Number(muzzleZ.toFixed(2)),
        dirX: Number(dirX.toFixed(3)),
        dirY: Number(dirY.toFixed(3)),
        dirZ: Number(dirZ.toFixed(3))
      }
    });
  }
  startLoop() {
    this.tickInterval = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.1, Math.max(0.01, (now - this.lastTickMs) / 1e3));
      this.lastTickMs = now;
      this.step(dt);
    }, 50);
  }
  step(dt) {
    if (this.phase === "ended") return;
    if (this.phase === "searching") {
      if (this.participants.length > 0) {
        this.countdownAccum += dt;
        if (this.countdownAccum >= 1) {
          this.countdownAccum -= 1;
          this.countdownSec = Math.max(0, this.countdownSec - 1);
          this.broadcastLobby();
          if (this.countdownSec <= 0) {
            this.beginStartingSequence();
          }
        }
      }
      return;
    }
    if (this.phase === "starting") {
      this.startingDelay -= dt;
      if (this.startingDelay <= 0) {
        this.startMatchNow();
      }
      return;
    }
    this.matchElapsedSec += dt;
    for (const p of this.participants) {
      if (!p.isBot && !p.connected && !p.eliminated) {
        p.disconnectGraceTimer -= dt;
        if (p.disconnectGraceTimer <= 0) {
          this.abandonParticipant(p);
          if (this.phase !== "active") return;
        }
      }
      if (p.eliminated) continue;
      if (!p.alive) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          this.respawnParticipant(p);
        }
        continue;
      }
      if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
      if (p.underFireTimer > 0) {
        p.underFireTimer = Math.max(0, p.underFireTimer - dt);
        if (p.underFireTimer === 0) p.underFirePos = null;
      }
      const spec = SERVER_CAR_SPECS[p.carId];
      if (p.weaponCooldown > 0) p.weaponCooldown = Math.max(0, p.weaponCooldown - dt);
      p.weaponEnergy = Math.min(100, p.weaponEnergy + spec.weapon.rechargeRate * dt);
      if (p.missileCooldown > 0) p.missileCooldown = Math.max(0, p.missileCooldown - dt);
      if (p.missileAmmo < MISSILE_MAX_AMMO) {
        p.missileReloadTimer += dt;
        if (p.missileReloadTimer >= MISSILE_RELOAD_SECONDS) {
          p.missileAmmo = Math.min(MISSILE_MAX_AMMO, p.missileAmmo + 1);
          p.missileReloadTimer = p.missileAmmo >= MISSILE_MAX_AMMO ? 0 : p.missileReloadTimer - MISSILE_RELOAD_SECONDS;
        }
      } else {
        p.missileReloadTimer = 0;
      }
      if (p.isBot && p.botBrain) {
        const ctrl = thinkBotAI(
          this.mapConfig,
          p,
          p.botBrain,
          this.participants,
          p.underFirePos,
          dt
        );
        stepBotPhysics(this.mapConfig, p, p.botBrain, ctrl, dt);
        if (ctrl.fire) {
          this.tryFireWeapon(p, ctrl.aimDirX, 5e-3, ctrl.aimDirZ);
        }
      }
    }
    this.stepProjectiles(dt);
    this.stepMissiles(dt);
    this.resolveVehicleBump();
    this.broadcast({
      type: "world:snapshot",
      snapshot: {
        roomId: this.roomId,
        serverTime: Date.now(),
        matchElapsedSec: Math.round(this.matchElapsedSec),
        activeCount: this.participants.filter((p) => !p.eliminated).length,
        participants: this.participants.map((p) => ({
          id: p.id,
          name: p.name,
          carId: p.carId,
          carColor: p.carColor,
          stripeColor: p.stripeColor,
          isBot: p.isBot,
          x: Number(p.x.toFixed(2)),
          y: Number(p.y.toFixed(2)),
          z: Number(p.z.toFixed(2)),
          yaw: Number(p.yaw.toFixed(3)),
          vx: Number(p.vx.toFixed(2)),
          vz: Number(p.vz.toFixed(2)),
          steer: Number(p.steer.toFixed(2)),
          stuntPitch: Number(p.stuntPitch.toFixed(3)),
          stuntRoll: Number(p.stuntRoll.toFixed(3)),
          bodyPitch: Number(p.bodyPitch.toFixed(3)),
          bodyRoll: Number(p.bodyRoll.toFixed(3)),
          isDrifting: p.isDrifting,
          isBoosting: p.isBoosting,
          hp: p.hp,
          maxHp: p.maxHp,
          livesRemaining: p.livesRemaining,
          eliminations: p.eliminations,
          alive: p.alive,
          eliminated: p.eliminated,
          respawnTimer: Number(Math.max(0, p.respawnTimer).toFixed(1)),
          shieldTimer: Number(Math.max(0, p.shieldTimer).toFixed(1)),
          weaponEnergy: Math.round(p.weaponEnergy),
          missileAmmo: p.missileAmmo,
          missileMaxAmmo: MISSILE_MAX_AMMO,
          missileCooldown: Number(Math.max(0, p.missileCooldown).toFixed(1)),
          missileReloadProgress: Number(
            (p.missileAmmo >= MISSILE_MAX_AMMO ? 1 : Math.min(1, p.missileReloadTimer / MISSILE_RELOAD_SECONDS)).toFixed(2)
          )
        })),
        projectiles: this.projectiles.map((b) => ({
          id: b.id,
          ownerId: b.ownerId,
          x: Number(b.x.toFixed(2)),
          y: Number(b.y.toFixed(2)),
          z: Number(b.z.toFixed(2)),
          vx: Number(b.vx.toFixed(1)),
          vy: Number(b.vy.toFixed(1)),
          vz: Number(b.vz.toFixed(1)),
          color: b.color
        })),
        missiles: this.missiles.map((m) => ({
          id: m.id,
          ownerId: m.ownerId,
          targetId: m.targetId,
          x: Number(m.x.toFixed(2)),
          y: Number(m.y.toFixed(2)),
          z: Number(m.z.toFixed(2)),
          vx: Number(m.vx.toFixed(1)),
          vy: Number(m.vy.toFixed(1)),
          vz: Number(m.vz.toFixed(1))
        }))
      }
    });
  }
  stepProjectiles(dt) {
    const subSteps = 3;
    const subDt = dt / subSteps;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const b = this.projectiles[i];
      b.age += dt;
      if (b.age >= b.maxAge || b.y < 0.05) {
        this.projectiles.splice(i, 1);
        continue;
      }
      let removed = false;
      for (let s = 0; s < subSteps; s++) {
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.z += b.vz * subDt;
        if (Math.abs(b.x) > this.mapConfig.halfExtent || Math.abs(b.z) > this.mapConfig.halfExtent) {
          removed = true;
          break;
        }
        if (b.y <= 2.2) {
          for (const c of this.mapConfig.colliders) {
            const dx = b.x - c.x;
            const dz = b.z - c.z;
            if (dx * dx + dz * dz <= c.radius * c.radius) {
              removed = true;
              break;
            }
          }
          if (removed) break;
        }
        for (const box of this.mapConfig.boxColliders) {
          if (b.y <= box.height && isPointInsideBox(b.x, b.z, box.x, box.z, box.halfW, box.halfL, box.yaw, 0.1)) {
            removed = true;
            break;
          }
        }
        if (removed) break;
        for (const target of this.participants) {
          if (target.id === b.ownerId || !target.alive || target.eliminated) continue;
          if (b.y > target.y + 2.3 || b.y < target.y - 0.3) continue;
          const fwdX = Math.sin(target.yaw);
          const fwdZ = Math.cos(target.yaw);
          const frontX = target.x + fwdX * 1.1;
          const frontZ = target.z + fwdZ * 1.1;
          const rearX = target.x - fwdX * 1.1;
          const rearZ = target.z - fwdZ * 1.1;
          const hitR = 1.42;
          const hitFront = (b.x - frontX) * (b.x - frontX) + (b.z - frontZ) * (b.z - frontZ) <= hitR * hitR;
          const hitRear = (b.x - rearX) * (b.x - rearX) + (b.z - rearZ) * (b.z - rearZ) <= hitR * hitR;
          if (hitFront || hitRear) {
            removed = true;
            this.applyHit(target, b.ownerId, b.x, b.y, b.z);
            break;
          }
        }
        if (removed) break;
      }
      if (removed) {
        this.projectiles.splice(i, 1);
      }
    }
  }
  stepMissiles(dt) {
    const subSteps = 3;
    const subDt = dt / subSteps;
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.age += dt;
      if (m.age >= m.maxAge) {
        this.missiles.splice(i, 1);
        this.broadcast({
          type: "combat:missile_impact",
          event: {
            x: Number(m.x.toFixed(2)),
            y: Number(m.y.toFixed(2)),
            z: Number(m.z.toFixed(2)),
            hitVehicle: false
          }
        });
        continue;
      }
      let removed = false;
      let hitVehicle = false;
      for (let s = 0; s < subSteps; s++) {
        if (m.targetId) {
          const tgt = this.participants.find(
            (p) => p.id === m.targetId && p.alive && !p.eliminated
          );
          if (tgt) {
            const dx = tgt.x - m.x;
            const dy = Math.max(0.75, tgt.y + 0.75) - m.y;
            const dz = tgt.z - m.z;
            const dist = Math.hypot(dx, dy, dz);
            if (dist > 0.5) {
              const curYaw = Math.atan2(m.vx, m.vz);
              const desiredYaw = Math.atan2(dx, dz);
              let diff = desiredYaw - curYaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              const maxTurn = MISSILE_TURN_RATE * subDt;
              const nextYaw = curYaw + Math.max(-maxTurn, Math.min(maxTurn, diff));
              const desiredVy = dy / dist * MISSILE_SPEED;
              m.vy += (desiredVy - m.vy) * Math.min(1, 5 * subDt);
              const horizSpeed = Math.sqrt(Math.max(100, MISSILE_SPEED * MISSILE_SPEED - m.vy * m.vy));
              m.vx = Math.sin(nextYaw) * horizSpeed;
              m.vz = Math.cos(nextYaw) * horizSpeed;
            }
          }
        }
        m.x += m.vx * subDt;
        m.y = Math.max(0.45, m.y + m.vy * subDt);
        m.z += m.vz * subDt;
        if (Math.abs(m.x) > this.mapConfig.halfExtent || Math.abs(m.z) > this.mapConfig.halfExtent) {
          removed = true;
          break;
        }
        if (m.y <= 2.2) {
          for (const c of this.mapConfig.colliders) {
            const dx = m.x - c.x;
            const dz = m.z - c.z;
            if (dx * dx + dz * dz <= (c.radius + 0.35) * (c.radius + 0.35)) {
              removed = true;
              break;
            }
          }
          if (removed) break;
        }
        for (const box of this.mapConfig.boxColliders) {
          if (m.y <= box.height && isPointInsideBox(m.x, m.z, box.x, box.z, box.halfW, box.halfL, box.yaw, 0.25)) {
            removed = true;
            break;
          }
        }
        if (removed) break;
        for (const target of this.participants) {
          if (target.id === m.ownerId || !target.alive || target.eliminated) continue;
          if (m.y > target.y + 2.6 || m.y < target.y - 0.3) continue;
          const fwdX = Math.sin(target.yaw);
          const fwdZ = Math.cos(target.yaw);
          const frontX = target.x + fwdX * 1.1;
          const frontZ = target.z + fwdZ * 1.1;
          const rearX = target.x - fwdX * 1.1;
          const rearZ = target.z - fwdZ * 1.1;
          const hitR = 1.85;
          const hitFront = (m.x - frontX) * (m.x - frontX) + (m.z - frontZ) * (m.z - frontZ) <= hitR * hitR;
          const hitRear = (m.x - rearX) * (m.x - rearX) + (m.z - rearZ) * (m.z - rearZ) <= hitR * hitR;
          if (hitFront || hitRear) {
            removed = true;
            hitVehicle = true;
            this.applyHit(
              target,
              m.ownerId,
              m.x,
              m.y,
              m.z,
              MISSILE_DAMAGE,
              "missile"
            );
            break;
          }
        }
        if (removed) break;
      }
      if (removed) {
        this.missiles.splice(i, 1);
        this.broadcast({
          type: "combat:missile_impact",
          event: {
            x: Number(m.x.toFixed(2)),
            y: Number(m.y.toFixed(2)),
            z: Number(m.z.toFixed(2)),
            hitVehicle
          }
        });
      }
    }
  }
  applyHit(target, attackerId, hitX, hitY, hitZ, damageAmount = DAMAGE_PER_HIT, hitKind = "bullet") {
    if (target.shieldTimer > 0) return;
    const attacker = this.participants.find((p) => p.id === attackerId);
    target.hp = Math.max(0, target.hp - damageAmount);
    if (attacker) {
      attacker.damageDealt += damageAmount;
      target.underFirePos = { x: attacker.x, z: attacker.z };
      target.underFireTimer = 2;
    }
    this.broadcast({
      type: "combat:hit",
      event: {
        targetId: target.id,
        attackerId,
        attackerName: attacker?.name ?? "UNKNOWN",
        newHp: target.hp,
        damage: damageAmount,
        hitKind,
        x: Number(hitX.toFixed(2)),
        y: Number(hitY.toFixed(2)),
        z: Number(hitZ.toFixed(2))
      }
    });
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.knockouts++;
      target.livesRemaining = Math.max(0, MAX_LIVES - target.knockouts);
      if (attacker && attacker.id !== target.id) {
        attacker.eliminations++;
      }
      const permanentlyEliminated = target.livesRemaining === 0;
      if (permanentlyEliminated) {
        target.eliminated = true;
        target.respawnTimer = 0;
      } else {
        target.respawnTimer = RESPAWN_DELAY_SECONDS;
      }
      this.broadcast({
        type: "combat:knockout",
        event: {
          victimId: target.id,
          victimName: target.name,
          attackerId: attacker ? attacker.id : null,
          attackerName: attacker ? attacker.name : null,
          livesRemaining: target.livesRemaining,
          permanentlyEliminated,
          respawnSec: permanentlyEliminated ? 0 : RESPAWN_DELAY_SECONDS,
          x: Number(target.x.toFixed(2)),
          y: Number(target.y.toFixed(2)),
          z: Number(target.z.toFixed(2))
        }
      });
      if (permanentlyEliminated) {
        this.checkWinner();
      }
    }
  }
  respawnParticipant(p) {
    if (p.eliminated || p.livesRemaining <= 0) return;
    const occupied = this.participants.filter((o) => o.id !== p.id && o.alive && !o.eliminated).map((o) => ({ x: o.x, z: o.z }));
    const sp = pickSafeSpawnPoint(this.mapId, occupied);
    p.x = sp.x;
    p.y = 0;
    p.z = sp.z;
    p.yaw = sp.yaw;
    p.vx = 0;
    p.vz = 0;
    p.stuntPitch = 0;
    p.stuntRoll = 0;
    p.hp = MAX_HP;
    p.alive = true;
    p.shieldTimer = RESPAWN_SHIELD_SECONDS;
    p.weaponEnergy = 100;
    p.missileAmmo = MISSILE_MAX_AMMO;
    p.missileCooldown = 0;
    p.missileReloadTimer = 0;
    this.broadcast({
      type: "combat:respawn",
      event: {
        participantId: p.id,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        hp: p.hp,
        livesRemaining: p.livesRemaining
      }
    });
  }
  resolveVehicleBump() {
    const minDist = 3.2;
    for (let i = 0; i < this.participants.length; i++) {
      const a = this.participants[i];
      if (!a.alive || a.eliminated) continue;
      for (let j = i + 1; j < this.participants.length; j++) {
        const b = this.participants[j];
        if (!b.alive || b.eliminated) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 1e-3) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const push = (minDist - dist) * 0.5;
          if (a.isBot) {
            a.x -= nx * push;
            a.z -= nz * push;
          }
          if (b.isBot) {
            b.x += nx * push;
            b.z += nz * push;
          }
        }
      }
    }
  }
  checkWinner() {
    if (this.phase !== "active") return;
    const activeSurvivors = this.participants.filter((p) => !p.eliminated);
    if (activeSurvivors.length > 1) return;
    this.phase = "ended";
    const sorted = [...this.participants].sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (b.livesRemaining !== a.livesRemaining) return b.livesRemaining - a.livesRemaining;
      if (b.eliminations !== a.eliminations) return b.eliminations - a.eliminations;
      return b.damageDealt - a.damageDealt;
    });
    const winner = sorted[0];
    const standings = sorted.map((p, idx) => ({
      id: p.id,
      name: p.name,
      carId: p.carId,
      carColor: p.carColor,
      isBot: p.isBot,
      eliminations: p.eliminations,
      damageDealt: p.damageDealt,
      livesRemaining: p.livesRemaining,
      eliminated: p.eliminated,
      placement: idx + 1
    }));
    for (const p of this.participants) {
      if (p.isBot || !p.socket) continue;
      const myStanding = standings.find((s) => s.id === p.id);
      const placement = myStanding?.placement ?? 4;
      const placementBonus = placement === 1 ? 350 : placement === 2 ? 200 : placement === 3 ? 120 : 75;
      const killCoins = p.eliminations * 90;
      const dmgCoins = Math.floor(p.damageDealt / 5);
      const localCoinsEarned = placementBonus + killCoins + dmgCoins;
      const localXpEarned = Math.round(placementBonus * 0.8 + p.eliminations * 60 + p.damageDealt * 0.4);
      this.sendTo(p, {
        type: "match:over",
        result: {
          roomId: this.roomId,
          winnerId: winner.id,
          winnerName: winner.name,
          winnerIsBot: winner.isBot,
          winnerCarId: winner.carId,
          winnerCarColor: winner.carColor,
          winnerStripeColor: winner.stripeColor,
          winnerEliminations: winner.eliminations,
          winnerLives: winner.livesRemaining,
          matchDurationSec: Math.round(this.matchElapsedSec),
          standings,
          localCoinsEarned,
          localXpEarned,
          leveledUp: false,
          newLevel: 1
        }
      });
    }
    setTimeout(() => this.destroy(), 2500);
  }
  serializeLobbyParticipants() {
    return this.participants.map((p) => ({
      id: p.id,
      name: p.name,
      carId: p.carId,
      carColor: p.carColor,
      stripeColor: p.stripeColor,
      isBot: p.isBot,
      botDifficulty: p.botDifficulty,
      ready: true
    }));
  }
  broadcastLobby() {
    const realCount = this.participants.filter((p) => !p.isBot).length;
    const statusText = this.phase === "starting" ? "Starting match..." : realCount >= MAX_PLAYERS ? `Players found: ${MAX_PLAYERS}/${MAX_PLAYERS}` : `Players found: ${realCount}/${MAX_PLAYERS} \xB7 Searching for players...`;
    this.broadcast({
      type: "lobby:update",
      lobby: {
        roomId: this.roomId,
        mapId: this.mapId,
        weatherMode: this.weatherMode,
        statusText,
        phase: this.phase === "ended" ? "active" : this.phase,
        countdownSec: this.phase === "starting" ? 0 : this.countdownSec,
        realPlayerCount: realCount,
        maxPlayers: MAX_PLAYERS,
        participants: this.serializeLobbyParticipants()
      }
    });
  }
  sendTo(p, data) {
    if (!p.socket || p.socket.readyState !== 1) return;
    try {
      p.socket.send(JSON.stringify(data));
    } catch {
    }
  }
  broadcast(data) {
    const json = JSON.stringify(data);
    for (const p of this.participants) {
      if (!p.isBot && p.socket && p.socket.readyState === 1) {
        try {
          p.socket.send(json);
        } catch {
        }
      }
    }
  }
  destroy() {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    this.phase = "ended";
    this.onEmptyOrEnded(this.roomId);
  }
};

// server/matchmaker.ts
var Matchmaker = class {
  constructor() {
    this.rooms = /* @__PURE__ */ new Map();
    this.socketToBinding = /* @__PURE__ */ new Map();
    this.sessionToRoom = /* @__PURE__ */ new Map();
    this.roomSeq = 1;
  }
  getStats() {
    let activePlayers = 0;
    for (const r of this.rooms.values()) {
      activePlayers += r.getRealPlayerCount();
    }
    return {
      rooms: this.rooms.size,
      activePlayers
    };
  }
  handleSocketConnection(ws) {
    ws.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = String(msg.type || "");
      if (type === "ping") {
        this.safeSend(ws, { type: "pong", ts: msg.ts });
        return;
      }
      if (type === "matchmaking:join") {
        this.handleJoin(ws, msg);
        return;
      }
      if (type === "matchmaking:leave") {
        this.handleDisconnect(ws, true);
        return;
      }
      const binding = this.socketToBinding.get(ws);
      if (!binding) return;
      const room = this.rooms.get(binding.roomId);
      if (!room) return;
      if (type === "client:state") {
        room.handleClientState(binding.participantId, msg);
      } else if (type === "client:fire") {
        room.handleClientFire(binding.participantId, msg);
      } else if (type === "client:missile") {
        room.handleClientMissile(binding.participantId);
      }
    });
    ws.on("close", () => {
      this.handleDisconnect(ws, false);
    });
    ws.on("error", () => {
      this.handleDisconnect(ws, false);
    });
  }
  sanitizeName(raw) {
    const s = String(raw ?? "PLAYER 01").replace(/[^a-zA-Z0-9 _.-]/g, "").trim().slice(0, 16);
    return s.length > 0 ? s.toUpperCase() : "PLAYER 01";
  }
  handleJoin(ws, msg) {
    if (this.socketToBinding.has(ws)) {
      this.handleDisconnect(ws, true);
    }
    const requestedToken = String(msg.sessionToken || "").trim();
    const sessionToken = requestedToken || crypto.randomUUID();
    const existingRoomId = this.sessionToRoom.get(sessionToken);
    if (existingRoomId) {
      const existingRoom = this.rooms.get(existingRoomId);
      if (existingRoom && existingRoom.phase !== "ended") {
        const reconnected = existingRoom.reconnectHuman(sessionToken, ws);
        if (reconnected) {
          this.socketToBinding.set(ws, {
            roomId: existingRoom.roomId,
            participantId: reconnected.id,
            sessionToken
          });
          this.safeSend(ws, {
            type: "matchmaking:joined",
            roomId: existingRoom.roomId,
            participantId: reconnected.id,
            sessionToken
          });
          return;
        }
      }
      this.sessionToRoom.delete(sessionToken);
    }
    const mapId = sanitizeMapId(msg.mapId);
    const weatherMode = sanitizeWeatherMode(msg.weatherMode);
    let targetRoom = null;
    for (const r of this.rooms.values()) {
      if (r.hasHumanSpace() && r.mapId === mapId && r.weatherMode === weatherMode) {
        targetRoom = r;
        break;
      }
    }
    if (!targetRoom) {
      const roomId = `arena_${this.roomSeq++}`;
      targetRoom = new CombatRoom(roomId, mapId, weatherMode, (endedId) => {
        this.rooms.delete(endedId);
        for (const [tok, rId] of this.sessionToRoom.entries()) {
          if (rId === endedId) this.sessionToRoom.delete(tok);
        }
      });
      this.rooms.set(roomId, targetRoom);
    }
    const rawCarId = String(msg.carId || "apex_gt");
    const carId = SERVER_CAR_SPECS[rawCarId] ? rawCarId : "apex_gt";
    const rawColor = String(msg.carColor || "#f5b800");
    const carColor = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : "#f5b800";
    const rawStripe = String(msg.stripeColor || "none");
    const stripeColor = rawStripe === "none" || /^#[0-9a-fA-F]{6}$/.test(rawStripe) ? rawStripe : "none";
    const participantId = `p_${crypto.randomBytes(5).toString("hex")}`;
    const joined = targetRoom.addHumanPlayer({
      id: participantId,
      sessionToken,
      socket: ws,
      name: this.sanitizeName(msg.playerName),
      carId,
      carColor,
      stripeColor
    });
    if (!joined) {
      this.safeSend(ws, { type: "error", message: "Room full, please retry." });
      return;
    }
    this.socketToBinding.set(ws, {
      roomId: targetRoom.roomId,
      participantId: joined.id,
      sessionToken
    });
    this.sessionToRoom.set(sessionToken, targetRoom.roomId);
    this.safeSend(ws, {
      type: "matchmaking:joined",
      roomId: targetRoom.roomId,
      participantId: joined.id,
      sessionToken
    });
  }
  handleDisconnect(ws, immediateLeave) {
    const binding = this.socketToBinding.get(ws);
    if (!binding) return;
    this.socketToBinding.delete(ws);
    if (immediateLeave) {
      this.sessionToRoom.delete(binding.sessionToken);
    }
    const room = this.rooms.get(binding.roomId);
    if (room) {
      room.handleDisconnect(binding.participantId, immediateLeave);
    }
  }
  safeSend(ws, data) {
    if (ws.readyState === 1) {
      try {
        ws.send(JSON.stringify(data));
      } catch {
      }
    }
  }
};

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
async function bootstrap() {
  const app = express();
  const port = Number(process.env.PORT) || 3e3;
  const isProd = process.env.NODE_ENV === "production";
  const serveStatic = process.env.SERVE_STATIC !== "false";
  const corsOrigin = (process.env.CORS_ORIGIN || "*").trim();
  const matchmaker = new Matchmaker();
  app.get("/api/health", (_req, res) => {
    res.setHeader("Access-Control-Allow-Origin", corsOrigin);
    res.json({
      ok: true,
      mode: isProd ? "production" : "development",
      serveStatic,
      ...matchmaker.getStats()
    });
  });
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else if (serveStatic) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    app.get("/", (_req, res) => {
      res.json({
        service: "Remix Drift Arena 3D Multiplayer Server",
        wsPath: "/ws",
        healthPath: "/api/health"
      });
    });
  }
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  wss.on("connection", (ws) => {
    matchmaker.handleSocketConnection(ws);
  });
  httpServer.on("upgrade", (request, socket, head) => {
    const urlPath = request.url?.split("?")[0] ?? "";
    if (urlPath === "/ws") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });
  const shutdown = (signal) => {
    console.log(`[Drift Arena Server] Received ${signal}, closing cleanly...`);
    wss.clients.forEach((client) => {
      try {
        client.close(1001, "Server shutting down");
      } catch {
      }
    });
    wss.close(() => {
      httpServer.close(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 2e3).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  httpServer.listen(port, "0.0.0.0", () => {
    console.log(
      `[Drift Arena Server] Listening on http://0.0.0.0:${port} (${isProd ? "prod" : "dev"}, static=${isProd ? serveStatic : "vite"})`
    );
  });
}
bootstrap().catch((err) => {
  console.error("Failed to start Drift Arena Server:", err);
  process.exit(1);
});
