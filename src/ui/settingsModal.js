import {
  ARROWS_KEY_PRESET,
  CAMERA_LABELS,
  CAMERA_ORDER,
  DEFAULT_SETTINGS,
  DEFAULT_TOUCH_LAYOUT,
  KEY_ACTION_LABELS,
  KEY_ACTION_ORDER,
  TOUCH_BUTTON_ORDER,
  WASD_KEY_PRESET,
  formatKeyCode,
} from '../constants/gameData';
import { iconSvg } from './icons.js';
import { applyTouchSpacing, escapeHtml } from './utils.js';

export function createSettingsModalController(container, callbacks) {
  let activeTab = 'general';
  let draftKeys = structuredClone(DEFAULT_SETTINGS.keyBindings);
  let previousKeys = structuredClone(DEFAULT_SETTINGS.keyBindings);
  let listeningAction = null;
  let conflictWarning = null;
  let savedNotice = null;
  let isOpen = false;
  let currentProps = null;

  function setListening(action) {
    listeningAction = action;
    callbacks.onRemapActiveChange?.(listeningAction !== null);
  }

  function getDuplicateSet() {
    const byCode = {};
    for (const action of KEY_ACTION_ORDER) {
      const code = draftKeys[action];
      if (!byCode[code]) byCode[code] = [];
      byCode[code].push(action);
    }
    const conflicts = new Set();
    for (const list of Object.values(byCode)) {
      if (list.length > 1) list.forEach((a) => conflicts.add(a));
    }
    return conflicts;
  }

  function onGlobalKeyDown(e) {
    if (!isOpen || !listeningAction) return;
    e.preventDefault();
    e.stopPropagation();

    if (e.code === 'Escape') {
      setListening(null);
      render(currentProps);
      return;
    }

    const newCode = e.code;
    const existingAction = KEY_ACTION_ORDER.find(
      (a) => a !== listeningAction && draftKeys[a] === newCode
    );

    if (existingAction) {
      conflictWarning = {
        message: `Key "${formatKeyCode(newCode)}" is already assigned to "${KEY_ACTION_LABELS[existingAction]}". Choose another key or swap them.`,
        code: newCode,
        targetAction: listeningAction,
        otherAction: existingAction,
      };
      setListening(null);
      render(currentProps);
      return;
    }

    draftKeys = { ...draftKeys, [listeningAction]: newCode };
    conflictWarning = null;
    savedNotice = null;
    setListening(null);
    render(currentProps);
  }

  window.addEventListener('keydown', onGlobalKeyDown, { capture: true });

  function open(props) {
    isOpen = true;
    activeTab = 'general';
    draftKeys = structuredClone(props.settings.keyBindings);
    previousKeys = structuredClone(props.settings.keyBindings);
    conflictWarning = null;
    savedNotice = null;
    setListening(null);
    render(props);
  }

  function close() {
    isOpen = false;
    setListening(null);
  }

  function render(props) {
    currentProps = props;
    if (!isOpen || !props) return;

    const { settings, isFullscreen } = props;
    const duplicateSet = getDuplicateSet();
    const hasDuplicates = duplicateSet.size > 0;

    const controlOptions = [
      { id: 'touch', label: 'MOBILE TOUCH', hint: 'Customizable on-screen buttons' },
      { id: 'wasd', label: 'WASD KEYS', hint: 'Custom / WASD keyboard controls' },
      { id: 'arrows', label: 'ARROW KEYS', hint: 'Custom / Arrow keyboard controls' },
    ];
    const qualityOptions = ['low', 'medium', 'high'];
    const stuntOptions = [
      { id: 'front_flip', label: 'Front Flip' },
      { id: 'back_flip', label: 'Back Flip' },
      { id: 'barrel_roll', label: 'Barrel Roll' },
      { id: 'jump', label: 'Power Jump' },
    ];

    let tabHtml = '';

    if (activeTab === 'general') {
      tabHtml = `
        <div>
          <span class="settings-section-label">ACTIVE CONTROL MODE</span>
          <div class="option-grid-3">
            ${controlOptions
              .map(
                (opt) => `
              <button type="button" data-set-ctrl="${opt.id}" class="opt-btn ${settings.controlMode === opt.id ? 'active' : ''}">
                <div class="font-display" style="font-size: 12px; font-weight: 800;">${opt.label}</div>
                <div class="text-muted" style="margin-top: 2px; font-size: 11px;">${opt.hint}</div>
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="option-grid-2">
          <div>
            <span class="settings-section-label">CAMERA PRESET</span>
            <div class="row-gap-1 flex-wrap">
              ${CAMERA_ORDER.map(
                (cam) => `
                <button type="button" data-set-cam="${cam}" class="chip-btn ${settings.cameraMode === cam ? 'active-amber' : ''}">
                  ${escapeHtml(CAMERA_LABELS[cam])}
                </button>
              `
              ).join('')}
            </div>
          </div>
          <div>
            <span class="settings-section-label">QUICK STUNT ACTION</span>
            <div class="row-gap-1 flex-wrap">
              ${stuntOptions
                .map(
                  (st) => `
                <button type="button" data-set-stunt="${st.id}" class="chip-btn ${settings.selectedStunt === st.id ? 'active-purple' : ''}">
                  ${escapeHtml(st.label)}
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        </div>

        <div>
          <span class="settings-section-label">GRAPHICS QUALITY</span>
          <div class="option-grid-3">
            ${qualityOptions
              .map(
                (q) => `
              <button type="button" data-set-qual="${q}" class="chip-btn font-display ${settings.quality === q ? 'active-amber' : ''}" style="padding: 8px; text-transform: uppercase; font-weight: 800;">
                ${q}
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="settings-box option-grid-2">
          <label class="col-gap-1">
            <div class="row-between" style="font-size: 12px; font-weight: 700;">
              <span>SOUND VOLUME</span>
              <span id="set-val-sound" class="tabular-nums text-amber">${Math.round(settings.soundVolume * 100)}%</span>
            </div>
            <input type="range" min="0" max="1" step="0.05" value="${settings.soundVolume}" data-set-range="soundVolume" class="racing-slider" />
          </label>
          <label class="col-gap-1">
            <div class="row-between" style="font-size: 12px; font-weight: 700;">
              <span>MUSIC VOLUME</span>
              <span id="set-val-music" class="tabular-nums text-amber">${Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input type="range" min="0" max="1" step="0.05" value="${settings.musicVolume}" data-set-range="musicVolume" class="racing-slider" />
          </label>
        </div>

        <div class="settings-box option-grid-3">
          <label class="col-gap-1">
            <div class="row-between" style="font-size: 12px; font-weight: 700;">
              <span>STEERING</span>
              <span id="set-val-steer" class="tabular-nums text-amber">${settings.steeringSensitivity.toFixed(1)}x</span>
            </div>
            <input type="range" min="0.6" max="1.6" step="0.1" value="${settings.steeringSensitivity}" data-set-range="steeringSensitivity" class="racing-slider" />
          </label>
          <label class="col-gap-1">
            <div class="row-between" style="font-size: 12px; font-weight: 700;">
              <span>DRIFT SLIDE</span>
              <span id="set-val-drift" class="tabular-nums text-amber">${settings.driftSensitivity.toFixed(1)}x</span>
            </div>
            <input type="range" min="0.6" max="1.6" step="0.1" value="${settings.driftSensitivity}" data-set-range="driftSensitivity" class="racing-slider" />
          </label>
          <label class="col-gap-1">
            <div class="row-between" style="font-size: 12px; font-weight: 700;">
              <span>TIRE GRIP</span>
              <span id="set-val-grip" class="tabular-nums text-amber">${settings.handlingGrip.toFixed(1)}x</span>
            </div>
            <input type="range" min="0.6" max="1.4" step="0.1" value="${settings.handlingGrip}" data-set-range="handlingGrip" class="racing-slider" />
          </label>
        </div>

        <div class="row-between">
          <div class="row-gap-2 flex-wrap">
            <button type="button" data-set-toggle="showCrosshair" class="btn-dark" style="${
              settings.showCrosshair
                ? 'border-color: rgba(56, 189, 248, 0.6); background: rgba(14, 165, 233, 0.2); color: #bae6fd;'
                : 'color: #a3a3a3;'
            }">TAG RETICLE: ${settings.showCrosshair ? 'ON' : 'OFF'}</button>

            <button type="button" data-set-toggle="vibration" class="btn-dark" style="${
              settings.vibration
                ? 'border-color: rgba(52, 211, 153, 0.6); background: rgba(16, 185, 129, 0.2); color: #6ee7b7;'
                : 'color: #a3a3a3;'
            }">VIBRATION: ${settings.vibration ? 'ON' : 'OFF'}</button>

            <button type="button" data-set-act="fullscreen" class="btn-dark">
              ${isFullscreen ? iconSvg('minimize', 'icon icon-sm text-amber') : iconSvg('maximize', 'icon icon-sm text-amber')}
              ${isFullscreen ? 'EXIT FULLSCREEN' : 'FULLSCREEN'}
            </button>
          </div>

          <button type="button" data-set-act="reset-all" class="btn-danger-outline">
            ${iconSvg('rotateCcw', 'icon icon-sm')}
            RESET ALL
          </button>
        </div>
      `;
    } else if (activeTab === 'keyboard') {
      tabHtml = `
        <div class="settings-box row-between">
          <div>
            <div class="font-display text-amber" style="font-size: 12px; font-weight: 800;">KEYBOARD PRESETS &amp; REMAPPING</div>
            <p class="text-muted" style="margin: 2px 0 0; font-size: 11px;">
              Click any action button below, then press a new key. Esc cancels listening.
            </p>
          </div>
          <div class="row-gap-2 flex-wrap">
            <button type="button" data-set-preset="wasd" class="chip-btn ${settings.controlMode === 'wasd' ? 'active-amber' : ''}">WASD DEFAULT</button>
            <button type="button" data-set-preset="arrows" class="chip-btn ${settings.controlMode === 'arrows' ? 'active-amber' : ''}">ARROW KEYS DEFAULT</button>
          </div>
        </div>

        ${
          conflictWarning
            ? `
          <div class="error-banner row-between" style="margin-top: 0;">
            <div class="row-gap-2">
              ${iconSvg('alertTriangle', 'icon icon-md text-red')}
              <span>${escapeHtml(conflictWarning.message)}</span>
            </div>
            ${
              conflictWarning.targetAction && conflictWarning.otherAction
                ? '<button type="button" id="set-swap-conflict" class="btn-amber" style="padding: 4px 12px; font-size: 11px;">SWAP KEYS</button>'
                : ''
            }
          </div>
        `
            : ''
        }

        ${
          savedNotice
            ? `<div class="notice-banner-green">${iconSvg('check', 'icon icon-md')}<span>${escapeHtml(savedNotice)}</span></div>`
            : ''
        }

        <div class="option-grid-2">
          ${KEY_ACTION_ORDER.map((action) => {
            const isListening = listeningAction === action;
            const isConflict = duplicateSet.has(action);
            return `
              <div class="key-row-card ${isListening ? 'listening' : isConflict ? 'conflict' : ''}">
                <span class="text-soft" style="font-size: 12px; font-weight: 700;">${escapeHtml(KEY_ACTION_LABELS[action])}</span>
                <button type="button" data-set-remap="${action}" class="key-bind-btn ${isListening ? 'listening' : isConflict ? 'conflict' : ''}">
                  ${isListening ? 'PRESS KEY...' : escapeHtml(formatKeyCode(draftKeys[action]))}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <div class="row-between">
          <div class="row-gap-2 flex-wrap">
            <button type="button" data-set-act="restore-keys" class="btn-dark">RESTORE PREVIOUS</button>
            <button type="button" data-set-act="default-keys" class="btn-dark">
              ${iconSvg('rotateCcw', 'icon icon-sm')}
              RESET TO DEFAULT
            </button>
          </div>
          <button type="button" id="set-save-keys" ${hasDuplicates ? 'disabled' : ''} class="btn-amber">
            ${iconSvg('check', 'icon icon-md')}
            SAVE CONTROLS
          </button>
        </div>
      `;
    } else if (activeTab === 'mobile') {
      tabHtml = `
        <div>
          <div class="row-between" style="margin-bottom: 8px;">
            <div>
              <span class="settings-section-label" style="margin-bottom: 2px;">LIVE CONTROLLER PREVIEW</span>
              <p class="text-muted" style="margin: 0; font-size: 11px;">
                Preview your custom mobile touch layout and spacing. Open the editor to drag &amp; resize each button freely.
              </p>
            </div>
            <button type="button" data-set-act="open-customizer" class="btn-amber">OPEN TOUCH EDITOR</button>
          </div>

          <div id="set-mobile-preview" class="mobile-preview-stage">
            <div class="pointer-none text-muted" style="position: absolute; left: 0; right: 0; top: 8px; text-align: center; font-size: 10px; font-weight: 700; letter-spacing: 0.1em;">
              SCREEN PREVIEW (${settings.controlMode === 'touch' ? 'TOUCH ACTIVE' : 'SWITCH TO TOUCH MODE TO PLAY WITH THESE'})
            </div>
            ${TOUCH_BUTTON_ORDER.map((id) => {
              const cfg = settings.touchLayout[id];
              if (!cfg || !cfg.visible) return '';
              const { nx, ny } = applyTouchSpacing(cfg.x, cfg.y, settings.touchSpacing, 18);
              const diameter = Math.round(24 * cfg.size);
              return `<div class="mobile-preview-dot" data-preview-id="${id}" style="left:${nx}%;top:${ny}%;width:${diameter}px;height:${diameter}px;opacity:${cfg.opacity};">${escapeHtml(cfg.label)}</div>`;
            }).join('')}
          </div>
        </div>

        <div class="settings-box option-grid-2">
          <label class="col-gap-1">
            <div class="row-between" style="font-size: 12px; font-weight: 700;">
              <span>BUTTON SPACING</span>
              <span id="set-val-spacing" class="tabular-nums text-amber">${Math.round(settings.touchSpacing * 100)}%</span>
            </div>
            <input type="range" min="0.75" max="1.25" step="0.05" value="${settings.touchSpacing}" data-set-range="touchSpacing" class="racing-slider" />
          </label>

          <div class="row-gap-2" style="justify-content: flex-end; flex-wrap: wrap;">
            <button type="button" data-set-ctrl="touch" class="btn-dark" style="${
              settings.controlMode === 'touch'
                ? 'border-color: #34d399; background: rgba(16, 185, 129, 0.2); color: #6ee7b7;'
                : ''
            }">${settings.controlMode === 'touch' ? 'TOUCH MODE ACTIVE' : 'ENABLE TOUCH MODE'}</button>
            <button type="button" data-set-act="restore-touch" class="btn-dark">
              ${iconSvg('rotateCcw', 'icon icon-sm')}
              RESTORE DEFAULT
            </button>
          </div>
        </div>

        <div>
          <span class="text-muted" style="display: block; margin-bottom: 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em;">
            SHOW / HIDE INDIVIDUAL TOUCH BUTTONS
          </span>
          <div class="row-gap-1 flex-wrap">
            ${TOUCH_BUTTON_ORDER.map((id) => {
              const b = settings.touchLayout[id];
              return `
                <button type="button" data-set-vis="${id}" class="chip-btn" style="${
                  b.visible
                    ? 'border-color: rgba(52, 211, 153, 0.5); background: rgba(16, 185, 129, 0.15); color: #6ee7b7;'
                    : 'border-color: rgba(239, 68, 68, 0.4); background: rgba(69, 10, 10, 0.4); color: #fca5a5; text-decoration: line-through;'
                }">${escapeHtml(b.label)}</button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    container.className = 'modal-layer';
    container.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="modal-card modal-settings">
        <div class="modal-header">
          <div class="row-gap-2">
            ${iconSvg('sliders', 'icon icon-lg text-amber')}
            <h2 class="font-display" style="margin: 0; font-size: 18px; font-weight: 800; letter-spacing: 0.06em;">SETTINGS &amp; CONTROLS</h2>
          </div>
          <button type="button" data-set-act="close" class="btn-icon-square">${iconSvg('x', 'icon icon-lg')}</button>
        </div>

        <div class="settings-tabs">
          <button type="button" data-set-tab="general" class="settings-tab-btn ${activeTab === 'general' ? 'active' : ''}">
            ${iconSvg('gamepad', 'icon icon-md')}
            GENERAL &amp; PHYSICS
          </button>
          <button type="button" data-set-tab="keyboard" class="settings-tab-btn ${activeTab === 'keyboard' ? 'active' : ''}">
            ${iconSvg('keyboard', 'icon icon-md')}
            PC KEYBOARD
          </button>
          <button type="button" data-set-tab="mobile" class="settings-tab-btn ${activeTab === 'mobile' ? 'active' : ''}">
            ${iconSvg('smartphone', 'icon icon-md')}
            MOBILE TOUCH
          </button>
        </div>

        <div class="settings-body">${tabHtml}</div>

        <div class="modal-footer">
          <button type="button" data-set-act="close" class="btn-amber" style="padding: 8px 24px;">DONE</button>
        </div>
      </div>
    `;

    // Bind events
    container.querySelectorAll('[data-set-act="close"]').forEach((btn) => {
      btn.addEventListener('click', callbacks.onClose);
    });

    container.querySelectorAll('[data-set-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-set-tab');
        setListening(null);
        render(currentProps);
      });
    });

    container.querySelectorAll('[data-set-ctrl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onChange({ ...settings, controlMode: btn.getAttribute('data-set-ctrl') });
      });
    });

    container.querySelectorAll('[data-set-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onChange({ ...settings, cameraMode: btn.getAttribute('data-set-cam') });
      });
    });

    container.querySelectorAll('[data-set-stunt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onChange({ ...settings, selectedStunt: btn.getAttribute('data-set-stunt') });
      });
    });

    container.querySelectorAll('[data-set-qual]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onChange({ ...settings, quality: btn.getAttribute('data-set-qual') });
      });
    });

    // Live range sliders update label directly without destroying DOM mid-drag, commit on change
    container.querySelectorAll('[data-set-range]').forEach((input) => {
      const key = input.getAttribute('data-set-range');
      input.addEventListener('input', () => {
        const val = Number(input.value);
        if (key === 'soundVolume') {
          const el = container.querySelector('#set-val-sound');
          if (el) el.textContent = `${Math.round(val * 100)}%`;
        } else if (key === 'musicVolume') {
          const el = container.querySelector('#set-val-music');
          if (el) el.textContent = `${Math.round(val * 100)}%`;
        } else if (key === 'steeringSensitivity') {
          const el = container.querySelector('#set-val-steer');
          if (el) el.textContent = `${val.toFixed(1)}x`;
        } else if (key === 'driftSensitivity') {
          const el = container.querySelector('#set-val-drift');
          if (el) el.textContent = `${val.toFixed(1)}x`;
        } else if (key === 'handlingGrip') {
          const el = container.querySelector('#set-val-grip');
          if (el) el.textContent = `${val.toFixed(1)}x`;
        } else if (key === 'touchSpacing') {
          const el = container.querySelector('#set-val-spacing');
          if (el) el.textContent = `${Math.round(val * 100)}%`;
          container.querySelectorAll('[data-preview-id]').forEach((dot) => {
            const id = dot.getAttribute('data-preview-id');
            const cfg = settings.touchLayout[id];
            if (!cfg) return;
            const { nx, ny } = applyTouchSpacing(cfg.x, cfg.y, val, 18);
            dot.style.left = `${nx}%`;
            dot.style.top = `${ny}%`;
          });
        }
      });
      input.addEventListener('change', () => {
        callbacks.onChange({ ...currentProps.settings, [key]: Number(input.value) });
      });
    });

    container.querySelectorAll('[data-set-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-set-toggle');
        callbacks.onChange({ ...settings, [key]: !settings[key] });
      });
    });

    container.querySelector('[data-set-act="fullscreen"]')?.addEventListener('click', callbacks.onToggleFullscreen);

    container.querySelector('[data-set-act="reset-all"]')?.addEventListener('click', () => {
      const reset = structuredClone(DEFAULT_SETTINGS);
      draftKeys = structuredClone(reset.keyBindings);
      callbacks.onChange(reset);
    });

    container.querySelectorAll('[data-set-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-set-preset');
        const preset = mode === 'arrows' ? ARROWS_KEY_PRESET : WASD_KEY_PRESET;
        draftKeys = structuredClone(preset);
        conflictWarning = null;
        savedNotice = null;
        callbacks.onChange({
          ...settings,
          controlMode: mode,
          keyBindings: structuredClone(preset),
        });
      });
    });

    container.querySelector('#set-swap-conflict')?.addEventListener('click', () => {
      if (!conflictWarning?.targetAction || !conflictWarning?.otherAction || !conflictWarning?.code) return;
      const { targetAction, otherAction, code } = conflictWarning;
      const oldTargetCode = draftKeys[targetAction];
      draftKeys = {
        ...draftKeys,
        [targetAction]: code,
        [otherAction]: oldTargetCode,
      };
      conflictWarning = null;
      savedNotice = null;
      render(currentProps);
    });

    container.querySelectorAll('[data-set-remap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-set-remap');
        conflictWarning = null;
        savedNotice = null;
        setListening(listeningAction === action ? null : action);
        render(currentProps);
      });
    });

    container.querySelector('[data-set-act="restore-keys"]')?.addEventListener('click', () => {
      draftKeys = structuredClone(previousKeys);
      conflictWarning = null;
      savedNotice = 'Restored previous controls.';
      render(currentProps);
    });

    container.querySelector('[data-set-act="default-keys"]')?.addEventListener('click', () => {
      const preset = settings.controlMode === 'arrows' ? ARROWS_KEY_PRESET : WASD_KEY_PRESET;
      draftKeys = structuredClone(preset);
      conflictWarning = null;
      savedNotice = 'Reset to default preset.';
      render(currentProps);
    });

    container.querySelector('#set-save-keys')?.addEventListener('click', () => {
      if (hasDuplicates) {
        conflictWarning = { message: 'Resolve duplicate key assignments before saving controls.' };
        render(currentProps);
        return;
      }
      previousKeys = structuredClone(settings.keyBindings);
      conflictWarning = null;
      savedNotice = 'Controls saved!';
      callbacks.onChange({
        ...settings,
        keyBindings: structuredClone(draftKeys),
      });
    });

    container.querySelector('[data-set-act="open-customizer"]')?.addEventListener('click', callbacks.onOpenCustomizer);

    container.querySelector('[data-set-act="restore-touch"]')?.addEventListener('click', () => {
      callbacks.onChange({
        ...settings,
        touchLayout: structuredClone(DEFAULT_TOUCH_LAYOUT),
        touchSpacing: 1.0,
      });
    });

    container.querySelectorAll('[data-set-vis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-set-vis');
        const b = settings.touchLayout[id];
        callbacks.onChange({
          ...settings,
          touchLayout: {
            ...settings.touchLayout,
            [id]: { ...b, visible: !b.visible },
          },
        });
      });
    });
  }

  return { open, close, render };
}
