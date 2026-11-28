import { describe, expect, it, vi } from 'vitest';
import { useGameStore } from '../../store/gameStore';
import {
  chooseAIDiscard,
  chooseAIMainAction,
  chooseAIRobberHex,
  chooseAISetupRoad,
  chooseAISetupSettlement,
  chooseAIStealVictim,
  evaluateAITradeOffer,
} from '../ai';
import { generateBoard, getPipCount } from '../board';
import { evaluateLargestArmy } from '../largestArmy';
import {
  calculatePlayerLongestRoad,
  evaluateLongestRoad,
} from '../longestRoad';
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
  applyRollDice,
  applyStealCard,
  applyTradeWithBank,
  canPlayDevCard,
  createInitialGameState,
  getLegalCityVertices,
  getLegalRoadEdges,
  getLegalRobberHexes,
  getLegalSettlementVertices,
  getPlayerTradeRatios,
  getPlayerVP,
  getTotalResources,
} from '../rules';
import { EMPTY_RESOURCES, GameState, HEX_SIZE, ResourceType } from '../types';

function isRed(n: number | null): boolean {
  return n === 6 || n === 8;
}

function areAxialNeighbors(
  a: { q: number; r: number },
  b: { q: number; r: number }
): boolean {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = -a.q - a.r - (-b.q - b.r);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds)) === 1;
}

describe('Board Generation & Topology', () => {
  it('generates exact 19 land hexes, 18 sea hexes, 54 vertices, 72 edges, and 9 harbors', () => {
    for (const mode of ['balanced', 'random'] as const) {
      const board = generateBoard(mode);
      expect(board.hexes).toHaveLength(19);
      expect(board.seaHexes).toHaveLength(18);
      expect(Object.keys(board.vertices)).toHaveLength(54);
      expect(Object.keys(board.edges)).toHaveLength(72);
      expect(board.harbors).toHaveLength(9);

      // Terrain counts: 4 wood, 3 brick, 4 sheep, 4 wheat, 3 ore, 1 desert
      const counts = board.hexes.reduce<Record<string, number>>((acc, h) => {
        acc[h.terrain] = (acc[h.terrain] ?? 0) + 1;
        return acc;
      }, {});
      expect(counts).toEqual({
        wood: 4,
        brick: 3,
        sheep: 4,
        wheat: 4,
        ore: 3,
        desert: 1,
      });

      // Robber starts on desert
      const desert = board.hexes.find((h) => h.terrain === 'desert')!;
      expect(desert.numberToken).toBeNull();
      expect(board.robberHexId).toBe(desert.id);

      // 18 non-desert hexes have valid tokens (no 7)
      const tokens = board.hexes
        .filter((h) => h.terrain !== 'desert')
        .map((h) => h.numberToken)
        .sort((a, b) => (a ?? 0) - (b ?? 0));
      expect(tokens).toEqual([
        2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12,
      ]);
    }
  });

  it('enforces NO adjacent 6 and 8 constraint across 40 random & balanced boards', () => {
    for (let i = 0; i < 40; i++) {
      const mode = i % 2 === 0 ? 'balanced' : 'random';
      const board = generateBoard(mode);
      for (let a = 0; a < board.hexes.length; a++) {
        if (!isRed(board.hexes[a].numberToken)) continue;
        for (let b = a + 1; b < board.hexes.length; b++) {
          if (!isRed(board.hexes[b].numberToken)) continue;
          expect(areAxialNeighbors(board.hexes[a], board.hexes[b])).toBe(false);
        }
      }
    }
  });

  it('places 9 harbors on distinct non-overlapping coastal vertex pairs (4x 3:1 + 5x 2:1)', () => {
    const board = generateBoard('balanced');
    const harborVertices = new Set<string>();
    let genericCount = 0;
    const specificTypes = new Set<string>();

    for (const harbor of board.harbors) {
      expect(harbor.vertexIds).toHaveLength(2);
      const [v1, v2] = harbor.vertexIds;
      expect(harborVertices.has(v1)).toBe(false);
      expect(harborVertices.has(v2)).toBe(false);
      harborVertices.add(v1);
      harborVertices.add(v2);

      // Must be connected by a coastal edge
      const sharedEdge = Object.values(board.edges).find(
        (e) =>
          (e.v1 === v1 && e.v2 === v2) || (e.v1 === v2 && e.v2 === v1)
      );
      expect(sharedEdge).toBeDefined();
      expect(sharedEdge!.adjacentHexIds).toHaveLength(1);

      if (harbor.type === 'generic') {
        expect(harbor.ratio).toBe(3);
        genericCount++;
      } else {
        expect(harbor.ratio).toBe(2);
        specificTypes.add(harbor.type);
      }

      // Check HEX_SIZE geometry sanity
      expect(Math.hypot(harbor.x, harbor.z)).toBeGreaterThan(HEX_SIZE * 2.5);
    }

    expect(genericCount).toBe(4);
    expect(specificTypes.size).toBe(5);
  });
});

describe('Setup Snake Order & Distance Rule', () => {
  function runFullSetup(state: GameState): GameState {
    let cur = state;
    const seenOrder: number[] = [];
    while (
      cur.phase === 'SETUP_SETTLEMENT' ||
      cur.phase === 'SETUP_ROAD'
    ) {
      if (cur.phase === 'SETUP_SETTLEMENT') {
        seenOrder.push(cur.currentPlayerIndex);
        const vId = chooseAISetupSettlement(cur, cur.currentPlayerIndex)!;
        cur = applyPlaceSetupSettlement(cur, vId);
      } else {
        const eId = chooseAISetupRoad(
          cur,
          cur.currentPlayerIndex,
          cur.lastSetupSettlementVertexId!
        )!;
        cur = applyPlaceSetupRoad(cur, eId);
      }
    }
    expect(seenOrder).toEqual([0, 1, 2, 3, 3, 2, 1, 0]);
    return cur;
  }

  it('follows snake order 0,1,2,3,3,2,1,0, enforces distance rule, and grants 2nd-settlement resources', () => {
    const init = createInitialGameState({ boardMode: 'balanced' });
    const v0 = getLegalSettlementVertices(init, 0, true)[0];
    const afterS0 = applyPlaceSetupSettlement(init, v0);
    expect(afterS0.phase).toBe('SETUP_ROAD');

    // Adjacent vertices to v0 must be illegal due to distance rule
    const legalForP1 = getLegalSettlementVertices(afterS0, 1, true);
    for (const adj of afterS0.vertices[v0].adjacentVertexIds) {
      expect(legalForP1).not.toContain(adj);
    }
    expect(legalForP1).not.toContain(v0);

    // Road during setup must touch lastSetupSettlementVertexId
    const legalRoadsP0 = getLegalRoadEdges(
      afterS0,
      0,
      afterS0.lastSetupSettlementVertexId
    );
    expect(legalRoadsP0.length).toBeGreaterThanOrEqual(2);
    for (const eId of legalRoadsP0) {
      const e = afterS0.edges[eId];
      expect(e.v1 === v0 || e.v2 === v0).toBe(true);
    }

    const postSetup = runFullSetup(init);
    expect(postSetup.phase).toBe('PRE_ROLL');
    expect(postSetup.currentPlayerIndex).toBe(0);

    // Every player has 2 settlements (3 remaining) & 2 roads (13 remaining) & >= 1 starting resource
    for (const p of postSetup.players) {
      expect(p.settlementsRemaining).toBe(3);
      expect(p.roadsRemaining).toBe(13);
      expect(getTotalResources(p.resources)).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('Resource Yield, Robber Blocking, 7-Discard & Steal', () => {
  it('yields resources matching dice roll, doubles for cities, and blocks robber hex', () => {
    let state = createInitialGameState({ boardMode: 'balanced' });
    // Find a non-desert hex with a valid number token
    const targetHex = state.hexes.find(
      (h) => h.terrain !== 'desert' && h.numberToken !== null
    )!;
    const token = targetHex.numberToken!;
    const res = targetHex.terrain as ResourceType;
    const vId = targetHex.vertexIds[0];

    state.vertices[vId].building = { playerId: 0, type: 'settlement' };
    state.phase = 'PRE_ROLL';
    state.currentPlayerIndex = 0;

    // 1. Settlement yields +1
    const r1 = applyRollDice(state, [Math.min(6, token - 1), token - Math.min(6, token - 1)]);
    expect(r1.players[0].resources[res]).toBe(1);
    expect(r1.phase).toBe('MAIN_TURN');

    // 2. City yields +2
    const cityState: GameState = {
      ...state,
      vertices: {
        ...state.vertices,
        [vId]: {
          ...state.vertices[vId],
          building: { playerId: 0, type: 'city' },
        },
      },
    };
    const r2 = applyRollDice(cityState, [Math.min(6, token - 1), token - Math.min(6, token - 1)]);
    expect(r2.players[0].resources[res]).toBe(2);

    // 3. Robber on targetHex blocks yield completely
    const blockedState: GameState = {
      ...cityState,
      robberHexId: targetHex.id,
    };
    const r3 = applyRollDice(blockedState, [Math.min(6, token - 1), token - Math.min(6, token - 1)]);
    expect(r3.players[0].resources[res]).toBe(0);
  });

  it('triggers DISCARD for >7 cards on 7 roll, MOVE_ROBBER to a different hex, and STEAL_CARD', () => {
    const state = createInitialGameState();
    state.phase = 'PRE_ROLL';
    state.currentPlayerIndex = 0;
    state.players[0].resources = { wood: 4, brick: 4, sheep: 1, wheat: 0, ore: 0 }; // 9 cards -> discard 4
    state.players[1].resources = { wood: 2, brick: 2, sheep: 2, wheat: 2, ore: 0 }; // 8 cards -> discard 4

    const targetHex = state.hexes.find((h) => h.id !== state.robberHexId)!;
    state.vertices[targetHex.vertexIds[0]].building = {
      playerId: 1,
      type: 'settlement',
    };

    const after7 = applyRollDice(state, [3, 4]);
    expect(after7.phase).toBe('DISCARD');
    expect(after7.discardQueue).toEqual([0, 1]);

    // Wrong discard count rejected
    const badDiscard = applyDiscard(after7, 0, {
      ...EMPTY_RESOURCES,
      wood: 3,
    });
    expect(badDiscard).toBe(after7);

    // Valid discard for player 0 (4 cards)
    const afterP0Discard = applyDiscard(after7, 0, {
      ...EMPTY_RESOURCES,
      wood: 4,
    });
    expect(afterP0Discard.phase).toBe('DISCARD');
    expect(afterP0Discard.discardQueue).toEqual([1]);

    // Valid discard for player 1 (4 cards) -> MOVE_ROBBER
    const afterP1Discard = applyDiscard(afterP0Discard, 1, {
      ...EMPTY_RESOURCES,
      wood: 2,
      brick: 2,
    });
    expect(afterP1Discard.phase).toBe('MOVE_ROBBER');

    // Cannot keep robber on same hex
    expect(getLegalRobberHexes(afterP1Discard)).not.toContain(
      afterP1Discard.robberHexId
    );
    const sameHex = applyMoveRobber(afterP1Discard, afterP1Discard.robberHexId);
    expect(sameHex).toBe(afterP1Discard);

    // Move robber onto targetHex -> STEAL_CARD with candidate 1
    const afterMove = applyMoveRobber(afterP1Discard, targetHex.id);
    expect(afterMove.phase).toBe('STEAL_CARD');
    expect(afterMove.stealCandidates).toEqual([1]);

    const p0Before = getTotalResources(afterMove.players[0].resources);
    const p1Before = getTotalResources(afterMove.players[1].resources);
    const afterSteal = applyStealCard(afterMove, 1, () => 0);
    expect(afterSteal.phase).toBe('MAIN_TURN');
    expect(getTotalResources(afterSteal.players[0].resources)).toBe(p0Before + 1);
    expect(getTotalResources(afterSteal.players[1].resources)).toBe(p1Before - 1);
  });
});

describe('Longest Road (DFS + Opponent Splitting) & Largest Army', () => {
  it('computes simple path DFS, handles branching, strict overtake, and opponent settlement splitting', () => {
    const state = createInitialGameState();
    state.phase = 'MAIN_TURN';
    state.currentPlayerIndex = 0;

    // Pick a chain of 6 edges starting from vertex v0 along outer or inner edges
    const chainEdges: string[] = [];
    let curV = state.hexes[18].vertexIds[0]; // center hex vertex
    const visitedV = new Set<string>([curV]);
    for (let step = 0; step < 6; step++) {
      const nextEdgeId = state.vertices[curV].edgeIds.find((eId) => {
        const e = state.edges[eId];
        const other = e.v1 === curV ? e.v2 : e.v1;
        return !visitedV.has(other);
      });
      if (!nextEdgeId) break;
      const e = state.edges[nextEdgeId];
      const nextV = e.v1 === curV ? e.v2 : e.v1;
      chainEdges.push(nextEdgeId);
      visitedV.add(nextV);
      curV = nextV;
    }

    expect(chainEdges.length).toBeGreaterThanOrEqual(5);

    // Give player 0 the first 5 edges in the chain
    for (let i = 0; i < 5; i++) {
      state.edges[chainEdges[i]].road = { playerId: 0 };
    }

    expect(calculatePlayerLongestRoad(state.vertices, state.edges, 0)).toBe(5);
    const eval1 = evaluateLongestRoad(state);
    expect(eval1.longestRoadPlayerId).toBe(0);
    expect(eval1.longestRoadLength).toBe(5);

    // Opponent (player 1) builds a settlement on the middle vertex (between edge 1 and edge 2) -> splits 5 into 2 + 3!
    const e1 = state.edges[chainEdges[1]];
    const e2 = state.edges[chainEdges[2]];
    const splitVertex =
      e1.v1 === e2.v1 || e1.v1 === e2.v2 ? e1.v1 : e1.v2;
    state.vertices[splitVertex].building = { playerId: 1, type: 'settlement' };

    expect(calculatePlayerLongestRoad(state.vertices, state.edges, 0)).toBe(3);
    const eval2 = evaluateLongestRoad({
      ...state,
      longestRoadPlayerId: 0,
      longestRoadLength: 5,
    });
    expect(eval2.longestRoadPlayerId).toBeNull();
    expect(eval2.longestRoadLength).toBe(0);
  });

  it('requires 3 knights and strict overtake (>) for Largest Army', () => {
    const state = createInitialGameState();
    state.players[0].playedKnights = 3;
    let army = evaluateLargestArmy(state);
    expect(army.largestArmyPlayerId).toBe(0);
    expect(army.largestArmySize).toBe(3);

    // Tie at 3 does NOT overtake
    state.largestArmyPlayerId = 0;
    state.largestArmySize = 3;
    state.players[1].playedKnights = 3;
    army = evaluateLargestArmy(state);
    expect(army.largestArmyPlayerId).toBe(0);

    // Strict overtake at 4 transfers Largest Army
    state.players[1].playedKnights = 4;
    army = evaluateLargestArmy(state);
    expect(army.largestArmyPlayerId).toBe(1);
    expect(army.largestArmySize).toBe(4);
  });
});

describe('Dev Cards, Trades, and 10 VP Victory', () => {
  it('enforces same-turn dev card restriction and executes Knight, Road Building, Year of Plenty, Monopoly, and VP win', () => {
    let state = createInitialGameState();
    state.phase = 'MAIN_TURN';
    state.hasRolledThisTurn = true;
    state.currentPlayerIndex = 0;
    state.turnNumber = 1;
    state.devDeck = ['knight', 'road_building', 'year_of_plenty', 'monopoly', 'victory_point'];
    state.players[0].resources = { wood: 10, brick: 10, sheep: 10, wheat: 10, ore: 10 };
    state.players[1].resources = { wood: 0, brick: 0, sheep: 0, wheat: 3, ore: 2 };

    // Buy Knight on turn 1 -> cannot play on turn 1
    state = applyBuyDevCard(state);
    expect(canPlayDevCard(state, 0, 'knight')).toBe(false);

    // Advance to turn 2 (still player 0 for test simplicity)
    state = { ...state, turnNumber: 2, devCardPlayedThisTurn: false };
    expect(canPlayDevCard(state, 0, 'knight')).toBe(true);

    // Play Knight -> moves robber & sets devCardPlayedThisTurn
    state = applyPlayKnight(state);
    expect(state.players[0].playedKnights).toBe(1);
    expect(state.devCardPlayedThisTurn).toBe(true);
    expect(state.phase).toBe('MOVE_ROBBER');

    const otherHex = state.hexes.find((h) => h.id !== state.robberHexId)!;
    state = applyMoveRobber(state, otherHex.id);
    expect(state.phase).toBe('MAIN_TURN');

    // Buy & test Year of Plenty on next turn
    state = applyBuyDevCard(state); // road_building
    state = applyBuyDevCard(state); // year_of_plenty
    state = applyBuyDevCard(state); // monopoly
    state = { ...state, turnNumber: 3, devCardPlayedThisTurn: false };

    const wheatBefore = state.players[0].resources.wheat;
    const oreBefore = state.players[0].resources.ore;
    state = applyPlayYearOfPlenty(state, 'wheat', 'ore');
    expect(state.players[0].resources.wheat).toBe(wheatBefore + 1);
    expect(state.players[0].resources.ore).toBe(oreBefore + 1);
    // Max 1 dev card per turn
    expect(canPlayDevCard(state, 0, 'monopoly')).toBe(false);

    // Next turn: Monopoly steals all wheat from opponents
    state = { ...state, turnNumber: 4, devCardPlayedThisTurn: false };
    const p0Wheat = state.players[0].resources.wheat;
    state = applyPlayMonopoly(state, 'wheat');
    expect(state.players[0].resources.wheat).toBe(p0Wheat + 3);
    expect(state.players[1].resources.wheat).toBe(0);

    // Next turn: Road Building places 2 free roads
    const vStart = state.hexes[18].vertexIds[0];
    state.vertices[vStart].building = { playerId: 0, type: 'settlement' };
    state = { ...state, turnNumber: 5, devCardPlayedThisTurn: false };
    const roadsBefore = state.players[0].roadsRemaining;
    state = applyPlayRoadBuilding(state);
    expect(state.phase).toBe('ROAD_BUILDING');
    expect(state.roadBuildingRoadsLeft).toBe(2);

    const e1 = getLegalRoadEdges(state, 0)[0];
    state = applyBuildRoad(state, e1);
    expect(state.phase).toBe('ROAD_BUILDING');
    const e2 = getLegalRoadEdges(state, 0)[0];
    state = applyBuildRoad(state, e2);
    expect(state.phase).toBe('MAIN_TURN');
    expect(state.players[0].roadsRemaining).toBe(roadsBefore - 2);

    // Bank/Harbor trade test (2:1 harbor)
    const twoToOneHarbor = state.harbors.find((h) => h.type !== 'generic')!;
    const harborRes = twoToOneHarbor.type as ResourceType;
    state.vertices[twoToOneHarbor.vertexIds[0]].building = {
      playerId: 0,
      type: 'settlement',
    };
    expect(getPlayerTradeRatios(state, 0)[harborRes]).toBe(2);
    const giveBefore = state.players[0].resources[harborRes];
    const recvRes: ResourceType = harborRes === 'wood' ? 'brick' : 'wood';
    const recvBefore = state.players[0].resources[recvRes];
    state = applyTradeWithBank(state, harborRes, recvRes);
    expect(state.players[0].resources[harborRes]).toBe(giveBefore - 2);
    expect(state.players[0].resources[recvRes]).toBe(recvBefore + 1);

    // Player-to-player trade preserves activeModal so UI can display confirmation feedback
    state.players[1].resources.sheep = 2;
    state.activeModal = 'trade';
    state = applyPlayerTrade(
      state,
      1,
      { ...EMPTY_RESOURCES, wood: 1 },
      { ...EMPTY_RESOURCES, sheep: 1 }
    );
    expect(state.players[1].resources.wood).toBe(1);
    expect(state.players[1].resources.sheep).toBe(1);
    expect(state.activeModal).toBe('trade');
    expect(state.activeTradeOffer).toBeNull();

    // Victory at 10 VP via city upgrades + VP dev card
    state.players[0].playedKnights = 3;
    state.largestArmyPlayerId = 0;
    state.largestArmySize = 3; // +2 VP
    // Put 3 more settlements on non-adjacent vertices and upgrade to cities -> 4 cities (8 VP) + 2 (army) = 10 VP
    const legalS = getLegalSettlementVertices(state, 0, true);
    state.vertices[legalS[0]].building = { playerId: 0, type: 'city' };
    state.vertices[legalS[5]].building = { playerId: 0, type: 'city' };
    state.vertices[legalS[10]].building = { playerId: 0, type: 'city' };
    // Upgrade vStart settlement -> city (triggers victory check)
    expect(getLegalCityVertices(state, 0)).toContain(vStart);
    state = applyBuildCity(state, vStart);
    expect(state.phase).toBe('GAME_OVER');
    expect(state.winnerId).toBe(0);
    expect(getPlayerVP(state, 0, true).total).toBeGreaterThanOrEqual(10);
  });

  it('evaluates AI trade offers logically with reasons and fair 1:1 / 2:1 / leader checks', () => {
    const state = createInitialGameState();
    state.players[1].resources = { wood: 3, brick: 0, sheep: 1, wheat: 1, ore: 0 };

    const goodOffer = {
      id: 't1',
      fromPlayerId: 0,
      offering: { ...EMPTY_RESOURCES, brick: 1, ore: 1 },
      requesting: { ...EMPTY_RESOURCES, wood: 1 },
      responses: {},
    };
    expect(evaluateAITradeOffer(state, 1, goodOffer)).toEqual({
      accepted: true,
      reason: 'accepted',
    });

    const badOffer = {
      id: 't2',
      fromPlayerId: 0,
      offering: { ...EMPTY_RESOURCES, wood: 1 },
      requesting: { ...EMPTY_RESOURCES, sheep: 1, wheat: 1 },
      responses: {},
    };
    expect(evaluateAITradeOffer(state, 1, badOffer)).toEqual({
      accepted: false,
      reason: 'unfair',
    });

    const noCardsOffer = {
      id: 't3',
      fromPlayerId: 0,
      offering: { ...EMPTY_RESOURCES, sheep: 1 },
      requesting: { ...EMPTY_RESOURCES, ore: 1 },
      responses: {},
    };
    expect(evaluateAITradeOffer(state, 1, noCardsOffer)).toEqual({
      accepted: false,
      reason: 'no_cards',
    });

    // Fair 1:1 when AI has >= 2 of requested resource
    state.players[1].resources = { wood: 2, brick: 2, sheep: 1, wheat: 1, ore: 0 };
    const fairOneToOne = {
      id: 't4',
      fromPlayerId: 0,
      offering: { ...EMPTY_RESOURCES, brick: 1 },
      requesting: { ...EMPTY_RESOURCES, wood: 1 },
      responses: {},
    };
    expect(evaluateAITradeOffer(state, 1, fairOneToOne)).toEqual({
      accepted: true,
      reason: 'accepted',
    });

    // Fair 1:1 when AI genuinely wants offered (0 owned) even with 1 of requested
    const wantedOneToOne = {
      id: 't5',
      fromPlayerId: 0,
      offering: { ...EMPTY_RESOURCES, ore: 1 },
      requesting: { ...EMPTY_RESOURCES, sheep: 1 },
      responses: {},
    };
    expect(evaluateAITradeOffer(state, 1, wantedOneToOne)).toEqual({
      accepted: true,
      reason: 'accepted',
    });

    // Leader reluctance when proposer >= 8 VP
    const legalV = getLegalSettlementVertices(state, 0, true);
    state.vertices[legalV[0]].building = { playerId: 0, type: 'city' };
    state.vertices[legalV[5]].building = { playerId: 0, type: 'city' };
    state.vertices[legalV[10]].building = { playerId: 0, type: 'city' };
    state.vertices[legalV[15]].building = { playerId: 0, type: 'city' };
    expect(getPlayerVP(state, 0, false).total).toBe(8);
    expect(evaluateAITradeOffer(state, 1, wantedOneToOne)).toEqual({
      accepted: false,
      reason: 'unfair',
    });
  });
});

describe('Full AI-vs-AI Game Simulation', () => {
  it('completes a full 4-AI game to a 10 VP winner without deadlocks', () => {
    // Deterministic seeded PRNG
    let seed = 421337;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    let state = createInitialGameState({
      boardMode: 'balanced',
      allAI: true,
      rng,
    });

    let safetySteps = 0;
    const MAX_STEPS = 4000;

    while (state.phase !== 'GAME_OVER' && safetySteps < MAX_STEPS) {
      safetySteps++;
      const activeId = state.currentPlayerIndex;

      if (state.phase === 'SETUP_SETTLEMENT') {
        const vId = chooseAISetupSettlement(state, activeId)!;
        expect(vId).toBeTruthy();
        state = applyPlaceSetupSettlement(state, vId);
      } else if (state.phase === 'SETUP_ROAD') {
        const eId = chooseAISetupRoad(
          state,
          activeId,
          state.lastSetupSettlementVertexId!
        )!;
        expect(eId).toBeTruthy();
        state = applyPlaceSetupRoad(state, eId);
      } else if (state.phase === 'DISCARD') {
        const dId = state.discardQueue[0];
        const vec = chooseAIDiscard(state, dId);
        state = applyDiscard(state, dId, vec);
      } else if (state.phase === 'MOVE_ROBBER') {
        const hexId = chooseAIRobberHex(state, activeId);
        state = applyMoveRobber(state, hexId);
      } else if (state.phase === 'STEAL_CARD') {
        const vId = chooseAIStealVictim(state, activeId);
        state = applyStealCard(state, vId, rng);
      } else {
        const action = chooseAIMainAction(state, activeId);
        switch (action.type) {
          case 'ROLL_DICE':
            state = applyRollDice(state, undefined, rng);
            break;
          case 'PLAY_KNIGHT':
            state = applyPlayKnight(state);
            break;
          case 'PLAY_MONOPOLY':
            state = applyPlayMonopoly(state, action.resource);
            break;
          case 'PLAY_YEAR_OF_PLENTY':
            state = applyPlayYearOfPlenty(state, action.res1, action.res2);
            break;
          case 'PLAY_ROAD_BUILDING':
            state = applyPlayRoadBuilding(state);
            break;
          case 'BUILD_CITY':
            state = applyBuildCity(state, action.vertexId);
            break;
          case 'BUILD_SETTLEMENT':
            state = applyBuildSettlement(state, action.vertexId);
            break;
          case 'BUILD_ROAD':
            state = applyBuildRoad(state, action.edgeId);
            break;
          case 'BUY_DEV_CARD':
            state = applyBuyDevCard(state);
            break;
          case 'BANK_TRADE':
            state = applyTradeWithBank(state, action.give, action.receive);
            break;
          case 'END_TURN':
            state = applyEndTurn(state);
            break;
        }
      }
    }

    expect(state.phase).toBe('GAME_OVER');
    expect(state.winnerId).not.toBeNull();
    expect(getPlayerVP(state, state.winnerId!, true).total).toBeGreaterThanOrEqual(
      10
    );
    expect(safetySteps).toBeLessThan(MAX_STEPS);
    expect(getPipCount(6)).toBe(5);
  });

  it('allows playing Knight during PRE_ROLL and returns to PRE_ROLL before rolling', () => {
    let state = createInitialGameState();
    state.phase = 'PRE_ROLL';
    state.hasRolledThisTurn = false;
    state.turnNumber = 2;
    state.players[0].devCards.push({
      id: 'k1',
      type: 'knight',
      boughtOnTurn: 1,
    });

    state = applyPlayKnight(state);
    expect(state.phase).toBe('MOVE_ROBBER');
    const otherHex = state.hexes.find((h) => h.id !== state.robberHexId)!;
    state = applyMoveRobber(state, otherHex.id);
    expect(state.phase).toBe('PRE_ROLL');
    expect(state.hasRolledThisTurn).toBe(false);
  });

  it('uses real Hebrew player names (אלון, דנה, נועם, תמר) in engine & store', () => {
    const init = createInitialGameState();
    expect(init.players.map((p) => p.name)).toEqual([
      'אלון',
      'דנה',
      'נועם',
      'תמר',
    ]);

    useGameStore.getState().resetToMenu();
    const menuState = useGameStore.getState();
    expect(menuState.players.map((p) => p.name)).toEqual([
      'אלון',
      'דנה',
      'נועם',
      'תמר',
    ]);
  });

  it('manages selectedBuildTarget, hoveredHexId, tradeWithBank feedback, and AI trade proposal flow', () => {
    vi.useFakeTimers();
    try {
      const store = useGameStore.getState();
      store.startGame({ playerName: 'אלון', boardMode: 'balanced', aiSpeed: 'fast' });

      // Setup phase -> advance manually to human MAIN_TURN for deterministic store test
      let s = useGameStore.getState();
      const sV = getLegalSettlementVertices(s, 0, true)[0];
      const afterS = applyPlaceSetupSettlement(s, sV);
      const sE = getLegalRoadEdges(afterS, 0, afterS.lastSetupSettlementVertexId)[0];
      const afterR = applyPlaceSetupRoad(afterS, sE);
      useGameStore.setState({
        ...afterR,
        phase: 'MAIN_TURN',
        currentPlayerIndex: 0,
        hasRolledThisTurn: true,
        players: afterR.players.map((p, idx) =>
          idx === 0
            ? { ...p, resources: { wood: 5, brick: 5, sheep: 2, wheat: 2, ore: 2 } }
            : idx === 1
              ? { ...p, resources: { wood: 0, brick: 0, sheep: 3, wheat: 0, ore: 0 } }
              : { ...p, resources: { ...EMPTY_RESOURCES } }
        ),
      });

      s = useGameStore.getState();
      expect(s.selectedBuildTarget).toBeNull();
      expect(s.hoveredHexId).toBeNull();
      expect(s.lastTradeFeedback).toBeNull();

      const legalRoad = getLegalRoadEdges(s, 0)[0];
      s.setSelectedBuildTarget({ kind: 'road', id: legalRoad });
      s.setHoveredHexId(s.hexes[0].id);
      expect(useGameStore.getState().selectedBuildTarget).toEqual({
        kind: 'road',
        id: legalRoad,
      });
      expect(useGameStore.getState().hoveredHexId).toBe(s.hexes[0].id);

      // Building clears selectedBuildTarget
      useGameStore.getState().buildRoad(legalRoad);
      expect(useGameStore.getState().selectedBuildTarget).toBeNull();
      expect(useGameStore.getState().edges[legalRoad].road?.playerId).toBe(0);

      // Opening modal clears selectedBuildTarget
      const nextRoad = getLegalRoadEdges(useGameStore.getState(), 0)[0];
      useGameStore.getState().setSelectedBuildTarget({ kind: 'road', id: nextRoad });
      useGameStore.getState().setActiveModal('trade');
      expect(useGameStore.getState().selectedBuildTarget).toBeNull();

      // Bank trade sets lastTradeFeedback
      useGameStore.getState().tradeWithBank('wood', 'ore');
      expect(useGameStore.getState().lastTradeFeedback).toContain('הוחלפו');
      expect(useGameStore.getState().players[0].resources.ore).toBe(3);

      // Propose AI trade -> timers resolve -> acceptAITradeResponse sets feedback & keeps trade modal
      useGameStore.getState().proposeTrade(
        { ...EMPTY_RESOURCES, brick: 1 },
        { ...EMPTY_RESOURCES, sheep: 1 }
      );
      expect(useGameStore.getState().lastTradeFeedback).toBeNull();
      expect(useGameStore.getState().activeTradeOffer?.responses[1]).toEqual({
        status: 'thinking',
      });

      vi.advanceTimersByTime(1000);
      const afterResponses = useGameStore.getState();
      expect(afterResponses.activeTradeOffer?.responses[1]).toEqual({
        status: 'accepted',
      });
      expect(afterResponses.activeTradeOffer?.responses[2]).toEqual({
        status: 'declined',
        reason: 'no_cards',
      });

      afterResponses.acceptAITradeResponse(1);
      const afterAccept = useGameStore.getState();
      expect(afterAccept.activeTradeOffer).toBeNull();
      expect(afterAccept.activeModal).toBe('trade');
      expect(afterAccept.lastTradeFeedback).toContain('דנה');

      afterAccept.clearTradeFeedback();
      expect(useGameStore.getState().lastTradeFeedback).toBeNull();

      useGameStore.getState().setActiveModal('none');
      useGameStore.getState().endTurn();
      expect(useGameStore.getState().selectedBuildTarget).toBeNull();
      useGameStore.getState().resetToMenu();
    } finally {
      vi.useRealTimers();
    }
  });

  it('drives Zustand store setup & clean resetToMenu without errors', () => {
    const store = useGameStore.getState();
    store.startGame({ playerName: 'אלון', boardMode: 'balanced', aiSpeed: 'fast' });

    const s1 = useGameStore.getState();
    expect(s1.phase).toBe('SETUP_SETTLEMENT');
    expect(s1.hexes).toHaveLength(19);
    expect(s1.seaHexes).toHaveLength(18);
    expect(s1.harbors).toHaveLength(9);

    const legalV = getLegalSettlementVertices(s1, 0, true)[0];
    s1.placeSetupSettlement(legalV);
    const s2 = useGameStore.getState();
    expect(s2.phase).toBe('SETUP_ROAD');

    const legalE = getLegalRoadEdges(s2, 0, s2.lastSetupSettlementVertexId)[0];
    s2.placeSetupRoad(legalE);
    const s3 = useGameStore.getState();
    expect(s3.currentPlayerIndex).toBe(1);
    expect(s3.phase).toBe('SETUP_SETTLEMENT');

    s3.resetToMenu();
    const s4 = useGameStore.getState();
    expect(s4.phase).toBe('MENU');
    expect(s4.isAIThinking).toBe(false);
  });
});
