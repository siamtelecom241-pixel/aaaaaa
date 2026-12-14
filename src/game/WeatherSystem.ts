import * as THREE from 'three';
import { GraphicsQuality, WeatherMode } from '../types/game';
import { createSkyGradientTexture, createSnowflakeTexture } from './textures';

const MAX_SNOW_FLAKES = 850;
const SNOW_VOLUME_RADIUS = 56;
const SNOW_HEIGHT = 28;

export class WeatherSystem {
  private scene: THREE.Scene;
  private skyMesh: THREE.Mesh;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private snowTex: THREE.CanvasTexture;
  private snowGeo: THREE.BufferGeometry;
  private snowMat: THREE.PointsMaterial;
  private snowPoints: THREE.Points;
  private snowPositions: Float32Array;
  private snowSpeeds: Float32Array;
  private snowPhases: Float32Array;

  private activeWeather: WeatherMode = 'sunny';
  private activeQuality: GraphicsQuality = 'high';
  private elapsed = 0;

  constructor(
    scene: THREE.Scene,
    skyMesh: THREE.Mesh,
    hemiLight: THREE.HemisphereLight,
    sunLight: THREE.DirectionalLight,
    rimLight: THREE.DirectionalLight
  ) {
    this.scene = scene;
    this.skyMesh = skyMesh;
    this.hemiLight = hemiLight;
    this.sunLight = sunLight;
    this.rimLight = rimLight;

    this.snowTex = createSnowflakeTexture();
    this.snowPositions = new Float32Array(MAX_SNOW_FLAKES * 3);
    this.snowSpeeds = new Float32Array(MAX_SNOW_FLAKES);
    this.snowPhases = new Float32Array(MAX_SNOW_FLAKES);

    for (let i = 0; i < MAX_SNOW_FLAKES; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * SNOW_VOLUME_RADIUS * 2;
      this.snowPositions[i * 3 + 1] = Math.random() * SNOW_HEIGHT;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * SNOW_VOLUME_RADIUS * 2;
      this.snowSpeeds[i] = 3.2 + Math.random() * 2.8;
      this.snowPhases[i] = Math.random() * Math.PI * 2;
    }

    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowGeo.setDrawRange(0, MAX_SNOW_FLAKES);

    this.snowMat = new THREE.PointsMaterial({
      map: this.snowTex,
      color: 0xf8fcff,
      size: 0.42,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.snowPoints = new THREE.Points(this.snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.scene.add(this.snowPoints);
  }

  public applyWeather(
    weather: WeatherMode,
    quality: GraphicsQuality,
    renderer: THREE.WebGLRenderer
  ): void {
    this.activeWeather = weather;
    this.activeQuality = quality;

    // Swap sky texture cleanly and dispose old texture
    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    const prevSkyTex = skyMat.map;
    skyMat.map = createSkyGradientTexture(weather);
    skyMat.needsUpdate = true;
    prevSkyTex?.dispose();

    if (weather === 'snow') {
      this.scene.background = new THREE.Color(0xc5d8e8);
      this.scene.fog = new THREE.FogExp2(0xc5d8e8, 0.0036);
      this.hemiLight.color.setHex(0xeaf4ff);
      this.hemiLight.groundColor.setHex(0x64748b);
      this.hemiLight.intensity = 1.08;
      this.sunLight.color.setHex(0xf1f7ff);
      this.sunLight.intensity = 1.55;
      this.rimLight.color.setHex(0xbae6fd);
      this.rimLight.intensity = 0.65;
      renderer.toneMappingExposure = 1.05;

      const count = quality === 'low' ? 260 : quality === 'medium' ? 520 : MAX_SNOW_FLAKES;
      this.snowGeo.setDrawRange(0, count);
      this.snowPoints.visible = true;
    } else if (weather === 'night') {
      this.scene.background = new THREE.Color(0x161c38);
      this.scene.fog = new THREE.FogExp2(0x192040, 0.0028);
      // Bright ambient/moon hemisphere fill so road boundaries & obstacles remain crystal-clear
      this.hemiLight.color.setHex(0x7aa2f7);
      this.hemiLight.groundColor.setHex(0x283254);
      this.hemiLight.intensity = 1.12;
      this.sunLight.color.setHex(0xc7d8ff);
      this.sunLight.intensity = 1.05;
      this.rimLight.color.setHex(0xf472b6); // Subtle magenta-cyan stadium bounce
      this.rimLight.intensity = 0.72;
      renderer.toneMappingExposure = 1.18;
      this.snowPoints.visible = false;
    } else {
      // Sunny vibrant day
      this.scene.background = new THREE.Color(0x96bce0);
      this.scene.fog = new THREE.FogExp2(0x96bce0, 0.0034);
      this.hemiLight.color.setHex(0xd4ebff);
      this.hemiLight.groundColor.setHex(0x4a5058);
      this.hemiLight.intensity = 0.98;
      this.sunLight.color.setHex(0xfff5e0);
      this.sunLight.intensity = 1.95;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.62;
      renderer.toneMappingExposure = 1.1;
      this.snowPoints.visible = false;
    }
  }

  public update(dt: number, focusX: number, focusY: number, focusZ: number): void {
    if (this.activeWeather !== 'snow' || !this.snowPoints.visible) return;

    this.elapsed += dt;
    const count =
      this.activeQuality === 'low' ? 260 : this.activeQuality === 'medium' ? 520 : MAX_SNOW_FLAKES;

    const minX = focusX - SNOW_VOLUME_RADIUS;
    const maxX = focusX + SNOW_VOLUME_RADIUS;
    const minZ = focusZ - SNOW_VOLUME_RADIUS;
    const maxZ = focusZ + SNOW_VOLUME_RADIUS;
    const span = SNOW_VOLUME_RADIUS * 2;
    const ceiling = Math.max(SNOW_HEIGHT, focusY + 22);

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const phase = this.snowPhases[i];
      let x = this.snowPositions[idx] + Math.sin(this.elapsed * 1.4 + phase) * 1.8 * dt;
      let y = this.snowPositions[idx + 1] - this.snowSpeeds[i] * dt;
      let z = this.snowPositions[idx + 2] + Math.cos(this.elapsed * 1.1 + phase) * 1.4 * dt;

      if (y < 0.25) {
        y = ceiling - Math.random() * 4;
        x = focusX + (Math.random() - 0.5) * span;
        z = focusZ + (Math.random() - 0.5) * span;
      } else {
        if (x < minX) x += span;
        else if (x > maxX) x -= span;
        if (z < minZ) z += span;
        else if (z > maxZ) z -= span;
      }

      this.snowPositions[idx] = x;
      this.snowPositions[idx + 1] = y;
      this.snowPositions[idx + 2] = z;
    }

    const attr = this.snowGeo.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
  }

  public dispose(): void {
    this.scene.remove(this.snowPoints);
    this.snowGeo.dispose();
    this.snowMat.dispose();
    this.snowTex.dispose();
  }
}
