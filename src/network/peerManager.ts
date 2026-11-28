import Peer, { DataConnection } from 'peerjs';
import { AISpeed, BoardMode, GameState, LobbySeat, PlayerColor } from '../engine/types';
import {
  ClientAction,
  ClientMessage,
  HostMessage,
  generateRoomCode,
  normalizeRoomCode,
  roomCodeToPeerId,
  sanitizeStateForPlayer,
} from './protocol';

const SEAT_COLORS: PlayerColor[] = ['red', 'blue', 'white', 'orange'];
const DEFAULT_AI_NAMES = ['אלון', 'דנה', 'נועם', 'תמר'];

const PEER_OPTIONS = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  },
};

export interface HostCallbacks {
  onRoomReady: (roomCode: string, seats: LobbySeat[]) => void;
  onLobbyChanged: (seats: LobbySeat[]) => void;
  onClientAction: (seatId: number, action: ClientAction) => void;
  onClientDisconnected: (seatId: number) => void;
  onError: (message: string) => void;
  getBoardSettings: () => { boardMode: BoardMode; aiSpeed: AISpeed };
  getCurrentGameState: () => GameState;
}

export interface ClientCallbacks {
  onLobbyUpdate: (msg: Extract<HostMessage, { type: 'LOBBY_UPDATE' }>) => void;
  onStateSync: (msg: Extract<HostMessage, { type: 'STATE_SYNC' }>) => void;
  onHostDisconnected: (message: string) => void;
  onError: (message: string) => void;
}

class PeerManager {
  private peer: Peer | null = null;
  private hostConnections = new Map<number, DataConnection>();
  private clientConn: DataConnection | null = null;
  private mode: 'offline' | 'host' | 'client' = 'offline';
  private roomCode: string | null = null;
  private seats: LobbySeat[] = [];
  private hostCallbacks: HostCallbacks | null = null;

  getMode() {
    return this.mode;
  }

  getRoomCode() {
    return this.roomCode;
  }

  private buildInitialSeats(hostName: string): LobbySeat[] {
    return SEAT_COLORS.map((color, idx) => ({
      seatId: idx,
      name: idx === 0 ? hostName.trim() || 'אלון' : DEFAULT_AI_NAMES[idx],
      color,
      isAI: idx !== 0,
      connected: idx === 0,
      isHost: idx === 0,
    }));
  }

  createRoom(hostName: string, callbacks: HostCallbacks): void {
    this.destroy();
    this.mode = 'host';
    this.hostCallbacks = callbacks;
    this.seats = this.buildInitialSeats(hostName);

    const tryBindPeer = (attempt = 0) => {
      const code = generateRoomCode();
      const peerId = roomCodeToPeerId(code);
      const peer = new Peer(peerId, PEER_OPTIONS);
      this.peer = peer;

      peer.on('open', () => {
        if (this.peer !== peer) return;
        this.roomCode = code;
        callbacks.onRoomReady(code, [...this.seats]);
      });

      peer.on('connection', (conn) => {
        if (this.peer !== peer) {
          conn.close();
          return;
        }
        this.handleIncomingConnection(conn);
      });

      peer.on('error', (err) => {
        if (this.peer !== peer) return;
        if (err.type === 'unavailable-id' && attempt < 3) {
          peer.destroy();
          tryBindPeer(attempt + 1);
          return;
        }
        callbacks.onError(this.translatePeerError(err.type, err.message));
      });
    };

    tryBindPeer(0);
  }

  private handleIncomingConnection(conn: DataConnection): void {
    let assignedSeatId: number | null = null;

    conn.on('data', (raw) => {
      const msg = raw as ClientMessage;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'JOIN') {
        if (assignedSeatId !== null) return;

        // Only allow joining while in lobby or allow replacing AI seat if still in MENU
        const currentState = this.hostCallbacks?.getCurrentGameState();
        if (currentState && currentState.phase !== 'MENU') {
          conn.send({
            type: 'ERROR',
            message: 'המשחק בחדר זה כבר התחיל',
          } satisfies HostMessage);
          setTimeout(() => conn.close(), 150);
          return;
        }

        const openSeat = this.seats.find((s) => !s.isHost && s.isAI);
        if (!openSeat) {
          conn.send({
            type: 'ERROR',
            message: 'החדר מלא (מקסימום 4 שחקנים)',
          } satisfies HostMessage);
          setTimeout(() => conn.close(), 150);
          return;
        }

        assignedSeatId = openSeat.seatId;
        const cleanName =
          (msg.name || '').trim().slice(0, 16) || `שחקן ${assignedSeatId + 1}`;

        this.seats = this.seats.map((s) =>
          s.seatId === assignedSeatId
            ? { ...s, name: cleanName, isAI: false, connected: true }
            : s
        );
        this.hostConnections.set(assignedSeatId, conn);
        this.hostCallbacks?.onLobbyChanged([...this.seats]);
        this.broadcastLobby();
        return;
      }

      if (msg.type === 'ACTION' && assignedSeatId !== null) {
        this.hostCallbacks?.onClientAction(assignedSeatId, msg.action);
        return;
      }

      if (msg.type === 'LEAVE' && assignedSeatId !== null) {
        this.handleClientDrop(assignedSeatId);
      }
    });

    conn.on('close', () => {
      if (assignedSeatId !== null) {
        this.handleClientDrop(assignedSeatId);
      }
    });

    conn.on('error', () => {
      if (assignedSeatId !== null) {
        this.handleClientDrop(assignedSeatId);
      }
    });
  }

  private handleClientDrop(seatId: number): void {
    if (!this.hostConnections.has(seatId)) return;
    this.hostConnections.delete(seatId);

    this.seats = this.seats.map((s) =>
      s.seatId === seatId
        ? {
            ...s,
            name: DEFAULT_AI_NAMES[seatId],
            isAI: true,
            connected: false,
          }
        : s
    );

    this.hostCallbacks?.onLobbyChanged([...this.seats]);
    this.hostCallbacks?.onClientDisconnected(seatId);
    this.broadcastLobby();
  }

  broadcastLobby(): void {
    if (this.mode !== 'host' || !this.roomCode || !this.hostCallbacks) return;
    const { boardMode, aiSpeed } = this.hostCallbacks.getBoardSettings();

    for (const [seatId, conn] of this.hostConnections.entries()) {
      if (!conn.open) continue;
      conn.send({
        type: 'LOBBY_UPDATE',
        roomCode: this.roomCode,
        seats: this.seats,
        boardMode,
        aiSpeed,
        yourSeatId: seatId,
      } satisfies HostMessage);
    }
  }

  broadcastGameState(state: GameState): void {
    if (this.mode !== 'host') return;
    for (const [seatId, conn] of this.hostConnections.entries()) {
      if (!conn.open) continue;
      const sanitized = sanitizeStateForPlayer(state, seatId);
      conn.send({
        type: 'STATE_SYNC',
        state: sanitized,
        yourSeatId: seatId,
      } satisfies HostMessage);
    }
  }

  joinRoom(
    rawRoomCode: string,
    playerName: string,
    callbacks: ClientCallbacks
  ): void {
    this.destroy();
    const code = normalizeRoomCode(rawRoomCode);
    if (code.length < 4) {
      callbacks.onError('יש להזין קוד חדר תקין (4 תווים)');
      return;
    }

    this.mode = 'client';
    this.roomCode = code;

    const peer = new Peer(PEER_OPTIONS);
    this.peer = peer;
    let opened = false;
    let receivedAnyMessage = false;

    const connectTimer = setTimeout(() => {
      if (!receivedAnyMessage && this.peer === peer) {
        callbacks.onError('לא ניתן להתחבר לחדר — בדוק את הקוד או שהמארח מחובר');
        this.destroy();
      }
    }, 12000);

    peer.on('open', () => {
      if (this.peer !== peer) return;
      const conn = peer.connect(roomCodeToPeerId(code), { reliable: true });
      this.clientConn = conn;

      conn.on('open', () => {
        if (this.peer !== peer) return;
        opened = true;
        conn.send({
          type: 'JOIN',
          name: playerName.trim() || 'שחקן',
        } satisfies ClientMessage);
      });

      conn.on('data', (raw) => {
        if (this.peer !== peer) return;
        receivedAnyMessage = true;
        clearTimeout(connectTimer);
        const msg = raw as HostMessage;
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'LOBBY_UPDATE') {
          callbacks.onLobbyUpdate(msg);
        } else if (msg.type === 'STATE_SYNC') {
          callbacks.onStateSync(msg);
        } else if (msg.type === 'ERROR') {
          callbacks.onError(msg.message);
          this.destroy();
        } else if (msg.type === 'HOST_DISCONNECTED') {
          callbacks.onHostDisconnected(msg.message);
        }
      });

      conn.on('close', () => {
        clearTimeout(connectTimer);
        if (this.peer !== peer) return;
        if (opened && receivedAnyMessage) {
          callbacks.onHostDisconnected('המארח התנתק מהחדר');
        } else {
          callbacks.onError('החיבור לחדר נסגר');
        }
      });

      conn.on('error', () => {
        clearTimeout(connectTimer);
        if (this.peer !== peer) return;
        callbacks.onError('שגיאת חיבור מול המארח');
      });
    });

    peer.on('error', (err) => {
      clearTimeout(connectTimer);
      if (this.peer !== peer) return;
      callbacks.onError(this.translatePeerError(err.type, err.message));
    });
  }

  sendAction(action: ClientAction): void {
    if (this.mode !== 'client' || !this.clientConn || !this.clientConn.open) {
      return;
    }
    this.clientConn.send({ type: 'ACTION', action } satisfies ClientMessage);
  }

  destroy(): void {
    if (this.mode === 'host') {
      for (const conn of this.hostConnections.values()) {
        try {
          if (conn.open) {
            conn.send({
              type: 'HOST_DISCONNECTED',
              message: 'המארח סגר את החדר',
            } satisfies HostMessage);
          }
          conn.close();
        } catch {
          // ignore close errors
        }
      }
    } else if (this.mode === 'client' && this.clientConn) {
      try {
        if (this.clientConn.open) {
          this.clientConn.send({ type: 'LEAVE' } satisfies ClientMessage);
        }
        this.clientConn.close();
      } catch {
        // ignore close errors
      }
    }

    this.hostConnections.clear();
    this.clientConn = null;
    this.hostCallbacks = null;
    this.mode = 'offline';
    this.roomCode = null;
    this.seats = [];

    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore destroy errors
      }
      this.peer = null;
    }
  }

  private translatePeerError(type: string | undefined, fallback: string): string {
    switch (type) {
      case 'peer-unavailable':
        return 'לא נמצא חדר עם הקוד הזה — ודא שהמארח פתח חדר';
      case 'network':
      case 'disconnected':
      case 'server-error':
        return 'בעיית רשת מול שרת האיתות — נסה שוב בעוד רגע';
      case 'browser-incompatible':
        return 'הדפדפן אינו תומך ב-WebRTC';
      default:
        return fallback || 'שגיאת תקשורת P2P';
    }
  }
}

export const peerManager = new PeerManager();
