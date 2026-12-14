import * as THREE from 'three';
import { BoxCollider, CircleCollider, isPointInsideBox } from '../../shared/mapConfigs';
import { CAR_SPECS } from '../constants/gameData';
import {
  CarModelId,
  GraphicsQuality,
  MpMissileSnapshot,
  MpParticipantLobby,
  MpParticipantSnapshot,
  MpProjectileSnapshot,
  NameplateProjection,
} from '../types/game';
import { buildSportsCar, CarRig } from './CarBuilder';

const MAX_MP_PROJECTILES = 140;
const MAX_MP_MISSILES = 16;

interface RemoteCarEntity {
  id: string;
  name: string;
  carId: CarModelId;
  carName: string;
  isBot: boolean;
  rig: CarRig;
  shieldMesh: THREE.Mesh;
  // Interpolated render state
  rx: number;
  ry: number;
  rz: number;
  ryaw: number;
  rstuntPitch: number;
  rstuntRoll: number;
  rbodyPitch: number;
  rbodyRoll: number;
  rsteer: number;
  wheelSpin: number;
  // Latest server target state
  tx: number;
  ty: number;
  tz: number;
  tyaw: number;
  tvx: number;
  tvz: number;
  tstuntPitch: number;
  tstuntRoll: number;
  tbodyPitch: number;
  tbodyRoll: number;
  tsteer: number;
  isDrifting: boolean;
  isBoosting: boolean;
  hp: number;
  maxHp: number;
  livesRemaining: number;
  alive: boolean;
  eliminated: boolean;
  shieldTimer: number;
  hitFlashTimer: number;
  muzzleFlashTimer: number;
  barrelIndex: number;
  lastSnapshotMs: number;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _projVec = new THREE.Vector3();
const _remoteMuzzleVec = new THREE.Vector3();

function lerpAngle(curr: number, target: number, alpha: number): number {
  let diff = target - curr;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return curr + diff * alpha;
}

interface MissileVisualState {
  active: boolean;
  group: THREE.Group;
  tx: number;
  ty: number;
  tz: number;
  vx: number;
  vy: number;
  vz: number;
  lastSnapMs: number;
}

export class OpponentManager {
  private scene: THREE.Scene;
  private contactShadowTex: THREE.Texture;
  private remotes = new Map<string, RemoteCarEntity>();

  private projectileMesh: THREE.InstancedMesh;
  private projectileGeo: THREE.BufferGeometry;
  private projectileMat: THREE.Material;
  private shieldGeo: THREE.BufferGeometry;

  private missilePool: MissileVisualState[] = [];
  private missileBodyGeo: THREE.BufferGeometry;
  private missileConeGeo: THREE.BufferGeometry;
  private missileFlameGeo: THREE.BufferGeometry;
  private missileBodyMat: THREE.Material;
  private missileNoseMat: THREE.Material;
  private missileFlameMat: THREE.Material;
  private nightLightsEnabled = false;
  private quality: GraphicsQuality = 'high';

  constructor(scene: THREE.Scene, contactShadowTex: THREE.Texture) {
    this.scene = scene;
    this.contactShadowTex = contactShadowTex;

    this.projectileGeo = new THREE.CylinderGeometry(0.085, 0.055, 1.45, 8);
    this.projectileGeo.rotateX(Math.PI / 2);
    this.projectileMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
    });

    this.projectileMesh = new THREE.InstancedMesh(
      this.projectileGeo,
      this.projectileMat,
      MAX_MP_PROJECTILES
    );
    this.projectileMesh.frustumCulled = false;
    this.projectileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    _dummy.position.set(0, -140, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    for (let i = 0; i < MAX_MP_PROJECTILES; i++) {
      this.projectileMesh.setMatrixAt(i, _dummy.matrix);
      this.projectileMesh.setColorAt(i, _color.setHex(0xfacc15));
    }
    this.projectileMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.projectileMesh);

    this.shieldGeo = new THREE.SphereGeometry(2.55, 18, 12);

    // Arcade Surge Pod Mesh Pool (non-violent glowing tag drone)
    this.missileBodyGeo = new THREE.OctahedronGeometry(0.24, 1);
    this.missileBodyGeo.scale(0.85, 0.85, 1.9);
    this.missileConeGeo = new THREE.TorusGeometry(0.28, 0.045, 8, 16);
    this.missileFlameGeo = new THREE.ConeGeometry(0.16, 0.72, 8);
    this.missileFlameGeo.rotateX(-Math.PI / 2);

    this.missileBodyMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      metalness: 0.55,
      roughness: 0.25,
    });
    this.missileNoseMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
      roughness: 0.25,
    });
    this.missileFlameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.94,
    });

    for (let i = 0; i < MAX_MP_MISSILES; i++) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(this.missileBodyGeo, this.missileBodyMat);
      const nose = new THREE.Mesh(this.missileConeGeo, this.missileNoseMat);
      nose.position.z = 0.9;
      const flame = new THREE.Mesh(this.missileFlameGeo, this.missileFlameMat);
      flame.position.z = -0.95;
      group.add(body, nose, flame);
      group.visible = false;
      this.scene.add(group);
      this.missilePool.push({
        active: false,
        group,
        tx: 0,
        ty: 0,
        tz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        lastSnapMs: 0,
      });
    }
  }

  public initParticipants(
    participants: MpParticipantLobby[],
    localPlayerId: string
  ): void {
    this.clearOpponents();

    for (const p of participants) {
      if (p.id === localPlayerId) continue;
      const spec = CAR_SPECS.find((c) => c.id === p.carId) ?? CAR_SPECS[0];
      const rig = buildSportsCar(
        p.carId,
        p.carColor,
        p.stripeColor,
        this.contactShadowTex,
        spec.weapon.boltColor
      );
      rig.setNightLights(this.nightLightsEnabled, false, this.quality);

      const shieldMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        wireframe: true,
      });
      const shieldMesh = new THREE.Mesh(this.shieldGeo, shieldMat);
      shieldMesh.position.y = 0.8;
      shieldMesh.visible = false;
      rig.root.add(shieldMesh);

      this.scene.add(rig.root);

      this.remotes.set(p.id, {
        id: p.id,
        name: p.name,
        carId: p.carId,
        carName: spec.name,
        isBot: p.isBot,
        rig,
        shieldMesh,
        rx: 0,
        ry: 0,
        rz: 0,
        ryaw: 0,
        rstuntPitch: 0,
        rstuntRoll: 0,
        rbodyPitch: 0,
        rbodyRoll: 0,
        rsteer: 0,
        wheelSpin: 0,
        tx: 0,
        ty: 0,
        tz: 0,
        tyaw: 0,
        tvx: 0,
        tvz: 0,
        tstuntPitch: 0,
        tstuntRoll: 0,
        tbodyPitch: 0,
        tbodyRoll: 0,
        tsteer: 0,
        isDrifting: false,
        isBoosting: false,
        hp: 200,
        maxHp: 200,
        livesRemaining: 4,
        alive: true,
        eliminated: false,
        shieldTimer: 2.0,
        hitFlashTimer: 0,
        muzzleFlashTimer: 0,
        barrelIndex: 0,
        lastSnapshotMs: performance.now(),
      });
    }
  }

  public setNightMode(enabled: boolean, quality: GraphicsQuality): void {
    this.nightLightsEnabled = enabled;
    this.quality = quality;
    for (const ent of this.remotes.values()) {
      ent.rig.setNightLights(enabled, false, quality);
    }
  }

  public applyServerSnapshot(
    participants: MpParticipantSnapshot[],
    projectiles: MpProjectileSnapshot[],
    missiles: MpMissileSnapshot[] = [],
    localPlayerId: string
  ): void {
    const now = performance.now();

    for (const ps of participants) {
      if (ps.id === localPlayerId) continue;
      const ent = this.remotes.get(ps.id);
      if (!ent) continue;

      const wasFirstSnap = ent.rx === 0 && ent.rz === 0 && (ps.x !== 0 || ps.z !== 0);
      ent.tx = ps.x;
      ent.ty = ps.y;
      ent.tz = ps.z;
      ent.tyaw = ps.yaw;
      ent.tvx = ps.vx;
      ent.tvz = ps.vz;
      ent.tstuntPitch = ps.stuntPitch;
      ent.tstuntRoll = ps.stuntRoll;
      ent.tbodyPitch = ps.bodyPitch;
      ent.tbodyRoll = ps.bodyRoll;
      ent.tsteer = ps.steer;
      ent.isDrifting = ps.isDrifting;
      ent.isBoosting = ps.isBoosting;
      ent.hp = ps.hp;
      ent.maxHp = ps.maxHp;
      ent.livesRemaining = ps.livesRemaining;
      ent.alive = ps.alive;
      ent.eliminated = ps.eliminated;
      ent.shieldTimer = ps.shieldTimer;
      ent.lastSnapshotMs = now;

      if (wasFirstSnap) {
        ent.rx = ps.x;
        ent.ry = ps.y;
        ent.rz = ps.z;
        ent.ryaw = ps.yaw;
      }
    }

    // Update authoritative projectiles InstancedMesh
    const count = Math.min(MAX_MP_PROJECTILES, projectiles.length);
    for (let i = 0; i < count; i++) {
      const b = projectiles[i];
      _dummy.position.set(b.x, b.y, b.z);
      _dummy.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.projectileMesh.setMatrixAt(i, _dummy.matrix);
      this.projectileMesh.setColorAt(i, _color.setHex(b.color));
    }
    for (let i = count; i < MAX_MP_PROJECTILES; i++) {
      _dummy.position.set(0, -140, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.projectileMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.projectileMesh.instanceMatrix.needsUpdate = true;
    if (this.projectileMesh.instanceColor) {
      this.projectileMesh.instanceColor.needsUpdate = true;
    }

    // Update authoritative arcade homing missiles
    const mCount = Math.min(MAX_MP_MISSILES, missiles.length);
    for (let i = 0; i < mCount; i++) {
      const m = missiles[i];
      const slot = this.missilePool[i];
      slot.active = true;
      slot.tx = m.x;
      slot.ty = m.y;
      slot.tz = m.z;
      slot.vx = m.vx;
      slot.vy = m.vy;
      slot.vz = m.vz;
      slot.lastSnapMs = now;
      slot.group.visible = true;
    }
    for (let i = mCount; i < MAX_MP_MISSILES; i++) {
      const slot = this.missilePool[i];
      slot.active = false;
      slot.group.visible = false;
    }
  }

  public triggerHitFlash(participantId: string): void {
    const ent = this.remotes.get(participantId);
    if (ent) ent.hitFlashTimer = 0.14;
  }

  public triggerRemoteWeaponFire(shooterId: string): {
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    carId: CarModelId;
    barrelIndex: number;
  } | null {
    const ent = this.remotes.get(shooterId);
    if (!ent || !ent.alive || ent.eliminated || ent.rig.muzzleLocalPositions.length === 0) {
      return null;
    }

    const idx = ent.barrelIndex % ent.rig.muzzleLocalPositions.length;
    ent.barrelIndex++;
    ent.muzzleFlashTimer = 0.055;

    ent.rig.muzzleFlashes.forEach((m) => (m.visible = false));
    const activeFlash = ent.rig.muzzleFlashes[idx];
    if (activeFlash) {
      activeFlash.visible = true;
      activeFlash.scale.setScalar(0.85 + Math.random() * 0.35);
      activeFlash.rotation.z = Math.random() * Math.PI * 2;
    }
    ent.rig.muzzleLight.intensity = 4.2;

    ent.rig.root.updateMatrixWorld(true);
    _remoteMuzzleVec.copy(ent.rig.muzzleLocalPositions[idx]);
    ent.rig.bodyGroup.localToWorld(_remoteMuzzleVec);

    return {
      x: _remoteMuzzleVec.x,
      y: Math.max(0.45, _remoteMuzzleVec.y),
      z: _remoteMuzzleVec.z,
      vx: ent.tvx,
      vz: ent.tvz,
      carId: ent.carId,
      barrelIndex: ent.barrelIndex,
    };
  }

  public snapOpponentPosition(participantId: string, x: number, y: number, z: number, yaw: number): void {
    const ent = this.remotes.get(participantId);
    if (!ent) return;
    ent.rx = ent.tx = x;
    ent.ry = ent.ty = y;
    ent.rz = ent.tz = z;
    ent.ryaw = ent.tyaw = yaw;
    ent.tvx = 0;
    ent.tvz = 0;
  }

  public getParticipantWorldPos(participantId: string): { x: number; y: number; z: number } | null {
    const ent = this.remotes.get(participantId);
    if (!ent || !ent.alive || ent.eliminated) return null;
    return { x: ent.rx, y: ent.ry, z: ent.rz };
  }

  public getFirstAliveOpponentPos(): { x: number; y: number; z: number; yaw: number } | null {
    for (const ent of this.remotes.values()) {
      if (ent.alive && !ent.eliminated) {
        return { x: ent.rx, y: ent.ry, z: ent.rz, yaw: ent.ryaw };
      }
    }
    return null;
  }

  private hasClearLineOfSight(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    colliders?: CircleCollider[],
    boxColliders?: BoxCollider[]
  ): boolean {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1) return true;

    if (colliders && colliders.length > 0) {
      for (const c of colliders) {
        if (c.kind === 'cone') continue;
        const t = Math.max(0, Math.min(1, ((c.x - x1) * dx + (c.z - z1) * dz) / lenSq));
        const px = x1 + dx * t;
        const pz = z1 + dz * t;
        const distSq = (c.x - px) * (c.x - px) + (c.z - pz) * (c.z - pz);
        if (distSq < (c.radius + 0.45) * (c.radius + 0.45)) {
          return false;
        }
      }
    }

    if (boxColliders && boxColliders.length > 0) {
      for (const b of boxColliders) {
        for (let s = 1; s < 5; s++) {
          const t = s / 5;
          if (isPointInsideBox(x1 + dx * t, z1 + dz * t, b.x, b.z, b.halfW, b.halfL, b.yaw, 0.35)) {
            return false;
          }
        }
      }
    }
    return true;
  }

  public getOpponentInAimCone(
    carX: number,
    carZ: number,
    aimDirX: number,
    aimDirZ: number,
    maxRange = 68,
    minDot = 0.9,
    colliders?: CircleCollider[],
    boxColliders?: BoxCollider[]
  ): {
    id: string;
    name: string;
    x: number;
    z: number;
    vx: number;
    vz: number;
    hpRatio: number;
    shieldTimer: number;
  } | null {
    let best: {
      id: string;
      name: string;
      x: number;
      z: number;
      vx: number;
      vz: number;
      hpRatio: number;
      shieldTimer: number;
    } | null = null;
    let bestScore = Infinity;

    for (const ent of this.remotes.values()) {
      if (!ent.alive || ent.eliminated) continue;
      const dx = ent.rx - carX;
      const dz = ent.rz - carZ;
      const dist = Math.hypot(dx, dz);
      if (dist > maxRange || dist < 1.8) continue;

      const dot = (dx / dist) * aimDirX + (dz / dist) * aimDirZ;
      if (dot < minDot) continue;
      if (!this.hasClearLineOfSight(carX, carZ, ent.rx, ent.rz, colliders, boxColliders)) continue;

      const shieldPenalty = ent.shieldTimer > 0 ? 120 : 0;
      const score = dist * (1.25 - dot) + shieldPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = {
          id: ent.id,
          name: ent.name,
          x: ent.rx,
          z: ent.rz,
          vx: ent.tvx,
          vz: ent.tvz,
          hpRatio: ent.hp / ent.maxHp,
          shieldTimer: ent.shieldTimer,
        };
      }
    }
    return best;
  }

  public update(
    dt: number,
    elapsed: number,
    camera: THREE.PerspectiveCamera,
    viewportW: number,
    viewportH: number,
    onMissileTrail?: (x: number, y: number, z: number, vx: number, vy: number, vz: number) => void
  ): NameplateProjection[] {
    const alpha = 1 - Math.exp(-15 * dt);
    const now = performance.now();
    const rawLabels: NameplateProjection[] = [];

    // Smoothly extrapolate & orient active missiles and emit smoke/flame trails
    for (const m of this.missilePool) {
      if (!m.active) continue;
      const ageSec = Math.min(0.12, (now - m.lastSnapMs) / 1000);
      const px = m.tx + m.vx * ageSec;
      const py = m.ty + m.vy * ageSec;
      const pz = m.tz + m.vz * ageSec;
      m.group.position.set(px, py, pz);
      m.group.rotation.set(0, Math.atan2(m.vx, m.vz), 0);
      onMissileTrail?.(px, py, pz, m.vx, m.vy, m.vz);
    }

    for (const ent of this.remotes.values()) {
      ent.rig.root.visible = ent.alive && !ent.eliminated;
      if (!ent.rig.root.visible) continue;

      // Extrapolate slightly with velocity for ultra-smooth 60fps glide
      const ageSec = Math.min(0.12, (now - ent.lastSnapshotMs) / 1000);
      const predX = ent.tx + ent.tvx * ageSec * 0.65;
      const predZ = ent.tz + ent.tvz * ageSec * 0.65;

      ent.rx += (predX - ent.rx) * alpha;
      ent.ry += (ent.ty - ent.ry) * alpha;
      ent.rz += (predZ - ent.rz) * alpha;
      ent.ryaw = lerpAngle(ent.ryaw, ent.tyaw, alpha);
      ent.rstuntPitch = lerpAngle(ent.rstuntPitch, ent.tstuntPitch, alpha);
      ent.rstuntRoll = lerpAngle(ent.rstuntRoll, ent.tstuntRoll, alpha);
      ent.rbodyPitch += (ent.tbodyPitch - ent.rbodyPitch) * alpha;
      ent.rbodyRoll += (ent.tbodyRoll - ent.rbodyRoll) * alpha;
      ent.rsteer += (ent.tsteer - ent.rsteer) * alpha;

      const speed = Math.hypot(ent.tvx, ent.tvz);
      ent.wheelSpin += (speed / 0.36) * dt;

      ent.rig.root.position.set(ent.rx, ent.ry, ent.rz);
      ent.rig.root.rotation.set(0, ent.ryaw, 0);
      ent.rig.stuntPivot.rotation.set(ent.rstuntPitch, 0, ent.rstuntRoll, 'YXZ');
      ent.rig.bodyGroup.rotation.set(ent.rbodyPitch, 0, ent.rbodyRoll, 'YXZ');

      ent.rig.wheelPivots.fl.rotation.y = ent.rsteer * 0.85;
      ent.rig.wheelPivots.fr.rotation.y = ent.rsteer * 0.85;
      ent.rig.wheelSpinners.forEach((w) => {
        w.rotation.x = ent.wheelSpin;
      });

      ent.rig.nitroFlameLeft.visible = ent.isBoosting;
      ent.rig.nitroFlameRight.visible = ent.isBoosting;
      ent.rig.nitroLight.intensity = ent.isBoosting ? 4.2 : 0;

      ent.shieldMesh.visible = ent.shieldTimer > 0;
      if (ent.shieldMesh.visible) {
        ent.shieldMesh.rotation.y = elapsed * 2.2;
      }

      if (ent.hitFlashTimer > 0) {
        ent.hitFlashTimer -= dt;
        ent.rig.paintMaterials.forEach((m) => m.emissive.setHex(0x38bdf8));
      } else {
        ent.rig.paintMaterials.forEach((m) => m.emissive.setHex(0x000000));
      }

      if (ent.muzzleFlashTimer > 0) {
        ent.muzzleFlashTimer -= dt;
        if (ent.muzzleFlashTimer <= 0) {
          ent.rig.muzzleFlashes.forEach((m) => (m.visible = false));
          ent.rig.muzzleLight.intensity = 0;
        }
      }

      // Project nameplate above vehicle in screen coordinates
      _projVec.set(ent.rx, ent.ry + 2.55, ent.rz);
      const dist = camera.position.distanceTo(_projVec);
      _projVec.project(camera);

      // Behind camera check (_projVec.z > 1)
      if (_projVec.z < 1 && dist < 175) {
        const sx = (_projVec.x * 0.5 + 0.5) * viewportW;
        const sy = (-_projVec.y * 0.5 + 0.5) * viewportH;
        const scale = Math.max(0.68, Math.min(1.12, 24 / Math.max(8, dist)));

        rawLabels.push({
          id: ent.id,
          name: ent.name,
          carName: ent.carName,
          isBot: ent.isBot,
          hp: ent.hp,
          maxHp: ent.maxHp,
          livesRemaining: ent.livesRemaining,
          shieldActive: ent.shieldTimer > 0,
          screenX: sx,
          screenY: sy,
          scale,
          visible: true,
        });
      }
    }

    // Overlap avoidance between nearby labels
    rawLabels.sort((a, b) => a.screenY - b.screenY);
    for (let i = 0; i < rawLabels.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = rawLabels[i];
        const b = rawLabels[j];
        if (Math.abs(a.screenX - b.screenX) < 116 && Math.abs(a.screenY - b.screenY) < 36) {
          a.screenY = b.screenY - 38;
        }
      }
    }

    return rawLabels;
  }

  public clearOpponents(): void {
    for (const ent of this.remotes.values()) {
      this.scene.remove(ent.rig.root);
      (ent.shieldMesh.material as THREE.Material).dispose();
      ent.rig.dispose();
    }
    this.remotes.clear();

    for (const m of this.missilePool) {
      m.active = false;
      m.group.visible = false;
    }

    _dummy.position.set(0, -140, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    for (let i = 0; i < MAX_MP_PROJECTILES; i++) {
      this.projectileMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.projectileMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.clearOpponents();
    for (const m of this.missilePool) {
      this.scene.remove(m.group);
    }
    this.missilePool = [];
    this.missileBodyGeo.dispose();
    this.missileConeGeo.dispose();
    this.missileFlameGeo.dispose();
    this.missileBodyMat.dispose();
    this.missileNoseMat.dispose();
    this.missileFlameMat.dispose();

    this.scene.remove(this.projectileMesh);
    this.projectileGeo.dispose();
    this.projectileMat.dispose();
    this.shieldGeo.dispose();
  }
}
