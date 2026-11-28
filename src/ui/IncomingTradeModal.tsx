import React from 'react';
import {
  PLAYER_HEX_COLORS,
  RESOURCE_LABELS_HE,
  RESOURCE_TYPES,
  Resources,
} from '../engine/types';
import { canAfford, useGameStore } from '../store/gameStore';
import { ResourceCard } from './components/ResourceIcon';
import { ModalBackdrop, WoodButton, WoodPanel } from './components/WoodPanel';

export const IncomingTradeModal: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const players = useGameStore((s) => s.players);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const activeTradeOffer = useGameStore((s) => s.activeTradeOffer);
  const respondToTradeOffer = useGameStore((s) => s.respondToTradeOffer);

  if (phase !== 'MAIN_TURN' || !activeTradeOffer) return null;
  if (activeTradeOffer.fromPlayerId === localPlayerId) return null;

  const localPlayer = players[localPlayerId];
  if (!localPlayer || localPlayer.isAI) return null;

  const myResponse = activeTradeOffer.responses[localPlayerId];
  if (myResponse?.status !== 'thinking') return null;

  const proposer = players[activeTradeOffer.fromPlayerId];
  if (!proposer) return null;

  const canPay = canAfford(localPlayer.resources, activeTradeOffer.requesting);

  const renderResourceList = (resMap: Resources) => {
    const entries = RESOURCE_TYPES.filter((r) => resMap[r] > 0);
    return (
      <div className="flex flex-wrap justify-center gap-2">
        {entries.map((r) => (
          <div key={r} className="flex flex-col items-center gap-0.5">
            <ResourceCard resource={r} count={resMap[r]} compact />
            <span className="text-[10px] font-bold text-[#fff4dc]/80">
              {RESOURCE_LABELS_HE[r]}
            </span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <ModalBackdrop maxWidthClass="max-w-lg">
      <WoodPanel title="הצעת סחר נכנסת" className="overflow-hidden">
        <div className="p-5 flex flex-col gap-4 text-center">
          <div className="flex items-center justify-center gap-2 text-base font-black text-[#fff4dc]">
            <span
              className="w-3.5 h-3.5 rounded-full border border-black/70"
              style={{ backgroundColor: PLAYER_HEX_COLORS[proposer.color] }}
            />
            <span>{proposer.name} מציע לבצע איתך עסקה:</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-black/25 border border-[#88dc7c]/60 p-3 flex flex-col items-center gap-2">
              <span className="text-sm font-black text-[#8ce99a]">תקבל:</span>
              {renderResourceList(activeTradeOffer.offering)}
            </div>
            <div className="rounded-xl bg-black/25 border border-[#f59f3d]/60 p-3 flex flex-col items-center gap-2">
              <span className="text-sm font-black text-[#f59f3d]">תיתן בתמורה:</span>
              {renderResourceList(activeTradeOffer.requesting)}
            </div>
          </div>

          {!canPay && (
            <p className="text-xs font-extrabold text-[#ff8787]">
              אין ברשותך את כל המשאבים המבוקשים לעסקה זו
            </p>
          )}

          <div className="flex items-center justify-center gap-3">
            <WoodButton
              variant="green"
              size="lg"
              disabled={!canPay}
              onClick={() => respondToTradeOffer(true)}
            >
              ✅ הסכם להצעה
            </WoodButton>
            <WoodButton
              variant="red"
              size="lg"
              onClick={() => respondToTradeOffer(false)}
            >
              ❌ סרב
            </WoodButton>
          </div>
        </div>
      </WoodPanel>
    </ModalBackdrop>
  );
};
