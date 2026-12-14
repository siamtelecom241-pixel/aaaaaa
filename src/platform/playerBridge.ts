import {
  CarModelId,
  GameMode,
  HudSnapshot,
  MapId,
  MpConnectionStatus,
  MpMatchResult,
  PlayerProgress,
  PlaySessionKind,
  RoundRewardSummary,
  ScreenState,
  WeatherMode,
} from '../types/game';

export interface DriftArenaStartOptions {
  mode?: GameMode;
  sessionKind?: PlaySessionKind;
  mapId?: MapId;
  weather?: WeatherMode;
}

export interface DriftArenaPlayerState {
  ready: boolean;
  screen: ScreenState;
  sessionKind: PlaySessionKind;
  gameMode: GameMode;
  mapId: MapId;
  weather: WeatherMode;
  selectedCar: CarModelId;
  paused: boolean;
  muted: boolean;
  volume: number;
  soundVolume: number;
  musicVolume: number;
  score: number;
  bestDrift: number;
  progress: PlayerProgress;
  hud: HudSnapshot;
  mpConnectionStatus: MpConnectionStatus;
  pageHidden: boolean;
}

export interface DriftArenaPlayerEventMap {
  ready: DriftArenaPlayerState;
  gameplayStart: {
    sessionKind: PlaySessionKind;
    gameMode: GameMode;
    mapId: MapId;
    weather: WeatherMode;
  };
  gameplayStop: {
    reason: 'pause' | 'menu' | 'gameover' | 'victory' | 'hidden' | 'unload' | 'settings';
    screen: ScreenState;
  };
  pause: {
    screen: ScreenState;
    sessionKind: PlaySessionKind;
  };
  resume: {
    screen: ScreenState;
    sessionKind: PlaySessionKind;
  };
  restart: {
    sessionKind: PlaySessionKind;
    gameMode: GameMode;
  };
  scoreUpdate: {
    sessionKind: PlaySessionKind;
    gameMode: GameMode;
    score: number;
    driftScore: number;
    bestDrift: number;
    checkpointsPassed: number;
    checkpointsTotal: number;
    targetsDestroyed: number;
    sessionCoinsEarned: number;
  };
  progressUpdate: PlayerProgress;
  stateChange: DriftArenaPlayerState;
  gameOver: {
    hud: HudSnapshot;
    roundReward: RoundRewardSummary | null;
    progress: PlayerProgress;
  };
  victory: {
    result: MpMatchResult;
    progress: PlayerProgress;
  };
  error: {
    message: string;
    context?: string;
  };
}

export type DriftArenaPlayerEventName = keyof DriftArenaPlayerEventMap;
export type DriftArenaPlayerListener<K extends DriftArenaPlayerEventName> = (
  payload: DriftArenaPlayerEventMap[K]
) => void;

export interface DriftArenaPlayerControllers {
  startGame: (modeOrOpts?: GameMode | DriftArenaStartOptions) => boolean;
  pauseGame: () => boolean;
  resumeGame: () => boolean;
  restartGame: (mode?: GameMode) => boolean;
  returnToMenu: () => boolean;
  setMuted: (muted: boolean) => void;
  setVolume: (volume: number, musicVolume?: number) => void;
  getState: () => DriftArenaPlayerState;
}

export interface DriftArenaPlayerAPI {
  startGame: (modeOrOpts?: GameMode | DriftArenaStartOptions) => boolean;
  pauseGame: () => boolean;
  resumeGame: () => boolean;
  restartGame: (mode?: GameMode) => boolean;
  returnToMenu: () => boolean;
  setMuted: (muted: boolean) => void;
  getMuted: () => boolean;
  setVolume: (volume: number, musicVolume?: number) => void;
  getVolume: () => number;
  getState: () => DriftArenaPlayerState | null;
  isReady: () => boolean;
  on: <K extends DriftArenaPlayerEventName>(
    event: K,
    listener: DriftArenaPlayerListener<K>
  ) => () => void;
  off: <K extends DriftArenaPlayerEventName>(
    event: K,
    listener: DriftArenaPlayerListener<K>
  ) => void;
  once: <K extends DriftArenaPlayerEventName>(
    event: K,
    listener: DriftArenaPlayerListener<K>
  ) => () => void;
}

declare global {
  interface Window {
    DriftArenaPlayer?: DriftArenaPlayerAPI;
  }
}

class PlayerBridgeImpl implements DriftArenaPlayerAPI {
  private controllers: DriftArenaPlayerControllers | null = null;
  private listeners = new Map<
    DriftArenaPlayerEventName,
    Set<(payload: unknown) => void>
  >();
  private readyFlag = false;

  public bind(controllers: DriftArenaPlayerControllers): void {
    this.controllers = controllers;
  }

  public markReady(): void {
    this.readyFlag = true;
    const state = this.getState();
    if (state) {
      this.emit('ready', state);
      this.emit('stateChange', state);
    }
  }

  public isReady(): boolean {
    return this.readyFlag && this.controllers !== null;
  }

  public startGame = (modeOrOpts?: GameMode | DriftArenaStartOptions): boolean => {
    if (!this.controllers) return false;
    return this.controllers.startGame(modeOrOpts);
  };

  public pauseGame = (): boolean => {
    if (!this.controllers) return false;
    return this.controllers.pauseGame();
  };

  public resumeGame = (): boolean => {
    if (!this.controllers) return false;
    return this.controllers.resumeGame();
  };

  public restartGame = (mode?: GameMode): boolean => {
    if (!this.controllers) return false;
    return this.controllers.restartGame(mode);
  };

  public returnToMenu = (): boolean => {
    if (!this.controllers) return false;
    return this.controllers.returnToMenu();
  };

  public setMuted = (muted: boolean): void => {
    this.controllers?.setMuted(Boolean(muted));
  };

  public getMuted = (): boolean => {
    return this.getState()?.muted ?? false;
  };

  public setVolume = (volume: number, musicVolume?: number): void => {
    this.controllers?.setVolume(volume, musicVolume);
  };

  public getVolume = (): number => {
    return this.getState()?.volume ?? 0.75;
  };

  public getState = (): DriftArenaPlayerState | null => {
    if (!this.controllers) return null;
    return this.controllers.getState();
  };

  public on = <K extends DriftArenaPlayerEventName>(
    event: K,
    listener: DriftArenaPlayerListener<K>
  ): (() => void) => {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const wrapped = listener as (payload: unknown) => void;
    set.add(wrapped);
    return () => this.off(event, listener);
  };

  public off = <K extends DriftArenaPlayerEventName>(
    event: K,
    listener: DriftArenaPlayerListener<K>
  ): void => {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(listener as (payload: unknown) => void);
  };

  public once = <K extends DriftArenaPlayerEventName>(
    event: K,
    listener: DriftArenaPlayerListener<K>
  ): (() => void) => {
    const unsub = this.on(event, (payload) => {
      unsub();
      listener(payload);
    });
    return unsub;
  };

  public emit<K extends DriftArenaPlayerEventName>(
    event: K,
    payload: DriftArenaPlayerEventMap[K]
  ): void {
    const set = this.listeners.get(event);
    if (set) {
      for (const fn of Array.from(set)) {
        try {
          fn(payload);
        } catch {
          // Isolate host listener exceptions from game loop
        }
      }
    }

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      try {
        window.dispatchEvent(
          new CustomEvent(`driftarena:${event}`, { detail: payload })
        );
      } catch {
        // Ignore CustomEvent dispatch errors in restricted environments
      }
    }
  }
}

export const playerBridge = new PlayerBridgeImpl();

if (typeof window !== 'undefined') {
  window.DriftArenaPlayer = playerBridge;
}
