import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../audio/SoundEngine';
import { CAR_SPECS, MP_CONSTANTS } from '../constants/gameData';
import {
  CameraMode,
  CarModelId,
  CarSpec,
  FloatingDamageProjection,
  GameMode,
  GameSettings,
  HudSnapshot,
  LiveInputState,
  MapId,
  MpCombatHitEvent,
  MpKnockoutEvent,
  MpMissileImpactEvent,
  MpParticipantLobby,
  MpRespawnEvent,
  MpWeaponFireEvent,
  MpWorldSnapshot,
  NameplateProjection,
  PlaySessionKind,
  ScreenState,
  StuntType,
  WeatherMode,
} from '../types/game';
import { ArenaBuildResult, buildArena } from './ArenaBuilder';
import { buildSportsCar, CarRig } from './CarBuilder';
import { DriftPhysics } from './DriftPhysics';
import { OpponentManager } from './OpponentManager';
import { ParticleAndSkidSystem } from './ParticleAndSkidSystem';
import {
  createContactShadowTexture,
  createSkyGradientTexture,
  createSoftParticleTexture,
} from './textures';
import { WeaponAndTargetSystem } from './WeaponAndTargetSystem';
import { WeatherSystem } from './WeatherSystem';

const _camTargetPos = new THREE.Vector3();
const _camLookAtPos = new THREE.Vector3();
const _tempColor = new THREE.Color();
const _muzzleWorld = new THREE.Vector3();
const _dmgProjVec = new THREE.Vector3();
const _camRight = new THREE.Vector3();

interface FloatingDamageEntry {
  id: number;
  targetId: string;
  amount: number;
  isMissile: boolean;
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  staggerX: number;
  staggerY: number;
  age: number;
  maxAge: number;
}

export class DriftGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;

  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private weatherSystem!: WeatherSystem;
  private arena!: ArenaBuildResult;
  private activeMapId: MapId;
  private activeWeatherMode: WeatherMode;
  private carRig!: CarRig;
  private currentCarModel: CarModelId;
  private particles!: ParticleAndSkidSystem;
  private weaponsAndTargets!: WeaponAndTargetSystem;
  private opponentManager!: OpponentManager;
  private localShieldMesh!: THREE.Mesh;
  public readonly sound: SoundEngine;
  public physics!: DriftPhysics;

  private contactShadowTex!: THREE.Texture;
  private particleTex!: THREE.Texture;
  private skyMesh!: THREE.Mesh;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private maxAniso = 1;
  private initialized = false;

  private settings: GameSettings;
  private weaponLevel = 1;
  private screenState: ScreenState = 'menu';
  private sessionKind: PlaySessionKind = 'single';
  private isGaragePreview = false;
  private garageOrbitAngle = 0.65;
  private garageZoomDist = 5.6;
  private garageAutoSpin = true;
  private input: LiveInputState;

  // Multiplayer runtime state
  private mpLocalPlayerId: string | null = null;
  private mpLocalAlive = true;
  private mpLocalEliminated = false;
  private mpLocalShieldTimer = 0;
  private mpLocalHitFlash = 0;
  private mpStateSendAccum = 0;
  private damagePopups: FloatingDamageEntry[] = [];
  private nextDamagePopupId = 1;
  private damageStaggerIdx = 0;
  private lastAutoTargetName: string | null = null;

  private onSendMpState?: (state: {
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
  }) => void;
  private onSendMpFire?: (dirX: number, dirY: number, dirZ: number) => void;
  private onNameplatesUpdate?: (labels: NameplateProjection[]) => void;
  private onDamagePopupsUpdate?: (popups: FloatingDamageProjection[]) => void;
  private onAutoTargetChange?: (targetName: string | null) => void;

  private frameId = 0;
  private loopScheduled = false;
  private pageHidden = false;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private shakeIntensity = 0;
  private currentFov = 58;
  private hudEmitAccum = 0;
  private muzzleFlashTimer = 0;
  private mpBarrelIdx = 0;
  private spShotIdx = 0;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onModeComplete: (snapshot: HudSnapshot) => void;
  private onCombatReward: (coins: number, xp: number, destroyedTarget: boolean) => void;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    initialWeaponLevel: number,
    inputRef: LiveInputState,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onModeComplete: (snapshot: HudSnapshot) => void,
    onCombatReward: (coins: number, xp: number, destroyedTarget: boolean) => void
  ) {
    this.container = container;
    this.settings = structuredClone(initialSettings);
    this.weaponLevel = initialWeaponLevel;
    this.currentCarModel = initialSettings.selectedCar;
    this.input = inputRef;
    this.onHudUpdate = onHudUpdate;
    this.onModeComplete = onModeComplete;
    this.onCombatReward = onCombatReward;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) ?? '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initialSettings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.applyQualitySettings(initialSettings.quality);

    const initW = Math.max(1, container.clientWidth || window.innerWidth);
    const initH = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(initW, initH);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x96b5ce);
    this.scene.fog = new THREE.FogExp2(0x96b5ce, 0.0042);

    this.camera = new THREE.PerspectiveCamera(58, initW / initH, 0.2, 700);
    this.camera.position.set(0, 5, -10);

    this.activeMapId = initialSettings.selectedMap ?? 'valhalla_azure';
    this.activeWeatherMode = initialSettings.selectedWeather ?? 'sunny';
    this.sound = new SoundEngine();
    this.sound.setVolumes(
      initialSettings.soundVolume,
      initialSettings.musicVolume,
      initialSettings.muted
    );
  }

  private yieldFrame(): Promise<void> {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }

  public async init(onProgress?: (pct: number, stage: string) => void): Promise<void> {
    if (this.initialized || this.disposed) return;

    onProgress?.(20, 'Generating environment lighting...');
    await this.yieldFrame();
    if (this.disposed) return;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const skyTex = createSkyGradientTexture(this.activeWeatherMode);
    const skyGeo = new THREE.SphereGeometry(380, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    this.hemiLight = new THREE.HemisphereLight(0xcbe2f8, 0x45494e, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
    this.sunLight.position.set(42, 68, 36);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.quality !== 'low';
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 180;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x9bc4f2, 0.55);
    this.rimLight.position.set(-40, 25, -45);
    this.scene.add(this.rimLight);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.contactShadowTex = createContactShadowTexture();
    this.particleTex = createSoftParticleTexture();

    this.weatherSystem = new WeatherSystem(
      this.scene,
      this.skyMesh,
      this.hemiLight,
      this.sunLight,
      this.rimLight
    );
    this.weatherSystem.applyWeather(this.activeWeatherMode, this.settings.quality, this.renderer);

    onProgress?.(45, 'Building 3D stunt arena...');
    await this.yieldFrame();
    if (this.disposed) return;

    this.arena = buildArena(
      this.activeMapId,
      this.activeWeatherMode,
      this.maxAniso,
      this.settings.quality
    );
    this.scene.add(this.arena.group);

    onProgress?.(68, 'Assembling sports car & emitters...');
    await this.yieldFrame();
    if (this.disposed) return;

    const initialCarSpec = this.getCarSpec(this.settings.selectedCar);
    this.carRig = buildSportsCar(
      this.settings.selectedCar,
      this.settings.carColor,
      this.settings.stripeColor,
      this.contactShadowTex,
      initialCarSpec.weapon.boltColor
    );
    this.carRig.setNightLights(this.activeWeatherMode === 'night', true, this.settings.quality);
    this.scene.add(this.carRig.root);

    const shieldGeo = new THREE.SphereGeometry(2.55, 18, 12);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
    });
    this.localShieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    this.localShieldMesh.position.y = 0.8;
    this.localShieldMesh.visible = false;
    this.carRig.root.add(this.localShieldMesh);

    this.particles = new ParticleAndSkidSystem(this.scene, this.particleTex);
    this.weaponsAndTargets = new WeaponAndTargetSystem(
      this.scene,
      this.arena.config.targetLocations
    );
    this.opponentManager = new OpponentManager(this.scene, this.contactShadowTex);
    this.opponentManager.setNightMode(
      this.activeWeatherMode === 'night',
      this.settings.quality
    );

    this.physics = new DriftPhysics(this.arena.config, {
      onSkid: (lx, lz, rx, rz, yaw) => {
        this.particles.addSkidMark(lx, lz, yaw);
        this.particles.addSkidMark(rx, rz, yaw);
      },
      onSmoke: (lx, lz, rx, rz, intensity) => {
        const count = this.settings.quality === 'low' ? 1 : 2;
        for (let i = 0; i < count; i++) {
          this.particles.spawnSmoke(
            lx + (Math.random() - 0.5) * 0.25,
            0.24,
            lz + (Math.random() - 0.5) * 0.25,
            (Math.random() - 0.5) * 1.4,
            0.9 + Math.random() * 1.1 * intensity,
            (Math.random() - 0.5) * 1.4,
            0.55,
            2.4 + intensity * 1.4,
            0.65
          );
          this.particles.spawnSmoke(
            rx + (Math.random() - 0.5) * 0.25,
            0.24,
            rz + (Math.random() - 0.5) * 0.25,
            (Math.random() - 0.5) * 1.4,
            0.9 + Math.random() * 1.1 * intensity,
            (Math.random() - 0.5) * 1.4,
            0.55,
            2.4 + intensity * 1.4,
            0.65
          );
        }
      },
      onLanding: (x, y, z, impact) => {
        this.particles.spawnBurst(x, y, z, 14, false);
        this.sound.playLanding(impact);
      },
      onCollision: (x, y, z, impact) => {
        this.particles.spawnBurst(x, y, z, 8, false);
        this.sound.playCollision(impact);
        if (this.settings.vibration && navigator.vibrate) {
          navigator.vibrate(Math.round(45 * Math.min(1.5, impact)));
        }
      },
      onStuntLaunch: () => {
        this.sound.playStuntLaunch();
        this.particles.spawnBurst(this.physics.x, this.physics.y, this.physics.z, 10, true);
      },
      onCheckpoint: () => {
        this.sound.playCheckpoint();
      },
      onSetActiveCheckpoint: (node, colorHex) => {
        this.arena.setActiveCheckpoint(node, colorHex);
      },
      onShake: (amount) => {
        this.shakeIntensity = Math.min(0.65, this.shakeIntensity + amount);
      },
      onModeFinish: (snapshot) => {
        const spec = this.getCarSpec(this.settings.selectedCar);
        this.onModeComplete({
          ...snapshot,
          cameraMode: this.settings.cameraMode,
          weaponName: spec.weapon.name,
          isAiming: this.input.aim,
        });
      },
    });

    onProgress?.(88, 'Compiling WebGL shaders...');
    await this.yieldFrame();
    if (this.disposed) return;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.initialized = true;
    window.addEventListener('resize', this.handleResize);
    this.startLoop();
    onProgress?.(100, 'Arena ready!');
  }

  private getCarSpec(id: CarModelId): CarSpec {
    return CAR_SPECS.find((c) => c.id === id) ?? CAR_SPECS[0];
  }

  private getSfxStyle(carId: CarModelId): 'kinetic' | 'plasma' | 'rail' {
    return carId === 'azure_vanquish' || carId === 'owl_sp600'
      ? 'plasma'
      : carId === 'verdant_v12'
        ? 'rail'
        : 'kinetic';
  }

  private computeSpatialAudio(
    wx: number,
    wy: number,
    wz: number,
    maxRange = 110
  ): { pan: number; gainScale: number; audible: boolean } {
    const dx = wx - this.camera.position.x;
    const dy = wy - this.camera.position.y;
    const dz = wz - this.camera.position.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > maxRange) return { pan: 0, gainScale: 0, audible: false };

    _camRight.setFromMatrixColumn(this.camera.matrixWorld, 0);
    const hDist = Math.hypot(dx, dz);
    const pan = hDist > 0.35 ? (dx / hDist) * _camRight.x + (dz / hDist) * _camRight.z : 0;
    const gainScale =
      dist < 6 ? 1.0 : Math.pow(Math.max(0, 1 - dist / maxRange), 1.6) * 0.86;
    return { pan, gainScale, audible: gainScale > 0.03 };
  }

  public setWeaponLevel(lvl: number): void {
    this.weaponLevel = Math.max(1, Math.min(5, lvl));
  }

  public adjustGarageCamera(deltaYaw: number, deltaZoom: number, pauseAutoSpin = true): void {
    if (pauseAutoSpin) this.garageAutoSpin = false;
    this.garageOrbitAngle += deltaYaw;
    this.garageZoomDist = Math.max(3.8, Math.min(9.2, this.garageZoomDist + deltaZoom));
  }

  public resetGarageCamera(): void {
    this.garageOrbitAngle = 0.65;
    this.garageZoomDist = 5.6;
    this.garageAutoSpin = true;
  }

  public setMapAndWeather(mapId: MapId, weather: WeatherMode, resetVehicle = true): void {
    const mapChanged = mapId !== this.activeMapId;
    const weatherChanged = weather !== this.activeWeatherMode;
    if (!mapChanged && !weatherChanged) return;

    this.activeMapId = mapId;
    this.activeWeatherMode = weather;

    // Rebuild 3D arena with map & weather materials/lights/snow caps
    this.scene.remove(this.arena.group);
    this.arena.dispose();
    this.arena = buildArena(mapId, weather, this.maxAniso, this.settings.quality);
    this.scene.add(this.arena.group);

    this.weatherSystem.applyWeather(weather, this.settings.quality, this.renderer);
    this.physics.setArenaData(this.arena.config);
    if (mapChanged) {
      this.particles.clearSkids();
      this.weaponsAndTargets.setTargets(this.arena.config.targetLocations);
      if (resetVehicle) {
        this.physics.resetVehicle(true);
      }
    }

    const isNight = weather === 'night';
    this.carRig.setNightLights(isNight, true, this.settings.quality);
    this.opponentManager.setNightMode(isNight, this.settings.quality);
  }

  public updateSettings(next: GameSettings): void {
    const prevQuality = this.settings.quality;
    this.settings = structuredClone(next);
    this.sound.setVolumes(next.soundVolume, next.musicVolume, next.muted);

    if (next.quality !== prevQuality) {
      this.applyQualitySettings(next.quality);
      this.weatherSystem.applyWeather(this.activeWeatherMode, next.quality, this.renderer);
    }

    if (next.selectedCar !== this.currentCarModel) {
      this.carRig.root.remove(this.localShieldMesh);
      this.scene.remove(this.carRig.root);
      this.carRig.dispose();
      const spec = this.getCarSpec(next.selectedCar);
      this.carRig = buildSportsCar(
        next.selectedCar,
        next.carColor,
        next.stripeColor,
        this.contactShadowTex,
        spec.weapon.boltColor
      );
      this.carRig.setNightLights(this.activeWeatherMode === 'night', true, next.quality);
      this.carRig.root.add(this.localShieldMesh);
      this.scene.add(this.carRig.root);
      this.currentCarModel = next.selectedCar;
    } else {
      this.carRig.paintMaterials.forEach((m) => m.color.set(next.carColor));
      this.carRig.stripeMaterials.forEach((m) => {
        if (next.stripeColor === 'none') {
          m.visible = false;
        } else {
          m.visible = true;
          m.color.set(next.stripeColor);
        }
      });
      this.carRig.setNightLights(this.activeWeatherMode === 'night', true, next.quality);
    }

    if (next.selectedMap !== this.activeMapId || next.selectedWeather !== this.activeWeatherMode) {
      this.setMapAndWeather(next.selectedMap, next.selectedWeather, this.screenState !== 'playing');
    } else if (next.quality !== prevQuality) {
      this.opponentManager.setNightMode(this.activeWeatherMode === 'night', next.quality);
    }
  }

  private applyQualitySettings(quality: GameSettings['quality']): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }

    if (quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      if (this.sunLight) this.sunLight.castShadow = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      if (this.sunLight) this.sunLight.castShadow = true;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (this.sunLight) this.sunLight.castShadow = true;
    }
  }

  public setScreenState(state: ScreenState, garagePreview = false): void {
    const prevState = this.screenState;
    this.screenState = state;
    this.isGaragePreview = garagePreview;
    if (garagePreview) {
      this.garageAutoSpin = true;
    }
    if (state !== 'playing') {
      this.sound.updateContinuous(false, 0, false, 0, false, false);
    }
    if (prevState === 'paused' && state === 'playing') {
      this.lastTime = performance.now();
    }
  }

  public setPageHidden(hidden: boolean): void {
    this.pageHidden = hidden;
    if (hidden) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.loopScheduled = false;
      this.sound.updateContinuous(false, 0, false, 0, false, false);
    } else if (!this.disposed && this.initialized) {
      this.lastTime = performance.now();
      if (!this.loopScheduled) {
        this.startLoop();
      }
    }
  }

  public setMultiplayerHandlers(handlers: {
    onSendState: (state: {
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
    }) => void;
    onSendFire: (dirX: number, dirY: number, dirZ: number) => void;
    onNameplatesUpdate: (labels: NameplateProjection[]) => void;
    onDamagePopupsUpdate?: (popups: FloatingDamageProjection[]) => void;
    onAutoTargetChange?: (targetName: string | null) => void;
  }): void {
    this.onSendMpState = handlers.onSendState;
    this.onSendMpFire = handlers.onSendFire;
    this.onNameplatesUpdate = handlers.onNameplatesUpdate;
    this.onDamagePopupsUpdate = handlers.onDamagePopupsUpdate;
    this.onAutoTargetChange = handlers.onAutoTargetChange;
  }

  public startNewGame(mode: GameMode): void {
    this.stopMultiplayer();
    this.setMapAndWeather(this.settings.selectedMap, this.settings.selectedWeather, true);
    this.particles.clearSkids();
    this.weaponsAndTargets.setTargetsVisible(true);
    this.weaponsAndTargets.resetAllTargets();
    this.physics.startMode(mode);
    this.setScreenState('playing', false);
    const spec = this.getCarSpec(this.settings.selectedCar);
    this.onHudUpdate(this.physics.getSnapshot(this.settings.cameraMode, spec.weapon.name, false));
  }

  public startMultiplayerMatch(
    localPlayerId: string,
    participants: MpParticipantLobby[],
    spawn: { x: number; y: number; z: number; yaw: number },
    mapId?: MapId,
    weatherMode?: WeatherMode
  ): void {
    if (mapId && weatherMode) {
      this.setMapAndWeather(mapId, weatherMode, false);
    }
    this.sessionKind = 'multiplayer';
    this.mpLocalPlayerId = localPlayerId;
    this.mpLocalAlive = true;
    this.mpLocalEliminated = false;
    this.mpLocalShieldTimer = 2.0;
    this.mpLocalHitFlash = 0;
    this.mpStateSendAccum = 0;
    this.damagePopups = [];
    this.lastAutoTargetName = null;
    this.onDamagePopupsUpdate?.([]);
    this.onAutoTargetChange?.(null);

    this.particles.clearSkids();
    this.weaponsAndTargets.setTargetsVisible(false);
    this.physics.startMode('free_roam');
    this.physics.x = spawn.x;
    this.physics.y = spawn.y;
    this.physics.z = spawn.z;
    this.physics.yaw = spawn.yaw;
    this.physics.vx = 0;
    this.physics.vz = 0;

    this.carRig.root.visible = true;
    this.opponentManager.initParticipants(participants, localPlayerId);
    this.setScreenState('playing', false);

    const spec = this.getCarSpec(this.settings.selectedCar);
    this.onHudUpdate(this.physics.getSnapshot(this.settings.cameraMode, spec.weapon.name, false));
  }

  public applyMultiplayerSnapshot(snapshot: MpWorldSnapshot): void {
    if (this.sessionKind !== 'multiplayer' || !this.mpLocalPlayerId) return;
    this.opponentManager.applyServerSnapshot(
      snapshot.participants,
      snapshot.projectiles,
      snapshot.missiles ?? [],
      this.mpLocalPlayerId
    );
    const localP = snapshot.participants.find((p) => p.id === this.mpLocalPlayerId);
    if (localP) {
      this.mpLocalAlive = localP.alive;
      this.mpLocalEliminated = localP.eliminated;
      this.mpLocalShieldTimer = localP.shieldTimer;
      this.physics.weaponEnergy = localP.weaponEnergy;
      this.carRig.root.visible = localP.alive && !localP.eliminated;
    }
  }

  public handleMultiplayerHit(ev: MpCombatHitEvent): void {
    const isMissile = ev.hitKind === 'missile' || ev.damage >= 30;
    this.particles.spawnBurst(ev.x, Math.max(0.5, ev.y), ev.z, isMissile ? 18 : 7, isMissile);
    this.opponentManager.triggerHitFlash(ev.targetId);

    // Queue floating red damage number anchored above the affected vehicle
    const staggerCycle = [0, -24, 24, -12, 12];
    const recentSameTarget = this.damagePopups.filter(
      (d) => d.targetId === ev.targetId && d.age < 0.35
    ).length;
    const anchorPos =
      ev.targetId === this.mpLocalPlayerId
        ? { x: this.physics.x, y: this.physics.y, z: this.physics.z }
        : this.opponentManager.getParticipantWorldPos(ev.targetId) ?? {
            x: ev.x,
            y: Math.max(0, ev.y - 0.6),
            z: ev.z,
          };

    this.damagePopups.push({
      id: this.nextDamagePopupId++,
      targetId: ev.targetId,
      amount: ev.damage,
      isMissile,
      anchorX: anchorPos.x,
      anchorY: anchorPos.y,
      anchorZ: anchorPos.z,
      staggerX: staggerCycle[this.damageStaggerIdx++ % staggerCycle.length],
      staggerY: recentSameTarget * 18,
      age: 0,
      maxAge: isMissile ? 1.15 : 0.92,
    });
    if (this.damagePopups.length > 24) {
      this.damagePopups.shift();
    }

    if (ev.targetId === this.mpLocalPlayerId) {
      this.mpLocalHitFlash = 0.16;
      this.shakeIntensity = Math.min(0.68, this.shakeIntensity + (isMissile ? 0.42 : 0.22));
      this.sound.playIncomingDamage();
    } else if (ev.attackerId === this.mpLocalPlayerId) {
      this.physics.hitMarkerTimer = isMissile ? 0.32 : 0.22;
      this.physics.activeTargetHpRatio = ev.newHp / 200;
      if (!isMissile) this.sound.playTargetHit();
    }
  }

  public handleMultiplayerFire(ev: MpWeaponFireEvent): void {
    if (this.sessionKind !== 'multiplayer') return;
    // Local shooter already triggered instant zero-latency flash, sparks, and audio
    if (ev.shooterId === this.mpLocalPlayerId) return;

    const muzzle = this.opponentManager.triggerRemoteWeaponFire(ev.shooterId);
    const fxX = muzzle ? muzzle.x : ev.x;
    const fxY = muzzle ? muzzle.y : ev.y;
    const fxZ = muzzle ? muzzle.z : ev.z;
    const emitSmoke =
      this.settings.quality !== 'low' || ((muzzle?.barrelIndex ?? 0) % 2 === 0);

    this.particles.spawnMuzzleFX(
      fxX,
      fxY,
      fxZ,
      ev.dirX,
      ev.dirY,
      ev.dirZ,
      muzzle ? muzzle.vx : 0,
      muzzle ? muzzle.vz : 0,
      this.settings.quality,
      emitSmoke
    );

    const sp = this.computeSpatialAudio(fxX, fxY, fxZ, 110);
    if (sp.audible) {
      this.sound.playWeaponFire(this.getSfxStyle(muzzle?.carId ?? 'apex_gt'), {
        pan: sp.pan,
        gainScale: sp.gainScale,
        shooterKey: ev.shooterId,
      });
    }
  }

  public handleMissileLaunchVisual(ev: {
    ownerId: string;
    targetId: string | null;
    x: number;
    y: number;
    z: number;
  }): void {
    this.particles.spawnSmoke(ev.x, ev.y, ev.z, 0, 1.4, 0, 0.48, 2.2, 0.72);
    this.particles.spawnBurst(ev.x, ev.y, ev.z, 8, false);
    if (ev.ownerId === this.mpLocalPlayerId) {
      this.sound.playMissileLaunch({ pan: 0, gainScale: 1.0 });
      this.shakeIntensity = Math.min(0.55, this.shakeIntensity + 0.14);
    } else {
      const sp = this.computeSpatialAudio(ev.x, ev.y, ev.z, 120);
      if (sp.audible) {
        this.sound.playMissileLaunch({ pan: sp.pan, gainScale: sp.gainScale });
      }
    }
  }

  public handleMissileImpactVisual(ev: MpMissileImpactEvent): void {
    this.particles.spawnBurst(ev.x, Math.max(0.5, ev.y), ev.z, 26, true);
    this.particles.spawnSmoke(ev.x, Math.max(0.4, ev.y), ev.z, 0, 2.2, 0, 0.75, 4.2, 0.82);
    const sp = this.computeSpatialAudio(ev.x, Math.max(0.5, ev.y), ev.z, 145);
    if (sp.audible) {
      this.sound.playMissileImpact({
        pan: sp.pan,
        gainScale: Math.max(0.32, sp.gainScale),
      });
    }
    const dist = Math.hypot(ev.x - this.physics.x, ev.z - this.physics.z);
    if (dist < 42) {
      this.shakeIntensity = Math.min(0.7, this.shakeIntensity + (1 - dist / 42) * 0.32);
    }
  }

  public handleMultiplayerKnockout(ev: MpKnockoutEvent): void {
    this.particles.spawnBurst(ev.x, ev.y + 0.7, ev.z, 26, true);
    this.sound.playVehicleExplosion();
    this.shakeIntensity = Math.min(0.75, this.shakeIntensity + 0.42);

    if (ev.victimId === this.mpLocalPlayerId) {
      this.mpLocalAlive = false;
      this.mpLocalEliminated = ev.permanentlyEliminated;
      this.carRig.root.visible = false;
      if (this.lastAutoTargetName !== null) {
        this.lastAutoTargetName = null;
        this.onAutoTargetChange?.(null);
      }
    }
  }

  public handleMultiplayerRespawn(ev: MpRespawnEvent): void {
    this.particles.spawnBurst(ev.x, ev.y + 0.6, ev.z, 12, true);
    if (ev.participantId === this.mpLocalPlayerId) {
      this.physics.resetVehicle(false);
      this.physics.x = ev.x;
      this.physics.y = ev.y;
      this.physics.z = ev.z;
      this.physics.yaw = ev.yaw;
      this.physics.vx = 0;
      this.physics.vz = 0;
      this.physics.nitro = 100;
      this.physics.weaponEnergy = 100;
      this.mpLocalAlive = true;
      this.mpLocalShieldTimer = 2.5;
      this.carRig.root.visible = true;
      this.sound.playCheckpoint();
    } else {
      this.opponentManager.snapOpponentPosition(ev.participantId, ev.x, ev.y, ev.z, ev.yaw);
    }
  }

  public enterVictoryShowcase(
    winnerCarId: CarModelId,
    winnerColor: string,
    winnerStripe: string
  ): void {
    this.opponentManager.clearOpponents();
    this.damagePopups = [];
    this.onDamagePopupsUpdate?.([]);
    this.onAutoTargetChange?.(null);
    this.localShieldMesh.visible = false;
    this.carRig.root.visible = true;
    this.physics.resetVehicle(true);
    this.updateSettings({
      ...this.settings,
      selectedCar: winnerCarId,
      carColor: winnerColor,
      stripeColor: winnerStripe,
    });
    this.setScreenState('victory', true);
    this.sound.playVictoryFanfare();
  }

  public stopMultiplayer(): void {
    this.sessionKind = 'single';
    this.mpLocalPlayerId = null;
    this.mpLocalAlive = true;
    this.mpLocalEliminated = false;
    this.mpLocalShieldTimer = 0;
    this.damagePopups = [];
    this.lastAutoTargetName = null;
    this.localShieldMesh.visible = false;
    this.carRig.root.visible = true;
    this.opponentManager.clearOpponents();
    this.weaponsAndTargets.setTargetsVisible(true);
    this.onNameplatesUpdate?.([]);
    this.onDamagePopupsUpdate?.([]);
    this.onAutoTargetChange?.(null);
  }

  public triggerStunt(stunt: StuntType): void {
    this.physics.triggerStunt(stunt);
  }

  private stepWeapons(dt: number): void {
    const p = this.physics;
    const spec = this.getCarSpec(this.settings.selectedCar);
    const wSpec = spec.weapon;
    const isMp = this.sessionKind === 'multiplayer';

    // In Single Player weapon upgrades apply; in Multiplayer all cars obey strict 10-damage server rules
    const lvlBonus = isMp ? 0 : this.weaponLevel - 1;
    const fireInterval = wSpec.fireInterval * Math.pow(0.92, lvlBonus);
    const damage = wSpec.damage * (1 + lvlBonus * 0.18);
    const rechargeRate = wSpec.rechargeRate * (1 + lvlBonus * 0.15);

    if (p.weaponCooldown > 0) p.weaponCooldown -= dt;
    if (p.hitMarkerTimer > 0) p.hitMarkerTimer = Math.max(0, p.hitMarkerTimer - dt);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.carRig.muzzleFlashes.forEach((m) => (m.visible = false));
        this.carRig.muzzleLight.intensity = 0;
      }
    }

    if (!isMp && !this.input.fire) {
      p.weaponEnergy = Math.min(100, p.weaponEnergy + rechargeRate * dt);
    }

    const aimYaw = p.yaw + (this.input.aim ? this.input.aimYawOffset : 0);
    let aimDirX = Math.sin(aimYaw);
    let aimDirZ = Math.cos(aimYaw);

    if (isMp) {
      const lockedOpp = this.opponentManager.getOpponentInAimCone(
        p.x,
        p.z,
        aimDirX,
        aimDirZ,
        MP_CONSTANTS.AUTO_FIRE_RANGE,
        MP_CONSTANTS.AUTO_FIRE_AIM_DOT,
        this.arena.colliders,
        this.arena.boxColliders
      );
      p.activeTargetHpRatio = lockedOpp ? lockedOpp.hpRatio : null;

      const nextTargetName = lockedOpp ? lockedOpp.name : null;
      if (nextTargetName !== this.lastAutoTargetName) {
        this.lastAutoTargetName = nextTargetName;
        this.onAutoTargetChange?.(nextTargetName);
      }

      if (lockedOpp) {
        const dist = Math.hypot(lockedOpp.x - p.x, lockedOpp.z - p.z);
        const leadT = Math.min(0.45, dist / wSpec.projectileSpeed);
        const aimX = lockedOpp.x + lockedOpp.vx * leadT - p.x;
        const aimZ = lockedOpp.z + lockedOpp.vz * leadT - p.z;
        const len = Math.hypot(aimX, aimZ);
        if (len > 1) {
          aimDirX = aimX / len;
          aimDirZ = aimZ / len;
        }
      }

      // Target-based Automatic Firing (no fire button needed; stops automatically when no target locked)
      const autoCooldown = Math.max(MP_CONSTANTS.AUTO_FIRE_COOLDOWN, fireInterval);
      if (
        this.mpLocalAlive &&
        !this.mpLocalEliminated &&
        lockedOpp &&
        lockedOpp.shieldTimer <= 0 &&
        p.weaponCooldown <= 0 &&
        p.weaponEnergy >= wSpec.energyCost
      ) {
        p.weaponCooldown = autoCooldown;
        p.weaponEnergy = Math.max(0, p.weaponEnergy - wSpec.energyCost);
        this.onSendMpFire?.(aimDirX, 0.005, aimDirZ);

        // Flash & spawn sparks/smoke directly on the alternating firing barrel
        const barrelIdx =
          this.carRig.muzzleLocalPositions.length > 0
            ? this.mpBarrelIdx % this.carRig.muzzleLocalPositions.length
            : 0;
        this.mpBarrelIdx++;

        this.muzzleFlashTimer = 0.055;
        this.carRig.muzzleFlashes.forEach((m) => (m.visible = false));
        const activeFlash = this.carRig.muzzleFlashes[barrelIdx];
        if (activeFlash) {
          activeFlash.visible = true;
          activeFlash.scale.setScalar(0.88 + Math.random() * 0.34);
          activeFlash.rotation.z = Math.random() * Math.PI * 2;
        }
        this.carRig.muzzleLight.intensity = 4.6;

        const localMuzzle = this.carRig.muzzleLocalPositions[barrelIdx];
        if (localMuzzle) {
          this.carRig.root.updateMatrixWorld(true);
          _muzzleWorld.copy(localMuzzle);
          this.carRig.bodyGroup.localToWorld(_muzzleWorld);
          this.particles.spawnMuzzleFX(
            _muzzleWorld.x,
            Math.max(0.45, _muzzleWorld.y),
            _muzzleWorld.z,
            aimDirX,
            0.005,
            aimDirZ,
            p.vx,
            p.vz,
            this.settings.quality,
            this.settings.quality !== 'low' || this.mpBarrelIdx % 2 === 0
          );
        }

        this.sound.playWeaponFire(this.getSfxStyle(this.settings.selectedCar), {
          pan: 0,
          gainScale: 1.0,
          shooterKey: 'local',
        });
      }
      return;
    }

    const lockedTarget = this.weaponsAndTargets.getTargetInAimCone(p.x, p.z, aimDirX, aimDirZ);
    p.activeTargetHpRatio = lockedTarget ? lockedTarget.hp / lockedTarget.maxHp : null;

    if (lockedTarget && (this.input.aim || this.input.fire)) {
      const dx = lockedTarget.x - p.x;
      const dz = lockedTarget.z - p.z;
      const len = Math.hypot(dx, dz);
      if (len > 1) {
        aimDirX = dx / len;
        aimDirZ = dz / len;
      }
    }

    // Fire projectiles in Single Player
    if (this.input.fire && p.weaponCooldown <= 0 && p.weaponEnergy >= wSpec.energyCost) {
      p.weaponCooldown = fireInterval;
      p.weaponEnergy = Math.max(0, p.weaponEnergy - wSpec.energyCost);
      this.spShotIdx++;

      this.carRig.root.updateMatrixWorld(true);
      const perBoltDamage = damage / (wSpec.muzzleCount === 4 ? 1.8 : 1.0);

      for (const localMuzzle of this.carRig.muzzleLocalPositions) {
        _muzzleWorld.copy(localMuzzle);
        this.carRig.bodyGroup.localToWorld(_muzzleWorld);
        const mx = _muzzleWorld.x;
        const my = Math.max(0.45, _muzzleWorld.y);
        const mz = _muzzleWorld.z;

        this.weaponsAndTargets.spawnProjectile(
          mx,
          my,
          mz,
          aimDirX,
          0.005,
          aimDirZ,
          wSpec.projectileSpeed + Math.hypot(p.vx, p.vz) * 0.4,
          perBoltDamage,
          wSpec.boltColor
        );

        this.particles.spawnMuzzleFX(
          mx,
          my,
          mz,
          aimDirX,
          0.005,
          aimDirZ,
          p.vx,
          p.vz,
          this.settings.quality,
          this.settings.quality === 'high' || this.spShotIdx % 2 === 0
        );
      }

      this.muzzleFlashTimer = 0.055;
      this.carRig.muzzleFlashes.forEach((m) => {
        m.visible = true;
        m.scale.setScalar(0.88 + Math.random() * 0.34);
        m.rotation.z = Math.random() * Math.PI * 2;
      });
      this.carRig.muzzleLight.intensity = 4.6;

      this.sound.playWeaponFire(this.getSfxStyle(this.settings.selectedCar), {
        pan: 0,
        gainScale: 1.0,
        shooterKey: 'local',
      });
    }

    this.weaponsAndTargets.update(
      dt,
      this.elapsed,
      this.camera.position,
      this.arena.colliders,
      (ev) => {
        p.targetsHitThisRun++;
        p.hitMarkerTimer = 0.22;
        p.activeTargetHpRatio = ev.hpRatio;
        this.particles.spawnBurst(ev.x, ev.y, ev.z, ev.destroyed ? 18 : 6, ev.destroyed);

        if (ev.destroyed) {
          p.targetsDestroyedThisRun++;
          p.totalScore += 250;
          p.sessionCoinsEarned += 25;
          p.weaponEnergy = Math.min(100, p.weaponEnergy + 20);
          p.showBanner('BEACON CHARGED! +25 COINS');
          this.sound.playTargetDestroy();
          this.shakeIntensity = Math.min(0.65, this.shakeIntensity + 0.28);
          this.onCombatReward(25, 40, true);
        } else {
          p.totalScore += 40;
          this.sound.playTargetHit();
          this.onCombatReward(0, 5, false);
        }
      },
      (ix, iy, iz) => {
        this.particles.spawnSmoke(ix, iy, iz, 0, 1.5, 0, 0.35, 1.3, 0.35);
      },
      this.arena.boxColliders
    );
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private startLoop(): void {
    if (this.disposed || this.pageHidden) {
      this.loopScheduled = false;
      return;
    }
    this.loopScheduled = true;

    const tick = () => {
      if (this.disposed || this.pageHidden) {
        this.loopScheduled = false;
        return;
      }

      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      if (this.screenState === 'paused') {
        // Freeze physics, timers, particles, weather, and camera animations while paused
        this.sound.updateContinuous(false, 0, false, 0, false, false);
        this.renderer.render(this.scene, this.camera);
        if (this.isSoftwareGl) {
          this.afterDraw(tick);
        } else {
          this.frameId = requestAnimationFrame(tick);
        }
        return;
      }

      this.elapsed += dt;

      if (this.screenState === 'playing') {
        const isMp = this.sessionKind === 'multiplayer';
        if (!isMp || (this.mpLocalAlive && !this.mpLocalEliminated)) {
          this.physics.step(dt, this.input, this.settings);
          this.stepWeapons(dt);

          const spec = this.getCarSpec(this.settings.selectedCar);
          const snap = this.physics.getSnapshot(
            this.settings.cameraMode,
            spec.weapon.name,
            this.input.aim
          );
          this.sound.updateContinuous(
            true,
            snap.rpmRatio,
            this.input.throttle,
            this.physics.driftIntensity,
            this.physics.isBoosting,
            snap.isAirborne
          );

          if (isMp) {
            this.mpStateSendAccum += dt;
            if (this.mpStateSendAccum >= 0.05) {
              this.mpStateSendAccum = 0;
              this.onSendMpState?.({
                x: this.physics.x,
                y: this.physics.y,
                z: this.physics.z,
                yaw: this.physics.yaw,
                vx: this.physics.vx,
                vz: this.physics.vz,
                steer: this.physics.visualFrontWheelSteer,
                stuntPitch: this.physics.stuntPitch,
                stuntRoll: this.physics.stuntRoll,
                bodyPitch: this.physics.bodyPitch,
                bodyRoll: this.physics.bodyRoll,
                isDrifting: this.physics.isDrifting,
                isBoosting: this.physics.isBoosting,
              });
            }
          }

          this.hudEmitAccum += dt;
          if (this.hudEmitAccum >= 0.05) {
            this.hudEmitAccum = 0;
            this.onHudUpdate(snap);
          }
        } else {
          // Knocked out or spectating in Multiplayer
          this.sound.updateContinuous(false, 0, false, 0, false, false);
        }
      } else if (this.sessionKind === 'single') {
        // Keep practice targets spinning smoothly in background during single-player menu
        this.weaponsAndTargets.update(
          dt,
          this.elapsed,
          this.camera.position,
          this.arena.colliders,
          () => {},
          () => {},
          this.arena.boxColliders
        );
      }

      this.syncCarVisuals(dt);
      this.arena.update(this.elapsed);
      this.particles.update(dt, this.camera.quaternion);
      this.updateCamera(dt);
      this.weatherSystem.update(dt, this.camera.position.x, this.physics.y, this.camera.position.z);

      if (this.sessionKind === 'multiplayer' && this.screenState === 'playing') {
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        const labels = this.opponentManager.update(
          dt,
          this.elapsed,
          this.camera,
          w,
          h,
          (mx, my, mz, mvx, _mvy, mvz) => {
            // Arcade surge pod ion trail
            this.particles.spawnSmoke(
              mx - mvx * 0.015,
              my,
              mz - mvz * 0.015,
              (Math.random() - 0.5) * 0.8,
              0.6,
              (Math.random() - 0.5) * 0.8,
              0.42,
              1.65,
              0.55,
              0.35,
              0.85,
              1.0
            );
          }
        );
        this.onNameplatesUpdate?.(labels);
        this.updateDamagePopups(dt, w, h);
      }

      this.sunLight.position.set(this.physics.x + 42, 68, this.physics.z + 36);
      this.sunLight.target.position.set(this.physics.x, 0, this.physics.z);
      this.sunLight.target.updateMatrixWorld();

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateDamagePopups(dt: number, viewportW: number, viewportH: number): void {
    if (this.damagePopups.length === 0) return;

    const projected: FloatingDamageProjection[] = [];

    for (let i = this.damagePopups.length - 1; i >= 0; i--) {
      const d = this.damagePopups[i];
      d.age += dt;
      if (d.age >= d.maxAge) {
        this.damagePopups.splice(i, 1);
        continue;
      }

      // Keep tracking vehicle position if still alive
      if (d.targetId === this.mpLocalPlayerId && this.mpLocalAlive) {
        d.anchorX = this.physics.x;
        d.anchorY = this.physics.y;
        d.anchorZ = this.physics.z;
      } else {
        const live = this.opponentManager.getParticipantWorldPos(d.targetId);
        if (live) {
          d.anchorX = live.x;
          d.anchorY = live.y;
          d.anchorZ = live.z;
        }
      }

      const progress = d.age / d.maxAge;
      const worldY = d.anchorY + 2.05 + d.age * 2.55;
      _dmgProjVec.set(d.anchorX, worldY, d.anchorZ);
      const dist = this.camera.position.distanceTo(_dmgProjVec);
      _dmgProjVec.project(this.camera);

      if (_dmgProjVec.z < 1 && dist < 175) {
        const sx = (_dmgProjVec.x * 0.5 + 0.5) * viewportW + d.staggerX;
        const sy = (-_dmgProjVec.y * 0.5 + 0.5) * viewportH - d.staggerY;
        const opacity = progress < 0.45 ? 1 : Math.max(0, 1 - (progress - 0.45) / 0.55);
        const popScale = d.age < 0.12 ? 1.24 - (d.age / 0.12) * 0.24 : 1.0;

        projected.push({
          id: d.id,
          amount: d.amount,
          isMissile: d.isMissile,
          screenX: sx,
          screenY: sy,
          opacity,
          scale: popScale * Math.max(0.78, Math.min(1.18, 26 / Math.max(10, dist))),
        });
      }
    }

    // Avoid overlapping damage numbers in screen space
    projected.sort((a, b) => a.screenY - b.screenY);
    for (let i = 0; i < projected.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = projected[i];
        const b = projected[j];
        if (Math.abs(a.screenX - b.screenX) < 34 && Math.abs(a.screenY - b.screenY) < 22) {
          a.screenY = b.screenY - 24;
        }
      }
    }

    this.onDamagePopupsUpdate?.(projected);
  }

  private syncCarVisuals(dt: number): void {
    const p = this.physics;
    this.carRig.root.position.set(p.x, p.y, p.z);
    this.carRig.root.rotation.set(0, p.yaw, 0);

    this.carRig.stuntPivot.rotation.set(p.stuntPitch, 0, p.stuntRoll, 'YXZ');
    this.carRig.bodyGroup.rotation.set(p.bodyPitch, 0, p.bodyRoll, 'YXZ');

    const baseWheelY = 0.37 - 0.68;
    const pitchLift = p.bodyPitch * 0.45;
    const rollLift = p.bodyRoll * 0.35;
    this.carRig.wheelPivots.fl.position.y = baseWheelY - pitchLift + rollLift;
    this.carRig.wheelPivots.fr.position.y = baseWheelY - pitchLift - rollLift;
    this.carRig.wheelPivots.rl.position.y = baseWheelY + pitchLift + rollLift;
    this.carRig.wheelPivots.rr.position.y = baseWheelY + pitchLift - rollLift;

    this.carRig.contactShadow.position.y = Math.max(0.025, 0.025 - p.y);
    const shadowMat = this.carRig.contactShadow.material as THREE.MeshBasicMaterial;
    shadowMat.opacity = Math.max(0.15, 0.68 - p.y * 0.08);

    this.carRig.wheelPivots.fl.rotation.y = p.visualFrontWheelSteer;
    this.carRig.wheelPivots.fr.rotation.y = p.visualFrontWheelSteer;
    this.carRig.wheelSpinners.forEach((w) => {
      w.rotation.x = p.wheelSpinAngle;
    });

    const braking = this.input.brake && this.screenState === 'playing';
    this.carRig.brakeLightMaterial.emissiveIntensity = braking ? 3.8 : 1.5;

    const boosting = p.isBoosting && this.screenState === 'playing';
    this.carRig.nitroFlameLeft.visible = boosting;
    this.carRig.nitroFlameRight.visible = boosting;
    this.carRig.nitroLight.intensity = boosting ? 5.5 : 0;

    if (boosting) {
      const flicker = 0.85 + Math.sin(this.elapsed * 55) * 0.28 + Math.random() * 0.25;
      this.carRig.nitroFlameLeft.scale.set(1, 1, flicker);
      this.carRig.nitroFlameRight.scale.set(1, 1, flicker * 0.95);
      _tempColor.setHex(Math.random() > 0.35 ? 0x38bdf8 : 0xf97316);
      (this.carRig.nitroFlameLeft.material as THREE.MeshBasicMaterial).color.copy(_tempColor);

      if (Math.random() < 0.75) {
        const bx = p.x - Math.sin(p.yaw) * 2.55;
        const bz = p.z - Math.cos(p.yaw) * 2.55;
        this.particles.spawnSmoke(
          bx + (Math.random() - 0.5) * 0.7,
          p.y + 0.32,
          bz + (Math.random() - 0.5) * 0.7,
          -Math.sin(p.yaw) * 4,
          0.35,
          -Math.cos(p.yaw) * 4,
          0.42,
          1.1,
          0.24,
          0.3,
          0.78,
          1.0
        );
      }
    }

    const targetFov = boosting ? 70 : this.input.aim && this.screenState === 'playing' ? 50 : 58;
    this.currentFov += (targetFov - this.currentFov) * (1 - Math.exp(-7 * dt));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Local respawn protection shield & incoming hit flash
    this.localShieldMesh.visible =
      this.sessionKind === 'multiplayer' &&
      this.mpLocalAlive &&
      this.mpLocalShieldTimer > 0 &&
      this.screenState === 'playing';
    if (this.localShieldMesh.visible) {
      this.localShieldMesh.rotation.y = this.elapsed * 2.4;
    }

    if (this.mpLocalHitFlash > 0) {
      this.mpLocalHitFlash -= dt;
      this.carRig.paintMaterials.forEach((m) => m.emissive.setHex(0x38bdf8));
    } else {
      this.carRig.paintMaterials.forEach((m) => m.emissive.setHex(0x000000));
    }
  }

  private updateCamera(dt: number): void {
    const p = this.physics;
    let fwdX = Math.sin(p.yaw);
    let fwdZ = Math.cos(p.yaw);
    let rightX = -Math.cos(p.yaw);
    let rightZ = Math.sin(p.yaw);

    if (this.screenState === 'menu' || this.screenState === 'matchmaking' || this.screenState === 'victory') {
      if (this.isGaragePreview || this.screenState === 'victory') {
        if (this.garageAutoSpin || this.screenState === 'victory') {
          this.garageOrbitAngle += dt * (this.screenState === 'victory' ? 0.55 : 0.38);
        }
        const dist = this.screenState === 'victory' ? 5.2 : this.garageZoomDist;
        _camTargetPos.set(
          p.x + Math.sin(this.garageOrbitAngle) * dist,
          p.y + 1.85 + (dist - 5.6) * 0.15,
          p.z + Math.cos(this.garageOrbitAngle) * dist
        );
        _camLookAtPos.set(p.x, p.y + 0.65, p.z);
      } else {
        const orbit = this.elapsed * 0.16 - 0.45;
        _camTargetPos.set(
          p.x + Math.sin(orbit) * 8.2,
          3.1,
          p.z - Math.cos(orbit) * 8.2
        );
        _camLookAtPos.set(p.x + 0.5, 0.8, p.z + 0.8);
      }
      const damp = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(_camTargetPos, damp);
      this.camera.lookAt(_camLookAtPos);
      return;
    }

    // Spectator camera when knocked out / eliminated in Multiplayer
    if (this.sessionKind === 'multiplayer' && (!this.mpLocalAlive || this.mpLocalEliminated)) {
      const specTarget = this.opponentManager.getFirstAliveOpponentPos();
      if (specTarget) {
        const orbit = this.elapsed * 0.45;
        _camTargetPos.set(
          specTarget.x + Math.sin(orbit) * 9.5,
          specTarget.y + 4.2,
          specTarget.z + Math.cos(orbit) * 9.5
        );
        _camLookAtPos.set(specTarget.x, specTarget.y + 0.9, specTarget.z);
      } else {
        _camTargetPos.set(p.x - fwdX * 8, p.y + 4.5, p.z - fwdZ * 8);
        _camLookAtPos.set(p.x, p.y + 0.9, p.z);
      }
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-5 * dt));
      this.camera.lookAt(_camLookAtPos);
      return;
    }

    const mode: CameraMode = this.settings.cameraMode;
    let dampLambda = 9.5;

    if (mode === 'chase') {
      const speedRatio = Math.min(1, Math.hypot(p.vx, p.vz) / 55);
      const dist = 7.1 + speedRatio * 0.8;
      _camTargetPos.set(
        p.x - fwdX * dist,
        p.y + 2.55 + speedRatio * 0.25,
        p.z - fwdZ * dist
      );
      _camLookAtPos.set(p.x + fwdX * 4.2, p.y + 0.92, p.z + fwdZ * 4.2);
    } else if (mode === 'close') {
      _camTargetPos.set(p.x - fwdX * 5.2, p.y + 1.9, p.z - fwdZ * 5.2);
      _camLookAtPos.set(p.x + fwdX * 5.0, p.y + 0.88, p.z + fwdZ * 5.0);
      dampLambda = 13;
    } else if (mode === 'front') {
      _camTargetPos.set(p.x + fwdX * 2.0, p.y + 1.28, p.z + fwdZ * 2.0);
      _camLookAtPos.set(p.x + fwdX * 24, p.y + 0.95, p.z + fwdZ * 24);
      dampLambda = 24;
    } else if (mode === 'side') {
      _camTargetPos.set(
        p.x + rightX * 8.4 - fwdX * 1.5,
        p.y + 2.6,
        p.z + rightZ * 8.4 - fwdZ * 1.5
      );
      _camLookAtPos.set(p.x + fwdX * 1.5, p.y + 0.85, p.z + fwdZ * 1.5);
      dampLambda = 8.0;
    } else {
      const speed = Math.hypot(p.vx, p.vz);
      const dirX = speed > 4 ? p.vx / speed : fwdX;
      const dirZ = speed > 4 ? p.vz / speed : fwdZ;
      _camTargetPos.set(
        p.x - dirX * 8.2 + rightX * (p.isDrifting ? 2.1 : 0),
        p.y + 3.05,
        p.z - dirZ * 8.2 + rightZ * (p.isDrifting ? 2.1 : 0)
      );
      _camLookAtPos.set(p.x + fwdX * 2.8, p.y + 0.9, p.z + fwdZ * 2.8);
      dampLambda = 6.0;
    }

    const alpha = 1 - Math.exp(-dampLambda * dt);
    this.camera.position.lerp(_camTargetPos, alpha);

    if (this.shakeIntensity > 0.004) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-8.5 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.lookAt(_camLookAtPos);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    this.sound.dispose();
    if (this.initialized) {
      this.opponentManager.dispose();
      this.localShieldMesh.geometry.dispose();
      (this.localShieldMesh.material as THREE.Material).dispose();
      this.weaponsAndTargets.dispose();
      this.particles.dispose();
      this.weatherSystem.dispose();
      this.carRig.dispose();
      this.arena.dispose();
      this.contactShadowTex.dispose();
      this.particleTex.dispose();
      (this.skyMesh.material as THREE.Material).dispose();
      this.skyMesh.geometry.dispose();
    }
    this.envTarget?.dispose();
    this.envTarget = null;
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
