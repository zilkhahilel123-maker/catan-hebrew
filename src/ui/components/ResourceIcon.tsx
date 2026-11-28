import React, { useId } from 'react';
import { RESOURCE_LABELS_HE, ResourceType } from '../../engine/types';

interface IconProps {
  className?: string;
  size?: number;
}

function useSvgUid(prefix: string): string {
  const raw = useId();
  return `${prefix}-${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

export const WoodSvg: React.FC<IconProps> = ({ className = '', size = 28 }) => {
  const uid = useSvgUid('wood');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-g1`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#5bd155" />
          <stop offset="100%" stopColor="#1e6b22" />
        </linearGradient>
        <linearGradient id={`${uid}-trunk`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7a461e" />
          <stop offset="100%" stopColor="#42230c" />
        </linearGradient>
      </defs>
      <rect
        x="16.5"
        y="28.5"
        width="7"
        height="8.5"
        rx="1.2"
        fill={`url(#${uid}-trunk)`}
        stroke="#261205"
        strokeWidth="1.4"
      />
      <polygon
        points="20,4 31,17 9,17"
        fill={`url(#${uid}-g1)`}
        stroke="#133d15"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <polygon
        points="20,10 33,24 7,24"
        fill={`url(#${uid}-g1)`}
        stroke="#133d15"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <polygon
        points="20,16 35,31 5,31"
        fill={`url(#${uid}-g1)`}
        stroke="#133d15"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <polygon points="20,4.5 25,16.5 20,16.5" fill="rgba(255,250,200,0.26)" />
      <polygon points="20,11 26.5,23.5 20,23.5" fill="rgba(255,250,200,0.18)" />
    </svg>
  );
};

export const BrickSvg: React.FC<IconProps> = ({ className = '', size = 28 }) => {
  const uid = useSvgUid('brick');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-b1`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#eb6b48" />
          <stop offset="100%" stopColor="#a6321a" />
        </linearGradient>
        <linearGradient id={`${uid}-b2`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d85233" />
          <stop offset="100%" stopColor="#8c2612" />
        </linearGradient>
      </defs>
      {/* Bottom row */}
      <rect
        x="4"
        y="23"
        width="15"
        height="9"
        rx="1.5"
        fill={`url(#${uid}-b2)`}
        stroke="#4f160b"
        strokeWidth="1.4"
      />
      <rect
        x="21"
        y="23"
        width="15"
        height="9"
        rx="1.5"
        fill={`url(#${uid}-b2)`}
        stroke="#4f160b"
        strokeWidth="1.4"
      />
      {/* Top brick */}
      <rect
        x="12"
        y="11"
        width="16"
        height="9"
        rx="1.5"
        fill={`url(#${uid}-b1)`}
        stroke="#4f160b"
        strokeWidth="1.4"
      />
      <line
        x1="14"
        y1="13.5"
        x2="26"
        y2="13.5"
        stroke="rgba(255,230,205,0.55)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <line
        x1="6"
        y1="25.5"
        x2="17"
        y2="25.5"
        stroke="rgba(255,230,205,0.4)"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <line
        x1="23"
        y1="25.5"
        x2="34"
        y2="25.5"
        stroke="rgba(255,230,205,0.32)"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
};

export const SheepSvg: React.FC<IconProps> = ({ className = '', size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Legs */}
    <rect x="13" y="27" width="3.5" height="7" rx="1" fill="#3a2f2a" />
    <rect x="24" y="27" width="3.5" height="7" rx="1" fill="#3a2f2a" />
    {/* Fluffy body */}
    <circle cx="15" cy="20" r="6.5" fill="#f5efe0" stroke="#7c6d59" strokeWidth="1.3" />
    <circle cx="22" cy="17.5" r="7" fill="#fffdf8" stroke="#7c6d59" strokeWidth="1.3" />
    <circle cx="27.5" cy="21.5" r="5.5" fill="#f3ebd8" stroke="#7c6d59" strokeWidth="1.3" />
    <circle cx="19.5" cy="23.5" r="6" fill="#fffdf8" />
    <circle cx="23.5" cy="24" r="4.5" fill="#faf4e6" />
    {/* Head */}
    <ellipse cx="10.8" cy="18" rx="4.5" ry="5" fill="#463a33" stroke="#221b17" strokeWidth="1.3" />
    {/* Ears */}
    <ellipse cx="7.4" cy="16" rx="2.5" ry="1.3" transform="rotate(-22 7.4 16)" fill="#463a33" />
    {/* Wool tuft */}
    <circle cx="11.5" cy="13.8" r="2.2" fill="#fffdf8" />
    {/* Eye */}
    <circle cx="9.6" cy="17.2" r="1" fill="#ffffff" />
  </svg>
);

export const WheatSvg: React.FC<IconProps> = ({ className = '', size = 28 }) => {
  const uid = useSvgUid('wheat');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-grain`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe77a" />
          <stop offset="100%" stopColor="#d9920e" />
        </linearGradient>
      </defs>
      {/* Stalks */}
      <path d="M20 35 L20 9" stroke="#9e690c" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M20 35 Q13 24 11 13" stroke="#9e690c" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M20 35 Q27 24 29 13" stroke="#9e690c" strokeWidth="1.8" strokeLinecap="round" />
      {/* Grains */}
      {[10, 15, 20, 25].map((y) => (
        <React.Fragment key={y}>
          <ellipse
            cx="17"
            cy={y}
            rx="2.6"
            ry="1.7"
            transform={`rotate(-35 17 ${y})`}
            fill={`url(#${uid}-grain)`}
            stroke="#7c4f04"
            strokeWidth="0.95"
          />
          <ellipse
            cx="23"
            cy={y}
            rx="2.6"
            ry="1.7"
            transform={`rotate(35 23 ${y})`}
            fill={`url(#${uid}-grain)`}
            stroke="#7c4f04"
            strokeWidth="0.95"
          />
        </React.Fragment>
      ))}
      <ellipse
        cx="20"
        cy="6.5"
        rx="2.2"
        ry="3.2"
        fill="#ffe885"
        stroke="#7c4f04"
        strokeWidth="0.95"
      />
    </svg>
  );
};

export const OreSvg: React.FC<IconProps> = ({ className = '', size = 28 }) => {
  const uid = useSvgUid('ore');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-top`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c5cdd6" />
          <stop offset="100%" stopColor="#77808b" />
        </linearGradient>
      </defs>
      <polygon
        points="7,29 12,13 22,8 33,15 35,28 24,33 12,33"
        fill="#707882"
        stroke="#24292e"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon points="12,13 22,8 21,21 12,24" fill={`url(#${uid}-top)`} />
      <polygon points="22,8 33,15 28,24 21,21" fill="#636b74" />
      <polygon points="12,24 21,21 24,33 12,33" fill="#4f565e" />
      <polygon points="21,21 28,24 35,28 24,33" fill="#3c4249" />
      {/* Ore crystal glint */}
      <polygon points="17,15 21,12 22.5,16 18.5,18" fill="#89e5ff" opacity="0.85" />
      <polyline points="14.5,15 21,11.5" stroke="#eef4fa" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
};

export const ResourceIcon: React.FC<{
  resource: ResourceType;
  size?: number;
  className?: string;
}> = ({ resource, size = 28, className = '' }) => {
  switch (resource) {
    case 'wood':
      return <WoodSvg size={size} className={className} />;
    case 'brick':
      return <BrickSvg size={size} className={className} />;
    case 'sheep':
      return <SheepSvg size={size} className={className} />;
    case 'wheat':
      return <WheatSvg size={size} className={className} />;
    case 'ore':
      return <OreSvg size={size} className={className} />;
  }
};

export const RESOURCE_CARD_STYLES: Record<
  ResourceType,
  { bg: string; border: string; badge: string }
> = {
  wood: {
    bg: 'from-[#2e6b2d] via-[#1f4d22] to-[#133216]',
    border: 'border-[#c9a152]',
    badge: 'bg-[#1a3d1c]/90',
  },
  brick: {
    bg: 'from-[#c25433] via-[#8f341c] to-[#5e1f0e]',
    border: 'border-[#d6a45b]',
    badge: 'bg-[#4f190c]/90',
  },
  sheep: {
    bg: 'from-[#71b346] via-[#4d872d] to-[#325b1d]',
    border: 'border-[#dfc175]',
    badge: 'bg-[#2c4a1b]/90',
  },
  wheat: {
    bg: 'from-[#e6b335] via-[#bd8214] to-[#7d5108]',
    border: 'border-[#f3d177]',
    badge: 'bg-[#573806]/90',
  },
  ore: {
    bg: 'from-[#5e6e82] via-[#3e4a59] to-[#262f3b]',
    border: 'border-[#c5b389]',
    badge: 'bg-[#1e242e]/90',
  },
};

const ResourceSceneSvg: React.FC<{ resource: ResourceType }> = ({ resource }) => {
  const uid = useSvgUid(`scene-${resource}`);

  if (resource === 'wood') {
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stopColor="#ffe596" />
            <stop offset="45%" stopColor="#75b762" />
            <stop offset="100%" stopColor="#1b4322" />
          </linearGradient>
          <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff3b8" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#fff3b8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${uid}-floor`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2b5926" />
            <stop offset="100%" stopColor="#162e14" />
          </linearGradient>
        </defs>
        <rect width="100" height="100" fill={`url(#${uid}-sky)`} />
        {/* Sun & golden sunbeams piercing canopy */}
        <circle cx="20" cy="14" r="12" fill="#fff3bd" opacity="0.7" />
        <polygon points="8,0 28,0 64,90 36,90" fill={`url(#${uid}-beam)`} />
        <polygon points="26,0 44,0 88,88 66,88" fill={`url(#${uid}-beam)`} />
        {/* Distant ridge */}
        <path d="M0 54 Q26 42 52 50 T100 46 L100 100 L0 100 Z" fill="#183b1f" />
        {/* Background pines */}
        <polygon points="16,22 28,56 4,56" fill="#1b4923" />
        <polygon points="84,18 98,56 70,56" fill="#194220" />
        <polygon points="52,14 67,52 37,52" fill="#1f5328" />
        {/* Mid-layer lush emerald pines */}
        <polygon points="28,20 43,48 13,48" fill="#296e31" />
        <polygon points="28,33 46,64 10,64" fill="#215c29" />
        <polygon points="28,20 34,48 28,48" fill="#63bd52" opacity="0.45" />
        <polygon points="72,22 88,50 56,50" fill="#27692e" />
        <polygon points="72,35 91,66 53,66" fill="#1e5425" />
        <polygon points="72,22 79,50 72,50" fill="#65bd54" opacity="0.38" />
        {/* Forest floor */}
        <path d="M0 68 Q50 61 100 69 L100 100 L0 100 Z" fill={`url(#${uid}-floor)`} />
        {/* Stacked cut timber logs in foreground */}
        <g stroke="#291407" strokeWidth="1.2">
          {/* Bottom logs */}
          <rect x="20" y="71" width="38" height="10" rx="4" fill="#6e3e1b" />
          <rect x="44" y="71" width="38" height="10" rx="4" fill="#5e3415" />
          <circle cx="22" cy="76" r="4.8" fill="#e6bd7d" />
          <circle cx="22" cy="76" r="2.4" fill="none" stroke="#a66c33" strokeWidth="0.9" />
          <circle cx="80" cy="76" r="4.8" fill="#deb26e" />
          <circle cx="80" cy="76" r="2.4" fill="none" stroke="#9b622b" strokeWidth="0.9" />
          {/* Top stacked log */}
          <rect x="31" y="62" width="38" height="10" rx="4" fill="#824c22" />
          <line x1="36" y1="64.5" x2="64" y2="64.5" stroke="#b37840" strokeWidth="1.2" />
          <circle cx="33" cy="67" r="4.7" fill="#edd09a" />
          <circle cx="33" cy="67" r="2.2" fill="none" stroke="#a66c33" strokeWidth="0.9" />
        </g>
      </svg>
    );
  }

  if (resource === 'brick') {
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#65a8db" />
            <stop offset="55%" stopColor="#eec589" />
            <stop offset="100%" stopColor="#df8b53" />
          </linearGradient>
          <linearGradient id={`${uid}-cliff`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#df7246" />
            <stop offset="100%" stopColor="#8b2d15" />
          </linearGradient>
          <radialGradient id={`${uid}-kiln`} cx="50%" cy="60%" r="55%">
            <stop offset="0%" stopColor="#ffe566" />
            <stop offset="55%" stopColor="#ff7b1c" />
            <stop offset="100%" stopColor="#7a1b08" />
          </radialGradient>
        </defs>
        <rect width="100" height="100" fill={`url(#${uid}-sky)`} />
        {/* Warm sunlit clouds */}
        <ellipse cx="26" cy="18" rx="16" ry="5" fill="#fff3dd" opacity="0.65" />
        <ellipse cx="75" cy="14" rx="14" ry="4" fill="#fff3dd" opacity="0.55" />
        {/* Distant terracotta canyon cliff */}
        <polygon points="0,42 22,28 45,35 72,22 100,34 100,72 0,72" fill="#ba4f2d" />
        <polygon points="22,28 45,35 34,54 12,50" fill="#dc7448" />
        <polygon points="72,22 100,34 100,56 64,50" fill="#9c381c" />
        {/* Mid terraced clay ridge */}
        <path d="M0 54 L36 47 L66 53 L100 45 L100 100 L0 100 Z" fill={`url(#${uid}-cliff)`} />
        {/* Glowing medieval brick kiln */}
        <path d="M62 59 C62 43 84 43 84 59 Z" fill="#6b2312" stroke="#3b1106" strokeWidth="1.2" />
        <path d="M67 59 C67 50 79 50 79 59 Z" fill={`url(#${uid}-kiln)`} />
        {/* Foreground sculpted terracotta brick stack */}
        <g stroke="#4a1408" strokeWidth="1.2">
          {/* Bottom layer */}
          <rect x="10" y="71" width="24" height="11" rx="1.5" fill="#bf3d22" />
          <rect x="35" y="71" width="24" height="11" rx="1.5" fill="#a83219" />
          <rect x="60" y="71" width="24" height="11" rx="1.5" fill="#bf3d22" />
          {/* Middle layer */}
          <rect x="18" y="60" width="24" height="11" rx="1.5" fill="#d94e30" />
          <rect x="43" y="60" width="24" height="11" rx="1.5" fill="#c74124" />
          {/* Top brick */}
          <rect x="29" y="49" width="24" height="11" rx="1.5" fill="#eb6342" />
          <line x1="32" y1="51.8" x2="50" y2="51.8" stroke="#ffb396" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="21" y1="62.8" x2="39" y2="62.8" stroke="#ffa585" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (resource === 'sheep') {
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4c9be3" />
            <stop offset="65%" stopColor="#a9dcf7" />
            <stop offset="100%" stopColor="#f5efc8" />
          </linearGradient>
          <linearGradient id={`${uid}-hill1`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8cd64f" />
            <stop offset="100%" stopColor="#468e28" />
          </linearGradient>
          <linearGradient id={`${uid}-hill2`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6dc23a" />
            <stop offset="100%" stopColor="#2e681b" />
          </linearGradient>
        </defs>
        <rect width="100" height="100" fill={`url(#${uid}-sky)`} />
        {/* Soft clouds */}
        <g fill="#ffffff" opacity="0.86">
          <circle cx="24" cy="18" r="7" />
          <circle cx="32" cy="17" r="9" />
          <circle cx="40" cy="19" r="6" />
          <circle cx="76" cy="21" r="6" />
          <circle cx="84" cy="20" r="7" />
        </g>
        {/* Rolling sunlit hillsides */}
        <path d="M0 48 Q35 34 72 44 T100 42 L100 100 L0 100 Z" fill={`url(#${uid}-hill1)`} />
        <path d="M0 58 Q48 45 100 60 L100 100 L0 100 Z" fill={`url(#${uid}-hill2)`} />
        {/* Wooden paddock fence */}
        <g stroke="#4f2d14" strokeWidth="1">
          <line x1="8" y1="48" x2="92" y2="53" stroke="#855128" strokeWidth="2.2" />
          <line x1="8" y1="54" x2="92" y2="59" stroke="#754520" strokeWidth="2" />
          <rect x="14" y="44" width="3.5" height="15" rx="1" fill="#6b3e1b" />
          <rect x="38" y="46" width="3.5" height="15" rx="1" fill="#6b3e1b" />
          <rect x="64" y="48" width="3.5" height="15" rx="1" fill="#6b3e1b" />
          <rect x="86" y="49" width="3.5" height="15" rx="1" fill="#6b3e1b" />
        </g>
        {/* Distant grazing sheep */}
        <g transform="translate(65 55) scale(0.55)">
          <ellipse cx="14" cy="18" rx="9" ry="7" fill="#fffdf6" stroke="#7b6f5c" strokeWidth="1.5" />
          <circle cx="5" cy="16" r="4" fill="#3c3029" />
        </g>
        {/* Foreground detailed fluffy sheep */}
        <g transform="translate(18 54)">
          <ellipse cx="22" cy="24" rx="15" ry="3.5" fill="rgba(16,44,10,0.35)" />
          <rect x="13" y="18" width="3.2" height="7" rx="1" fill="#3a2d25" />
          <rect x="26" y="18" width="3.2" height="7" rx="1" fill="#3a2d25" />
          <circle cx="15" cy="13" r="6.5" fill="#f7f2e4" stroke="#7a6d5a" strokeWidth="1.2" />
          <circle cx="22" cy="11" r="7.2" fill="#fffdf8" stroke="#7a6d5a" strokeWidth="1.2" />
          <circle cx="28" cy="14" r="5.8" fill="#f5efe0" stroke="#7a6d5a" strokeWidth="1.2" />
          <circle cx="20" cy="16" r="6" fill="#fffdf8" />
          <ellipse cx="9.5" cy="12" rx="4.5" ry="4.8" fill="#41342c" stroke="#221914" strokeWidth="1.2" />
          <ellipse cx="6" cy="10" rx="2.4" ry="1.2" transform="rotate(-25 6 10)" fill="#41342c" />
          <circle cx="8.3" cy="11.2" r="1" fill="#ffffff" />
        </g>
      </svg>
    );
  }

  if (resource === 'wheat') {
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d95c2b" />
            <stop offset="48%" stopColor="#f5a93b" />
            <stop offset="100%" stopColor="#ffe58c" />
          </linearGradient>
          <linearGradient id={`${uid}-field`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f5c63d" />
            <stop offset="55%" stopColor="#cf8e13" />
            <stop offset="100%" stopColor="#855106" />
          </linearGradient>
        </defs>
        <rect width="100" height="100" fill={`url(#${uid}-sky)`} />
        {/* Golden-hour glowing sun */}
        <circle cx="30" cy="36" r="15" fill="#fff2a6" opacity="0.85" />
        <circle cx="30" cy="36" r="22" fill="#ffe173" opacity="0.28" />
        {/* Rolling harvest hills */}
        <path d="M0 50 Q45 38 100 48 L100 100 L0 100 Z" fill="#c78514" />
        {/* Miniature windmill silhouette on ridge */}
        <g transform="translate(65 23)">
          <polygon points="8,24 11,8 17,8 20,24" fill="#593314" stroke="#2c1606" strokeWidth="1" />
          <polygon points="9.5,8 14,2 18.5,8" fill="#824b1d" />
          <line x1="4" y1="0" x2="24" y2="18" stroke="#f5d58c" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="24" y1="0" x2="4" y2="18" stroke="#f5d58c" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="14" cy="9" r="1.8" fill="#3a200b" />
        </g>
        {/* Swaying golden wheat field */}
        <path d="M0 58 Q50 50 100 58 L100 100 L0 100 Z" fill={`url(#${uid}-field)`} />
        {/* Foreground swaying wheat stalks */}
        {[18, 34, 50, 66, 82].map((x, idx) => {
          const lean = idx % 2 === 0 ? -4 : 4;
          const topY = 44 + (idx % 3) * 4;
          return (
            <g key={x}>
              <path
                d={`M${x} 90 Q${x + lean * 0.5} 68 ${x + lean} ${topY}`}
                stroke="#7d4a07"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {[0, 6, 12, 18].map((dy) => (
                <React.Fragment key={dy}>
                  <ellipse
                    cx={x + lean - 2.6}
                    cy={topY + dy}
                    rx="2.6"
                    ry="1.5"
                    transform={`rotate(-35 ${x + lean - 2.6} ${topY + dy})`}
                    fill="#ffe066"
                    stroke="#8c5406"
                    strokeWidth="0.7"
                  />
                  <ellipse
                    cx={x + lean + 2.6}
                    cy={topY + dy}
                    rx="2.6"
                    ry="1.5"
                    transform={`rotate(35 ${x + lean + 2.6} ${topY + dy})`}
                    fill="#f7c438"
                    stroke="#8c5406"
                    strokeWidth="0.7"
                  />
                </React.Fragment>
              ))}
            </g>
          );
        })}
      </svg>
    );
  }

  // ore
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full block"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#182747" />
          <stop offset="55%" stopColor="#3c5a84" />
          <stop offset="100%" stopColor="#8ba9c9" />
        </linearGradient>
        <linearGradient id={`${uid}-rock`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#65707d" />
          <stop offset="100%" stopColor="#262c35" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${uid}-sky)`} />
      {/* Subtle stars */}
      <circle cx="18" cy="14" r="1" fill="#e6f2ff" opacity="0.8" />
      <circle cx="82" cy="16" r="1.1" fill="#e6f2ff" opacity="0.75" />
      <circle cx="68" cy="10" r="0.8" fill="#ffffff" opacity="0.65" />
      {/* Distant mountain ridge */}
      <polygon points="0,64 24,30 48,58 76,25 100,56 100,100 0,100" fill="#3a4554" />
      {/* Main dramatic jagged alpine peak */}
      <polygon points="10,76 50,12 92,76" fill="#4f5b69" stroke="#1e242c" strokeWidth="1.2" />
      {/* Sunlit left ridge */}
      <polygon points="10,76 50,12 52,76" fill="#7c8999" />
      {/* Snow cap facets */}
      <polygon points="50,12 37,33 45,30 50,36 56,29 63,34" fill="#f2f7ff" />
      <polygon points="50,12 56,29 63,34 50,36" fill="#cddbee" />
      {/* Foreground rocky outcrop with sparkling metallic ore veins */}
      <path d="M0 64 L32 58 L62 66 L100 57 L100 100 L0 100 Z" fill={`url(#${uid}-rock)`} />
      {/* Glowing ore crystals */}
      <polygon points="22,68 28,59 35,66 30,75" fill="#79e5ff" stroke="#1b3a4a" strokeWidth="1" />
      <polygon points="28,59 31,66 26,70" fill="#dcf9ff" />
      <polygon points="62,67 70,58 78,66 72,76" fill="#f3c65d" stroke="#4d3206" strokeWidth="1" />
      <polygon points="70,58 73,66 66,69" fill="#fff0ad" />
      {/* Specular sparkles */}
      <path d="M28 54 L29 57 L32 58 L29 59 L28 62 L27 59 L24 58 L27 57 Z" fill="#ffffff" />
      <path d="M70 53 L71 56 L74 57 L71 58 L70 61 L69 58 L66 57 L69 56 Z" fill="#fff7cc" />
    </svg>
  );
};

export const ResourceCard: React.FC<{
  resource: ResourceType;
  count: number;
  compact?: boolean;
  onClick?: () => void;
  selected?: boolean;
}> = ({ resource, count, compact = false, onClick, selected = false }) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={RESOURCE_LABELS_HE[resource]}
      className={[
        'group relative rounded-[9px] p-[2px] transition-all duration-150 select-none',
        'bg-gradient-to-b from-[#4f331a] via-[#341f0e] to-[#1e1006]',
        'border border-[#d8ab54]/85',
        'shadow-[0_4px_10px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,235,175,0.3)]',
        compact ? 'w-12 h-[66px]' : 'w-16 h-[88px] sm:w-[70px] sm:h-[96px]',
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0' : '',
        selected
          ? 'ring-2 ring-[#ffd866] shadow-[0_0_14px_rgba(255,216,102,0.75)] scale-105'
          : '',
      ].join(' ')}
    >
      {/* Inner parchment & antique-gold frame */}
      <div className="w-full h-full rounded-[6.5px] bg-gradient-to-b from-[#f7e9c8] via-[#edd7aa] to-[#d4b678] p-[2px] border border-[#593a1a]/80 flex flex-col overflow-hidden relative">
        {/* Top Hebrew Title Banner */}
        <div
          className={[
            'w-full text-center font-black tracking-tight text-[#fff2cf] bg-gradient-to-b from-[#472b14] to-[#291709] border-b border-[#d4a54f]/75 rounded-t-[4px] leading-none shrink-0',
            compact ? 'text-[8.5px] py-[1.5px]' : 'text-[10px] sm:text-[11px] py-[2.5px]',
          ].join(' ')}
          style={{ textShadow: '0 1px 1px rgba(0,0,0,0.9)' }}
        >
          {RESOURCE_LABELS_HE[resource]}
        </div>

        {/* Rich Layered Miniature Scene Artwork */}
        <div className="relative flex-1 w-full overflow-hidden rounded-b-[4px] border-x border-b border-[#5e3d1d]/75 bg-[#1b1209]">
          <ResourceSceneSvg resource={resource} />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              boxShadow:
                'inset 0 0 8px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,235,180,0.22)',
            }}
          />
        </div>

        {/* Bottom Embossed Metallic Count Medallion */}
        <div
          className={[
            'absolute left-1/2 -translate-x-1/2 rounded-full flex items-center justify-center font-black text-white leading-none border border-[#ffe29e]',
            compact
              ? 'bottom-[2px] min-w-[20px] h-[16px] px-1 text-[10.5px]'
              : 'bottom-[3px] min-w-[26px] h-[20px] px-1.5 text-xs sm:text-[13px]',
          ].join(' ')}
          style={{
            background:
              'linear-gradient(180deg, #9a702c 0%, #5c3c13 52%, #2f1b06 100%)',
            boxShadow:
              '0 2px 4px rgba(0,0,0,0.78), inset 0 1px 0 rgba(255,236,180,0.65)',
            textShadow: '0 1px 2px rgba(0,0,0,0.95)',
          }}
        >
          {count}
        </div>
      </div>
    </Tag>
  );
};

export const RoadSvg: React.FC<IconProps> = ({ size = 48, className = '' }) => {
  const uid = useSvgUid('road');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className}>
      <defs>
        <linearGradient id={`${uid}-top`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ef5b50" />
          <stop offset="100%" stopColor="#aa221a" />
        </linearGradient>
      </defs>
      <polygon
        points="8,46 48,14 57,20 17,52"
        fill={`url(#${uid}-top)`}
        stroke="#3e0d09"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <polygon points="11,45 48,16 52.5,18.8 15.5,48" fill="rgba(255,225,205,0.28)" />
      <polygon
        points="8,46 17,52 17,56.5 8,50.5"
        fill="#6b1610"
        stroke="#3e0d09"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon
        points="17,52 57,20 57,24.5 17,56.5"
        fill="#8c2019"
        stroke="#3e0d09"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <line x1="20" y1="53" x2="54" y2="25.5" stroke="#d8a24a" strokeWidth="1" opacity="0.55" />
    </svg>
  );
};

export const SettlementSvg: React.FC<IconProps> = ({ size = 48, className = '' }) => {
  const uid = useSvgUid('settle');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className}>
      <defs>
        <linearGradient id={`${uid}-front`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ea5449" />
          <stop offset="100%" stopColor="#ad251c" />
        </linearGradient>
        <linearGradient id={`${uid}-roof`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c9382e" />
          <stop offset="100%" stopColor="#7a1811" />
        </linearGradient>
      </defs>
      {/* Stone plinth */}
      <polygon points="12,45 34,51 54,51 34,44" fill="#6b5e50" opacity="0.65" />
      {/* Side wall */}
      <polygon
        points="34,26 52,32 52,50 34,44"
        fill="#8f1e16"
        stroke="#3d0d09"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Front wall */}
      <polygon
        points="14,32 34,26 34,50 14,44"
        fill={`url(#${uid}-front)`}
        stroke="#3d0d09"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Roof */}
      <polygon
        points="11,33 24,14 45,18 34,28"
        fill={`url(#${uid}-roof)`}
        stroke="#3d0d09"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <polygon
        points="24,14 45,18 55,33 34,28"
        fill="#6e150f"
        stroke="#3d0d09"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <line x1="24" y1="15.5" x2="34" y2="27.5" stroke="rgba(255,220,180,0.4)" strokeWidth="1.2" />
      {/* Oak Door & warm window */}
      <rect x="21" y="37" width="6" height="10" rx="1" fill="#46200f" stroke="#250f05" strokeWidth="1" />
      <rect x="40" y="34" width="5" height="5" rx="0.8" fill="#ffd97d" stroke="#3d0d09" strokeWidth="1" />
    </svg>
  );
};

export const CitySvg: React.FC<IconProps> = ({ size = 48, className = '' }) => {
  const uid = useSvgUid('city');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className}>
      <defs>
        <linearGradient id={`${uid}-wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e64d42" />
          <stop offset="100%" stopColor="#941d15" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe588" />
          <stop offset="100%" stopColor="#ba7b14" />
        </linearGradient>
      </defs>
      {/* Central Keep */}
      <rect x="23" y="16" width="18" height="24" fill="#a8241c" stroke="#3d0d09" strokeWidth="2" />
      <polygon
        points="21,16 32,7 43,16"
        fill={`url(#${uid}-wall)`}
        stroke="#3d0d09"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="6" r="2" fill={`url(#${uid}-gold)`} />
      {/* Left tower */}
      <rect x="10" y="25" width="13" height="26" fill={`url(#${uid}-wall)`} stroke="#3d0d09" strokeWidth="2" />
      <polygon
        points="8,25 16.5,16 25,25"
        fill="#9e2018"
        stroke="#3d0d09"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Right tower */}
      <rect x="41" y="25" width="13" height="26" fill="#8f1c15" stroke="#3d0d09" strokeWidth="2" />
      <polygon
        points="39,25 47.5,16 56,25"
        fill="#6e140f"
        stroke="#3d0d09"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Front Gatehouse & Battlements */}
      <rect x="20" y="33" width="24" height="18" fill={`url(#${uid}-wall)`} stroke="#3d0d09" strokeWidth="2" />
      <rect x="28" y="40" width="8" height="11" rx="3" fill="#3a180d" stroke="#d8a24a" strokeWidth="0.9" />
      <rect x="15" y="31" width="3" height="4" rx="0.5" fill="#ffd97d" />
      <rect x="46" y="31" width="3" height="4" rx="0.5" fill="#ffd97d" />
    </svg>
  );
};

export const DevCardSvg: React.FC<IconProps> = ({ size = 48, className = '' }) => {
  const uid = useSvgUid('devcard');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className}>
      <defs>
        <linearGradient id={`${uid}-parch`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbf0d5" />
          <stop offset="100%" stopColor="#d9bd88" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe794" />
          <stop offset="100%" stopColor="#a86d16" />
        </linearGradient>
      </defs>
      <rect
        x="14"
        y="7"
        width="36"
        height="50"
        rx="5"
        fill="#3a2310"
        stroke={`url(#${uid}-gold)`}
        strokeWidth="2.4"
      />
      <rect
        x="18"
        y="11"
        width="28"
        height="42"
        rx="3"
        fill={`url(#${uid}-parch)`}
        stroke="#9b7338"
        strokeWidth="1.4"
      />
      {/* Corner filigree dots */}
      <circle cx="21.5" cy="14.5" r="1.2" fill="#9b7338" />
      <circle cx="42.5" cy="14.5" r="1.2" fill="#9b7338" />
      <circle cx="21.5" cy="49.5" r="1.2" fill="#9b7338" />
      <circle cx="42.5" cy="49.5" r="1.2" fill="#9b7338" />
      {/* Wax / Gold emblem circle */}
      <circle cx="32" cy="32" r="10.5" fill="#7d1f19" stroke={`url(#${uid}-gold)`} strokeWidth="1.6" />
      <text
        x="32"
        y="38.5"
        textAnchor="middle"
        fill="#ffe8a3"
        fontSize="20"
        fontWeight="900"
        fontFamily="Rubik, sans-serif"
      >
        ?
      </text>
    </svg>
  );
};

export const KnightSvg: React.FC<IconProps> = ({ size = 24, className = '' }) => {
  const uid = useSvgUid('knight');
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
      <defs>
        <linearGradient id={`${uid}-steel`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f1f5f9" />
          <stop offset="55%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id={`${uid}-plume`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff6b6b" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
      </defs>
      <path d="M15 5 L18.5 1.5 L22.5 5.5 L19 7 Z" fill={`url(#${uid}-plume)`} stroke="#5c0b0b" strokeWidth="1.1" />
      <path
        d="M9 27 L23 27 L21 18 L24 12 C24 6.8 19 4 14 5 C10 6 8 10 9 14.5 L12 18 L9 27 Z"
        fill={`url(#${uid}-steel)`}
        stroke="#1e293b"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 13 L20.5 13" stroke="#0f172a" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M13 15.5 L19.5 15.5" stroke="#d4a03a" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
};

export const TrophySvg: React.FC<IconProps> = ({ size = 28, className = '' }) => {
  const uid = useSvgUid('trophy');
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className}>
      <defs>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff0a6" />
          <stop offset="50%" stopColor="#f2b84b" />
          <stop offset="100%" stopColor="#a6690c" />
        </linearGradient>
      </defs>
      <path
        d="M10 6 H26 V15 C26 20 22.5 23.5 18 23.5 C13.5 23.5 10 20 10 15 V6 Z"
        fill={`url(#${uid}-gold)`}
        stroke="#663c04"
        strokeWidth="1.8"
      />
      <path d="M10 9 H6 C6 15 8 17 10 17" stroke="#c98b18" strokeWidth="2" strokeLinecap="round" />
      <path d="M26 9 H30 C30 15 28 17 26 17" stroke="#c98b18" strokeWidth="2" strokeLinecap="round" />
      <rect x="16" y="23.5" width="4" height="5.5" fill="#c98b18" />
      <rect x="11" y="29" width="14" height="3.5" rx="1.5" fill="#7a4c08" stroke="#472a02" strokeWidth="1.4" />
      <circle cx="18" cy="13.5" r="2.2" fill="#fff7cc" opacity="0.7" />
    </svg>
  );
};

export const DiceFaceSvg: React.FC<{ value: number; size?: number; rolling?: boolean }> = ({
  value,
  size = 34,
  rolling = false,
}) => {
  const pipMap: Record<number, [number, number][]> = {
    1: [[16, 16]],
    2: [
      [10, 10],
      [22, 22],
    ],
    3: [
      [10, 10],
      [16, 16],
      [22, 22],
    ],
    4: [
      [10, 10],
      [22, 10],
      [10, 22],
      [22, 22],
    ],
    5: [
      [10, 10],
      [22, 10],
      [16, 16],
      [10, 22],
      [22, 22],
    ],
    6: [
      [10, 9],
      [22, 9],
      [10, 16],
      [22, 16],
      [10, 23],
      [22, 23],
    ],
  };
  const pips = pipMap[value] ?? pipMap[1];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={rolling ? 'animate-spin' : ''}
      aria-label={`קובייה ${value}`}
    >
      <rect
        x="2"
        y="2"
        width="28"
        height="28"
        rx="6"
        fill="#fff7e2"
        stroke="#8d6636"
        strokeWidth="2.2"
      />
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r="2.5"
          fill={value === 1 ? '#b91c1c' : '#2c1d11'}
        />
      ))}
    </svg>
  );
};
