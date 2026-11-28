import { describe, expect, it } from 'vitest';
import {
  applyEndTurn,
  applyPlaceSetupRoad,
  applyPlaceSetupSettlement,
  applyPlayerTrade,
  applyRespondToTradeOffer,
  applyRollDice,
  createInitialGameState,
  getTotalResources,
} from '../../engine/rules';
import {
  applyAuthorizedClientAction,
  generateRoomCode,
  roomCodeToPeerId,
  sanitizeStateForPlayer,
} from '../protocol';

function completeFastSetup(playerConfigs?: Array<{ name: string; isAI: boolean }>) {
  let state = createInitialGameState({ playerConfigs });
  while (
    state.phase === 'SETUP_SETTLEMENT' ||
    state.phase === 'SETUP_ROAD'
  ) {
    if (state.phase === 'SETUP_SETTLEMENT') {
      const legalV = Object.values(state.vertices).find(
        (v) =>
          v.building === null &&
          v.adjacentVertexIds.every((adj) => state.vertices[adj].building === null)
      );
      expect(legalV).toBeDefined();
      state = applyPlaceSetupSettlement(state, legalV!.id);
    } else {
      const sv = state.lastSetupSettlementVertexId!;
      const legalE = Object.values(state.edges).find(
        (e) => e.road === null && (e.v1 === sv || e.v2 === sv)
      );
      expect(legalE).toBeDefined();
      state = applyPlaceSetupRoad(state, legalE!.id);
    }
  }
  return state;
}

describe('P2P Multiplayer Protocol & Rules', () => {
  it('generates valid 4-character room codes and Peer IDs', () => {
    const code = generateRoomCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
    expect(roomCodeToPeerId(` ${code.toLowerCase()} `)).toBe(
      `catan-he-v1-${code}`
    );
  });

  it('creates initial game state with custom multi-human playerConfigs', () => {
    const state = createInitialGameState({
      playerConfigs: [
        { name: 'יעל', isAI: false },
        { name: 'אורי', isAI: false },
        { name: 'נועם', isAI: true },
        { name: 'תמר', isAI: true },
      ],
    });
    expect(state.players.map((p) => p.name)).toEqual([
      'יעל',
      'אורי',
      'נועם',
      'תמר',
    ]);
    expect(state.players.map((p) => p.isAI)).toEqual([false, false, true, true]);
  });

  it('sanitizes opponent resources & hidden dev cards while preserving exact card counts', () => {
    let state = completeFastSetup([
      { name: 'אלון', isAI: false },
      { name: 'יואב', isAI: false },
      { name: 'נועם', isAI: true },
      { name: 'תמר', isAI: true },
    ]);
    state.players[0].resources = { wood: 2, brick: 1, sheep: 1, wheat: 0, ore: 0 };
    state.players[1].resources = { wood: 0, brick: 0, sheep: 2, wheat: 3, ore: 1 };
    state.players[1].devCards = [
      { id: 'vp1', type: 'victory_point', boughtOnTurn: 1 },
    ];

    const viewForSeat0 = sanitizeStateForPlayer(state, 0);
    // Viewer keeps exact own cards
    expect(viewForSeat0.players[0].resources).toEqual({
      wood: 2,
      brick: 1,
      sheep: 1,
      wheat: 0,
      ore: 0,
    });
    // Opponent exact resource breakdown is masked, total count preserved (6)
    expect(getTotalResources(viewForSeat0.players[1].resources)).toBe(6);
    expect(viewForSeat0.players[1].resources.sheep).toBe(0);
    expect(viewForSeat0.players[1].resources.wheat).toBe(0);
    // Opponent VP dev card type is masked during gameplay
    expect(viewForSeat0.players[1].devCards[0].type).toBe('knight');

    // On GAME_OVER, all cards are revealed
    const overState = { ...state, phase: 'GAME_OVER' as const, winnerId: 1 };
    const overView = sanitizeStateForPlayer(overState, 0);
    expect(overView.players[1].resources.wheat).toBe(3);
    expect(overView.players[1].devCards[0].type).toBe('victory_point');
  });

  it('rejects out-of-turn client actions and allows authorized active player actions', () => {
    let state = completeFastSetup([
      { name: 'אלון', isAI: false },
      { name: 'יואב', isAI: false },
      { name: 'נועם', isAI: true },
      { name: 'תמר', isAI: true },
    ]);
    expect(state.currentPlayerIndex).toBe(0);
    expect(state.phase).toBe('PRE_ROLL');

    // Seat 1 cannot roll on seat 0's turn
    const rejected = applyAuthorizedClientAction(state, 1, { type: 'ROLL_DICE' });
    expect(rejected).toBe(state);

    // Seat 0 can roll
    const rolled = applyAuthorizedClientAction(state, 0, { type: 'ROLL_DICE' });
    expect(rolled.hasRolledThisTurn).toBe(true);
  });

  it('supports human-to-human trade proposal, response, and execution', () => {
    let state = completeFastSetup([
      { name: 'אלון', isAI: false },
      { name: 'יואב', isAI: false },
      { name: 'נועם', isAI: true },
      { name: 'תמר', isAI: true },
    ]);
    state = applyRollDice(state, [3, 5]);
    state.players[0].resources = { wood: 2, brick: 0, sheep: 0, wheat: 0, ore: 0 };
    state.players[1].resources = { wood: 0, brick: 1, sheep: 0, wheat: 0, ore: 0 };

    // Seat 0 proposes 1 wood for 1 brick
    state = applyAuthorizedClientAction(state, 0, {
      type: 'PROPOSE_TRADE',
      offering: { wood: 1, brick: 0, sheep: 0, wheat: 0, ore: 0 },
      requesting: { wood: 0, brick: 1, sheep: 0, wheat: 0, ore: 0 },
    });
    expect(state.activeTradeOffer).not.toBeNull();
    expect(state.activeTradeOffer!.responses[1].status).toBe('thinking');

    // Seat 1 accepts
    state = applyAuthorizedClientAction(state, 1, {
      type: 'RESPOND_TRADE',
      accept: true,
    });
    expect(state.activeTradeOffer!.responses[1].status).toBe('accepted');

    // Seat 0 executes trade with seat 1
    state = applyAuthorizedClientAction(state, 0, {
      type: 'ACCEPT_TRADE_RESPONSE',
      partnerId: 1,
    });
    expect(state.activeTradeOffer).toBeNull();
    expect(state.players[0].resources.wood).toBe(1);
    expect(state.players[0].resources.brick).toBe(1);
    expect(state.players[1].resources.wood).toBe(1);
    expect(state.players[1].resources.brick).toBe(0);

    // Also test direct applyRespondToTradeOffer decline when lacking cards
    state = applyAuthorizedClientAction(state, 0, {
      type: 'PROPOSE_TRADE',
      offering: { wood: 1, brick: 0, sheep: 0, wheat: 0, ore: 0 },
      requesting: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 1 },
    });
    state = applyRespondToTradeOffer(state, 1, true);
    expect(state.activeTradeOffer!.responses[1]).toEqual({
      status: 'declined',
      reason: 'no_cards',
    });

    // End turn passes to seat 1
    state = applyEndTurn(state);
    expect(state.currentPlayerIndex).toBe(1);
  });

  it('preserves null fields and empty arrays across JSON roundtrip serialization', () => {
    const state = completeFastSetup([
      { name: 'אלון', isAI: false },
      { name: 'יואב', isAI: false },
      { name: 'נועם', isAI: true },
      { name: 'תמר', isAI: true },
    ]);

    const sanitized = sanitizeStateForPlayer(state, 1);
    const roundtripped = JSON.parse(JSON.stringify(sanitized));

    expect(roundtripped.winnerId).toBeNull();
    expect(roundtripped.discardQueue).toEqual([]);
    expect(roundtripped.players[1].devCards).toEqual([]);
    const emptyVertex = Object.values(roundtripped.vertices).find(
      (v: any) => v.building === null
    ) as any;
    expect(emptyVertex).toBeDefined();
    expect(emptyVertex.building).toBeNull();
    const emptyEdge = Object.values(roundtripped.edges).find(
      (e: any) => e.road === null
    ) as any;
    expect(emptyEdge).toBeDefined();
    expect(emptyEdge.road).toBeNull();
  });
});
