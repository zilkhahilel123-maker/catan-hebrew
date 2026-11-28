import React, { useEffect, useState } from 'react';
import {
  EMPTY_RESOURCES,
  RESOURCE_LABELS_HE,
  RESOURCE_TYPES,
  ResourceType,
  Resources,
} from '../engine/types';
import { getTotalResources, useGameStore } from '../store/gameStore';
import { ResourceCard } from './components/ResourceIcon';
import { ModalBackdrop, WoodButton, WoodPanel } from './components/WoodPanel';

export const DiscardModal: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const discardQueue = useGameStore((s) => s.discardQueue);
  const players = useGameStore((s) => s.players);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const submitDiscard = useGameStore((s) => s.submitDiscard);

  const [toDiscard, setToDiscard] = useState<Resources>({ ...EMPTY_RESOURCES });

  const activeDiscardId = discardQueue[0];
  useEffect(() => {
    setToDiscard({ ...EMPTY_RESOURCES });
  }, [phase, activeDiscardId]);

  if (phase !== 'DISCARD' || activeDiscardId !== localPlayerId) return null;
  const targetPlayer = players[activeDiscardId];
  if (!targetPlayer || targetPlayer.isAI) return null;

  const totalOwned = getTotalResources(targetPlayer.resources);
  const required = Math.floor(totalOwned / 2);
  const selectedTotal = getTotalResources(toDiscard);

  const adjust = (res: ResourceType, delta: number) => {
    setToDiscard((prev) => {
      if (delta > 0 && selectedTotal >= required) return prev;
      const next = Math.max(
        0,
        Math.min(targetPlayer.resources[res], prev[res] + delta)
      );
      return { ...prev, [res]: next };
    });
  };

  const handleAutoPick = () => {
    const next: Resources = { ...EMPTY_RESOURCES };
    let left = required;
    // Distribute evenly from largest stacks
    const pool: ResourceType[] = [];
    for (const r of RESOURCE_TYPES) {
      for (let i = 0; i < targetPlayer.resources[r]; i++) {
        pool.push(r);
      }
    }
    while (left > 0 && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      const picked = pool.splice(idx, 1)[0];
      next[picked] += 1;
      left -= 1;
    }
    setToDiscard(next);
  };

  return (
    <ModalBackdrop maxWidthClass="max-w-xl">
      <WoodPanel title="הוטל 7! השלכת קלפים" className="overflow-hidden">
        <div className="p-5 flex flex-col items-center gap-4 text-center">
          <p className="text-sm sm:text-base font-bold text-[#fff4dc]">
            ברשותך {totalOwned} קלפים (מעל 7). עליך להשליך{' '}
            <span className="text-[#ffd866] font-black">{required}</span> קלפים
            לקופה.
          </p>

          <div className="px-4 py-1.5 rounded-full bg-black/35 border border-[#75685a] text-sm font-extrabold">
            נבחרו:{' '}
            <span
              className={
                selectedTotal === required ? 'text-[#8ce99a]' : 'text-[#ffd866]'
              }
            >
              {selectedTotal} / {required}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2 w-full justify-items-center">
            {RESOURCE_TYPES.map((res) => {
              const owned = targetPlayer.resources[res];
              const val = toDiscard[res];
              return (
                <div key={res} className="flex flex-col items-center gap-1.5">
                  <ResourceCard
                    resource={res}
                    count={val}
                    compact
                    selected={val > 0}
                    onClick={() => adjust(res, 1)}
                  />
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={val <= 0}
                      onClick={() => adjust(res, -1)}
                      className="w-6 h-6 rounded bg-[#24160c] border border-[#75685a] text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      disabled={val >= owned || selectedTotal >= required}
                      onClick={() => adjust(res, 1)}
                      className="w-6 h-6 rounded bg-[#24160c] border border-[#75685a] text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <span className="text-[11px] text-white/70">
                    {RESOURCE_LABELS_HE[res]} ({owned})
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <WoodButton
              variant="green"
              size="lg"
              disabled={selectedTotal !== required}
              onClick={() => submitDiscard(targetPlayer.id, toDiscard)}
            >
              השלך {required} קלפים
            </WoodButton>
            <WoodButton variant="wood" size="md" onClick={handleAutoPick}>
              בחירה אקראית
            </WoodButton>
          </div>
        </div>
      </WoodPanel>
    </ModalBackdrop>
  );
};
