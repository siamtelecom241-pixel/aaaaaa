# Remix Drift Arena 3D

Production web build and standalone multiplayer server setup for **Remix Drift Arena 3D** — a Three.js 3D sports-car drifting, nitro boost, aerial stunt, and non-violent **Pulse Tag** arena game prepared for browser hosting and CrazyGames HTML5 submission.

## Architecture Overview

- **Frontend (`index.html`, `src/`)**:
  - **3D Engine (`src/game/`)**: Three.js WebGL2 engine (`DriftGameEngine.ts`, `DriftPhysics.ts`, `CarBuilder.ts`, `ArenaBuilder.ts`, `WeatherSystem.ts`, `ParticleAndSkidSystem.ts`, `OpponentManager.ts`, `WeaponAndTargetSystem.ts`) supporting 5 custom sports cars, 3 arenas (`Valhalla Azure`, `Open Stunt`, `Extreme Drift`), 3 weather presets (`Sunny`, `Snow`, `Night`), and real-time suspension/drift/stunt physics.
  - **Non-Violent Pulse Tag Mechanics**: All combat elements were refactored into futuristic arcade **Pulse Emitters**, glowing **Energy Beacons**, **Shield Meters (200 Shield / 4 Rounds)**, and **Surge Pods** with synthesized Web Audio SFX (`src/audio/SoundEngine.ts`) and cyan/gold particle effects.
  - **UI & Controls (`src/ui/`)**: Vanilla JS HUD, Garage, Maps & Weather selector, Pause/Victory/Game Over modals, Keybinding remapper, and Mobile Touch Controller customizer (`src/ui/controllerCustomizer.js`).
  - **Platform Integration (`src/platform/crazyGamesSdk.ts`)**: Official CrazyGames HTML5 SDK v3 (`crazygames-sdk-v3.js`) wrapper supporting `init()`, `sdkGameLoadingStart()` / `sdkGameLoadingStop()`, `gameplayStart()` / `gameplayStop()`, and `CrazyGames.SDK.data` cloud save mirroring with `localStorage` fallback.
  - **Lifecycle & Pause**: Staged `#loading-overlay` progress indicator during Three.js startup, automatic `visibilitychange` / `blur` single-player pausing, input clearing, and Web Audio suspend/resume.
- **Multiplayer Backend (`server.ts`, `server/`, `shared/`)**:
  - Authoritative 20 Hz Node.js + Express + `ws` simulation (`Matchmaker`, `CombatRoom`, `botAI`) with 4-player matchmaking + AI driver backfill, health check at `/api/health`, and WebSocket upgrade at `/ws`.
  - Configurable to run either unified (`NODE_ENV=production node dist-server/server.mjs`) or standalone WebSocket-only (`SERVE_STATIC=false`).

## Environment Variables

Copy `.env.example` as needed:

| Variable | Target | Default | Description |
| --- | --- | --- | --- |
| `VITE_MULTIPLAYER_WS_URL` | Frontend build (`vite build`) | `""` (same-origin `/ws`) | Full WebSocket URL (`wss://your-server.example.com/ws`) for separate static/CrazyGames hosting. Auto-upgrades `ws://` to `wss://` on HTTPS pages. |
| `PORT` | Server (`server.ts` / `dist-server/server.mjs`) | `3000` | HTTP & WebSocket listening port. |
| `NODE_ENV` | Server | `development` | Set to `production` to disable Vite dev middleware. |
| `SERVE_STATIC` | Server | `true` | Set to `false` when running purely as a standalone multiplayer WebSocket backend. |
| `CORS_ORIGIN` | Server | `*` | `Access-Control-Allow-Origin` header value for `/api/health`. |

## Build & Run Commands

```bash
# 1. Local full-stack development (Vite middleware + WebSocket server on port 3000)
npm run dev

# 2. Build static browser bundle -> dist/
npm run build

# 3. Build standalone Node.js multiplayer bundle -> dist-server/server.mjs
npm run build:server

# 4. Run standalone WebSocket server (no static SPA serving)
npm run start:server

# 5. Typecheck & lint
npm run lint
```

### Building for CrazyGames with Remote Multiplayer

```bash
VITE_MULTIPLAYER_WS_URL="wss://multiplayer.yourdomain.com/ws" npm run build
```

Upload the zipped contents of `dist/` (`index.html` at the ZIP root — prebuilt at `release/remix-drift-arena-3d-web.zip`). If `VITE_MULTIPLAYER_WS_URL` is omitted on a `.crazygames.com` host, Single Player modes run completely offline/standalone while Online Multiplayer displays a graceful unavailability notice instead of hanging.

## Release Archives (`release/`)

- `release/remix-drift-arena-3d-web.zip`: Static CrazyGames-ready web bundle (`index.html` + `assets/*`, ~3.9 MB uncompressed, relative `./` asset paths, unused editor assets excluded).
- `release/remix-drift-arena-3d-server.zip`: Portable standalone Node.js server (`server.mjs`, minimal `package.json`, `.env.example`). Deploy with `npm install --omit=dev && npm start`.
- `release/remix-drift-arena-3d-source-backup.tar.gz`: Unmodified pre-edit source snapshot.

## CrazyGames Publishing Checklist

- [x] Non-violent arcade mechanics (Pulse Emitters, Energy Beacons, Shields, Surge Pods; zero firearms, blood, or gunfire SFX).
- [x] Official CrazyGames HTML5 SDK v3 loaded asynchronously with safe local/offline fallback (`src/platform/crazyGamesSdk.ts`).
- [x] `sdkGameLoadingStart()` / `sdkGameLoadingStop()` aligned with staged `#loading-overlay` initialization.
- [x] `gameplayStart()` / `gameplayStop()` paired cleanly across play, pause, modals, focus loss, and end screens.
- [x] `CrazyGames.SDK.data` cloud persistence mirrored alongside `localStorage`.
- [x] Auto-pause, input clearing, and Web Audio suspend/resume on `visibilitychange` and window `blur`.
- [x] Relative asset base (`base: './'`), no dev sourcemaps, responsive canvas resize & fullscreen support.
- [x] `npm run lint` (`tsc --noEmit`) and `vite build` pass cleanly.
- [ ] Headless/live Chromium WebGL render & interactive CrazyGames QA Inspector pass (not executed in container; Chromium/Playwright unavailable).
