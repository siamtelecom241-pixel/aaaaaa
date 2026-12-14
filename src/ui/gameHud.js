import {
  CAMERA_LABELS,
  CAR_SPECS,
  GAME_MODES,
  formatKeyCode,
} from '../constants/gameData';
import { iconSvg } from './icons.js';
import { escapeHtml, toggleHidden } from './utils.js';

export function createGameHudController(container, callbacks) {
  let lastConfigKey = '';
  let refs = null;

  function buildMarkup(state) {
    const {
      selectedCarId,
      controlMode,
      keyBindings,
      showCrosshair,
      muted,
      gameMode,
      cameraMode,
    } = state;

    const modeInfo = GAME_MODES.find((m) => m.id === gameMode);
    const carSpec = CAR_SPECS.find((c) => c.id === selectedCarId) ?? CAR_SPECS[0];
    const isTouch = controlMode === 'touch';

    container.innerHTML = `
      <div id="gh-speed-lines" class="speed-lines-fx hidden"></div>

      ${
        showCrosshair
          ? `
        <div class="hud-crosshair-wrap">
          <div id="gh-crosshair-ring" class="hud-crosshair-ring">
            <div class="hud-crosshair-dot"></div>
            <div id="gh-hit-marker" class="hud-hit-marker font-display hidden">✕</div>
          </div>
          <div id="gh-target-hp-bar" class="target-hp-bar hidden">
            <div id="gh-target-hp-fill" class="target-hp-fill"></div>
          </div>
        </div>
      `
          : ''
      }

      <div class="hud-topbar">
        <div class="hud-left-col">
          <div class="hud-badges-row">
            <div class="hud-score-pill">
              <span id="gh-total-score" class="font-display tabular-nums">0</span>
            </div>
            <div class="hud-chip" style="border-color: rgba(251, 191, 36, 0.4);">
              ${iconSvg('coins', 'icon icon-sm text-amber')}
              <span id="gh-coins" class="font-display text-amber-soft tabular-nums">0</span>
            </div>
            <div class="hud-chip">
              LVL <span id="gh-level" class="font-display text-sky tabular-nums">1</span>
            </div>
            <div class="hud-chip hud-chip-car">${escapeHtml(carSpec.name)}</div>
          </div>

          <div class="hud-objective-bar">
            <span class="text-amber">${escapeHtml(modeInfo?.title ?? 'FREE ROAM')}</span>
            ${
              gameMode !== 'free_roam'
                ? `<span class="text-muted">|</span><span id="gh-timer" class="font-display tabular-nums">0s</span>`
                : ''
            }
            <span id="gh-gates-sep" class="text-muted hidden">|</span>
            <span id="gh-gates" class="text-emerald tabular-nums hidden">0/0 GATES</span>
            <span class="text-muted">|</span>
            <span class="row-gap-1 text-sky tabular-nums">
              ${iconSvg('zap', 'icon icon-xs')}
              <span id="gh-kills">0 BEACONS</span>
            </span>
          </div>

          <div id="gh-drift-card" class="hud-drift-card hidden">
            <div class="row-gap-2" style="align-items: baseline;">
              <span style="font-size: 11px; font-weight: 700; letter-spacing: 0.1em; color: #fcd34d;">DRIFTING</span>
              <span id="gh-drift-score" class="font-display tabular-nums" style="font-size: 20px; font-weight: 900;">+0</span>
              <span id="gh-drift-mult" class="font-display tabular-nums" style="border-radius: 4px; background: #f59e0b; padding: 2px 6px; font-size: 12px; font-weight: 900; color: #0a0c10;">x1</span>
            </div>
          </div>
        </div>

        <div id="gh-stunt-banner" class="hud-stunt-banner hidden">
          <span id="gh-stunt-text" class="font-display text-amber" style="font-size: 13px; font-weight: 800; letter-spacing: 0.1em;"></span>
        </div>

        <div class="hud-right-actions">
          <button type="button" data-gh-action="camera" class="hud-action-btn" title="Switch Camera (C)">
            ${iconSvg('camera', 'icon icon-md text-amber')}
            <span id="gh-cam-label" style="display: none;">${escapeHtml(CAMERA_LABELS[cameraMode])}</span>
          </button>
          <button type="button" data-gh-action="mute" class="hud-action-btn" title="Toggle Sound">
            <span id="gh-mute-icon">${muted ? iconSvg('volumeOff', 'icon icon-md text-red') : iconSvg('volumeOn', 'icon icon-md text-emerald')}</span>
          </button>
          <button type="button" data-gh-action="settings" class="hud-action-btn" title="Settings">
            ${iconSvg('settings', 'icon icon-md text-soft')}
          </button>
          <button type="button" data-gh-action="pause" class="hud-action-btn" title="Pause (Esc)">
            ${iconSvg('pause', 'icon icon-md text-amber')}
          </button>
        </div>
      </div>

      <div class="nitro-gauge-wrap">
        <div class="nitro-track">
          <div id="gh-nitro-fill" class="nitro-fill" style="height: 96%;"></div>
        </div>
        <div class="nitro-flame-badge">
          <span id="gh-nitro-flame">${iconSvg('flame', 'icon icon-sm text-emerald')}</span>
        </div>
      </div>

      <div class="hud-bottombar">
        ${
          !isTouch
            ? `
          <div class="hud-desktop-controls">
            <button type="button" id="gh-fire-btn" class="hud-fire-btn">
              ${iconSvg('zap', 'icon icon-sm')}
              PULSE (${escapeHtml(formatKeyCode(keyBindings.weaponFire))})
            </button>
            <button type="button" data-gh-stunt="jump" class="hud-stunt-btn">JUMP (${escapeHtml(formatKeyCode(keyBindings.jump))})</button>
            <button type="button" data-gh-stunt="front_flip" class="hud-stunt-btn">F-FLIP (${escapeHtml(formatKeyCode(keyBindings.frontFlip))})</button>
            <button type="button" data-gh-stunt="back_flip" class="hud-stunt-btn">B-FLIP (${escapeHtml(formatKeyCode(keyBindings.backFlip))})</button>
            <button type="button" data-gh-stunt="barrel_roll" class="hud-stunt-btn">ROLL (${escapeHtml(formatKeyCode(keyBindings.barrelRoll))})</button>
            <button type="button" data-gh-stunt="reset" class="hud-reset-btn">
              ${iconSvg('rotateCcw', 'icon icon-sm')}
              ${escapeHtml(formatKeyCode(keyBindings.resetCar))}
            </button>
          </div>
        `
            : '<div></div>'
        }

        <div class="hud-speedo-box ${isTouch ? 'touch-pinned' : ''}">
          <div class="col-gap-1" style="align-items: flex-end;">
            <span id="gh-weapon-name" class="text-sky-soft" style="font-size: 10px; font-weight: 700; letter-spacing: 0.08em;">${escapeHtml(carSpec.weapon.name)}</span>
            <div class="weapon-meter-track">
              <div id="gh-weapon-energy" class="weapon-meter-fill" style="width: 100%;"></div>
            </div>
          </div>
          <div class="hud-divider-v"></div>
          <div class="col-gap-1" style="align-items: flex-end; gap: 1px;">
            <span id="gh-speed" class="font-display speed-num tabular-nums">0</span>
            <span class="text-muted" style="font-size: 10px; font-weight: 700; letter-spacing: 0.14em;">KM/H</span>
          </div>
          <div class="hud-divider-v"></div>
          <div class="col-gap-1" style="align-items: center; gap: 1px;">
            <span id="gh-gear" class="font-display gear-num tabular-nums">N</span>
            <span class="text-muted" style="font-size: 9px; font-weight: 700; letter-spacing: 0.14em;">GEAR</span>
          </div>
        </div>
      </div>

      ${
        !isTouch
          ? `
        <div class="hud-hint-strip">
          ${escapeHtml(formatKeyCode(keyBindings.accelerate))}/${escapeHtml(formatKeyCode(keyBindings.brake))}/${escapeHtml(formatKeyCode(keyBindings.steerLeft))}/${escapeHtml(formatKeyCode(keyBindings.steerRight))} Drive · ${escapeHtml(formatKeyCode(keyBindings.handbrake))} Drift · ${escapeHtml(formatKeyCode(keyBindings.nitro))} Nitro · ${escapeHtml(formatKeyCode(keyBindings.weaponFire))}/Click Pulse · ${escapeHtml(formatKeyCode(keyBindings.weaponAim))} Lock · C Cam · Esc Pause
        </div>
      `
          : ''
      }
    `;

    // Show camera label on md+ screens cleanly
    const camLabel = container.querySelector('#gh-cam-label');
    if (camLabel && window.innerWidth >= 768) {
      camLabel.style.display = 'inline';
    }

    // Wire events once per DOM build
    container.querySelector('[data-gh-action="camera"]')?.addEventListener('click', callbacks.onCycleCamera);
    container.querySelector('[data-gh-action="mute"]')?.addEventListener('click', callbacks.onToggleMute);
    container.querySelector('[data-gh-action="settings"]')?.addEventListener('click', callbacks.onOpenSettings);
    container.querySelector('[data-gh-action="pause"]')?.addEventListener('click', callbacks.onPause);

    const fireBtn = container.querySelector('#gh-fire-btn');
    if (fireBtn) {
      fireBtn.addEventListener('pointerdown', () => callbacks.onSetFireHeld(true));
      fireBtn.addEventListener('pointerup', () => callbacks.onSetFireHeld(false));
      fireBtn.addEventListener('pointerleave', () => callbacks.onSetFireHeld(false));
    }

    container.querySelectorAll('[data-gh-stunt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onTriggerStunt(btn.getAttribute('data-gh-stunt'));
      });
    });

    refs = {
      speedLines: container.querySelector('#gh-speed-lines'),
      crosshairRing: container.querySelector('#gh-crosshair-ring'),
      hitMarker: container.querySelector('#gh-hit-marker'),
      targetHpBar: container.querySelector('#gh-target-hp-bar'),
      targetHpFill: container.querySelector('#gh-target-hp-fill'),
      totalScore: container.querySelector('#gh-total-score'),
      coins: container.querySelector('#gh-coins'),
      level: container.querySelector('#gh-level'),
      timer: container.querySelector('#gh-timer'),
      gatesSep: container.querySelector('#gh-gates-sep'),
      gates: container.querySelector('#gh-gates'),
      kills: container.querySelector('#gh-kills'),
      driftCard: container.querySelector('#gh-drift-card'),
      driftScore: container.querySelector('#gh-drift-score'),
      driftMult: container.querySelector('#gh-drift-mult'),
      stuntBanner: container.querySelector('#gh-stunt-banner'),
      stuntText: container.querySelector('#gh-stunt-text'),
      camLabel: container.querySelector('#gh-cam-label'),
      muteIcon: container.querySelector('#gh-mute-icon'),
      nitroFill: container.querySelector('#gh-nitro-fill'),
      nitroFlame: container.querySelector('#gh-nitro-flame'),
      weaponName: container.querySelector('#gh-weapon-name'),
      weaponEnergy: container.querySelector('#gh-weapon-energy'),
      speed: container.querySelector('#gh-speed'),
      gear: container.querySelector('#gh-gear'),
    };
  }

  function update(params) {
    const { hud, progress, selectedCarId, controlMode, keyBindings, showCrosshair, muted } = params;
    const configKey = [
      selectedCarId,
      controlMode,
      showCrosshair ? '1' : '0',
      hud.gameMode,
      JSON.stringify(keyBindings),
    ].join('|');

    if (configKey !== lastConfigKey || !refs) {
      lastConfigKey = configKey;
      buildMarkup({
        selectedCarId,
        controlMode,
        keyBindings,
        showCrosshair,
        muted,
        gameMode: hud.gameMode,
        cameraMode: hud.cameraMode,
      });
    }

    if (!refs) return;

    const showSpeedLines = hud.isBoosting && hud.speedKmh > 65;
    toggleHidden(refs.speedLines, !showSpeedLines);

    if (refs.crosshairRing) {
      refs.crosshairRing.classList.toggle('aiming', Boolean(hud.isAiming));
      refs.crosshairRing.classList.toggle(
        'locked',
        !hud.isAiming && hud.activeTargetHpRatio !== null
      );
    }
    toggleHidden(refs.hitMarker, !(hud.hitMarkerTimer > 0));

    if (refs.targetHpBar && refs.targetHpFill) {
      const hasTarget = hud.activeTargetHpRatio !== null;
      toggleHidden(refs.targetHpBar, !hasTarget);
      if (hasTarget) {
        const r = hud.activeTargetHpRatio;
        refs.targetHpFill.style.width = `${Math.max(4, r * 100)}%`;
        refs.targetHpFill.style.backgroundColor =
          r > 0.55 ? '#22c55e' : r > 0.25 ? '#f59e0b' : '#ef4444';
      }
    }

    if (refs.totalScore) refs.totalScore.textContent = hud.totalScore.toLocaleString();
    if (refs.coins) refs.coins.textContent = progress.goldCoins.toLocaleString();
    if (refs.level) refs.level.textContent = String(progress.level);

    if (refs.timer) {
      refs.timer.textContent = `${hud.timeRemaining}s`;
      refs.timer.style.color = hud.timeRemaining <= 15 ? '#f87171' : '#ffffff';
    }

    const showGates = hud.checkpointsTotal > 0;
    toggleHidden(refs.gatesSep, !showGates);
    toggleHidden(refs.gates, !showGates);
    if (refs.gates && showGates) {
      refs.gates.textContent = `${hud.checkpointsPassed}/${hud.checkpointsTotal} GATES`;
    }

    if (refs.kills) refs.kills.textContent = `${hud.targetsDestroyedThisRun} BEACONS`;

    const showDrift = hud.isDrifting || hud.driftScore > 0;
    toggleHidden(refs.driftCard, !showDrift);
    if (showDrift) {
      if (refs.driftScore) refs.driftScore.textContent = `+${hud.driftScore.toLocaleString()}`;
      if (refs.driftMult) refs.driftMult.textContent = `x${hud.driftMultiplier}`;
    }

    toggleHidden(refs.stuntBanner, !hud.stuntBanner);
    if (hud.stuntBanner && refs.stuntText) {
      refs.stuntText.textContent = hud.stuntBanner;
    }

    if (refs.camLabel) {
      refs.camLabel.textContent = CAMERA_LABELS[hud.cameraMode];
      refs.camLabel.style.display = window.innerWidth >= 768 ? 'inline' : 'none';
    }

    if (refs.muteIcon) {
      const targetKey = muted ? 'off' : 'on';
      if (refs.muteIcon.dataset.state !== targetKey) {
        refs.muteIcon.dataset.state = targetKey;
        refs.muteIcon.innerHTML = muted
          ? iconSvg('volumeOff', 'icon icon-md text-red')
          : iconSvg('volumeOn', 'icon icon-md text-emerald');
      }
    }

    if (refs.nitroFill) {
      refs.nitroFill.style.height = `${Math.max(4, hud.nitro * 0.96)}%`;
      refs.nitroFill.style.background = hud.isBoosting
        ? 'linear-gradient(to top, #0284c7, #38bdf8, #f97316)'
        : 'linear-gradient(to top, #16a34a, #22c55e, #84cc16)';
    }

    if (refs.nitroFlame) {
      const fKey = hud.isBoosting ? 'boost' : 'idle';
      if (refs.nitroFlame.dataset.state !== fKey) {
        refs.nitroFlame.dataset.state = fKey;
        refs.nitroFlame.innerHTML = hud.isBoosting
          ? iconSvg('flame', 'icon icon-sm text-sky')
          : iconSvg('flame', 'icon icon-sm text-emerald');
      }
    }

    if (refs.weaponName) refs.weaponName.textContent = hud.weaponName;
    if (refs.weaponEnergy) refs.weaponEnergy.style.width = `${hud.weaponEnergy}%`;
    if (refs.speed) refs.speed.textContent = String(hud.speedKmh);
    if (refs.gear) refs.gear.textContent = String(hud.gear);
  }

  function reset() {
    lastConfigKey = '';
    refs = null;
    container.innerHTML = '';
  }

  return { update, reset };
}
