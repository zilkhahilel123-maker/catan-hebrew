import React, { useEffect, useRef } from 'react';
import { PLAYER_HEX_COLORS } from '../engine/types';
import { getPlayerVP, useGameStore } from '../store/gameStore';
import { TrophySvg } from './components/ResourceIcon';
import { WoodButton, WoodPanel } from './components/WoodPanel';
import { isFemalePlayer } from './hebrew';

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  angle: number;
  spin: number;
}

const ConfettiCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const colors = ['#f2b84b', '#e04f46', '#52b848', '#339af0', '#fff4dc', '#ff922b'];
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const particles: ConfettiParticle[] = Array.from({ length: 120 }, () => ({
      x: Math.random() * width,
      y: Math.random() * -height,
      vx: (Math.random() - 0.5) * 2.4,
      vy: 2 + Math.random() * 3.4,
      size: 6 + Math.random() * 7,
      color: colors[Math.floor(Math.random() * colors.length)],
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.14,
    }));

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spin;
        if (p.y > height + 20) {
          p.y = -15;
          p.x = Math.random() * width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, (p.size * 2) / 3);
        ctx.restore();
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-40"
      aria-hidden="true"
    />
  );
};

export const VictoryModal: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const winnerId = useGameStore((s) => s.winnerId);
  const players = useGameStore((s) => s.players);
  const boardMode = useGameStore((s) => s.boardMode);
  const aiSpeed = useGameStore((s) => s.aiSpeed);
  const networkMode = useGameStore((s) => s.networkMode);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const state = useGameStore((s) => s);
  const startGame = useGameStore((s) => s.startGame);
  const startOnlineGame = useGameStore((s) => s.startOnlineGame);
  const resetToMenu = useGameStore((s) => s.resetToMenu);

  if (phase !== 'GAME_OVER') return null;

  const winner = players.find((p) => p.id === winnerId) ?? players[0];
  const standings = players
    .map((p) => ({
      player: p,
      vp: getPlayerVP(state, p.id, true),
    }))
    .sort((a, b) => b.vp.total - a.vp.total);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
    >
      <ConfettiCanvas />

      <WoodPanel className="relative z-50 w-full max-w-2xl p-5 sm:p-6 flex flex-col gap-4">
        {/* Header */}
        <div className="flex flex-col items-center text-center gap-1.5">
          <div className="flex items-center gap-3">
            <TrophySvg size={42} />
            <h2 className="text-4xl sm:text-5xl font-black text-[#f2b84b] gold-text-shadow">
              ניצחון!
            </h2>
            <TrophySvg size={42} />
          </div>

          <div className="flex items-center gap-2 mt-1 px-4 py-1.5 rounded-full bg-black/35 border border-[#f2b84b]/70">
            <span
              className="w-4 h-4 rounded-full border border-black"
              style={{ backgroundColor: PLAYER_HEX_COLORS[winner.color] }}
            />
            <span className="text-lg font-extrabold text-[#fff4dc]">
              {winner.name}{' '}
              {isFemalePlayer(winner.name) ? 'ניצחה' : 'ניצח'} במשחק!
            </span>
          </div>
        </div>

        {/* Standings Table */}
        <div className="overflow-x-auto rounded-xl border border-[#75685a]/80 bg-black/30">
          <table className="w-full text-center text-xs sm:text-sm">
            <thead className="bg-black/40 text-[#f4dfb6] border-b border-[#75685a]/60">
              <tr>
                <th className="py-2.5 px-2 text-right">שחקן</th>
                <th className="py-2.5 px-2">יישובים</th>
                <th className="py-2.5 px-2">ערים</th>
                <th className="py-2.5 px-2">דרך ארוכה</th>
                <th className="py-2.5 px-2">צבא גדול</th>
                <th className="py-2.5 px-2">קלפי ניצחון</th>
                <th className="py-2.5 px-2 text-[#ffd866]">סה״כ</th>
              </tr>
            </thead>
            <tbody>
              {standings.map(({ player, vp }) => {
                const isWinner = player.id === winner.id;
                return (
                  <tr
                    key={player.id}
                    className={`border-b last:border-b-0 border-[#75685a]/35 ${
                      isWinner ? 'bg-[#b87414]/25 font-bold' : ''
                    }`}
                  >
                    <td className="py-2.5 px-2.5 text-right flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black/70"
                        style={{ backgroundColor: PLAYER_HEX_COLORS[player.color] }}
                      />
                      <span className="truncate">{player.name}</span>
                    </td>
                    <td className="py-2.5 px-2">{vp.settlements}</td>
                    <td className="py-2.5 px-2">{vp.cities}</td>
                    <td className="py-2.5 px-2">{vp.longestRoad}</td>
                    <td className="py-2.5 px-2">{vp.largestArmy}</td>
                    <td className="py-2.5 px-2">{vp.devCardVPs}</td>
                    <td className="py-2.5 px-2 text-base font-black text-[#ffd866]">
                      {vp.total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {networkMode === 'offline' ? (
            <WoodButton
              variant="green"
              size="lg"
              onClick={() =>
                startGame({
                  playerName: players[localPlayerId]?.name || 'אלון',
                  boardMode,
                  aiSpeed,
                })
              }
            >
              משחק חדש
            </WoodButton>
          ) : networkMode === 'host' ? (
            <WoodButton variant="green" size="lg" onClick={startOnlineGame}>
              משחק חדש (חדר נוכחי)
            </WoodButton>
          ) : (
            <span className="text-sm font-bold text-[#f2b84b] px-3">
              ממתין למארח למשחק חדש...
            </span>
          )}
          <WoodButton variant="wood" size="lg" onClick={resetToMenu}>
            חזרה לתפריט הראשי
          </WoodButton>
        </div>
      </WoodPanel>
    </div>
  );
};
