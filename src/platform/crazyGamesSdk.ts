import { GameSettings, PlayerProgress } from '../types/game';
import { loadProgress, loadSettings, safeStorageSet } from '../constants/gameData';

type CrazyGamesEnvironment = 'local' | 'crazygames' | 'disabled';

interface CrazyGamesGameSettings {
  muteAudio?: boolean;
}

interface CrazyGamesSdkV3 {
  init: () => Promise<void>;
  environment?: CrazyGamesEnvironment;
  getEnvironment?: () => Promise<CrazyGamesEnvironment> | CrazyGamesEnvironment;
  game?: {
    sdkGameLoadingStart?: () => void;
    sdkGameLoadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    settings?: CrazyGamesGameSettings;
    addSettingsChangeListener?: (cb: (settings: CrazyGamesGameSettings) => void) => void;
  };
  data?: {
    getItem?: (key: string) => Promise<string | null> | string | null;
    setItem?: (key: string, value: string) => Promise<void> | void;
    removeItem?: (key: string) => Promise<void> | void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSdkV3;
    };
  }
}

const CLOUD_SETTINGS_KEY = 'drift_arena_3d_settings_v2';
const CLOUD_PROGRESS_KEY = 'drift_arena_3d_progress_v2';

class CrazyGamesPlatformBridge {
  private initialized = false;
  private environment: CrazyGamesEnvironment = 'disabled';
  private loadingStarted = false;
  private gameplayActive = false;
  private muteListenerRegistered = false;

  private async waitForGlobalSdk(maxWaitMs = 650): Promise<CrazyGamesSdkV3 | null> {
    if (window.CrazyGames?.SDK) return window.CrazyGames.SDK;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }
    const deadline = performance.now() + maxWaitMs;
    while (performance.now() < deadline) {
      if (window.CrazyGames?.SDK) return window.CrazyGames.SDK;
      await new Promise((r) => window.setTimeout(r, 40));
    }
    return window.CrazyGames?.SDK ?? null;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    const sdk = await this.waitForGlobalSdk();
    if (!sdk || typeof sdk.init !== 'function') {
      this.environment = 'disabled';
      return;
    }

    try {
      await Promise.race([
        Promise.resolve(sdk.init()),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
      ]);

      if (typeof sdk.getEnvironment === 'function') {
        const resolved = await Promise.resolve(sdk.getEnvironment()).catch(
          () => 'local' as const
        );
        this.environment = resolved ?? 'local';
      } else if (
        sdk.environment === 'crazygames' ||
        sdk.environment === 'local' ||
        sdk.environment === 'disabled'
      ) {
        this.environment = sdk.environment;
      } else {
        this.environment = 'local';
      }
    } catch {
      this.environment = 'disabled';
    }
  }

  public getEnvironment(): CrazyGamesEnvironment {
    return this.environment;
  }

  public isCloudDataAvailable(): boolean {
    return (
      this.environment === 'crazygames' &&
      Boolean(window.CrazyGames?.SDK?.data?.getItem && window.CrazyGames?.SDK?.data?.setItem)
    );
  }

  public onPortalMuteChange(callback: (muted: boolean) => void): void {
    if (this.environment === 'disabled' || this.muteListenerRegistered) return;
    this.muteListenerRegistered = true;
    try {
      const gameApi = window.CrazyGames?.SDK?.game;
      if (typeof gameApi?.settings?.muteAudio === 'boolean') {
        callback(gameApi.settings.muteAudio);
      }
      gameApi?.addSettingsChangeListener?.((next) => {
        if (typeof next?.muteAudio === 'boolean') {
          callback(next.muteAudio);
        }
      });
    } catch {
      // Safe no-op outside CrazyGames
    }
  }

  public loadingStart(): void {
    if (this.loadingStarted || this.environment === 'disabled') return;
    try {
      window.CrazyGames?.SDK?.game?.sdkGameLoadingStart?.();
      this.loadingStarted = true;
    } catch {
      // Safe no-op outside CrazyGames
    }
  }

  public loadingStop(): void {
    if (!this.loadingStarted || this.environment === 'disabled') return;
    try {
      window.CrazyGames?.SDK?.game?.sdkGameLoadingStop?.();
    } catch {
      // Safe no-op outside CrazyGames
    } finally {
      this.loadingStarted = false;
    }
  }

  public gameplayStart(): void {
    if (this.gameplayActive || this.environment === 'disabled') return;
    try {
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
      this.gameplayActive = true;
    } catch {
      // Safe no-op
    }
  }

  public gameplayStop(): void {
    if (!this.gameplayActive || this.environment === 'disabled') return;
    try {
      window.CrazyGames?.SDK?.game?.gameplayStop?.();
    } catch {
      // Safe no-op
    } finally {
      this.gameplayActive = false;
    }
  }

  public async hydrateCloudDataIfNewer(): Promise<{
    settings: GameSettings;
    progress: PlayerProgress;
  }> {
    const localSettings = loadSettings();
    const localProgress = loadProgress();
    if (!this.isCloudDataAvailable()) {
      return { settings: localSettings, progress: localProgress };
    }

    try {
      const dataApi = window.CrazyGames?.SDK?.data;
      const [cloudSettingsRaw, cloudProgressRaw] = await Promise.all([
        Promise.resolve(dataApi?.getItem?.(CLOUD_SETTINGS_KEY) ?? null).catch(() => null),
        Promise.resolve(dataApi?.getItem?.(CLOUD_PROGRESS_KEY) ?? null).catch(() => null),
      ]);

      if (typeof cloudSettingsRaw === 'string' && cloudSettingsRaw.trim()) {
        safeStorageSet(CLOUD_SETTINGS_KEY, cloudSettingsRaw);
      }

      if (typeof cloudProgressRaw === 'string' && cloudProgressRaw.trim()) {
        try {
          const parsedCloud = JSON.parse(cloudProgressRaw) as Partial<PlayerProgress>;
          const cloudScore = (parsedCloud.xp ?? 0) + (parsedCloud.goldCoins ?? 0);
          const localScore = localProgress.xp + localProgress.goldCoins;
          if (cloudScore >= localScore) {
            safeStorageSet(CLOUD_PROGRESS_KEY, cloudProgressRaw);
          }
        } catch {
          // Ignore malformed cloud JSON
        }
      }
    } catch {
      // Fallback cleanly to localStorage
    }

    return {
      settings: loadSettings(),
      progress: loadProgress(),
    };
  }

  public syncSettingsToCloud(settings: GameSettings): void {
    if (!this.isCloudDataAvailable()) return;
    try {
      void Promise.resolve(
        window.CrazyGames?.SDK?.data?.setItem?.(CLOUD_SETTINGS_KEY, JSON.stringify(settings))
      ).catch(() => {});
    } catch {
      // Safe fallback
    }
  }

  public syncProgressToCloud(progress: PlayerProgress): void {
    if (!this.isCloudDataAvailable()) return;
    try {
      void Promise.resolve(
        window.CrazyGames?.SDK?.data?.setItem?.(CLOUD_PROGRESS_KEY, JSON.stringify(progress))
      ).catch(() => {});
    } catch {
      // Safe fallback
    }
  }
}

export const crazyGamesSdk = new CrazyGamesPlatformBridge();
