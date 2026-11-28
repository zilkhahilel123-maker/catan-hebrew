import {
  AISpeed,
  BoardMode,
  GameState,
  LobbySeat,
  PlayerColor,
} from '../engine/types';
import {
  ClientAction,
  HostMessage,
  generateRoomCode,
  normalizeRoomCode,
  sanitizeStateForPlayer,
} from './protocol';

const FIREBASE_DB_URL =
  'https://catan-hebrew-default-rtdb.europe-west1.firebasedatabase.app';

const SEAT_COLORS: PlayerColor[] = ['red', 'blue', 'white', 'orange'];
const DEFAULT_AI_NAMES = ['אלון', 'דנה', 'נועם', 'תמר'];

const ROOM_STALE_MS = 2 * 60 * 60 * 1000;
const HOST_HEARTBEAT_MS = 8000;
const HOST_TIMEOUT_MS = 35000;
const CLIENT_HEARTBEAT_MS = 8000;
const CLIENT_TIMEOUT_MS = 38000;
const POLL_INTERVAL_MS = 1600;

interface RoomMetaRecord {
  status: 'lobby' | 'playing' | 'closed';
  boardMode: BoardMode;
  aiSpeed: AISpeed;
  seatsJson: string;
  hostAliveAt: number;
  seq: number;
}

interface JoinRequestRecord {
  clientId: string;
  name: string;
  ts: number;
}

interface JoinResponseRecord {
  ok: boolean;
  seatId?: number;
  message?: string;
}

interface ActionRecord {
  seatId: number;
  clientId: string;
  actionJson: string;
  ts: number;
}

interface SeatStateRecord {
  seq: number;
  stateJson: string;
}

interface LeaveOrHeartbeatRecord {
  clientId: string;
  ts: number;
}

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

async function fbRequest<T>(
  path: string,
  method: 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE',
  body?: unknown,
  keepalive = false
): Promise<T> {
  const url = `${FIREBASE_DB_URL}/${path}.json`;
  const res = await fetch(url, {
    method,
    cache: 'no-store',
    keepalive,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`Firebase HTTP ${res.status}`);
  }
  const text = await res.text();
  if (!text) return null as T;
  return JSON.parse(text) as T;
}

const fbGet = <T>(path: string) => fbRequest<T | null>(path, 'GET');
const fbPut = (path: string, body: unknown, keepalive = false) =>
  fbRequest<unknown>(path, 'PUT', body, keepalive);
const fbPost = (path: string, body: unknown) =>
  fbRequest<{ name: string }>(path, 'POST', body);
const fbPatch = (path: string, body: unknown, keepalive = false) =>
  fbRequest<unknown>(path, 'PATCH', body, keepalive);
const fbDelete = (path: string) => fbRequest<unknown>(path, 'DELETE');

function makeUid(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Dual-transport listener: Firebase REST Server-Sent Events (instant push)
 * backed by a lightweight polling timer so strict proxies never miss updates.
 */
function subscribeNode<T>(
  path: string,
  onData: (data: T | null) => void,
  isCurrentSession: () => boolean
): () => void {
  let closed = false;
  let es: EventSource | null = null;
  let currentValue: unknown = undefined;

  const deliver = (val: unknown) => {
    if (closed || !isCurrentSession()) return;
    currentValue = val;
    onData((val as T | null) ?? null);
  };

  const applyPatch = (relPath: string, data: unknown) => {
    if (relPath === '/' || relPath === '') {
      if (
        data &&
        typeof data === 'object' &&
        !Array.isArray(data) &&
        currentValue &&
        typeof currentValue === 'object' &&
        !Array.isArray(currentValue)
      ) {
        deliver({ ...(currentValue as Record<string, unknown>), ...(data as Record<string, unknown>) });
      } else {
        deliver(data);
      }
      return;
    }

    const keys = relPath.split('/').filter(Boolean);
    if (keys.length === 1) {
      const base =
        currentValue && typeof currentValue === 'object' && !Array.isArray(currentValue)
          ? { ...(currentValue as Record<string, unknown>) }
          : {};
      if (data === null) {
        delete base[keys[0]];
      } else {
        base[keys[0]] = data;
      }
      deliver(base);
    } else {
      // Nested patch: refresh full node cleanly
      void pollOnce();
    }
  };

  const pollOnce = async () => {
    if (closed || !isCurrentSession()) return;
    try {
      const val = await fbGet<T>(path);
      deliver(val);
    } catch {
      // Transient network hiccup; next poll retries
    }
  };

  if (typeof EventSource !== 'undefined') {
    try {
      es = new EventSource(`${FIREBASE_DB_URL}/${path}.json`);
      es.addEventListener('put', (ev) => {
        if (closed || !isCurrentSession()) return;
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as {
            path: string;
            data: unknown;
          };
          if (parsed.path === '/') {
            deliver(parsed.data);
          } else {
            applyPatch(parsed.path, parsed.data);
          }
        } catch {
          // ignore malformed SSE chunk
        }
      });
      es.addEventListener('patch', (ev) => {
        if (closed || !isCurrentSession()) return;
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as {
            path: string;
            data: unknown;
          };
          applyPatch(parsed.path, parsed.data);
        } catch {
          // ignore malformed SSE chunk
        }
      });
    } catch {
      es = null;
    }
  }

  void pollOnce();
  const pollTimer = setInterval(() => {
    void pollOnce();
  }, POLL_INTERVAL_MS);

  return () => {
    closed = true;
    clearInterval(pollTimer);
    if (es) {
      try {
        es.close();
      } catch {
        // ignore close error
      }
      es = null;
    }
  };
}

class FirebaseRoomManager {
  private mode: 'offline' | 'host' | 'client' = 'offline';
  private roomCode: string | null = null;
  private sessionId = 0;
  private seats: LobbySeat[] = [];
  private seatClientIds = new Map<number, string>();
  private seatLastSeen = new Map<number, number>();
  private processedJoinIds = new Set<string>();
  private processedActionIds = new Set<string>();
  private hostCallbacks: HostCallbacks | null = null;
  private unsubscribers: Array<() => void> = [];
  private intervals: Array<ReturnType<typeof setInterval>> = [];
  private cleanupUnload: (() => void) | null = null;

  private clientId: string | null = null;
  private clientSeatId: number | null = null;
  private lobbySeq = 0;
  private stateSeq = 0;
  private lastAppliedLobbySeq = -1;
  private lastAppliedStateSeq = -1;
  private lastRoomStatus: RoomMetaRecord['status'] | null = null;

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

  async createRoom(hostName: string, callbacks: HostCallbacks): Promise<void> {
    this.destroy();
    const mySession = ++this.sessionId;
    const isActive = () => this.sessionId === mySession && this.mode === 'host';

    this.mode = 'host';
    this.hostCallbacks = callbacks;
    this.seats = this.buildInitialSeats(hostName);
    this.lobbySeq = 1;
    this.stateSeq = 0;

    try {
      let chosenCode: string | null = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = generateRoomCode();
        const existing = await fbGet<RoomMetaRecord>(`rooms/${candidate}/meta`);
        const isAvailable =
          !existing ||
          existing.status === 'closed' ||
          Date.now() - (existing.hostAliveAt || 0) > ROOM_STALE_MS;
        if (isAvailable) {
          chosenCode = candidate;
          break;
        }
      }

      if (!chosenCode) {
        chosenCode = generateRoomCode();
      }
      if (!isActive()) return;

      this.roomCode = chosenCode;
      const { boardMode, aiSpeed } = callbacks.getBoardSettings();

      await fbDelete(`rooms/${chosenCode}`);
      if (!isActive()) return;

      const meta: RoomMetaRecord = {
        status: 'lobby',
        boardMode,
        aiSpeed,
        seatsJson: JSON.stringify(this.seats),
        hostAliveAt: Date.now(),
        seq: this.lobbySeq,
      };
      await fbPut(`rooms/${chosenCode}/meta`, meta);
      if (!isActive()) return;

      this.startHostListeners(chosenCode, mySession);
      callbacks.onRoomReady(chosenCode, [...this.seats]);
    } catch {
      if (!isActive()) return;
      callbacks.onError('לא ניתן לפתוח חדר כרגע — בדוק את החיבור לאינטרנט ונסה שוב');
      this.destroy();
    }
  }

  private startHostListeners(code: string, mySession: number): void {
    const isActive = () => this.sessionId === mySession && this.mode === 'host';

    // 1. Incoming join requests
    this.unsubscribers.push(
      subscribeNode<Record<string, JoinRequestRecord>>(
        `rooms/${code}/joinRequests`,
        (reqMap) => {
          if (!reqMap || !isActive()) return;
          for (const [reqId, req] of Object.entries(reqMap)) {
            if (!req || this.processedJoinIds.has(reqId)) continue;
            this.processedJoinIds.add(reqId);
            void this.handleJoinRequest(code, reqId, req, isActive);
          }
        },
        isActive
      )
    );

    // 2. Incoming client gameplay actions
    this.unsubscribers.push(
      subscribeNode<Record<string, ActionRecord>>(
        `rooms/${code}/actions`,
        (actMap) => {
          if (!actMap || !isActive()) return;
          const entries = Object.entries(actMap).sort(
            (a, b) => (a[1]?.ts ?? 0) - (b[1]?.ts ?? 0)
          );
          for (const [actId, rec] of entries) {
            if (!rec || this.processedActionIds.has(actId)) continue;
            this.processedActionIds.add(actId);
            void fbDelete(`rooms/${code}/actions/${actId}`).catch(() => {});

            if (this.seatClientIds.get(rec.seatId) !== rec.clientId) {
              continue;
            }
            this.seatLastSeen.set(rec.seatId, Date.now());
            try {
              const action = JSON.parse(rec.actionJson) as ClientAction;
              this.hostCallbacks?.onClientAction(rec.seatId, action);
            } catch {
              // ignore malformed action
            }
          }
        },
        isActive
      )
    );

    // 3. Explicit client leaves
    this.unsubscribers.push(
      subscribeNode<Record<string, LeaveOrHeartbeatRecord>>(
        `rooms/${code}/leaves`,
        (leaveMap) => {
          if (!leaveMap || !isActive()) return;
          for (const [seatKey, rec] of Object.entries(leaveMap)) {
            const seatId = Number(seatKey);
            if (!rec || Number.isNaN(seatId)) continue;
            if (this.seatClientIds.get(seatId) === rec.clientId) {
              void fbDelete(`rooms/${code}/leaves/${seatKey}`).catch(() => {});
              this.handleClientDrop(seatId);
            }
          }
        },
        isActive
      )
    );

    // 4. Client heartbeats
    this.unsubscribers.push(
      subscribeNode<Record<string, LeaveOrHeartbeatRecord>>(
        `rooms/${code}/heartbeats`,
        (hbMap) => {
          if (!hbMap || !isActive()) return;
          for (const [seatKey, rec] of Object.entries(hbMap)) {
            const seatId = Number(seatKey);
            if (!rec || Number.isNaN(seatId)) continue;
            if (this.seatClientIds.get(seatId) === rec.clientId) {
              this.seatLastSeen.set(seatId, Date.now());
            }
          }
        },
        isActive
      )
    );

    // 5. Host heartbeat + stale client watchdog
    this.intervals.push(
      setInterval(() => {
        if (!isActive()) return;
        void fbPatch(`rooms/${code}/meta`, { hostAliveAt: Date.now() }).catch(
          () => {}
        );
        const now = Date.now();
        for (const [seatId] of this.seatClientIds.entries()) {
          const last = this.seatLastSeen.get(seatId) ?? now;
          if (now - last > CLIENT_TIMEOUT_MS) {
            this.handleClientDrop(seatId);
          }
        }
      }, HOST_HEARTBEAT_MS)
    );

    if (typeof window !== 'undefined') {
      const onUnload = () => {
        void fbPatch(
          `rooms/${code}/meta`,
          { status: 'closed', hostAliveAt: Date.now() },
          true
        ).catch(() => {});
      };
      window.addEventListener('beforeunload', onUnload);
      this.cleanupUnload = () => window.removeEventListener('beforeunload', onUnload);
    }
  }

  private async handleJoinRequest(
    code: string,
    reqId: string,
    req: JoinRequestRecord,
    isActive: () => boolean
  ): Promise<void> {
    try {
      void fbDelete(`rooms/${code}/joinRequests/${reqId}`).catch(() => {});
      if (!isActive()) return;

      const currentState = this.hostCallbacks?.getCurrentGameState();
      if (currentState && currentState.phase !== 'MENU') {
        await fbPut(`rooms/${code}/joinResponses/${req.clientId}`, {
          ok: false,
          message: 'המשחק בחדר זה כבר התחיל',
        } satisfies JoinResponseRecord);
        return;
      }

      const openSeat = this.seats.find((s) => !s.isHost && s.isAI);
      if (!openSeat) {
        await fbPut(`rooms/${code}/joinResponses/${req.clientId}`, {
          ok: false,
          message: 'החדר מלא (מקסימום 4 שחקנים)',
        } satisfies JoinResponseRecord);
        return;
      }

      const assignedSeatId = openSeat.seatId;
      const cleanName =
        (req.name || '').trim().slice(0, 16) || `שחקן ${assignedSeatId + 1}`;

      this.seats = this.seats.map((s) =>
        s.seatId === assignedSeatId
          ? { ...s, name: cleanName, isAI: false, connected: true }
          : s
      );
      this.seatClientIds.set(assignedSeatId, req.clientId);
      this.seatLastSeen.set(assignedSeatId, Date.now());

      await fbPut(`rooms/${code}/joinResponses/${req.clientId}`, {
        ok: true,
        seatId: assignedSeatId,
      } satisfies JoinResponseRecord);

      if (!isActive()) return;
      this.hostCallbacks?.onLobbyChanged([...this.seats]);
      this.broadcastLobby();
    } catch {
      // ignore transient join error
    }
  }

  private handleClientDrop(seatId: number): void {
    if (!this.seatClientIds.has(seatId)) return;
    this.seatClientIds.delete(seatId);
    this.seatLastSeen.delete(seatId);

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
    const currentPhase = this.hostCallbacks.getCurrentGameState().phase;
    this.lobbySeq += 1;

    void fbPatch(`rooms/${this.roomCode}/meta`, {
      status: currentPhase === 'MENU' ? 'lobby' : 'playing',
      boardMode,
      aiSpeed,
      seatsJson: JSON.stringify(this.seats),
      hostAliveAt: Date.now(),
      seq: this.lobbySeq,
    }).catch(() => {});
  }

  broadcastGameState(state: GameState): void {
    if (this.mode !== 'host' || !this.roomCode) return;
    const code = this.roomCode;
    const nextSeq = ++this.stateSeq;

    void fbPatch(`rooms/${code}/meta`, {
      status: state.phase === 'MENU' ? 'lobby' : 'playing',
      hostAliveAt: Date.now(),
    }).catch(() => {});

    for (const [seatId] of this.seatClientIds.entries()) {
      const sanitized = sanitizeStateForPlayer(state, seatId);
      const payload: SeatStateRecord = {
        seq: nextSeq,
        stateJson: JSON.stringify(sanitized),
      };
      void fbPut(`rooms/${code}/seatStates/${seatId}`, payload).catch(() => {});
    }
  }

  async joinRoom(
    rawRoomCode: string,
    playerName: string,
    callbacks: ClientCallbacks
  ): Promise<void> {
    this.destroy();
    const code = normalizeRoomCode(rawRoomCode);
    if (code.length < 4) {
      callbacks.onError('יש להזין קוד חדר תקין (4 תווים)');
      return;
    }

    const mySession = ++this.sessionId;
    const isActive = () => this.sessionId === mySession && this.mode === 'client';

    this.mode = 'client';
    this.roomCode = code;
    this.clientId = makeUid();
    this.clientSeatId = null;
    this.lastAppliedLobbySeq = -1;
    this.lastAppliedStateSeq = -1;
    this.lastRoomStatus = null;

    try {
      const meta = await fbGet<RoomMetaRecord>(`rooms/${code}/meta`);
      if (!isActive()) return;

      if (
        !meta ||
        meta.status === 'closed' ||
        Date.now() - (meta.hostAliveAt || 0) > HOST_TIMEOUT_MS
      ) {
        callbacks.onError('לא נמצא חדר פעיל עם הקוד הזה — ודא שהמארח פתח חדר');
        this.destroy();
        return;
      }

      if (meta.status === 'playing') {
        callbacks.onError('המשחק בחדר זה כבר התחיל');
        this.destroy();
        return;
      }

      const clientId = this.clientId;
      await fbPost(`rooms/${code}/joinRequests`, {
        clientId,
        name: playerName.trim().slice(0, 16) || 'שחקן',
        ts: Date.now(),
      } satisfies JoinRequestRecord);
      if (!isActive()) return;

      // Wait for host join response
      const joinResp = await new Promise<JoinResponseRecord>((resolve, reject) => {
        let settled = false;
        let unsub: (() => void) | null = null;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          unsub?.();
          reject(new Error('TIMEOUT'));
        }, 12000);

        unsub = subscribeNode<JoinResponseRecord>(
          `rooms/${code}/joinResponses/${clientId}`,
          (resp) => {
            if (!resp || settled || !isActive()) return;
            settled = true;
            clearTimeout(timer);
            unsub?.();
            resolve(resp);
          },
          isActive
        );
      });

      if (!isActive()) return;
      void fbDelete(`rooms/${code}/joinResponses/${clientId}`).catch(() => {});

      if (!joinResp.ok || joinResp.seatId === undefined) {
        callbacks.onError(joinResp.message || 'לא ניתן להצטרף לחדר');
        this.destroy();
        return;
      }

      const seatId = joinResp.seatId;
      this.clientSeatId = seatId;

      // Subscribe to room meta (lobby updates & host close)
      this.unsubscribers.push(
        subscribeNode<RoomMetaRecord>(
          `rooms/${code}/meta`,
          (nextMeta) => {
            if (!isActive()) return;
            if (!nextMeta || nextMeta.status === 'closed') {
              callbacks.onHostDisconnected('המארח סגר את החדר');
              this.destroy();
              return;
            }
            if (Date.now() - (nextMeta.hostAliveAt || 0) > HOST_TIMEOUT_MS) {
              callbacks.onHostDisconnected('המארח התנתק מהחדר');
              this.destroy();
              return;
            }

            this.lastRoomStatus = nextMeta.status;
            if (
              nextMeta.status === 'lobby' &&
              nextMeta.seq > this.lastAppliedLobbySeq
            ) {
              this.lastAppliedLobbySeq = nextMeta.seq;
              try {
                const seats = JSON.parse(nextMeta.seatsJson) as LobbySeat[];
                callbacks.onLobbyUpdate({
                  type: 'LOBBY_UPDATE',
                  roomCode: code,
                  seats,
                  boardMode: nextMeta.boardMode,
                  aiSpeed: nextMeta.aiSpeed,
                  yourSeatId: seatId,
                });
              } catch {
                // ignore malformed seats
              }
            }
          },
          isActive
        )
      );

      // Subscribe to authoritative state sync for this seat
      this.unsubscribers.push(
        subscribeNode<SeatStateRecord>(
          `rooms/${code}/seatStates/${seatId}`,
          (rec) => {
            if (!rec || !isActive()) return;
            if (rec.seq <= this.lastAppliedStateSeq) return;
            this.lastAppliedStateSeq = rec.seq;
            try {
              const state = JSON.parse(rec.stateJson) as GameState;
              callbacks.onStateSync({
                type: 'STATE_SYNC',
                state,
                yourSeatId: seatId,
              });
            } catch {
              // ignore malformed state
            }
          },
          isActive
        )
      );

      // Heartbeat + stale host watchdog
      void fbPut(`rooms/${code}/heartbeats/${seatId}`, {
        clientId,
        ts: Date.now(),
      } satisfies LeaveOrHeartbeatRecord).catch(() => {});

      this.intervals.push(
        setInterval(() => {
          if (!isActive()) return;
          void fbPut(`rooms/${code}/heartbeats/${seatId}`, {
            clientId,
            ts: Date.now(),
          } satisfies LeaveOrHeartbeatRecord).catch(() => {});
          if (this.lastRoomStatus !== null) {
            void fbGet<RoomMetaRecord>(`rooms/${code}/meta`)
              .then((m) => {
                if (!isActive()) return;
                if (
                  !m ||
                  m.status === 'closed' ||
                  Date.now() - (m.hostAliveAt || 0) > HOST_TIMEOUT_MS
                ) {
                  callbacks.onHostDisconnected('המארח התנתק מהחדר');
                  this.destroy();
                }
              })
              .catch(() => {});
          }
        }, CLIENT_HEARTBEAT_MS)
      );

      if (typeof window !== 'undefined') {
        const onUnload = () => {
          void fbPut(
            `rooms/${code}/leaves/${seatId}`,
            { clientId, ts: Date.now() } satisfies LeaveOrHeartbeatRecord,
            true
          ).catch(() => {});
        };
        window.addEventListener('beforeunload', onUnload);
        this.cleanupUnload = () =>
          window.removeEventListener('beforeunload', onUnload);
      }
    } catch (err) {
      if (!isActive()) return;
      const msg =
        err instanceof Error && err.message === 'TIMEOUT'
          ? 'המארח לא הגיב — ודא שהמארח מחובר ונסה שוב'
          : 'לא ניתן להתחבר לחדר — בדוק את הקוד ונסה שוב';
      callbacks.onError(msg);
      this.destroy();
    }
  }

  sendAction(action: ClientAction): void {
    if (
      this.mode !== 'client' ||
      !this.roomCode ||
      this.clientSeatId === null ||
      !this.clientId
    ) {
      return;
    }
    const payload: ActionRecord = {
      seatId: this.clientSeatId,
      clientId: this.clientId,
      actionJson: JSON.stringify(action),
      ts: Date.now(),
    };
    void fbPost(`rooms/${this.roomCode}/actions`, payload).catch(() => {});
  }

  destroy(): void {
    const prevMode = this.mode;
    const prevCode = this.roomCode;
    const prevSeatId = this.clientSeatId;
    const prevClientId = this.clientId;

    this.sessionId += 1;

    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];

    for (const timer of this.intervals) {
      clearInterval(timer);
    }
    this.intervals = [];

    if (this.cleanupUnload) {
      this.cleanupUnload();
      this.cleanupUnload = null;
    }

    if (prevMode === 'host' && prevCode) {
      void fbPatch(
        `rooms/${prevCode}/meta`,
        { status: 'closed', hostAliveAt: Date.now() },
        true
      ).catch(() => {});
    } else if (
      prevMode === 'client' &&
      prevCode &&
      prevSeatId !== null &&
      prevClientId
    ) {
      void fbPut(
        `rooms/${prevCode}/leaves/${prevSeatId}`,
        { clientId: prevClientId, ts: Date.now() } satisfies LeaveOrHeartbeatRecord,
        true
      ).catch(() => {});
    }

    this.mode = 'offline';
    this.roomCode = null;
    this.seats = [];
    this.seatClientIds.clear();
    this.seatLastSeen.clear();
    this.processedJoinIds.clear();
    this.processedActionIds.clear();
    this.hostCallbacks = null;
    this.clientId = null;
    this.clientSeatId = null;
    this.lastAppliedLobbySeq = -1;
    this.lastAppliedStateSeq = -1;
    this.lastRoomStatus = null;
  }
}

export const peerManager = new FirebaseRoomManager();
