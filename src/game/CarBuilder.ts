import * as THREE from 'three';
import { CarModelId, GraphicsQuality } from '../types/game';

export interface CarRig {
  root: THREE.Group;
  stuntPivot: THREE.Group;
  bodyGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  stripeMaterials: THREE.MeshStandardMaterial[];
  brakeLightMaterial: THREE.MeshStandardMaterial;
  drlMaterial: THREE.MeshStandardMaterial;
  headlightBeams: THREE.Mesh[];
  headlightSpot: THREE.SpotLight;
  setNightLights: (enabled: boolean, isLocal: boolean, quality: GraphicsQuality) => void;
  nitroFlameLeft: THREE.Mesh;
  nitroFlameRight: THREE.Mesh;
  nitroLight: THREE.PointLight;
  muzzleLocalPositions: THREE.Vector3[];
  muzzleFlashes: THREE.Object3D[];
  muzzleLight: THREE.PointLight;
  wheelPivots: {
    fl: THREE.Group;
    fr: THREE.Group;
    rl: THREE.Group;
    rr: THREE.Group;
  };
  wheelSpinners: THREE.Group[];
  dispose: () => void;
}

type RimStyle = 'yspoke' | 'fivestar' | 'turbine' | 'mesh10' | 'disc';

interface ModelProportions {
  lengthScale: number;
  widthHalf: number;
  roofHeight: number;
  hoodHeight: number;
  cabinShiftZ: number;
  cabinLengthScale: number;
  noseDrop: number;
  wingHeight: number;
  wingWidth: number;
  fenderArchHump: number;
  rearFenderHump: number;
  doorChannelDepth: number;
  noseTaperPower: number;
  caliperColor: number;
  rimColor: number;
  rimStyle: RimStyle;
  hasRearWing: boolean;
  hasDucktail: boolean;
  seatColor: number;
  roofType: 'paint' | 'carbon' | 'canopy';
  paintMetalness: number;
  paintRoughness: number;
}

const MODEL_PROPORTIONS: Record<CarModelId, ModelProportions> = {
  // 0. Yellow Mid-Engine Drift Supercar (Huracán / GT-R Wedge Reference)
  apex_gt: {
    lengthScale: 1.0,
    widthHalf: 1.02,
    roofHeight: 1.13,
    hoodHeight: 0.62,
    cabinShiftZ: 0.10,
    cabinLengthScale: 1.0,
    noseDrop: 0.37,
    wingHeight: 1.05,
    wingWidth: 1.88,
    fenderArchHump: 0.045,
    rearFenderHump: 0.055,
    doorChannelDepth: 0.055,
    noseTaperPower: 0.25,
    caliperColor: 0xef4444,
    rimColor: 0x2a2e38,
    rimStyle: 'yspoke',
    hasRearWing: true,
    hasDucktail: false,
    seatColor: 0x1e222a,
    roofType: 'paint',
    paintMetalness: 0.68,
    paintRoughness: 0.16,
  },
  // 1. Red Classic 288 GTO Racing Icon #12
  crimson_288: {
    lengthScale: 0.99,
    widthHalf: 1.02,
    roofHeight: 1.16,
    hoodHeight: 0.67,
    cabinShiftZ: 0.04,
    cabinLengthScale: 0.94,
    noseDrop: 0.44,
    wingHeight: 0.92,
    wingWidth: 1.82,
    fenderArchHump: 0.035,
    rearFenderHump: 0.06,
    doorChannelDepth: 0.045,
    noseTaperPower: 0.16,
    caliperColor: 0xfacc15,
    rimColor: 0xd8dee6,
    rimStyle: 'fivestar',
    hasRearWing: false,
    hasDucktail: true,
    seatColor: 0x1d4ed8, // Signature Sparco racing blue seats seen in 288 reference
    roofType: 'paint',
    paintMetalness: 0.46,
    paintRoughness: 0.18,
  },
  // 2. Blue Luxury Hypercar (Valhalla Reference)
  azure_vanquish: {
    lengthScale: 1.03,
    widthHalf: 1.04,
    roofHeight: 1.12,
    hoodHeight: 0.56,
    cabinShiftZ: -0.05,
    cabinLengthScale: 0.96,
    noseDrop: 0.36,
    wingHeight: 0.94,
    wingWidth: 1.76,
    fenderArchHump: 0.17,
    rearFenderHump: 0.15,
    doorChannelDepth: 0.11,
    noseTaperPower: 0.22,
    caliperColor: 0x38bdf8,
    rimColor: 0xdbe2ea,
    rimStyle: 'turbine',
    hasRearWing: false,
    hasDucktail: true,
    seatColor: 0x141820,
    roofType: 'carbon',
    paintMetalness: 0.76,
    paintRoughness: 0.14,
  },
  // 3. Lime-Emerald V12 GT Coupe (Vantage Reference)
  verdant_v12: {
    lengthScale: 1.05,
    widthHalf: 1.02,
    roofHeight: 1.18,
    hoodHeight: 0.72,
    cabinShiftZ: -0.28,
    cabinLengthScale: 0.92,
    noseDrop: 0.42,
    wingHeight: 0.99,
    wingWidth: 1.82,
    fenderArchHump: 0.095,
    rearFenderHump: 0.085,
    doorChannelDepth: 0.075,
    noseTaperPower: 0.20,
    caliperColor: 0x84cc16,
    rimColor: 0x2f3540,
    rimStyle: 'mesh10',
    hasRearWing: true,
    hasDucktail: false,
    seatColor: 0x181b22,
    roofType: 'carbon',
    paintMetalness: 0.72,
    paintRoughness: 0.15,
  },
  // 4. Pearl White & Navy Endurance Hypercar (Aspark Owl SP600 Reference)
  owl_sp600: {
    lengthScale: 1.06,
    widthHalf: 1.06,
    roofHeight: 1.05,
    hoodHeight: 0.46,
    cabinShiftZ: 0.14,
    cabinLengthScale: 0.90,
    noseDrop: 0.30,
    wingHeight: 1.04,
    wingWidth: 2.00,
    fenderArchHump: 0.25,
    rearFenderHump: 0.21,
    doorChannelDepth: 0.095,
    noseTaperPower: 0.26,
    caliperColor: 0xf97316,
    rimColor: 0x1e3a8a,
    rimStyle: 'disc',
    hasRearWing: true,
    hasDucktail: false,
    seatColor: 0x111827,
    roofType: 'canopy',
    paintMetalness: 0.35,
    paintRoughness: 0.18,
  },
};

function createTireTreadTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, w, h);

  // Circumferential rain grooves
  ctx.fillStyle = '#090a0d';
  ctx.fillRect(w * 0.27, 0, 8, h);
  ctx.fillRect(w * 0.48, 0, 6, h);
  ctx.fillRect(w * 0.69, 0, 8, h);

  // Directional V-tread sipes
  ctx.strokeStyle = '#0b0c10';
  ctx.lineWidth = 6;
  for (let y = -20; y < h + 20; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y + 10);
    ctx.lineTo(w * 0.44, y);
    ctx.lineTo(w * 0.56, y);
    ctx.lineTo(w, y + 10);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  return tex;
}

function createCarbonFiberTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#15171c';
  ctx.fillRect(0, 0, size, size);

  const step = 8;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const shift = ((x / step + y / step) % 2) === 0;
      ctx.fillStyle = shift ? '#242730' : '#111318';
      ctx.fillRect(x, y, step - 1, step - 1);
      ctx.fillStyle = shift ? '#2e323d' : '#181a20';
      ctx.fillRect(x + 1, y + 1, step - 4, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createGrilleMeshTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07080b';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#1e222a';
  ctx.lineWidth = 2;
  const r = 8;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let row = -1; row < size / dy + 2; row++) {
    for (let col = -1; col < size / dx + 2; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * r * 0.72;
        const py = cy + Math.sin(a) * r * 0.72;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  return tex;
}

function createLicensePlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 28, 64);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(14, 24, 6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px Orbitron, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DRIFT 01', 142, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNumberRoundelTexture(numStr: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = '900 118px Orbitron, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, size / 2, size / 2 + 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSp600DecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 96);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 italic 54px Orbitron, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SP600', 128, 54);

  ctx.fillStyle = '#f97316';
  ctx.fillRect(36, 14, 184, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function wheelArchLift(z: number, axleZ: number, archRadius: number): number {
  const dz = Math.abs(z - axleZ);
  if (dz >= archRadius) return 0;
  return Math.sqrt(Math.max(0, archRadius * archRadius - dz * dz)) * 0.96;
}

interface BodyStationProfile {
  z: number;
  zNorm: number;
  t: number;
  halfW: number;
  sillY: number;
  outerSillY: number;
  lowerFlankY: number;
  midFlankY: number;
  midFlankX: number;
  beltY: number;
  shoulderW: number;
  fenderCrestW: number;
  fenderCrestY: number;
  innerHoodW: number;
  centerDeckY: number;
}

function evaluateBodyProfile(
  p: ModelProportions,
  modelId: CarModelId,
  z: number
): BodyStationProfile {
  const frontAxleZ = 1.42 * p.lengthScale;
  const rearAxleZ = -1.38 * p.lengthScale;
  const archR = 0.455;

  const zNorm = z / p.lengthScale;
  const t = Math.max(0, Math.min(1, (zNorm + 2.28) / 4.60));

  // Nose & Tail planform taper
  const noseTaper =
    t > 0.82 ? 1 - Math.pow((t - 0.82) / 0.18, 1.75) * p.noseTaperPower : 1;
  const tailTaper =
    t < 0.09 ? 1 - Math.pow((0.09 - t) / 0.09, 1.65) * 0.11 : 1;

  // Muscular wheel haunch flares + side door pinch
  const frontFlare = Math.exp(-Math.pow((z - frontAxleZ) / 0.44, 2)) * 0.075;
  const rearFlare = Math.exp(-Math.pow((z - rearAxleZ) / 0.48, 2)) * 0.105;
  const doorPinch =
    Math.exp(-Math.pow((zNorm - 0.02) / 0.54, 2)) * p.doorChannelDepth;

  const halfW =
    p.widthHalf * noseTaper * tailTaper + frontFlare + rearFlare - doorPinch;

  // True circular wheel-arch cutaway height along outer sill
  const fArch = wheelArchLift(z, frontAxleZ, archR);
  const rArch = wheelArchLift(z, rearAxleZ, archR);
  const archY = Math.max(fArch, rArch);

  // Rocker sill ground clearance (with front splitter rake & rear diffuser kickup)
  const sillY =
    0.165 +
    (t > 0.88 ? (t - 0.88) * 0.42 : 0) +
    (t < 0.10 ? (0.10 - t) * 1.15 : 0);
  const outerSillY = sillY + Math.max(0.015, archY);

  // Sculpted arched fender crowns (signature of Valhalla & SP600, crisp on 288/Apex)
  const frontFenderSwell =
    Math.exp(-Math.pow((z - frontAxleZ) / 0.50, 2)) * p.fenderArchHump;
  const rearFenderSwell =
    Math.exp(-Math.pow((z - rearAxleZ) / 0.56, 2)) * p.rearFenderHump;

  // Beltline elevation
  let beltY = 0.71 + rearFenderSwell * 0.65;
  if (zNorm < -0.45) {
    const rt = Math.min(1, (-0.45 - zNorm) / 1.83);
    beltY =
      0.71 +
      Math.sin(rt * Math.PI * 0.68) * (modelId === 'crimson_288' ? 0.11 : 0.15) +
      rearFenderSwell * 0.65;
  } else if (zNorm > 0.62) {
    const ft = Math.min(1, (zNorm - 0.62) / 1.70);
    beltY =
      0.71 -
      Math.pow(ft, 1.32) * (0.71 - p.noseDrop) +
      frontFenderSwell * 0.72;
  }

  // Center hood / rear deck elevation
  let centerDeckY = beltY + 0.03;
  if (zNorm > 0.68) {
    const ft = Math.min(1, (zNorm - 0.68) / 1.64);
    centerDeckY =
      p.hoodHeight - Math.pow(ft, 1.28) * (p.hoodHeight - (p.noseDrop - 0.04));
    if (modelId === 'verdant_v12') {
      // Long muscular V12 power bulge along central hood
      const bulge = Math.sin(Math.min(1, ft * 1.15) * Math.PI) * 0.035;
      centerDeckY += bulge;
    }
  } else if (zNorm < -0.55) {
    centerDeckY = beltY + (modelId === 'crimson_288' ? 0.005 : 0.02);
  }

  // Side undercut crease depth (deeper on Valhalla / Vantage / Apex)
  const sideUndercut =
    Math.exp(-Math.pow((zNorm - 0.05) / 0.62, 2)) *
    (modelId === 'azure_vanquish' ? 0.08 : modelId === 'verdant_v12' ? 0.055 : 0.035);

  const shoulderW = halfW * (zNorm > 0.82 ? 0.84 : 0.90);
  const fenderCrestW = halfW * 0.68;
  const innerHoodW = halfW * 0.36;

  const fenderCrestY =
    Math.max(beltY + 0.015, centerDeckY + 0.02) +
    frontFenderSwell * 0.85 +
    rearFenderSwell * 0.78;

  const midFlankY = Math.max(outerSillY + 0.06, (outerSillY + beltY) * 0.56);
  const lowerFlankY = Math.max(outerSillY + 0.03, sillY + 0.24);
  const midFlankX = halfW * (1.0 - sideUndercut);

  return {
    z,
    zNorm,
    t,
    halfW,
    sillY,
    outerSillY,
    lowerFlankY,
    midFlankY,
    midFlankX,
    beltY,
    shoulderW,
    fenderCrestW,
    fenderCrestY,
    innerHoodW,
    centerDeckY,
  };
}

function sampleDeckHeightAt(
  p: ModelProportions,
  modelId: CarModelId,
  z: number,
  absX: number
): number {
  const s = evaluateBodyProfile(p, modelId, z);
  if (absX <= s.innerHoodW) {
    const u = s.innerHoodW > 0.001 ? absX / s.innerHoodW : 0;
    return s.centerDeckY * (1 - u) + (s.centerDeckY + 0.012) * u;
  }
  if (absX <= s.fenderCrestW) {
    const u = (absX - s.innerHoodW) / Math.max(0.01, s.fenderCrestW - s.innerHoodW);
    return (s.centerDeckY + 0.012) * (1 - u) + s.fenderCrestY * u;
  }
  const u = Math.min(1, (absX - s.fenderCrestW) / Math.max(0.01, s.shoulderW - s.fenderCrestW));
  return s.fenderCrestY * (1 - u) + s.beltY * u;
}

function createHoodStripeGeometry(
  p: ModelProportions,
  modelId: CarModelId,
  xCenter: number,
  halfStripeW: number
): THREE.BufferGeometry {
  const zList = [1.02, 1.24, 1.46, 1.68, 1.90, 2.08].map((z) => z * p.lengthScale);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < zList.length; i++) {
    const z = zList[i];
    const xL = xCenter - halfStripeW;
    const xR = xCenter + halfStripeW;
    const yL = sampleDeckHeightAt(p, modelId, z, Math.abs(xL)) + 0.006;
    const yR = sampleDeckHeightAt(p, modelId, z, Math.abs(xR)) + 0.006;
    const t = i / (zList.length - 1);
    positions.push(xL, yL, z, xR, yR, z);
    uvs.push(0, t, 1, t);
  }
  for (let i = 0; i < zList.length - 1; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createRoofStripeGeometry(
  p: ModelProportions,
  xCenter: number,
  halfStripeW: number
): THREE.BufferGeometry {
  const s = p.cabinShiftZ;
  const ls = p.cabinLengthScale;
  const zStations = [
    { z: -0.82 * ls + s, y: p.roofHeight - 0.025 },
    { z: -0.52 * ls + s, y: p.roofHeight + 0.018 },
    { z: -0.15 * ls + s, y: p.roofHeight + 0.028 },
    { z: 0.22 * ls + s, y: p.roofHeight + 0.008 },
    { z: 0.42 * ls + s, y: p.roofHeight - 0.026 },
  ];
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < zStations.length; i++) {
    const st = zStations[i];
    const t = i / (zStations.length - 1);
    positions.push(
      xCenter - halfStripeW,
      st.y + 0.006,
      st.z,
      xCenter + halfStripeW,
      st.y + 0.006,
      st.z
    );
    uvs.push(0, t, 1, t);
  }
  for (let i = 0; i < zStations.length - 1; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-resolution 30-station sculpted sports car body coachwork with real wheel arch cutouts,
 * fender swells, door side channels, tapered nose/tail, and recessed bumper valances.
 */
function createSculptedBodyGeometry(
  p: ModelProportions,
  modelId: CarModelId
): THREE.BufferGeometry {
  const zStations = [
    -2.28, -2.20, -2.08, -1.94, -1.80, -1.66, -1.52, -1.38, -1.24, -1.08,
    -0.90, -0.68, -0.44, -0.18, 0.08, 0.34, 0.58, 0.80, 0.98, 1.14,
    1.28, 1.42, 1.56, 1.70, 1.84, 1.98, 2.10, 2.20, 2.27, 2.32,
  ].map((z) => z * p.lengthScale);

  const ringCount = 17;
  const numStations = zStations.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < numStations; i++) {
    const s = evaluateBodyProfile(p, modelId, zStations[i]);

    // 17-point cross-section (right +X -> top -> left -X)
    const ringPts: Array<[number, number]> = [
      [0, s.sillY],
      [s.halfW * 0.72, s.sillY + 0.015],
      [s.halfW * 0.94, s.outerSillY],
      [s.halfW * 1.0, s.lowerFlankY],
      [s.midFlankX, s.midFlankY],
      [s.shoulderW, s.beltY],
      [s.fenderCrestW, s.fenderCrestY],
      [s.innerHoodW, s.centerDeckY + 0.012],
      [0, s.centerDeckY],
      [-s.innerHoodW, s.centerDeckY + 0.012],
      [-s.fenderCrestW, s.fenderCrestY],
      [-s.shoulderW, s.beltY],
      [-s.midFlankX, s.midFlankY],
      [-s.halfW * 1.0, s.lowerFlankY],
      [-s.halfW * 0.94, s.outerSillY],
      [-s.halfW * 0.72, s.sillY + 0.015],
      [0, s.sillY],
    ];

    for (let j = 0; j < ringCount; j++) {
      positions.push(ringPts[j][0], ringPts[j][1], s.z);
      uvs.push(j / (ringCount - 1), s.t);
    }
  }

  for (let i = 0; i < numStations - 1; i++) {
    for (let j = 0; j < ringCount - 1; j++) {
      const a = i * ringCount + j;
      const b = (i + 1) * ringCount + j;
      const c = (i + 1) * ringCount + (j + 1);
      const d = i * ringCount + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Rear face cap
  const rearCenterIdx = positions.length / 3;
  positions.push(0, 0.46, zStations[0] - 0.01);
  uvs.push(0.5, 0);
  for (let j = 0; j < ringCount - 1; j++) {
    indices.push(rearCenterIdx, j, j + 1);
  }

  // Front nose cap
  const frontStart = (numStations - 1) * ringCount;
  const frontCenterIdx = positions.length / 3;
  positions.push(0, p.noseDrop - 0.05, zStations[numStations - 1] + 0.015);
  uvs.push(0.5, 1);
  for (let j = 0; j < ringCount - 1; j++) {
    indices.push(frontCenterIdx, frontStart + j + 1, frontStart + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth teardrop/coupe glass canopy greenhouse tailored per vehicle
 */
function createSculptedCabinGeometry(p: ModelProportions): THREE.BufferGeometry {
  const s = p.cabinShiftZ;
  const ls = p.cabinLengthScale;
  const stations: Array<{ z: number; yBase: number; yTop: number; wBase: number; wTop: number }> = [
    { z: -1.66 * ls + s, yBase: 0.76, yTop: 0.79, wBase: 0.65, wTop: 0.48 },
    { z: -1.24 * ls + s, yBase: 0.75, yTop: p.roofHeight - 0.14, wBase: 0.75, wTop: 0.56 },
    { z: -0.70 * ls + s, yBase: 0.74, yTop: p.roofHeight - 0.01, wBase: 0.78, wTop: 0.60 },
    { z: -0.15 * ls + s, yBase: 0.73, yTop: p.roofHeight, wBase: 0.78, wTop: 0.60 },
    { z: 0.35 * ls + s, yBase: 0.71, yTop: p.roofHeight - 0.025, wBase: 0.75, wTop: 0.57 },
    { z: 0.84 * ls + s, yBase: 0.66, yTop: p.roofHeight - 0.24, wBase: 0.71, wTop: 0.53 },
    { z: 1.20 * ls + s, yBase: 0.61, yTop: 0.64, wBase: 0.64, wTop: 0.46 },
  ];

  const ringCount = 9;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const t = i / (stations.length - 1);
    const pts: Array<[number, number]> = [
      [0, st.yBase - 0.05],
      [st.wBase, st.yBase],
      [st.wTop, st.yTop - 0.015],
      [st.wTop * 0.48, st.yTop + 0.018],
      [0, st.yTop + 0.026],
      [-st.wTop * 0.48, st.yTop + 0.018],
      [-st.wTop, st.yTop - 0.015],
      [-st.wBase, st.yBase],
      [0, st.yBase - 0.05],
    ];
    for (let j = 0; j < ringCount; j++) {
      positions.push(pts[j][0], pts[j][1], st.z);
      uvs.push(j / (ringCount - 1), t);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < ringCount - 1; j++) {
      const a = i * ringCount + j;
      const b = (i + 1) * ringCount + j;
      const c = (i + 1) * ringCount + (j + 1);
      const d = i * ringCount + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved roof & pillar cap mesh hugging the top of the glass canopy seamlessly
 */
function createRoofCapGeometry(p: ModelProportions): THREE.BufferGeometry {
  const s = p.cabinShiftZ;
  const ls = p.cabinLengthScale;
  const stations = [
    { z: -0.92 * ls + s, y: p.roofHeight - 0.05, w: 0.59 },
    { z: -0.58 * ls + s, y: p.roofHeight + 0.004, w: 0.61 },
    { z: -0.15 * ls + s, y: p.roofHeight + 0.014, w: 0.61 },
    { z: 0.28 * ls + s, y: p.roofHeight - 0.008, w: 0.58 },
    { z: 0.48 * ls + s, y: p.roofHeight - 0.05, w: 0.56 },
  ];

  const ringCount = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const t = i / (stations.length - 1);
    const pts: Array<[number, number]> = [
      [st.w, st.y - 0.024],
      [st.w * 0.52, st.y + 0.012],
      [0, st.y + 0.024],
      [-st.w * 0.52, st.y + 0.012],
      [-st.w, st.y - 0.024],
      [-st.w * 0.65, st.y - 0.042],
      [st.w * 0.65, st.y - 0.042],
    ];
    for (let j = 0; j < ringCount; j++) {
      positions.push(pts[j][0], pts[j][1], st.z);
      uvs.push(j / (ringCount - 1), t);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < ringCount - 1; j++) {
      const a = i * ringCount + j;
      const b = (i + 1) * ringCount + j;
      const c = (i + 1) * ringCount + (j + 1);
      const d = i * ringCount + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted cockpit interior (seats, dash, steering wheel) + A/B/C pillars
 */
function buildCabinDetails(
  modelId: CarModelId,
  p: ModelProportions,
  bodyGroup: THREE.Group,
  paintMat: THREE.Material,
  carbonMat: THREE.Material,
  matteTrimMat: THREE.Material,
  seatMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): void {
  const s = p.cabinShiftZ;
  const ls = p.cabinLengthScale;

  // 1. Sculpted Roof Cap
  const roofCapGeo = createRoofCapGeometry(p);
  geometries.push(roofCapGeo);
  const roofMat = p.roofType === 'paint' ? paintMat : carbonMat;
  const roofCap = new THREE.Mesh(roofCapGeo, roofMat);
  roofCap.castShadow = true;
  bodyGroup.add(roofCap);

  // 2. Angled A-Pillars framing windshield
  const aPillarMat =
    modelId === 'crimson_288' || p.roofType !== 'paint' ? matteTrimMat : paintMat;
  const pillarGeo = new THREE.CylinderGeometry(0.028, 0.036, 0.92 * ls, 8);
  geometries.push(pillarGeo);
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(pillarGeo, aPillarMat);
    aPillar.position.set(
      side * 0.61,
      (p.roofHeight + 0.64) * 0.5 + 0.02,
      0.82 * ls + s
    );
    aPillar.rotation.x = 1.06;
    aPillar.rotation.z = side * 0.14;
    bodyGroup.add(aPillar);
  }

  // 3. C-Pillars / Buttresses sweeping back into rear deck
  const cPillarMat = modelId === 'verdant_v12' || modelId === 'azure_vanquish' ? matteTrimMat : paintMat;
  const cPillarGeo = new THREE.BoxGeometry(0.09, 0.06, 0.98 * ls);
  geometries.push(cPillarGeo);
  for (const side of [-1, 1]) {
    const cPillar = new THREE.Mesh(cPillarGeo, cPillarMat);
    cPillar.position.set(
      side * 0.60,
      (p.roofHeight + 0.78) * 0.5 - 0.01,
      -1.08 * ls + s
    );
    cPillar.rotation.x = -0.35;
    cPillar.rotation.y = side * -0.10;
    cPillar.castShadow = true;
    bodyGroup.add(cPillar);
  }

  // 4. B-Pillar divider strips
  const bPillarGeo = new THREE.BoxGeometry(0.03, 0.34, 0.07);
  geometries.push(bPillarGeo);
  for (const side of [-1, 1]) {
    const bPillar = new THREE.Mesh(bPillarGeo, matteTrimMat);
    bPillar.position.set(side * 0.68, p.roofHeight - 0.18, -0.18 * ls + s);
    bPillar.rotation.z = side * 0.42;
    bodyGroup.add(bPillar);
  }

  // 5. Cockpit Interior (Dashboard + Steering Wheel + Racing Bucket Seats)
  const dashGeo = new THREE.BoxGeometry(1.18, 0.18, 0.36);
  const wheelRimGeo = new THREE.TorusGeometry(0.14, 0.022, 8, 18);
  const seatBackGeo = new THREE.BoxGeometry(0.42, 0.50, 0.12);
  const seatHeadGeo = new THREE.BoxGeometry(0.24, 0.18, 0.10);
  geometries.push(dashGeo, wheelRimGeo, seatBackGeo, seatHeadGeo);

  const dash = new THREE.Mesh(dashGeo, matteTrimMat);
  dash.position.set(0, 0.66, 0.54 * ls + s);
  bodyGroup.add(dash);

  const steeringWheel = new THREE.Mesh(wheelRimGeo, carbonMat);
  steeringWheel.position.set(0.32, 0.76, 0.36 * ls + s);
  steeringWheel.rotation.x = -0.32;
  bodyGroup.add(steeringWheel);

  for (const sx of [-0.32, 0.32]) {
    const seatBack = new THREE.Mesh(seatBackGeo, seatMat);
    seatBack.position.set(sx, 0.76, -0.18 * ls + s);
    seatBack.rotation.x = -0.26;
    bodyGroup.add(seatBack);

    const headrest = new THREE.Mesh(seatHeadGeo, seatMat);
    headrest.position.set(sx, 0.99, -0.25 * ls + s);
    headrest.rotation.x = -0.18;
    bodyGroup.add(headrest);
  }
}

function buildRealisticWheel(
  radius: number,
  width: number,
  isLeftSide: boolean,
  rimStyle: RimStyle,
  tireMat: THREE.Material,
  sidewallMat: THREE.Material,
  rimMat: THREE.Material,
  chromeMat: THREE.Material,
  rotorMat: THREE.Material,
  caliperMat: THREE.Material,
  accentRingMat: THREE.Material,
  disposables: THREE.BufferGeometry[]
): { spinner: THREE.Group; caliper: THREE.Mesh } {
  const spinner = new THREE.Group();

  const rInner = radius * 0.68;
  const rMid = radius * 0.89;
  const halfW = width * 0.5;
  const lathePts = [
    new THREE.Vector2(rInner, -halfW * 0.92),
    new THREE.Vector2(rMid, -halfW),
    new THREE.Vector2(radius, -halfW * 0.78),
    new THREE.Vector2(radius, halfW * 0.78),
    new THREE.Vector2(rMid, halfW),
    new THREE.Vector2(rInner, halfW * 0.92),
  ];
  const tireGeo = new THREE.LatheGeometry(lathePts, 32);
  tireGeo.rotateZ(Math.PI / 2);
  disposables.push(tireGeo);

  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  spinner.add(tireMesh);

  const lipSign = isLeftSide ? 1 : -1;
  const lipGeo = new THREE.TorusGeometry(radius * 0.70, 0.022, 10, 32);
  lipGeo.rotateY(Math.PI / 2);
  disposables.push(lipGeo);
  const lip = new THREE.Mesh(
    lipGeo,
    rimStyle === 'disc'
      ? accentRingMat
      : rimStyle === 'fivestar' || rimStyle === 'mesh10'
        ? chromeMat
        : sidewallMat
  );
  lip.position.x = lipSign * halfW * 0.85;
  spinner.add(lip);

  const barrelGeo = new THREE.CylinderGeometry(
    rInner,
    rInner * 0.94,
    width * 0.86,
    28,
    1,
    true
  );
  barrelGeo.rotateZ(Math.PI / 2);
  disposables.push(barrelGeo);
  const barrel = new THREE.Mesh(barrelGeo, rimMat);
  spinner.add(barrel);

  const faceX = lipSign * halfW * 0.58;

  if (rimStyle === 'disc') {
    // Aspark Owl SP600 aerodynamic covered wheel disc with central lock nut
    const discGeo = new THREE.CylinderGeometry(rInner * 0.98, rInner * 0.98, 0.04, 32);
    discGeo.rotateZ(Math.PI / 2);
    disposables.push(discGeo);
    const disc = new THREE.Mesh(discGeo, rimMat);
    disc.position.x = faceX * 1.15;
    spinner.add(disc);
  } else if (rimStyle === 'fivestar') {
    // 288 GTO deep-dish 5-star alloy rim with stepped lip and perimeter bolts
    const spokeLen = rInner * 0.94;
    const spokeGeo = new THREE.BoxGeometry(0.036, spokeLen, 0.068);
    const boltGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.02, 6);
    boltGeo.rotateZ(Math.PI / 2);
    disposables.push(spokeGeo, boltGeo);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(
        faceX * 0.86,
        Math.cos(a) * (spokeLen * 0.48),
        Math.sin(a) * (spokeLen * 0.48)
      );
      spoke.rotation.x = -a;
      spinner.add(spoke);
    }
    for (let b = 0; b < 15; b++) {
      const a = (b * Math.PI * 2) / 15;
      const bolt = new THREE.Mesh(boltGeo, chromeMat);
      bolt.position.set(
        lipSign * halfW * 0.78,
        Math.cos(a) * (rInner * 0.88),
        Math.sin(a) * (rInner * 0.88)
      );
      spinner.add(bolt);
    }
  } else if (rimStyle === 'turbine') {
    // Valhalla 10-blade angled forged turbine spokes
    const spokeLen = rInner * 0.95;
    const spokeGeo = new THREE.BoxGeometry(0.028, spokeLen, 0.038);
    disposables.push(spokeGeo);
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(
        faceX * 0.98,
        Math.cos(a) * (spokeLen * 0.5),
        Math.sin(a) * (spokeLen * 0.5)
      );
      spoke.rotation.x = -a + 0.24;
      spoke.rotation.z = lipSign * -0.10;
      spinner.add(spoke);
    }
  } else {
    // 10-spoke Y-pattern / mesh forged alloy rim (Apex GT-R & Vantage Lime)
    const spokeLen = rInner * 0.95;
    const spokeGeo = new THREE.BoxGeometry(0.030, spokeLen, 0.024);
    disposables.push(spokeGeo);
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i * Math.PI * 2) / 5;
      for (const splay of [-0.21, 0.21]) {
        const spoke = new THREE.Mesh(spokeGeo, rimMat);
        const a = baseAngle + splay * 0.5;
        spoke.position.set(
          faceX,
          Math.cos(a) * (spokeLen * 0.5),
          Math.sin(a) * (spokeLen * 0.5)
        );
        spoke.rotation.x = -a + splay;
        spoke.rotation.z = lipSign * -0.14;
        spinner.add(spoke);
      }
    }
  }

  const hubGeo = new THREE.CylinderGeometry(radius * 0.18, radius * 0.20, 0.06, 16);
  hubGeo.rotateZ(Math.PI / 2);
  disposables.push(hubGeo);
  const hub = new THREE.Mesh(hubGeo, rimStyle === 'disc' ? chromeMat : rotorMat);
  hub.position.x = faceX * 1.12;
  spinner.add(hub);

  const rotorGeo = new THREE.CylinderGeometry(radius * 0.53, radius * 0.53, 0.024, 24);
  rotorGeo.rotateZ(Math.PI / 2);
  disposables.push(rotorGeo);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.x = lipSign * halfW * 0.10;
  spinner.add(rotor);

  const calGeo = new THREE.BoxGeometry(0.08, radius * 0.34, radius * 0.22);
  disposables.push(calGeo);
  const caliper = new THREE.Mesh(calGeo, caliperMat);
  caliper.position.set(lipSign * halfW * 0.16, radius * 0.22, -radius * 0.34);

  return { spinner, caliper };
}

/**
 * Builds sleek aerodynamic mounted Pulse Emitter pods per car model (non-violent arcade energy projector)
 */
function buildCarWeaponRig(
  modelId: CarModelId,
  p: ModelProportions,
  bodyGroup: THREE.Group,
  carbonAccentMat: THREE.Material,
  chromeMat: THREE.Material,
  accentMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): {
  muzzleLocalPositions: THREE.Vector3[];
  muzzleFlashes: THREE.Object3D[];
  muzzleLight: THREE.PointLight;
} {
  const muzzleLocalPositions: THREE.Vector3[] = [];
  const muzzleFlashes: THREE.Object3D[] = [];

  const coreConeGeo = new THREE.ConeGeometry(0.065, 0.36, 10, 1, true);
  coreConeGeo.translate(0, 0.18, 0);
  coreConeGeo.rotateX(Math.PI / 2);

  const outerConeGeo = new THREE.ConeGeometry(0.14, 0.58, 12, 1, true);
  outerConeGeo.translate(0, 0.29, 0);
  outerConeGeo.rotateX(Math.PI / 2);

  const pulseRingGeo = new THREE.TorusGeometry(0.11, 0.022, 8, 18);
  const starBladeGeo = new THREE.PlaneGeometry(0.36, 0.09);
  geometries.push(coreConeGeo, outerConeGeo, pulseRingGeo, starBladeGeo);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const starMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  materials.push(coreMat, outerMat, starMat);

  const podBaseGeo = new THREE.BoxGeometry(0.16, 0.075, 0.44);
  const finRailGeo = new THREE.BoxGeometry(0.032, 0.045, 0.34);
  const emitterRingGeo = new THREE.TorusGeometry(0.042, 0.012, 8, 16);
  const coilGeo = new THREE.BoxGeometry(0.065, 0.026, 0.36);
  geometries.push(podBaseGeo, finRailGeo, emitterRingGeo, coilGeo);

  const addPulsePod = (x: number, y: number, z: number, twinEmitters: boolean) => {
    const pod = new THREE.Group();
    pod.position.set(x, y, z);

    const housing = new THREE.Mesh(podBaseGeo, carbonAccentMat);
    housing.castShadow = true;
    pod.add(housing);

    if (twinEmitters) {
      for (const bx of [-0.040, 0.040]) {
        const rail = new THREE.Mesh(finRailGeo, chromeMat);
        rail.position.set(bx, 0.015, 0.16);
        pod.add(rail);
        const lens = new THREE.Mesh(emitterRingGeo, accentMat);
        lens.position.set(bx, 0.015, 0.35);
        pod.add(lens);
      }
    } else {
      const rail = new THREE.Mesh(finRailGeo, chromeMat);
      rail.position.set(0, 0.015, 0.16);
      pod.add(rail);
      const lens = new THREE.Mesh(emitterRingGeo, accentMat);
      lens.position.set(0, 0.015, 0.35);
      pod.add(lens);
    }

    const glowStrip = new THREE.Mesh(coilGeo, accentMat);
    glowStrip.position.set(0, 0.044, 0.04);
    pod.add(glowStrip);

    const flashGroup = new THREE.Group();
    flashGroup.position.set(0, 0.015, 0.38);

    const outerCone = new THREE.Mesh(outerConeGeo, outerMat);
    const pulseHalo = new THREE.Mesh(pulseRingGeo, starMat);
    pulseHalo.position.set(0, 0, 0.04);
    flashGroup.add(outerCone, pulseHalo);

    if (twinEmitters) {
      for (const bx of [-0.040, 0.040]) {
        const core = new THREE.Mesh(coreConeGeo, coreMat);
        core.position.set(bx, 0, 0);
        flashGroup.add(core);
      }
    } else {
      const core = new THREE.Mesh(coreConeGeo, coreMat);
      flashGroup.add(core);
    }

    for (let k = 0; k < 2; k++) {
      const blade = new THREE.Mesh(starBladeGeo, starMat);
      blade.position.set(0, 0, 0.04);
      blade.rotation.z = (k * Math.PI) / 2;
      flashGroup.add(blade);
    }

    flashGroup.visible = false;
    pod.add(flashGroup);
    muzzleFlashes.push(flashGroup);

    bodyGroup.add(pod);
    muzzleLocalPositions.push(new THREE.Vector3(x, y + 0.015, z + 0.42));
  };

  const mountPodAt = (x: number, z: number, twinEmitters: boolean) => {
    const surfaceY = sampleDeckHeightAt(p, modelId, z, Math.abs(x));
    addPulsePod(x, surfaceY + 0.032, z, twinEmitters);
  };

  if (modelId === 'owl_sp600') {
    mountPodAt(-0.44, 1.38 * p.lengthScale, false);
    mountPodAt(0.44, 1.38 * p.lengthScale, false);
    mountPodAt(-0.76, 1.15 * p.lengthScale, false);
    mountPodAt(0.76, 1.15 * p.lengthScale, false);
  } else if (modelId === 'crimson_288') {
    mountPodAt(-0.54, 1.18 * p.lengthScale, false);
    mountPodAt(0.54, 1.18 * p.lengthScale, false);
  } else if (modelId === 'azure_vanquish') {
    mountPodAt(-0.70, 1.16 * p.lengthScale, false);
    mountPodAt(0.70, 1.16 * p.lengthScale, false);
  } else if (modelId === 'verdant_v12') {
    mountPodAt(-0.52, 1.32 * p.lengthScale, true);
    mountPodAt(0.52, 1.32 * p.lengthScale, true);
  } else {
    mountPodAt(-0.58, 1.24 * p.lengthScale, true);
    mountPodAt(0.58, 1.24 * p.lengthScale, true);
  }

  const muzzleLight = new THREE.PointLight(0x38bdf8, 0, 12);
  muzzleLight.position.set(0, p.hoodHeight + 0.24, 1.98 * p.lengthScale);
  bodyGroup.add(muzzleLight);

  return { muzzleLocalPositions, muzzleFlashes, muzzleLight };
}

/**
 * Adds car-specific realistic front fascia, grilles, headlamps & splitters
 */
function buildFrontFascia(
  modelId: CarModelId,
  p: ModelProportions,
  bodyGroup: THREE.Group,
  paintMat: THREE.Material,
  carbonMat: THREE.Material,
  matteTrimMat: THREE.Material,
  grilleMat: THREE.Material,
  chromeMat: THREE.Material,
  glassMat: THREE.Material,
  drlMat: THREE.Material,
  orangeAccentMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): THREE.Mesh[] {
  const frontNoseZ = 2.25 * p.lengthScale;
  const headlightBeams: THREE.Mesh[] = [];

  const beamGeo = new THREE.ConeGeometry(1.15, 7.2, 16, 1, true);
  beamGeo.translate(0, -3.6, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: modelId === 'owl_sp600' ? 0xfef08a : 0xe0f2fe,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  geometries.push(beamGeo);
  materials.push(beamMat);

  for (const side of [-1, 1]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(side * 0.62, p.noseDrop + 0.06, frontNoseZ - 0.04);
    beam.rotation.x = -0.07;
    beam.visible = false;
    bodyGroup.add(beam);
    headlightBeams.push(beam);
  }

  const noseProf = evaluateBodyProfile(p, modelId, frontNoseZ);
  const splitterHalfW = Math.min(p.widthHalf * 0.94, noseProf.halfW * 1.03);

  // Front carbon splitter (every model except 288 uses carbon splitter; 288 uses body-color chin + matte bumper)
  const splitterGeo = new THREE.BoxGeometry(splitterHalfW * 2.0, 0.042, 0.34);
  const wingletGeo = new THREE.BoxGeometry(0.032, 0.11, 0.28);
  geometries.push(splitterGeo, wingletGeo);

  const splitter = new THREE.Mesh(
    splitterGeo,
    modelId === 'crimson_288' ? paintMat : carbonMat
  );
  splitter.position.set(0, 0.16, frontNoseZ - 0.02);
  bodyGroup.add(splitter);

  if (modelId !== 'crimson_288') {
    for (const side of [-1, 1]) {
      const winglet = new THREE.Mesh(wingletGeo, carbonMat);
      winglet.position.set(side * (splitterHalfW - 0.015), 0.205, frontNoseZ - 0.04);
      bodyGroup.add(winglet);
    }
  }

  if (modelId === 'crimson_288') {
    // Ferrari 288 GTO front: wrap-around black bumper bar, recessed slatted grille, QUAD rectangular fog/driving lamps, hood louvers
    const bumperBarGeo = new THREE.BoxGeometry(splitterHalfW * 1.96, 0.055, 0.16);
    const grilleBoxGeo = new THREE.BoxGeometry(1.48, 0.14, 0.10);
    const quadLampFrameGeo = new THREE.BoxGeometry(0.19, 0.095, 0.06);
    const quadLampGlassGeo = new THREE.BoxGeometry(0.17, 0.08, 0.04);
    const hoodLouverGeo = new THREE.BoxGeometry(0.32, 0.012, 0.042);
    const popUpSeamGeo = new THREE.BoxGeometry(0.28, 0.010, 0.24);
    geometries.push(
      bumperBarGeo,
      grilleBoxGeo,
      quadLampFrameGeo,
      quadLampGlassGeo,
      hoodLouverGeo,
      popUpSeamGeo
    );

    const bumperBar = new THREE.Mesh(bumperBarGeo, matteTrimMat);
    bumperBar.position.set(0, 0.42, frontNoseZ + 0.03);
    bodyGroup.add(bumperBar);

    const grille = new THREE.Mesh(grilleBoxGeo, grilleMat);
    grille.position.set(0, 0.31, frontNoseZ + 0.01);
    bodyGroup.add(grille);

    // 4 rectangular glass driving lamps across the grille (2 per side)
    for (const lx of [-0.58, -0.38, 0.38, 0.58]) {
      const frame = new THREE.Mesh(quadLampFrameGeo, matteTrimMat);
      frame.position.set(lx, 0.31, frontNoseZ + 0.04);
      const lamp = new THREE.Mesh(quadLampGlassGeo, drlMat);
      lamp.position.set(lx, 0.31, frontNoseZ + 0.055);
      bodyGroup.add(frame, lamp);
    }

    // Pop-up headlight lid outlines + slatted hood extraction louvers conforming to hood curvature
    for (const side of [-1, 1]) {
      const lidZ = frontNoseZ - 0.24;
      const lidY = sampleDeckHeightAt(p, modelId, lidZ, 0.60);
      const lid = new THREE.Mesh(popUpSeamGeo, matteTrimMat);
      lid.position.set(side * 0.60, lidY + 0.004, lidZ);
      lid.rotation.x = 0.22;
      bodyGroup.add(lid);

      for (let l = 0; l < 4; l++) {
        const lz = (1.34 + l * 0.11) * p.lengthScale;
        const ly = sampleDeckHeightAt(p, modelId, lz, 0.50);
        const louver = new THREE.Mesh(hoodLouverGeo, matteTrimMat);
        louver.position.set(side * 0.50, ly + 0.004, lz);
        louver.rotation.x = 0.19;
        bodyGroup.add(louver);
      }
    }
  } else if (modelId === 'verdant_v12') {
    // Aston Martin Vantage GT: Wide curved horizontal-slatted grille + swept-back teardrop LED projector headlights
    const grilleHousingGeo = new THREE.BoxGeometry(1.44, 0.24, 0.12);
    const grilleLipGeo = new THREE.BoxGeometry(1.50, 0.025, 0.14);
    const slatGeo = new THREE.BoxGeometry(1.38, 0.014, 0.04);
    const hlPodGeo = new THREE.SphereGeometry(0.18, 16, 12);
    hlPodGeo.scale(0.85, 0.36, 1.45);
    const hlLensGeo = new THREE.SphereGeometry(0.16, 14, 10);
    hlLensGeo.scale(0.78, 0.32, 1.35);
    geometries.push(grilleHousingGeo, grilleLipGeo, slatGeo, hlPodGeo, hlLensGeo);

    const grille = new THREE.Mesh(grilleHousingGeo, grilleMat);
    grille.position.set(0, 0.28, frontNoseZ + 0.015);
    bodyGroup.add(grille);

    const upperLip = new THREE.Mesh(grilleLipGeo, paintMat);
    upperLip.position.set(0, 0.40, frontNoseZ + 0.025);
    bodyGroup.add(upperLip);

    for (let s = 0; s < 5; s++) {
      const slat = new THREE.Mesh(slatGeo, chromeMat);
      slat.position.set(0, 0.20 + s * 0.040, frontNoseZ + 0.07);
      bodyGroup.add(slat);
    }

    for (const side of [-1, 1]) {
      const bezel = new THREE.Mesh(hlPodGeo, matteTrimMat);
      bezel.position.set(side * 0.67, p.noseDrop + 0.075, frontNoseZ - 0.26);
      bezel.rotation.set(0.24, side * -0.22, side * 0.18);
      bodyGroup.add(bezel);

      const projector = new THREE.Mesh(hlLensGeo, drlMat);
      projector.position.set(side * 0.67, p.noseDrop + 0.088, frontNoseZ - 0.24);
      projector.rotation.set(0.24, side * -0.22, side * 0.18);
      bodyGroup.add(projector);

      const clearCover = new THREE.Mesh(hlPodGeo, glassMat);
      clearCover.position.set(side * 0.67, p.noseDrop + 0.095, frontNoseZ - 0.23);
      clearCover.rotation.set(0.24, side * -0.22, side * 0.18);
      clearCover.scale.setScalar(1.04);
      bodyGroup.add(clearCover);
    }
  } else if (modelId === 'azure_vanquish') {
    // Aston Martin Valhalla: Wide sculpted dark aero intake mouth with diagonal strakes + flush teardrop headlights
    const mouthGeo = new THREE.BoxGeometry(1.42, 0.20, 0.14);
    const strakeGeo = new THREE.BoxGeometry(0.032, 0.21, 0.16);
    const hlBezelGeo = new THREE.SphereGeometry(0.16, 16, 12);
    hlBezelGeo.scale(0.82, 0.34, 1.35);
    const hlCoreGeo = new THREE.SphereGeometry(0.09, 12, 10);
    hlCoreGeo.scale(0.9, 0.45, 1.2);
    geometries.push(mouthGeo, strakeGeo, hlBezelGeo, hlCoreGeo);

    const mouth = new THREE.Mesh(mouthGeo, grilleMat);
    mouth.position.set(0, 0.26, frontNoseZ + 0.01);
    bodyGroup.add(mouth);

    for (const sx of [-0.46, 0.46]) {
      const strake = new THREE.Mesh(strakeGeo, carbonMat);
      strake.position.set(sx, 0.27, frontNoseZ + 0.05);
      strake.rotation.z = sx > 0 ? -0.35 : 0.35;
      bodyGroup.add(strake);
    }

    for (const side of [-1, 1]) {
      const bezel = new THREE.Mesh(hlBezelGeo, matteTrimMat);
      bezel.position.set(side * 0.69, p.noseDrop + 0.11, frontNoseZ - 0.28);
      bezel.rotation.set(0.22, side * -0.20, side * 0.24);
      bodyGroup.add(bezel);

      const core = new THREE.Mesh(hlCoreGeo, drlMat);
      core.position.set(side * 0.69, p.noseDrop + 0.125, frontNoseZ - 0.26);
      core.rotation.set(0.22, side * -0.20, side * 0.24);
      bodyGroup.add(core);
    }
  } else if (modelId === 'owl_sp600') {
    // Aspark Owl SP600: Low wide black aero mouth, center nose splitter fin, AMBER crescent Owl-eye headlights!
    const mouthGeo = new THREE.BoxGeometry(1.62, 0.18, 0.14);
    const centerFinGeo = new THREE.BoxGeometry(0.035, 0.16, 0.18);
    const eyeHousingGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16);
    eyeHousingGeo.scale(1.15, 1.0, 0.65);
    const crescentGeo = new THREE.TorusGeometry(0.105, 0.024, 8, 20, Math.PI * 1.45);
    geometries.push(mouthGeo, centerFinGeo, eyeHousingGeo, crescentGeo);

    const mouth = new THREE.Mesh(mouthGeo, grilleMat);
    mouth.position.set(0, 0.24, frontNoseZ + 0.01);
    bodyGroup.add(mouth);

    const noseFin = new THREE.Mesh(centerFinGeo, carbonMat);
    noseFin.position.set(0, 0.25, frontNoseZ + 0.06);
    bodyGroup.add(noseFin);

    for (const side of [-1, 1]) {
      const housing = new THREE.Mesh(eyeHousingGeo, matteTrimMat);
      housing.position.set(side * 0.72, p.noseDrop + 0.14, frontNoseZ - 0.28);
      housing.rotation.set(0.32, side * -0.28, side * 0.35);
      bodyGroup.add(housing);

      const crescent = new THREE.Mesh(crescentGeo, drlMat);
      crescent.position.set(side * 0.72, p.noseDrop + 0.155, frontNoseZ - 0.25);
      crescent.rotation.set(-Math.PI * 0.35, side * -0.25, side * 0.7);
      bodyGroup.add(crescent);

      // Subtle orange lower bumper pinstripe
      const lipTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.018, 0.08),
        orangeAccentMat
      );
      geometries.push(lipTrim.geometry);
      lipTrim.position.set(side * 0.56, 0.19, frontNoseZ + 0.04);
      bodyGroup.add(lipTrim);
    }
  } else {
    // apex_gt (Yellow Lamborghini Huracán-inspired): Dual-plane angular bumper intakes + Y-shaped LED DRLs
    const grilleGeo = new THREE.BoxGeometry(1.24, 0.16, 0.12);
    const intakeGeo = new THREE.BoxGeometry(0.38, 0.16, 0.14);
    const hlPodGeo = new THREE.BoxGeometry(0.40, 0.08, 0.22);
    const drlMainGeo = new THREE.BoxGeometry(0.36, 0.026, 0.14);
    const drlForkGeo = new THREE.BoxGeometry(0.14, 0.024, 0.08);
    geometries.push(grilleGeo, intakeGeo, hlPodGeo, drlMainGeo, drlForkGeo);

    const grille = new THREE.Mesh(grilleGeo, grilleMat);
    grille.position.set(0, 0.27, frontNoseZ + 0.01);
    bodyGroup.add(grille);

    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(intakeGeo, grilleMat);
      intake.position.set(side * 0.74, 0.29, frontNoseZ - 0.06);
      intake.rotation.y = side * -0.26;
      bodyGroup.add(intake);

      const hlPod = new THREE.Mesh(hlPodGeo, matteTrimMat);
      hlPod.position.set(side * 0.64, p.noseDrop + 0.08, frontNoseZ - 0.18);
      hlPod.rotation.set(0.24, side * -0.26, 0);
      bodyGroup.add(hlPod);

      const drlMain = new THREE.Mesh(drlMainGeo, drlMat);
      drlMain.position.set(side * 0.64, p.noseDrop + 0.095, frontNoseZ - 0.15);
      drlMain.rotation.set(0.24, side * -0.26, 0);
      bodyGroup.add(drlMain);

      const yBranch = new THREE.Mesh(drlForkGeo, drlMat);
      yBranch.position.set(side * 0.75, p.noseDrop + 0.115, frontNoseZ - 0.20);
      yBranch.rotation.set(0.24, side * -0.26, side * -0.55);
      bodyGroup.add(yBranch);
    }
  }

  return headlightBeams;
}

/**
 * Adds car-specific realistic rear fascia, taillights, exhausts, diffusers & spoilers
 */
function buildRearFascia(
  modelId: CarModelId,
  p: ModelProportions,
  bodyGroup: THREE.Group,
  paintMat: THREE.Material,
  stripeMat: THREE.Material,
  carbonMat: THREE.Material,
  matteTrimMat: THREE.Material,
  grilleMat: THREE.Material,
  chromeMat: THREE.Material,
  brakeLightMat: THREE.Material,
  plateMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): void {
  const rearTailZ = -2.24 * p.lengthScale;

  const rearFasciaGeo = new THREE.BoxGeometry(p.widthHalf * 1.74, 0.28, 0.11);
  const plateGeo = new THREE.PlaneGeometry(0.50, 0.125);
  const diffuserBaseGeo = new THREE.BoxGeometry(p.widthHalf * 1.66, 0.16, 0.28);
  const finGeo = new THREE.BoxGeometry(0.032, 0.19, 0.30);
  const exhaustGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.20, 16);
  exhaustGeo.rotateX(Math.PI / 2);
  geometries.push(rearFasciaGeo, plateGeo, diffuserBaseGeo, finGeo, exhaustGeo);

  const rearFascia = new THREE.Mesh(
    rearFasciaGeo,
    modelId === 'crimson_288' ? grilleMat : matteTrimMat
  );
  rearFascia.position.set(0, 0.62, rearTailZ);
  bodyGroup.add(rearFascia);

  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.position.set(0, 0.51, rearTailZ - 0.062);
  plateMesh.rotation.y = Math.PI;
  bodyGroup.add(plateMesh);

  if (modelId === 'crimson_288') {
    // Classic 4 circular Ferrari taillights (2 per side)
    const ringGeo = new THREE.TorusGeometry(0.072, 0.022, 10, 20);
    const coreGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.03, 16);
    coreGeo.rotateX(Math.PI / 2);
    geometries.push(ringGeo, coreGeo);
    for (const tx of [-0.70, -0.49, 0.49, 0.70]) {
      const ring = new THREE.Mesh(ringGeo, brakeLightMat);
      ring.position.set(tx, 0.66, rearTailZ - 0.055);
      bodyGroup.add(ring);

      const core = new THREE.Mesh(coreGeo, brakeLightMat);
      core.position.set(tx, 0.66, rearTailZ - 0.048);
      bodyGroup.add(core);
    }
  } else if (modelId === 'azure_vanquish' || modelId === 'verdant_v12') {
    // Sleek Aston-style continuous curved LED taillight blade
    const centerBarGeo = new THREE.BoxGeometry(1.36, 0.032, 0.07);
    const endLoopGeo = new THREE.BoxGeometry(0.24, 0.034, 0.08);
    geometries.push(centerBarGeo, endLoopGeo);

    const centerBar = new THREE.Mesh(centerBarGeo, brakeLightMat);
    centerBar.position.set(0, 0.69, rearTailZ - 0.046);
    bodyGroup.add(centerBar);

    for (const side of [-1, 1]) {
      const endLoop = new THREE.Mesh(endLoopGeo, brakeLightMat);
      endLoop.position.set(side * 0.74, 0.65, rearTailZ - 0.042);
      endLoop.rotation.z = side * 0.34;
      bodyGroup.add(endLoop);
    }
  } else {
    // Angular Y-shaped LED taillight clusters (Apex GT-R & SP600)
    const tlBarGeo = new THREE.BoxGeometry(0.46, 0.042, 0.08);
    const tlSlashGeo = new THREE.BoxGeometry(0.15, 0.030, 0.08);
    geometries.push(tlBarGeo, tlSlashGeo);
    for (const side of [-1, 1]) {
      const tl = new THREE.Mesh(tlBarGeo, brakeLightMat);
      tl.position.set(side * 0.61, 0.68, rearTailZ - 0.045);
      tl.rotation.y = side * 0.08;
      bodyGroup.add(tl);

      const ySlash = new THREE.Mesh(tlSlashGeo, brakeLightMat);
      ySlash.position.set(side * 0.72, 0.63, rearTailZ - 0.045);
      ySlash.rotation.z = side * 0.55;
      bodyGroup.add(ySlash);
    }
  }

  // Rear carbon diffuser & vertical fins
  const diffuser = new THREE.Mesh(diffuserBaseGeo, carbonMat);
  diffuser.position.set(0, 0.27, rearTailZ + 0.04);
  bodyGroup.add(diffuser);

  const finCountX = modelId === 'owl_sp600' ? [-0.56, -0.28, 0, 0.28, 0.56] : [-0.42, -0.14, 0.14, 0.42];
  for (const fx of finCountX) {
    const fin = new THREE.Mesh(finGeo, carbonMat);
    fin.position.set(fx, 0.26, rearTailZ - 0.02);
    bodyGroup.add(fin);
  }

  // Quad chrome exhausts (centered twin-pair on Valhalla, wide outboard quad on others)
  const exhaustXs =
    modelId === 'azure_vanquish' ? [-0.24, -0.11, 0.11, 0.24] : [-0.66, -0.53, 0.53, 0.66];
  for (const ex of exhaustXs) {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.position.set(ex, 0.28, rearTailZ - 0.06);
    bodyGroup.add(pipe);
  }

  // Rear Wing or Sculpted Ducktail Spoiler
  if (p.hasRearWing) {
    const wingBladeGeo = new THREE.BoxGeometry(p.wingWidth, 0.038, 0.28);
    const wingStrutGeo = new THREE.BoxGeometry(0.042, 0.24, 0.18);
    const wingEndplateGeo = new THREE.BoxGeometry(0.032, 0.18, 0.36);
    geometries.push(wingBladeGeo, wingStrutGeo, wingEndplateGeo);

    const wingZ = -1.96 * p.lengthScale;
    const wingBlade = new THREE.Mesh(wingBladeGeo, carbonMat);
    wingBlade.position.set(0, p.wingHeight, wingZ);
    wingBlade.rotation.x = 0.14;
    wingBlade.castShadow = true;
    bodyGroup.add(wingBlade);

    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(wingStrutGeo, carbonMat);
      strut.position.set(side * 0.44, p.wingHeight - 0.12, wingZ + 0.03);
      strut.rotation.x = -0.15;
      bodyGroup.add(strut);

      const plate = new THREE.Mesh(
        wingEndplateGeo,
        modelId === 'owl_sp600' ? stripeMat : carbonMat
      );
      plate.position.set(side * (p.wingWidth * 0.5), p.wingHeight - 0.01, wingZ);
      plate.rotation.y = side * 0.06;
      bodyGroup.add(plate);
    }
  } else if (p.hasDucktail) {
    const duckGeo = new THREE.BoxGeometry(p.wingWidth * 0.90, 0.085, 0.24);
    geometries.push(duckGeo);
    const duck = new THREE.Mesh(duckGeo, paintMat);
    duck.position.set(0, 0.85, -2.06 * p.lengthScale);
    duck.rotation.x = 0.34;
    duck.castShadow = true;
    bodyGroup.add(duck);
  }
}

export function buildSportsCar(
  modelId: CarModelId,
  paintHex: string,
  stripeHex: string,
  contactShadowTex: THREE.Texture,
  weaponColorHex = 0xfacc15
): CarRig {
  const p = MODEL_PROPORTIONS[modelId];
  const root = new THREE.Group();

  const stuntPivot = new THREE.Group();
  stuntPivot.position.y = 0.68;
  root.add(stuntPivot);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = -0.68;
  stuntPivot.add(bodyGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const tireTreadTex = createTireTreadTexture();
  const carbonTex = createCarbonFiberTexture();
  const grilleTex = createGrilleMeshTexture();
  const plateTex = createLicensePlateTexture();
  textures.push(tireTreadTex, carbonTex, grilleTex, plateTex);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintHex),
    metalness: p.paintMetalness,
    roughness: p.paintRoughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,
    envMapIntensity: 1.65,
  });

  const hasStripes = stripeHex !== 'none';
  const stripeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hasStripes ? stripeHex : paintHex),
    metalness: 0.35,
    roughness: 0.22,
    visible: hasStripes,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: carbonTex,
    color: 0xffffff,
    metalness: 0.25,
    roughness: 0.36,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });

  const grilleMat = new THREE.MeshStandardMaterial({
    map: grilleTex,
    color: 0xffffff,
    metalness: 0.2,
    roughness: 0.78,
  });

  const matteTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0e1015,
    metalness: 0.12,
    roughness: 0.84,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: p.seatColor,
    metalness: 0.05,
    roughness: 0.78,
  });

  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262932,
    metalness: 0.82,
    roughness: 0.28,
  });

  const weaponAccentMat = new THREE.MeshStandardMaterial({
    color: weaponColorHex,
    emissive: weaponColorHex,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1322,
    metalness: 0.12,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    opacity: 0.74,
    transparent: true,
    envMapIntensity: 1.85,
  });

  const drlMat = new THREE.MeshStandardMaterial({
    color: modelId === 'owl_sp600' ? 0xfacc15 : 0xffffff,
    emissive: modelId === 'owl_sp600' ? 0xf59e0b : 0xe6f4ff,
    emissiveIntensity: 2.8,
    roughness: 0.08,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1f1f,
    emissive: 0xdc2626,
    emissiveIntensity: 1.7,
    roughness: 0.14,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    metalness: 0.94,
    roughness: 0.11,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    map: tireTreadTex,
    color: 0x1b1d22,
    roughness: 0.88,
    metalness: 0.04,
  });

  const sidewallMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.74,
    metalness: 0.08,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: p.rimColor,
    metalness: 0.88,
    roughness: 0.17,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.86,
    roughness: 0.26,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: p.caliperColor,
    metalness: 0.55,
    roughness: 0.24,
  });

  const orangeAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.28,
    metalness: 0.45,
  });

  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.35,
    metalness: 0.1,
    emissive: 0xffffff,
    emissiveMap: plateTex,
    emissiveIntensity: 0.22,
  });

  materials.push(
    paintMat,
    stripeMat,
    carbonMat,
    grilleMat,
    matteTrimMat,
    seatMat,
    gunMetalMat,
    weaponAccentMat,
    glassMat,
    drlMat,
    brakeLightMat,
    chromeMat,
    tireMat,
    sidewallMat,
    rimMat,
    rotorMat,
    caliperMat,
    orangeAccentMat,
    plateMat
  );

  // 1. Sculpted Aerodynamic Coachwork Body Shell
  const bodyGeo = createSculptedBodyGeometry(p, modelId);
  geometries.push(bodyGeo);
  const mainBody = new THREE.Mesh(bodyGeo, paintMat);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyGroup.add(mainBody);

  // 2. Underbody Tray + Recessed Wheel-Well Liners + Sculpted Fender Arch Flare Lips
  const underTrayGeo = new THREE.BoxGeometry(p.widthHalf * 1.44, 0.11, 4.10 * p.lengthScale);
  const wheelWellGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.34, 20, 1, false, 0, Math.PI);
  wheelWellGeo.rotateZ(Math.PI / 2);
  wheelWellGeo.rotateX(Math.PI / 2);
  const archLipGeo = new THREE.TorusGeometry(0.455, 0.024, 8, 22, Math.PI);
  archLipGeo.rotateY(Math.PI / 2);
  geometries.push(underTrayGeo, wheelWellGeo, archLipGeo);

  const underTray = new THREE.Mesh(underTrayGeo, matteTrimMat);
  underTray.position.set(0, 0.20, 0);
  bodyGroup.add(underTray);

  const frontZ = 1.42 * p.lengthScale;
  const rearZ = -1.38 * p.lengthScale;
  const trackHalf = p.widthHalf - 0.13;

  for (const wz of [frontZ, rearZ]) {
    for (const side of [-1, 1]) {
      const liner = new THREE.Mesh(wheelWellGeo, matteTrimMat);
      liner.position.set(side * (trackHalf - 0.04), 0.37, wz);
      bodyGroup.add(liner);

      const archLip = new THREE.Mesh(
        archLipGeo,
        modelId === 'crimson_288' ? paintMat : carbonMat
      );
      archLip.position.set(side * (p.widthHalf - 0.02), 0.38, wz);
      bodyGroup.add(archLip);
    }
  }

  // 3. Sculpted Cabin Glass Greenhouse + Roof Cap + Pillars + Cockpit Interior
  const cabinGeo = createSculptedCabinGeometry(p);
  geometries.push(cabinGeo);
  const cabinGlass = new THREE.Mesh(cabinGeo, glassMat);
  cabinGlass.castShadow = true;
  bodyGroup.add(cabinGlass);

  buildCabinDetails(
    modelId,
    p,
    bodyGroup,
    paintMat,
    carbonMat,
    matteTrimMat,
    seatMat,
    geometries
  );

  // 4. Car-Specific Engine Deck, Roof Scoops & Iconic Body Graphics
  if (modelId === 'apex_gt') {
    // Mid-engine louvered glass decklid
    const louverGeo = new THREE.BoxGeometry(0.88, 0.022, 0.11);
    geometries.push(louverGeo);
    for (let i = 0; i < 4; i++) {
      const louver = new THREE.Mesh(louverGeo, carbonMat);
      louver.position.set(0, 0.83 + (3 - i) * 0.036, -1.44 + i * 0.18 + p.cabinShiftZ * 0.45);
      louver.rotation.x = 0.22;
      bodyGroup.add(louver);
    }
  } else if (modelId === 'crimson_288') {
    // #12 Circular racing roundels on hood and doors (surface-conformal + polygonOffset)
    const roundelTex = createNumberRoundelTexture('12');
    textures.push(roundelTex);
    const roundelMat = new THREE.MeshStandardMaterial({
      map: roundelTex,
      transparent: true,
      roughness: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    materials.push(roundelMat);

    const hoodZ = 1.54 * p.lengthScale;
    const hoodDecalY = sampleDeckHeightAt(p, modelId, hoodZ, 0) + 0.008;
    const hoodSlope = Math.atan2(
      sampleDeckHeightAt(p, modelId, hoodZ - 0.22, 0) -
        sampleDeckHeightAt(p, modelId, hoodZ + 0.22, 0),
      0.44
    );
    const hoodDiscGeo = new THREE.PlaneGeometry(0.76, 0.76);
    hoodDiscGeo.rotateX(-Math.PI / 2);
    geometries.push(hoodDiscGeo);
    const hoodDecal = new THREE.Mesh(hoodDiscGeo, roundelMat);
    hoodDecal.position.set(0, hoodDecalY, hoodZ);
    hoodDecal.rotation.x = hoodSlope;
    bodyGroup.add(hoodDecal);

    const doorZ = 0.20;
    const doorProf = evaluateBodyProfile(p, modelId, doorZ);
    const doorDiscGeo = new THREE.PlaneGeometry(0.54, 0.54);
    geometries.push(doorDiscGeo);
    for (const side of [-1, 1]) {
      const doorDecal = new THREE.Mesh(doorDiscGeo, roundelMat);
      doorDecal.position.set(side * (doorProf.midFlankX + 0.008), 0.50, doorZ);
      doorDecal.rotation.y = side * (Math.PI / 2);
      bodyGroup.add(doorDecal);

      // Black rear quarter-window louvers (3 angled slats per side)
      const qLouverGeo = new THREE.BoxGeometry(0.03, 0.025, 0.28);
      geometries.push(qLouverGeo);
      for (let q = 0; q < 3; q++) {
        const ql = new THREE.Mesh(qLouverGeo, matteTrimMat);
        ql.position.set(side * 0.69, 0.88 - q * 0.055, -0.78 + p.cabinShiftZ);
        ql.rotation.y = side * -0.15;
        bodyGroup.add(ql);
      }

      // 3 vertical fender gill vents behind rear wheels
      const gillGeo = new THREE.BoxGeometry(0.035, 0.16, 0.032);
      geometries.push(gillGeo);
      for (let g = 0; g < 3; g++) {
        const gz = (-1.90 - g * 0.075) * p.lengthScale;
        const gProf = evaluateBodyProfile(p, modelId, gz);
        const gill = new THREE.Mesh(gillGeo, matteTrimMat);
        gill.position.set(side * (gProf.midFlankX + 0.006), 0.54, gz);
        bodyGroup.add(gill);
      }
    }
  } else if (modelId === 'azure_vanquish') {
    // Valhalla roof aero intake snorkel + rear spine fins
    const roofScoopGeo = new THREE.BoxGeometry(0.24, 0.065, 0.64);
    const spineGeo = new THREE.BoxGeometry(0.14, 0.045, 0.72);
    geometries.push(roofScoopGeo, spineGeo);
    const roofScoop = new THREE.Mesh(roofScoopGeo, carbonMat);
    roofScoop.position.set(0, p.roofHeight + 0.032, p.cabinShiftZ - 0.16);
    bodyGroup.add(roofScoop);

    const spineZ = -1.28 * p.lengthScale;
    const spine = new THREE.Mesh(spineGeo, carbonMat);
    spine.position.set(0, sampleDeckHeightAt(p, modelId, spineZ, 0) + 0.02, spineZ);
    spine.rotation.x = 0.20;
    bodyGroup.add(spine);
  } else if (modelId === 'verdant_v12') {
    // Long-hood clamshell vents conforming tightly to curved hood
    const hoodVentGeo = new THREE.BoxGeometry(0.22, 0.016, 0.34);
    geometries.push(hoodVentGeo);
    const ventZ = 1.05 * p.lengthScale;
    const ventY = sampleDeckHeightAt(p, modelId, ventZ, 0.36) + 0.004;
    const ventSlope = Math.atan2(
      sampleDeckHeightAt(p, modelId, ventZ - 0.16, 0.36) -
        sampleDeckHeightAt(p, modelId, ventZ + 0.16, 0.36),
      0.32
    );
    for (const side of [-1, 1]) {
      const vent = new THREE.Mesh(hoodVentGeo, carbonMat);
      vent.position.set(side * 0.36, ventY, ventZ);
      vent.rotation.x = ventSlope;
      bodyGroup.add(vent);
    }
  } else if (modelId === 'owl_sp600') {
    // Endurance dorsal tail fins + SP600 hood decal + curved navy/orange fender livery strips
    const spTex = createSp600DecalTexture();
    textures.push(spTex);
    const spMat = new THREE.MeshStandardMaterial({
      map: spTex,
      transparent: true,
      roughness: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    materials.push(spMat);

    const spZ = 1.48 * p.lengthScale;
    const spY = sampleDeckHeightAt(p, modelId, spZ, 0) + 0.008;
    const spSlope = Math.atan2(
      sampleDeckHeightAt(p, modelId, spZ - 0.16, 0) -
        sampleDeckHeightAt(p, modelId, spZ + 0.16, 0),
      0.32
    );
    const hoodGraphicGeo = new THREE.PlaneGeometry(0.60, 0.23);
    hoodGraphicGeo.rotateX(-Math.PI / 2);
    geometries.push(hoodGraphicGeo);
    const hoodGraphic = new THREE.Mesh(hoodGraphicGeo, spMat);
    hoodGraphic.position.set(0, spY, spZ);
    hoodGraphic.rotation.x = spSlope;
    bodyGroup.add(hoodGraphic);

    const finGeo = new THREE.BoxGeometry(0.042, 0.28, 0.82);
    const fenderArcStripeGeo = new THREE.BoxGeometry(0.16, 0.022, 0.88);
    const rearSweepStripeGeo = new THREE.BoxGeometry(0.036, 0.13, 1.12);
    geometries.push(finGeo, fenderArcStripeGeo, rearSweepStripeGeo);

    const fStripeZ = 1.40 * p.lengthScale;
    const fStripeY = sampleDeckHeightAt(p, modelId, fStripeZ, 0.72) + 0.005;
    const fSlope = Math.atan2(
      sampleDeckHeightAt(p, modelId, fStripeZ - 0.28, 0.72) -
        sampleDeckHeightAt(p, modelId, fStripeZ + 0.28, 0.72),
      0.56
    );
    const qStripeZ = -1.25 * p.lengthScale;
    const qStripeProf = evaluateBodyProfile(p, modelId, qStripeZ);

    for (const side of [-1, 1]) {
      const tailFin = new THREE.Mesh(finGeo, stripeMat);
      tailFin.position.set(side * 0.62, 0.94, -1.70 * p.lengthScale);
      bodyGroup.add(tailFin);

      const fStripe = new THREE.Mesh(fenderArcStripeGeo, stripeMat);
      fStripe.position.set(side * 0.72, fStripeY, fStripeZ);
      fStripe.rotation.x = fSlope;
      bodyGroup.add(fStripe);

      const qStripe = new THREE.Mesh(rearSweepStripeGeo, stripeMat);
      qStripe.position.set(side * (qStripeProf.midFlankX + 0.008), 0.56, qStripeZ);
      qStripe.rotation.x = -0.14;
      bodyGroup.add(qStripe);
    }
  }

  // 5. Optional Twin Racing Stripes (surface-conformal strips following curved hood & roof)
  for (const side of [-1, 1]) {
    const hoodStripeGeo = createHoodStripeGeometry(p, modelId, side * 0.17, 0.072);
    const roofStripeGeo = createRoofStripeGeometry(p, side * 0.17, 0.072);
    geometries.push(hoodStripeGeo, roofStripeGeo);

    const hs = new THREE.Mesh(hoodStripeGeo, stripeMat);
    const rs = new THREE.Mesh(roofStripeGeo, stripeMat);
    bodyGroup.add(hs, rs);
  }

  // 6. Car-Specific Front Fascia, Grilles & Headlights
  const headlightBeams = buildFrontFascia(
    modelId,
    p,
    bodyGroup,
    paintMat,
    carbonMat,
    matteTrimMat,
    grilleMat,
    chromeMat,
    glassMat,
    drlMat,
    orangeAccentMat,
    geometries,
    materials
  );

  // Forward SpotLight for local vehicle night visibility
  const headlightSpot = new THREE.SpotLight(0xeef6ff, 0, 52, Math.PI * 0.26, 0.65, 1.3);
  headlightSpot.castShadow = false;
  headlightSpot.position.set(0, 0.72, 2.15 * p.lengthScale);
  headlightSpot.target.position.set(0, 0.05, 20.15 * p.lengthScale);
  bodyGroup.add(headlightSpot);
  bodyGroup.add(headlightSpot.target);

  // 7. Car-Specific Rear Fascia, Taillights, Exhausts & Spoilers
  buildRearFascia(
    modelId,
    p,
    bodyGroup,
    paintMat,
    stripeMat,
    carbonMat,
    matteTrimMat,
    grilleMat,
    chromeMat,
    brakeLightMat,
    plateMat,
    geometries
  );

  // 8. Nitro Flames & Glow Light
  const rearTailZ = -2.24 * p.lengthScale;
  const flameGeo = new THREE.ConeGeometry(0.14, 1.45, 14, 1, true);
  flameGeo.translate(0, -0.72, 0);
  flameGeo.rotateX(Math.PI / 2);
  geometries.push(flameGeo);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  materials.push(flameMat);

  const nitroFlameLeft = new THREE.Mesh(flameGeo, flameMat);
  nitroFlameLeft.position.set(
    modelId === 'azure_vanquish' ? -0.18 : -0.59,
    0.28,
    rearTailZ - 0.15
  );
  nitroFlameLeft.visible = false;
  const nitroFlameRight = new THREE.Mesh(flameGeo, flameMat);
  nitroFlameRight.position.set(
    modelId === 'azure_vanquish' ? 0.18 : 0.59,
    0.28,
    rearTailZ - 0.15
  );
  nitroFlameRight.visible = false;
  bodyGroup.add(nitroFlameLeft, nitroFlameRight);

  const nitroLight = new THREE.PointLight(0x38bdf8, 0, 14);
  nitroLight.position.set(0, 0.5, rearTailZ - 0.6);
  bodyGroup.add(nitroLight);

  // 9. Side Skirts, Door Air Scoops, Flush Handles & Sculpted Aero Mirrors (all profile-fitted)
  const sideSkirtGeo = new THREE.BoxGeometry(0.11, 0.068, 1.98 * p.lengthScale);
  const scoopGeo = new THREE.BoxGeometry(0.055, 0.24, 0.42);
  const handleGeo = new THREE.BoxGeometry(0.025, 0.024, 0.16);
  const mirrorArmGeo = new THREE.BoxGeometry(0.14, 0.024, 0.042);
  const mirrorPodGeo =
    modelId === 'crimson_288'
      ? new THREE.BoxGeometry(0.16, 0.075, 0.10)
      : new THREE.SphereGeometry(0.085, 12, 10);
  if (modelId !== 'crimson_288') {
    mirrorPodGeo.scale(1.15, 0.48, 0.72);
  }
  geometries.push(sideSkirtGeo, scoopGeo, handleGeo, mirrorArmGeo, mirrorPodGeo);

  const midDoorProf = evaluateBodyProfile(p, modelId, 0);
  const scoopZ = modelId === 'verdant_v12' ? 0.62 : -0.58;
  const scoopProf = evaluateBodyProfile(p, modelId, scoopZ);
  const handleZ = -0.10;
  const handleProf = evaluateBodyProfile(p, modelId, handleZ);
  const mirrorZ = 0.60 + p.cabinShiftZ * 0.4;
  const mirrorProf = evaluateBodyProfile(p, modelId, mirrorZ);

  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(
      sideSkirtGeo,
      modelId === 'owl_sp600' ? stripeMat : carbonMat
    );
    skirt.position.set(side * (midDoorProf.halfW - 0.02), 0.18, 0);
    bodyGroup.add(skirt);

    const scoop = new THREE.Mesh(scoopGeo, grilleMat);
    scoop.position.set(
      side * (scoopProf.midFlankX + 0.005),
      0.48,
      scoopZ
    );
    scoop.rotation.y = side * -0.06;
    bodyGroup.add(scoop);

    const handle = new THREE.Mesh(handleGeo, carbonMat);
    handle.position.set(side * (handleProf.shoulderW + 0.015), 0.63, handleZ);
    bodyGroup.add(handle);

    const mArm = new THREE.Mesh(mirrorArmGeo, matteTrimMat);
    mArm.position.set(side * (mirrorProf.shoulderW + 0.03), mirrorProf.beltY + 0.06, mirrorZ);
    mArm.rotation.z = side * 0.28;
    bodyGroup.add(mArm);

    const mCap = new THREE.Mesh(mirrorPodGeo, paintMat);
    mCap.position.set(side * (mirrorProf.shoulderW + 0.12), mirrorProf.beltY + 0.10, mirrorZ - 0.03);
    mCap.rotation.y = side * -0.18;
    bodyGroup.add(mCap);
  }

  // 10. Mounted 3D Fictional Car Weapon Rig
  const weaponRig = buildCarWeaponRig(
    modelId,
    p,
    bodyGroup,
    gunMetalMat,
    chromeMat,
    weaponAccentMat,
    geometries,
    materials
  );

  // 11. Four Realistic Wheels inside stuntPivot
  const wheelRadius = 0.37;
  const wheelWidth = 0.30;

  const makeWheelPivot = (x: number, z: number, isLeft: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, wheelRadius - 0.68, z);
    const { spinner, caliper } = buildRealisticWheel(
      wheelRadius,
      wheelWidth,
      isLeft,
      p.rimStyle,
      tireMat,
      sidewallMat,
      rimMat,
      chromeMat,
      rotorMat,
      caliperMat,
      orangeAccentMat,
      geometries
    );
    pivot.add(spinner, caliper);
    stuntPivot.add(pivot);
    return { pivot, spinner };
  };

  const fl = makeWheelPivot(trackHalf, frontZ, true);
  const fr = makeWheelPivot(-trackHalf, frontZ, false);
  const rl = makeWheelPivot(trackHalf + 0.02, rearZ, true);
  const rr = makeWheelPivot(-trackHalf - 0.02, rearZ, false);

  // 12. Soft Radial Contact Shadow Plane
  const shadowGeo = new THREE.PlaneGeometry(3.2, 5.5);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  geometries.push(shadowGeo);
  materials.push(shadowMat);

  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  return {
    root,
    stuntPivot,
    bodyGroup,
    contactShadow,
    paintMaterials: [paintMat],
    stripeMaterials: [stripeMat],
    brakeLightMaterial: brakeLightMat,
    drlMaterial: drlMat,
    headlightBeams,
    headlightSpot,
    setNightLights: (enabled: boolean, isLocal: boolean, quality: GraphicsQuality) => {
      drlMat.emissiveIntensity = enabled ? 4.5 : 2.8;
      headlightBeams.forEach((b) => {
        b.visible = enabled;
      });
      headlightSpot.intensity = enabled && isLocal && quality !== 'low' ? 18 : 0;
    },
    nitroFlameLeft,
    nitroFlameRight,
    nitroLight,
    muzzleLocalPositions: weaponRig.muzzleLocalPositions,
    muzzleFlashes: weaponRig.muzzleFlashes,
    muzzleLight: weaponRig.muzzleLight,
    wheelPivots: {
      fl: fl.pivot,
      fr: fr.pivot,
      rl: rl.pivot,
      rr: rr.pivot,
    },
    wheelSpinners: [fl.spinner, fr.spinner, rl.spinner, rr.spinner],
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
