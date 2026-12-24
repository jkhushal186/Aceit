import React from 'react';

interface AceCrestProps {
  className?: string;
  leftRayColor?: string;
  rightRayColor?: string;
  dark?: boolean;
}

/**
 * Exact geometric Ace it diamond-rocket crest from the shared frames.
 */
export const AceCrest: React.FC<AceCrestProps> = ({
  className = 'w-20 h-28',
  leftRayColor,
  rightRayColor,
  dark = false,
}) => {
  const leftRay = leftRayColor ?? (dark ? '#FB7185' : '#9E263D');
  const rightRay = rightRayColor ?? (dark ? '#E2E8F0' : '#0D0E12');
  const bodyFill = dark ? '#F8FAFC' : '#0B0C0F';
  const chevronHighlight = dark ? '#1E293B' : '#DCDEE0';
  const coreFill = dark ? '#0F172A' : '#040507';
  const goldRibbon = dark ? '#FACC15' : '#AD9C12';

  return (
    <svg
      viewBox="0 0 120 164"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Ace it emblem"
    >
      {/* Top 3 left sunburst dashes */}
      <ellipse
        cx="26"
        cy="34"
        rx="2.3"
        ry="9.5"
        transform="rotate(-58 26 34)"
        fill={leftRay}
      />
      <ellipse
        cx="38"
        cy="20"
        rx="2.3"
        ry="9.5"
        transform="rotate(-38 38 20)"
        fill={leftRay}
      />
      <ellipse
        cx="51"
        cy="12"
        rx="2.1"
        ry="9.5"
        transform="rotate(-18 51 12)"
        fill={leftRay}
      />

      {/* Top 3 right sunburst dashes */}
      <ellipse
        cx="69"
        cy="12"
        rx="2.1"
        ry="9.5"
        transform="rotate(18 69 12)"
        fill={rightRay}
      />
      <ellipse
        cx="82"
        cy="20"
        rx="2.3"
        ry="9.5"
        transform="rotate(38 82 20)"
        fill={rightRay}
      />
      <ellipse
        cx="94"
        cy="34"
        rx="2.3"
        ry="9.5"
        transform="rotate(58 94 34)"
        fill={rightRay}
      />

      {/* Outer diamond body */}
      <polygon points="60,26 92,77 60,118 28,77" fill={bodyFill} />

      {/* Upper chevron highlight */}
      <polygon points="60,35 85,74 60,55 35,74" fill={chevronHighlight} />

      {/* Inner core diamond */}
      <polygon points="60,52 82,75 60,101 38,75" fill={coreFill} />

      {/* Lower gold V chevron */}
      <polygon points="34,76 60,101 86,76 60,115" fill={goldRibbon} />

      {/* Subtle inner cutout to create clean V ribbon */}
      <polygon points="36,75 60,99 84,75 60,52" fill={coreFill} />

      {/* Crisp thin outer diamond highlight edges */}
      <path
        d="M60 27 L91 77 L60 116 L29 77 Z"
        stroke={bodyFill}
        strokeWidth="2.4"
        strokeLinejoin="miter"
      />

      {/* Lower sweeping wing fins */}
      <polygon points="58,113 10,130 40,135 58,119" fill={bodyFill} />
      <polygon points="62,113 110,130 80,135 62,119" fill={bodyFill} />

      {/* Center vertical tail needle */}
      <polygon points="57.2,115 62.8,115 60,159" fill={bodyFill} />
    </svg>
  );
};

interface AceWordmarkProps {
  className?: string;
  size?: 'sm' | 'lg';
  dark?: boolean;
}

/**
 * Clean, modern, catchy geometric wordmark for "Ace it" using Outfit.
 */
export const AceWordmark: React.FC<AceWordmarkProps> = ({
  className = '',
  size = 'sm',
  dark = false,
}) => {
  const sizeClasses =
    size === 'lg'
      ? 'text-[54px] tracking-[-0.045em]'
      : 'text-[24px] tracking-[-0.04em]';

  return (
    <span
      className={`inline-flex items-baseline leading-none whitespace-nowrap select-none ${
        dark ? 'text-[#F8FAFC]' : 'text-[#0B0C0F]'
      } ${sizeClasses} ${className}`}
      style={{ fontFamily: 'var(--font-logo)' }}
      aria-label="Ace it"
    >
      <span className="font-extrabold">Ace</span>
      <span
        className={`font-medium italic ml-[0.12em] tracking-[-0.025em] ${
          dark ? 'text-[#4ADE80]' : 'text-[#16A34A]'
        }`}
      >
        it
      </span>
    </span>
  );
};
