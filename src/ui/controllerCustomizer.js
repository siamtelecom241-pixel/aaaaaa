import { DEFAULT_TOUCH_LAYOUT, TOUCH_BUTTON_ORDER } from '../constants/gameData';
import { iconSvg } from './icons.js';
import { applyTouchSpacing, escapeHtml } from './utils.js';

export function createControllerCustomizerController(container, callbacks) {
  let draft = structuredClone(DEFAULT_TOUCH_LAYOUT);
  let draftSpacing = 1.0;
  let selectedId = 'accel';
  let draggingId = null;

  const btnRefs = {};

  function updateButtonDom(id) {
    const el = btnRefs[id];
    const cfg = draft[id];
    if (!el || !cfg) return;
    const diameter = Math.round(62 * cfg.size);
    const { nx, ny } = applyTouchSpacing(cfg.x, cfg.y, draftSpacing, 16);
    el.style.left = `${nx}%`;
    el.style.top = `${ny}%`;
    el.style.width = `${diameter}px`;
    el.style.height = `${diameter}px`;
    el.style.opacity = String(cfg.visible ? cfg.opacity : 0.25);
    el.classList.toggle('selected', selectedId === id);
    el.classList.toggle('is-hidden', !cfg.visible);
  }

  function updateControlsPanel() {
    const selected = draft[selectedId];
    const labelEl = container.querySelector('#cust-sel-label');
    const visBtn = container.querySelector('#cust-vis-btn');
    const sizeLabel = container.querySelector('#cust-size-label');
    const sizeSlider = container.querySelector('#cust-size-slider');
    const opLabel = container.querySelector('#cust-opacity-label');
    const opSlider = container.querySelector('#cust-opacity-slider');
    const spLabel = container.querySelector('#cust-spacing-label');
    const spSlider = container.querySelector('#cust-spacing-slider');

    if (labelEl) labelEl.textContent = selected.label;
    if (visBtn) {
      visBtn.innerHTML = selected.visible
        ? `${iconSvg('eye', 'icon icon-sm')} SHOWN`
        : `${iconSvg('eyeOff', 'icon icon-sm')} HIDDEN`;
      visBtn.style.borderColor = selected.visible
        ? 'rgba(52, 211, 153, 0.5)'
        : 'rgba(248, 113, 113, 0.5)';
      visBtn.style.background = selected.visible
        ? 'rgba(16, 185, 129, 0.15)'
        : 'rgba(239, 68, 68, 0.15)';
      visBtn.style.color = selected.visible ? '#6ee7b7' : '#fca5a5';
    }
    if (sizeLabel) sizeLabel.textContent = `Size (${Math.round(selected.size * 100)}%)`;
    if (sizeSlider) sizeSlider.value = String(selected.size);
    if (opLabel) opLabel.textContent = `Opacity (${Math.round(selected.opacity * 100)}%)`;
    if (opSlider) opSlider.value = String(selected.opacity);
    if (spLabel) spLabel.textContent = `Spacing (${Math.round(draftSpacing * 100)}%)`;
    if (spSlider) spSlider.value = String(draftSpacing);

    container.querySelectorAll('[data-cust-chip]').forEach((chip) => {
      const id = chip.getAttribute('data-cust-chip');
      const b = draft[id];
      const isSel = selectedId === id;
      chip.style.borderColor = isSel
        ? '#fbbf24'
        : b.visible
          ? 'rgba(255,255,255,0.15)'
          : 'rgba(239,68,68,0.4)';
      chip.style.background = isSel
        ? '#f59e0b'
        : b.visible
          ? '#171717'
          : 'rgba(69,10,10,0.5)';
      chip.style.color = isSel ? '#0a0c10' : b.visible ? '#d4d4d4' : '#fca5a5';
      chip.style.textDecoration = !isSel && !b.visible ? 'line-through' : 'none';
    });
  }

  function renderAll() {
    container.innerHTML = `
      <div class="customizer-bar">
        <div>
          <h2 class="font-display text-amber" style="margin:0;font-size:14px;font-weight:800;letter-spacing:0.06em;">MOBILE TOUCH CONTROLLER EDITOR</h2>
          <p class="text-soft" style="margin:2px 0 0;font-size:11px;">
            Drag buttons anywhere with mouse or touch. Select any button to resize, fade, or hide it.
          </p>
        </div>
        <div class="row-gap-2">
          <button type="button" id="cust-reset-btn" class="btn-dark" style="padding: 6px 12px;">
            ${iconSvg('rotateCcw', 'icon icon-sm')}
            DEFAULT
          </button>
          <button type="button" id="cust-save-btn" class="btn-amber" style="padding: 6px 14px;">
            ${iconSvg('check', 'icon icon-sm')}
            SAVE LAYOUT
          </button>
          <button type="button" id="cust-close-btn" class="btn-icon-square">
            ${iconSvg('x', 'icon icon-md')}
          </button>
        </div>
      </div>

      <div class="customizer-controls-bar">
        <div class="row-gap-2">
          <span id="cust-sel-label" class="font-display text-amber" style="font-size: 12px; font-weight: 800;"></span>
          <button type="button" id="cust-vis-btn" class="chip-btn row-gap-1" style="font-size: 11px;"></button>
        </div>

        <label class="range-label">
          <span id="cust-size-label"></span>
          <input id="cust-size-slider" type="range" min="0.6" max="1.6" step="0.05" class="racing-slider" />
        </label>

        <label class="range-label">
          <span id="cust-opacity-label"></span>
          <input id="cust-opacity-slider" type="range" min="0.25" max="1.0" step="0.05" class="racing-slider" />
        </label>

        <label class="range-label">
          <span id="cust-spacing-label"></span>
          <input id="cust-spacing-slider" type="range" min="0.75" max="1.25" step="0.05" class="racing-slider" />
        </label>
      </div>

      <div class="customizer-strip">
        ${TOUCH_BUTTON_ORDER.map(
          (id) =>
            `<button type="button" data-cust-chip="${id}" class="chip-btn" style="padding: 3px 8px; font-size: 10px;">${escapeHtml(draft[id].label)}</button>`
        ).join('')}
      </div>

      <div id="cust-canvas"></div>
    `;

    const canvas = container.querySelector('#cust-canvas');
    for (const k of Object.keys(btnRefs)) delete btnRefs[k];

    for (const id of TOUCH_BUTTON_ORDER) {
      const el = document.createElement('div');
      el.className = 'customizer-drag-btn';
      el.innerHTML = `<span>${escapeHtml(draft[id].label)}</span>`;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        selectedId = id;
        draggingId = id;
        TOUCH_BUTTON_ORDER.forEach(updateButtonDom);
        updateControlsPanel();
      });
      btnRefs[id] = el;
      canvas.appendChild(el);
      updateButtonDom(id);
    }

    updateControlsPanel();

    container.querySelector('#cust-reset-btn')?.addEventListener('click', () => {
      draft = structuredClone(DEFAULT_TOUCH_LAYOUT);
      draftSpacing = 1.0;
      TOUCH_BUTTON_ORDER.forEach(updateButtonDom);
      updateControlsPanel();
    });

    container.querySelector('#cust-save-btn')?.addEventListener('click', () => {
      callbacks.onSave(structuredClone(draft), draftSpacing);
    });

    container.querySelector('#cust-close-btn')?.addEventListener('click', callbacks.onClose);

    container.querySelector('#cust-vis-btn')?.addEventListener('click', () => {
      draft[selectedId].visible = !draft[selectedId].visible;
      updateButtonDom(selectedId);
      updateControlsPanel();
    });

    container.querySelector('#cust-size-slider')?.addEventListener('input', (e) => {
      draft[selectedId].size = Number(e.target.value);
      updateButtonDom(selectedId);
      const lbl = container.querySelector('#cust-size-label');
      if (lbl) lbl.textContent = `Size (${Math.round(draft[selectedId].size * 100)}%)`;
    });

    container.querySelector('#cust-opacity-slider')?.addEventListener('input', (e) => {
      draft[selectedId].opacity = Number(e.target.value);
      updateButtonDom(selectedId);
      const lbl = container.querySelector('#cust-opacity-label');
      if (lbl) lbl.textContent = `Opacity (${Math.round(draft[selectedId].opacity * 100)}%)`;
    });

    container.querySelector('#cust-spacing-slider')?.addEventListener('input', (e) => {
      draftSpacing = Number(e.target.value);
      TOUCH_BUTTON_ORDER.forEach(updateButtonDom);
      const lbl = container.querySelector('#cust-spacing-label');
      if (lbl) lbl.textContent = `Spacing (${Math.round(draftSpacing * 100)}%)`;
    });

    container.querySelectorAll('[data-cust-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        selectedId = chip.getAttribute('data-cust-chip');
        TOUCH_BUTTON_ORDER.forEach(updateButtonDom);
        updateControlsPanel();
      });
    });
  }

  container.addEventListener('pointermove', (e) => {
    if (!draggingId) return;
    const x = Math.max(5, Math.min(95, (e.clientX / window.innerWidth) * 100));
    const y = Math.max(16, Math.min(93, (e.clientY / window.innerHeight) * 100));
    draft[draggingId].x = x;
    draft[draggingId].y = y;
    updateButtonDom(draggingId);
  });

  const endDrag = () => { draggingId = null; };
  container.addEventListener('pointerup', endDrag);
  container.addEventListener('pointercancel', endDrag);

  function open(layout, spacing) {
    draft = structuredClone(layout);
    draftSpacing = spacing;
    selectedId = 'accel';
    draggingId = null;
    renderAll();
  }

  return { open };
}
