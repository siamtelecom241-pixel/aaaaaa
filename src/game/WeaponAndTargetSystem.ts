import * as THREE from 'three';
import {
  BoxCollider,
  CircleCollider,
  isPointInsideBox,
  TargetSpec,
} from '../../shared/mapConfigs';

const MAX_PROJECTILES = 120;

interface Projectile {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  damage: number;
  age: number;
  maxAge: number;
  r: number;
  g: number;
  b: number;
}

export interface ArenaTarget {
  id: number;
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  active: boolean;
  respawnTimer: number;
  hitFlash: number;
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  ringMesh: THREE.Mesh;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
}

export interface TargetHitEvent {
  x: number;
  y: number;
  z: number;
  destroyed: boolean;
  hpRatio: number;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class WeaponAndTargetSystem {
  private readonly scene: THREE.Scene;
  private readonly projectileMesh: THREE.InstancedMesh;
  private readonly projectiles: Projectile[] = [];
  private projHead = 0;

  public readonly targets: ArenaTarget[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly targetDisposables: Array<{ dispose: () => void }> = [];
  private baseGeo: THREE.BufferGeometry;
  private postGeo: THREE.BufferGeometry;
  private coreGeo: THREE.BufferGeometry;
  private ringGeo: THREE.BufferGeometry;
  private hpBgGeo: THREE.BufferGeometry;
  private hpFillGeo: THREE.BufferGeometry;
  private baseMat: THREE.MeshStandardMaterial;
  private ringMat: THREE.MeshStandardMaterial;
  private hpBgMat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene, initialTargets: TargetSpec[]) {
    this.scene = scene;
    // 1. Pooled Projectile Bolts (elongated glowing bolts along +Z)
    const boltGeo = new THREE.CylinderGeometry(0.075, 0.05, 1.35, 8);
    boltGeo.rotateX(Math.PI / 2);
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    this.disposables.push(boltGeo, boltMat);

    this.projectileMesh = new THREE.InstancedMesh(boltGeo, boltMat, MAX_PROJECTILES);
    this.projectileMesh.frustumCulled = false;
    this.projectileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    _dummy.position.set(0, -120, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();

    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles.push({
        active: false,
        x: 0,
        y: -120,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        damage: 25,
        age: 0,
        maxAge: 1.4,
        r: 1,
        g: 0.85,
        b: 0.2,
      });
      this.projectileMesh.setMatrixAt(i, _dummy.matrix);
      this.projectileMesh.setColorAt(i, _color.setRGB(1, 0.85, 0.2));
    }
    this.projectileMesh.instanceMatrix.needsUpdate = true;
    if (this.projectileMesh.instanceColor) {
      this.projectileMesh.instanceColor.needsUpdate = true;
    }
    scene.add(this.projectileMesh);

    // 2. Destructible Composite 3D Practice & Obstacle Targets
    this.baseGeo = new THREE.CylinderGeometry(1.15, 1.35, 0.28, 16);
    this.postGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.25, 12);
    this.coreGeo = new THREE.OctahedronGeometry(0.85, 1);
    this.ringGeo = new THREE.TorusGeometry(1.15, 0.11, 10, 24);
    this.hpBgGeo = new THREE.PlaneGeometry(2.1, 0.24);
    this.hpFillGeo = new THREE.PlaneGeometry(1.96, 0.16);

    this.baseMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.5,
    });
    this.ringMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.35,
      metalness: 0.75,
    });
    this.hpBgMat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      side: THREE.DoubleSide,
    });

    this.disposables.push(
      this.baseGeo,
      this.postGeo,
      this.coreGeo,
      this.ringGeo,
      this.hpBgGeo,
      this.hpFillGeo,
      this.baseMat,
      this.ringMat,
      this.hpBgMat
    );

    this.setTargets(initialTargets);
  }

  public setTargets(specs: TargetSpec[]): void {
    for (const t of this.targets) {
      this.scene.remove(t.group);
    }
    this.targets.length = 0;
    this.targetDisposables.forEach((d) => d.dispose());
    this.targetDisposables.length = 0;

    specs.forEach((spec, idx) => {
      const group = new THREE.Group();
      group.position.set(spec.x, 0, spec.z);

      const base = new THREE.Mesh(this.baseGeo, this.baseMat);
      base.position.y = 0.14;
      base.castShadow = true;
      base.receiveShadow = true;

      const post = new THREE.Mesh(this.postGeo, this.baseMat);
      post.position.y = 0.85;
      post.castShadow = true;

      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0284c7,
        emissiveIntensity: 1.25,
        roughness: 0.2,
        metalness: 0.35,
      });
      this.targetDisposables.push(coreMat);

      const core = new THREE.Mesh(this.coreGeo, coreMat);
      core.position.y = 1.85;
      core.castShadow = true;

      const ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);
      ringMesh.position.y = 1.85;

      const hpBg = new THREE.Mesh(this.hpBgGeo, this.hpBgMat);
      hpBg.position.y = 3.45;

      const hpFillMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
      });
      this.targetDisposables.push(hpFillMat);
      const hpFillMesh = new THREE.Mesh(this.hpFillGeo, hpFillMat);
      hpFillMesh.position.set(0, 3.45, 0.02);

      group.add(base, post, core, ringMesh, hpBg, hpFillMesh);
      group.visible = this.targetsEnabled;
      this.scene.add(group);

      this.targets.push({
        id: idx,
        x: spec.x,
        z: spec.z,
        radius: 1.45,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        active: true,
        respawnTimer: 0,
        hitFlash: 0,
        group,
        coreMat,
        ringMesh,
        hpFillMesh,
        hpFillMat,
      });
    });
  }

  public spawnProjectile(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirY: number,
    dirZ: number,
    speed: number,
    damage: number,
    colorHex: number
  ): void {
    const p = this.projectiles[this.projHead];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = dirX * speed;
    p.vy = dirY * speed;
    p.vz = dirZ * speed;
    p.yaw = Math.atan2(dirX, dirZ);
    p.damage = damage;
    p.age = 0;
    p.maxAge = 1.35;

    _color.setHex(colorHex);
    p.r = _color.r;
    p.g = _color.g;
    p.b = _color.b;

    this.projectileMesh.setColorAt(this.projHead, _color);
    if (this.projectileMesh.instanceColor) {
      this.projectileMesh.instanceColor.needsUpdate = true;
    }

    this.projHead = (this.projHead + 1) % MAX_PROJECTILES;
  }

  private targetsEnabled = true;

  public setTargetsVisible(visible: boolean): void {
    this.targetsEnabled = visible;
    for (const t of this.targets) {
      t.group.visible = visible && t.active;
    }
  }

  public resetAllTargets(): void {
    for (const t of this.targets) {
      t.active = true;
      t.hp = t.maxHp;
      t.respawnTimer = 0;
      t.hitFlash = 0;
      t.group.visible = this.targetsEnabled;
      t.hpFillMesh.scale.x = 1;
      t.hpFillMesh.position.x = 0;
      t.hpFillMat.color.setHex(0x38bdf8);
    }
  }

  public getTargetInAimCone(
    carX: number,
    carZ: number,
    aimDirX: number,
    aimDirZ: number,
    maxRange = 65
  ): ArenaTarget | null {
    let best: ArenaTarget | null = null;
    let bestScore = Infinity;

    for (const t of this.targets) {
      if (!t.active) continue;
      const dx = t.x - carX;
      const dz = t.z - carZ;
      const dist = Math.hypot(dx, dz);
      if (dist > maxRange || dist < 2) continue;

      const dot = (dx / dist) * aimDirX + (dz / dist) * aimDirZ;
      if (dot > 0.94) {
        // Within ~20 deg cone
        const score = dist * (1.2 - dot);
        if (score < bestScore) {
          bestScore = score;
          best = t;
        }
      }
    }
    return best;
  }

  public update(
    dt: number,
    elapsed: number,
    cameraPos: THREE.Vector3,
    colliders: CircleCollider[],
    onTargetHit: (ev: TargetHitEvent) => void,
    onObstacleImpact: (x: number, y: number, z: number) => void,
    boxColliders?: BoxCollider[]
  ): void {
    // 1. Animate & Respawn Targets + Billboard HP bars toward camera
    for (const t of this.targets) {
      if (!t.active) {
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.active = true;
          t.hp = t.maxHp;
          t.group.visible = true;
          t.hpFillMesh.scale.x = 1;
          t.hpFillMesh.position.x = 0;
          t.hpFillMat.color.setHex(0x38bdf8);
        }
        continue;
      }

      t.ringMesh.rotation.y = elapsed * 1.8 + t.id;
      t.ringMesh.rotation.x = Math.sin(elapsed * 2.2 + t.id) * 0.25;

      if (t.hitFlash > 0) {
        t.hitFlash -= dt;
        t.coreMat.emissive.setHex(0xfef08a);
        t.coreMat.emissiveIntensity = 3.2;
      } else {
        t.coreMat.emissive.setHex(0x0284c7);
        t.coreMat.emissiveIntensity = 1.25;
      }

      // Face HP bar smoothly toward camera yaw
      const yawToCam = Math.atan2(cameraPos.x - t.x, cameraPos.z - t.z);
      t.hpFillMesh.parent?.children.forEach((child) => {
        if (child === t.hpFillMesh || child.position.y > 3.3) {
          child.rotation.y = yawToCam;
        }
      });
    }

    // 2. Step Projectiles & Check Impacts
    let anyProjUpdated = false;
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;
      anyProjUpdated = true;

      p.age += dt;
      if (p.age >= p.maxAge || p.y < 0.05) {
        p.active = false;
        _dummy.position.set(0, -120, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.projectileMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      // Check target hit
      let hit = false;
      for (const t of this.targets) {
        if (!t.active) continue;
        const dx = p.x - t.x;
        const dz = p.z - t.z;
        if (dx * dx + dz * dz <= (t.radius + 0.45) * (t.radius + 0.45) && p.y <= 3.1) {
          hit = true;
          p.active = false;
          t.hp = Math.max(0, t.hp - p.damage);
          t.hitFlash = 0.12;
          const ratio = t.hp / t.maxHp;

          t.hpFillMesh.scale.x = Math.max(0.01, ratio);
          t.hpFillMesh.position.x = -(1 - ratio) * 0.98;
          if (ratio > 0.55) t.hpFillMat.color.setHex(0x38bdf8);
          else if (ratio > 0.25) t.hpFillMat.color.setHex(0xfbbf24);
          else t.hpFillMat.color.setHex(0x34d399);

          const destroyed = t.hp <= 0;
          if (destroyed) {
            t.active = false;
            t.respawnTimer = 12;
            t.group.visible = false;
          }

          onTargetHit({
            x: t.x,
            y: 1.8,
            z: t.z,
            destroyed,
            hpRatio: ratio,
          });
          break;
        }
      }

      // Check tire/pole/box obstacle impact
      if (!hit && p.y <= 2.2) {
        for (const c of colliders) {
          const dx = p.x - c.x;
          const dz = p.z - c.z;
          if (dx * dx + dz * dz <= c.radius * c.radius) {
            hit = true;
            p.active = false;
            onObstacleImpact(p.x, p.y, p.z);
            break;
          }
        }
      }
      if (!hit && boxColliders) {
        for (const b of boxColliders) {
          if (p.y <= b.height && isPointInsideBox(p.x, p.z, b.x, b.z, b.halfW, b.halfL, b.yaw, 0.1)) {
            hit = true;
            p.active = false;
            onObstacleImpact(p.x, p.y, p.z);
            break;
          }
        }
      }

      if (!p.active) {
        _dummy.position.set(0, -120, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.projectileMesh.setMatrixAt(i, _dummy.matrix);
      } else {
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(0, p.yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.projectileMesh.setMatrixAt(i, _dummy.matrix);
      }
    }

    if (anyProjUpdated) {
      this.projectileMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.targetDisposables.forEach((d) => d.dispose());
    this.disposables.forEach((d) => d.dispose());
  }
}
