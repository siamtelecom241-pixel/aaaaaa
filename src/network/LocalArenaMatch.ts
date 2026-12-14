import {
  MapConfig,
  getMapConfig,
  getSurfaceElevationAt,
  hasClearLineOfSight,
  isPointInsideBox,
  pickSafeSpawnPoint,
} from '../../shared/mapConfigs';
import { CAR_SPECS, MP_CONSTANTS } from '../constants/gameData';
import {
  CarModelId,
  CarSpec,
  MapId,
  MpCombatHitEvent,
  MpKnockoutEvent,
  MpLobbyState,
  MpMatchResult,
  MpMissileImpactEvent,
  MpParticipantLobby,
  MpRespawnEvent,
  MpWeaponFireEvent,
  MpWorldSnapshot,
  WeatherMode,
} from '../types/game';

export type BotDifficulty = 'Aggressive' | 'Tactical' | 'Interceptor';

interface BotBrainState {
  difficulty: BotDifficulty;
  aimSkill: number;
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

interface BotControlOutput {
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

interface LocalParticipant {
  id: string;
  name: string;
  carId: CarModelId;
  carColor: string;
  stripeColor: string;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  botBrain?: BotBrainState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  steer: number;
  stuntPitch: number;
  stuntRoll: number;
  bodyPitch: number;
  bodyRoll: number;
  isDrifting: boolean;
  isBoosting: boolean;
  hp: number;
  maxHp: number;
  livesRemaining: number;
  knockouts: number;
  eliminations: number;
  damageDealt: number;
  alive: boolean;
  eliminated: boolean;
  respawnTimer: number;
  shieldTimer: number;
  weaponEnergy: number;
  weaponCooldown: number;
  missileAmmo: number;
  missileCooldown: number;
  missileReloadTimer: number;
  barrelIndex: number;
  underFirePos: { x: number; z: number } | null;
  underFireTimer: number;
}

interface LocalProjectile {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: number;
  age: number;
  maxAge: number;
}

interface LocalMissile {
  id: number;
  ownerId: string;
  targetId: string | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
}

export interface LocalArenaMatchCallbacks {
  onLobbyUpdate: (lobby: MpLobbyState) => void;
  onMatchStart: (payload: {
    roomId: string;
    mapId: MapId;
    weatherMode: WeatherMode;
    localPlayerId: string;
    participants: MpParticipantLobby[];
    spawn: { x: number; y: number; z: number; yaw: number };
  }) => void;
  onWorldSnapshot: (snapshot: MpWorldSnapshot) => void;
  onCombatHit: (ev: MpCombatHitEvent) => void;
  onWeaponFire?: (ev: MpWeaponFireEvent) => void;
  onMissileLaunch?: (ev: {
    ownerId: string;
    targetId: string | null;
    x: number;
    y: number;
    z: number;
  }) => void;
  onMissileImpact?: (ev: MpMissileImpactEvent) => void;
  onKnockout: (ev: MpKnockoutEvent) => void;
  onRespawn: (ev: MpRespawnEvent) => void;
  onMatchOver: (result: MpMatchResult) => void;
}

export interface LocalMatchParams {
  playerName: string;
  carId: CarModelId;
  carColor: string;
  stripeColor: string;
  mapId: MapId;
  weatherMode: WeatherMode;
}

const BOT_ROSTER: Array<{
  carId: CarModelId;
  carColor: string;
  stripeColor: string;
  difficulty: BotDifficulty;
}> = [
  { carId: 'crimson_288', carColor: '#dc2626', stripeColor: '#f8fafc', difficulty: 'Aggressive' },
  { carId: 'azure_vanquish', carColor: '#0284c7', stripeColor: 'none', difficulty: 'Tactical' },
  { carId: 'verdant_v12', carColor: '#65a30d', stripeColor: '#141416', difficulty: 'Interceptor' },
  { carId: 'owl_sp600', carColor: '#f1f5f9', stripeColor: '#1e3a8a', difficulty: 'Tactical' },
  { carId: 'apex_gt', carColor: '#f97316', stripeColor: '#141416', difficulty: 'Aggressive' },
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

const CAR_SPEC_BY_ID: Record<CarModelId, CarSpec> = CAR_SPECS.reduce(
  (acc, spec) => {
    acc[spec.id] = spec;
    return acc;
  },
  {} as Record<CarModelId, CarSpec>
);

const MISSILE_TURN_RATE = 3.4;
const MISSILE_MAX_AGE = 3.0;
const AUTO_FIRE_MIN_COOLDOWN = 0.2;

function getCarSpec(carId: CarModelId): CarSpec {
  return CAR_SPEC_BY_ID[carId] ?? CAR_SPECS[0];
}

function pickUniqueBotNames(count: number, excludedNames: string[]): string[] {
  const used = new Set(excludedNames.map((n) => n.trim().toLowerCase()));
  const pool = [...GAMER_NICKNAMES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen: string[] = [];
  for (const name of pool) {
    if (chosen.length >= count) break;
    const key = name.toLowerCase();
    if (!used.has(key)) {
      used.add(key);
      chosen.push(name);
    }
  }
  while (chosen.length < count) {
    chosen.push(`Driver${chosen.length + 1}`);
  }
  return chosen;
}

function createBotBrain(difficulty: BotDifficulty): BotBrainState {
  return {
    difficulty,
    aimSkill: difficulty === 'Interceptor' ? 0.91 : difficulty === 'Tactical' ? 0.84 : 0.79,
    preferredRange: difficulty === 'Aggressive' ? 18 : difficulty === 'Tactical' ? 28 : 24,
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

function thinkBotAI(
  map: MapConfig,
  bot: LocalParticipant,
  brain: BotBrainState,
  allParticipants: LocalParticipant[],
  dt: number
): BotControlOutput {
  const speed = Math.hypot(bot.vx, bot.vz);

  brain.roamTimer -= dt;
  if (brain.roamTimer <= 0) {
    brain.roamTimer = 2.4 + Math.random() * 2.8;
    brain.roamAngle += (Math.random() - 0.5) * 1.9;
  }

  if (bot.underFirePos && brain.evadeTimer <= 0) {
    brain.evadeTimer = 1.1 + Math.random() * 0.6;
    brain.evadeDir = Math.random() > 0.5 ? 1 : -1;
  }
  if (brain.evadeTimer > 0) brain.evadeTimer -= dt;

  let target: LocalParticipant | null = null;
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
      aimDirZ: Math.cos(bot.yaw),
    };
  }

  let goalX = Math.sin(brain.roamAngle) * 48;
  let goalZ = Math.cos(brain.roamAngle) * 48;
  let targetDist = 999;
  let leadX = bot.x + Math.sin(bot.yaw) * 20;
  let leadZ = bot.z + Math.cos(bot.yaw) * 20;

  if (target) {
    targetDist = Math.hypot(target.x - bot.x, target.z - bot.z);
    const spec = getCarSpec(bot.carId);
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
    } else if (brain.difficulty === 'Tactical' && targetDist < brain.preferredRange) {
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
    yawDiff = rayLeft > rayRight ? 1.15 : -1.15;
  }

  const steerLeft = yawDiff > 0.08;
  const steerRight = yawDiff < -0.08;
  const sharpTurn = Math.abs(yawDiff) > 0.72;
  const brake = rayFront < 6.5 && speed > 14;
  const throttle = !brake;
  const drift =
    ((sharpTurn && speed > 18) || (brain.evadeTimer > 0 && speed > 16)) && rayFront > 10;
  const boost =
    brain.nitro > 30 &&
    !sharpTurn &&
    rayFront > 18 &&
    ((target !== null && targetDist > 36) || brain.evadeTimer > 0.4);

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

function stepBotPhysics(
  map: MapConfig,
  bot: LocalParticipant,
  brain: BotBrainState,
  ctrl: BotControlOutput,
  dt: number
): void {
  const spec = getCarSpec(bot.carId);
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
    ((ctrl.throttle ? -0.03 : ctrl.brake ? 0.04 : 0) - surf.slopePitch * 0.7 - bot.bodyPitch) *
    0.2;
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

/**
 * Self-contained client-side 4-driver Pulse Tag Arena simulator.
 * Guarantees Multiplayer / 4-Driver Arena plays cleanly with zero external server required.
 */
export class LocalArenaMatch {
  private readonly roomId: string;
  private readonly mapId: MapId;
  private readonly weatherMode: WeatherMode;
  private readonly mapConfig: MapConfig;
  private readonly localPlayerId = 'local_player';
  private readonly callbacks: LocalArenaMatchCallbacks;

  private phase: 'starting' | 'active' | 'ended' = 'starting';
  private paused = false;
  private participants: LocalParticipant[] = [];
  private projectiles: LocalProjectile[] = [];
  private missiles: LocalMissile[] = [];
  private nextProjectileId = 1;
  private nextMissileId = 1;
  private startingDelay = 1.0;
  private matchElapsedSec = 0;
  private tickTimer: number | null = null;
  private lastTickMs = performance.now();

  constructor(params: LocalMatchParams, callbacks: LocalArenaMatchCallbacks) {
    this.roomId = `ai_${Math.random().toString(36).slice(2, 8)}`;
    this.mapId = params.mapId;
    this.weatherMode = params.weatherMode;
    this.mapConfig = getMapConfig(params.mapId);
    this.callbacks = callbacks;

    this.initRoster(params);
    this.emitLobby(1);
    this.lastTickMs = performance.now();
    this.tickTimer = window.setInterval(() => this.onTick(), 50);
  }

  private initRoster(params: LocalMatchParams): void {
    const spawns = this.mapConfig.spawnPoints;
    const humanSpawn = spawns[0];
    const validCar: CarModelId = CAR_SPEC_BY_ID[params.carId] ? params.carId : 'apex_gt';

    this.participants.push({
      id: this.localPlayerId,
      name: params.playerName,
      carId: validCar,
      carColor: params.carColor || '#f5b800',
      stripeColor: params.stripeColor || 'none',
      isBot: false,
      x: humanSpawn.x,
      y: 0,
      z: humanSpawn.z,
      yaw: humanSpawn.yaw,
      vx: 0,
      vz: 0,
      steer: 0,
      stuntPitch: 0,
      stuntRoll: 0,
      bodyPitch: 0,
      bodyRoll: 0,
      isDrifting: false,
      isBoosting: false,
      hp: MP_CONSTANTS.MAX_HP,
      maxHp: MP_CONSTANTS.MAX_HP,
      livesRemaining: MP_CONSTANTS.MAX_LIVES,
      knockouts: 0,
      eliminations: 0,
      damageDealt: 0,
      alive: true,
      eliminated: false,
      respawnTimer: 0,
      shieldTimer: 2.0,
      weaponEnergy: 100,
      weaponCooldown: 0,
      missileAmmo: MP_CONSTANTS.MISSILE_MAX_AMMO,
      missileCooldown: 0,
      missileReloadTimer: 0,
      barrelIndex: 0,
      underFirePos: null,
      underFireTimer: 0,
    });

    const botNames = pickUniqueBotNames(3, [params.playerName]);
    const templates = [...BOT_ROSTER];
    for (let i = templates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [templates[i], templates[j]] = [templates[j], templates[i]];
    }

    for (let b = 0; b < 3; b++) {
      const tpl = templates[b % templates.length];
      const sp = spawns[(b + 1) % spawns.length];
      this.participants.push({
        id: `bot_local_${b + 1}`,
        name: botNames[b] ?? `Driver${b + 1}`,
        carId: tpl.carId,
        carColor: tpl.carColor,
        stripeColor: tpl.stripeColor,
        isBot: true,
        botDifficulty: tpl.difficulty,
        botBrain: createBotBrain(tpl.difficulty),
        x: sp.x,
        y: 0,
        z: sp.z,
        yaw: sp.yaw,
        vx: 0,
        vz: 0,
        steer: 0,
        stuntPitch: 0,
        stuntRoll: 0,
        bodyPitch: 0,
        bodyRoll: 0,
        isDrifting: false,
        isBoosting: false,
        hp: MP_CONSTANTS.MAX_HP,
        maxHp: MP_CONSTANTS.MAX_HP,
        livesRemaining: MP_CONSTANTS.MAX_LIVES,
        knockouts: 0,
        eliminations: 0,
        damageDealt: 0,
        alive: true,
        eliminated: false,
        respawnTimer: 0,
        shieldTimer: 2.0,
        weaponEnergy: 100,
        weaponCooldown: 0,
        missileAmmo: MP_CONSTANTS.MISSILE_MAX_AMMO,
        missileCooldown: 0,
        missileReloadTimer: 0,
        barrelIndex: 0,
        underFirePos: null,
        underFireTimer: 0,
      });
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.lastTickMs = performance.now();
  }

  public updateLocalVehicleState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    vx: number;
    vz: number;
    steer: number;
    stuntPitch: number;
    stuntRoll: number;
    bodyPitch: number;
    bodyRoll: number;
    isDrifting: boolean;
    isBoosting: boolean;
  }): void {
    if (this.phase !== 'active') return;
    const p = this.participants[0];
    if (!p || !p.alive || p.eliminated) return;
    p.x = state.x;
    p.y = state.y;
    p.z = state.z;
    p.yaw = state.yaw;
    p.vx = state.vx;
    p.vz = state.vz;
    p.steer = state.steer;
    p.stuntPitch = state.stuntPitch;
    p.stuntRoll = state.stuntRoll;
    p.bodyPitch = state.bodyPitch;
    p.bodyRoll = state.bodyRoll;
    p.isDrifting = state.isDrifting;
    p.isBoosting = state.isBoosting;
  }

  public fireLocalWeapon(dirX: number, dirY: number, dirZ: number): void {
    if (this.phase !== 'active' || this.paused) return;
    const p = this.participants[0];
    if (!p || !p.alive || p.eliminated) return;
    const len = Math.hypot(dirX, dirY, dirZ);
    if (len < 0.01) return;
    this.tryFireWeapon(p, dirX / len, Math.max(-0.2, Math.min(0.25, dirY / len)), dirZ / len);
  }

  public launchLocalMissile(): void {
    if (this.phase !== 'active' || this.paused) return;
    const p = this.participants[0];
    if (!p || !p.alive || p.eliminated) return;
    if (p.missileCooldown > 0.02 || p.missileAmmo <= 0) return;

    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);
    let bestTarget: LocalParticipant | null = null;
    let bestScore = Infinity;

    for (const other of this.participants) {
      if (other.id === p.id || !other.alive || other.eliminated) continue;
      const dx = other.x - p.x;
      const dz = other.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > MP_CONSTANTS.MISSILE_LOCK_RANGE || dist < 1.5) continue;
      const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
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
    p.missileCooldown = MP_CONSTANTS.MISSILE_COOLDOWN_SECONDS;

    const launchX = p.x + fwdX * 2.1;
    const launchY = Math.max(0.75, p.y + 0.85);
    const launchZ = p.z + fwdZ * 2.1;
    const tx = bestTarget.x - launchX;
    const tz = bestTarget.z - launchZ;
    const tLen = Math.max(0.01, Math.hypot(tx, tz));

    this.missiles.push({
      id: this.nextMissileId++,
      ownerId: p.id,
      targetId: bestTarget.id,
      x: launchX,
      y: launchY,
      z: launchZ,
      vx: (tx / tLen) * MP_CONSTANTS.MISSILE_SPEED,
      vy: 0,
      vz: (tz / tLen) * MP_CONSTANTS.MISSILE_SPEED,
      age: 0,
      maxAge: MISSILE_MAX_AGE,
    });

    this.callbacks.onMissileLaunch?.({
      ownerId: p.id,
      targetId: bestTarget.id,
      x: Number(launchX.toFixed(2)),
      y: Number(launchY.toFixed(2)),
      z: Number(launchZ.toFixed(2)),
    });
  }

  public stop(): void {
    this.phase = 'ended';
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private serializeLobbyParticipants(): MpParticipantLobby[] {
    return this.participants.map((p) => ({
      id: p.id,
      name: p.name,
      carId: p.carId,
      carColor: p.carColor,
      stripeColor: p.stripeColor,
      isBot: p.isBot,
      botDifficulty: p.botDifficulty,
      ready: true,
    }));
  }

  private emitLobby(countdownSec: number): void {
    this.callbacks.onLobbyUpdate({
      roomId: this.roomId,
      mapId: this.mapId,
      weatherMode: this.weatherMode,
      statusText: 'AI Pulse Tag Arena ready · Deploying drivers...',
      phase: 'starting',
      countdownSec,
      realPlayerCount: 1,
      maxPlayers: MP_CONSTANTS.MAX_PLAYERS,
      participants: this.serializeLobbyParticipants(),
    });
  }

  private onTick(): void {
    if (this.phase === 'ended') return;
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.01, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;

    if (this.paused) return;

    if (this.phase === 'starting') {
      this.startingDelay -= dt;
      if (this.startingDelay <= 0) {
        this.phase = 'active';
        const local = this.participants[0];
        this.callbacks.onMatchStart({
          roomId: this.roomId,
          mapId: this.mapId,
          weatherMode: this.weatherMode,
          localPlayerId: this.localPlayerId,
          participants: this.serializeLobbyParticipants(),
          spawn: { x: local.x, y: local.y, z: local.z, yaw: local.yaw },
        });
      }
      return;
    }

    this.matchElapsedSec += dt;

    for (const p of this.participants) {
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

      const spec = getCarSpec(p.carId);
      if (p.weaponCooldown > 0) p.weaponCooldown = Math.max(0, p.weaponCooldown - dt);
      p.weaponEnergy = Math.min(100, p.weaponEnergy + spec.weapon.rechargeRate * dt);

      if (p.missileCooldown > 0) p.missileCooldown = Math.max(0, p.missileCooldown - dt);
      if (p.missileAmmo < MP_CONSTANTS.MISSILE_MAX_AMMO) {
        p.missileReloadTimer += dt;
        if (p.missileReloadTimer >= MP_CONSTANTS.MISSILE_RELOAD_SECONDS) {
          p.missileAmmo = Math.min(MP_CONSTANTS.MISSILE_MAX_AMMO, p.missileAmmo + 1);
          p.missileReloadTimer =
            p.missileAmmo >= MP_CONSTANTS.MISSILE_MAX_AMMO
              ? 0
              : p.missileReloadTimer - MP_CONSTANTS.MISSILE_RELOAD_SECONDS;
        }
      } else {
        p.missileReloadTimer = 0;
      }

      if (p.isBot && p.botBrain) {
        const ctrl = thinkBotAI(this.mapConfig, p, p.botBrain, this.participants, dt);
        stepBotPhysics(this.mapConfig, p, p.botBrain, ctrl, dt);
        if (ctrl.fire) {
          this.tryFireWeapon(p, ctrl.aimDirX, 0.005, ctrl.aimDirZ);
        }
      }
    }

    this.stepProjectiles(dt);
    this.stepMissiles(dt);
    this.resolveVehicleBump();

    if (this.phase !== 'active') return;

    this.callbacks.onWorldSnapshot({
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
        missileMaxAmmo: MP_CONSTANTS.MISSILE_MAX_AMMO,
        missileCooldown: Number(Math.max(0, p.missileCooldown).toFixed(1)),
        missileReloadProgress: Number(
          (p.missileAmmo >= MP_CONSTANTS.MISSILE_MAX_AMMO
            ? 1
            : Math.min(1, p.missileReloadTimer / MP_CONSTANTS.MISSILE_RELOAD_SECONDS)
          ).toFixed(2)
        ),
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
        color: b.color,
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
        vz: Number(m.vz.toFixed(1)),
      })),
    });
  }

  private tryFireWeapon(p: LocalParticipant, dirX: number, dirY: number, dirZ: number): void {
    const spec = getCarSpec(p.carId);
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
      maxAge: 1.25,
    });
    if (this.projectiles.length > 140) {
      this.projectiles.shift();
    }

    this.callbacks.onWeaponFire?.({
      shooterId: p.id,
      projectileId,
      x: Number(muzzleX.toFixed(2)),
      y: Number(muzzleY.toFixed(2)),
      z: Number(muzzleZ.toFixed(2)),
      dirX: Number(dirX.toFixed(3)),
      dirY: Number(dirY.toFixed(3)),
      dirZ: Number(dirZ.toFixed(3)),
    });
  }

  private stepProjectiles(dt: number): void {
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

        if (
          Math.abs(b.x) > this.mapConfig.halfExtent ||
          Math.abs(b.z) > this.mapConfig.halfExtent
        ) {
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
          if (
            b.y <= box.height &&
            isPointInsideBox(b.x, b.z, box.x, box.z, box.halfW, box.halfL, box.yaw, 0.1)
          ) {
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
          const hitFront =
            (b.x - frontX) * (b.x - frontX) + (b.z - frontZ) * (b.z - frontZ) <= hitR * hitR;
          const hitRear =
            (b.x - rearX) * (b.x - rearX) + (b.z - rearZ) * (b.z - rearZ) <= hitR * hitR;

          if (hitFront || hitRear) {
            removed = true;
            this.applyHit(target, b.ownerId, b.x, b.y, b.z, MP_CONSTANTS.DAMAGE_PER_HIT, 'bullet');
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

  private stepMissiles(dt: number): void {
    const subSteps = 3;
    const subDt = dt / subSteps;

    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.age += dt;
      if (m.age >= m.maxAge) {
        this.missiles.splice(i, 1);
        this.callbacks.onMissileImpact?.({
          x: Number(m.x.toFixed(2)),
          y: Number(m.y.toFixed(2)),
          z: Number(m.z.toFixed(2)),
          hitVehicle: false,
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
              const diff = normalizeAngle(desiredYaw - curYaw);
              const maxTurn = MISSILE_TURN_RATE * subDt;
              const nextYaw = curYaw + Math.max(-maxTurn, Math.min(maxTurn, diff));
              const desiredVy = (dy / dist) * MP_CONSTANTS.MISSILE_SPEED;
              m.vy += (desiredVy - m.vy) * Math.min(1, 5 * subDt);
              const horizSpeed = Math.sqrt(
                Math.max(100, MP_CONSTANTS.MISSILE_SPEED * MP_CONSTANTS.MISSILE_SPEED - m.vy * m.vy)
              );
              m.vx = Math.sin(nextYaw) * horizSpeed;
              m.vz = Math.cos(nextYaw) * horizSpeed;
            }
          }
        }

        m.x += m.vx * subDt;
        m.y = Math.max(0.45, m.y + m.vy * subDt);
        m.z += m.vz * subDt;

        if (
          Math.abs(m.x) > this.mapConfig.halfExtent ||
          Math.abs(m.z) > this.mapConfig.halfExtent
        ) {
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
          if (
            m.y <= box.height &&
            isPointInsideBox(m.x, m.z, box.x, box.z, box.halfW, box.halfL, box.yaw, 0.25)
          ) {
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
          const hitFront =
            (m.x - frontX) * (m.x - frontX) + (m.z - frontZ) * (m.z - frontZ) <= hitR * hitR;
          const hitRear =
            (m.x - rearX) * (m.x - rearX) + (m.z - rearZ) * (m.z - rearZ) <= hitR * hitR;

          if (hitFront || hitRear) {
            removed = true;
            hitVehicle = true;
            this.applyHit(
              target,
              m.ownerId,
              m.x,
              m.y,
              m.z,
              MP_CONSTANTS.MISSILE_DAMAGE,
              'missile'
            );
            break;
          }
        }
        if (removed) break;
      }

      if (removed) {
        this.missiles.splice(i, 1);
        this.callbacks.onMissileImpact?.({
          x: Number(m.x.toFixed(2)),
          y: Number(m.y.toFixed(2)),
          z: Number(m.z.toFixed(2)),
          hitVehicle,
        });
      }
    }
  }

  private applyHit(
    target: LocalParticipant,
    attackerId: string,
    hitX: number,
    hitY: number,
    hitZ: number,
    damageAmount: number,
    hitKind: 'bullet' | 'missile'
  ): void {
    if (target.shieldTimer > 0) return;

    const attacker = this.participants.find((p) => p.id === attackerId);
    target.hp = Math.max(0, target.hp - damageAmount);

    if (attacker) {
      attacker.damageDealt += damageAmount;
      target.underFirePos = { x: attacker.x, z: attacker.z };
      target.underFireTimer = 2.0;
    }

    this.callbacks.onCombatHit({
      targetId: target.id,
      attackerId,
      attackerName: attacker?.name ?? 'UNKNOWN',
      newHp: target.hp,
      damage: damageAmount,
      hitKind,
      x: Number(hitX.toFixed(2)),
      y: Number(hitY.toFixed(2)),
      z: Number(hitZ.toFixed(2)),
    });

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.knockouts++;
      target.livesRemaining = Math.max(0, MP_CONSTANTS.MAX_LIVES - target.knockouts);

      if (attacker && attacker.id !== target.id) {
        attacker.eliminations++;
      }

      const permanentlyEliminated = target.livesRemaining === 0;
      if (permanentlyEliminated) {
        target.eliminated = true;
        target.respawnTimer = 0;
      } else {
        target.respawnTimer = MP_CONSTANTS.RESPAWN_DELAY_SECONDS;
      }

      this.callbacks.onKnockout({
        victimId: target.id,
        victimName: target.name,
        attackerId: attacker ? attacker.id : null,
        attackerName: attacker ? attacker.name : null,
        livesRemaining: target.livesRemaining,
        permanentlyEliminated,
        respawnSec: permanentlyEliminated ? 0 : MP_CONSTANTS.RESPAWN_DELAY_SECONDS,
        x: Number(target.x.toFixed(2)),
        y: Number(target.y.toFixed(2)),
        z: Number(target.z.toFixed(2)),
      });

      if (permanentlyEliminated) {
        this.checkWinner();
      }
    }
  }

  private respawnParticipant(p: LocalParticipant): void {
    if (p.eliminated || p.livesRemaining <= 0) return;
    const occupied = this.participants
      .filter((o) => o.id !== p.id && o.alive && !o.eliminated)
      .map((o) => ({ x: o.x, z: o.z }));

    const sp = pickSafeSpawnPoint(this.mapId, occupied);
    p.x = sp.x;
    p.y = 0;
    p.z = sp.z;
    p.yaw = sp.yaw;
    p.vx = 0;
    p.vz = 0;
    p.stuntPitch = 0;
    p.stuntRoll = 0;
    p.hp = MP_CONSTANTS.MAX_HP;
    p.alive = true;
    p.shieldTimer = MP_CONSTANTS.RESPAWN_SHIELD_SECONDS;
    p.weaponEnergy = 100;
    p.missileAmmo = MP_CONSTANTS.MISSILE_MAX_AMMO;
    p.missileCooldown = 0;
    p.missileReloadTimer = 0;

    this.callbacks.onRespawn({
      participantId: p.id,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      hp: p.hp,
      livesRemaining: p.livesRemaining,
    });
  }

  private resolveVehicleBump(): void {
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
        if (distSq < minDist * minDist && distSq > 0.001) {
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

  private checkWinner(): void {
    if (this.phase !== 'active') return;
    const activeSurvivors = this.participants.filter((p) => !p.eliminated);
    if (activeSurvivors.length > 1) return;

    this.stop();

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
      placement: idx + 1,
    }));

    const local = this.participants[0];
    const myStanding = standings.find((s) => s.id === local.id);
    const placement = myStanding?.placement ?? 4;
    const placementBonus =
      placement === 1 ? 350 : placement === 2 ? 200 : placement === 3 ? 120 : 75;
    const killCoins = local.eliminations * 90;
    const dmgCoins = Math.floor(local.damageDealt / 5);
    const localCoinsEarned = placementBonus + killCoins + dmgCoins;
    const localXpEarned = Math.round(
      placementBonus * 0.8 + local.eliminations * 60 + local.damageDealt * 0.4
    );

    this.callbacks.onMatchOver({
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
      newLevel: 1,
    });
  }
}
