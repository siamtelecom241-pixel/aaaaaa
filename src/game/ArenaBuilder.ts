import * as THREE from 'three';
import {
  BoxCollider,
  CheckpointNode,
  CircleCollider,
  getMapConfig,
  MapConfig,
  PlatformVolume,
  RampVolume,
} from '../../shared/mapConfigs';
import { GraphicsQuality, MapId, WeatherMode } from '../types/game';
import {
  createAsphaltTextures,
  createConcretePadTexture,
  createCurbRingTexture,
  createRampChevronTexture,
  createSnowGroundTexture,
  RampChevronStyle,
} from './textures';

export type { BoxCollider, CheckpointNode, CircleCollider, PlatformVolume, RampVolume };
export const ARENA_HALF_EXTENT = 115;

export interface ArenaBuildResult {
  mapId: MapId;
  weatherMode: WeatherMode;
  config: MapConfig;
  group: THREE.Group;
  halfExtent: number;
  colliders: CircleCollider[];
  boxColliders: BoxCollider[];
  ramps: RampVolume[];
  platforms: PlatformVolume[];
  timeTrialCheckpoints: CheckpointNode[];
  obstacleGates: CheckpointNode[];
  checkpointRingMesh: THREE.Group;
  setActiveCheckpoint: (node: CheckpointNode | null, colorHex?: number) => void;
  update: (time: number) => void;
  dispose: () => void;
}

const NIGHT_ACCENT_PALETTE = [0x22d3ee, 0xec4899, 0xfacc15, 0x38bdf8, 0xa855f7, 0x4ade80];

export function buildArena(
  mapId: MapId,
  weatherMode: WeatherMode,
  maxAnisotropy: number,
  quality: GraphicsQuality = 'high'
): ArenaBuildResult {
  const cfg = getMapConfig(mapId);
  const halfExtent = cfg.halfExtent;
  const isNight = weatherMode === 'night';
  const isSnow = weatherMode === 'snow';
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const animatedRings: THREE.Object3D[] = [];

  // 1. Main Asphalt Ground Plane
  const variant =
    mapId === 'open_stunt'
      ? 'open_stunt'
      : mapId === 'extreme_drift'
        ? 'extreme_drift'
        : 'valhalla';
  const asphaltTex = createAsphaltTextures(maxAnisotropy, variant);
  disposables.push(asphaltTex.map, asphaltTex.roughnessMap, asphaltTex.bumpMap);

  const groundSpan = halfExtent * 2 + 280;
  const repeatCount = Math.round(groundSpan / 26);
  asphaltTex.map.repeat.set(repeatCount, repeatCount);
  asphaltTex.roughnessMap.repeat.set(repeatCount, repeatCount);
  asphaltTex.bumpMap.repeat.set(repeatCount, repeatCount);

  const groundGeo = new THREE.PlaneGeometry(groundSpan, groundSpan);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    roughnessMap: asphaltTex.roughnessMap,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.042,
    roughness: isNight ? 0.56 : 0.88,
    metalness: isNight ? 0.16 : 0.08,
    envMapIntensity: isNight ? 1.55 : 1.05,
  });
  disposables.push(groundGeo, groundMat);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  group.add(ground);

  // Outer snow frost apron beyond driving bounds when weather === 'snow'
  if (isSnow) {
    const snowTex = createSnowGroundTexture(maxAnisotropy);
    disposables.push(snowTex);
    const apronGeo = new THREE.RingGeometry(halfExtent * 1.41, groundSpan * 0.65, 4);
    apronGeo.rotateX(-Math.PI / 2);
    apronGeo.rotateY(Math.PI / 4);
    const snowMat = new THREE.MeshStandardMaterial({
      map: snowTex,
      roughness: 0.82,
      metalness: 0.04,
    });
    disposables.push(apronGeo, snowMat);
    const snowApron = new THREE.Mesh(apronGeo, snowMat);
    snowApron.position.y = 0.02;
    snowApron.receiveShadow = true;
    group.add(snowApron);
  }

  // High-contrast Arena Boundary Safety Striping (keeps edges crisp in all weather modes)
  const boundaryEdgeGeo = new THREE.PlaneGeometry(halfExtent * 2 - 1.5, 0.75);
  boundaryEdgeGeo.rotateX(-Math.PI / 2);
  const boundaryEdgeMat = new THREE.MeshStandardMaterial({
    color: mapId === 'open_stunt' ? 0x38bdf8 : mapId === 'extreme_drift' ? 0xf43f5e : 0xfacc15,
    emissive: isNight
      ? mapId === 'open_stunt'
        ? 0x0284c7
        : mapId === 'extreme_drift'
          ? 0xe11d48
          : 0xca8a04
      : 0x000000,
    emissiveIntensity: isNight ? 0.9 : 0,
    roughness: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(boundaryEdgeGeo, boundaryEdgeMat);

  for (const side of [-1, 1]) {
    const lineZ = new THREE.Mesh(boundaryEdgeGeo, boundaryEdgeMat);
    lineZ.position.set(0, 0.014, side * (halfExtent - 2.4));
    group.add(lineZ);

    const lineX = new THREE.Mesh(boundaryEdgeGeo, boundaryEdgeMat);
    lineX.rotation.y = Math.PI / 2;
    lineX.position.set(side * (halfExtent - 2.4), 0.014, 0);
    group.add(lineX);
  }

  // 2. Map-Specific Surface Markings, Drift Rings & Kerbs
  buildMapSurfaceMarkings(mapId, isNight, halfExtent, group, disposables);

  // 3. Red-and-White Stacked Tire Barriers + Perimeter Containment
  buildTireBarriersAndPerimeter(cfg, isNight, group, disposables);

  // 4. Circular Concrete Pole Islands (with snow caps & bright night lamps/neon rings)
  const curbTex = createCurbRingTexture(maxAnisotropy);
  const padTex = createConcretePadTexture(maxAnisotropy);
  disposables.push(curbTex, padTex);
  buildPoleIslands(cfg, isNight, isSnow, curbTex, padTex, group, disposables);

  // 5. Orange Traffic Cones (InstancedMesh)
  buildCones(cfg, isNight, group, disposables);

  // 6. Elevated Stunt Deck Platforms & Wall Pavilions (extreme_drift + open_stunt arches)
  buildPlatforms(cfg, isNight, isSnow, padTex, group, disposables);

  // 7. Stunt Launch Ramps & Platform Approach Ramps
  buildRamps(cfg, isNight, maxAnisotropy, group, disposables);

  // 8. Colorful Sky Arches
  buildSkyArches(cfg, isNight, group, disposables);

  // 9. Modern Grandstand Pavilions (LOD for 60fps performance)
  buildPavilionsLOD(cfg, isNight, isSnow, quality, group, disposables);

  // 10. Perimeter Horizon Backdrop (Alpine Mountains / Stadium Floodlights with THREE.LOD)
  buildHorizonBackdrop(mapId, halfExtent, isNight, isSnow, quality, group, disposables);

  // 11. Mode Checkpoint Beacon Ring (Time Trial & Obstacle Challenge)
  const checkpointRingMesh = new THREE.Group();
  const cpTorusGeo = new THREE.TorusGeometry(4.2, 0.24, 12, 36);
  const cpTorusMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const cpFloorRingGeo = new THREE.RingGeometry(4.0, 4.75, 36);
  cpFloorRingGeo.rotateX(-Math.PI / 2);
  const cpFloorMat = new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(cpTorusGeo, cpTorusMat, cpFloorRingGeo, cpFloorMat);

  const cpGate = new THREE.Mesh(cpTorusGeo, cpTorusMat);
  cpGate.position.y = 3.2;
  const cpBase = new THREE.Mesh(cpFloorRingGeo, cpFloorMat);
  cpBase.position.y = 0.06;
  checkpointRingMesh.add(cpGate, cpBase);
  checkpointRingMesh.visible = false;
  group.add(checkpointRingMesh);
  animatedRings.push(cpGate);

  return {
    mapId,
    weatherMode,
    config: cfg,
    group,
    halfExtent,
    colliders: cfg.colliders,
    boxColliders: cfg.boxColliders,
    ramps: cfg.ramps,
    platforms: cfg.platforms,
    timeTrialCheckpoints: cfg.timeTrialCheckpoints,
    obstacleGates: cfg.obstacleGates,
    checkpointRingMesh,
    setActiveCheckpoint: (node, colorHex = 0x22c55e) => {
      if (!node) {
        checkpointRingMesh.visible = false;
        return;
      }
      checkpointRingMesh.visible = true;
      checkpointRingMesh.position.set(node.x, 0, node.z);
      cpTorusMat.color.setHex(colorHex);
      cpTorusMat.emissive.setHex(colorHex);
      cpFloorMat.color.setHex(colorHex);
    },
    update: (time: number) => {
      if (checkpointRingMesh.visible) {
        cpGate.rotation.y = time * 1.6;
        cpGate.position.y = 3.2 + Math.sin(time * 3.0) * 0.35;
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function buildMapSurfaceMarkings(
  mapId: MapId,
  isNight: boolean,
  halfExtent: number,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  const makeMarkingMat = (hex: number, opacity = 0.72, glow = false) => {
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: isNight || glow ? hex : 0x000000,
      emissiveIntensity: isNight ? 0.75 : glow ? 0.25 : 0,
      roughness: 0.68,
      transparent: opacity < 1,
      opacity,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    disposables.push(m);
    return m;
  };

  if (mapId === 'valhalla_azure') {
    const ringGeo = new THREE.RingGeometry(15.5, 16.3, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const innerRingGeo = new THREE.RingGeometry(8.5, 9.0, 48);
    innerRingGeo.rotateX(-Math.PI / 2);
    disposables.push(ringGeo, innerRingGeo);

    const whiteMat = makeMarkingMat(0xe2e8f0, 0.56);
    const amberMat = makeMarkingMat(0xfacc15, 0.62);

    const driftCenters: Array<[number, number]> = [
      [-38, -28],
      [42, 34],
      [-46, 48],
    ];
    for (const [dx, dz] of driftCenters) {
      const outer = new THREE.Mesh(ringGeo, whiteMat);
      outer.position.set(dx, 0.015, dz);
      const inner = new THREE.Mesh(innerRingGeo, amberMat);
      inner.position.set(dx, 0.016, dz);
      group.add(outer, inner);
    }

    // Center start grid box
    const startPadGeo = new THREE.RingGeometry(4.8, 5.25, 4);
    startPadGeo.rotateX(-Math.PI / 2);
    startPadGeo.rotateY(Math.PI / 4);
    disposables.push(startPadGeo);
    const startPad = new THREE.Mesh(startPadGeo, amberMat);
    startPad.position.set(0, 0.016, 0);
    group.add(startPad);
    return;
  }

  if (mapId === 'open_stunt') {
    // Huge clean concentric drift rings & runway strips
    const cyanMat = makeMarkingMat(0x22d3ee, 0.78, true);
    const orangeMat = makeMarkingMat(0xf97316, 0.76, true);
    const whiteMat = makeMarkingMat(0xf1f5f9, 0.52);

    for (const [innerR, outerR, mat] of [
      [19.5, 20.5, cyanMat],
      [62.0, 63.2, orangeMat],
      [96.0, 97.2, whiteMat],
    ] as Array<[number, number, THREE.MeshStandardMaterial]>) {
      const rGeo = new THREE.RingGeometry(innerR, outerR, 84);
      rGeo.rotateX(-Math.PI / 2);
      disposables.push(rGeo);
      const mesh = new THREE.Mesh(rGeo, mat);
      mesh.position.y = 0.016;
      group.add(mesh);
    }

    // Runway alignment dashed strips leading into the 4 central mega ramps
    const stripGeo = new THREE.PlaneGeometry(0.65, 118);
    stripGeo.rotateX(-Math.PI / 2);
    disposables.push(stripGeo);
    for (const offset of [-5.2, 5.2]) {
      const ns = new THREE.Mesh(stripGeo, whiteMat);
      ns.position.set(offset, 0.015, 0);
      group.add(ns);

      const ew = new THREE.Mesh(stripGeo, whiteMat);
      ew.rotation.y = Math.PI / 2;
      ew.position.set(0, 0.015, offset);
      group.add(ew);
    }
    return;
  }

  // extreme_drift: colorful sweeping circuit lanes + red/white & cyan/yellow apex kerbs
  const laneOuterGeo = new THREE.RingGeometry(84, 85.1, 96);
  laneOuterGeo.rotateX(-Math.PI / 2);
  const laneMidGeo = new THREE.RingGeometry(44, 44.8, 72);
  laneMidGeo.rotateX(-Math.PI / 2);
  disposables.push(laneOuterGeo, laneMidGeo);

  const pinkMat = makeMarkingMat(0xec4899, 0.82, true);
  const cyanMat = makeMarkingMat(0x06b6d4, 0.82, true);
  const whiteMat = makeMarkingMat(0xf8fafc, 0.78);
  const redMat = makeMarkingMat(0xef4444, 0.9);
  const yellowMat = makeMarkingMat(0xfacc15, 0.9);

  const outerRing = new THREE.Mesh(laneOuterGeo, pinkMat);
  outerRing.position.y = 0.016;
  const midRing = new THREE.Mesh(laneMidGeo, cyanMat);
  midRing.position.y = 0.016;
  group.add(outerRing, midRing);

  // Sweeping Red/White & Cyan/Yellow segmented apex kerbs at the 4 circuit corners
  const kerbGeo = new THREE.BoxGeometry(2.6, 0.14, 1.35);
  disposables.push(kerbGeo);

  const cornerAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  const radius = halfExtent - 34;
  for (let cIdx = 0; cIdx < cornerAngles.length; cIdx++) {
    const baseA = cornerAngles[cIdx];
    const useCyanCombo = cIdx % 2 === 1;
    for (let s = -6; s <= 6; s++) {
      const ang = baseA + s * 0.055;
      const mat =
        Math.abs(s) % 2 === 0
          ? useCyanCombo
            ? cyanMat
            : redMat
          : useCyanCombo
            ? yellowMat
            : whiteMat;
      const kerb = new THREE.Mesh(kerbGeo, mat);
      kerb.position.set(Math.cos(ang) * radius, 0.07, Math.sin(ang) * radius);
      kerb.rotation.y = -ang + Math.PI / 2;
      kerb.castShadow = true;
      kerb.receiveShadow = true;
      group.add(kerb);
    }
  }
}

function buildTireBarriersAndPerimeter(
  cfg: MapConfig,
  isNight: boolean,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  const halfExtent = cfg.halfExtent;
  const stacks = [...cfg.tireStacks];

  // Perimeter tire barrier ring around +-halfExtent
  const step = halfExtent > 130 ? 5.6 : 4.6;
  for (let p = -halfExtent; p <= halfExtent; p += step) {
    stacks.push({ x: p, z: -halfExtent, height: 3 });
    stacks.push({ x: p, z: halfExtent, height: 3 });
    if (Math.abs(p) < halfExtent - 2) {
      stacks.push({ x: -halfExtent, z: p, height: 3 });
      stacks.push({ x: halfExtent, z: p, height: 3 });
    }
  }

  const tireGeo = new THREE.TorusGeometry(0.62, 0.27, 10, 20);
  tireGeo.rotateX(Math.PI / 2);
  const tireRedMat = new THREE.MeshStandardMaterial({
    color: cfg.id === 'open_stunt' ? 0x0284c7 : 0xd92626,
    roughness: 0.68,
    metalness: 0.08,
  });
  const tireWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: isNight ? 0x334155 : 0x000000,
    emissiveIntensity: isNight ? 0.35 : 0,
    roughness: 0.64,
    metalness: 0.05,
  });
  disposables.push(tireGeo, tireRedMat, tireWhiteMat);

  let redCount = 0;
  let whiteCount = 0;
  for (const s of stacks) {
    for (let layer = 0; layer < s.height; layer++) {
      if (layer % 2 === 0) redCount++;
      else whiteCount++;
    }
  }

  const redInstanced = new THREE.InstancedMesh(tireGeo, tireRedMat, redCount);
  const whiteInstanced = new THREE.InstancedMesh(tireGeo, tireWhiteMat, whiteCount);
  redInstanced.castShadow = true;
  redInstanced.receiveShadow = true;
  whiteInstanced.castShadow = true;
  whiteInstanced.receiveShadow = true;

  const dummy = new THREE.Object3D();
  let rIdx = 0;
  let wIdx = 0;
  for (const s of stacks) {
    for (let layer = 0; layer < s.height; layer++) {
      dummy.position.set(s.x, 0.27 + layer * 0.50, s.z);
      dummy.rotation.set(0, (s.x + s.z) * 0.13 + layer * 0.3, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      if (layer % 2 === 0) redInstanced.setMatrixAt(rIdx++, dummy.matrix);
      else whiteInstanced.setMatrixAt(wIdx++, dummy.matrix);
    }
  }
  redInstanced.instanceMatrix.needsUpdate = true;
  whiteInstanced.instanceMatrix.needsUpdate = true;
  redInstanced.computeBoundingSphere();
  whiteInstanced.computeBoundingSphere();
  group.add(redInstanced, whiteInstanced);

  // At night, add sleek colorful neon guardrail strips along perimeter edges so bounds pop cleanly
  if (isNight) {
    const railGeo = new THREE.BoxGeometry(halfExtent * 2 - 4, 0.18, 0.25);
    disposables.push(railGeo);
    const colors = [0x22d3ee, 0xec4899, 0xfacc15, 0x38bdf8];
    const placements: Array<[number, number, number]> = [
      [0, -(halfExtent - 0.8), 0],
      [0, halfExtent - 0.8, 0],
      [-(halfExtent - 0.8), 0, Math.PI / 2],
      [halfExtent - 0.8, 0, Math.PI / 2],
    ];
    placements.forEach(([rx, rz, ry], i) => {
      const c = colors[i % colors.length];
      const railMat = new THREE.MeshStandardMaterial({
        color: c,
        emissive: c,
        emissiveIntensity: 1.85,
        roughness: 0.2,
      });
      disposables.push(railMat);
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(rx, 1.48, rz);
      rail.rotation.y = ry;
      group.add(rail);
    });
  }
}

function buildPoleIslands(
  cfg: MapConfig,
  isNight: boolean,
  isSnow: boolean,
  curbTex: THREE.Texture,
  padTex: THREE.Texture,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  if (cfg.poleIslands.length === 0) return;

  const islandPadGeo = new THREE.CylinderGeometry(3.2, 3.35, 0.12, 28);
  const islandCurbGeo = new THREE.TorusGeometry(3.3, 0.22, 10, 28);
  islandCurbGeo.rotateX(Math.PI / 2);
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.17, 10.5, 10);
  const crossArmGeo = new THREE.BoxGeometry(2.6, 0.1, 0.12);
  const lampGeo = new THREE.BoxGeometry(0.55, 0.14, 0.30);
  const bannerGeo = new THREE.ConeGeometry(0.75, 2.2, 3);
  bannerGeo.rotateX(Math.PI);
  const snowCapGeo = new THREE.CylinderGeometry(2.9, 3.05, 0.06, 24);

  const islandPadMat = new THREE.MeshStandardMaterial({
    map: padTex,
    roughness: 0.9,
    metalness: 0.05,
  });
  const islandCurbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    roughness: 0.7,
    metalness: 0.05,
  });
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.72,
    roughness: 0.34,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: isNight ? 0xfff5d6 : 0xfff3c4,
    emissiveIntensity: isNight ? 3.2 : 1.35,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.85,
  });

  disposables.push(
    islandPadGeo,
    islandCurbGeo,
    poleGeo,
    crossArmGeo,
    lampGeo,
    bannerGeo,
    snowCapGeo,
    islandPadMat,
    islandCurbMat,
    poleMat,
    lampMat,
    snowCapMat
  );

  cfg.poleIslands.forEach((pi, idx) => {
    const poleIsland = new THREE.Group();
    poleIsland.position.set(pi.x, 0, pi.z);

    const pad = new THREE.Mesh(islandPadGeo, islandPadMat);
    pad.position.y = 0.06;
    pad.receiveShadow = true;

    const curb = new THREE.Mesh(islandCurbGeo, islandCurbMat);
    curb.position.y = 0.14;
    curb.castShadow = true;
    curb.receiveShadow = true;

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 5.25;
    pole.castShadow = true;

    const arm = new THREE.Mesh(crossArmGeo, poleMat);
    arm.position.y = 10.2;
    arm.castShadow = true;

    const lampL = new THREE.Mesh(lampGeo, lampMat);
    lampL.position.set(-1.1, 10.12, 0);
    const lampR = new THREE.Mesh(lampGeo, lampMat);
    lampR.position.set(1.1, 10.12, 0);

    const bannerMat = new THREE.MeshStandardMaterial({
      color: pi.bannerColor,
      emissive: isNight ? pi.bannerColor : 0x000000,
      emissiveIntensity: isNight ? 0.65 : 0,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    disposables.push(bannerMat);

    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, 8.95, 0.16);
    banner.scale.set(1.0, 1.0, 0.15);
    banner.castShadow = true;

    poleIsland.add(pad, curb, pole, arm, lampL, lampR, banner);

    if (isSnow) {
      const snowCap = new THREE.Mesh(snowCapGeo, snowCapMat);
      snowCap.position.y = 0.14;
      poleIsland.add(snowCap);
    }

    if (isNight) {
      const ringAccentColor = NIGHT_ACCENT_PALETTE[idx % NIGHT_ACCENT_PALETTE.length];
      const baseGlowMat = new THREE.MeshBasicMaterial({ color: ringAccentColor });
      const baseGlowGeo = new THREE.TorusGeometry(3.45, 0.07, 6, 24);
      baseGlowGeo.rotateX(Math.PI / 2);
      disposables.push(baseGlowMat, baseGlowGeo);
      const baseGlow = new THREE.Mesh(baseGlowGeo, baseGlowMat);
      baseGlow.position.y = 0.24;
      poleIsland.add(baseGlow);

      // Lightweight warm point light on alternating poles for rich night reflections
      if (idx % 2 === 0) {
        const ptLight = new THREE.PointLight(0xfff1d0, 26, 48, 1.5);
        ptLight.position.set(0, 9.6, 0);
        poleIsland.add(ptLight);
      }
    }

    group.add(poleIsland);
  });
}

function buildCones(
  cfg: MapConfig,
  isNight: boolean,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  if (cfg.coneCoords.length === 0) return;

  const coneBaseGeo = new THREE.BoxGeometry(0.55, 0.06, 0.55);
  const coneBodyGeo = new THREE.ConeGeometry(0.22, 0.78, 12);
  const coneMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: isNight ? 0xea580c : 0x000000,
    emissiveIntensity: isNight ? 0.55 : 0,
    roughness: 0.42,
    metalness: 0.05,
  });
  const coneBaseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
  });
  disposables.push(coneBaseGeo, coneBodyGeo, coneMat, coneBaseMat);

  const coneBodyInst = new THREE.InstancedMesh(coneBodyGeo, coneMat, cfg.coneCoords.length);
  const coneBaseInst = new THREE.InstancedMesh(coneBaseGeo, coneBaseMat, cfg.coneCoords.length);
  coneBodyInst.castShadow = true;
  coneBaseInst.castShadow = true;

  const dummy = new THREE.Object3D();
  cfg.coneCoords.forEach(([cx, cz], i) => {
    dummy.position.set(cx, 0.42, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    coneBodyInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(cx, 0.03, cz);
    dummy.updateMatrix();
    coneBaseInst.setMatrixAt(i, dummy.matrix);
  });
  coneBodyInst.instanceMatrix.needsUpdate = true;
  coneBaseInst.instanceMatrix.needsUpdate = true;
  coneBodyInst.computeBoundingSphere();
  coneBaseInst.computeBoundingSphere();
  group.add(coneBodyInst, coneBaseInst);
}

function buildPlatforms(
  cfg: MapConfig,
  isNight: boolean,
  isSnow: boolean,
  padTex: THREE.Texture,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  if (cfg.platforms.length === 0) return;

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.68,
    metalness: 0.25,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    map: padTex,
    color: 0x475569,
    roughness: 0.75,
    metalness: 0.12,
  });
  disposables.push(wallMat, deckMat);

  for (const pl of cfg.platforms) {
    const platGroup = new THREE.Group();
    platGroup.position.set(pl.x, 0, pl.z);
    platGroup.rotation.y = pl.yaw;

    const bodyGeo = new THREE.BoxGeometry(pl.width, pl.height, pl.length);
    const body = new THREE.Mesh(bodyGeo, wallMat);
    body.position.y = pl.height * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;

    const deckGeo = new THREE.PlaneGeometry(pl.width - 0.5, pl.length - 0.5);
    deckGeo.rotateX(-Math.PI / 2);
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = pl.height + 0.015;
    deck.receiveShadow = true;

    const rimMat = new THREE.MeshStandardMaterial({
      color: pl.accentColor,
      emissive: pl.accentColor,
      emissiveIntensity: isNight ? 2.1 : 0.45,
      roughness: 0.25,
    });
    const rimGeoX = new THREE.BoxGeometry(pl.width + 0.15, 0.22, 0.22);
    const rimGeoZ = new THREE.BoxGeometry(0.22, 0.22, pl.length + 0.15);
    disposables.push(bodyGeo, deckGeo, rimMat, rimGeoX, rimGeoZ);

    const rimN = new THREE.Mesh(rimGeoX, rimMat);
    rimN.position.set(0, pl.height - 0.12, pl.length * 0.5);
    const rimS = new THREE.Mesh(rimGeoX, rimMat);
    rimS.position.set(0, pl.height - 0.12, -pl.length * 0.5);
    const rimE = new THREE.Mesh(rimGeoZ, rimMat);
    rimE.position.set(pl.width * 0.5, pl.height - 0.12, 0);
    const rimW = new THREE.Mesh(rimGeoZ, rimMat);
    rimW.position.set(-pl.width * 0.5, pl.height - 0.12, 0);

    platGroup.add(body, deck, rimN, rimS, rimE, rimW);

    if (isSnow) {
      // Subtle winter corner snow patches that don't obscure deck driving visibility
      const cornerSnowGeo = new THREE.BoxGeometry(2.4, 0.12, 2.4);
      const cornerSnowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
      disposables.push(cornerSnowGeo, cornerSnowMat);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const patch = new THREE.Mesh(cornerSnowGeo, cornerSnowMat);
          patch.position.set(sx * (pl.width * 0.5 - 1.5), pl.height + 0.06, sz * (pl.length * 0.5 - 1.5));
          platGroup.add(patch);
        }
      }
    }

    group.add(platGroup);
  }
}

function buildRamps(
  cfg: MapConfig,
  isNight: boolean,
  maxAnisotropy: number,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  const rampMatCache = new Map<RampChevronStyle, THREE.MeshStandardMaterial>();
  const getRampMat = (style: RampChevronStyle) => {
    const existing = rampMatCache.get(style);
    if (existing) return existing;
    const tex = createRampChevronTexture(maxAnisotropy, style);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: isNight ? 0x111827 : 0x000000,
      emissiveIntensity: isNight ? 0.35 : 0,
      roughness: 0.56,
      metalness: 0.24,
    });
    disposables.push(tex, mat);
    rampMatCache.set(style, mat);
    return mat;
  };

  const edgeColorMap: Record<RampChevronStyle, number> = {
    hazard: 0xf59e0b,
    orange: 0xf97316,
    cyan: 0x06b6d4,
    gold: 0xfacc15,
    crimson: 0xef4444,
    magenta: 0xec4899,
  };

  for (const r of cfg.ramps) {
    const style = r.style ?? 'hazard';
    const halfL = r.length * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-halfL, 0);
    shape.lineTo(halfL, 0);
    shape.lineTo(halfL, r.height);
    shape.lineTo(-halfL, 0);
    shape.closePath();

    const rampGeo = new THREE.ExtrudeGeometry(shape, {
      steps: 1,
      depth: r.width,
      bevelEnabled: false,
    });
    rampGeo.translate(0, 0, -r.width * 0.5);
    rampGeo.rotateY(-Math.PI / 2); // Climb along +Z
    disposables.push(rampGeo);

    const rampMesh = new THREE.Mesh(rampGeo, getRampMat(style));
    rampMesh.position.set(r.x, 0, r.z);
    rampMesh.rotation.y = r.yaw;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    group.add(rampMesh);

    // Colorful side rails / night LED accent trims along the ramp slope
    const slopeLen = Math.hypot(r.length, r.height);
    const slopePitch = -Math.atan2(r.height, r.length);
    const accentHex = edgeColorMap[style] ?? 0xf59e0b;
    const railGeo = new THREE.BoxGeometry(0.18, 0.16, slopeLen);
    const railMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: isNight ? 2.1 : 0.35,
      roughness: 0.25,
    });
    disposables.push(railGeo, railMat);

    const railGroup = new THREE.Group();
    railGroup.position.set(r.x, 0, r.z);
    railGroup.rotation.y = r.yaw;

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(side * (r.width * 0.5 + 0.08), r.height * 0.5 + 0.05, 0);
      rail.rotation.x = slopePitch;
      railGroup.add(rail);
    }
    group.add(railGroup);
  }
}

function buildSkyArches(
  cfg: MapConfig,
  isNight: boolean,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  if (cfg.skyArches.length === 0) return;

  for (const arch of cfg.skyArches) {
    const archGroup = new THREE.Group();
    archGroup.position.set(arch.x, 0, arch.z);
    archGroup.rotation.y = arch.yaw;

    const pillarGeo = new THREE.BoxGeometry(1.8, arch.height, 1.8);
    const beamGeo = new THREE.BoxGeometry(arch.span + 2.2, 1.55, 2.1);
    const stripGeo = new THREE.BoxGeometry(arch.span + 2.4, 0.34, 2.25);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: arch.primaryColor,
      roughness: 0.42,
      metalness: 0.38,
    });
    const neonMat = new THREE.MeshStandardMaterial({
      color: arch.neonColor,
      emissive: arch.neonColor,
      emissiveIntensity: isNight ? 2.4 : 0.65,
      roughness: 0.2,
    });
    disposables.push(pillarGeo, beamGeo, stripGeo, bodyMat, neonMat);

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(pillarGeo, bodyMat);
      pillar.position.set(side * (arch.span * 0.5), arch.height * 0.5, 0);
      pillar.castShadow = true;
      archGroup.add(pillar);
    }

    const topBeam = new THREE.Mesh(beamGeo, bodyMat);
    topBeam.position.set(0, arch.height + 0.4, 0);
    topBeam.castShadow = true;
    const neonStrip = new THREE.Mesh(stripGeo, neonMat);
    neonStrip.position.set(0, arch.height - 0.18, 0);
    archGroup.add(topBeam, neonStrip);

    group.add(archGroup);
  }
}

function buildPavilionsLOD(
  cfg: MapConfig,
  isNight: boolean,
  isSnow: boolean,
  quality: GraphicsQuality,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  if (cfg.pavilions.length === 0) return;

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.65,
    metalness: 0.28,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: isSnow ? 0xe2e8f0 : 0x334155,
    roughness: 0.72,
    metalness: 0.22,
  });
  disposables.push(baseMat, roofMat);

  for (const pv of cfg.pavilions) {
    const accentMat = new THREE.MeshStandardMaterial({
      color: pv.accentColor,
      emissive: pv.accentColor,
      emissiveIntensity: isNight ? 2.0 : 0.42,
      roughness: 0.28,
    });
    disposables.push(accentMat);

    // High detail grandstand
    const hi = new THREE.Group();
    const hullGeo = new THREE.BoxGeometry(pv.width, pv.height * 0.62, pv.depth);
    const hull = new THREE.Mesh(hullGeo, baseMat);
    hull.position.y = pv.height * 0.31;
    hull.castShadow = quality !== 'low';
    hull.receiveShadow = true;

    const canopyGeo = new THREE.BoxGeometry(pv.width + 2.4, 1.1, pv.depth + 3.0);
    const canopy = new THREE.Mesh(canopyGeo, roofMat);
    canopy.position.set(0, pv.height, 0.8);
    canopy.rotation.x = 0.08;
    canopy.castShadow = quality !== 'low';

    const fasciaGeo = new THREE.BoxGeometry(pv.width + 2.6, 0.38, 0.35);
    const fascia = new THREE.Mesh(fasciaGeo, accentMat);
    fascia.position.set(0, pv.height - 0.15, pv.depth * 0.5 + 2.2);

    const tierGeo = new THREE.BoxGeometry(pv.width - 2, 0.85, 2.0);
    disposables.push(hullGeo, canopyGeo, fasciaGeo, tierGeo);
    for (let t = 0; t < 3; t++) {
      const tier = new THREE.Mesh(tierGeo, accentMat);
      tier.position.set(0, 1.4 + t * 1.1, pv.depth * 0.5 - 1.2 - t * 1.8);
      hi.add(tier);
    }
    hi.add(hull, canopy, fascia);

    // Low detail far LOD
    const lo = new THREE.Group();
    const loHull = new THREE.Mesh(hullGeo, baseMat);
    loHull.position.y = pv.height * 0.31;
    const loCanopy = new THREE.Mesh(canopyGeo, accentMat);
    loCanopy.position.set(0, pv.height, 0.8);
    lo.add(loHull, loCanopy);

    const lod = new THREE.LOD();
    lod.position.set(pv.x, 0, pv.z);
    lod.rotation.y = pv.yaw;
    lod.addLevel(hi, 0);
    lod.addLevel(lo, quality === 'low' ? 75 : 130);
    group.add(lod);
  }
}

function buildHorizonBackdrop(
  mapId: MapId,
  halfExtent: number,
  isNight: boolean,
  isSnow: boolean,
  quality: GraphicsQuality,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  // Subtle stadium horizon berm ring
  const bermRadius = halfExtent + 68;
  const bermGeo = new THREE.CylinderGeometry(bermRadius, bermRadius + 34, 13, 44, 1, true);
  const bermMat = new THREE.MeshStandardMaterial({
    color: isSnow ? 0xcad9e6 : isNight ? 0x1e2640 : 0x45505a,
    roughness: 0.94,
    side: THREE.BackSide,
  });
  disposables.push(bermGeo, bermMat);
  const berm = new THREE.Mesh(bermGeo, bermMat);
  berm.position.y = 6.0;
  group.add(berm);

  // Distant scenic mountain silhouettes (LOD-managed) around open_stunt & extreme_drift (and snowy Valhalla)
  if (mapId !== 'valhalla_azure' || isSnow || isNight) {
    const peakGeoHi = new THREE.ConeGeometry(34, 42, 7);
    const peakGeoLo = new THREE.ConeGeometry(34, 42, 4);
    const peakMat = new THREE.MeshStandardMaterial({
      color: isSnow ? 0xdbeafe : isNight ? 0x1e2948 : 0x526478,
      roughness: 0.9,
      flatShading: true,
    });
    const capGeo = new THREE.ConeGeometry(16, 17, 7);
    const capMat = new THREE.MeshStandardMaterial({
      color: isSnow ? 0xffffff : 0xe2e8f0,
      roughness: 0.82,
      flatShading: true,
    });
    disposables.push(peakGeoHi, peakGeoLo, peakMat, capGeo, capMat);

    const peakCount = quality === 'low' ? 8 : 14;
    for (let i = 0; i < peakCount; i++) {
      const ang = (i / peakCount) * Math.PI * 2 + 0.17;
      const dist = halfExtent + 108 + (i % 3) * 18;
      const scaleH = 0.78 + ((i * 37) % 10) * 0.06;

      const lod = new THREE.LOD();
      const hiGrp = new THREE.Group();
      const mHi = new THREE.Mesh(peakGeoHi, peakMat);
      mHi.position.y = 20;
      hiGrp.add(mHi);
      if (isSnow || mapId === 'open_stunt') {
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = 33;
        hiGrp.add(cap);
      }

      const loGrp = new THREE.Group();
      const mLo = new THREE.Mesh(peakGeoLo, peakMat);
      mLo.position.y = 20;
      loGrp.add(mLo);

      lod.addLevel(hiGrp, 0);
      lod.addLevel(loGrp, 180);
      lod.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      lod.scale.set(1.2, scaleH, 1.2);
      group.add(lod);
    }
  }
}
