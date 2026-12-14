import {
  BoxCollider,
  CheckpointNode,
  CircleCollider,
  getSurfaceElevationAt,
  isPointInsideBox,
  MapConfig,
  PlatformVolume,
  RampVolume,
  SpawnPoint,
} from '../../shared/mapConfigs';
import { CAR_SPECS, GAME_MODES } from '../constants/gameData';
import {
  CameraMode,
  CarSpec,
  GameMode,
  GameSettings,
  HudSnapshot,
  LiveInputState,
  StuntType,
} from '../types/game';

export interface PhysicsCallbacks {
  onSkid: (lx: number, lz: number, rx: number, rz: number, yaw: number) => void;
  onSmoke: (lx: number, lz: number, rx: number, rz: number, intensity: number) => void;
  onLanding: (x: number, y: number, z: number, impact: number) => void;
  onCollision: (x: number, y: number, z: number, impact: number) => void;
  onStuntLaunch: () => void;
  onCheckpoint: () => void;
  onSetActiveCheckpoint: (node: CheckpointNode | null, colorHex?: number) => void;
  onShake: (amount: number) => void;
  onModeFinish: (snapshot: HudSnapshot) => void;
}

export class DriftPhysics {
  // World position & orientation
  public x = 0;
  public y = 0;
  public z = 0;
  public yaw = 0.25; // Facing slightly diagonal like screenshot
  public vx = 0;
  public vy = 0;
  public vz = 0;

  // Visual body suspension & stunt orientation
  public steerAngle = 0;
  public visualFrontWheelSteer = 0;
  public wheelSpinAngle = 0;
  public bodyPitch = 0;
  public bodyRoll = 0;
  public stuntPitch = 0;
  public stuntRoll = 0;
  private stuntPitchVel = 0;
  private stuntRollVel = 0;
  private activeStuntLabel: string | null = null;

  // Drift & Nitro state
  public nitro = 100;
  public isBoosting = false;
  public isDrifting = false;
  public driftIntensity = 0;
  public driftScore = 0;
  public driftMultiplier = 1;
  private driftHoldGrace = 0;

  // Scoring & Game Mode state
  public totalScore = 0;
  public bestDrift = 0;
  public stuntBanner: string | null = null;
  private stuntBannerTimer = 0;
  private stuntBannerKey = 0;

  public gameMode: GameMode = 'free_roam';
  public timeRemaining = 0;
  public checkpointsPassed = 0;
  public checkpointsTotal = 0;
  public crashes = 0;
  public modeComplete = false;
  public modeOutcomeText = '';

  // Weapon & Target Combat state
  public weaponEnergy = 100;
  public weaponCooldown = 0;
  public targetsHitThisRun = 0;
  public targetsDestroyedThisRun = 0;
  public activeTargetHpRatio: number | null = null;
  public hitMarkerTimer = 0;
  public sessionCoinsEarned = 0;
  public stuntCountThisRun = 0;

  private mapConfig: MapConfig;
  private halfExtent: number;
  private colliders: CircleCollider[];
  private boxColliders: BoxCollider[];
  private ramps: RampVolume[];
  private platforms: PlatformVolume[];
  private timeTrialNodes: CheckpointNode[];
  private obstacleNodes: CheckpointNode[];
  private defaultSpawn: SpawnPoint;
  private callbacks: PhysicsCallbacks;

  private wasAirborne = false;
  private airTime = 0;
  private skidTickAccum = 0;
  private collisionCooldown = 0;
  private gear = 'N';
  private rpmRatio = 0.15;

  constructor(mapConfig: MapConfig, callbacks: PhysicsCallbacks) {
    this.mapConfig = mapConfig;
    this.halfExtent = mapConfig.halfExtent;
    this.colliders = mapConfig.colliders;
    this.boxColliders = mapConfig.boxColliders;
    this.ramps = mapConfig.ramps;
    this.platforms = mapConfig.platforms;
    this.timeTrialNodes = mapConfig.timeTrialCheckpoints;
    this.obstacleNodes = mapConfig.obstacleGates;
    this.defaultSpawn = mapConfig.defaultSpawn;
    this.callbacks = callbacks;
    this.x = this.defaultSpawn.x;
    this.z = this.defaultSpawn.z;
    this.yaw = this.defaultSpawn.yaw;
  }

  public setArenaData(mapConfig: MapConfig): void {
    this.mapConfig = mapConfig;
    this.halfExtent = mapConfig.halfExtent;
    this.colliders = mapConfig.colliders;
    this.boxColliders = mapConfig.boxColliders;
    this.ramps = mapConfig.ramps;
    this.platforms = mapConfig.platforms;
    this.timeTrialNodes = mapConfig.timeTrialCheckpoints;
    this.obstacleNodes = mapConfig.obstacleGates;
    this.defaultSpawn = mapConfig.defaultSpawn;
  }

  public startMode(mode: GameMode): void {
    this.gameMode = mode;
    this.resetVehicle(true);
    this.totalScore = 0;
    this.driftScore = 0;
    this.driftMultiplier = 1;
    this.crashes = 0;
    this.modeComplete = false;
    this.modeOutcomeText = '';
    this.stuntBanner = null;
    this.weaponEnergy = 100;
    this.weaponCooldown = 0;
    this.targetsHitThisRun = 0;
    this.targetsDestroyedThisRun = 0;
    this.activeTargetHpRatio = null;
    this.hitMarkerTimer = 0;
    this.sessionCoinsEarned = 0;
    this.stuntCountThisRun = 0;

    const info = GAME_MODES.find((m) => m.id === mode);
    this.timeRemaining = info ? info.durationSec : 0;

    if (mode === 'time_trial') {
      this.checkpointsPassed = 0;
      this.checkpointsTotal = this.timeTrialNodes.length;
      this.callbacks.onSetActiveCheckpoint(this.timeTrialNodes[0], 0x22c55e);
    } else if (mode === 'obstacle_challenge') {
      this.checkpointsPassed = 0;
      this.checkpointsTotal = this.obstacleNodes.length;
      this.callbacks.onSetActiveCheckpoint(this.obstacleNodes[0], 0xf59e0b);
    } else {
      this.checkpointsPassed = 0;
      this.checkpointsTotal = 0;
      this.callbacks.onSetActiveCheckpoint(null);
    }
  }

  public resetVehicle(fullZero = false): void {
    if (fullZero) {
      this.x = this.defaultSpawn.x;
      this.z = this.defaultSpawn.z;
      this.yaw = this.defaultSpawn.yaw;
      this.vx = 0;
      this.vz = 0;
      this.nitro = 100;
    } else {
      // Keep position unless stuck out of bounds or inside a solid wall box
      const limit = this.halfExtent - 3.5;
      if (Math.abs(this.x) > limit || Math.abs(this.z) > limit) {
        this.x = this.defaultSpawn.x;
        this.z = this.defaultSpawn.z;
        this.yaw = this.defaultSpawn.yaw;
      }
    }
    const surf = this.getGroundHeightAndSlope(this.x, this.z);
    this.y = surf.onPlatform ? surf.height : 0;
    this.vy = 0;
    this.stuntPitch = 0;
    this.stuntRoll = 0;
    this.stuntPitchVel = 0;
    this.stuntRollVel = 0;
    this.activeStuntLabel = null;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.wasAirborne = false;
    this.airTime = 0;
  }

  public showBanner(text: string): void {
    this.stuntBanner = text;
    this.stuntBannerTimer = 2.1;
    this.stuntBannerKey++;
  }

  private getCarSpec(settings: GameSettings): CarSpec {
    return CAR_SPECS.find((c) => c.id === settings.selectedCar) ?? CAR_SPECS[0];
  }

  private getGroundHeightAndSlope(
    x: number,
    z: number
  ): { height: number; slopePitch: number; onRamp: boolean; onPlatform: boolean } {
    return getSurfaceElevationAt(this.mapConfig, x, z, this.yaw, this.y);
  }

  public triggerStunt(stunt: StuntType): void {
    if (stunt === 'reset') {
      this.resetVehicle(false);
      this.vx *= 0.4;
      this.vz *= 0.4;
      this.showBanner('CAR RESET');
      return;
    }

    // Allow launching from ground or low bounce
    if (this.y > 4.5 && this.activeStuntLabel !== null) return;

    this.callbacks.onStuntLaunch();
    this.callbacks.onShake(0.32);

    if (stunt === 'front_flip') {
      this.vy = Math.max(this.vy, 13.8);
      this.stuntPitchVel = 7.6; // Forward rotation around local X
      this.stuntRollVel = 0;
      this.activeStuntLabel = 'FRONT FLIP';
    } else if (stunt === 'back_flip') {
      this.vy = Math.max(this.vy, 13.8);
      this.stuntPitchVel = -7.6;
      this.stuntRollVel = 0;
      this.activeStuntLabel = 'BACK FLIP';
    } else if (stunt === 'barrel_roll') {
      this.vy = Math.max(this.vy, 13.4);
      this.stuntRollVel = 8.2;
      this.stuntPitchVel = 0;
      this.activeStuntLabel = 'BARREL ROLL';
    } else if (stunt === 'jump') {
      this.vy = Math.max(this.vy, 12.0);
      this.activeStuntLabel = 'POWER JUMP';
    }
  }

  public step(dt: number, input: LiveInputState, settings: GameSettings): void {
    if (this.modeComplete) return;

    const spec = this.getCarSpec(settings);
    if (this.collisionCooldown > 0) this.collisionCooldown -= dt;
    if (this.stuntBannerTimer > 0) {
      this.stuntBannerTimer -= dt;
      if (this.stuntBannerTimer <= 0) this.stuntBanner = null;
    }

    // Handle edge-triggered stunt action
    if (input.pendingStunt) {
      const stunt = input.pendingStunt;
      input.pendingStunt = null;
      this.triggerStunt(stunt);
    }

    // Mode Timer countdown
    if (this.timeRemaining > 0) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining === 0 && !this.modeComplete) {
        this.finishCurrentMode(false);
        return;
      }
    }

    // Forward & left basis vectors (car faces +Z at yaw = 0)
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const leftX = Math.cos(this.yaw);
    const leftZ = -Math.sin(this.yaw);

    const forwardSpeed = this.vx * fwdX + this.vz * fwdZ;
    const lateralSpeed = this.vx * leftX + this.vz * leftZ;
    const totalSpeed = Math.hypot(this.vx, this.vz);

    const prevSurface = this.getGroundHeightAndSlope(this.x, this.z);
    const groundH = prevSurface.height;
    const slopePitch = prevSurface.slopePitch;
    const isAirborne = this.y > groundH + 0.16;

    // Nitro boost logic
    const wantsBoost = input.boost && this.nitro > 1.5;
    this.isBoosting = wantsBoost;
    if (wantsBoost) {
      this.nitro = Math.max(0, this.nitro - 26 * dt);
    } else {
      const driftBonus = this.isDrifting ? 9 : 0;
      this.nitro = Math.min(100, this.nitro + (8.5 + driftBonus) * dt);
    }

    // Steering input (+1 = left, -1 = right)
    const rawSteer = (input.steerLeft ? 1 : 0) - (input.steerRight ? 1 : 0);
    const steerTarget = rawSteer * 0.58 * settings.steeringSensitivity;
    const steerLerp = 1 - Math.exp(-11 * dt);
    this.steerAngle += (steerTarget - this.steerAngle) * steerLerp;

    if (!isAirborne) {
      // Acceleration & Braking
      const boostMult = this.isBoosting ? spec.nitroPower : 1.0;
      const maxFwd = spec.topSpeed * (this.isBoosting ? 1.38 : 1.0);
      const maxRev = -18;

      let accelForce = 0;
      if (input.throttle) {
        accelForce += spec.acceleration * boostMult;
      }
      if (input.brake) {
        if (forwardSpeed > 2.5) {
          accelForce -= 44; // Strong braking
        } else {
          accelForce -= 19; // Reverse gear
        }
      }

      let nextFwd = forwardSpeed + accelForce * dt;
      // Aerodynamic & rolling drag
      if (!input.throttle && !input.brake) {
        nextFwd *= Math.exp(-0.95 * dt);
      } else {
        nextFwd *= Math.exp(-0.22 * dt);
      }
      nextFwd = Math.max(maxRev, Math.min(maxFwd, nextFwd));

      // Drift & Lateral Grip Simulation
      const speedFactor = Math.min(1, totalSpeed / 12);
      const sharpCorner = Math.abs(rawSteer) > 0.1 && totalSpeed > 15;
      const handbrakeDrift = input.drift && totalSpeed > 5.5;
      const slipRatio = Math.abs(lateralSpeed) / Math.max(4, totalSpeed);

      const activelySliding =
        handbrakeDrift || (sharpCorner && (slipRatio > 0.18 || input.drift)) || slipRatio > 0.28;

      if (activelySliding && totalSpeed > 6.5) {
        this.isDrifting = true;
        this.driftHoldGrace = 0.55;
      } else if (this.driftHoldGrace > 0) {
        this.driftHoldGrace -= dt;
        if (this.driftHoldGrace <= 0) {
          this.bankCurrentDrift();
          this.isDrifting = false;
        }
      } else {
        this.isDrifting = false;
      }

      // Dynamic yaw turning rate
      const dirSign = forwardSpeed >= -0.8 ? 1 : -1;
      const driftTurnBoost = input.drift ? 1.32 * settings.driftSensitivity : 1.0;
      const yawRate =
        this.steerAngle *
        2.55 *
        (0.35 + 0.65 * speedFactor) *
        driftTurnBoost *
        dirSign;
      this.yaw += yawRate * dt;

      // Recompute basis after yaw update
      const nFwdX = Math.sin(this.yaw);
      const nFwdZ = Math.cos(this.yaw);
      const nLeftX = Math.cos(this.yaw);
      const nLeftZ = -Math.sin(this.yaw);

      // Lateral friction: low grip when drifting (lets rear slide!), high grip when straight
      const baseGrip = 7.8 * settings.handlingGrip * spec.driftControl;
      const driftGrip = 1.65 / Math.max(0.65, settings.driftSensitivity);
      const activeLateralGrip = input.drift
        ? driftGrip
        : activelySliding
          ? driftGrip * 1.45
          : baseGrip;

      // Preserve momentum smoothly when turning (classic realistic drift transfer)
      const nextLat = lateralSpeed * Math.exp(-activeLateralGrip * dt);
      const speedBleed = input.drift ? Math.exp(-0.42 * dt) : 1.0;

      this.vx = nFwdX * nextFwd * speedBleed + nLeftX * nextLat;
      this.vz = nFwdZ * nextFwd * speedBleed + nLeftZ * nextLat;

      // Natural counter-steer visual angle on front wheels
      const counterSteer =
        totalSpeed > 5 ? Math.max(-0.55, Math.min(0.55, (lateralSpeed / totalSpeed) * 0.85)) : 0;
      this.visualFrontWheelSteer = this.steerAngle * 0.85 - counterSteer * 0.45;

      // Suspension squat, dive, and body roll
      const targetPitch =
        (input.throttle ? -0.035 : input.brake ? 0.045 : 0) -
        (this.isBoosting ? 0.025 : 0) -
        slopePitch * 0.85;
      const targetRoll = -lateralSpeed * 0.012 - rawSteer * speedFactor * 0.035;
      this.bodyPitch += (targetPitch - this.bodyPitch) * (1 - Math.exp(-9 * dt));
      this.bodyRoll += (targetRoll - this.bodyRoll) * (1 - Math.exp(-9 * dt));
    } else {
      // Airborne state: maintain momentum + subtle mid-air spin for stunts
      this.vx *= Math.exp(-0.18 * dt);
      this.vz *= Math.exp(-0.18 * dt);
      this.stuntPitch += this.stuntPitchVel * dt;
      this.stuntRoll += this.stuntRollVel * dt;

      // Self-level slightly near landing so wheels catch cleanly
      if (this.y < groundH + 1.4 && this.vy < 0) {
        const nearestPitch = Math.round(this.stuntPitch / (Math.PI * 2)) * Math.PI * 2;
        const nearestRoll = Math.round(this.stuntRoll / (Math.PI * 2)) * Math.PI * 2;
        this.stuntPitch += (nearestPitch - this.stuntPitch) * (1 - Math.exp(-10 * dt));
        this.stuntRoll += (nearestRoll - this.stuntRoll) * (1 - Math.exp(-10 * dt));
      }
    }

    // Integrate horizontal movement
    const prevGroundH = groundH;
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Ramp lip launch check (skip launch when transitioning smoothly onto an elevated stunt platform!)
    const nextSurface = this.getGroundHeightAndSlope(this.x, this.z);
    if (
      !isAirborne &&
      prevGroundH > 0.35 &&
      !nextSurface.onPlatform &&
      nextSurface.height < prevGroundH - 0.25
    ) {
      // Just drove off an open ramp lip or platform drop-off!
      const dropBoost = prevSurface.onRamp ? Math.max(6.5, forwardSpeed * 0.36) : Math.max(2.5, forwardSpeed * 0.15);
      this.vy = Math.max(this.vy, dropBoost);
      if (prevSurface.onRamp && !this.activeStuntLabel) {
        this.activeStuntLabel = 'RAMP AIR';
      }
      if (prevSurface.onRamp) {
        this.callbacks.onStuntLaunch();
      }
    }

    // Vertical gravity & ground contact
    this.vy -= 26.5 * dt; // Crisp arcade-realistic gravity
    this.y += this.vy * dt;

    if (this.y <= nextSurface.height) {
      if (this.wasAirborne && this.airTime > 0.32) {
        const impact = Math.min(1.5, Math.abs(this.vy) / 14);
        this.callbacks.onLanding(this.x, nextSurface.height, this.z, impact);
        this.callbacks.onShake(0.24 * impact);

        // Award stunt points on clean landing!
        if (this.activeStuntLabel) {
          let pts = 250;
          if (this.activeStuntLabel === 'FRONT FLIP') pts = 500;
          else if (this.activeStuntLabel === 'BACK FLIP') pts = 500;
          else if (this.activeStuntLabel === 'BARREL ROLL') pts = 600;
          else if (this.activeStuntLabel === 'POWER JUMP') pts = 200;
          const totalStuntPts = pts * this.driftMultiplier;
          this.totalScore += totalStuntPts;
          this.stuntCountThisRun++;
          this.showBanner(`${this.activeStuntLabel} +${totalStuntPts}`);
        }
      }

      this.y = nextSurface.height;
      this.vy = 0;
      this.stuntPitch = 0;
      this.stuntRoll = 0;
      this.stuntPitchVel = 0;
      this.stuntRollVel = 0;
      this.activeStuntLabel = null;
      this.wasAirborne = false;
      this.airTime = 0;
    } else {
      this.wasAirborne = true;
      this.airTime += dt;
    }

    // Collisions with arena tire stacks, light pole islands, cones & perimeter
    this.resolveCollisions();

    // Drift scoring & tire smoke / skid mark emission
    const currentSpeed = Math.hypot(this.vx, this.vz);
    const slipAngle = Math.abs(lateralSpeed) / Math.max(3, currentSpeed);
    this.driftIntensity =
      !this.wasAirborne && (this.isDrifting || input.drift) && currentSpeed > 6
        ? Math.min(1, slipAngle * 1.85 + (input.drift ? 0.35 : 0))
        : 0;

    if (this.isDrifting && !this.wasAirborne && currentSpeed > 6.5) {
      const rate = (110 + currentSpeed * 6.5) * (0.5 + slipAngle * 1.4);
      this.driftScore += Math.round(rate * dt);
      this.driftMultiplier = Math.min(8, 1 + Math.floor(this.driftScore / 850));

      this.skidTickAccum += dt * currentSpeed;
      if (this.skidTickAccum >= 0.65) {
        this.skidTickAccum = 0;
        // Rear left & rear right tire world positions
        const rearCenterX = this.x - Math.sin(this.yaw) * 1.38;
        const rearCenterZ = this.z - Math.cos(this.yaw) * 1.38;
        const trackOffset = 0.92;
        const lx = rearCenterX + Math.cos(this.yaw) * trackOffset;
        const lz = rearCenterZ - Math.sin(this.yaw) * trackOffset;
        const rx = rearCenterX - Math.cos(this.yaw) * trackOffset;
        const rz = rearCenterZ + Math.sin(this.yaw) * trackOffset;

        const velHeading = Math.atan2(this.vx, this.vz);
        this.callbacks.onSkid(lx, lz, rx, rz, velHeading);
        this.callbacks.onSmoke(lx, lz, rx, rz, this.driftIntensity);
      }
    }

    // Wheel rotation & gear/RPM calculation
    const wheelRate = (forwardSpeed / 0.36) * (this.isBoosting ? 1.25 : 1.0);
    this.wheelSpinAngle += wheelRate * dt;

    const kmh = Math.round(currentSpeed * 3.6);
    if (forwardSpeed < -1) {
      this.gear = 'R';
      this.rpmRatio = Math.min(0.95, 0.25 + Math.abs(kmh) / 70);
    } else if (kmh < 4) {
      this.gear = 'N';
      this.rpmRatio = input.throttle ? 0.45 : 0.14;
    } else {
      const gIdx = Math.min(6, Math.max(1, Math.floor(kmh / 38) + 1));
      this.gear = String(gIdx);
      const gearFloor = (gIdx - 1) * 38;
      this.rpmRatio = Math.min(0.98, 0.3 + ((kmh - gearFloor) / 42) * 0.68);
    }

    // Checkpoint evaluation for Time Trial & Obstacle Challenge
    this.checkModeObjectives();
  }

  private bankCurrentDrift(): void {
    if (this.driftScore > 25) {
      const earned = this.driftScore * this.driftMultiplier;
      this.totalScore += earned;
      if (earned > this.bestDrift) {
        this.bestDrift = earned;
      }
      if (earned >= 400) {
        this.showBanner(`DRIFT +${earned.toLocaleString()}`);
      }
    }
    this.driftScore = 0;
    this.driftMultiplier = 1;
  }

  private resolveCollisions(): void {
    const carRadius = 1.65;

    // 1. Dynamic Arena perimeter boundary
    const limit = this.halfExtent - 2.6;
    if (Math.abs(this.x) > limit) {
      this.x = Math.sign(this.x) * limit;
      this.vx *= -0.45;
      this.onHeavyHit(Math.abs(this.vx));
    }
    if (Math.abs(this.z) > limit) {
      this.z = Math.sign(this.z) * limit;
      this.vz *= -0.45;
      this.onHeavyHit(Math.abs(this.vz));
    }

    // 2. Box colliders (elevated platform side walls & grandstands)
    const surf = this.getGroundHeightAndSlope(this.x, this.z);
    for (const b of this.boxColliders) {
      // Allow driving seamlessly on top of elevated stunt decks or climbing onto them via flush ramps
      if (b.kind === 'platform' && (this.y >= b.height - 1.1 || surf.onRamp)) {
        continue;
      }
      const dx = this.x - b.x;
      const dz = this.z - b.z;
      const cosY = Math.cos(-b.yaw);
      const sinY = Math.sin(-b.yaw);
      const lx = dx * cosY + dz * sinY;
      const lz = -dx * sinY + dz * cosY;

      const clampedX = Math.max(-b.halfW, Math.min(b.halfW, lx));
      const clampedZ = Math.max(-b.halfL, Math.min(b.halfL, lz));
      const diffX = lx - clampedX;
      const diffZ = lz - clampedZ;
      const distSq = diffX * diffX + diffZ * diffZ;

      if (distSq < carRadius * carRadius) {
        let localNx = 0;
        let localNz = 0;
        let overlap = 0;

        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          localNx = diffX / dist;
          localNz = diffZ / dist;
          overlap = carRadius - dist;
        } else {
          // Inside box fallback: push out nearest edge
          const penX = b.halfW - Math.abs(lx);
          const penZ = b.halfL - Math.abs(lz);
          if (penX < penZ) {
            localNx = lx >= 0 ? 1 : -1;
            overlap = penX + carRadius;
          } else {
            localNz = lz >= 0 ? 1 : -1;
            overlap = penZ + carRadius;
          }
        }

        const cosFwd = Math.cos(b.yaw);
        const sinFwd = Math.sin(b.yaw);
        const nx = localNx * cosFwd + localNz * sinFwd;
        const nz = -localNx * sinFwd + localNz * cosFwd;

        this.x += nx * overlap;
        this.z += nz * overlap;

        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= 1.38 * vn * nx;
          this.vz -= 1.38 * vn * nz;
          if (Math.abs(vn) > 6.5) {
            this.onHeavyHit(Math.abs(vn));
          }
        }
      }
    }

    // 3. Circle colliders (tire barrier stacks, light pole islands, cones, arch pillars)
    for (const c of this.colliders) {
      if (this.y > 2.2 && c.kind !== 'pole' && c.kind !== 'pillar') continue;
      const dx = this.x - c.x;
      const dz = this.z - c.z;
      const minDist = carRadius + c.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;

        // Cones give a light bump; tires/poles/pillars bounce firmly
        const bounce = c.kind === 'cone' ? 0.15 : 0.42;
        this.x += nx * overlap;
        this.z += nz * overlap;

        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= (1 + bounce) * vn * nx;
          this.vz -= (1 + bounce) * vn * nz;
          if (c.kind !== 'cone' && Math.abs(vn) > 6.5) {
            this.onHeavyHit(Math.abs(vn));
          }
        }
      }
    }
  }

  private onHeavyHit(impactSpeed: number): void {
    if (this.collisionCooldown > 0) return;
    this.collisionCooldown = 0.45;
    const impact = Math.min(1.5, impactSpeed / 22);
    this.callbacks.onCollision(this.x, this.y + 0.5, this.z, impact);
    this.callbacks.onShake(0.35 * impact);

    if (impactSpeed > 10) {
      this.crashes++;
      // Heavy crash breaks an active unbanked drift
      if (this.driftScore > 0) {
        this.driftScore = 0;
        this.driftMultiplier = 1;
        this.isDrifting = false;
        this.showBanner('DRIFT LOST!');
      }
      if (this.gameMode === 'obstacle_challenge') {
        this.totalScore = Math.max(0, this.totalScore - 250);
      }
    }
  }

  private checkModeObjectives(): void {
    if (this.gameMode === 'time_trial') {
      const node = this.timeTrialNodes[this.checkpointsPassed];
      if (!node) return;
      const dist = Math.hypot(this.x - node.x, this.z - node.z);
      if (dist <= node.radius) {
        this.checkpointsPassed++;
        this.totalScore += 1000;
        this.callbacks.onCheckpoint();
        if (this.checkpointsPassed >= this.timeTrialNodes.length) {
          const timeBonus = Math.round(this.timeRemaining * 150);
          this.totalScore += timeBonus;
          this.showBanner(`FINISH! +${timeBonus} TIME BONUS`);
          this.finishCurrentMode(true);
        } else {
          this.showBanner(`CHECKPOINT ${this.checkpointsPassed}/${this.timeTrialNodes.length}`);
          this.callbacks.onSetActiveCheckpoint(
            this.timeTrialNodes[this.checkpointsPassed],
            0x22c55e
          );
        }
      }
    } else if (this.gameMode === 'obstacle_challenge') {
      const node = this.obstacleNodes[this.checkpointsPassed];
      if (!node) return;
      const dist = Math.hypot(this.x - node.x, this.z - node.z);
      if (dist <= node.radius) {
        this.checkpointsPassed++;
        const cleanBonus = this.crashes === 0 ? 1200 : 750;
        this.totalScore += cleanBonus;
        this.callbacks.onCheckpoint();
        if (this.checkpointsPassed >= this.obstacleNodes.length) {
          this.finishCurrentMode(true);
        } else {
          this.showBanner(`GATE ${this.checkpointsPassed}/${this.obstacleNodes.length} +${cleanBonus}`);
          this.callbacks.onSetActiveCheckpoint(
            this.obstacleNodes[this.checkpointsPassed],
            0xf59e0b
          );
        }
      }
    }
  }

  private finishCurrentMode(won: boolean): void {
    this.bankCurrentDrift();
    this.modeComplete = true;
    this.callbacks.onSetActiveCheckpoint(null);

    if (this.gameMode === 'drift_challenge') {
      this.modeOutcomeText =
        this.totalScore >= 15000
          ? `DRIFT MASTER! SCORE: ${this.totalScore.toLocaleString()}`
          : `TIME UP! SCORE: ${this.totalScore.toLocaleString()}`;
    } else if (this.gameMode === 'stunt_challenge') {
      this.modeOutcomeText =
        this.totalScore >= 8000
          ? `STUNT LEGEND! SCORE: ${this.totalScore.toLocaleString()}`
          : `TIME UP! SCORE: ${this.totalScore.toLocaleString()}`;
    } else if (this.gameMode === 'time_trial') {
      this.modeOutcomeText = won
        ? `COURSE COMPLETE! ${this.timeRemaining.toFixed(1)}s LEFT`
        : `TIME EXPIRED! ${this.checkpointsPassed}/${this.checkpointsTotal} GATES`;
    } else if (this.gameMode === 'obstacle_challenge') {
      this.modeOutcomeText = won
        ? `SLALOM COMPLETE! CRASHES: ${this.crashes}`
        : `TIME UP! ${this.checkpointsPassed}/${this.checkpointsTotal} GATES`;
    }
    this.callbacks.onModeFinish(this.getSnapshot('chase'));
  }

  public getSnapshot(cameraMode: CameraMode, weaponName = 'Twin Turbo Pulse', isAiming = false): HudSnapshot {
    const speedKmh = Math.round(Math.hypot(this.vx, this.vz) * 3.6);
    return {
      speedKmh,
      gear: this.gear,
      rpmRatio: this.rpmRatio,
      nitro: Math.round(this.nitro),
      isBoosting: this.isBoosting,
      isDrifting: this.isDrifting,
      driftScore: this.driftScore,
      driftMultiplier: this.driftMultiplier,
      totalScore: this.totalScore,
      bestDrift: this.bestDrift,
      stuntBanner: this.stuntBanner,
      stuntBannerKey: this.stuntBannerKey,
      cameraMode,
      gameMode: this.gameMode,
      timeRemaining: Math.ceil(this.timeRemaining),
      checkpointsPassed: this.checkpointsPassed,
      checkpointsTotal: this.checkpointsTotal,
      crashes: this.crashes,
      isAirborne: this.wasAirborne,
      modeComplete: this.modeComplete,
      modeOutcomeText: this.modeOutcomeText,
      weaponEnergy: Math.round(this.weaponEnergy),
      weaponName,
      isAiming,
      targetsHitThisRun: this.targetsHitThisRun,
      targetsDestroyedThisRun: this.targetsDestroyedThisRun,
      activeTargetHpRatio: this.activeTargetHpRatio,
      hitMarkerTimer: this.hitMarkerTimer,
      sessionCoinsEarned: this.sessionCoinsEarned,
      stuntCountThisRun: this.stuntCountThisRun,
    };
  }
}
