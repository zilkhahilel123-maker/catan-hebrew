import React from 'react';
import { PLAYER_HEX_COLORS } from '../engine/types';
import { getTotalResources, useGameStore } from '../store/gameStore';
import { ModalBackdrop, WoodButton, WoodPanel } from './components/WoodPanel';

export const StealModal: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const currentPlayerIndex = useGameStore((s) => s.currentPlayerIndex);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const players = useGameStore((s) => s.players);
  const stealCandidates = useGameStore((s) => s.stealCandidates);
  const stealCard = useGameStore((s) => s.stealCard);

  if (phase !== 'STEAL_CARD') return null;
  if (currentPlayerIndex !== localPlayerId) return null;
  const activePlayer = players[currentPlayerIndex];
  if (!activePlayer || activePlayer.isAI) return null;

  return (
    <ModalBackdrop maxWidthClass="max-w-md">
      <WoodPanel title="בחר יריב לגניבת קלף" className="overflow-hidden">
        <div className="p-5 flex flex-col gap-3 text-center">
          <p className="text-sm font-bold text-[#e8d5b5]">
            השודד חוסם משבצת עם מבנים של יריבים. בחר ממי לגנוב קלף משאב אקראי:
          </p>

          <div className="flex flex-col gap-2.5 mt-1">
            {stealCandidates.map((victimId) => {
              const victim = players[victimId];
              if (!victim) return null;
              const cardsCount = getTotalResources(victim.resources);
              return (
                <WoodButton
                  key={victim.id}
                  variant="amber"
                  size="lg"
                  className="w-full justify-between px-4"
                  onClick={() => stealCard(victim.id)}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className="w-4 h-4 rounded-full border border-black/60"
                      style={{ backgroundColor: PLAYER_HEX_COLORS[victim.color] }}
                    />
                    <span>{victim.name}</span>
                  </span>
                  <span className="text-sm font-bold bg-black/30 px-2.5 py-0.5 rounded-full">
                    {cardsCount} קלפים
                  </span>
                </WoodButton>
              );
            })}
          </div>
        </div>
      </WoodPanel>
    </ModalBackdrop>
  );
};
