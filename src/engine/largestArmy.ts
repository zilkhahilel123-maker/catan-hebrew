import { GameState } from './types';

/**
 * Re-evaluates Largest Army:
 * - Minimum 3 played Knight cards to claim.
 * - Strict overtake (`>`): a challenger must play strictly more knights than
 *   the current holder to take the card.
 */
export function evaluateLargestArmy(state: GameState): {
  largestArmyPlayerId: number | null;
  largestArmySize: number;
} {
  const currentHolder = state.largestArmyPlayerId;
  const currentSize =
    currentHolder !== null
      ? state.players.find((p) => p.id === currentHolder)?.playedKnights ?? 0
      : 0;

  let bestPlayerId = currentHolder;
  let bestSize = currentHolder !== null && currentSize >= 3 ? currentSize : 2;

  for (const player of state.players) {
    if (player.playedKnights >= 3 && player.playedKnights > bestSize) {
      bestSize = player.playedKnights;
      bestPlayerId = player.id;
    }
  }

  if (bestPlayerId === null || bestSize < 3) {
    return {
      largestArmyPlayerId: null,
      largestArmySize: 0,
    };
  }

  return {
    largestArmyPlayerId: bestPlayerId,
    largestArmySize: bestSize,
  };
}
