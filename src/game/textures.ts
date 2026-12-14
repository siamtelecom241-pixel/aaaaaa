import * as THREE from 'three';
import { WeatherMode } from '../types/game';

export interface AsphaltTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export type AsphaltVariant = 'valhalla' | 'open_stunt' | 'extreme_drift';
export type RampChevronStyle = 'hazard' | 'orange' | 'cyan' | 'gold' | 'crimson' | 'magenta';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates high-detail weathered asphalt textures with vibrant contrast,
 * mineral grit, damp specular puddles, and sweeping circular drift skid arcs.
 */
export function createAsphaltTextures(
  maxAnisotropy: number,
  variant: AsphaltVariant = 'valhalla'
): AsphaltTextureSet {
  const size = 1024;
  const seed = variant === 'open_stunt' ? 51515 : variant === 'extreme_drift' ? 73737 : 42069;
  const rand = seededRandom(seed);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Rich dark tarmac tone per arena variant
  const baseFill =
    variant === 'open_stunt'
      ? '#444952'
      : variant === 'extreme_drift'
        ? '#3c4049'
        : '#484c52';
  ctx.fillStyle = baseFill;
  ctx.fillRect(0, 0, size, size);

  // Base aggregate roughness (~0.84 => 214/255)
  rCtx.fillStyle = 'rgb(214, 214, 214)';
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = 'rgb(128, 128, 128)';
  bCtx.fillRect(0, 0, size, size);

  // Fine mineral grain speckles
  const grainMin = variant === 'extreme_drift' ? 46 : 54;
  for (let i = 0; i < 50000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 2.2;
    const v = Math.floor(grainMin + rand() * 46);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, s, s);

    const bv = Math.floor(102 + rand() * 58);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, s, s);
  }

  // Broad subtle weathering blotches
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 35 + rand() * 110;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    const dark = rand() > 0.45;
    g.addColorStop(0, dark ? 'rgba(28,30,33,0.34)' : 'rgba(115,118,122,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Damp glossy puddle patches (like the reflective patches in the screenshot)
  for (let i = 0; i < 14; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 22 + rand() * 48;
    const ry = 16 + rand() * 38;
    const rot = rand() * Math.PI;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    cg.addColorStop(0, 'rgba(26, 28, 32, 0.52)');
    cg.addColorStop(0.65, 'rgba(38, 41, 46, 0.28)');
    cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cg;
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    rCtx.save();
    rCtx.translate(x, y);
    rCtx.rotate(rot);
    const rg = rCtx.createRadialGradient(0, 0, 2, 0, 0, rx);
    rg.addColorStop(0, 'rgba(42, 42, 42, 0.92)'); // Glossy ~0.16 roughness
    rg.addColorStop(0.7, 'rgba(95, 95, 95, 0.6)');
    rg.addColorStop(1, 'rgba(218, 218, 218, 0)');
    rCtx.fillStyle = rg;
    rCtx.scale(1, ry / rx);
    rCtx.beginPath();
    rCtx.arc(0, 0, rx, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();
  }

  // Pre-baked circular drift donut rings & tire arcs on the asphalt
  for (let i = 0; i < 6; i++) {
    const cx = (0.15 + rand() * 0.7) * size;
    const cy = (0.15 + rand() * 0.7) * size;
    const baseR = 55 + rand() * 95;
    for (let ring = 0; ring < 5; ring++) {
      const r = baseR + (ring - 2) * 5;
      const startA = rand() * Math.PI * 2;
      const arcLen = Math.PI * (0.8 + rand() * 1.1);
      ctx.strokeStyle = `rgba(18, 18, 20, ${0.14 + rand() * 0.16})`;
      ctx.lineWidth = 3 + rand() * 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, startA, startA + arcLen);
      ctx.stroke();

      // Tire rubber smooths roughness slightly
      rCtx.strokeStyle = 'rgba(130, 130, 130, 0.45)';
      rCtx.lineWidth = 4;
      rCtx.beginPath();
      rCtx.arc(cx, cy, r, startA, startA + arcLen);
      rCtx.stroke();
    }
  }

  // Sweeping straight/curved tire streaks
  for (let i = 0; i < 22; i++) {
    const x1 = rand() * size;
    const y1 = rand() * size;
    const angle = rand() * Math.PI * 2;
    const len = 70 + rand() * 180;
    const cx = x1 + Math.cos(angle + 0.35) * len * 0.5;
    const cy = y1 + Math.sin(angle + 0.35) * len * 0.5;
    const x2 = x1 + Math.cos(angle) * len;
    const y2 = y1 + Math.sin(angle) * len;
    ctx.strokeStyle = `rgba(16, 16, 18, ${0.12 + rand() * 0.15})`;
    ctx.lineWidth = 2.5 + rand() * 3.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(9, 9);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 9);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, bumpMap };
}

/**
 * Red-and-white striped curb ring texture for concrete light-pole islands.
 */
export function createCurbRingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const segments = 24;
  const segW = w / segments;
  for (let i = 0; i < segments; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#d92626' : '#f1f5f9';
    ctx.fillRect(i * segW, 0, segW + 1, h);
  }
  // Subtle grime
  ctx.fillStyle = 'rgba(20, 20, 22, 0.14)';
  for (let i = 0; i < 180; i++) {
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Concrete pad texture for circular pole islands.
 */
export function createConcretePadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(9912);

  ctx.fillStyle = '#9b9a94';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 3200; i++) {
    const v = Math.floor(125 + rand() * 55);
    ctx.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Soft radial shadow blob for vehicle contact grounding.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.1,
    size / 2,
    size / 2,
    size * 0.5
  );
  g.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft puff alpha texture for tire smoke, dust, and nitro flames.
 */
export function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(
    size / 2,
    size / 2,
    2,
    size / 2,
    size / 2,
    size * 0.48
  );
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.45, 'rgba(255, 255, 255, 0.65)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Colorful chevron stripe textures for stunt launch ramps & platform approaches.
 */
const RAMP_STYLE_COLORS: Record<RampChevronStyle, { side: string; arrow: string; base: string }> = {
  hazard: { side: '#f59e0b', arrow: '#fbbf24', base: '#1e2126' },
  orange: { side: '#f97316', arrow: '#fde047', base: '#1e2430' },
  cyan: { side: '#06b6d4', arrow: '#67e8f9', base: '#182232' },
  gold: { side: '#eab308', arrow: '#fef08a', base: '#1f232b' },
  crimson: { side: '#ef4444', arrow: '#fca5a5', base: '#211c24' },
  magenta: { side: '#ec4899', arrow: '#f9a8d4', base: '#1e1b2e' },
};

export function createRampChevronTexture(
  maxAnisotropy: number,
  style: RampChevronStyle = 'hazard'
): THREE.CanvasTexture {
  const pal = RAMP_STYLE_COLORS[style] ?? RAMP_STYLE_COLORS.hazard;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, size, size);

  // Subtle metallic deck lines
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 0; y < size; y += 16) {
    ctx.fillRect(36, y, size - 72, 2);
  }

  // Side chevron bars
  ctx.fillStyle = pal.side;
  for (let y = -size; y < size * 2; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(36, y + 18);
    ctx.lineTo(36, y + 34);
    ctx.lineTo(0, y + 16);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(size, y);
    ctx.lineTo(size - 36, y + 18);
    ctx.lineTo(size - 36, y + 34);
    ctx.lineTo(size, y + 16);
    ctx.closePath();
    ctx.fill();
  }

  // Center directional arrows
  ctx.fillStyle = pal.arrow;
  for (let row = 0; row < 3; row++) {
    const cy = 54 + row * 72;
    ctx.beginPath();
    ctx.moveTo(size / 2, cy - 26);
    ctx.lineTo(size / 2 + 48, cy + 16);
    ctx.lineTo(size / 2 + 26, cy + 16);
    ctx.lineTo(size / 2, cy - 6);
    ctx.lineTo(size / 2 - 26, cy + 16);
    ctx.lineTo(size / 2 - 48, cy + 16);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHazardRampTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createRampChevronTexture(maxAnisotropy, 'hazard');
}

/**
 * Procedural sky dome texture adapted to Sunny, Snow, or Colorful Night environments.
 */
export function createSkyGradientTexture(weather: WeatherMode = 'sunny'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = weather === 'night' ? 512 : 8;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (weather === 'snow') {
    g.addColorStop(0.0, '#6a97bf');
    g.addColorStop(0.36, '#9fc2de');
    g.addColorStop(0.54, '#dce8f2');
    g.addColorStop(0.65, '#cfdce6');
    g.addColorStop(1.0, '#64748b');
  } else if (weather === 'night') {
    g.addColorStop(0.0, '#09112b');
    g.addColorStop(0.34, '#132454');
    g.addColorStop(0.50, '#2a225a'); // Colorful twilight purple-indigo band
    g.addColorStop(0.57, '#432d72'); // Vibrant horizon glow
    g.addColorStop(0.66, '#1e2948');
    g.addColorStop(1.0, '#0f172a');
  } else {
    g.addColorStop(0.0, '#164c94'); // Vibrant azure zenith
    g.addColorStop(0.38, '#4a93db'); // Crisp sky blue
    g.addColorStop(0.54, '#aed3ef'); // Warm horizon glow
    g.addColorStop(0.63, '#97aab8');
    g.addColorStop(1.0, '#3a4149');
  }

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, 256);

  if (weather === 'night') {
    const rand = seededRandom(8842);
    // Crisp starfield across upper sky hemisphere
    for (let i = 0; i < 240; i++) {
      const x = rand() * canvas.width;
      const y = rand() * 124;
      const r = rand() > 0.85 ? 1.5 : 0.9;
      const alpha = 0.45 + rand() * 0.55;
      ctx.fillStyle =
        rand() > 0.82
          ? `rgba(147, 197, 253, ${alpha})`
          : rand() > 0.72
            ? `rgba(253, 224, 71, ${alpha * 0.9})`
            : `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp circular snowflake sprite texture for snow weather mode.
 */
export function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size * 0.46);
  g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.42, 'rgba(232, 246, 255, 0.88)');
  g.addColorStop(1, 'rgba(224, 242, 254, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Textured alpine snow surface for winter perimeter aprons & frosted berms.
 */
export function createSnowGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(33109);

  ctx.fillStyle = '#e7eff7';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 3;
    const shade = Math.floor(218 + rand() * 36);
    ctx.fillStyle = `rgb(${shade},${shade + 4 > 255 ? 255 : shade + 4},255)`;
    ctx.fillRect(x, y, s, s);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAnisotropy;
  return tex;
}
