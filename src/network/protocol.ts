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
  getTotalResources,
} from '../engine/rules';
import {
  AISpeed,
  BoardMode,
  GameState,
  LobbySeat,
  ResourceType,
  Resources,
  TradeOffer,
} from '../engine/types';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'catan-he-v1-';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function roomCodeToPeerId(code: string): string {
  return `${PEER_PREFIX}${normalizeRoomCode(code)}`;
}

export function extractRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room');
  if (!raw) return null;
  const clean = normalizeRoomCode(raw);
  return clean.length >= 4 ? clean : null;
}

export type ClientAction =
  | { type: 'ROLL_DICE' }
  | { type: 'PLACE_SETUP_SETTLEMENT'; vertexId: string }
  | { type: 'PLACE_SETUP_ROAD'; edgeId: string }
  | { type: 'BUILD_ROAD'; edgeId: string }
  | { type: 'BUILD_SETTLEMENT'; vertexId: string }
  | { type: 'BUILD_CITY'; vertexId: string }
  | { type: 'BUY_DEV_CARD' }
  | { type: 'PLAY_KNIGHT' }
  | { type: 'PLAY_ROAD_BUILDING' }
  | { type: 'PLAY_YEAR_OF_PLENTY'; res1: ResourceType; res2: ResourceType }
  | { type: 'PLAY_MONOPOLY'; resource: ResourceType }
  | { type: 'SUBMIT_DISCARD'; toDiscard: Resources }
  | { type: 'MOVE_ROBBER'; hexId: string }
  | { type: 'STEAL_CARD'; victimId: number }
  | { type: 'TRADE_WITH_BANK'; give: ResourceType; receive: ResourceType }
  | { type: 'PROPOSE_TRADE'; offering: Resources; requesting: Resources }
  | { type: 'RESPOND_TRADE'; accept: boolean }
  | { type: 'ACCEPT_TRADE_RESPONSE'; partnerId: number }
  | { type: 'CANCEL_TRADE_OFFER' }
  | { type: 'END_TURN' };

export type ClientMessage =
  | { type: 'JOIN'; name: string }
  | { type: 'ACTION'; action: ClientAction }
  | { type: 'LEAVE' };

export type HostMessage =
  | {
      type: 'LOBBY_UPDATE';
      roomCode: string;
      seats: LobbySeat[];
      boardMode: BoardMode;
      aiSpeed: AISpeed;
      yourSeatId: number;
    }
  | {
      type: 'STATE_SYNC';
      state: GameState;
      yourSeatId: number;
    }
  | { type: 'ERROR'; message: string }
  | { type: 'HOST_DISCONNECTED'; message: string };

/**
 * Strips secret opponent cards and host-local UI selections before sending
 * authoritative GameState over P2P to a specific seat.
 */
export function sanitizeStateForPlayer(
  state: GameState,
  viewerSeatId: number
): GameState {
  const isGameOver = state.phase === 'GAME_OVER';

  const players = state.players.map((p) => {
    if (isGameOver || p.id === viewerSeatId) {
      return {
        ...p,
        resources: { ...p.resources },
        devCards: p.devCards.map((c) => ({ ...c })),
      };
    }

    const total = getTotalResources(p.resources);
    return {
      ...p,
      // Keep exact card count while hiding specific resource types
      resources: { wood: total, brick: 0, sheep: 0, wheat: 0, ore: 0 },
      // Mask hidden dev card types (especially VP cards)
      devCards: p.devCards.map((c) => ({
        ...c,
        type: 'knight' as const,
      })),
    };
  });

  const devDeck = isGameOver
    ? [...state.devDeck]
    : state.devDeck.map(() => 'knight' as const);

  return {
    ...state,
    players,
    devDeck,
    selectedBuildTarget: null,
    hoveredHexId: null,
    pendingBuildMode: 'none',
    activeModal: 'none',
    lastTradeFeedback: null,
  };
}

/**
 * Validates that `senderSeatId` is authorized to perform `action` in `state`,
 * returning the updated GameState (or original `state` if unauthorized/invalid).
 */
export function applyAuthorizedClientAction(
  state: GameState,
  senderSeatId: number,
  action: ClientAction
): GameState {
  const sender = state.players[senderSeatId];
  if (!sender || sender.isAI) return state;
  if (state.phase === 'MENU' || state.phase === 'GAME_OVER') return state;

  if (action.type === 'SUBMIT_DISCARD') {
    if (state.phase !== 'DISCARD') return state;
    if (state.discardQueue[0] !== senderSeatId) return state;
    return applyDiscard(state, senderSeatId, action.toDiscard);
  }

  if (action.type === 'RESPOND_TRADE') {
    return applyRespondToTradeOffer(state, senderSeatId, action.accept);
  }

  // All remaining actions belong strictly to the active player
  if (state.currentPlayerIndex !== senderSeatId) return state;

  switch (action.type) {
    case 'ROLL_DICE':
      return applyRollDice(state);
    case 'PLACE_SETUP_SETTLEMENT':
      return applyPlaceSetupSettlement(state, action.vertexId);
    case 'PLACE_SETUP_ROAD':
      return applyPlaceSetupRoad(state, action.edgeId);
    case 'BUILD_ROAD':
      return applyBuildRoad(state, action.edgeId);
    case 'BUILD_SETTLEMENT':
      return applyBuildSettlement(state, action.vertexId);
    case 'BUILD_CITY':
      return applyBuildCity(state, action.vertexId);
    case 'BUY_DEV_CARD':
      return applyBuyDevCard(state);
    case 'PLAY_KNIGHT':
      return applyPlayKnight(state);
    case 'PLAY_ROAD_BUILDING':
      return applyPlayRoadBuilding(state);
    case 'PLAY_YEAR_OF_PLENTY':
      return applyPlayYearOfPlenty(state, action.res1, action.res2);
    case 'PLAY_MONOPOLY':
      return applyPlayMonopoly(state, action.resource);
    case 'MOVE_ROBBER':
      return applyMoveRobber(state, action.hexId);
    case 'STEAL_CARD':
      return applyStealCard(state, action.victimId);
    case 'TRADE_WITH_BANK':
      return applyTradeWithBank(state, action.give, action.receive);
    case 'PROPOSE_TRADE': {
      if (state.phase !== 'MAIN_TURN') return state;
      if (!canAfford(sender.resources, action.offering)) return state;
      if (
        getTotalResources(action.offering) === 0 ||
        getTotalResources(action.requesting) === 0
      ) {
        return state;
      }
      const responses: TradeOffer['responses'] = {};
      for (const p of state.players) {
        if (p.id !== senderSeatId) {
          responses[p.id] = { status: 'thinking' };
        }
      }
      const offer: TradeOffer = {
        id: `trade_${Date.now()}`,
        fromPlayerId: senderSeatId,
        offering: { ...action.offering },
        requesting: { ...action.requesting },
        responses,
      };
      return {
        ...state,
        activeTradeOffer: offer,
        lastTradeFeedback: null,
      };
    }
    case 'ACCEPT_TRADE_RESPONSE': {
      const offer = state.activeTradeOffer;
      if (!offer || offer.fromPlayerId !== senderSeatId) return state;
      if (offer.responses[action.partnerId]?.status !== 'accepted') return state;
      return applyPlayerTrade(
        state,
        action.partnerId,
        offer.offering,
        offer.requesting
      );
    }
    case 'CANCEL_TRADE_OFFER':
      if (state.activeTradeOffer?.fromPlayerId !== senderSeatId) return state;
      return { ...state, activeTradeOffer: null };
    case 'END_TURN':
      return applyEndTurn(state);
    default:
      return state;
  }
}
