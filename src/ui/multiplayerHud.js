import {
  CAMERA_LABELS,
  CAR_SPECS,
  MP_CONSTANTS,
  formatKeyCode,
} from '../constants/gameData';
import { iconSvg } from './icons.js';
import { escapeHtml, toggleHidden } from './utils.js';

export function updateWorldOverlays(container, nameplates, damagePopups) {
  if (nameplates.length === 0 && damagePopups.length === 0) {
    if (container.childElementCount > 0) {
      container.innerHTML = '';
    }
    container.classList.add('hidden');
    return;
  }

  container.classList.remove('hidden');

  const platesHtml = nameplates
    .map((item) => {
      const hpPct = Math.max(0, Math.min(100, (item.hp / item.maxHp) * 100));
      const hpColor = hpPct > 55 ? '#22c55e' : hpPct > 25 ? '#f59e0b' : '#ef4444';
      const pips = [0, 1, 2, 3]
        .map(
          (idx) =>
            `<span style="height:6px;width:12px;border-radius:2px;background:${
              idx < item.livesRemaining ? '#fbbf24' : '#404040'
            };"></span>`
        )
        .join('');

      return `
        <div class="nameplate-item" style="transform: translate3d(${item.screenX}px, ${item.screenY}px, 0) translate(-50%, -100%) scale(${item.scale});">
          <div class="row-gap-1" style="white-space: nowrap;">
            <span class="font-display" style="font-size:11px;font-weight:800;letter-spacing:0.04em;color:#fff;">${escapeHtml(item.name)}</span>
            ${item.shieldActive ? iconSvg('shield', 'icon icon-xs text-sky') : ''}
          </div>
          <div style="font-size:9px;font-weight:600;letter-spacing:0.06em;color:#a3a3a3;">
            ${escapeHtml(item.carName)} · ${item.hp} SHLD
          </div>
          <div style="margin-top:2px;height:6px;width:100%;overflow:hidden;border-radius:999px;background:#262626;">
            <div style="height:100%;width:${hpPct}%;background:${hpColor};"></div>
          </div>
          <div class="row-gap-1" style="margin-top:4px;">${pips}</div>
        </div>
      `;
    })
    .join('');

  const popupsHtml = damagePopups
    .map((p) => {
      const shadow = p.isMissile
        ? '0 2px 6px rgba(0,0,0,0.95), 0 0 10px rgba(251,191,36,0.85)'
        : '0 2px 4px rgba(0,0,0,0.95), 0 0 2px #000';
      const color = p.isMissile ? '#fde047' : '#38bdf8';
      const fontSize = p.isMissile ? '19px' : '15px';
      return `
        <div class="damage-popup-item font-display tabular-nums" style="transform: translate3d(${p.screenX}px, ${p.screenY}px, 0) translate(-50%, -100%) scale(${p.scale}); opacity: ${p.opacity}; text-shadow: ${shadow}; color: ${color}; font-size: ${fontSize};">
          ⚡${p.amount}
        </div>
      `;
    })
    .join('');

  container.innerHTML = `${platesHtml}${popupsHtml}`;
}

export function createMultiplayerHudController(container, callbacks) {
  let lastConfigKey = '';
  let refs = null;

  function buildMarkup(state) {
    const {
      selectedCarId,
      controlMode,
      keyBindings,
      showCrosshair,
      muted,
      cameraMode,
    } = state;

    const carSpec = CAR_SPECS.find((c) => c.id === selectedCarId) ?? CAR_SPECS[0];
    const isTouch = controlMode === 'touch';

    container.innerHTML = `
      <div id="mp-damage-vignette" class="damage-vignette-fx hidden"></div>

      ${
        showCrosshair
          ? `
        <div id="mp-crosshair-wrap" class="hud-crosshair-wrap">
          <div id="mp-crosshair-ring" class="hud-crosshair-ring">
            <div class="hud-crosshair-dot"></div>
            <div id="mp-hit-marker" class="hud-hit-marker font-display hidden">✕</div>
          </div>
          <div id="mp-target-hp-bar" class="target-hp-bar hidden">
            <div id="mp-target-hp-fill" class="target-hp-fill"></div>
          </div>
        </div>
      `
          : ''
      }

      <div class="hud-topbar">
        <div class="hud-left-col">
          <div class="mp-player-card">
            <div class="row-gap-2 flex-wrap">
              <span id="mp-local-name" class="font-display text-amber" style="font-size: 13px; font-weight: 900;">PLAYER</span>
              <span class="text-muted" style="font-size: 11px; font-weight: 700;">· ${escapeHtml(carSpec.name)}</span>
              <span id="mp-shield-badge" class="badge-tag badge-sky hidden">
                ${iconSvg('shield', 'icon icon-xs')}
                <span id="mp-shield-text">SHIELD 0.0s</span>
              </span>
            </div>

            <div class="row-gap-2" style="margin-top: 6px;">
              <div class="mp-hp-track">
                <div id="mp-hp-fill" class="mp-hp-fill" style="width: 100%; background: #22c55e;"></div>
              </div>
              <span id="mp-hp-text" class="font-display tabular-nums" style="font-size: 12px; font-weight: 900;">200 / 200 SHIELD</span>
            </div>

            <div class="row-gap-3" style="margin-top: 6px; font-size: 12px; font-weight: 700;">
              <div class="row-gap-1">
                <span class="text-muted" style="font-size: 10px;">ROUNDS:</span>
                <span id="mp-lives-hearts" class="row-gap-1"></span>
              </div>
              <div class="row-gap-1 text-amber-soft">
                ${iconSvg('zap', 'icon icon-sm text-sky')}
                <span id="mp-elims" class="tabular-nums">0 TAGS</span>
              </div>
            </div>
          </div>

          <div class="mp-roster-box">
            <div class="row-between" style="padding: 0 8px 2px; font-size: 9px; font-weight: 800; letter-spacing: 0.1em; color: #a3a3a3;">
              <span>DRIVERS</span>
              <span>TYPE / RNDS / SHLD</span>
            </div>
            <div id="mp-roster-list" class="col-gap-1"></div>
          </div>
        </div>

        <div class="col-gap-1" style="align-items: center;">
          <div class="hud-chip" style="gap: 12px; padding: 6px 16px; border-radius: 12px;">
            <span id="mp-timer" class="font-display tabular-nums">00:00</span>
            <span style="color: #525252;">|</span>
            <span id="mp-active-count" class="font-display text-emerald tabular-nums">4/4 ACTIVE</span>
          </div>
          <div id="mp-combat-banner" class="hud-stunt-banner hidden" style="position: static; transform: none;">
            <span id="mp-combat-banner-text" class="font-display text-amber" style="font-size: 12px; font-weight: 800; letter-spacing: 0.06em;"></span>
          </div>
        </div>

        <div class="hud-right-actions">
          <div id="mp-conn-chip" class="hud-chip" style="border-color: rgba(52, 211, 153, 0.4); color: #6ee7b7;">
            ${iconSvg('wifi', 'icon icon-sm')}
            <span id="mp-ping-text" class="tabular-nums">LIVE</span>
          </div>
          <button type="button" data-mp-action="camera" class="hud-action-btn" title="Switch Camera (C)">
            ${iconSvg('camera', 'icon icon-md text-amber')}
            <span id="mp-cam-label" style="display: none;">${escapeHtml(CAMERA_LABELS[cameraMode])}</span>
          </button>
          <button type="button" data-mp-action="mute" class="hud-action-btn" title="Toggle Sound">
            <span id="mp-mute-icon">${muted ? iconSvg('volumeOff', 'icon icon-md text-red') : iconSvg('volumeOn', 'icon icon-md text-emerald')}</span>
          </button>
          <button type="button" data-mp-action="settings" class="hud-action-btn" title="Settings">
            ${iconSvg('settings', 'icon icon-md text-soft')}
          </button>
          <button type="button" data-mp-action="pause" class="hud-action-btn" title="Pause (Esc)">
            ${iconSvg('pause', 'icon icon-md text-amber')}
          </button>
        </div>
      </div>

      <div id="mp-knockout-overlay" class="mp-knockout-overlay hidden">
        <div id="mp-knockout-card" class="mp-knockout-card"></div>
      </div>

      <div class="nitro-gauge-wrap">
        <div class="nitro-track">
          <div id="mp-nitro-fill" class="nitro-fill" style="height: 96%;"></div>
        </div>
        <div class="nitro-flame-badge">
          <span id="mp-nitro-flame">${iconSvg('flame', 'icon icon-sm text-emerald')}</span>
        </div>
      </div>

      ${
        isTouch
          ? `
        <div id="mp-mobile-missile-wrap" class="mp-missile-mobile-wrap">
          <div id="mp-mobile-autolock" class="hud-chip hidden" style="border-radius: 999px; border-color: rgba(251, 191, 36, 0.5); font-size: 10px; color: #fcd34d;"></div>
          <button type="button" id="mp-mobile-missile-btn" class="mp-missile-btn ready">
            ${iconSvg('zap', 'icon icon-md')}
            <div class="col-gap-1" style="align-items: flex-start; gap: 3px; line-height: 1;">
              <span id="mp-mobile-missile-label" class="font-display" style="font-size: 12px; font-weight: 900;">SURGE POD</span>
              <div id="mp-mobile-missile-pips" class="row-gap-1"></div>
            </div>
            <div id="mp-mobile-reload-strip" class="missile-reload-strip hidden">
              <div id="mp-mobile-reload-fill" class="missile-reload-fill"></div>
            </div>
          </button>
        </div>
      `
          : ''
      }

      <div class="hud-bottombar">
        ${
          !isTouch
            ? `
          <div id="mp-desktop-controls" class="hud-desktop-controls">
            <div id="mp-desktop-autolock" class="hud-chip" style="font-size: 11px; font-weight: 800;">
              ${iconSvg('zap', 'icon icon-sm text-emerald')}
              <span id="mp-desktop-autolock-text">AUTO-TAG READY</span>
            </div>
            <button type="button" id="mp-desktop-missile-btn" class="mp-missile-btn ready">
              ${iconSvg('zap', 'icon icon-sm')}
              <span id="mp-desktop-missile-label">SURGE POD</span>
              <div id="mp-desktop-missile-pips" class="row-gap-1"></div>
              <span id="mp-desktop-missile-count" class="tabular-nums" style="font-size: 10px;">3/3</span>
              <div id="mp-desktop-reload-strip" class="missile-reload-strip hidden">
                <div id="mp-desktop-reload-fill" class="missile-reload-fill"></div>
              </div>
            </button>
            <button type="button" data-mp-stunt="jump" class="hud-stunt-btn">JUMP (${escapeHtml(formatKeyCode(keyBindings.jump))})</button>
            <button type="button" data-mp-stunt="front_flip" class="hud-stunt-btn">F-FLIP (${escapeHtml(formatKeyCode(keyBindings.frontFlip))})</button>
            <button type="button" data-mp-stunt="barrel_roll" class="hud-stunt-btn">ROLL (${escapeHtml(formatKeyCode(keyBindings.barrelRoll))})</button>
            <button type="button" data-mp-stunt="reset" class="hud-reset-btn">
              ${iconSvg('rotateCcw', 'icon icon-sm')}
              ${escapeHtml(formatKeyCode(keyBindings.resetCar))}
            </button>
          </div>
        `
            : '<div></div>'
        }

        <div class="hud-speedo-box ${isTouch ? 'touch-pinned' : ''}">
          <div class="col-gap-1" style="align-items: flex-end;">
            <span id="mp-weapon-name" class="text-sky-soft" style="font-size: 10px; font-weight: 700; letter-spacing: 0.08em;">${escapeHtml(carSpec.weapon.name)}</span>
            <div class="weapon-meter-track">
              <div id="mp-weapon-energy" class="weapon-meter-fill" style="width: 100%;"></div>
            </div>
          </div>
          <div class="hud-divider-v"></div>
          <div class="col-gap-1" style="align-items: flex-end; gap: 1px;">
            <span id="mp-speed" class="font-display speed-num tabular-nums">0</span>
            <span class="text-muted" style="font-size: 10px; font-weight: 700; letter-spacing: 0.14em;">KM/H</span>
          </div>
          <div class="hud-divider-v"></div>
          <div class="col-gap-1" style="align-items: center; gap: 1px;">
            <span id="mp-gear" class="font-display gear-num tabular-nums">N</span>
            <span class="text-muted" style="font-size: 9px; font-weight: 700; letter-spacing: 0.14em;">GEAR</span>
          </div>
        </div>
      </div>
    `;

    const camLabel = container.querySelector('#mp-cam-label');
    if (camLabel && window.innerWidth >= 768) {
      camLabel.style.display = 'inline';
    }

    container.querySelector('[data-mp-action="camera"]')?.addEventListener('click', callbacks.onCycleCamera);
    container.querySelector('[data-mp-action="mute"]')?.addEventListener('click', callbacks.onToggleMute);
    container.querySelector('[data-mp-action="settings"]')?.addEventListener('click', callbacks.onOpenSettings);
    container.querySelector('[data-mp-action="pause"]')?.addEventListener('click', callbacks.onPause);

    container.querySelectorAll('[data-mp-stunt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onTriggerStunt(btn.getAttribute('data-mp-stunt'));
      });
    });

    const mobileMissileWrap = container.querySelector('#mp-mobile-missile-wrap');
    if (mobileMissileWrap) {
      mobileMissileWrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    const desktopControls = container.querySelector('#mp-desktop-controls');
    if (desktopControls) {
      desktopControls.addEventListener('pointerdown', (e) => e.stopPropagation());
    }

    container.querySelector('#mp-mobile-missile-btn')?.addEventListener('click', callbacks.onLaunchMissile);
    container.querySelector('#mp-desktop-missile-btn')?.addEventListener('click', callbacks.onLaunchMissile);

    refs = {
      damageVignette: container.querySelector('#mp-damage-vignette'),
      crosshairWrap: container.querySelector('#mp-crosshair-wrap'),
      crosshairRing: container.querySelector('#mp-crosshair-ring'),
      hitMarker: container.querySelector('#mp-hit-marker'),
      targetHpBar: container.querySelector('#mp-target-hp-bar'),
      targetHpFill: container.querySelector('#mp-target-hp-fill'),
      localName: container.querySelector('#mp-local-name'),
      shieldBadge: container.querySelector('#mp-shield-badge'),
      shieldText: container.querySelector('#mp-shield-text'),
      hpFill: container.querySelector('#mp-hp-fill'),
      hpText: container.querySelector('#mp-hp-text'),
      livesHearts: container.querySelector('#mp-lives-hearts'),
      elims: container.querySelector('#mp-elims'),
      rosterList: container.querySelector('#mp-roster-list'),
      timer: container.querySelector('#mp-timer'),
      activeCount: container.querySelector('#mp-active-count'),
      combatBanner: container.querySelector('#mp-combat-banner'),
      combatBannerText: container.querySelector('#mp-combat-banner-text'),
      connChip: container.querySelector('#mp-conn-chip'),
      pingText: container.querySelector('#mp-ping-text'),
      camLabel: container.querySelector('#mp-cam-label'),
      muteIcon: container.querySelector('#mp-mute-icon'),
      knockoutOverlay: container.querySelector('#mp-knockout-overlay'),
      knockoutCard: container.querySelector('#mp-knockout-card'),
      nitroFill: container.querySelector('#mp-nitro-fill'),
      nitroFlame: container.querySelector('#mp-nitro-flame'),
      mobileMissileWrap,
      mobileAutoLock: container.querySelector('#mp-mobile-autolock'),
      mobileMissileBtn: container.querySelector('#mp-mobile-missile-btn'),
      mobileMissileLabel: container.querySelector('#mp-mobile-missile-label'),
      mobileMissilePips: container.querySelector('#mp-mobile-missile-pips'),
      mobileReloadStrip: container.querySelector('#mp-mobile-reload-strip'),
      mobileReloadFill: container.querySelector('#mp-mobile-reload-fill'),
      desktopControls,
      desktopAutoLock: container.querySelector('#mp-desktop-autolock'),
      desktopAutoLockText: container.querySelector('#mp-desktop-autolock-text'),
      desktopMissileBtn: container.querySelector('#mp-desktop-missile-btn'),
      desktopMissileLabel: container.querySelector('#mp-desktop-missile-label'),
      desktopMissilePips: container.querySelector('#mp-desktop-missile-pips'),
      desktopMissileCount: container.querySelector('#mp-desktop-missile-count'),
      desktopReloadStrip: container.querySelector('#mp-desktop-reload-strip'),
      desktopReloadFill: container.querySelector('#mp-desktop-reload-fill'),
      weaponName: container.querySelector('#mp-weapon-name'),
      weaponEnergy: container.querySelector('#mp-weapon-energy'),
      speed: container.querySelector('#mp-speed'),
      gear: container.querySelector('#mp-gear'),
    };
  }

  function update(params) {
    const {
      hud,
      world,
      localPlayerId,
      connectionStatus,
      pingMs,
      damageFlashTimer,
      combatBanner,
      selectedCarId,
      controlMode,
      keyBindings,
      showCrosshair,
      muted,
      autoTargetName,
    } = params;

    const configKey = [
      selectedCarId,
      controlMode,
      showCrosshair ? '1' : '0',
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
        cameraMode: hud.cameraMode,
      });
    }

    if (!refs) return;

    const localP = world?.participants.find((p) => p.id === localPlayerId) ?? null;
    const opponents = world?.participants.filter((p) => p.id !== localPlayerId) ?? [];

    const hp = localP ? localP.hp : 200;
    const maxHp = localP ? localP.maxHp : 200;
    const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    const lives = localP ? localP.livesRemaining : 4;
    const elims = localP ? localP.eliminations : 0;
    const isAlive = localP ? localP.alive : true;
    const isEliminated = localP ? localP.eliminated : false;
    const shieldSec = localP ? localP.shieldTimer : 0;
    const respawnSec = localP ? localP.respawnTimer : 0;

    const missileAmmo = localP ? localP.missileAmmo : MP_CONSTANTS.MISSILE_MAX_AMMO;
    const missileMaxAmmo = localP ? localP.missileMaxAmmo : MP_CONSTANTS.MISSILE_MAX_AMMO;
    const missileCooldown = localP ? localP.missileCooldown : 0;
    const missileReloadProgress = localP ? localP.missileReloadProgress : 1;
    const canLaunchMissile = isAlive && !isEliminated && missileAmmo > 0 && missileCooldown <= 0;

    toggleHidden(refs.damageVignette, !(damageFlashTimer > 0));
    toggleHidden(refs.crosshairWrap, !(showCrosshair && isAlive && !isEliminated));

    if (refs.crosshairRing) {
      refs.crosshairRing.classList.toggle('aiming', Boolean(hud.isAiming));
      refs.crosshairRing.classList.toggle(
        'locked',
        !hud.isAiming && hud.activeTargetHpRatio !== null
      );
    }
    toggleHidden(refs.hitMarker, !(hud.hitMarkerTimer > 0));

    if (refs.targetHpBar && refs.targetHpFill) {
      const hasTgt = hud.activeTargetHpRatio !== null;
      toggleHidden(refs.targetHpBar, !hasTgt);
      if (hasTgt) {
        const r = hud.activeTargetHpRatio;
        refs.targetHpFill.style.width = `${Math.max(4, r * 100)}%`;
        refs.targetHpFill.style.backgroundColor =
          r > 0.55 ? '#22c55e' : r > 0.25 ? '#f59e0b' : '#ef4444';
      }
    }

    if (refs.localName) refs.localName.textContent = localP?.name ?? 'PLAYER';
    const shieldVis = shieldSec > 0 && isAlive;
    toggleHidden(refs.shieldBadge, !shieldVis);
    if (shieldVis && refs.shieldText) {
      refs.shieldText.textContent = `SHIELD ${shieldSec.toFixed(1)}s`;
    }

    if (refs.hpFill) {
      refs.hpFill.style.width = `${hpPct}%`;
      refs.hpFill.style.backgroundColor =
        hpPct > 55 ? '#22c55e' : hpPct > 25 ? '#f59e0b' : '#ef4444';
    }
    if (refs.hpText) refs.hpText.textContent = `${hp} / ${maxHp} SHIELD`;

    if (refs.livesHearts && refs.livesHearts.dataset.lives !== String(lives)) {
      refs.livesHearts.dataset.lives = String(lives);
      refs.livesHearts.innerHTML = [0, 1, 2, 3]
        .map((idx) =>
          idx < lives
            ? iconSvg('shield', 'icon icon-sm text-sky')
            : iconSvg('shield', 'icon icon-sm text-muted')
        )
        .join('');
    }
    if (refs.elims) refs.elims.textContent = `${elims} TAGS`;

    if (refs.rosterList) {
      refs.rosterList.innerHTML = opponents
        .map((opp) => {
          const oppPct = Math.max(0, Math.min(100, (opp.hp / opp.maxHp) * 100));
          return `
            <div class="col-gap-1" style="border-radius:8px;padding:4px 8px;opacity:${opp.eliminated ? '0.45' : '1'};">
              <div class="row-between" style="font-size:10px;font-weight:700;flex-wrap:nowrap;">
                <span class="truncate">${escapeHtml(opp.name)}</span>
                <span class="row-gap-1 tabular-nums" style="flex-shrink:0;">
                  ${
                    opp.isBot
                      ? `<span class="badge-tag badge-sky" style="padding:1px 4px;font-size:9px;">${iconSvg('bot', 'icon icon-xs')} AI</span>`
                      : ''
                  }
                  <span class="text-amber-soft">${opp.eliminated ? 'SPEC' : `${opp.livesRemaining}⚡ · ${opp.hp}`}</span>
                </span>
              </div>
              <div style="height:4px;width:100%;overflow:hidden;border-radius:999px;background:#262626;">
                <div style="height:100%;width:${oppPct}%;background:${opp.eliminated ? '#52525b' : '#38bdf8'};"></div>
              </div>
            </div>
          `;
        })
        .join('');
    }

    const elapsedSec = world?.matchElapsedSec ?? 0;
    const mins = Math.floor(elapsedSec / 60);
    const secs = elapsedSec % 60;
    if (refs.timer) {
      refs.timer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    if (refs.activeCount) {
      refs.activeCount.textContent = `${world?.activeCount ?? 4}/4 ACTIVE`;
    }

    toggleHidden(refs.combatBanner, !combatBanner);
    if (combatBanner && refs.combatBannerText) {
      refs.combatBannerText.textContent = combatBanner;
    }

    if (refs.connChip) {
      refs.connChip.style.borderColor =
        connectionStatus === 'connected'
          ? 'rgba(52, 211, 153, 0.4)'
          : connectionStatus === 'local'
            ? 'rgba(56, 189, 248, 0.4)'
            : 'rgba(251, 191, 36, 0.4)';
      refs.connChip.style.color =
        connectionStatus === 'connected'
          ? '#6ee7b7'
          : connectionStatus === 'local'
            ? '#7dd3fc'
            : '#fcd34d';
    }
    if (refs.pingText) {
      refs.pingText.textContent =
        connectionStatus === 'local'
          ? 'AI ARENA'
          : pingMs > 0
            ? `${pingMs}ms`
            : 'LIVE';
    }

    if (refs.camLabel) {
      refs.camLabel.textContent = CAMERA_LABELS[hud.cameraMode];
      refs.camLabel.style.display = window.innerWidth >= 768 ? 'inline' : 'none';
    }

    if (refs.muteIcon) {
      const mKey = muted ? 'off' : 'on';
      if (refs.muteIcon.dataset.state !== mKey) {
        refs.muteIcon.dataset.state = mKey;
        refs.muteIcon.innerHTML = muted
          ? iconSvg('volumeOff', 'icon icon-md text-red')
          : iconSvg('volumeOn', 'icon icon-md text-emerald');
      }
    }

    toggleHidden(refs.knockoutOverlay, isAlive);
    if (!isAlive && refs.knockoutCard) {
      refs.knockoutCard.innerHTML = isEliminated
        ? `
          <div class="font-display text-sky" style="font-size:20px;font-weight:900;letter-spacing:0.06em;">OUT OF ROUNDS — SPECTATING</div>
          <p class="text-soft" style="margin:4px 0 0;font-size:12px;font-weight:600;">All 4 shield rounds completed · Watching remaining drivers...</p>
        `
        : `
          <div class="font-display text-amber" style="font-size:20px;font-weight:900;letter-spacing:0.06em;">SHIELD DEPLETED!</div>
          <p style="margin:4px 0 0;font-size:12px;font-weight:700;color:#e5e5e5;">
            Remaining Rounds: <span class="text-sky">${lives}</span> · Re-entering arena with fresh shield in
            <span class="font-display text-amber-soft tabular-nums">${respawnSec.toFixed(1)}s</span>
          </p>
        `;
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

    const aliveActive = isAlive && !isEliminated;
    const missilePipsHtml = (wide) =>
      Array.from({ length: missileMaxAmmo })
        .map(
          (_, idx) =>
            `<span style="height:${wide ? 6 : 8}px;width:${wide ? 12 : 6}px;border-radius:2px;background:${
              idx < missileAmmo ? '#fcd34d' : 'rgba(255,255,255,0.2)'
            };"></span>`
        )
        .join('');

    if (refs.mobileMissileWrap) {
      toggleHidden(refs.mobileMissileWrap, !aliveActive);
      if (aliveActive) {
        if (refs.mobileAutoLock) {
          toggleHidden(refs.mobileAutoLock, !autoTargetName);
          if (autoTargetName) {
            refs.mobileAutoLock.innerHTML = `${iconSvg('zap', 'icon icon-xs text-sky')} SCAN LOCK: ${escapeHtml(autoTargetName)}`;
          }
        }
        if (refs.mobileMissileBtn) {
          refs.mobileMissileBtn.disabled = !canLaunchMissile;
          refs.mobileMissileBtn.classList.toggle('ready', canLaunchMissile);
        }
        if (refs.mobileMissileLabel) {
          refs.mobileMissileLabel.textContent =
            missileCooldown > 0
              ? `SURGE ${missileCooldown.toFixed(1)}s`
              : missileAmmo <= 0
                ? 'RECHARGING'
                : 'SURGE POD';
        }
        if (refs.mobileMissilePips) {
          refs.mobileMissilePips.innerHTML = `${missilePipsHtml(true)}<span class="tabular-nums" style="margin-left:4px;font-size:9px;font-weight:800;">${missileAmmo}/${missileMaxAmmo}</span>`;
        }
        if (refs.mobileReloadStrip && refs.mobileReloadFill) {
          toggleHidden(refs.mobileReloadStrip, !(missileAmmo < missileMaxAmmo));
          refs.mobileReloadFill.style.width = `${Math.round(missileReloadProgress * 100)}%`;
        }
      }
    }

    if (refs.desktopControls) {
      toggleHidden(refs.desktopControls, !aliveActive);
      if (aliveActive) {
        if (refs.desktopAutoLock && refs.desktopAutoLockText) {
          refs.desktopAutoLock.style.borderColor = autoTargetName
            ? 'rgba(56, 189, 248, 0.75)'
            : 'rgba(255, 255, 255, 0.15)';
          refs.desktopAutoLock.style.background = autoTargetName
            ? 'rgba(12, 74, 110, 0.9)'
            : 'rgba(10, 12, 16, 0.88)';
          refs.desktopAutoLock.style.color = autoTargetName ? '#fde047' : '#6ee7b7';
          refs.desktopAutoLockText.textContent = autoTargetName
            ? `LOCKED: ${autoTargetName}`
            : 'AUTO-TAG READY';
        }
        if (refs.desktopMissileBtn) {
          refs.desktopMissileBtn.disabled = !canLaunchMissile;
          refs.desktopMissileBtn.classList.toggle('ready', canLaunchMissile);
          refs.desktopMissileBtn.title = autoTargetName
            ? `Launch Surge Pod at ${autoTargetName}`
            : 'Launch Surge Pod';
        }
        if (refs.desktopMissileLabel) {
          refs.desktopMissileLabel.textContent =
            missileCooldown > 0
              ? `SURGE (${missileCooldown.toFixed(1)}s)`
              : missileAmmo <= 0
                ? 'RECHARGING'
                : 'SURGE POD';
        }
        if (refs.desktopMissilePips) {
          refs.desktopMissilePips.innerHTML = missilePipsHtml(false);
        }
        if (refs.desktopMissileCount) {
          refs.desktopMissileCount.textContent = `${missileAmmo}/${missileMaxAmmo}`;
        }
        if (refs.desktopReloadStrip && refs.desktopReloadFill) {
          toggleHidden(refs.desktopReloadStrip, !(missileAmmo < missileMaxAmmo));
          refs.desktopReloadFill.style.width = `${Math.round(missileReloadProgress * 100)}%`;
        }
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
