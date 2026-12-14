import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface AndroidAppStatus {
  isNativeAndroid: boolean;
  isStandalone: boolean;
  isInstallable: boolean;
  isAndroidDevice: boolean;
  isIOS: boolean;
  isOnline: boolean;
}

export interface AndroidRuntimeCallbacks {
  onStatusChange: (status: AndroidAppStatus) => void;
  onHardwareBack: () => void;
}

class AndroidAppRuntime {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private isNativeAndroid = false;
  private isStandalone = false;
  private isAndroidDevice = false;
  private isIOS = false;
  private isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private callbacks: AndroidRuntimeCallbacks | null = null;
  private wakeLockSentinel: WakeLockSentinel | null = null;
  private initialized = false;

  public init(callbacks: AndroidRuntimeCallbacks): AndroidAppStatus {
    this.callbacks = callbacks;

    if (!this.initialized && typeof window !== 'undefined') {
      this.initialized = true;

      this.isNativeAndroid =
        Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

      const ua = window.navigator.userAgent.toLowerCase();
      this.isAndroidDevice = /android/.test(ua);
      this.isIOS = /iphone|ipad|ipod/.test(ua);

      this.isStandalone =
        this.isNativeAndroid ||
        window.matchMedia?.('(display-mode: standalone)').matches ||
        window.matchMedia?.('(display-mode: fullscreen)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;

      // Register Service Worker for browser / installed Android PWA (skip inside native Capacitor WebView)
      if (!Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
        try {
          registerSW({
            immediate: true,
            onRegisteredSW() {
              // Offline cache ready
            },
            onRegisterError() {
              // Non-fatal in sandboxed iframes
            },
          });
        } catch {
          // Ignore SW registration issues in restricted environments
        }
      }

      window.addEventListener('beforeinstallprompt', (e: Event) => {
        e.preventDefault();
        this.deferredPrompt = e as BeforeInstallPromptEvent;
        this.emit();
      });

      window.addEventListener('appinstalled', () => {
        this.isStandalone = true;
        this.deferredPrompt = null;
        this.emit();
      });

      window.addEventListener('online', () => {
        this.isOnline = true;
        this.emit();
      });

      window.addEventListener('offline', () => {
        this.isOnline = false;
        this.emit();
      });

      if (Capacitor.isNativePlatform()) {
        void CapApp.addListener('backButton', () => {
          this.callbacks?.onHardwareBack();
        }).catch(() => {});
      }
    }

    return this.getStatus();
  }

  public getStatus(): AndroidAppStatus {
    return {
      isNativeAndroid: this.isNativeAndroid,
      isStandalone: this.isStandalone,
      isInstallable: Boolean(this.deferredPrompt),
      isAndroidDevice: this.isAndroidDevice,
      isIOS: this.isIOS,
      isOnline: this.isOnline,
    };
  }

  public async triggerInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!this.deferredPrompt) {
      return 'unavailable';
    }
    try {
      await this.deferredPrompt.prompt();
      const { outcome } = await this.deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        this.isStandalone = true;
        this.deferredPrompt = null;
        this.emit();
      }
      return outcome;
    } catch {
      return 'unavailable';
    }
  }

  public async setWakeLockActive(active: boolean): Promise<void> {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    try {
      if (active && !this.wakeLockSentinel) {
        this.wakeLockSentinel = await navigator.wakeLock.request('screen');
        this.wakeLockSentinel.addEventListener('release', () => {
          this.wakeLockSentinel = null;
        });
      } else if (!active && this.wakeLockSentinel) {
        await this.wakeLockSentinel.release();
        this.wakeLockSentinel = null;
      }
    } catch {
      // WakeLock may be restricted by battery saver or browser policy
    }
  }

  public async tryLockLandscape(): Promise<void> {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // Orientation lock only succeeds in fullscreen/installed standalone context
    }
  }

  private emit(): void {
    this.callbacks?.onStatusChange(this.getStatus());
  }
}

export const androidApp = new AndroidAppRuntime();
