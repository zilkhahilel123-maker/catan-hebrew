import { getPipCount, isValidResource } from './board';
import {
  canAfford,
  canPlayDevCard,
  getLegalCityVertices,
  getLegalRoadEdges,
  getLegalRobberHexes,
  getLegalSettlementVertices,
  getPlayerTradeRatios,
  getPlayerVP,
  getTotalResources,
} from './rules';
import {
  BUILD_COSTS,
  EMPTY_RESOURCES,
  GameState,
  RESOURCE_TYPES,
  ResourceType,
  Resources,
  TradeOffer,
} from './types';

function scoreVertex(state: GameState, vertexId: string, playerId: number): number {
  const vertex = state.vertices[vertexId];
  if (!vertex) return -Infinity;

  const hexById = new Map(state.hexes.map((h) => [h.id, h]));
  let pipSum = 0;
  const resourcesSeen = new Set<ResourceType>();

  for (const hId of vertex.adjacentHexIds) {
    const hex = hexById.get(hId);
    if (!hex || !isValidResource(hex.terrain)) continue;
    pipSum += getPipCount(hex.numberToken);
    resourcesSeen.add(hex.terrain);
  }

  // Diversity bonus + harbor bonus + slight preference for wood/brick/wheat/ore
  let score = pipSum * 3 + resourcesSeen.size * 2.5;
  if (vertex.harborId) {
    score += 2.2;
  }

  // If second setup or midgame, reward missing resources
  const player = state.players[playerId];
  for (const res of resourcesSeen) {
    if (player.resources[res] === 0) score += 0.8;
  }

  return score;
}

export function chooseAISetupSettlement(
  state: GameState,
  playerId: number
): string | null {
  const legal = getLegalSettlementVertices(state, playerId, true);
  if (legal.length === 0) return null;

  let bestId = legal[0];
  let bestScore = -Infinity;
  for (const vId of legal) {
    const s = scoreVertex(state, vId, playerId);
    if (s > bestScore) {
      bestScore = s;
      bestId = vId;
    }
  }
  return bestId;
}

export function chooseAISetupRoad(
  state: GameState,
  playerId: number,
  setupVertexId: string
): string | null {
  const legal = getLegalRoadEdges(state, playerId, setupVertexId);
  if (legal.length === 0) return null;

  let bestEdge = legal[0];
  let bestScore = -Infinity;

  for (const eId of legal) {
    const edge = state.edges[eId];
    const otherV = edge.v1 === setupVertexId ? edge.v2 : edge.v1;
    const vert = state.vertices[otherV];
    // Prefer expanding toward center / valid future settlement spots
    const distFromCenter = Math.hypot(vert.x, vert.z);
    let score = -distFromCenter;
    for (const nextVId of vert.adjacentVertexIds) {
      if (nextVId === setupVertexId) continue;
      const canSettleNext = state.vertices[nextVId]?.adjacentVertexIds.every(
        (n) => state.vertices[n]?.building === null
      );
      if (canSettleNext) {
        score += scoreVertex(state, nextVId, playerId) * 0.25;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestEdge = eId;
    }
  }

  return bestEdge;
}

export function chooseAIDiscard(
  state: GameState,
  playerId: number
): Resources {
  const player = state.players[playerId];
  const total = getTotalResources(player.resources);
  const toDiscardCount = Math.floor(total / 2);
  const discard: Resources = { ...EMPTY_RESOURCES };
  const remaining = { ...player.resources };

  // Discard excess resources from most-abundant first while keeping build potential
  for (let i = 0; i < toDiscardCount; i++) {
    let pick: ResourceType = 'wood';
    let maxCount = -1;
    for (const res of RESOURCE_TYPES) {
      if (remaining[res] > maxCount) {
        maxCount = remaining[res];
        pick = res;
      }
    }
    remaining[pick] -= 1;
    discard[pick] += 1;
  }

  return discard;
}

export function chooseAIRobberHex(
  state: GameState,
  playerId: number
): string {
  const legal = getLegalRobberHexes(state);
  if (legal.length === 0) return state.robberHexId;

  // Find leading opponent VP
  const vpByPlayer: Record<number, number> = {};
  for (const p of state.players) {
    vpByPlayer[p.id] = getPlayerVP(state, p.id, false).total;
  }

  let bestHex = legal[0];
  let bestScore = -Infinity;

  for (const hexId of legal) {
    const hex = state.hexes.find((h) => h.id === hexId)!;
    const pips = getPipCount(hex.numberToken);
    let opponentWeight = 0;
    let hurtsSelf = false;

    const seenOpponents = new Set<number>();
    for (const vId of hex.vertexIds) {
      const b = state.vertices[vId]?.building;
      if (!b) continue;
      if (b.playerId === playerId) {
        hurtsSelf = true;
      } else if (!seenOpponents.has(b.playerId)) {
        seenOpponents.add(b.playerId);
        const oppVP = vpByPlayer[b.playerId] ?? 0;
        const cardFactor =
          getTotalResources(state.players[b.playerId].resources) > 0 ? 1.5 : 0.4;
        opponentWeight += (1 + oppVP * 0.6) * cardFactor;
      }
    }

    const score =
      opponentWeight * (pips + 1) - (hurtsSelf ? 100 : 0) + (seenOpponents.size > 0 ? 5 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestHex = hexId;
    }
  }

  return bestHex;
}

export function chooseAIStealVictim(
  state: GameState,
  _playerId: number
): number {
  const candidates = state.stealCandidates;
  if (candidates.length === 0) return -1;

  let bestVictim = candidates[0];
  let bestScore = -Infinity;
  for (const id of candidates) {
    const vp = getPlayerVP(state, id, false).total;
    const cards = getTotalResources(state.players[id].resources);
    const score = vp * 3 + cards * 0.5;
    if (score > bestScore) {
      bestScore = score;
      bestVictim = id;
    }
  }
  return bestVictim;
}

export type AIAction =
  | { type: 'ROLL_DICE' }
  | { type: 'PLAY_KNIGHT' }
  | { type: 'PLAY_MONOPOLY'; resource: ResourceType }
  | { type: 'PLAY_YEAR_OF_PLENTY'; res1: ResourceType; res2: ResourceType }
  | { type: 'PLAY_ROAD_BUILDING' }
  | { type: 'BUILD_CITY'; vertexId: string }
  | { type: 'BUILD_SETTLEMENT'; vertexId: string }
  | { type: 'BUILD_ROAD'; edgeId: string }
  | { type: 'BUY_DEV_CARD' }
  | { type: 'BANK_TRADE'; give: ResourceType; receive: ResourceType }
  | { type: 'END_TURN' };

function findNeededBankTradeForTarget(
  state: GameState,
  playerId: number,
  targetCost: Resources
): { give: ResourceType; receive: ResourceType } | null {
  const player = state.players[playerId];
  const ratios = getPlayerTradeRatios(state, playerId);

  const missing: ResourceType[] = [];
  for (const r of RESOURCE_TYPES) {
    if (player.resources[r] < targetCost[r]) {
      missing.push(r);
    }
  }
  if (missing.length !== 1) return null;
  const receive = missing[0];
  if (targetCost[receive] - player.resources[receive] > 1) return null;
  if (state.bank[receive] < 1) return null;

  for (const give of RESOURCE_TYPES) {
    if (give === receive) continue;
    const surplus = player.resources[give] - targetCost[give];
    if (surplus >= ratios[give]) {
      return { give, receive };
    }
  }
  return null;
}

export function chooseAIMainAction(
  state: GameState,
  playerId: number
): AIAction {
  const player = state.players[playerId];

  // Pre-roll: play knight if robber sits on our valuable hex
  if (state.phase === 'PRE_ROLL') {
    const robberHex = state.hexes.find((h) => h.id === state.robberHexId);
    const robberHurtsUs = robberHex?.vertexIds.some(
      (vId) => state.vertices[vId]?.building?.playerId === playerId
    );
    if (robberHurtsUs && canPlayDevCard(state, playerId, 'knight')) {
      return { type: 'PLAY_KNIGHT' };
    }
    return { type: 'ROLL_DICE' };
  }

  if (state.phase === 'ROAD_BUILDING') {
    const legalRoads = getLegalRoadEdges(state, playerId);
    if (legalRoads.length > 0) {
      return { type: 'BUILD_ROAD', edgeId: chooseBestRoadEdge(state, playerId, legalRoads) };
    }
    return { type: 'END_TURN' };
  }

  if (state.phase !== 'MAIN_TURN') {
    return { type: 'END_TURN' };
  }

  // 1. Upgrade Settlement -> City
  const legalCities = getLegalCityVertices(state, playerId);
  if (legalCities.length > 0 && canAfford(player.resources, BUILD_COSTS.city)) {
    let bestCity = legalCities[0];
    let bestScore = -Infinity;
    for (const vId of legalCities) {
      const s = scoreVertex(state, vId, playerId);
      if (s > bestScore) {
        bestScore = s;
        bestCity = vId;
      }
    }
    return { type: 'BUILD_CITY', vertexId: bestCity };
  }

  // 2. Build Settlement
  const legalSettlements = getLegalSettlementVertices(state, playerId, false);
  if (
    legalSettlements.length > 0 &&
    canAfford(player.resources, BUILD_COSTS.settlement)
  ) {
    let bestV = legalSettlements[0];
    let bestScore = -Infinity;
    for (const vId of legalSettlements) {
      const s = scoreVertex(state, vId, playerId);
      if (s > bestScore) {
        bestScore = s;
        bestV = vId;
      }
    }
    return { type: 'BUILD_SETTLEMENT', vertexId: bestV };
  }

  // 3. Play helpful Dev Cards (Monopoly / Year of Plenty / Road Building / Knight)
  if (canPlayDevCard(state, playerId, 'monopoly')) {
    let bestRes: ResourceType = 'ore';
    let maxOppSum = 0;
    for (const r of RESOURCE_TYPES) {
      const oppSum = state.players
        .filter((p) => p.id !== playerId)
        .reduce((acc, p) => acc + p.resources[r], 0);
      if (oppSum > maxOppSum) {
        maxOppSum = oppSum;
        bestRes = r;
      }
    }
    if (maxOppSum >= 3) {
      return { type: 'PLAY_MONOPOLY', resource: bestRes };
    }
  }

  if (canPlayDevCard(state, playerId, 'year_of_plenty')) {
    // Pick 2 scarce resources available in bank that help build City or Settlement
    const needed: ResourceType[] = [];
    for (const r of ['ore', 'wheat', 'brick', 'wood', 'sheep'] as ResourceType[]) {
      if (state.bank[r] > 0 && player.resources[r] <= 1) {
        needed.push(r);
      }
    }
    const r1 = needed[0] ?? RESOURCE_TYPES.find((r) => state.bank[r] > 0);
    if (r1) {
      const r2 =
        needed[1] ??
        (state.bank[r1] >= 2
          ? r1
          : RESOURCE_TYPES.find((r) => r !== r1 && state.bank[r] > 0) ?? r1);
      if (state.bank[r2] > 0) {
        return { type: 'PLAY_YEAR_OF_PLENTY', res1: r1, res2: r2 };
      }
    }
  }

  if (
    canPlayDevCard(state, playerId, 'road_building') &&
    player.roadsRemaining >= 2 &&
    getLegalRoadEdges(state, playerId).length >= 1
  ) {
    return { type: 'PLAY_ROAD_BUILDING' };
  }

  // 4. Trade with bank/harbors to unlock City or Settlement
  if (legalCities.length > 0) {
    const trade = findNeededBankTradeForTarget(state, playerId, BUILD_COSTS.city);
    if (trade) {
      return { type: 'BANK_TRADE', ...trade };
    }
  }
  if (legalSettlements.length > 0) {
    const trade = findNeededBankTradeForTarget(
      state,
      playerId,
      BUILD_COSTS.settlement
    );
    if (trade) {
      return { type: 'BANK_TRADE', ...trade };
    }
  }

  // 5. Build Road if expanding toward a settlement spot or competing for longest road
  const legalRoads = getLegalRoadEdges(state, playerId);
  if (
    legalRoads.length > 0 &&
    canAfford(player.resources, BUILD_COSTS.road) &&
    (legalSettlements.length === 0 || player.longestRoadLength >= 4 || player.roadsRemaining > 9)
  ) {
    return {
      type: 'BUILD_ROAD',
      edgeId: chooseBestRoadEdge(state, playerId, legalRoads),
    };
  }

  // 6. Buy Dev Card
  if (
    state.devDeck.length > 0 &&
    canAfford(player.resources, BUILD_COSTS.devCard)
  ) {
    return { type: 'BUY_DEV_CARD' };
  }

  // 7. Play Knight if we can steal / claim largest army
  if (canPlayDevCard(state, playerId, 'knight')) {
    return { type: 'PLAY_KNIGHT' };
  }

  // 8. Generic 4:1 / harbor trade if overflowing > 7 cards to stay safe from 7 roll
  if (getTotalResources(player.resources) >= 8) {
    const ratios = getPlayerTradeRatios(state, playerId);
    for (const give of RESOURCE_TYPES) {
      if (player.resources[give] >= ratios[give]) {
        const receive = RESOURCE_TYPES.find(
          (r) => r !== give && state.bank[r] > 0 && player.resources[r] <= 1
        );
        if (receive) {
          return { type: 'BANK_TRADE', give, receive };
        }
      }
    }
  }

  return { type: 'END_TURN' };
}

function chooseBestRoadEdge(
  state: GameState,
  playerId: number,
  legalEdges: string[]
): string {
  let best = legalEdges[0];
  let bestScore = -Infinity;

  for (const eId of legalEdges) {
    const edge = state.edges[eId];
    let score = 0;
    for (const vId of [edge.v1, edge.v2]) {
      const v = state.vertices[vId];
      if (!v) continue;
      if (v.building === null) {
        const distRuleOk = v.adjacentVertexIds.every(
          (adj) => state.vertices[adj]?.building === null
        );
        if (distRuleOk) {
          score += scoreVertex(state, vId, playerId);
        }
      }
      if (v.harborId) score += 1.5;
      if (v.edgeIds.some((adjE) => state.edges[adjE]?.road?.playerId === playerId)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = eId;
    }
  }
  return best;
}

export interface AITradeEvaluation {
  accepted: boolean;
  reason: 'accepted' | 'no_cards' | 'unfair';
}

/**
 * Evaluates a human's TradeOffer for a given AI bot.
 * Considers:
 * - Can the AI afford `offer.requesting`?
 * - Fair 1:1 / 2+:1 trades when proposer < 8 VP
 * - Resource utility (AI wants resources it has 0-1 of, dislikes giving away scarce ones)
 * - Leader reluctance (if proposer is at >= 8 visible VP, AI is stricter)
 */
export function evaluateAITradeOffer(
  state: GameState,
  aiPlayerId: number,
  offer: TradeOffer
): AITradeEvaluation {
  const ai = state.players[aiPlayerId];
  if (!ai || !ai.isAI) return { accepted: false, reason: 'unfair' };
  if (!canAfford(ai.resources, offer.requesting)) {
    return { accepted: false, reason: 'no_cards' };
  }

  const giveTotal = getTotalResources(offer.requesting);
  const receiveTotal = getTotalResources(offer.offering);
  if (giveTotal === 0 || receiveTotal === 0) {
    return { accepted: false, reason: 'unfair' };
  }

  if (RESOURCE_TYPES.every((r) => offer.offering[r] === offer.requesting[r])) {
    return { accepted: false, reason: 'unfair' };
  }

  const proposerVP = getPlayerVP(state, offer.fromPlayerId, false).total;
  const leaderThreshold = proposerVP >= 8 ? 1.35 : 0.95;

  // Score value of what AI receives vs gives
  let valueIn = 0;
  let valueOut = 0;

  for (const res of RESOURCE_TYPES) {
    const inQty = offer.offering[res];
    const outQty = offer.requesting[res];
    if (inQty > 0) {
      const scarcityBonus =
        ai.resources[res] === 0 ? 1.65 : ai.resources[res] === 1 ? 1.25 : 0.95;
      valueIn += inQty * scarcityBonus;
    }
    if (outQty > 0) {
      const remainingAfter = ai.resources[res] - outQty;
      const keepPenalty =
        remainingAfter === 0 ? 1.5 : remainingAfter === 1 ? 1.05 : 0.85;
      valueOut += outQty * keepPenalty;
    }
  }

  if (proposerVP < 8) {
    if (receiveTotal >= 2 && giveTotal === 1) {
      return { accepted: true, reason: 'accepted' };
    }
    if (receiveTotal === 1 && giveTotal === 1) {
      const offeredRes = RESOURCE_TYPES.find((r) => offer.offering[r] > 0)!;
      const requestedRes = RESOURCE_TYPES.find((r) => offer.requesting[r] > 0)!;
      if (ai.resources[requestedRes] >= 2 || ai.resources[offeredRes] === 0) {
        return { accepted: true, reason: 'accepted' };
      }
    }
  }

  const accepted = valueIn >= valueOut * leaderThreshold;
  return { accepted, reason: accepted ? 'accepted' : 'unfair' };
}
