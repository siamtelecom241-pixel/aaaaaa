import {
  CarModelId,
  MapId,
  MpCombatHitEvent,
  MpConnectionStatus,
  MpKnockoutEvent,
  MpLobbyState,
  MpMatchResult,
  MpMissileImpactEvent,
  MpParticipantLobby,
  MpRespawnEvent,
  MpWeaponFireEvent,
  MpWorldSnapshot,
  WeatherMode,
} from '../types/game';
import { sanitizeMapId, sanitizeWeatherMode } from '../../shared/mapConfigs';
import { LocalArenaMatch } from './LocalArenaMatch';

export interface MpMatchStartPayload {
  roomId: string;
  mapId: MapId;
  weatherMode: WeatherMode;
  localPlayerId: string;
  participants: MpParticipantLobby[];
  spawn: { x: number; y: number; z: number; yaw: number };
}

export interface MpClientCallbacks {
  onStatusChange: (status: MpConnectionStatus, pingMs: number) => void;
  onLobbyUpdate: (lobby: MpLobbyState) => void;
  onMatchStart: (payload: MpMatchStartPayload) => void;
  onWorldSnapshot: (snapshot: MpWorldSnapshot) => void;
  onCombatHit: (ev: MpCombatHitEvent) => void;
  onWeaponFire?: (ev: MpWeaponFireEvent) => void;
  onMissileLaunch?: (ev: {
    ownerId: string;
    targetId: string | null;
    x: number;
    y: number;
    z: number;
  }) => void;
  onMissileImpact?: (ev: MpMissileImpactEvent) => void;
  onKnockout: (ev: MpKnockoutEvent) => void;
  onRespawn: (ev: MpRespawnEvent) => void;
  onMatchOver: (result: MpMatchResult) => void;
  onNotice?: (message: string | null) => void;
  onError: (message: string) => void;
}

export interface JoinMatchmakingParams {
  playerName: string;
  carId: CarModelId;
  carColor: string;
  stripeColor: string;
  mapId: MapId;
  weatherMode: WeatherMode;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private localMatch: LocalArenaMatch | null = null;
  private hasOpenedOnce = false;
  private status: MpConnectionStatus = 'disconnected';
  private pingMs = 0;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private connectTimeoutTimer: number | null = null;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 2;
  private intentionalClose = false;
  private sessionToken = '';
  private lastJoinParams: JoinMatchmakingParams | null = null;
  private callbacks: MpClientCallbacks;

  constructor(callbacks: MpClientCallbacks) {
    this.callbacks = callbacks;
  }

  private resolveWsUrl(): string | null {
    const rawConfigured = (import.meta.env.VITE_MULTIPLAYER_WS_URL ?? '').trim();
    if (rawConfigured) {
      try {
        const baseProto = window.location.protocol === 'https:' ? 'https:' : 'http:';
        const parsed = new URL(rawConfigured, `${baseProto}//${window.location.host}`);
        if (parsed.protocol === 'http:') parsed.protocol = 'ws:';
        if (parsed.protocol === 'https:') parsed.protocol = 'wss:';
        if (
          window.location.protocol === 'https:' &&
          parsed.protocol === 'ws:' &&
          parsed.hostname !== 'localhost' &&
          parsed.hostname !== '127.0.0.1'
        ) {
          parsed.protocol = 'wss:';
        }
        if (!parsed.pathname || parsed.pathname === '/') {
          parsed.pathname = '/ws';
        }
        return parsed.toString();
      } catch {
        return rawConfigured;
      }
    }

    // In standalone static production builds (CrazyGames, Netlify, vite preview, file:),
    // skip same-origin /ws guesses when VITE_MULTIPLAYER_WS_URL is unset so no 404/WS errors occur.
    if (
      import.meta.env.PROD ||
      window.location.protocol === 'file:' ||
      window.location.hostname.endsWith('.crazygames.com') ||
      window.location.hostname.endsWith('.crazygamesusercontent.com')
    ) {
      return null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  public joinMatchmaking(params: JoinMatchmakingParams): void {
    this.stopLocalMatch();
    this.callbacks.onNotice?.(null);
    this.lastJoinParams = params;
    this.intentionalClose = false;
    this.hasOpenedOnce = false;
    this.reconnectAttempts = 0;
    this.connectAndJoin();
  }

  private startLocalAiFallback(noticeMessage?: string): void {
    if (!this.lastJoinParams || this.intentionalClose) return;
    this.stopLocalMatch();
    this.pingMs = 0;
    this.setStatus('local');
    this.callbacks.onNotice?.(
      noticeMessage ??
        'Offline AI Arena active — racing locally against 3 AI drivers (no live server required).'
    );
    this.localMatch = new LocalArenaMatch(this.lastJoinParams, {
      onLobbyUpdate: (lobby) => this.callbacks.onLobbyUpdate(lobby),
      onMatchStart: (payload) => this.callbacks.onMatchStart(payload),
      onWorldSnapshot: (snapshot) => this.callbacks.onWorldSnapshot(snapshot),
      onCombatHit: (ev) => this.callbacks.onCombatHit(ev),
      onWeaponFire: (ev) => this.callbacks.onWeaponFire?.(ev),
      onMissileLaunch: (ev) => this.callbacks.onMissileLaunch?.(ev),
      onMissileImpact: (ev) => this.callbacks.onMissileImpact?.(ev),
      onKnockout: (ev) => this.callbacks.onKnockout(ev),
      onRespawn: (ev) => this.callbacks.onRespawn(ev),
      onMatchOver: (result) => this.callbacks.onMatchOver(result),
    });
  }

  private stopLocalMatch(): void {
    if (this.localMatch) {
      this.localMatch.stop();
      this.localMatch = null;
    }
  }

  public setLocalPaused(paused: boolean): void {
    this.localMatch?.setPaused(paused);
  }

  private clearConnectTimeout(): void {
    if (this.connectTimeoutTimer !== null) {
      window.clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
  }

  private connectAndJoin(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN && this.lastJoinParams) {
        this.sendJoin(this.lastJoinParams);
      }
      return;
    }

    const url = this.resolveWsUrl();
    if (!url) {
      this.startLocalAiFallback(
        'Offline AI Arena mode — playing locally with 3 AI drivers (no live multiplayer server configured).'
      );
      return;
    }

    this.setStatus(this.sessionToken ? 'reconnecting' : 'connecting');

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.startLocalAiFallback(
        'Multiplayer server unreachable — switched seamlessly to offline 3-driver AI Arena.'
      );
      return;
    }
    this.ws = ws;

    this.clearConnectTimeout();
    this.connectTimeoutTimer = window.setTimeout(() => {
      if (ws.readyState === WebSocket.CONNECTING) {
        try {
          ws.close();
        } catch {
          // Ignore timeout close error
        }
      }
    }, 2200);

    ws.onopen = () => {
      this.clearConnectTimeout();
      this.hasOpenedOnce = true;
      this.reconnectAttempts = 0;
      this.callbacks.onNotice?.(null);
      this.setStatus('connected');
      this.startHeartbeat();
      if (this.lastJoinParams) {
        this.sendJoin(this.lastJoinParams);
      }
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');
      if (type === 'pong') {
        const sent = Number(msg.ts);
        if (Number.isFinite(sent)) {
          this.pingMs = Math.max(1, Math.round(performance.now() - sent));
          this.callbacks.onStatusChange(this.status, this.pingMs);
        }
        return;
      }

      if (type === 'matchmaking:joined') {
        this.sessionToken = String(msg.sessionToken || '');
        return;
      }

      if (type === 'lobby:update' && msg.lobby) {
        this.callbacks.onLobbyUpdate(msg.lobby as MpLobbyState);
        return;
      }

      if (type === 'match:start') {
        this.callbacks.onMatchStart({
          roomId: String(msg.roomId || ''),
          mapId: sanitizeMapId(msg.mapId),
          weatherMode: sanitizeWeatherMode(msg.weatherMode),
          localPlayerId: String(msg.localPlayerId || ''),
          participants: (msg.participants as MpParticipantLobby[]) || [],
          spawn: msg.spawn as { x: number; y: number; z: number; yaw: number },
        });
        return;
      }

      if (type === 'world:snapshot' && msg.snapshot) {
        this.callbacks.onWorldSnapshot(msg.snapshot as MpWorldSnapshot);
        return;
      }

      if (type === 'combat:hit' && msg.event) {
        this.callbacks.onCombatHit(msg.event as MpCombatHitEvent);
        return;
      }

      if (type === 'combat:fire' && msg.event) {
        this.callbacks.onWeaponFire?.(msg.event as MpWeaponFireEvent);
        return;
      }

      if (type === 'combat:missile_launch' && msg.event) {
        this.callbacks.onMissileLaunch?.(
          msg.event as {
            ownerId: string;
            targetId: string | null;
            x: number;
            y: number;
            z: number;
          }
        );
        return;
      }

      if (type === 'combat:missile_impact' && msg.event) {
        this.callbacks.onMissileImpact?.(msg.event as MpMissileImpactEvent);
        return;
      }

      if (type === 'combat:knockout' && msg.event) {
        this.callbacks.onKnockout(msg.event as MpKnockoutEvent);
        return;
      }

      if (type === 'combat:respawn' && msg.event) {
        this.callbacks.onRespawn(msg.event as MpRespawnEvent);
        return;
      }

      if (type === 'match:over' && msg.result) {
        this.callbacks.onMatchOver(msg.result as MpMatchResult);
        return;
      }

      if (type === 'error') {
        this.callbacks.onError(String(msg.message || 'Multiplayer error'));
      }
    };

    ws.onclose = () => {
      this.clearConnectTimeout();
      this.stopHeartbeat();
      this.ws = null;
      if (!this.intentionalClose && this.lastJoinParams) {
        if (this.hasOpenedOnce && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++;
          this.setStatus('reconnecting');
          if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
          this.reconnectTimer = window.setTimeout(() => {
            this.connectAndJoin();
          }, 1400);
        } else {
          // Gracefully fall back to self-contained AI Arena match so player is never stuck
          this.startLocalAiFallback(
            'Multiplayer server unreachable — switched seamlessly to offline 3-driver AI Arena.'
          );
        }
      } else {
        this.setStatus('disconnected');
      }
    };

    ws.onerror = () => {
      // Handled gracefully by onclose
    };
  }

  private sendJoin(params: JoinMatchmakingParams): void {
    this.send({
      type: 'matchmaking:join',
      sessionToken: this.sessionToken,
      playerName: params.playerName,
      carId: params.carId,
      carColor: params.carColor,
      stripeColor: params.stripeColor,
      mapId: params.mapId,
      weatherMode: params.weatherMode,
    });
  }

  public sendVehicleState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    vx: number;
    vz: number;
    steer: number;
    stuntPitch: number;
    stuntRoll: number;
    bodyPitch: number;
    bodyRoll: number;
    isDrifting: boolean;
    isBoosting: boolean;
  }): void {
    if (this.localMatch) {
      this.localMatch.updateLocalVehicleState(state);
      return;
    }
    this.send({ type: 'client:state', ...state });
  }

  public sendWeaponFire(dirX: number, dirY: number, dirZ: number): void {
    if (this.localMatch) {
      this.localMatch.fireLocalWeapon(dirX, dirY, dirZ);
      return;
    }
    this.send({ type: 'client:fire', dirX, dirY, dirZ });
  }

  public sendMissileLaunch(): void {
    if (this.localMatch) {
      this.localMatch.launchLocalMissile();
      return;
    }
    this.send({ type: 'client:missile' });
  }

  public leaveMatchmakingOrMatch(): void {
    this.intentionalClose = true;
    this.lastJoinParams = null;
    this.hasOpenedOnce = false;
    this.reconnectAttempts = 0;
    this.clearConnectTimeout();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopLocalMatch();
    this.callbacks.onNotice?.(null);
    this.send({ type: 'matchmaking:leave' });
    this.sessionToken = '';
    this.stopHeartbeat();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close error
      }
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'ping', ts: performance.now() });
    }, 2500);
  }

  private stopHeartbeat(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private setStatus(next: MpConnectionStatus): void {
    this.status = next;
    this.callbacks.onStatusChange(next, this.pingMs);
  }

  private send(payload: unknown): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send errors
    }
  }
}
