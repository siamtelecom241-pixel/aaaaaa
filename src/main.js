import {
  CAMERA_ORDER,
  CAR_SPECS,
  DEFAULT_SETTINGS,
  MAP_CATALOG,
  WEATHER_CATALOG,
  computeLevelFromXp,
  getWeaponUpgradeCost,
  loadProgress,
  loadSettings,
  sanitizePlayerName,
  saveProgress,
  saveSettings,
} from './constants/gameData';
import { DriftGameEngine } from './game/DriftGameEngine';
import { MultiplayerClient } from './network/MultiplayerClient';
import { androidApp } from './platform/androidApp';
import { crazyGamesSdk } from './platform/crazyGamesSdk';
import { playerBridge } from './platform/playerBridge';
import { createControllerCustomizerController } from './ui/controllerCustomizer.js';
import { createGameHudController } from './ui/gameHud.js';
import { createMainMenuController } from './ui/mainMenu.js';
import { renderMatchmakingModal } from './ui/matchmakingModal.js';
import { createMobileControlsController } from './ui/mobileControls.js';
import {
  createMultiplayerHudController,
  updateWorldOverlays,
} from './ui/multiplayerHud.js';
import {
  renderGameOverModal,
  renderInstallGuideModal,
  renderPauseModal,
} from './ui/overlays.js';
import { createSettingsModalController } from './ui/settingsModal.js';
import { toggleHidden } from './ui/utils.js';
import { renderVictoryModal } from './ui/victoryModal.js';

const INITIAL_HUD = {
  speedKmh: 0,
  gear: 'N',
  rpmRatio: 0.15,
  nitro: 100,
  isBoosting: false,
  isDrifting: false,
  driftScore: 0,
  driftMultiplier: 1,
  totalScore: 0,
  bestDrift: 0,
  stuntBanner: null,
  stuntBannerKey: 0,
  cameraMode: DEFAULT_SETTINGS.cameraMode,
  gameMode: 'free_roam',
  timeRemaining: 0,
  checkpointsPassed: 0,
  checkpointsTotal: 0,
  crashes: 0,
  isAirborne: false,
  modeComplete: false,
  modeOutcomeText: '',
  weaponEnergy: 100,
  weaponName: CAR_SPECS[0].weapon.name,
  isAiming: false,
  targetsHitThisRun: 0,
  targetsDestroyedThisRun: 0,
  activeTargetHpRatio: null,
  hitMarkerTimer: 0,
  sessionCoinsEarned: 0,
  stuntCountThisRun: 0,
};

async function bootstrap() {
  const viewportEl = document.getElementById('viewport');
  const loadingOverlayEl = document.getElementById('loading-overlay');
  const loadingBarFillEl = document.getElementById('loading-bar-fill');
  const loadingStageEl = document.getElementById('loading-stage');
  const loadingPctEl = document.getElementById('loading-pct');
  const fallbackEl = document.getElementById('webgl-fallback');
  const fallbackMsgEl = document.getElementById('webgl-fallback-msg');
  const retryBtn = document.getElementById('webgl-retry-btn');
  const menuLayerEl = document.getElementById('menu-layer');
  const worldOverlaysEl = document.getElementById('mp-world-overlays');
  const hudLayerEl = document.getElementById('hud-layer');
  const touchLayerEl = document.getElementById('touch-layer');
  const modalLayerEl = document.getElementById('modal-layer');
  const customizerLayerEl = document.getElementById('customizer-layer');

  function setLoadingProgress(pct, label) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    if (loadingBarFillEl) loadingBarFillEl.style.width = `${clamped}%`;
    if (loadingPctEl) loadingPctEl.textContent = `${clamped}%`;
    if (loadingStageEl && label) loadingStageEl.textContent = label;
  }

  function hideLoadingOverlay() {
    if (!loadingOverlayEl) return;
    loadingOverlayEl.classList.add('fade-out');
    window.setTimeout(() => {
      loadingOverlayEl.classList.add('hidden');
    }, 300);
  }

  retryBtn?.addEventListener('click', () => window.location.reload());

  setLoadingProgress(10, 'Initializing platform services...');
  await crazyGamesSdk.init();
  crazyGamesSdk.loadingStart();
  const hydrated = await crazyGamesSdk.hydrateCloudDataIfNewer();
  const initialSettings = hydrated.settings;
  const initialProgress = hydrated.progress;

  const state = {
    settings: initialSettings,
    progress: initialProgress,
    screen: 'menu',
    sessionKind: 'single',
    menuTab: 'main',
    selectedMode: 'free_roam',
    inspectedCarId: initialSettings.selectedCar,
    hud: { ...INITIAL_HUD },
    roundReward: null,
    unlockBanner: null,
    showSettingsModal: false,
    showInstallModal: false,
    showCustomizer: false,
    isFullscreen: Boolean(document.fullscreenElement),
    androidStatus: androidApp.getStatus(),
    mpConnectionStatus: 'disconnected',
    mpPingMs: 0,
    mpLobby: null,
    mpLocalPlayerId: null,
    mpWorld: null,
    mpCombatBanner: null,
    mpDamageFlashTimer: 0,
    mpMatchResult: null,
    mpNotice: null,
    mpError: null,
    nameplates: [],
    damagePopups: [],
    autoTargetName: null,
  };

  const inputState = {
    throttle: false,
    brake: false,
    steerLeft: false,
    steerRight: false,
    drift: false,
    boost: false,
    fire: false,
    aim: false,
    aimYawOffset: 0,
    pendingStunt: null,
  };

  let isRemappingKey = false;
  let unlockTimer = null;
  let mpBannerTimer = null;
  let mpDamageTimer = null;
  let lastNameplateEmit = 0;
  let prevNameplateCount = 0;
  let prevDamagePopupCount = 0;
  let prevActivelyPlaying = false;
  let prevScreenForEvents = 'menu';
  let lastEmittedScoreKey = '';

  let engine = null;
  let mpClient = null;

  function getPlayerStateSnapshot() {
    return {
      ready: playerBridge.isReady(),
      screen: state.screen,
      sessionKind: state.sessionKind,
      gameMode: state.selectedMode,
      mapId: state.settings.selectedMap,
      weather: state.settings.selectedWeather,
      selectedCar: state.settings.selectedCar,
      paused:
        state.screen === 'paused' ||
        (state.screen === 'playing' &&
          (state.showSettingsModal || state.showCustomizer || Boolean(document.hidden))),
      muted: state.settings.muted,
      volume: state.settings.soundVolume,
      soundVolume: state.settings.soundVolume,
      musicVolume: state.settings.musicVolume,
      score: state.hud.totalScore,
      bestDrift: state.hud.bestDrift,
      progress: state.progress,
      hud: state.hud,
      mpConnectionStatus: state.mpConnectionStatus,
      pageHidden: Boolean(document.hidden),
    };
  }

  function emitStateChange() {
    if (playerBridge.isReady()) {
      playerBridge.emit('stateChange', getPlayerStateSnapshot());
    }
  }

  // Controllers
  const gameHudCtrl = createGameHudController(hudLayerEl, {
    onCycleCamera: cycleCamera,
    onPause: () => {
      pauseActiveGame();
    },
    onOpenSettings: openSettings,
    onToggleMute: () => updateSettings({ ...state.settings, muted: !state.settings.muted }),
    onTriggerStunt: handleTriggerStunt,
    onSetFireHeld: (held) => {
      engine?.sound.unlock();
      inputState.fire = held;
    },
  });

  const mpHudCtrl = createMultiplayerHudController(hudLayerEl, {
    onCycleCamera: cycleCamera,
    onPause: () => {
      pauseActiveGame();
    },
    onOpenSettings: openSettings,
    onToggleMute: () => updateSettings({ ...state.settings, muted: !state.settings.muted }),
    onTriggerStunt: handleTriggerStunt,
    onLaunchMissile: () => {
      engine?.sound.unlock();
      mpClient?.sendMissileLaunch();
    },
  });

  const mobileControlsCtrl = createMobileControlsController(
    touchLayerEl,
    inputState,
    handleTriggerStunt
  );

  const mainMenuCtrl = createMainMenuController(menuLayerEl, {
    onSetTab: (nextTab) => {
      state.menuTab = nextTab;
      syncEngineScreenState();
      renderAll();
    },
    onOpenSettings: openSettings,
    onSelectMode: (mode) => {
      state.selectedMode = mode;
      renderAll();
    },
    onStartPlay: handleStartPlay,
    onStartMultiplayer: handleStartMultiplayer,
    onUpdateSettings: updateSettings,
    onInspectCar: handleInspectCar,
    onSelectOwnedCar: handleSelectOwnedCar,
    onUnlockCar: handleUnlockCar,
    onUpgradeWeapon: handleUpgradeWeapon,
    onGarageOrbit: (dy, dz) => engine?.adjustGarageCamera(dy, dz, true),
    onGarageResetView: () => engine?.resetGarageCamera(),
    onToggleFullscreen: toggleFullscreen,
    onInstallApp: handleInstallApp,
  });

  const settingsModalCtrl = createSettingsModalController(modalLayerEl, {
    onChange: (next) => {
      updateSettings(next);
      if (state.showSettingsModal && !state.showCustomizer) {
        settingsModalCtrl.render({
          settings: state.settings,
          isFullscreen: state.isFullscreen,
        });
      }
    },
    onOpenCustomizer: () => {
      state.showSettingsModal = false;
      settingsModalCtrl.close();
      state.showCustomizer = true;
      customizerCtrl.open(state.settings.touchLayout, state.settings.touchSpacing);
      syncEngineScreenState();
      renderAll();
    },
    onToggleFullscreen: toggleFullscreen,
    onClose: () => {
      state.showSettingsModal = false;
      settingsModalCtrl.close();
      syncEngineScreenState();
      renderAll();
    },
    onRemapActiveChange: (active) => {
      isRemappingKey = active;
    },
  });

  const customizerCtrl = createControllerCustomizerController(customizerLayerEl, {
    onSave: (nextLayout, nextSpacing) => {
      updateSettings({
        ...state.settings,
        controlMode: 'touch',
        touchLayout: nextLayout,
        touchSpacing: nextSpacing,
      });
      state.showCustomizer = false;
      syncEngineScreenState();
      renderAll();
    },
    onClose: () => {
      state.showCustomizer = false;
      syncEngineScreenState();
      renderAll();
    },
  });

  function openSettings() {
    state.showSettingsModal = true;
    syncEngineScreenState();
    settingsModalCtrl.open({
      settings: state.settings,
      isFullscreen: state.isFullscreen,
    });
    renderAll();
  }

  function showToast(msg) {
    state.unlockBanner = msg;
    if (unlockTimer) window.clearTimeout(unlockTimer);
    if (state.screen === 'menu') renderMenuOnly();
    unlockTimer = window.setTimeout(() => {
      state.unlockBanner = null;
      if (state.screen === 'menu') renderMenuOnly();
    }, 3600);
  }

  function showMpBanner(msg) {
    state.mpCombatBanner = msg;
    if (mpBannerTimer) window.clearTimeout(mpBannerTimer);
    if (state.screen === 'playing' && state.sessionKind === 'multiplayer') renderHudOnly();
    mpBannerTimer = window.setTimeout(() => {
      state.mpCombatBanner = null;
      if (state.screen === 'playing' && state.sessionKind === 'multiplayer') renderHudOnly();
    }, 2600);
  }

  function syncEngineScreenState() {
    const activelyPlaying =
      state.screen === 'playing' &&
      !state.showSettingsModal &&
      !state.showInstallModal &&
      !state.showCustomizer &&
      !document.hidden;

    const shouldSuspendAudio =
      Boolean(document.hidden) ||
      (state.screen === 'paused' && !state.showSettingsModal);

    engine?.sound.setVisibilityPaused(shouldSuspendAudio);
    engine?.setPageHidden(Boolean(document.hidden));
    void androidApp.setWakeLockActive(activelyPlaying);

    if (activelyPlaying && !prevActivelyPlaying) {
      crazyGamesSdk.gameplayStart();
      playerBridge.emit('gameplayStart', {
        sessionKind: state.sessionKind,
        gameMode: state.selectedMode,
        mapId: state.settings.selectedMap,
        weather: state.settings.selectedWeather,
      });
    } else if (!activelyPlaying && prevActivelyPlaying) {
      crazyGamesSdk.gameplayStop();
      const reason = document.hidden
        ? 'hidden'
        : state.showSettingsModal || state.showCustomizer
          ? 'settings'
          : state.screen === 'paused'
            ? 'pause'
            : state.screen === 'gameover'
              ? 'gameover'
              : state.screen === 'victory'
                ? 'victory'
                : 'menu';
      playerBridge.emit('gameplayStop', {
        reason,
        screen: state.screen,
      });
    } else if (activelyPlaying) {
      crazyGamesSdk.gameplayStart();
    } else {
      crazyGamesSdk.gameplayStop();
    }
    prevActivelyPlaying = activelyPlaying;

    mpClient?.setLocalPaused(state.sessionKind === 'multiplayer' && !activelyPlaying);

    if (engine) {
      if (state.screen === 'menu') {
        engine.setScreenState('menu', state.menuTab === 'cars');
        if (state.menuTab !== 'cars') {
          state.inspectedCarId = state.settings.selectedCar;
          engine.updateSettings(state.settings);
        }
      } else if (state.screen === 'playing' && (state.showSettingsModal || state.showCustomizer)) {
        engine.setScreenState('paused', false);
      } else {
        engine.setScreenState(state.screen, state.screen === 'victory');
      }
    }

    if (state.screen !== prevScreenForEvents) {
      if (state.screen === 'paused' && prevScreenForEvents === 'playing') {
        playerBridge.emit('pause', {
          screen: state.screen,
          sessionKind: state.sessionKind,
        });
      } else if (state.screen === 'playing' && prevScreenForEvents === 'paused') {
        playerBridge.emit('resume', {
          screen: state.screen,
          sessionKind: state.sessionKind,
        });
      }
      prevScreenForEvents = state.screen;
    }

    emitStateChange();
  }

  function updateSettings(next) {
    state.settings = next;
    saveSettings(next);
    crazyGamesSdk.syncSettingsToCloud(next);
    const previewId =
      state.screen === 'menu' && state.menuTab === 'cars'
        ? state.inspectedCarId
        : next.selectedCar;
    engine?.updateSettings({ ...next, selectedCar: previewId });
    engine?.setWeaponLevel(state.progress.weaponLevels[next.selectedCar] ?? 1);

    if (state.screen === 'menu') renderMenuOnly();
    else if (state.screen === 'playing') renderHudOnly();
    if (state.showSettingsModal && !state.showCustomizer) {
      settingsModalCtrl.render({
        settings: state.settings,
        isFullscreen: state.isFullscreen,
      });
    }
    emitStateChange();
  }

  function handleInspectCar(carId) {
    state.inspectedCarId = carId;
    const spec = CAR_SPECS.find((c) => c.id === carId) ?? CAR_SPECS[0];
    engine?.updateSettings({
      ...state.settings,
      selectedCar: carId,
      carColor: spec.defaultColor,
      stripeColor: spec.defaultStripe,
    });
    renderMenuOnly();
  }

  function handleSelectOwnedCar(carId) {
    const spec = CAR_SPECS.find((c) => c.id === carId) ?? CAR_SPECS[0];
    if (!spec.isFree && !state.progress.unlockedCars.includes(carId)) return;
    const next = {
      ...state.settings,
      selectedCar: carId,
      carColor: spec.defaultColor,
      stripeColor: spec.defaultStripe,
    };
    state.inspectedCarId = carId;
    state.settings = next;
    saveSettings(next);
    crazyGamesSdk.syncSettingsToCloud(next);
    engine?.updateSettings(next);
    engine?.setWeaponLevel(state.progress.weaponLevels[carId] ?? 1);
    renderMenuOnly();
  }

  function handleUnlockCar(carId) {
    const spec = CAR_SPECS.find((c) => c.id === carId);
    if (!spec) return { ok: false, message: 'Car not found.' };
    const curr = state.progress;

    if (spec.isFree || curr.unlockedCars.includes(carId)) {
      handleSelectOwnedCar(carId);
      return { ok: true, message: `${spec.name} is already unlocked and equipped!` };
    }
    if (curr.level < spec.unlockLevel) {
      return {
        ok: false,
        message: `Requires Player Level ${spec.unlockLevel} (Current: Level ${curr.level}).`,
      };
    }
    if (curr.goldCoins < spec.unlockCoins) {
      return {
        ok: false,
        message: `Insufficient Gold Coins! Need ${(spec.unlockCoins - curr.goldCoins).toLocaleString()} more.`,
      };
    }

    const nextProgress = {
      ...curr,
      goldCoins: curr.goldCoins - spec.unlockCoins,
      unlockedCars: Array.from(new Set([...curr.unlockedCars, carId])),
    };
    state.progress = nextProgress;
    saveProgress(nextProgress);
    crazyGamesSdk.syncProgressToCloud(nextProgress);
    playerBridge.emit('progressUpdate', nextProgress);

    const nextSettings = {
      ...state.settings,
      selectedCar: carId,
      carColor: spec.defaultColor,
      stripeColor: spec.defaultStripe,
    };
    state.inspectedCarId = carId;
    state.settings = nextSettings;
    saveSettings(nextSettings);
    crazyGamesSdk.syncSettingsToCloud(nextSettings);
    engine?.updateSettings(nextSettings);
    engine?.setWeaponLevel(nextProgress.weaponLevels[carId] ?? 1);
    engine?.sound.unlock();
    engine?.sound.playUnlockSuccess();
    showToast(`NEW CAR UNLOCKED: ${spec.name}!`);
    emitStateChange();
    return { ok: true, message: `Unlocked & equipped ${spec.name}!` };
  }

  function handleUpgradeWeapon(carId) {
    const curr = state.progress;
    const spec = CAR_SPECS.find((c) => c.id === carId);
    if (!spec) return { ok: false, message: 'Vehicle not found.' };
    if (!spec.isFree && !curr.unlockedCars.includes(carId)) {
      return { ok: false, message: 'Unlock this vehicle first!' };
    }
    const currentLvl = curr.weaponLevels[carId] ?? 1;
    if (currentLvl >= 5) {
      return { ok: false, message: 'Pulse emitters already at maximum Level 5!' };
    }
    const cost = getWeaponUpgradeCost(currentLvl);
    if (curr.goldCoins < cost) {
      return {
        ok: false,
        message: `Need ${(cost - curr.goldCoins).toLocaleString()} more Gold Coins!`,
      };
    }

    const nextLvl = currentLvl + 1;
    const nextProgress = {
      ...curr,
      goldCoins: curr.goldCoins - cost,
      weaponLevels: { ...curr.weaponLevels, [carId]: nextLvl },
    };
    state.progress = nextProgress;
    saveProgress(nextProgress);
    crazyGamesSdk.syncProgressToCloud(nextProgress);
    playerBridge.emit('progressUpdate', nextProgress);
    if (state.settings.selectedCar === carId) {
      engine?.setWeaponLevel(nextLvl);
    }
    engine?.sound.unlock();
    engine?.sound.playUnlockSuccess();
    showToast(`${spec.weapon.name} upgraded to LVL ${nextLvl}!`);
    return { ok: true, message: `Upgraded to Level ${nextLvl}!` };
  }

  function settleRoundRewards(snap) {
    const isChallengeWin =
      (snap.gameMode === 'drift_challenge' && snap.totalScore >= 15000) ||
      (snap.gameMode === 'stunt_challenge' && snap.totalScore >= 8000) ||
      ((snap.gameMode === 'time_trial' || snap.gameMode === 'obstacle_challenge') &&
        snap.modeComplete &&
        snap.checkpointsPassed >= snap.checkpointsTotal);

    const baseCoins = snap.totalScore >= 300 || snap.modeComplete ? 100 : 0;
    const winBonus = isChallengeWin ? 200 : 0;
    const driftCoins = Math.floor(snap.totalScore / 150);
    const stuntCoins = snap.stuntCountThisRun * 20;
    const targetCoins = snap.sessionCoinsEarned;
    const endOfRoundCoins = baseCoins + winBonus + driftCoins + stuntCoins;
    const xpEarned = Math.round(
      snap.totalScore / 20 + snap.stuntCountThisRun * 25 + snap.targetsDestroyedThisRun * 15
    );

    const prev = state.progress;
    const nextXp = prev.xp + xpEarned;
    const nextLevel = computeLevelFromXp(nextXp);
    const leveledUp = nextLevel > prev.level;
    const trialSec =
      snap.gameMode === 'time_trial' && isChallengeWin
        ? Math.max(1, 90 - snap.timeRemaining)
        : null;

    const nextProgress = {
      ...prev,
      goldCoins: prev.goldCoins + endOfRoundCoins,
      xp: nextXp,
      level: nextLevel,
      bestDrift: Math.max(prev.bestDrift, snap.bestDrift),
      bestTotalScore: Math.max(prev.bestTotalScore, snap.totalScore),
      bestObstacleScore:
        snap.gameMode === 'obstacle_challenge'
          ? Math.max(prev.bestObstacleScore, snap.totalScore)
          : prev.bestObstacleScore,
      bestTimeTrialSec:
        trialSec !== null
          ? prev.bestTimeTrialSec === null
            ? trialSec
            : Math.min(prev.bestTimeTrialSec, trialSec)
          : prev.bestTimeTrialSec,
    };

    state.progress = nextProgress;
    saveProgress(nextProgress);
    crazyGamesSdk.syncProgressToCloud(nextProgress);
    playerBridge.emit('progressUpdate', nextProgress);
    if (leveledUp) engine?.sound.playUnlockSuccess();

    state.roundReward = {
      baseCoins,
      winBonus,
      driftCoins,
      stuntCoins,
      targetCoins,
      totalCoinsEarned: endOfRoundCoins + targetCoins,
      xpEarned,
      leveledUp,
      newLevel: nextLevel,
    };
  }

  function handleCombatReward(coins, xp, destroyedTarget) {
    const prev = state.progress;
    const nextXp = prev.xp + xp;
    const nextLevel = computeLevelFromXp(nextXp);
    const next = {
      ...prev,
      goldCoins: prev.goldCoins + coins,
      xp: nextXp,
      level: nextLevel,
      totalTargetsDestroyed: prev.totalTargetsDestroyed + (destroyedTarget ? 1 : 0),
    };
    state.progress = next;
    saveProgress(next);
    crazyGamesSdk.syncProgressToCloud(next);
    playerBridge.emit('progressUpdate', next);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.()
        .then(() => androidApp.tryLockLandscape())
        .catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }

  async function handleInstallApp() {
    const outcome = await androidApp.triggerInstall();
    if (outcome === 'accepted') {
      state.showInstallModal = false;
      state.androidStatus = androidApp.getStatus();
      showToast('DRIFT ARENA 3D INSTALLED TO DEVICE!');
      renderAll();
      return;
    }
    if (outcome === 'unavailable') {
      state.showInstallModal = true;
      renderAll();
    }
  }

  function handleHardwareBack() {
    if (state.showCustomizer) {
      state.showCustomizer = false;
      syncEngineScreenState();
      renderAll();
      return;
    }
    if (state.showSettingsModal) {
      state.showSettingsModal = false;
      settingsModalCtrl.close();
      syncEngineScreenState();
      renderAll();
      return;
    }
    if (state.showInstallModal) {
      state.showInstallModal = false;
      renderAll();
      return;
    }
    if (state.screen === 'playing') {
      pauseActiveGame();
      return;
    }
    if (state.screen === 'paused') {
      resumeActiveGame();
      return;
    }
    if (state.screen === 'matchmaking') {
      handleLeaveMultiplayerToMenu('main');
      return;
    }
    if (state.screen === 'gameover' || state.screen === 'victory') {
      if (state.sessionKind === 'multiplayer') {
        handleLeaveMultiplayerToMenu('main');
      } else {
        state.menuTab = 'main';
        state.screen = 'menu';
        syncEngineScreenState();
        renderAll();
      }
      return;
    }
    if (state.screen === 'menu' && state.menuTab !== 'main') {
      state.menuTab = 'main';
      syncEngineScreenState();
      renderAll();
    }
  }

  function cycleCamera() {
    const curr = state.settings.cameraMode;
    const idx = CAMERA_ORDER.indexOf(curr);
    const nextCam = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    updateSettings({ ...state.settings, cameraMode: nextCam });
  }

  function pauseActiveGame() {
    if (state.screen === 'paused') return true;
    if (state.screen !== 'playing') return false;
    clearInputs();
    state.showSettingsModal = false;
    settingsModalCtrl.close();
    state.showCustomizer = false;
    state.screen = 'paused';
    syncEngineScreenState();
    renderAll();
    return true;
  }

  function resumeActiveGame() {
    if (state.screen !== 'paused') return false;
    clearInputs();
    state.showSettingsModal = false;
    settingsModalCtrl.close();
    state.showCustomizer = false;
    state.screen = 'playing';
    engine?.sound.unlock();
    syncEngineScreenState();
    renderAll();
    return true;
  }

  function handleStartPlay(modeOverride) {
    mpClient?.leaveMatchmakingOrMatch();
    const m = modeOverride ?? state.selectedMode;
    clearInputs();
    state.sessionKind = 'single';
    state.selectedMode = m;
    state.menuTab = 'main';
    state.showSettingsModal = false;
    settingsModalCtrl.close();
    state.showCustomizer = false;
    state.roundReward = null;
    state.mpLobby = null;
    state.mpWorld = null;
    state.mpMatchResult = null;
    state.mpNotice = null;
    state.mpError = null;
    state.nameplates = [];
    state.damagePopups = [];
    state.autoTargetName = null;
    prevDamagePopupCount = 0;
    lastEmittedScoreKey = '';

    const equipped = state.settings.selectedCar;
    state.inspectedCarId = equipped;
    engine?.updateSettings(state.settings);
    engine?.setWeaponLevel(state.progress.weaponLevels[equipped] ?? 1);
    engine?.sound.unlock();
    engine?.startNewGame(m);
    gameHudCtrl.reset();
    mpHudCtrl.reset();
    state.screen = 'playing';
    syncEngineScreenState();
    renderAll();
  }

  function handleStartMultiplayer() {
    clearInputs();
    state.menuTab = 'main';
    state.showSettingsModal = false;
    settingsModalCtrl.close();
    state.showCustomizer = false;
    state.mpError = null;
    state.mpNotice = null;
    state.mpLobby = null;
    state.mpWorld = null;
    state.mpMatchResult = null;
    state.mpCombatBanner = null;
    state.nameplates = [];
    state.damagePopups = [];
    state.autoTargetName = null;
    prevDamagePopupCount = 0;
    lastEmittedScoreKey = '';

    const curr = state.settings;
    const cleanName = sanitizePlayerName(curr.playerName);
    if (cleanName !== curr.playerName) {
      state.settings = { ...curr, playerName: cleanName };
      saveSettings(state.settings);
    }

    state.inspectedCarId = curr.selectedCar;
    engine?.updateSettings(state.settings);
    engine?.sound.unlock();

    state.sessionKind = 'multiplayer';
    state.screen = 'matchmaking';
    syncEngineScreenState();
    renderAll();

    mpClient?.joinMatchmaking({
      playerName: cleanName,
      carId: state.settings.selectedCar,
      carColor: state.settings.carColor,
      stripeColor: state.settings.stripeColor,
      mapId: state.settings.selectedMap,
      weatherMode: state.settings.selectedWeather,
    });
  }

  function handleLeaveMultiplayerToMenu(targetTab = 'main') {
    clearInputs();
    mpClient?.leaveMatchmakingOrMatch();
    engine?.stopMultiplayer();
    engine?.updateSettings(state.settings);
    state.sessionKind = 'single';
    state.mpLobby = null;
    state.mpWorld = null;
    state.mpLocalPlayerId = null;
    state.mpMatchResult = null;
    state.mpCombatBanner = null;
    state.mpNotice = null;
    state.mpError = null;
    state.nameplates = [];
    state.damagePopups = [];
    state.autoTargetName = null;
    prevDamagePopupCount = 0;
    state.showSettingsModal = false;
    settingsModalCtrl.close();
    state.showCustomizer = false;
    state.menuTab = targetTab;
    state.screen = 'menu';
    syncEngineScreenState();
    renderAll();
  }

  function handleTriggerStunt(stunt) {
    engine?.sound.unlock();
    engine?.triggerStunt(stunt);
  }

  // Rendering Functions (decoupled to avoid tearing down active inputs or touch captures)
  function renderMenuOnly() {
    mainMenuCtrl.render({
      tab: state.menuTab,
      settings: state.settings,
      inspectedCarId: state.inspectedCarId,
      selectedMode: state.selectedMode,
      progress: state.progress,
      isFullscreen: state.isFullscreen,
      unlockBanner: state.unlockBanner,
      androidStatus: state.androidStatus,
    });
  }

  function renderHudOnly() {
    if (state.screen !== 'playing') return;
    if (state.sessionKind === 'multiplayer') {
      updateWorldOverlays(worldOverlaysEl, state.nameplates, state.damagePopups);
      mpHudCtrl.update({
        hud: state.hud,
        world: state.mpWorld,
        localPlayerId: state.mpLocalPlayerId,
        connectionStatus: state.mpConnectionStatus,
        pingMs: state.mpPingMs,
        damageFlashTimer: state.mpDamageFlashTimer,
        combatBanner: state.mpCombatBanner,
        selectedCarId: state.settings.selectedCar,
        controlMode: state.settings.controlMode,
        keyBindings: state.settings.keyBindings,
        showCrosshair: state.settings.showCrosshair,
        muted: state.settings.muted,
        autoTargetName: state.autoTargetName,
      });
    } else {
      updateWorldOverlays(worldOverlaysEl, [], []);
      gameHudCtrl.update({
        hud: state.hud,
        progress: state.progress,
        selectedCarId: state.settings.selectedCar,
        controlMode: state.settings.controlMode,
        keyBindings: state.settings.keyBindings,
        showCrosshair: state.settings.showCrosshair,
        muted: state.settings.muted,
      });
    }

    const showTouch = state.settings.controlMode === 'touch' && !state.showCustomizer;
    toggleHidden(touchLayerEl, !showTouch);
    if (showTouch) {
      mobileControlsCtrl.update(state.settings.touchLayout, state.settings.touchSpacing);
    } else {
      mobileControlsCtrl.reset();
    }
  }

  function renderAll() {
    toggleHidden(menuLayerEl, state.screen !== 'menu');
    if (state.screen === 'menu') {
      renderMenuOnly();
    }

    const isPlaying = state.screen === 'playing';
    toggleHidden(hudLayerEl, !isPlaying);
    if (isPlaying) {
      renderHudOnly();
    } else {
      toggleHidden(worldOverlaysEl, true);
      toggleHidden(touchLayerEl, true);
      mobileControlsCtrl.reset();
    }

    toggleHidden(customizerLayerEl, !state.showCustomizer);

    const showSettings = state.showSettingsModal && !state.showCustomizer;
    const showInstall = state.showInstallModal && !showSettings && !state.showCustomizer;
    const showMatchmaking = state.screen === 'matchmaking' && !showSettings && !showInstall && !state.showCustomizer;
    const showPaused = state.screen === 'paused' && !showSettings && !showInstall && !state.showCustomizer;
    const showVictory = state.screen === 'victory' && Boolean(state.mpMatchResult) && !showSettings && !showInstall && !state.showCustomizer;
    const showGameOver = state.screen === 'gameover' && !showSettings && !showInstall && !state.showCustomizer;

    const hasModal = showSettings || showInstall || showMatchmaking || showPaused || showVictory || showGameOver;
    toggleHidden(modalLayerEl, !hasModal);

    if (showSettings) {
      settingsModalCtrl.render({
        settings: state.settings,
        isFullscreen: state.isFullscreen,
      });
    } else if (showInstall) {
      renderInstallGuideModal(modalLayerEl, state.androidStatus, () => {
        state.showInstallModal = false;
        renderAll();
      });
    } else if (showMatchmaking) {
      renderMatchmakingModal(
        modalLayerEl,
        {
          lobby: state.mpLobby,
          connectionStatus: state.mpConnectionStatus,
          pingMs: state.mpPingMs,
          errorMessage: state.mpError,
          noticeMessage: state.mpNotice,
          selectedMap: state.settings.selectedMap,
          selectedWeather: state.settings.selectedWeather,
        },
        () => handleLeaveMultiplayerToMenu('main')
      );
    } else if (showPaused) {
      renderPauseModal(
        modalLayerEl,
        {
          sessionKind: state.sessionKind,
          hud: state.hud,
          mpConnectionStatus: state.mpConnectionStatus,
        },
        {
          onResume: () => {
            resumeActiveGame();
          },
          onFinishEarly: () => {
            settleRoundRewards(state.hud);
            state.screen = 'gameover';
            syncEngineScreenState();
            renderAll();
            playerBridge.emit('gameOver', {
              hud: state.hud,
              roundReward: state.roundReward,
              progress: state.progress,
            });
          },
          onRestart: () => {
            handleStartPlay(state.selectedMode);
            playerBridge.emit('restart', {
              sessionKind: state.sessionKind,
              gameMode: state.selectedMode,
            });
          },
          onOpenSettings: openSettings,
          onGoMenu: () => {
            if (state.sessionKind === 'multiplayer') {
              handleLeaveMultiplayerToMenu('main');
            } else {
              clearInputs();
              state.menuTab = 'main';
              state.screen = 'menu';
              syncEngineScreenState();
              renderAll();
            }
          },
        }
      );
    } else if (showVictory) {
      renderVictoryModal(
        modalLayerEl,
        { result: state.mpMatchResult, localPlayerId: state.mpLocalPlayerId },
        {
          onPlayAgain: () => {
            mpClient?.leaveMatchmakingOrMatch();
            engine?.stopMultiplayer();
            handleStartMultiplayer();
          },
          onGoGarage: () => handleLeaveMultiplayerToMenu('cars'),
          onGoMenu: () => handleLeaveMultiplayerToMenu('main'),
        }
      );
    } else if (showGameOver) {
      renderGameOverModal(
        modalLayerEl,
        { hud: state.hud, roundReward: state.roundReward },
        {
          onGoGarage: () => {
            state.menuTab = 'cars';
            state.screen = 'menu';
            syncEngineScreenState();
            renderAll();
          },
          onGoMenu: () => {
            state.menuTab = 'main';
            state.screen = 'menu';
            syncEngineScreenState();
            renderAll();
          },
          onPlayAgain: () => handleStartPlay(state.selectedMode),
        }
      );
    }
  }

  // Mount Three.js 3D Engine & WebSocket Multiplayer Client
  try {
    const initialWeaponLvl =
      state.progress.weaponLevels[state.settings.selectedCar] ?? 1;

    engine = new DriftGameEngine(
      viewportEl,
      state.settings,
      initialWeaponLvl,
      inputState,
      (snapshot) => {
        state.hud = snapshot;
        if (state.screen === 'playing') renderHudOnly();
        const scoreKey = `${snapshot.totalScore}|${snapshot.bestDrift}|${snapshot.checkpointsPassed}|${snapshot.targetsDestroyedThisRun}|${snapshot.sessionCoinsEarned}`;
        if (scoreKey !== lastEmittedScoreKey) {
          lastEmittedScoreKey = scoreKey;
          playerBridge.emit('scoreUpdate', {
            sessionKind: state.sessionKind,
            gameMode: snapshot.gameMode,
            score: snapshot.totalScore,
            driftScore: snapshot.driftScore,
            bestDrift: snapshot.bestDrift,
            checkpointsPassed: snapshot.checkpointsPassed,
            checkpointsTotal: snapshot.checkpointsTotal,
            targetsDestroyed: snapshot.targetsDestroyedThisRun,
            sessionCoinsEarned: snapshot.sessionCoinsEarned,
          });
        }
      },
      (finalSnapshot) => {
        if (state.sessionKind === 'multiplayer') return;
        state.hud = finalSnapshot;
        settleRoundRewards(finalSnapshot);
        state.screen = 'gameover';
        syncEngineScreenState();
        renderAll();
        playerBridge.emit('gameOver', {
          hud: finalSnapshot,
          roundReward: state.roundReward,
          progress: state.progress,
        });
      },
      handleCombatReward
    );

    await engine.init(setLoadingProgress);

    const canvas = viewportEl.querySelector('canvas');
    if (canvas) {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        crazyGamesSdk.gameplayStop();
        engine?.sound.setVisibilityPaused(true);
        const msg = 'WebGL context was lost. Waiting for GPU recovery or reload.';
        if (fallbackMsgEl) {
          fallbackMsgEl.textContent = msg;
        }
        toggleHidden(fallbackEl, false);
        playerBridge.emit('error', { message: msg, context: 'webglcontextlost' });
      });
      canvas.addEventListener('webglcontextrestored', () => {
        toggleHidden(fallbackEl, true);
        syncEngineScreenState();
      });
    }
  } catch (err) {
    crazyGamesSdk.loadingStop();
    hideLoadingOverlay();
    const msg =
      err instanceof Error ? err.message : 'Unable to initialize 3D WebGL renderer.';
    if (fallbackMsgEl) {
      fallbackMsgEl.textContent = msg;
    }
    toggleHidden(fallbackEl, false);
    playerBridge.emit('error', { message: msg, context: 'webgl_init' });
    return;
  }

  mpClient = new MultiplayerClient({
    onStatusChange: (status, ping) => {
      state.mpConnectionStatus = status;
      state.mpPingMs = ping;
      if (state.screen === 'matchmaking') renderAll();
      else if (state.screen === 'playing' && state.sessionKind === 'multiplayer') renderHudOnly();
    },
    onLobbyUpdate: (lobby) => {
      state.mpLobby = lobby;
      if (state.screen === 'matchmaking') renderAll();
    },
    onMatchStart: (payload) => {
      state.mpError = null;
      state.mpMatchResult = null;
      state.mpWorld = null;
      state.mpCombatBanner = 'PULSE TAG ARENA · 200 SHIELD · 4 ROUNDS!';
      if (mpBannerTimer) window.clearTimeout(mpBannerTimer);
      mpBannerTimer = window.setTimeout(() => {
        state.mpCombatBanner = null;
        if (state.screen === 'playing') renderHudOnly();
      }, 2800);

      state.mpLocalPlayerId = payload.localPlayerId;
      state.sessionKind = 'multiplayer';

      engine.updateSettings(state.settings);
      engine.startMultiplayerMatch(
        payload.localPlayerId,
        payload.participants,
        payload.spawn,
        payload.mapId,
        payload.weatherMode
      );
      gameHudCtrl.reset();
      mpHudCtrl.reset();
      state.showSettingsModal = false;
      settingsModalCtrl.close();
      state.showCustomizer = false;
      state.screen = 'playing';
      syncEngineScreenState();
      renderAll();
    },
    onWorldSnapshot: (snapshot) => {
      state.mpWorld = snapshot;
      engine.applyMultiplayerSnapshot(snapshot);
      if (state.screen === 'playing' && state.sessionKind === 'multiplayer') renderHudOnly();
    },
    onCombatHit: (ev) => {
      engine.handleMultiplayerHit(ev);
      if (ev.targetId === state.mpLocalPlayerId) {
        state.mpDamageFlashTimer = 0.22;
        if (mpDamageTimer) window.clearTimeout(mpDamageTimer);
        if (state.screen === 'playing') renderHudOnly();
        mpDamageTimer = window.setTimeout(() => {
          state.mpDamageFlashTimer = 0;
          if (state.screen === 'playing') renderHudOnly();
        }, 220);
      }
    },
    onWeaponFire: (ev) => engine.handleMultiplayerFire(ev),
    onMissileLaunch: (ev) => engine.handleMissileLaunchVisual(ev),
    onMissileImpact: (ev) => engine.handleMissileImpactVisual(ev),
    onKnockout: (ev) => {
      engine.handleMultiplayerKnockout(ev);
      if (ev.permanentlyEliminated) {
        showMpBanner(
          ev.attackerName
            ? `${ev.victimName} TAGGED OUT BY ${ev.attackerName}!`
            : `${ev.victimName} COMPLETED ALL ROUNDS!`
        );
      } else {
        showMpBanner(
          ev.attackerName
            ? `${ev.attackerName} PULSE-TAGGED ${ev.victimName}!`
            : `${ev.victimName} SHIELD DEPLETED!`
        );
      }
    },
    onRespawn: (ev) => {
      engine.handleMultiplayerRespawn(ev);
      if (ev.participantId === state.mpLocalPlayerId) {
        showMpBanner(`RE-ENTERED ARENA · ${ev.livesRemaining} ROUNDS LEFT · SHIELD ACTIVE`);
      }
    },
    onMatchOver: (result) => {
      const prev = state.progress;
      const nextXp = prev.xp + result.localXpEarned;
      const nextLevel = computeLevelFromXp(nextXp);
      const leveledUp = nextLevel > prev.level;

      const nextProgress = {
        ...prev,
        goldCoins: prev.goldCoins + result.localCoinsEarned,
        xp: nextXp,
        level: nextLevel,
      };
      state.progress = nextProgress;
      saveProgress(nextProgress);
      crazyGamesSdk.syncProgressToCloud(nextProgress);
      playerBridge.emit('progressUpdate', nextProgress);
      if (leveledUp) engine.sound.playUnlockSuccess();

      state.nameplates = [];
      state.damagePopups = [];
      state.autoTargetName = null;
      prevDamagePopupCount = 0;
      const finalResult = { ...result, leveledUp, newLevel: nextLevel };
      state.mpMatchResult = finalResult;
      engine.enterVictoryShowcase(
        result.winnerCarId,
        result.winnerCarColor,
        result.winnerStripeColor
      );
      state.screen = 'victory';
      syncEngineScreenState();
      renderAll();
      playerBridge.emit('victory', {
        result: finalResult,
        progress: nextProgress,
      });
    },
    onNotice: (message) => {
      state.mpNotice = message;
      if (state.screen === 'matchmaking') renderAll();
    },
    onError: (message) => {
      state.mpError = message;
      if (state.screen === 'matchmaking') renderAll();
      playerBridge.emit('error', { message, context: 'multiplayer' });
    },
  });

  engine.setMultiplayerHandlers({
    onSendState: (s) => mpClient.sendVehicleState(s),
    onSendFire: (dirX, dirY, dirZ) => mpClient.sendWeaponFire(dirX, dirY, dirZ),
    onNameplatesUpdate: (labels) => {
      const now = performance.now();
      if (labels.length === 0 && prevNameplateCount === 0) return;
      if (labels.length > 0 && now - lastNameplateEmit < 32) return;
      lastNameplateEmit = now;
      prevNameplateCount = labels.length;
      state.nameplates = labels;
      if (state.screen === 'playing' && state.sessionKind === 'multiplayer') {
        updateWorldOverlays(worldOverlaysEl, state.nameplates, state.damagePopups);
      }
    },
    onDamagePopupsUpdate: (popups) => {
      if (popups.length === 0 && prevDamagePopupCount === 0) return;
      prevDamagePopupCount = popups.length;
      state.damagePopups = popups;
      if (state.screen === 'playing' && state.sessionKind === 'multiplayer') {
        updateWorldOverlays(worldOverlaysEl, state.nameplates, state.damagePopups);
      }
    },
    onAutoTargetChange: (targetName) => {
      state.autoTargetName = targetName;
      if (state.screen === 'playing' && state.sessionKind === 'multiplayer') {
        renderHudOnly();
      }
    },
  });

  // Pointer combat fire & aim on WebGL viewport
  viewportEl.addEventListener('pointerdown', (e) => {
    if (state.screen !== 'playing' || state.showSettingsModal || state.showCustomizer) return;
    engine?.sound.unlock();
    if (e.button === 0) inputState.fire = true;
    if (e.button === 2) inputState.aim = true;
  });
  viewportEl.addEventListener('pointerup', (e) => {
    if (e.button === 0) inputState.fire = false;
    if (e.button === 2) {
      inputState.aim = false;
      inputState.aimYawOffset = 0;
    }
  });
  viewportEl.addEventListener('pointermove', (e) => {
    if (state.screen === 'playing' && inputState.aim) {
      const normX = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      inputState.aimYawOffset = Math.max(-0.28, Math.min(0.28, -normX * 0.56));
    }
  });
  viewportEl.addEventListener('contextmenu', (e) => {
    if (state.screen === 'playing') e.preventDefault();
  });

  // Keyboard bindings & window events
  function clearInputs() {
    mobileControlsCtrl.releaseAll();
    inputState.throttle = false;
    inputState.brake = false;
    inputState.steerLeft = false;
    inputState.steerRight = false;
    inputState.drift = false;
    inputState.boost = false;
    inputState.fire = false;
    inputState.aim = false;
    inputState.aimYawOffset = 0;
    inputState.pendingStunt = null;
  }

  function handleKey(e, down) {
    if (isRemappingKey) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
      return;
    }

    const code = e.code;
    const kb = state.settings.keyBindings;

    if (down && (code === 'Escape' || code === 'KeyP')) {
      if (state.showCustomizer) {
        state.showCustomizer = false;
        syncEngineScreenState();
        renderAll();
        return;
      }
      if (state.showSettingsModal) {
        state.showSettingsModal = false;
        settingsModalCtrl.close();
        syncEngineScreenState();
        renderAll();
        return;
      }
      if (state.screen === 'playing') {
        pauseActiveGame();
        return;
      }
      if (state.screen === 'paused') {
        resumeActiveGame();
        return;
      }
    }

    if (
      down &&
      state.screen === 'menu' &&
      !state.showSettingsModal &&
      !state.showCustomizer &&
      (code === 'Enter' || code === 'Space')
    ) {
      e.preventDefault();
      handleStartPlay();
      return;
    }

    if (state.screen !== 'playing' || state.showSettingsModal || state.showCustomizer) {
      return;
    }

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === kb.accelerate ||
      code === kb.brake ||
      code === kb.handbrake
    ) {
      e.preventDefault();
    }

    if (down) engine?.sound.unlock();

    if (code === kb.accelerate) inputState.throttle = down;
    if (code === kb.brake) inputState.brake = down;
    if (code === kb.steerLeft) inputState.steerLeft = down;
    if (code === kb.steerRight) inputState.steerRight = down;
    if (code === kb.handbrake) inputState.drift = down;

    const isBoundElsewhere = (targetCode) => Object.values(kb).includes(targetCode);
    if (
      code === kb.nitro ||
      (kb.nitro === 'ShiftLeft' && code === 'ShiftRight' && !isBoundElsewhere('ShiftRight'))
    ) {
      inputState.boost = down;
    }

    if (code === kb.weaponFire) inputState.fire = down;
    if (code === kb.weaponAim) {
      inputState.aim = down;
      if (!down) inputState.aimYawOffset = 0;
    }

    if (down && !e.repeat) {
      if (code === kb.jump) inputState.pendingStunt = 'jump';
      else if (code === kb.frontFlip) inputState.pendingStunt = 'front_flip';
      else if (code === kb.backFlip) inputState.pendingStunt = 'back_flip';
      else if (code === kb.barrelRoll) inputState.pendingStunt = 'barrel_roll';
      else if (code === kb.resetCar) inputState.pendingStunt = 'reset';
      else if (code === 'KeyC') cycleCamera();
    }
  }

  // Ensure Web Audio unlocks cleanly on first pointer, touch, or keyboard gesture anywhere
  const handleGlobalGestureUnlock = () => {
    engine?.sound.unlock();
  };
  document.addEventListener('pointerdown', handleGlobalGestureUnlock, { passive: true });
  document.addEventListener('touchstart', handleGlobalGestureUnlock, { passive: true });
  document.addEventListener('keydown', handleGlobalGestureUnlock, { passive: true });

  crazyGamesSdk.onPortalMuteChange((portalMuted) => {
    if (state.settings.muted !== portalMuted) {
      updateSettings({ ...state.settings, muted: portalMuted });
    }
  });

  window.addEventListener('keydown', (e) => handleKey(e, true));
  window.addEventListener('keyup', (e) => handleKey(e, false));
  window.addEventListener('blur', () => {
    clearInputs();
    if (
      state.screen === 'playing' &&
      (state.sessionKind === 'single' || state.mpConnectionStatus === 'local')
    ) {
      pauseActiveGame();
    } else if (state.screen === 'paused') {
      engine?.sound.setVisibilityPaused(true);
    }
  });

  document.addEventListener('visibilitychange', () => {
    const hidden = document.hidden;
    if (hidden) {
      clearInputs();
      if (
        state.screen === 'playing' &&
        (state.sessionKind === 'single' || state.mpConnectionStatus === 'local')
      ) {
        state.screen = 'paused';
      }
    }
    syncEngineScreenState();
    renderAll();
  });

  window.addEventListener('pagehide', () => {
    clearInputs();
    crazyGamesSdk.gameplayStop();
    engine?.sound.setVisibilityPaused(true);
    engine?.setPageHidden(true);
  });

  document.addEventListener('fullscreenchange', () => {
    state.isFullscreen = Boolean(document.fullscreenElement);
    if (state.screen === 'menu') renderMenuOnly();
    if (state.showSettingsModal && !state.showCustomizer) {
      settingsModalCtrl.render({
        settings: state.settings,
        isFullscreen: state.isFullscreen,
      });
    }
  });

  window.addEventListener('beforeunload', () => {
    crazyGamesSdk.gameplayStop();
    mpClient?.leaveMatchmakingOrMatch();
    engine?.dispose();
  });

  // Bind external player/host lifecycle bridge (window.DriftArenaPlayer)
  playerBridge.bind({
    startGame: (modeOrOpts) => {
      let opts = {};
      if (typeof modeOrOpts === 'string') {
        opts = { mode: modeOrOpts };
      } else if (modeOrOpts && typeof modeOrOpts === 'object') {
        opts = modeOrOpts;
      }

      const validMap = MAP_CATALOG.find((m) => m.id === opts.mapId)?.id;
      const validWeather = WEATHER_CATALOG.find((w) => w.id === opts.weather)?.id;
      if (validMap || validWeather) {
        updateSettings({
          ...state.settings,
          selectedMap: validMap ?? state.settings.selectedMap,
          selectedWeather: validWeather ?? state.settings.selectedWeather,
        });
      }

      if (opts.sessionKind === 'multiplayer') {
        handleStartMultiplayer();
        return true;
      }

      handleStartPlay(opts.mode);
      return true;
    },
    pauseGame: () => pauseActiveGame(),
    resumeGame: () => resumeActiveGame(),
    restartGame: (mode) => {
      if (state.sessionKind === 'multiplayer') {
        mpClient?.leaveMatchmakingOrMatch();
        engine?.stopMultiplayer();
        handleStartMultiplayer();
        playerBridge.emit('restart', {
          sessionKind: 'multiplayer',
          gameMode: state.selectedMode,
        });
        return true;
      }
      handleStartPlay(mode ?? state.selectedMode);
      playerBridge.emit('restart', {
        sessionKind: 'single',
        gameMode: state.selectedMode,
      });
      return true;
    },
    returnToMenu: () => {
      if (state.sessionKind === 'multiplayer') {
        handleLeaveMultiplayerToMenu('main');
      } else {
        clearInputs();
        state.showSettingsModal = false;
        settingsModalCtrl.close();
        state.showCustomizer = false;
        state.menuTab = 'main';
        state.screen = 'menu';
        syncEngineScreenState();
        renderAll();
      }
      return true;
    },
    setMuted: (muted) => {
      const nextMuted = Boolean(muted);
      if (state.settings.muted !== nextMuted) {
        updateSettings({ ...state.settings, muted: nextMuted });
      }
    },
    setVolume: (volume, musicVolume) => {
      const clampedSfx = Math.max(0, Math.min(1, Number(volume) || 0));
      const clampedMusic =
        typeof musicVolume === 'number' && Number.isFinite(musicVolume)
          ? Math.max(0, Math.min(1, musicVolume))
          : Math.max(0, Math.min(1, clampedSfx * 0.5));
      updateSettings({
        ...state.settings,
        soundVolume: clampedSfx,
        musicVolume: clampedMusic,
      });
    },
    getState: () => getPlayerStateSnapshot(),
  });

  // Initialize Android PWA / Capacitor runtime & hardware back navigation
  state.androidStatus = androidApp.init({
    onStatusChange: (nextStatus) => {
      state.androidStatus = nextStatus;
      if (state.screen === 'menu') renderMenuOnly();
    },
    onHardwareBack: handleHardwareBack,
  });

  // Initial render & finish loading state
  syncEngineScreenState();
  renderAll();
  playerBridge.markReady();
  crazyGamesSdk.loadingStop();
  hideLoadingOverlay();
}

void bootstrap();
