import { generateBoard, isValidResource, shuffleArray } from './board';
import { evaluateLargestArmy } from './largestArmy';
import { evaluateLongestRoad } from './longestRoad';
import {
  AISpeed,
  BUILD_COSTS,
  BoardMode,
  DEV_CARD_LABELS_HE,
  DevCardType,
  EMPTY_RESOURCES,
  Edge,
  GameLogEntry,
  GameLogType,
  GameState,
  PIECE_LIMITS,
  Player,
  PlayerColor,
  PlayerSeatConfig,
  RESOURCE_LABELS_HE,
  RESOURCE_TYPES,
  ResourceType,
  Resources,
  VPBreakdown,
  Vertex,
} from './types';

export const SETUP_ORDER = [0, 1, 2, 3, 3, 2, 1, 0];

const DEV_DECK_COUNTS: Record<DevCardType, number> = {
  knight: 14,
  victory_point: 5,
  road_building: 2,
  year_of_plenty: 2,
  monopoly: 2,
};

let logSeq = 0;
function makeLog(
  turn: number,
  playerId: number | null,
  message: string,
  type: GameLogType = 'info'
): GameLogEntry {
  return {
    id: `log_${Date.now()}_${logSeq++}`,
    turn,
    playerId,
    message,
    timestamp: Date.now(),
    type,
  };
}

function cloneResources(r: Resources): Resources {
  return { ...r };
}

function addResources(target: Resources, delta: Partial<Resources>): Resources {
  const next = { ...target };
  for (const res of RESOURCE_TYPES) {
    next[res] += delta[res] ?? 0;
  }
  return next;
}

function subtractResources(target: Resources, delta: Partial<Resources>): Resources {
  const next = { ...target };
  for (const res of RESOURCE_TYPES) {
    next[res] -= delta[res] ?? 0;
  }
  return next;
}

export function getTotalResources(resources: Resources): number {
  return RESOURCE_TYPES.reduce((sum, r) => sum + (resources[r] ?? 0), 0);
}

export function canAfford(
  resources: Resources,
  cost: Partial<Resources>
): boolean {
  return RESOURCE_TYPES.every(
    (res) => (resources[res] ?? 0) >= (cost[res] ?? 0)
  );
}

function createShuffledDevDeck(rng = Math.random): DevCardType[] {
  const deck: DevCardType[] = [];
  (Object.keys(DEV_DECK_COUNTS) as DevCardType[]).forEach((type) => {
    for (let i = 0; i < DEV_DECK_COUNTS[type]; i++) {
      deck.push(type);
    }
  });
  return shuffleArray(deck, rng);
}

const SEAT_COLORS: PlayerColor[] = ['red', 'blue', 'white', 'orange'];
const DEFAULT_AI_NAMES = ['אלון', 'דנה', 'נועם', 'תמר'];

export function createInitialGameState(
  options: {
    playerName?: string;
    playerConfigs?: PlayerSeatConfig[];
    boardMode?: BoardMode;
    aiSpeed?: AISpeed;
    allAI?: boolean;
    rng?: () => number;
  } = {}
): GameState {
  const {
    playerName = 'אלון',
    playerConfigs,
    boardMode = 'balanced',
    aiSpeed = 'normal',
    allAI = false,
    rng = Math.random,
  } = options;

  const trimmedName = playerName.trim() || 'אלון';
  const board = generateBoard(boardMode, rng);
  const devDeck = createShuffledDevDeck(rng);

  const configs: PlayerSeatConfig[] =
    playerConfigs && playerConfigs.length === 4
      ? playerConfigs
      : [
          { name: trimmedName, isAI: allAI },
          { name: 'דנה', isAI: true },
          { name: 'נועם', isAI: true },
          { name: 'תמר', isAI: true },
        ];

  const players: Player[] = configs.map((cfg, idx) => ({
    id: idx,
    name: cfg.name.trim() || DEFAULT_AI_NAMES[idx],
    color: SEAT_COLORS[idx],
    isAI: allAI ? true : cfg.isAI,
    resources: { ...EMPTY_RESOURCES },
    devCards: [],
    playedKnights: 0,
    settlementsRemaining: PIECE_LIMITS.settlements,
    citiesRemaining: PIECE_LIMITS.cities,
    roadsRemaining: PIECE_LIMITS.roads,
    longestRoadLength: 0,
  }));

  return {
    phase: 'SETUP_SETTLEMENT',
    boardMode,
    aiSpeed,
    turnNumber: 1,
    players,
    currentPlayerIndex: SETUP_ORDER[0],
    setupOrder: [...SETUP_ORDER],
    setupStepIndex: 0,
    lastSetupSettlementVertexId: null,
    hexes: board.hexes,
    seaHexes: board.seaHexes,
    vertices: board.vertices,
    edges: board.edges,
    harbors: board.harbors,
    robberHexId: board.robberHexId,
    bank: { wood: 19, brick: 19, sheep: 19, wheat: 19, ore: 19 },
    devDeck,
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
    log: [
      makeLog(
        1,
        null,
        `המשחק התחיל! שלב ההקמה: ${players[0].name} ממקם יישוב ראשון.`,
        'info'
      ),
    ],
    winnerId: null,
    cameraResetToken: 0,
    isAIThinking: false,
  };
}

export function getLegalSettlementVertices(
  state: GameState,
  playerId: number,
  isSetup: boolean
): string[] {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.settlementsRemaining <= 0) return [];

  return Object.values(state.vertices)
    .filter((v) => {
      if (v.building !== null) return false;
      // Distance rule: no adjacent vertex may have a building
      const hasAdjacentBuilding = v.adjacentVertexIds.some(
        (adjId) => state.vertices[adjId]?.building !== null
      );
      if (hasAdjacentBuilding) return false;
      if (isSetup) return true;
      // Normal build: must connect to at least one road owned by playerId
      return v.edgeIds.some(
        (eId) => state.edges[eId]?.road?.playerId === playerId
      );
    })
    .map((v) => v.id);
}

export function getLegalRoadEdges(
  state: GameState,
  playerId: number,
  setupVertexId?: string | null
): string[] {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.roadsRemaining <= 0) return [];

  if (setupVertexId) {
    return Object.values(state.edges)
      .filter(
        (e) =>
          e.road === null &&
          (e.v1 === setupVertexId || e.v2 === setupVertexId)
      )
      .map((e) => e.id);
  }

  return Object.values(state.edges)
    .filter((e) => {
      if (e.road !== null) return false;
      return [e.v1, e.v2].some((vId) => {
        const v = state.vertices[vId];
        if (!v) return false;
        if (v.building) {
          return v.building.playerId === playerId;
        }
        return v.edgeIds.some(
          (adjEdgeId) => state.edges[adjEdgeId]?.road?.playerId === playerId
        );
      });
    })
    .map((e) => e.id);
}

export function getLegalCityVertices(
  state: GameState,
  playerId: number
): string[] {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.citiesRemaining <= 0) return [];

  return Object.values(state.vertices)
    .filter(
      (v) =>
        v.building?.playerId === playerId && v.building.type === 'settlement'
    )
    .map((v) => v.id);
}

export function getLegalRobberHexes(state: GameState): string[] {
  return state.hexes
    .filter((h) => h.id !== state.robberHexId)
    .map((h) => h.id);
}

export function getPlayerTradeRatios(
  state: GameState,
  playerId: number
): Record<ResourceType, number> {
  const ratios: Record<ResourceType, number> = {
    wood: 4,
    brick: 4,
    sheep: 4,
    wheat: 4,
    ore: 4,
  };

  for (const harbor of state.harbors) {
    const ownsHarbor = harbor.vertexIds.some(
      (vId) => state.vertices[vId]?.building?.playerId === playerId
    );
    if (!ownsHarbor) continue;
    if (harbor.type === 'generic') {
      for (const r of RESOURCE_TYPES) {
        ratios[r] = Math.min(ratios[r], 3);
      }
    } else {
      ratios[harbor.type] = Math.min(ratios[harbor.type], 2);
    }
  }

  return ratios;
}

export function getPlayerVP(
  state: GameState,
  playerId: number,
  includeSecretDevCards = false
): VPBreakdown {
  let settlements = 0;
  let cities = 0;

  for (const v of Object.values(state.vertices)) {
    if (v.building?.playerId === playerId) {
      if (v.building.type === 'settlement') settlements += 1;
      else if (v.building.type === 'city') cities += 2;
    }
  }

  const longestRoad = state.longestRoadPlayerId === playerId ? 2 : 0;
  const largestArmy = state.largestArmyPlayerId === playerId ? 2 : 0;

  const player = state.players.find((p) => p.id === playerId);
  const devCardVPs =
    includeSecretDevCards && player
      ? player.devCards.filter((c) => c.type === 'victory_point').length
      : 0;

  return {
    settlements,
    cities,
    longestRoad,
    largestArmy,
    devCardVPs,
    total: settlements + cities + longestRoad + largestArmy + devCardVPs,
  };
}

export function canPlayDevCard(
  state: GameState,
  playerId: number,
  cardType: Exclude<DevCardType, 'victory_point'>
): boolean {
  if (state.currentPlayerIndex !== playerId) return false;
  if (state.devCardPlayedThisTurn) return false;
  if (cardType === 'knight') {
    if (state.phase !== 'PRE_ROLL' && state.phase !== 'MAIN_TURN') return false;
  } else {
    if (state.phase !== 'MAIN_TURN') return false;
  }

  const player = state.players[playerId];
  return player.devCards.some(
    (c) => c.type === cardType && c.boughtOnTurn < state.turnNumber
  );
}

function clonePlayersAndBoard(state: GameState): {
  players: Player[];
  vertices: Record<string, Vertex>;
  edges: Record<string, Edge>;
  bank: Resources;
  log: GameLogEntry[];
} {
  const players = state.players.map((p) => ({
    ...p,
    resources: cloneResources(p.resources),
    devCards: p.devCards.map((c) => ({ ...c })),
  }));
  const vertices: Record<string, Vertex> = {};
  for (const [id, v] of Object.entries(state.vertices)) {
    vertices[id] = {
      ...v,
      building: v.building ? { ...v.building } : null,
    };
  }
  const edges: Record<string, Edge> = {};
  for (const [id, e] of Object.entries(state.edges)) {
    edges[id] = {
      ...e,
      road: e.road ? { ...e.road } : null,
    };
  }
  return {
    players,
    vertices,
    edges,
    bank: cloneResources(state.bank),
    log: [...state.log],
  };
}

function updateLongestRoadOnState(state: GameState): GameState {
  const evalResult = evaluateLongestRoad(state);
  const players = state.players.map((p) => ({
    ...p,
    longestRoadLength: evalResult.playerLengths[p.id] ?? 0,
  }));
  const log = [...state.log];
  if (
    evalResult.longestRoadPlayerId !== null &&
    evalResult.longestRoadPlayerId !== state.longestRoadPlayerId
  ) {
    const holder = players[evalResult.longestRoadPlayerId];
    log.push(
      makeLog(
        state.turnNumber,
        holder.id,
        `${holder.name} זכה ב"דרך הארוכה ביותר" (${evalResult.longestRoadLength} דרכים, +2 נק')!`,
        'build'
      )
    );
  }
  return {
    ...state,
    players,
    longestRoadPlayerId: evalResult.longestRoadPlayerId,
    longestRoadLength: evalResult.longestRoadLength,
    log,
  };
}

function checkVictoryOnState(state: GameState): GameState {
  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer) return state;
  const vp = getPlayerVP(state, activePlayer.id, true);
  if (vp.total >= 10) {
    return {
      ...state,
      phase: 'GAME_OVER',
      winnerId: activePlayer.id,
      pendingBuildMode: 'none',
      selectedBuildTarget: null,
      activeModal: 'none',
      activeTradeOffer: null,
      lastTradeFeedback: null,
      isAIThinking: false,
      log: [
        ...state.log,
        makeLog(
          state.turnNumber,
          activePlayer.id,
          `🎉 ${activePlayer.name} ניצח במשחק עם ${vp.total} נקודות ניצחון!`,
          'victory'
        ),
      ],
    };
  }
  return state;
}

export function applyPlaceSetupSettlement(
  state: GameState,
  vertexId: string
): GameState {
  if (state.phase !== 'SETUP_SETTLEMENT') return state;
  const playerId = state.currentPlayerIndex;
  const legal = getLegalSettlementVertices(state, playerId, true);
  if (!legal.includes(vertexId)) return state;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const player = players[playerId];
  vertices[vertexId].building = { playerId, type: 'settlement' };
  player.settlementsRemaining -= 1;

  // Second setup settlement grants 1 resource per adjacent non-desert hex
  const gainedList: string[] = [];
  if (state.setupStepIndex >= 4) {
    const hexById = new Map(state.hexes.map((h) => [h.id, h]));
    for (const hId of vertices[vertexId].adjacentHexIds) {
      const hex = hexById.get(hId);
      if (hex && isValidResource(hex.terrain) && bank[hex.terrain] > 0) {
        bank[hex.terrain] -= 1;
        player.resources[hex.terrain] += 1;
        gainedList.push(RESOURCE_LABELS_HE[hex.terrain]);
      }
    }
  }

  const gainSuffix =
    gainedList.length > 0 ? ` וקיבל ${gainedList.join(', ')}` : '';
  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${player.name} הקים יישוב${gainSuffix}.`,
      'build'
    )
  );

  return {
    ...state,
    players,
    vertices,
    edges,
    bank,
    log,
    phase: 'SETUP_ROAD',
    lastSetupSettlementVertexId: vertexId,
  };
}

export function applyPlaceSetupRoad(
  state: GameState,
  edgeId: string
): GameState {
  if (state.phase !== 'SETUP_ROAD') return state;
  const playerId = state.currentPlayerIndex;
  const legal = getLegalRoadEdges(
    state,
    playerId,
    state.lastSetupSettlementVertexId
  );
  if (!legal.includes(edgeId)) return state;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const player = players[playerId];
  edges[edgeId].road = { playerId };
  player.roadsRemaining -= 1;

  const nextStep = state.setupStepIndex + 1;
  const setupFinished = nextStep >= state.setupOrder.length;
  const nextPlayerIndex = setupFinished
    ? 0
    : state.setupOrder[nextStep];

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      setupFinished
        ? `${player.name} סלל דרך. שלב ההקמה הסתיים — מתחילים לשחק!`
        : `${player.name} סלל דרך. תור ${players[nextPlayerIndex].name} להקמה.`,
      'build'
    )
  );

  let nextState: GameState = {
    ...state,
    players,
    vertices,
    edges,
    bank,
    log,
    setupStepIndex: nextStep,
    lastSetupSettlementVertexId: null,
    currentPlayerIndex: nextPlayerIndex,
    phase: setupFinished ? 'PRE_ROLL' : 'SETUP_SETTLEMENT',
    hasRolledThisTurn: false,
  };

  nextState = updateLongestRoadOnState(nextState);
  return nextState;
}

export function applyRollDice(
  state: GameState,
  forcedDice?: [number, number],
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'PRE_ROLL') return state;
  const playerId = state.currentPlayerIndex;

  const d1 = forcedDice ? forcedDice[0] : Math.floor(rng() * 6) + 1;
  const d2 = forcedDice ? forcedDice[1] : Math.floor(rng() * 6) + 1;
  const total = d1 + d2;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const roller = players[playerId];
  const prevCount = state.dice?.rollCount ?? 0;

  if (total === 7) {
    // Check who has > 7 cards in turn order
    const discardQueue: number[] = [];
    for (let offset = 0; offset < players.length; offset++) {
      const idx = (playerId + offset) % players.length;
      if (getTotalResources(players[idx].resources) > 7) {
        discardQueue.push(players[idx].id);
      }
    }

    log.push(
      makeLog(
        state.turnNumber,
        playerId,
        `${roller.name} הטיל ${d1}+${d2} = 7! השודד מופעל.`,
        'robber'
      )
    );

    return {
      ...state,
      players,
      vertices,
      edges,
      bank,
      log,
      dice: { d1, d2, total, rolling: false, rollCount: prevCount + 1 },
      hasRolledThisTurn: true,
      discardQueue,
      phase: discardQueue.length > 0 ? 'DISCARD' : 'MOVE_ROBBER',
    };
  }

  // Distribute resources for matching non-robber hexes
  const demandByPlayer: Record<number, Partial<Resources>> = {};
  const totalDemand: Resources = { ...EMPTY_RESOURCES };

  for (const hex of state.hexes) {
    if (
      hex.numberToken !== total ||
      hex.id === state.robberHexId ||
      !isValidResource(hex.terrain)
    ) {
      continue;
    }
    const res = hex.terrain;
    for (const vId of hex.vertexIds) {
      const building = vertices[vId]?.building;
      if (!building) continue;
      const qty = building.type === 'city' ? 2 : 1;
      if (!demandByPlayer[building.playerId]) {
        demandByPlayer[building.playerId] = {};
      }
      demandByPlayer[building.playerId][res] =
        (demandByPlayer[building.playerId][res] ?? 0) + qty;
      totalDemand[res] += qty;
    }
  }

  const gainedSummary: string[] = [];

  for (const res of RESOURCE_TYPES) {
    const needed = totalDemand[res];
    if (needed === 0) continue;

    const recipients = players.filter(
      (p) => (demandByPlayer[p.id]?.[res] ?? 0) > 0
    );

    if (bank[res] >= needed) {
      for (const p of recipients) {
        const amt = demandByPlayer[p.id][res]!;
        bank[res] -= amt;
        p.resources[res] += amt;
        gainedSummary.push(`${p.name} +${amt} ${RESOURCE_LABELS_HE[res]}`);
      }
    } else if (recipients.length === 1 && bank[res] > 0) {
      // Official rule: if only 1 player is owed and bank has some, give remaining
      const p = recipients[0];
      const give = bank[res];
      bank[res] = 0;
      p.resources[res] += give;
      gainedSummary.push(`${p.name} +${give} ${RESOURCE_LABELS_HE[res]}`);
    }
    // Otherwise bank lacks enough for multiple recipients -> nobody gets that resource
  }

  const yieldMsg =
    gainedSummary.length > 0
      ? ` (${gainedSummary.join(', ')})`
      : ' (אין תנובה)';

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${roller.name} הטיל ${d1}+${d2} = ${total}${yieldMsg}.`,
      'roll'
    )
  );

  return {
    ...state,
    players,
    vertices,
    edges,
    bank,
    log,
    dice: { d1, d2, total, rolling: false, rollCount: prevCount + 1 },
    hasRolledThisTurn: true,
    phase: 'MAIN_TURN',
  };
}

export function applyDiscard(
  state: GameState,
  playerId: number,
  toDiscard: Resources
): GameState {
  if (state.phase !== 'DISCARD') return state;
  if (state.discardQueue[0] !== playerId) return state;

  const player = state.players[playerId];
  const totalOwned = getTotalResources(player.resources);
  const required = Math.floor(totalOwned / 2);
  const discardTotal = getTotalResources(toDiscard);

  if (discardTotal !== required) return state;
  if (!canAfford(player.resources, toDiscard)) return state;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  players[playerId].resources = subtractResources(
    players[playerId].resources,
    toDiscard
  );
  const updatedBank = addResources(bank, toDiscard);
  const remainingQueue = state.discardQueue.slice(1);

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${players[playerId].name} השליך ${required} קלפי משאב.`,
      'robber'
    )
  );

  return {
    ...state,
    players,
    vertices,
    edges,
    bank: updatedBank,
    log,
    discardQueue: remainingQueue,
    phase: remainingQueue.length > 0 ? 'DISCARD' : 'MOVE_ROBBER',
  };
}

export function applyMoveRobber(state: GameState, hexId: string): GameState {
  if (state.phase !== 'MOVE_ROBBER') return state;
  if (hexId === state.robberHexId) return state;
  const targetHex = state.hexes.find((h) => h.id === hexId);
  if (!targetHex) return state;

  const activeId = state.currentPlayerIndex;
  const candidateSet = new Set<number>();
  for (const vId of targetHex.vertexIds) {
    const b = state.vertices[vId]?.building;
    if (b && b.playerId !== activeId) {
      if (getTotalResources(state.players[b.playerId].resources) > 0) {
        candidateSet.add(b.playerId);
      }
    }
  }

  const stealCandidates = Array.from(candidateSet);
  const activeName = state.players[activeId].name;
  const log = [
    ...state.log,
    makeLog(
      state.turnNumber,
      activeId,
      `${activeName} הזיז את השודד.`,
      'robber'
    ),
  ];

  const nextPhase =
    stealCandidates.length > 0
      ? 'STEAL_CARD'
      : state.hasRolledThisTurn
        ? 'MAIN_TURN'
        : 'PRE_ROLL';

  return {
    ...state,
    robberHexId: hexId,
    stealCandidates,
    phase: nextPhase,
    log,
  };
}

export function applyStealCard(
  state: GameState,
  victimId: number,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'STEAL_CARD') return state;
  if (!state.stealCandidates.includes(victimId)) return state;

  const activeId = state.currentPlayerIndex;
  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const victim = players[victimId];
  const thief = players[activeId];

  const pool: ResourceType[] = [];
  for (const res of RESOURCE_TYPES) {
    for (let i = 0; i < victim.resources[res]; i++) {
      pool.push(res);
    }
  }

  if (pool.length > 0) {
    const stolen = pool[Math.floor(rng() * pool.length)];
    victim.resources[stolen] -= 1;
    thief.resources[stolen] += 1;
    log.push(
      makeLog(
        state.turnNumber,
        activeId,
        `${thief.name} גנב קלף משאב מ${victim.name}.`,
        'robber'
      )
    );
  }

  return {
    ...state,
    players,
    vertices,
    edges,
    bank,
    log,
    stealCandidates: [],
    phase: state.hasRolledThisTurn ? 'MAIN_TURN' : 'PRE_ROLL',
  };
}

export function applyBuildRoad(
  state: GameState,
  edgeId: string,
  free = false
): GameState {
  const isRoadBuildingPhase = state.phase === 'ROAD_BUILDING';
  if (state.phase !== 'MAIN_TURN' && !isRoadBuildingPhase) return state;

  const playerId = state.currentPlayerIndex;
  const legal = getLegalRoadEdges(state, playerId);
  if (!legal.includes(edgeId)) return state;

  const player = state.players[playerId];
  if (!free && !isRoadBuildingPhase && !canAfford(player.resources, BUILD_COSTS.road)) {
    return state;
  }

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const nextPlayer = players[playerId];
  let nextBank = bank;

  if (!free && !isRoadBuildingPhase) {
    nextPlayer.resources = subtractResources(
      nextPlayer.resources,
      BUILD_COSTS.road
    );
    nextBank = addResources(bank, BUILD_COSTS.road);
  }

  edges[edgeId].road = { playerId };
  nextPlayer.roadsRemaining -= 1;

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${nextPlayer.name} סלל דרך חדשה.`,
      'build'
    )
  );

  let nextRoadBuildingLeft = state.roadBuildingRoadsLeft;
  let nextPhase = state.phase;

  let nextState: GameState = {
    ...state,
    players,
    vertices,
    edges,
    bank: nextBank,
    log,
    pendingBuildMode: 'none',
    selectedBuildTarget: null,
  };

  if (isRoadBuildingPhase) {
    nextRoadBuildingLeft = Math.max(0, state.roadBuildingRoadsLeft - 1);
    const moreLegal = getLegalRoadEdges(nextState, playerId).length > 0;
    if (nextRoadBuildingLeft === 0 || !moreLegal) {
      nextPhase = 'MAIN_TURN';
      nextRoadBuildingLeft = 0;
    }
    nextState = {
      ...nextState,
      roadBuildingRoadsLeft: nextRoadBuildingLeft,
      phase: nextPhase,
    };
  }

  nextState = updateLongestRoadOnState(nextState);
  nextState = checkVictoryOnState(nextState);
  return nextState;
}

export function applyBuildSettlement(
  state: GameState,
  vertexId: string
): GameState {
  if (state.phase !== 'MAIN_TURN') return state;
  const playerId = state.currentPlayerIndex;
  const legal = getLegalSettlementVertices(state, playerId, false);
  if (!legal.includes(vertexId)) return state;

  const player = state.players[playerId];
  if (!canAfford(player.resources, BUILD_COSTS.settlement)) return state;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const nextPlayer = players[playerId];
  nextPlayer.resources = subtractResources(
    nextPlayer.resources,
    BUILD_COSTS.settlement
  );
  const nextBank = addResources(bank, BUILD_COSTS.settlement);

  vertices[vertexId].building = { playerId, type: 'settlement' };
  nextPlayer.settlementsRemaining -= 1;

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${nextPlayer.name} בנה יישוב חדש!`,
      'build'
    )
  );

  let nextState: GameState = {
    ...state,
    players,
    vertices,
    edges,
    bank: nextBank,
    log,
    pendingBuildMode: 'none',
    selectedBuildTarget: null,
  };

  // Building a settlement on a vertex can split an opponent's longest road
  nextState = updateLongestRoadOnState(nextState);
  nextState = checkVictoryOnState(nextState);
  return nextState;
}

export function applyBuildCity(state: GameState, vertexId: string): GameState {
  if (state.phase !== 'MAIN_TURN') return state;
  const playerId = state.currentPlayerIndex;
  const legal = getLegalCityVertices(state, playerId);
  if (!legal.includes(vertexId)) return state;

  const player = state.players[playerId];
  if (!canAfford(player.resources, BUILD_COSTS.city)) return state;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const nextPlayer = players[playerId];
  nextPlayer.resources = subtractResources(
    nextPlayer.resources,
    BUILD_COSTS.city
  );
  const nextBank = addResources(bank, BUILD_COSTS.city);

  vertices[vertexId].building = { playerId, type: 'city' };
  nextPlayer.citiesRemaining -= 1;
  nextPlayer.settlementsRemaining += 1; // Return replaced settlement to supply

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${nextPlayer.name} שדרג יישוב לעיר!`,
      'build'
    )
  );

  let nextState: GameState = {
    ...state,
    players,
    vertices,
    edges,
    bank: nextBank,
    log,
    pendingBuildMode: 'none',
    selectedBuildTarget: null,
  };

  nextState = checkVictoryOnState(nextState);
  return nextState;
}

let devCardUid = 0;
export function applyBuyDevCard(state: GameState): GameState {
  if (state.phase !== 'MAIN_TURN') return state;
  if (state.devDeck.length === 0) return state;

  const playerId = state.currentPlayerIndex;
  const player = state.players[playerId];
  if (!canAfford(player.resources, BUILD_COSTS.devCard)) return state;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const nextPlayer = players[playerId];
  nextPlayer.resources = subtractResources(
    nextPlayer.resources,
    BUILD_COSTS.devCard
  );
  const nextBank = addResources(bank, BUILD_COSTS.devCard);

  const [drawnType, ...restDeck] = state.devDeck;
  nextPlayer.devCards.push({
    id: `dev_${state.turnNumber}_${devCardUid++}`,
    type: drawnType,
    boughtOnTurn: state.turnNumber,
  });

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${nextPlayer.name} רכש קלף פיתוח.`,
      'dev'
    )
  );

  let nextState: GameState = {
    ...state,
    players,
    vertices,
    edges,
    bank: nextBank,
    devDeck: restDeck,
    log,
  };

  nextState = checkVictoryOnState(nextState);
  return nextState;
}

function consumeDevCard(
  player: Player,
  type: DevCardType,
  turnNumber: number
): boolean {
  const idx = player.devCards.findIndex(
    (c) => c.type === type && c.boughtOnTurn < turnNumber
  );
  if (idx === -1) return false;
  player.devCards.splice(idx, 1);
  return true;
}

export function applyPlayKnight(state: GameState): GameState {
  const playerId = state.currentPlayerIndex;
  if (!canPlayDevCard(state, playerId, 'knight')) return state;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const player = players[playerId];
  if (!consumeDevCard(player, 'knight', state.turnNumber)) return state;

  player.playedKnights += 1;
  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${player.name} הפעיל קלף ${DEV_CARD_LABELS_HE.knight} (סה"כ ${player.playedKnights}).`,
      'dev'
    )
  );

  let nextState: GameState = {
    ...state,
    players,
    vertices,
    edges,
    bank,
    log,
    devCardPlayedThisTurn: true,
    activeModal: 'none',
    pendingBuildMode: 'none',
    selectedBuildTarget: null,
  };

  const army = evaluateLargestArmy(nextState);
  if (
    army.largestArmyPlayerId !== null &&
    army.largestArmyPlayerId !== nextState.largestArmyPlayerId
  ) {
    const holder = nextState.players[army.largestArmyPlayerId];
    nextState = {
      ...nextState,
      largestArmyPlayerId: army.largestArmyPlayerId,
      largestArmySize: army.largestArmySize,
      log: [
        ...nextState.log,
        makeLog(
          state.turnNumber,
          holder.id,
          `${holder.name} זכה ב"צבא הגדול ביותר" (${army.largestArmySize} אבירים, +2 נק')!`,
          'dev'
        ),
      ],
    };
  } else {
    nextState = {
      ...nextState,
      largestArmyPlayerId: army.largestArmyPlayerId,
      largestArmySize: army.largestArmySize,
    };
  }

  nextState = checkVictoryOnState(nextState);
  if (nextState.phase !== 'GAME_OVER') {
    nextState = { ...nextState, phase: 'MOVE_ROBBER' };
  }
  return nextState;
}

export function applyPlayRoadBuilding(state: GameState): GameState {
  const playerId = state.currentPlayerIndex;
  if (!canPlayDevCard(state, playerId, 'road_building')) return state;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const player = players[playerId];
  if (!consumeDevCard(player, 'road_building', state.turnNumber)) return state;

  const legalCount = getLegalRoadEdges(state, playerId).length;
  const maxPlaceable = Math.min(2, player.roadsRemaining);

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${player.name} הפעיל קלף ${DEV_CARD_LABELS_HE.road_building}!`,
      'dev'
    )
  );

  if (legalCount === 0 || maxPlaceable === 0) {
    return {
      ...state,
      players,
      vertices,
      edges,
      bank,
      log,
      devCardPlayedThisTurn: true,
      activeModal: 'none',
      phase: 'MAIN_TURN',
    };
  }

  return {
    ...state,
    players,
    vertices,
    edges,
    bank,
    log,
    devCardPlayedThisTurn: true,
    activeModal: 'none',
    pendingBuildMode: 'none',
    selectedBuildTarget: null,
    roadBuildingRoadsLeft: maxPlaceable,
    phase: 'ROAD_BUILDING',
  };
}

export function applyPlayYearOfPlenty(
  state: GameState,
  res1: ResourceType,
  res2: ResourceType
): GameState {
  const playerId = state.currentPlayerIndex;
  if (!canPlayDevCard(state, playerId, 'year_of_plenty')) return state;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const player = players[playerId];
  if (!consumeDevCard(player, 'year_of_plenty', state.turnNumber)) return state;

  const gained: string[] = [];
  for (const r of [res1, res2]) {
    if (bank[r] > 0) {
      bank[r] -= 1;
      player.resources[r] += 1;
      gained.push(RESOURCE_LABELS_HE[r]);
    }
  }

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${player.name} הפעיל ${DEV_CARD_LABELS_HE.year_of_plenty} וקיבל ${gained.join(' ו-') || 'ללא משאבים'}.`,
      'dev'
    )
  );

  return {
    ...state,
    players,
    vertices,
    edges,
    bank,
    log,
    devCardPlayedThisTurn: true,
    activeModal: 'none',
  };
}

export function applyPlayMonopoly(
  state: GameState,
  resource: ResourceType
): GameState {
  const playerId = state.currentPlayerIndex;
  if (!canPlayDevCard(state, playerId, 'monopoly')) return state;

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  const player = players[playerId];
  if (!consumeDevCard(player, 'monopoly', state.turnNumber)) return state;

  let totalStolen = 0;
  for (const other of players) {
    if (other.id === playerId) continue;
    const qty = other.resources[resource];
    if (qty > 0) {
      other.resources[resource] = 0;
      player.resources[resource] += qty;
      totalStolen += qty;
    }
  }

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${player.name} הפעיל ${DEV_CARD_LABELS_HE.monopoly} על ${RESOURCE_LABELS_HE[resource]} ואסף ${totalStolen} קלפים!`,
      'dev'
    )
  );

  return {
    ...state,
    players,
    vertices,
    edges,
    bank,
    log,
    devCardPlayedThisTurn: true,
    activeModal: 'none',
  };
}

export function applyTradeWithBank(
  state: GameState,
  give: ResourceType,
  receive: ResourceType
): GameState {
  if (state.phase !== 'MAIN_TURN') return state;
  if (give === receive) return state;

  const playerId = state.currentPlayerIndex;
  const ratios = getPlayerTradeRatios(state, playerId);
  const ratio = ratios[give];

  const player = state.players[playerId];
  if (player.resources[give] < ratio || state.bank[receive] < 1) {
    return state;
  }

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  players[playerId].resources[give] -= ratio;
  bank[give] += ratio;
  bank[receive] -= 1;
  players[playerId].resources[receive] += 1;

  log.push(
    makeLog(
      state.turnNumber,
      playerId,
      `${players[playerId].name} סחר מול הבנק (${ratio}:${1}): נתן ${ratio} ${RESOURCE_LABELS_HE[give]} תמורת ${RESOURCE_LABELS_HE[receive]}.`,
      'trade'
    )
  );

  return {
    ...state,
    players,
    vertices,
    edges,
    bank,
    log,
  };
}

export function applyPlayerTrade(
  state: GameState,
  partnerId: number,
  offering: Resources,
  requesting: Resources
): GameState {
  if (state.phase !== 'MAIN_TURN') return state;
  const proposerId = state.currentPlayerIndex;
  if (proposerId === partnerId) return state;
  if (
    getTotalResources(offering) === 0 ||
    getTotalResources(requesting) === 0
  ) {
    return state;
  }

  const proposer = state.players[proposerId];
  const partner = state.players[partnerId];
  if (!proposer || !partner) return state;
  if (
    !canAfford(proposer.resources, offering) ||
    !canAfford(partner.resources, requesting)
  ) {
    return state;
  }

  const { players, vertices, edges, bank, log } = clonePlayersAndBoard(state);
  players[proposerId].resources = addResources(
    subtractResources(players[proposerId].resources, offering),
    requesting
  );
  players[partnerId].resources = addResources(
    subtractResources(players[partnerId].resources, requesting),
    offering
  );

  log.push(
    makeLog(
      state.turnNumber,
      proposerId,
      `${proposer.name} ביצע סחר מוצלח עם ${partner.name}!`,
      'trade'
    )
  );

  return {
    ...state,
    players,
    vertices,
    edges,
    bank,
    log,
    activeTradeOffer: null,
    activeModal: state.activeModal,
  };
}

export function applyRespondToTradeOffer(
  state: GameState,
  responderId: number,
  accept: boolean
): GameState {
  const offer = state.activeTradeOffer;
  if (!offer || state.phase !== 'MAIN_TURN') return state;
  if (offer.fromPlayerId === responderId) return state;

  const responder = state.players[responderId];
  if (!responder) return state;

  const canPay = canAfford(responder.resources, offer.requesting);
  const nextResponse =
    accept && canPay
      ? ({ status: 'accepted' } as const)
      : ({
          status: 'declined',
          reason: accept ? 'no_cards' : 'unfair',
        } as const);

  return {
    ...state,
    activeTradeOffer: {
      ...offer,
      responses: {
        ...offer.responses,
        [responderId]: nextResponse,
      },
    },
  };
}

export function applyEndTurn(state: GameState): GameState {
  if (state.phase !== 'MAIN_TURN') return state;

  const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  const nextTurnNumber = state.turnNumber + 1;
  const nextPlayer = state.players[nextPlayerIndex];

  return {
    ...state,
    currentPlayerIndex: nextPlayerIndex,
    turnNumber: nextTurnNumber,
    phase: 'PRE_ROLL',
    hasRolledThisTurn: false,
    devCardPlayedThisTurn: false,
    pendingBuildMode: 'none',
    selectedBuildTarget: null,
    activeModal: 'none',
    activeTradeOffer: null,
    lastTradeFeedback: null,
    roadBuildingRoadsLeft: 0,
    log: [
      ...state.log,
      makeLog(
        nextTurnNumber,
        nextPlayerIndex,
        `תור ${nextPlayer.name}.`,
        'info'
      ),
    ],
  };
}
