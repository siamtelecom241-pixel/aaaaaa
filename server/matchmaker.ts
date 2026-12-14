import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import { SERVER_CAR_SPECS, sanitizeMapId, sanitizeWeatherMode } from './arenaData.ts';
import type { ServerCarSpec } from './arenaData.ts';
import { CombatRoom } from './combatRoom.ts';

interface SocketBinding {
  roomId: string;
  participantId: string;
  sessionToken: string;
}

export class Matchmaker {
  private rooms = new Map<string, CombatRoom>();
  private socketToBinding = new Map<WebSocket, SocketBinding>();
  private sessionToRoom = new Map<string, string>();
  private roomSeq = 1;

  public getStats() {
    let activePlayers = 0;
    for (const r of this.rooms.values()) {
      activePlayers += r.getRealPlayerCount();
    }
    return {
      rooms: this.rooms.size,
      activePlayers,
    };
  }

  public handleSocketConnection(ws: WebSocket): void {
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'ping') {
        this.safeSend(ws, { type: 'pong', ts: msg.ts });
        return;
      }

      if (type === 'matchmaking:join') {
        this.handleJoin(ws, msg);
        return;
      }

      if (type === 'matchmaking:leave') {
        this.handleDisconnect(ws, true);
        return;
      }

      const binding = this.socketToBinding.get(ws);
      if (!binding) return;
      const room = this.rooms.get(binding.roomId);
      if (!room) return;

      if (type === 'client:state') {
        room.handleClientState(binding.participantId, msg);
      } else if (type === 'client:fire') {
        room.handleClientFire(binding.participantId, msg);
      } else if (type === 'client:missile') {
        room.handleClientMissile(binding.participantId);
      }
    });

    ws.on('close', () => {
      this.handleDisconnect(ws, false);
    });

    ws.on('error', () => {
      this.handleDisconnect(ws, false);
    });
  }

  private sanitizeName(raw: unknown): string {
    const s = String(raw ?? 'PLAYER 01')
      .replace(/[^a-zA-Z0-9 _.-]/g, '')
      .trim()
      .slice(0, 16);
    return s.length > 0 ? s.toUpperCase() : 'PLAYER 01';
  }

  private handleJoin(ws: WebSocket, msg: Record<string, unknown>): void {
    // If socket already bound, clean up old binding first
    if (this.socketToBinding.has(ws)) {
      this.handleDisconnect(ws, true);
    }

    const requestedToken = String(msg.sessionToken || '').trim();
    const sessionToken = requestedToken || crypto.randomUUID();

    // Check reconnect into active room first
    const existingRoomId = this.sessionToRoom.get(sessionToken);
    if (existingRoomId) {
      const existingRoom = this.rooms.get(existingRoomId);
      if (existingRoom && existingRoom.phase !== 'ended') {
        const reconnected = existingRoom.reconnectHuman(sessionToken, ws);
        if (reconnected) {
          this.socketToBinding.set(ws, {
            roomId: existingRoom.roomId,
            participantId: reconnected.id,
            sessionToken,
          });
          this.safeSend(ws, {
            type: 'matchmaking:joined',
            roomId: existingRoom.roomId,
            participantId: reconnected.id,
            sessionToken,
          });
          return;
        }
      }
      this.sessionToRoom.delete(sessionToken);
    }

    const mapId = sanitizeMapId(msg.mapId);
    const weatherMode = sanitizeWeatherMode(msg.weatherMode);

    // Find an existing open waiting room matching the chosen map & weather mode
    let targetRoom: CombatRoom | null = null;
    for (const r of this.rooms.values()) {
      if (r.hasHumanSpace() && r.mapId === mapId && r.weatherMode === weatherMode) {
        targetRoom = r;
        break;
      }
    }

    if (!targetRoom) {
      const roomId = `arena_${this.roomSeq++}`;
      targetRoom = new CombatRoom(roomId, mapId, weatherMode, (endedId) => {
        this.rooms.delete(endedId);
        for (const [tok, rId] of this.sessionToRoom.entries()) {
          if (rId === endedId) this.sessionToRoom.delete(tok);
        }
      });
      this.rooms.set(roomId, targetRoom);
    }

    const rawCarId = String(msg.carId || 'apex_gt') as ServerCarSpec['id'];
    const carId: ServerCarSpec['id'] = SERVER_CAR_SPECS[rawCarId] ? rawCarId : 'apex_gt';
    const rawColor = String(msg.carColor || '#f5b800');
    const carColor = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : '#f5b800';
    const rawStripe = String(msg.stripeColor || 'none');
    const stripeColor =
      rawStripe === 'none' || /^#[0-9a-fA-F]{6}$/.test(rawStripe) ? rawStripe : 'none';

    const participantId = `p_${crypto.randomBytes(5).toString('hex')}`;
    const joined = targetRoom.addHumanPlayer({
      id: participantId,
      sessionToken,
      socket: ws,
      name: this.sanitizeName(msg.playerName),
      carId,
      carColor,
      stripeColor,
    });

    if (!joined) {
      this.safeSend(ws, { type: 'error', message: 'Room full, please retry.' });
      return;
    }

    this.socketToBinding.set(ws, {
      roomId: targetRoom.roomId,
      participantId: joined.id,
      sessionToken,
    });
    this.sessionToRoom.set(sessionToken, targetRoom.roomId);

    this.safeSend(ws, {
      type: 'matchmaking:joined',
      roomId: targetRoom.roomId,
      participantId: joined.id,
      sessionToken,
    });
  }

  private handleDisconnect(ws: WebSocket, immediateLeave: boolean): void {
    const binding = this.socketToBinding.get(ws);
    if (!binding) return;
    this.socketToBinding.delete(ws);

    if (immediateLeave) {
      this.sessionToRoom.delete(binding.sessionToken);
    }

    const room = this.rooms.get(binding.roomId);
    if (room) {
      room.handleDisconnect(binding.participantId, immediateLeave);
    }
  }

  private safeSend(ws: WebSocket, data: unknown): void {
    if (ws.readyState === 1) {
      try {
        ws.send(JSON.stringify(data));
      } catch {
        // Ignore send errors
      }
    }
  }
}
