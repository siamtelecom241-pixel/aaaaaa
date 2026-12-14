import {
  CAR_SPECS,
  GAME_MODES,
  MAP_CATALOG,
  PAINT_COLORS,
  STRIPE_COLORS,
  WEATHER_CATALOG,
  formatKeyCode,
  getWeaponUpgradeCost,
  sanitizePlayerName,
  xpForLevel,
} from '../constants/gameData';
import { iconSvg } from './icons.js';
import { escapeHtml, weatherLabelShort } from './utils.js';

export function createMainMenuController(container, callbacks) {
  let garageFeedback = null;
  const failedPreviews = {};
  let nameDraft = '';
  let nameInitialized = false;
  let lastSnapshot = null;

  function renderWeatherIcon(weatherId, cls = 'icon icon-md') {
    if (weatherId === 'snow') return iconSvg('snow', `${cls} text-sky-soft`);
    if (weatherId === 'night') return iconSvg('moon', `${cls} text-fuchsia`);
    return iconSvg('sun', `${cls} text-amber-soft`);
  }

  function commitPlayerName(state) {
    const clean = sanitizePlayerName(nameDraft);
    nameDraft = clean;
    if (clean !== state.settings.playerName) {
      callbacks.onUpdateSettings({ ...state.settings, playerName: clean });
    }
  }

  function bindNameInput(inputEl, state) {
    if (!inputEl) return;
    inputEl.value = nameDraft;
    inputEl.addEventListener('input', (e) => {
      const raw = e.target.value.replace(/[^a-zA-Z0-9 _.-]/g, '').slice(0, 16);
      nameDraft = raw;
      if (e.target.value !== raw) e.target.value = raw;
    });
    inputEl.addEventListener('blur', () => commitPlayerName(state));
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        commitPlayerName(state);
        inputEl.blur();
      }
    });
  }

  function render(state) {
    lastSnapshot = state;
    const {
      tab,
      settings,
      inspectedCarId,
      selectedMode,
      progress,
      isFullscreen,
      unlockBanner,
      androidStatus,
    } = state;

    if (!nameInitialized) {
      nameDraft = settings.playerName;
      nameInitialized = true;
    }

    const equippedCar = CAR_SPECS.find((c) => c.id === settings.selectedCar) ?? CAR_SPECS[0];
    const inspectedCar = CAR_SPECS.find((c) => c.id === inspectedCarId) ?? CAR_SPECS[0];
    const activeModeInfo = GAME_MODES.find((m) => m.id === selectedMode) ?? GAME_MODES[0];
    const activeMapInfo = MAP_CATALOG.find((m) => m.id === settings.selectedMap) ?? MAP_CATALOG[0];
    const activeWeatherInfo =
      WEATHER_CATALOG.find((w) => w.id === settings.selectedWeather) ?? WEATHER_CATALOG[0];

    const isInspectedUnlocked =
      inspectedCar.isFree || progress.unlockedCars.includes(inspectedCar.id);
    const isInspectedEquipped = settings.selectedCar === inspectedCar.id;
    const hasLevel = progress.level >= inspectedCar.unlockLevel;
    const hasCoins = progress.goldCoins >= inspectedCar.unlockCoins;

    const weaponLevel = progress.weaponLevels[inspectedCar.id] ?? 1;
    const weaponUpgradeCost = getWeaponUpgradeCost(weaponLevel);
    const canUpgradeWeapon = weaponLevel < 5 && progress.goldCoins >= weaponUpgradeCost;

    const currLvlXp = xpForLevel(progress.level);
    const nextLvlXp = xpForLevel(progress.level + 1);
    const xpSpan = Math.max(1, nextLvlXp - currLvlXp);
    const xpPct = Math.min(100, Math.round(((progress.xp - currLvlXp) / xpSpan) * 100));

    let bodyHtml = '';

    if (tab === 'main') {
      bodyHtml = `
        <div class="menu-main-bottom">
          <div class="menu-left-col">
            <div class="driver-input-box">
              ${iconSvg('user', 'icon icon-md text-amber')}
              <span class="driver-tag">DRIVER</span>
              <input id="mm-name-main" type="text" maxlength="16" placeholder="ENTER PLAYER NAME" class="driver-input" />
            </div>

            <button type="button" data-mm-act="play-1p" class="btn-play-1p">
              <div>
                <div class="font-display btn-play-title">SINGLE PLAYER</div>
                <div class="btn-play-sub">${escapeHtml(activeModeInfo.title)} · ${escapeHtml(equippedCar.name)}</div>
              </div>
              ${iconSvg('play', 'icon icon-lg')}
            </button>

            <button type="button" data-mm-act="play-mp" class="btn-play-mp">
              <div>
                <div class="font-display btn-play-title">PULSE TAG ARENA</div>
                <div class="btn-play-sub" style="color: #e0f2fe;">4-Driver Battle · ${escapeHtml(equippedCar.name)}</div>
              </div>
              ${iconSvg('users', 'icon icon-lg')}
            </button>

            <div class="arena-quick-card">
              <button type="button" data-mm-tab="maps" class="arena-quick-trigger">
                <div class="arena-thumb" id="mm-quick-map-thumb">
                  ${
                    !failedPreviews[activeMapInfo.id]
                      ? `<img src="${escapeHtml(activeMapInfo.previewImage)}" alt="${escapeHtml(activeMapInfo.name)}" referrerpolicy="no-referrer" data-mm-preview-id="${escapeHtml(activeMapInfo.id)}" />`
                      : iconSvg('map', 'icon icon-lg text-amber')
                  }
                </div>
                <div class="flex-1 min-w-0">
                  <div style="font-size: 9px; font-weight: 800; letter-spacing: 0.12em; color: #a3a3a3;">ARENA &amp; WEATHER</div>
                  <div class="font-display truncate" style="font-size: 12px; font-weight: 800; color: #fff;">${escapeHtml(activeMapInfo.name)}</div>
                  <div class="row-gap-1" style="margin-top: 2px; font-size: 10px; font-weight: 700; color: #d4d4d4;">
                    ${renderWeatherIcon(activeWeatherInfo.id, 'icon icon-xs')}
                    <span>${escapeHtml(activeWeatherInfo.name)}</span>
                  </div>
                </div>
                ${iconSvg('chevronRight', 'icon icon-md text-amber')}
              </button>

              <div class="weather-quick-row">
                ${WEATHER_CATALOG.map(
                  (w) => `
                  <button type="button" data-mm-weather="${escapeHtml(w.id)}" class="weather-quick-btn ${settings.selectedWeather === w.id ? 'active' : ''}">
                    ${renderWeatherIcon(w.id, 'icon icon-xs')}
                    <span>${weatherLabelShort(w.id)}</span>
                  </button>
                `
                ).join('')}
              </div>
            </div>

            <div class="menu-nav-grid">
              <button type="button" data-mm-tab="cars" class="menu-nav-btn">
                ${iconSvg('car', 'icon icon-md text-amber')}
                CAR GARAGE
              </button>
              <button type="button" data-mm-tab="maps" class="menu-nav-btn">
                ${iconSvg('map', 'icon icon-md text-cyan')}
                MAPS &amp; WEATHER
              </button>
              <button type="button" data-mm-tab="modes" class="menu-nav-btn">
                ${iconSvg('flag', 'icon icon-md text-emerald')}
                1P MODES
              </button>
              <button type="button" data-mm-act="settings" class="menu-nav-btn">
                ${iconSvg('settings', 'icon icon-md text-soft')}
                SETTINGS
              </button>
            </div>
          </div>

          <div class="menu-right-col">
            <button type="button" data-mm-tab="cars" class="btn-pill-glass text-sky-soft" style="padding: 6px 14px; font-size: 11px; font-weight: 800;">
              ${iconSvg('palette', 'icon icon-sm')}
              CUSTOMIZE PAINT &amp; STRIPES
            </button>
            <div class="key-hint-pill">
              ${
                settings.controlMode === 'touch'
                  ? 'Touch Controls Active · Choose Single Player or Pulse Tag Arena'
                  : `${escapeHtml(formatKeyCode(settings.keyBindings.accelerate))}/${escapeHtml(formatKeyCode(settings.keyBindings.steerLeft))}/${escapeHtml(formatKeyCode(settings.keyBindings.brake))}/${escapeHtml(formatKeyCode(settings.keyBindings.steerRight))} Drive · ${escapeHtml(formatKeyCode(settings.keyBindings.handbrake))} Drift · ${escapeHtml(formatKeyCode(settings.keyBindings.nitro))} Nitro · ${escapeHtml(formatKeyCode(settings.keyBindings.weaponFire))} Pulse`
              }
            </div>
          </div>
        </div>
      `;
    } else if (tab === 'cars') {
      const statBars = [
        { label: 'SPEED', val: inspectedCar.stats.speed, color: '#38bdf8' },
        { label: 'ACCEL', val: inspectedCar.stats.acceleration, color: '#22c55e' },
        { label: 'DRIFT', val: inspectedCar.stats.drift, color: '#f59e0b' },
        { label: 'PULSE POWER', val: inspectedCar.stats.firepower, color: '#38bdf8' },
      ];

      bodyHtml = `
        <div class="garage-drag-surface" id="mm-garage-drag"></div>
        <div class="garage-wrap">
          <div class="orbit-toolbar">
            <span class="text-muted" style="font-size: 10px; font-weight: 700; letter-spacing: 0.08em; margin-right: 4px;">DRAG CAR OR USE:</span>
            <button type="button" data-mm-orbit="-0.45,0" class="orbit-btn">${iconSvg('rotateCcw', 'icon icon-sm text-amber')} LEFT</button>
            <button type="button" data-mm-orbit="0.45,0" class="orbit-btn">${iconSvg('rotateCw', 'icon icon-sm text-amber')} RIGHT</button>
            <button type="button" data-mm-orbit="0,-0.6" class="orbit-btn">${iconSvg('zoomIn', 'icon icon-sm text-sky')} IN</button>
            <button type="button" data-mm-orbit="0,0.6" class="orbit-btn">${iconSvg('zoomOut', 'icon icon-sm text-sky')} OUT</button>
            <button type="button" data-mm-act="orbit-reset" class="orbit-btn text-soft">AUTO SPIN</button>
          </div>

          <div class="garage-dock">
            <div class="garage-header">
              <div class="garage-title-group">
                <h2 class="font-display garage-car-title">${escapeHtml(inspectedCar.name)}</h2>
                <span class="badge-tag badge-neutral">${escapeHtml(inspectedCar.tagline)}</span>
                ${
                  inspectedCar.isFree
                    ? '<span class="badge-tag badge-green">FREE STARTER</span>'
                    : isInspectedUnlocked
                      ? `<span class="badge-tag badge-green">${iconSvg('checkCircle', 'icon icon-xs')} UNLOCKED</span>`
                      : `<span class="badge-tag badge-amber">${iconSvg('lock', 'icon icon-xs')} LVL ${inspectedCar.unlockLevel} · ${inspectedCar.unlockCoins.toLocaleString()} COINS</span>`
                }
              </div>

              <div class="garage-actions-row">
                <div class="garage-name-mini">
                  ${iconSvg('user', 'icon icon-sm text-amber')}
                  <input id="mm-name-garage" type="text" maxlength="16" placeholder="NAME" />
                </div>
                <button type="button" data-mm-tab="main" class="btn-dark" style="padding: 6px 12px;">BACK</button>
                <button type="button" data-mm-act="play-1p" class="btn-amber" style="padding: 6px 14px;">1P DRIVE</button>
                <button type="button" data-mm-act="play-mp" class="btn-sky" style="padding: 6px 14px;">
                  ${iconSvg('users', 'icon icon-sm')}
                  ARENA
                </button>
              </div>
            </div>

            <div class="cars-grid">
              ${CAR_SPECS.map((car) => {
                const isInsp = car.id === inspectedCar.id;
                const isOwn = car.isFree || progress.unlockedCars.includes(car.id);
                const isEq = car.id === settings.selectedCar;
                return `
                  <button type="button" data-mm-inspect="${escapeHtml(car.id)}" class="car-card-btn ${isInsp ? 'inspected' : ''}">
                    <div class="row-between" style="flex-wrap: nowrap; gap: 4px;">
                      <span class="font-display truncate" style="font-size: 11px; font-weight: 800;">${escapeHtml(car.name)}</span>
                      ${
                        !isOwn
                          ? iconSvg('lock', 'icon icon-xs text-amber')
                          : isEq
                            ? iconSvg('checkCircle', 'icon icon-xs text-emerald')
                            : ''
                      }
                    </div>
                    <div style="margin-top: 2px; font-size: 10px; font-weight: 700;">
                      ${
                        car.isFree
                          ? '<span class="text-emerald">FREE</span>'
                          : isOwn
                            ? `<span class="text-sky-soft">${isEq ? 'SELECTED' : 'OWNED'}</span>`
                            : `<span class="text-amber-soft">L${car.unlockLevel} · ${car.unlockCoins.toLocaleString()}c</span>`
                      }
                    </div>
                  </button>
                `;
              }).join('')}
            </div>

            <div class="garage-details-grid">
              <div class="col-gap-2 span-5">
                <p class="text-soft" style="margin: 0; font-size: 11px; line-height: 1.35;">${escapeHtml(inspectedCar.description)}</p>
                <div class="stats-2x2">
                  ${statBars
                    .map(
                      (st) => `
                    <div>
                      <div class="row-between text-soft">
                        <span>${st.label}</span>
                        <span class="tabular-nums">${st.val}</span>
                      </div>
                      <div class="stat-track">
                        <div class="stat-fill" style="width: ${st.val}%; background: ${st.color};"></div>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>

              <div class="weapon-box span-4">
                <div>
                  <div class="row-between">
                    <span class="font-display row-gap-1 text-sky" style="font-size: 11px; font-weight: 800;">
                      ${iconSvg('zap', 'icon icon-sm')}
                      ${escapeHtml(inspectedCar.weapon.name)}
                    </span>
                    <span class="badge-tag badge-sky font-display">LVL ${weaponLevel}/5</span>
                  </div>
                  <p class="text-muted" style="margin: 4px 0 0; font-size: 10px;">${escapeHtml(inspectedCar.weapon.description)}</p>
                </div>

                ${
                  isInspectedUnlocked
                    ? `
                  <button type="button" id="mm-upgrade-weapon" ${weaponLevel >= 5 ? 'disabled' : ''} class="btn-dark w-full" style="margin-top: 8px; padding: 6px 10px; font-size: 11px; font-weight: 800; ${
                    weaponLevel >= 5
                      ? 'color: #a3a3a3;'
                      : canUpgradeWeapon
                        ? 'background: #0284c7; border-color: #38bdf8; color: #fff;'
                        : 'border-color: rgba(56, 189, 248, 0.4); background: rgba(12, 74, 110, 0.4); color: #bae6fd;'
                  }">
                    ${iconSvg('arrowUpCircle', 'icon icon-sm')}
                    ${weaponLevel >= 5 ? 'PULSE MAXED OUT' : `UPGRADE PULSE (${weaponUpgradeCost.toLocaleString()} COINS)`}
                  </button>
                `
                    : `<div style="margin-top: 8px; border-radius: 8px; background: rgba(10,12,16,0.75); padding: 6px; text-align: center; font-size: 10px; font-weight: 700; color: #a3a3a3;">Unlock car to upgrade its pulse emitters</div>`
                }
              </div>

              <div class="col-gap-2 span-3" style="justify-content: space-between;">
                ${
                  isInspectedUnlocked
                    ? `
                  <button type="button" id="mm-select-car" class="w-full font-display" style="border-radius: 12px; padding: 10px; font-size: 12px; font-weight: 900; ${
                    isInspectedEquipped
                      ? 'border: 1px solid rgba(52, 211, 153, 0.6); background: rgba(16, 185, 129, 0.2); color: #6ee7b7;'
                      : 'border: none; background: #f59e0b; color: #0a0c10;'
                  }">
                    ${isInspectedEquipped ? 'EQUIPPED' : 'SELECT CAR'}
                  </button>
                `
                    : `
                  <button type="button" id="mm-buy-car" class="w-full font-display row-center" style="border-radius: 12px; padding: 10px; font-size: 12px; font-weight: 900; ${
                    hasLevel && hasCoins
                      ? 'border: none; background: linear-gradient(90deg, #f59e0b, #f97316); color: #0a0c10;'
                      : 'border: 1px solid rgba(251, 191, 36, 0.4); background: #171717; color: #fcd34d;'
                  }">
                    ${iconSvg('coins', 'icon icon-md')}
                    BUY · ${inspectedCar.unlockCoins.toLocaleString()} COINS
                  </button>
                `
                }

                ${
                  garageFeedback
                    ? `<div class="badge-tag w-full" style="justify-content: center; padding: 5px 10px; font-size: 10px; ${
                        garageFeedback.ok
                          ? 'background: rgba(16, 185, 129, 0.2); color: #6ee7b7;'
                          : 'background: rgba(239, 68, 68, 0.2); color: #fca5a5;'
                      }">${escapeHtml(garageFeedback.message)}</div>`
                    : !isInspectedUnlocked
                      ? `<div class="text-muted" style="text-align: center; font-size: 10px; font-weight: 600;">${
                          !hasLevel
                            ? `Requires Level ${inspectedCar.unlockLevel} (You: Lvl ${progress.level})`
                            : !hasCoins
                              ? `Need ${(inspectedCar.unlockCoins - progress.goldCoins).toLocaleString()} more Coins`
                              : 'Requirements met — ready to unlock!'
                        }</div>`
                      : '<div class="text-muted" style="text-align: center; font-size: 10px; font-weight: 600;">Customize paint &amp; stripes below</div>'
                }
              </div>
            </div>

            <div class="swatches-bar">
              <div class="swatch-group">
                <span class="text-soft" style="margin-right: 4px; font-size: 10px; font-weight: 700; letter-spacing: 0.08em;">PAINT:</span>
                ${PAINT_COLORS.map(
                  (p) => `
                  <button type="button" title="${escapeHtml(p.name)}" data-mm-paint="${escapeHtml(p.hex)}" class="swatch-dot ${settings.carColor === p.hex ? 'selected' : ''}" style="background-color: ${escapeHtml(p.hex)};"></button>
                `
                ).join('')}
              </div>

              <div class="swatch-group">
                <span class="text-soft" style="margin-right: 4px; font-size: 10px; font-weight: 700; letter-spacing: 0.08em;">STRIPES:</span>
                ${STRIPE_COLORS.map((s) =>
                  s.hex === 'none'
                    ? `<button type="button" title="${escapeHtml(s.name)}" data-mm-stripe="none" class="swatch-none ${settings.stripeColor === 'none' ? 'selected' : ''}">NONE</button>`
                    : `<button type="button" title="${escapeHtml(s.name)}" data-mm-stripe="${escapeHtml(s.hex)}" class="swatch-dot ${settings.stripeColor === s.hex ? 'selected' : ''}" style="background-color: ${escapeHtml(s.hex)};"></button>`
                ).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (tab === 'modes') {
      bodyHtml = `
        <div class="panel-center-card modes-card">
          <div class="row-between" style="margin-bottom: 12px;">
            <h2 class="font-display text-amber" style="margin: 0; font-size: 16px; font-weight: 800; letter-spacing: 0.06em;">SELECT ARENA MODE</h2>
            <button type="button" data-mm-tab="main" class="btn-dark" style="padding: 6px 14px;">BACK</button>
          </div>

          <div class="modes-grid">
            ${GAME_MODES.map(
              (m) => `
              <button type="button" data-mm-mode="${escapeHtml(m.id)}" class="mode-tile ${m.id === selectedMode ? 'active' : ''}">
                <div>
                  <div class="font-display text-amber" style="font-size: 12px; font-weight: 800;">${escapeHtml(m.title)}</div>
                  <p class="text-soft" style="margin: 6px 0 0; font-size: 11px; line-height: 1.35;">${escapeHtml(m.description)}</p>
                </div>
                <div class="text-emerald" style="margin-top: 12px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 8px; font-size: 10px; font-weight: 700; letter-spacing: 0.08em;">
                  ${escapeHtml(m.targetLabel)}
                </div>
              </button>
            `
            ).join('')}
          </div>
        </div>
      `;
    } else if (tab === 'maps') {
      bodyHtml = `
        <div class="panel-center-card maps-card">
          <div class="modal-header-tight" style="margin-bottom: 12px;">
            <div>
              <h2 class="font-display text-amber" style="margin: 0; font-size: 17px; font-weight: 800; letter-spacing: 0.06em;">SELECT 3D ARENA MAP &amp; WEATHER</h2>
              <p class="text-muted" style="margin: 2px 0 0; font-size: 12px; font-weight: 600;">
                Changes apply immediately to the live 3D arena, Single Player, and Online Multiplayer rooms.
              </p>
            </div>
            <button type="button" data-mm-tab="main" class="btn-dark" style="padding: 6px 14px;">BACK</button>
          </div>

          <div style="margin-bottom: 16px;">
            <div class="row-between" style="margin-bottom: 8px;">
              <span class="font-display text-soft" style="font-size: 12px; font-weight: 800; letter-spacing: 0.1em;">1. CHOOSE ARENA MAP</span>
              <span class="text-amber-soft" style="font-size: 11px; font-weight: 700;">ACTIVE: ${escapeHtml(activeMapInfo.name)}</span>
            </div>

            <div class="maps-grid">
              ${MAP_CATALOG.map((m) => {
                const active = settings.selectedMap === m.id;
                const imgFailed = Boolean(failedPreviews[m.id]);
                return `
                  <button type="button" data-mm-map="${escapeHtml(m.id)}" class="map-card-btn ${active ? 'active' : ''}">
                    <div class="map-aspect">
                      ${
                        !imgFailed
                          ? `<img src="${escapeHtml(m.previewImage)}" alt="${escapeHtml(m.name)}" referrerpolicy="no-referrer" data-mm-preview-id="${escapeHtml(m.id)}" />`
                          : `<div class="col-gap-1" style="height:100%;width:100%;align-items:center;justify-content:center;background:linear-gradient(135deg,#262626,#0a0c10);">${iconSvg('map', 'icon icon-2xl text-amber')}<span class="text-muted" style="font-size:10px;font-weight:700;">${escapeHtml(m.sizeLabel)}</span></div>`
                      }
                      <div style="position:absolute;left:8px;top:8px;border-radius:6px;border:1px solid rgba(0,0,0,0.4);background:rgba(10,12,16,0.86);padding:2px 8px;font-size:10px;font-weight:800;color:#e5e5e5;">
                        ${escapeHtml(m.sizeLabel)}
                      </div>
                      ${
                        active
                          ? `<div style="position:absolute;right:8px;top:8px;display:flex;align-items:center;gap:4px;border-radius:6px;background:#f59e0b;padding:2px 8px;font-size:10px;font-weight:900;color:#0a0c10;">${iconSvg('checkCircle', 'icon icon-xs')} SELECTED</div>`
                          : ''
                      }
                    </div>
                    <div class="col-gap-1" style="flex:1;justify-content:space-between;padding:12px;">
                      <div>
                        <div class="font-display" style="font-size:14px;font-weight:900;">${escapeHtml(m.name)}</div>
                        <div class="text-amber-soft" style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;">${escapeHtml(m.subtitle)}</div>
                        <p class="text-soft" style="margin:6px 0 0;font-size:11px;line-height:1.35;">${escapeHtml(m.description)}</p>
                      </div>
                      <div class="row-gap-1 flex-wrap" style="margin-top:10px;border-top:1px solid rgba(255,255,255,0.1);padding-top:8px;">
                        ${m.highlights.map((tag) => `<span class="badge-tag badge-neutral" style="font-size:10px;">${escapeHtml(tag)}</span>`).join('')}
                      </div>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div style="margin-bottom: 16px;">
            <div class="row-between" style="margin-bottom: 8px;">
              <span class="font-display text-soft" style="font-size: 12px; font-weight: 800; letter-spacing: 0.1em;">2. CHOOSE WEATHER &amp; ENVIRONMENT</span>
              <span class="text-sky-soft" style="font-size: 11px; font-weight: 700;">ACTIVE: ${escapeHtml(activeWeatherInfo.name)}</span>
            </div>

            <div class="weather-grid">
              ${WEATHER_CATALOG.map((w) => {
                const active = settings.selectedWeather === w.id;
                return `
                  <button type="button" data-mm-weather="${escapeHtml(w.id)}" class="weather-card-btn ${active ? 'active' : ''}">
                    <div style="display:flex;width:40px;height:40px;flex-shrink:0;align-items:center;justify-content:center;border-radius:8px;border:1px solid rgba(255,255,255,0.15);background:#262626;">
                      ${renderWeatherIcon(w.id, 'icon icon-lg')}
                    </div>
                    <div class="flex-1 min-w-0">
                      <div class="row-between">
                        <span class="font-display" style="font-size:12px;font-weight:900;">${escapeHtml(w.name)}</span>
                        ${active ? iconSvg('checkCircle', 'icon icon-md text-sky') : ''}
                      </div>
                      <div class="text-muted" style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(w.subtitle)}</div>
                      <p class="text-soft" style="margin:4px 0 0;font-size:11px;line-height:1.35;">${escapeHtml(w.description)}</p>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="row-between" style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 12px;">
            <div class="text-soft" style="font-size: 12px; font-weight: 700;">
              Ready on <span class="text-amber-soft">${escapeHtml(activeMapInfo.name)}</span> · <span class="text-sky-soft">${escapeHtml(activeWeatherInfo.name)}</span>
            </div>
            <div class="row-gap-2 flex-wrap">
              <button type="button" data-mm-tab="main" class="btn-dark" style="padding: 8px 16px;">DONE</button>
              <button type="button" data-mm-act="play-1p" class="btn-amber" style="padding: 8px 16px;">
                ${iconSvg('play', 'icon icon-sm')}
                PLAY 1P
              </button>
              <button type="button" data-mm-act="play-mp" class="btn-sky" style="padding: 8px 16px;">
                ${iconSvg('users', 'icon icon-sm')}
                PULSE ARENA
              </button>
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="menu-topbar">
        <div class="pointer-auto">
          <svg viewBox="0 0 380 76" class="brand-svg" aria-label="Drift Arena 3D">
            <defs>
              <linearGradient id="titleGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#fde047" />
                <stop offset="50%" stop-color="#f59e0b" />
                <stop offset="100%" stop-color="#ea580c" />
              </linearGradient>
            </defs>
            <polygon points="8,10 364,10 348,66 0,66" fill="#0f1116" fill-opacity="0.88" stroke="#f59e0b" stroke-width="2.5" />
            <polygon points="14,16 32,16 20,60 4,60" fill="#dc2626" />
            <text x="44" y="43" fill="url(#titleGold)" font-family="Orbitron, sans-serif" font-weight="900" font-size="28" letter-spacing="3">DRIFT ARENA</text>
            <text x="46" y="58" fill="#e2e8f0" font-family="Rajdhani, sans-serif" font-weight="700" font-size="12" letter-spacing="4">STUNT, PULSE TAG &amp; DRIFT GARAGE</text>
          </svg>
        </div>

        <div class="menu-economy-bar">
          <div class="stat-chip stat-chip-coins">
            ${iconSvg('coins', 'icon icon-md text-amber')}
            <span class="font-display coins-value tabular-nums">${progress.goldCoins.toLocaleString()}</span>
            <span class="coins-label">COINS</span>
          </div>

          <div class="xp-chip">
            <div class="xp-chip-row">
              <span class="font-display text-sky">LVL ${progress.level}</span>
              <span class="text-muted tabular-nums" style="font-size: 10px;">${progress.xp - currLvlXp}/${xpSpan} XP</span>
            </div>
            <div class="xp-bar-track">
              <div class="xp-bar-fill" style="width: ${xpPct}%;"></div>
            </div>
          </div>

          ${
            progress.bestTotalScore > 0
              ? `
            <div class="stat-chip trophy-chip">
              ${iconSvg('trophy', 'icon icon-md text-amber')}
              <span class="font-display text-amber tabular-nums" style="font-size: 12px; font-weight: 700;">${progress.bestTotalScore.toLocaleString()}</span>
            </div>
          `
              : ''
          }

          ${
            androidStatus && !androidStatus.isOnline
              ? `
            <div class="stat-chip" style="border-color: rgba(245, 158, 11, 0.55); background: rgba(120, 53, 15, 0.45);">
              ${iconSvg('wifiOff', 'icon icon-sm text-amber')}
              <span class="font-display text-amber-soft" style="font-size: 11px; font-weight: 800;">OFFLINE AI READY</span>
            </div>
          `
              : ''
          }

          ${
            androidStatus && !androidStatus.isStandalone && !androidStatus.isNativeAndroid
              ? `
            <button type="button" data-mm-act="install-app" class="btn-pill-glass" style="${
              androidStatus.isInstallable
                ? 'border-color: rgba(52, 211, 153, 0.75); background: rgba(6, 78, 59, 0.72); color: #6ee7b7;'
                : 'border-color: rgba(56, 189, 248, 0.55); color: #7dd3fc;'
            }">
              ${iconSvg('download', 'icon icon-md')}
              <span>${androidStatus.isInstallable ? 'INSTALL APP' : 'ANDROID APP'}</span>
            </button>
          `
              : ''
          }

          <button type="button" data-mm-act="mute" class="btn-pill-glass">
            ${settings.muted ? iconSvg('volumeOff', 'icon icon-md text-red') : iconSvg('volumeOn', 'icon icon-md text-emerald')}
            <span>SOUND</span>
          </button>

          <button type="button" data-mm-act="fullscreen" class="btn-pill-glass">
            ${isFullscreen ? iconSvg('minimize', 'icon icon-md text-amber') : iconSvg('maximize', 'icon icon-md text-amber')}
            <span>FULLSCREEN</span>
          </button>
        </div>
      </div>

      ${
        unlockBanner
          ? `<div class="unlock-toast">${iconSvg('sparkles', 'icon icon-lg text-amber')}<span>${escapeHtml(unlockBanner)}</span></div>`
          : ''
      }

      ${bodyHtml}
    `;

    // Bind events cleanly
    bindNameInput(container.querySelector('#mm-name-main'), state);
    bindNameInput(container.querySelector('#mm-name-garage'), state);

    container.querySelectorAll('[data-mm-preview-id]').forEach((img) => {
      img.addEventListener('error', () => {
        const id = img.getAttribute('data-mm-preview-id');
        if (id && !failedPreviews[id]) {
          failedPreviews[id] = true;
          render(lastSnapshot);
        }
      });
    });

    const dragEl = container.querySelector('#mm-garage-drag');
    if (dragEl) {
      let dragging = false;
      let lastX = 0;
      dragEl.addEventListener('pointerdown', (e) => {
        dragging = true;
        lastX = e.clientX;
      });
      dragEl.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        callbacks.onGarageOrbit(dx * 0.01, 0);
      });
      dragEl.addEventListener('pointerup', () => { dragging = false; });
      dragEl.addEventListener('pointercancel', () => { dragging = false; });
      dragEl.addEventListener('wheel', (e) => {
        callbacks.onGarageOrbit(0, e.deltaY * 0.004);
      }, { passive: true });
    }

    container.querySelectorAll('[data-mm-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.getAttribute('data-mm-tab');
        if (tab === 'cars') commitPlayerName(state);
        if (nextTab === 'cars') garageFeedback = null;
        callbacks.onSetTab(nextTab);
      });
    });

    container.querySelectorAll('[data-mm-act="play-1p"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        commitPlayerName(state);
        callbacks.onStartPlay(selectedMode);
      });
    });

    container.querySelectorAll('[data-mm-act="play-mp"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        commitPlayerName(state);
        callbacks.onStartMultiplayer();
      });
    });

    container.querySelector('[data-mm-act="install-app"]')?.addEventListener('click', () => {
      callbacks.onInstallApp?.();
    });
    container.querySelector('[data-mm-act="mute"]')?.addEventListener('click', () => {
      callbacks.onUpdateSettings({ ...settings, muted: !settings.muted });
    });

    container.querySelector('[data-mm-act="fullscreen"]')?.addEventListener('click', callbacks.onToggleFullscreen);
    container.querySelector('[data-mm-act="settings"]')?.addEventListener('click', callbacks.onOpenSettings);
    container.querySelector('[data-mm-act="orbit-reset"]')?.addEventListener('click', callbacks.onGarageResetView);

    container.querySelectorAll('[data-mm-orbit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [dy, dz] = btn.getAttribute('data-mm-orbit').split(',').map(Number);
        callbacks.onGarageOrbit(dy, dz);
      });
    });

    container.querySelectorAll('[data-mm-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const weatherId = btn.getAttribute('data-mm-weather');
        callbacks.onUpdateSettings({ ...settings, selectedWeather: weatherId });
      });
    });

    container.querySelectorAll('[data-mm-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mapId = btn.getAttribute('data-mm-map');
        callbacks.onUpdateSettings({ ...settings, selectedMap: mapId });
      });
    });

    container.querySelectorAll('[data-mm-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modeId = btn.getAttribute('data-mm-mode');
        callbacks.onSelectMode(modeId);
        callbacks.onStartPlay(modeId);
      });
    });

    container.querySelectorAll('[data-mm-inspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        garageFeedback = null;
        callbacks.onInspectCar(btn.getAttribute('data-mm-inspect'));
      });
    });

    container.querySelector('#mm-select-car')?.addEventListener('click', () => {
      callbacks.onSelectOwnedCar(inspectedCar.id);
      garageFeedback = { ok: true, message: `${inspectedCar.name} equipped!` };
      render(lastSnapshot);
    });

    container.querySelector('#mm-buy-car')?.addEventListener('click', () => {
      garageFeedback = callbacks.onUnlockCar(inspectedCar.id);
      render(lastSnapshot);
    });

    container.querySelector('#mm-upgrade-weapon')?.addEventListener('click', () => {
      garageFeedback = callbacks.onUpgradeWeapon(inspectedCar.id);
      render(lastSnapshot);
    });

    container.querySelectorAll('[data-mm-paint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onUpdateSettings({ ...settings, carColor: btn.getAttribute('data-mm-paint') });
      });
    });

    container.querySelectorAll('[data-mm-stripe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onUpdateSettings({ ...settings, stripeColor: btn.getAttribute('data-mm-stripe') });
      });
    });
  }

  return { render };
}
