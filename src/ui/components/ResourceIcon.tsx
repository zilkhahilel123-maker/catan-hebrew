import React from 'react';
import { RESOURCE_LABELS_HE, ResourceType } from '../../engine/types';

interface IconProps {
  className?: string;
  size?: number;
}

export const WoodSvg: React.FC<IconProps> = ({ className = '', size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <rect x="17" y="29" width="6" height="8" rx="1" fill="#5c3618" stroke="#2c1808" strokeWidth="1.5" />
    <polygon points="20,4 31,17 9,17" fill="#2f8f33" stroke="#184d1a" strokeWidth="1.5" strokeLinejoin="round" />
    <polygon points="20,10 33,24 7,24" fill="#37a33b" stroke="#184d1a" strokeWidth="1.5" strokeLinejoin="round" />
    <polygon points="20,16 35,31 5,31" fill="#41b845" stroke="#184d1a" strokeWidth="1.5" strokeLinejoin="round" />
    <polygon points="20,4 25,17 20,17" fill="rgba(255,255,255,0.18)" />
  </svg>
);

export const BrickSvg: React.FC<IconProps> = ({ className = '', size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Bottom row */}
    <rect x="4" y="23" width="15" height="9" rx="1.5" fill="#c94b31" stroke="#5a1d11" strokeWidth="1.5" />
    <rect x="21" y="23" width="15" height="9" rx="1.5" fill="#b43e26" stroke="#5a1d11" strokeWidth="1.5" />
    {/* Top brick */}
    <rect x="12" y="11" width="16" height="9" rx="1.5" fill="#de5a3d" stroke="#5a1d11" strokeWidth="1.5" />
    <line x1="14" y1="14" x2="26" y2="14" stroke="rgba(255,220,200,0.45)" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="6" y1="26" x2="17" y2="26" stroke="rgba(255,220,200,0.35)" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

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
    <circle cx="15" cy="20" r="6.5" fill="#f7f4ec" stroke="#8b7e6d" strokeWidth="1.3" />
    <circle cx="22" cy="18" r="7" fill="#fffdf8" stroke="#8b7e6d" strokeWidth="1.3" />
    <circle cx="27" cy="22" r="5.5" fill="#f5f0e6" stroke="#8b7e6d" strokeWidth="1.3" />
    <circle cx="19" cy="24" r="6" fill="#fffdf8" />
    {/* Head */}
    <ellipse cx="11" cy="18" rx="4.5" ry="5" fill="#463a33" stroke="#221b17" strokeWidth="1.3" />
    {/* Ears */}
    <ellipse cx="7.5" cy="16" rx="2.5" ry="1.3" transform="rotate(-20 7.5 16)" fill="#463a33" />
    {/* Eye */}
    <circle cx="9.8" cy="17" r="1" fill="#ffffff" />
  </svg>
);

export const WheatSvg: React.FC<IconProps> = ({ className = '', size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Stalks */}
    <path d="M20 35 L20 9" stroke="#a67213" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M20 35 Q13 24 11 13" stroke="#a67213" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M20 35 Q27 24 29 13" stroke="#a67213" strokeWidth="1.8" strokeLinecap="round" />
    {/* Grains */}
    {[10, 15, 20, 25].map((y) => (
      <React.Fragment key={y}>
        <ellipse cx="17" cy={y} rx="2.6" ry="1.7" transform={`rotate(-35 17 ${y})`} fill="#f7c948" stroke="#8c5c07" strokeWidth="1" />
        <ellipse cx="23" cy={y} rx="2.6" ry="1.7" transform={`rotate(35 23 ${y})`} fill="#f5bd2e" stroke="#8c5c07" strokeWidth="1" />
      </React.Fragment>
    ))}
    <ellipse cx="20" cy="6.5" rx="2.2" ry="3.2" fill="#ffd866" stroke="#8c5c07" strokeWidth="1" />
  </svg>
);

export const OreSvg: React.FC<IconProps> = ({ className = '', size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <polygon
      points="7,29 12,13 22,8 33,15 35,28 24,33 12,33"
      fill="#7d848b"
      stroke="#2d3237"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <polygon points="12,13 22,8 21,21 12,24" fill="#9ea5ad" />
    <polygon points="22,8 33,15 28,24 21,21" fill="#686e75" />
    <polygon points="12,24 21,21 24,33 12,33" fill="#585d63" />
    <polygon points="21,21 28,24 35,28 24,33" fill="#464b50" />
    <polyline points="15,15 21,12" stroke="#dce1e7" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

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
    bg: 'from-[#4eb946] via-[#348a2d] to-[#23631e]',
    border: 'border-[#8be07f]',
    badge: 'bg-[#1d4f19]/80',
  },
  brick: {
    bg: 'from-[#d95d3f] via-[#b03c22] to-[#7d2613]',
    border: 'border-[#f09b82]',
    badge: 'bg-[#5c1b0e]/80',
  },
  sheep: {
    bg: 'from-[#efe4ca] via-[#d3c4a3] to-[#ab9975]',
    border: 'border-[#fff7e3]',
    badge: 'bg-[#5c4f37]/85',
  },
  wheat: {
    bg: 'from-[#f4c93d] via-[#d49b15] to-[#9b6a08]',
    border: 'border-[#ffe68a]',
    badge: 'bg-[#634305]/85',
  },
  ore: {
    bg: 'from-[#8c949d] via-[#636a72] to-[#41474d]',
    border: 'border-[#c3cad2]',
    badge: 'bg-[#282c31]/85',
  },
};

export const ResourceCard: React.FC<{
  resource: ResourceType;
  count: number;
  compact?: boolean;
  onClick?: () => void;
  selected?: boolean;
}> = ({ resource, count, compact = false, onClick, selected = false }) => {
  const style = RESOURCE_CARD_STYLES[resource];
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={RESOURCE_LABELS_HE[resource]}
      className={[
        'relative flex flex-col items-center justify-between rounded-lg border-2 bg-gradient-to-b shadow-md transition-transform',
        style.bg,
        style.border,
        compact ? 'w-12 h-16 p-1' : 'w-14 h-[74px] sm:w-16 sm:h-20 p-1.5',
        onClick ? 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0' : '',
        selected ? 'ring-2 ring-[#ffd866] scale-105' : '',
      ].join(' ')}
    >
      <div className="flex-1 flex items-center justify-center">
        <ResourceIcon resource={resource} size={compact ? 26 : 32} />
      </div>
      <span
        className="w-full text-center text-sm sm:text-base font-extrabold text-white leading-none pb-0.5"
        style={{ textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}
      >
        {count}
      </span>
    </Tag>
  );
};

export const RoadSvg: React.FC<IconProps> = ({ size = 48, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className}>
    <polygon points="8,46 48,14 57,20 17,52" fill="#b42a22" stroke="#4d110d" strokeWidth="2.5" strokeLinejoin="round" />
    <polygon points="10,45 48,15 53,18 15,48" fill="#e04f46" />
    <polygon points="8,46 17,52 17,56 8,50" fill="#7c1a14" stroke="#4d110d" strokeWidth="1.8" strokeLinejoin="round" />
    <polygon points="17,52 57,20 57,24 17,56" fill="#8f211a" stroke="#4d110d" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

export const SettlementSvg: React.FC<IconProps> = ({ size = 48, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className}>
    {/* Side wall */}
    <polygon points="34,26 52,32 52,50 34,44" fill="#9c2119" stroke="#4d110d" strokeWidth="2.2" strokeLinejoin="round" />
    {/* Front wall */}
    <polygon points="14,32 34,26 34,50 14,44" fill="#d94238" stroke="#4d110d" strokeWidth="2.2" strokeLinejoin="round" />
    {/* Roof */}
    <polygon points="11,33 24,14 45,18 34,28" fill="#b42a22" stroke="#4d110d" strokeWidth="2.2" strokeLinejoin="round" />
    <polygon points="24,14 45,18 55,33 34,28" fill="#7d1812" stroke="#4d110d" strokeWidth="2.2" strokeLinejoin="round" />
    {/* Door */}
    <rect x="21" y="37" width="6" height="10" rx="1" fill="#4f2213" />
  </svg>
);

export const CitySvg: React.FC<IconProps> = ({ size = 48, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className}>
    {/* Back keep */}
    <rect x="23" y="16" width="18" height="24" fill="#b42a22" stroke="#4d110d" strokeWidth="2" />
    <polygon points="21,16 32,7 43,16" fill="#df4c42" stroke="#4d110d" strokeWidth="2" strokeLinejoin="round" />
    {/* Left tower */}
    <rect x="10" y="25" width="13" height="26" fill="#d43f35" stroke="#4d110d" strokeWidth="2" />
    <polygon points="8,25 16.5,16 25,25" fill="#9c2119" stroke="#4d110d" strokeWidth="2" strokeLinejoin="round" />
    {/* Right tower */}
    <rect x="41" y="25" width="13" height="26" fill="#9c2119" stroke="#4d110d" strokeWidth="2" />
    <polygon points="39,25 47.5,16 56,25" fill="#7c1812" stroke="#4d110d" strokeWidth="2" strokeLinejoin="round" />
    {/* Front wall + battlements */}
    <rect x="20" y="33" width="24" height="18" fill="#c9362d" stroke="#4d110d" strokeWidth="2" />
    <rect x="28" y="40" width="8" height="11" rx="3" fill="#431d12" />
  </svg>
);

export const DevCardSvg: React.FC<IconProps> = ({ size = 48, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className}>
    <rect x="14" y="8" width="36" height="48" rx="5" fill="#e9dec3" stroke="#6c5636" strokeWidth="2.5" />
    <rect x="19" y="13" width="26" height="38" rx="3" fill="#d9c69e" stroke="#9e8052" strokeWidth="1.5" />
    <text
      x="32"
      y="41"
      textAnchor="middle"
      fill="#594326"
      fontSize="26"
      fontWeight="900"
      fontFamily="Rubik, sans-serif"
    >
      ?
    </text>
  </svg>
);

export const KnightSvg: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
    <path d="M9 26 L23 26 L21 18 L24 12 C24 7 19 4 14 5 C10 6 8 10 9 14 L12 18 L9 26 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M16 5 L19 2 L21 6" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.2" />
    <path d="M12 13 L20 13" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const TrophySvg: React.FC<IconProps> = ({ size = 28, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className}>
    <path d="M10 6 H26 V15 C26 20 22.5 23.5 18 23.5 C13.5 23.5 10 20 10 15 V6 Z" fill="#f7c948" stroke="#784b06" strokeWidth="2" />
    <path d="M10 9 H6 C6 15 8 17 10 17" stroke="#b87e14" strokeWidth="2" strokeLinecap="round" />
    <path d="M26 9 H30 C30 15 28 17 26 17" stroke="#b87e14" strokeWidth="2" strokeLinecap="round" />
    <rect x="16" y="23.5" width="4" height="5.5" fill="#d49b15" />
    <rect x="11" y="29" width="14" height="3.5" rx="1.5" fill="#9c660c" stroke="#5c3902" strokeWidth="1.5" />
  </svg>
);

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
