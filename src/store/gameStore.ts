import { create } from 'zustand';
import {
  chooseAIDiscard,
  chooseAIMainAction,
  chooseAIRobberHex,
  chooseAISetupRoad,
  chooseAISetupSettlement,
  chooseAIStealVictim,
  evaluateAITradeOffer,
} from '../engine/ai';
import { generateBoard } from '../engine/board';
import {
  applyBuildCity,
  applyBuildRoad,
  applyBuildSettlement,
  applyBuyDevCard,
  applyDiscard,
  applyEndTurn,
  applyMoveRobber,
  applyPlaceSetupRoad,
  applyPlaceSetupSettlement,
  applyPlayerTrade,
  applyPlayKnight,
  applyPlayMonopoly,
  applyPlayRoadBuilding,
  applyPlayYearOfPlenty,
  applyRespondToTradeOffer,
  applyRollDice,
  applyStealCard,
  applyTradeWithBank,
  canAfford,
  canPlayDevCard,
  createInitialGameState,
  getLegalCityVertices,
  getLegalRoadEdges,
  getLegalRobberHexes,
  getLegalSettlementVertices,
  getPlayerTradeRatios,
  getPlayerVP,
  getTotalResources,
} from '../engine/rules';
import {
  ActiveModal,
  AISpeed,
  BoardMode,
  BuildTarget,
  ConnectionStatus,
  EMPTY_RESOURCES,
  GameState,
  LobbySeat,
  NetworkMode,
  PIECE_LIMITS,
  PendingBuildMode,
  Player,
  PlayerSeatConfig,
  RESOURCE_LABELS_HE,
  ResourceType,
  Resources,
  TradeOffer,
  TradeOfferResponse,
} from '../engine/types';
import { peerManager } from '../network/peerManager';
import {
  ClientAction,
  applyAuthorizedClientAction,
  normalizeRoomCode,
} from '../network/protocol';

export type { BuildTarget, TradeOfferResponse };

export {
  canAfford,
  canPlayDevCard,
  getLegalCityVertices,
  getLegalRoadEdges,
  getLegalRobberHexes,
  getLegalSettlementVertices,
  getPlayerTradeRatios,
  getPlayerVP,
  getTotalResources,
};

export interface OnlineStoreState {
  networkMode: NetworkMode;
  localPlayerId: number;
  roomCode: string | null;
  connectionStatus: ConnectionStatus;
  connectionError: string | null;
  lobbySeats: LobbySeat[];
  hostDisconnected: boolean;
}

export interface GameStoreActions {
  startGame: (options?: {
    playerName?: string;
    boardMode?: BoardMode;
    aiSpeed?: AISpeed;
  }) => void;
  resetToMenu: () => void;
  setBoardMode: (mode: BoardMode) => void;
  setAISpeed: (speed: AISpeed) => void;
  setActiveModal: (modal: ActiveModal) => void;
  setPendingBuildMode: (mode: PendingBuildMode) => void;
  setSelectedBuildTarget: (target: BuildTarget | null) => void;
  setHoveredHexId: (hexId: string | null) => void;
  clearTradeFeedback: () => void;
  triggerCameraReset: () => void;

  // Online P2P Multiplayer Actions
  hostOnlineRoom: (playerName: string) => void;
  joinOnlineRoom: (roomCode: string, playerName: string) => void;
  leaveOnlineRoom: () => void;
  startOnlineGame: () => void;

  rollDice: () => void;
  placeSetupSettlement: (vertexId: string) => void;
  placeSetupRoad: (edgeId: string) => void;

  buildRoad: (edgeId: string) => void;
  buildSettlement: (vertexId: string) => void;
  buildCity: (vertexId: string) => void;
  buyDevCard: () => void;

  playKnight: () => void;
  playRoadBuilding: () => void;
  playYearOfPlenty: (res1: ResourceType, res2: ResourceType) => void;
  playMonopoly: (resource: ResourceType) => void;

  submitDiscard: (playerId: number, toDiscard: Resources) => void;
  moveRobber: (hexId: string) => void;
  stealCard: (victimId: number) => void;

  tradeWithBank: (give: ResourceType, receive: ResourceType) => void;
  proposeTrade: (offering: Resources, requesting: Resources) => void;
  respondToTradeOffer: (accept: boolean) => void;
  acceptAITradeResponse: (partnerId: number) => void;
  cancelTradeOffer: () => void;

  endTurn: () => void;
}

export type GameStore = GameState & OnlineStoreState & GameStoreActions;

function createMenuPlayer(
  id: number,
  name: string,
  color: Player['color'],
  isAI: boolean
): Player {
  return {
    id,
    name,
    color,
    isAI,
    resources: { ...EMPTY_RESOURCES },
    devCards: [],
    playedKnights: 0,
    settlementsRemaining: PIECE_LIMITS.settlements,
    citiesRemaining: PIECE_LIMITS.cities,
    roadsRemaining: PIECE_LIMITS.roads,
    longestRoadLength: 0,
  };
}

function createMenuPreviewState(): GameState {
  const previewBoard = generateBoard('balanced');
  return {
    phase: 'MENU',
    boardMode: 'balanced',
    aiSpeed: 'normal',
    turnNumber: 1,
    players: [
      createMenuPlayer(0, 'אלון', 'red', false),
      createMenuPlayer(1, 'דנה', 'blue', true),
      createMenuPlayer(2, 'נועם', 'white', true),
      createMenuPlayer(3, 'תמר', 'orange', true),
    ],
    currentPlayerIndex: 0,
    setupOrder: [0, 1, 2, 3, 3, 2, 1, 0],
    setupStepIndex: 0,
    lastSetupSettlementVertexId: null,
    hexes: previewBoard.hexes,
    seaHexes: previewBoard.seaHexes,
    vertices: previewBoard.vertices,
    edges: previewBoard.edges,
    harbors: previewBoard.harbors,
    robberHexId: previewBoard.robberHexId,
    bank: { wood: 19, brick: 19, sheep: 19, wheat: 19, ore: 19 },
    devDeck: [],
    longestRoadPlayerId: null,
    longestRoadLength: 0,
    largestArmyPlayerId: null,
    largestArmySize: 0,
    dice: null,
    hasRolledThisTurn: false,
    pendingBuildMode: 'none',
    selectedBuildTarget: null,
    hoveredHexId: null,
    activeModal: 'none',
    devCardPlayedThisTurn: false,
    roadBuildingRoadsLeft: 0,
    discardQueue: [],
    stealCandidates: [],
    activeTradeOffer: null,
    lastTradeFeedback: null,
    log: [],
    winnerId: null,
    cameraResetToken: 0,
    isAIThinking: false,
  };
}

const DEFAULT_ONLINE_STATE: OnlineStoreState = {
  networkMode: 'offline',
  localPlayerId: 0,
  roomCode: null,
  connectionStatus: 'idle',
  connectionError: null,
  lobbySeats: [],
  hostDisconnected: false,
};

let sessionToken = 0;
const activeTimers = new Set<ReturnType<typeof setTimeout>>();

function clearAllTimers(): void {
  sessionToken += 1;
  for (const t of activeTimers) {
    clearTimeout(t);
  }
  activeTimers.clear();
}

function scheduleManagedTimer(fn: () => void, ms: number): void {
  const tokenAtSchedule = sessionToken;
  const id = setTimeout(() => {
    activeTimers.delete(id);
    if (tokenAtSchedule !== sessionToken) return;
    fn();
  }, ms);
  activeTimers.add(id);
}

function getAIDelayMs(speed: AISpeed): number {
  return speed === 'fast' ? 220 : 550;
}

function needsAIStep(state: GameState): boolean {
  if (state.phase === 'MENU' || state.phase === 'GAME_OVER') return false;
  if (state.phase === 'DISCARD') {
    const nextDiscardId = state.discardQueue[0];
    return nextDiscardId !== undefined && Boolean(state.players[nextDiscardId]?.isAI);
  }
  return Boolean(state.players[state.currentPlayerIndex]?.isAI);
}

export const useGameStore = create<GameStore>((set, get) => {
  function broadcastIfHost(): void {
    const cur = get();
    if (cur.networkMode === 'host') {
      peerManager.broadcastGameState(cur);
    }
  }

  function scheduleDiceStop(rollCount: number): void {
    scheduleManagedTimer(() => {
      const cur = get();
      if (cur.dice && cur.dice.rollCount === rollCount) {
        set({ dice: { ...cur.dice, rolling: false } });
        broadcastIfHost();
      }
    }, 420);
  }

  function scheduleAITradeResponses(offer: TradeOffer, speed: AISpeed): void {
    const cur = get();
    if (cur.networkMode === 'client') return;
    const aiPlayers = cur.players.filter(
      (p) => p.isAI && p.id !== offer.fromPlayerId
    );
    const stepMs = speed === 'fast' ? 140 : 340;
    aiPlayers.forEach((ai, idx) => {
      scheduleManagedTimer(() => {
        const latest = get();
        if (!latest.activeTradeOffer || latest.activeTradeOffer.id !== offer.id) {
          return;
        }
        const result = evaluateAITradeOffer(latest, ai.id, latest.activeTradeOffer);
        set({
          activeTradeOffer: {
            ...latest.activeTradeOffer,
            responses: {
              ...latest.activeTradeOffer.responses,
              [ai.id]: {
                status: result.accepted ? 'accepted' : 'declined',
                reason: result.accepted ? undefined : result.reason,
              },
            },
          },
        });
        broadcastIfHost();
      }, stepMs * (idx + 1));
    });
  }

  function runAIStep(): void {
    const state = get();
    if (state.networkMode === 'client') return;

    if (!needsAIStep(state)) {
      if (state.isAIThinking) {
        set({ isAIThinking: false });
        broadcastIfHost();
      }
      return;
    }

    let nextState: GameState = state;
    const activeId = state.currentPlayerIndex;

    if (state.phase === 'DISCARD') {
      const discardId = state.discardQueue[0];
      const discardVec = chooseAIDiscard(state, discardId);
      nextState = applyDiscard(state, discardId, discardVec);
    } else if (state.phase === 'SETUP_SETTLEMENT') {
      const vId = chooseAISetupSettlement(state, activeId);
      if (vId) nextState = applyPlaceSetupSettlement(state, vId);
    } else if (state.phase === 'SETUP_ROAD') {
      const eId = state.lastSetupSettlementVertexId
        ? chooseAISetupRoad(state, activeId, state.lastSetupSettlementVertexId)
        : null;
      if (eId) nextState = applyPlaceSetupRoad(state, eId);
    } else if (state.phase === 'MOVE_ROBBER') {
      const hexId = chooseAIRobberHex(state, activeId);
      nextState = applyMoveRobber(state, hexId);
    } else if (state.phase === 'STEAL_CARD') {
      const victimId = chooseAIStealVictim(state, activeId);
      if (victimId >= 0) {
        nextState = applyStealCard(state, victimId);
      }
    } else if (
      state.phase === 'PRE_ROLL' ||
      state.phase === 'MAIN_TURN' ||
      state.phase === 'ROAD_BUILDING'
    ) {
      const action = chooseAIMainAction(state, activeId);
      switch (action.type) {
        case 'ROLL_DICE':
          nextState = applyRollDice(state);
          if (nextState.dice) {
            nextState = {
              ...nextState,
              dice: { ...nextState.dice, rolling: true },
            };
            scheduleDiceStop(nextState.dice.rollCount);
          }
          break;
        case 'PLAY_KNIGHT':
          nextState = applyPlayKnight(state);
          break;
        case 'PLAY_MONOPOLY':
          nextState = applyPlayMonopoly(state, action.resource);
          break;
        case 'PLAY_YEAR_OF_PLENTY':
          nextState = applyPlayYearOfPlenty(state, action.res1, action.res2);
          break;
        case 'PLAY_ROAD_BUILDING':
          nextState = applyPlayRoadBuilding(state);
          break;
        case 'BUILD_CITY':
          nextState = applyBuildCity(state, action.vertexId);
          break;
        case 'BUILD_SETTLEMENT':
          nextState = applyBuildSettlement(state, action.vertexId);
          break;
        case 'BUILD_ROAD':
          nextState = applyBuildRoad(state, action.edgeId);
          break;
        case 'BUY_DEV_CARD':
          nextState = applyBuyDevCard(state);
          break;
        case 'BANK_TRADE':
          nextState = applyTradeWithBank(state, action.give, action.receive);
          break;
        case 'END_TURN':
          nextState = applyEndTurn(state);
          break;
      }
    }

    const continueAI = needsAIStep(nextState);
    set({ ...nextState, isAIThinking: continueAI });
    broadcastIfHost();

    if (continueAI) {
      scheduleManagedTimer(runAIStep, getAIDelayMs(nextState.aiSpeed));
    }
  }

  function scheduleAIIfNeeded(nextState: GameState): void {
    const cur = get();
    if (cur.networkMode === 'client') return;
    const continueAI = needsAIStep(nextState);
    set({ ...nextState, isAIThinking: continueAI });
    broadcastIfHost();
    if (continueAI) {
      scheduleManagedTimer(runAIStep, getAIDelayMs(nextState.aiSpeed));
    }
  }

  function dispatchGameplayAction(action: ClientAction): void {
    const state = get();
    if (state.networkMode === 'client') {
      peerManager.sendAction(action);
      return;
    }

    const actorId = state.localPlayerId;
    if (action.type === 'ROLL_DICE') {
      if (state.phase !== 'PRE_ROLL' || state.currentPlayerIndex !== actorId) return;
      if (state.players[actorId]?.isAI) return;
      const rolled = applyRollDice(state);
      if (rolled === state) return;
      const withAnim: GameState = rolled.dice
        ? { ...rolled, dice: { ...rolled.dice, rolling: true } }
        : rolled;
      scheduleAIIfNeeded(withAnim);
      if (withAnim.dice) scheduleDiceStop(withAnim.dice.rollCount);
      return;
    }

    if (action.type === 'PROPOSE_TRADE') {
      const next = applyAuthorizedClientAction(state, actorId, action);
      if (next !== state && next.activeTradeOffer) {
        set(next);
        broadcastIfHost();
        scheduleAITradeResponses(next.activeTradeOffer, next.aiSpeed);
      }
      return;
    }

    if (action.type === 'TRADE_WITH_BANK') {
      const ratio = getPlayerTradeRatios(state, actorId)[action.give];
      const next = applyAuthorizedClientAction(state, actorId, action);
      if (next !== state) {
        set({
          ...next,
          lastTradeFeedback: `הוחלפו ${ratio} ${RESOURCE_LABELS_HE[action.give]} תמורת 1 ${RESOURCE_LABELS_HE[action.receive]}!`,
        });
        broadcastIfHost();
      }
      return;
    }

    if (action.type === 'ACCEPT_TRADE_RESPONSE') {
      const partner = state.players[action.partnerId];
      const next = applyAuthorizedClientAction(state, actorId, action);
      if (next !== state) {
        set({
          ...next,
          activeTradeOffer: null,
          activeModal: 'trade',
          lastTradeFeedback: `הסחר עם ${partner.name} הושלם בהצלחה!`,
        });
        broadcastIfHost();
      }
      return;
    }

    if (action.type === 'CANCEL_TRADE_OFFER') {
      if (state.activeTradeOffer?.fromPlayerId === actorId) {
        set({ activeTradeOffer: null, lastTradeFeedback: null });
        broadcastIfHost();
      } else {
        set({ lastTradeFeedback: null });
      }
      return;
    }

    if (action.type === 'RESPOND_TRADE') {
      const next = applyAuthorizedClientAction(state, actorId, action);
      if (next !== state) {
        set(next);
        broadcastIfHost();
      }
      return;
    }

    const next = applyAuthorizedClientAction(state, actorId, action);
    if (next !== state) {
      if (action.type === 'END_TURN') {
        scheduleAIIfNeeded({
          ...next,
          selectedBuildTarget: null,
          lastTradeFeedback: null,
        });
      } else {
        scheduleAIIfNeeded(next);
      }
    }
  }

  return {
    ...createMenuPreviewState(),
    ...DEFAULT_ONLINE_STATE,

    startGame: (options) => {
      clearAllTimers();
      peerManager.destroy();
      const prev = get();
      const boardMode = options?.boardMode ?? prev.boardMode;
      const aiSpeed = options?.aiSpeed ?? prev.aiSpeed;
      const fresh = createInitialGameState({
        playerName: options?.playerName,
        boardMode,
        aiSpeed,
      });
      set({
        ...fresh,
        ...DEFAULT_ONLINE_STATE,
        cameraResetToken: prev.cameraResetToken,
      });
    },

    resetToMenu: () => {
      clearAllTimers();
      peerManager.destroy();
      const prev = get();
      set({
        ...createMenuPreviewState(),
        ...DEFAULT_ONLINE_STATE,
        boardMode: prev.boardMode,
        aiSpeed: prev.aiSpeed,
        cameraResetToken: prev.cameraResetToken,
      });
    },

    setBoardMode: (boardMode) => {
      if (get().networkMode === 'client') return;
      set({ boardMode });
      if (get().networkMode === 'host') peerManager.broadcastLobby();
    },

    setAISpeed: (aiSpeed) => {
      if (get().networkMode === 'client') return;
      set({ aiSpeed });
      if (get().networkMode === 'host') peerManager.broadcastLobby();
    },

    setActiveModal: (activeModal) =>
      set((s) => ({
        activeModal,
        selectedBuildTarget: null,
        lastTradeFeedback: activeModal === 'none' ? null : s.lastTradeFeedback,
      })),

    setPendingBuildMode: (pendingBuildMode) => set({ pendingBuildMode }),
    setSelectedBuildTarget: (selectedBuildTarget) => set({ selectedBuildTarget }),
    setHoveredHexId: (hoveredHexId) => set({ hoveredHexId }),
    clearTradeFeedback: () => set({ lastTradeFeedback: null }),
    triggerCameraReset: () =>
      set((s) => ({ cameraResetToken: s.cameraResetToken + 1 })),

    hostOnlineRoom: (playerName) => {
      clearAllTimers();
      peerManager.destroy();
      set({
        ...createMenuPreviewState(),
        networkMode: 'host',
        localPlayerId: 0,
        roomCode: null,
        connectionStatus: 'connecting',
        connectionError: null,
        lobbySeats: [],
        hostDisconnected: false,
      });

      peerManager.createRoom(playerName, {
        onRoomReady: (code, seats) => {
          set({
            roomCode: code,
            lobbySeats: seats,
            connectionStatus: 'lobby',
            connectionError: null,
          });
        },
        onLobbyChanged: (seats) => {
          set({ lobbySeats: seats });
        },
        onClientAction: (seatId, action) => {
          const cur = get();
          if (cur.networkMode !== 'host') return;

          if (action.type === 'ROLL_DICE') {
            if (cur.phase !== 'PRE_ROLL' || cur.currentPlayerIndex !== seatId) return;
            if (cur.players[seatId]?.isAI) return;
            const rolled = applyRollDice(cur);
            if (rolled === cur) return;
            const withAnim: GameState = rolled.dice
              ? { ...rolled, dice: { ...rolled.dice, rolling: true } }
              : rolled;
            scheduleAIIfNeeded(withAnim);
            if (withAnim.dice) scheduleDiceStop(withAnim.dice.rollCount);
            return;
          }

          if (action.type === 'PROPOSE_TRADE') {
            const next = applyAuthorizedClientAction(cur, seatId, action);
            if (next !== cur && next.activeTradeOffer) {
              set(next);
              broadcastIfHost();
              scheduleAITradeResponses(next.activeTradeOffer, next.aiSpeed);
            }
            return;
          }

          const next = applyAuthorizedClientAction(cur, seatId, action);
          if (next !== cur) {
            if (action.type === 'RESPOND_TRADE') {
              set(next);
              broadcastIfHost();
            } else if (action.type === 'ACCEPT_TRADE_RESPONSE') {
              set({
                ...next,
                activeTradeOffer: null,
              });
              broadcastIfHost();
            } else if (action.type === 'CANCEL_TRADE_OFFER') {
              set({ activeTradeOffer: null });
              broadcastIfHost();
            } else if (action.type === 'TRADE_WITH_BANK') {
              set(next);
              broadcastIfHost();
            } else {
              scheduleAIIfNeeded(next);
            }
          }
        },
        onClientDisconnected: (seatId) => {
          const cur = get();
          if (cur.phase === 'MENU' || cur.phase === 'GAME_OVER') return;
          const disconnected = cur.players[seatId];
          if (!disconnected || disconnected.isAI) return;

          const updatedPlayers = cur.players.map((p) =>
            p.id === seatId ? { ...p, isAI: true } : p
          );
          const updatedLog = [
            ...cur.log,
            {
              id: `log_dc_${Date.now()}_${seatId}`,
              turn: cur.turnNumber,
              playerId: seatId,
              message: `${disconnected.name} התנתק — הבוט ממשיך לשחק במקומו.`,
              timestamp: Date.now(),
              type: 'info' as const,
            },
          ];

          let nextOffer = cur.activeTradeOffer;
          if (nextOffer && nextOffer.responses[seatId]?.status === 'thinking') {
            const res = evaluateAITradeOffer(
              { ...cur, players: updatedPlayers },
              seatId,
              nextOffer
            );
            nextOffer = {
              ...nextOffer,
              responses: {
                ...nextOffer.responses,
                [seatId]: {
                  status: res.accepted ? 'accepted' : 'declined',
                  reason: res.accepted ? undefined : res.reason,
                },
              },
            };
          }

          scheduleAIIfNeeded({
            ...cur,
            players: updatedPlayers,
            activeTradeOffer: nextOffer,
            log: updatedLog,
          });
        },
        onError: (message) => {
          set({
            connectionStatus: 'error',
            connectionError: message,
          });
        },
        getBoardSettings: () => {
          const cur = get();
          return { boardMode: cur.boardMode, aiSpeed: cur.aiSpeed };
        },
        getCurrentGameState: () => get(),
      });
    },

    joinOnlineRoom: (rawRoomCode, playerName) => {
      clearAllTimers();
      peerManager.destroy();
      const code = normalizeRoomCode(rawRoomCode);
      set({
        ...createMenuPreviewState(),
        networkMode: 'client',
        localPlayerId: 0,
        roomCode: code || null,
        connectionStatus: 'connecting',
        connectionError: null,
        lobbySeats: [],
        hostDisconnected: false,
      });

      peerManager.joinRoom(code, playerName, {
        onLobbyUpdate: (msg) => {
          set({
            phase: 'MENU',
            roomCode: msg.roomCode,
            lobbySeats: msg.seats,
            boardMode: msg.boardMode,
            aiSpeed: msg.aiSpeed,
            localPlayerId: msg.yourSeatId,
            networkMode: 'client',
            connectionStatus: 'lobby',
            connectionError: null,
            hostDisconnected: false,
          });
        },
        onStateSync: (msg) => {
          const cur = get();
          const synced = msg.state;
          const keepModal: ActiveModal =
            synced.phase === 'GAME_OVER'
              ? 'none'
              : cur.activeModal === 'trade' && synced.phase !== 'MAIN_TURN'
                ? 'none'
                : cur.activeModal;

          const lastLogMsg = synced.log[synced.log.length - 1]?.message ?? '';
          let nextFeedback = cur.lastTradeFeedback;
          if (
            cur.activeModal === 'trade' &&
            cur.activeTradeOffer &&
            !synced.activeTradeOffer &&
            synced.currentPlayerIndex === msg.yourSeatId &&
            lastLogMsg.includes('סחר מוצלח')
          ) {
            nextFeedback = 'הסחר הושלם בהצלחה!';
          } else if (
            cur.activeModal === 'trade' &&
            synced.log.length > cur.log.length &&
            synced.currentPlayerIndex === msg.yourSeatId &&
            lastLogMsg.includes('סחר מול הבנק')
          ) {
            nextFeedback = 'ההחלפה מול הבנק הושלמה בהצלחה!';
          } else if (keepModal !== 'trade') {
            nextFeedback = null;
          }

          set({
            ...synced,
            localPlayerId: msg.yourSeatId,
            networkMode: 'client',
            connectionStatus: 'connected',
            connectionError: null,
            hostDisconnected: false,
            activeModal: keepModal,
            lastTradeFeedback: nextFeedback,
            selectedBuildTarget:
              synced.phase === 'MAIN_TURN' &&
              synced.currentPlayerIndex === msg.yourSeatId
                ? cur.selectedBuildTarget
                : null,
            hoveredHexId: cur.hoveredHexId,
            cameraResetToken: cur.cameraResetToken,
          });
        },
        onHostDisconnected: (message) => {
          set({
            hostDisconnected: true,
            connectionStatus: 'error',
            connectionError: message,
            isAIThinking: false,
          });
        },
        onError: (message) => {
          set({
            connectionStatus: 'error',
            connectionError: message,
          });
        },
      });
    },

    leaveOnlineRoom: () => {
      clearAllTimers();
      peerManager.destroy();
      const prev = get();
      set({
        ...createMenuPreviewState(),
        ...DEFAULT_ONLINE_STATE,
        boardMode: prev.boardMode,
        aiSpeed: prev.aiSpeed,
        cameraResetToken: prev.cameraResetToken,
      });
    },

    startOnlineGame: () => {
      const cur = get();
      if (cur.networkMode !== 'host') return;
      clearAllTimers();

      const playerConfigs: PlayerSeatConfig[] = cur.lobbySeats.map((s) => ({
        name: s.name,
        isAI: s.isAI,
      }));
      const fresh = createInitialGameState({
        playerConfigs: playerConfigs.length === 4 ? playerConfigs : undefined,
        boardMode: cur.boardMode,
        aiSpeed: cur.aiSpeed,
      });

      set({
        ...fresh,
        localPlayerId: 0,
        connectionStatus: 'connected',
        connectionError: null,
        hostDisconnected: false,
        cameraResetToken: cur.cameraResetToken,
      });
      scheduleAIIfNeeded(get());
    },

    rollDice: () => dispatchGameplayAction({ type: 'ROLL_DICE' }),

    placeSetupSettlement: (vertexId) =>
      dispatchGameplayAction({ type: 'PLACE_SETUP_SETTLEMENT', vertexId }),

    placeSetupRoad: (edgeId) =>
      dispatchGameplayAction({ type: 'PLACE_SETUP_ROAD', edgeId }),

    buildRoad: (edgeId) => dispatchGameplayAction({ type: 'BUILD_ROAD', edgeId }),

    buildSettlement: (vertexId) =>
      dispatchGameplayAction({ type: 'BUILD_SETTLEMENT', vertexId }),

    buildCity: (vertexId) =>
      dispatchGameplayAction({ type: 'BUILD_CITY', vertexId }),

    buyDevCard: () => dispatchGameplayAction({ type: 'BUY_DEV_CARD' }),

    playKnight: () => dispatchGameplayAction({ type: 'PLAY_KNIGHT' }),

    playRoadBuilding: () => dispatchGameplayAction({ type: 'PLAY_ROAD_BUILDING' }),

    playYearOfPlenty: (res1, res2) =>
      dispatchGameplayAction({ type: 'PLAY_YEAR_OF_PLENTY', res1, res2 }),

    playMonopoly: (resource) =>
      dispatchGameplayAction({ type: 'PLAY_MONOPOLY', resource }),

    submitDiscard: (playerId, toDiscard) => {
      const state = get();
      if (playerId !== state.localPlayerId) return;
      dispatchGameplayAction({ type: 'SUBMIT_DISCARD', toDiscard });
    },

    moveRobber: (hexId) =>
      dispatchGameplayAction({ type: 'MOVE_ROBBER', hexId }),

    stealCard: (victimId) =>
      dispatchGameplayAction({ type: 'STEAL_CARD', victimId }),

    tradeWithBank: (give, receive) =>
      dispatchGameplayAction({ type: 'TRADE_WITH_BANK', give, receive }),

    proposeTrade: (offering, requesting) =>
      dispatchGameplayAction({ type: 'PROPOSE_TRADE', offering, requesting }),

    respondToTradeOffer: (accept) =>
      dispatchGameplayAction({ type: 'RESPOND_TRADE', accept }),

    acceptAITradeResponse: (partnerId) =>
      dispatchGameplayAction({ type: 'ACCEPT_TRADE_RESPONSE', partnerId }),

    cancelTradeOffer: () =>
      dispatchGameplayAction({ type: 'CANCEL_TRADE_OFFER' }),

    endTurn: () => dispatchGameplayAction({ type: 'END_TURN' }),
  };
});
