import { CAR_SPECS } from '../constants/gameData';
import { iconSvg } from './icons.js';
import { escapeHtml } from './utils.js';

export function renderVictoryModal(container, state, callbacks) {
  const { result, localPlayerId } = state;
  const isLocalWinner = result.winnerId === localPlayerId;
  const winnerCar = CAR_SPECS.find((c) => c.id === result.winnerCarId) ?? CAR_SPECS[0];
  const mins = Math.floor(result.matchDurationSec / 60);
  const secs = result.matchDurationSec % 60;

  container.className = 'modal-layer is-victory';
  container.innerHTML = `
    <div class="victory-top-banner">
      <div class="row-gap-2 text-amber">
        ${iconSvg('crown', 'icon icon-2xl')}
        <h2 class="font-display" style="margin: 0; font-size: 24px; font-weight: 900; letter-spacing: 0.06em;">
          ${isLocalWinner ? 'VICTORY! ARENA CHAMPION' : 'MATCH COMPLETE'}
        </h2>
        ${iconSvg('trophy', 'icon icon-2xl')}
      </div>

      <div class="row-center" style="margin-top: 8px; font-size: 14px; font-weight: 700;">
        <span class="text-muted">WINNER:</span>
        <span class="font-display text-amber-soft" style="font-size: 16px; font-weight: 900;">${escapeHtml(result.winnerName)}</span>
        <span class="text-muted">·</span>
        <span class="row-gap-1" style="color: #e5e5e5;">
          ${iconSvg('car', 'icon icon-md text-amber')}
          ${escapeHtml(winnerCar.name)}
        </span>
        ${
          result.winnerIsBot
            ? `<span class="badge-tag badge-sky">${iconSvg('bot', 'icon icon-xs')} AI Driver</span>`
            : ''
        }
      </div>

      <div class="row-center text-soft" style="margin-top: 6px; gap: 16px; font-size: 12px; font-weight: 700;">
        <span>Tags: ${result.winnerEliminations}</span>
        <span>Shield Rounds: ${result.winnerLives}/4</span>
        <span>Duration: ${mins}:${String(secs).padStart(2, '0')}</span>
      </div>
    </div>

    <div class="victory-bottom-dock">
      <div class="row-between" style="margin-bottom: 12px;">
        <span class="font-display text-amber" style="font-size: 12px; font-weight: 800; letter-spacing: 0.12em;">PULSE ARENA STANDINGS</span>
        <div class="row-gap-3" style="font-size: 12px; font-weight: 700;">
          <span class="row-gap-1 text-amber-soft">
            ${iconSvg('coins', 'icon icon-md text-amber')}
            +${result.localCoinsEarned.toLocaleString()} COINS
          </span>
          <span class="text-sky-soft">+${result.localXpEarned} XP</span>
          ${
            result.leveledUp
              ? `<span class="badge-tag badge-sky font-display">${iconSvg('sparkles', 'icon icon-xs')} LVL ${result.newLevel}!</span>`
              : ''
          }
        </div>
      </div>

      <div class="col-gap-1" style="gap: 6px;">
        ${result.standings
          .map((row) => {
            const car = CAR_SPECS.find((c) => c.id === row.carId) ?? CAR_SPECS[0];
            const isSelf = row.id === localPlayerId;
            const cls = row.placement === 1 ? 'first' : isSelf ? 'self' : '';
            return `
              <div class="standings-row ${cls}">
                <div class="row-gap-2">
                  <span class="font-display text-amber" style="width: 22px; font-size: 14px; font-weight: 900;">#${row.placement}</span>
                  <div style="width: 14px; height: 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.4); background-color: ${escapeHtml(row.carColor)};"></div>
                  <span class="font-display" style="font-weight: 700;">${escapeHtml(row.name)}</span>
                  <span class="text-muted" style="font-size: 11px;">(${escapeHtml(car.name)})</span>
                </div>
                <div class="row-gap-3 tabular-nums" style="font-weight: 700;">
                  <span class="badge-tag ${row.isBot ? 'badge-sky' : 'badge-green'}" style="font-size: 9px;">${row.isBot ? 'AI' : 'HUMAN'}</span>
                  <span class="text-amber-soft">${row.eliminations} TAGS</span>
                  <span class="text-soft">${row.damageDealt} PTS</span>
                  <span class="${row.eliminated ? 'text-sky' : 'text-emerald'}">${row.eliminated ? 'SPECTATING' : `${row.livesRemaining} ROUNDS`}</span>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="option-grid-3" style="margin-top: 16px;">
        <button type="button" data-vic-act="replay" class="btn-amber" style="padding: 10px;">
          ${iconSvg('play', 'icon icon-md')}
          PLAY AGAIN
        </button>
        <button type="button" data-vic-act="garage" class="btn-dark text-amber-soft" style="border-color: rgba(251, 191, 36, 0.4); padding: 10px;">
          ${iconSvg('car', 'icon icon-md')}
          RETURN TO GARAGE
        </button>
        <button type="button" data-vic-act="menu" class="btn-dark" style="padding: 10px;">
          ${iconSvg('home', 'icon icon-md')}
          MAIN MENU
        </button>
      </div>
    </div>
  `;

  container.querySelector('[data-vic-act="replay"]')?.addEventListener('click', callbacks.onPlayAgain);
  container.querySelector('[data-vic-act="garage"]')?.addEventListener('click', callbacks.onGoGarage);
  container.querySelector('[data-vic-act="menu"]')?.addEventListener('click', callbacks.onGoMenu);
}
