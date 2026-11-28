export const HEX_SIZE = 1.0;

export type ResourceType = 'wood' | 'brick' | 'sheep' | 'wheat' | 'ore';
export type TerrainType = ResourceType | 'desert';

export const RESOURCE_TYPES: readonly ResourceType[] = [
  'wood',
  'brick',
  'sheep',
  'wheat',
  'ore',
] as const;

export const RESOURCE_LABELS_HE: Record<ResourceType, string> = {
  wood: 'עץ',
  brick: 'לבנים',
  sheep: 'כבשים',
  wheat: 'חיטה',
  ore: 'מחצב',
};

export const TERRAIN_LABELS_HE: Record<TerrainType, string> = {
  wood: 'יער',
  brick: 'גבעות חימר',
  sheep: 'מרעה',
  wheat: 'שדות חיטה',
  ore: 'הרים',
  desert: 'מדבר',
};

export type PlayerColor = 'red' | 'blue' | 'white' | 'orange';

export const PLAYER_HEX_COLORS: Record<PlayerColor, string> = {
  red: '#c92a2a',
  blue: '#1c7ed6',
  white: '#f1f3f5',
  orange: '#e8590c',
};

export const PLAYER_COLOR_LABELS_HE: Record<PlayerColor, string> = {
  red: 'אדום',
  blue: 'כחול',
  white: 'לבן',
  orange: 'כתום',
};

export type DevCardType =
  | 'knight'
  | 'victory_point'
  | 'road_building'
  | 'year_of_plenty'
  | 'monopoly';

export const DEV_CARD_LABELS_HE: Record<DevCardType, string> = {
  knight: 'אביר',
  victory_point: 'נקודת ניצחון',
  road_building: 'סלילת דרכים',
  year_of_plenty: 'שנת שפע',
  monopoly: 'מונופול',
};

export interface DevCard {
  id: string;
  type: DevCardType;
  boughtOnTurn: number;
}

export type Resources = Record<ResourceType, number>;

export const EMPTY_RESOURCES: Resources = {
  wood: 0,
  brick: 0,
  sheep: 0,
  wheat: 0,
  ore: 0,
};

export const BUILD_COSTS = {
  road: { wood: 1, brick: 1, sheep: 0, wheat: 0, ore: 0 } as Resources,
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1, ore: 0 } as Resources,
  city: { wood: 0, brick: 0, sheep: 0, wheat: 2, ore: 3 } as Resources,
  devCard: { wood: 0, brick: 0, sheep: 1, wheat: 1, ore: 1 } as Resources,
} as const;

export const PIECE_LIMITS = {
  roads: 15,
  settlements: 5,
  cities: 4,
} as const;

export interface Hex {
  id: string;
  q: number;
  r: number;
  terrain: TerrainType;
  numberToken: number | null;
  /** World X center in XZ plane (pointy-top hex, HEX_SIZE = 1.0) */
  x: number;
  /** World Z center in XZ plane (pointy-top hex, HEX_SIZE = 1.0) */
  z: number;
  vertexIds: string[];
  edgeIds: string[];
}

export interface SeaHex {
  id: string;
  q: number;
  r: number;
  /** World X center in XZ plane */
  x: number;
  /** World Z center in XZ plane */
  z: number;
}

export interface Building {
  playerId: number;
  type: 'settlement' | 'city';
}

export interface Vertex {
  id: string;
  x: number;
  z: number;
  adjacentHexIds: string[];
  adjacentVertexIds: string[];
  edgeIds: string[];
  building: Building | null;
  harborId: string | null;
}

export interface Road {
  playerId: number;
}

export interface Edge {
  id: string;
  v1: string;
  v2: string;
  /** Midpoint world X */
  x: number;
  /** Midpoint world Z */
  z: number;
  /** Y-axis rotation angle in radians along edge vector in XZ plane */
  angle: number;
  adjacentHexIds: string[];
  road: Road | null;
}

export type HarborType = 'generic' | ResourceType;

export interface Harbor {
  id: string;
  type: HarborType;
  ratio: 2 | 3;
  seaHexId: string;
  /** Exact 2 adjacent coastal vertices granting this harbor's trade ratio */
  vertexIds: [string, string];
  /** World X position for 3D pier/boat inside the sea hex */
  x: number;
  /** World Z position for 3D pier/boat inside the sea hex */
  z: number;
  /** Facing angle in radians (radians around Y, pointing from sea hex toward the 2 coastal vertices) */
  angle: number;
}

export interface Player {
  id: number;
  name: string;
  color: PlayerColor;
  isAI: boolean;
  resources: Resources;
  devCards: DevCard[];
  playedKnights: number;
  settlementsRemaining: number;
  citiesRemaining: number;
  roadsRemaining: number;
  longestRoadLength: number;
}

export type GamePhase =
  | 'MENU'
  | 'SETUP_SETTLEMENT'
  | 'SETUP_ROAD'
  | 'PRE_ROLL'
  | 'DISCARD'
  | 'MOVE_ROBBER'
  | 'STEAL_CARD'
  | 'MAIN_TURN'
  | 'ROAD_BUILDING'
  | 'GAME_OVER';

export type PendingBuildMode = 'none' | 'road' | 'settlement' | 'city';
export type BoardMode = 'balanced' | 'random';
export type AISpeed = 'normal' | 'fast';
export type ActiveModal = 'none' | 'build' | 'trade' | 'dev_cards' | 'rules';

export type NetworkMode = 'offline' | 'host' | 'client';
export type ConnectionStatus = 'idle' | 'connecting' | 'lobby' | 'connected' | 'error';

export interface PlayerSeatConfig {
  name: string;
  isAI: boolean;
}

export interface LobbySeat {
  seatId: number;
  name: string;
  color: PlayerColor;
  isAI: boolean;
  connected: boolean;
  isHost: boolean;
}

export type TradeOfferStatus = 'thinking' | 'accepted' | 'declined';
export type TradeOfferReason = 'no_cards' | 'unfair';

export interface TradeOfferResponse {
  status: TradeOfferStatus;
  reason?: TradeOfferReason;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: number;
  offering: Resources;
  requesting: Resources;
  responses: Record<number, TradeOfferResponse>;
}

export type BuildTarget = { kind: 'road' | 'settlement' | 'city'; id: string };

export interface DiceRollState {
  d1: number;
  d2: number;
  total: number;
  rolling: boolean;
  rollCount: number;
}

export type GameLogType =
  | 'info'
  | 'roll'
  | 'build'
  | 'trade'
  | 'robber'
  | 'dev'
  | 'victory';

export interface GameLogEntry {
  id: string;
  turn: number;
  playerId: number | null;
  message: string;
  timestamp: number;
  type: GameLogType;
}

export interface VPBreakdown {
  settlements: number;
  cities: number;
  longestRoad: number;
  largestArmy: number;
  devCardVPs: number;
  total: number;
}

export interface GameState {
  phase: GamePhase;
  boardMode: BoardMode;
  aiSpeed: AISpeed;
  turnNumber: number;
  players: Player[];
  currentPlayerIndex: number;
  setupOrder: number[];
  setupStepIndex: number;
  lastSetupSettlementVertexId: string | null;
  hexes: Hex[];
  seaHexes: SeaHex[];
  vertices: Record<string, Vertex>;
  edges: Record<string, Edge>;
  harbors: Harbor[];
  robberHexId: string;
  bank: Resources;
  devDeck: DevCardType[];
  longestRoadPlayerId: number | null;
  longestRoadLength: number;
  largestArmyPlayerId: number | null;
  largestArmySize: number;
  dice: DiceRollState | null;
  hasRolledThisTurn: boolean;
  pendingBuildMode: PendingBuildMode;
  selectedBuildTarget: BuildTarget | null;
  hoveredHexId: string | null;
  activeModal: ActiveModal;
  devCardPlayedThisTurn: boolean;
  roadBuildingRoadsLeft: number;
  discardQueue: number[];
  stealCandidates: number[];
  activeTradeOffer: TradeOffer | null;
  lastTradeFeedback: string | null;
  log: GameLogEntry[];
  winnerId: number | null;
  cameraResetToken: number;
  isAIThinking: boolean;
}
