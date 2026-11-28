import React, { useEffect } from 'react';
import {
  BUILD_COSTS,
  Hex,
  RESOURCE_LABELS_HE,
  RESOURCE_TYPES,
  TERRAIN_LABELS_HE,
} from '../engine/types';
import { canAfford, useGameStore } from '../store/gameStore';
import {
  CitySvg,
  ResourceIcon,
  RoadSvg,
  SettlementSvg,
} from './components/ResourceIcon';
import { WoodButton, WoodPanel } from './components/WoodPanel';
import { getTokenDotsCount, isHighProbToken } from './hebrew';

export const BuildConfirmPopover: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const currentPlayerIndex = useGameStore((s) => s.currentPlayerIndex);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const selectedBuildTarget = useGameStore((s) => s.selectedBuildTarget);
  const players = useGameStore((s) => s.players);
  const vertices = useGameStore((s) => s.vertices);
  const hexes = useGameStore((s) => s.hexes);
  const robberHexId = useGameStore((s) => s.robberHexId);

  const setSelectedBuildTarget = useGameStore((s) => s.setSelectedBuildTarget);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const buildRoad = useGameStore((s) => s.buildRoad);
  const buildSettlement = useGameStore((s) => s.buildSettlement);
  const buildCity = useGameStore((s) => s.buildCity);

  const visible =
    phase === 'MAIN_TURN' &&
    currentPlayerIndex === localPlayerId &&
    !players[localPlayerId]?.isAI &&
    selectedBuildTarget !== null;

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedBuildTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, setSelectedBuildTarget]);

  if (!visible || !selectedBuildTarget) return null;

  const human = players[localPlayerId];
  if (!human) return null;

  const kind = selectedBuildTarget.kind;
  const cost =
    kind === 'road'
      ? BUILD_COSTS.road
      : kind === 'settlement'
        ? BUILD_COSTS.settlement
        : BUILD_COSTS.city;

  const title =
    kind === 'road'
      ? 'לסלול דרך כאן?'
      : kind === 'settlement'
        ? 'לבנות יישוב כאן?'
        : 'לשדרג לעיר כאן?';

  const affordable = canAfford(human.resources, cost);
  const piecesRemaining =
    kind === 'road'
      ? human.roadsRemaining
      : kind === 'settlement'
        ? human.settlementsRemaining
        : human.citiesRemaining;
  const canBuildNow = affordable && piecesRemaining > 0;

  const vertex = kind !== 'road' ? vertices[selectedBuildTarget.id] : undefined;
  const adjacentHexes: Hex[] = vertex
    ? vertex.adjacentHexIds
        .map((hid) => hexes.find((h) => h.id === hid))
        .filter((h): h is Hex => Boolean(h))
    : [];

  const costEntries = RESOURCE_TYPES.filter((r) => cost[r] > 0);

  const handleConfirmBuild = () => {
    if (!canBuildNow) return;
    if (kind === 'road') buildRoad(selectedBuildTarget.id);
    else if (kind === 'settlement') buildSettlement(selectedBuildTarget.id);
    else buildCity(selectedBuildTarget.id);
    setSelectedBuildTarget(null);
  };

  const handleGoToTrade = () => {
    setSelectedBuildTarget(null);
    setActiveModal('trade');
  };

  return (
    <div
      dir="rtl"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[92vw] max-w-sm pointer-events-auto"
    >
      <WoodPanel className="p-3.5 sm:p-4 shadow-2xl border-2 border-[#f2b84b]/80 flex flex-col gap-3">
        {/* Header with piece SVG */}
        <div className="flex items-center justify-between gap-3 border-b border-[#75685a]/60 pb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-lg bg-black/30 border border-[#75685a]/70 flex items-center justify-center shrink-0">
              {kind === 'road' && <RoadSvg size={34} />}
              {kind === 'settlement' && <SettlementSvg size={34} />}
              {kind === 'city' && <CitySvg size={34} />}
            </div>
            <div className="flex flex-col">
              <h3 className="text-base sm:text-lg font-black text-[#fff4dc] leading-tight">
                {title}
              </h3>
              <span className="text-[11px] font-bold text-[#e8d5b5]">
                נותרו ברשותך: {piecesRemaining}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedBuildTarget(null)}
            aria-label="סגור אישור בנייה"
            className="text-xs font-bold px-2 py-1 rounded bg-[#2a1b10] border border-[#75685a] text-white/75 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Adjacent hex yields for settlements & cities */}
        {kind !== 'road' && adjacentHexes.length > 0 && (
          <div className="rounded-lg bg-black/25 border border-[#75685a]/50 p-2 flex flex-col gap-1.5">
            <span className="text-[11px] font-extrabold text-[#f2b84b]">
              משבצות ותפוקה סמוכה:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {adjacentHexes.map((hex) => {
                const isRobbed = hex.id === robberHexId;
                const highProb = isHighProbToken(hex.numberToken);
                const dots = hex.numberToken
                  ? getTokenDotsCount(hex.numberToken)
                  : 0;
                return (
                  <div
                    key={hex.id}
                    className="flex items-center gap-1.5 rounded-md bg-[#24160c]/90 border border-[#75685a]/60 px-2 py-1 text-xs"
                  >
                    {hex.terrain !== 'desert' ? (
                      <ResourceIcon resource={hex.terrain} size={16} />
                    ) : (
                      <span className="text-[11px]">🏜️</span>
                    )}
                    <span className="font-bold text-[#fff4dc]">
                      {TERRAIN_LABELS_HE[hex.terrain]}
                    </span>
                    {hex.numberToken !== null && (
                      <span
                        className={`font-black px-1.5 py-0.2 rounded bg-black/40 ${
                          highProb ? 'text-[#ff7b73]' : 'text-[#ffd866]'
                        }`}
                      >
                        {hex.numberToken}
                        {dots > 0 && (
                          <span className="text-[9px] mr-1 tracking-tighter">
                            {'•'.repeat(dots)}
                          </span>
                        )}
                      </span>
                    )}
                    {isRobbed && (
                      <span className="text-[10px] font-bold text-[#ff8787]">
                        (שודד)
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Resource Cost Breakdown */}
        <div className="rounded-lg bg-black/25 border border-[#75685a]/50 p-2 flex flex-col gap-1.5">
          <span className="text-[11px] font-extrabold text-[#e8d5b5]">
            עלות בנייה:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {costEntries.map((res) => {
              const req = cost[res];
              const owned = human.resources[res];
              const enough = owned >= req;
              return (
                <div
                  key={res}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1 border text-xs font-extrabold ${
                    enough
                      ? 'bg-[#2a7122]/30 border-[#88dc7c]/60 text-[#b4f5a8]'
                      : 'bg-[#8f1d16]/35 border-[#ff8787]/60 text-[#ffa8a8]'
                  }`}
                >
                  <ResourceIcon resource={res} size={18} />
                  <span>{RESOURCE_LABELS_HE[res]}:</span>
                  <span>
                    {owned}/{req}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        {!affordable && (
          <div className="text-center text-xs font-extrabold text-[#ff8787]">
            חסרים משאבים לבנייה זו
          </div>
        )}
        {affordable && piecesRemaining <= 0 && (
          <div className="text-center text-xs font-extrabold text-[#ff8787]">
            לא נותרו כלים מסוג זה
          </div>
        )}

        <div className="flex items-center justify-center gap-2.5 pt-0.5">
          {canBuildNow ? (
            <WoodButton
              variant="green"
              size="md"
              className="flex-1 py-2 text-base"
              onClick={handleConfirmBuild}
            >
              בנה!
            </WoodButton>
          ) : (
            <WoodButton
              variant="amber"
              size="md"
              className="flex-1 py-2 text-base"
              onClick={handleGoToTrade}
            >
              למסחר ⇄
            </WoodButton>
          )}
          <WoodButton
            variant="red"
            size="md"
            className="px-4 py-2 text-base"
            onClick={() => setSelectedBuildTarget(null)}
          >
            ביטול
          </WoodButton>
        </div>
      </WoodPanel>
    </div>
  );
};
