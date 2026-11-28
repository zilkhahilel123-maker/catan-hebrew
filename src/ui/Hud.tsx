import React, { useState } from 'react';
import {
  BUILD_COSTS,
  PLAYER_HEX_COLORS,
  RESOURCE_LABELS_HE,
  RESOURCE_TYPES,
  TERRAIN_LABELS_HE,
} from '../engine/types';
import {
  getPlayerTradeRatios,
  getPlayerVP,
  getTotalResources,
  useGameStore,
} from '../store/gameStore';
import { GameLog } from './GameLog';
import {
  DevCardSvg,
  DiceFaceSvg,
  KnightSvg,
  ResourceCard,
  ResourceIcon,
  RoadSvg,
  WoodSvg,
} from './components/ResourceIcon';
import { WoodButton, WoodPanel } from './components/WoodPanel';
import { getTokenDotsCount, isFemalePlayer, isHighProbToken } from './hebrew';

export const Hud: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const players = useGameStore((s) => s.players);
  const currentPlayerIndex = useGameStore((s) => s.currentPlayerIndex);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const networkMode = useGameStore((s) => s.networkMode);
  const roomCode = useGameStore((s) => s.roomCode);
  const hostDisconnected = useGameStore((s) => s.hostDisconnected);
  const dice = useGameStore((s) => s.dice);
  const pendingBuildMode = useGameStore((s) => s.pendingBuildMode);
  const roadBuildingRoadsLeft = useGameStore((s) => s.roadBuildingRoadsLeft);
  const longestRoadPlayerId = useGameStore((s) => s.longestRoadPlayerId);
  const largestArmyPlayerId = useGameStore((s) => s.largestArmyPlayerId);
  const bank = useGameStore((s) => s.bank);
  const devDeck = useGameStore((s) => s.devDeck);
  const isAIThinking = useGameStore((s) => s.isAIThinking);
  const hoveredHexId = useGameStore((s) => s.hoveredHexId);
  const hexes = useGameStore((s) => s.hexes);
  const robberHexId = useGameStore((s) => s.robberHexId);
  const state = useGameStore((s) => s);

  const rollDice = useGameStore((s) => s.rollDice);
  const endTurn = useGameStore((s) => s.endTurn);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const setPendingBuildMode = useGameStore((s) => s.setPendingBuildMode);
  const resetToMenu = useGameStore((s) => s.resetToMenu);
  const triggerCameraReset = useGameStore((s) => s.triggerCameraReset);

  const [logOpen, setLogOpen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [sidebarPopover, setSidebarPopover] = useState<
    'none' | 'resources' | 'costs'
  >('none');

  if (phase === 'MENU') return null;

  const human = players[localPlayerId] ?? players[0];
  const activePlayer = players[currentPlayerIndex];
  const isHumanTurn =
    currentPlayerIndex === localPlayerId &&
    phase !== 'GAME_OVER' &&
    !human?.isAI;
  const ratios = getPlayerTradeRatios(state, human.id);
  const hoveredHex = hoveredHexId
    ? hexes.find((h) => h.id === hoveredHexId) ?? null
    : null;

  const handleCopyInvite = () => {
    if (!roomCode) return;
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    navigator.clipboard?.writeText(url.toString());
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const getPhasePrompt = (): string => {
    if (phase === 'GAME_OVER') return 'המשחק הסתיים!';
    if (phase === 'DISCARD') {
      const discardId = state.discardQueue[0];
      const p = players[discardId];
      return discardId !== localPlayerId && p
        ? `${p.name} ${isFemalePlayer(p.name) ? 'משליכה' : 'משליך'} קלפים...`
        : 'הוטל 7! עליך להשליך חצי מהקלפים שבידך';
    }
    if (!isHumanTurn) {
      const thinkingWord = isFemalePlayer(activePlayer?.name) ? 'חושבת' : 'חושב';
      if (activePlayer?.isAI) {
        return `תור ${activePlayer.name}${isAIThinking ? ` — ${thinkingWord}...` : '...'}`;
      }
      return `ממתין לתור ${activePlayer?.name ?? 'יריב'}...`;
    }
    if (pendingBuildMode !== 'none') {
      const targetLabel =
        pendingBuildMode === 'road'
          ? 'דרך'
          : pendingBuildMode === 'settlement'
            ? 'יישוב'
            : 'עיר';
      return `מצב בנייה: בחר מיקום מואר על הלוח לבניית ${targetLabel}`;
    }
    switch (phase) {
      case 'SETUP_SETTLEMENT':
        return 'שלב ההקמה: בחר צומת מואר על הלוח להקמת יישוב';
      case 'SETUP_ROAD':
        return 'שלב ההקמה: בחר נתיב סמוך ליישוב לסלילת דרך';
      case 'PRE_ROLL':
        return 'תורך! הטל קוביות (או הפעל קלף אביר)';
      case 'MOVE_ROBBER':
        return 'בחר משבצת יבשה אחרת להזזת השודד';
      case 'STEAL_CARD':
        return 'בחר יריב לגניבת קלף משאב';
      case 'ROAD_BUILDING':
        return `סלילת דרכים: בחר עוד ${roadBuildingRoadsLeft} דרכים בחינם על הלוח`;
      case 'MAIN_TURN':
        return 'תורך — לחץ על הלוח לבנייה, סחור או סיים תור';
      default:
        return '';
    }
  };

  const canRoll = isHumanTurn && phase === 'PRE_ROLL';
  const canTrade = isHumanTurn && phase === 'MAIN_TURN';
  const canEndTurn = isHumanTurn && phase === 'MAIN_TURN';

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden"
    >
      {/* TOP-LEFT: Golden Logo Plaque + Quick Utility Bar */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 pointer-events-auto flex flex-col items-start gap-2">
        <WoodPanel className="px-4 py-1.5 sm:px-5 sm:py-2 flex items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-black tracking-wide text-[#f2b84b] gold-text-shadow leading-none">
            קאטאן
          </h1>
        </WoodPanel>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={resetToMenu}
            title="חזרה לתפריט הראשי"
            className="wood-panel rounded-lg px-2.5 py-1 text-xs font-bold text-[#f4dfb6] hover:brightness-125 cursor-pointer"
          >
            תפריט
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('rules')}
            title="חוקי המשחק"
            className="wood-panel rounded-lg px-2.5 py-1 text-xs font-bold text-[#f4dfb6] hover:brightness-125 cursor-pointer"
          >
            חוקים
          </button>
          <button
            type="button"
            onClick={triggerCameraReset}
            title="איפוס זווית מצלמה"
            className="wood-panel rounded-lg px-2.5 py-1 text-xs font-bold text-[#f4dfb6] hover:brightness-125 cursor-pointer"
          >
            מצלמה
          </button>
        </div>

        {networkMode !== 'offline' && roomCode && (
          <WoodPanel className="px-2.5 py-1.5 flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-[#52b848] animate-pulse" />
            <span className="font-extrabold text-[#fff4dc]">
              חדר: <span className="text-[#ffd866] tracking-wider">{roomCode}</span>
            </span>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="px-2 py-0.5 rounded bg-[#24160c] border border-[#75685a] text-[11px] font-bold text-[#f4dfb6] hover:border-[#f2b84b] cursor-pointer"
            >
              {copiedInvite ? 'הועתק! ✅' : 'העתק קישור'}
            </button>
          </WoodPanel>
        )}
      </div>

      {/* Host Disconnected Banner */}
      {hostDisconnected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 pointer-events-auto p-4">
          <WoodPanel title="החיבור נותק" className="w-full max-w-sm p-5 flex flex-col items-center gap-3 text-center">
            <p className="text-sm font-bold text-[#ff8787]">
              המארח סגר את החדר או התנתק מהמשחק.
            </p>
            <WoodButton variant="green" size="md" onClick={resetToMenu}>
              חזרה לתפריט הראשי
            </WoodButton>
          </WoodPanel>
        </div>
      )}

      {/* TOP-CENTER: Phase Instruction Banner + Dice Result Badge */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 max-w-[92vw] sm:max-w-lg pointer-events-none">
        <div className="pointer-events-auto wood-panel rounded-full px-4 py-1.5 flex items-center gap-3 shadow-lg">
          <span className="text-xs sm:text-sm font-extrabold text-[#fff4dc] text-center">
            {getPhasePrompt()}
          </span>
          {pendingBuildMode !== 'none' && (
            <WoodButton
              variant="red"
              size="sm"
              className="px-2.5 py-0.5 text-xs"
              onClick={() => setPendingBuildMode('none')}
            >
              ביטול
            </WoodButton>
          )}
        </div>

        {dice && (
          <div className="pointer-events-auto wood-panel rounded-xl px-3 py-1.5 flex items-center gap-2.5 shadow-md">
            <DiceFaceSvg value={dice.d1} size={28} rolling={dice.rolling} />
            <DiceFaceSvg value={dice.d2} size={28} rolling={dice.rolling} />
            <div className="h-6 w-[1px] bg-[#75685a]/60" />
            <span
              className={`text-lg font-black ${
                dice.total === 7 ? 'text-[#ff7b73]' : 'text-[#ffd866]'
              }`}
            >
              {dice.total}
            </span>
          </div>
        )}

        {hoveredHex && (
          <div className="pointer-events-none wood-panel rounded-xl px-3 py-1 flex items-center gap-2 shadow-md text-xs font-extrabold">
            {hoveredHex.terrain !== 'desert' ? (
              <ResourceIcon resource={hoveredHex.terrain} size={18} />
            ) : (
              <span>🏜️</span>
            )}
            <span className="text-[#fff4dc]">
              {TERRAIN_LABELS_HE[hoveredHex.terrain]}
              {hoveredHex.terrain !== 'desert'
                ? ` · ${RESOURCE_LABELS_HE[hoveredHex.terrain]}`
                : ' · ללא ייצור'}
            </span>
            {hoveredHex.numberToken !== null && (
              <span
                className={`px-1.5 py-0.2 rounded bg-black/40 font-black ${
                  isHighProbToken(hoveredHex.numberToken)
                    ? 'text-[#ff7b73]'
                    : 'text-[#ffd866]'
                }`}
              >
                {hoveredHex.numberToken}{' '}
                <span className="text-[10px] tracking-tighter">
                  {'•'.repeat(getTokenDotsCount(hoveredHex.numberToken))}
                </span>
              </span>
            )}
            {hoveredHex.id === robberHexId && (
              <span className="text-[#ff8787] font-black">
                · נחסם ע&quot;י השודד
              </span>
            )}
          </div>
        )}
      </div>

      {/* TOP-RIGHT: 4-Player Scoreboard + Prominent "תורך!" Badge beside it */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex items-start gap-2 pointer-events-auto">
        {/* Turn Badge sitting just to the left of the scoreboard (matching Image 2) */}
        <WoodPanel
          className={`px-3 py-1.5 sm:px-3.5 sm:py-2 mt-0.5 transition-all ${
            isHumanTurn
              ? 'border-[#f2b84b] ring-2 ring-[#f2b84b]/60'
              : 'opacity-90'
          }`}
        >
          {isHumanTurn ? (
            <span
              className="text-base sm:text-lg font-black text-[#df4b42] tracking-wide"
              style={{ textShadow: '0 1px 0 #1f0e07, 0 0 8px rgba(242,184,75,0.45)' }}
            >
              תורך!
            </span>
          ) : (
            <span className="text-xs sm:text-sm font-bold text-[#e8d5b5]">
              תור {activePlayer?.name}
            </span>
          )}
        </WoodPanel>

        {/* Scoreboard Panel */}
        <WoodPanel className="w-56 sm:w-64 overflow-hidden">
          <div className="flex flex-col divide-y divide-[#75685a]/45">
            {players.map((p) => {
              const isCurrent = p.id === currentPlayerIndex && phase !== 'GAME_OVER';
              const vp = getPlayerVP(state, p.id, p.id === localPlayerId);
              const cardsCount = getTotalResources(p.resources);
              const hasLongestRoad = longestRoadPlayerId === p.id;
              const hasLargestArmy = largestArmyPlayerId === p.id;

              return (
                <div
                  key={p.id}
                  className={`px-2.5 py-1.5 flex flex-col gap-0.5 transition-colors ${
                    isCurrent ? 'bg-[#b87414]/25' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-extrabold">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-4 h-4 rounded-full shrink-0 border-2 border-[#fff3d6]/90 ring-1 ring-black/80"
                        style={{
                          backgroundColor: PLAYER_HEX_COLORS[p.color],
                          boxShadow: `0 0 9px ${PLAYER_HEX_COLORS[p.color]}cc, inset 0 2px 3px rgba(255,255,255,0.48), inset 0 -2px 3px rgba(0,0,0,0.45)`,
                        }}
                      />
                      <span className="truncate text-[#fff4dc]">
                        {p.name} - {vp.total} נק׳
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#e8d5b5] shrink-0">
                      <span title="קלפי משאב ביד">🃏{cardsCount}</span>
                      <span title="אבירים שהופעלו">⚔️{p.playedKnights}</span>
                    </div>
                  </div>

                  {(hasLongestRoad || hasLargestArmy) && (
                    <div className="flex items-center gap-1.5 pr-5">
                      {hasLongestRoad && (
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#2a7122]/80 border border-[#88dc7c]/60 text-[#d3f9d8]">
                          דרך ארוכה +2
                        </span>
                      )}
                      {hasLargestArmy && (
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#8f1d16]/80 border border-[#f28b84]/60 text-[#ffe3e3]">
                          צבא גדול +2
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </WoodPanel>
      </div>

      {/* LEFT SIDE: Vertical Beveled Wooden Sidebar (matching Image 2) */}
      <div className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 flex items-center gap-2.5 pointer-events-auto">
        <WoodPanel className="p-1.5 flex flex-col gap-2">
          {/* 1. Resource / Bank & Harbors Overview */}
          <button
            type="button"
            onClick={() =>
              setSidebarPopover((cur) =>
                cur === 'resources' ? 'none' : 'resources'
              )
            }
            title="סקירת משאבים, קופת הבנק ויחסי נמלים"
            className={`w-11 h-11 rounded-lg border-2 flex items-center justify-center transition-all cursor-pointer ${
              sidebarPopover === 'resources'
                ? 'bg-[#b87414]/45 border-[#f2b84b]'
                : 'bg-[#2a1b10] border-[#75685a]/80 hover:border-[#f2b84b]'
            }`}
          >
            <WoodSvg size={28} />
          </button>

          {/* 2. Dev Cards Button with Badge Count */}
          <button
            type="button"
            onClick={() => setActiveModal('dev_cards')}
            title="קלפי פיתוח"
            className="relative w-11 h-11 rounded-lg border-2 bg-[#2a1b10] border-[#75685a]/80 hover:border-[#f2b84b] flex items-center justify-center transition-all cursor-pointer"
          >
            <DevCardSvg size={28} />
            <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#c92a2a] border border-[#ffd866] text-[11px] font-black text-white flex items-center justify-center shadow">
              {human.devCards.length}
            </span>
          </button>

          {/* 3. Build Costs Reference */}
          <button
            type="button"
            onClick={() =>
              setSidebarPopover((cur) => (cur === 'costs' ? 'none' : 'costs'))
            }
            title="מחירי בנייה"
            className={`w-11 h-11 rounded-lg border-2 flex items-center justify-center transition-all cursor-pointer ${
              sidebarPopover === 'costs'
                ? 'bg-[#b87414]/45 border-[#f2b84b]'
                : 'bg-[#2a1b10] border-[#75685a]/80 hover:border-[#f2b84b]'
            }`}
          >
            <RoadSvg size={28} />
          </button>

          {/* 4. Game Log Toggle */}
          <button
            type="button"
            onClick={() => setLogOpen((o) => !o)}
            title="יומן משחק"
            className={`w-11 h-11 rounded-lg border-2 flex items-center justify-center transition-all cursor-pointer ${
              logOpen
                ? 'bg-[#b87414]/45 border-[#f2b84b]'
                : 'bg-[#2a1b10] border-[#75685a]/80 hover:border-[#f2b84b]'
            }`}
          >
            <KnightSvg size={24} />
          </button>
        </WoodPanel>

        {/* Popover for Resource / Bank Overview or Build Costs */}
        {sidebarPopover === 'resources' && (
          <WoodPanel className="p-3 w-56 flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between border-b border-[#75685a]/50 pb-1">
              <span className="font-black text-[#f2b84b]">קופת הבנק ונמלים</span>
              <button
                type="button"
                onClick={() => setSidebarPopover('none')}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            {RESOURCE_TYPES.map((r) => (
              <div key={r} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold">
                  <ResourceIcon resource={r} size={18} />
                  {RESOURCE_LABELS_HE[r]}
                </span>
                <span className="text-[#e8d5b5]">
                  קופה: {bank[r]} · יחס: {ratios[r]}:1
                </span>
              </div>
            ))}
            <div className="pt-1 border-t border-[#75685a]/40 text-white/80 flex justify-between">
              <span>קלפי פיתוח בקופה:</span>
              <span className="font-bold">{devDeck.length}</span>
            </div>
          </WoodPanel>
        )}

        {sidebarPopover === 'costs' && (
          <WoodPanel className="p-3 w-60 flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between border-b border-[#75685a]/50 pb-1">
              <span className="font-black text-[#f2b84b]">מחירי בנייה</span>
              <button
                type="button"
                onClick={() => setSidebarPopover('none')}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            {[
              { label: 'דרך', cost: BUILD_COSTS.road },
              { label: 'יישוב (+1 נק׳)', cost: BUILD_COSTS.settlement },
              { label: 'עיר (+2 נק׳)', cost: BUILD_COSTS.city },
              { label: 'קלף פיתוח', cost: BUILD_COSTS.devCard },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2 bg-black/20 rounded px-2 py-1"
              >
                <span className="font-bold text-[#fff4dc]">{row.label}</span>
                <div className="flex items-center gap-1.5">
                  {RESOURCE_TYPES.filter((r) => row.cost[r] > 0).map((r) => (
                    <span key={r} className="flex items-center gap-0.5 font-bold">
                      {row.cost[r]}
                      <ResourceIcon resource={r} size={16} />
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </WoodPanel>
        )}
      </div>

      {/* BOTTOM-LEFT: Collapsible Game Log (above Resources) + "המשאבים שלי" */}
      <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 flex flex-col items-start gap-2 pointer-events-auto">
        <GameLog open={logOpen} onClose={() => setLogOpen(false)} />

        <WoodPanel className="p-2.5 sm:p-3 flex flex-col items-center gap-2 border-[#d4a44e]/85 ring-1 ring-[#ffd866]/25 shadow-[0_10px_28px_rgba(0,0,0,0.65)]">
          <div className="w-full flex items-center justify-between px-1 pb-1 border-b border-[#d4a44e]/35">
            <span className="text-sm sm:text-base font-black text-[#fff4dc]">
              המשאבים שלי
            </span>
            <span className="text-xs font-bold text-[#e8d5b5]">
              סה״כ: {getTotalResources(human.resources)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {RESOURCE_TYPES.map((res) => (
              <ResourceCard
                key={res}
                resource={res}
                count={human.resources[res]}
              />
            ))}
          </div>
        </WoodPanel>
      </div>

      {/* BOTTOM-RIGHT: Large Beveled Action Buttons */}
      <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 flex flex-col gap-2 w-48 sm:w-56 pointer-events-auto">
        <WoodButton
          variant={canRoll ? 'green' : 'wood'}
          size="lg"
          disabled={!canRoll}
          onClick={rollDice}
          className={`w-full py-2.5 text-lg sm:text-xl ${
            canRoll ? 'ring-2 ring-[#ffe066]' : ''
          }`}
        >
          הטל קוביות!
        </WoodButton>

        <div className="grid grid-cols-2 gap-2">
          <WoodButton
            variant="wood"
            size="md"
            onClick={() => setActiveModal('dev_cards')}
            title="צפה בקלפי הפיתוח שלך או רכוש קלף חדש"
            className="relative w-full py-2 text-sm sm:text-base px-2"
          >
            <span>קלפי פיתוח</span>
            <span className="min-w-[20px] h-5 px-1 rounded-full bg-[#c92a2a] border border-[#ffd866] text-[11px] font-black text-white inline-flex items-center justify-center shadow">
              {human.devCards.length}
            </span>
          </WoodButton>
          <WoodButton
            variant="wood"
            size="md"
            disabled={!canTrade}
            title={
              !canTrade
                ? isHumanTurn && phase === 'PRE_ROLL'
                  ? 'יש להטיל קוביות לפני המסחר'
                  : 'מסחר אפשרי רק בתורך לאחר הטלת הקוביות'
                : 'מסחר עם שחקנים, הבנק והנמלים'
            }
            onClick={() => setActiveModal('trade')}
            className="w-full py-2 text-base"
          >
            מסחר
          </WoodButton>
        </div>

        <WoodButton
          variant={canEndTurn ? 'amber' : 'wood'}
          size="lg"
          disabled={!canEndTurn}
          onClick={endTurn}
          className="w-full py-2.5 text-lg sm:text-xl"
        >
          סיום תור
        </WoodButton>
      </div>
    </div>
  );
};
