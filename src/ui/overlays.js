import { iconSvg } from './icons.js';
import { escapeHtml } from './utils.js';

export function renderPauseModal(container, state, callbacks) {
  const { sessionKind, hud, mpConnectionStatus } = state;
  const canFinishEarly =
    sessionKind === 'single' &&
    (hud.totalScore > 0 || hud.targetsDestroyedThisRun > 0 || hud.stuntCountThisRun > 0);

  container.className = 'modal-layer';
  container.innerHTML = `
    <div class="modal-backdrop"></div>
    <div class="modal-card modal-sm">
      <h2 class="font-display text-amber" style="margin: 0; font-size: 24px; font-weight: 900; letter-spacing: 0.06em;">
        ${sessionKind === 'multiplayer' ? 'MATCH PAUSED' : 'PAUSED'}
      </h2>
      <p class="text-muted" style="margin: 4px 0 0; font-size: 12px; font-weight: 600;">
        ${
          sessionKind === 'multiplayer'
            ? mpConnectionStatus === 'local'
              ? 'AI Arena match paused'
              : 'Online match remains active in the arena'
            : `SCORE: ${hud.totalScore.toLocaleString()} · BEACONS: ${hud.targetsDestroyedThisRun}`
        }
      </p>

      <div class="col-gap-2" style="margin-top: 20px; gap: 10px;">
        <button type="button" data-pause-act="resume" class="btn-amber w-full" style="padding: 12px;">
          ${iconSvg('play', 'icon icon-md')}
          RESUME
        </button>

        ${
          canFinishEarly
            ? `
          <button type="button" data-pause-act="finish" class="btn-finish-green w-full">
            ${iconSvg('checkCircle', 'icon icon-md')}
            FINISH &amp; CLAIM REWARDS
          </button>
        `
            : ''
        }

        ${
          sessionKind === 'single'
            ? `
          <button type="button" data-pause-act="restart" class="btn-dark w-full" style="padding: 10px;">
            ${iconSvg('rotateCcw', 'icon icon-md text-amber')}
            RESTART ARENA
          </button>
        `
            : ''
        }

        <button type="button" data-pause-act="settings" class="btn-dark w-full" style="padding: 10px;">
          ${iconSvg('settings', 'icon icon-md text-soft')}
          SETTINGS &amp; CONTROLS
        </button>

        <button type="button" data-pause-act="menu" class="btn-dark w-full text-soft" style="padding: 10px;">
          ${iconSvg('home', 'icon icon-md')}
          ${sessionKind === 'multiplayer' ? 'LEAVE MATCH TO MENU' : 'MAIN MENU'}
        </button>
      </div>
    </div>
  `;

  container.querySelector('[data-pause-act="resume"]')?.addEventListener('click', callbacks.onResume);
  container.querySelector('[data-pause-act="finish"]')?.addEventListener('click', callbacks.onFinishEarly);
  container.querySelector('[data-pause-act="restart"]')?.addEventListener('click', callbacks.onRestart);
  container.querySelector('[data-pause-act="settings"]')?.addEventListener('click', callbacks.onOpenSettings);
  container.querySelector('[data-pause-act="menu"]')?.addEventListener('click', callbacks.onGoMenu);
}

export function renderGameOverModal(container, state, callbacks) {
  const { hud, roundReward } = state;

  container.className = 'modal-layer';
  container.innerHTML = `
    <div class="modal-backdrop"></div>
    <div class="modal-card modal-md">
      <div style="display:flex;justify-content:center;">${iconSvg('trophy', 'icon icon-hero text-amber')}</div>
      <h2 class="font-display" style="margin: 8px 0 0; font-size: 20px; font-weight: 900; letter-spacing: 0.06em;">
        ${hud.gameMode === 'free_roam' ? 'SESSION SUMMARY' : 'CHALLENGE COMPLETE'}
      </h2>
      ${
        hud.modeOutcomeText
          ? `<p class="font-display text-amber" style="margin: 4px 0 0; font-size: 14px; font-weight: 700;">${escapeHtml(hud.modeOutcomeText)}</p>`
          : ''
      }

      <div class="summary-stats-grid">
        <div>
          <div class="text-muted" style="font-size: 10px;">SCORE</div>
          <div class="font-display tabular-nums" style="font-size: 16px; font-weight: 900;">${hud.totalScore.toLocaleString()}</div>
        </div>
        <div>
          <div class="text-muted" style="font-size: 10px;">BEST DRIFT</div>
          <div class="font-display text-amber tabular-nums" style="font-size: 16px; font-weight: 900;">${hud.bestDrift.toLocaleString()}</div>
        </div>
        <div>
          <div class="text-muted" style="font-size: 10px;">BEACONS</div>
          <div class="font-display text-sky tabular-nums" style="font-size: 16px; font-weight: 900;">${hud.targetsDestroyedThisRun}</div>
        </div>
      </div>

      ${
        roundReward
          ? `
        <div class="reward-box">
          <div class="row-between" style="font-weight: 700; color: #fcd34d;">
            <span class="row-gap-1">
              ${iconSvg('coins', 'icon icon-md text-amber')}
              GOLD COINS EARNED
            </span>
            <span class="font-display tabular-nums" style="font-size: 16px; font-weight: 900;">
              +${roundReward.totalCoinsEarned.toLocaleString()}
            </span>
          </div>
          <div class="reward-breakdown-grid">
            <div class="row-between"><span>Round Completion</span><span class="tabular-nums">+${roundReward.baseCoins}</span></div>
            <div class="row-between"><span>Challenge Win</span><span class="tabular-nums">+${roundReward.winBonus}</span></div>
            <div class="row-between"><span>Drift Bonus</span><span class="tabular-nums">+${roundReward.driftCoins}</span></div>
            <div class="row-between"><span>Stunts &amp; Beacons</span><span class="tabular-nums">+${roundReward.stuntCoins + roundReward.targetCoins}</span></div>
          </div>
          <div class="reward-xp-row">
            <span>XP GAINED: +${roundReward.xpEarned}</span>
            ${
              roundReward.leveledUp
                ? `<span class="badge-tag badge-sky font-display">${iconSvg('sparkles', 'icon icon-xs')} LEVEL UP! LVL ${roundReward.newLevel}</span>`
                : ''
            }
          </div>
        </div>
      `
          : ''
      }

      <div class="row-gap-2" style="margin-top: 20px;">
        <button type="button" data-go-act="garage" class="btn-dark flex-1 text-amber-soft" style="border-color: rgba(251, 191, 36, 0.4); padding: 10px;">GARAGE</button>
        <button type="button" data-go-act="menu" class="btn-dark flex-1" style="padding: 10px;">MENU</button>
        <button type="button" data-go-act="replay" class="btn-amber flex-1" style="padding: 10px;">PLAY AGAIN</button>
      </div>
    </div>
  `;

  container.querySelector('[data-go-act="garage"]')?.addEventListener('click', callbacks.onGoGarage);
  container.querySelector('[data-go-act="menu"]')?.addEventListener('click', callbacks.onGoMenu);
  container.querySelector('[data-go-act="replay"]')?.addEventListener('click', callbacks.onPlayAgain);
}

export function renderInstallGuideModal(container, androidStatus, onClose) {
  const isIOS = Boolean(androidStatus?.isIOS);
  const isAndroid = Boolean(androidStatus?.isAndroidDevice);

  container.className = 'modal-layer';
  container.innerHTML = `
    <div class="modal-backdrop"></div>
    <div class="modal-card modal-sm" style="text-align: left;">
      <div class="row-between" style="margin-bottom: 10px;">
        <div class="row-gap-2">
          ${iconSvg('smartphone', 'icon icon-lg text-emerald')}
          <h2 class="font-display text-amber" style="margin: 0; font-size: 16px; font-weight: 900; letter-spacing: 0.05em;">
            ${isIOS ? 'INSTALL ON IPHONE / IPAD' : 'INSTALL ANDROID APP'}
          </h2>
        </div>
        <button type="button" data-inst-close="1" class="btn-icon-square">${iconSvg('x', 'icon icon-md')}</button>
      </div>

      ${
        isIOS
          ? `
        <p class="text-soft" style="margin: 0 0 12px; font-size: 13px; line-height: 1.45;">
          Add <strong>Drift Arena 3D</strong> to your home screen for fullscreen offline play:
        </p>
        <div class="settings-box col-gap-2" style="padding: 12px; font-size: 12px; color: #e5e5e5;">
          <div>1. Tap the <strong>Share</strong> icon in the Safari toolbar.</div>
          <div>2. Scroll down and tap <strong>Add to Home Screen</strong>.</div>
          <div>3. Tap <strong>Add</strong> to launch in fullscreen app mode.</div>
        </div>
      `
          : `
        <p class="text-soft" style="margin: 0 0 12px; font-size: 13px; line-height: 1.45;">
          Install <strong>Drift Arena 3D</strong> directly onto your ${isAndroid ? 'Android device' : 'device'} for fullscreen landscape gameplay, home-screen launch, and full offline play:
        </p>
        <div class="settings-box col-gap-2" style="padding: 12px; font-size: 12px; color: #e5e5e5;">
          <div>1. Open your browser menu (<strong>⋮</strong> in Chrome or Edge).</div>
          <div>2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</div>
          <div>3. Confirm <strong>Install</strong> to create the native app icon.</div>
        </div>
      `
      }

      <button type="button" data-inst-close="1" class="btn-amber w-full" style="margin-top: 16px; padding: 10px;">
        GOT IT
      </button>
    </div>
  `;

  container.querySelectorAll('[data-inst-close]').forEach((btn) => {
    btn.addEventListener('click', onClose);
  });
}

