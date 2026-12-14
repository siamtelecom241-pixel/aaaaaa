import type { WebSocket } from 'ws';
import {
  SERVER_CAR_SPECS,
  getMapConfig,
  isPointInsideBox,
  pickSafeSpawnPoint,
} from './arenaData.ts';
import type {
  MapConfig,
  ServerCarSpec,
  SharedMapId,
  SharedWeatherMode,
} from './arenaData.ts';
import {
  BOT_ROSTER,
  createBotBrain,
  pickUniqueBotNames,
  stepBotPhysics,
  thinkBotAI,
} from './botAI.ts';
import type { BotBrainState, BotDifficulty } from './botAI.ts';

export const MAX_PLAYERS = 4;
export const MAX_HP = 200;
export const DAMAGE_PER_HIT = 10;
export const MAX_LIVES = 4;
export const MATCHMAKING_SECONDS = 10;
export const RESPAWN_DELAY_SECONDS = 3.0;
export const RESPAWN_SHIELD_SECONDS = 2.5;
export const AUTO_FIRE_MIN_COOLDOWN = 0.20;
export const MISSILE_MAX_AMMO = 3;
export const MISSILE_COOLDOWN_SECONDS = 4.5;
export const MISSILE_RELOAD_SECONDS = 7.5;
export const MISSILE_DAMAGE = 40;
export const MISSILE_SPEED = 74;
export const MISSILE_TURN_RATE = 3.4;
export const MISSILE_LOCK_RANGE = 95;
export const MISSILE_MAX_AGE = 3.0;

export interface RoomParticipant {
  id: string;
  sessionToken: string;
  socket: WebSocket | null;
  connected: boolean;
  disconnectGraceTimer: number;
  name: string;
  carId: ServerCarSpec['id'];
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
  lastStateTime: number;
  underFirePos: { x: number; z: number } | null;
  underFireTimer: number;
}

interface ServerProjectile {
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

interface ServerMissile {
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

export interface JoinRequest {
  id: string;
  sessionToken: string;
  socket: WebSocket;
  name: string;
  carId: ServerCarSpec['id'];
  carColor: string;
  stripeColor: string;
}

export class CombatRoom {
  public readonly roomId: string;
  public readonly mapId: SharedMapId;
  public readonly weatherMode: SharedWeatherMode;
  private readonly mapConfig: MapConfig;
  public phase: 'searching' | 'starting' | 'active' | 'ended' = 'searching';
  public participants: RoomParticipant[] = [];
  private projectiles: ServerProjectile[] = [];
  private missiles: ServerMissile[] = [];
  private nextProjectileId = 1;
  private nextMissileId = 1;

  private countdownSec = MATCHMAKING_SECONDS;
  private countdownAccum = 0;
  private startingDelay = 0;
  private matchElapsedSec = 0;
  private tickInterval: NodeJS.Timeout | null = null;
  private lastTickMs = Date.now();
  private onEmptyOrEnded: (roomId: string) => void;

  constructor(
    roomId: string,
    mapId: SharedMapId,
    weatherMode: SharedWeatherMode,
    onEmptyOrEnded: (roomId: string) => void
  ) {
    this.roomId = roomId;
    this.mapId = mapId;
    this.weatherMode = weatherMode;
    this.mapConfig = getMapConfig(mapId);
    this.onEmptyOrEnded = onEmptyOrEnded;
    this.startLoop();
  }

  public hasHumanSpace(): boolean {
    return (
      this.phase === 'searching' &&
      this.participants.filter((p) => !p.isBot).length < MAX_PLAYERS
    );
  }

  public getRealPlayerCount(): number {
    return this.participants.filter((p) => !p.isBot && p.connected).length;
  }

  public addHumanPlayer(req: JoinRequest): RoomParticipant | null {
    if (!this.hasHumanSpace()) return null;

    // Prevent duplicate join by same sessionToken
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
    const validCar = SERVER_CAR_SPECS[req.carId] ? req.carId : 'apex_gt';

    const participant: RoomParticipant = {
      id: req.id,
      sessionToken: req.sessionToken,
      socket: req.socket,
      connected: true,
      disconnectGraceTimer: 0,
      name: req.name,
      carId: validCar,
      carColor: req.carColor || '#f5b800',
      stripeColor: req.stripeColor || 'none',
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
      shieldTimer: 2.0,
      weaponEnergy: 100,
      weaponCooldown: 0,
      missileAmmo: MISSILE_MAX_AMMO,
      missileCooldown: 0,
      missileReloadTimer: 0,
      barrelIndex: 0,
      lastStateTime: Date.now(),
      underFirePos: null,
      underFireTimer: 0,
    };

    this.participants.push(participant);
    this.broadcastLobby();

    if (this.participants.length >= MAX_PLAYERS) {
      this.beginStartingSequence();
    }
    return participant;
  }

  public reconnectHuman(sessionToken: string, socket: WebSocket): RoomParticipant | null {
    const p = this.participants.find((x) => x.sessionToken === sessionToken && !x.isBot);
    if (!p || this.phase === 'ended') return null;

    p.socket = socket;
    p.connected = true;
    p.disconnectGraceTimer = 0;

    if (this.phase === 'searching' || this.phase === 'starting') {
      this.broadcastLobby();
    } else if (this.phase === 'active') {
      this.sendTo(p, {
        type: 'match:start',
        roomId: this.roomId,
        mapId: this.mapId,
        weatherMode: this.weatherMode,
        localPlayerId: p.id,
        participants: this.serializeLobbyParticipants(),
        spawn: { x: p.x, y: p.y, z: p.z, yaw: p.yaw },
      });
    }
    return p;
  }

  public handleDisconnect(participantId: string, immediateLeave = false): void {
    const idx = this.participants.findIndex((p) => p.id === participantId);
    if (idx === -1) return;
    const p = this.participants[idx];
    p.socket = null;
    p.connected = false;

    if (this.phase === 'searching' || this.phase === 'starting') {
      this.participants.splice(idx, 1);
      if (this.participants.filter((x) => !x.isBot).length === 0) {
        this.destroy();
        return;
      }
      if (this.phase === 'starting') {
        this.phase = 'searching';
      }
      this.broadcastLobby();
      return;
    }

    if (this.phase === 'active') {
      if (immediateLeave) {
        this.abandonParticipant(p);
      } else {
        p.disconnectGraceTimer = 8.0; // Allow brief network drop reconnect
      }
    }
  }

  private abandonParticipant(p: RoomParticipant): void {
    if (!p.eliminated) {
      p.alive = false;
      p.eliminated = true;
      p.hp = 0;
      p.livesRemaining = 0;
      this.broadcast({
        type: 'combat:knockout',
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
          z: p.z,
        },
      });
    }

    if (this.getRealPlayerCount() === 0) {
      this.destroy();
      return;
    }
    this.checkWinner();
  }

  private beginStartingSequence(): void {
    if (this.phase !== 'searching') return;

    // Fill missing slots up to 4 with Smart AI Bots using unique random gamer-style nicknames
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
        shieldTimer: 2.0,
        weaponEnergy: 100,
        weaponCooldown: 0,
        missileAmmo: MISSILE_MAX_AMMO,
        missileCooldown: 0,
        missileReloadTimer: 0,
        barrelIndex: 0,
        lastStateTime: Date.now(),
        underFirePos: null,
        underFireTimer: 0,
      });
    }

    this.phase = 'starting';
    this.startingDelay = 1.25;
    this.broadcastLobby();
  }

  private startMatchNow(): void {
    this.phase = 'active';
    this.matchElapsedSec = 0;

    // Place all 4 participants cleanly at their starting arena spots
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
      p.shieldTimer = 2.0;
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
          type: 'match:start',
          roomId: this.roomId,
          mapId: this.mapId,
          weatherMode: this.weatherMode,
          localPlayerId: p.id,
          participants: lobbyList,
          spawn: { x: p.x, y: p.y, z: p.z, yaw: p.yaw },
        });
      }
    }
  }

  public handleClientState(participantId: string, payload: Record<string, unknown>): void {
    if (this.phase !== 'active') return;
    const p = this.participants.find((x) => x.id === participantId && !x.isBot);
    if (!p || !p.alive || p.eliminated) return;

    const now = Date.now();
    const dtSec = Math.max(0.016, Math.min(0.25, (now - p.lastStateTime) / 1000));
    p.lastStateTime = now;

    const nx = Number(payload.x);
    const ny = Number(payload.y);
    const nz = Number(payload.z);
    const nyaw = Number(payload.yaw);
    const nvx = Number(payload.vx);
    const nvz = Number(payload.vz);

    if (
      !Number.isFinite(nx) ||
      !Number.isFinite(ny) ||
      !Number.isFinite(nz) ||
      !Number.isFinite(nyaw) ||
      !Number.isFinite(nvx) ||
      !Number.isFinite(nvz)
    ) {
      return;
    }

    // Server-side movement anti-cheat validation
    const spec = SERVER_CAR_SPECS[p.carId];
    const maxAllowedSpeed = spec.topSpeed * 1.55;
    const stepDist = Math.hypot(nx - p.x, nz - p.z);
    const maxStep = maxAllowedSpeed * dtSec + 8.0; // generous latency margin
    if (stepDist > maxStep) {
      return; // Discard impossible teleportation packet
    }

    const limit = this.mapConfig.halfExtent - 2.0;
    p.x = Math.max(-limit, Math.min(limit, nx));
    p.y = Math.max(0, Math.min(28, ny));
    p.z = Math.max(-limit, Math.min(limit, nz));
    p.yaw = nyaw;
    p.vx = Math.max(-maxAllowedSpeed, Math.min(maxAllowedSpeed, nvx));
    p.vz = Math.max(-maxAllowedSpeed, Math.min(maxAllowedSpeed, nvz));
    p.steer = Number.isFinite(Number(payload.steer))
      ? Math.max(-1, Math.min(1, Number(payload.steer)))
      : 0;
    p.stuntPitch = Number.isFinite(Number(payload.stuntPitch)) ? Number(payload.stuntPitch) : 0;
    p.stuntRoll = Number.isFinite(Number(payload.stuntRoll)) ? Number(payload.stuntRoll) : 0;
    p.bodyPitch = Number.isFinite(Number(payload.bodyPitch)) ? Number(payload.bodyPitch) : 0;
    p.bodyRoll = Number.isFinite(Number(payload.bodyRoll)) ? Number(payload.bodyRoll) : 0;
    p.isDrifting = Boolean(payload.isDrifting);
    p.isBoosting = Boolean(payload.isBoosting);
  }

  public handleClientFire(participantId: string, payload: Record<string, unknown>): void {
    if (this.phase !== 'active') return;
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

  public handleClientMissile(participantId: string): void {
    if (this.phase !== 'active') return;
    const p = this.participants.find((x) => x.id === participantId && !x.isBot);
    if (!p || !p.alive || p.eliminated) return;
    if (p.missileCooldown > 0.02 || p.missileAmmo <= 0) return;

    // Select valid alive opponent vehicle within MISSILE_LOCK_RANGE
    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);
    let bestTarget: RoomParticipant | null = null;
    let bestScore = Infinity;

    for (const other of this.participants) {
      if (other.id === p.id || !other.alive || other.eliminated) continue;
      const dx = other.x - p.x;
      const dz = other.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > MISSILE_LOCK_RANGE || dist < 1.5) continue;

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
      maxAge: MISSILE_MAX_AGE,
    });

    this.broadcast({
      type: 'combat:missile_launch',
      event: {
        ownerId: p.id,
        targetId: bestTarget.id,
        x: Number(launchX.toFixed(2)),
        y: Number(launchY.toFixed(2)),
        z: Number(launchZ.toFixed(2)),
      },
    });
  }

  private tryFireWeapon(p: RoomParticipant, dirX: number, dirY: number, dirZ: number): void {
    const spec = SERVER_CAR_SPECS[p.carId];
    const w = spec.weapon;

    // Server-authoritative cooldown & energy enforcement
    if (p.weaponCooldown > 0.02 || p.weaponEnergy < w.energyCost) return;

    p.weaponCooldown = Math.max(AUTO_FIRE_MIN_COOLDOWN, w.fireInterval);
    p.weaponEnergy = Math.max(0, p.weaponEnergy - w.energyCost);

    // Spawn bullet from alternating barrel side so every projectile hit deals exact 10 HP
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

    this.broadcast({
      type: 'combat:fire',
      event: {
        shooterId: p.id,
        projectileId,
        x: Number(muzzleX.toFixed(2)),
        y: Number(muzzleY.toFixed(2)),
        z: Number(muzzleZ.toFixed(2)),
        dirX: Number(dirX.toFixed(3)),
        dirY: Number(dirY.toFixed(3)),
        dirZ: Number(dirZ.toFixed(3)),
      },
    });
  }

  private startLoop(): void {
    this.tickInterval = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.1, Math.max(0.01, (now - this.lastTickMs) / 1000));
      this.lastTickMs = now;
      this.step(dt);
    }, 50); // 20 Hz server simulation
  }

  private step(dt: number): void {
    if (this.phase === 'ended') return;

    if (this.phase === 'searching') {
      if (this.participants.length > 0) {
        this.countdownAccum += dt;
        if (this.countdownAccum >= 1.0) {
          this.countdownAccum -= 1.0;
          this.countdownSec = Math.max(0, this.countdownSec - 1);
          this.broadcastLobby();
          if (this.countdownSec <= 0) {
            this.beginStartingSequence();
          }
        }
      }
      return;
    }

    if (this.phase === 'starting') {
      this.startingDelay -= dt;
      if (this.startingDelay <= 0) {
        this.startMatchNow();
      }
      return;
    }

    // Active combat step
    this.matchElapsedSec += dt;

    // 1. Update participants (timers, disconnect grace, respawn, weapon energy, bot AI)
    for (const p of this.participants) {
      if (!p.isBot && !p.connected && !p.eliminated) {
        p.disconnectGraceTimer -= dt;
        if (p.disconnectGraceTimer <= 0) {
          this.abandonParticipant(p);
          if (this.phase !== 'active') return;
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
          p.missileReloadTimer =
            p.missileAmmo >= MISSILE_MAX_AMMO
              ? 0
              : p.missileReloadTimer - MISSILE_RELOAD_SECONDS;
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
          this.tryFireWeapon(p, ctrl.aimDirX, 0.005, ctrl.aimDirZ);
        }
      }
    }

    // 2. Step projectiles & homing missiles (3 sub-steps to prevent tunneling)
    this.stepProjectiles(dt);
    this.stepMissiles(dt);

    // 3. Vehicle-to-vehicle soft collision separation
    this.resolveVehicleBump();

    // 4. Broadcast authoritative 20 Hz world snapshot
    this.broadcast({
      type: 'world:snapshot',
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
            (p.missileAmmo >= MISSILE_MAX_AMMO
              ? 1
              : Math.min(1, p.missileReloadTimer / MISSILE_RELOAD_SECONDS)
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
      },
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

        // Arena boundary check
        if (
          Math.abs(b.x) > this.mapConfig.halfExtent ||
          Math.abs(b.z) > this.mapConfig.halfExtent
        ) {
          removed = true;
          break;
        }

        // Obstacle collision check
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

        // Vehicle dual-sphere hitbox check (front & rear spheres along car yaw)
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
            (b.x - frontX) * (b.x - frontX) + (b.z - frontZ) * (b.z - frontZ) <=
            hitR * hitR;
          const hitRear =
            (b.x - rearX) * (b.x - rearX) + (b.z - rearZ) * (b.z - rearZ) <=
            hitR * hitR;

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

  private stepMissiles(dt: number): void {
    const subSteps = 3;
    const subDt = dt / subSteps;

    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.age += dt;
      if (m.age >= m.maxAge) {
        this.missiles.splice(i, 1);
        this.broadcast({
          type: 'combat:missile_impact',
          event: {
            x: Number(m.x.toFixed(2)),
            y: Number(m.y.toFixed(2)),
            z: Number(m.z.toFixed(2)),
            hitVehicle: false,
          },
        });
        continue;
      }

      let removed = false;
      let hitVehicle = false;

      for (let s = 0; s < subSteps; s++) {
        // Gentle homing steering toward locked alive target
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
              const desiredVy = (dy / dist) * MISSILE_SPEED;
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

        // Arena boundary check
        if (
          Math.abs(m.x) > this.mapConfig.halfExtent ||
          Math.abs(m.z) > this.mapConfig.halfExtent
        ) {
          removed = true;
          break;
        }

        // Obstacle collision check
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

        // Vehicle dual-sphere hitbox check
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
            (m.x - frontX) * (m.x - frontX) + (m.z - frontZ) * (m.z - frontZ) <=
            hitR * hitR;
          const hitRear =
            (m.x - rearX) * (m.x - rearX) + (m.z - rearZ) * (m.z - rearZ) <=
            hitR * hitR;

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
              'missile'
            );
            break;
          }
        }
        if (removed) break;
      }

      if (removed) {
        this.missiles.splice(i, 1);
        this.broadcast({
          type: 'combat:missile_impact',
          event: {
            x: Number(m.x.toFixed(2)),
            y: Number(m.y.toFixed(2)),
            z: Number(m.z.toFixed(2)),
            hitVehicle,
          },
        });
      }
    }
  }

  private applyHit(
    target: RoomParticipant,
    attackerId: string,
    hitX: number,
    hitY: number,
    hitZ: number,
    damageAmount = DAMAGE_PER_HIT,
    hitKind: 'bullet' | 'missile' = 'bullet'
  ): void {
    // Respawn shield blocks immediate spawn-camp damage
    if (target.shieldTimer > 0) return;

    const attacker = this.participants.find((p) => p.id === attackerId);
    target.hp = Math.max(0, target.hp - damageAmount);

    if (attacker) {
      attacker.damageDealt += damageAmount;
      target.underFirePos = { x: attacker.x, z: attacker.z };
      target.underFireTimer = 2.0;
    }

    this.broadcast({
      type: 'combat:hit',
      event: {
        targetId: target.id,
        attackerId,
        attackerName: attacker?.name ?? 'UNKNOWN',
        newHp: target.hp,
        damage: damageAmount,
        hitKind,
        x: Number(hitX.toFixed(2)),
        y: Number(hitY.toFixed(2)),
        z: Number(hitZ.toFixed(2)),
      },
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
        type: 'combat:knockout',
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
          z: Number(target.z.toFixed(2)),
        },
      });

      if (permanentlyEliminated) {
        this.checkWinner();
      }
    }
  }

  private respawnParticipant(p: RoomParticipant): void {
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
    p.hp = MAX_HP;
    p.alive = true;
    p.shieldTimer = RESPAWN_SHIELD_SECONDS;
    p.weaponEnergy = 100;
    p.missileAmmo = MISSILE_MAX_AMMO;
    p.missileCooldown = 0;
    p.missileReloadTimer = 0;

    this.broadcast({
      type: 'combat:respawn',
      event: {
        participantId: p.id,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        hp: p.hp,
        livesRemaining: p.livesRemaining,
      },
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

    this.phase = 'ended';

    // Sort standings: survivor first, then by eliminations & damage dealt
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
        type: 'match:over',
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
          newLevel: 1,
        },
      });
    }

    // Close room cleanly after sending final results
    setTimeout(() => this.destroy(), 2500);
  }

  private serializeLobbyParticipants() {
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

  private broadcastLobby(): void {
    const realCount = this.participants.filter((p) => !p.isBot).length;
    const statusText =
      this.phase === 'starting'
        ? 'Starting match...'
        : realCount >= MAX_PLAYERS
          ? `Players found: ${MAX_PLAYERS}/${MAX_PLAYERS}`
          : `Players found: ${realCount}/${MAX_PLAYERS} · Searching for players...`;

    this.broadcast({
      type: 'lobby:update',
      lobby: {
        roomId: this.roomId,
        mapId: this.mapId,
        weatherMode: this.weatherMode,
        statusText,
        phase: this.phase === 'ended' ? 'active' : this.phase,
        countdownSec: this.phase === 'starting' ? 0 : this.countdownSec,
        realPlayerCount: realCount,
        maxPlayers: MAX_PLAYERS,
        participants: this.serializeLobbyParticipants(),
      },
    });
  }

  private sendTo(p: RoomParticipant, data: unknown): void {
    if (!p.socket || p.socket.readyState !== 1) return;
    try {
      p.socket.send(JSON.stringify(data));
    } catch {
      // Ignore send failures on closing sockets
    }
  }

  private broadcast(data: unknown): void {
    const json = JSON.stringify(data);
    for (const p of this.participants) {
      if (!p.isBot && p.socket && p.socket.readyState === 1) {
        try {
          p.socket.send(json);
        } catch {
          // Ignore send failures
        }
      }
    }
  }

  public destroy(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    this.phase = 'ended';
    this.onEmptyOrEnded(this.roomId);
  }
}
