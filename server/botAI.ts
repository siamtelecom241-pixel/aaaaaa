import {
  SERVER_CAR_SPECS,
  getSurfaceElevationAt,
  hasClearLineOfSight,
  isPointInsideBox,
} from './arenaData.ts';
import type { MapConfig, ServerCarSpec } from './arenaData.ts';

export type BotDifficulty = 'Aggressive' | 'Tactical' | 'Interceptor';

export interface BotParticipantView {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  steer: number;
  bodyPitch: number;
  bodyRoll: number;
  isDrifting: boolean;
  isBoosting: boolean;
  hp: number;
  alive: boolean;
  eliminated: boolean;
  shieldTimer: number;
  carId: ServerCarSpec['id'];
}

export interface BotBrainState {
  difficulty: BotDifficulty;
  aimSkill: number; // 0.72 - 0.94
  preferredRange: number;
  roamAngle: number;
  roamTimer: number;
  stuckTimer: number;
  reverseTimer: number;
  reverseDir: number;
  evadeTimer: number;
  evadeDir: number;
  nitro: number;
  burstTimer: number;
  burstPauseTimer: number;
}

export interface BotControlOutput {
  throttle: boolean;
  brake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  drift: boolean;
  boost: boolean;
  fire: boolean;
  aimDirX: number;
  aimDirZ: number;
}

export const BOT_ROSTER: Array<{
  carId: ServerCarSpec['id'];
  carColor: string;
  stripeColor: string;
  difficulty: BotDifficulty;
}> = [
  {
    carId: 'crimson_288',
    carColor: '#dc2626',
    stripeColor: '#f8fafc',
    difficulty: 'Aggressive',
  },
  {
    carId: 'azure_vanquish',
    carColor: '#0284c7',
    stripeColor: 'none',
    difficulty: 'Tactical',
  },
  {
    carId: 'verdant_v12',
    carColor: '#65a30d',
    stripeColor: '#141416',
    difficulty: 'Interceptor',
  },
  {
    carId: 'owl_sp600',
    carColor: '#f1f5f9',
    stripeColor: '#1e3a8a',
    difficulty: 'Tactical',
  },
  {
    carId: 'apex_gt',
    carColor: '#f97316',
    stripeColor: '#141416',
    difficulty: 'Aggressive',
  },
];

const GAMER_NICKNAMES: readonly string[] = [
  'ShadowRider',
  'NitroKing',
  'DriftMaster',
  'TurboWolf',
  'SpeedHunter',
  'ApexViper',
  'CrimsonFox',
  'PhantomDrift',
  'BlazeRunner',
  'NeonVortex',
  'VelocityX',
  'StormBreaker',
  'ViperStrike',
  'MidnightAce',
  'FrostByte',
  'IronClaw',
  'SonicFury',
  'GhostRacer',
  'RogueTorque',
  'HyperNova',
  'RazorEdge',
  'CobaltHawk',
  'TitanBoost',
  'PulseStriker',
  'WildfireGT',
  'TurboFang',
  'AeroGhost',
  'SkidLegend',
  'NightStalker',
  'Overdrive99',
];

const FALLBACK_PREFIXES = ['Swift', 'Dark', 'Cyber', 'Crimson', 'Nitro', 'Hyper', 'Stealth', 'Volt'];
const FALLBACK_SUFFIXES = ['Drifter', 'Falcon', 'Knight', 'Racer', 'Striker', 'Pilot', 'Wolf', 'Viper'];

export function pickUniqueBotNames(count: number, excludedNames: Iterable<string>): string[] {
  const usedLower = new Set<string>();
  for (const name of excludedNames) {
    usedLower.add(name.trim().toLowerCase());
  }

  const pool = [...GAMER_NICKNAMES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen: string[] = [];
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

export function createBotBrain(difficulty: BotDifficulty): BotBrainState {
  return {
    difficulty,
    aimSkill:
      difficulty === 'Interceptor'
        ? 0.91
        : difficulty === 'Tactical'
          ? 0.84
          : 0.79,
    preferredRange:
      difficulty === 'Aggressive' ? 18 : difficulty === 'Tactical' ? 28 : 24,
    roamAngle: Math.random() * Math.PI * 2,
    roamTimer: 2 + Math.random() * 3,
    stuckTimer: 0,
    reverseTimer: 0,
    reverseDir: Math.random() > 0.5 ? 1 : -1,
    evadeTimer: 0,
    evadeDir: Math.random() > 0.5 ? 1 : -1,
    nitro: 100,
    burstTimer: 0.9,
    burstPauseTimer: 0,
  };
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function probeObstacleDistance(
  map: MapConfig,
  x: number,
  z: number,
  rayYaw: number,
  maxDist: number
): number {
  const dx = Math.sin(rayYaw);
  const dz = Math.cos(rayYaw);
  let closest = maxDist;

  // Check arena walls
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
    if (c.kind === 'cone') continue;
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
      if (isPointInsideBox(x + dx * d, z + dz * d, b.x, b.z, b.halfW, b.halfL, b.yaw, 2.0)) {
        closest = Math.min(closest, d);
        break;
      }
    }
  }
  return closest;
}

export function thinkBotAI(
  map: MapConfig,
  bot: BotParticipantView,
  brain: BotBrainState,
  allParticipants: BotParticipantView[],
  incomingDangerPos: { x: number; z: number } | null,
  dt: number
): BotControlOutput {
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

  // Select best opponent target
  let target: BotParticipantView | null = null;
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

  // Stuck detection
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
      aimDirZ: Math.cos(bot.yaw),
    };
  }

  // Desired navigation point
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
      // Juke perpendicular while curving around target
      const toTx = (target.x - bot.x) / Math.max(1, targetDist);
      const toTz = (target.z - bot.z) / Math.max(1, targetDist);
      const perpX = -toTz * brain.evadeDir;
      const perpZ = toTx * brain.evadeDir;
      goalX = bot.x + (toTx * 0.4 + perpX * 0.9) * 32;
      goalZ = bot.z + (toTz * 0.4 + perpZ * 0.9) * 32;
    } else if (brain.difficulty === 'Tactical' && targetDist < brain.preferredRange) {
      // Orbit smoothly to maintain firing angle without ramming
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

  // Clamp goal safely inside arena
  const safeLimit = map.halfExtent - 14;
  goalX = Math.max(-safeLimit, Math.min(safeLimit, goalX));
  goalZ = Math.max(-safeLimit, Math.min(safeLimit, goalZ));

  const desiredYaw = Math.atan2(goalX - bot.x, goalZ - bot.z);
  let yawDiff = normalizeAngle(desiredYaw - bot.yaw);

  // 3-ray forward obstacle avoidance whiskers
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
  const drift =
    ((sharpTurn && speed > 18) || (brain.evadeTimer > 0 && speed > 16)) &&
    rayFront > 10;
  const boost =
    brain.nitro > 30 &&
    !sharpTurn &&
    rayFront > 18 &&
    ((target !== null && targetDist > 36) || brain.evadeTimer > 0.4);

  // Weapon aiming & burst firing
  const aimYaw = Math.atan2(leadX - bot.x, leadZ - bot.z);
  const aimErr = (1 - brain.aimSkill) * 0.14 * Math.sin(brain.roamAngle * 3.1);
  const finalAimYaw = aimYaw + aimErr;
  const aimDirX = Math.sin(finalAimYaw);
  const aimDirZ = Math.cos(finalAimYaw);
  const aimAngleDiff = Math.abs(normalizeAngle(aimYaw - bot.yaw));

  let wantsFire = false;
  if (
    target &&
    target.shieldTimer <= 0 &&
    targetDist < 66 &&
    aimAngleDiff < 0.42 &&
    hasClearLineOfSight(map.id, bot.x, bot.z, target.x, target.z)
  ) {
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
    aimDirZ,
  };
}

export function stepBotPhysics(
  map: MapConfig,
  bot: BotParticipantView,
  brain: BotBrainState,
  ctrl: BotControlOutput,
  dt: number
): void {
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

  const boostMult = wantsBoost ? spec.nitroPower : 1.0;
  const maxFwd = spec.topSpeed * (wantsBoost ? 1.32 : 0.94);
  let accel = 0;
  if (ctrl.throttle) accel += spec.acceleration * boostMult * 0.92;
  if (ctrl.brake) accel -= forwardSpeed > 2 ? 40 : 18;

  let nextFwd = forwardSpeed + accel * dt;
  nextFwd *= Math.exp((!ctrl.throttle && !ctrl.brake ? -0.95 : -0.22) * dt);
  nextFwd = Math.max(-16, Math.min(maxFwd, nextFwd));

  const speedFactor = Math.min(1, totalSpeed / 12);
  const dirSign = forwardSpeed >= -0.8 ? 1 : -1;
  const driftTurn = ctrl.drift ? 1.3 : 1.0;
  bot.yaw += bot.steer * 2.5 * (0.35 + 0.65 * speedFactor) * driftTurn * dirSign * dt;

  const nFwdX = Math.sin(bot.yaw);
  const nFwdZ = Math.cos(bot.yaw);
  const nLeftX = Math.cos(bot.yaw);
  const nLeftZ = -Math.sin(bot.yaw);

  const activeGrip = ctrl.drift ? 1.7 : 7.2 * spec.driftControl;
  const nextLat = lateralSpeed * Math.exp(-activeGrip * dt);
  const bleed = ctrl.drift ? Math.exp(-0.38 * dt) : 1.0;

  bot.vx = nFwdX * nextFwd * bleed + nLeftX * nextLat;
  bot.vz = nFwdZ * nextFwd * bleed + nLeftZ * nextLat;
  bot.isDrifting = (ctrl.drift || Math.abs(nextLat) > 5) && totalSpeed > 8;

  bot.x += bot.vx * dt;
  bot.z += bot.vz * dt;
  const surf = getSurfaceElevationAt(map, bot.x, bot.z, bot.yaw, bot.y);
  bot.y = surf.height;

  bot.bodyPitch +=
    ((ctrl.throttle ? -0.03 : ctrl.brake ? 0.04 : 0) - surf.slopePitch * 0.7 - bot.bodyPitch) * 0.2;
  bot.bodyRoll += ((-lateralSpeed * 0.011) - bot.bodyRoll) * 0.2;

  // Keep inside arena bounds & bounce cleanly off box & circle colliders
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
    if (b.kind === 'platform' && (bot.y >= b.height - 1.1 || surf.onRamp)) continue;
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
    if (distSq < r * r && distSq > 0.0001) {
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
    if (bot.y > 2.2 && c.kind !== 'pole' && c.kind !== 'pillar') continue;
    const dx = bot.x - c.x;
    const dz = bot.z - c.z;
    const minDist = 1.65 + c.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist && distSq > 0.0001) {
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
