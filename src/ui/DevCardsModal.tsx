import React, { useState } from 'react';
import {
  BUILD_COSTS,
  DEV_CARD_LABELS_HE,
  DevCardType,
  RESOURCE_LABELS_HE,
  RESOURCE_TYPES,
  ResourceType,
} from '../engine/types';
import { canAfford, canPlayDevCard, useGameStore } from '../store/gameStore';
import {
  DevCardSvg,
  KnightSvg,
  ResourceIcon,
  TrophySvg,
} from './components/ResourceIcon';
import {
  ModalBackdrop,
  ParchmentCard,
  WoodButton,
  WoodPanel,
} from './components/WoodPanel';

const DEV_CARD_DESCRIPTIONS: Record<DevCardType, string> = {
  knight: 'הזז את השודד למשבצת אחרת וגנוב קלף מיריב סמוך. 3 אבירים מעניקים "צבא גדול".',
  victory_point: 'מעניק 1 נקודת ניצחון סודית באופן מיידי. נשאר מוסתר עד לניצחון!',
  road_building: 'סלול 2 דרכים בחינם על הלוח מיד.',
  year_of_plenty: 'קח כל 2 משאבים שתרצה מקופת הבנק.',
  monopoly: 'בחר סוג משאב וקח את כל הקלפים מסוג זה מכל היריבים.',
};

export const DevCardsModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const phase = useGameStore((s) => s.phase);
  const players = useGameStore((s) => s.players);
  const currentPlayerIndex = useGameStore((s) => s.currentPlayerIndex);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const turnNumber = useGameStore((s) => s.turnNumber);
  const devCardPlayedThisTurn = useGameStore((s) => s.devCardPlayedThisTurn);
  const devDeck = useGameStore((s) => s.devDeck);
  const bank = useGameStore((s) => s.bank);
  const state = useGameStore((s) => s);

  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const buyDevCard = useGameStore((s) => s.buyDevCard);
  const playKnight = useGameStore((s) => s.playKnight);
  const playRoadBuilding = useGameStore((s) => s.playRoadBuilding);
  const playYearOfPlenty = useGameStore((s) => s.playYearOfPlenty);
  const playMonopoly = useGameStore((s) => s.playMonopoly);

  const [yopRes1, setYopRes1] = useState<ResourceType>('wood');
  const [yopRes2, setYopRes2] = useState<ResourceType>('brick');
  const [monoRes, setMonoRes] = useState<ResourceType>('wheat');
  const [boughtNotice, setBoughtNotice] = useState(false);

  if (activeModal !== 'dev_cards') return null;

  const human = players[localPlayerId];
  const isMyMainTurn =
    phase === 'MAIN_TURN' && currentPlayerIndex === localPlayerId;
  const canAffordDev = canAfford(human.resources, BUILD_COSTS.devCard);
  const buyBlockedReason = !isMyMainTurn
    ? 'ניתן לרכוש רק בתורך לאחר הטלת הקוביות'
    : devDeck.length === 0
      ? 'קופת קלפי הפיתוח ריקה'
      : !canAffordDev
        ? 'חסרים משאבים לרכישה'
        : null;
  const devCostEntries = RESOURCE_TYPES.filter((r) => BUILD_COSTS.devCard[r] > 0);

  const getBlockedReason = (type: DevCardType, boughtOnTurn: number): string | null => {
    if (type === 'victory_point') return null;
    if (state.currentPlayerIndex !== localPlayerId) return 'ניתן להפעיל רק בתורך';
    if (devCardPlayedThisTurn) return 'כבר הפעלת קלף פיתוח בתור זה';
    if (boughtOnTurn >= turnNumber) return 'נרכש בתור זה — ניתן להפעלה מהתור הבא';
    if (!canPlayDevCard(state, localPlayerId, type)) {
      return type === 'knight'
        ? 'ניתן להפעיל אביר לפני ההטלה או במהלך התור'
        : 'ניתן להפעיל לאחר הטלת הקוביות';
    }
    return null;
  };

  return (
    <ModalBackdrop
      onClose={() => setActiveModal('none')}
      maxWidthClass="max-w-2xl"
    >
      <WoodPanel title="קלפי הפיתוח שלי" className="overflow-hidden flex flex-col">
        <div className="p-4 sm:p-5 overflow-y-auto max-h-[68vh] flex flex-col gap-3">
          {/* Top Purchase Banner */}
          <div className="rounded-xl bg-black/30 border-2 border-[#f2b84b]/60 p-3 sm:p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-black/35 border border-[#75685a]/70 flex items-center justify-center shrink-0">
                <DevCardSvg size={34} />
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-[#fff4dc]">
                    רכוש קלף פיתוח
                  </h3>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-black/40 border border-[#75685a]/60 text-[#e8d5b5]">
                    בקופה: {devDeck.length}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  {devCostEntries.map((r) => {
                    const req = BUILD_COSTS.devCard[r];
                    const enough = human.resources[r] >= req;
                    return (
                      <span
                        key={r}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border ${
                          enough
                            ? 'bg-[#2a7122]/30 border-[#88dc7c]/50 text-[#b4f5a8]'
                            : 'bg-[#8f1d16]/30 border-[#ff8787]/50 text-[#ffa8a8]'
                        }`}
                      >
                        <ResourceIcon resource={r} size={15} />
                        {req} {RESOURCE_LABELS_HE[r]}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center sm:items-end gap-1 shrink-0 w-full sm:w-auto">
              <WoodButton
                variant="green"
                size="md"
                className="w-full sm:w-auto px-4"
                disabled={buyBlockedReason !== null}
                onClick={() => {
                  buyDevCard();
                  setBoughtNotice(true);
                  setTimeout(() => setBoughtNotice(false), 2400);
                }}
              >
                רכוש קלף
              </WoodButton>
              {buyBlockedReason && (
                <span className="text-[11px] font-bold text-[#f2b84b]">
                  {buyBlockedReason}
                </span>
              )}
            </div>
          </div>

          {boughtNotice && (
            <div className="rounded-lg bg-[#2a7122]/85 border border-[#88dc7c] px-3 py-2 text-center text-sm font-bold text-white">
              ✅ קלף פיתוח נרכש בהצלחה!
            </div>
          )}

          {human.devCards.length === 0 ? (
            <div className="py-8 text-center text-[#e8d5b5] font-bold">
              אין ברשותך קלפי פיתוח כרגע. ניתן לרכוש קלף פיתוח למעלה!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {human.devCards.map((card) => {
                const blocked = getBlockedReason(card.type, card.boughtOnTurn);
                const playable = card.type !== 'victory_point' && blocked === null;

                return (
                  <ParchmentCard
                    key={card.id}
                    className="p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-black text-[#2e1e0f]">
                          {DEV_CARD_LABELS_HE[card.type]}
                        </h3>
                        <p className="text-xs text-[#594326] mt-0.5 leading-snug">
                          {DEV_CARD_DESCRIPTIONS[card.type]}
                        </p>
                      </div>
                      {card.type === 'knight' && <KnightSvg size={28} />}
                      {card.type === 'victory_point' && <TrophySvg size={28} />}
                    </div>

                    {card.type === 'victory_point' ? (
                      <div className="rounded-lg bg-[#2a7122]/15 border border-[#378f2e]/50 px-2.5 py-1.5 text-xs font-extrabold text-[#1f5719] text-center">
                        +1 נקודת ניצחון (נספרת אוטומטית!)
                      </div>
                    ) : card.type === 'year_of_plenty' ? (
                      <div className="flex flex-col gap-2">
                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            aria-label="משאב ראשון"
                            value={yopRes1}
                            onChange={(e) => setYopRes1(e.target.value as ResourceType)}
                            className="rounded border border-[#8d6636] bg-[#fff8e8] px-2 py-1 text-xs font-bold text-[#2e1e0f]"
                          >
                            {RESOURCE_TYPES.map((r) => (
                              <option key={r} value={r} disabled={bank[r] <= 0}>
                                {RESOURCE_LABELS_HE[r]} ({bank[r]})
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="משאב שני"
                            value={yopRes2}
                            onChange={(e) => setYopRes2(e.target.value as ResourceType)}
                            className="rounded border border-[#8d6636] bg-[#fff8e8] px-2 py-1 text-xs font-bold text-[#2e1e0f]"
                          >
                            {RESOURCE_TYPES.map((r) => (
                              <option key={r} value={r} disabled={bank[r] <= 0}>
                                {RESOURCE_LABELS_HE[r]} ({bank[r]})
                              </option>
                            ))}
                          </select>
                        </div>
                        <WoodButton
                          variant="green"
                          size="sm"
                          disabled={!playable}
                          onClick={() => playYearOfPlenty(yopRes1, yopRes2)}
                        >
                          הפעל שנת שפע
                        </WoodButton>
                      </div>
                    ) : card.type === 'monopoly' ? (
                      <div className="flex flex-col gap-2">
                        <div className="flex justify-center gap-1.5">
                          {RESOURCE_TYPES.map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setMonoRes(r)}
                              className={`p-1 rounded-md border-2 cursor-pointer ${
                                monoRes === r
                                  ? 'border-[#b42a22] bg-[#f7c948]/40'
                                  : 'border-transparent bg-black/5'
                              }`}
                              title={RESOURCE_LABELS_HE[r]}
                            >
                              <ResourceIcon resource={r} size={22} />
                            </button>
                          ))}
                        </div>
                        <WoodButton
                          variant="green"
                          size="sm"
                          disabled={!playable}
                          onClick={() => playMonopoly(monoRes)}
                        >
                          הפעל מונופול ({RESOURCE_LABELS_HE[monoRes]})
                        </WoodButton>
                      </div>
                    ) : (
                      <WoodButton
                        variant="green"
                        size="sm"
                        disabled={!playable}
                        onClick={() => {
                          if (card.type === 'knight') playKnight();
                          else if (card.type === 'road_building') playRoadBuilding();
                        }}
                      >
                        הפעל {DEV_CARD_LABELS_HE[card.type]}
                      </WoodButton>
                    )}

                    {blocked && (
                      <span className="text-[11px] font-bold text-[#9c2a22] text-center">
                        {blocked}
                      </span>
                    )}
                  </ParchmentCard>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#75685a]/60 bg-black/20 flex justify-center">
          <WoodButton
            variant="red"
            size="md"
            className="min-w-[140px]"
            onClick={() => setActiveModal('none')}
          >
            סגור
          </WoodButton>
        </div>
      </WoodPanel>
    </ModalBackdrop>
  );
};
