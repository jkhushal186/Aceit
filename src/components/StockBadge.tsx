import React, { useState } from 'react';
import type { Instrument } from '../types/trading';
import { getFallbackBrandColor, getStockLogoUrl, getTickerLogoFallbackUrl } from '../lib/stockLogos';

interface IndexBadgeProps {
  instrument: Instrument;
}

export const IndexBadge: React.FC<IndexBadgeProps> = ({ instrument }) => {
  const [logoFailed, setLogoFailed] = useState(false);
  const isUp = instrument.change >= 0;
  const sign = isUp ? '+' : '';
  const deltaColor = isUp ? 'text-[#15803D]' : 'text-[#DC2626]';
  const showCurr = instrument.assetClass !== 'Index' || instrument.currency === '$';

  const formattedPrice = instrument.price.toLocaleString('en-IN', {
    minimumFractionDigits: instrument.price < 10 ? 2 : instrument.badgeKey === 'midcap' ? 1 : 2,
    maximumFractionDigits: instrument.price < 10 ? 2 : instrument.badgeKey === 'midcap' ? 1 : 2,
  });

  const renderBrandHeader = () => {
    switch (instrument.badgeKey) {
      case 'nifty50':
        return (
          <span className="text-[10px] font-extrabold leading-none tracking-tight text-[#25105B]">
            Nifty<span className="text-[#E11D48]">50</span>
          </span>
        );
      case 'sensex':
        return (
          <div className="flex items-baseline gap-0.5 leading-none">
            <span className="text-[10px] font-black tracking-tighter text-[#1E4B8F]">
              BSE
            </span>
            <span className="text-[7px] font-bold tracking-wider text-[#F97316] uppercase">
              SENSEX
            </span>
          </div>
        );
      case 'banknifty':
        return (
          <div className="flex items-center gap-0.5 leading-none">
            <svg viewBox="0 0 36 28" className="w-3.5 h-2.5 shrink-0" fill="none">
              <rect x="3" y="13" width="5" height="11" rx="1" fill="#F97316" />
              <rect x="10" y="8" width="5" height="16" rx="1" fill="#EA580C" />
              <rect x="17" y="4" width="5" height="20" rx="1" fill="#F97316" />
              <path d="M2 24 Q16 18 30 7" stroke="#374151" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <span className="text-[8px] font-black tracking-tight text-[#1F2937] whitespace-nowrap">
              BankNifty
            </span>
          </div>
        );
      case 'finnifty':
        return (
          <div className="flex items-center gap-1 leading-none">
            <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-[4px] bg-[#463063] text-white text-[8px] font-black">
              N
            </span>
            <span className="text-[9.5px] font-extrabold tracking-tight text-[#463063]">
              FIN Nifty
            </span>
          </div>
        );
      case 'midcap':
        return (
          <div className="flex items-center gap-0.5 leading-none">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0F766E]" />
            <span className="text-[9px] font-extrabold tracking-tight text-[#0F766E]">
              MIDCAP
            </span>
          </div>
        );
      default: {
        const logoUrl = getStockLogoUrl(instrument.badgeKey, instrument.symbol);
        return (
          <div className="flex items-center gap-1 leading-none max-w-[74px]">
            {logoUrl && !logoFailed && (
              <img
                src={logoUrl}
                alt=""
                onError={() => setLogoFailed(true)}
                className="w-3.5 h-3.5 rounded-full object-contain shrink-0 bg-white"
              />
            )}
            <span className="text-[8.5px] font-extrabold tracking-tight text-[#0D0E12] truncate">
              {instrument.shortName}
            </span>
          </div>
        );
      }
    }
  };

  return (
    <div className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center px-2 text-center overflow-hidden relative">
      <span className="pointer-events-none absolute top-[3px] left-[20%] right-[20%] h-[30%] rounded-full bg-gradient-to-b from-black/[0.03] to-transparent" />
      <div className="relative z-10 flex w-full max-w-[58px] flex-col items-center justify-center gap-[3px] overflow-hidden">
        <div className="flex w-full min-w-0 items-center justify-center overflow-hidden">
          {renderBrandHeader()}
        </div>
        <span className="max-w-full text-[9px] font-extrabold font-mono tabular-nums text-[#0D0E12] tracking-tight leading-none whitespace-nowrap">
          {showCurr ? instrument.currency : ''}
          {formattedPrice}
        </span>
        <span
          className={`max-w-full text-[7px] font-bold font-mono tabular-nums whitespace-nowrap leading-none ${deltaColor}`}
        >
          {sign}
          {instrument.change.toFixed(instrument.price < 10 ? 2 : 1)}
        </span>
        <span
          className={`max-w-full text-[6.5px] font-bold font-mono tabular-nums whitespace-nowrap leading-none ${deltaColor}`}
        >
          ({sign}
          {instrument.changePercent.toFixed(2)}%)
        </span>
      </div>
    </div>
  );
};

interface StockCircleBadgeProps {
  badgeKey: string;
  symbol: string;
  weight?: string;
  size?: 'sm' | 'md';
  isPositive?: boolean;
  storyRing?: boolean;
}

export const StockCircleBadge: React.FC<StockCircleBadgeProps> = ({
  badgeKey,
  symbol,
  weight,
  size = 'md',
  isPositive,
  storyRing = false,
}) => {
  const [imgError, setImgError] = useState(false);
  const primaryLogoUrl = getStockLogoUrl(badgeKey, symbol);
  const tickerLogoUrl = getTickerLogoFallbackUrl(symbol);
  const logoUrl = primaryLogoUrl ?? tickerLogoUrl;
  const fallbackColor = getFallbackBrandColor(symbol);

  const dim = size === 'sm' ? 'w-10 h-10' : 'w-[50px] h-[50px]';
  const outlineClass = storyRing
    ? isPositive === true
      ? 'ring-[2.5px] ring-[#16A34A] shadow-[0_4px_12px_rgba(22,163,74,0.28)]'
      : isPositive === false
      ? 'ring-[2.5px] ring-[#DC2626] shadow-[0_4px_12px_rgba(220,38,38,0.28)]'
      : 'ring-[2.5px] ring-[#E1306C]'
    : isPositive === true
    ? 'ring-[2.2px] ring-[#16A34A] shadow-[0_3px_10px_rgba(22,163,74,0.24)]'
    : isPositive === false
    ? 'ring-[2.2px] ring-[#DC2626] shadow-[0_3px_10px_rgba(220,38,38,0.24)]'
    : 'ring-1 ring-black/10 shadow-sm';

  const imgSize = size === 'sm' ? 'w-6 h-6' : weight ? 'w-[24px] h-[24px]' : 'w-[28px] h-[28px]';

  const renderLogo = () => {
    const key = badgeKey.toLowerCase();
    // Exact brand marks for tickers whose favicon endpoint returns a generic globe
    if (key === 'sbin' || key === 'sbi') {
      return (
        <svg viewBox="0 0 36 36" className={imgSize} aria-label="SBI">
          <circle cx="18" cy="18" r="17" fill="#00A0E3" />
          <circle cx="18" cy="16.5" r="4.8" fill="#FFFFFF" />
          <rect x="16" y="19" width="4" height="15" fill="#FFFFFF" />
        </svg>
      );
    }
    if (key === 'tcs') {
      return (
        <span className={`${imgSize} rounded-full bg-gradient-to-br from-[#0F2C59] to-[#2B59C3] text-white text-[9.5px] font-black tracking-tight flex items-center justify-center shadow-xs`}>
          tcs
        </span>
      );
    }
    // High-res authentic original brand logo via domain favicon with crisp rounded containment
    if (logoUrl && !imgError) {
      return (
        <img
          src={logoUrl}
          alt={symbol}
          loading="lazy"
          decoding="async"
          width={size === 'sm' ? 24 : 28}
          height={size === 'sm' ? 24 : 28}
          referrerPolicy="no-referrer"
          onError={(event) => {
            const image = event.currentTarget;
            // Try a ticker-wide logo source when the saved company-domain icon fails.
            if (image.src !== tickerLogoUrl) {
              image.src = tickerLogoUrl;
            } else {
              setImgError(true);
            }
          }}
          className={`${imgSize} object-contain rounded-[6px]`}
        />
      );
    }

    // Crisp fallback monogram badge matching brand identity
    return (
      <span
        className={`${imgSize} rounded-full text-white text-[9.5px] font-black tracking-tight flex items-center justify-center`}
        style={{ backgroundColor: fallbackColor }}
      >
        {symbol.replace(/\/.*$/, '').slice(0, 3)}
      </span>
    );
  };

  return (
    <div
      className={`${dim} ace-stock-logo-disc rounded-full bg-white ${outlineClass} flex flex-col items-center justify-center shrink-0 overflow-hidden relative transition-transform duration-200`}
    >
      <div className={weight ? '-mt-2 flex items-center justify-center' : 'flex items-center justify-center'}>
        {renderLogo()}
      </div>
      {weight && (
        <span className="absolute bottom-[4px] text-[6.8px] font-mono tabular-nums font-extrabold text-[#111827] leading-none">
          {weight}
        </span>
      )}
    </div>
  );
};

/* 5 Custom Circular Icons for the Radial Fan Drawer */

export const CallPutIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <circle cx="22" cy="22" r="21" fill="#FFFFFF" />
    <path d="M14 9 L21 19 H17.5 V34 H10.5 V19 H7 L14 9 Z" fill="#16A34A" />
    <text x="14" y="26" textAnchor="middle" fill="white" fontSize="5" fontWeight="800" transform="rotate(-90 14 24)">
      CALL
    </text>
    <path d="M30 35 L23 25 H26.5 V10 H33.5 V25 H37 L30 35 Z" fill="#DC2626" />
    <text x="30" y="19" textAnchor="middle" fill="white" fontSize="5" fontWeight="800" transform="rotate(90 30 19)">
      PUT
    </text>
  </svg>
);

export const IpoIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <defs>
      <radialGradient id="ipoGrad" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#3B62C4" />
        <stop offset="65%" stopColor="#142C6E" />
        <stop offset="100%" stopColor="#08163A" />
      </radialGradient>
    </defs>
    <circle cx="22" cy="22" r="21" fill="url(#ipoGrad)" />
    <path d="M11 33 L35 12" stroke="white" strokeWidth="1.2" opacity="0.55" />
    <text x="22" y="26.5" textAnchor="middle" fill="#FFFFFF" fontSize="12.5" fontWeight="800" letterSpacing="-0.5">
      IPO
    </text>
  </svg>
);

export const PortfolioFanIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <circle cx="22" cy="22" r="21" fill="#FFFFFF" />
    <rect x="24" y="16" width="4" height="14" rx="0.8" fill="#3B82F6" />
    <rect x="29" y="12" width="4" height="18" rx="0.8" fill="#2563EB" />
    <path d="M10 18 L17 12 L23 15 L31 8" stroke="#16A34A" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="11" y="18" width="18" height="13" rx="2.5" fill="#92400E" />
    <path d="M16 18 V15 C16 14 17 13 18 13 H22 C23 13 24 14 24 15 V18" stroke="#78350F" strokeWidth="2" fill="none" />
    <circle cx="15" cy="24" r="4" fill="#F59E0B" />
    <text x="15" y="26" textAnchor="middle" fill="#78350F" fontSize="5.5" fontWeight="900">
      ₹
    </text>
    <text x="22" y="37" textAnchor="middle" fill="#374151" fontSize="4.2" fontWeight="700">
      PORTFOLIO
    </text>
  </svg>
);

export const CommoditiesFanIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <circle cx="22" cy="22" r="21" fill="#FFFFFF" />
    <rect x="17" y="10" width="12" height="19" rx="2" fill="#1F2937" />
    <rect x="17" y="15" width="12" height="2" fill="#4B5563" />
    <rect x="17" y="22" width="12" height="2" fill="#4B5563" />
    <circle cx="23" cy="19.5" r="2" fill="#E5E7EB" />
    <polygon points="8,30 14,30 16,25 10,25" fill="#FBBF24" />
    <polygon points="15,30 21,30 23,25 17,25" fill="#F59E0B" />
    <polygon points="11.5,25 17.5,25 19.5,20 13.5,20" fill="#FDE047" />
    <path d="M31 20 C31 20 35 25.5 35 28 C35 30.2 33.2 32 31 32 C28.8 32 27 30.2 27 28 C27 25.5 31 20 31 20 Z" fill="#F59E0B" />
  </svg>
);

export const ScreenerFanIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <circle cx="22" cy="22" r="21" fill="#FFFFFF" />
    <circle cx="22" cy="20" r="11" fill="#E2E8F0" stroke="#334155" strokeWidth="2.5" />
    <rect x="15" y="19" width="2.8" height="7" rx="0.8" fill="#475569" />
    <rect x="19" y="15" width="2.8" height="11" rx="0.8" fill="#334155" />
    <rect x="23" y="13" width="2.8" height="13" rx="0.8" fill="#1E293B" />
    <rect x="27" y="16" width="2.8" height="10" rx="0.8" fill="#475569" />
    <text x="22" y="35" textAnchor="middle" fill="#15803D" fontSize="3.8" fontWeight="800">
      SCREENER
    </text>
  </svg>
);

export const AltcoinsFanIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <defs>
      <radialGradient id="altCoinGrad" cx="35%" cy="28%" r="75%">
        <stop offset="0%" stopColor="#A78BFA" />
        <stop offset="58%" stopColor="#6D28D9" />
        <stop offset="100%" stopColor="#3B0764" />
      </radialGradient>
    </defs>
    <circle cx="22" cy="22" r="21" fill="url(#altCoinGrad)" />
    <path
      d="M22 9 L25 18 L34 21 L25 24 L22 33 L19 24 L10 21 L19 18 Z"
      fill="#FDE047"
    />
    <circle cx="32" cy="12" r="2.2" fill="#FFFFFF" opacity="0.9" />
    <text x="22" y="39" textAnchor="middle" fill="#F5F3FF" fontSize="4.2" fontWeight="800" letterSpacing="0.3">
      NEW
    </text>
  </svg>
);

export const FuturesFanIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <circle cx="22" cy="22" r="21" fill="#0F172A" />
    <path d="M11 20 H27 V16 L34 22 L27 28 V24 H11 Z" fill="#22C55E" />
    <path d="M33 13 H18 V10 L11 14.5 L18 19 V16 H33 Z" fill="#F97316" opacity="0.92" />
    <rect x="13" y="29.5" width="18" height="7" rx="3.5" fill="#1E293B" stroke="#38BDF8" strokeWidth="0.8" />
    <text x="22" y="34.5" textAnchor="middle" fill="#7DD3FC" fontSize="4.8" fontWeight="800">
      PERP
    </text>
  </svg>
);

export const SipCalcFanIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <circle cx="22" cy="22" r="21" fill="#FFFFFF" />
    <rect x="10" y="13" width="24" height="20" rx="3.5" fill="#ECFDF5" stroke="#059669" strokeWidth="1.8" />
    <rect x="10" y="13" width="24" height="6" rx="2" fill="#059669" />
    <rect x="14.5" y="26" width="3" height="4.5" rx="0.6" fill="#34D399" />
    <rect x="20.5" y="23" width="3" height="7.5" rx="0.6" fill="#10B981" />
    <rect x="26.5" y="20.5" width="3" height="10" rx="0.6" fill="#047857" />
    <text x="22" y="17.8" textAnchor="middle" fill="#FFFFFF" fontSize="4.5" fontWeight="800">
      SIP
    </text>
  </svg>
);

export const NfoFanIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <defs>
      <radialGradient id="nfoGrad" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#10B981" />
        <stop offset="65%" stopColor="#047857" />
        <stop offset="100%" stopColor="#064E3B" />
      </radialGradient>
    </defs>
    <circle cx="22" cy="22" r="21" fill="url(#nfoGrad)" />
    <path d="M11 33 L35 12" stroke="white" strokeWidth="1.2" opacity="0.45" />
    <text x="22" y="26.5" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800" letterSpacing="-0.3">
      NFO
    </text>
  </svg>
);

export const BondsFanIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <circle cx="22" cy="22" r="21" fill="#FFFBEB" />
    <path
      d="M22 7 L34 12 V22 C34 29 28.5 34.2 22 36.5 C15.5 34.2 10 29 10 22 V12 Z"
      fill="#B45309"
    />
    <path
      d="M22 10.5 L30.8 14.2 V21.8 C30.8 27 26.8 31.1 22 33 C17.2 31.1 13.2 27 13.2 21.8 V14.2 Z"
      fill="#F59E0B"
    />
    <text x="22" y="25.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="900">
      %
    </text>
  </svg>
);

export const UsIpoFanIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <defs>
      <radialGradient id="usIpoGrad" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#EF4444" />
        <stop offset="55%" stopColor="#1E3A8A" />
        <stop offset="100%" stopColor="#0F172A" />
      </radialGradient>
    </defs>
    <circle cx="22" cy="22" r="21" fill="url(#usIpoGrad)" />
    <text x="22" y="19.5" textAnchor="middle" fill="#FDE047" fontSize="6.5" fontWeight="900" letterSpacing="0.8">
      US
    </text>
    <text x="22" y="29.5" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="900" letterSpacing="-0.3">
      IPO
    </text>
  </svg>
);

export const UsEtfFanIcon: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-10 h-10">
    <circle cx="22" cy="22" r="21" fill="#EFF6FF" />
    <rect x="10" y="18" width="5.5" height="12" rx="1.2" fill="#3B82F6" />
    <rect x="17.5" y="13" width="5.5" height="17" rx="1.2" fill="#1D4ED8" />
    <rect x="25" y="15.5" width="5.5" height="14.5" rx="1.2" fill="#1E40AF" />
    <rect x="9" y="30" width="26" height="2" rx="1" fill="#1E3A8A" />
    <text x="22" y="37.5" textAnchor="middle" fill="#1E3A8A" fontSize="4.8" fontWeight="800" letterSpacing="0.4">
      ETF
    </text>
  </svg>
);

