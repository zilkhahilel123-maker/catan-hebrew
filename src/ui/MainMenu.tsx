import React, { useEffect, useState } from 'react';
import { PLAYER_HEX_COLORS } from '../engine/types';
import { extractRoomCodeFromUrl, normalizeRoomCode } from '../network/protocol';
import { useGameStore } from '../store/gameStore';
import { WoodButton, WoodPanel } from './components/WoodPanel';

export const MainMenu: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const boardMode = useGameStore((s) => s.boardMode);
  const aiSpeed = useGameStore((s) => s.aiSpeed);
  const networkMode = useGameStore((s) => s.networkMode);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const roomCode = useGameStore((s) => s.roomCode);
  const connectionStatus = useGameStore((s) => s.connectionStatus);
  const connectionError = useGameStore((s) => s.connectionError);
  const lobbySeats = useGameStore((s) => s.lobbySeats);

  const setBoardMode = useGameStore((s) => s.setBoardMode);
  const setAISpeed = useGameStore((s) => s.setAISpeed);
  const startGame = useGameStore((s) => s.startGame);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const hostOnlineRoom = useGameStore((s) => s.hostOnlineRoom);
  const joinOnlineRoom = useGameStore((s) => s.joinOnlineRoom);
  const leaveOnlineRoom = useGameStore((s) => s.leaveOnlineRoom);
  const startOnlineGame = useGameStore((s) => s.startOnlineGame);

  const [menuTab, setMenuTab] = useState<'solo' | 'online'>('solo');
  const [playerName, setPlayerName] = useState('אלון');
  const [joinCode, setJoinCode] = useState('');
  const [copiedType, setCopiedType] = useState<'none' | 'code' | 'link'>('none');

  useEffect(() => {
    const urlCode = extractRoomCodeFromUrl();
    if (urlCode) {
      setMenuTab('online');
      setJoinCode(urlCode);
    }
  }, []);

  if (phase !== 'MENU') return null;

  const inOnlineLobby =
    networkMode !== 'offline' && connectionStatus === 'lobby';
  const isConnecting =
    networkMode !== 'offline' && connectionStatus === 'connecting';

  const handleCopyCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode);
    setCopiedType('code');
    setTimeout(() => setCopiedType('none'), 2000);
  };

  const handleCopyInviteLink = () => {
    if (!roomCode) return;
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    navigator.clipboard?.writeText(url.toString());
    setCopiedType('link');
    setTimeout(() => setCopiedType('none'), 2000);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/30 backdrop-blur-[1.5px] p-4"
    >
      <WoodPanel className="w-full max-w-md p-6 sm:p-7 flex flex-col gap-4 max-h-[92vh] overflow-y-auto">
        {/* Golden Title */}
        <div className="text-center flex flex-col items-center gap-1">
          <div className="px-6 py-2 rounded-xl bg-black/30 border border-[#8b7355]/70 shadow-inner">
            <h1 className="text-5xl sm:text-6xl font-black tracking-wide text-[#f2b84b] gold-text-shadow">
              קאטאן
            </h1>
          </div>
          <p className="text-sm text-[#e8d5b5] font-medium mt-1">
            משחק אסטרטגיה, מסחר ובנייה תלת-מימדי
          </p>
        </div>

        {/* Mode Switcher Tabs (disabled once connected to a lobby) */}
        {!inOnlineLobby && !isConnecting && (
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-black/30 border border-[#75685a]/50">
            <button
              type="button"
              onClick={() => setMenuTab('solo')}
              className={[
                'py-2 px-3 rounded-lg text-sm font-black transition-all cursor-pointer',
                menuTab === 'solo'
                  ? 'bg-[#b87414]/60 border border-[#f2b84b] text-[#fff4dc] shadow'
                  : 'text-white/70 hover:text-white',
              ].join(' ')}
            >
              משחק יחיד (AI)
            </button>
            <button
              type="button"
              onClick={() => setMenuTab('online')}
              className={[
                'py-2 px-3 rounded-lg text-sm font-black transition-all cursor-pointer',
                menuTab === 'online'
                  ? 'bg-[#2a7122]/75 border border-[#88dc7c] text-[#fff4dc] shadow'
                  : 'text-white/70 hover:text-white',
              ].join(' ')}
            >
              משחק אונליין (חברים)
            </button>
          </div>
        )}

        {/* SOLO TAB */}
        {menuTab === 'solo' && !inOnlineLobby && !isConnecting && (
          <>
            {/* Player Name */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="catan-player-name"
                className="text-sm font-bold text-[#f4dfb6]"
              >
                שם השחקן:
              </label>
              <input
                id="catan-player-name"
                type="text"
                maxLength={16}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="אלון"
                className="w-full rounded-lg bg-[#24160c] border-2 border-[#75685a] px-3.5 py-2 text-base font-bold text-white placeholder:text-white/40 focus:outline-none focus:border-[#f2b84b]"
              />
            </div>

            {/* Board Mode */}
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-[#f4dfb6]">סוג לוח:</span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setBoardMode('balanced')}
                  className={[
                    'py-2 px-3 rounded-lg border-2 text-sm font-bold transition-all cursor-pointer',
                    boardMode === 'balanced'
                      ? 'bg-[#b87414]/45 border-[#f2b84b] text-[#fff4dc] shadow'
                      : 'bg-[#24160c]/80 border-[#75685a]/70 text-white/75 hover:text-white',
                  ].join(' ')}
                >
                  מאוזן (מומלץ)
                </button>
                <button
                  type="button"
                  onClick={() => setBoardMode('random')}
                  className={[
                    'py-2 px-3 rounded-lg border-2 text-sm font-bold transition-all cursor-pointer',
                    boardMode === 'random'
                      ? 'bg-[#b87414]/45 border-[#f2b84b] text-[#fff4dc] shadow'
                      : 'bg-[#24160c]/80 border-[#75685a]/70 text-white/75 hover:text-white',
                  ].join(' ')}
                >
                  אקראי
                </button>
              </div>
            </div>

            {/* AI Speed */}
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-[#f4dfb6]">מהירות יריבי AI:</span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setAISpeed('normal')}
                  className={[
                    'py-2 px-3 rounded-lg border-2 text-sm font-bold transition-all cursor-pointer',
                    aiSpeed === 'normal'
                      ? 'bg-[#b87414]/45 border-[#f2b84b] text-[#fff4dc] shadow'
                      : 'bg-[#24160c]/80 border-[#75685a]/70 text-white/75 hover:text-white',
                  ].join(' ')}
                >
                  רגילה
                </button>
                <button
                  type="button"
                  onClick={() => setAISpeed('fast')}
                  className={[
                    'py-2 px-3 rounded-lg border-2 text-sm font-bold transition-all cursor-pointer',
                    aiSpeed === 'fast'
                      ? 'bg-[#b87414]/45 border-[#f2b84b] text-[#fff4dc] shadow'
                      : 'bg-[#24160c]/80 border-[#75685a]/70 text-white/75 hover:text-white',
                  ].join(' ')}
                >
                  מהירה
                </button>
              </div>
            </div>

            {/* Opponents summary */}
            <div className="rounded-lg bg-black/25 border border-[#75685a]/45 px-3 py-2 text-xs text-[#e8d5b5] flex items-center justify-between gap-2">
              <span>יריבים:</span>
              <div className="flex items-center gap-2 font-bold text-white">
                <span className="inline-flex items-center gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/60"
                    style={{ backgroundColor: PLAYER_HEX_COLORS.blue }}
                  />
                  דנה
                </span>
                <span className="text-white/50">·</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/60"
                    style={{ backgroundColor: PLAYER_HEX_COLORS.white }}
                  />
                  נועם
                </span>
                <span className="text-white/50">·</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/60"
                    style={{ backgroundColor: PLAYER_HEX_COLORS.orange }}
                  />
                  תמר
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2.5 pt-1">
              <WoodButton
                variant="green"
                size="lg"
                className="w-full text-xl py-3"
                onClick={() =>
                  startGame({
                    playerName: playerName.trim() || 'אלון',
                    boardMode,
                    aiSpeed,
                  })
                }
              >
                התחל משחק
              </WoodButton>
              <WoodButton
                variant="wood"
                size="md"
                className="w-full"
                onClick={() => setActiveModal('rules')}
              >
                חוקי המשחק ומדריך מהיר
              </WoodButton>
            </div>
          </>
        )}

        {/* ONLINE TAB - CREATE OR JOIN */}
        {menuTab === 'online' && !inOnlineLobby && !isConnecting && (
          <div className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="catan-online-name"
                className="text-sm font-bold text-[#f4dfb6]"
              >
                השם שלך בחדר:
              </label>
              <input
                id="catan-online-name"
                type="text"
                maxLength={16}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="אלון"
                className="w-full rounded-lg bg-[#24160c] border-2 border-[#75685a] px-3.5 py-2 text-base font-bold text-white placeholder:text-white/40 focus:outline-none focus:border-[#f2b84b]"
              />
            </div>

            {connectionStatus === 'error' && connectionError && (
              <div className="rounded-lg bg-[#8f1d16]/70 border border-[#ff8787] px-3 py-2 text-xs font-extrabold text-white text-center">
                ⚠️ {connectionError}
              </div>
            )}

            <WoodButton
              variant="green"
              size="lg"
              className="w-full py-2.5 text-lg"
              onClick={() => hostOnlineRoom(playerName.trim() || 'אלון')}
            >
              צור חדר חדש
            </WoodButton>

            <div className="flex items-center gap-2 text-xs text-[#e8d5b5]/70">
              <div className="h-[1px] flex-1 bg-[#75685a]/50" />
              <span>או הצטרף לחדר קיים</span>
              <div className="h-[1px] flex-1 bg-[#75685a]/50" />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                dir="ltr"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                placeholder="קוד חדר (למשל A7K2)"
                className="flex-1 rounded-lg bg-[#24160c] border-2 border-[#75685a] px-3 py-2 text-center text-base font-black tracking-widest text-[#ffd866] placeholder:text-white/35 placeholder:tracking-normal placeholder:font-bold focus:outline-none focus:border-[#f2b84b]"
              />
              <WoodButton
                variant="amber"
                size="md"
                disabled={joinCode.trim().length < 4}
                onClick={() =>
                  joinOnlineRoom(joinCode, playerName.trim() || 'שחקן')
                }
              >
                הצטרף לחדר
              </WoodButton>
            </div>

            <p className="text-[11px] text-[#e8d5b5]/80 text-center leading-relaxed">
              חיבור ישיר בין דפדפנים (Peer-to-Peer) ללא צורך בשרת. מקומות פנויים מתמלאים אוטומטית בשחקני AI.
            </p>
          </div>
        )}

        {/* CONNECTING SPINNER */}
        {isConnecting && (
          <div className="py-6 flex flex-col items-center gap-3 text-center">
            <div className="w-9 h-9 rounded-full border-4 border-[#f2b84b] border-t-transparent animate-spin" />
            <p className="text-base font-extrabold text-[#fff4dc]">
              {networkMode === 'host'
                ? 'פותח חדר משחק...'
                : `מתחבר לחדר ${roomCode ?? ''}...`}
            </p>
            <WoodButton variant="red" size="sm" onClick={leaveOnlineRoom}>
              ביטול
            </WoodButton>
          </div>
        )}

        {/* IN LOBBY */}
        {inOnlineLobby && (
          <div className="flex flex-col gap-3.5">
            {/* Room Code & Invite Share */}
            <div className="rounded-xl bg-black/35 border-2 border-[#f2b84b]/60 p-3 flex flex-col items-center gap-2">
              <span className="text-xs font-bold text-[#e8d5b5]">
                קוד החדר להזמנת חברים:
              </span>
              <div
                dir="ltr"
                className="text-3xl font-black tracking-[0.25em] text-[#ffd866] select-all"
              >
                {roomCode}
              </div>
              <div className="flex gap-2 w-full">
                <WoodButton
                  variant="amber"
                  size="sm"
                  className="flex-1 text-xs py-1.5"
                  onClick={handleCopyInviteLink}
                >
                  {copiedType === 'link' ? 'קישור הועתק! ✅' : 'העתק קישור הזמנה'}
                </WoodButton>
                <WoodButton
                  variant="wood"
                  size="sm"
                  className="px-3 text-xs py-1.5"
                  onClick={handleCopyCode}
                >
                  {copiedType === 'code' ? 'הועתק! ✅' : 'העתק קוד'}
                </WoodButton>
              </div>
            </div>

            {/* 4-Seat Roster */}
            <div className="rounded-xl bg-black/25 border border-[#75685a]/60 p-2.5 flex flex-col gap-1.5">
              <span className="text-xs font-extrabold text-[#f4dfb6] px-1">
                משתתפים בחדר (מקסימום 4):
              </span>
              {lobbySeats.map((seat) => {
                const isMe = seat.seatId === localPlayerId;
                return (
                  <div
                    key={seat.seatId}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border ${
                      isMe
                        ? 'bg-[#b87414]/25 border-[#f2b84b]/60'
                        : 'bg-[#24160c]/60 border-[#75685a]/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/70"
                        style={{ backgroundColor: PLAYER_HEX_COLORS[seat.color] }}
                      />
                      <span className="text-sm font-extrabold text-[#fff4dc]">
                        {seat.name}
                        {isMe ? ' (אתה)' : ''}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        seat.isAI
                          ? 'bg-black/40 text-white/60'
                          : 'bg-[#2a7122]/60 text-[#b4f5a8]'
                      }`}
                    >
                      {seat.isHost ? 'מארח' : seat.isAI ? 'בוט AI' : 'מחובר'}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Board Mode (Editable by Host, Read-only for Clients) */}
            <div className="flex items-center justify-between text-xs px-1">
              <span className="font-bold text-[#f4dfb6]">סוג לוח:</span>
              {networkMode === 'host' ? (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBoardMode('balanced')}
                    className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
                      boardMode === 'balanced'
                        ? 'bg-[#b87414]/50 border-[#f2b84b] text-white'
                        : 'bg-[#24160c] border-[#75685a]/60 text-white/65'
                    }`}
                  >
                    מאוזן
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoardMode('random')}
                    className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
                      boardMode === 'random'
                        ? 'bg-[#b87414]/50 border-[#f2b84b] text-white'
                        : 'bg-[#24160c] border-[#75685a]/60 text-white/65'
                    }`}
                  >
                    אקראי
                  </button>
                </div>
              ) : (
                <span className="font-extrabold text-[#ffd866]">
                  {boardMode === 'balanced' ? 'מאוזן' : 'אקראי'}
                </span>
              )}
            </div>

            {/* Lobby Actions */}
            <div className="flex flex-col gap-2 pt-1">
              {networkMode === 'host' ? (
                <WoodButton
                  variant="green"
                  size="lg"
                  className="w-full py-2.5 text-lg"
                  onClick={startOnlineGame}
                >
                  התחל משחק אונליין!
                </WoodButton>
              ) : (
                <div className="rounded-lg bg-black/30 border border-[#75685a]/50 py-2.5 px-3 text-center text-sm font-bold text-[#ffd866] animate-pulse">
                  ממתין למארח להתחיל את המשחק...
                </div>
              )}
              <WoodButton
                variant="red"
                size="md"
                className="w-full"
                onClick={leaveOnlineRoom}
              >
                עזוב חדר
              </WoodButton>
            </div>
          </div>
        )}
      </WoodPanel>
    </div>
  );
};
