import * as THREE from 'three';

const MAX_SKID_SEGMENTS = 900;
const MAX_SMOKE_PARTICLES = 180;
const MAX_SPARK_PARTICLES = 96;

interface SmokeParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  r: number;
  g: number;
  b: number;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * High-performance pooled skid-mark ribbon and InstancedMesh particle emitter
 * for tire smoke, landing dust, and nitro exhaust embers. Zero per-frame allocations.
 */
export class ParticleAndSkidSystem {
  private readonly skidMesh: THREE.InstancedMesh;
  private skidHead = 0;

  private readonly smokeMesh: THREE.InstancedMesh;
  private readonly particles: SmokeParticle[] = [];
  private particleHead = 0;

  private readonly sparkMesh: THREE.InstancedMesh;
  private readonly sparks: SmokeParticle[] = [];
  private sparkHead = 0;

  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene, particleTex: THREE.Texture) {
    // 1. Skid marks (flat dark rubber quads with polygonOffset so zero Z-fighting)
    const skidGeo = new THREE.PlaneGeometry(0.34, 0.95);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0d0e11,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.disposables.push(skidGeo, skidMat);

    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKID_SEGMENTS);
    this.skidMesh.frustumCulled = false;
    this.skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    _dummy.position.set(0, -100, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    for (let i = 0; i < MAX_SKID_SEGMENTS; i++) {
      this.skidMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.skidMesh);

    // 2. Smoke / Dust / Nitro Flame Particle Pool
    const smokeGeo = new THREE.PlaneGeometry(1, 1);
    const smokeMat = new THREE.MeshBasicMaterial({
      map: particleTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.disposables.push(smokeGeo, smokeMat);

    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE_PARTICLES);
    this.smokeMesh.frustumCulled = false;
    this.smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_SMOKE_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 1,
        startScale: 0.4,
        endScale: 2,
        r: 0.85,
        g: 0.87,
        b: 0.9,
      });
      this.smokeMesh.setMatrixAt(i, _dummy.matrix);
      this.smokeMesh.setColorAt(i, _color.setRGB(0.85, 0.87, 0.9));
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    if (this.smokeMesh.instanceColor) {
      this.smokeMesh.instanceColor.needsUpdate = true;
    }
    scene.add(this.smokeMesh);

    // 3. Additive Glowing Fire Sparks & Muzzle Flash Embers Pool
    const sparkGeo = new THREE.PlaneGeometry(1, 1);
    const sparkMat = new THREE.MeshBasicMaterial({
      map: particleTex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(sparkGeo, sparkMat);

    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARK_PARTICLES);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_SPARK_PARTICLES; i++) {
      this.sparks.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.14,
        startScale: 0.16,
        endScale: 0.04,
        r: 1,
        g: 0.72,
        b: 0.18,
      });
      this.sparkMesh.setMatrixAt(i, _dummy.matrix);
      this.sparkMesh.setColorAt(i, _color.setRGB(1, 0.72, 0.18));
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) {
      this.sparkMesh.instanceColor.needsUpdate = true;
    }
    scene.add(this.sparkMesh);
  }

  public addSkidMark(x: number, z: number, headingRad: number, length = 0.95): void {
    _dummy.position.set(x, 0.022, z);
    _dummy.rotation.set(0, headingRad, 0);
    _dummy.scale.set(1, 1, Math.max(0.6, length));
    _dummy.updateMatrix();
    this.skidMesh.setMatrixAt(this.skidHead, _dummy.matrix);
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidHead = (this.skidHead + 1) % MAX_SKID_SEGMENTS;
  }

  public spawnSmoke(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startScale = 0.55,
    endScale = 2.6,
    maxAge = 0.75,
    r = 0.85,
    g = 0.87,
    b = 0.9
  ): void {
    const p = this.particles[this.particleHead];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.maxAge = maxAge;
    p.startScale = startScale;
    p.endScale = endScale;
    p.r = r;
    p.g = g;
    p.b = b;
    this.particleHead = (this.particleHead + 1) % MAX_SMOKE_PARTICLES;
  }

  public spawnSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startScale = 0.18,
    endScale = 0.04,
    maxAge = 0.14,
    r = 1.0,
    g = 0.72,
    b = 0.16
  ): void {
    const s = this.sparks[this.sparkHead];
    s.active = true;
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.age = 0;
    s.maxAge = maxAge;
    s.startScale = startScale;
    s.endScale = endScale;
    s.r = r;
    s.g = g;
    s.b = b;
    this.sparkHead = (this.sparkHead + 1) % MAX_SPARK_PARTICLES;
  }

  /**
   * Spawns cyan/sky/gold energy pulse sparks, short-lived emitter glow particles,
   * and a subtle cool ion mist puff at the pulse emitter coordinates.
   */
  public spawnMuzzleFX(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirY: number,
    dirZ: number,
    carVx: number,
    carVz: number,
    quality: 'low' | 'medium' | 'high',
    emitSmoke: boolean
  ): void {
    // 1. Short-lived bright cyan/white emitter flash particle right at the emitter lens
    this.spawnSpark(
      x + dirX * 0.06,
      y + dirY * 0.06,
      z + dirZ * 0.06,
      carVx * 0.6 + dirX * 1.8,
      0.15,
      carVz * 0.6 + dirZ * 1.8,
      0.42,
      0.10,
      0.075,
      0.55,
      0.92,
      1.0
    );

    // 2. Cyan, white, and gold arcade energy sparks ejecting forward in a tight cone
    const sparkCount = quality === 'low' ? 2 : quality === 'medium' ? 4 : 5;
    for (let i = 0; i < sparkCount; i++) {
      const palettePick = i % 3;
      const r = palettePick === 0 ? 0.92 : palettePick === 1 ? 0.25 : 0.98;
      const g = palettePick === 0 ? 0.98 : palettePick === 1 ? 0.85 : 0.82;
      const b = palettePick === 0 ? 1.0 : palettePick === 1 ? 1.0 : 0.25;

      const speed = 13 + Math.random() * 14;
      const spreadX = (Math.random() - 0.5) * 5.2;
      const spreadY = (Math.random() - 0.35) * 3.4;
      const spreadZ = (Math.random() - 0.5) * 5.2;

      this.spawnSpark(
        x + dirX * 0.1,
        y + dirY * 0.1,
        z + dirZ * 0.1,
        carVx * 0.45 + dirX * speed + spreadX,
        dirY * speed + spreadY,
        carVz * 0.45 + dirZ * speed + spreadZ,
        0.13 + Math.random() * 0.08,
        0.025,
        0.09 + Math.random() * 0.08,
        r,
        g,
        b
      );
    }

    // 3. Subtle cool ion mist after pulse burst
    if (emitSmoke) {
      this.spawnSmoke(
        x + dirX * 0.18,
        y + 0.04,
        z + dirZ * 0.18,
        carVx * 0.3 + dirX * 2.4 + (Math.random() - 0.5) * 0.6,
        0.75 + Math.random() * 0.5,
        carVz * 0.3 + dirZ * 2.4 + (Math.random() - 0.5) * 0.6,
        0.18,
        0.65,
        0.30,
        0.55,
        0.85,
        0.98
      );
    }
  }

  public spawnBurst(x: number, y: number, z: number, count = 12, isNitro = false): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 5.5;
      this.spawnSmoke(
        x + (Math.random() - 0.5) * 1.2,
        y + 0.15,
        z + (Math.random() - 0.5) * 1.2,
        Math.cos(a) * spd,
        1.2 + Math.random() * 2.5,
        Math.sin(a) * spd,
        0.5,
        2.3,
        0.55 + Math.random() * 0.3,
        isNitro ? 0.35 : 0.72,
        isNitro ? 0.8 : 0.72,
        isNitro ? 1.0 : 0.7
      );
    }
  }

  public clearSkids(): void {
    _dummy.position.set(0, -100, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    for (let i = 0; i < MAX_SKID_SEGMENTS; i++) {
      this.skidMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidHead = 0;
  }

  public update(dt: number, cameraQuat: THREE.Quaternion): void {
    let anyActive = false;
    for (let i = 0; i < MAX_SMOKE_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.smokeMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const t = p.age / p.maxAge;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 1 - Math.min(1, dt * 2.4);
      p.vz *= 1 - Math.min(1, dt * 2.4);

      const fade = 1 - t;
      const scale = (p.startScale + (p.endScale - p.startScale) * t) * (0.45 + 0.55 * fade);

      _dummy.position.set(p.x, p.y, p.z);
      _dummy.quaternion.copy(cameraQuat);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, _dummy.matrix);

      // Modulate brightness slightly as particle cools/fades
      _color.setRGB(p.r * (0.4 + 0.6 * fade), p.g * (0.4 + 0.6 * fade), p.b * (0.4 + 0.6 * fade));
      this.smokeMesh.setColorAt(i, _color);
    }

    if (anyActive) {
      this.smokeMesh.instanceMatrix.needsUpdate = true;
      if (this.smokeMesh.instanceColor) {
        this.smokeMesh.instanceColor.needsUpdate = true;
      }
    }

    let anySparkActive = false;
    for (let i = 0; i < MAX_SPARK_PARTICLES; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      anySparkActive = true;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const t = s.age / s.maxAge;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy -= 6.5 * dt; // subtle gravity pull on sparks
      s.vx *= 1 - Math.min(1, dt * 3.5);
      s.vz *= 1 - Math.min(1, dt * 3.5);

      const fade = 1 - t;
      const scale = s.startScale + (s.endScale - s.startScale) * t;

      _dummy.position.set(s.x, s.y, s.z);
      _dummy.quaternion.copy(cameraQuat);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, _dummy.matrix);

      _color.setRGB(s.r * fade, s.g * fade, s.b * fade);
      this.sparkMesh.setColorAt(i, _color);
    }

    if (anySparkActive) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (this.sparkMesh.instanceColor) {
        this.sparkMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
