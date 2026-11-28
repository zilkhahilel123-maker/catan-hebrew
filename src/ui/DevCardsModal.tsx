import React, { useId, useState } from 'react';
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

const DEV_CARD_ACCENTS: Record<
  DevCardType,
  { ribbonBg: string; badgeText: string }
> = {
  knight: {
    ribbonBg: 'from-[#6b1915] to-[#3f0d0b]',
    badgeText: 'אביר',
  },
  victory_point: {
    ribbonBg: 'from-[#1f5c2e] to-[#11381b]',
    badgeText: 'נקודה',
  },
  road_building: {
    ribbonBg: 'from-[#7a4b16] to-[#4a2b09]',
    badgeText: 'פיתוח',
  },
  year_of_plenty: {
    ribbonBg: 'from-[#8c5a0b] to-[#543404]',
    badgeText: 'פיתוח',
  },
  monopoly: {
    ribbonBg: 'from-[#4d236b] to-[#2c1240]',
    badgeText: 'פיתוח',
  },
};

const DevCardHeaderArt: React.FC<{ type: DevCardType }> = ({ type }) => {
  const uid = `devart-${type}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (type === 'knight') {
    return (
      <svg
        viewBox="0 0 220 76"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3c1b22" />
            <stop offset="55%" stopColor="#7b2b27" />
            <stop offset="100%" stopColor="#d97f3e" />
          </linearGradient>
          <linearGradient id={`${uid}-steel`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f1f5f9" />
            <stop offset="55%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
        </defs>
        <rect width="220" height="76" fill={`url(#${uid}-sky)`} />
        {/* Castle battlements silhouette */}
        <path
          d="M0 76 V48 H18 V38 H28 V48 H42 V34 H58 V48 H84 V56 H136 V46 H160 V34 H176 V46 H194 V38 H206 V46 H220 V76 Z"
          fill="#241214"
          opacity="0.72"
        />
        {/* Crossed swords behind shield */}
        <line x1="78" y1="62" x2="142" y2="16" stroke="#cbd5e1" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="142" y1="62" x2="78" y2="16" stroke="#94a3b8" strokeWidth="3.5" strokeLinecap="round" />
        {/* Heraldic Shield & Knight Crest */}
        <path
          d="M93 16 H127 V40 C127 53 110 62 110 62 C110 62 93 53 93 40 Z"
          fill="#991b1b"
          stroke="#f3cf76"
          strokeWidth="2.2"
        />
        <path
          d="M110 18 V59 M95 36 H125"
          stroke="#f3cf76"
          strokeWidth="1.8"
          opacity="0.85"
        />
        {/* Knight Helm in foreground */}
        <g transform="translate(97 18) scale(0.8)">
          <path d="M15 4 L19 0 L24 4.5 L20 6 Z" fill="#ef4444" stroke="#450a0a" strokeWidth="1.2" />
          <path
            d="M8 27 L24 27 L22 17 L25 11 C25 5.5 19.5 3 14 4 C9.5 5 7.5 9.5 8.5 14 L11 17 L8 27 Z"
            fill={`url(#${uid}-steel)`}
            stroke="#0f172a"
            strokeWidth="1.7"
          />
          <path d="M11.5 12.5 L20.5 12.5" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (type === 'victory_point') {
    return (
      <svg
        viewBox="0 0 220 76"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1c446b" />
            <stop offset="55%" stopColor="#2c7050" />
            <stop offset="100%" stopColor="#e6c465" />
          </linearGradient>
          <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff3b0" />
            <stop offset="55%" stopColor="#f2b84b" />
            <stop offset="100%" stopColor="#9c620a" />
          </linearGradient>
        </defs>
        <rect width="220" height="76" fill={`url(#${uid}-sky)`} />
        {/* Sunbeams */}
        <polygon points="110,6 40,76 80,76" fill="#fff3b0" opacity="0.16" />
        <polygon points="110,6 140,76 180,76" fill="#fff3b0" opacity="0.16" />
        {/* Cathedral / Citadel Silhouette */}
        <path
          d="M25 76 V46 H48 V32 L62 20 L76 32 V46 H92 V26 L110 10 L128 26 V46 H144 V32 L158 20 L172 32 V46 H195 V76 Z"
          fill="#263d2c"
          opacity="0.72"
        />
        {/* Golden Laurel Wreath */}
        <path
          d="M84 56 C74 46 74 28 88 20 M136 56 C146 46 146 28 132 20"
          stroke="#b8e07c"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
        {/* Gleaming Golden Chalice */}
        <path
          d="M97 22 H123 V36 C123 44 117 49 110 49 C103 49 97 44 97 36 Z"
          fill={`url(#${uid}-gold)`}
          stroke="#543304"
          strokeWidth="1.8"
        />
        <path d="M97 26 H91 C91 34 94 37 97 37" stroke="#f2b84b" strokeWidth="2.2" fill="none" />
        <path d="M123 26 H129 C129 34 126 37 123 37" stroke="#f2b84b" strokeWidth="2.2" fill="none" />
        <rect x="107" y="49" width="6" height="8" fill="#d4951e" />
        <rect x="99" y="57" width="22" height="5" rx="2" fill="#825108" stroke="#472a02" strokeWidth="1.3" />
      </svg>
    );
  }

  if (type === 'road_building') {
    return (
      <svg
        viewBox="0 0 220 76"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4c91cc" />
            <stop offset="65%" stopColor="#9ed5ed" />
            <stop offset="100%" stopColor="#f5dfa2" />
          </linearGradient>
        </defs>
        <rect width="220" height="76" fill={`url(#${uid}-sky)`} />
        {/* Rolling green hills */}
        <path d="M0 44 Q55 24 115 40 T220 34 L220 76 L0 76 Z" fill="#4f9431" />
        <path d="M0 54 Q75 38 155 52 T220 48 L220 76 L0 76 Z" fill="#3a7523" />
        {/* Distant stone watchtower */}
        <rect x="150" y="22" width="16" height="22" fill="#9a8b77" stroke="#3c3024" strokeWidth="1.3" />
        <polygon points="148,22 158,13 168,22" fill="#a82c22" stroke="#3c3024" strokeWidth="1.3" />
        {/* Winding cobblestone road */}
        <path
          d="M72 76 C84 58 118 54 134 44 C144 38 152 38 156 44 C146 52 126 60 116 76 Z"
          fill="#d6c5a3"
          stroke="#5e492e"
          strokeWidth="1.5"
        />
        {/* Wooden & red road markers */}
        <polygon points="48,65 82,45 90,50 56,70" fill="#c9362b" stroke="#47100b" strokeWidth="1.6" />
        <polygon points="128,60 162,40 170,45 136,65" fill="#d9463b" stroke="#47100b" strokeWidth="1.6" />
      </svg>
    );
  }

  if (type === 'year_of_plenty') {
    return (
      <svg
        viewBox="0 0 220 76"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c45123" />
            <stop offset="55%" stopColor="#f0a83e" />
            <stop offset="100%" stopColor="#ffe794" />
          </linearGradient>
        </defs>
        <rect width="220" height="76" fill={`url(#${uid}-sky)`} />
        <circle cx="110" cy="36" r="22" fill="#fff2ab" opacity="0.65" />
        {/* Golden harvest fields */}
        <path d="M0 48 Q60 36 125 46 T220 42 L220 76 L0 76 Z" fill="#c98414" />
        <path d="M0 58 Q110 48 220 58 L220 76 L0 76 Z" fill="#8f580a" />
        {/* Overflowing wooden harvest crate */}
        <g transform="translate(76 26)">
          {/* Wheat sheaves sticking out */}
          <ellipse cx="18" cy="14" rx="10" ry="5" transform="rotate(-25 18 14)" fill="#ffd859" stroke="#7c4f05" strokeWidth="1.2" />
          <ellipse cx="50" cy="14" rx="10" ry="5" transform="rotate(25 50 14)" fill="#f7c438" stroke="#7c4f05" strokeWidth="1.2" />
          {/* Timber & Ore gems */}
          <circle cx="28" cy="18" r="6" fill="#4aa844" stroke="#1d4f1a" strokeWidth="1.2" />
          <polygon points="34,10 43,18 35,24 28,18" fill="#7ce5ff" stroke="#18495c" strokeWidth="1.2" />
          <circle cx="42" cy="18" r="5.5" fill="#e0583b" stroke="#5c1b0e" strokeWidth="1.2" />
          {/* Crate */}
          <rect x="12" y="20" width="44" height="22" rx="2.5" fill="#7d4a20" stroke="#361d09" strokeWidth="1.8" />
          <line x1="12" y1="28" x2="56" y2="28" stroke="#4f2d11" strokeWidth="1.5" />
          <line x1="12" y1="35" x2="56" y2="35" stroke="#4f2d11" strokeWidth="1.5" />
        </g>
      </svg>
    );
  }

  // monopoly
  return (
    <svg
      viewBox="0 0 220 76"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full block"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#26133d" />
          <stop offset="55%" stopColor="#532578" />
          <stop offset="100%" stopColor="#94569e" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff0a6" />
          <stop offset="100%" stopColor="#bd7c11" />
        </linearGradient>
      </defs>
      <rect width="220" height="76" fill={`url(#${uid}-sky)`} />
      <circle cx="110" cy="38" r="28" fill="#f7c948" opacity="0.14" />
      {/* Merchant Treasury Scales */}
      <line x1="110" y1="14" x2="110" y2="60" stroke={`url(#${uid}-gold)`} strokeWidth="3.2" strokeLinecap="round" />
      <rect x="94" y="58" width="32" height="5" rx="2" fill={`url(#${uid}-gold)`} stroke="#4a2e04" strokeWidth="1.2" />
      <line x1="76" y1="22" x2="144" y2="22" stroke={`url(#${uid}-gold)`} strokeWidth="2.8" strokeLinecap="round" />
      {/* Scale pans & gold coin stacks */}
      <path d="M76 22 L66 42 M76 22 L86 42" stroke="#e6ba5c" strokeWidth="1.3" />
      <path d="M63 42 Q76 50 89 42 Z" fill={`url(#${uid}-gold)`} stroke="#4a2e04" strokeWidth="1.1" />
      <path d="M144 22 L134 42 M144 22 L154 42" stroke="#e6ba5c" strokeWidth="1.3" />
      <path d="M131 42 Q144 50 157 42 Z" fill={`url(#${uid}-gold)`} stroke="#4a2e04" strokeWidth="1.1" />
      {/* Crown crest at top */}
      <polygon points="101,15 104,7 110,12 116,7 119,15" fill="#ffe27a" stroke="#5c3904" strokeWidth="1" />
    </svg>
  );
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {human.devCards.map((card) => {
                const blocked = getBlockedReason(card.type, card.boughtOnTurn);
                const playable = card.type !== 'victory_point' && blocked === null;
                const accent = DEV_CARD_ACCENTS[card.type];

                return (
                  <div
                    key={card.id}
                    className="rounded-xl p-[2.5px] bg-gradient-to-b from-[#54361b] via-[#35200e] to-[#1d0f05] border-2 border-[#d4a44e]/90 shadow-[0_6px_14px_rgba(0,0,0,0.5)] flex flex-col"
                  >
                    <ParchmentCard className="flex-1 p-0 border border-[#8e6731]/70 rounded-[9px] overflow-hidden flex flex-col justify-between">
                      {/* Ornate Header Artwork + Antique-Gold Title Banner */}
                      <div className="relative h-20 w-full border-b-2 border-[#c99842]/85 overflow-hidden bg-[#1e1208]">
                        <DevCardHeaderArt type={card.type} />
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            boxShadow: 'inset 0 0 14px rgba(0,0,0,0.48)',
                          }}
                        />
                        {/* Corner gold rivets */}
                        <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#ffe396] border border-[#593a12]" />
                        <span className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-[#ffe396] border border-[#593a12]" />

                        {/* Card Emblem Badge */}
                        <div className="absolute top-1.5 left-3 rounded-full bg-black/55 border border-[#e7be6a]/80 p-1 shadow">
                          {card.type === 'knight' ? (
                            <KnightSvg size={20} />
                          ) : card.type === 'victory_point' ? (
                            <TrophySvg size={20} />
                          ) : (
                            <DevCardSvg size={20} />
                          )}
                        </div>

                        {/* Title Ribbon */}
                        <div
                          className={`absolute bottom-0 inset-x-0 px-3 py-1 bg-gradient-to-r ${accent.ribbonBg} border-t border-[#e7be6a]/80 flex items-center justify-between`}
                        >
                          <h3
                            className="text-base font-black text-[#fff3d1] leading-tight"
                            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.9)' }}
                          >
                            {DEV_CARD_LABELS_HE[card.type]}
                          </h3>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-black/35 border border-[#e7be6a]/60 text-[#ffe69e]">
                            {accent.badgeText}
                          </span>
                        </div>
                      </div>

                      {/* Card Body & Controls */}
                      <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                        <p className="text-xs text-[#4a341b] font-semibold leading-snug">
                          {DEV_CARD_DESCRIPTIONS[card.type]}
                        </p>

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
                      </div>
                    </ParchmentCard>
                  </div>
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
