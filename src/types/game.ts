export type ControlMode = 'touch' | 'wasd' | 'arrows';

export type CameraMode = 'chase' | 'close' | 'front' | 'side' | 'cinematic';

export type GameMode =
  | 'free_roam'
  | 'drift_challenge'
  | 'stunt_challenge'
  | 'time_trial'
  | 'obstacle_challenge';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type MapId = 'valhalla_azure' | 'open_stunt' | 'extreme_drift';

export type WeatherMode = 'sunny' | 'snow' | 'night';

export type StuntType =
  | 'front_flip'
  | 'back_flip'
  | 'barrel_roll'
  | 'jump'
  | 'reset';

export type CarModelId =
  | 'apex_gt'
  | 'crimson_288'
  | 'azure_vanquish'
  | 'verdant_v12'
  | 'owl_sp600';

export type KeyActionId =
  | 'accelerate'
  | 'brake'
  | 'steerLeft'
  | 'steerRight'
  | 'handbrake'
  | 'nitro'
  | 'jump'
  | 'frontFlip'
  | 'backFlip'
  | 'barrelRoll'
  | 'resetCar'
  | 'weaponFire'
  | 'weaponAim';

export type KeyBindingsMap = Record<KeyActionId, string>;

export type TouchButtonId =
  | 'left'
  | 'right'
  | 'accel'
  | 'brake'
  | 'boost'
  | 'drift'
  | 'jump'
  | 'front_flip'
  | 'back_flip'
  | 'barrel_roll'
  | 'reset'
  | 'fire';

export interface TouchButtonConfig {
  id: TouchButtonId;
  label: string;
  /** X coordinate as viewport percentage (0-100) */
  x: number;
  /** Y coordinate as viewport percentage (0-100) */
  y: number;
  /** Diameter scale multiplier (0.6 - 1.6) */
  size: number;
  /** Opacity (0.25 - 1.0) */
  opacity: number;
  /** Whether button is shown during gameplay */
  visible: boolean;
}

export type TouchLayoutMap = Record<TouchButtonId, TouchButtonConfig>;

export interface WeaponSpec {
  id: string;
  name: string;
  description: string;
  fireInterval: number; // seconds between shots (level 1)
  projectileSpeed: number; // m/s
  damage: number; // base damage per bolt
  energyCost: number; // 0-100 energy cost per shot
  rechargeRate: number; // energy/sec
  boltColor: number;
  muzzleCount: 2 | 4;
}

export interface CarSpec {
  id: CarModelId;
  name: string;
  tagline: string;
  description: string;
  isFree: boolean;
  unlockLevel: number;
  unlockCoins: number;
  defaultColor: string;
  defaultStripe: string;
  topSpeed: number; // m/s
  acceleration: number; // m/s^2
  driftControl: number; // 0-1
  nitroPower: number; // multiplier
  weapon: WeaponSpec;
  stats: {
    speed: number;
    acceleration: number;
    drift: number;
    firepower: number;
  };
}

export interface GameSettings {
  controlMode: ControlMode;
  cameraMode: CameraMode;
  quality: GraphicsQuality;
  selectedMap: MapId;
  selectedWeather: WeatherMode;
  soundVolume: number;
  musicVolume: number;
  muted: boolean;
  steeringSensitivity: number;
  driftSensitivity: number;
  handlingGrip: number;
  vibration: boolean;
  showCrosshair: boolean;
  selectedCar: CarModelId;
  carColor: string;
  stripeColor: string;
  playerName: string;
  selectedStunt: Exclude<StuntType, 'reset'>;
  keyBindings: KeyBindingsMap;
  touchLayout: TouchLayoutMap;
  touchSpacing: number; // 0.75 - 1.25
}

export interface PlayerProgress {
  goldCoins: number;
  xp: number;
  level: number;
  unlockedCars: CarModelId[];
  weaponLevels: Record<CarModelId, number>;
  bestDrift: number;
  bestTotalScore: number;
  bestTimeTrialSec: number | null;
  bestObstacleScore: number;
  totalTargetsDestroyed: number;
}

export interface GameModeInfo {
  id: GameMode;
  title: string;
  description: string;
  durationSec: number; // 0 = unlimited
  targetLabel: string;
}

export interface RoundRewardSummary {
  baseCoins: number;
  winBonus: number;
  driftCoins: number;
  stuntCoins: number;
  targetCoins: number;
  totalCoinsEarned: number;
  xpEarned: number;
  leveledUp: boolean;
  newLevel: number;
}

export interface HudSnapshot {
  speedKmh: number;
  gear: string;
  rpmRatio: number;
  nitro: number;
  isBoosting: boolean;
  isDrifting: boolean;
  driftScore: number;
  driftMultiplier: number;
  totalScore: number;
  bestDrift: number;
  stuntBanner: string | null;
  stuntBannerKey: number;
  cameraMode: CameraMode;
  gameMode: GameMode;
  timeRemaining: number;
  checkpointsPassed: number;
  checkpointsTotal: number;
  crashes: number;
  isAirborne: boolean;
  modeComplete: boolean;
  modeOutcomeText: string;
  // Weapon & Target HUD fields
  weaponEnergy: number; // 0-100
  weaponName: string;
  isAiming: boolean;
  targetsHitThisRun: number;
  targetsDestroyedThisRun: number;
  activeTargetHpRatio: number | null;
  hitMarkerTimer: number;
  sessionCoinsEarned: number;
  stuntCountThisRun: number;
}

export type PlaySessionKind = 'single' | 'multiplayer';

export type ScreenState =
  | 'menu'
  | 'matchmaking'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'victory';

export type MenuTab = 'main' | 'cars' | 'modes' | 'maps';

export interface LiveInputState {
  throttle: boolean;
  brake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  drift: boolean;
  boost: boolean;
  fire: boolean;
  aim: boolean;
  aimYawOffset: number; // optional mouse offset radians
  pendingStunt: StuntType | null;
}

// ===== ONLINE MULTIPLAYER TYPES =====

export type MpConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'local';

export interface MpParticipantLobby {
  id: string;
  name: string;
  carId: CarModelId;
  carColor: string;
  stripeColor: string;
  isBot: boolean;
  botDifficulty?: 'Aggressive' | 'Tactical' | 'Interceptor';
  ready: boolean;
}

export interface MpLobbyState {
  roomId: string;
  mapId: MapId;
  weatherMode: WeatherMode;
  statusText: string;
  phase: 'searching' | 'starting' | 'active';
  countdownSec: number;
  realPlayerCount: number;
  maxPlayers: number;
  participants: MpParticipantLobby[];
}

export interface MpParticipantSnapshot {
  id: string;
  name: string;
  carId: CarModelId;
  carColor: string;
  stripeColor: string;
  isBot: boolean;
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
  eliminations: number;
  alive: boolean;
  eliminated: boolean;
  respawnTimer: number;
  shieldTimer: number;
  weaponEnergy: number;
  missileAmmo: number;
  missileMaxAmmo: number;
  missileCooldown: number;
  missileReloadProgress: number;
}

export interface MpProjectileSnapshot {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: number;
}

export interface MpMissileSnapshot {
  id: number;
  ownerId: string;
  targetId: string | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface MpWorldSnapshot {
  roomId: string;
  serverTime: number;
  matchElapsedSec: number;
  activeCount: number;
  participants: MpParticipantSnapshot[];
  projectiles: MpProjectileSnapshot[];
  missiles: MpMissileSnapshot[];
}

export interface MpCombatHitEvent {
  targetId: string;
  attackerId: string;
  attackerName: string;
  newHp: number;
  damage: number;
  hitKind?: 'bullet' | 'missile';
  x: number;
  y: number;
  z: number;
}

export interface MpMissileImpactEvent {
  x: number;
  y: number;
  z: number;
  hitVehicle: boolean;
}

export interface MpWeaponFireEvent {
  shooterId: string;
  projectileId: number;
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirY: number;
  dirZ: number;
}

export interface MpKnockoutEvent {
  victimId: string;
  victimName: string;
  attackerId: string | null;
  attackerName: string | null;
  livesRemaining: number;
  permanentlyEliminated: boolean;
  respawnSec: number;
  x: number;
  y: number;
  z: number;
}

export interface MpRespawnEvent {
  participantId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  livesRemaining: number;
}

export interface MpMatchStanding {
  id: string;
  name: string;
  carId: CarModelId;
  carColor: string;
  isBot: boolean;
  eliminations: number;
  damageDealt: number;
  livesRemaining: number;
  eliminated: boolean;
  placement: number;
}

export interface MpMatchResult {
  roomId: string;
  winnerId: string;
  winnerName: string;
  winnerIsBot: boolean;
  winnerCarId: CarModelId;
  winnerCarColor: string;
  winnerStripeColor: string;
  winnerEliminations: number;
  winnerLives: number;
  matchDurationSec: number;
  standings: MpMatchStanding[];
  localCoinsEarned: number;
  localXpEarned: number;
  leveledUp: boolean;
  newLevel: number;
}

export interface NameplateProjection {
  id: string;
  name: string;
  carName: string;
  isBot: boolean;
  hp: number;
  maxHp: number;
  livesRemaining: number;
  shieldActive: boolean;
  screenX: number;
  screenY: number;
  scale: number;
  visible: boolean;
}

export interface FloatingDamageProjection {
  id: number;
  amount: number;
  isMissile: boolean;
  screenX: number;
  screenY: number;
  opacity: number;
  scale: number;
}

