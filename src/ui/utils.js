/**
 * Shared DOM helpers & HTML escaping utilities for pure Vanilla JS UI modules.
 */

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

export function applyTouchSpacing(xPct, yPct, spacing, minY = 18) {
  const cx = xPct < 50 ? 15 : 83;
  const cy = 72;
  return {
    nx: Math.max(5, Math.min(95, cx + (xPct - cx) * spacing)),
    ny: Math.max(minY, Math.min(93, cy + (yPct - cy) * spacing)),
  };
}

export function toggleHidden(el, hidden) {
  if (!el) return;
  if (hidden) el.classList.add('hidden');
  else el.classList.remove('hidden');
}

export function weatherLabelShort(weatherId) {
  if (weatherId === 'sunny') return 'SUNNY';
  if (weatherId === 'snow') return 'SNOW';
  return 'NIGHT';
}
