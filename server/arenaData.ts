import {
  getMapConfig,
  getSurfaceElevationAt,
  hasClearLineOfSight,
  isPointInsideBox,
  pickSafeSpawnPoint,
  sanitizeMapId,
  sanitizeWeatherMode,
} from '../shared/mapConfigs.ts';
import type {
  BoxCollider,
  CircleCollider,
  MapConfig,
  SharedMapId,
  SharedWeatherMode,
  SpawnPoint,
} from '../shared/mapConfigs.ts';

export {
  getMapConfig,
  getSurfaceElevationAt,
  hasClearLineOfSight,
  isPointInsideBox,
  pickSafeSpawnPoint,
  sanitizeMapId,
  sanitizeWeatherMode,
};
export type {
  BoxCollider,
  CircleCollider,
  MapConfig,
  SharedMapId,
  SharedWeatherMode,
  SpawnPoint,
};

export interface ServerCarWeaponSpec {
  fireInterval: number;
  projectileSpeed: number;
  energyCost: number;
  rechargeRate: number;
  boltColor: number;
  muzzleCount: 2 | 4;
}

export interface ServerCarSpec {
  id: 'apex_gt' | 'crimson_288' | 'azure_vanquish' | 'verdant_v12' | 'owl_sp600';
  name: string;
  topSpeed: number;
  acceleration: number;
  driftControl: number;
  nitroPower: number;
  weapon: ServerCarWeaponSpec;
}

export const SERVER_CAR_SPECS: Record<ServerCarSpec['id'], ServerCarSpec> = {
  apex_gt: {
    id: 'apex_gt',
    name: 'APEX GT-R',
    topSpeed: 56,
    acceleration: 28,
    driftControl: 0.92,
    nitroPower: 1.48,
    weapon: {
      fireInterval: 0.13,
      projectileSpeed: 125,
      energyCost: 4.5,
      rechargeRate: 18,
      boltColor: 0xfacc15,
      muzzleCount: 2,
    },
  },
  crimson_288: {
    id: 'crimson_288',
    name: 'ROSSO 288 GT',
    topSpeed: 60,
    acceleration: 30,
    driftControl: 0.9,
    nitroPower: 1.52,
    weapon: {
      fireInterval: 0.19,
      projectileSpeed: 132,
      energyCost: 7,
      rechargeRate: 17,
      boltColor: 0xff6b35,
      muzzleCount: 2,
    },
  },
  azure_vanquish: {
    id: 'azure_vanquish',
    name: 'VALHALLA AZURE',
    topSpeed: 63,
    acceleration: 32,
    driftControl: 0.94,
    nitroPower: 1.56,
    weapon: {
      fireInterval: 0.11,
      projectileSpeed: 144,
      energyCost: 4.8,
      rechargeRate: 21,
      boltColor: 0x38bdf8,
      muzzleCount: 2,
    },
  },
  verdant_v12: {
    id: 'verdant_v12',
    name: 'VANTAGE LIME GT',
    topSpeed: 66,
    acceleration: 34,
    driftControl: 0.93,
    nitroPower: 1.6,
    weapon: {
      fireInterval: 0.16,
      projectileSpeed: 160,
      energyCost: 6.5,
      rechargeRate: 19,
      boltColor: 0x4ade80,
      muzzleCount: 2,
    },
  },
  owl_sp600: {
    id: 'owl_sp600',
    name: 'HYPERION SP-600',
    topSpeed: 70,
    acceleration: 37,
    driftControl: 0.95,
    nitroPower: 1.68,
    weapon: {
      fireInterval: 0.14,
      projectileSpeed: 165,
      energyCost: 7.5,
      rechargeRate: 23,
      boltColor: 0xf97316,
      muzzleCount: 4,
    },
  },
};

export const DEFAULT_VALHALLA_MAP = getMapConfig('valhalla_azure');
export const ARENA_HALF_EXTENT = DEFAULT_VALHALLA_MAP.halfExtent;
export const ARENA_SPAWN_POINTS = DEFAULT_VALHALLA_MAP.spawnPoints;
export const SERVER_COLLIDERS = DEFAULT_VALHALLA_MAP.colliders;
