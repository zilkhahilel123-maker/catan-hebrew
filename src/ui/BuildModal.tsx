import React, { useState } from 'react';
import {
  BUILD_COSTS,
  RESOURCE_LABELS_HE,
  RESOURCE_TYPES,
  ResourceType,
} from '../engine/types';
import {
  canAfford,
  getLegalCityVertices,
  getLegalRoadEdges,
  getLegalSettlementVertices,
  useGameStore,
} from '../store/gameStore';
import {
  CitySvg,
  DevCardSvg,
  ResourceIcon,
  RoadSvg,
  SettlementSvg,
} from './components/ResourceIcon';
import {
  ModalBackdrop,
  ParchmentCard,
  WoodButton,
  WoodPanel,
} from './components/WoodPanel';

const CostRow: React.FC<{
  cost: Record<ResourceType, number>;
  owned: Record<ResourceType, number>;
}> = ({ cost, owned }) => {
  const entries = RESOURCE_TYPES.filter((r) => cost[r] > 0);
  return (
    <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 w-full px-1">
      {entries.map((res) => {
        const hasEnough = owned[res] >= cost[res];
        return (
          <div
            key={res}
            className="flex items-center justify-center gap-1 bg-black/5 rounded-md py-0.5 px-1"
            title={`${RESOURCE_LABELS_HE[res]}: יש לך ${owned[res]}`}
          >
            <span
              className={`text-sm font-extrabold ${
                hasEnough ? 'text-[#2c1c0f]' : 'text-[#b42a22]'
              }`}
            >
              {cost[res]}
            </span>
            <ResourceIcon resource={res} size={22} />
          </div>
        );
      })}
    </div>
  );
};

export const BuildModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const phase = useGameStore((s) => s.phase);
  const players = useGameStore((s) => s.players);
  const currentPlayerIndex = useGameStore((s) => s.currentPlayerIndex);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const devDeck = useGameStore((s) => s.devDeck);
  const state = useGameStore((s) => s);

  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const setPendingBuildMode = useGameStore((s) => s.setPendingBuildMode);
  const buyDevCard = useGameStore((s) => s.buyDevCard);

  const [boughtNotice, setBoughtNotice] = useState(false);

  if (activeModal !== 'build') return null;

  const human = players[localPlayerId];
  const isMyMainTurn =
    phase === 'MAIN_TURN' && currentPlayerIndex === localPlayerId;

  const legalRoads = getLegalRoadEdges(state, human.id);
  const legalSettlements = getLegalSettlementVertices(state, human.id, false);
  const legalCities = getLegalCityVertices(state, human.id);

  const getRoadReason = (): string | null => {
    if (!isMyMainTurn) return 'ניתן לבנות רק בתורך לאחר הטלת קוביות';
    if (human.roadsRemaining <= 0) return 'נגמרו הדרכים (מקס׳ 15)';
    if (!canAfford(human.resources, BUILD_COSTS.road)) return 'חסרים משאבים';
    if (legalRoads.length === 0) return 'אין נתיב חוקי פנוי';
    return null;
  };

  const getSettlementReason = (): string | null => {
    if (!isMyMainTurn) return 'ניתן לבנות רק בתורך לאחר הטלת קוביות';
    if (human.settlementsRemaining <= 0) return 'נגמרו היישובים (מקס׳ 5)';
    if (!canAfford(human.resources, BUILD_COSTS.settlement)) return 'חסרים משאבים';
    if (legalSettlements.length === 0) return 'אין צומת חוקי פנוי';
    return null;
  };

  const getCityReason = (): string | null => {
    if (!isMyMainTurn) return 'ניתן לשדרג רק בתורך לאחר הטלת קוביות';
    if (human.citiesRemaining <= 0) return 'נגמרו הערים (מקס׳ 4)';
    if (!canAfford(human.resources, BUILD_COSTS.city)) return 'חסרים משאבים';
    if (legalCities.length === 0) return 'אין יישוב לשדרוג';
    return null;
  };

  const getDevReason = (): string | null => {
    if (!isMyMainTurn) return 'ניתן לרכוש רק בתורך לאחר הטלת קוביות';
    if (devDeck.length === 0) return 'קופת קלפי הפיתוח ריקה';
    if (!canAfford(human.resources, BUILD_COSTS.devCard)) return 'חסרים משאבים';
    return null;
  };

  const roadBlocked = getRoadReason();
  const settlementBlocked = getSettlementReason();
  const cityBlocked = getCityReason();
  const devBlocked = getDevReason();

  const items = [
    {
      key: 'road',
      title: 'דרך',
      icon: <RoadSvg size={64} />,
      cost: BUILD_COSTS.road,
      buttonLabel: 'בנה',
      blockedReason: roadBlocked,
      remainingText: `נותרו ${human.roadsRemaining}`,
      onClick: () => {
        setPendingBuildMode('road');
        setActiveModal('none');
      },
    },
    {
      key: 'settlement',
      title: 'יישוב',
      icon: <SettlementSvg size={64} />,
      cost: BUILD_COSTS.settlement,
      buttonLabel: 'בנה',
      blockedReason: settlementBlocked,
      remainingText: `נותרו ${human.settlementsRemaining}`,
      onClick: () => {
        setPendingBuildMode('settlement');
        setActiveModal('none');
      },
    },
    {
      key: 'city',
      title: 'עיר',
      icon: <CitySvg size={64} />,
      cost: BUILD_COSTS.city,
      buttonLabel: 'בנה',
      blockedReason: cityBlocked,
      remainingText: `נותרו ${human.citiesRemaining}`,
      onClick: () => {
        setPendingBuildMode('city');
        setActiveModal('none');
      },
    },
    {
      key: 'dev',
      title: 'קלף פיתוח',
      icon: <DevCardSvg size={64} />,
      cost: BUILD_COSTS.devCard,
      buttonLabel: 'רכוש',
      blockedReason: devBlocked,
      remainingText: `בקופה: ${devDeck.length}`,
      onClick: () => {
        buyDevCard();
        setBoughtNotice(true);
        setTimeout(() => setBoughtNotice(false), 2200);
      },
    },
  ];

  return (
    <ModalBackdrop
      onClose={() => setActiveModal('none')}
      maxWidthClass="max-w-3xl"
    >
      <WoodPanel className="overflow-hidden flex flex-col">
        {/* Top Plaque Header matching Image 3 */}
        <div className="bg-black/25 border-b-2 border-[#75685a]/80 px-5 py-3 flex items-center justify-between">
          <div className="w-16" />
          <h2 className="text-2xl font-black text-[#fff4dc] drop-shadow">
            בנייה ורכישה
          </h2>
          <button
            type="button"
            onClick={() => setActiveModal('trade')}
            className="text-xs font-bold px-2.5 py-1 rounded-md bg-[#2a1b10] border border-[#8b7355] text-[#f2b84b] hover:brightness-125 cursor-pointer"
          >
            למסחר ⇄
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto">
          {boughtNotice && (
            <div className="mb-3 rounded-lg bg-[#2a7122]/85 border border-[#88dc7c] px-3 py-2 text-center text-sm font-bold text-white">
              קלף פיתוח נרכש בהצלחה! ניתן לצפות בו בכפתור קלפי הפיתוח.
            </div>
          )}

          {/* 4 Parchment Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {items.map((item) => (
              <ParchmentCard
                key={item.key}
                className="p-3 flex flex-col items-center justify-between gap-2.5 text-center"
              >
                <div className="flex flex-col items-center">
                  <h3 className="text-lg sm:text-xl font-black text-[#2e1e0f]">
                    {item.title}
                  </h3>
                  <span className="text-[11px] font-bold text-[#785c3a]">
                    {item.remainingText}
                  </span>
                </div>

                <div className="h-16 flex items-center justify-center">
                  {item.icon}
                </div>

                <div className="w-full flex flex-col items-center gap-1.5">
                  <span className="text-xs font-extrabold text-[#5c4223]">
                    מחיר
                  </span>
                  <CostRow cost={item.cost} owned={human.resources} />
                </div>

                <div className="w-full pt-1 flex flex-col items-center gap-1">
                  <WoodButton
                    variant="green"
                    size="md"
                    className="w-full py-1.5 text-base"
                    disabled={item.blockedReason !== null}
                    onClick={item.onClick}
                  >
                    {item.buttonLabel}
                  </WoodButton>
                  <span className="min-h-[16px] text-[11px] font-bold text-[#9c2a22] leading-tight">
                    {item.blockedReason ?? ''}
                  </span>
                </div>
              </ParchmentCard>
            ))}
          </div>
        </div>

        {/* Bottom Red Close Button */}
        <div className="px-5 py-3.5 border-t border-[#75685a]/60 bg-black/20 flex justify-center">
          <WoodButton
            variant="red"
            size="lg"
            className="min-w-[160px]"
            onClick={() => setActiveModal('none')}
          >
            סגור
          </WoodButton>
        </div>
      </WoodPanel>
    </ModalBackdrop>
  );
};
