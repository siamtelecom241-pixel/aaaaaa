import {
  CameraMode,
  CarModelId,
  CarSpec,
  GameModeInfo,
  GameSettings,
  KeyActionId,
  KeyBindingsMap,
  MapId,
  PlayerProgress,
  TouchButtonId,
  TouchLayoutMap,
  WeatherMode,
} from '../types/game';
import { sanitizeMapId, sanitizeWeatherMode } from '../../shared/mapConfigs';
import valhallaPreviewUrl from '../assets/images/preview_valhalla_azure_1797169113968.jpg';
import openStuntPreviewUrl from '../assets/images/preview_open_stunt_1797169114141.jpg';
import extremeDriftPreviewUrl from '../assets/images/preview_extreme_drift_1797169117105.jpg';

export interface MapCatalogItem {
  id: MapId;
  name: string;
  subtitle: string;
  description: string;
  sizeLabel: string;
  highlights: string[];
  previewImage: string;
  accentHex: string;
}

export interface WeatherCatalogItem {
  id: WeatherMode;
  name: string;
  subtitle: string;
  description: string;
  accentHex: string;
  badgeBg: string;
}

export const MAP_CATALOG: MapCatalogItem[] = [
  {
    id: 'valhalla_azure',
    name: 'Valhalla Azure',
    subtitle: 'Classic Motorsport Arena',
    description:
      'Upgraded high-contrast asphalt proving ground with signature red-white tire chicanes, yellow-pennant light islands, cones, and hazard stunt ramps.',
    sizeLabel: '230m × 230m',
    highlights: ['Tire Chicanes', '4 Hazard Ramps', 'Classic Flow'],
    previewImage: valhallaPreviewUrl,
    accentHex: '#eab308',
  },
  {
    id: 'open_stunt',
    name: 'Open Stunt & Jump Arena',
    subtitle: 'Ultra-Wide Freeform Stunt Park',
    description:
      'Massive open asphalt runway with crisp concentric drift rings, minimal obstacles, and 6 huge colorful launch ramps built for massive air & flips.',
    sizeLabel: '310m × 310m',
    highlights: ['Huge Launch Ramps', 'Wide Open Sightlines', 'Flip Paradise'],
    previewImage: openStuntPreviewUrl,
    accentHex: '#06b6d4',
  },
  {
    id: 'extreme_drift',
    name: 'Extreme Colorful Drift & Stunt World',
    subtitle: 'Multi-Deck Pro Drift Complex',
    description:
      'Vibrant motorsport complex featuring 2 elevated stunt platforms with flush approach ramps, sweeping red/white & cyan apex kerbs, sky-arches, and grandstands.',
    sizeLabel: '290m × 290m',
    highlights: ['2 Elevated Decks', '10 Mega Ramps', 'Neon Arches'],
    previewImage: extremeDriftPreviewUrl,
    accentHex: '#ec4899',
  },
];

export const WEATHER_CATALOG: WeatherCatalogItem[] = [
  {
    id: 'sunny',
    name: 'Sunny Day',
    subtitle: 'Clear Vibrant Sky',
    description: 'Crisp azure daylight, warm sunlight shadows, and vibrant asphalt contrast.',
    accentHex: '#f59e0b',
    badgeBg: 'from-amber-400/20 to-sky-400/20',
  },
  {
    id: 'snow',
    name: 'Snow Weather',
    subtitle: 'Alpine Winter Frost',
    description: 'Gentle falling snow, frosted alpine peaks & berms, and clear high-contrast asphalt.',
    accentHex: '#38bdf8',
    badgeBg: 'from-sky-300/20 to-cyan-200/20',
  },
  {
    id: 'night',
    name: 'Colorful Night',
    subtitle: 'Starry Neon Circuit',
    description: 'Bright floodlights, glowing neon trim strips, wet-look asphalt, and active car headlights.',
    accentHex: '#ec4899',
    badgeBg: 'from-fuchsia-500/20 to-indigo-500/20',
  },
];

export const CAR_SPECS: CarSpec[] = [
  {
    id: 'apex_gt',
    name: 'APEX GT-R',
    tagline: 'Free Drift Supercar',
    description:
      'Original arena champion. Nimble mid-engine balance with twin hood-mounted Turbo Pulse Emitters.',
    isFree: true,
    unlockLevel: 1,
    unlockCoins: 0,
    defaultColor: '#f5b800',
    defaultStripe: 'none',
    topSpeed: 56,
    acceleration: 28,
    driftControl: 0.92,
    nitroPower: 1.48,
    weapon: {
      id: 'vulcan_twin',
      name: 'Twin Turbo Pulse',
      description: 'Rapid-fire dual energy pulse emitters with high recharge efficiency.',
      fireInterval: 0.13,
      projectileSpeed: 125,
      damage: 24,
      energyCost: 4.5,
      rechargeRate: 18,
      boltColor: 0xfacc15,
      muzzleCount: 2,
    },
    stats: { speed: 84, acceleration: 86, drift: 94, firepower: 80 },
  },
  {
    id: 'crimson_288',
    name: 'ROSSO 288 GT',
    tagline: 'Red Classic Racing Icon',
    description:
      'Inspired by classic red homologation rally coupes: vented hood, wide rear haunches, NACA intakes, and twin Corsa Pulse Projectors.',
    isFree: false,
    unlockLevel: 2,
    unlockCoins: 1000,
    defaultColor: '#dc2626',
    defaultStripe: '#f8fafc',
    topSpeed: 60,
    acceleration: 30,
    driftControl: 0.90,
    nitroPower: 1.52,
    weapon: {
      id: 'rally_autocannon',
      name: 'Twin Corsa Pulse',
      description: 'High-output energy orbs built to rapidly charge arena beacons.',
      fireInterval: 0.19,
      projectileSpeed: 132,
      damage: 38,
      energyCost: 7,
      rechargeRate: 17,
      boltColor: 0x38bdf8,
      muzzleCount: 2,
    },
    stats: { speed: 89, acceleration: 88, drift: 91, firepower: 86 },
  },
  {
    id: 'azure_vanquish',
    name: 'VALHALLA AZURE',
    tagline: 'Blue Luxury Supercar',
    description:
      'Sculpted metallic blue grand-touring supercar with sweeping front fenders, wide aero grille, and twin Ion Pulse emitters.',
    isFree: false,
    unlockLevel: 3,
    unlockCoins: 2000,
    defaultColor: '#0284c7',
    defaultStripe: 'none',
    topSpeed: 63,
    acceleration: 32,
    driftControl: 0.94,
    nitroPower: 1.56,
    weapon: {
      id: 'cryo_plasma',
      name: 'Azure Ion Pulse',
      description: 'High-velocity ion pulse emitters with rapid thermal recovery.',
      fireInterval: 0.11,
      projectileSpeed: 144,
      damage: 28,
      energyCost: 4.8,
      rechargeRate: 21,
      boltColor: 0x38bdf8,
      muzzleCount: 2,
    },
    stats: { speed: 93, acceleration: 92, drift: 95, firepower: 90 },
  },
  {
    id: 'verdant_v12',
    name: 'VANTAGE LIME GT',
    tagline: 'Premium Sports Coupe',
    description:
      'Long-hood metallic lime V12 GT coupe with wide slatted grille, sculpted aero side channels, and dual Laser Tag repeaters.',
    isFree: false,
    unlockLevel: 5,
    unlockCoins: 3500,
    defaultColor: '#65a30d',
    defaultStripe: '#141416',
    topSpeed: 66,
    acceleration: 34,
    driftControl: 0.93,
    nitroPower: 1.60,
    weapon: {
      id: 'emerald_rail',
      name: 'Viper Ion Repeaters',
      description: 'Hyper-velocity light beams with precision beacon lock.',
      fireInterval: 0.16,
      projectileSpeed: 160,
      damage: 45,
      energyCost: 6.5,
      rechargeRate: 19,
      boltColor: 0x4ade80,
      muzzleCount: 2,
    },
    stats: { speed: 96, acceleration: 94, drift: 92, firepower: 94 },
  },
  {
    id: 'owl_sp600',
    name: 'HYPERION SP-600',
    tagline: 'Extreme Prototype Hypercar',
    description:
      'Futuristic white & navy endurance hypercar with arched aero fenders, covered disc wheels, and quad Hyper-Pulse array.',
    isFree: false,
    unlockLevel: 7,
    unlockCoins: 5000,
    defaultColor: '#f1f5f9',
    defaultStripe: '#1e3a8a',
    topSpeed: 70,
    acceleration: 37,
    driftControl: 0.95,
    nitroPower: 1.68,
    weapon: {
      id: 'hyperion_quad',
      name: 'Quad Hyper-Pulse Array',
      description: 'Four synchronized pulse projectors delivering rapid salvo bursts.',
      fireInterval: 0.14,
      projectileSpeed: 165,
      damage: 32,
      energyCost: 7.5,
      rechargeRate: 23,
      boltColor: 0x22d3ee,
      muzzleCount: 4,
    },
    stats: { speed: 100, acceleration: 99, drift: 96, firepower: 100 },
  },
];

export const PAINT_COLORS = [
  { name: 'Racing Yellow', hex: '#f5b800' },
  { name: 'Metallic Red', hex: '#dc2626' },
  { name: 'Electric Blue', hex: '#0284c7' },
  { name: 'Lime Emerald', hex: '#65a30d' },
  { name: 'Glossy Black', hex: '#141519' },
  { name: 'Pearl White', hex: '#f1f5f9' },
  { name: 'Neon Green', hex: '#22c55e' },
  { name: 'Sunset Orange', hex: '#f97316' },
];

export const STRIPE_COLORS = [
  { name: 'No Stripes', hex: 'none' },
  { name: 'Carbon Black', hex: '#141416' },
  { name: 'Racing White', hex: '#f8fafc' },
  { name: 'Endurance Navy', hex: '#1e3a8a' },
  { name: 'Amber Gold', hex: '#f59e0b' },
  { name: 'Crimson', hex: '#ef4444' },
];

export const GAME_MODES: GameModeInfo[] = [
  {
    id: 'free_roam',
    title: 'FREE ROAM',
    description:
      'Open drift & pulse-tag arena. Practice long slides, aerial flips, and charge floating energy beacons to earn Gold Coins & XP.',
    durationSec: 0,
    targetLabel: 'Unlimited Session',
  },
  {
    id: 'drift_challenge',
    title: 'DRIFT CHALLENGE',
    description:
      'Rack up 15,000+ drift points in 90 seconds without crashing into tire barriers to earn challenge win bonus coins.',
    durationSec: 90,
    targetLabel: 'Target: 15,000 PTS',
  },
  {
    id: 'stunt_challenge',
    title: 'STUNT CHALLENGE',
    description:
      'Chain Front Flips, Back Flips, Barrel Rolls, and Ramp Launches within 90 seconds for huge stunt coin bonuses.',
    durationSec: 90,
    targetLabel: 'Target: 8,000 PTS',
  },
  {
    id: 'time_trial',
    title: 'TIME TRIAL',
    description:
      'Blitz through all 10 glowing arena checkpoints before the 90s clock expires for maximum speed coin rewards.',
    durationSec: 90,
    targetLabel: '10 Checkpoints',
  },
  {
    id: 'obstacle_challenge',
    title: 'OBSTACLE CHALLENGE',
    description:
      'Thread through 10 tight tire-barrier & cone chicanes cleanly. Charge blocking energy pylons and avoid barrier hits!',
    durationSec: 105,
    targetLabel: 'Clean Slalom Run',
  },
];

export const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'CHASE CAM',
  close: 'CLOSE REAR',
  front: 'FRONT BUMPER',
  side: 'SIDE ACTION',
  cinematic: 'CINEMATIC DRIFT',
};

export const CAMERA_ORDER: CameraMode[] = [
  'chase',
  'close',
  'front',
  'side',
  'cinematic',
];

export const KEY_ACTION_LABELS: Record<KeyActionId, string> = {
  accelerate: 'Accelerate',
  brake: 'Brake / Reverse',
  steerLeft: 'Steer Left',
  steerRight: 'Steer Right',
  handbrake: 'Handbrake / Drift',
  nitro: 'Nitro Boost',
  jump: 'Jump',
  frontFlip: 'Front Flip',
  backFlip: 'Back Flip',
  barrelRoll: 'Barrel Roll',
  resetCar: 'Reset Car',
  weaponFire: 'Pulse Tag',
  weaponAim: 'Scanner Lock',
};

export const KEY_ACTION_ORDER: KeyActionId[] = [
  'accelerate',
  'brake',
  'steerLeft',
  'steerRight',
  'handbrake',
  'nitro',
  'weaponFire',
  'weaponAim',
  'jump',
  'frontFlip',
  'backFlip',
  'barrelRoll',
  'resetCar',
];

export const WASD_KEY_PRESET: KeyBindingsMap = {
  accelerate: 'KeyW',
  brake: 'KeyS',
  steerLeft: 'KeyA',
  steerRight: 'KeyD',
  handbrake: 'Space',
  nitro: 'ShiftLeft',
  jump: 'KeyQ',
  frontFlip: 'KeyE',
  backFlip: 'KeyZ',
  barrelRoll: 'KeyX',
  resetCar: 'KeyR',
  weaponFire: 'KeyF',
  weaponAim: 'KeyV',
};

export const ARROWS_KEY_PRESET: KeyBindingsMap = {
  accelerate: 'ArrowUp',
  brake: 'ArrowDown',
  steerLeft: 'ArrowLeft',
  steerRight: 'ArrowRight',
  handbrake: 'Space',
  nitro: 'ShiftLeft',
  jump: 'KeyQ',
  frontFlip: 'KeyE',
  backFlip: 'KeyZ',
  barrelRoll: 'KeyX',
  resetCar: 'KeyR',
  weaponFire: 'KeyF',
  weaponAim: 'KeyV',
};

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'SPACE';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  if (code === 'ArrowUp') return 'UP';
  if (code === 'ArrowDown') return 'DOWN';
  if (code === 'ArrowLeft') return 'LEFT';
  if (code === 'ArrowRight') return 'RIGHT';
  return code.toUpperCase();
}

export const TOUCH_BUTTON_ORDER: TouchButtonId[] = [
  'left',
  'right',
  'accel',
  'brake',
  'boost',
  'drift',
  'fire',
  'jump',
  'front_flip',
  'back_flip',
  'barrel_roll',
  'reset',
];

export const DEFAULT_TOUCH_LAYOUT: TouchLayoutMap = {
  left: { id: 'left', label: 'LEFT', x: 9, y: 81, size: 1.05, opacity: 0.88, visible: true },
  right: { id: 'right', label: 'RIGHT', x: 21, y: 81, size: 1.05, opacity: 0.88, visible: true },
  brake: { id: 'brake', label: 'BRAKE', x: 75, y: 84, size: 0.95, opacity: 0.88, visible: true },
  accel: { id: 'accel', label: 'GAS', x: 89, y: 80, size: 1.15, opacity: 0.92, visible: true },
  drift: { id: 'drift', label: 'DRIFT', x: 75, y: 66, size: 0.90, opacity: 0.88, visible: true },
  boost: { id: 'boost', label: 'NITRO', x: 89, y: 60, size: 0.95, opacity: 0.92, visible: true },
  fire: { id: 'fire', label: 'PULSE', x: 88, y: 41, size: 0.96, opacity: 0.92, visible: true },
  jump: { id: 'jump', label: 'JUMP', x: 10, y: 63, size: 0.82, opacity: 0.86, visible: true },
  front_flip: { id: 'front_flip', label: 'F-FLIP', x: 21, y: 63, size: 0.82, opacity: 0.86, visible: true },
  back_flip: { id: 'back_flip', label: 'B-FLIP', x: 10, y: 47, size: 0.78, opacity: 0.82, visible: true },
  barrel_roll: { id: 'barrel_roll', label: 'ROLL', x: 21, y: 47, size: 0.78, opacity: 0.82, visible: true },
  reset: { id: 'reset', label: 'RESET', x: 15.5, y: 33, size: 0.72, opacity: 0.80, visible: true },
};

function detectDefaultControlMode(): 'touch' | 'wasd' {
  if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    const isAndroid = /android/i.test(navigator.userAgent);
    if ((coarse && (navigator.maxTouchPoints ?? 0) > 0) || isAndroid) {
      return 'touch';
    }
  }
  return 'wasd';
}

export const MP_CONSTANTS = {
  MAX_PLAYERS: 4,
  MAX_HP: 200,
  DAMAGE_PER_HIT: 10,
  MAX_LIVES: 4,
  MATCHMAKING_SECONDS: 10,
  RESPAWN_DELAY_SECONDS: 3,
  RESPAWN_SHIELD_SECONDS: 2.5,
  AUTO_FIRE_RANGE: 68,
  AUTO_FIRE_COOLDOWN: 0.22,
  AUTO_FIRE_AIM_DOT: 0.90,
  MISSILE_MAX_AMMO: 3,
  MISSILE_COOLDOWN_SECONDS: 4.5,
  MISSILE_RELOAD_SECONDS: 7.5,
  MISSILE_DAMAGE: 40,
  MISSILE_SPEED: 74,
  MISSILE_LOCK_RANGE: 95,
} as const;

export function sanitizePlayerName(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9 _.-]/g, '').trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned.toUpperCase() : 'PLAYER 01';
}

const defaultMode = detectDefaultControlMode();

export const DEFAULT_SETTINGS: GameSettings = {
  controlMode: defaultMode,
  cameraMode: 'chase',
  quality: 'high',
  selectedMap: 'valhalla_azure',
  selectedWeather: 'sunny',
  soundVolume: 0.75,
  musicVolume: 0.35,
  muted: false,
  steeringSensitivity: 1.0,
  driftSensitivity: 1.0,
  handlingGrip: 1.0,
  vibration: true,
  showCrosshair: true,
  selectedCar: 'apex_gt',
  carColor: '#f5b800',
  stripeColor: 'none',
  playerName: 'PLAYER 01',
  selectedStunt: 'front_flip',
  keyBindings: structuredClone(WASD_KEY_PRESET),
  touchLayout: structuredClone(DEFAULT_TOUCH_LAYOUT),
  touchSpacing: 1.0,
};

export const DEFAULT_PROGRESS: PlayerProgress = {
  goldCoins: 0,
  xp: 0,
  level: 1,
  unlockedCars: ['apex_gt'],
  weaponLevels: {
    apex_gt: 1,
    crimson_288: 1,
    azure_vanquish: 1,
    verdant_v12: 1,
    owl_sp600: 1,
  },
  bestDrift: 0,
  bestTotalScore: 0,
  bestTimeTrialSec: null,
  bestObstacleScore: 0,
  totalTargetsDestroyed: 0,
};

/**
 * XP threshold required to reach level `lvl` (Level 1 = 0 XP, Level 2 = 350, Level 3 = 850, ...)
 */
export function xpForLevel(lvl: number): number {
  if (lvl <= 1) return 0;
  let total = 0;
  for (let i = 2; i <= lvl; i++) {
    total += 250 + (i - 2) * 180;
  }
  return total;
}

export function computeLevelFromXp(xp: number): number {
  let lvl = 1;
  while (lvl < 50 && xp >= xpForLevel(lvl + 1)) {
    lvl++;
  }
  return lvl;
}

export function getWeaponUpgradeCost(currentWeaponLevel: number): number {
  return currentWeaponLevel * 450;
}

const SETTINGS_STORAGE_KEY = 'drift_arena_3d_settings_v2';
const PROGRESS_STORAGE_KEY = 'drift_arena_3d_progress_v2';
const memoryStorage = new Map<string, string>();

export function safeStorageGet(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const value = window.localStorage.getItem(key);
      if (value !== null) return value;
    }
  } catch {
    // Ignore restricted/sandboxed localStorage errors and read from memory fallback
  }
  return memoryStorage.get(key) ?? null;
}

export function safeStorageSet(key: string, value: string): void {
  memoryStorage.set(key, value);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or sandbox security errors; memoryStorage retains session state
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = safeStorageGet(SETTINGS_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const mergedTouch = structuredClone(DEFAULT_TOUCH_LAYOUT);
    if (parsed.touchLayout) {
      for (const id of TOUCH_BUTTON_ORDER) {
        if (parsed.touchLayout[id]) {
          mergedTouch[id] = { ...mergedTouch[id], ...parsed.touchLayout[id] };
        }
      }
    }
    const mergedKeys = {
      ...structuredClone(WASD_KEY_PRESET),
      ...(parsed.keyBindings ?? {}),
    };
    // Validate selectedCar against valid IDs
    const validCarIds = CAR_SPECS.map((c) => c.id);
    const selectedCar: CarModelId =
      parsed.selectedCar && validCarIds.includes(parsed.selectedCar)
        ? parsed.selectedCar
        : 'apex_gt';

    const selectedMap = sanitizeMapId(parsed.selectedMap);
    const selectedWeather = sanitizeWeatherMode(parsed.selectedWeather);

    return {
      ...structuredClone(DEFAULT_SETTINGS),
      ...parsed,
      selectedMap,
      selectedWeather,
      selectedCar,
      keyBindings: mergedKeys,
      touchLayout: mergedTouch,
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    safeStorageSet(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore serialization/storage errors
  }
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = safeStorageGet(PROGRESS_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const unlocked = Array.isArray(parsed.unlockedCars)
      ? Array.from(new Set<CarModelId>(['apex_gt', ...parsed.unlockedCars]))
      : (['apex_gt'] as CarModelId[]);
    const xp = Math.max(0, parsed.xp ?? 0);
    return {
      ...structuredClone(DEFAULT_PROGRESS),
      ...parsed,
      xp,
      level: computeLevelFromXp(xp),
      unlockedCars: unlocked,
      weaponLevels: {
        ...DEFAULT_PROGRESS.weaponLevels,
        ...(parsed.weaponLevels ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    safeStorageSet(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore serialization/storage errors
  }
}
