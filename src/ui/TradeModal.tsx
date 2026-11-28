import React, { useState } from 'react';
import {
  EMPTY_RESOURCES,
  PLAYER_HEX_COLORS,
  RESOURCE_LABELS_HE,
  RESOURCE_TYPES,
  ResourceType,
  Resources,
} from '../engine/types';
import {
  canAfford,
  getPlayerTradeRatios,
  getTotalResources,
  useGameStore,
} from '../store/gameStore';
import { ResourceCard, ResourceIcon } from './components/ResourceIcon';
import { ModalBackdrop, WoodButton, WoodPanel } from './components/WoodPanel';
import { isFemalePlayer } from './hebrew';

const WoodenDoubleArrowsSvg: React.FC = () => (
  <svg width="64" height="58" viewBox="0 0 64 58" fill="none" aria-hidden="true">
    {/* Top arrow pointing right */}
    <path
      d="M8 14 H40 V7 L56 17.5 L40 28 V21 H8 V14 Z"
      fill="#c6965d"
      stroke="#3b230f"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path d="M10 16 H41 V11 L51 17.5" stroke="rgba(255,235,195,0.4)" strokeWidth="1.5" />
    {/* Bottom arrow pointing left */}
    <path
      d="M56 37 H24 V30 L8 40.5 L24 51 V44 H56 V37 Z"
      fill="#b8844c"
      stroke="#3b230f"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path d="M54 39 H23" stroke="rgba(255,235,195,0.35)" strokeWidth="1.5" />
  </svg>
);

export const TradeModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const phase = useGameStore((s) => s.phase);
  const players = useGameStore((s) => s.players);
  const currentPlayerIndex = useGameStore((s) => s.currentPlayerIndex);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const bank = useGameStore((s) => s.bank);
  const activeTradeOffer = useGameStore((s) => s.activeTradeOffer);
  const lastTradeFeedback = useGameStore((s) => s.lastTradeFeedback);
  const state = useGameStore((s) => s);

  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const proposeTrade = useGameStore((s) => s.proposeTrade);
  const acceptAITradeResponse = useGameStore((s) => s.acceptAITradeResponse);
  const cancelTradeOffer = useGameStore((s) => s.cancelTradeOffer);
  const clearTradeFeedback = useGameStore((s) => s.clearTradeFeedback);
  const tradeWithBank = useGameStore((s) => s.tradeWithBank);

  const [tab, setTab] = useState<'players' | 'bank'>('players');
  const [offering, setOffering] = useState<Resources>({ ...EMPTY_RESOURCES });
  const [requesting, setRequesting] = useState<Resources>({ ...EMPTY_RESOURCES });

  const [bankGive, setBankGive] = useState<ResourceType>('wood');
  const [bankReceive, setBankReceive] = useState<ResourceType>('brick');

  if (activeModal !== 'trade') return null;

  const human = players[localPlayerId] ?? players[0];
  const opponents = players.filter((p) => p.id !== localPlayerId);
  const isMyMainTurn =
    phase === 'MAIN_TURN' && currentPlayerIndex === localPlayerId;
  const ratios = getPlayerTradeRatios(state, human.id);

  const displayedOffering = activeTradeOffer
    ? activeTradeOffer.offering
    : offering;
  const displayedRequesting = activeTradeOffer
    ? activeTradeOffer.requesting
    : requesting;

  const adjustOffering = (res: ResourceType, delta: number) => {
    const base = activeTradeOffer ? activeTradeOffer.offering : offering;
    if (activeTradeOffer) {
      setRequesting({ ...activeTradeOffer.requesting });
      cancelTradeOffer();
    } else if (lastTradeFeedback) {
      clearTradeFeedback();
    }
    const nextVal = Math.max(
      0,
      Math.min(human.resources[res], base[res] + delta)
    );
    setOffering({ ...base, [res]: nextVal });
  };

  const adjustRequesting = (res: ResourceType, delta: number) => {
    const base = activeTradeOffer ? activeTradeOffer.requesting : requesting;
    if (activeTradeOffer) {
      setOffering({ ...activeTradeOffer.offering });
      cancelTradeOffer();
    } else if (lastTradeFeedback) {
      clearTradeFeedback();
    }
    const nextVal = Math.max(0, Math.min(8, base[res] + delta));
    setRequesting({ ...base, [res]: nextVal });
  };

  const offeringTotal = getTotalResources(displayedOffering);
  const requestingTotal = getTotalResources(displayedRequesting);
  const canSendOffer =
    isMyMainTurn &&
    !activeTradeOffer &&
    offeringTotal > 0 &&
    requestingTotal > 0 &&
    canAfford(human.resources, offering);

  const handleClose = () => {
    if (activeTradeOffer) {
      cancelTradeOffer();
    }
    setActiveModal('none');
  };

  const bankRatioForGive = ratios[bankGive];
  const canBankTrade =
    isMyMainTurn &&
    bankGive !== bankReceive &&
    human.resources[bankGive] >= bankRatioForGive &&
    bank[bankReceive] >= 1;

  const renderSummaryChips = (resMap: Resources) => {
    const entries = RESOURCE_TYPES.filter((r) => resMap[r] > 0);
    if (entries.length === 0) {
      return <span className="text-white/55 text-xs">טרם נבחר</span>;
    }
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        {entries.map((r) => (
          <span
            key={r}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/35 border border-[#75685a]/60 text-xs font-extrabold text-[#fff4dc]"
          >
            <ResourceIcon resource={r} size={15} />
            {resMap[r]} {RESOURCE_LABELS_HE[r]}
          </span>
        ))}
      </span>
    );
  };

  return (
    <ModalBackdrop onClose={handleClose} maxWidthClass="max-w-3xl">
      <WoodPanel className="overflow-hidden flex flex-col">
        {/* Top Plaque & Tabs */}
        <div className="bg-black/30 border-b-2 border-[#75685a]/80 px-4 pt-3 pb-2 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <div className="w-16" />
            <h2 className="text-xl sm:text-2xl font-black text-[#fff4dc] drop-shadow">
              {tab === 'players' ? 'מסחר עם שחקנים' : 'מסחר מול הבנק והנמלים'}
            </h2>
            <button
              type="button"
              onClick={handleClose}
              className="text-xs font-bold px-2.5 py-1 rounded-md bg-[#2a1b10] border border-[#75685a] text-white/80 hover:text-white cursor-pointer"
            >
              ✕ סגור
            </button>
          </div>

          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setTab('players')}
              className={[
                'px-4 py-1.5 rounded-lg text-sm font-bold border-2 transition-all cursor-pointer',
                tab === 'players'
                  ? 'bg-[#b87414]/55 border-[#f2b84b] text-[#fff4dc]'
                  : 'bg-[#24160c]/80 border-[#75685a]/60 text-white/70 hover:text-white',
              ].join(' ')}
            >
              מסחר עם שחקנים
            </button>
            <button
              type="button"
              onClick={() => setTab('bank')}
              className={[
                'px-4 py-1.5 rounded-lg text-sm font-bold border-2 transition-all cursor-pointer',
                tab === 'bank'
                  ? 'bg-[#b87414]/55 border-[#f2b84b] text-[#fff4dc]'
                  : 'bg-[#24160c]/80 border-[#75685a]/60 text-white/70 hover:text-white',
              ].join(' ')}
            >
              מסחר מול הבנק והנמלים
            </button>
          </div>
        </div>

        {/* Prominent Trade Confirmation Banner */}
        {lastTradeFeedback && (
          <div className="mx-4 mt-3 rounded-xl bg-[#2a7122]/85 border-2 border-[#88dc7c] px-4 py-2 flex items-center justify-between gap-2 shadow-md">
            <span className="text-sm font-extrabold text-white">
              ✅ {lastTradeFeedback}
            </span>
            <button
              type="button"
              onClick={clearTradeFeedback}
              className="text-xs font-bold text-white/80 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {tab === 'players' ? (
          <div className="flex flex-col">
            <div className="p-4 sm:p-5 flex flex-col gap-3.5">
              <div className="text-center">
                <h3 className="text-lg font-extrabold text-[#fff4dc]">הצעת סחר</h3>
                {!isMyMainTurn && (
                  <p className="text-xs font-bold text-[#f2b84b] mt-0.5">
                    מסחר אפשרי רק בתורך לאחר הטלת הקוביות
                  </p>
                )}
              </div>

              {/* Live Trade Summary Banner */}
              <div className="rounded-xl bg-black/30 border border-[#f2b84b]/50 px-3 py-2 flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm">
                <span className="font-extrabold text-[#f59f3d]">אתה נותן:</span>
                {renderSummaryChips(displayedOffering)}
                <span className="font-black text-[#f2b84b] px-1">⇄</span>
                <span className="font-extrabold text-[#8ce99a]">אתה מקבל:</span>
                {renderSummaryChips(displayedRequesting)}
              </div>

              {/* Offering (Right in RTL) <-> Arrows <-> Requesting (Left in RTL) */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-center">
                {/* Human Offering */}
                <div className="rounded-xl bg-black/25 border border-[#75685a]/70 p-3 flex flex-col items-center gap-2.5">
                  <h4 className="text-base font-black text-[#f59f3d]">
                    {human.name} מציע
                  </h4>
                  <div className="grid grid-cols-5 gap-1.5 w-full">
                    {RESOURCE_TYPES.map((res) => {
                      const val = displayedOffering[res];
                      const maxOwned = human.resources[res];
                      const hasNone = maxOwned === 0;
                      return (
                        <div
                          key={res}
                          className={`flex flex-col items-center gap-1 ${
                            hasNone ? 'opacity-45' : ''
                          }`}
                        >
                          <ResourceCard
                            resource={res}
                            count={val}
                            compact
                            selected={val > 0}
                            onClick={
                              hasNone ? undefined : () => adjustOffering(res, 1)
                            }
                          />
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={val <= 0}
                              onClick={() => adjustOffering(res, -1)}
                              className="w-5 h-5 rounded bg-[#2a1b10] border border-[#75685a] text-xs font-bold disabled:opacity-40 cursor-pointer"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              disabled={val >= maxOwned}
                              onClick={() => adjustOffering(res, 1)}
                              className="w-5 h-5 rounded bg-[#2a1b10] border border-[#75685a] text-xs font-bold disabled:opacity-40 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                          <span className="text-[10px] font-bold text-[#fff4dc]/85 leading-tight">
                            {RESOURCE_LABELS_HE[res]}
                          </span>
                          <span className="text-[10px] text-white/65 leading-tight">
                            יש: {maxOwned}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Wooden Double Arrows */}
                <div className="flex justify-center py-1">
                  <WoodenDoubleArrowsSvg />
                </div>

                {/* Human Requesting */}
                <div className="rounded-xl bg-black/25 border border-[#75685a]/70 p-3 flex flex-col items-center gap-2.5">
                  <h4 className="text-base font-black text-[#fff4dc]">אני מבקש</h4>
                  <div className="grid grid-cols-5 gap-1.5 w-full">
                    {RESOURCE_TYPES.map((res) => {
                      const val = displayedRequesting[res];
                      return (
                        <div key={res} className="flex flex-col items-center gap-1">
                          <ResourceCard
                            resource={res}
                            count={val}
                            compact
                            selected={val > 0}
                            onClick={() => adjustRequesting(res, 1)}
                          />
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={val <= 0}
                              onClick={() => adjustRequesting(res, -1)}
                              className="w-5 h-5 rounded bg-[#2a1b10] border border-[#75685a] text-xs font-bold disabled:opacity-40 cursor-pointer"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              disabled={val >= 8}
                              onClick={() => adjustRequesting(res, 1)}
                              className="w-5 h-5 rounded bg-[#2a1b10] border border-[#75685a] text-xs font-bold disabled:opacity-40 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                          <span className="text-[10px] font-bold text-[#fff4dc]/85 leading-tight">
                            {RESOURCE_LABELS_HE[res]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <WoodButton
                  variant="green"
                  size="lg"
                  disabled={!canSendOffer}
                  onClick={() => proposeTrade(offering, requesting)}
                >
                  שלח הצעה לשחקנים
                </WoodButton>
                <WoodButton
                  variant="red"
                  size="lg"
                  onClick={() => {
                    if (activeTradeOffer) {
                      cancelTradeOffer();
                    } else {
                      setOffering({ ...EMPTY_RESOURCES });
                      setRequesting({ ...EMPTY_RESOURCES });
                      setActiveModal('none');
                    }
                  }}
                >
                  ביטול
                </WoodButton>
              </div>
            </div>

            {/* Bottom 3-Opponent Live Status Strip matching Image 1 */}
            <div className="grid grid-cols-3 border-t-2 border-[#75685a]/80 bg-black/35">
              {opponents.map((opp) => {
                const response = activeTradeOffer?.responses[opp.id];
                const totalCards = getTotalResources(opp.resources);
                const female = isFemalePlayer(opp.name);
                const thinkingText = opp.isAI
                  ? female
                    ? 'שוקלת...'
                    : 'שוקל...'
                  : 'ממתין לתגובה...';
                const declinedVerb = female ? 'סירבה' : 'סירב';
                const acceptedVerb = female ? 'הסכימה' : 'הסכים';
                const declineReasonText =
                  response?.reason === 'no_cards'
                    ? female
                      ? 'אין לה את המשאבים'
                      : 'אין לו את המשאבים'
                    : opp.isAI
                      ? 'לא משתלם — נסה להוסיף משאב'
                      : 'דחה את ההצעה';

                return (
                  <div
                    key={opp.id}
                    className="p-2.5 sm:p-3 border-l last:border-l-0 border-[#75685a]/50 flex flex-col items-center justify-center gap-1.5 text-center"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/60 shadow-sm"
                        style={{ backgroundColor: PLAYER_HEX_COLORS[opp.color] }}
                      />
                      <span className="font-extrabold text-sm sm:text-base text-[#fff4dc]">
                        {opp.name}
                      </span>
                    </div>

                    {!activeTradeOffer && (
                      <span className="text-xs text-white/65">
                        {female ? 'ממתינה' : 'ממתין'} להצעה · {totalCards} קלפים
                      </span>
                    )}

                    {response?.status === 'thinking' && (
                      <span className="text-xs sm:text-sm font-bold text-[#ffd866] animate-pulse">
                        {thinkingText}
                      </span>
                    )}

                    {response?.status === 'declined' && (
                      <span className="text-xs font-extrabold text-[#ff7b73] leading-snug">
                        ❌ {declinedVerb} ({declineReasonText})
                      </span>
                    )}

                    {response?.status === 'accepted' && (
                      <WoodButton
                        variant="green"
                        size="sm"
                        className="text-xs px-2.5 py-1"
                        onClick={() => {
                          acceptAITradeResponse(opp.id);
                          setOffering({ ...EMPTY_RESOURCES });
                          setRequesting({ ...EMPTY_RESOURCES });
                        }}
                      >
                        ✅ {acceptedVerb} - בצע סחר
                      </WoodButton>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Bank & Harbor Exchange Tab */
          <div className="p-4 sm:p-5 flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Give Section */}
              <div className="rounded-xl bg-black/25 border border-[#75685a]/70 p-3.5 flex flex-col gap-2.5">
                <h4 className="text-base font-black text-[#f59f3d] text-center">
                  תן לבנק (לפי יחס הנמל שלך)
                </h4>
                <div className="flex flex-col gap-2">
                  {RESOURCE_TYPES.map((res) => {
                    const rate = ratios[res];
                    const owned = human.resources[res];
                    const enough = owned >= rate;
                    const selected = bankGive === res;
                    return (
                      <button
                        key={res}
                        type="button"
                        onClick={() => {
                          setBankGive(res);
                          if (bankReceive === res) {
                            const alt = RESOURCE_TYPES.find((r) => r !== res) ?? 'brick';
                            setBankReceive(alt);
                          }
                        }}
                        className={[
                          'flex items-center justify-between px-3 py-2 rounded-lg border-2 transition-all cursor-pointer',
                          selected
                            ? 'bg-[#b87414]/45 border-[#f2b84b]'
                            : 'bg-[#24160c]/80 border-[#75685a]/60 hover:border-[#b59d84]',
                        ].join(' ')}
                      >
                        <div className="flex items-center gap-2">
                          <ResourceIcon resource={res} size={24} />
                          <span className="font-bold text-sm">
                            {RESOURCE_LABELS_HE[res]}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-extrabold">
                          <span
                            className={`px-2 py-0.5 rounded ${
                              rate === 2
                                ? 'bg-[#2a7122] text-[#b4f5a8]'
                                : rate === 3
                                  ? 'bg-[#1c5c96] text-[#bfe0ff]'
                                  : 'bg-black/40 text-white/80'
                            }`}
                          >
                            {rate}:1 {rate < 4 ? '⚓ נמל' : ''}
                          </span>
                          <span className={enough ? 'text-[#8ce99a]' : 'text-[#ff8787]'}>
                            יש: {owned}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Receive Section */}
              <div className="rounded-xl bg-black/25 border border-[#75685a]/70 p-3.5 flex flex-col gap-2.5">
                <h4 className="text-base font-black text-[#fff4dc] text-center">
                  קבל מהבנק (1 משאב)
                </h4>
                <div className="flex flex-col gap-2">
                  {RESOURCE_TYPES.map((res) => {
                    const inBank = bank[res];
                    const isSame = res === bankGive;
                    const selected = bankReceive === res;
                    return (
                      <button
                        key={res}
                        type="button"
                        disabled={isSame || inBank < 1}
                        onClick={() => setBankReceive(res)}
                        className={[
                          'flex items-center justify-between px-3 py-2 rounded-lg border-2 transition-all',
                          isSame || inBank < 1
                            ? 'opacity-45 bg-[#1b1109] border-[#4b4238] cursor-not-allowed'
                            : selected
                              ? 'bg-[#2a7122]/50 border-[#88dc7c] cursor-pointer'
                              : 'bg-[#24160c]/80 border-[#75685a]/60 hover:border-[#b59d84] cursor-pointer',
                        ].join(' ')}
                      >
                        <div className="flex items-center gap-2">
                          <ResourceIcon resource={res} size={24} />
                          <span className="font-bold text-sm">
                            {RESOURCE_LABELS_HE[res]}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-white/75">
                          בקופה: {inBank}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-2.5 pt-1">
              <div className="rounded-xl bg-black/30 border border-[#f2b84b]/50 px-4 py-2 flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-[#f4dfb6]">
                <span className="inline-flex items-center gap-1.5 text-[#f59f3d]">
                  אתה נותן {bankRatioForGive} {RESOURCE_LABELS_HE[bankGive]}
                  <ResourceIcon resource={bankGive} size={18} />
                </span>
                <span className="text-[#f2b84b] font-black">⬅</span>
                <span className="inline-flex items-center gap-1.5 text-[#8ce99a]">
                  אתה מקבל 1 {RESOURCE_LABELS_HE[bankReceive]}
                  <ResourceIcon resource={bankReceive} size={18} />
                </span>
              </div>
              <div className="flex gap-3">
                <WoodButton
                  variant="green"
                  size="lg"
                  disabled={!canBankTrade}
                  onClick={() => tradeWithBank(bankGive, bankReceive)}
                >
                  בצע החלפה ({bankRatioForGive}:1)
                </WoodButton>
                <WoodButton variant="red" size="lg" onClick={handleClose}>
                  סגור
                </WoodButton>
              </div>
            </div>
          </div>
        )}
      </WoodPanel>
    </ModalBackdrop>
  );
};
