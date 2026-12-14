import { TOUCH_BUTTON_ORDER } from '../constants/gameData';
import { iconSvg } from './icons.js';
import { applyTouchSpacing, escapeHtml } from './utils.js';

export function createMobileControlsController(container, inputRef, onTriggerStunt) {
  let lastConfigKey = '';
  const buttonRefs = {};

  function getIconHtml(id) {
    switch (id) {
      case 'left': return iconSvg('arrowLeft', 'icon icon-xl');
      case 'right': return iconSvg('arrowRight', 'icon icon-xl');
      case 'accel': return iconSvg('arrowUp', 'icon icon-xl');
      case 'brake': return iconSvg('arrowDown', 'icon icon-lg');
      case 'boost': return iconSvg('flame', 'icon icon-lg');
      case 'drift': return iconSvg('zap', 'icon icon-lg');
      case 'fire': return iconSvg('crosshair', 'icon icon-xl');
      case 'reset': return iconSvg('rotateCcw', 'icon icon-md');
      default: return iconSvg('sparkles', 'icon icon-md');
    }
  }

  function getToneClass(id) {
    if (id === 'boost') return 'touch-boost';
    if (id === 'fire') return 'touch-fire';
    if (id === 'drift') return 'touch-drift';
    if (id === 'accel') return 'touch-accel';
    if (id === 'brake') return 'touch-brake';
    if (id === 'jump' || id === 'front_flip' || id === 'back_flip' || id === 'barrel_roll') {
      return 'touch-stunt';
    }
    return 'touch-default';
  }

  function setKey(id, down) {
    const btn = buttonRefs[id];
    if (btn) btn.classList.toggle('active', down);

    if (id === 'left') inputRef.steerLeft = down;
    else if (id === 'right') inputRef.steerRight = down;
    else if (id === 'accel') inputRef.throttle = down;
    else if (id === 'brake') inputRef.brake = down;
    else if (id === 'drift') inputRef.drift = down;
    else if (id === 'boost') inputRef.boost = down;
    else if (id === 'fire') inputRef.fire = down;
    else if (down) {
      onTriggerStunt(id);
    }
  }

  function build(layout, spacing) {
    container.innerHTML = '';
    for (const key of Object.keys(buttonRefs)) delete buttonRefs[key];

    for (const id of TOUCH_BUTTON_ORDER) {
      const cfg = layout[id];
      if (!cfg || !cfg.visible) continue;

      const diameter = Math.round(62 * cfg.size);
      const { nx, ny } = applyTouchSpacing(cfg.x, cfg.y, spacing, 18);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `touch-pad-btn ${getToneClass(id)}`;
      btn.style.left = `${nx}%`;
      btn.style.top = `${ny}%`;
      btn.style.width = `${diameter}px`;
      btn.style.height = `${diameter}px`;
      btn.style.opacity = String(cfg.opacity);
      btn.innerHTML = `${getIconHtml(id)}<span class="touch-pad-label">${escapeHtml(cfg.label)}</span>`;

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        setKey(id, true);
      });
      btn.addEventListener('pointerup', (e) => {
        e.preventDefault();
        setKey(id, false);
      });
      btn.addEventListener('pointercancel', () => setKey(id, false));

      buttonRefs[id] = btn;
      container.appendChild(btn);
    }
  }

  function update(layout, spacing) {
    const key = `${spacing}|${JSON.stringify(layout)}`;
    if (key !== lastConfigKey) {
      lastConfigKey = key;
      build(layout, spacing);
    }
  }

  function releaseAll() {
    for (const id of Object.keys(buttonRefs)) {
      const btn = buttonRefs[id];
      if (btn) btn.classList.remove('active');
    }
    inputRef.steerLeft = false;
    inputRef.steerRight = false;
    inputRef.throttle = false;
    inputRef.brake = false;
    inputRef.drift = false;
    inputRef.boost = false;
    inputRef.fire = false;
  }

  function reset() {
    lastConfigKey = '';
    container.innerHTML = '';
    for (const key of Object.keys(buttonRefs)) delete buttonRefs[key];
  }

  return { update, reset, releaseAll };
}
