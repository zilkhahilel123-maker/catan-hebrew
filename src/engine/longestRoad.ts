import { Edge, GameState, Vertex } from './types';

/**
 * Computes the longest continuous simple path of roads owned by `playerId`.
 * Official Catan rule:
 * - No edge may be traversed more than once.
 * - An opponent's settlement or city on an intermediate vertex breaks continuity
 *   (you cannot pass through an opponent's building, though you may end at one).
 */
export function calculatePlayerLongestRoad(
  vertices: Record<string, Vertex>,
  edges: Record<string, Edge>,
  playerId: number
): number {
  const playerEdges = Object.values(edges).filter(
    (e) => e.road?.playerId === playerId
  );
  if (playerEdges.length === 0) return 0;

  // Build adjacency map: vertexId -> Edge[] owned by playerId
  const adj = new Map<string, Edge[]>();
  for (const edge of playerEdges) {
    if (!adj.has(edge.v1)) adj.set(edge.v1, []);
    if (!adj.has(edge.v2)) adj.set(edge.v2, []);
    adj.get(edge.v1)!.push(edge);
    adj.get(edge.v2)!.push(edge);
  }

  let best = 0;
  const usedEdges = new Set<string>();

  function dfs(vertexId: string, length: number): void {
    if (length > best) best = length;

    const vertex = vertices[vertexId];
    // If this vertex has an opponent's building and we already traveled >= 1 edge, stop here
    if (
      length > 0 &&
      vertex?.building &&
      vertex.building.playerId !== playerId
    ) {
      return;
    }

    const incident = adj.get(vertexId);
    if (!incident) return;

    for (const edge of incident) {
      if (usedEdges.has(edge.id)) continue;
      usedEdges.add(edge.id);
      const nextVertexId = edge.v1 === vertexId ? edge.v2 : edge.v1;
      dfs(nextVertexId, length + 1);
      usedEdges.delete(edge.id);
    }
  }

  for (const startVertexId of adj.keys()) {
    dfs(startVertexId, 0);
  }

  return best;
}

/**
 * Re-evaluates Longest Road for all players.
 * Official Catan rules:
 * - Minimum length to hold Longest Road is 5.
 * - Strict overtake (`>`): ties do not change the holder.
 * - If the current holder's road was split by an opponent's settlement so their
 *   length drops below 5 (or below another player's >= 5 length), Longest Road
 *   transfers to the sole leader (>= 5) or becomes null if nobody has >= 5 or
 *   multiple non-holders tie for the highest >= 5 length.
 */
export function evaluateLongestRoad(state: GameState): {
  longestRoadPlayerId: number | null;
  longestRoadLength: number;
  playerLengths: Record<number, number>;
} {
  const playerLengths: Record<number, number> = {};
  let maxLen = 0;

  for (const p of state.players) {
    const len = calculatePlayerLongestRoad(state.vertices, state.edges, p.id);
    playerLengths[p.id] = len;
    if (len > maxLen) maxLen = len;
  }

  if (maxLen < 5) {
    return {
      longestRoadPlayerId: null,
      longestRoadLength: 0,
      playerLengths,
    };
  }

  const currentHolder = state.longestRoadPlayerId;
  const currentHolderLen =
    currentHolder !== null ? playerLengths[currentHolder] ?? 0 : 0;

  // If current holder still has >= 5 and nobody strictly beats them, they keep it
  if (
    currentHolder !== null &&
    currentHolderLen >= 5 &&
    currentHolderLen >= maxLen
  ) {
    return {
      longestRoadPlayerId: currentHolder,
      longestRoadLength: currentHolderLen,
      playerLengths,
    };
  }

  // Otherwise, check who achieves maxLen (>= 5)
  const leaders = state.players.filter((p) => playerLengths[p.id] === maxLen);
  if (leaders.length === 1) {
    return {
      longestRoadPlayerId: leaders[0].id,
      longestRoadLength: maxLen,
      playerLengths,
    };
  }

  // Multiple players tied at maxLen and previous holder didn't retain -> no holder per official rule
  return {
    longestRoadPlayerId: null,
    longestRoadLength: 0,
    playerLengths,
  };
}
