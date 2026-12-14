import { CAR_SPECS, MAP_CATALOG, WEATHER_CATALOG } from '../constants/gameData';
import { iconSvg } from './icons.js';
import { escapeHtml } from './utils.js';

export function renderMatchmakingModal(container, state, onCancel) {
  const { lobby, connectionStatus, pingMs, errorMessage, noticeMessage, selectedMap, selectedWeather } = state;
  const slots = [0, 1, 2, 3];
  const count = lobby ? lobby.participants.length : 0;
  const activeMapId = lobby?.mapId ?? selectedMap ?? 'valhalla_azure';
  const activeWeatherId = lobby?.weatherMode ?? selectedWeather ?? 'sunny';
  const mapInfo = MAP_CATALOG.find((m) => m.id === activeMapId) ?? MAP_CATALOG[0];
  const weatherInfo = WEATHER_CATALOG.find((w) => w.id === activeWeatherId) ?? WEATHER_CATALOG[0];

  const weatherIcon =
    activeWeatherId === 'snow'
      ? iconSvg('snow', 'icon icon-md text-sky-soft')
      : activeWeatherId === 'night'
        ? iconSvg('moon', 'icon icon-md text-fuchsia')
        : iconSvg('sun', 'icon icon-md text-amber-soft');

  const isLocalAi = connectionStatus === 'local';
  const badgeClass =
    connectionStatus === 'connected'
      ? 'badge-green'
      : isLocalAi
        ? 'badge-sky'
        : 'badge-amber';
  const statusLabel = isLocalAi ? 'AI ARENA' : connectionStatus;

  container.className = 'modal-layer';
  container.innerHTML = `
    <div class="modal-backdrop"></div>
    <div class="modal-card modal-lg">
      <div class="modal-header-tight">
        <div class="row-gap-2">
          ${iconSvg('users', 'icon icon-lg text-amber')}
          <div>
            <h2 class="font-display" style="margin:0;font-size:18px;font-weight:900;letter-spacing:0.06em;">${isLocalAi ? '4-DRIVER PULSE TAG ARENA' : '4-PLAYER PULSE TAG LOBBY'}</h2>
            <p class="text-muted" style="margin:2px 0 0;font-size:12px;font-weight:600;">
              4-Driver Pulse Arena · 200 Shield · 10 Pulse/Hit · 4 Rounds
            </p>
          </div>
        </div>

        <div class="row-gap-2">
          <div class="badge-tag ${badgeClass}" style="padding: 5px 10px; font-size: 12px;">
            ${iconSvg(isLocalAi ? 'bot' : 'wifi', 'icon icon-sm')}
            <span style="text-transform: uppercase;">${escapeHtml(statusLabel)}</span>
            ${connectionStatus === 'connected' && pingMs > 0 ? `<span class="text-soft tabular-nums">· ${pingMs}ms</span>` : ''}
          </div>
          <button type="button" data-mm-cancel class="btn-icon-square" title="Leave Arena Lobby">
            ${iconSvg('x', 'icon icon-md')}
          </button>
        </div>
      </div>

      <div class="lobby-arena-bar">
        <div class="row-gap-2 text-soft" style="font-size: 12px; font-weight: 700;">
          ${iconSvg('map', 'icon icon-md text-amber')}
          <span class="text-muted">ARENA:</span>
          <span class="font-display" style="font-weight: 900; color: #fff;">${escapeHtml(mapInfo.name)}</span>
          <span class="badge-tag badge-neutral" style="font-size: 10px;">${escapeHtml(mapInfo.sizeLabel)}</span>
        </div>
        <div class="row-gap-1 text-sky-soft" style="font-size: 12px; font-weight: 700;">
          ${weatherIcon}
          <span>${escapeHtml(weatherInfo.name)}</span>
        </div>
      </div>

      <div class="lobby-status-bar">
        <div class="row-gap-3">
          ${iconSvg('loader', 'icon icon-xl text-amber')}
          <div>
            <div class="font-display text-amber-soft" style="font-size: 14px; font-weight: 900; letter-spacing: 0.06em;">
              ${
                isLocalAi
                  ? 'Deploying AI Arena Match...'
                  : lobby?.phase === 'starting'
                    ? 'Starting match...'
                    : lobby
                      ? `Players found: ${lobby.realPlayerCount}/4`
                      : 'Searching for players...'
              }
            </div>
            <div class="text-muted" style="margin-top: 2px; font-size: 12px;">
              ${
                isLocalAi
                  ? '3 Smart AI drivers locked in. Entering the 3D Pulse Tag arena...'
                  : lobby?.phase === 'starting'
                    ? 'All 4 drivers locked in. Deploying to arena...'
                    : 'Searching for online players. AI drivers fill open slots at 0s.'
              }
            </div>
          </div>
        </div>

        <div class="lobby-timer-box">
          <span class="text-amber-soft" style="font-size: 10px; font-weight: 700; letter-spacing: 0.1em;">${isLocalAi ? 'MODE' : 'AI FILL TIMER'}</span>
          <span class="font-display tabular-nums" style="font-size: 24px; font-weight: 900;">${isLocalAi ? 'AI' : lobby ? `${lobby.countdownSec}s` : '10s'}</span>
        </div>
      </div>

      ${
        noticeMessage
          ? `<div class="notice-banner-sky">${iconSvg('bot', 'icon icon-md text-sky-soft')}<span>${escapeHtml(noticeMessage)}</span></div>`
          : ''
      }

      ${
        errorMessage
          ? `<div class="error-banner">${iconSvg('shieldAlert', 'icon icon-md text-red')}<span>${escapeHtml(errorMessage)}</span></div>`
          : ''
      }

      <div class="option-grid-2" style="margin-top: 16px;">
        ${slots
          .map((slotIdx) => {
            const p = lobby?.participants[slotIdx];
            if (!p) {
              return `
                <div class="lobby-slot-empty">
                  <div class="lobby-avatar" style="background: #171717; border-color: rgba(255,255,255,0.08); color: #525252;">#${slotIdx + 1}</div>
                  <div>
                    <div class="text-muted" style="font-weight: 700;">Searching open slot...</div>
                    <div style="font-size: 11px; color: #737373;">Waiting for player or AI fill</div>
                  </div>
                </div>
              `;
            }
            const carSpec = CAR_SPECS.find((c) => c.id === p.carId) ?? CAR_SPECS[0];
            return `
              <div class="lobby-slot-filled ${p.isBot ? 'is-bot' : ''}">
                <div class="row-gap-2">
                  <div class="lobby-avatar" style="background-color: ${escapeHtml(p.carColor)};">
                    ${p.isBot ? iconSvg('bot', 'icon icon-md') : iconSvg('user', 'icon icon-md')}
                  </div>
                  <div>
                    <div class="font-display" style="font-size: 12px; font-weight: 800;">${escapeHtml(p.name)}</div>
                    <div class="row-gap-1 text-soft" style="margin-top: 2px; font-size: 11px;">
                      ${iconSvg('car', 'icon icon-xs text-amber')}
                      <span>${escapeHtml(carSpec.name)}</span>
                      <span class="text-muted">·</span>
                      ${
                        p.isBot
                          ? `<span class="text-sky-soft" style="font-weight: 700;">AI Driver${p.botDifficulty ? ` (${escapeHtml(p.botDifficulty)})` : ''}</span>`
                          : '<span class="text-emerald-soft" style="font-weight: 700;">Human Player</span>'
                      }
                    </div>
                  </div>
                </div>
                <span class="text-emerald" style="font-size: 10px; font-weight: 800; letter-spacing: 0.08em;">READY</span>
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="row-between" style="margin-top: 20px;">
        <div class="text-muted" style="font-size: 12px; font-weight: 600;">
          Participants: <span style="color: #fff;">${count}/4</span>
        </div>
        <button type="button" data-mm-cancel class="btn-dark" style="padding: 8px 20px;">CANCEL MATCHMAKING</button>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-mm-cancel]').forEach((btn) => {
    btn.addEventListener('click', onCancel);
  });
}
