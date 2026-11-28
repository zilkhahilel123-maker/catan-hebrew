import React, { useEffect, useRef } from 'react';
import { GameLogType, PLAYER_HEX_COLORS } from '../engine/types';
import { useGameStore } from '../store/gameStore';
import { WoodPanel } from './components/WoodPanel';

const TYPE_TEXT_COLOR: Record<GameLogType, string> = {
  info: 'text-[#e8d5b5]',
  roll: 'text-[#ffd866]',
  build: 'text-[#8ce99a]',
  trade: 'text-[#74c0fc]',
  robber: 'text-[#ff8787]',
  dev: 'text-[#d0bfff]',
  victory: 'text-[#ffe066] font-extrabold',
};

export const GameLog: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const log = useGameStore((s) => s.log);
  const players = useGameStore((s) => s.players);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [log.length, open]);

  if (!open) return null;

  const recentEntries = log.slice(-40);

  return (
    <div className="pointer-events-auto w-72 sm:w-80">
      <WoodPanel className="overflow-hidden flex flex-col max-h-64">
        <div className="px-3 py-1.5 border-b border-[#75685a]/60 bg-black/30 flex items-center justify-between">
          <span className="text-sm font-extrabold text-[#fff4dc]">
            יומן משחק ({log.length})
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-white/70 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-2.5 overflow-y-auto flex flex-col gap-1.5 text-xs">
          {recentEntries.length === 0 ? (
            <span className="text-white/55 text-center py-4">
              עדיין אין אירועים.
            </span>
          ) : (
            recentEntries.map((entry) => {
              const player =
                entry.playerId !== null ? players[entry.playerId] : null;
              return (
                <div
                  key={entry.id}
                  className="flex items-start gap-2 bg-black/20 rounded-md px-2 py-1 leading-snug"
                >
                  <span className="text-[10px] text-white/45 shrink-0 pt-0.5">
                    #{entry.turn}
                  </span>
                  {player && (
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 mt-1 border border-black/60"
                      style={{ backgroundColor: PLAYER_HEX_COLORS[player.color] }}
                    />
                  )}
                  <span className={TYPE_TEXT_COLOR[entry.type]}>
                    {entry.message}
                  </span>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>
      </WoodPanel>
    </div>
  );
};
