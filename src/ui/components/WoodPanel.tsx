import React, { useEffect } from 'react';

interface WoodPanelProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
}

export const WoodPanel: React.FC<WoodPanelProps> = ({
  children,
  className = '',
  title,
}) => (
  <div
    className={`wood-panel rounded-xl relative text-white ${className}`}
    style={{
      backgroundImage:
        'repeating-linear-gradient(90deg, rgba(255,210,160,0.025) 0px, rgba(255,210,160,0.025) 2px, transparent 2px, transparent 14px), linear-gradient(180deg, #4a311f 0%, #3b2718 55%, #2b1c10 100%)',
    }}
  >
    {title && (
      <div className="px-4 py-2 border-b border-[#75685a]/60 bg-black/20 rounded-t-[10px] text-center">
        <h2 className="text-lg sm:text-xl font-extrabold text-[#fff4dc] drop-shadow">
          {title}
        </h2>
      </div>
    )}
    {children}
  </div>
);

interface WoodButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'green' | 'red' | 'grey' | 'wood' | 'amber';
  size?: 'sm' | 'md' | 'lg';
}

export const WoodButton: React.FC<WoodButtonProps> = ({
  variant = 'wood',
  size = 'md',
  className = '',
  disabled,
  children,
  ...rest
}) => {
  const variantClasses: Record<NonNullable<WoodButtonProps['variant']>, string> = {
    green: 'btn-glossy-green text-white hover:brightness-110',
    red: 'btn-glossy-red text-white hover:brightness-110',
    grey: 'btn-glossy-grey text-white/75',
    wood: 'wood-panel text-[#fff4dc] hover:brightness-110',
    amber:
      'bg-gradient-to-b from-[#e09d32] via-[#b87414] to-[#8a5108] border-2 border-[#ffd479] text-white shadow-md hover:brightness-110',
  };

  const sizeClasses: Record<NonNullable<WoodButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-sm rounded-lg',
    md: 'px-4 py-2 text-base rounded-xl',
    lg: 'px-6 py-2.5 text-lg rounded-xl',
  };

  const activeVariant = disabled ? 'grey' : variant;

  return (
    <button
      type="button"
      disabled={disabled}
      className={[
        'font-bold tracking-wide transition-all duration-150 inline-flex items-center justify-center gap-2 select-none',
        variantClasses[activeVariant],
        sizeClasses[size],
        disabled
          ? 'opacity-65 cursor-not-allowed'
          : 'cursor-pointer active:translate-y-0.5',
        className,
      ].join(' ')}
      style={{ textShadow: '0 1px 2px rgba(0,0,0,0.75)' }}
      {...rest}
    >
      {children}
    </button>
  );
};

export const ParchmentCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`parchment-card rounded-xl ${className}`}>{children}</div>
);

export const ModalBackdrop: React.FC<{
  children: React.ReactNode;
  onClose?: () => void;
  maxWidthClass?: string;
}> = ({ children, onClose, maxWidthClass = 'max-w-3xl' }) => {
  useEffect(() => {
    if (!onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3 sm:p-5"
      onMouseDown={(e) => {
        if (onClose && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className={`w-full ${maxWidthClass} max-h-[92vh] flex flex-col`}>
        {children}
      </div>
    </div>
  );
};
