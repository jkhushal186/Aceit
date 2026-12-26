import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  CandlestickChart,
  ChartLine,
  Briefcase,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Flame,
  Moon,
  Palette,
  RotateCcw,
  Star,
  Sun,
  User,
  X,
} from 'lucide-react';
import type {
  AssetClass,
  CandlePoint,
  DrawerType,
  Instrument,
  SectorInfo,
  SortDir,
  SortKey,
  UserProfile,
} from '../types/trading';
import { getProfileAvatarUrl, getProfileInitials } from '../lib/avatar';
import { fetchLiveChart, getYahooSymbol } from '../lib/liveMarket';
import { buildOptionChain, INITIAL_INSTRUMENTS } from '../data/marketData';
import { LiveChart } from './LiveChart';
import { isFiveXEligible } from '../lib/margin';
import {
  formatMarketCap,
  getIndexConstituents,
  parseVolumeValue,
  sortInstruments,
} from '../lib/marketMeta';
import { AceCrest, AceWordmark } from './AceLogo';
import { RocketPanel, type RocketPositionRow } from './RocketPanel';
import {
  AltcoinsFanIcon,
  BondsFanIcon,
  CallPutIcon,
  CommoditiesFanIcon,
  FuturesFanIcon,
  IndexBadge,
  IpoIcon,
  NfoFanIcon,
  PortfolioFanIcon,
  ScreenerFanIcon,
  SipCalcFanIcon,
  StockCircleBadge,
  UsEtfFanIcon,
  UsIpoFanIcon,
} from './StockBadge';

interface DashboardViewProps {
  activeAsset: AssetClass;
  indices: Instrument[];
  assetInstruments?: Instrument[];
  recentlyViewed: Instrument[];
  topSectors: SectorInfo[];
  underperformingSectors: SectorInfo[];
  fanOpen: boolean;
  onToggleFan: (open: boolean) => void;
  onOpenInstrument: (instrumentId: string) => void;
  onToggleWatch: (instrumentId: string) => void;
  watchlistIds?: string[];
  onQuickTrade: (instrumentId: string, side: 'BUY' | 'SELL', qty: number) => void;
  onOpenStory?: (instrumentId: string) => void;
  onOpenDrawer: (drawer: DrawerType) => void;
  onGoToAssets: () => void;
  boostFire: boolean;
  fundsBalance: number;
  positionsCount: number;
  openOrdersCount: number;
  watchlistCount: number;
  totalGain: number;
  totalGainPercent: number;
  onOpenSector: (sector: SectorInfo) => void;
  onboardingMode: boolean;
  onSetOnboardingMode: (open: boolean) => void;
  onCompleteOnboarding: (profile: UserProfile) => void;
  onGuestLogin: () => void;
  userProfile: UserProfile | null;
  isDark?: boolean;
  onToggleCryptoDark?: () => void;
  rocketPositions?: RocketPositionRow[];
  onSquareOffAll?: () => void;
  actionContent?: React.ReactNode;
}

interface FanToolItem {
  id: Exclude<DrawerType, null>;
  label: string;
  shortLabel: string;
  angle: number;
  delayMs: number;
  tint: string;
  accentRing: string;
  Icon: React.FC;
}

const FAN_ITEMS_BY_ASSET: Record<AssetClass, FanToolItem[]> = {
  Stocks: [
    {
      id: 'options',
      label: 'Options Chain',
      shortLabel: 'Options',
      angle: -74,
      delayMs: 0,
      tint: 'from-[#DCFCE7] via-[#E5E7EB] to-[#FEE2E2]',
      accentRing: 'ring-[#16A34A]/65',
      Icon: CallPutIcon,
    },
    {
      id: 'ipo',
      label: 'IPO Hub',
      shortLabel: 'IPO',
      angle: -37,
      delayMs: 45,
      tint: 'from-[#DBEAFE] via-[#E2E4EC] to-[#D6D8E4]',
      accentRing: 'ring-[#2563EB]/65',
      Icon: IpoIcon,
    },
    {
      id: 'portfolio',
      label: 'Portfolio',
      shortLabel: 'Portfolio',
      angle: 0,
      delayMs: 85,
      tint: 'from-[#FEF3C7] via-[#E5E6EB] to-[#DCFCE7]',
      accentRing: 'ring-[#D97706]/65',
      Icon: PortfolioFanIcon,
    },
    {
      id: 'commodities',
      label: 'Commodities',
      shortLabel: 'Commodities',
      angle: 37,
      delayMs: 45,
      tint: 'from-[#FEF9C3] via-[#E5E5EA] to-[#FFEDD5]',
      accentRing: 'ring-[#EA580C]/65',
      Icon: CommoditiesFanIcon,
    },
    {
      id: 'screener',
      label: 'Intraday Screener',
      shortLabel: 'Screener',
      angle: 74,
      delayMs: 0,
      tint: 'from-[#E2E8F0] via-[#E4E4EA] to-[#DCFCE7]',
      accentRing: 'ring-[#0F766E]/65',
      Icon: ScreenerFanIcon,
    },
  ],
  Crypto: [
    {
      id: 'options',
      label: 'Crypto Options',
      shortLabel: 'Options',
      angle: -74,
      delayMs: 0,
      tint: 'from-[#DCFCE7] via-[#E5E7EB] to-[#FEE2E2]',
      accentRing: 'ring-[#16A34A]/65',
      Icon: CallPutIcon,
    },
    {
      id: 'altcoins',
      label: 'Upcoming Alt Coins',
      shortLabel: 'Altcoins',
      angle: -37,
      delayMs: 45,
      tint: 'from-[#EDE9FE] via-[#E2E4EC] to-[#F3E8FF]',
      accentRing: 'ring-[#7C3AED]/65',
      Icon: AltcoinsFanIcon,
    },
    {
      id: 'portfolio',
      label: 'Crypto Portfolio',
      shortLabel: 'Portfolio',
      angle: 0,
      delayMs: 85,
      tint: 'from-[#FEF3C7] via-[#E5E6EB] to-[#DCFCE7]',
      accentRing: 'ring-[#D97706]/65',
      Icon: PortfolioFanIcon,
    },
    {
      id: 'futures',
      label: 'Perpetual Futures',
      shortLabel: 'Futures',
      angle: 37,
      delayMs: 45,
      tint: 'from-[#DBEAFE] via-[#E2E8F0] to-[#DCFCE7]',
      accentRing: 'ring-[#0284C7]/65',
      Icon: FuturesFanIcon,
    },
    {
      id: 'screener',
      label: 'Crypto Screener',
      shortLabel: 'Screener',
      angle: 74,
      delayMs: 0,
      tint: 'from-[#E2E8F0] via-[#E4E4EA] to-[#DCFCE7]',
      accentRing: 'ring-[#0F766E]/65',
      Icon: ScreenerFanIcon,
    },
  ],
  'MF/ETF': [
    {
      id: 'sip',
      label: 'SIP Calculator',
      shortLabel: 'SIP Calc',
      angle: -74,
      delayMs: 0,
      tint: 'from-[#DCFCE7] via-[#E5E7EB] to-[#D1FAE5]',
      accentRing: 'ring-[#059669]/65',
      Icon: SipCalcFanIcon,
    },
    {
      id: 'nfos',
      label: 'Open NFOs',
      shortLabel: 'NFOs',
      angle: -37,
      delayMs: 45,
      tint: 'from-[#D1FAE5] via-[#E2E4EC] to-[#ECFDF5]',
      accentRing: 'ring-[#047857]/65',
      Icon: NfoFanIcon,
    },
    {
      id: 'portfolio',
      label: 'MF & ETF Portfolio',
      shortLabel: 'Portfolio',
      angle: 0,
      delayMs: 85,
      tint: 'from-[#FEF3C7] via-[#E5E6EB] to-[#DCFCE7]',
      accentRing: 'ring-[#D97706]/65',
      Icon: PortfolioFanIcon,
    },
    {
      id: 'bonds',
      label: 'Bonds & T-Bills',
      shortLabel: 'Bonds',
      angle: 37,
      delayMs: 45,
      tint: 'from-[#FEF3C7] via-[#E5E5EA] to-[#FFEDD5]',
      accentRing: 'ring-[#B45309]/65',
      Icon: BondsFanIcon,
    },
    {
      id: 'screener',
      label: 'ETF Screener',
      shortLabel: 'Screener',
      angle: 74,
      delayMs: 0,
      tint: 'from-[#E2E8F0] via-[#E4E4EA] to-[#DCFCE7]',
      accentRing: 'ring-[#0F766E]/65',
      Icon: ScreenerFanIcon,
    },
  ],
  'US Stocks': [
    {
      id: 'options',
      label: 'US Options Chain',
      shortLabel: 'Options',
      angle: -74,
      delayMs: 0,
      tint: 'from-[#DCFCE7] via-[#E5E7EB] to-[#FEE2E2]',
      accentRing: 'ring-[#16A34A]/65',
      Icon: CallPutIcon,
    },
    {
      id: 'usipos',
      label: 'Upcoming US IPOs',
      shortLabel: 'US IPOs',
      angle: -37,
      delayMs: 45,
      tint: 'from-[#DBEAFE] via-[#E2E4EC] to-[#FEE2E2]',
      accentRing: 'ring-[#1D4ED8]/65',
      Icon: UsIpoFanIcon,
    },
    {
      id: 'portfolio',
      label: 'US Portfolio',
      shortLabel: 'Portfolio',
      angle: 0,
      delayMs: 85,
      tint: 'from-[#FEF3C7] via-[#E5E6EB] to-[#DCFCE7]',
      accentRing: 'ring-[#D97706]/65',
      Icon: PortfolioFanIcon,
    },
    {
      id: 'usetfs',
      label: 'Popular US ETFs',
      shortLabel: 'ETFs',
      angle: 37,
      delayMs: 45,
      tint: 'from-[#DBEAFE] via-[#E5E7EB] to-[#E0E7FF]',
      accentRing: 'ring-[#2563EB]/65',
      Icon: UsEtfFanIcon,
    },
    {
      id: 'screener',
      label: 'US Stock Screener',
      shortLabel: 'Screener',
      angle: 74,
      delayMs: 0,
      tint: 'from-[#E2E8F0] via-[#E4E4EA] to-[#DCFCE7]',
      accentRing: 'ring-[#0F766E]/65',
      Icon: ScreenerFanIcon,
    },
  ],
  'Real Estate': [],
};

/**
 * Exact match to Frames 4 & 6 with inline stacked rocket onboarding,
 * hamburger menu icon left of the search bar, and symmetrical animated 5-petal fan.
 */
export const DashboardView: React.FC<DashboardViewProps> = ({
  activeAsset,
  indices,
  assetInstruments = [],
  recentlyViewed,
  topSectors,
  underperformingSectors,
  fanOpen,
  onToggleFan,
  onOpenInstrument,
  onToggleWatch,
  watchlistIds = [],
  onQuickTrade,
  onOpenDrawer,
  onGoToAssets,
  boostFire,
  positionsCount,
  openOrdersCount,
  watchlistCount,
  totalGain,
  totalGainPercent,
  onOpenSector,
  onboardingMode,
  onSetOnboardingMode,
  onCompleteOnboarding,
  onGuestLogin,
  userProfile,
  isDark = false,
  onToggleCryptoDark,
  rocketPositions = [],
  onSquareOffAll,
  actionContent,
}) => {
  const GRID_BTN_STORAGE_KEY = 'ace_it_grid_btn_color_v1';
  const GRID_COLOR_SWATCHES = [
    { label: 'Sand', hex: '#BEB999' },
    { label: 'Emerald', hex: '#059669' },
    { label: 'Ocean', hex: '#2563EB' },
    { label: 'Amber', hex: '#D97706' },
    { label: 'Crimson', hex: '#BE123C' },
    { label: 'Violet', hex: '#7C3AED' },
    { label: 'Graphite', hex: '#1E293B' },
  ];

  const [selectedFanId, setSelectedFanId] = useState<Exclude<DrawerType, null> | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [expandedIndexId, setExpandedIndexId] = useState<string | null>(null);
  const [indexPanelCollapsed, setIndexPanelCollapsed] = useState(false);
  const [optionChainOpen, setOptionChainOpen] = useState(false);
  const [idxSortKey, setIdxSortKey] = useState<SortKey>('marketCap');
  const [idxSortDir, setIdxSortDir] = useState<SortDir>('desc');
  const [idxFilter, setIdxFilter] = useState<'all' | 'gainers' | 'losers' | '5x' | 'volume' | 'active'>('all');
  const [indexChartTimeframe, setIndexChartTimeframe] = useState<'1m' | '5m' | '15m' | '1H' | '1D'>('1m');
  const [indexChartMode, setIndexChartMode] = useState<'candle' | 'line'>('line');
  const [liveIndexCandles, setLiveIndexCandles] = useState<CandlePoint[]>([]);
  const [indexChartLoading, setIndexChartLoading] = useState(false);
  const [gridBtnColor, setGridBtnColor] = useState<string | null>(() => {
    try {
      return localStorage.getItem(GRID_BTN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [gridColorOpen, setGridColorOpen] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const isStocksAsset = activeAsset !== 'Real Estate';
  const avatarUrl = getProfileAvatarUrl(userProfile);
  const initials = getProfileInitials(userProfile);
  const currencyGlyph = activeAsset === 'Crypto' || activeAsset === 'US Stocks' ? '$' : String.fromCharCode(0x20B9);
  const cryptoCircleIds = ['cry-btc', 'cry-eth', 'cry-sol', 'cry-xrp', 'cry-usdt'];
  const cryptoCircleInstruments = cryptoCircleIds.map((id) => assetInstruments?.find((item) => item.id === id)).filter((item): item is Instrument => Boolean(item));

  const getContrastColor = (hex: string): string => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#111216';
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.56 ? '#111216' : '#FFFFFF';
  };

  const applyGridBtnColor = (hex: string | null) => {
    setGridBtnColor(hex);
    try {
      if (hex) localStorage.setItem(GRID_BTN_STORAGE_KEY, hex);
      else localStorage.removeItem(GRID_BTN_STORAGE_KEY);
    } catch {
      // Ignore storage quota issues
    }
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setGridColorOpen(true);
    }, 450);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  useEffect(() => {
    return () => clearLongPress();
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    setExpandedIndexId(null);
    setIndexPanelCollapsed(false);
    setIdxFilter('all');
  }, [activeAsset]);

  useEffect(() => {
    if (!expandedIndexId) {
      setIdxFilter('all');
    }
  }, [expandedIndexId]);

  useEffect(() => {
    if (!fanOpen) setSelectedFanId(null);
  }, [fanOpen, activeAsset]);

  const expandedIndex = useMemo(
    () =>
      isStocksAsset && expandedIndexId
        ? indices.find((i) => i.id === expandedIndexId) ?? null
        : null,
    [isStocksAsset, expandedIndexId, indices],
  );

  const rawExpandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const universe = assetInstruments.filter((item) => item.assetClass === activeAsset);
    if (universe.length === 0) return [];
    return getIndexConstituents(expandedIndex, universe);
  }, [expandedIndex, assetInstruments, activeAsset]);

  useEffect(() => {
    if (!expandedIndex) {
      setLiveIndexCandles([]);
      setIndexChartLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const load = async () => {
      setIndexChartLoading(true);
      try {
        const candles = await fetchLiveChart(getYahooSymbol(expandedIndex), indexChartTimeframe, controller.signal);
        if (!cancelled && !controller.signal.aborted) setLiveIndexCandles(candles.length >= 2 ? candles : []);
      } finally {
        if (!cancelled && !controller.signal.aborted) setIndexChartLoading(false);
      }
    };
    void load();
    const refresh = window.setInterval(() => { void load(); }, 30000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [expandedIndex?.id, indexChartTimeframe]);

  const expandedBreadth = useMemo(() => {
    let adv = 0;
    let dec = 0;
    let flat = 0;
    let live = 0;
    let fiveX = 0;

    for (const item of rawExpandedConstituents) {
      if (isFiveXEligible(item)) fiveX += 1;
      // Only count verified, current quotes in market breadth.
      if (!item.isLive) continue;
      live += 1;
      if (item.changePercent > 0) adv += 1;
      else if (item.changePercent < 0) dec += 1;
      else flat += 1;
    }

    const total = live || 1;
    return {
      adv,
      dec,
      flat,
      live,
      fiveX,
      advPct: (adv / total) * 100,
      flatPct: (flat / total) * 100,
      decPct: (dec / total) * 100,
    };
  }, [rawExpandedConstituents]);

  const optionChainRows = useMemo(
    () => expandedIndex ? buildOptionChain(expandedIndex.price) : [],
    [expandedIndex?.id, expandedIndex?.price],
  );
  const optionChainPcr = useMemo(() => {
    const callOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.callOi) || 0), 0);
    const putOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.putOi) || 0), 0);
    return { ratio: callOi > 0 ? putOi / callOi : 0, putShare: putOi + callOi > 0 ? (putOi / (putOi + callOi)) * 100 : 50 };
  }, [optionChainRows]);

  const expandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const filtered = rawExpandedConstituents.filter((item) => {
      if (idxFilter === 'gainers' && (!item.isLive || item.changePercent <= 0)) return false;
      if (idxFilter === 'losers' && (!item.isLive || item.changePercent >= 0)) return false;
      if (idxFilter === '5x' && !isFiveXEligible(item)) return false;
      if (idxFilter === 'volume' && parseVolumeValue(item.volume) < 1) return false;
      if (idxFilter === 'active' && !item.isLive) return false;
      return true;
    });
    return sortInstruments(filtered, idxSortKey, idxSortDir);
  }, [expandedIndex, rawExpandedConstituents, idxFilter, idxSortKey, idxSortDir]);

  const volumeShockers = useMemo(() => {
    const pool = assetInstruments.filter((item) => item.assetClass !== 'Index');
    const source = pool.length > 0 ? pool : recentlyViewed;
    return [...source]
      .sort((a, b) => parseVolumeValue(b.volume) - parseVolumeValue(a.volume))
      .slice(0, 8);
  }, [assetInstruments, recentlyViewed]);

  const handleIdxSortClick = (key: SortKey) => {
    if (idxSortKey === key) setIdxSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setIdxSortKey(key);
      setIdxSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const fanItems = FAN_ITEMS_BY_ASSET[activeAsset] ?? FAN_ITEMS_BY_ASSET.Stocks;

  return (
    <div
      className={`relative w-full h-full min-h-0 flex flex-col ${expandedIndex ? "justify-start overflow-y-auto" : "justify-between overflow-hidden"} animate-screen-enter transition-colors duration-300 ${
        isDark ? 'bg-[#0B0E14] text-slate-100' : expandedIndex ? 'bg-white text-[#0D0E12]' : 'bg-[#EDEFD9] text-[#0D0E12]'
      }`}
    >
      {/* Subtle Smooth Background Artwork */}
      <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${expandedIndex ? 'hidden' : ''}`} aria-hidden="true">
        {isDark ? (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.07] invert blur-[0.6px]"
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,189,248,0.12)_0%,rgba(16,185,129,0.06)_30%,rgba(11,14,20,0.92)_68%,#07090D_100%)]" />
          </>
        ) : (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.12] mix-blend-multiply blur-[0.4px]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(237,239,217,0.99)_0%,rgba(237,239,217,0.82)_24%,rgba(237,239,217,0.42)_54%,rgba(237,239,217,0.66)_84%,rgba(237,239,217,0.96)_100%)]" />
          </>
        )}
      </div>

      {/* Top Zone: Non-overlapping 3-Column Header + Live Indices Story Rings */}
      <div className="relative z-10 shrink-0">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-3.5 pt-[max(env(safe-area-inset-top,8px),8px)] pb-0.5 min-h-[54px]">
          {/* Left: Ace Wordmark + Crypto Dark Mode ON/OFF pill */}
          <div className="flex items-center gap-1.5 min-w-0 justify-self-start">
            <button
              type="button"
              onClick={onGoToAssets}
              className="flex items-center min-h-[40px] cursor-pointer active:opacity-75 transition-opacity shrink-0"
              aria-label="Switch asset class"
            >
              <AceWordmark size="sm" dark={isDark} />
            </button>

            {activeAsset === 'Crypto' && onToggleCryptoDark && (
              <button
                type="button"
                onClick={onToggleCryptoDark}
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Switch Crypto to light theme' : 'Switch Crypto to dark theme'}
                className={`h-[26px] pl-1 pr-1.5 rounded-full flex items-center gap-1 border text-[9px] font-extrabold tracking-tight shrink-0 cursor-pointer transition-all active:scale-95 ${
                  isDark
                    ? 'bg-[#161E2E] border-white/15 text-[#FACC15] shadow-[0_2px_8px_rgba(0,0,0,0.4)]'
                    : 'bg-white/90 border-black/12 text-[#1E293B] shadow-xs'
                }`}
              >
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                    isDark ? 'bg-[#FACC15]/15 text-[#FACC15]' : 'bg-[#0F172A] text-white'
                  }`}
                >
                  {isDark ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
                </span>
                <span className="leading-none">{isDark ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          {/* Center: AceCrest (strictly isolated center column — never overlaps logo or buttons) */}
          <button
            type="button"
            onClick={onGoToAssets}
            className="justify-self-center flex items-center justify-center min-h-[42px] min-w-[40px] px-1 cursor-pointer active:scale-95 transition-transform shrink-0"
            aria-label="Ace it home emblem"
          >
            <AceCrest
              className="w-[34px] h-[44px]"
              dark={isDark}
            />
          </button>

          {/* Right: Cool Sculpted Funds Badge + PAN/Mail Person Profile Avatar */}
          <div className="flex items-center gap-2 shrink-0 justify-self-end">
            <button
              type="button"
              onClick={() => onOpenDrawer('funds')}
              className={`relative w-[34px] h-[34px] rounded-[11px] flex items-center justify-center cursor-pointer active:scale-90 transition-all border ${
                isDark
                  ? 'bg-gradient-to-br from-[#0F766E] via-[#059669] to-[#064E3B] border-[#34D399]/40 shadow-[0_4px_14px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.3)]'
                  : 'bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#0F766E] border-white/50 shadow-[0_4px_12px_rgba(13,14,18,0.2),inset_0_1px_0_rgba(255,255,255,0.25)]'
              }`}
              aria-label="Funds and wallet"
              title="Funds & Margin"
            >
              <svg viewBox="0 0 28 28" className="w-[21px] h-[21px]" fill="none">
                <rect x="3" y="7" width="22" height="16" rx="4.5" stroke="#ECFDF5" strokeWidth="1.8" />
                <path d="M5 7.5 L18.5 3.5 C19.8 3.1 21 4.1 21 5.4 V7" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="17.5" y="12.2" width="7.5" height="5.6" rx="2.4" fill="#34D399" />
                <circle cx="20.4" cy="15" r="1.1" fill="#064E3B" />
                <text
                  x="11"
                  y="19"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily="var(--font-mono)"
                >
                  {currencyGlyph}
                </text>
              </svg>
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4ADE80] ring-[1.5px] ring-white/90" />
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer('profile')}
              className={`relative w-[34px] h-[34px] rounded-full p-[2px] flex items-center justify-center cursor-pointer active:scale-90 transition-all ${
                avatarUrl
                  ? 'bg-gradient-to-br from-[#16A34A] via-[#38BDF8] to-[#0F766E] shadow-[0_3px_10px_rgba(22,163,74,0.28)]'
                  : isDark
                  ? 'bg-white/15 ring-1 ring-white/25'
                  : 'bg-white shadow-[0_2px_6px_rgba(0,0,0,0.1)] ring-1 ring-black/8'
              }`}
              aria-label="Account profile"
              title={userProfile?.email || userProfile?.fullName || 'Account profile'}
            >
              <div
                className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
                  isDark ? 'bg-[#161D2B]' : 'bg-white'
                }`}
              >
                {avatarUrl && !avatarFailed ? (
                  <img
                    src={avatarUrl}
                    alt={userProfile?.fullName || 'Profile'}
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : userProfile && userProfile.authMethod !== 'guest' ? (
                  <span className="text-[10.5px] font-extrabold text-[#0F766E]">
                    {initials}
                  </span>
                ) : (
                  <User
                    className={`w-[17px] h-[17px] translate-y-[1.5px] ${
                      isDark ? 'text-slate-200 fill-slate-200' : 'text-[#0D0E12] fill-[#0D0E12]'
                    }`}
                  />
                )}
              </div>
              {avatarUrl && (
                <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-[1.5px] ring-white" />
              )}
            </button>
          </div>
        </header>

        {/* Crypto goes straight to its market screen; no constituent/index selector. */}
        {activeAsset !== 'Real Estate' && (
        <>
        {/* Asset circles — index constituents for stocks, key coins for crypto */}
        <div className="w-full pt-3 pb-1.5">
          <div className="relative w-full max-w-[390px] mx-auto px-2">
            <div className="relative z-10 flex items-start gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar px-1 pt-3 pb-2 touch-pan-x">
              {(activeAsset === 'Crypto' ? cryptoCircleInstruments : [...indices].sort((a, b) => ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(a.id) - ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(b.id))).map((idx) => {
                const isUp = idx.change >= 0;
                const isExpanded = expandedIndexId === idx.id;
                return (
                  <div key={idx.id} className="w-[82px] shrink-0 snap-center flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isStocksAsset && activeAsset !== 'Crypto') {
                          setExpandedIndexId((current) => {
                            const next = current === idx.id ? null : idx.id;
                            setIndexPanelCollapsed(false);
                            return next;
                          });
                          setIdxFilter('all');
                        } else {
                          onOpenInstrument(idx.id);
                        }
                      }}
                      className={`relative w-full max-w-[76px] aspect-square rounded-full p-[3px] cursor-pointer active:scale-95 transition-all duration-200 ${isExpanded
                        ? isUp
                          ? 'bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#047857] ring-2 ring-emerald-400/70 shadow-[0_5px_16px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-br from-[#FB7185] via-[#E11D48] to-[#9F1239] ring-2 ring-rose-400/70 shadow-[0_5px_16px_rgba(225,29,72,0.35)]'
                        : isUp
                        ? 'bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#15803D] shadow-[0_3px_10px_rgba(22,163,74,0.24)]'
                        : 'bg-gradient-to-br from-[#F43F5E] via-[#DC2626] to-[#B91C1C] shadow-[0_3px_10px_rgba(220,38,38,0.22)]'
                      }`}
                      aria-label={activeAsset === 'Crypto' ? `Open ${idx.name}` : isStocksAsset ? `Show ${idx.shortName} constituents` : `Open ${idx.shortName} chart`}
                      aria-pressed={isExpanded}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-white shadow-inner">
                        <IndexBadge instrument={idx} />
                      </div>
                    </button>
                    <span className={`h-[3px] w-8 rounded-full transition-all duration-200 ${isExpanded ? (isUp ? 'bg-emerald-500' : 'bg-rose-500') : 'bg-transparent'}`} />

                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {actionContent}

      {/* Full-screen Index Constituents Panel (Stocks ONLY) */}
      {expandedIndex && (
        <div
          className={`absolute z-20 left-2.5 right-2.5 top-[178px] bottom-0 min-h-0 flex flex-col rounded-t-2xl rounded-b-none border border-b-0 shadow-2xl overflow-y-auto overflow-x-hidden animate-fade-in backdrop-blur-md ${
            isDark
              ? 'bg-[#0F1522] border-white/12 text-slate-100'
              : 'bg-white border-[#E8EAF0] text-[#101828]'
          }`}
        >
          <button type="button" onClick={() => setIndexPanelCollapsed((v) => !v)} aria-label={indexPanelCollapsed ? "Expand index overview" : "Collapse index overview"} title={indexPanelCollapsed ? "Expand panel" : "Collapse panel"} className={`sticky top-0 z-40 self-center -mb-2 w-9 h-4 rounded-b-lg flex items-center justify-center border border-t-0 ${isDark ? 'bg-[#0F1522] border-white/15 text-slate-300' : 'bg-white border-[#E8EAF0] text-slate-500'}`}><ChevronDown className={`w-3 h-3 transition-transform ${indexPanelCollapsed ? "rotate-180" : "rotate-0"}`} /></button>
          <div className={`sticky top-0 z-30 px-3 pt-2 pb-2 border-b shrink-0 ${isDark ? 'bg-[#0F1522] border-white/10' : 'bg-white border-[#E8EAF0]'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-x-2.5 gap-y-0.5 whitespace-nowrap overflow-hidden">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.08em] opacity-90 shrink-0"><span className="w-2 h-2 rounded-full bg-rose-600 shadow-[0_0_0_2px_rgba(220,38,38,0.12)]" />INDEX OVERVIEW</span>
                  <span className="inline-flex flex-col items-start leading-none shrink-0">
                    <span className="text-[10.5px] font-extrabold font-mono tabular-nums">{expandedIndex.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    <span className={`mt-0.5 text-[8px] font-mono tabular-nums font-bold ${expandedIndex.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{expandedIndex.change >= 0 ? '+' : ''}{expandedIndex.change.toFixed(2)}</span>
                  </span>
                  <span className={`text-[9px] font-mono tabular-nums font-bold shrink-0 ${expandedIndex.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>({expandedIndex.changePercent >= 0 ? '+' : ''}{expandedIndex.changePercent.toFixed(2)}%)</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => onOpenInstrument(expandedIndex.id)} className="h-8 px-3 rounded-lg bg-gradient-to-br from-[#0B8D61] to-[#047857] text-white text-[10px] font-extrabold shadow-[0_3px_9px_rgba(5,150,105,0.22)] active:scale-[0.97]">Trade</button>
                <button type="button" onClick={() => setOptionChainOpen(v => !v)} className={`text-[9px] font-bold whitespace-nowrap ${optionChainOpen ? 'text-emerald-600' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>{optionChainOpen ? 'Hide chain' : 'Option Chain'}</button>
                <button type="button" onClick={() => { setExpandedIndexId(null); setOptionChainOpen(false); }} className={`text-[9px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`} aria-label="Close index overview">Close</button>
              </div>
            </div>
          </div>
          {!indexPanelCollapsed && (
          <>
          <div className={`mx-3 mt-1 mb-1 rounded-lg px-2.5 py-2 ${isDark ? 'bg-white/[0.04]' : 'bg-[#F8FAFC]'}`}>
            {optionChainOpen ? (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">PUT</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-emerald-100 flex">
                  <div className="h-full bg-rose-500" style={{ width: `${optionChainPcr.putShare}%` }} />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">CALL</span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">P/C {optionChainPcr.ratio.toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">BEARISH</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-rose-100 flex">
                  <div className="h-full bg-rose-600 flex-1" />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">BULLISH</span>
              </div>
            )}
          </div>
          <div className="min-w-0 shrink-0 px-3 pt-1 pb-1">
            {!optionChainOpen && (
              <div className="w-full mb-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2.5 whitespace-nowrap">
                  {(['1m', '5m', '15m', '1H', '1D'] as const).map(tf => <button key={tf} type="button" onClick={() => setIndexChartTimeframe(tf)} className={`shrink-0 py-1 text-[10px] font-bold border-b-2 ${indexChartTimeframe === tf ? 'text-[#111827] border-[#111827] dark:text-white dark:border-white' : isDark ? 'text-slate-400 border-transparent' : 'text-[#667085] border-transparent'}`}>{tf}</button>)}
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <button type="button" onClick={() => setIndexChartMode('line')} aria-label="Line chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'line' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><ChartLine className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setIndexChartMode('candle')} aria-label="Candlestick chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'candle' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><CandlestickChart className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            )}
            {!optionChainOpen && (liveIndexCandles.length >= 2 ? <LiveChart candles={liveIndexCandles} mode={indexChartMode} isPositive={expandedIndex.change >= 0} currency={expandedIndex.currency} sessionHigh={expandedIndex.high} sessionLow={expandedIndex.low} isDark={isDark} height={190} hideSessionHighLow /> : <div className="h-[190px] flex items-center justify-center text-center px-2"><span className="text-[10px] font-semibold opacity-50">{indexChartLoading ? 'Loading…' : 'Live chart unavailable'}</span></div>)}
          </div>
          {optionChainOpen && <section className={`mx-3 mb-2 rounded-xl border overflow-hidden shrink-0 ${isDark ? 'border-white/10 bg-[#141C2B]' : 'border-[#E6E8EE] bg-white'}`}>
            <div className="px-3 py-2 flex items-center justify-between border-b border-black/5"><span className="text-[11px] font-extrabold">Option Chain · {expandedIndex.shortName}</span><span className="text-[9px] opacity-55">CALL / PUT</span></div>
            <div className="grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] text-[9px] font-bold opacity-65 px-1.5 py-2 text-center"><span>CALL OI</span><span className="text-emerald-600">CALL LTP</span><span>STRIKE</span><span className="text-rose-600">PUT LTP</span><span>PUT OI</span></div>
            {optionChainRows.map(row => <div key={row.strike} className={`grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] items-center text-[9.5px] font-mono px-1.5 py-2 text-center border-t ${isDark ? 'border-white/6' : 'border-black/5'}`}>
              <span className="opacity-65">{row.callOi}</span><div className="flex flex-col items-center gap-1"><b className="text-emerald-600">{expandedIndex.currency}{row.callLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><b>{row.strike}</b><div className="flex flex-col items-center gap-1"><b className="text-rose-600">{expandedIndex.currency}{row.putLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><span className="opacity-65">{row.putOi}</span>
            </div>)}
          </section>}
          <div className="flex flex-col min-w-0 shrink-0 overflow-visible">
            <div className="flex flex-col min-w-0 overflow-visible">
          {/* Live Market Breadth + Filter Chips (no search field) */}
          <div
            className={`px-3 pt-2 pb-1.5 space-y-1.5 border-b shrink-0 ${
              isDark ? 'border-white/8 bg-white/[0.02]' : 'border-black/6 bg-white/55'
            }`}
          >
            {/* Breadth Summary & Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold mb-1 gap-2">
                <span className="text-emerald-600 whitespace-nowrap">
                  {expandedBreadth.adv} Advancing
                </span>
                <span className="opacity-55 font-mono tabular-nums whitespace-nowrap">
                  {expandedBreadth.live} live quotes
                </span>
                <span className="text-rose-600 whitespace-nowrap">
                  {expandedBreadth.dec} Declining
                </span>
              </div>
              <div
                className={`h-1.5 rounded-full overflow-hidden flex ${isDark ? 'bg-white/10' : 'bg-black/8'}`}
                aria-label={`${expandedBreadth.adv} advancing, ${expandedBreadth.flat} unchanged, ${expandedBreadth.dec} declining from ${expandedBreadth.live} live quotes`}
              >
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.advPct}%` }}
                />
                <div
                  className="h-full bg-slate-400/65 transition-all duration-500"
                  style={{ width: `${expandedBreadth.flatPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.decPct}%` }}
                />
              </div>
            </div>

            {/* Filter Chips + Sort Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: `All (${rawExpandedConstituents.length})` },
                    { id: 'gainers', label: `Gainers (${expandedBreadth.adv})` },
                    { id: 'losers', label: `Losers (${expandedBreadth.dec})` },
                    { id: '5x', label: `5x (${expandedBreadth.fiveX})` },
                    { id: 'volume', label: 'Volume Shockers' },
                    { id: 'active', label: 'Most Active' },
                  ] as const
                ).map((chip) => {
                  const active = idxFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setIdxFilter(chip.id)}
                      className={`px-2.5 py-1.5 rounded-full border text-[10.5px] font-bold shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111827] border-[#111827] text-white'
                          : isDark
                          ? 'bg-white/6 border-white/10 text-slate-300 hover:bg-white/10'
                          : 'bg-white border-[#E6E8EE] text-[#475467] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sleek Sort Bar */}
          <div
            className={`flex items-center gap-1 px-3 py-1.5 overflow-x-auto no-scrollbar border-b shrink-0 text-[10px] ${
              isDark ? 'border-white/8 bg-white/[0.015]' : 'border-[#EEF0F4] bg-white'
            }`}
          >
            {(
              [
                { key: 'name', label: 'Name' },
                { key: 'price', label: 'Price' },
                { key: 'changePercent', label: '% Chg' },
                { key: 'volume', label: 'Volume' },
                { key: 'marketCap', label: 'Mkt Cap' },
              ] as { key: SortKey; label: string }[]
            ).map((s) => {
              const active = idxSortKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleIdxSortClick(s.key)}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-0.5 shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#16A34A] text-white'
                      : isDark
                      ? 'text-slate-300 hover:bg-white/8'
                      : 'text-[#4B5563] hover:bg-black/5'
                  }`}
                >
                  <span>{s.label}</span>
                  {active &&
                    (idxSortDir === 'desc' ? (
                      <ArrowDown className="w-2.5 h-2.5" />
                    ) : (
                      <ArrowUp className="w-2.5 h-2.5" />
                    ))}
                </button>
              );
            })}
          </div>

          {/* Constituents list — always populated from the selected index universe */}
          <div className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] border-b shrink-0 ${isDark ? 'border-white/8 text-slate-300' : 'border-[#EEF0F4] text-[#475467]'}`}>
            Stocks in {expandedIndex.shortName} · {expandedConstituents.length}
          </div>
          {/* Full-Height Scrollable Constituent List with Ultra-Thin 4px Scrollbar */}
          <div
            className={`flex-none overflow-visible divide-y pr-0.5 ${
              isDark
                ? 'thin-scrollbar-dark divide-white/6'
                : 'thin-scrollbar divide-black/[0.05]'
            }`}
          >
            {expandedConstituents.length === 0 ? (
              <div className="py-12 text-center text-[12.5px] opacity-60">
                No stocks match your current filter.
              </div>
            ) : (
              expandedConstituents.map((item) => {
                const up = item.change >= 0;
                const mcap = formatMarketCap(item);
                const sparkValues = (item.history ?? []).slice(-16).map((candle) => candle.close).filter((value) => Number.isFinite(value));
                const sparkMin = sparkValues.length ? Math.min(...sparkValues) : 0;
                const sparkMax = sparkValues.length ? Math.max(...sparkValues) : 0;
                const sparkPoints = sparkValues.map((value, index) => `${(index / Math.max(1, sparkValues.length - 1)) * 48},${18 - (sparkMax === sparkMin ? 0.5 : (value - sparkMin) / (sparkMax - sparkMin)) * 16}`).join(' ');
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenInstrument(item.id)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpenInstrument(item.id); }}
                    className={`w-full min-h-[54px] flex items-center gap-1.5 px-3 py-2.5 text-left cursor-pointer transition-colors border-b ${
                      isDark ? 'hover:bg-white/6' : 'hover:bg-white/80'
                    }`}
                  >
                    <div className="flex flex-[1_1_42%] items-center gap-1.5 min-w-0 pr-1">
                      <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={up} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[10px] leading-tight font-extrabold whitespace-nowrap">{item.symbol}</span>
                          {isFiveXEligible(item) && <span className="px-1 py-[0.5px] rounded bg-[#DCFCE7] text-[#15803D] text-[7px] font-extrabold shrink-0">5x</span>}
                        </div>
                        <div className="text-[8px] leading-tight opacity-65 whitespace-normal line-clamp-2" title={item.name}>{item.name}</div>
                      </div>
                    </div>
                    <svg viewBox="0 0 44 18" className="w-[11%] h-[18px] shrink-0" aria-label="Price trend">
                      {sparkPoints && <polyline points={sparkPoints} fill="none" stroke={up ? '#10B981' : '#F43F5E'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
                    </svg>
                    <div className="min-w-0 flex-[0_1_23%] text-right font-mono tabular-nums">
                      <div className="text-[9px] font-bold whitespace-nowrap">{item.currency}{item.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      {idxSortKey === 'marketCap' ? (
                        <div className="mt-0.5 text-[8px] font-semibold opacity-65 whitespace-nowrap">{mcap}</div>
                      ) : (
                        <div className={`mt-0.5 text-[8px] font-extrabold whitespace-nowrap ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? '+' : ''}{item.changePercent.toFixed(2)}%</div>
                      )}
                    </div>
                    {idxSortKey !== 'marketCap' && <div className="flex-[0_1_13%] min-w-0 text-right text-[8px] font-semibold opacity-65 whitespace-nowrap">{item.volume || '—'}</div>}
                    <button type="button" onClick={(event) => { event.stopPropagation(); onToggleWatch(item.id); }} className="w-4 h-6 flex items-center justify-center shrink-0" aria-label="Toggle watchlist">
                      <Star className={`w-3 h-3 ${watchlistIds.includes(item.id) ? "fill-[#B0A024] text-[#B0A024]" : "text-[#9CA3AF]"}`} />
                    </button>
                    <ChevronRight className="w-3 h-3 opacity-40 shrink-0" />
                  </div>
                );
              })
            )}
          </div>
          </div>
          </div>
          </>
          )}
        </div>
      )}
      <>
          {/* Middle Zone: Events Pill (left) + Neutral White Watchlist Pill (right) + Rotating Rocket */}
          <div className={`relative z-10 flex-1 flex flex-col justify-end min-h-[192px] pt-1 pb-0 ${expandedIndex ? "hidden" : ""}`}>
        {/* Enhanced Glossy Events Edge Pill (left) with miniature live calendar date */}
        <button
          type="button"
          onClick={() => onOpenDrawer('events')}
          className={`absolute left-0 top-[10px] z-20 flex flex-col items-center justify-center rounded-r-[26px] pl-3 pr-3.5 py-1.5 min-h-[54px] w-[90px] border border-l-0 hover:translate-x-0.5 active:scale-95 transition-all cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 backdrop-blur-md border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.45)]'
              : 'bg-gradient-to-b from-white via-[#FEFEFB] to-[#F3F3EC] border-white shadow-[0_6px_16px_rgba(13,14,18,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(0,0,0,0.04)]'
          }`}
          aria-label="Open market events calendar"
        >
          {!isDark && (
            <span className="pointer-events-none absolute top-0 left-0 right-2 h-[42%] rounded-r-full bg-gradient-to-b from-white/80 to-transparent" />
          )}
          <div className="relative z-10 w-[30px] h-[24px] rounded-[6px] bg-white border border-black/10 shadow-[0_2px_4px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col items-center group-hover:scale-105 transition-transform">
            <div className="w-full h-[7px] bg-gradient-to-r from-[#E11D48] to-[#F43F5E] flex items-center justify-around px-1">
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
            </div>
            <span className="text-[10px] font-black leading-none text-[#0D0E12] mt-[2px] font-mono tabular-nums">
              23
            </span>
          </div>
          <span
            className={`relative z-10 text-[11px] font-bold tracking-tight mt-1 leading-none ${
              isDark ? 'text-slate-100' : 'text-[#111216]'
            }`}
          >
            Events
          </span>
        </button>

        {/* Modern Frosted-Glass Watchlist Edge Pill (right) */}
        <button
          type="button"
          onClick={() => onOpenDrawer('watchlist')}
          className={`absolute right-0 top-[14px] z-20 h-[48px] flex items-center gap-2 rounded-l-[18px] pl-2.5 pr-4 backdrop-blur-xl border border-r-0 hover:-translate-x-1 active:scale-96 transition-all duration-200 cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 border-white/12 shadow-[0_8px_22px_rgba(0,0,0,0.45)] hover:bg-[#1B2436]'
              : 'bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(232,229,218,0.88)_48%,rgba(255,255,255,0.96))] border-white shadow-[0_10px_26px_rgba(13,14,18,0.16),inset_0_1.5px_0_rgba(255,255,255,1),inset_0_-2px_4px_rgba(120,113,98,0.16)] hover:brightness-105'
          }`}
          aria-label="Open watchlist"
        >
          {!isDark && (
            <>
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/95 via-white/35 to-transparent" />
              <span className="pointer-events-none absolute -top-4 left-5 h-8 w-20 rotate-[-24deg] rounded-full bg-white/55 blur-lg" />
            </>
          )}
          <span
            className={`relative z-10 w-[28px] h-[28px] rounded-full flex items-center justify-center shadow-[0_3px_8px_rgba(13,14,18,0.22)] group-hover:scale-106 transition-transform shrink-0 ${
              isDark ? 'bg-[#F8FAFC] text-[#0B0E14]' : 'bg-[#0D0E12] text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isDark ? 'fill-[#0B0E14]' : 'fill-white'}`} />
            {watchlistCount > 0 && (
              <span className="w-[7px] h-[7px] rounded-full bg-[#22C55E] ring-[1.5px] ring-white absolute -top-0.5 -right-0.5" />
            )}
          </span>
          <div className="relative z-10 flex flex-col items-start leading-none">
            <span
              className={`text-[11px] font-extrabold tracking-[-0.015em] whitespace-nowrap ${
                isDark ? 'text-slate-100' : 'text-[#0D0E12]'
              }`}
            >
              Watchlist
            </span>
            <span
              className={`text-[8.5px] font-semibold font-mono tabular-nums mt-[2px] whitespace-nowrap ${
                isDark ? 'text-slate-400' : 'text-[#6B7280]'
              }`}
            >
              {watchlistCount} saved
            </span>
          </div>
        </button>

        {/* Rotating 3D Paper-Plane Rocket Hero with Live Gain & Tappable Sectors */}
        <div className="flex items-end justify-center flex-1 w-full px-1 pt-1 pb-0.5 min-h-0">
          <RocketPanel
            topSectors={topSectors}
            underperformingSectors={underperformingSectors}
            showArrows={fanOpen}
            onSelectSectorStock={onOpenInstrument}
            onOpenSector={onOpenSector}
            onOpenPositions={() => onOpenDrawer('positions')}
            totalGain={totalGain}
            totalGainPercent={totalGainPercent}
            positionsCount={positionsCount}
            positionRows={rocketPositions}
            currency={currencyGlyph as '₹' | '$'}
            onSquareOffAll={onSquareOffAll}
            boostFire={boostFire}
            compact={fanOpen}
            onboardingMode={onboardingMode}
            onSetOnboardingMode={onSetOnboardingMode}
            onCompleteOnboarding={onCompleteOnboarding}
            onGuestLogin={onGuestLogin}
            userProfile={userProfile}
            isDark={isDark}
          />
        </div>
      </div>

      {/* Bottom Zone: Recently viewed + Dead-Center Glossy Grid Button + Search Bar */}
      <div className="relative z-10 shrink-0 pb-2.5 pt-0">
        {!fanOpen ? (
          <div className="flex flex-col animate-fade-in">
            {/* Volume Shockers strip — positioned cleanly above Recently viewed */}
            {volumeShockers.length > 0 && (
              <div className="mb-2.5">
                <div className="flex items-center justify-between px-4 pb-1">
                  <div className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span
                      className={`text-[11.5px] font-bold ${
                        isDark ? 'text-slate-100' : 'text-[#111216]'
                      }`}
                    >
                      Volume shockers
                    </span>
                  </div>
                  <button type="button" onClick={() => onOpenDrawer('allstocks')} className={`text-[11px] font-medium cursor-pointer ${isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#0F766E]'}`}>Show All</button>
                </div>
                <div className="px-3.5 py-0.5 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-2 w-max">
                    {volumeShockers.map((stk) => {
                      const up = stk.change >= 0;
                      return (
                        <button
                          key={`vol-${stk.id}`}
                          type="button"
                          onClick={() => onOpenInstrument(stk.id)}
                          className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-2xl border shrink-0 cursor-pointer active:scale-95 transition-all ${
                            isDark
                              ? 'bg-[#141C2B]/90 border-white/10 hover:bg-[#1A2438]'
                              : 'bg-white/85 border-black/8 hover:bg-white shadow-[0_2px_8px_rgba(13,14,18,0.06)]'
                          }`}
                        >
                          <StockCircleBadge
                            badgeKey={stk.badgeKey}
                            symbol={stk.symbol}
                            size="sm"
                            isPositive={up}
                          />
                          <div className="text-left leading-tight">
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-[11px] font-extrabold ${
                                  isDark ? 'text-white' : 'text-[#0D0E12]'
                                }`}
                              >
                                {stk.symbol}
                              </span>
                              <span
                                className={`text-[9.5px] font-mono font-bold ${
                                  up ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {up ? '+' : ''}
                                {stk.changePercent.toFixed(1)}%
                              </span>
                            </div>
                            <div
                              className={`text-[9.5px] font-mono tabular-nums font-semibold ${
                                isDark ? 'text-amber-300/90' : 'text-[#9A3412]'
                              }`}
                            >
                              Vol {stk.volume || '—'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Recently viewed header */}
            <div className="flex items-center justify-between px-4 pb-1">
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11.5px] font-semibold underline underline-offset-2 cursor-pointer ${
                  isDark ? 'text-slate-100' : 'text-[#111216]'
                }`}
              >
                Recently viewed
              </button>
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11px] font-medium cursor-pointer ${
                  isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#8E2E42]'
                }`}
              >
                Show all
              </button>
            </div>

            {/* Clean transparent Recently viewed stock circles */}
            <div className="px-3.5 py-1.5 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-3 w-max sm:mx-auto">
                {recentlyViewed.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => onOpenInstrument(stk.id)}
                    className="group relative rounded-full active:scale-90 transition-transform cursor-pointer shrink-0"
                    aria-label={`Open ${stk.shortName} chart and trade`}
                  >
                    <StockCircleBadge
                      badgeKey={stk.badgeKey}
                      symbol={stk.symbol}
                      weight={stk.weight}
                      isPositive={stk.change >= 0}
                      storyRing={true}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Positions Pill | Centered 4-Dot Nav | Orders Pill */}
            <div className="grid grid-cols-3 items-center px-3.5 pt-3 pb-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenDrawer('positions')}
                className={`justify-self-start relative h-[40px] min-w-[112px] px-4 rounded-2xl flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? positionsCount === 0
                      ? 'bg-[#151C2A] border border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                      : totalGain >= 0
                      ? 'bg-[#0F241A] border-[2px] border-[#22C55E] text-[#86EFAC] shadow-[0_4px_14px_rgba(22,163,74,0.3)]'
                      : 'bg-[#2A1216] border-[2px] border-[#F43F5E] text-[#FDA4AF] shadow-[0_4px_14px_rgba(244,63,94,0.3)]'
                    : positionsCount === 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                    : totalGain >= 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#16A34A] text-[#14532D] shadow-[0_4px_12px_rgba(22,163,74,0.22),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(22,163,74,0.08)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#DC2626] text-[#7F1D1D] shadow-[0_4px_12px_rgba(220,38,38,0.24),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(220,38,38,0.08)]'
                }`}
              >
                {positionsCount > 0 && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] overflow-hidden">
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave-slow absolute bottom-0 left-0 w-[200%] h-full opacity-45"
                    >
                      <path
                        d="M0,12 C25,4 75,20 100,12 C125,4 175,20 200,12 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#4ADE80' : '#FB7185'}
                      />
                    </svg>
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave absolute bottom-0 left-0 w-[200%] h-full opacity-65"
                    >
                      <path
                        d="M0,14 C25,21 75,7 100,14 C125,21 175,7 200,14 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#16A34A' : '#DC2626'}
                      />
                    </svg>
                  </div>
                )}
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <Briefcase
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    positionsCount === 0
                      ? isDark
                        ? 'text-slate-300'
                        : 'text-[#3F3F46]'
                      : totalGain >= 0
                      ? isDark
                        ? 'text-[#4ADE80]'
                        : 'text-[#15803D]'
                      : isDark
                      ? 'text-[#FB7185]'
                      : 'text-[#DC2626]'
                  }`}
                />
                <span className="relative z-10">Positions</span>
                {positionsCount > 0 && (
                  <span
                    className={`relative z-10 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0 ${
                      totalGain >= 0 ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                    }`}
                  >
                    {positionsCount}
                  </span>
                )}
              </button>

              {/* Smooth Glossy Sculpted 4-Dot Clover Navigation Button (Long-press to customize color) */}
              <div className="justify-self-center relative">
                {gridColorOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setGridColorOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      className={`absolute bottom-[56px] left-1/2 -translate-x-1/2 z-50 w-[238px] p-3 rounded-2xl border shadow-2xl animate-fade-in ${
                        isDark
                          ? 'bg-[#141C2B] border-white/15 text-slate-100'
                          : 'bg-white border-black/10 text-[#0D0E12]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                          <Palette className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>Button Color</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGridColorOpen(false)}
                          className="p-0.5 rounded-md opacity-60 hover:opacity-100 cursor-pointer"
                          aria-label="Close color picker"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        {GRID_COLOR_SWATCHES.map((swatch) => {
                          const selected = gridBtnColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => applyGridBtnColor(swatch.hex)}
                              title={swatch.label}
                              aria-label={`Set button color to ${swatch.label}`}
                              className={`w-6 h-6 rounded-full cursor-pointer transition-transform active:scale-90 ${
                                selected ? 'ring-2 ring-offset-2 ring-[#0F766E] scale-110' : 'ring-1 ring-black/15'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/8 dark:border-white/10">
                        <label className="flex items-center gap-1.5 text-[10.5px] font-bold cursor-pointer">
                          <input
                            type="color"
                            value={gridBtnColor || (isDark ? '#1A2233' : '#BEB999')}
                            onChange={(e) => applyGridBtnColor(e.target.value)}
                            className="w-6 h-6 rounded-md border-0 p-0 bg-transparent cursor-pointer"
                          />
                          <span>Custom</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            applyGridBtnColor(null);
                            setGridColorOpen(false);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold bg-black/5 hover:bg-black/10 dark:bg-white/10 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onPointerDown={handleGridPointerDown}
                  onPointerMove={handleGridPointerMove}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (longPressFiredRef.current) {
                      longPressFiredRef.current = false;
                      return;
                    }
                    setGridColorOpen(false);
                    onToggleFan(true);
                  }}
                  style={
                    gridBtnColor
                      ? {
                          background: `linear-gradient(145deg, color-mix(in srgb, ${gridBtnColor} 68%, white 32%) 0%, color-mix(in srgb, ${gridBtnColor} 72%, transparent) 100%)`,
                          borderColor: 'rgba(255,255,255,0.72)',
                          boxShadow: '0 8px 20px rgba(13,14,18,0.16), inset 0 1px 0 rgba(255,255,255,0.78)',
                        }
                      : undefined
                  }
                  className={`relative w-[58px] h-[52px] rounded-[18px] active:scale-92 border backdrop-blur-2xl flex items-center justify-center transition-all duration-200 cursor-pointer overflow-hidden group select-none shadow-[0_10px_24px_rgba(13,14,18,0.19),inset_0_1.5px_0_rgba(255,255,255,0.98),inset_0_-2px_4px_rgba(110,100,82,0.16)] ${
                    gridBtnColor
                      ? 'border-white/65'
                      : isDark
                      ? 'bg-slate-100/10 border-white/25'
                      : 'bg-[linear-gradient(145deg,#FFFFFF_0%,#F0EEE7_38%,#DCD8CB_58%,#FFFFFF_100%)] hover:brightness-105 border-white'
                  }`}
                  aria-label="Open trading tools fan menu (long press to change color)"
                  title="Tap for tools · Long-press to change color"
                >
                  <span className="pointer-events-none absolute inset-[1px] rounded-[15px] bg-gradient-to-br from-white/65 via-white/10 to-transparent opacity-90" />
                  <span className="pointer-events-none absolute -top-3 -left-2 h-7 w-14 rotate-[-28deg] rounded-full bg-white/55 blur-md" />
                  {!isDark && <span className="pointer-events-none absolute inset-x-2 bottom-2 h-px bg-gradient-to-r from-transparent via-[#A9A18F]/35 to-transparent" />}
                  <svg
                    viewBox="0 0 28 28"
                    className="relative z-10 w-[22px] h-[22px] group-hover:scale-105 transition-transform"
                    fill={
                      gridBtnColor
                        ? getContrastColor(gridBtnColor)
                        : isDark
                        ? '#F8FAFC'
                        : '#111216'
                    }
                  >
                    <rect x="4.5" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="4.5" y="15.7" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="15.7" width="7.8" height="7.8" rx="3.2" />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDrawer('orders')}
                className={`justify-self-end relative h-[40px] min-w-[104px] px-4 rounded-2xl border flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? 'bg-[#151C2A] border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                }`}
              >
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <ClipboardList className={`relative z-10 w-3.5 h-3.5 shrink-0 ${isDark ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'}`} />
                <span className="relative z-10">Orders</span>
                {openOrdersCount > 0 && (
                  <span className="relative z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-[#2563EB] text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0">
                    {openOrdersCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Enhanced Interactive 5-Petal Radial Fan with Single Non-Overlapping Label on Hover */
          <div className="relative h-[160px] w-full flex flex-col items-center justify-end pb-0.5 select-none">
            <div
              className="relative w-[348px] h-[156px]"
              onMouseLeave={() => setSelectedFanId(null)}
            >
              {fanItems.map(({ id, label, shortLabel, angle, delayMs, tint, accentRing, Icon }) => {
                const isSelected = selectedFanId === id;
                const hasSelection = selectedFanId !== null;
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseEnter={() => setSelectedFanId(id)}
                    onFocus={() => setSelectedFanId(id)}
                    onBlur={() => setSelectedFanId((curr) => (curr === id ? null : curr))}
                    onClick={() => onOpenDrawer(id)}
                    style={
                      {
                        '--petal-deg': `${angle}deg`,
                        transform: `rotate(${angle}deg) ${
                          isSelected ? 'scale(1.12)' : hasSelection ? 'scale(0.84)' : 'scale(1)'
                        }`,
                        animationDelay: `${delayMs}ms`,
                        left: '50%',
                        bottom: '22px',
                        marginLeft: isSelected ? '-38px' : hasSelection ? '-23px' : '-26px',
                        transformOrigin: '50% 100%',
                      } as React.CSSProperties
                    }
                    className={`fan-petal-item group absolute flex flex-col items-center justify-start cursor-pointer focus:outline-none transition-all duration-300 ease-[cubic-bezier(0.22,1.3,0.36,1)] ${
                      isSelected
                        ? 'z-30 w-[76px] h-[156px] pt-2 opacity-100'
                        : hasSelection
                        ? 'z-10 w-[46px] h-[106px] pt-1 opacity-55 hover:opacity-85'
                        : 'z-10 w-[52px] h-[126px] pt-1.5 opacity-100 hover:h-[136px]'
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    <span
                      className={`absolute inset-0 bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? 'opacity-100 shadow-[0_12px_28px_rgba(13,14,18,0.22)]'
                          : 'opacity-95 shadow-[0_3px_10px_rgba(13,14,18,0.08)] group-hover:brightness-95'
                      }`}
                      style={{
                        clipPath: 'polygon(50% 100%, 4% 22%, 18% 4%, 50% 0%, 82% 4%, 96% 22%)',
                        borderRadius: isSelected ? '38px 38px 8px 8px' : '26px 26px 6px 6px',
                      }}
                    />
                    <span
                      className={`absolute top-0 left-0 rounded-full bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? `w-[76px] h-[76px] opacity-100 ring-[3px] ${accentRing} shadow-[0_8px_20px_rgba(13,14,18,0.18)]`
                          : hasSelection
                          ? 'w-[46px] h-[46px] opacity-90 shadow-xs'
                          : 'w-[52px] h-[52px] opacity-95 shadow-xs'
                      }`}
                    />
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-10 rounded-full shadow-sm ring-1 ring-black/6 bg-white flex items-center justify-center transition-all duration-300 ${
                        isSelected
                          ? 'w-[60px] h-[60px] scale-105 shadow-lg'
                          : hasSelection
                          ? 'w-[34px] h-[34px]'
                          : 'w-[38px] h-[38px] group-hover:scale-108 group-active:scale-95'
                      }`}
                    >
                      <Icon />
                    </span>
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-20 mt-1 rounded-full whitespace-nowrap leading-none transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#111216] text-white text-[9.5px] font-extrabold px-2 py-[3px] shadow-md'
                          : hasSelection
                          ? 'opacity-0 pointer-events-none'
                          : 'bg-white/92 text-[#111216] text-[7.5px] font-bold px-1.5 py-[2px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}

              {/* Center Glossy White Circle X Close Button */}
              <button
                type="button"
                onClick={() => onToggleFan(false)}
                className={`absolute left-1/2 -translate-x-1/2 bottom-[2px] z-40 w-[46px] h-[46px] rounded-full border flex items-center justify-center hover:brightness-98 active:scale-90 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#1A2233] border-white/15 text-slate-100 shadow-[0_8px_20px_rgba(0,0,0,0.5)]'
                    : 'bg-gradient-to-b from-white to-[#F1F1EB] border-white text-[#0D0E12] shadow-[0_6px_14px_rgba(0,0,0,0.14),inset_0_1.5px_1px_rgba(255,255,255,0.9)]'
                }`}
                aria-label="Close tools menu"
              >
                <X className="w-5.5 h-5.5 stroke-[2.2]" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Bar: Hamburger Menu (≡) + Search Capsule + Glowing Cobalt Ring Orb */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 pt-1 pb-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDrawer('menu')}
            className={`w-[36px] h-[38px] rounded-xl flex items-center justify-center shrink-0 active:scale-90 transition-all cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
            }`}
            aria-label="Open menu"
          >
            <svg viewBox="0 0 28 20" className="w-[24px] h-[17px]" fill="none">
              <line x1="2" y1="3" x2="26" y2="3" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="10" x2="26" y2="10" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="17" x2="26" y2="17" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('search')}
            className={`flex-1 h-[38px] rounded-full border px-3.5 flex items-center justify-center transition-colors cursor-pointer min-w-0 ${
              isDark
                ? 'bg-[#151C2A] border-white/15 hover:bg-[#1C2538]'
                : 'bg-[#F9F9F4] border-[#9E9F93] shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] hover:bg-white'
            }`}
            aria-label={`Search ${activeAsset}`}
          >
            <span className={`text-[14px] font-normal tracking-[-0.01em] truncate ${isDark ? 'text-slate-200' : 'text-[#0D0E12]'}`}>
              {activeAsset === 'Crypto'
                ? 'Search crypto coins & tokens'
                : activeAsset === 'US Stocks'
                ? 'Search US stocks & tech'
                : activeAsset === 'MF/ETF'
                ? "Search MF's, ETF's & Bonds"
                : 'Search For stocks,ipo &'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('quicktrade')}
            className="ace-blue-orb w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 relative active:scale-90 transition-transform cursor-pointer"
            aria-label="Instant quick trade pad"
          >
            <span className="animate-orb-ring w-[22px] h-[22px] rounded-full border-[2px] border-[#3B82F6] shadow-[0_0_8px_#2563EB,inset_0_0_6px_#60A5FA] block" />
          </button>
        </div>

        <div className="h-[env(safe-area-inset-bottom,2px)]" />
      </div>
      </>
    </div>
  );
};
 : '₹';
  const cryptoCircleIds = ['cry-btc', 'cry-eth', 'cry-sol', 'cry-xrp', 'cry-usdt'];
  const cryptoCircleInstruments = cryptoCircleIds.map((id) => assetInstruments?.find((item) => item.id === id)).filter((item): item is Instrument => Boolean(item));

  const getContrastColor = (hex: string): string => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#111216';
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.56 ? '#111216' : '#FFFFFF';
  };

  const applyGridBtnColor = (hex: string | null) => {
    setGridBtnColor(hex);
    try {
      if (hex) localStorage.setItem(GRID_BTN_STORAGE_KEY, hex);
      else localStorage.removeItem(GRID_BTN_STORAGE_KEY);
    } catch {
      // Ignore storage quota issues
    }
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setGridColorOpen(true);
    }, 450);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  useEffect(() => {
    return () => clearLongPress();
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    setExpandedIndexId(null);
    setIndexPanelCollapsed(false);
    setIdxFilter('all');
  }, [activeAsset]);

  useEffect(() => {
    if (!expandedIndexId) {
      setIdxFilter('all');
    }
  }, [expandedIndexId]);

  useEffect(() => {
    if (!fanOpen) setSelectedFanId(null);
  }, [fanOpen, activeAsset]);

  const expandedIndex = useMemo(
    () =>
      isStocksAsset && expandedIndexId
        ? indices.find((i) => i.id === expandedIndexId) ?? null
        : null,
    [isStocksAsset, expandedIndexId, indices],
  );

  const rawExpandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const universe = assetInstruments.filter((item) => item.assetClass === activeAsset);
    if (universe.length === 0) return [];
    return getIndexConstituents(expandedIndex, universe);
  }, [expandedIndex, assetInstruments, activeAsset]);

  useEffect(() => {
    if (!expandedIndex) {
      setLiveIndexCandles([]);
      setIndexChartLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const load = async () => {
      setIndexChartLoading(true);
      try {
        const candles = await fetchLiveChart(getYahooSymbol(expandedIndex), indexChartTimeframe, controller.signal);
        if (!cancelled && !controller.signal.aborted) setLiveIndexCandles(candles.length >= 2 ? candles : []);
      } finally {
        if (!cancelled && !controller.signal.aborted) setIndexChartLoading(false);
      }
    };
    void load();
    const refresh = window.setInterval(() => { void load(); }, 30000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [expandedIndex?.id, indexChartTimeframe]);

  const expandedBreadth = useMemo(() => {
    let adv = 0;
    let dec = 0;
    let flat = 0;
    let live = 0;
    let fiveX = 0;

    for (const item of rawExpandedConstituents) {
      if (isFiveXEligible(item)) fiveX += 1;
      // Only count verified, current quotes in market breadth.
      if (!item.isLive) continue;
      live += 1;
      if (item.changePercent > 0) adv += 1;
      else if (item.changePercent < 0) dec += 1;
      else flat += 1;
    }

    const total = live || 1;
    return {
      adv,
      dec,
      flat,
      live,
      fiveX,
      advPct: (adv / total) * 100,
      flatPct: (flat / total) * 100,
      decPct: (dec / total) * 100,
    };
  }, [rawExpandedConstituents]);

  const optionChainRows = useMemo(
    () => expandedIndex ? buildOptionChain(expandedIndex.price) : [],
    [expandedIndex?.id, expandedIndex?.price],
  );
  const optionChainPcr = useMemo(() => {
    const callOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.callOi) || 0), 0);
    const putOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.putOi) || 0), 0);
    return { ratio: callOi > 0 ? putOi / callOi : 0, putShare: putOi + callOi > 0 ? (putOi / (putOi + callOi)) * 100 : 50 };
  }, [optionChainRows]);

  const expandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const filtered = rawExpandedConstituents.filter((item) => {
      if (idxFilter === 'gainers' && (!item.isLive || item.changePercent <= 0)) return false;
      if (idxFilter === 'losers' && (!item.isLive || item.changePercent >= 0)) return false;
      if (idxFilter === '5x' && !isFiveXEligible(item)) return false;
      if (idxFilter === 'volume' && parseVolumeValue(item.volume) < 1) return false;
      if (idxFilter === 'active' && !item.isLive) return false;
      return true;
    });
    return sortInstruments(filtered, idxSortKey, idxSortDir);
  }, [expandedIndex, rawExpandedConstituents, idxFilter, idxSortKey, idxSortDir]);

  const volumeShockers = useMemo(() => {
    const pool = assetInstruments.filter((item) => item.assetClass !== 'Index');
    const source = pool.length > 0 ? pool : recentlyViewed;
    return [...source]
      .sort((a, b) => parseVolumeValue(b.volume) - parseVolumeValue(a.volume))
      .slice(0, 8);
  }, [assetInstruments, recentlyViewed]);

  const handleIdxSortClick = (key: SortKey) => {
    if (idxSortKey === key) setIdxSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setIdxSortKey(key);
      setIdxSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const fanItems = FAN_ITEMS_BY_ASSET[activeAsset] ?? FAN_ITEMS_BY_ASSET.Stocks;

  return (
    <div
      className={`relative w-full h-full min-h-0 flex flex-col ${expandedIndex ? "justify-start overflow-y-auto" : "justify-between overflow-hidden"} animate-screen-enter transition-colors duration-300 ${
        isDark ? 'bg-[#0B0E14] text-slate-100' : expandedIndex ? 'bg-white text-[#0D0E12]' : 'bg-[#EDEFD9] text-[#0D0E12]'
      }`}
    >
      {/* Subtle Smooth Background Artwork */}
      <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${expandedIndex ? 'hidden' : ''}`} aria-hidden="true">
        {isDark ? (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.07] invert blur-[0.6px]"
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,189,248,0.12)_0%,rgba(16,185,129,0.06)_30%,rgba(11,14,20,0.92)_68%,#07090D_100%)]" />
          </>
        ) : (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.12] mix-blend-multiply blur-[0.4px]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(237,239,217,0.99)_0%,rgba(237,239,217,0.82)_24%,rgba(237,239,217,0.42)_54%,rgba(237,239,217,0.66)_84%,rgba(237,239,217,0.96)_100%)]" />
          </>
        )}
      </div>

      {/* Top Zone: Non-overlapping 3-Column Header + Live Indices Story Rings */}
      <div className="relative z-10 shrink-0">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-3.5 pt-[max(env(safe-area-inset-top,8px),8px)] pb-0.5 min-h-[54px]">
          {/* Left: Ace Wordmark + Crypto Dark Mode ON/OFF pill */}
          <div className="flex items-center gap-1.5 min-w-0 justify-self-start">
            <button
              type="button"
              onClick={onGoToAssets}
              className="flex items-center min-h-[40px] cursor-pointer active:opacity-75 transition-opacity shrink-0"
              aria-label="Switch asset class"
            >
              <AceWordmark size="sm" dark={isDark} />
            </button>

            {activeAsset === 'Crypto' && onToggleCryptoDark && (
              <button
                type="button"
                onClick={onToggleCryptoDark}
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Switch Crypto to light theme' : 'Switch Crypto to dark theme'}
                className={`h-[26px] pl-1 pr-1.5 rounded-full flex items-center gap-1 border text-[9px] font-extrabold tracking-tight shrink-0 cursor-pointer transition-all active:scale-95 ${
                  isDark
                    ? 'bg-[#161E2E] border-white/15 text-[#FACC15] shadow-[0_2px_8px_rgba(0,0,0,0.4)]'
                    : 'bg-white/90 border-black/12 text-[#1E293B] shadow-xs'
                }`}
              >
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                    isDark ? 'bg-[#FACC15]/15 text-[#FACC15]' : 'bg-[#0F172A] text-white'
                  }`}
                >
                  {isDark ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
                </span>
                <span className="leading-none">{isDark ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          {/* Center: AceCrest (strictly isolated center column — never overlaps logo or buttons) */}
          <button
            type="button"
            onClick={onGoToAssets}
            className="justify-self-center flex items-center justify-center min-h-[42px] min-w-[40px] px-1 cursor-pointer active:scale-95 transition-transform shrink-0"
            aria-label="Ace it home emblem"
          >
            <AceCrest
              className="w-[34px] h-[44px]"
              dark={isDark}
            />
          </button>

          {/* Right: Cool Sculpted Funds Badge + PAN/Mail Person Profile Avatar */}
          <div className="flex items-center gap-2 shrink-0 justify-self-end">
            <button
              type="button"
              onClick={() => onOpenDrawer('funds')}
              className={`relative w-[34px] h-[34px] rounded-[11px] flex items-center justify-center cursor-pointer active:scale-90 transition-all border ${
                isDark
                  ? 'bg-gradient-to-br from-[#0F766E] via-[#059669] to-[#064E3B] border-[#34D399]/40 shadow-[0_4px_14px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.3)]'
                  : 'bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#0F766E] border-white/50 shadow-[0_4px_12px_rgba(13,14,18,0.2),inset_0_1px_0_rgba(255,255,255,0.25)]'
              }`}
              aria-label="Funds and wallet"
              title="Funds & Margin"
            >
              <svg viewBox="0 0 28 28" className="w-[21px] h-[21px]" fill="none">
                <rect x="3" y="7" width="22" height="16" rx="4.5" stroke="#ECFDF5" strokeWidth="1.8" />
                <path d="M5 7.5 L18.5 3.5 C19.8 3.1 21 4.1 21 5.4 V7" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="17.5" y="12.2" width="7.5" height="5.6" rx="2.4" fill="#34D399" />
                <circle cx="20.4" cy="15" r="1.1" fill="#064E3B" />
                <text
                  x="11"
                  y="19"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily="var(--font-mono)"
                >
                  {currencyGlyph}
                </text>
              </svg>
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4ADE80] ring-[1.5px] ring-white/90" />
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer('profile')}
              className={`relative w-[34px] h-[34px] rounded-full p-[2px] flex items-center justify-center cursor-pointer active:scale-90 transition-all ${
                avatarUrl
                  ? 'bg-gradient-to-br from-[#16A34A] via-[#38BDF8] to-[#0F766E] shadow-[0_3px_10px_rgba(22,163,74,0.28)]'
                  : isDark
                  ? 'bg-white/15 ring-1 ring-white/25'
                  : 'bg-white shadow-[0_2px_6px_rgba(0,0,0,0.1)] ring-1 ring-black/8'
              }`}
              aria-label="Account profile"
              title={userProfile?.email || userProfile?.fullName || 'Account profile'}
            >
              <div
                className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
                  isDark ? 'bg-[#161D2B]' : 'bg-white'
                }`}
              >
                {avatarUrl && !avatarFailed ? (
                  <img
                    src={avatarUrl}
                    alt={userProfile?.fullName || 'Profile'}
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : userProfile && userProfile.authMethod !== 'guest' ? (
                  <span className="text-[10.5px] font-extrabold text-[#0F766E]">
                    {initials}
                  </span>
                ) : (
                  <User
                    className={`w-[17px] h-[17px] translate-y-[1.5px] ${
                      isDark ? 'text-slate-200 fill-slate-200' : 'text-[#0D0E12] fill-[#0D0E12]'
                    }`}
                  />
                )}
              </div>
              {avatarUrl && (
                <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-[1.5px] ring-white" />
              )}
            </button>
          </div>
        </header>

        {/* Crypto goes straight to its market screen; no constituent/index selector. */}
        {activeAsset !== 'Crypto' && (
        <>
        {/* Connected index selector — circle taps switch the panel below */}
        <div className="w-full pt-3 pb-1.5">
          <div className="relative w-full max-w-[390px] mx-auto px-2">
            <div className="relative z-10 flex items-start gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar px-1 pt-3 pb-2 touch-pan-x">
              {[...indices].sort((a, b) => ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(a.id) - ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(b.id)).map((idx) => {
                const isUp = idx.change >= 0;
                const isExpanded = expandedIndexId === idx.id;
                return (
                  <div key={idx.id} className="w-[82px] shrink-0 snap-center flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isStocksAsset) {
                          setExpandedIndexId((current) => {
                            const next = current === idx.id ? null : idx.id;
                            setIndexPanelCollapsed(false);
                            return next;
                          });
                          setIdxFilter('all');
                        } else {
                          onOpenInstrument(idx.id);
                        }
                      }}
                      className={`relative w-full max-w-[76px] aspect-square rounded-full p-[3px] cursor-pointer active:scale-95 transition-all duration-200 ${isExpanded
                        ? isUp
                          ? 'bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#047857] ring-2 ring-emerald-400/70 shadow-[0_5px_16px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-br from-[#FB7185] via-[#E11D48] to-[#9F1239] ring-2 ring-rose-400/70 shadow-[0_5px_16px_rgba(225,29,72,0.35)]'
                        : isUp
                        ? 'bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#15803D] shadow-[0_3px_10px_rgba(22,163,74,0.24)]'
                        : 'bg-gradient-to-br from-[#F43F5E] via-[#DC2626] to-[#B91C1C] shadow-[0_3px_10px_rgba(220,38,38,0.22)]'
                      }`}
                      aria-label={isStocksAsset ? `Show ${idx.shortName} constituents` : `Open ${idx.shortName} chart`}
                      aria-pressed={isExpanded}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-white shadow-inner">
                        <IndexBadge instrument={idx} />
                      </div>
                    </button>
                    <span className={`h-[3px] w-8 rounded-full transition-all duration-200 ${isExpanded ? (isUp ? 'bg-emerald-500' : 'bg-rose-500') : 'bg-transparent'}`} />

                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {actionContent}

      {/* Full-screen Index Constituents Panel (Stocks ONLY) */}
      {expandedIndex && (
        <div
          className={`absolute z-20 left-2.5 right-2.5 top-[178px] bottom-0 min-h-0 flex flex-col rounded-t-2xl rounded-b-none border border-b-0 shadow-2xl overflow-y-auto overflow-x-hidden animate-fade-in backdrop-blur-md ${
            isDark
              ? 'bg-[#0F1522] border-white/12 text-slate-100'
              : 'bg-white border-[#E8EAF0] text-[#101828]'
          }`}
        >
          <button type="button" onClick={() => setIndexPanelCollapsed((v) => !v)} aria-label={indexPanelCollapsed ? "Expand index overview" : "Collapse index overview"} title={indexPanelCollapsed ? "Expand panel" : "Collapse panel"} className={`sticky top-0 z-40 self-center -mb-2 w-9 h-4 rounded-b-lg flex items-center justify-center border border-t-0 ${isDark ? 'bg-[#0F1522] border-white/15 text-slate-300' : 'bg-white border-[#E8EAF0] text-slate-500'}`}><ChevronDown className={`w-3 h-3 transition-transform ${indexPanelCollapsed ? "rotate-180" : "rotate-0"}`} /></button>
          <div className={`sticky top-0 z-30 px-3 pt-2 pb-2 border-b shrink-0 ${isDark ? 'bg-[#0F1522] border-white/10' : 'bg-white border-[#E8EAF0]'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-x-2.5 gap-y-0.5 whitespace-nowrap overflow-hidden">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.08em] opacity-90 shrink-0"><span className="w-2 h-2 rounded-full bg-rose-600 shadow-[0_0_0_2px_rgba(220,38,38,0.12)]" />INDEX OVERVIEW</span>
                  <span className="inline-flex flex-col items-start leading-none shrink-0">
                    <span className="text-[10.5px] font-extrabold font-mono tabular-nums">{expandedIndex.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    <span className={`mt-0.5 text-[8px] font-mono tabular-nums font-bold ${expandedIndex.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{expandedIndex.change >= 0 ? '+' : ''}{expandedIndex.change.toFixed(2)}</span>
                  </span>
                  <span className={`text-[9px] font-mono tabular-nums font-bold shrink-0 ${expandedIndex.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>({expandedIndex.changePercent >= 0 ? '+' : ''}{expandedIndex.changePercent.toFixed(2)}%)</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => onOpenInstrument(expandedIndex.id)} className="h-8 px-3 rounded-lg bg-gradient-to-br from-[#0B8D61] to-[#047857] text-white text-[10px] font-extrabold shadow-[0_3px_9px_rgba(5,150,105,0.22)] active:scale-[0.97]">Trade</button>
                <button type="button" onClick={() => setOptionChainOpen(v => !v)} className={`text-[9px] font-bold whitespace-nowrap ${optionChainOpen ? 'text-emerald-600' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>{optionChainOpen ? 'Hide chain' : 'Option Chain'}</button>
                <button type="button" onClick={() => { setExpandedIndexId(null); setOptionChainOpen(false); }} className={`text-[9px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`} aria-label="Close index overview">Close</button>
              </div>
            </div>
          </div>
          {!indexPanelCollapsed && (
          <>
          <div className={`mx-3 mt-1 mb-1 rounded-lg px-2.5 py-2 ${isDark ? 'bg-white/[0.04]' : 'bg-[#F8FAFC]'}`}>
            {optionChainOpen ? (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">PUT</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-emerald-100 flex">
                  <div className="h-full bg-rose-500" style={{ width: `${optionChainPcr.putShare}%` }} />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">CALL</span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">P/C {optionChainPcr.ratio.toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">BEARISH</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-rose-100 flex">
                  <div className="h-full bg-rose-600 flex-1" />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">BULLISH</span>
              </div>
            )}
          </div>
          <div className="min-w-0 shrink-0 px-3 pt-1 pb-1">
            {!optionChainOpen && (
              <div className="w-full mb-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2.5 whitespace-nowrap">
                  {(['1m', '5m', '15m', '1H', '1D'] as const).map(tf => <button key={tf} type="button" onClick={() => setIndexChartTimeframe(tf)} className={`shrink-0 py-1 text-[10px] font-bold border-b-2 ${indexChartTimeframe === tf ? 'text-[#111827] border-[#111827] dark:text-white dark:border-white' : isDark ? 'text-slate-400 border-transparent' : 'text-[#667085] border-transparent'}`}>{tf}</button>)}
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <button type="button" onClick={() => setIndexChartMode('line')} aria-label="Line chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'line' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><ChartLine className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setIndexChartMode('candle')} aria-label="Candlestick chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'candle' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><CandlestickChart className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            )}
            {!optionChainOpen && (liveIndexCandles.length >= 2 ? <LiveChart candles={liveIndexCandles} mode={indexChartMode} isPositive={expandedIndex.change >= 0} currency={expandedIndex.currency} sessionHigh={expandedIndex.high} sessionLow={expandedIndex.low} isDark={isDark} height={190} hideSessionHighLow /> : <div className="h-[190px] flex items-center justify-center text-center px-2"><span className="text-[10px] font-semibold opacity-50">{indexChartLoading ? 'Loading…' : 'Live chart unavailable'}</span></div>)}
          </div>
          {optionChainOpen && <section className={`mx-3 mb-2 rounded-xl border overflow-hidden shrink-0 ${isDark ? 'border-white/10 bg-[#141C2B]' : 'border-[#E6E8EE] bg-white'}`}>
            <div className="px-3 py-2 flex items-center justify-between border-b border-black/5"><span className="text-[11px] font-extrabold">Option Chain · {expandedIndex.shortName}</span><span className="text-[9px] opacity-55">CALL / PUT</span></div>
            <div className="grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] text-[9px] font-bold opacity-65 px-1.5 py-2 text-center"><span>CALL OI</span><span className="text-emerald-600">CALL LTP</span><span>STRIKE</span><span className="text-rose-600">PUT LTP</span><span>PUT OI</span></div>
            {optionChainRows.map(row => <div key={row.strike} className={`grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] items-center text-[9.5px] font-mono px-1.5 py-2 text-center border-t ${isDark ? 'border-white/6' : 'border-black/5'}`}>
              <span className="opacity-65">{row.callOi}</span><div className="flex flex-col items-center gap-1"><b className="text-emerald-600">{expandedIndex.currency}{row.callLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><b>{row.strike}</b><div className="flex flex-col items-center gap-1"><b className="text-rose-600">{expandedIndex.currency}{row.putLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><span className="opacity-65">{row.putOi}</span>
            </div>)}
          </section>}
          <div className="flex flex-col min-w-0 shrink-0 overflow-visible">
            <div className="flex flex-col min-w-0 overflow-visible">
          {/* Live Market Breadth + Filter Chips (no search field) */}
          <div
            className={`px-3 pt-2 pb-1.5 space-y-1.5 border-b shrink-0 ${
              isDark ? 'border-white/8 bg-white/[0.02]' : 'border-black/6 bg-white/55'
            }`}
          >
            {/* Breadth Summary & Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold mb-1 gap-2">
                <span className="text-emerald-600 whitespace-nowrap">
                  {expandedBreadth.adv} Advancing
                </span>
                <span className="opacity-55 font-mono tabular-nums whitespace-nowrap">
                  {expandedBreadth.live} live quotes
                </span>
                <span className="text-rose-600 whitespace-nowrap">
                  {expandedBreadth.dec} Declining
                </span>
              </div>
              <div
                className={`h-1.5 rounded-full overflow-hidden flex ${isDark ? 'bg-white/10' : 'bg-black/8'}`}
                aria-label={`${expandedBreadth.adv} advancing, ${expandedBreadth.flat} unchanged, ${expandedBreadth.dec} declining from ${expandedBreadth.live} live quotes`}
              >
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.advPct}%` }}
                />
                <div
                  className="h-full bg-slate-400/65 transition-all duration-500"
                  style={{ width: `${expandedBreadth.flatPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.decPct}%` }}
                />
              </div>
            </div>

            {/* Filter Chips + Sort Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: `All (${rawExpandedConstituents.length})` },
                    { id: 'gainers', label: `Gainers (${expandedBreadth.adv})` },
                    { id: 'losers', label: `Losers (${expandedBreadth.dec})` },
                    { id: '5x', label: `5x (${expandedBreadth.fiveX})` },
                    { id: 'volume', label: 'Volume Shockers' },
                    { id: 'active', label: 'Most Active' },
                  ] as const
                ).map((chip) => {
                  const active = idxFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setIdxFilter(chip.id)}
                      className={`px-2.5 py-1.5 rounded-full border text-[10.5px] font-bold shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111827] border-[#111827] text-white'
                          : isDark
                          ? 'bg-white/6 border-white/10 text-slate-300 hover:bg-white/10'
                          : 'bg-white border-[#E6E8EE] text-[#475467] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sleek Sort Bar */}
          <div
            className={`flex items-center gap-1 px-3 py-1.5 overflow-x-auto no-scrollbar border-b shrink-0 text-[10px] ${
              isDark ? 'border-white/8 bg-white/[0.015]' : 'border-[#EEF0F4] bg-white'
            }`}
          >
            {(
              [
                { key: 'name', label: 'Name' },
                { key: 'price', label: 'Price' },
                { key: 'changePercent', label: '% Chg' },
                { key: 'volume', label: 'Volume' },
                { key: 'marketCap', label: 'Mkt Cap' },
              ] as { key: SortKey; label: string }[]
            ).map((s) => {
              const active = idxSortKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleIdxSortClick(s.key)}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-0.5 shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#16A34A] text-white'
                      : isDark
                      ? 'text-slate-300 hover:bg-white/8'
                      : 'text-[#4B5563] hover:bg-black/5'
                  }`}
                >
                  <span>{s.label}</span>
                  {active &&
                    (idxSortDir === 'desc' ? (
                      <ArrowDown className="w-2.5 h-2.5" />
                    ) : (
                      <ArrowUp className="w-2.5 h-2.5" />
                    ))}
                </button>
              );
            })}
          </div>

          {/* Constituents list — always populated from the selected index universe */}
          <div className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] border-b shrink-0 ${isDark ? 'border-white/8 text-slate-300' : 'border-[#EEF0F4] text-[#475467]'}`}>
            Stocks in {expandedIndex.shortName} · {expandedConstituents.length}
          </div>
          {/* Full-Height Scrollable Constituent List with Ultra-Thin 4px Scrollbar */}
          <div
            className={`flex-none overflow-visible divide-y pr-0.5 ${
              isDark
                ? 'thin-scrollbar-dark divide-white/6'
                : 'thin-scrollbar divide-black/[0.05]'
            }`}
          >
            {expandedConstituents.length === 0 ? (
              <div className="py-12 text-center text-[12.5px] opacity-60">
                No stocks match your current filter.
              </div>
            ) : (
              expandedConstituents.map((item) => {
                const up = item.change >= 0;
                const mcap = formatMarketCap(item);
                const sparkValues = (item.history ?? []).slice(-16).map((candle) => candle.close).filter((value) => Number.isFinite(value));
                const sparkMin = sparkValues.length ? Math.min(...sparkValues) : 0;
                const sparkMax = sparkValues.length ? Math.max(...sparkValues) : 0;
                const sparkPoints = sparkValues.map((value, index) => `${(index / Math.max(1, sparkValues.length - 1)) * 48},${18 - (sparkMax === sparkMin ? 0.5 : (value - sparkMin) / (sparkMax - sparkMin)) * 16}`).join(' ');
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenInstrument(item.id)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpenInstrument(item.id); }}
                    className={`w-full min-h-[54px] flex items-center gap-1.5 px-3 py-2.5 text-left cursor-pointer transition-colors border-b ${
                      isDark ? 'hover:bg-white/6' : 'hover:bg-white/80'
                    }`}
                  >
                    <div className="flex flex-[1_1_42%] items-center gap-1.5 min-w-0 pr-1">
                      <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={up} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[10px] leading-tight font-extrabold whitespace-nowrap">{item.symbol}</span>
                          {isFiveXEligible(item) && <span className="px-1 py-[0.5px] rounded bg-[#DCFCE7] text-[#15803D] text-[7px] font-extrabold shrink-0">5x</span>}
                        </div>
                        <div className="text-[8px] leading-tight opacity-65 whitespace-normal line-clamp-2" title={item.name}>{item.name}</div>
                      </div>
                    </div>
                    <svg viewBox="0 0 44 18" className="w-[11%] h-[18px] shrink-0" aria-label="Price trend">
                      {sparkPoints && <polyline points={sparkPoints} fill="none" stroke={up ? '#10B981' : '#F43F5E'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
                    </svg>
                    <div className="min-w-0 flex-[0_1_23%] text-right font-mono tabular-nums">
                      <div className="text-[9px] font-bold whitespace-nowrap">{item.currency}{item.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      {idxSortKey === 'marketCap' ? <div className="mt-0.5 text-[8px] font-semibold opacity-65 whitespace-nowrap">{mcap}</div> : <div className={`mt-0.5 text-[8px] font-extrabold whitespace-nowrap ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? '+' : ''}{item.changePercent.toFixed(2)}%</div>}
                    </div>
                    {idxSortKey !== 'marketCap' && <div className="flex-[0_1_13%] min-w-0 text-right text-[8px] font-semibold opacity-65 whitespace-nowrap">{item.volume || '—'}</div>}
                    <button type="button" onClick={(event) => { event.stopPropagation(); onToggleWatch(item.id); }} className="w-4 h-6 flex items-center justify-center shrink-0" aria-label="Toggle watchlist">
                      <Star className={`w-3 h-3 ${watchlistIds.includes(item.id) ? "fill-[#B0A024] text-[#B0A024]" : "text-[#9CA3AF]"}`} />
                    </button>
                    <ChevronRight className="w-3 h-3 opacity-40 shrink-0" />
                  </div>
                );
              })
            )}
          </div>
          </div>
          </div>
          </>
          )}
        </div>
      )}
      <>
          {/* Middle Zone: Events Pill (left) + Neutral White Watchlist Pill (right) + Rotating Rocket */}
          <div className={`relative z-10 flex-1 flex flex-col justify-end min-h-[192px] pt-1 pb-0 ${expandedIndex ? "hidden" : ""}`}>
        {/* Enhanced Glossy Events Edge Pill (left) with miniature live calendar date */}
        <button
          type="button"
          onClick={() => onOpenDrawer('events')}
          className={`absolute left-0 top-[10px] z-20 flex flex-col items-center justify-center rounded-r-[26px] pl-3 pr-3.5 py-1.5 min-h-[54px] w-[90px] border border-l-0 hover:translate-x-0.5 active:scale-95 transition-all cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 backdrop-blur-md border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.45)]'
              : 'bg-gradient-to-b from-white via-[#FEFEFB] to-[#F3F3EC] border-white shadow-[0_6px_16px_rgba(13,14,18,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(0,0,0,0.04)]'
          }`}
          aria-label="Open market events calendar"
        >
          {!isDark && (
            <span className="pointer-events-none absolute top-0 left-0 right-2 h-[42%] rounded-r-full bg-gradient-to-b from-white/80 to-transparent" />
          )}
          <div className="relative z-10 w-[30px] h-[24px] rounded-[6px] bg-white border border-black/10 shadow-[0_2px_4px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col items-center group-hover:scale-105 transition-transform">
            <div className="w-full h-[7px] bg-gradient-to-r from-[#E11D48] to-[#F43F5E] flex items-center justify-around px-1">
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
            </div>
            <span className="text-[10px] font-black leading-none text-[#0D0E12] mt-[2px] font-mono tabular-nums">
              23
            </span>
          </div>
          <span
            className={`relative z-10 text-[11px] font-bold tracking-tight mt-1 leading-none ${
              isDark ? 'text-slate-100' : 'text-[#111216]'
            }`}
          >
            Events
          </span>
        </button>

        {/* Modern Frosted-Glass Watchlist Edge Pill (right) */}
        <button
          type="button"
          onClick={() => onOpenDrawer('watchlist')}
          className={`absolute right-0 top-[14px] z-20 h-[48px] flex items-center gap-2 rounded-l-[18px] pl-2.5 pr-4 backdrop-blur-xl border border-r-0 hover:-translate-x-1 active:scale-96 transition-all duration-200 cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 border-white/12 shadow-[0_8px_22px_rgba(0,0,0,0.45)] hover:bg-[#1B2436]'
              : 'bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(232,229,218,0.88)_48%,rgba(255,255,255,0.96))] border-white shadow-[0_10px_26px_rgba(13,14,18,0.16),inset_0_1.5px_0_rgba(255,255,255,1),inset_0_-2px_4px_rgba(120,113,98,0.16)] hover:brightness-105'
          }`}
          aria-label="Open watchlist"
        >
          {!isDark && (
            <>
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/95 via-white/35 to-transparent" />
              <span className="pointer-events-none absolute -top-4 left-5 h-8 w-20 rotate-[-24deg] rounded-full bg-white/55 blur-lg" />
            </>
          )}
          <span
            className={`relative z-10 w-[28px] h-[28px] rounded-full flex items-center justify-center shadow-[0_3px_8px_rgba(13,14,18,0.22)] group-hover:scale-106 transition-transform shrink-0 ${
              isDark ? 'bg-[#F8FAFC] text-[#0B0E14]' : 'bg-[#0D0E12] text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isDark ? 'fill-[#0B0E14]' : 'fill-white'}`} />
            {watchlistCount > 0 && (
              <span className="w-[7px] h-[7px] rounded-full bg-[#22C55E] ring-[1.5px] ring-white absolute -top-0.5 -right-0.5" />
            )}
          </span>
          <div className="relative z-10 flex flex-col items-start leading-none">
            <span
              className={`text-[11px] font-extrabold tracking-[-0.015em] whitespace-nowrap ${
                isDark ? 'text-slate-100' : 'text-[#0D0E12]'
              }`}
            >
              Watchlist
            </span>
            <span
              className={`text-[8.5px] font-semibold font-mono tabular-nums mt-[2px] whitespace-nowrap ${
                isDark ? 'text-slate-400' : 'text-[#6B7280]'
              }`}
            >
              {watchlistCount} saved
            </span>
          </div>
        </button>

        {/* Rotating 3D Paper-Plane Rocket Hero with Live Gain & Tappable Sectors */}
        <div className="flex items-end justify-center flex-1 w-full px-1 pt-1 pb-0.5 min-h-0">
          <RocketPanel
            topSectors={topSectors}
            underperformingSectors={underperformingSectors}
            showArrows={fanOpen}
            onSelectSectorStock={onOpenInstrument}
            onOpenSector={onOpenSector}
            onOpenPositions={() => onOpenDrawer('positions')}
            totalGain={totalGain}
            totalGainPercent={totalGainPercent}
            positionsCount={positionsCount}
            positionRows={rocketPositions}
            currency={currencyGlyph as '₹' | '$'}
            onSquareOffAll={onSquareOffAll}
            boostFire={boostFire}
            compact={fanOpen}
            onboardingMode={onboardingMode}
            onSetOnboardingMode={onSetOnboardingMode}
            onCompleteOnboarding={onCompleteOnboarding}
            onGuestLogin={onGuestLogin}
            userProfile={userProfile}
            isDark={isDark}
          />
        </div>
      </div>

      {/* Bottom Zone: Recently viewed + Dead-Center Glossy Grid Button + Search Bar */}
      <div className="relative z-10 shrink-0 pb-2.5 pt-0">
        {!fanOpen ? (
          <div className="flex flex-col animate-fade-in">
            {/* Volume Shockers strip — positioned cleanly above Recently viewed */}
            {volumeShockers.length > 0 && (
              <div className="mb-2.5">
                <div className="flex items-center justify-between px-4 pb-1">
                  <div className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span
                      className={`text-[11.5px] font-bold ${
                        isDark ? 'text-slate-100' : 'text-[#111216]'
                      }`}
                    >
                      Volume shockers
                    </span>
                  </div>
                  <button type="button" onClick={() => onOpenDrawer('allstocks')} className={`text-[11px] font-medium cursor-pointer ${isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#0F766E]'}`}>Show All</button>
                </div>
                <div className="px-3.5 py-0.5 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-2 w-max">
                    {volumeShockers.map((stk) => {
                      const up = stk.change >= 0;
                      return (
                        <button
                          key={`vol-${stk.id}`}
                          type="button"
                          onClick={() => onOpenInstrument(stk.id)}
                          className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-2xl border shrink-0 cursor-pointer active:scale-95 transition-all ${
                            isDark
                              ? 'bg-[#141C2B]/90 border-white/10 hover:bg-[#1A2438]'
                              : 'bg-white/85 border-black/8 hover:bg-white shadow-[0_2px_8px_rgba(13,14,18,0.06)]'
                          }`}
                        >
                          <StockCircleBadge
                            badgeKey={stk.badgeKey}
                            symbol={stk.symbol}
                            size="sm"
                            isPositive={up}
                          />
                          <div className="text-left leading-tight">
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-[11px] font-extrabold ${
                                  isDark ? 'text-white' : 'text-[#0D0E12]'
                                }`}
                              >
                                {stk.symbol}
                              </span>
                              <span
                                className={`text-[9.5px] font-mono font-bold ${
                                  up ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {up ? '+' : ''}
                                {stk.changePercent.toFixed(1)}%
                              </span>
                            </div>
                            <div
                              className={`text-[9.5px] font-mono tabular-nums font-semibold ${
                                isDark ? 'text-amber-300/90' : 'text-[#9A3412]'
                              }`}
                            >
                              Vol {stk.volume || '—'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Recently viewed header */}
            <div className="flex items-center justify-between px-4 pb-1">
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11.5px] font-semibold underline underline-offset-2 cursor-pointer ${
                  isDark ? 'text-slate-100' : 'text-[#111216]'
                }`}
              >
                Recently viewed
              </button>
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11px] font-medium cursor-pointer ${
                  isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#8E2E42]'
                }`}
              >
                Show all
              </button>
            </div>

            {/* Clean transparent Recently viewed stock circles */}
            <div className="px-3.5 py-1.5 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-3 w-max sm:mx-auto">
                {recentlyViewed.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => onOpenInstrument(stk.id)}
                    className="group relative rounded-full active:scale-90 transition-transform cursor-pointer shrink-0"
                    aria-label={`Open ${stk.shortName} chart and trade`}
                  >
                    <StockCircleBadge
                      badgeKey={stk.badgeKey}
                      symbol={stk.symbol}
                      weight={stk.weight}
                      isPositive={stk.change >= 0}
                      storyRing={true}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Positions Pill | Centered 4-Dot Nav | Orders Pill */}
            <div className="grid grid-cols-3 items-center px-3.5 pt-3 pb-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenDrawer('positions')}
                className={`justify-self-start relative h-[40px] min-w-[112px] px-4 rounded-2xl flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? positionsCount === 0
                      ? 'bg-[#151C2A] border border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                      : totalGain >= 0
                      ? 'bg-[#0F241A] border-[2px] border-[#22C55E] text-[#86EFAC] shadow-[0_4px_14px_rgba(22,163,74,0.3)]'
                      : 'bg-[#2A1216] border-[2px] border-[#F43F5E] text-[#FDA4AF] shadow-[0_4px_14px_rgba(244,63,94,0.3)]'
                    : positionsCount === 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                    : totalGain >= 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#16A34A] text-[#14532D] shadow-[0_4px_12px_rgba(22,163,74,0.22),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(22,163,74,0.08)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#DC2626] text-[#7F1D1D] shadow-[0_4px_12px_rgba(220,38,38,0.24),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(220,38,38,0.08)]'
                }`}
              >
                {positionsCount > 0 && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] overflow-hidden">
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave-slow absolute bottom-0 left-0 w-[200%] h-full opacity-45"
                    >
                      <path
                        d="M0,12 C25,4 75,20 100,12 C125,4 175,20 200,12 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#4ADE80' : '#FB7185'}
                      />
                    </svg>
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave absolute bottom-0 left-0 w-[200%] h-full opacity-65"
                    >
                      <path
                        d="M0,14 C25,21 75,7 100,14 C125,21 175,7 200,14 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#16A34A' : '#DC2626'}
                      />
                    </svg>
                  </div>
                )}
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <Briefcase
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    positionsCount === 0
                      ? isDark
                        ? 'text-slate-300'
                        : 'text-[#3F3F46]'
                      : totalGain >= 0
                      ? isDark
                        ? 'text-[#4ADE80]'
                        : 'text-[#15803D]'
                      : isDark
                      ? 'text-[#FB7185]'
                      : 'text-[#DC2626]'
                  }`}
                />
                <span className="relative z-10">Positions</span>
                {positionsCount > 0 && (
                  <span
                    className={`relative z-10 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0 ${
                      totalGain >= 0 ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                    }`}
                  >
                    {positionsCount}
                  </span>
                )}
              </button>

              {/* Smooth Glossy Sculpted 4-Dot Clover Navigation Button (Long-press to customize color) */}
              <div className="justify-self-center relative">
                {gridColorOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setGridColorOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      className={`absolute bottom-[56px] left-1/2 -translate-x-1/2 z-50 w-[238px] p-3 rounded-2xl border shadow-2xl animate-fade-in ${
                        isDark
                          ? 'bg-[#141C2B] border-white/15 text-slate-100'
                          : 'bg-white border-black/10 text-[#0D0E12]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                          <Palette className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>Button Color</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGridColorOpen(false)}
                          className="p-0.5 rounded-md opacity-60 hover:opacity-100 cursor-pointer"
                          aria-label="Close color picker"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        {GRID_COLOR_SWATCHES.map((swatch) => {
                          const selected = gridBtnColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => applyGridBtnColor(swatch.hex)}
                              title={swatch.label}
                              aria-label={`Set button color to ${swatch.label}`}
                              className={`w-6 h-6 rounded-full cursor-pointer transition-transform active:scale-90 ${
                                selected ? 'ring-2 ring-offset-2 ring-[#0F766E] scale-110' : 'ring-1 ring-black/15'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/8 dark:border-white/10">
                        <label className="flex items-center gap-1.5 text-[10.5px] font-bold cursor-pointer">
                          <input
                            type="color"
                            value={gridBtnColor || (isDark ? '#1A2233' : '#BEB999')}
                            onChange={(e) => applyGridBtnColor(e.target.value)}
                            className="w-6 h-6 rounded-md border-0 p-0 bg-transparent cursor-pointer"
                          />
                          <span>Custom</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            applyGridBtnColor(null);
                            setGridColorOpen(false);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold bg-black/5 hover:bg-black/10 dark:bg-white/10 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onPointerDown={handleGridPointerDown}
                  onPointerMove={handleGridPointerMove}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (longPressFiredRef.current) {
                      longPressFiredRef.current = false;
                      return;
                    }
                    setGridColorOpen(false);
                    onToggleFan(true);
                  }}
                  style={
                    gridBtnColor
                      ? {
                          background: `linear-gradient(145deg, color-mix(in srgb, ${gridBtnColor} 68%, white 32%) 0%, color-mix(in srgb, ${gridBtnColor} 72%, transparent) 100%)`,
                          borderColor: 'rgba(255,255,255,0.72)',
                          boxShadow: '0 8px 20px rgba(13,14,18,0.16), inset 0 1px 0 rgba(255,255,255,0.78)',
                        }
                      : undefined
                  }
                  className={`relative w-[58px] h-[52px] rounded-[18px] active:scale-92 border backdrop-blur-2xl flex items-center justify-center transition-all duration-200 cursor-pointer overflow-hidden group select-none shadow-[0_10px_24px_rgba(13,14,18,0.19),inset_0_1.5px_0_rgba(255,255,255,0.98),inset_0_-2px_4px_rgba(110,100,82,0.16)] ${
                    gridBtnColor
                      ? 'border-white/65'
                      : isDark
                      ? 'bg-slate-100/10 border-white/25'
                      : 'bg-[linear-gradient(145deg,#FFFFFF_0%,#F0EEE7_38%,#DCD8CB_58%,#FFFFFF_100%)] hover:brightness-105 border-white'
                  }`}
                  aria-label="Open trading tools fan menu (long press to change color)"
                  title="Tap for tools · Long-press to change color"
                >
                  <span className="pointer-events-none absolute inset-[1px] rounded-[15px] bg-gradient-to-br from-white/65 via-white/10 to-transparent opacity-90" />
                  <span className="pointer-events-none absolute -top-3 -left-2 h-7 w-14 rotate-[-28deg] rounded-full bg-white/55 blur-md" />
                  {!isDark && <span className="pointer-events-none absolute inset-x-2 bottom-2 h-px bg-gradient-to-r from-transparent via-[#A9A18F]/35 to-transparent" />}
                  <svg
                    viewBox="0 0 28 28"
                    className="relative z-10 w-[22px] h-[22px] group-hover:scale-105 transition-transform"
                    fill={
                      gridBtnColor
                        ? getContrastColor(gridBtnColor)
                        : isDark
                        ? '#F8FAFC'
                        : '#111216'
                    }
                  >
                    <rect x="4.5" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="4.5" y="15.7" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="15.7" width="7.8" height="7.8" rx="3.2" />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDrawer('orders')}
                className={`justify-self-end relative h-[40px] min-w-[104px] px-4 rounded-2xl border flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? 'bg-[#151C2A] border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                }`}
              >
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <ClipboardList className={`relative z-10 w-3.5 h-3.5 shrink-0 ${isDark ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'}`} />
                <span className="relative z-10">Orders</span>
                {openOrdersCount > 0 && (
                  <span className="relative z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-[#2563EB] text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0">
                    {openOrdersCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Enhanced Interactive 5-Petal Radial Fan with Single Non-Overlapping Label on Hover */
          <div className="relative h-[160px] w-full flex flex-col items-center justify-end pb-0.5 select-none">
            <div
              className="relative w-[348px] h-[156px]"
              onMouseLeave={() => setSelectedFanId(null)}
            >
              {fanItems.map(({ id, label, shortLabel, angle, delayMs, tint, accentRing, Icon }) => {
                const isSelected = selectedFanId === id;
                const hasSelection = selectedFanId !== null;
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseEnter={() => setSelectedFanId(id)}
                    onFocus={() => setSelectedFanId(id)}
                    onBlur={() => setSelectedFanId((curr) => (curr === id ? null : curr))}
                    onClick={() => onOpenDrawer(id)}
                    style={
                      {
                        '--petal-deg': `${angle}deg`,
                        transform: `rotate(${angle}deg) ${
                          isSelected ? 'scale(1.12)' : hasSelection ? 'scale(0.84)' : 'scale(1)'
                        }`,
                        animationDelay: `${delayMs}ms`,
                        left: '50%',
                        bottom: '22px',
                        marginLeft: isSelected ? '-38px' : hasSelection ? '-23px' : '-26px',
                        transformOrigin: '50% 100%',
                      } as React.CSSProperties
                    }
                    className={`fan-petal-item group absolute flex flex-col items-center justify-start cursor-pointer focus:outline-none transition-all duration-300 ease-[cubic-bezier(0.22,1.3,0.36,1)] ${
                      isSelected
                        ? 'z-30 w-[76px] h-[156px] pt-2 opacity-100'
                        : hasSelection
                        ? 'z-10 w-[46px] h-[106px] pt-1 opacity-55 hover:opacity-85'
                        : 'z-10 w-[52px] h-[126px] pt-1.5 opacity-100 hover:h-[136px]'
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    <span
                      className={`absolute inset-0 bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? 'opacity-100 shadow-[0_12px_28px_rgba(13,14,18,0.22)]'
                          : 'opacity-95 shadow-[0_3px_10px_rgba(13,14,18,0.08)] group-hover:brightness-95'
                      }`}
                      style={{
                        clipPath: 'polygon(50% 100%, 4% 22%, 18% 4%, 50% 0%, 82% 4%, 96% 22%)',
                        borderRadius: isSelected ? '38px 38px 8px 8px' : '26px 26px 6px 6px',
                      }}
                    />
                    <span
                      className={`absolute top-0 left-0 rounded-full bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? `w-[76px] h-[76px] opacity-100 ring-[3px] ${accentRing} shadow-[0_8px_20px_rgba(13,14,18,0.18)]`
                          : hasSelection
                          ? 'w-[46px] h-[46px] opacity-90 shadow-xs'
                          : 'w-[52px] h-[52px] opacity-95 shadow-xs'
                      }`}
                    />
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-10 rounded-full shadow-sm ring-1 ring-black/6 bg-white flex items-center justify-center transition-all duration-300 ${
                        isSelected
                          ? 'w-[60px] h-[60px] scale-105 shadow-lg'
                          : hasSelection
                          ? 'w-[34px] h-[34px]'
                          : 'w-[38px] h-[38px] group-hover:scale-108 group-active:scale-95'
                      }`}
                    >
                      <Icon />
                    </span>
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-20 mt-1 rounded-full whitespace-nowrap leading-none transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#111216] text-white text-[9.5px] font-extrabold px-2 py-[3px] shadow-md'
                          : hasSelection
                          ? 'opacity-0 pointer-events-none'
                          : 'bg-white/92 text-[#111216] text-[7.5px] font-bold px-1.5 py-[2px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}

              {/* Center Glossy White Circle X Close Button */}
              <button
                type="button"
                onClick={() => onToggleFan(false)}
                className={`absolute left-1/2 -translate-x-1/2 bottom-[2px] z-40 w-[46px] h-[46px] rounded-full border flex items-center justify-center hover:brightness-98 active:scale-90 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#1A2233] border-white/15 text-slate-100 shadow-[0_8px_20px_rgba(0,0,0,0.5)]'
                    : 'bg-gradient-to-b from-white to-[#F1F1EB] border-white text-[#0D0E12] shadow-[0_6px_14px_rgba(0,0,0,0.14),inset_0_1.5px_1px_rgba(255,255,255,0.9)]'
                }`}
                aria-label="Close tools menu"
              >
                <X className="w-5.5 h-5.5 stroke-[2.2]" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Bar: Hamburger Menu (≡) + Search Capsule + Glowing Cobalt Ring Orb */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 pt-1 pb-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDrawer('menu')}
            className={`w-[36px] h-[38px] rounded-xl flex items-center justify-center shrink-0 active:scale-90 transition-all cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
            }`}
            aria-label="Open menu"
          >
            <svg viewBox="0 0 28 20" className="w-[24px] h-[17px]" fill="none">
              <line x1="2" y1="3" x2="26" y2="3" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="10" x2="26" y2="10" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="17" x2="26" y2="17" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('search')}
            className={`flex-1 h-[38px] rounded-full border px-3.5 flex items-center justify-center transition-colors cursor-pointer min-w-0 ${
              isDark
                ? 'bg-[#151C2A] border-white/15 hover:bg-[#1C2538]'
                : 'bg-[#F9F9F4] border-[#9E9F93] shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] hover:bg-white'
            }`}
            aria-label={`Search ${activeAsset}`}
          >
            <span className={`text-[14px] font-normal tracking-[-0.01em] truncate ${isDark ? 'text-slate-200' : 'text-[#0D0E12]'}`}>
              {activeAsset === 'Crypto'
                ? 'Search crypto coins & tokens'
                : activeAsset === 'US Stocks'
                ? 'Search US stocks & tech'
                : activeAsset === 'MF/ETF'
                ? "Search MF's, ETF's & Bonds"
                : 'Search For stocks,ipo &'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('quicktrade')}
            className="ace-blue-orb w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 relative active:scale-90 transition-transform cursor-pointer"
            aria-label="Instant quick trade pad"
          >
            <span className="animate-orb-ring w-[22px] h-[22px] rounded-full border-[2px] border-[#3B82F6] shadow-[0_0_8px_#2563EB,inset_0_0_6px_#60A5FA] block" />
          </button>
        </div>

        <div className="h-[env(safe-area-inset-bottom,2px)]" />
      </div>
      </>
    </div>
  );
};
 : '\\u20B9';
  const cryptoCircleIds = ['cry-btc', 'cry-eth', 'cry-sol', 'cry-xrp', 'cry-usdt'];
  const cryptoCircleInstruments = cryptoCircleIds.map((id) => assetInstruments?.find((item) => item.id === id)).filter((item): item is Instrument => Boolean(item));

  const getContrastColor = (hex: string): string => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#111216';
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.56 ? '#111216' : '#FFFFFF';
  };

  const applyGridBtnColor = (hex: string | null) => {
    setGridBtnColor(hex);
    try {
      if (hex) localStorage.setItem(GRID_BTN_STORAGE_KEY, hex);
      else localStorage.removeItem(GRID_BTN_STORAGE_KEY);
    } catch {
      // Ignore storage quota issues
    }
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setGridColorOpen(true);
    }, 450);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  useEffect(() => {
    return () => clearLongPress();
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    setExpandedIndexId(null);
    setIndexPanelCollapsed(false);
    setIdxFilter('all');
  }, [activeAsset]);

  useEffect(() => {
    if (!expandedIndexId) {
      setIdxFilter('all');
    }
  }, [expandedIndexId]);

  useEffect(() => {
    if (!fanOpen) setSelectedFanId(null);
  }, [fanOpen, activeAsset]);

  const expandedIndex = useMemo(
    () =>
      isStocksAsset && expandedIndexId
        ? indices.find((i) => i.id === expandedIndexId) ?? null
        : null,
    [isStocksAsset, expandedIndexId, indices],
  );

  const rawExpandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const universe = assetInstruments.filter((item) => item.assetClass === activeAsset);
    if (universe.length === 0) return [];
    return getIndexConstituents(expandedIndex, universe);
  }, [expandedIndex, assetInstruments, activeAsset]);

  useEffect(() => {
    if (!expandedIndex) {
      setLiveIndexCandles([]);
      setIndexChartLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const load = async () => {
      setIndexChartLoading(true);
      try {
        const candles = await fetchLiveChart(getYahooSymbol(expandedIndex), indexChartTimeframe, controller.signal);
        if (!cancelled && !controller.signal.aborted) setLiveIndexCandles(candles.length >= 2 ? candles : []);
      } finally {
        if (!cancelled && !controller.signal.aborted) setIndexChartLoading(false);
      }
    };
    void load();
    const refresh = window.setInterval(() => { void load(); }, 30000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [expandedIndex?.id, indexChartTimeframe]);

  const expandedBreadth = useMemo(() => {
    let adv = 0;
    let dec = 0;
    let flat = 0;
    let live = 0;
    let fiveX = 0;

    for (const item of rawExpandedConstituents) {
      if (isFiveXEligible(item)) fiveX += 1;
      // Only count verified, current quotes in market breadth.
      if (!item.isLive) continue;
      live += 1;
      if (item.changePercent > 0) adv += 1;
      else if (item.changePercent < 0) dec += 1;
      else flat += 1;
    }

    const total = live || 1;
    return {
      adv,
      dec,
      flat,
      live,
      fiveX,
      advPct: (adv / total) * 100,
      flatPct: (flat / total) * 100,
      decPct: (dec / total) * 100,
    };
  }, [rawExpandedConstituents]);

  const optionChainRows = useMemo(
    () => expandedIndex ? buildOptionChain(expandedIndex.price) : [],
    [expandedIndex?.id, expandedIndex?.price],
  );
  const optionChainPcr = useMemo(() => {
    const callOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.callOi) || 0), 0);
    const putOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.putOi) || 0), 0);
    return { ratio: callOi > 0 ? putOi / callOi : 0, putShare: putOi + callOi > 0 ? (putOi / (putOi + callOi)) * 100 : 50 };
  }, [optionChainRows]);

  const expandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const filtered = rawExpandedConstituents.filter((item) => {
      if (idxFilter === 'gainers' && (!item.isLive || item.changePercent <= 0)) return false;
      if (idxFilter === 'losers' && (!item.isLive || item.changePercent >= 0)) return false;
      if (idxFilter === '5x' && !isFiveXEligible(item)) return false;
      if (idxFilter === 'volume' && parseVolumeValue(item.volume) < 1) return false;
      if (idxFilter === 'active' && !item.isLive) return false;
      return true;
    });
    return sortInstruments(filtered, idxSortKey, idxSortDir);
  }, [expandedIndex, rawExpandedConstituents, idxFilter, idxSortKey, idxSortDir]);

  const volumeShockers = useMemo(() => {
    const pool = assetInstruments.filter((item) => item.assetClass !== 'Index');
    const source = pool.length > 0 ? pool : recentlyViewed;
    return [...source]
      .sort((a, b) => parseVolumeValue(b.volume) - parseVolumeValue(a.volume))
      .slice(0, 8);
  }, [assetInstruments, recentlyViewed]);

  const handleIdxSortClick = (key: SortKey) => {
    if (idxSortKey === key) setIdxSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setIdxSortKey(key);
      setIdxSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const fanItems = FAN_ITEMS_BY_ASSET[activeAsset] ?? FAN_ITEMS_BY_ASSET.Stocks;

  return (
    <div
      className={`relative w-full h-full min-h-0 flex flex-col ${expandedIndex ? "justify-start overflow-y-auto" : "justify-between overflow-hidden"} animate-screen-enter transition-colors duration-300 ${
        isDark ? 'bg-[#0B0E14] text-slate-100' : expandedIndex ? 'bg-white text-[#0D0E12]' : 'bg-[#EDEFD9] text-[#0D0E12]'
      }`}
    >
      {/* Subtle Smooth Background Artwork */}
      <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${expandedIndex ? 'hidden' : ''}`} aria-hidden="true">
        {isDark ? (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.07] invert blur-[0.6px]"
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,189,248,0.12)_0%,rgba(16,185,129,0.06)_30%,rgba(11,14,20,0.92)_68%,#07090D_100%)]" />
          </>
        ) : (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.12] mix-blend-multiply blur-[0.4px]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(237,239,217,0.99)_0%,rgba(237,239,217,0.82)_24%,rgba(237,239,217,0.42)_54%,rgba(237,239,217,0.66)_84%,rgba(237,239,217,0.96)_100%)]" />
          </>
        )}
      </div>

      {/* Top Zone: Non-overlapping 3-Column Header + Live Indices Story Rings */}
      <div className="relative z-10 shrink-0">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-3.5 pt-[max(env(safe-area-inset-top,8px),8px)] pb-0.5 min-h-[54px]">
          {/* Left: Ace Wordmark + Crypto Dark Mode ON/OFF pill */}
          <div className="flex items-center gap-1.5 min-w-0 justify-self-start">
            <button
              type="button"
              onClick={onGoToAssets}
              className="flex items-center min-h-[40px] cursor-pointer active:opacity-75 transition-opacity shrink-0"
              aria-label="Switch asset class"
            >
              <AceWordmark size="sm" dark={isDark} />
            </button>

            {activeAsset === 'Crypto' && onToggleCryptoDark && (
              <button
                type="button"
                onClick={onToggleCryptoDark}
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Switch Crypto to light theme' : 'Switch Crypto to dark theme'}
                className={`h-[26px] pl-1 pr-1.5 rounded-full flex items-center gap-1 border text-[9px] font-extrabold tracking-tight shrink-0 cursor-pointer transition-all active:scale-95 ${
                  isDark
                    ? 'bg-[#161E2E] border-white/15 text-[#FACC15] shadow-[0_2px_8px_rgba(0,0,0,0.4)]'
                    : 'bg-white/90 border-black/12 text-[#1E293B] shadow-xs'
                }`}
              >
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                    isDark ? 'bg-[#FACC15]/15 text-[#FACC15]' : 'bg-[#0F172A] text-white'
                  }`}
                >
                  {isDark ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
                </span>
                <span className="leading-none">{isDark ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          {/* Center: AceCrest (strictly isolated center column — never overlaps logo or buttons) */}
          <button
            type="button"
            onClick={onGoToAssets}
            className="justify-self-center flex items-center justify-center min-h-[42px] min-w-[40px] px-1 cursor-pointer active:scale-95 transition-transform shrink-0"
            aria-label="Ace it home emblem"
          >
            <AceCrest
              className="w-[34px] h-[44px]"
              dark={isDark}
            />
          </button>

          {/* Right: Cool Sculpted Funds Badge + PAN/Mail Person Profile Avatar */}
          <div className="flex items-center gap-2 shrink-0 justify-self-end">
            <button
              type="button"
              onClick={() => onOpenDrawer('funds')}
              className={`relative w-[34px] h-[34px] rounded-[11px] flex items-center justify-center cursor-pointer active:scale-90 transition-all border ${
                isDark
                  ? 'bg-gradient-to-br from-[#0F766E] via-[#059669] to-[#064E3B] border-[#34D399]/40 shadow-[0_4px_14px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.3)]'
                  : 'bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#0F766E] border-white/50 shadow-[0_4px_12px_rgba(13,14,18,0.2),inset_0_1px_0_rgba(255,255,255,0.25)]'
              }`}
              aria-label="Funds and wallet"
              title="Funds & Margin"
            >
              <svg viewBox="0 0 28 28" className="w-[21px] h-[21px]" fill="none">
                <rect x="3" y="7" width="22" height="16" rx="4.5" stroke="#ECFDF5" strokeWidth="1.8" />
                <path d="M5 7.5 L18.5 3.5 C19.8 3.1 21 4.1 21 5.4 V7" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="17.5" y="12.2" width="7.5" height="5.6" rx="2.4" fill="#34D399" />
                <circle cx="20.4" cy="15" r="1.1" fill="#064E3B" />
                <text
                  x="11"
                  y="19"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily="var(--font-mono)"
                >
                  {currencyGlyph}
                </text>
              </svg>
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4ADE80] ring-[1.5px] ring-white/90" />
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer('profile')}
              className={`relative w-[34px] h-[34px] rounded-full p-[2px] flex items-center justify-center cursor-pointer active:scale-90 transition-all ${
                avatarUrl
                  ? 'bg-gradient-to-br from-[#16A34A] via-[#38BDF8] to-[#0F766E] shadow-[0_3px_10px_rgba(22,163,74,0.28)]'
                  : isDark
                  ? 'bg-white/15 ring-1 ring-white/25'
                  : 'bg-white shadow-[0_2px_6px_rgba(0,0,0,0.1)] ring-1 ring-black/8'
              }`}
              aria-label="Account profile"
              title={userProfile?.email || userProfile?.fullName || 'Account profile'}
            >
              <div
                className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
                  isDark ? 'bg-[#161D2B]' : 'bg-white'
                }`}
              >
                {avatarUrl && !avatarFailed ? (
                  <img
                    src={avatarUrl}
                    alt={userProfile?.fullName || 'Profile'}
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : userProfile && userProfile.authMethod !== 'guest' ? (
                  <span className="text-[10.5px] font-extrabold text-[#0F766E]">
                    {initials}
                  </span>
                ) : (
                  <User
                    className={`w-[17px] h-[17px] translate-y-[1.5px] ${
                      isDark ? 'text-slate-200 fill-slate-200' : 'text-[#0D0E12] fill-[#0D0E12]'
                    }`}
                  />
                )}
              </div>
              {avatarUrl && (
                <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-[1.5px] ring-white" />
              )}
            </button>
          </div>
        </header>

        {/* Crypto goes straight to its market screen; no constituent/index selector. */}
        {activeAsset !== 'Real Estate' && (
        <>
        {/* Asset circles — index constituents for stocks, key coins for crypto */}
        <div className="w-full pt-3 pb-1.5">
          <div className="relative w-full max-w-[390px] mx-auto px-2">
            <div className="relative z-10 flex items-start gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar px-1 pt-3 pb-2 touch-pan-x">
              {(activeAsset === 'Crypto' ? cryptoCircleInstruments : [...indices].sort((a, b) => ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(a.id) - ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(b.id))).map((idx) => {
                const isUp = idx.change >= 0;
                const isExpanded = expandedIndexId === idx.id;
                return (
                  <div key={idx.id} className="w-[82px] shrink-0 snap-center flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isStocksAsset && activeAsset !== 'Crypto') {
                          setExpandedIndexId((current) => {
                            const next = current === idx.id ? null : idx.id;
                            setIndexPanelCollapsed(false);
                            return next;
                          });
                          setIdxFilter('all');
                        } else {
                          onOpenInstrument(idx.id);
                        }
                      }}
                      className={`relative w-full max-w-[76px] aspect-square rounded-full p-[3px] cursor-pointer active:scale-95 transition-all duration-200 ${isExpanded
                        ? isUp
                          ? 'bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#047857] ring-2 ring-emerald-400/70 shadow-[0_5px_16px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-br from-[#FB7185] via-[#E11D48] to-[#9F1239] ring-2 ring-rose-400/70 shadow-[0_5px_16px_rgba(225,29,72,0.35)]'
                        : isUp
                        ? 'bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#15803D] shadow-[0_3px_10px_rgba(22,163,74,0.24)]'
                        : 'bg-gradient-to-br from-[#F43F5E] via-[#DC2626] to-[#B91C1C] shadow-[0_3px_10px_rgba(220,38,38,0.22)]'
                      }`}
                      aria-label={activeAsset === 'Crypto' ? `Open ${idx.name}` : isStocksAsset ? `Show ${idx.shortName} constituents` : `Open ${idx.shortName} chart`}
                      aria-pressed={isExpanded}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-white shadow-inner">
                        <IndexBadge instrument={idx} />
                      </div>
                    </button>
                    <span className={`h-[3px] w-8 rounded-full transition-all duration-200 ${isExpanded ? (isUp ? 'bg-emerald-500' : 'bg-rose-500') : 'bg-transparent'}`} />

                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {actionContent}

      {/* Full-screen Index Constituents Panel (Stocks ONLY) */}
      {expandedIndex && (
        <div
          className={`absolute z-20 left-2.5 right-2.5 top-[178px] bottom-0 min-h-0 flex flex-col rounded-t-2xl rounded-b-none border border-b-0 shadow-2xl overflow-y-auto overflow-x-hidden animate-fade-in backdrop-blur-md ${
            isDark
              ? 'bg-[#0F1522] border-white/12 text-slate-100'
              : 'bg-white border-[#E8EAF0] text-[#101828]'
          }`}
        >
          <button type="button" onClick={() => setIndexPanelCollapsed((v) => !v)} aria-label={indexPanelCollapsed ? "Expand index overview" : "Collapse index overview"} title={indexPanelCollapsed ? "Expand panel" : "Collapse panel"} className={`sticky top-0 z-40 self-center -mb-2 w-9 h-4 rounded-b-lg flex items-center justify-center border border-t-0 ${isDark ? 'bg-[#0F1522] border-white/15 text-slate-300' : 'bg-white border-[#E8EAF0] text-slate-500'}`}><ChevronDown className={`w-3 h-3 transition-transform ${indexPanelCollapsed ? "rotate-180" : "rotate-0"}`} /></button>
          <div className={`sticky top-0 z-30 px-3 pt-2 pb-2 border-b shrink-0 ${isDark ? 'bg-[#0F1522] border-white/10' : 'bg-white border-[#E8EAF0]'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-x-2.5 gap-y-0.5 whitespace-nowrap overflow-hidden">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.08em] opacity-90 shrink-0"><span className="w-2 h-2 rounded-full bg-rose-600 shadow-[0_0_0_2px_rgba(220,38,38,0.12)]" />INDEX OVERVIEW</span>
                  <span className="inline-flex flex-col items-start leading-none shrink-0">
                    <span className="text-[10.5px] font-extrabold font-mono tabular-nums">{expandedIndex.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    <span className={`mt-0.5 text-[8px] font-mono tabular-nums font-bold ${expandedIndex.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{expandedIndex.change >= 0 ? '+' : ''}{expandedIndex.change.toFixed(2)}</span>
                  </span>
                  <span className={`text-[9px] font-mono tabular-nums font-bold shrink-0 ${expandedIndex.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>({expandedIndex.changePercent >= 0 ? '+' : ''}{expandedIndex.changePercent.toFixed(2)}%)</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => onOpenInstrument(expandedIndex.id)} className="h-8 px-3 rounded-lg bg-gradient-to-br from-[#0B8D61] to-[#047857] text-white text-[10px] font-extrabold shadow-[0_3px_9px_rgba(5,150,105,0.22)] active:scale-[0.97]">Trade</button>
                <button type="button" onClick={() => setOptionChainOpen(v => !v)} className={`text-[9px] font-bold whitespace-nowrap ${optionChainOpen ? 'text-emerald-600' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>{optionChainOpen ? 'Hide chain' : 'Option Chain'}</button>
                <button type="button" onClick={() => { setExpandedIndexId(null); setOptionChainOpen(false); }} className={`text-[9px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`} aria-label="Close index overview">Close</button>
              </div>
            </div>
          </div>
          {!indexPanelCollapsed && (
          <>
          <div className={`mx-3 mt-1 mb-1 rounded-lg px-2.5 py-2 ${isDark ? 'bg-white/[0.04]' : 'bg-[#F8FAFC]'}`}>
            {optionChainOpen ? (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">PUT</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-emerald-100 flex">
                  <div className="h-full bg-rose-500" style={{ width: `${optionChainPcr.putShare}%` }} />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">CALL</span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">P/C {optionChainPcr.ratio.toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">BEARISH</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-rose-100 flex">
                  <div className="h-full bg-rose-600 flex-1" />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">BULLISH</span>
              </div>
            )}
          </div>
          <div className="min-w-0 shrink-0 px-3 pt-1 pb-1">
            {!optionChainOpen && (
              <div className="w-full mb-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2.5 whitespace-nowrap">
                  {(['1m', '5m', '15m', '1H', '1D'] as const).map(tf => <button key={tf} type="button" onClick={() => setIndexChartTimeframe(tf)} className={`shrink-0 py-1 text-[10px] font-bold border-b-2 ${indexChartTimeframe === tf ? 'text-[#111827] border-[#111827] dark:text-white dark:border-white' : isDark ? 'text-slate-400 border-transparent' : 'text-[#667085] border-transparent'}`}>{tf}</button>)}
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <button type="button" onClick={() => setIndexChartMode('line')} aria-label="Line chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'line' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><ChartLine className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setIndexChartMode('candle')} aria-label="Candlestick chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'candle' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><CandlestickChart className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            )}
            {!optionChainOpen && (liveIndexCandles.length >= 2 ? <LiveChart candles={liveIndexCandles} mode={indexChartMode} isPositive={expandedIndex.change >= 0} currency={expandedIndex.currency} sessionHigh={expandedIndex.high} sessionLow={expandedIndex.low} isDark={isDark} height={190} hideSessionHighLow /> : <div className="h-[190px] flex items-center justify-center text-center px-2"><span className="text-[10px] font-semibold opacity-50">{indexChartLoading ? 'Loading…' : 'Live chart unavailable'}</span></div>)}
          </div>
          {optionChainOpen && <section className={`mx-3 mb-2 rounded-xl border overflow-hidden shrink-0 ${isDark ? 'border-white/10 bg-[#141C2B]' : 'border-[#E6E8EE] bg-white'}`}>
            <div className="px-3 py-2 flex items-center justify-between border-b border-black/5"><span className="text-[11px] font-extrabold">Option Chain · {expandedIndex.shortName}</span><span className="text-[9px] opacity-55">CALL / PUT</span></div>
            <div className="grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] text-[9px] font-bold opacity-65 px-1.5 py-2 text-center"><span>CALL OI</span><span className="text-emerald-600">CALL LTP</span><span>STRIKE</span><span className="text-rose-600">PUT LTP</span><span>PUT OI</span></div>
            {optionChainRows.map(row => <div key={row.strike} className={`grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] items-center text-[9.5px] font-mono px-1.5 py-2 text-center border-t ${isDark ? 'border-white/6' : 'border-black/5'}`}>
              <span className="opacity-65">{row.callOi}</span><div className="flex flex-col items-center gap-1"><b className="text-emerald-600">{expandedIndex.currency}{row.callLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><b>{row.strike}</b><div className="flex flex-col items-center gap-1"><b className="text-rose-600">{expandedIndex.currency}{row.putLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><span className="opacity-65">{row.putOi}</span>
            </div>)}
          </section>}
          <div className="flex flex-col min-w-0 shrink-0 overflow-visible">
            <div className="flex flex-col min-w-0 overflow-visible">
          {/* Live Market Breadth + Filter Chips (no search field) */}
          <div
            className={`px-3 pt-2 pb-1.5 space-y-1.5 border-b shrink-0 ${
              isDark ? 'border-white/8 bg-white/[0.02]' : 'border-black/6 bg-white/55'
            }`}
          >
            {/* Breadth Summary & Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold mb-1 gap-2">
                <span className="text-emerald-600 whitespace-nowrap">
                  {expandedBreadth.adv} Advancing
                </span>
                <span className="opacity-55 font-mono tabular-nums whitespace-nowrap">
                  {expandedBreadth.live} live quotes
                </span>
                <span className="text-rose-600 whitespace-nowrap">
                  {expandedBreadth.dec} Declining
                </span>
              </div>
              <div
                className={`h-1.5 rounded-full overflow-hidden flex ${isDark ? 'bg-white/10' : 'bg-black/8'}`}
                aria-label={`${expandedBreadth.adv} advancing, ${expandedBreadth.flat} unchanged, ${expandedBreadth.dec} declining from ${expandedBreadth.live} live quotes`}
              >
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.advPct}%` }}
                />
                <div
                  className="h-full bg-slate-400/65 transition-all duration-500"
                  style={{ width: `${expandedBreadth.flatPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.decPct}%` }}
                />
              </div>
            </div>

            {/* Filter Chips + Sort Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: `All (${rawExpandedConstituents.length})` },
                    { id: 'gainers', label: `Gainers (${expandedBreadth.adv})` },
                    { id: 'losers', label: `Losers (${expandedBreadth.dec})` },
                    { id: '5x', label: `5x (${expandedBreadth.fiveX})` },
                    { id: 'volume', label: 'Volume Shockers' },
                    { id: 'active', label: 'Most Active' },
                  ] as const
                ).map((chip) => {
                  const active = idxFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setIdxFilter(chip.id)}
                      className={`px-2.5 py-1.5 rounded-full border text-[10.5px] font-bold shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111827] border-[#111827] text-white'
                          : isDark
                          ? 'bg-white/6 border-white/10 text-slate-300 hover:bg-white/10'
                          : 'bg-white border-[#E6E8EE] text-[#475467] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sleek Sort Bar */}
          <div
            className={`flex items-center gap-1 px-3 py-1.5 overflow-x-auto no-scrollbar border-b shrink-0 text-[10px] ${
              isDark ? 'border-white/8 bg-white/[0.015]' : 'border-[#EEF0F4] bg-white'
            }`}
          >
            {(
              [
                { key: 'name', label: 'Name' },
                { key: 'price', label: 'Price' },
                { key: 'changePercent', label: '% Chg' },
                { key: 'volume', label: 'Volume' },
                { key: 'marketCap', label: 'Mkt Cap' },
              ] as { key: SortKey; label: string }[]
            ).map((s) => {
              const active = idxSortKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleIdxSortClick(s.key)}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-0.5 shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#16A34A] text-white'
                      : isDark
                      ? 'text-slate-300 hover:bg-white/8'
                      : 'text-[#4B5563] hover:bg-black/5'
                  }`}
                >
                  <span>{s.label}</span>
                  {active &&
                    (idxSortDir === 'desc' ? (
                      <ArrowDown className="w-2.5 h-2.5" />
                    ) : (
                      <ArrowUp className="w-2.5 h-2.5" />
                    ))}
                </button>
              );
            })}
          </div>

          {/* Constituents list — always populated from the selected index universe */}
          <div className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] border-b shrink-0 ${isDark ? 'border-white/8 text-slate-300' : 'border-[#EEF0F4] text-[#475467]'}`}>
            Stocks in {expandedIndex.shortName} · {expandedConstituents.length}
          </div>
          {/* Full-Height Scrollable Constituent List with Ultra-Thin 4px Scrollbar */}
          <div
            className={`flex-none overflow-visible divide-y pr-0.5 ${
              isDark
                ? 'thin-scrollbar-dark divide-white/6'
                : 'thin-scrollbar divide-black/[0.05]'
            }`}
          >
            {expandedConstituents.length === 0 ? (
              <div className="py-12 text-center text-[12.5px] opacity-60">
                No stocks match your current filter.
              </div>
            ) : (
              expandedConstituents.map((item) => {
                const up = item.change >= 0;
                const mcap = formatMarketCap(item);
                const sparkValues = (item.history ?? []).slice(-16).map((candle) => candle.close).filter((value) => Number.isFinite(value));
                const sparkMin = sparkValues.length ? Math.min(...sparkValues) : 0;
                const sparkMax = sparkValues.length ? Math.max(...sparkValues) : 0;
                const sparkPoints = sparkValues.map((value, index) => `${(index / Math.max(1, sparkValues.length - 1)) * 48},${18 - (sparkMax === sparkMin ? 0.5 : (value - sparkMin) / (sparkMax - sparkMin)) * 16}`).join(' ');
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenInstrument(item.id)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpenInstrument(item.id); }}
                    className={`w-full min-h-[54px] flex items-center gap-1.5 px-3 py-2.5 text-left cursor-pointer transition-colors border-b ${
                      isDark ? 'hover:bg-white/6' : 'hover:bg-white/80'
                    }`}
                  >
                    <div className="flex flex-[1_1_42%] items-center gap-1.5 min-w-0 pr-1">
                      <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={up} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[10px] leading-tight font-extrabold whitespace-nowrap">{item.symbol}</span>
                          {isFiveXEligible(item) && <span className="px-1 py-[0.5px] rounded bg-[#DCFCE7] text-[#15803D] text-[7px] font-extrabold shrink-0">5x</span>}
                        </div>
                        <div className="text-[8px] leading-tight opacity-65 whitespace-normal line-clamp-2" title={item.name}>{item.name}</div>
                      </div>
                    </div>
                    <svg viewBox="0 0 44 18" className="w-[11%] h-[18px] shrink-0" aria-label="Price trend">
                      {sparkPoints && <polyline points={sparkPoints} fill="none" stroke={up ? '#10B981' : '#F43F5E'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
                    </svg>
                    <div className="min-w-0 flex-[0_1_23%] text-right font-mono tabular-nums">
                      <div className="text-[9px] font-bold whitespace-nowrap">{item.currency}{item.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      {idxSortKey === 'marketCap' ? (
                        <div className="mt-0.5 text-[8px] font-semibold opacity-65 whitespace-nowrap">{mcap}</div>
                      ) : (
                        <div className={`mt-0.5 text-[8px] font-extrabold whitespace-nowrap ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? '+' : ''}{item.changePercent.toFixed(2)}%</div>
                      )}
                    </div>
                    {idxSortKey !== 'marketCap' && <div className="flex-[0_1_13%] min-w-0 text-right text-[8px] font-semibold opacity-65 whitespace-nowrap">{item.volume || '—'}</div>}
                    <button type="button" onClick={(event) => { event.stopPropagation(); onToggleWatch(item.id); }} className="w-4 h-6 flex items-center justify-center shrink-0" aria-label="Toggle watchlist">
                      <Star className={`w-3 h-3 ${watchlistIds.includes(item.id) ? "fill-[#B0A024] text-[#B0A024]" : "text-[#9CA3AF]"}`} />
                    </button>
                    <ChevronRight className="w-3 h-3 opacity-40 shrink-0" />
                  </div>
                );
              })
            )}
          </div>
          </div>
          </div>
          </>
          )}
        </div>
      )}
      <>
          {/* Middle Zone: Events Pill (left) + Neutral White Watchlist Pill (right) + Rotating Rocket */}
          <div className={`relative z-10 flex-1 flex flex-col justify-end min-h-[192px] pt-1 pb-0 ${expandedIndex ? "hidden" : ""}`}>
        {/* Enhanced Glossy Events Edge Pill (left) with miniature live calendar date */}
        <button
          type="button"
          onClick={() => onOpenDrawer('events')}
          className={`absolute left-0 top-[10px] z-20 flex flex-col items-center justify-center rounded-r-[26px] pl-3 pr-3.5 py-1.5 min-h-[54px] w-[90px] border border-l-0 hover:translate-x-0.5 active:scale-95 transition-all cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 backdrop-blur-md border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.45)]'
              : 'bg-gradient-to-b from-white via-[#FEFEFB] to-[#F3F3EC] border-white shadow-[0_6px_16px_rgba(13,14,18,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(0,0,0,0.04)]'
          }`}
          aria-label="Open market events calendar"
        >
          {!isDark && (
            <span className="pointer-events-none absolute top-0 left-0 right-2 h-[42%] rounded-r-full bg-gradient-to-b from-white/80 to-transparent" />
          )}
          <div className="relative z-10 w-[30px] h-[24px] rounded-[6px] bg-white border border-black/10 shadow-[0_2px_4px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col items-center group-hover:scale-105 transition-transform">
            <div className="w-full h-[7px] bg-gradient-to-r from-[#E11D48] to-[#F43F5E] flex items-center justify-around px-1">
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
            </div>
            <span className="text-[10px] font-black leading-none text-[#0D0E12] mt-[2px] font-mono tabular-nums">
              23
            </span>
          </div>
          <span
            className={`relative z-10 text-[11px] font-bold tracking-tight mt-1 leading-none ${
              isDark ? 'text-slate-100' : 'text-[#111216]'
            }`}
          >
            Events
          </span>
        </button>

        {/* Modern Frosted-Glass Watchlist Edge Pill (right) */}
        <button
          type="button"
          onClick={() => onOpenDrawer('watchlist')}
          className={`absolute right-0 top-[14px] z-20 h-[48px] flex items-center gap-2 rounded-l-[18px] pl-2.5 pr-4 backdrop-blur-xl border border-r-0 hover:-translate-x-1 active:scale-96 transition-all duration-200 cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 border-white/12 shadow-[0_8px_22px_rgba(0,0,0,0.45)] hover:bg-[#1B2436]'
              : 'bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(232,229,218,0.88)_48%,rgba(255,255,255,0.96))] border-white shadow-[0_10px_26px_rgba(13,14,18,0.16),inset_0_1.5px_0_rgba(255,255,255,1),inset_0_-2px_4px_rgba(120,113,98,0.16)] hover:brightness-105'
          }`}
          aria-label="Open watchlist"
        >
          {!isDark && (
            <>
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/95 via-white/35 to-transparent" />
              <span className="pointer-events-none absolute -top-4 left-5 h-8 w-20 rotate-[-24deg] rounded-full bg-white/55 blur-lg" />
            </>
          )}
          <span
            className={`relative z-10 w-[28px] h-[28px] rounded-full flex items-center justify-center shadow-[0_3px_8px_rgba(13,14,18,0.22)] group-hover:scale-106 transition-transform shrink-0 ${
              isDark ? 'bg-[#F8FAFC] text-[#0B0E14]' : 'bg-[#0D0E12] text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isDark ? 'fill-[#0B0E14]' : 'fill-white'}`} />
            {watchlistCount > 0 && (
              <span className="w-[7px] h-[7px] rounded-full bg-[#22C55E] ring-[1.5px] ring-white absolute -top-0.5 -right-0.5" />
            )}
          </span>
          <div className="relative z-10 flex flex-col items-start leading-none">
            <span
              className={`text-[11px] font-extrabold tracking-[-0.015em] whitespace-nowrap ${
                isDark ? 'text-slate-100' : 'text-[#0D0E12]'
              }`}
            >
              Watchlist
            </span>
            <span
              className={`text-[8.5px] font-semibold font-mono tabular-nums mt-[2px] whitespace-nowrap ${
                isDark ? 'text-slate-400' : 'text-[#6B7280]'
              }`}
            >
              {watchlistCount} saved
            </span>
          </div>
        </button>

        {/* Rotating 3D Paper-Plane Rocket Hero with Live Gain & Tappable Sectors */}
        <div className="flex items-end justify-center flex-1 w-full px-1 pt-1 pb-0.5 min-h-0">
          <RocketPanel
            topSectors={topSectors}
            underperformingSectors={underperformingSectors}
            showArrows={fanOpen}
            onSelectSectorStock={onOpenInstrument}
            onOpenSector={onOpenSector}
            onOpenPositions={() => onOpenDrawer('positions')}
            totalGain={totalGain}
            totalGainPercent={totalGainPercent}
            positionsCount={positionsCount}
            positionRows={rocketPositions}
            currency={currencyGlyph as '₹' | '$'}
            onSquareOffAll={onSquareOffAll}
            boostFire={boostFire}
            compact={fanOpen}
            onboardingMode={onboardingMode}
            onSetOnboardingMode={onSetOnboardingMode}
            onCompleteOnboarding={onCompleteOnboarding}
            onGuestLogin={onGuestLogin}
            userProfile={userProfile}
            isDark={isDark}
          />
        </div>
      </div>

      {/* Bottom Zone: Recently viewed + Dead-Center Glossy Grid Button + Search Bar */}
      <div className="relative z-10 shrink-0 pb-2.5 pt-0">
        {!fanOpen ? (
          <div className="flex flex-col animate-fade-in">
            {/* Volume Shockers strip — positioned cleanly above Recently viewed */}
            {volumeShockers.length > 0 && (
              <div className="mb-2.5">
                <div className="flex items-center justify-between px-4 pb-1">
                  <div className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span
                      className={`text-[11.5px] font-bold ${
                        isDark ? 'text-slate-100' : 'text-[#111216]'
                      }`}
                    >
                      Volume shockers
                    </span>
                  </div>
                  <button type="button" onClick={() => onOpenDrawer('allstocks')} className={`text-[11px] font-medium cursor-pointer ${isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#0F766E]'}`}>Show All</button>
                </div>
                <div className="px-3.5 py-0.5 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-2 w-max">
                    {volumeShockers.map((stk) => {
                      const up = stk.change >= 0;
                      return (
                        <button
                          key={`vol-${stk.id}`}
                          type="button"
                          onClick={() => onOpenInstrument(stk.id)}
                          className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-2xl border shrink-0 cursor-pointer active:scale-95 transition-all ${
                            isDark
                              ? 'bg-[#141C2B]/90 border-white/10 hover:bg-[#1A2438]'
                              : 'bg-white/85 border-black/8 hover:bg-white shadow-[0_2px_8px_rgba(13,14,18,0.06)]'
                          }`}
                        >
                          <StockCircleBadge
                            badgeKey={stk.badgeKey}
                            symbol={stk.symbol}
                            size="sm"
                            isPositive={up}
                          />
                          <div className="text-left leading-tight">
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-[11px] font-extrabold ${
                                  isDark ? 'text-white' : 'text-[#0D0E12]'
                                }`}
                              >
                                {stk.symbol}
                              </span>
                              <span
                                className={`text-[9.5px] font-mono font-bold ${
                                  up ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {up ? '+' : ''}
                                {stk.changePercent.toFixed(1)}%
                              </span>
                            </div>
                            <div
                              className={`text-[9.5px] font-mono tabular-nums font-semibold ${
                                isDark ? 'text-amber-300/90' : 'text-[#9A3412]'
                              }`}
                            >
                              Vol {stk.volume || '—'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Recently viewed header */}
            <div className="flex items-center justify-between px-4 pb-1">
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11.5px] font-semibold underline underline-offset-2 cursor-pointer ${
                  isDark ? 'text-slate-100' : 'text-[#111216]'
                }`}
              >
                Recently viewed
              </button>
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11px] font-medium cursor-pointer ${
                  isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#8E2E42]'
                }`}
              >
                Show all
              </button>
            </div>

            {/* Clean transparent Recently viewed stock circles */}
            <div className="px-3.5 py-1.5 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-3 w-max sm:mx-auto">
                {recentlyViewed.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => onOpenInstrument(stk.id)}
                    className="group relative rounded-full active:scale-90 transition-transform cursor-pointer shrink-0"
                    aria-label={`Open ${stk.shortName} chart and trade`}
                  >
                    <StockCircleBadge
                      badgeKey={stk.badgeKey}
                      symbol={stk.symbol}
                      weight={stk.weight}
                      isPositive={stk.change >= 0}
                      storyRing={true}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Positions Pill | Centered 4-Dot Nav | Orders Pill */}
            <div className="grid grid-cols-3 items-center px-3.5 pt-3 pb-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenDrawer('positions')}
                className={`justify-self-start relative h-[40px] min-w-[112px] px-4 rounded-2xl flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? positionsCount === 0
                      ? 'bg-[#151C2A] border border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                      : totalGain >= 0
                      ? 'bg-[#0F241A] border-[2px] border-[#22C55E] text-[#86EFAC] shadow-[0_4px_14px_rgba(22,163,74,0.3)]'
                      : 'bg-[#2A1216] border-[2px] border-[#F43F5E] text-[#FDA4AF] shadow-[0_4px_14px_rgba(244,63,94,0.3)]'
                    : positionsCount === 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                    : totalGain >= 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#16A34A] text-[#14532D] shadow-[0_4px_12px_rgba(22,163,74,0.22),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(22,163,74,0.08)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#DC2626] text-[#7F1D1D] shadow-[0_4px_12px_rgba(220,38,38,0.24),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(220,38,38,0.08)]'
                }`}
              >
                {positionsCount > 0 && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] overflow-hidden">
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave-slow absolute bottom-0 left-0 w-[200%] h-full opacity-45"
                    >
                      <path
                        d="M0,12 C25,4 75,20 100,12 C125,4 175,20 200,12 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#4ADE80' : '#FB7185'}
                      />
                    </svg>
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave absolute bottom-0 left-0 w-[200%] h-full opacity-65"
                    >
                      <path
                        d="M0,14 C25,21 75,7 100,14 C125,21 175,7 200,14 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#16A34A' : '#DC2626'}
                      />
                    </svg>
                  </div>
                )}
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <Briefcase
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    positionsCount === 0
                      ? isDark
                        ? 'text-slate-300'
                        : 'text-[#3F3F46]'
                      : totalGain >= 0
                      ? isDark
                        ? 'text-[#4ADE80]'
                        : 'text-[#15803D]'
                      : isDark
                      ? 'text-[#FB7185]'
                      : 'text-[#DC2626]'
                  }`}
                />
                <span className="relative z-10">Positions</span>
                {positionsCount > 0 && (
                  <span
                    className={`relative z-10 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0 ${
                      totalGain >= 0 ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                    }`}
                  >
                    {positionsCount}
                  </span>
                )}
              </button>

              {/* Smooth Glossy Sculpted 4-Dot Clover Navigation Button (Long-press to customize color) */}
              <div className="justify-self-center relative">
                {gridColorOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setGridColorOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      className={`absolute bottom-[56px] left-1/2 -translate-x-1/2 z-50 w-[238px] p-3 rounded-2xl border shadow-2xl animate-fade-in ${
                        isDark
                          ? 'bg-[#141C2B] border-white/15 text-slate-100'
                          : 'bg-white border-black/10 text-[#0D0E12]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                          <Palette className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>Button Color</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGridColorOpen(false)}
                          className="p-0.5 rounded-md opacity-60 hover:opacity-100 cursor-pointer"
                          aria-label="Close color picker"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        {GRID_COLOR_SWATCHES.map((swatch) => {
                          const selected = gridBtnColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => applyGridBtnColor(swatch.hex)}
                              title={swatch.label}
                              aria-label={`Set button color to ${swatch.label}`}
                              className={`w-6 h-6 rounded-full cursor-pointer transition-transform active:scale-90 ${
                                selected ? 'ring-2 ring-offset-2 ring-[#0F766E] scale-110' : 'ring-1 ring-black/15'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/8 dark:border-white/10">
                        <label className="flex items-center gap-1.5 text-[10.5px] font-bold cursor-pointer">
                          <input
                            type="color"
                            value={gridBtnColor || (isDark ? '#1A2233' : '#BEB999')}
                            onChange={(e) => applyGridBtnColor(e.target.value)}
                            className="w-6 h-6 rounded-md border-0 p-0 bg-transparent cursor-pointer"
                          />
                          <span>Custom</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            applyGridBtnColor(null);
                            setGridColorOpen(false);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold bg-black/5 hover:bg-black/10 dark:bg-white/10 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onPointerDown={handleGridPointerDown}
                  onPointerMove={handleGridPointerMove}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (longPressFiredRef.current) {
                      longPressFiredRef.current = false;
                      return;
                    }
                    setGridColorOpen(false);
                    onToggleFan(true);
                  }}
                  style={
                    gridBtnColor
                      ? {
                          background: `linear-gradient(145deg, color-mix(in srgb, ${gridBtnColor} 68%, white 32%) 0%, color-mix(in srgb, ${gridBtnColor} 72%, transparent) 100%)`,
                          borderColor: 'rgba(255,255,255,0.72)',
                          boxShadow: '0 8px 20px rgba(13,14,18,0.16), inset 0 1px 0 rgba(255,255,255,0.78)',
                        }
                      : undefined
                  }
                  className={`relative w-[58px] h-[52px] rounded-[18px] active:scale-92 border backdrop-blur-2xl flex items-center justify-center transition-all duration-200 cursor-pointer overflow-hidden group select-none shadow-[0_10px_24px_rgba(13,14,18,0.19),inset_0_1.5px_0_rgba(255,255,255,0.98),inset_0_-2px_4px_rgba(110,100,82,0.16)] ${
                    gridBtnColor
                      ? 'border-white/65'
                      : isDark
                      ? 'bg-slate-100/10 border-white/25'
                      : 'bg-[linear-gradient(145deg,#FFFFFF_0%,#F0EEE7_38%,#DCD8CB_58%,#FFFFFF_100%)] hover:brightness-105 border-white'
                  }`}
                  aria-label="Open trading tools fan menu (long press to change color)"
                  title="Tap for tools · Long-press to change color"
                >
                  <span className="pointer-events-none absolute inset-[1px] rounded-[15px] bg-gradient-to-br from-white/65 via-white/10 to-transparent opacity-90" />
                  <span className="pointer-events-none absolute -top-3 -left-2 h-7 w-14 rotate-[-28deg] rounded-full bg-white/55 blur-md" />
                  {!isDark && <span className="pointer-events-none absolute inset-x-2 bottom-2 h-px bg-gradient-to-r from-transparent via-[#A9A18F]/35 to-transparent" />}
                  <svg
                    viewBox="0 0 28 28"
                    className="relative z-10 w-[22px] h-[22px] group-hover:scale-105 transition-transform"
                    fill={
                      gridBtnColor
                        ? getContrastColor(gridBtnColor)
                        : isDark
                        ? '#F8FAFC'
                        : '#111216'
                    }
                  >
                    <rect x="4.5" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="4.5" y="15.7" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="15.7" width="7.8" height="7.8" rx="3.2" />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDrawer('orders')}
                className={`justify-self-end relative h-[40px] min-w-[104px] px-4 rounded-2xl border flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? 'bg-[#151C2A] border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                }`}
              >
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <ClipboardList className={`relative z-10 w-3.5 h-3.5 shrink-0 ${isDark ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'}`} />
                <span className="relative z-10">Orders</span>
                {openOrdersCount > 0 && (
                  <span className="relative z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-[#2563EB] text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0">
                    {openOrdersCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Enhanced Interactive 5-Petal Radial Fan with Single Non-Overlapping Label on Hover */
          <div className="relative h-[160px] w-full flex flex-col items-center justify-end pb-0.5 select-none">
            <div
              className="relative w-[348px] h-[156px]"
              onMouseLeave={() => setSelectedFanId(null)}
            >
              {fanItems.map(({ id, label, shortLabel, angle, delayMs, tint, accentRing, Icon }) => {
                const isSelected = selectedFanId === id;
                const hasSelection = selectedFanId !== null;
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseEnter={() => setSelectedFanId(id)}
                    onFocus={() => setSelectedFanId(id)}
                    onBlur={() => setSelectedFanId((curr) => (curr === id ? null : curr))}
                    onClick={() => onOpenDrawer(id)}
                    style={
                      {
                        '--petal-deg': `${angle}deg`,
                        transform: `rotate(${angle}deg) ${
                          isSelected ? 'scale(1.12)' : hasSelection ? 'scale(0.84)' : 'scale(1)'
                        }`,
                        animationDelay: `${delayMs}ms`,
                        left: '50%',
                        bottom: '22px',
                        marginLeft: isSelected ? '-38px' : hasSelection ? '-23px' : '-26px',
                        transformOrigin: '50% 100%',
                      } as React.CSSProperties
                    }
                    className={`fan-petal-item group absolute flex flex-col items-center justify-start cursor-pointer focus:outline-none transition-all duration-300 ease-[cubic-bezier(0.22,1.3,0.36,1)] ${
                      isSelected
                        ? 'z-30 w-[76px] h-[156px] pt-2 opacity-100'
                        : hasSelection
                        ? 'z-10 w-[46px] h-[106px] pt-1 opacity-55 hover:opacity-85'
                        : 'z-10 w-[52px] h-[126px] pt-1.5 opacity-100 hover:h-[136px]'
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    <span
                      className={`absolute inset-0 bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? 'opacity-100 shadow-[0_12px_28px_rgba(13,14,18,0.22)]'
                          : 'opacity-95 shadow-[0_3px_10px_rgba(13,14,18,0.08)] group-hover:brightness-95'
                      }`}
                      style={{
                        clipPath: 'polygon(50% 100%, 4% 22%, 18% 4%, 50% 0%, 82% 4%, 96% 22%)',
                        borderRadius: isSelected ? '38px 38px 8px 8px' : '26px 26px 6px 6px',
                      }}
                    />
                    <span
                      className={`absolute top-0 left-0 rounded-full bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? `w-[76px] h-[76px] opacity-100 ring-[3px] ${accentRing} shadow-[0_8px_20px_rgba(13,14,18,0.18)]`
                          : hasSelection
                          ? 'w-[46px] h-[46px] opacity-90 shadow-xs'
                          : 'w-[52px] h-[52px] opacity-95 shadow-xs'
                      }`}
                    />
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-10 rounded-full shadow-sm ring-1 ring-black/6 bg-white flex items-center justify-center transition-all duration-300 ${
                        isSelected
                          ? 'w-[60px] h-[60px] scale-105 shadow-lg'
                          : hasSelection
                          ? 'w-[34px] h-[34px]'
                          : 'w-[38px] h-[38px] group-hover:scale-108 group-active:scale-95'
                      }`}
                    >
                      <Icon />
                    </span>
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-20 mt-1 rounded-full whitespace-nowrap leading-none transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#111216] text-white text-[9.5px] font-extrabold px-2 py-[3px] shadow-md'
                          : hasSelection
                          ? 'opacity-0 pointer-events-none'
                          : 'bg-white/92 text-[#111216] text-[7.5px] font-bold px-1.5 py-[2px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}

              {/* Center Glossy White Circle X Close Button */}
              <button
                type="button"
                onClick={() => onToggleFan(false)}
                className={`absolute left-1/2 -translate-x-1/2 bottom-[2px] z-40 w-[46px] h-[46px] rounded-full border flex items-center justify-center hover:brightness-98 active:scale-90 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#1A2233] border-white/15 text-slate-100 shadow-[0_8px_20px_rgba(0,0,0,0.5)]'
                    : 'bg-gradient-to-b from-white to-[#F1F1EB] border-white text-[#0D0E12] shadow-[0_6px_14px_rgba(0,0,0,0.14),inset_0_1.5px_1px_rgba(255,255,255,0.9)]'
                }`}
                aria-label="Close tools menu"
              >
                <X className="w-5.5 h-5.5 stroke-[2.2]" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Bar: Hamburger Menu (≡) + Search Capsule + Glowing Cobalt Ring Orb */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 pt-1 pb-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDrawer('menu')}
            className={`w-[36px] h-[38px] rounded-xl flex items-center justify-center shrink-0 active:scale-90 transition-all cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
            }`}
            aria-label="Open menu"
          >
            <svg viewBox="0 0 28 20" className="w-[24px] h-[17px]" fill="none">
              <line x1="2" y1="3" x2="26" y2="3" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="10" x2="26" y2="10" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="17" x2="26" y2="17" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('search')}
            className={`flex-1 h-[38px] rounded-full border px-3.5 flex items-center justify-center transition-colors cursor-pointer min-w-0 ${
              isDark
                ? 'bg-[#151C2A] border-white/15 hover:bg-[#1C2538]'
                : 'bg-[#F9F9F4] border-[#9E9F93] shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] hover:bg-white'
            }`}
            aria-label={`Search ${activeAsset}`}
          >
            <span className={`text-[14px] font-normal tracking-[-0.01em] truncate ${isDark ? 'text-slate-200' : 'text-[#0D0E12]'}`}>
              {activeAsset === 'Crypto'
                ? 'Search crypto coins & tokens'
                : activeAsset === 'US Stocks'
                ? 'Search US stocks & tech'
                : activeAsset === 'MF/ETF'
                ? "Search MF's, ETF's & Bonds"
                : 'Search For stocks,ipo &'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('quicktrade')}
            className="ace-blue-orb w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 relative active:scale-90 transition-transform cursor-pointer"
            aria-label="Instant quick trade pad"
          >
            <span className="animate-orb-ring w-[22px] h-[22px] rounded-full border-[2px] border-[#3B82F6] shadow-[0_0_8px_#2563EB,inset_0_0_6px_#60A5FA] block" />
          </button>
        </div>

        <div className="h-[env(safe-area-inset-bottom,2px)]" />
      </div>
      </>
    </div>
  );
};
 : '₹';
  const cryptoCircleIds = ['cry-btc', 'cry-eth', 'cry-sol', 'cry-xrp', 'cry-usdt'];
  const cryptoCircleInstruments = cryptoCircleIds.map((id) => assetInstruments?.find((item) => item.id === id)).filter((item): item is Instrument => Boolean(item));

  const getContrastColor = (hex: string): string => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#111216';
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.56 ? '#111216' : '#FFFFFF';
  };

  const applyGridBtnColor = (hex: string | null) => {
    setGridBtnColor(hex);
    try {
      if (hex) localStorage.setItem(GRID_BTN_STORAGE_KEY, hex);
      else localStorage.removeItem(GRID_BTN_STORAGE_KEY);
    } catch {
      // Ignore storage quota issues
    }
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setGridColorOpen(true);
    }, 450);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  useEffect(() => {
    return () => clearLongPress();
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    setExpandedIndexId(null);
    setIndexPanelCollapsed(false);
    setIdxFilter('all');
  }, [activeAsset]);

  useEffect(() => {
    if (!expandedIndexId) {
      setIdxFilter('all');
    }
  }, [expandedIndexId]);

  useEffect(() => {
    if (!fanOpen) setSelectedFanId(null);
  }, [fanOpen, activeAsset]);

  const expandedIndex = useMemo(
    () =>
      isStocksAsset && expandedIndexId
        ? indices.find((i) => i.id === expandedIndexId) ?? null
        : null,
    [isStocksAsset, expandedIndexId, indices],
  );

  const rawExpandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const universe = assetInstruments.filter((item) => item.assetClass === activeAsset);
    if (universe.length === 0) return [];
    return getIndexConstituents(expandedIndex, universe);
  }, [expandedIndex, assetInstruments, activeAsset]);

  useEffect(() => {
    if (!expandedIndex) {
      setLiveIndexCandles([]);
      setIndexChartLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const load = async () => {
      setIndexChartLoading(true);
      try {
        const candles = await fetchLiveChart(getYahooSymbol(expandedIndex), indexChartTimeframe, controller.signal);
        if (!cancelled && !controller.signal.aborted) setLiveIndexCandles(candles.length >= 2 ? candles : []);
      } finally {
        if (!cancelled && !controller.signal.aborted) setIndexChartLoading(false);
      }
    };
    void load();
    const refresh = window.setInterval(() => { void load(); }, 30000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [expandedIndex?.id, indexChartTimeframe]);

  const expandedBreadth = useMemo(() => {
    let adv = 0;
    let dec = 0;
    let flat = 0;
    let live = 0;
    let fiveX = 0;

    for (const item of rawExpandedConstituents) {
      if (isFiveXEligible(item)) fiveX += 1;
      // Only count verified, current quotes in market breadth.
      if (!item.isLive) continue;
      live += 1;
      if (item.changePercent > 0) adv += 1;
      else if (item.changePercent < 0) dec += 1;
      else flat += 1;
    }

    const total = live || 1;
    return {
      adv,
      dec,
      flat,
      live,
      fiveX,
      advPct: (adv / total) * 100,
      flatPct: (flat / total) * 100,
      decPct: (dec / total) * 100,
    };
  }, [rawExpandedConstituents]);

  const optionChainRows = useMemo(
    () => expandedIndex ? buildOptionChain(expandedIndex.price) : [],
    [expandedIndex?.id, expandedIndex?.price],
  );
  const optionChainPcr = useMemo(() => {
    const callOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.callOi) || 0), 0);
    const putOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.putOi) || 0), 0);
    return { ratio: callOi > 0 ? putOi / callOi : 0, putShare: putOi + callOi > 0 ? (putOi / (putOi + callOi)) * 100 : 50 };
  }, [optionChainRows]);

  const expandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const filtered = rawExpandedConstituents.filter((item) => {
      if (idxFilter === 'gainers' && (!item.isLive || item.changePercent <= 0)) return false;
      if (idxFilter === 'losers' && (!item.isLive || item.changePercent >= 0)) return false;
      if (idxFilter === '5x' && !isFiveXEligible(item)) return false;
      if (idxFilter === 'volume' && parseVolumeValue(item.volume) < 1) return false;
      if (idxFilter === 'active' && !item.isLive) return false;
      return true;
    });
    return sortInstruments(filtered, idxSortKey, idxSortDir);
  }, [expandedIndex, rawExpandedConstituents, idxFilter, idxSortKey, idxSortDir]);

  const volumeShockers = useMemo(() => {
    const pool = assetInstruments.filter((item) => item.assetClass !== 'Index');
    const source = pool.length > 0 ? pool : recentlyViewed;
    return [...source]
      .sort((a, b) => parseVolumeValue(b.volume) - parseVolumeValue(a.volume))
      .slice(0, 8);
  }, [assetInstruments, recentlyViewed]);

  const handleIdxSortClick = (key: SortKey) => {
    if (idxSortKey === key) setIdxSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setIdxSortKey(key);
      setIdxSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const fanItems = FAN_ITEMS_BY_ASSET[activeAsset] ?? FAN_ITEMS_BY_ASSET.Stocks;

  return (
    <div
      className={`relative w-full h-full min-h-0 flex flex-col ${expandedIndex ? "justify-start overflow-y-auto" : "justify-between overflow-hidden"} animate-screen-enter transition-colors duration-300 ${
        isDark ? 'bg-[#0B0E14] text-slate-100' : expandedIndex ? 'bg-white text-[#0D0E12]' : 'bg-[#EDEFD9] text-[#0D0E12]'
      }`}
    >
      {/* Subtle Smooth Background Artwork */}
      <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${expandedIndex ? 'hidden' : ''}`} aria-hidden="true">
        {isDark ? (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.07] invert blur-[0.6px]"
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,189,248,0.12)_0%,rgba(16,185,129,0.06)_30%,rgba(11,14,20,0.92)_68%,#07090D_100%)]" />
          </>
        ) : (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.12] mix-blend-multiply blur-[0.4px]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(237,239,217,0.99)_0%,rgba(237,239,217,0.82)_24%,rgba(237,239,217,0.42)_54%,rgba(237,239,217,0.66)_84%,rgba(237,239,217,0.96)_100%)]" />
          </>
        )}
      </div>

      {/* Top Zone: Non-overlapping 3-Column Header + Live Indices Story Rings */}
      <div className="relative z-10 shrink-0">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-3.5 pt-[max(env(safe-area-inset-top,8px),8px)] pb-0.5 min-h-[54px]">
          {/* Left: Ace Wordmark + Crypto Dark Mode ON/OFF pill */}
          <div className="flex items-center gap-1.5 min-w-0 justify-self-start">
            <button
              type="button"
              onClick={onGoToAssets}
              className="flex items-center min-h-[40px] cursor-pointer active:opacity-75 transition-opacity shrink-0"
              aria-label="Switch asset class"
            >
              <AceWordmark size="sm" dark={isDark} />
            </button>

            {activeAsset === 'Crypto' && onToggleCryptoDark && (
              <button
                type="button"
                onClick={onToggleCryptoDark}
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Switch Crypto to light theme' : 'Switch Crypto to dark theme'}
                className={`h-[26px] pl-1 pr-1.5 rounded-full flex items-center gap-1 border text-[9px] font-extrabold tracking-tight shrink-0 cursor-pointer transition-all active:scale-95 ${
                  isDark
                    ? 'bg-[#161E2E] border-white/15 text-[#FACC15] shadow-[0_2px_8px_rgba(0,0,0,0.4)]'
                    : 'bg-white/90 border-black/12 text-[#1E293B] shadow-xs'
                }`}
              >
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                    isDark ? 'bg-[#FACC15]/15 text-[#FACC15]' : 'bg-[#0F172A] text-white'
                  }`}
                >
                  {isDark ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
                </span>
                <span className="leading-none">{isDark ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          {/* Center: AceCrest (strictly isolated center column — never overlaps logo or buttons) */}
          <button
            type="button"
            onClick={onGoToAssets}
            className="justify-self-center flex items-center justify-center min-h-[42px] min-w-[40px] px-1 cursor-pointer active:scale-95 transition-transform shrink-0"
            aria-label="Ace it home emblem"
          >
            <AceCrest
              className="w-[34px] h-[44px]"
              dark={isDark}
            />
          </button>

          {/* Right: Cool Sculpted Funds Badge + PAN/Mail Person Profile Avatar */}
          <div className="flex items-center gap-2 shrink-0 justify-self-end">
            <button
              type="button"
              onClick={() => onOpenDrawer('funds')}
              className={`relative w-[34px] h-[34px] rounded-[11px] flex items-center justify-center cursor-pointer active:scale-90 transition-all border ${
                isDark
                  ? 'bg-gradient-to-br from-[#0F766E] via-[#059669] to-[#064E3B] border-[#34D399]/40 shadow-[0_4px_14px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.3)]'
                  : 'bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#0F766E] border-white/50 shadow-[0_4px_12px_rgba(13,14,18,0.2),inset_0_1px_0_rgba(255,255,255,0.25)]'
              }`}
              aria-label="Funds and wallet"
              title="Funds & Margin"
            >
              <svg viewBox="0 0 28 28" className="w-[21px] h-[21px]" fill="none">
                <rect x="3" y="7" width="22" height="16" rx="4.5" stroke="#ECFDF5" strokeWidth="1.8" />
                <path d="M5 7.5 L18.5 3.5 C19.8 3.1 21 4.1 21 5.4 V7" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="17.5" y="12.2" width="7.5" height="5.6" rx="2.4" fill="#34D399" />
                <circle cx="20.4" cy="15" r="1.1" fill="#064E3B" />
                <text
                  x="11"
                  y="19"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily="var(--font-mono)"
                >
                  {currencyGlyph}
                </text>
              </svg>
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4ADE80] ring-[1.5px] ring-white/90" />
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer('profile')}
              className={`relative w-[34px] h-[34px] rounded-full p-[2px] flex items-center justify-center cursor-pointer active:scale-90 transition-all ${
                avatarUrl
                  ? 'bg-gradient-to-br from-[#16A34A] via-[#38BDF8] to-[#0F766E] shadow-[0_3px_10px_rgba(22,163,74,0.28)]'
                  : isDark
                  ? 'bg-white/15 ring-1 ring-white/25'
                  : 'bg-white shadow-[0_2px_6px_rgba(0,0,0,0.1)] ring-1 ring-black/8'
              }`}
              aria-label="Account profile"
              title={userProfile?.email || userProfile?.fullName || 'Account profile'}
            >
              <div
                className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
                  isDark ? 'bg-[#161D2B]' : 'bg-white'
                }`}
              >
                {avatarUrl && !avatarFailed ? (
                  <img
                    src={avatarUrl}
                    alt={userProfile?.fullName || 'Profile'}
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : userProfile && userProfile.authMethod !== 'guest' ? (
                  <span className="text-[10.5px] font-extrabold text-[#0F766E]">
                    {initials}
                  </span>
                ) : (
                  <User
                    className={`w-[17px] h-[17px] translate-y-[1.5px] ${
                      isDark ? 'text-slate-200 fill-slate-200' : 'text-[#0D0E12] fill-[#0D0E12]'
                    }`}
                  />
                )}
              </div>
              {avatarUrl && (
                <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-[1.5px] ring-white" />
              )}
            </button>
          </div>
        </header>

        {/* Crypto goes straight to its market screen; no constituent/index selector. */}
        {activeAsset !== 'Crypto' && (
        <>
        {/* Connected index selector — circle taps switch the panel below */}
        <div className="w-full pt-3 pb-1.5">
          <div className="relative w-full max-w-[390px] mx-auto px-2">
            <div className="relative z-10 flex items-start gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar px-1 pt-3 pb-2 touch-pan-x">
              {[...indices].sort((a, b) => ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(a.id) - ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(b.id)).map((idx) => {
                const isUp = idx.change >= 0;
                const isExpanded = expandedIndexId === idx.id;
                return (
                  <div key={idx.id} className="w-[82px] shrink-0 snap-center flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isStocksAsset) {
                          setExpandedIndexId((current) => {
                            const next = current === idx.id ? null : idx.id;
                            setIndexPanelCollapsed(false);
                            return next;
                          });
                          setIdxFilter('all');
                        } else {
                          onOpenInstrument(idx.id);
                        }
                      }}
                      className={`relative w-full max-w-[76px] aspect-square rounded-full p-[3px] cursor-pointer active:scale-95 transition-all duration-200 ${isExpanded
                        ? isUp
                          ? 'bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#047857] ring-2 ring-emerald-400/70 shadow-[0_5px_16px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-br from-[#FB7185] via-[#E11D48] to-[#9F1239] ring-2 ring-rose-400/70 shadow-[0_5px_16px_rgba(225,29,72,0.35)]'
                        : isUp
                        ? 'bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#15803D] shadow-[0_3px_10px_rgba(22,163,74,0.24)]'
                        : 'bg-gradient-to-br from-[#F43F5E] via-[#DC2626] to-[#B91C1C] shadow-[0_3px_10px_rgba(220,38,38,0.22)]'
                      }`}
                      aria-label={isStocksAsset ? `Show ${idx.shortName} constituents` : `Open ${idx.shortName} chart`}
                      aria-pressed={isExpanded}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-white shadow-inner">
                        <IndexBadge instrument={idx} />
                      </div>
                    </button>
                    <span className={`h-[3px] w-8 rounded-full transition-all duration-200 ${isExpanded ? (isUp ? 'bg-emerald-500' : 'bg-rose-500') : 'bg-transparent'}`} />

                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {actionContent}

      {/* Full-screen Index Constituents Panel (Stocks ONLY) */}
      {expandedIndex && (
        <div
          className={`absolute z-20 left-2.5 right-2.5 top-[178px] bottom-0 min-h-0 flex flex-col rounded-t-2xl rounded-b-none border border-b-0 shadow-2xl overflow-y-auto overflow-x-hidden animate-fade-in backdrop-blur-md ${
            isDark
              ? 'bg-[#0F1522] border-white/12 text-slate-100'
              : 'bg-white border-[#E8EAF0] text-[#101828]'
          }`}
        >
          <button type="button" onClick={() => setIndexPanelCollapsed((v) => !v)} aria-label={indexPanelCollapsed ? "Expand index overview" : "Collapse index overview"} title={indexPanelCollapsed ? "Expand panel" : "Collapse panel"} className={`sticky top-0 z-40 self-center -mb-2 w-9 h-4 rounded-b-lg flex items-center justify-center border border-t-0 ${isDark ? 'bg-[#0F1522] border-white/15 text-slate-300' : 'bg-white border-[#E8EAF0] text-slate-500'}`}><ChevronDown className={`w-3 h-3 transition-transform ${indexPanelCollapsed ? "rotate-180" : "rotate-0"}`} /></button>
          <div className={`sticky top-0 z-30 px-3 pt-2 pb-2 border-b shrink-0 ${isDark ? 'bg-[#0F1522] border-white/10' : 'bg-white border-[#E8EAF0]'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-x-2.5 gap-y-0.5 whitespace-nowrap overflow-hidden">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.08em] opacity-90 shrink-0"><span className="w-2 h-2 rounded-full bg-rose-600 shadow-[0_0_0_2px_rgba(220,38,38,0.12)]" />INDEX OVERVIEW</span>
                  <span className="inline-flex flex-col items-start leading-none shrink-0">
                    <span className="text-[10.5px] font-extrabold font-mono tabular-nums">{expandedIndex.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    <span className={`mt-0.5 text-[8px] font-mono tabular-nums font-bold ${expandedIndex.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{expandedIndex.change >= 0 ? '+' : ''}{expandedIndex.change.toFixed(2)}</span>
                  </span>
                  <span className={`text-[9px] font-mono tabular-nums font-bold shrink-0 ${expandedIndex.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>({expandedIndex.changePercent >= 0 ? '+' : ''}{expandedIndex.changePercent.toFixed(2)}%)</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => onOpenInstrument(expandedIndex.id)} className="h-8 px-3 rounded-lg bg-gradient-to-br from-[#0B8D61] to-[#047857] text-white text-[10px] font-extrabold shadow-[0_3px_9px_rgba(5,150,105,0.22)] active:scale-[0.97]">Trade</button>
                <button type="button" onClick={() => setOptionChainOpen(v => !v)} className={`text-[9px] font-bold whitespace-nowrap ${optionChainOpen ? 'text-emerald-600' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>{optionChainOpen ? 'Hide chain' : 'Option Chain'}</button>
                <button type="button" onClick={() => { setExpandedIndexId(null); setOptionChainOpen(false); }} className={`text-[9px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`} aria-label="Close index overview">Close</button>
              </div>
            </div>
          </div>
          {!indexPanelCollapsed && (
          <>
          <div className={`mx-3 mt-1 mb-1 rounded-lg px-2.5 py-2 ${isDark ? 'bg-white/[0.04]' : 'bg-[#F8FAFC]'}`}>
            {optionChainOpen ? (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">PUT</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-emerald-100 flex">
                  <div className="h-full bg-rose-500" style={{ width: `${optionChainPcr.putShare}%` }} />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">CALL</span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">P/C {optionChainPcr.ratio.toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">BEARISH</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-rose-100 flex">
                  <div className="h-full bg-rose-600 flex-1" />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">BULLISH</span>
              </div>
            )}
          </div>
          <div className="min-w-0 shrink-0 px-3 pt-1 pb-1">
            {!optionChainOpen && (
              <div className="w-full mb-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2.5 whitespace-nowrap">
                  {(['1m', '5m', '15m', '1H', '1D'] as const).map(tf => <button key={tf} type="button" onClick={() => setIndexChartTimeframe(tf)} className={`shrink-0 py-1 text-[10px] font-bold border-b-2 ${indexChartTimeframe === tf ? 'text-[#111827] border-[#111827] dark:text-white dark:border-white' : isDark ? 'text-slate-400 border-transparent' : 'text-[#667085] border-transparent'}`}>{tf}</button>)}
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <button type="button" onClick={() => setIndexChartMode('line')} aria-label="Line chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'line' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><ChartLine className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setIndexChartMode('candle')} aria-label="Candlestick chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'candle' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><CandlestickChart className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            )}
            {!optionChainOpen && (liveIndexCandles.length >= 2 ? <LiveChart candles={liveIndexCandles} mode={indexChartMode} isPositive={expandedIndex.change >= 0} currency={expandedIndex.currency} sessionHigh={expandedIndex.high} sessionLow={expandedIndex.low} isDark={isDark} height={190} hideSessionHighLow /> : <div className="h-[190px] flex items-center justify-center text-center px-2"><span className="text-[10px] font-semibold opacity-50">{indexChartLoading ? 'Loading…' : 'Live chart unavailable'}</span></div>)}
          </div>
          {optionChainOpen && <section className={`mx-3 mb-2 rounded-xl border overflow-hidden shrink-0 ${isDark ? 'border-white/10 bg-[#141C2B]' : 'border-[#E6E8EE] bg-white'}`}>
            <div className="px-3 py-2 flex items-center justify-between border-b border-black/5"><span className="text-[11px] font-extrabold">Option Chain · {expandedIndex.shortName}</span><span className="text-[9px] opacity-55">CALL / PUT</span></div>
            <div className="grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] text-[9px] font-bold opacity-65 px-1.5 py-2 text-center"><span>CALL OI</span><span className="text-emerald-600">CALL LTP</span><span>STRIKE</span><span className="text-rose-600">PUT LTP</span><span>PUT OI</span></div>
            {optionChainRows.map(row => <div key={row.strike} className={`grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] items-center text-[9.5px] font-mono px-1.5 py-2 text-center border-t ${isDark ? 'border-white/6' : 'border-black/5'}`}>
              <span className="opacity-65">{row.callOi}</span><div className="flex flex-col items-center gap-1"><b className="text-emerald-600">{expandedIndex.currency}{row.callLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><b>{row.strike}</b><div className="flex flex-col items-center gap-1"><b className="text-rose-600">{expandedIndex.currency}{row.putLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><span className="opacity-65">{row.putOi}</span>
            </div>)}
          </section>}
          <div className="flex flex-col min-w-0 shrink-0 overflow-visible">
            <div className="flex flex-col min-w-0 overflow-visible">
          {/* Live Market Breadth + Filter Chips (no search field) */}
          <div
            className={`px-3 pt-2 pb-1.5 space-y-1.5 border-b shrink-0 ${
              isDark ? 'border-white/8 bg-white/[0.02]' : 'border-black/6 bg-white/55'
            }`}
          >
            {/* Breadth Summary & Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold mb-1 gap-2">
                <span className="text-emerald-600 whitespace-nowrap">
                  {expandedBreadth.adv} Advancing
                </span>
                <span className="opacity-55 font-mono tabular-nums whitespace-nowrap">
                  {expandedBreadth.live} live quotes
                </span>
                <span className="text-rose-600 whitespace-nowrap">
                  {expandedBreadth.dec} Declining
                </span>
              </div>
              <div
                className={`h-1.5 rounded-full overflow-hidden flex ${isDark ? 'bg-white/10' : 'bg-black/8'}`}
                aria-label={`${expandedBreadth.adv} advancing, ${expandedBreadth.flat} unchanged, ${expandedBreadth.dec} declining from ${expandedBreadth.live} live quotes`}
              >
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.advPct}%` }}
                />
                <div
                  className="h-full bg-slate-400/65 transition-all duration-500"
                  style={{ width: `${expandedBreadth.flatPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.decPct}%` }}
                />
              </div>
            </div>

            {/* Filter Chips + Sort Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: `All (${rawExpandedConstituents.length})` },
                    { id: 'gainers', label: `Gainers (${expandedBreadth.adv})` },
                    { id: 'losers', label: `Losers (${expandedBreadth.dec})` },
                    { id: '5x', label: `5x (${expandedBreadth.fiveX})` },
                    { id: 'volume', label: 'Volume Shockers' },
                    { id: 'active', label: 'Most Active' },
                  ] as const
                ).map((chip) => {
                  const active = idxFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setIdxFilter(chip.id)}
                      className={`px-2.5 py-1.5 rounded-full border text-[10.5px] font-bold shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111827] border-[#111827] text-white'
                          : isDark
                          ? 'bg-white/6 border-white/10 text-slate-300 hover:bg-white/10'
                          : 'bg-white border-[#E6E8EE] text-[#475467] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sleek Sort Bar */}
          <div
            className={`flex items-center gap-1 px-3 py-1.5 overflow-x-auto no-scrollbar border-b shrink-0 text-[10px] ${
              isDark ? 'border-white/8 bg-white/[0.015]' : 'border-[#EEF0F4] bg-white'
            }`}
          >
            {(
              [
                { key: 'name', label: 'Name' },
                { key: 'price', label: 'Price' },
                { key: 'changePercent', label: '% Chg' },
                { key: 'volume', label: 'Volume' },
                { key: 'marketCap', label: 'Mkt Cap' },
              ] as { key: SortKey; label: string }[]
            ).map((s) => {
              const active = idxSortKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleIdxSortClick(s.key)}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-0.5 shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#16A34A] text-white'
                      : isDark
                      ? 'text-slate-300 hover:bg-white/8'
                      : 'text-[#4B5563] hover:bg-black/5'
                  }`}
                >
                  <span>{s.label}</span>
                  {active &&
                    (idxSortDir === 'desc' ? (
                      <ArrowDown className="w-2.5 h-2.5" />
                    ) : (
                      <ArrowUp className="w-2.5 h-2.5" />
                    ))}
                </button>
              );
            })}
          </div>

          {/* Constituents list — always populated from the selected index universe */}
          <div className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] border-b shrink-0 ${isDark ? 'border-white/8 text-slate-300' : 'border-[#EEF0F4] text-[#475467]'}`}>
            Stocks in {expandedIndex.shortName} · {expandedConstituents.length}
          </div>
          {/* Full-Height Scrollable Constituent List with Ultra-Thin 4px Scrollbar */}
          <div
            className={`flex-none overflow-visible divide-y pr-0.5 ${
              isDark
                ? 'thin-scrollbar-dark divide-white/6'
                : 'thin-scrollbar divide-black/[0.05]'
            }`}
          >
            {expandedConstituents.length === 0 ? (
              <div className="py-12 text-center text-[12.5px] opacity-60">
                No stocks match your current filter.
              </div>
            ) : (
              expandedConstituents.map((item) => {
                const up = item.change >= 0;
                const mcap = formatMarketCap(item);
                const sparkValues = (item.history ?? []).slice(-16).map((candle) => candle.close).filter((value) => Number.isFinite(value));
                const sparkMin = sparkValues.length ? Math.min(...sparkValues) : 0;
                const sparkMax = sparkValues.length ? Math.max(...sparkValues) : 0;
                const sparkPoints = sparkValues.map((value, index) => `${(index / Math.max(1, sparkValues.length - 1)) * 48},${18 - (sparkMax === sparkMin ? 0.5 : (value - sparkMin) / (sparkMax - sparkMin)) * 16}`).join(' ');
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenInstrument(item.id)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpenInstrument(item.id); }}
                    className={`w-full min-h-[54px] flex items-center gap-1.5 px-3 py-2.5 text-left cursor-pointer transition-colors border-b ${
                      isDark ? 'hover:bg-white/6' : 'hover:bg-white/80'
                    }`}
                  >
                    <div className="flex flex-[1_1_42%] items-center gap-1.5 min-w-0 pr-1">
                      <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={up} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[10px] leading-tight font-extrabold whitespace-nowrap">{item.symbol}</span>
                          {isFiveXEligible(item) && <span className="px-1 py-[0.5px] rounded bg-[#DCFCE7] text-[#15803D] text-[7px] font-extrabold shrink-0">5x</span>}
                        </div>
                        <div className="text-[8px] leading-tight opacity-65 whitespace-normal line-clamp-2" title={item.name}>{item.name}</div>
                      </div>
                    </div>
                    <svg viewBox="0 0 44 18" className="w-[11%] h-[18px] shrink-0" aria-label="Price trend">
                      {sparkPoints && <polyline points={sparkPoints} fill="none" stroke={up ? '#10B981' : '#F43F5E'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
                    </svg>
                    <div className="min-w-0 flex-[0_1_23%] text-right font-mono tabular-nums">
                      <div className="text-[9px] font-bold whitespace-nowrap">{item.currency}{item.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      {idxSortKey === 'marketCap' ? <div className="mt-0.5 text-[8px] font-semibold opacity-65 whitespace-nowrap">{mcap}</div> : <div className={`mt-0.5 text-[8px] font-extrabold whitespace-nowrap ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? '+' : ''}{item.changePercent.toFixed(2)}%</div>}
                    </div>
                    {idxSortKey !== 'marketCap' && <div className="flex-[0_1_13%] min-w-0 text-right text-[8px] font-semibold opacity-65 whitespace-nowrap">{item.volume || '—'}</div>}
                    <button type="button" onClick={(event) => { event.stopPropagation(); onToggleWatch(item.id); }} className="w-4 h-6 flex items-center justify-center shrink-0" aria-label="Toggle watchlist">
                      <Star className={`w-3 h-3 ${watchlistIds.includes(item.id) ? "fill-[#B0A024] text-[#B0A024]" : "text-[#9CA3AF]"}`} />
                    </button>
                    <ChevronRight className="w-3 h-3 opacity-40 shrink-0" />
                  </div>
                );
              })
            )}
          </div>
          </div>
          </div>
          </>
          )}
        </div>
      )}
      <>
          {/* Middle Zone: Events Pill (left) + Neutral White Watchlist Pill (right) + Rotating Rocket */}
          <div className={`relative z-10 flex-1 flex flex-col justify-end min-h-[192px] pt-1 pb-0 ${expandedIndex ? "hidden" : ""}`}>
        {/* Enhanced Glossy Events Edge Pill (left) with miniature live calendar date */}
        <button
          type="button"
          onClick={() => onOpenDrawer('events')}
          className={`absolute left-0 top-[10px] z-20 flex flex-col items-center justify-center rounded-r-[26px] pl-3 pr-3.5 py-1.5 min-h-[54px] w-[90px] border border-l-0 hover:translate-x-0.5 active:scale-95 transition-all cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 backdrop-blur-md border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.45)]'
              : 'bg-gradient-to-b from-white via-[#FEFEFB] to-[#F3F3EC] border-white shadow-[0_6px_16px_rgba(13,14,18,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(0,0,0,0.04)]'
          }`}
          aria-label="Open market events calendar"
        >
          {!isDark && (
            <span className="pointer-events-none absolute top-0 left-0 right-2 h-[42%] rounded-r-full bg-gradient-to-b from-white/80 to-transparent" />
          )}
          <div className="relative z-10 w-[30px] h-[24px] rounded-[6px] bg-white border border-black/10 shadow-[0_2px_4px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col items-center group-hover:scale-105 transition-transform">
            <div className="w-full h-[7px] bg-gradient-to-r from-[#E11D48] to-[#F43F5E] flex items-center justify-around px-1">
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
            </div>
            <span className="text-[10px] font-black leading-none text-[#0D0E12] mt-[2px] font-mono tabular-nums">
              23
            </span>
          </div>
          <span
            className={`relative z-10 text-[11px] font-bold tracking-tight mt-1 leading-none ${
              isDark ? 'text-slate-100' : 'text-[#111216]'
            }`}
          >
            Events
          </span>
        </button>

        {/* Modern Frosted-Glass Watchlist Edge Pill (right) */}
        <button
          type="button"
          onClick={() => onOpenDrawer('watchlist')}
          className={`absolute right-0 top-[14px] z-20 h-[48px] flex items-center gap-2 rounded-l-[18px] pl-2.5 pr-4 backdrop-blur-xl border border-r-0 hover:-translate-x-1 active:scale-96 transition-all duration-200 cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 border-white/12 shadow-[0_8px_22px_rgba(0,0,0,0.45)] hover:bg-[#1B2436]'
              : 'bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(232,229,218,0.88)_48%,rgba(255,255,255,0.96))] border-white shadow-[0_10px_26px_rgba(13,14,18,0.16),inset_0_1.5px_0_rgba(255,255,255,1),inset_0_-2px_4px_rgba(120,113,98,0.16)] hover:brightness-105'
          }`}
          aria-label="Open watchlist"
        >
          {!isDark && (
            <>
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/95 via-white/35 to-transparent" />
              <span className="pointer-events-none absolute -top-4 left-5 h-8 w-20 rotate-[-24deg] rounded-full bg-white/55 blur-lg" />
            </>
          )}
          <span
            className={`relative z-10 w-[28px] h-[28px] rounded-full flex items-center justify-center shadow-[0_3px_8px_rgba(13,14,18,0.22)] group-hover:scale-106 transition-transform shrink-0 ${
              isDark ? 'bg-[#F8FAFC] text-[#0B0E14]' : 'bg-[#0D0E12] text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isDark ? 'fill-[#0B0E14]' : 'fill-white'}`} />
            {watchlistCount > 0 && (
              <span className="w-[7px] h-[7px] rounded-full bg-[#22C55E] ring-[1.5px] ring-white absolute -top-0.5 -right-0.5" />
            )}
          </span>
          <div className="relative z-10 flex flex-col items-start leading-none">
            <span
              className={`text-[11px] font-extrabold tracking-[-0.015em] whitespace-nowrap ${
                isDark ? 'text-slate-100' : 'text-[#0D0E12]'
              }`}
            >
              Watchlist
            </span>
            <span
              className={`text-[8.5px] font-semibold font-mono tabular-nums mt-[2px] whitespace-nowrap ${
                isDark ? 'text-slate-400' : 'text-[#6B7280]'
              }`}
            >
              {watchlistCount} saved
            </span>
          </div>
        </button>

        {/* Rotating 3D Paper-Plane Rocket Hero with Live Gain & Tappable Sectors */}
        <div className="flex items-end justify-center flex-1 w-full px-1 pt-1 pb-0.5 min-h-0">
          <RocketPanel
            topSectors={topSectors}
            underperformingSectors={underperformingSectors}
            showArrows={fanOpen}
            onSelectSectorStock={onOpenInstrument}
            onOpenSector={onOpenSector}
            onOpenPositions={() => onOpenDrawer('positions')}
            totalGain={totalGain}
            totalGainPercent={totalGainPercent}
            positionsCount={positionsCount}
            positionRows={rocketPositions}
            currency={currencyGlyph as '₹' | '$'}
            onSquareOffAll={onSquareOffAll}
            boostFire={boostFire}
            compact={fanOpen}
            onboardingMode={onboardingMode}
            onSetOnboardingMode={onSetOnboardingMode}
            onCompleteOnboarding={onCompleteOnboarding}
            onGuestLogin={onGuestLogin}
            userProfile={userProfile}
            isDark={isDark}
          />
        </div>
      </div>

      {/* Bottom Zone: Recently viewed + Dead-Center Glossy Grid Button + Search Bar */}
      <div className="relative z-10 shrink-0 pb-2.5 pt-0">
        {!fanOpen ? (
          <div className="flex flex-col animate-fade-in">
            {/* Volume Shockers strip — positioned cleanly above Recently viewed */}
            {volumeShockers.length > 0 && (
              <div className="mb-2.5">
                <div className="flex items-center justify-between px-4 pb-1">
                  <div className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span
                      className={`text-[11.5px] font-bold ${
                        isDark ? 'text-slate-100' : 'text-[#111216]'
                      }`}
                    >
                      Volume shockers
                    </span>
                  </div>
                  <button type="button" onClick={() => onOpenDrawer('allstocks')} className={`text-[11px] font-medium cursor-pointer ${isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#0F766E]'}`}>Show All</button>
                </div>
                <div className="px-3.5 py-0.5 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-2 w-max">
                    {volumeShockers.map((stk) => {
                      const up = stk.change >= 0;
                      return (
                        <button
                          key={`vol-${stk.id}`}
                          type="button"
                          onClick={() => onOpenInstrument(stk.id)}
                          className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-2xl border shrink-0 cursor-pointer active:scale-95 transition-all ${
                            isDark
                              ? 'bg-[#141C2B]/90 border-white/10 hover:bg-[#1A2438]'
                              : 'bg-white/85 border-black/8 hover:bg-white shadow-[0_2px_8px_rgba(13,14,18,0.06)]'
                          }`}
                        >
                          <StockCircleBadge
                            badgeKey={stk.badgeKey}
                            symbol={stk.symbol}
                            size="sm"
                            isPositive={up}
                          />
                          <div className="text-left leading-tight">
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-[11px] font-extrabold ${
                                  isDark ? 'text-white' : 'text-[#0D0E12]'
                                }`}
                              >
                                {stk.symbol}
                              </span>
                              <span
                                className={`text-[9.5px] font-mono font-bold ${
                                  up ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {up ? '+' : ''}
                                {stk.changePercent.toFixed(1)}%
                              </span>
                            </div>
                            <div
                              className={`text-[9.5px] font-mono tabular-nums font-semibold ${
                                isDark ? 'text-amber-300/90' : 'text-[#9A3412]'
                              }`}
                            >
                              Vol {stk.volume || '—'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Recently viewed header */}
            <div className="flex items-center justify-between px-4 pb-1">
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11.5px] font-semibold underline underline-offset-2 cursor-pointer ${
                  isDark ? 'text-slate-100' : 'text-[#111216]'
                }`}
              >
                Recently viewed
              </button>
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11px] font-medium cursor-pointer ${
                  isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#8E2E42]'
                }`}
              >
                Show all
              </button>
            </div>

            {/* Clean transparent Recently viewed stock circles */}
            <div className="px-3.5 py-1.5 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-3 w-max sm:mx-auto">
                {recentlyViewed.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => onOpenInstrument(stk.id)}
                    className="group relative rounded-full active:scale-90 transition-transform cursor-pointer shrink-0"
                    aria-label={`Open ${stk.shortName} chart and trade`}
                  >
                    <StockCircleBadge
                      badgeKey={stk.badgeKey}
                      symbol={stk.symbol}
                      weight={stk.weight}
                      isPositive={stk.change >= 0}
                      storyRing={true}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Positions Pill | Centered 4-Dot Nav | Orders Pill */}
            <div className="grid grid-cols-3 items-center px-3.5 pt-3 pb-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenDrawer('positions')}
                className={`justify-self-start relative h-[40px] min-w-[112px] px-4 rounded-2xl flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? positionsCount === 0
                      ? 'bg-[#151C2A] border border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                      : totalGain >= 0
                      ? 'bg-[#0F241A] border-[2px] border-[#22C55E] text-[#86EFAC] shadow-[0_4px_14px_rgba(22,163,74,0.3)]'
                      : 'bg-[#2A1216] border-[2px] border-[#F43F5E] text-[#FDA4AF] shadow-[0_4px_14px_rgba(244,63,94,0.3)]'
                    : positionsCount === 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                    : totalGain >= 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#16A34A] text-[#14532D] shadow-[0_4px_12px_rgba(22,163,74,0.22),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(22,163,74,0.08)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#DC2626] text-[#7F1D1D] shadow-[0_4px_12px_rgba(220,38,38,0.24),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(220,38,38,0.08)]'
                }`}
              >
                {positionsCount > 0 && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] overflow-hidden">
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave-slow absolute bottom-0 left-0 w-[200%] h-full opacity-45"
                    >
                      <path
                        d="M0,12 C25,4 75,20 100,12 C125,4 175,20 200,12 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#4ADE80' : '#FB7185'}
                      />
                    </svg>
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave absolute bottom-0 left-0 w-[200%] h-full opacity-65"
                    >
                      <path
                        d="M0,14 C25,21 75,7 100,14 C125,21 175,7 200,14 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#16A34A' : '#DC2626'}
                      />
                    </svg>
                  </div>
                )}
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <Briefcase
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    positionsCount === 0
                      ? isDark
                        ? 'text-slate-300'
                        : 'text-[#3F3F46]'
                      : totalGain >= 0
                      ? isDark
                        ? 'text-[#4ADE80]'
                        : 'text-[#15803D]'
                      : isDark
                      ? 'text-[#FB7185]'
                      : 'text-[#DC2626]'
                  }`}
                />
                <span className="relative z-10">Positions</span>
                {positionsCount > 0 && (
                  <span
                    className={`relative z-10 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0 ${
                      totalGain >= 0 ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                    }`}
                  >
                    {positionsCount}
                  </span>
                )}
              </button>

              {/* Smooth Glossy Sculpted 4-Dot Clover Navigation Button (Long-press to customize color) */}
              <div className="justify-self-center relative">
                {gridColorOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setGridColorOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      className={`absolute bottom-[56px] left-1/2 -translate-x-1/2 z-50 w-[238px] p-3 rounded-2xl border shadow-2xl animate-fade-in ${
                        isDark
                          ? 'bg-[#141C2B] border-white/15 text-slate-100'
                          : 'bg-white border-black/10 text-[#0D0E12]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                          <Palette className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>Button Color</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGridColorOpen(false)}
                          className="p-0.5 rounded-md opacity-60 hover:opacity-100 cursor-pointer"
                          aria-label="Close color picker"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        {GRID_COLOR_SWATCHES.map((swatch) => {
                          const selected = gridBtnColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => applyGridBtnColor(swatch.hex)}
                              title={swatch.label}
                              aria-label={`Set button color to ${swatch.label}`}
                              className={`w-6 h-6 rounded-full cursor-pointer transition-transform active:scale-90 ${
                                selected ? 'ring-2 ring-offset-2 ring-[#0F766E] scale-110' : 'ring-1 ring-black/15'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/8 dark:border-white/10">
                        <label className="flex items-center gap-1.5 text-[10.5px] font-bold cursor-pointer">
                          <input
                            type="color"
                            value={gridBtnColor || (isDark ? '#1A2233' : '#BEB999')}
                            onChange={(e) => applyGridBtnColor(e.target.value)}
                            className="w-6 h-6 rounded-md border-0 p-0 bg-transparent cursor-pointer"
                          />
                          <span>Custom</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            applyGridBtnColor(null);
                            setGridColorOpen(false);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold bg-black/5 hover:bg-black/10 dark:bg-white/10 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onPointerDown={handleGridPointerDown}
                  onPointerMove={handleGridPointerMove}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (longPressFiredRef.current) {
                      longPressFiredRef.current = false;
                      return;
                    }
                    setGridColorOpen(false);
                    onToggleFan(true);
                  }}
                  style={
                    gridBtnColor
                      ? {
                          background: `linear-gradient(145deg, color-mix(in srgb, ${gridBtnColor} 68%, white 32%) 0%, color-mix(in srgb, ${gridBtnColor} 72%, transparent) 100%)`,
                          borderColor: 'rgba(255,255,255,0.72)',
                          boxShadow: '0 8px 20px rgba(13,14,18,0.16), inset 0 1px 0 rgba(255,255,255,0.78)',
                        }
                      : undefined
                  }
                  className={`relative w-[58px] h-[52px] rounded-[18px] active:scale-92 border backdrop-blur-2xl flex items-center justify-center transition-all duration-200 cursor-pointer overflow-hidden group select-none shadow-[0_10px_24px_rgba(13,14,18,0.19),inset_0_1.5px_0_rgba(255,255,255,0.98),inset_0_-2px_4px_rgba(110,100,82,0.16)] ${
                    gridBtnColor
                      ? 'border-white/65'
                      : isDark
                      ? 'bg-slate-100/10 border-white/25'
                      : 'bg-[linear-gradient(145deg,#FFFFFF_0%,#F0EEE7_38%,#DCD8CB_58%,#FFFFFF_100%)] hover:brightness-105 border-white'
                  }`}
                  aria-label="Open trading tools fan menu (long press to change color)"
                  title="Tap for tools · Long-press to change color"
                >
                  <span className="pointer-events-none absolute inset-[1px] rounded-[15px] bg-gradient-to-br from-white/65 via-white/10 to-transparent opacity-90" />
                  <span className="pointer-events-none absolute -top-3 -left-2 h-7 w-14 rotate-[-28deg] rounded-full bg-white/55 blur-md" />
                  {!isDark && <span className="pointer-events-none absolute inset-x-2 bottom-2 h-px bg-gradient-to-r from-transparent via-[#A9A18F]/35 to-transparent" />}
                  <svg
                    viewBox="0 0 28 28"
                    className="relative z-10 w-[22px] h-[22px] group-hover:scale-105 transition-transform"
                    fill={
                      gridBtnColor
                        ? getContrastColor(gridBtnColor)
                        : isDark
                        ? '#F8FAFC'
                        : '#111216'
                    }
                  >
                    <rect x="4.5" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="4.5" y="15.7" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="15.7" width="7.8" height="7.8" rx="3.2" />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDrawer('orders')}
                className={`justify-self-end relative h-[40px] min-w-[104px] px-4 rounded-2xl border flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? 'bg-[#151C2A] border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                }`}
              >
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <ClipboardList className={`relative z-10 w-3.5 h-3.5 shrink-0 ${isDark ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'}`} />
                <span className="relative z-10">Orders</span>
                {openOrdersCount > 0 && (
                  <span className="relative z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-[#2563EB] text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0">
                    {openOrdersCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Enhanced Interactive 5-Petal Radial Fan with Single Non-Overlapping Label on Hover */
          <div className="relative h-[160px] w-full flex flex-col items-center justify-end pb-0.5 select-none">
            <div
              className="relative w-[348px] h-[156px]"
              onMouseLeave={() => setSelectedFanId(null)}
            >
              {fanItems.map(({ id, label, shortLabel, angle, delayMs, tint, accentRing, Icon }) => {
                const isSelected = selectedFanId === id;
                const hasSelection = selectedFanId !== null;
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseEnter={() => setSelectedFanId(id)}
                    onFocus={() => setSelectedFanId(id)}
                    onBlur={() => setSelectedFanId((curr) => (curr === id ? null : curr))}
                    onClick={() => onOpenDrawer(id)}
                    style={
                      {
                        '--petal-deg': `${angle}deg`,
                        transform: `rotate(${angle}deg) ${
                          isSelected ? 'scale(1.12)' : hasSelection ? 'scale(0.84)' : 'scale(1)'
                        }`,
                        animationDelay: `${delayMs}ms`,
                        left: '50%',
                        bottom: '22px',
                        marginLeft: isSelected ? '-38px' : hasSelection ? '-23px' : '-26px',
                        transformOrigin: '50% 100%',
                      } as React.CSSProperties
                    }
                    className={`fan-petal-item group absolute flex flex-col items-center justify-start cursor-pointer focus:outline-none transition-all duration-300 ease-[cubic-bezier(0.22,1.3,0.36,1)] ${
                      isSelected
                        ? 'z-30 w-[76px] h-[156px] pt-2 opacity-100'
                        : hasSelection
                        ? 'z-10 w-[46px] h-[106px] pt-1 opacity-55 hover:opacity-85'
                        : 'z-10 w-[52px] h-[126px] pt-1.5 opacity-100 hover:h-[136px]'
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    <span
                      className={`absolute inset-0 bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? 'opacity-100 shadow-[0_12px_28px_rgba(13,14,18,0.22)]'
                          : 'opacity-95 shadow-[0_3px_10px_rgba(13,14,18,0.08)] group-hover:brightness-95'
                      }`}
                      style={{
                        clipPath: 'polygon(50% 100%, 4% 22%, 18% 4%, 50% 0%, 82% 4%, 96% 22%)',
                        borderRadius: isSelected ? '38px 38px 8px 8px' : '26px 26px 6px 6px',
                      }}
                    />
                    <span
                      className={`absolute top-0 left-0 rounded-full bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? `w-[76px] h-[76px] opacity-100 ring-[3px] ${accentRing} shadow-[0_8px_20px_rgba(13,14,18,0.18)]`
                          : hasSelection
                          ? 'w-[46px] h-[46px] opacity-90 shadow-xs'
                          : 'w-[52px] h-[52px] opacity-95 shadow-xs'
                      }`}
                    />
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-10 rounded-full shadow-sm ring-1 ring-black/6 bg-white flex items-center justify-center transition-all duration-300 ${
                        isSelected
                          ? 'w-[60px] h-[60px] scale-105 shadow-lg'
                          : hasSelection
                          ? 'w-[34px] h-[34px]'
                          : 'w-[38px] h-[38px] group-hover:scale-108 group-active:scale-95'
                      }`}
                    >
                      <Icon />
                    </span>
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-20 mt-1 rounded-full whitespace-nowrap leading-none transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#111216] text-white text-[9.5px] font-extrabold px-2 py-[3px] shadow-md'
                          : hasSelection
                          ? 'opacity-0 pointer-events-none'
                          : 'bg-white/92 text-[#111216] text-[7.5px] font-bold px-1.5 py-[2px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}

              {/* Center Glossy White Circle X Close Button */}
              <button
                type="button"
                onClick={() => onToggleFan(false)}
                className={`absolute left-1/2 -translate-x-1/2 bottom-[2px] z-40 w-[46px] h-[46px] rounded-full border flex items-center justify-center hover:brightness-98 active:scale-90 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#1A2233] border-white/15 text-slate-100 shadow-[0_8px_20px_rgba(0,0,0,0.5)]'
                    : 'bg-gradient-to-b from-white to-[#F1F1EB] border-white text-[#0D0E12] shadow-[0_6px_14px_rgba(0,0,0,0.14),inset_0_1.5px_1px_rgba(255,255,255,0.9)]'
                }`}
                aria-label="Close tools menu"
              >
                <X className="w-5.5 h-5.5 stroke-[2.2]" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Bar: Hamburger Menu (≡) + Search Capsule + Glowing Cobalt Ring Orb */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 pt-1 pb-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDrawer('menu')}
            className={`w-[36px] h-[38px] rounded-xl flex items-center justify-center shrink-0 active:scale-90 transition-all cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
            }`}
            aria-label="Open menu"
          >
            <svg viewBox="0 0 28 20" className="w-[24px] h-[17px]" fill="none">
              <line x1="2" y1="3" x2="26" y2="3" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="10" x2="26" y2="10" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="17" x2="26" y2="17" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('search')}
            className={`flex-1 h-[38px] rounded-full border px-3.5 flex items-center justify-center transition-colors cursor-pointer min-w-0 ${
              isDark
                ? 'bg-[#151C2A] border-white/15 hover:bg-[#1C2538]'
                : 'bg-[#F9F9F4] border-[#9E9F93] shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] hover:bg-white'
            }`}
            aria-label={`Search ${activeAsset}`}
          >
            <span className={`text-[14px] font-normal tracking-[-0.01em] truncate ${isDark ? 'text-slate-200' : 'text-[#0D0E12]'}`}>
              {activeAsset === 'Crypto'
                ? 'Search crypto coins & tokens'
                : activeAsset === 'US Stocks'
                ? 'Search US stocks & tech'
                : activeAsset === 'MF/ETF'
                ? "Search MF's, ETF's & Bonds"
                : 'Search For stocks,ipo &'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('quicktrade')}
            className="ace-blue-orb w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 relative active:scale-90 transition-transform cursor-pointer"
            aria-label="Instant quick trade pad"
          >
            <span className="animate-orb-ring w-[22px] h-[22px] rounded-full border-[2px] border-[#3B82F6] shadow-[0_0_8px_#2563EB,inset_0_0_6px_#60A5FA] block" />
          </button>
        </div>

        <div className="h-[env(safe-area-inset-bottom,2px)]" />
      </div>
      </>
    </div>
  );
};
 : String.fromCharCode(0x20B9);
  const cryptoCircleIds = ['cry-btc', 'cry-eth', 'cry-sol', 'cry-xrp', 'cry-usdt'];
  const cryptoCircleInstruments = cryptoCircleIds.map((id) => assetInstruments?.find((item) => item.id === id)).filter((item): item is Instrument => Boolean(item));

  const getContrastColor = (hex: string): string => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#111216';
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.56 ? '#111216' : '#FFFFFF';
  };

  const applyGridBtnColor = (hex: string | null) => {
    setGridBtnColor(hex);
    try {
      if (hex) localStorage.setItem(GRID_BTN_STORAGE_KEY, hex);
      else localStorage.removeItem(GRID_BTN_STORAGE_KEY);
    } catch {
      // Ignore storage quota issues
    }
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setGridColorOpen(true);
    }, 450);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  useEffect(() => {
    return () => clearLongPress();
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    setExpandedIndexId(null);
    setIndexPanelCollapsed(false);
    setIdxFilter('all');
  }, [activeAsset]);

  useEffect(() => {
    if (!expandedIndexId) {
      setIdxFilter('all');
    }
  }, [expandedIndexId]);

  useEffect(() => {
    if (!fanOpen) setSelectedFanId(null);
  }, [fanOpen, activeAsset]);

  const expandedIndex = useMemo(
    () =>
      isStocksAsset && expandedIndexId
        ? indices.find((i) => i.id === expandedIndexId) ?? null
        : null,
    [isStocksAsset, expandedIndexId, indices],
  );

  const rawExpandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const universe = assetInstruments.filter((item) => item.assetClass === activeAsset);
    if (universe.length === 0) return [];
    return getIndexConstituents(expandedIndex, universe);
  }, [expandedIndex, assetInstruments, activeAsset]);

  useEffect(() => {
    if (!expandedIndex) {
      setLiveIndexCandles([]);
      setIndexChartLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const load = async () => {
      setIndexChartLoading(true);
      try {
        const candles = await fetchLiveChart(getYahooSymbol(expandedIndex), indexChartTimeframe, controller.signal);
        if (!cancelled && !controller.signal.aborted) setLiveIndexCandles(candles.length >= 2 ? candles : []);
      } finally {
        if (!cancelled && !controller.signal.aborted) setIndexChartLoading(false);
      }
    };
    void load();
    const refresh = window.setInterval(() => { void load(); }, 30000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [expandedIndex?.id, indexChartTimeframe]);

  const expandedBreadth = useMemo(() => {
    let adv = 0;
    let dec = 0;
    let flat = 0;
    let live = 0;
    let fiveX = 0;

    for (const item of rawExpandedConstituents) {
      if (isFiveXEligible(item)) fiveX += 1;
      // Only count verified, current quotes in market breadth.
      if (!item.isLive) continue;
      live += 1;
      if (item.changePercent > 0) adv += 1;
      else if (item.changePercent < 0) dec += 1;
      else flat += 1;
    }

    const total = live || 1;
    return {
      adv,
      dec,
      flat,
      live,
      fiveX,
      advPct: (adv / total) * 100,
      flatPct: (flat / total) * 100,
      decPct: (dec / total) * 100,
    };
  }, [rawExpandedConstituents]);

  const optionChainRows = useMemo(
    () => expandedIndex ? buildOptionChain(expandedIndex.price) : [],
    [expandedIndex?.id, expandedIndex?.price],
  );
  const optionChainPcr = useMemo(() => {
    const callOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.callOi) || 0), 0);
    const putOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.putOi) || 0), 0);
    return { ratio: callOi > 0 ? putOi / callOi : 0, putShare: putOi + callOi > 0 ? (putOi / (putOi + callOi)) * 100 : 50 };
  }, [optionChainRows]);

  const expandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const filtered = rawExpandedConstituents.filter((item) => {
      if (idxFilter === 'gainers' && (!item.isLive || item.changePercent <= 0)) return false;
      if (idxFilter === 'losers' && (!item.isLive || item.changePercent >= 0)) return false;
      if (idxFilter === '5x' && !isFiveXEligible(item)) return false;
      if (idxFilter === 'volume' && parseVolumeValue(item.volume) < 1) return false;
      if (idxFilter === 'active' && !item.isLive) return false;
      return true;
    });
    return sortInstruments(filtered, idxSortKey, idxSortDir);
  }, [expandedIndex, rawExpandedConstituents, idxFilter, idxSortKey, idxSortDir]);

  const volumeShockers = useMemo(() => {
    const pool = assetInstruments.filter((item) => item.assetClass !== 'Index');
    const source = pool.length > 0 ? pool : recentlyViewed;
    return [...source]
      .sort((a, b) => parseVolumeValue(b.volume) - parseVolumeValue(a.volume))
      .slice(0, 8);
  }, [assetInstruments, recentlyViewed]);

  const handleIdxSortClick = (key: SortKey) => {
    if (idxSortKey === key) setIdxSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setIdxSortKey(key);
      setIdxSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const fanItems = FAN_ITEMS_BY_ASSET[activeAsset] ?? FAN_ITEMS_BY_ASSET.Stocks;

  return (
    <div
      className={`relative w-full h-full min-h-0 flex flex-col ${expandedIndex ? "justify-start overflow-y-auto" : "justify-between overflow-hidden"} animate-screen-enter transition-colors duration-300 ${
        isDark ? 'bg-[#0B0E14] text-slate-100' : expandedIndex ? 'bg-white text-[#0D0E12]' : 'bg-[#EDEFD9] text-[#0D0E12]'
      }`}
    >
      {/* Subtle Smooth Background Artwork */}
      <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${expandedIndex ? 'hidden' : ''}`} aria-hidden="true">
        {isDark ? (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.07] invert blur-[0.6px]"
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,189,248,0.12)_0%,rgba(16,185,129,0.06)_30%,rgba(11,14,20,0.92)_68%,#07090D_100%)]" />
          </>
        ) : (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.12] mix-blend-multiply blur-[0.4px]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(237,239,217,0.99)_0%,rgba(237,239,217,0.82)_24%,rgba(237,239,217,0.42)_54%,rgba(237,239,217,0.66)_84%,rgba(237,239,217,0.96)_100%)]" />
          </>
        )}
      </div>

      {/* Top Zone: Non-overlapping 3-Column Header + Live Indices Story Rings */}
      <div className="relative z-10 shrink-0">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-3.5 pt-[max(env(safe-area-inset-top,8px),8px)] pb-0.5 min-h-[54px]">
          {/* Left: Ace Wordmark + Crypto Dark Mode ON/OFF pill */}
          <div className="flex items-center gap-1.5 min-w-0 justify-self-start">
            <button
              type="button"
              onClick={onGoToAssets}
              className="flex items-center min-h-[40px] cursor-pointer active:opacity-75 transition-opacity shrink-0"
              aria-label="Switch asset class"
            >
              <AceWordmark size="sm" dark={isDark} />
            </button>

            {activeAsset === 'Crypto' && onToggleCryptoDark && (
              <button
                type="button"
                onClick={onToggleCryptoDark}
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Switch Crypto to light theme' : 'Switch Crypto to dark theme'}
                className={`h-[26px] pl-1 pr-1.5 rounded-full flex items-center gap-1 border text-[9px] font-extrabold tracking-tight shrink-0 cursor-pointer transition-all active:scale-95 ${
                  isDark
                    ? 'bg-[#161E2E] border-white/15 text-[#FACC15] shadow-[0_2px_8px_rgba(0,0,0,0.4)]'
                    : 'bg-white/90 border-black/12 text-[#1E293B] shadow-xs'
                }`}
              >
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                    isDark ? 'bg-[#FACC15]/15 text-[#FACC15]' : 'bg-[#0F172A] text-white'
                  }`}
                >
                  {isDark ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
                </span>
                <span className="leading-none">{isDark ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          {/* Center: AceCrest (strictly isolated center column — never overlaps logo or buttons) */}
          <button
            type="button"
            onClick={onGoToAssets}
            className="justify-self-center flex items-center justify-center min-h-[42px] min-w-[40px] px-1 cursor-pointer active:scale-95 transition-transform shrink-0"
            aria-label="Ace it home emblem"
          >
            <AceCrest
              className="w-[34px] h-[44px]"
              dark={isDark}
            />
          </button>

          {/* Right: Cool Sculpted Funds Badge + PAN/Mail Person Profile Avatar */}
          <div className="flex items-center gap-2 shrink-0 justify-self-end">
            <button
              type="button"
              onClick={() => onOpenDrawer('funds')}
              className={`relative w-[34px] h-[34px] rounded-[11px] flex items-center justify-center cursor-pointer active:scale-90 transition-all border ${
                isDark
                  ? 'bg-gradient-to-br from-[#0F766E] via-[#059669] to-[#064E3B] border-[#34D399]/40 shadow-[0_4px_14px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.3)]'
                  : 'bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#0F766E] border-white/50 shadow-[0_4px_12px_rgba(13,14,18,0.2),inset_0_1px_0_rgba(255,255,255,0.25)]'
              }`}
              aria-label="Funds and wallet"
              title="Funds & Margin"
            >
              <svg viewBox="0 0 28 28" className="w-[21px] h-[21px]" fill="none">
                <rect x="3" y="7" width="22" height="16" rx="4.5" stroke="#ECFDF5" strokeWidth="1.8" />
                <path d="M5 7.5 L18.5 3.5 C19.8 3.1 21 4.1 21 5.4 V7" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="17.5" y="12.2" width="7.5" height="5.6" rx="2.4" fill="#34D399" />
                <circle cx="20.4" cy="15" r="1.1" fill="#064E3B" />
                <text
                  x="11"
                  y="19"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily="var(--font-mono)"
                >
                  {currencyGlyph}
                </text>
              </svg>
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4ADE80] ring-[1.5px] ring-white/90" />
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer('profile')}
              className={`relative w-[34px] h-[34px] rounded-full p-[2px] flex items-center justify-center cursor-pointer active:scale-90 transition-all ${
                avatarUrl
                  ? 'bg-gradient-to-br from-[#16A34A] via-[#38BDF8] to-[#0F766E] shadow-[0_3px_10px_rgba(22,163,74,0.28)]'
                  : isDark
                  ? 'bg-white/15 ring-1 ring-white/25'
                  : 'bg-white shadow-[0_2px_6px_rgba(0,0,0,0.1)] ring-1 ring-black/8'
              }`}
              aria-label="Account profile"
              title={userProfile?.email || userProfile?.fullName || 'Account profile'}
            >
              <div
                className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
                  isDark ? 'bg-[#161D2B]' : 'bg-white'
                }`}
              >
                {avatarUrl && !avatarFailed ? (
                  <img
                    src={avatarUrl}
                    alt={userProfile?.fullName || 'Profile'}
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : userProfile && userProfile.authMethod !== 'guest' ? (
                  <span className="text-[10.5px] font-extrabold text-[#0F766E]">
                    {initials}
                  </span>
                ) : (
                  <User
                    className={`w-[17px] h-[17px] translate-y-[1.5px] ${
                      isDark ? 'text-slate-200 fill-slate-200' : 'text-[#0D0E12] fill-[#0D0E12]'
                    }`}
                  />
                )}
              </div>
              {avatarUrl && (
                <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-[1.5px] ring-white" />
              )}
            </button>
          </div>
        </header>

        {/* Crypto goes straight to its market screen; no constituent/index selector. */}
        {activeAsset !== 'Real Estate' && (
        <>
        {/* Asset circles — index constituents for stocks, key coins for crypto */}
        <div className="w-full pt-3 pb-1.5">
          <div className="relative w-full max-w-[390px] mx-auto px-2">
            <div className="relative z-10 flex items-start gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar px-1 pt-3 pb-2 touch-pan-x">
              {(activeAsset === 'Crypto' ? cryptoCircleInstruments : [...indices].sort((a, b) => ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(a.id) - ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(b.id))).map((idx) => {
                const isUp = idx.change >= 0;
                const isExpanded = expandedIndexId === idx.id;
                return (
                  <div key={idx.id} className="w-[82px] shrink-0 snap-center flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isStocksAsset && activeAsset !== 'Crypto') {
                          setExpandedIndexId((current) => {
                            const next = current === idx.id ? null : idx.id;
                            setIndexPanelCollapsed(false);
                            return next;
                          });
                          setIdxFilter('all');
                        } else {
                          onOpenInstrument(idx.id);
                        }
                      }}
                      className={`relative w-full max-w-[76px] aspect-square rounded-full p-[3px] cursor-pointer active:scale-95 transition-all duration-200 ${isExpanded
                        ? isUp
                          ? 'bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#047857] ring-2 ring-emerald-400/70 shadow-[0_5px_16px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-br from-[#FB7185] via-[#E11D48] to-[#9F1239] ring-2 ring-rose-400/70 shadow-[0_5px_16px_rgba(225,29,72,0.35)]'
                        : isUp
                        ? 'bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#15803D] shadow-[0_3px_10px_rgba(22,163,74,0.24)]'
                        : 'bg-gradient-to-br from-[#F43F5E] via-[#DC2626] to-[#B91C1C] shadow-[0_3px_10px_rgba(220,38,38,0.22)]'
                      }`}
                      aria-label={activeAsset === 'Crypto' ? `Open ${idx.name}` : isStocksAsset ? `Show ${idx.shortName} constituents` : `Open ${idx.shortName} chart`}
                      aria-pressed={isExpanded}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-white shadow-inner">
                        <IndexBadge instrument={idx} />
                      </div>
                    </button>
                    <span className={`h-[3px] w-8 rounded-full transition-all duration-200 ${isExpanded ? (isUp ? 'bg-emerald-500' : 'bg-rose-500') : 'bg-transparent'}`} />

                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {actionContent}

      {/* Full-screen Index Constituents Panel (Stocks ONLY) */}
      {expandedIndex && (
        <div
          className={`absolute z-20 left-2.5 right-2.5 top-[178px] bottom-0 min-h-0 flex flex-col rounded-t-2xl rounded-b-none border border-b-0 shadow-2xl overflow-y-auto overflow-x-hidden animate-fade-in backdrop-blur-md ${
            isDark
              ? 'bg-[#0F1522] border-white/12 text-slate-100'
              : 'bg-white border-[#E8EAF0] text-[#101828]'
          }`}
        >
          <button type="button" onClick={() => setIndexPanelCollapsed((v) => !v)} aria-label={indexPanelCollapsed ? "Expand index overview" : "Collapse index overview"} title={indexPanelCollapsed ? "Expand panel" : "Collapse panel"} className={`sticky top-0 z-40 self-center -mb-2 w-9 h-4 rounded-b-lg flex items-center justify-center border border-t-0 ${isDark ? 'bg-[#0F1522] border-white/15 text-slate-300' : 'bg-white border-[#E8EAF0] text-slate-500'}`}><ChevronDown className={`w-3 h-3 transition-transform ${indexPanelCollapsed ? "rotate-180" : "rotate-0"}`} /></button>
          <div className={`sticky top-0 z-30 px-3 pt-2 pb-2 border-b shrink-0 ${isDark ? 'bg-[#0F1522] border-white/10' : 'bg-white border-[#E8EAF0]'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-x-2.5 gap-y-0.5 whitespace-nowrap overflow-hidden">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.08em] opacity-90 shrink-0"><span className="w-2 h-2 rounded-full bg-rose-600 shadow-[0_0_0_2px_rgba(220,38,38,0.12)]" />INDEX OVERVIEW</span>
                  <span className="inline-flex flex-col items-start leading-none shrink-0">
                    <span className="text-[10.5px] font-extrabold font-mono tabular-nums">{expandedIndex.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    <span className={`mt-0.5 text-[8px] font-mono tabular-nums font-bold ${expandedIndex.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{expandedIndex.change >= 0 ? '+' : ''}{expandedIndex.change.toFixed(2)}</span>
                  </span>
                  <span className={`text-[9px] font-mono tabular-nums font-bold shrink-0 ${expandedIndex.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>({expandedIndex.changePercent >= 0 ? '+' : ''}{expandedIndex.changePercent.toFixed(2)}%)</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => onOpenInstrument(expandedIndex.id)} className="h-8 px-3 rounded-lg bg-gradient-to-br from-[#0B8D61] to-[#047857] text-white text-[10px] font-extrabold shadow-[0_3px_9px_rgba(5,150,105,0.22)] active:scale-[0.97]">Trade</button>
                <button type="button" onClick={() => setOptionChainOpen(v => !v)} className={`text-[9px] font-bold whitespace-nowrap ${optionChainOpen ? 'text-emerald-600' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>{optionChainOpen ? 'Hide chain' : 'Option Chain'}</button>
                <button type="button" onClick={() => { setExpandedIndexId(null); setOptionChainOpen(false); }} className={`text-[9px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`} aria-label="Close index overview">Close</button>
              </div>
            </div>
          </div>
          {!indexPanelCollapsed && (
          <>
          <div className={`mx-3 mt-1 mb-1 rounded-lg px-2.5 py-2 ${isDark ? 'bg-white/[0.04]' : 'bg-[#F8FAFC]'}`}>
            {optionChainOpen ? (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">PUT</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-emerald-100 flex">
                  <div className="h-full bg-rose-500" style={{ width: `${optionChainPcr.putShare}%` }} />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">CALL</span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">P/C {optionChainPcr.ratio.toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">BEARISH</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-rose-100 flex">
                  <div className="h-full bg-rose-600 flex-1" />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">BULLISH</span>
              </div>
            )}
          </div>
          <div className="min-w-0 shrink-0 px-3 pt-1 pb-1">
            {!optionChainOpen && (
              <div className="w-full mb-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2.5 whitespace-nowrap">
                  {(['1m', '5m', '15m', '1H', '1D'] as const).map(tf => <button key={tf} type="button" onClick={() => setIndexChartTimeframe(tf)} className={`shrink-0 py-1 text-[10px] font-bold border-b-2 ${indexChartTimeframe === tf ? 'text-[#111827] border-[#111827] dark:text-white dark:border-white' : isDark ? 'text-slate-400 border-transparent' : 'text-[#667085] border-transparent'}`}>{tf}</button>)}
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <button type="button" onClick={() => setIndexChartMode('line')} aria-label="Line chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'line' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><ChartLine className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setIndexChartMode('candle')} aria-label="Candlestick chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'candle' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><CandlestickChart className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            )}
            {!optionChainOpen && (liveIndexCandles.length >= 2 ? <LiveChart candles={liveIndexCandles} mode={indexChartMode} isPositive={expandedIndex.change >= 0} currency={expandedIndex.currency} sessionHigh={expandedIndex.high} sessionLow={expandedIndex.low} isDark={isDark} height={190} hideSessionHighLow /> : <div className="h-[190px] flex items-center justify-center text-center px-2"><span className="text-[10px] font-semibold opacity-50">{indexChartLoading ? 'Loading…' : 'Live chart unavailable'}</span></div>)}
          </div>
          {optionChainOpen && <section className={`mx-3 mb-2 rounded-xl border overflow-hidden shrink-0 ${isDark ? 'border-white/10 bg-[#141C2B]' : 'border-[#E6E8EE] bg-white'}`}>
            <div className="px-3 py-2 flex items-center justify-between border-b border-black/5"><span className="text-[11px] font-extrabold">Option Chain · {expandedIndex.shortName}</span><span className="text-[9px] opacity-55">CALL / PUT</span></div>
            <div className="grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] text-[9px] font-bold opacity-65 px-1.5 py-2 text-center"><span>CALL OI</span><span className="text-emerald-600">CALL LTP</span><span>STRIKE</span><span className="text-rose-600">PUT LTP</span><span>PUT OI</span></div>
            {optionChainRows.map(row => <div key={row.strike} className={`grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] items-center text-[9.5px] font-mono px-1.5 py-2 text-center border-t ${isDark ? 'border-white/6' : 'border-black/5'}`}>
              <span className="opacity-65">{row.callOi}</span><div className="flex flex-col items-center gap-1"><b className="text-emerald-600">{expandedIndex.currency}{row.callLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><b>{row.strike}</b><div className="flex flex-col items-center gap-1"><b className="text-rose-600">{expandedIndex.currency}{row.putLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><span className="opacity-65">{row.putOi}</span>
            </div>)}
          </section>}
          <div className="flex flex-col min-w-0 shrink-0 overflow-visible">
            <div className="flex flex-col min-w-0 overflow-visible">
          {/* Live Market Breadth + Filter Chips (no search field) */}
          <div
            className={`px-3 pt-2 pb-1.5 space-y-1.5 border-b shrink-0 ${
              isDark ? 'border-white/8 bg-white/[0.02]' : 'border-black/6 bg-white/55'
            }`}
          >
            {/* Breadth Summary & Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold mb-1 gap-2">
                <span className="text-emerald-600 whitespace-nowrap">
                  {expandedBreadth.adv} Advancing
                </span>
                <span className="opacity-55 font-mono tabular-nums whitespace-nowrap">
                  {expandedBreadth.live} live quotes
                </span>
                <span className="text-rose-600 whitespace-nowrap">
                  {expandedBreadth.dec} Declining
                </span>
              </div>
              <div
                className={`h-1.5 rounded-full overflow-hidden flex ${isDark ? 'bg-white/10' : 'bg-black/8'}`}
                aria-label={`${expandedBreadth.adv} advancing, ${expandedBreadth.flat} unchanged, ${expandedBreadth.dec} declining from ${expandedBreadth.live} live quotes`}
              >
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.advPct}%` }}
                />
                <div
                  className="h-full bg-slate-400/65 transition-all duration-500"
                  style={{ width: `${expandedBreadth.flatPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.decPct}%` }}
                />
              </div>
            </div>

            {/* Filter Chips + Sort Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: `All (${rawExpandedConstituents.length})` },
                    { id: 'gainers', label: `Gainers (${expandedBreadth.adv})` },
                    { id: 'losers', label: `Losers (${expandedBreadth.dec})` },
                    { id: '5x', label: `5x (${expandedBreadth.fiveX})` },
                    { id: 'volume', label: 'Volume Shockers' },
                    { id: 'active', label: 'Most Active' },
                  ] as const
                ).map((chip) => {
                  const active = idxFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setIdxFilter(chip.id)}
                      className={`px-2.5 py-1.5 rounded-full border text-[10.5px] font-bold shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111827] border-[#111827] text-white'
                          : isDark
                          ? 'bg-white/6 border-white/10 text-slate-300 hover:bg-white/10'
                          : 'bg-white border-[#E6E8EE] text-[#475467] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sleek Sort Bar */}
          <div
            className={`flex items-center gap-1 px-3 py-1.5 overflow-x-auto no-scrollbar border-b shrink-0 text-[10px] ${
              isDark ? 'border-white/8 bg-white/[0.015]' : 'border-[#EEF0F4] bg-white'
            }`}
          >
            {(
              [
                { key: 'name', label: 'Name' },
                { key: 'price', label: 'Price' },
                { key: 'changePercent', label: '% Chg' },
                { key: 'volume', label: 'Volume' },
                { key: 'marketCap', label: 'Mkt Cap' },
              ] as { key: SortKey; label: string }[]
            ).map((s) => {
              const active = idxSortKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleIdxSortClick(s.key)}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-0.5 shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#16A34A] text-white'
                      : isDark
                      ? 'text-slate-300 hover:bg-white/8'
                      : 'text-[#4B5563] hover:bg-black/5'
                  }`}
                >
                  <span>{s.label}</span>
                  {active &&
                    (idxSortDir === 'desc' ? (
                      <ArrowDown className="w-2.5 h-2.5" />
                    ) : (
                      <ArrowUp className="w-2.5 h-2.5" />
                    ))}
                </button>
              );
            })}
          </div>

          {/* Constituents list — always populated from the selected index universe */}
          <div className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] border-b shrink-0 ${isDark ? 'border-white/8 text-slate-300' : 'border-[#EEF0F4] text-[#475467]'}`}>
            Stocks in {expandedIndex.shortName} · {expandedConstituents.length}
          </div>
          {/* Full-Height Scrollable Constituent List with Ultra-Thin 4px Scrollbar */}
          <div
            className={`flex-none overflow-visible divide-y pr-0.5 ${
              isDark
                ? 'thin-scrollbar-dark divide-white/6'
                : 'thin-scrollbar divide-black/[0.05]'
            }`}
          >
            {expandedConstituents.length === 0 ? (
              <div className="py-12 text-center text-[12.5px] opacity-60">
                No stocks match your current filter.
              </div>
            ) : (
              expandedConstituents.map((item) => {
                const up = item.change >= 0;
                const mcap = formatMarketCap(item);
                const sparkValues = (item.history ?? []).slice(-16).map((candle) => candle.close).filter((value) => Number.isFinite(value));
                const sparkMin = sparkValues.length ? Math.min(...sparkValues) : 0;
                const sparkMax = sparkValues.length ? Math.max(...sparkValues) : 0;
                const sparkPoints = sparkValues.map((value, index) => `${(index / Math.max(1, sparkValues.length - 1)) * 48},${18 - (sparkMax === sparkMin ? 0.5 : (value - sparkMin) / (sparkMax - sparkMin)) * 16}`).join(' ');
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenInstrument(item.id)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpenInstrument(item.id); }}
                    className={`w-full min-h-[54px] flex items-center gap-1.5 px-3 py-2.5 text-left cursor-pointer transition-colors border-b ${
                      isDark ? 'hover:bg-white/6' : 'hover:bg-white/80'
                    }`}
                  >
                    <div className="flex flex-[1_1_42%] items-center gap-1.5 min-w-0 pr-1">
                      <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={up} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[10px] leading-tight font-extrabold whitespace-nowrap">{item.symbol}</span>
                          {isFiveXEligible(item) && <span className="px-1 py-[0.5px] rounded bg-[#DCFCE7] text-[#15803D] text-[7px] font-extrabold shrink-0">5x</span>}
                        </div>
                        <div className="text-[8px] leading-tight opacity-65 whitespace-normal line-clamp-2" title={item.name}>{item.name}</div>
                      </div>
                    </div>
                    <svg viewBox="0 0 44 18" className="w-[11%] h-[18px] shrink-0" aria-label="Price trend">
                      {sparkPoints && <polyline points={sparkPoints} fill="none" stroke={up ? '#10B981' : '#F43F5E'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
                    </svg>
                    <div className="min-w-0 flex-[0_1_23%] text-right font-mono tabular-nums">
                      <div className="text-[9px] font-bold whitespace-nowrap">{item.currency}{item.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      {idxSortKey === 'marketCap' ? (
                        <div className="mt-0.5 text-[8px] font-semibold opacity-65 whitespace-nowrap">{mcap}</div>
                      ) : (
                        <div className={`mt-0.5 text-[8px] font-extrabold whitespace-nowrap ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? '+' : ''}{item.changePercent.toFixed(2)}%</div>
                      )}
                    </div>
                    {idxSortKey !== 'marketCap' && <div className="flex-[0_1_13%] min-w-0 text-right text-[8px] font-semibold opacity-65 whitespace-nowrap">{item.volume || '—'}</div>}
                    <button type="button" onClick={(event) => { event.stopPropagation(); onToggleWatch(item.id); }} className="w-4 h-6 flex items-center justify-center shrink-0" aria-label="Toggle watchlist">
                      <Star className={`w-3 h-3 ${watchlistIds.includes(item.id) ? "fill-[#B0A024] text-[#B0A024]" : "text-[#9CA3AF]"}`} />
                    </button>
                    <ChevronRight className="w-3 h-3 opacity-40 shrink-0" />
                  </div>
                );
              })
            )}
          </div>
          </div>
          </div>
          </>
          )}
        </div>
      )}
      <>
          {/* Middle Zone: Events Pill (left) + Neutral White Watchlist Pill (right) + Rotating Rocket */}
          <div className={`relative z-10 flex-1 flex flex-col justify-end min-h-[192px] pt-1 pb-0 ${expandedIndex ? "hidden" : ""}`}>
        {/* Enhanced Glossy Events Edge Pill (left) with miniature live calendar date */}
        <button
          type="button"
          onClick={() => onOpenDrawer('events')}
          className={`absolute left-0 top-[10px] z-20 flex flex-col items-center justify-center rounded-r-[26px] pl-3 pr-3.5 py-1.5 min-h-[54px] w-[90px] border border-l-0 hover:translate-x-0.5 active:scale-95 transition-all cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 backdrop-blur-md border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.45)]'
              : 'bg-gradient-to-b from-white via-[#FEFEFB] to-[#F3F3EC] border-white shadow-[0_6px_16px_rgba(13,14,18,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(0,0,0,0.04)]'
          }`}
          aria-label="Open market events calendar"
        >
          {!isDark && (
            <span className="pointer-events-none absolute top-0 left-0 right-2 h-[42%] rounded-r-full bg-gradient-to-b from-white/80 to-transparent" />
          )}
          <div className="relative z-10 w-[30px] h-[24px] rounded-[6px] bg-white border border-black/10 shadow-[0_2px_4px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col items-center group-hover:scale-105 transition-transform">
            <div className="w-full h-[7px] bg-gradient-to-r from-[#E11D48] to-[#F43F5E] flex items-center justify-around px-1">
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
            </div>
            <span className="text-[10px] font-black leading-none text-[#0D0E12] mt-[2px] font-mono tabular-nums">
              23
            </span>
          </div>
          <span
            className={`relative z-10 text-[11px] font-bold tracking-tight mt-1 leading-none ${
              isDark ? 'text-slate-100' : 'text-[#111216]'
            }`}
          >
            Events
          </span>
        </button>

        {/* Modern Frosted-Glass Watchlist Edge Pill (right) */}
        <button
          type="button"
          onClick={() => onOpenDrawer('watchlist')}
          className={`absolute right-0 top-[14px] z-20 h-[48px] flex items-center gap-2 rounded-l-[18px] pl-2.5 pr-4 backdrop-blur-xl border border-r-0 hover:-translate-x-1 active:scale-96 transition-all duration-200 cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 border-white/12 shadow-[0_8px_22px_rgba(0,0,0,0.45)] hover:bg-[#1B2436]'
              : 'bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(232,229,218,0.88)_48%,rgba(255,255,255,0.96))] border-white shadow-[0_10px_26px_rgba(13,14,18,0.16),inset_0_1.5px_0_rgba(255,255,255,1),inset_0_-2px_4px_rgba(120,113,98,0.16)] hover:brightness-105'
          }`}
          aria-label="Open watchlist"
        >
          {!isDark && (
            <>
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/95 via-white/35 to-transparent" />
              <span className="pointer-events-none absolute -top-4 left-5 h-8 w-20 rotate-[-24deg] rounded-full bg-white/55 blur-lg" />
            </>
          )}
          <span
            className={`relative z-10 w-[28px] h-[28px] rounded-full flex items-center justify-center shadow-[0_3px_8px_rgba(13,14,18,0.22)] group-hover:scale-106 transition-transform shrink-0 ${
              isDark ? 'bg-[#F8FAFC] text-[#0B0E14]' : 'bg-[#0D0E12] text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isDark ? 'fill-[#0B0E14]' : 'fill-white'}`} />
            {watchlistCount > 0 && (
              <span className="w-[7px] h-[7px] rounded-full bg-[#22C55E] ring-[1.5px] ring-white absolute -top-0.5 -right-0.5" />
            )}
          </span>
          <div className="relative z-10 flex flex-col items-start leading-none">
            <span
              className={`text-[11px] font-extrabold tracking-[-0.015em] whitespace-nowrap ${
                isDark ? 'text-slate-100' : 'text-[#0D0E12]'
              }`}
            >
              Watchlist
            </span>
            <span
              className={`text-[8.5px] font-semibold font-mono tabular-nums mt-[2px] whitespace-nowrap ${
                isDark ? 'text-slate-400' : 'text-[#6B7280]'
              }`}
            >
              {watchlistCount} saved
            </span>
          </div>
        </button>

        {/* Rotating 3D Paper-Plane Rocket Hero with Live Gain & Tappable Sectors */}
        <div className="flex items-end justify-center flex-1 w-full px-1 pt-1 pb-0.5 min-h-0">
          <RocketPanel
            topSectors={topSectors}
            underperformingSectors={underperformingSectors}
            showArrows={fanOpen}
            onSelectSectorStock={onOpenInstrument}
            onOpenSector={onOpenSector}
            onOpenPositions={() => onOpenDrawer('positions')}
            totalGain={totalGain}
            totalGainPercent={totalGainPercent}
            positionsCount={positionsCount}
            positionRows={rocketPositions}
            currency={currencyGlyph as '₹' | '$'}
            onSquareOffAll={onSquareOffAll}
            boostFire={boostFire}
            compact={fanOpen}
            onboardingMode={onboardingMode}
            onSetOnboardingMode={onSetOnboardingMode}
            onCompleteOnboarding={onCompleteOnboarding}
            onGuestLogin={onGuestLogin}
            userProfile={userProfile}
            isDark={isDark}
          />
        </div>
      </div>

      {/* Bottom Zone: Recently viewed + Dead-Center Glossy Grid Button + Search Bar */}
      <div className="relative z-10 shrink-0 pb-2.5 pt-0">
        {!fanOpen ? (
          <div className="flex flex-col animate-fade-in">
            {/* Volume Shockers strip — positioned cleanly above Recently viewed */}
            {volumeShockers.length > 0 && (
              <div className="mb-2.5">
                <div className="flex items-center justify-between px-4 pb-1">
                  <div className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span
                      className={`text-[11.5px] font-bold ${
                        isDark ? 'text-slate-100' : 'text-[#111216]'
                      }`}
                    >
                      Volume shockers
                    </span>
                  </div>
                  <button type="button" onClick={() => onOpenDrawer('allstocks')} className={`text-[11px] font-medium cursor-pointer ${isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#0F766E]'}`}>Show All</button>
                </div>
                <div className="px-3.5 py-0.5 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-2 w-max">
                    {volumeShockers.map((stk) => {
                      const up = stk.change >= 0;
                      return (
                        <button
                          key={`vol-${stk.id}`}
                          type="button"
                          onClick={() => onOpenInstrument(stk.id)}
                          className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-2xl border shrink-0 cursor-pointer active:scale-95 transition-all ${
                            isDark
                              ? 'bg-[#141C2B]/90 border-white/10 hover:bg-[#1A2438]'
                              : 'bg-white/85 border-black/8 hover:bg-white shadow-[0_2px_8px_rgba(13,14,18,0.06)]'
                          }`}
                        >
                          <StockCircleBadge
                            badgeKey={stk.badgeKey}
                            symbol={stk.symbol}
                            size="sm"
                            isPositive={up}
                          />
                          <div className="text-left leading-tight">
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-[11px] font-extrabold ${
                                  isDark ? 'text-white' : 'text-[#0D0E12]'
                                }`}
                              >
                                {stk.symbol}
                              </span>
                              <span
                                className={`text-[9.5px] font-mono font-bold ${
                                  up ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {up ? '+' : ''}
                                {stk.changePercent.toFixed(1)}%
                              </span>
                            </div>
                            <div
                              className={`text-[9.5px] font-mono tabular-nums font-semibold ${
                                isDark ? 'text-amber-300/90' : 'text-[#9A3412]'
                              }`}
                            >
                              Vol {stk.volume || '—'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Recently viewed header */}
            <div className="flex items-center justify-between px-4 pb-1">
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11.5px] font-semibold underline underline-offset-2 cursor-pointer ${
                  isDark ? 'text-slate-100' : 'text-[#111216]'
                }`}
              >
                Recently viewed
              </button>
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11px] font-medium cursor-pointer ${
                  isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#8E2E42]'
                }`}
              >
                Show all
              </button>
            </div>

            {/* Clean transparent Recently viewed stock circles */}
            <div className="px-3.5 py-1.5 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-3 w-max sm:mx-auto">
                {recentlyViewed.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => onOpenInstrument(stk.id)}
                    className="group relative rounded-full active:scale-90 transition-transform cursor-pointer shrink-0"
                    aria-label={`Open ${stk.shortName} chart and trade`}
                  >
                    <StockCircleBadge
                      badgeKey={stk.badgeKey}
                      symbol={stk.symbol}
                      weight={stk.weight}
                      isPositive={stk.change >= 0}
                      storyRing={true}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Positions Pill | Centered 4-Dot Nav | Orders Pill */}
            <div className="grid grid-cols-3 items-center px-3.5 pt-3 pb-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenDrawer('positions')}
                className={`justify-self-start relative h-[40px] min-w-[112px] px-4 rounded-2xl flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? positionsCount === 0
                      ? 'bg-[#151C2A] border border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                      : totalGain >= 0
                      ? 'bg-[#0F241A] border-[2px] border-[#22C55E] text-[#86EFAC] shadow-[0_4px_14px_rgba(22,163,74,0.3)]'
                      : 'bg-[#2A1216] border-[2px] border-[#F43F5E] text-[#FDA4AF] shadow-[0_4px_14px_rgba(244,63,94,0.3)]'
                    : positionsCount === 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                    : totalGain >= 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#16A34A] text-[#14532D] shadow-[0_4px_12px_rgba(22,163,74,0.22),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(22,163,74,0.08)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#DC2626] text-[#7F1D1D] shadow-[0_4px_12px_rgba(220,38,38,0.24),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(220,38,38,0.08)]'
                }`}
              >
                {positionsCount > 0 && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] overflow-hidden">
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave-slow absolute bottom-0 left-0 w-[200%] h-full opacity-45"
                    >
                      <path
                        d="M0,12 C25,4 75,20 100,12 C125,4 175,20 200,12 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#4ADE80' : '#FB7185'}
                      />
                    </svg>
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave absolute bottom-0 left-0 w-[200%] h-full opacity-65"
                    >
                      <path
                        d="M0,14 C25,21 75,7 100,14 C125,21 175,7 200,14 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#16A34A' : '#DC2626'}
                      />
                    </svg>
                  </div>
                )}
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <Briefcase
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    positionsCount === 0
                      ? isDark
                        ? 'text-slate-300'
                        : 'text-[#3F3F46]'
                      : totalGain >= 0
                      ? isDark
                        ? 'text-[#4ADE80]'
                        : 'text-[#15803D]'
                      : isDark
                      ? 'text-[#FB7185]'
                      : 'text-[#DC2626]'
                  }`}
                />
                <span className="relative z-10">Positions</span>
                {positionsCount > 0 && (
                  <span
                    className={`relative z-10 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0 ${
                      totalGain >= 0 ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                    }`}
                  >
                    {positionsCount}
                  </span>
                )}
              </button>

              {/* Smooth Glossy Sculpted 4-Dot Clover Navigation Button (Long-press to customize color) */}
              <div className="justify-self-center relative">
                {gridColorOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setGridColorOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      className={`absolute bottom-[56px] left-1/2 -translate-x-1/2 z-50 w-[238px] p-3 rounded-2xl border shadow-2xl animate-fade-in ${
                        isDark
                          ? 'bg-[#141C2B] border-white/15 text-slate-100'
                          : 'bg-white border-black/10 text-[#0D0E12]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                          <Palette className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>Button Color</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGridColorOpen(false)}
                          className="p-0.5 rounded-md opacity-60 hover:opacity-100 cursor-pointer"
                          aria-label="Close color picker"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        {GRID_COLOR_SWATCHES.map((swatch) => {
                          const selected = gridBtnColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => applyGridBtnColor(swatch.hex)}
                              title={swatch.label}
                              aria-label={`Set button color to ${swatch.label}`}
                              className={`w-6 h-6 rounded-full cursor-pointer transition-transform active:scale-90 ${
                                selected ? 'ring-2 ring-offset-2 ring-[#0F766E] scale-110' : 'ring-1 ring-black/15'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/8 dark:border-white/10">
                        <label className="flex items-center gap-1.5 text-[10.5px] font-bold cursor-pointer">
                          <input
                            type="color"
                            value={gridBtnColor || (isDark ? '#1A2233' : '#BEB999')}
                            onChange={(e) => applyGridBtnColor(e.target.value)}
                            className="w-6 h-6 rounded-md border-0 p-0 bg-transparent cursor-pointer"
                          />
                          <span>Custom</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            applyGridBtnColor(null);
                            setGridColorOpen(false);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold bg-black/5 hover:bg-black/10 dark:bg-white/10 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onPointerDown={handleGridPointerDown}
                  onPointerMove={handleGridPointerMove}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (longPressFiredRef.current) {
                      longPressFiredRef.current = false;
                      return;
                    }
                    setGridColorOpen(false);
                    onToggleFan(true);
                  }}
                  style={
                    gridBtnColor
                      ? {
                          background: `linear-gradient(145deg, color-mix(in srgb, ${gridBtnColor} 68%, white 32%) 0%, color-mix(in srgb, ${gridBtnColor} 72%, transparent) 100%)`,
                          borderColor: 'rgba(255,255,255,0.72)',
                          boxShadow: '0 8px 20px rgba(13,14,18,0.16), inset 0 1px 0 rgba(255,255,255,0.78)',
                        }
                      : undefined
                  }
                  className={`relative w-[58px] h-[52px] rounded-[18px] active:scale-92 border backdrop-blur-2xl flex items-center justify-center transition-all duration-200 cursor-pointer overflow-hidden group select-none shadow-[0_10px_24px_rgba(13,14,18,0.19),inset_0_1.5px_0_rgba(255,255,255,0.98),inset_0_-2px_4px_rgba(110,100,82,0.16)] ${
                    gridBtnColor
                      ? 'border-white/65'
                      : isDark
                      ? 'bg-slate-100/10 border-white/25'
                      : 'bg-[linear-gradient(145deg,#FFFFFF_0%,#F0EEE7_38%,#DCD8CB_58%,#FFFFFF_100%)] hover:brightness-105 border-white'
                  }`}
                  aria-label="Open trading tools fan menu (long press to change color)"
                  title="Tap for tools · Long-press to change color"
                >
                  <span className="pointer-events-none absolute inset-[1px] rounded-[15px] bg-gradient-to-br from-white/65 via-white/10 to-transparent opacity-90" />
                  <span className="pointer-events-none absolute -top-3 -left-2 h-7 w-14 rotate-[-28deg] rounded-full bg-white/55 blur-md" />
                  {!isDark && <span className="pointer-events-none absolute inset-x-2 bottom-2 h-px bg-gradient-to-r from-transparent via-[#A9A18F]/35 to-transparent" />}
                  <svg
                    viewBox="0 0 28 28"
                    className="relative z-10 w-[22px] h-[22px] group-hover:scale-105 transition-transform"
                    fill={
                      gridBtnColor
                        ? getContrastColor(gridBtnColor)
                        : isDark
                        ? '#F8FAFC'
                        : '#111216'
                    }
                  >
                    <rect x="4.5" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="4.5" y="15.7" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="15.7" width="7.8" height="7.8" rx="3.2" />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDrawer('orders')}
                className={`justify-self-end relative h-[40px] min-w-[104px] px-4 rounded-2xl border flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? 'bg-[#151C2A] border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                }`}
              >
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <ClipboardList className={`relative z-10 w-3.5 h-3.5 shrink-0 ${isDark ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'}`} />
                <span className="relative z-10">Orders</span>
                {openOrdersCount > 0 && (
                  <span className="relative z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-[#2563EB] text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0">
                    {openOrdersCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Enhanced Interactive 5-Petal Radial Fan with Single Non-Overlapping Label on Hover */
          <div className="relative h-[160px] w-full flex flex-col items-center justify-end pb-0.5 select-none">
            <div
              className="relative w-[348px] h-[156px]"
              onMouseLeave={() => setSelectedFanId(null)}
            >
              {fanItems.map(({ id, label, shortLabel, angle, delayMs, tint, accentRing, Icon }) => {
                const isSelected = selectedFanId === id;
                const hasSelection = selectedFanId !== null;
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseEnter={() => setSelectedFanId(id)}
                    onFocus={() => setSelectedFanId(id)}
                    onBlur={() => setSelectedFanId((curr) => (curr === id ? null : curr))}
                    onClick={() => onOpenDrawer(id)}
                    style={
                      {
                        '--petal-deg': `${angle}deg`,
                        transform: `rotate(${angle}deg) ${
                          isSelected ? 'scale(1.12)' : hasSelection ? 'scale(0.84)' : 'scale(1)'
                        }`,
                        animationDelay: `${delayMs}ms`,
                        left: '50%',
                        bottom: '22px',
                        marginLeft: isSelected ? '-38px' : hasSelection ? '-23px' : '-26px',
                        transformOrigin: '50% 100%',
                      } as React.CSSProperties
                    }
                    className={`fan-petal-item group absolute flex flex-col items-center justify-start cursor-pointer focus:outline-none transition-all duration-300 ease-[cubic-bezier(0.22,1.3,0.36,1)] ${
                      isSelected
                        ? 'z-30 w-[76px] h-[156px] pt-2 opacity-100'
                        : hasSelection
                        ? 'z-10 w-[46px] h-[106px] pt-1 opacity-55 hover:opacity-85'
                        : 'z-10 w-[52px] h-[126px] pt-1.5 opacity-100 hover:h-[136px]'
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    <span
                      className={`absolute inset-0 bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? 'opacity-100 shadow-[0_12px_28px_rgba(13,14,18,0.22)]'
                          : 'opacity-95 shadow-[0_3px_10px_rgba(13,14,18,0.08)] group-hover:brightness-95'
                      }`}
                      style={{
                        clipPath: 'polygon(50% 100%, 4% 22%, 18% 4%, 50% 0%, 82% 4%, 96% 22%)',
                        borderRadius: isSelected ? '38px 38px 8px 8px' : '26px 26px 6px 6px',
                      }}
                    />
                    <span
                      className={`absolute top-0 left-0 rounded-full bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? `w-[76px] h-[76px] opacity-100 ring-[3px] ${accentRing} shadow-[0_8px_20px_rgba(13,14,18,0.18)]`
                          : hasSelection
                          ? 'w-[46px] h-[46px] opacity-90 shadow-xs'
                          : 'w-[52px] h-[52px] opacity-95 shadow-xs'
                      }`}
                    />
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-10 rounded-full shadow-sm ring-1 ring-black/6 bg-white flex items-center justify-center transition-all duration-300 ${
                        isSelected
                          ? 'w-[60px] h-[60px] scale-105 shadow-lg'
                          : hasSelection
                          ? 'w-[34px] h-[34px]'
                          : 'w-[38px] h-[38px] group-hover:scale-108 group-active:scale-95'
                      }`}
                    >
                      <Icon />
                    </span>
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-20 mt-1 rounded-full whitespace-nowrap leading-none transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#111216] text-white text-[9.5px] font-extrabold px-2 py-[3px] shadow-md'
                          : hasSelection
                          ? 'opacity-0 pointer-events-none'
                          : 'bg-white/92 text-[#111216] text-[7.5px] font-bold px-1.5 py-[2px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}

              {/* Center Glossy White Circle X Close Button */}
              <button
                type="button"
                onClick={() => onToggleFan(false)}
                className={`absolute left-1/2 -translate-x-1/2 bottom-[2px] z-40 w-[46px] h-[46px] rounded-full border flex items-center justify-center hover:brightness-98 active:scale-90 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#1A2233] border-white/15 text-slate-100 shadow-[0_8px_20px_rgba(0,0,0,0.5)]'
                    : 'bg-gradient-to-b from-white to-[#F1F1EB] border-white text-[#0D0E12] shadow-[0_6px_14px_rgba(0,0,0,0.14),inset_0_1.5px_1px_rgba(255,255,255,0.9)]'
                }`}
                aria-label="Close tools menu"
              >
                <X className="w-5.5 h-5.5 stroke-[2.2]" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Bar: Hamburger Menu (≡) + Search Capsule + Glowing Cobalt Ring Orb */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 pt-1 pb-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDrawer('menu')}
            className={`w-[36px] h-[38px] rounded-xl flex items-center justify-center shrink-0 active:scale-90 transition-all cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
            }`}
            aria-label="Open menu"
          >
            <svg viewBox="0 0 28 20" className="w-[24px] h-[17px]" fill="none">
              <line x1="2" y1="3" x2="26" y2="3" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="10" x2="26" y2="10" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="17" x2="26" y2="17" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('search')}
            className={`flex-1 h-[38px] rounded-full border px-3.5 flex items-center justify-center transition-colors cursor-pointer min-w-0 ${
              isDark
                ? 'bg-[#151C2A] border-white/15 hover:bg-[#1C2538]'
                : 'bg-[#F9F9F4] border-[#9E9F93] shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] hover:bg-white'
            }`}
            aria-label={`Search ${activeAsset}`}
          >
            <span className={`text-[14px] font-normal tracking-[-0.01em] truncate ${isDark ? 'text-slate-200' : 'text-[#0D0E12]'}`}>
              {activeAsset === 'Crypto'
                ? 'Search crypto coins & tokens'
                : activeAsset === 'US Stocks'
                ? 'Search US stocks & tech'
                : activeAsset === 'MF/ETF'
                ? "Search MF's, ETF's & Bonds"
                : 'Search For stocks,ipo &'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('quicktrade')}
            className="ace-blue-orb w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 relative active:scale-90 transition-transform cursor-pointer"
            aria-label="Instant quick trade pad"
          >
            <span className="animate-orb-ring w-[22px] h-[22px] rounded-full border-[2px] border-[#3B82F6] shadow-[0_0_8px_#2563EB,inset_0_0_6px_#60A5FA] block" />
          </button>
        </div>

        <div className="h-[env(safe-area-inset-bottom,2px)]" />
      </div>
      </>
    </div>
  );
};
 : '₹';
  const cryptoCircleIds = ['cry-btc', 'cry-eth', 'cry-sol', 'cry-xrp', 'cry-usdt'];
  const cryptoCircleInstruments = cryptoCircleIds.map((id) => assetInstruments?.find((item) => item.id === id)).filter((item): item is Instrument => Boolean(item));

  const getContrastColor = (hex: string): string => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#111216';
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.56 ? '#111216' : '#FFFFFF';
  };

  const applyGridBtnColor = (hex: string | null) => {
    setGridBtnColor(hex);
    try {
      if (hex) localStorage.setItem(GRID_BTN_STORAGE_KEY, hex);
      else localStorage.removeItem(GRID_BTN_STORAGE_KEY);
    } catch {
      // Ignore storage quota issues
    }
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setGridColorOpen(true);
    }, 450);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  useEffect(() => {
    return () => clearLongPress();
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    setExpandedIndexId(null);
    setIndexPanelCollapsed(false);
    setIdxFilter('all');
  }, [activeAsset]);

  useEffect(() => {
    if (!expandedIndexId) {
      setIdxFilter('all');
    }
  }, [expandedIndexId]);

  useEffect(() => {
    if (!fanOpen) setSelectedFanId(null);
  }, [fanOpen, activeAsset]);

  const expandedIndex = useMemo(
    () =>
      isStocksAsset && expandedIndexId
        ? indices.find((i) => i.id === expandedIndexId) ?? null
        : null,
    [isStocksAsset, expandedIndexId, indices],
  );

  const rawExpandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const universe = assetInstruments.filter((item) => item.assetClass === activeAsset);
    if (universe.length === 0) return [];
    return getIndexConstituents(expandedIndex, universe);
  }, [expandedIndex, assetInstruments, activeAsset]);

  useEffect(() => {
    if (!expandedIndex) {
      setLiveIndexCandles([]);
      setIndexChartLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const load = async () => {
      setIndexChartLoading(true);
      try {
        const candles = await fetchLiveChart(getYahooSymbol(expandedIndex), indexChartTimeframe, controller.signal);
        if (!cancelled && !controller.signal.aborted) setLiveIndexCandles(candles.length >= 2 ? candles : []);
      } finally {
        if (!cancelled && !controller.signal.aborted) setIndexChartLoading(false);
      }
    };
    void load();
    const refresh = window.setInterval(() => { void load(); }, 30000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [expandedIndex?.id, indexChartTimeframe]);

  const expandedBreadth = useMemo(() => {
    let adv = 0;
    let dec = 0;
    let flat = 0;
    let live = 0;
    let fiveX = 0;

    for (const item of rawExpandedConstituents) {
      if (isFiveXEligible(item)) fiveX += 1;
      // Only count verified, current quotes in market breadth.
      if (!item.isLive) continue;
      live += 1;
      if (item.changePercent > 0) adv += 1;
      else if (item.changePercent < 0) dec += 1;
      else flat += 1;
    }

    const total = live || 1;
    return {
      adv,
      dec,
      flat,
      live,
      fiveX,
      advPct: (adv / total) * 100,
      flatPct: (flat / total) * 100,
      decPct: (dec / total) * 100,
    };
  }, [rawExpandedConstituents]);

  const optionChainRows = useMemo(
    () => expandedIndex ? buildOptionChain(expandedIndex.price) : [],
    [expandedIndex?.id, expandedIndex?.price],
  );
  const optionChainPcr = useMemo(() => {
    const callOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.callOi) || 0), 0);
    const putOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.putOi) || 0), 0);
    return { ratio: callOi > 0 ? putOi / callOi : 0, putShare: putOi + callOi > 0 ? (putOi / (putOi + callOi)) * 100 : 50 };
  }, [optionChainRows]);

  const expandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const filtered = rawExpandedConstituents.filter((item) => {
      if (idxFilter === 'gainers' && (!item.isLive || item.changePercent <= 0)) return false;
      if (idxFilter === 'losers' && (!item.isLive || item.changePercent >= 0)) return false;
      if (idxFilter === '5x' && !isFiveXEligible(item)) return false;
      if (idxFilter === 'volume' && parseVolumeValue(item.volume) < 1) return false;
      if (idxFilter === 'active' && !item.isLive) return false;
      return true;
    });
    return sortInstruments(filtered, idxSortKey, idxSortDir);
  }, [expandedIndex, rawExpandedConstituents, idxFilter, idxSortKey, idxSortDir]);

  const volumeShockers = useMemo(() => {
    const pool = assetInstruments.filter((item) => item.assetClass !== 'Index');
    const source = pool.length > 0 ? pool : recentlyViewed;
    return [...source]
      .sort((a, b) => parseVolumeValue(b.volume) - parseVolumeValue(a.volume))
      .slice(0, 8);
  }, [assetInstruments, recentlyViewed]);

  const handleIdxSortClick = (key: SortKey) => {
    if (idxSortKey === key) setIdxSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setIdxSortKey(key);
      setIdxSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const fanItems = FAN_ITEMS_BY_ASSET[activeAsset] ?? FAN_ITEMS_BY_ASSET.Stocks;

  return (
    <div
      className={`relative w-full h-full min-h-0 flex flex-col ${expandedIndex ? "justify-start overflow-y-auto" : "justify-between overflow-hidden"} animate-screen-enter transition-colors duration-300 ${
        isDark ? 'bg-[#0B0E14] text-slate-100' : expandedIndex ? 'bg-white text-[#0D0E12]' : 'bg-[#EDEFD9] text-[#0D0E12]'
      }`}
    >
      {/* Subtle Smooth Background Artwork */}
      <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${expandedIndex ? 'hidden' : ''}`} aria-hidden="true">
        {isDark ? (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.07] invert blur-[0.6px]"
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,189,248,0.12)_0%,rgba(16,185,129,0.06)_30%,rgba(11,14,20,0.92)_68%,#07090D_100%)]" />
          </>
        ) : (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.12] mix-blend-multiply blur-[0.4px]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(237,239,217,0.99)_0%,rgba(237,239,217,0.82)_24%,rgba(237,239,217,0.42)_54%,rgba(237,239,217,0.66)_84%,rgba(237,239,217,0.96)_100%)]" />
          </>
        )}
      </div>

      {/* Top Zone: Non-overlapping 3-Column Header + Live Indices Story Rings */}
      <div className="relative z-10 shrink-0">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-3.5 pt-[max(env(safe-area-inset-top,8px),8px)] pb-0.5 min-h-[54px]">
          {/* Left: Ace Wordmark + Crypto Dark Mode ON/OFF pill */}
          <div className="flex items-center gap-1.5 min-w-0 justify-self-start">
            <button
              type="button"
              onClick={onGoToAssets}
              className="flex items-center min-h-[40px] cursor-pointer active:opacity-75 transition-opacity shrink-0"
              aria-label="Switch asset class"
            >
              <AceWordmark size="sm" dark={isDark} />
            </button>

            {activeAsset === 'Crypto' && onToggleCryptoDark && (
              <button
                type="button"
                onClick={onToggleCryptoDark}
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Switch Crypto to light theme' : 'Switch Crypto to dark theme'}
                className={`h-[26px] pl-1 pr-1.5 rounded-full flex items-center gap-1 border text-[9px] font-extrabold tracking-tight shrink-0 cursor-pointer transition-all active:scale-95 ${
                  isDark
                    ? 'bg-[#161E2E] border-white/15 text-[#FACC15] shadow-[0_2px_8px_rgba(0,0,0,0.4)]'
                    : 'bg-white/90 border-black/12 text-[#1E293B] shadow-xs'
                }`}
              >
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                    isDark ? 'bg-[#FACC15]/15 text-[#FACC15]' : 'bg-[#0F172A] text-white'
                  }`}
                >
                  {isDark ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
                </span>
                <span className="leading-none">{isDark ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          {/* Center: AceCrest (strictly isolated center column — never overlaps logo or buttons) */}
          <button
            type="button"
            onClick={onGoToAssets}
            className="justify-self-center flex items-center justify-center min-h-[42px] min-w-[40px] px-1 cursor-pointer active:scale-95 transition-transform shrink-0"
            aria-label="Ace it home emblem"
          >
            <AceCrest
              className="w-[34px] h-[44px]"
              dark={isDark}
            />
          </button>

          {/* Right: Cool Sculpted Funds Badge + PAN/Mail Person Profile Avatar */}
          <div className="flex items-center gap-2 shrink-0 justify-self-end">
            <button
              type="button"
              onClick={() => onOpenDrawer('funds')}
              className={`relative w-[34px] h-[34px] rounded-[11px] flex items-center justify-center cursor-pointer active:scale-90 transition-all border ${
                isDark
                  ? 'bg-gradient-to-br from-[#0F766E] via-[#059669] to-[#064E3B] border-[#34D399]/40 shadow-[0_4px_14px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.3)]'
                  : 'bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#0F766E] border-white/50 shadow-[0_4px_12px_rgba(13,14,18,0.2),inset_0_1px_0_rgba(255,255,255,0.25)]'
              }`}
              aria-label="Funds and wallet"
              title="Funds & Margin"
            >
              <svg viewBox="0 0 28 28" className="w-[21px] h-[21px]" fill="none">
                <rect x="3" y="7" width="22" height="16" rx="4.5" stroke="#ECFDF5" strokeWidth="1.8" />
                <path d="M5 7.5 L18.5 3.5 C19.8 3.1 21 4.1 21 5.4 V7" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="17.5" y="12.2" width="7.5" height="5.6" rx="2.4" fill="#34D399" />
                <circle cx="20.4" cy="15" r="1.1" fill="#064E3B" />
                <text
                  x="11"
                  y="19"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily="var(--font-mono)"
                >
                  {currencyGlyph}
                </text>
              </svg>
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4ADE80] ring-[1.5px] ring-white/90" />
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer('profile')}
              className={`relative w-[34px] h-[34px] rounded-full p-[2px] flex items-center justify-center cursor-pointer active:scale-90 transition-all ${
                avatarUrl
                  ? 'bg-gradient-to-br from-[#16A34A] via-[#38BDF8] to-[#0F766E] shadow-[0_3px_10px_rgba(22,163,74,0.28)]'
                  : isDark
                  ? 'bg-white/15 ring-1 ring-white/25'
                  : 'bg-white shadow-[0_2px_6px_rgba(0,0,0,0.1)] ring-1 ring-black/8'
              }`}
              aria-label="Account profile"
              title={userProfile?.email || userProfile?.fullName || 'Account profile'}
            >
              <div
                className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
                  isDark ? 'bg-[#161D2B]' : 'bg-white'
                }`}
              >
                {avatarUrl && !avatarFailed ? (
                  <img
                    src={avatarUrl}
                    alt={userProfile?.fullName || 'Profile'}
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : userProfile && userProfile.authMethod !== 'guest' ? (
                  <span className="text-[10.5px] font-extrabold text-[#0F766E]">
                    {initials}
                  </span>
                ) : (
                  <User
                    className={`w-[17px] h-[17px] translate-y-[1.5px] ${
                      isDark ? 'text-slate-200 fill-slate-200' : 'text-[#0D0E12] fill-[#0D0E12]'
                    }`}
                  />
                )}
              </div>
              {avatarUrl && (
                <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-[1.5px] ring-white" />
              )}
            </button>
          </div>
        </header>

        {/* Crypto goes straight to its market screen; no constituent/index selector. */}
        {activeAsset !== 'Crypto' && (
        <>
        {/* Connected index selector — circle taps switch the panel below */}
        <div className="w-full pt-3 pb-1.5">
          <div className="relative w-full max-w-[390px] mx-auto px-2">
            <div className="relative z-10 flex items-start gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar px-1 pt-3 pb-2 touch-pan-x">
              {[...indices].sort((a, b) => ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(a.id) - ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(b.id)).map((idx) => {
                const isUp = idx.change >= 0;
                const isExpanded = expandedIndexId === idx.id;
                return (
                  <div key={idx.id} className="w-[82px] shrink-0 snap-center flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isStocksAsset) {
                          setExpandedIndexId((current) => {
                            const next = current === idx.id ? null : idx.id;
                            setIndexPanelCollapsed(false);
                            return next;
                          });
                          setIdxFilter('all');
                        } else {
                          onOpenInstrument(idx.id);
                        }
                      }}
                      className={`relative w-full max-w-[76px] aspect-square rounded-full p-[3px] cursor-pointer active:scale-95 transition-all duration-200 ${isExpanded
                        ? isUp
                          ? 'bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#047857] ring-2 ring-emerald-400/70 shadow-[0_5px_16px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-br from-[#FB7185] via-[#E11D48] to-[#9F1239] ring-2 ring-rose-400/70 shadow-[0_5px_16px_rgba(225,29,72,0.35)]'
                        : isUp
                        ? 'bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#15803D] shadow-[0_3px_10px_rgba(22,163,74,0.24)]'
                        : 'bg-gradient-to-br from-[#F43F5E] via-[#DC2626] to-[#B91C1C] shadow-[0_3px_10px_rgba(220,38,38,0.22)]'
                      }`}
                      aria-label={isStocksAsset ? `Show ${idx.shortName} constituents` : `Open ${idx.shortName} chart`}
                      aria-pressed={isExpanded}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-white shadow-inner">
                        <IndexBadge instrument={idx} />
                      </div>
                    </button>
                    <span className={`h-[3px] w-8 rounded-full transition-all duration-200 ${isExpanded ? (isUp ? 'bg-emerald-500' : 'bg-rose-500') : 'bg-transparent'}`} />

                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {actionContent}

      {/* Full-screen Index Constituents Panel (Stocks ONLY) */}
      {expandedIndex && (
        <div
          className={`absolute z-20 left-2.5 right-2.5 top-[178px] bottom-0 min-h-0 flex flex-col rounded-t-2xl rounded-b-none border border-b-0 shadow-2xl overflow-y-auto overflow-x-hidden animate-fade-in backdrop-blur-md ${
            isDark
              ? 'bg-[#0F1522] border-white/12 text-slate-100'
              : 'bg-white border-[#E8EAF0] text-[#101828]'
          }`}
        >
          <button type="button" onClick={() => setIndexPanelCollapsed((v) => !v)} aria-label={indexPanelCollapsed ? "Expand index overview" : "Collapse index overview"} title={indexPanelCollapsed ? "Expand panel" : "Collapse panel"} className={`sticky top-0 z-40 self-center -mb-2 w-9 h-4 rounded-b-lg flex items-center justify-center border border-t-0 ${isDark ? 'bg-[#0F1522] border-white/15 text-slate-300' : 'bg-white border-[#E8EAF0] text-slate-500'}`}><ChevronDown className={`w-3 h-3 transition-transform ${indexPanelCollapsed ? "rotate-180" : "rotate-0"}`} /></button>
          <div className={`sticky top-0 z-30 px-3 pt-2 pb-2 border-b shrink-0 ${isDark ? 'bg-[#0F1522] border-white/10' : 'bg-white border-[#E8EAF0]'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-x-2.5 gap-y-0.5 whitespace-nowrap overflow-hidden">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.08em] opacity-90 shrink-0"><span className="w-2 h-2 rounded-full bg-rose-600 shadow-[0_0_0_2px_rgba(220,38,38,0.12)]" />INDEX OVERVIEW</span>
                  <span className="inline-flex flex-col items-start leading-none shrink-0">
                    <span className="text-[10.5px] font-extrabold font-mono tabular-nums">{expandedIndex.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    <span className={`mt-0.5 text-[8px] font-mono tabular-nums font-bold ${expandedIndex.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{expandedIndex.change >= 0 ? '+' : ''}{expandedIndex.change.toFixed(2)}</span>
                  </span>
                  <span className={`text-[9px] font-mono tabular-nums font-bold shrink-0 ${expandedIndex.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>({expandedIndex.changePercent >= 0 ? '+' : ''}{expandedIndex.changePercent.toFixed(2)}%)</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => onOpenInstrument(expandedIndex.id)} className="h-8 px-3 rounded-lg bg-gradient-to-br from-[#0B8D61] to-[#047857] text-white text-[10px] font-extrabold shadow-[0_3px_9px_rgba(5,150,105,0.22)] active:scale-[0.97]">Trade</button>
                <button type="button" onClick={() => setOptionChainOpen(v => !v)} className={`text-[9px] font-bold whitespace-nowrap ${optionChainOpen ? 'text-emerald-600' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>{optionChainOpen ? 'Hide chain' : 'Option Chain'}</button>
                <button type="button" onClick={() => { setExpandedIndexId(null); setOptionChainOpen(false); }} className={`text-[9px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`} aria-label="Close index overview">Close</button>
              </div>
            </div>
          </div>
          {!indexPanelCollapsed && (
          <>
          <div className={`mx-3 mt-1 mb-1 rounded-lg px-2.5 py-2 ${isDark ? 'bg-white/[0.04]' : 'bg-[#F8FAFC]'}`}>
            {optionChainOpen ? (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">PUT</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-emerald-100 flex">
                  <div className="h-full bg-rose-500" style={{ width: `${optionChainPcr.putShare}%` }} />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">CALL</span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">P/C {optionChainPcr.ratio.toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">BEARISH</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-rose-100 flex">
                  <div className="h-full bg-rose-600 flex-1" />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">BULLISH</span>
              </div>
            )}
          </div>
          <div className="min-w-0 shrink-0 px-3 pt-1 pb-1">
            {!optionChainOpen && (
              <div className="w-full mb-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2.5 whitespace-nowrap">
                  {(['1m', '5m', '15m', '1H', '1D'] as const).map(tf => <button key={tf} type="button" onClick={() => setIndexChartTimeframe(tf)} className={`shrink-0 py-1 text-[10px] font-bold border-b-2 ${indexChartTimeframe === tf ? 'text-[#111827] border-[#111827] dark:text-white dark:border-white' : isDark ? 'text-slate-400 border-transparent' : 'text-[#667085] border-transparent'}`}>{tf}</button>)}
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <button type="button" onClick={() => setIndexChartMode('line')} aria-label="Line chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'line' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><ChartLine className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setIndexChartMode('candle')} aria-label="Candlestick chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'candle' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><CandlestickChart className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            )}
            {!optionChainOpen && (liveIndexCandles.length >= 2 ? <LiveChart candles={liveIndexCandles} mode={indexChartMode} isPositive={expandedIndex.change >= 0} currency={expandedIndex.currency} sessionHigh={expandedIndex.high} sessionLow={expandedIndex.low} isDark={isDark} height={190} hideSessionHighLow /> : <div className="h-[190px] flex items-center justify-center text-center px-2"><span className="text-[10px] font-semibold opacity-50">{indexChartLoading ? 'Loading…' : 'Live chart unavailable'}</span></div>)}
          </div>
          {optionChainOpen && <section className={`mx-3 mb-2 rounded-xl border overflow-hidden shrink-0 ${isDark ? 'border-white/10 bg-[#141C2B]' : 'border-[#E6E8EE] bg-white'}`}>
            <div className="px-3 py-2 flex items-center justify-between border-b border-black/5"><span className="text-[11px] font-extrabold">Option Chain · {expandedIndex.shortName}</span><span className="text-[9px] opacity-55">CALL / PUT</span></div>
            <div className="grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] text-[9px] font-bold opacity-65 px-1.5 py-2 text-center"><span>CALL OI</span><span className="text-emerald-600">CALL LTP</span><span>STRIKE</span><span className="text-rose-600">PUT LTP</span><span>PUT OI</span></div>
            {optionChainRows.map(row => <div key={row.strike} className={`grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] items-center text-[9.5px] font-mono px-1.5 py-2 text-center border-t ${isDark ? 'border-white/6' : 'border-black/5'}`}>
              <span className="opacity-65">{row.callOi}</span><div className="flex flex-col items-center gap-1"><b className="text-emerald-600">{expandedIndex.currency}{row.callLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><b>{row.strike}</b><div className="flex flex-col items-center gap-1"><b className="text-rose-600">{expandedIndex.currency}{row.putLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><span className="opacity-65">{row.putOi}</span>
            </div>)}
          </section>}
          <div className="flex flex-col min-w-0 shrink-0 overflow-visible">
            <div className="flex flex-col min-w-0 overflow-visible">
          {/* Live Market Breadth + Filter Chips (no search field) */}
          <div
            className={`px-3 pt-2 pb-1.5 space-y-1.5 border-b shrink-0 ${
              isDark ? 'border-white/8 bg-white/[0.02]' : 'border-black/6 bg-white/55'
            }`}
          >
            {/* Breadth Summary & Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold mb-1 gap-2">
                <span className="text-emerald-600 whitespace-nowrap">
                  {expandedBreadth.adv} Advancing
                </span>
                <span className="opacity-55 font-mono tabular-nums whitespace-nowrap">
                  {expandedBreadth.live} live quotes
                </span>
                <span className="text-rose-600 whitespace-nowrap">
                  {expandedBreadth.dec} Declining
                </span>
              </div>
              <div
                className={`h-1.5 rounded-full overflow-hidden flex ${isDark ? 'bg-white/10' : 'bg-black/8'}`}
                aria-label={`${expandedBreadth.adv} advancing, ${expandedBreadth.flat} unchanged, ${expandedBreadth.dec} declining from ${expandedBreadth.live} live quotes`}
              >
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.advPct}%` }}
                />
                <div
                  className="h-full bg-slate-400/65 transition-all duration-500"
                  style={{ width: `${expandedBreadth.flatPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.decPct}%` }}
                />
              </div>
            </div>

            {/* Filter Chips + Sort Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: `All (${rawExpandedConstituents.length})` },
                    { id: 'gainers', label: `Gainers (${expandedBreadth.adv})` },
                    { id: 'losers', label: `Losers (${expandedBreadth.dec})` },
                    { id: '5x', label: `5x (${expandedBreadth.fiveX})` },
                    { id: 'volume', label: 'Volume Shockers' },
                    { id: 'active', label: 'Most Active' },
                  ] as const
                ).map((chip) => {
                  const active = idxFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setIdxFilter(chip.id)}
                      className={`px-2.5 py-1.5 rounded-full border text-[10.5px] font-bold shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111827] border-[#111827] text-white'
                          : isDark
                          ? 'bg-white/6 border-white/10 text-slate-300 hover:bg-white/10'
                          : 'bg-white border-[#E6E8EE] text-[#475467] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sleek Sort Bar */}
          <div
            className={`flex items-center gap-1 px-3 py-1.5 overflow-x-auto no-scrollbar border-b shrink-0 text-[10px] ${
              isDark ? 'border-white/8 bg-white/[0.015]' : 'border-[#EEF0F4] bg-white'
            }`}
          >
            {(
              [
                { key: 'name', label: 'Name' },
                { key: 'price', label: 'Price' },
                { key: 'changePercent', label: '% Chg' },
                { key: 'volume', label: 'Volume' },
                { key: 'marketCap', label: 'Mkt Cap' },
              ] as { key: SortKey; label: string }[]
            ).map((s) => {
              const active = idxSortKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleIdxSortClick(s.key)}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-0.5 shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#16A34A] text-white'
                      : isDark
                      ? 'text-slate-300 hover:bg-white/8'
                      : 'text-[#4B5563] hover:bg-black/5'
                  }`}
                >
                  <span>{s.label}</span>
                  {active &&
                    (idxSortDir === 'desc' ? (
                      <ArrowDown className="w-2.5 h-2.5" />
                    ) : (
                      <ArrowUp className="w-2.5 h-2.5" />
                    ))}
                </button>
              );
            })}
          </div>

          {/* Constituents list — always populated from the selected index universe */}
          <div className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] border-b shrink-0 ${isDark ? 'border-white/8 text-slate-300' : 'border-[#EEF0F4] text-[#475467]'}`}>
            Stocks in {expandedIndex.shortName} · {expandedConstituents.length}
          </div>
          {/* Full-Height Scrollable Constituent List with Ultra-Thin 4px Scrollbar */}
          <div
            className={`flex-none overflow-visible divide-y pr-0.5 ${
              isDark
                ? 'thin-scrollbar-dark divide-white/6'
                : 'thin-scrollbar divide-black/[0.05]'
            }`}
          >
            {expandedConstituents.length === 0 ? (
              <div className="py-12 text-center text-[12.5px] opacity-60">
                No stocks match your current filter.
              </div>
            ) : (
              expandedConstituents.map((item) => {
                const up = item.change >= 0;
                const mcap = formatMarketCap(item);
                const sparkValues = (item.history ?? []).slice(-16).map((candle) => candle.close).filter((value) => Number.isFinite(value));
                const sparkMin = sparkValues.length ? Math.min(...sparkValues) : 0;
                const sparkMax = sparkValues.length ? Math.max(...sparkValues) : 0;
                const sparkPoints = sparkValues.map((value, index) => `${(index / Math.max(1, sparkValues.length - 1)) * 48},${18 - (sparkMax === sparkMin ? 0.5 : (value - sparkMin) / (sparkMax - sparkMin)) * 16}`).join(' ');
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenInstrument(item.id)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpenInstrument(item.id); }}
                    className={`w-full min-h-[54px] flex items-center gap-1.5 px-3 py-2.5 text-left cursor-pointer transition-colors border-b ${
                      isDark ? 'hover:bg-white/6' : 'hover:bg-white/80'
                    }`}
                  >
                    <div className="flex flex-[1_1_42%] items-center gap-1.5 min-w-0 pr-1">
                      <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={up} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[10px] leading-tight font-extrabold whitespace-nowrap">{item.symbol}</span>
                          {isFiveXEligible(item) && <span className="px-1 py-[0.5px] rounded bg-[#DCFCE7] text-[#15803D] text-[7px] font-extrabold shrink-0">5x</span>}
                        </div>
                        <div className="text-[8px] leading-tight opacity-65 whitespace-normal line-clamp-2" title={item.name}>{item.name}</div>
                      </div>
                    </div>
                    <svg viewBox="0 0 44 18" className="w-[11%] h-[18px] shrink-0" aria-label="Price trend">
                      {sparkPoints && <polyline points={sparkPoints} fill="none" stroke={up ? '#10B981' : '#F43F5E'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
                    </svg>
                    <div className="min-w-0 flex-[0_1_23%] text-right font-mono tabular-nums">
                      <div className="text-[9px] font-bold whitespace-nowrap">{item.currency}{item.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      {idxSortKey === 'marketCap' ? <div className="mt-0.5 text-[8px] font-semibold opacity-65 whitespace-nowrap">{mcap}</div> : <div className={`mt-0.5 text-[8px] font-extrabold whitespace-nowrap ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? '+' : ''}{item.changePercent.toFixed(2)}%</div>}
                    </div>
                    {idxSortKey !== 'marketCap' && <div className="flex-[0_1_13%] min-w-0 text-right text-[8px] font-semibold opacity-65 whitespace-nowrap">{item.volume || '—'}</div>}
                    <button type="button" onClick={(event) => { event.stopPropagation(); onToggleWatch(item.id); }} className="w-4 h-6 flex items-center justify-center shrink-0" aria-label="Toggle watchlist">
                      <Star className={`w-3 h-3 ${watchlistIds.includes(item.id) ? "fill-[#B0A024] text-[#B0A024]" : "text-[#9CA3AF]"}`} />
                    </button>
                    <ChevronRight className="w-3 h-3 opacity-40 shrink-0" />
                  </div>
                );
              })
            )}
          </div>
          </div>
          </div>
          </>
          )}
        </div>
      )}
      <>
          {/* Middle Zone: Events Pill (left) + Neutral White Watchlist Pill (right) + Rotating Rocket */}
          <div className={`relative z-10 flex-1 flex flex-col justify-end min-h-[192px] pt-1 pb-0 ${expandedIndex ? "hidden" : ""}`}>
        {/* Enhanced Glossy Events Edge Pill (left) with miniature live calendar date */}
        <button
          type="button"
          onClick={() => onOpenDrawer('events')}
          className={`absolute left-0 top-[10px] z-20 flex flex-col items-center justify-center rounded-r-[26px] pl-3 pr-3.5 py-1.5 min-h-[54px] w-[90px] border border-l-0 hover:translate-x-0.5 active:scale-95 transition-all cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 backdrop-blur-md border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.45)]'
              : 'bg-gradient-to-b from-white via-[#FEFEFB] to-[#F3F3EC] border-white shadow-[0_6px_16px_rgba(13,14,18,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(0,0,0,0.04)]'
          }`}
          aria-label="Open market events calendar"
        >
          {!isDark && (
            <span className="pointer-events-none absolute top-0 left-0 right-2 h-[42%] rounded-r-full bg-gradient-to-b from-white/80 to-transparent" />
          )}
          <div className="relative z-10 w-[30px] h-[24px] rounded-[6px] bg-white border border-black/10 shadow-[0_2px_4px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col items-center group-hover:scale-105 transition-transform">
            <div className="w-full h-[7px] bg-gradient-to-r from-[#E11D48] to-[#F43F5E] flex items-center justify-around px-1">
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
            </div>
            <span className="text-[10px] font-black leading-none text-[#0D0E12] mt-[2px] font-mono tabular-nums">
              23
            </span>
          </div>
          <span
            className={`relative z-10 text-[11px] font-bold tracking-tight mt-1 leading-none ${
              isDark ? 'text-slate-100' : 'text-[#111216]'
            }`}
          >
            Events
          </span>
        </button>

        {/* Modern Frosted-Glass Watchlist Edge Pill (right) */}
        <button
          type="button"
          onClick={() => onOpenDrawer('watchlist')}
          className={`absolute right-0 top-[14px] z-20 h-[48px] flex items-center gap-2 rounded-l-[18px] pl-2.5 pr-4 backdrop-blur-xl border border-r-0 hover:-translate-x-1 active:scale-96 transition-all duration-200 cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 border-white/12 shadow-[0_8px_22px_rgba(0,0,0,0.45)] hover:bg-[#1B2436]'
              : 'bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(232,229,218,0.88)_48%,rgba(255,255,255,0.96))] border-white shadow-[0_10px_26px_rgba(13,14,18,0.16),inset_0_1.5px_0_rgba(255,255,255,1),inset_0_-2px_4px_rgba(120,113,98,0.16)] hover:brightness-105'
          }`}
          aria-label="Open watchlist"
        >
          {!isDark && (
            <>
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/95 via-white/35 to-transparent" />
              <span className="pointer-events-none absolute -top-4 left-5 h-8 w-20 rotate-[-24deg] rounded-full bg-white/55 blur-lg" />
            </>
          )}
          <span
            className={`relative z-10 w-[28px] h-[28px] rounded-full flex items-center justify-center shadow-[0_3px_8px_rgba(13,14,18,0.22)] group-hover:scale-106 transition-transform shrink-0 ${
              isDark ? 'bg-[#F8FAFC] text-[#0B0E14]' : 'bg-[#0D0E12] text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isDark ? 'fill-[#0B0E14]' : 'fill-white'}`} />
            {watchlistCount > 0 && (
              <span className="w-[7px] h-[7px] rounded-full bg-[#22C55E] ring-[1.5px] ring-white absolute -top-0.5 -right-0.5" />
            )}
          </span>
          <div className="relative z-10 flex flex-col items-start leading-none">
            <span
              className={`text-[11px] font-extrabold tracking-[-0.015em] whitespace-nowrap ${
                isDark ? 'text-slate-100' : 'text-[#0D0E12]'
              }`}
            >
              Watchlist
            </span>
            <span
              className={`text-[8.5px] font-semibold font-mono tabular-nums mt-[2px] whitespace-nowrap ${
                isDark ? 'text-slate-400' : 'text-[#6B7280]'
              }`}
            >
              {watchlistCount} saved
            </span>
          </div>
        </button>

        {/* Rotating 3D Paper-Plane Rocket Hero with Live Gain & Tappable Sectors */}
        <div className="flex items-end justify-center flex-1 w-full px-1 pt-1 pb-0.5 min-h-0">
          <RocketPanel
            topSectors={topSectors}
            underperformingSectors={underperformingSectors}
            showArrows={fanOpen}
            onSelectSectorStock={onOpenInstrument}
            onOpenSector={onOpenSector}
            onOpenPositions={() => onOpenDrawer('positions')}
            totalGain={totalGain}
            totalGainPercent={totalGainPercent}
            positionsCount={positionsCount}
            positionRows={rocketPositions}
            currency={currencyGlyph as '₹' | '$'}
            onSquareOffAll={onSquareOffAll}
            boostFire={boostFire}
            compact={fanOpen}
            onboardingMode={onboardingMode}
            onSetOnboardingMode={onSetOnboardingMode}
            onCompleteOnboarding={onCompleteOnboarding}
            onGuestLogin={onGuestLogin}
            userProfile={userProfile}
            isDark={isDark}
          />
        </div>
      </div>

      {/* Bottom Zone: Recently viewed + Dead-Center Glossy Grid Button + Search Bar */}
      <div className="relative z-10 shrink-0 pb-2.5 pt-0">
        {!fanOpen ? (
          <div className="flex flex-col animate-fade-in">
            {/* Volume Shockers strip — positioned cleanly above Recently viewed */}
            {volumeShockers.length > 0 && (
              <div className="mb-2.5">
                <div className="flex items-center justify-between px-4 pb-1">
                  <div className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span
                      className={`text-[11.5px] font-bold ${
                        isDark ? 'text-slate-100' : 'text-[#111216]'
                      }`}
                    >
                      Volume shockers
                    </span>
                  </div>
                  <button type="button" onClick={() => onOpenDrawer('allstocks')} className={`text-[11px] font-medium cursor-pointer ${isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#0F766E]'}`}>Show All</button>
                </div>
                <div className="px-3.5 py-0.5 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-2 w-max">
                    {volumeShockers.map((stk) => {
                      const up = stk.change >= 0;
                      return (
                        <button
                          key={`vol-${stk.id}`}
                          type="button"
                          onClick={() => onOpenInstrument(stk.id)}
                          className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-2xl border shrink-0 cursor-pointer active:scale-95 transition-all ${
                            isDark
                              ? 'bg-[#141C2B]/90 border-white/10 hover:bg-[#1A2438]'
                              : 'bg-white/85 border-black/8 hover:bg-white shadow-[0_2px_8px_rgba(13,14,18,0.06)]'
                          }`}
                        >
                          <StockCircleBadge
                            badgeKey={stk.badgeKey}
                            symbol={stk.symbol}
                            size="sm"
                            isPositive={up}
                          />
                          <div className="text-left leading-tight">
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-[11px] font-extrabold ${
                                  isDark ? 'text-white' : 'text-[#0D0E12]'
                                }`}
                              >
                                {stk.symbol}
                              </span>
                              <span
                                className={`text-[9.5px] font-mono font-bold ${
                                  up ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {up ? '+' : ''}
                                {stk.changePercent.toFixed(1)}%
                              </span>
                            </div>
                            <div
                              className={`text-[9.5px] font-mono tabular-nums font-semibold ${
                                isDark ? 'text-amber-300/90' : 'text-[#9A3412]'
                              }`}
                            >
                              Vol {stk.volume || '—'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Recently viewed header */}
            <div className="flex items-center justify-between px-4 pb-1">
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11.5px] font-semibold underline underline-offset-2 cursor-pointer ${
                  isDark ? 'text-slate-100' : 'text-[#111216]'
                }`}
              >
                Recently viewed
              </button>
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11px] font-medium cursor-pointer ${
                  isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#8E2E42]'
                }`}
              >
                Show all
              </button>
            </div>

            {/* Clean transparent Recently viewed stock circles */}
            <div className="px-3.5 py-1.5 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-3 w-max sm:mx-auto">
                {recentlyViewed.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => onOpenInstrument(stk.id)}
                    className="group relative rounded-full active:scale-90 transition-transform cursor-pointer shrink-0"
                    aria-label={`Open ${stk.shortName} chart and trade`}
                  >
                    <StockCircleBadge
                      badgeKey={stk.badgeKey}
                      symbol={stk.symbol}
                      weight={stk.weight}
                      isPositive={stk.change >= 0}
                      storyRing={true}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Positions Pill | Centered 4-Dot Nav | Orders Pill */}
            <div className="grid grid-cols-3 items-center px-3.5 pt-3 pb-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenDrawer('positions')}
                className={`justify-self-start relative h-[40px] min-w-[112px] px-4 rounded-2xl flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? positionsCount === 0
                      ? 'bg-[#151C2A] border border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                      : totalGain >= 0
                      ? 'bg-[#0F241A] border-[2px] border-[#22C55E] text-[#86EFAC] shadow-[0_4px_14px_rgba(22,163,74,0.3)]'
                      : 'bg-[#2A1216] border-[2px] border-[#F43F5E] text-[#FDA4AF] shadow-[0_4px_14px_rgba(244,63,94,0.3)]'
                    : positionsCount === 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                    : totalGain >= 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#16A34A] text-[#14532D] shadow-[0_4px_12px_rgba(22,163,74,0.22),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(22,163,74,0.08)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#DC2626] text-[#7F1D1D] shadow-[0_4px_12px_rgba(220,38,38,0.24),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(220,38,38,0.08)]'
                }`}
              >
                {positionsCount > 0 && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] overflow-hidden">
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave-slow absolute bottom-0 left-0 w-[200%] h-full opacity-45"
                    >
                      <path
                        d="M0,12 C25,4 75,20 100,12 C125,4 175,20 200,12 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#4ADE80' : '#FB7185'}
                      />
                    </svg>
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave absolute bottom-0 left-0 w-[200%] h-full opacity-65"
                    >
                      <path
                        d="M0,14 C25,21 75,7 100,14 C125,21 175,7 200,14 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#16A34A' : '#DC2626'}
                      />
                    </svg>
                  </div>
                )}
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <Briefcase
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    positionsCount === 0
                      ? isDark
                        ? 'text-slate-300'
                        : 'text-[#3F3F46]'
                      : totalGain >= 0
                      ? isDark
                        ? 'text-[#4ADE80]'
                        : 'text-[#15803D]'
                      : isDark
                      ? 'text-[#FB7185]'
                      : 'text-[#DC2626]'
                  }`}
                />
                <span className="relative z-10">Positions</span>
                {positionsCount > 0 && (
                  <span
                    className={`relative z-10 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0 ${
                      totalGain >= 0 ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                    }`}
                  >
                    {positionsCount}
                  </span>
                )}
              </button>

              {/* Smooth Glossy Sculpted 4-Dot Clover Navigation Button (Long-press to customize color) */}
              <div className="justify-self-center relative">
                {gridColorOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setGridColorOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      className={`absolute bottom-[56px] left-1/2 -translate-x-1/2 z-50 w-[238px] p-3 rounded-2xl border shadow-2xl animate-fade-in ${
                        isDark
                          ? 'bg-[#141C2B] border-white/15 text-slate-100'
                          : 'bg-white border-black/10 text-[#0D0E12]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                          <Palette className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>Button Color</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGridColorOpen(false)}
                          className="p-0.5 rounded-md opacity-60 hover:opacity-100 cursor-pointer"
                          aria-label="Close color picker"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        {GRID_COLOR_SWATCHES.map((swatch) => {
                          const selected = gridBtnColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => applyGridBtnColor(swatch.hex)}
                              title={swatch.label}
                              aria-label={`Set button color to ${swatch.label}`}
                              className={`w-6 h-6 rounded-full cursor-pointer transition-transform active:scale-90 ${
                                selected ? 'ring-2 ring-offset-2 ring-[#0F766E] scale-110' : 'ring-1 ring-black/15'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/8 dark:border-white/10">
                        <label className="flex items-center gap-1.5 text-[10.5px] font-bold cursor-pointer">
                          <input
                            type="color"
                            value={gridBtnColor || (isDark ? '#1A2233' : '#BEB999')}
                            onChange={(e) => applyGridBtnColor(e.target.value)}
                            className="w-6 h-6 rounded-md border-0 p-0 bg-transparent cursor-pointer"
                          />
                          <span>Custom</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            applyGridBtnColor(null);
                            setGridColorOpen(false);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold bg-black/5 hover:bg-black/10 dark:bg-white/10 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onPointerDown={handleGridPointerDown}
                  onPointerMove={handleGridPointerMove}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (longPressFiredRef.current) {
                      longPressFiredRef.current = false;
                      return;
                    }
                    setGridColorOpen(false);
                    onToggleFan(true);
                  }}
                  style={
                    gridBtnColor
                      ? {
                          background: `linear-gradient(145deg, color-mix(in srgb, ${gridBtnColor} 68%, white 32%) 0%, color-mix(in srgb, ${gridBtnColor} 72%, transparent) 100%)`,
                          borderColor: 'rgba(255,255,255,0.72)',
                          boxShadow: '0 8px 20px rgba(13,14,18,0.16), inset 0 1px 0 rgba(255,255,255,0.78)',
                        }
                      : undefined
                  }
                  className={`relative w-[58px] h-[52px] rounded-[18px] active:scale-92 border backdrop-blur-2xl flex items-center justify-center transition-all duration-200 cursor-pointer overflow-hidden group select-none shadow-[0_10px_24px_rgba(13,14,18,0.19),inset_0_1.5px_0_rgba(255,255,255,0.98),inset_0_-2px_4px_rgba(110,100,82,0.16)] ${
                    gridBtnColor
                      ? 'border-white/65'
                      : isDark
                      ? 'bg-slate-100/10 border-white/25'
                      : 'bg-[linear-gradient(145deg,#FFFFFF_0%,#F0EEE7_38%,#DCD8CB_58%,#FFFFFF_100%)] hover:brightness-105 border-white'
                  }`}
                  aria-label="Open trading tools fan menu (long press to change color)"
                  title="Tap for tools · Long-press to change color"
                >
                  <span className="pointer-events-none absolute inset-[1px] rounded-[15px] bg-gradient-to-br from-white/65 via-white/10 to-transparent opacity-90" />
                  <span className="pointer-events-none absolute -top-3 -left-2 h-7 w-14 rotate-[-28deg] rounded-full bg-white/55 blur-md" />
                  {!isDark && <span className="pointer-events-none absolute inset-x-2 bottom-2 h-px bg-gradient-to-r from-transparent via-[#A9A18F]/35 to-transparent" />}
                  <svg
                    viewBox="0 0 28 28"
                    className="relative z-10 w-[22px] h-[22px] group-hover:scale-105 transition-transform"
                    fill={
                      gridBtnColor
                        ? getContrastColor(gridBtnColor)
                        : isDark
                        ? '#F8FAFC'
                        : '#111216'
                    }
                  >
                    <rect x="4.5" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="4.5" y="15.7" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="15.7" width="7.8" height="7.8" rx="3.2" />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDrawer('orders')}
                className={`justify-self-end relative h-[40px] min-w-[104px] px-4 rounded-2xl border flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? 'bg-[#151C2A] border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                }`}
              >
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <ClipboardList className={`relative z-10 w-3.5 h-3.5 shrink-0 ${isDark ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'}`} />
                <span className="relative z-10">Orders</span>
                {openOrdersCount > 0 && (
                  <span className="relative z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-[#2563EB] text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0">
                    {openOrdersCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Enhanced Interactive 5-Petal Radial Fan with Single Non-Overlapping Label on Hover */
          <div className="relative h-[160px] w-full flex flex-col items-center justify-end pb-0.5 select-none">
            <div
              className="relative w-[348px] h-[156px]"
              onMouseLeave={() => setSelectedFanId(null)}
            >
              {fanItems.map(({ id, label, shortLabel, angle, delayMs, tint, accentRing, Icon }) => {
                const isSelected = selectedFanId === id;
                const hasSelection = selectedFanId !== null;
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseEnter={() => setSelectedFanId(id)}
                    onFocus={() => setSelectedFanId(id)}
                    onBlur={() => setSelectedFanId((curr) => (curr === id ? null : curr))}
                    onClick={() => onOpenDrawer(id)}
                    style={
                      {
                        '--petal-deg': `${angle}deg`,
                        transform: `rotate(${angle}deg) ${
                          isSelected ? 'scale(1.12)' : hasSelection ? 'scale(0.84)' : 'scale(1)'
                        }`,
                        animationDelay: `${delayMs}ms`,
                        left: '50%',
                        bottom: '22px',
                        marginLeft: isSelected ? '-38px' : hasSelection ? '-23px' : '-26px',
                        transformOrigin: '50% 100%',
                      } as React.CSSProperties
                    }
                    className={`fan-petal-item group absolute flex flex-col items-center justify-start cursor-pointer focus:outline-none transition-all duration-300 ease-[cubic-bezier(0.22,1.3,0.36,1)] ${
                      isSelected
                        ? 'z-30 w-[76px] h-[156px] pt-2 opacity-100'
                        : hasSelection
                        ? 'z-10 w-[46px] h-[106px] pt-1 opacity-55 hover:opacity-85'
                        : 'z-10 w-[52px] h-[126px] pt-1.5 opacity-100 hover:h-[136px]'
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    <span
                      className={`absolute inset-0 bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? 'opacity-100 shadow-[0_12px_28px_rgba(13,14,18,0.22)]'
                          : 'opacity-95 shadow-[0_3px_10px_rgba(13,14,18,0.08)] group-hover:brightness-95'
                      }`}
                      style={{
                        clipPath: 'polygon(50% 100%, 4% 22%, 18% 4%, 50% 0%, 82% 4%, 96% 22%)',
                        borderRadius: isSelected ? '38px 38px 8px 8px' : '26px 26px 6px 6px',
                      }}
                    />
                    <span
                      className={`absolute top-0 left-0 rounded-full bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? `w-[76px] h-[76px] opacity-100 ring-[3px] ${accentRing} shadow-[0_8px_20px_rgba(13,14,18,0.18)]`
                          : hasSelection
                          ? 'w-[46px] h-[46px] opacity-90 shadow-xs'
                          : 'w-[52px] h-[52px] opacity-95 shadow-xs'
                      }`}
                    />
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-10 rounded-full shadow-sm ring-1 ring-black/6 bg-white flex items-center justify-center transition-all duration-300 ${
                        isSelected
                          ? 'w-[60px] h-[60px] scale-105 shadow-lg'
                          : hasSelection
                          ? 'w-[34px] h-[34px]'
                          : 'w-[38px] h-[38px] group-hover:scale-108 group-active:scale-95'
                      }`}
                    >
                      <Icon />
                    </span>
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-20 mt-1 rounded-full whitespace-nowrap leading-none transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#111216] text-white text-[9.5px] font-extrabold px-2 py-[3px] shadow-md'
                          : hasSelection
                          ? 'opacity-0 pointer-events-none'
                          : 'bg-white/92 text-[#111216] text-[7.5px] font-bold px-1.5 py-[2px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}

              {/* Center Glossy White Circle X Close Button */}
              <button
                type="button"
                onClick={() => onToggleFan(false)}
                className={`absolute left-1/2 -translate-x-1/2 bottom-[2px] z-40 w-[46px] h-[46px] rounded-full border flex items-center justify-center hover:brightness-98 active:scale-90 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#1A2233] border-white/15 text-slate-100 shadow-[0_8px_20px_rgba(0,0,0,0.5)]'
                    : 'bg-gradient-to-b from-white to-[#F1F1EB] border-white text-[#0D0E12] shadow-[0_6px_14px_rgba(0,0,0,0.14),inset_0_1.5px_1px_rgba(255,255,255,0.9)]'
                }`}
                aria-label="Close tools menu"
              >
                <X className="w-5.5 h-5.5 stroke-[2.2]" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Bar: Hamburger Menu (≡) + Search Capsule + Glowing Cobalt Ring Orb */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 pt-1 pb-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDrawer('menu')}
            className={`w-[36px] h-[38px] rounded-xl flex items-center justify-center shrink-0 active:scale-90 transition-all cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
            }`}
            aria-label="Open menu"
          >
            <svg viewBox="0 0 28 20" className="w-[24px] h-[17px]" fill="none">
              <line x1="2" y1="3" x2="26" y2="3" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="10" x2="26" y2="10" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="17" x2="26" y2="17" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('search')}
            className={`flex-1 h-[38px] rounded-full border px-3.5 flex items-center justify-center transition-colors cursor-pointer min-w-0 ${
              isDark
                ? 'bg-[#151C2A] border-white/15 hover:bg-[#1C2538]'
                : 'bg-[#F9F9F4] border-[#9E9F93] shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] hover:bg-white'
            }`}
            aria-label={`Search ${activeAsset}`}
          >
            <span className={`text-[14px] font-normal tracking-[-0.01em] truncate ${isDark ? 'text-slate-200' : 'text-[#0D0E12]'}`}>
              {activeAsset === 'Crypto'
                ? 'Search crypto coins & tokens'
                : activeAsset === 'US Stocks'
                ? 'Search US stocks & tech'
                : activeAsset === 'MF/ETF'
                ? "Search MF's, ETF's & Bonds"
                : 'Search For stocks,ipo &'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('quicktrade')}
            className="ace-blue-orb w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 relative active:scale-90 transition-transform cursor-pointer"
            aria-label="Instant quick trade pad"
          >
            <span className="animate-orb-ring w-[22px] h-[22px] rounded-full border-[2px] border-[#3B82F6] shadow-[0_0_8px_#2563EB,inset_0_0_6px_#60A5FA] block" />
          </button>
        </div>

        <div className="h-[env(safe-area-inset-bottom,2px)]" />
      </div>
      </>
    </div>
  );
};
 : '\\u20B9';
  const cryptoCircleIds = ['cry-btc', 'cry-eth', 'cry-sol', 'cry-xrp', 'cry-usdt'];
  const cryptoCircleInstruments = cryptoCircleIds.map((id) => assetInstruments?.find((item) => item.id === id)).filter((item): item is Instrument => Boolean(item));

  const getContrastColor = (hex: string): string => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#111216';
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.56 ? '#111216' : '#FFFFFF';
  };

  const applyGridBtnColor = (hex: string | null) => {
    setGridBtnColor(hex);
    try {
      if (hex) localStorage.setItem(GRID_BTN_STORAGE_KEY, hex);
      else localStorage.removeItem(GRID_BTN_STORAGE_KEY);
    } catch {
      // Ignore storage quota issues
    }
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setGridColorOpen(true);
    }, 450);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  useEffect(() => {
    return () => clearLongPress();
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    setExpandedIndexId(null);
    setIndexPanelCollapsed(false);
    setIdxFilter('all');
  }, [activeAsset]);

  useEffect(() => {
    if (!expandedIndexId) {
      setIdxFilter('all');
    }
  }, [expandedIndexId]);

  useEffect(() => {
    if (!fanOpen) setSelectedFanId(null);
  }, [fanOpen, activeAsset]);

  const expandedIndex = useMemo(
    () =>
      isStocksAsset && expandedIndexId
        ? indices.find((i) => i.id === expandedIndexId) ?? null
        : null,
    [isStocksAsset, expandedIndexId, indices],
  );

  const rawExpandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const universe = assetInstruments.filter((item) => item.assetClass === activeAsset);
    if (universe.length === 0) return [];
    return getIndexConstituents(expandedIndex, universe);
  }, [expandedIndex, assetInstruments, activeAsset]);

  useEffect(() => {
    if (!expandedIndex) {
      setLiveIndexCandles([]);
      setIndexChartLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const load = async () => {
      setIndexChartLoading(true);
      try {
        const candles = await fetchLiveChart(getYahooSymbol(expandedIndex), indexChartTimeframe, controller.signal);
        if (!cancelled && !controller.signal.aborted) setLiveIndexCandles(candles.length >= 2 ? candles : []);
      } finally {
        if (!cancelled && !controller.signal.aborted) setIndexChartLoading(false);
      }
    };
    void load();
    const refresh = window.setInterval(() => { void load(); }, 30000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [expandedIndex?.id, indexChartTimeframe]);

  const expandedBreadth = useMemo(() => {
    let adv = 0;
    let dec = 0;
    let flat = 0;
    let live = 0;
    let fiveX = 0;

    for (const item of rawExpandedConstituents) {
      if (isFiveXEligible(item)) fiveX += 1;
      // Only count verified, current quotes in market breadth.
      if (!item.isLive) continue;
      live += 1;
      if (item.changePercent > 0) adv += 1;
      else if (item.changePercent < 0) dec += 1;
      else flat += 1;
    }

    const total = live || 1;
    return {
      adv,
      dec,
      flat,
      live,
      fiveX,
      advPct: (adv / total) * 100,
      flatPct: (flat / total) * 100,
      decPct: (dec / total) * 100,
    };
  }, [rawExpandedConstituents]);

  const optionChainRows = useMemo(
    () => expandedIndex ? buildOptionChain(expandedIndex.price) : [],
    [expandedIndex?.id, expandedIndex?.price],
  );
  const optionChainPcr = useMemo(() => {
    const callOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.callOi) || 0), 0);
    const putOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.putOi) || 0), 0);
    return { ratio: callOi > 0 ? putOi / callOi : 0, putShare: putOi + callOi > 0 ? (putOi / (putOi + callOi)) * 100 : 50 };
  }, [optionChainRows]);

  const expandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const filtered = rawExpandedConstituents.filter((item) => {
      if (idxFilter === 'gainers' && (!item.isLive || item.changePercent <= 0)) return false;
      if (idxFilter === 'losers' && (!item.isLive || item.changePercent >= 0)) return false;
      if (idxFilter === '5x' && !isFiveXEligible(item)) return false;
      if (idxFilter === 'volume' && parseVolumeValue(item.volume) < 1) return false;
      if (idxFilter === 'active' && !item.isLive) return false;
      return true;
    });
    return sortInstruments(filtered, idxSortKey, idxSortDir);
  }, [expandedIndex, rawExpandedConstituents, idxFilter, idxSortKey, idxSortDir]);

  const volumeShockers = useMemo(() => {
    const pool = assetInstruments.filter((item) => item.assetClass !== 'Index');
    const source = pool.length > 0 ? pool : recentlyViewed;
    return [...source]
      .sort((a, b) => parseVolumeValue(b.volume) - parseVolumeValue(a.volume))
      .slice(0, 8);
  }, [assetInstruments, recentlyViewed]);

  const handleIdxSortClick = (key: SortKey) => {
    if (idxSortKey === key) setIdxSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setIdxSortKey(key);
      setIdxSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const fanItems = FAN_ITEMS_BY_ASSET[activeAsset] ?? FAN_ITEMS_BY_ASSET.Stocks;

  return (
    <div
      className={`relative w-full h-full min-h-0 flex flex-col ${expandedIndex ? "justify-start overflow-y-auto" : "justify-between overflow-hidden"} animate-screen-enter transition-colors duration-300 ${
        isDark ? 'bg-[#0B0E14] text-slate-100' : expandedIndex ? 'bg-white text-[#0D0E12]' : 'bg-[#EDEFD9] text-[#0D0E12]'
      }`}
    >
      {/* Subtle Smooth Background Artwork */}
      <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${expandedIndex ? 'hidden' : ''}`} aria-hidden="true">
        {isDark ? (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.07] invert blur-[0.6px]"
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,189,248,0.12)_0%,rgba(16,185,129,0.06)_30%,rgba(11,14,20,0.92)_68%,#07090D_100%)]" />
          </>
        ) : (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.12] mix-blend-multiply blur-[0.4px]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(237,239,217,0.99)_0%,rgba(237,239,217,0.82)_24%,rgba(237,239,217,0.42)_54%,rgba(237,239,217,0.66)_84%,rgba(237,239,217,0.96)_100%)]" />
          </>
        )}
      </div>

      {/* Top Zone: Non-overlapping 3-Column Header + Live Indices Story Rings */}
      <div className="relative z-10 shrink-0">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-3.5 pt-[max(env(safe-area-inset-top,8px),8px)] pb-0.5 min-h-[54px]">
          {/* Left: Ace Wordmark + Crypto Dark Mode ON/OFF pill */}
          <div className="flex items-center gap-1.5 min-w-0 justify-self-start">
            <button
              type="button"
              onClick={onGoToAssets}
              className="flex items-center min-h-[40px] cursor-pointer active:opacity-75 transition-opacity shrink-0"
              aria-label="Switch asset class"
            >
              <AceWordmark size="sm" dark={isDark} />
            </button>

            {activeAsset === 'Crypto' && onToggleCryptoDark && (
              <button
                type="button"
                onClick={onToggleCryptoDark}
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Switch Crypto to light theme' : 'Switch Crypto to dark theme'}
                className={`h-[26px] pl-1 pr-1.5 rounded-full flex items-center gap-1 border text-[9px] font-extrabold tracking-tight shrink-0 cursor-pointer transition-all active:scale-95 ${
                  isDark
                    ? 'bg-[#161E2E] border-white/15 text-[#FACC15] shadow-[0_2px_8px_rgba(0,0,0,0.4)]'
                    : 'bg-white/90 border-black/12 text-[#1E293B] shadow-xs'
                }`}
              >
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                    isDark ? 'bg-[#FACC15]/15 text-[#FACC15]' : 'bg-[#0F172A] text-white'
                  }`}
                >
                  {isDark ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
                </span>
                <span className="leading-none">{isDark ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          {/* Center: AceCrest (strictly isolated center column — never overlaps logo or buttons) */}
          <button
            type="button"
            onClick={onGoToAssets}
            className="justify-self-center flex items-center justify-center min-h-[42px] min-w-[40px] px-1 cursor-pointer active:scale-95 transition-transform shrink-0"
            aria-label="Ace it home emblem"
          >
            <AceCrest
              className="w-[34px] h-[44px]"
              dark={isDark}
            />
          </button>

          {/* Right: Cool Sculpted Funds Badge + PAN/Mail Person Profile Avatar */}
          <div className="flex items-center gap-2 shrink-0 justify-self-end">
            <button
              type="button"
              onClick={() => onOpenDrawer('funds')}
              className={`relative w-[34px] h-[34px] rounded-[11px] flex items-center justify-center cursor-pointer active:scale-90 transition-all border ${
                isDark
                  ? 'bg-gradient-to-br from-[#0F766E] via-[#059669] to-[#064E3B] border-[#34D399]/40 shadow-[0_4px_14px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.3)]'
                  : 'bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#0F766E] border-white/50 shadow-[0_4px_12px_rgba(13,14,18,0.2),inset_0_1px_0_rgba(255,255,255,0.25)]'
              }`}
              aria-label="Funds and wallet"
              title="Funds & Margin"
            >
              <svg viewBox="0 0 28 28" className="w-[21px] h-[21px]" fill="none">
                <rect x="3" y="7" width="22" height="16" rx="4.5" stroke="#ECFDF5" strokeWidth="1.8" />
                <path d="M5 7.5 L18.5 3.5 C19.8 3.1 21 4.1 21 5.4 V7" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="17.5" y="12.2" width="7.5" height="5.6" rx="2.4" fill="#34D399" />
                <circle cx="20.4" cy="15" r="1.1" fill="#064E3B" />
                <text
                  x="11"
                  y="19"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily="var(--font-mono)"
                >
                  {currencyGlyph}
                </text>
              </svg>
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4ADE80] ring-[1.5px] ring-white/90" />
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer('profile')}
              className={`relative w-[34px] h-[34px] rounded-full p-[2px] flex items-center justify-center cursor-pointer active:scale-90 transition-all ${
                avatarUrl
                  ? 'bg-gradient-to-br from-[#16A34A] via-[#38BDF8] to-[#0F766E] shadow-[0_3px_10px_rgba(22,163,74,0.28)]'
                  : isDark
                  ? 'bg-white/15 ring-1 ring-white/25'
                  : 'bg-white shadow-[0_2px_6px_rgba(0,0,0,0.1)] ring-1 ring-black/8'
              }`}
              aria-label="Account profile"
              title={userProfile?.email || userProfile?.fullName || 'Account profile'}
            >
              <div
                className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
                  isDark ? 'bg-[#161D2B]' : 'bg-white'
                }`}
              >
                {avatarUrl && !avatarFailed ? (
                  <img
                    src={avatarUrl}
                    alt={userProfile?.fullName || 'Profile'}
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : userProfile && userProfile.authMethod !== 'guest' ? (
                  <span className="text-[10.5px] font-extrabold text-[#0F766E]">
                    {initials}
                  </span>
                ) : (
                  <User
                    className={`w-[17px] h-[17px] translate-y-[1.5px] ${
                      isDark ? 'text-slate-200 fill-slate-200' : 'text-[#0D0E12] fill-[#0D0E12]'
                    }`}
                  />
                )}
              </div>
              {avatarUrl && (
                <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-[1.5px] ring-white" />
              )}
            </button>
          </div>
        </header>

        {/* Crypto goes straight to its market screen; no constituent/index selector. */}
        {activeAsset !== 'Real Estate' && (
        <>
        {/* Asset circles — index constituents for stocks, key coins for crypto */}
        <div className="w-full pt-3 pb-1.5">
          <div className="relative w-full max-w-[390px] mx-auto px-2">
            <div className="relative z-10 flex items-start gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar px-1 pt-3 pb-2 touch-pan-x">
              {(activeAsset === 'Crypto' ? cryptoCircleInstruments : [...indices].sort((a, b) => ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(a.id) - ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(b.id))).map((idx) => {
                const isUp = idx.change >= 0;
                const isExpanded = expandedIndexId === idx.id;
                return (
                  <div key={idx.id} className="w-[82px] shrink-0 snap-center flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isStocksAsset && activeAsset !== 'Crypto') {
                          setExpandedIndexId((current) => {
                            const next = current === idx.id ? null : idx.id;
                            setIndexPanelCollapsed(false);
                            return next;
                          });
                          setIdxFilter('all');
                        } else {
                          onOpenInstrument(idx.id);
                        }
                      }}
                      className={`relative w-full max-w-[76px] aspect-square rounded-full p-[3px] cursor-pointer active:scale-95 transition-all duration-200 ${isExpanded
                        ? isUp
                          ? 'bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#047857] ring-2 ring-emerald-400/70 shadow-[0_5px_16px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-br from-[#FB7185] via-[#E11D48] to-[#9F1239] ring-2 ring-rose-400/70 shadow-[0_5px_16px_rgba(225,29,72,0.35)]'
                        : isUp
                        ? 'bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#15803D] shadow-[0_3px_10px_rgba(22,163,74,0.24)]'
                        : 'bg-gradient-to-br from-[#F43F5E] via-[#DC2626] to-[#B91C1C] shadow-[0_3px_10px_rgba(220,38,38,0.22)]'
                      }`}
                      aria-label={activeAsset === 'Crypto' ? `Open ${idx.name}` : isStocksAsset ? `Show ${idx.shortName} constituents` : `Open ${idx.shortName} chart`}
                      aria-pressed={isExpanded}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-white shadow-inner">
                        <IndexBadge instrument={idx} />
                      </div>
                    </button>
                    <span className={`h-[3px] w-8 rounded-full transition-all duration-200 ${isExpanded ? (isUp ? 'bg-emerald-500' : 'bg-rose-500') : 'bg-transparent'}`} />

                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {actionContent}

      {/* Full-screen Index Constituents Panel (Stocks ONLY) */}
      {expandedIndex && (
        <div
          className={`absolute z-20 left-2.5 right-2.5 top-[178px] bottom-0 min-h-0 flex flex-col rounded-t-2xl rounded-b-none border border-b-0 shadow-2xl overflow-y-auto overflow-x-hidden animate-fade-in backdrop-blur-md ${
            isDark
              ? 'bg-[#0F1522] border-white/12 text-slate-100'
              : 'bg-white border-[#E8EAF0] text-[#101828]'
          }`}
        >
          <button type="button" onClick={() => setIndexPanelCollapsed((v) => !v)} aria-label={indexPanelCollapsed ? "Expand index overview" : "Collapse index overview"} title={indexPanelCollapsed ? "Expand panel" : "Collapse panel"} className={`sticky top-0 z-40 self-center -mb-2 w-9 h-4 rounded-b-lg flex items-center justify-center border border-t-0 ${isDark ? 'bg-[#0F1522] border-white/15 text-slate-300' : 'bg-white border-[#E8EAF0] text-slate-500'}`}><ChevronDown className={`w-3 h-3 transition-transform ${indexPanelCollapsed ? "rotate-180" : "rotate-0"}`} /></button>
          <div className={`sticky top-0 z-30 px-3 pt-2 pb-2 border-b shrink-0 ${isDark ? 'bg-[#0F1522] border-white/10' : 'bg-white border-[#E8EAF0]'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-x-2.5 gap-y-0.5 whitespace-nowrap overflow-hidden">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.08em] opacity-90 shrink-0"><span className="w-2 h-2 rounded-full bg-rose-600 shadow-[0_0_0_2px_rgba(220,38,38,0.12)]" />INDEX OVERVIEW</span>
                  <span className="inline-flex flex-col items-start leading-none shrink-0">
                    <span className="text-[10.5px] font-extrabold font-mono tabular-nums">{expandedIndex.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    <span className={`mt-0.5 text-[8px] font-mono tabular-nums font-bold ${expandedIndex.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{expandedIndex.change >= 0 ? '+' : ''}{expandedIndex.change.toFixed(2)}</span>
                  </span>
                  <span className={`text-[9px] font-mono tabular-nums font-bold shrink-0 ${expandedIndex.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>({expandedIndex.changePercent >= 0 ? '+' : ''}{expandedIndex.changePercent.toFixed(2)}%)</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => onOpenInstrument(expandedIndex.id)} className="h-8 px-3 rounded-lg bg-gradient-to-br from-[#0B8D61] to-[#047857] text-white text-[10px] font-extrabold shadow-[0_3px_9px_rgba(5,150,105,0.22)] active:scale-[0.97]">Trade</button>
                <button type="button" onClick={() => setOptionChainOpen(v => !v)} className={`text-[9px] font-bold whitespace-nowrap ${optionChainOpen ? 'text-emerald-600' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>{optionChainOpen ? 'Hide chain' : 'Option Chain'}</button>
                <button type="button" onClick={() => { setExpandedIndexId(null); setOptionChainOpen(false); }} className={`text-[9px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`} aria-label="Close index overview">Close</button>
              </div>
            </div>
          </div>
          {!indexPanelCollapsed && (
          <>
          <div className={`mx-3 mt-1 mb-1 rounded-lg px-2.5 py-2 ${isDark ? 'bg-white/[0.04]' : 'bg-[#F8FAFC]'}`}>
            {optionChainOpen ? (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">PUT</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-emerald-100 flex">
                  <div className="h-full bg-rose-500" style={{ width: `${optionChainPcr.putShare}%` }} />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">CALL</span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">P/C {optionChainPcr.ratio.toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">BEARISH</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-rose-100 flex">
                  <div className="h-full bg-rose-600 flex-1" />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">BULLISH</span>
              </div>
            )}
          </div>
          <div className="min-w-0 shrink-0 px-3 pt-1 pb-1">
            {!optionChainOpen && (
              <div className="w-full mb-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2.5 whitespace-nowrap">
                  {(['1m', '5m', '15m', '1H', '1D'] as const).map(tf => <button key={tf} type="button" onClick={() => setIndexChartTimeframe(tf)} className={`shrink-0 py-1 text-[10px] font-bold border-b-2 ${indexChartTimeframe === tf ? 'text-[#111827] border-[#111827] dark:text-white dark:border-white' : isDark ? 'text-slate-400 border-transparent' : 'text-[#667085] border-transparent'}`}>{tf}</button>)}
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <button type="button" onClick={() => setIndexChartMode('line')} aria-label="Line chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'line' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><ChartLine className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setIndexChartMode('candle')} aria-label="Candlestick chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'candle' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><CandlestickChart className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            )}
            {!optionChainOpen && (liveIndexCandles.length >= 2 ? <LiveChart candles={liveIndexCandles} mode={indexChartMode} isPositive={expandedIndex.change >= 0} currency={expandedIndex.currency} sessionHigh={expandedIndex.high} sessionLow={expandedIndex.low} isDark={isDark} height={190} hideSessionHighLow /> : <div className="h-[190px] flex items-center justify-center text-center px-2"><span className="text-[10px] font-semibold opacity-50">{indexChartLoading ? 'Loading…' : 'Live chart unavailable'}</span></div>)}
          </div>
          {optionChainOpen && <section className={`mx-3 mb-2 rounded-xl border overflow-hidden shrink-0 ${isDark ? 'border-white/10 bg-[#141C2B]' : 'border-[#E6E8EE] bg-white'}`}>
            <div className="px-3 py-2 flex items-center justify-between border-b border-black/5"><span className="text-[11px] font-extrabold">Option Chain · {expandedIndex.shortName}</span><span className="text-[9px] opacity-55">CALL / PUT</span></div>
            <div className="grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] text-[9px] font-bold opacity-65 px-1.5 py-2 text-center"><span>CALL OI</span><span className="text-emerald-600">CALL LTP</span><span>STRIKE</span><span className="text-rose-600">PUT LTP</span><span>PUT OI</span></div>
            {optionChainRows.map(row => <div key={row.strike} className={`grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] items-center text-[9.5px] font-mono px-1.5 py-2 text-center border-t ${isDark ? 'border-white/6' : 'border-black/5'}`}>
              <span className="opacity-65">{row.callOi}</span><div className="flex flex-col items-center gap-1"><b className="text-emerald-600">{expandedIndex.currency}{row.callLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><b>{row.strike}</b><div className="flex flex-col items-center gap-1"><b className="text-rose-600">{expandedIndex.currency}{row.putLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><span className="opacity-65">{row.putOi}</span>
            </div>)}
          </section>}
          <div className="flex flex-col min-w-0 shrink-0 overflow-visible">
            <div className="flex flex-col min-w-0 overflow-visible">
          {/* Live Market Breadth + Filter Chips (no search field) */}
          <div
            className={`px-3 pt-2 pb-1.5 space-y-1.5 border-b shrink-0 ${
              isDark ? 'border-white/8 bg-white/[0.02]' : 'border-black/6 bg-white/55'
            }`}
          >
            {/* Breadth Summary & Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold mb-1 gap-2">
                <span className="text-emerald-600 whitespace-nowrap">
                  {expandedBreadth.adv} Advancing
                </span>
                <span className="opacity-55 font-mono tabular-nums whitespace-nowrap">
                  {expandedBreadth.live} live quotes
                </span>
                <span className="text-rose-600 whitespace-nowrap">
                  {expandedBreadth.dec} Declining
                </span>
              </div>
              <div
                className={`h-1.5 rounded-full overflow-hidden flex ${isDark ? 'bg-white/10' : 'bg-black/8'}`}
                aria-label={`${expandedBreadth.adv} advancing, ${expandedBreadth.flat} unchanged, ${expandedBreadth.dec} declining from ${expandedBreadth.live} live quotes`}
              >
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.advPct}%` }}
                />
                <div
                  className="h-full bg-slate-400/65 transition-all duration-500"
                  style={{ width: `${expandedBreadth.flatPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.decPct}%` }}
                />
              </div>
            </div>

            {/* Filter Chips + Sort Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: `All (${rawExpandedConstituents.length})` },
                    { id: 'gainers', label: `Gainers (${expandedBreadth.adv})` },
                    { id: 'losers', label: `Losers (${expandedBreadth.dec})` },
                    { id: '5x', label: `5x (${expandedBreadth.fiveX})` },
                    { id: 'volume', label: 'Volume Shockers' },
                    { id: 'active', label: 'Most Active' },
                  ] as const
                ).map((chip) => {
                  const active = idxFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setIdxFilter(chip.id)}
                      className={`px-2.5 py-1.5 rounded-full border text-[10.5px] font-bold shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111827] border-[#111827] text-white'
                          : isDark
                          ? 'bg-white/6 border-white/10 text-slate-300 hover:bg-white/10'
                          : 'bg-white border-[#E6E8EE] text-[#475467] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sleek Sort Bar */}
          <div
            className={`flex items-center gap-1 px-3 py-1.5 overflow-x-auto no-scrollbar border-b shrink-0 text-[10px] ${
              isDark ? 'border-white/8 bg-white/[0.015]' : 'border-[#EEF0F4] bg-white'
            }`}
          >
            {(
              [
                { key: 'name', label: 'Name' },
                { key: 'price', label: 'Price' },
                { key: 'changePercent', label: '% Chg' },
                { key: 'volume', label: 'Volume' },
                { key: 'marketCap', label: 'Mkt Cap' },
              ] as { key: SortKey; label: string }[]
            ).map((s) => {
              const active = idxSortKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleIdxSortClick(s.key)}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-0.5 shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#16A34A] text-white'
                      : isDark
                      ? 'text-slate-300 hover:bg-white/8'
                      : 'text-[#4B5563] hover:bg-black/5'
                  }`}
                >
                  <span>{s.label}</span>
                  {active &&
                    (idxSortDir === 'desc' ? (
                      <ArrowDown className="w-2.5 h-2.5" />
                    ) : (
                      <ArrowUp className="w-2.5 h-2.5" />
                    ))}
                </button>
              );
            })}
          </div>

          {/* Constituents list — always populated from the selected index universe */}
          <div className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] border-b shrink-0 ${isDark ? 'border-white/8 text-slate-300' : 'border-[#EEF0F4] text-[#475467]'}`}>
            Stocks in {expandedIndex.shortName} · {expandedConstituents.length}
          </div>
          {/* Full-Height Scrollable Constituent List with Ultra-Thin 4px Scrollbar */}
          <div
            className={`flex-none overflow-visible divide-y pr-0.5 ${
              isDark
                ? 'thin-scrollbar-dark divide-white/6'
                : 'thin-scrollbar divide-black/[0.05]'
            }`}
          >
            {expandedConstituents.length === 0 ? (
              <div className="py-12 text-center text-[12.5px] opacity-60">
                No stocks match your current filter.
              </div>
            ) : (
              expandedConstituents.map((item) => {
                const up = item.change >= 0;
                const mcap = formatMarketCap(item);
                const sparkValues = (item.history ?? []).slice(-16).map((candle) => candle.close).filter((value) => Number.isFinite(value));
                const sparkMin = sparkValues.length ? Math.min(...sparkValues) : 0;
                const sparkMax = sparkValues.length ? Math.max(...sparkValues) : 0;
                const sparkPoints = sparkValues.map((value, index) => `${(index / Math.max(1, sparkValues.length - 1)) * 48},${18 - (sparkMax === sparkMin ? 0.5 : (value - sparkMin) / (sparkMax - sparkMin)) * 16}`).join(' ');
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenInstrument(item.id)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpenInstrument(item.id); }}
                    className={`w-full min-h-[54px] flex items-center gap-1.5 px-3 py-2.5 text-left cursor-pointer transition-colors border-b ${
                      isDark ? 'hover:bg-white/6' : 'hover:bg-white/80'
                    }`}
                  >
                    <div className="flex flex-[1_1_42%] items-center gap-1.5 min-w-0 pr-1">
                      <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={up} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[10px] leading-tight font-extrabold whitespace-nowrap">{item.symbol}</span>
                          {isFiveXEligible(item) && <span className="px-1 py-[0.5px] rounded bg-[#DCFCE7] text-[#15803D] text-[7px] font-extrabold shrink-0">5x</span>}
                        </div>
                        <div className="text-[8px] leading-tight opacity-65 whitespace-normal line-clamp-2" title={item.name}>{item.name}</div>
                      </div>
                    </div>
                    <svg viewBox="0 0 44 18" className="w-[11%] h-[18px] shrink-0" aria-label="Price trend">
                      {sparkPoints && <polyline points={sparkPoints} fill="none" stroke={up ? '#10B981' : '#F43F5E'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
                    </svg>
                    <div className="min-w-0 flex-[0_1_23%] text-right font-mono tabular-nums">
                      <div className="text-[9px] font-bold whitespace-nowrap">{item.currency}{item.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      {idxSortKey === 'marketCap' ? (
                        <div className="mt-0.5 text-[8px] font-semibold opacity-65 whitespace-nowrap">{mcap}</div>
                      ) : (
                        <div className={`mt-0.5 text-[8px] font-extrabold whitespace-nowrap ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? '+' : ''}{item.changePercent.toFixed(2)}%</div>
                      )}
                    </div>
                    {idxSortKey !== 'marketCap' && <div className="flex-[0_1_13%] min-w-0 text-right text-[8px] font-semibold opacity-65 whitespace-nowrap">{item.volume || '—'}</div>}
                    <button type="button" onClick={(event) => { event.stopPropagation(); onToggleWatch(item.id); }} className="w-4 h-6 flex items-center justify-center shrink-0" aria-label="Toggle watchlist">
                      <Star className={`w-3 h-3 ${watchlistIds.includes(item.id) ? "fill-[#B0A024] text-[#B0A024]" : "text-[#9CA3AF]"}`} />
                    </button>
                    <ChevronRight className="w-3 h-3 opacity-40 shrink-0" />
                  </div>
                );
              })
            )}
          </div>
          </div>
          </div>
          </>
          )}
        </div>
      )}
      <>
          {/* Middle Zone: Events Pill (left) + Neutral White Watchlist Pill (right) + Rotating Rocket */}
          <div className={`relative z-10 flex-1 flex flex-col justify-end min-h-[192px] pt-1 pb-0 ${expandedIndex ? "hidden" : ""}`}>
        {/* Enhanced Glossy Events Edge Pill (left) with miniature live calendar date */}
        <button
          type="button"
          onClick={() => onOpenDrawer('events')}
          className={`absolute left-0 top-[10px] z-20 flex flex-col items-center justify-center rounded-r-[26px] pl-3 pr-3.5 py-1.5 min-h-[54px] w-[90px] border border-l-0 hover:translate-x-0.5 active:scale-95 transition-all cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 backdrop-blur-md border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.45)]'
              : 'bg-gradient-to-b from-white via-[#FEFEFB] to-[#F3F3EC] border-white shadow-[0_6px_16px_rgba(13,14,18,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(0,0,0,0.04)]'
          }`}
          aria-label="Open market events calendar"
        >
          {!isDark && (
            <span className="pointer-events-none absolute top-0 left-0 right-2 h-[42%] rounded-r-full bg-gradient-to-b from-white/80 to-transparent" />
          )}
          <div className="relative z-10 w-[30px] h-[24px] rounded-[6px] bg-white border border-black/10 shadow-[0_2px_4px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col items-center group-hover:scale-105 transition-transform">
            <div className="w-full h-[7px] bg-gradient-to-r from-[#E11D48] to-[#F43F5E] flex items-center justify-around px-1">
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
            </div>
            <span className="text-[10px] font-black leading-none text-[#0D0E12] mt-[2px] font-mono tabular-nums">
              23
            </span>
          </div>
          <span
            className={`relative z-10 text-[11px] font-bold tracking-tight mt-1 leading-none ${
              isDark ? 'text-slate-100' : 'text-[#111216]'
            }`}
          >
            Events
          </span>
        </button>

        {/* Modern Frosted-Glass Watchlist Edge Pill (right) */}
        <button
          type="button"
          onClick={() => onOpenDrawer('watchlist')}
          className={`absolute right-0 top-[14px] z-20 h-[48px] flex items-center gap-2 rounded-l-[18px] pl-2.5 pr-4 backdrop-blur-xl border border-r-0 hover:-translate-x-1 active:scale-96 transition-all duration-200 cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 border-white/12 shadow-[0_8px_22px_rgba(0,0,0,0.45)] hover:bg-[#1B2436]'
              : 'bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(232,229,218,0.88)_48%,rgba(255,255,255,0.96))] border-white shadow-[0_10px_26px_rgba(13,14,18,0.16),inset_0_1.5px_0_rgba(255,255,255,1),inset_0_-2px_4px_rgba(120,113,98,0.16)] hover:brightness-105'
          }`}
          aria-label="Open watchlist"
        >
          {!isDark && (
            <>
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/95 via-white/35 to-transparent" />
              <span className="pointer-events-none absolute -top-4 left-5 h-8 w-20 rotate-[-24deg] rounded-full bg-white/55 blur-lg" />
            </>
          )}
          <span
            className={`relative z-10 w-[28px] h-[28px] rounded-full flex items-center justify-center shadow-[0_3px_8px_rgba(13,14,18,0.22)] group-hover:scale-106 transition-transform shrink-0 ${
              isDark ? 'bg-[#F8FAFC] text-[#0B0E14]' : 'bg-[#0D0E12] text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isDark ? 'fill-[#0B0E14]' : 'fill-white'}`} />
            {watchlistCount > 0 && (
              <span className="w-[7px] h-[7px] rounded-full bg-[#22C55E] ring-[1.5px] ring-white absolute -top-0.5 -right-0.5" />
            )}
          </span>
          <div className="relative z-10 flex flex-col items-start leading-none">
            <span
              className={`text-[11px] font-extrabold tracking-[-0.015em] whitespace-nowrap ${
                isDark ? 'text-slate-100' : 'text-[#0D0E12]'
              }`}
            >
              Watchlist
            </span>
            <span
              className={`text-[8.5px] font-semibold font-mono tabular-nums mt-[2px] whitespace-nowrap ${
                isDark ? 'text-slate-400' : 'text-[#6B7280]'
              }`}
            >
              {watchlistCount} saved
            </span>
          </div>
        </button>

        {/* Rotating 3D Paper-Plane Rocket Hero with Live Gain & Tappable Sectors */}
        <div className="flex items-end justify-center flex-1 w-full px-1 pt-1 pb-0.5 min-h-0">
          <RocketPanel
            topSectors={topSectors}
            underperformingSectors={underperformingSectors}
            showArrows={fanOpen}
            onSelectSectorStock={onOpenInstrument}
            onOpenSector={onOpenSector}
            onOpenPositions={() => onOpenDrawer('positions')}
            totalGain={totalGain}
            totalGainPercent={totalGainPercent}
            positionsCount={positionsCount}
            positionRows={rocketPositions}
            currency={currencyGlyph as '₹' | '$'}
            onSquareOffAll={onSquareOffAll}
            boostFire={boostFire}
            compact={fanOpen}
            onboardingMode={onboardingMode}
            onSetOnboardingMode={onSetOnboardingMode}
            onCompleteOnboarding={onCompleteOnboarding}
            onGuestLogin={onGuestLogin}
            userProfile={userProfile}
            isDark={isDark}
          />
        </div>
      </div>

      {/* Bottom Zone: Recently viewed + Dead-Center Glossy Grid Button + Search Bar */}
      <div className="relative z-10 shrink-0 pb-2.5 pt-0">
        {!fanOpen ? (
          <div className="flex flex-col animate-fade-in">
            {/* Volume Shockers strip — positioned cleanly above Recently viewed */}
            {volumeShockers.length > 0 && (
              <div className="mb-2.5">
                <div className="flex items-center justify-between px-4 pb-1">
                  <div className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span
                      className={`text-[11.5px] font-bold ${
                        isDark ? 'text-slate-100' : 'text-[#111216]'
                      }`}
                    >
                      Volume shockers
                    </span>
                  </div>
                  <button type="button" onClick={() => onOpenDrawer('allstocks')} className={`text-[11px] font-medium cursor-pointer ${isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#0F766E]'}`}>Show All</button>
                </div>
                <div className="px-3.5 py-0.5 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-2 w-max">
                    {volumeShockers.map((stk) => {
                      const up = stk.change >= 0;
                      return (
                        <button
                          key={`vol-${stk.id}`}
                          type="button"
                          onClick={() => onOpenInstrument(stk.id)}
                          className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-2xl border shrink-0 cursor-pointer active:scale-95 transition-all ${
                            isDark
                              ? 'bg-[#141C2B]/90 border-white/10 hover:bg-[#1A2438]'
                              : 'bg-white/85 border-black/8 hover:bg-white shadow-[0_2px_8px_rgba(13,14,18,0.06)]'
                          }`}
                        >
                          <StockCircleBadge
                            badgeKey={stk.badgeKey}
                            symbol={stk.symbol}
                            size="sm"
                            isPositive={up}
                          />
                          <div className="text-left leading-tight">
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-[11px] font-extrabold ${
                                  isDark ? 'text-white' : 'text-[#0D0E12]'
                                }`}
                              >
                                {stk.symbol}
                              </span>
                              <span
                                className={`text-[9.5px] font-mono font-bold ${
                                  up ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {up ? '+' : ''}
                                {stk.changePercent.toFixed(1)}%
                              </span>
                            </div>
                            <div
                              className={`text-[9.5px] font-mono tabular-nums font-semibold ${
                                isDark ? 'text-amber-300/90' : 'text-[#9A3412]'
                              }`}
                            >
                              Vol {stk.volume || '—'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Recently viewed header */}
            <div className="flex items-center justify-between px-4 pb-1">
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11.5px] font-semibold underline underline-offset-2 cursor-pointer ${
                  isDark ? 'text-slate-100' : 'text-[#111216]'
                }`}
              >
                Recently viewed
              </button>
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11px] font-medium cursor-pointer ${
                  isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#8E2E42]'
                }`}
              >
                Show all
              </button>
            </div>

            {/* Clean transparent Recently viewed stock circles */}
            <div className="px-3.5 py-1.5 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-3 w-max sm:mx-auto">
                {recentlyViewed.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => onOpenInstrument(stk.id)}
                    className="group relative rounded-full active:scale-90 transition-transform cursor-pointer shrink-0"
                    aria-label={`Open ${stk.shortName} chart and trade`}
                  >
                    <StockCircleBadge
                      badgeKey={stk.badgeKey}
                      symbol={stk.symbol}
                      weight={stk.weight}
                      isPositive={stk.change >= 0}
                      storyRing={true}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Positions Pill | Centered 4-Dot Nav | Orders Pill */}
            <div className="grid grid-cols-3 items-center px-3.5 pt-3 pb-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenDrawer('positions')}
                className={`justify-self-start relative h-[40px] min-w-[112px] px-4 rounded-2xl flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? positionsCount === 0
                      ? 'bg-[#151C2A] border border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                      : totalGain >= 0
                      ? 'bg-[#0F241A] border-[2px] border-[#22C55E] text-[#86EFAC] shadow-[0_4px_14px_rgba(22,163,74,0.3)]'
                      : 'bg-[#2A1216] border-[2px] border-[#F43F5E] text-[#FDA4AF] shadow-[0_4px_14px_rgba(244,63,94,0.3)]'
                    : positionsCount === 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                    : totalGain >= 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#16A34A] text-[#14532D] shadow-[0_4px_12px_rgba(22,163,74,0.22),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(22,163,74,0.08)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#DC2626] text-[#7F1D1D] shadow-[0_4px_12px_rgba(220,38,38,0.24),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(220,38,38,0.08)]'
                }`}
              >
                {positionsCount > 0 && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] overflow-hidden">
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave-slow absolute bottom-0 left-0 w-[200%] h-full opacity-45"
                    >
                      <path
                        d="M0,12 C25,4 75,20 100,12 C125,4 175,20 200,12 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#4ADE80' : '#FB7185'}
                      />
                    </svg>
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave absolute bottom-0 left-0 w-[200%] h-full opacity-65"
                    >
                      <path
                        d="M0,14 C25,21 75,7 100,14 C125,21 175,7 200,14 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#16A34A' : '#DC2626'}
                      />
                    </svg>
                  </div>
                )}
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <Briefcase
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    positionsCount === 0
                      ? isDark
                        ? 'text-slate-300'
                        : 'text-[#3F3F46]'
                      : totalGain >= 0
                      ? isDark
                        ? 'text-[#4ADE80]'
                        : 'text-[#15803D]'
                      : isDark
                      ? 'text-[#FB7185]'
                      : 'text-[#DC2626]'
                  }`}
                />
                <span className="relative z-10">Positions</span>
                {positionsCount > 0 && (
                  <span
                    className={`relative z-10 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0 ${
                      totalGain >= 0 ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                    }`}
                  >
                    {positionsCount}
                  </span>
                )}
              </button>

              {/* Smooth Glossy Sculpted 4-Dot Clover Navigation Button (Long-press to customize color) */}
              <div className="justify-self-center relative">
                {gridColorOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setGridColorOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      className={`absolute bottom-[56px] left-1/2 -translate-x-1/2 z-50 w-[238px] p-3 rounded-2xl border shadow-2xl animate-fade-in ${
                        isDark
                          ? 'bg-[#141C2B] border-white/15 text-slate-100'
                          : 'bg-white border-black/10 text-[#0D0E12]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                          <Palette className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>Button Color</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGridColorOpen(false)}
                          className="p-0.5 rounded-md opacity-60 hover:opacity-100 cursor-pointer"
                          aria-label="Close color picker"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        {GRID_COLOR_SWATCHES.map((swatch) => {
                          const selected = gridBtnColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => applyGridBtnColor(swatch.hex)}
                              title={swatch.label}
                              aria-label={`Set button color to ${swatch.label}`}
                              className={`w-6 h-6 rounded-full cursor-pointer transition-transform active:scale-90 ${
                                selected ? 'ring-2 ring-offset-2 ring-[#0F766E] scale-110' : 'ring-1 ring-black/15'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/8 dark:border-white/10">
                        <label className="flex items-center gap-1.5 text-[10.5px] font-bold cursor-pointer">
                          <input
                            type="color"
                            value={gridBtnColor || (isDark ? '#1A2233' : '#BEB999')}
                            onChange={(e) => applyGridBtnColor(e.target.value)}
                            className="w-6 h-6 rounded-md border-0 p-0 bg-transparent cursor-pointer"
                          />
                          <span>Custom</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            applyGridBtnColor(null);
                            setGridColorOpen(false);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold bg-black/5 hover:bg-black/10 dark:bg-white/10 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onPointerDown={handleGridPointerDown}
                  onPointerMove={handleGridPointerMove}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (longPressFiredRef.current) {
                      longPressFiredRef.current = false;
                      return;
                    }
                    setGridColorOpen(false);
                    onToggleFan(true);
                  }}
                  style={
                    gridBtnColor
                      ? {
                          background: `linear-gradient(145deg, color-mix(in srgb, ${gridBtnColor} 68%, white 32%) 0%, color-mix(in srgb, ${gridBtnColor} 72%, transparent) 100%)`,
                          borderColor: 'rgba(255,255,255,0.72)',
                          boxShadow: '0 8px 20px rgba(13,14,18,0.16), inset 0 1px 0 rgba(255,255,255,0.78)',
                        }
                      : undefined
                  }
                  className={`relative w-[58px] h-[52px] rounded-[18px] active:scale-92 border backdrop-blur-2xl flex items-center justify-center transition-all duration-200 cursor-pointer overflow-hidden group select-none shadow-[0_10px_24px_rgba(13,14,18,0.19),inset_0_1.5px_0_rgba(255,255,255,0.98),inset_0_-2px_4px_rgba(110,100,82,0.16)] ${
                    gridBtnColor
                      ? 'border-white/65'
                      : isDark
                      ? 'bg-slate-100/10 border-white/25'
                      : 'bg-[linear-gradient(145deg,#FFFFFF_0%,#F0EEE7_38%,#DCD8CB_58%,#FFFFFF_100%)] hover:brightness-105 border-white'
                  }`}
                  aria-label="Open trading tools fan menu (long press to change color)"
                  title="Tap for tools · Long-press to change color"
                >
                  <span className="pointer-events-none absolute inset-[1px] rounded-[15px] bg-gradient-to-br from-white/65 via-white/10 to-transparent opacity-90" />
                  <span className="pointer-events-none absolute -top-3 -left-2 h-7 w-14 rotate-[-28deg] rounded-full bg-white/55 blur-md" />
                  {!isDark && <span className="pointer-events-none absolute inset-x-2 bottom-2 h-px bg-gradient-to-r from-transparent via-[#A9A18F]/35 to-transparent" />}
                  <svg
                    viewBox="0 0 28 28"
                    className="relative z-10 w-[22px] h-[22px] group-hover:scale-105 transition-transform"
                    fill={
                      gridBtnColor
                        ? getContrastColor(gridBtnColor)
                        : isDark
                        ? '#F8FAFC'
                        : '#111216'
                    }
                  >
                    <rect x="4.5" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="4.5" y="15.7" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="15.7" width="7.8" height="7.8" rx="3.2" />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDrawer('orders')}
                className={`justify-self-end relative h-[40px] min-w-[104px] px-4 rounded-2xl border flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? 'bg-[#151C2A] border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                }`}
              >
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <ClipboardList className={`relative z-10 w-3.5 h-3.5 shrink-0 ${isDark ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'}`} />
                <span className="relative z-10">Orders</span>
                {openOrdersCount > 0 && (
                  <span className="relative z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-[#2563EB] text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0">
                    {openOrdersCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Enhanced Interactive 5-Petal Radial Fan with Single Non-Overlapping Label on Hover */
          <div className="relative h-[160px] w-full flex flex-col items-center justify-end pb-0.5 select-none">
            <div
              className="relative w-[348px] h-[156px]"
              onMouseLeave={() => setSelectedFanId(null)}
            >
              {fanItems.map(({ id, label, shortLabel, angle, delayMs, tint, accentRing, Icon }) => {
                const isSelected = selectedFanId === id;
                const hasSelection = selectedFanId !== null;
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseEnter={() => setSelectedFanId(id)}
                    onFocus={() => setSelectedFanId(id)}
                    onBlur={() => setSelectedFanId((curr) => (curr === id ? null : curr))}
                    onClick={() => onOpenDrawer(id)}
                    style={
                      {
                        '--petal-deg': `${angle}deg`,
                        transform: `rotate(${angle}deg) ${
                          isSelected ? 'scale(1.12)' : hasSelection ? 'scale(0.84)' : 'scale(1)'
                        }`,
                        animationDelay: `${delayMs}ms`,
                        left: '50%',
                        bottom: '22px',
                        marginLeft: isSelected ? '-38px' : hasSelection ? '-23px' : '-26px',
                        transformOrigin: '50% 100%',
                      } as React.CSSProperties
                    }
                    className={`fan-petal-item group absolute flex flex-col items-center justify-start cursor-pointer focus:outline-none transition-all duration-300 ease-[cubic-bezier(0.22,1.3,0.36,1)] ${
                      isSelected
                        ? 'z-30 w-[76px] h-[156px] pt-2 opacity-100'
                        : hasSelection
                        ? 'z-10 w-[46px] h-[106px] pt-1 opacity-55 hover:opacity-85'
                        : 'z-10 w-[52px] h-[126px] pt-1.5 opacity-100 hover:h-[136px]'
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    <span
                      className={`absolute inset-0 bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? 'opacity-100 shadow-[0_12px_28px_rgba(13,14,18,0.22)]'
                          : 'opacity-95 shadow-[0_3px_10px_rgba(13,14,18,0.08)] group-hover:brightness-95'
                      }`}
                      style={{
                        clipPath: 'polygon(50% 100%, 4% 22%, 18% 4%, 50% 0%, 82% 4%, 96% 22%)',
                        borderRadius: isSelected ? '38px 38px 8px 8px' : '26px 26px 6px 6px',
                      }}
                    />
                    <span
                      className={`absolute top-0 left-0 rounded-full bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? `w-[76px] h-[76px] opacity-100 ring-[3px] ${accentRing} shadow-[0_8px_20px_rgba(13,14,18,0.18)]`
                          : hasSelection
                          ? 'w-[46px] h-[46px] opacity-90 shadow-xs'
                          : 'w-[52px] h-[52px] opacity-95 shadow-xs'
                      }`}
                    />
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-10 rounded-full shadow-sm ring-1 ring-black/6 bg-white flex items-center justify-center transition-all duration-300 ${
                        isSelected
                          ? 'w-[60px] h-[60px] scale-105 shadow-lg'
                          : hasSelection
                          ? 'w-[34px] h-[34px]'
                          : 'w-[38px] h-[38px] group-hover:scale-108 group-active:scale-95'
                      }`}
                    >
                      <Icon />
                    </span>
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-20 mt-1 rounded-full whitespace-nowrap leading-none transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#111216] text-white text-[9.5px] font-extrabold px-2 py-[3px] shadow-md'
                          : hasSelection
                          ? 'opacity-0 pointer-events-none'
                          : 'bg-white/92 text-[#111216] text-[7.5px] font-bold px-1.5 py-[2px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}

              {/* Center Glossy White Circle X Close Button */}
              <button
                type="button"
                onClick={() => onToggleFan(false)}
                className={`absolute left-1/2 -translate-x-1/2 bottom-[2px] z-40 w-[46px] h-[46px] rounded-full border flex items-center justify-center hover:brightness-98 active:scale-90 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#1A2233] border-white/15 text-slate-100 shadow-[0_8px_20px_rgba(0,0,0,0.5)]'
                    : 'bg-gradient-to-b from-white to-[#F1F1EB] border-white text-[#0D0E12] shadow-[0_6px_14px_rgba(0,0,0,0.14),inset_0_1.5px_1px_rgba(255,255,255,0.9)]'
                }`}
                aria-label="Close tools menu"
              >
                <X className="w-5.5 h-5.5 stroke-[2.2]" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Bar: Hamburger Menu (≡) + Search Capsule + Glowing Cobalt Ring Orb */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 pt-1 pb-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDrawer('menu')}
            className={`w-[36px] h-[38px] rounded-xl flex items-center justify-center shrink-0 active:scale-90 transition-all cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
            }`}
            aria-label="Open menu"
          >
            <svg viewBox="0 0 28 20" className="w-[24px] h-[17px]" fill="none">
              <line x1="2" y1="3" x2="26" y2="3" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="10" x2="26" y2="10" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="17" x2="26" y2="17" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('search')}
            className={`flex-1 h-[38px] rounded-full border px-3.5 flex items-center justify-center transition-colors cursor-pointer min-w-0 ${
              isDark
                ? 'bg-[#151C2A] border-white/15 hover:bg-[#1C2538]'
                : 'bg-[#F9F9F4] border-[#9E9F93] shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] hover:bg-white'
            }`}
            aria-label={`Search ${activeAsset}`}
          >
            <span className={`text-[14px] font-normal tracking-[-0.01em] truncate ${isDark ? 'text-slate-200' : 'text-[#0D0E12]'}`}>
              {activeAsset === 'Crypto'
                ? 'Search crypto coins & tokens'
                : activeAsset === 'US Stocks'
                ? 'Search US stocks & tech'
                : activeAsset === 'MF/ETF'
                ? "Search MF's, ETF's & Bonds"
                : 'Search For stocks,ipo &'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('quicktrade')}
            className="ace-blue-orb w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 relative active:scale-90 transition-transform cursor-pointer"
            aria-label="Instant quick trade pad"
          >
            <span className="animate-orb-ring w-[22px] h-[22px] rounded-full border-[2px] border-[#3B82F6] shadow-[0_0_8px_#2563EB,inset_0_0_6px_#60A5FA] block" />
          </button>
        </div>

        <div className="h-[env(safe-area-inset-bottom,2px)]" />
      </div>
      </>
    </div>
  );
};
 : '₹';
  const cryptoCircleIds = ['cry-btc', 'cry-eth', 'cry-sol', 'cry-xrp', 'cry-usdt'];
  const cryptoCircleInstruments = cryptoCircleIds.map((id) => assetInstruments?.find((item) => item.id === id)).filter((item): item is Instrument => Boolean(item));

  const getContrastColor = (hex: string): string => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#111216';
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.56 ? '#111216' : '#FFFFFF';
  };

  const applyGridBtnColor = (hex: string | null) => {
    setGridBtnColor(hex);
    try {
      if (hex) localStorage.setItem(GRID_BTN_STORAGE_KEY, hex);
      else localStorage.removeItem(GRID_BTN_STORAGE_KEY);
    } catch {
      // Ignore storage quota issues
    }
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setGridColorOpen(true);
    }, 450);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  useEffect(() => {
    return () => clearLongPress();
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    setExpandedIndexId(null);
    setIndexPanelCollapsed(false);
    setIdxFilter('all');
  }, [activeAsset]);

  useEffect(() => {
    if (!expandedIndexId) {
      setIdxFilter('all');
    }
  }, [expandedIndexId]);

  useEffect(() => {
    if (!fanOpen) setSelectedFanId(null);
  }, [fanOpen, activeAsset]);

  const expandedIndex = useMemo(
    () =>
      isStocksAsset && expandedIndexId
        ? indices.find((i) => i.id === expandedIndexId) ?? null
        : null,
    [isStocksAsset, expandedIndexId, indices],
  );

  const rawExpandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const universe = assetInstruments.filter((item) => item.assetClass === activeAsset);
    if (universe.length === 0) return [];
    return getIndexConstituents(expandedIndex, universe);
  }, [expandedIndex, assetInstruments, activeAsset]);

  useEffect(() => {
    if (!expandedIndex) {
      setLiveIndexCandles([]);
      setIndexChartLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const load = async () => {
      setIndexChartLoading(true);
      try {
        const candles = await fetchLiveChart(getYahooSymbol(expandedIndex), indexChartTimeframe, controller.signal);
        if (!cancelled && !controller.signal.aborted) setLiveIndexCandles(candles.length >= 2 ? candles : []);
      } finally {
        if (!cancelled && !controller.signal.aborted) setIndexChartLoading(false);
      }
    };
    void load();
    const refresh = window.setInterval(() => { void load(); }, 30000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [expandedIndex?.id, indexChartTimeframe]);

  const expandedBreadth = useMemo(() => {
    let adv = 0;
    let dec = 0;
    let flat = 0;
    let live = 0;
    let fiveX = 0;

    for (const item of rawExpandedConstituents) {
      if (isFiveXEligible(item)) fiveX += 1;
      // Only count verified, current quotes in market breadth.
      if (!item.isLive) continue;
      live += 1;
      if (item.changePercent > 0) adv += 1;
      else if (item.changePercent < 0) dec += 1;
      else flat += 1;
    }

    const total = live || 1;
    return {
      adv,
      dec,
      flat,
      live,
      fiveX,
      advPct: (adv / total) * 100,
      flatPct: (flat / total) * 100,
      decPct: (dec / total) * 100,
    };
  }, [rawExpandedConstituents]);

  const optionChainRows = useMemo(
    () => expandedIndex ? buildOptionChain(expandedIndex.price) : [],
    [expandedIndex?.id, expandedIndex?.price],
  );
  const optionChainPcr = useMemo(() => {
    const callOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.callOi) || 0), 0);
    const putOi = optionChainRows.reduce((sum, row) => sum + (Number.parseFloat(row.putOi) || 0), 0);
    return { ratio: callOi > 0 ? putOi / callOi : 0, putShare: putOi + callOi > 0 ? (putOi / (putOi + callOi)) * 100 : 50 };
  }, [optionChainRows]);

  const expandedConstituents = useMemo(() => {
    if (!expandedIndex) return [];
    const filtered = rawExpandedConstituents.filter((item) => {
      if (idxFilter === 'gainers' && (!item.isLive || item.changePercent <= 0)) return false;
      if (idxFilter === 'losers' && (!item.isLive || item.changePercent >= 0)) return false;
      if (idxFilter === '5x' && !isFiveXEligible(item)) return false;
      if (idxFilter === 'volume' && parseVolumeValue(item.volume) < 1) return false;
      if (idxFilter === 'active' && !item.isLive) return false;
      return true;
    });
    return sortInstruments(filtered, idxSortKey, idxSortDir);
  }, [expandedIndex, rawExpandedConstituents, idxFilter, idxSortKey, idxSortDir]);

  const volumeShockers = useMemo(() => {
    const pool = assetInstruments.filter((item) => item.assetClass !== 'Index');
    const source = pool.length > 0 ? pool : recentlyViewed;
    return [...source]
      .sort((a, b) => parseVolumeValue(b.volume) - parseVolumeValue(a.volume))
      .slice(0, 8);
  }, [assetInstruments, recentlyViewed]);

  const handleIdxSortClick = (key: SortKey) => {
    if (idxSortKey === key) setIdxSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setIdxSortKey(key);
      setIdxSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const fanItems = FAN_ITEMS_BY_ASSET[activeAsset] ?? FAN_ITEMS_BY_ASSET.Stocks;

  return (
    <div
      className={`relative w-full h-full min-h-0 flex flex-col ${expandedIndex ? "justify-start overflow-y-auto" : "justify-between overflow-hidden"} animate-screen-enter transition-colors duration-300 ${
        isDark ? 'bg-[#0B0E14] text-slate-100' : expandedIndex ? 'bg-white text-[#0D0E12]' : 'bg-[#EDEFD9] text-[#0D0E12]'
      }`}
    >
      {/* Subtle Smooth Background Artwork */}
      <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${expandedIndex ? 'hidden' : ''}`} aria-hidden="true">
        {isDark ? (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.07] invert blur-[0.6px]"
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,189,248,0.12)_0%,rgba(16,185,129,0.06)_30%,rgba(11,14,20,0.92)_68%,#07090D_100%)]" />
          </>
        ) : (
          <>
            <img
              src="/assets/aistudio/image_d58afaf8.png"
              alt=""
              className="w-full h-full object-cover object-[50%_78%] scale-[1.18] translate-y-[6%] opacity-[0.12] mix-blend-multiply blur-[0.4px]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(237,239,217,0.99)_0%,rgba(237,239,217,0.82)_24%,rgba(237,239,217,0.42)_54%,rgba(237,239,217,0.66)_84%,rgba(237,239,217,0.96)_100%)]" />
          </>
        )}
      </div>

      {/* Top Zone: Non-overlapping 3-Column Header + Live Indices Story Rings */}
      <div className="relative z-10 shrink-0">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-3.5 pt-[max(env(safe-area-inset-top,8px),8px)] pb-0.5 min-h-[54px]">
          {/* Left: Ace Wordmark + Crypto Dark Mode ON/OFF pill */}
          <div className="flex items-center gap-1.5 min-w-0 justify-self-start">
            <button
              type="button"
              onClick={onGoToAssets}
              className="flex items-center min-h-[40px] cursor-pointer active:opacity-75 transition-opacity shrink-0"
              aria-label="Switch asset class"
            >
              <AceWordmark size="sm" dark={isDark} />
            </button>

            {activeAsset === 'Crypto' && onToggleCryptoDark && (
              <button
                type="button"
                onClick={onToggleCryptoDark}
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Switch Crypto to light theme' : 'Switch Crypto to dark theme'}
                className={`h-[26px] pl-1 pr-1.5 rounded-full flex items-center gap-1 border text-[9px] font-extrabold tracking-tight shrink-0 cursor-pointer transition-all active:scale-95 ${
                  isDark
                    ? 'bg-[#161E2E] border-white/15 text-[#FACC15] shadow-[0_2px_8px_rgba(0,0,0,0.4)]'
                    : 'bg-white/90 border-black/12 text-[#1E293B] shadow-xs'
                }`}
              >
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                    isDark ? 'bg-[#FACC15]/15 text-[#FACC15]' : 'bg-[#0F172A] text-white'
                  }`}
                >
                  {isDark ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
                </span>
                <span className="leading-none">{isDark ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          {/* Center: AceCrest (strictly isolated center column — never overlaps logo or buttons) */}
          <button
            type="button"
            onClick={onGoToAssets}
            className="justify-self-center flex items-center justify-center min-h-[42px] min-w-[40px] px-1 cursor-pointer active:scale-95 transition-transform shrink-0"
            aria-label="Ace it home emblem"
          >
            <AceCrest
              className="w-[34px] h-[44px]"
              dark={isDark}
            />
          </button>

          {/* Right: Cool Sculpted Funds Badge + PAN/Mail Person Profile Avatar */}
          <div className="flex items-center gap-2 shrink-0 justify-self-end">
            <button
              type="button"
              onClick={() => onOpenDrawer('funds')}
              className={`relative w-[34px] h-[34px] rounded-[11px] flex items-center justify-center cursor-pointer active:scale-90 transition-all border ${
                isDark
                  ? 'bg-gradient-to-br from-[#0F766E] via-[#059669] to-[#064E3B] border-[#34D399]/40 shadow-[0_4px_14px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.3)]'
                  : 'bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#0F766E] border-white/50 shadow-[0_4px_12px_rgba(13,14,18,0.2),inset_0_1px_0_rgba(255,255,255,0.25)]'
              }`}
              aria-label="Funds and wallet"
              title="Funds & Margin"
            >
              <svg viewBox="0 0 28 28" className="w-[21px] h-[21px]" fill="none">
                <rect x="3" y="7" width="22" height="16" rx="4.5" stroke="#ECFDF5" strokeWidth="1.8" />
                <path d="M5 7.5 L18.5 3.5 C19.8 3.1 21 4.1 21 5.4 V7" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="17.5" y="12.2" width="7.5" height="5.6" rx="2.4" fill="#34D399" />
                <circle cx="20.4" cy="15" r="1.1" fill="#064E3B" />
                <text
                  x="11"
                  y="19"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily="var(--font-mono)"
                >
                  {currencyGlyph}
                </text>
              </svg>
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4ADE80] ring-[1.5px] ring-white/90" />
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer('profile')}
              className={`relative w-[34px] h-[34px] rounded-full p-[2px] flex items-center justify-center cursor-pointer active:scale-90 transition-all ${
                avatarUrl
                  ? 'bg-gradient-to-br from-[#16A34A] via-[#38BDF8] to-[#0F766E] shadow-[0_3px_10px_rgba(22,163,74,0.28)]'
                  : isDark
                  ? 'bg-white/15 ring-1 ring-white/25'
                  : 'bg-white shadow-[0_2px_6px_rgba(0,0,0,0.1)] ring-1 ring-black/8'
              }`}
              aria-label="Account profile"
              title={userProfile?.email || userProfile?.fullName || 'Account profile'}
            >
              <div
                className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
                  isDark ? 'bg-[#161D2B]' : 'bg-white'
                }`}
              >
                {avatarUrl && !avatarFailed ? (
                  <img
                    src={avatarUrl}
                    alt={userProfile?.fullName || 'Profile'}
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : userProfile && userProfile.authMethod !== 'guest' ? (
                  <span className="text-[10.5px] font-extrabold text-[#0F766E]">
                    {initials}
                  </span>
                ) : (
                  <User
                    className={`w-[17px] h-[17px] translate-y-[1.5px] ${
                      isDark ? 'text-slate-200 fill-slate-200' : 'text-[#0D0E12] fill-[#0D0E12]'
                    }`}
                  />
                )}
              </div>
              {avatarUrl && (
                <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-[1.5px] ring-white" />
              )}
            </button>
          </div>
        </header>

        {/* Crypto goes straight to its market screen; no constituent/index selector. */}
        {activeAsset !== 'Crypto' && (
        <>
        {/* Connected index selector — circle taps switch the panel below */}
        <div className="w-full pt-3 pb-1.5">
          <div className="relative w-full max-w-[390px] mx-auto px-2">
            <div className="relative z-10 flex items-start gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar px-1 pt-3 pb-2 touch-pan-x">
              {[...indices].sort((a, b) => ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(a.id) - ['idx-nifty50','idx-banknifty','idx-sensex','idx-finnifty','idx-midcap'].indexOf(b.id)).map((idx) => {
                const isUp = idx.change >= 0;
                const isExpanded = expandedIndexId === idx.id;
                return (
                  <div key={idx.id} className="w-[82px] shrink-0 snap-center flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isStocksAsset) {
                          setExpandedIndexId((current) => {
                            const next = current === idx.id ? null : idx.id;
                            setIndexPanelCollapsed(false);
                            return next;
                          });
                          setIdxFilter('all');
                        } else {
                          onOpenInstrument(idx.id);
                        }
                      }}
                      className={`relative w-full max-w-[76px] aspect-square rounded-full p-[3px] cursor-pointer active:scale-95 transition-all duration-200 ${isExpanded
                        ? isUp
                          ? 'bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#047857] ring-2 ring-emerald-400/70 shadow-[0_5px_16px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-br from-[#FB7185] via-[#E11D48] to-[#9F1239] ring-2 ring-rose-400/70 shadow-[0_5px_16px_rgba(225,29,72,0.35)]'
                        : isUp
                        ? 'bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#15803D] shadow-[0_3px_10px_rgba(22,163,74,0.24)]'
                        : 'bg-gradient-to-br from-[#F43F5E] via-[#DC2626] to-[#B91C1C] shadow-[0_3px_10px_rgba(220,38,38,0.22)]'
                      }`}
                      aria-label={isStocksAsset ? `Show ${idx.shortName} constituents` : `Open ${idx.shortName} chart`}
                      aria-pressed={isExpanded}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-white shadow-inner">
                        <IndexBadge instrument={idx} />
                      </div>
                    </button>
                    <span className={`h-[3px] w-8 rounded-full transition-all duration-200 ${isExpanded ? (isUp ? 'bg-emerald-500' : 'bg-rose-500') : 'bg-transparent'}`} />

                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {actionContent}

      {/* Full-screen Index Constituents Panel (Stocks ONLY) */}
      {expandedIndex && (
        <div
          className={`absolute z-20 left-2.5 right-2.5 top-[178px] bottom-0 min-h-0 flex flex-col rounded-t-2xl rounded-b-none border border-b-0 shadow-2xl overflow-y-auto overflow-x-hidden animate-fade-in backdrop-blur-md ${
            isDark
              ? 'bg-[#0F1522] border-white/12 text-slate-100'
              : 'bg-white border-[#E8EAF0] text-[#101828]'
          }`}
        >
          <button type="button" onClick={() => setIndexPanelCollapsed((v) => !v)} aria-label={indexPanelCollapsed ? "Expand index overview" : "Collapse index overview"} title={indexPanelCollapsed ? "Expand panel" : "Collapse panel"} className={`sticky top-0 z-40 self-center -mb-2 w-9 h-4 rounded-b-lg flex items-center justify-center border border-t-0 ${isDark ? 'bg-[#0F1522] border-white/15 text-slate-300' : 'bg-white border-[#E8EAF0] text-slate-500'}`}><ChevronDown className={`w-3 h-3 transition-transform ${indexPanelCollapsed ? "rotate-180" : "rotate-0"}`} /></button>
          <div className={`sticky top-0 z-30 px-3 pt-2 pb-2 border-b shrink-0 ${isDark ? 'bg-[#0F1522] border-white/10' : 'bg-white border-[#E8EAF0]'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-x-2.5 gap-y-0.5 whitespace-nowrap overflow-hidden">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.08em] opacity-90 shrink-0"><span className="w-2 h-2 rounded-full bg-rose-600 shadow-[0_0_0_2px_rgba(220,38,38,0.12)]" />INDEX OVERVIEW</span>
                  <span className="inline-flex flex-col items-start leading-none shrink-0">
                    <span className="text-[10.5px] font-extrabold font-mono tabular-nums">{expandedIndex.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    <span className={`mt-0.5 text-[8px] font-mono tabular-nums font-bold ${expandedIndex.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{expandedIndex.change >= 0 ? '+' : ''}{expandedIndex.change.toFixed(2)}</span>
                  </span>
                  <span className={`text-[9px] font-mono tabular-nums font-bold shrink-0 ${expandedIndex.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>({expandedIndex.changePercent >= 0 ? '+' : ''}{expandedIndex.changePercent.toFixed(2)}%)</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => onOpenInstrument(expandedIndex.id)} className="h-8 px-3 rounded-lg bg-gradient-to-br from-[#0B8D61] to-[#047857] text-white text-[10px] font-extrabold shadow-[0_3px_9px_rgba(5,150,105,0.22)] active:scale-[0.97]">Trade</button>
                <button type="button" onClick={() => setOptionChainOpen(v => !v)} className={`text-[9px] font-bold whitespace-nowrap ${optionChainOpen ? 'text-emerald-600' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>{optionChainOpen ? 'Hide chain' : 'Option Chain'}</button>
                <button type="button" onClick={() => { setExpandedIndexId(null); setOptionChainOpen(false); }} className={`text-[9px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`} aria-label="Close index overview">Close</button>
              </div>
            </div>
          </div>
          {!indexPanelCollapsed && (
          <>
          <div className={`mx-3 mt-1 mb-1 rounded-lg px-2.5 py-2 ${isDark ? 'bg-white/[0.04]' : 'bg-[#F8FAFC]'}`}>
            {optionChainOpen ? (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">PUT</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-emerald-100 flex">
                  <div className="h-full bg-rose-500" style={{ width: `${optionChainPcr.putShare}%` }} />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">CALL</span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">P/C {optionChainPcr.ratio.toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[9px] font-extrabold">
                <span className="text-rose-600 shrink-0">BEARISH</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-rose-100 flex">
                  <div className="h-full bg-rose-600 flex-1" />
                  <div className="h-full bg-emerald-500 flex-1" />
                </div>
                <span className="text-emerald-600 shrink-0">BULLISH</span>
              </div>
            )}
          </div>
          <div className="min-w-0 shrink-0 px-3 pt-1 pb-1">
            {!optionChainOpen && (
              <div className="w-full mb-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2.5 whitespace-nowrap">
                  {(['1m', '5m', '15m', '1H', '1D'] as const).map(tf => <button key={tf} type="button" onClick={() => setIndexChartTimeframe(tf)} className={`shrink-0 py-1 text-[10px] font-bold border-b-2 ${indexChartTimeframe === tf ? 'text-[#111827] border-[#111827] dark:text-white dark:border-white' : isDark ? 'text-slate-400 border-transparent' : 'text-[#667085] border-transparent'}`}>{tf}</button>)}
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <button type="button" onClick={() => setIndexChartMode('line')} aria-label="Line chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'line' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><ChartLine className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setIndexChartMode('candle')} aria-label="Candlestick chart" className={`w-6 h-6 flex items-center justify-center rounded ${indexChartMode === 'candle' ? 'bg-[#111827] text-white' : 'opacity-60'}`}><CandlestickChart className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            )}
            {!optionChainOpen && (liveIndexCandles.length >= 2 ? <LiveChart candles={liveIndexCandles} mode={indexChartMode} isPositive={expandedIndex.change >= 0} currency={expandedIndex.currency} sessionHigh={expandedIndex.high} sessionLow={expandedIndex.low} isDark={isDark} height={190} hideSessionHighLow /> : <div className="h-[190px] flex items-center justify-center text-center px-2"><span className="text-[10px] font-semibold opacity-50">{indexChartLoading ? 'Loading…' : 'Live chart unavailable'}</span></div>)}
          </div>
          {optionChainOpen && <section className={`mx-3 mb-2 rounded-xl border overflow-hidden shrink-0 ${isDark ? 'border-white/10 bg-[#141C2B]' : 'border-[#E6E8EE] bg-white'}`}>
            <div className="px-3 py-2 flex items-center justify-between border-b border-black/5"><span className="text-[11px] font-extrabold">Option Chain · {expandedIndex.shortName}</span><span className="text-[9px] opacity-55">CALL / PUT</span></div>
            <div className="grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] text-[9px] font-bold opacity-65 px-1.5 py-2 text-center"><span>CALL OI</span><span className="text-emerald-600">CALL LTP</span><span>STRIKE</span><span className="text-rose-600">PUT LTP</span><span>PUT OI</span></div>
            {optionChainRows.map(row => <div key={row.strike} className={`grid grid-cols-[0.8fr_1fr_0.9fr_1fr_0.8fr] items-center text-[9.5px] font-mono px-1.5 py-2 text-center border-t ${isDark ? 'border-white/6' : 'border-black/5'}`}>
              <span className="opacity-65">{row.callOi}</span><div className="flex flex-col items-center gap-1"><b className="text-emerald-600">{expandedIndex.currency}{row.callLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><b>{row.strike}</b><div className="flex flex-col items-center gap-1"><b className="text-rose-600">{expandedIndex.currency}{row.putLtp.toFixed(1)}</b><div className="flex gap-1"><button onClick={() => onQuickTrade(expandedIndex.id,'BUY',25)} className="rounded bg-emerald-600 px-1.5 py-0.5 text-[8px] text-white">Buy</button><button onClick={() => onQuickTrade(expandedIndex.id,'SELL',25)} className="rounded bg-rose-600 px-1.5 py-0.5 text-[8px] text-white">Sell</button></div></div><span className="opacity-65">{row.putOi}</span>
            </div>)}
          </section>}
          <div className="flex flex-col min-w-0 shrink-0 overflow-visible">
            <div className="flex flex-col min-w-0 overflow-visible">
          {/* Live Market Breadth + Filter Chips (no search field) */}
          <div
            className={`px-3 pt-2 pb-1.5 space-y-1.5 border-b shrink-0 ${
              isDark ? 'border-white/8 bg-white/[0.02]' : 'border-black/6 bg-white/55'
            }`}
          >
            {/* Breadth Summary & Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold mb-1 gap-2">
                <span className="text-emerald-600 whitespace-nowrap">
                  {expandedBreadth.adv} Advancing
                </span>
                <span className="opacity-55 font-mono tabular-nums whitespace-nowrap">
                  {expandedBreadth.live} live quotes
                </span>
                <span className="text-rose-600 whitespace-nowrap">
                  {expandedBreadth.dec} Declining
                </span>
              </div>
              <div
                className={`h-1.5 rounded-full overflow-hidden flex ${isDark ? 'bg-white/10' : 'bg-black/8'}`}
                aria-label={`${expandedBreadth.adv} advancing, ${expandedBreadth.flat} unchanged, ${expandedBreadth.dec} declining from ${expandedBreadth.live} live quotes`}
              >
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.advPct}%` }}
                />
                <div
                  className="h-full bg-slate-400/65 transition-all duration-500"
                  style={{ width: `${expandedBreadth.flatPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all duration-500"
                  style={{ width: `${expandedBreadth.decPct}%` }}
                />
              </div>
            </div>

            {/* Filter Chips + Sort Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: `All (${rawExpandedConstituents.length})` },
                    { id: 'gainers', label: `Gainers (${expandedBreadth.adv})` },
                    { id: 'losers', label: `Losers (${expandedBreadth.dec})` },
                    { id: '5x', label: `5x (${expandedBreadth.fiveX})` },
                    { id: 'volume', label: 'Volume Shockers' },
                    { id: 'active', label: 'Most Active' },
                  ] as const
                ).map((chip) => {
                  const active = idxFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setIdxFilter(chip.id)}
                      className={`px-2.5 py-1.5 rounded-full border text-[10.5px] font-bold shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111827] border-[#111827] text-white'
                          : isDark
                          ? 'bg-white/6 border-white/10 text-slate-300 hover:bg-white/10'
                          : 'bg-white border-[#E6E8EE] text-[#475467] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sleek Sort Bar */}
          <div
            className={`flex items-center gap-1 px-3 py-1.5 overflow-x-auto no-scrollbar border-b shrink-0 text-[10px] ${
              isDark ? 'border-white/8 bg-white/[0.015]' : 'border-[#EEF0F4] bg-white'
            }`}
          >
            {(
              [
                { key: 'name', label: 'Name' },
                { key: 'price', label: 'Price' },
                { key: 'changePercent', label: '% Chg' },
                { key: 'volume', label: 'Volume' },
                { key: 'marketCap', label: 'Mkt Cap' },
              ] as { key: SortKey; label: string }[]
            ).map((s) => {
              const active = idxSortKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleIdxSortClick(s.key)}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-0.5 shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#16A34A] text-white'
                      : isDark
                      ? 'text-slate-300 hover:bg-white/8'
                      : 'text-[#4B5563] hover:bg-black/5'
                  }`}
                >
                  <span>{s.label}</span>
                  {active &&
                    (idxSortDir === 'desc' ? (
                      <ArrowDown className="w-2.5 h-2.5" />
                    ) : (
                      <ArrowUp className="w-2.5 h-2.5" />
                    ))}
                </button>
              );
            })}
          </div>

          {/* Constituents list — always populated from the selected index universe */}
          <div className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] border-b shrink-0 ${isDark ? 'border-white/8 text-slate-300' : 'border-[#EEF0F4] text-[#475467]'}`}>
            Stocks in {expandedIndex.shortName} · {expandedConstituents.length}
          </div>
          {/* Full-Height Scrollable Constituent List with Ultra-Thin 4px Scrollbar */}
          <div
            className={`flex-none overflow-visible divide-y pr-0.5 ${
              isDark
                ? 'thin-scrollbar-dark divide-white/6'
                : 'thin-scrollbar divide-black/[0.05]'
            }`}
          >
            {expandedConstituents.length === 0 ? (
              <div className="py-12 text-center text-[12.5px] opacity-60">
                No stocks match your current filter.
              </div>
            ) : (
              expandedConstituents.map((item) => {
                const up = item.change >= 0;
                const mcap = formatMarketCap(item);
                const sparkValues = (item.history ?? []).slice(-16).map((candle) => candle.close).filter((value) => Number.isFinite(value));
                const sparkMin = sparkValues.length ? Math.min(...sparkValues) : 0;
                const sparkMax = sparkValues.length ? Math.max(...sparkValues) : 0;
                const sparkPoints = sparkValues.map((value, index) => `${(index / Math.max(1, sparkValues.length - 1)) * 48},${18 - (sparkMax === sparkMin ? 0.5 : (value - sparkMin) / (sparkMax - sparkMin)) * 16}`).join(' ');
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenInstrument(item.id)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpenInstrument(item.id); }}
                    className={`w-full min-h-[54px] flex items-center gap-1.5 px-3 py-2.5 text-left cursor-pointer transition-colors border-b ${
                      isDark ? 'hover:bg-white/6' : 'hover:bg-white/80'
                    }`}
                  >
                    <div className="flex flex-[1_1_42%] items-center gap-1.5 min-w-0 pr-1">
                      <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={up} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[10px] leading-tight font-extrabold whitespace-nowrap">{item.symbol}</span>
                          {isFiveXEligible(item) && <span className="px-1 py-[0.5px] rounded bg-[#DCFCE7] text-[#15803D] text-[7px] font-extrabold shrink-0">5x</span>}
                        </div>
                        <div className="text-[8px] leading-tight opacity-65 whitespace-normal line-clamp-2" title={item.name}>{item.name}</div>
                      </div>
                    </div>
                    <svg viewBox="0 0 44 18" className="w-[11%] h-[18px] shrink-0" aria-label="Price trend">
                      {sparkPoints && <polyline points={sparkPoints} fill="none" stroke={up ? '#10B981' : '#F43F5E'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
                    </svg>
                    <div className="min-w-0 flex-[0_1_23%] text-right font-mono tabular-nums">
                      <div className="text-[9px] font-bold whitespace-nowrap">{item.currency}{item.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      {idxSortKey === 'marketCap' ? <div className="mt-0.5 text-[8px] font-semibold opacity-65 whitespace-nowrap">{mcap}</div> : <div className={`mt-0.5 text-[8px] font-extrabold whitespace-nowrap ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? '+' : ''}{item.changePercent.toFixed(2)}%</div>}
                    </div>
                    {idxSortKey !== 'marketCap' && <div className="flex-[0_1_13%] min-w-0 text-right text-[8px] font-semibold opacity-65 whitespace-nowrap">{item.volume || '—'}</div>}
                    <button type="button" onClick={(event) => { event.stopPropagation(); onToggleWatch(item.id); }} className="w-4 h-6 flex items-center justify-center shrink-0" aria-label="Toggle watchlist">
                      <Star className={`w-3 h-3 ${watchlistIds.includes(item.id) ? "fill-[#B0A024] text-[#B0A024]" : "text-[#9CA3AF]"}`} />
                    </button>
                    <ChevronRight className="w-3 h-3 opacity-40 shrink-0" />
                  </div>
                );
              })
            )}
          </div>
          </div>
          </div>
          </>
          )}
        </div>
      )}
      <>
          {/* Middle Zone: Events Pill (left) + Neutral White Watchlist Pill (right) + Rotating Rocket */}
          <div className={`relative z-10 flex-1 flex flex-col justify-end min-h-[192px] pt-1 pb-0 ${expandedIndex ? "hidden" : ""}`}>
        {/* Enhanced Glossy Events Edge Pill (left) with miniature live calendar date */}
        <button
          type="button"
          onClick={() => onOpenDrawer('events')}
          className={`absolute left-0 top-[10px] z-20 flex flex-col items-center justify-center rounded-r-[26px] pl-3 pr-3.5 py-1.5 min-h-[54px] w-[90px] border border-l-0 hover:translate-x-0.5 active:scale-95 transition-all cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 backdrop-blur-md border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.45)]'
              : 'bg-gradient-to-b from-white via-[#FEFEFB] to-[#F3F3EC] border-white shadow-[0_6px_16px_rgba(13,14,18,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(0,0,0,0.04)]'
          }`}
          aria-label="Open market events calendar"
        >
          {!isDark && (
            <span className="pointer-events-none absolute top-0 left-0 right-2 h-[42%] rounded-r-full bg-gradient-to-b from-white/80 to-transparent" />
          )}
          <div className="relative z-10 w-[30px] h-[24px] rounded-[6px] bg-white border border-black/10 shadow-[0_2px_4px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col items-center group-hover:scale-105 transition-transform">
            <div className="w-full h-[7px] bg-gradient-to-r from-[#E11D48] to-[#F43F5E] flex items-center justify-around px-1">
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
              <span className="w-[3px] h-[3px] rounded-full bg-white/90" />
            </div>
            <span className="text-[10px] font-black leading-none text-[#0D0E12] mt-[2px] font-mono tabular-nums">
              23
            </span>
          </div>
          <span
            className={`relative z-10 text-[11px] font-bold tracking-tight mt-1 leading-none ${
              isDark ? 'text-slate-100' : 'text-[#111216]'
            }`}
          >
            Events
          </span>
        </button>

        {/* Modern Frosted-Glass Watchlist Edge Pill (right) */}
        <button
          type="button"
          onClick={() => onOpenDrawer('watchlist')}
          className={`absolute right-0 top-[14px] z-20 h-[48px] flex items-center gap-2 rounded-l-[18px] pl-2.5 pr-4 backdrop-blur-xl border border-r-0 hover:-translate-x-1 active:scale-96 transition-all duration-200 cursor-pointer overflow-hidden group ${
            isDark
              ? 'bg-[#151C2A]/90 border-white/12 shadow-[0_8px_22px_rgba(0,0,0,0.45)] hover:bg-[#1B2436]'
              : 'bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(232,229,218,0.88)_48%,rgba(255,255,255,0.96))] border-white shadow-[0_10px_26px_rgba(13,14,18,0.16),inset_0_1.5px_0_rgba(255,255,255,1),inset_0_-2px_4px_rgba(120,113,98,0.16)] hover:brightness-105'
          }`}
          aria-label="Open watchlist"
        >
          {!isDark && (
            <>
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/95 via-white/35 to-transparent" />
              <span className="pointer-events-none absolute -top-4 left-5 h-8 w-20 rotate-[-24deg] rounded-full bg-white/55 blur-lg" />
            </>
          )}
          <span
            className={`relative z-10 w-[28px] h-[28px] rounded-full flex items-center justify-center shadow-[0_3px_8px_rgba(13,14,18,0.22)] group-hover:scale-106 transition-transform shrink-0 ${
              isDark ? 'bg-[#F8FAFC] text-[#0B0E14]' : 'bg-[#0D0E12] text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isDark ? 'fill-[#0B0E14]' : 'fill-white'}`} />
            {watchlistCount > 0 && (
              <span className="w-[7px] h-[7px] rounded-full bg-[#22C55E] ring-[1.5px] ring-white absolute -top-0.5 -right-0.5" />
            )}
          </span>
          <div className="relative z-10 flex flex-col items-start leading-none">
            <span
              className={`text-[11px] font-extrabold tracking-[-0.015em] whitespace-nowrap ${
                isDark ? 'text-slate-100' : 'text-[#0D0E12]'
              }`}
            >
              Watchlist
            </span>
            <span
              className={`text-[8.5px] font-semibold font-mono tabular-nums mt-[2px] whitespace-nowrap ${
                isDark ? 'text-slate-400' : 'text-[#6B7280]'
              }`}
            >
              {watchlistCount} saved
            </span>
          </div>
        </button>

        {/* Rotating 3D Paper-Plane Rocket Hero with Live Gain & Tappable Sectors */}
        <div className="flex items-end justify-center flex-1 w-full px-1 pt-1 pb-0.5 min-h-0">
          <RocketPanel
            topSectors={topSectors}
            underperformingSectors={underperformingSectors}
            showArrows={fanOpen}
            onSelectSectorStock={onOpenInstrument}
            onOpenSector={onOpenSector}
            onOpenPositions={() => onOpenDrawer('positions')}
            totalGain={totalGain}
            totalGainPercent={totalGainPercent}
            positionsCount={positionsCount}
            positionRows={rocketPositions}
            currency={currencyGlyph as '₹' | '$'}
            onSquareOffAll={onSquareOffAll}
            boostFire={boostFire}
            compact={fanOpen}
            onboardingMode={onboardingMode}
            onSetOnboardingMode={onSetOnboardingMode}
            onCompleteOnboarding={onCompleteOnboarding}
            onGuestLogin={onGuestLogin}
            userProfile={userProfile}
            isDark={isDark}
          />
        </div>
      </div>

      {/* Bottom Zone: Recently viewed + Dead-Center Glossy Grid Button + Search Bar */}
      <div className="relative z-10 shrink-0 pb-2.5 pt-0">
        {!fanOpen ? (
          <div className="flex flex-col animate-fade-in">
            {/* Volume Shockers strip — positioned cleanly above Recently viewed */}
            {volumeShockers.length > 0 && (
              <div className="mb-2.5">
                <div className="flex items-center justify-between px-4 pb-1">
                  <div className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span
                      className={`text-[11.5px] font-bold ${
                        isDark ? 'text-slate-100' : 'text-[#111216]'
                      }`}
                    >
                      Volume shockers
                    </span>
                  </div>
                  <button type="button" onClick={() => onOpenDrawer('allstocks')} className={`text-[11px] font-medium cursor-pointer ${isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#0F766E]'}`}>Show All</button>
                </div>
                <div className="px-3.5 py-0.5 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-2 w-max">
                    {volumeShockers.map((stk) => {
                      const up = stk.change >= 0;
                      return (
                        <button
                          key={`vol-${stk.id}`}
                          type="button"
                          onClick={() => onOpenInstrument(stk.id)}
                          className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-2xl border shrink-0 cursor-pointer active:scale-95 transition-all ${
                            isDark
                              ? 'bg-[#141C2B]/90 border-white/10 hover:bg-[#1A2438]'
                              : 'bg-white/85 border-black/8 hover:bg-white shadow-[0_2px_8px_rgba(13,14,18,0.06)]'
                          }`}
                        >
                          <StockCircleBadge
                            badgeKey={stk.badgeKey}
                            symbol={stk.symbol}
                            size="sm"
                            isPositive={up}
                          />
                          <div className="text-left leading-tight">
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-[11px] font-extrabold ${
                                  isDark ? 'text-white' : 'text-[#0D0E12]'
                                }`}
                              >
                                {stk.symbol}
                              </span>
                              <span
                                className={`text-[9.5px] font-mono font-bold ${
                                  up ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {up ? '+' : ''}
                                {stk.changePercent.toFixed(1)}%
                              </span>
                            </div>
                            <div
                              className={`text-[9.5px] font-mono tabular-nums font-semibold ${
                                isDark ? 'text-amber-300/90' : 'text-[#9A3412]'
                              }`}
                            >
                              Vol {stk.volume || '—'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Recently viewed header */}
            <div className="flex items-center justify-between px-4 pb-1">
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11.5px] font-semibold underline underline-offset-2 cursor-pointer ${
                  isDark ? 'text-slate-100' : 'text-[#111216]'
                }`}
              >
                Recently viewed
              </button>
              <button
                type="button"
                onClick={() => onOpenDrawer('allstocks')}
                className={`text-[11px] font-medium cursor-pointer ${
                  isDark ? 'text-slate-300 hover:text-[#4ADE80]' : 'text-[#111216] hover:text-[#8E2E42]'
                }`}
              >
                Show all
              </button>
            </div>

            {/* Clean transparent Recently viewed stock circles */}
            <div className="px-3.5 py-1.5 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-3 w-max sm:mx-auto">
                {recentlyViewed.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => onOpenInstrument(stk.id)}
                    className="group relative rounded-full active:scale-90 transition-transform cursor-pointer shrink-0"
                    aria-label={`Open ${stk.shortName} chart and trade`}
                  >
                    <StockCircleBadge
                      badgeKey={stk.badgeKey}
                      symbol={stk.symbol}
                      weight={stk.weight}
                      isPositive={stk.change >= 0}
                      storyRing={true}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Positions Pill | Centered 4-Dot Nav | Orders Pill */}
            <div className="grid grid-cols-3 items-center px-3.5 pt-3 pb-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenDrawer('positions')}
                className={`justify-self-start relative h-[40px] min-w-[112px] px-4 rounded-2xl flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? positionsCount === 0
                      ? 'bg-[#151C2A] border border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                      : totalGain >= 0
                      ? 'bg-[#0F241A] border-[2px] border-[#22C55E] text-[#86EFAC] shadow-[0_4px_14px_rgba(22,163,74,0.3)]'
                      : 'bg-[#2A1216] border-[2px] border-[#F43F5E] text-[#FDA4AF] shadow-[0_4px_14px_rgba(244,63,94,0.3)]'
                    : positionsCount === 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                    : totalGain >= 0
                    ? 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#16A34A] text-[#14532D] shadow-[0_4px_12px_rgba(22,163,74,0.22),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(22,163,74,0.08)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-[2px] border-[#DC2626] text-[#7F1D1D] shadow-[0_4px_12px_rgba(220,38,38,0.24),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(220,38,38,0.08)]'
                }`}
              >
                {positionsCount > 0 && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] overflow-hidden">
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave-slow absolute bottom-0 left-0 w-[200%] h-full opacity-45"
                    >
                      <path
                        d="M0,12 C25,4 75,20 100,12 C125,4 175,20 200,12 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#4ADE80' : '#FB7185'}
                      />
                    </svg>
                    <svg
                      viewBox="0 0 200 28"
                      preserveAspectRatio="none"
                      className="animate-fluid-wave absolute bottom-0 left-0 w-[200%] h-full opacity-65"
                    >
                      <path
                        d="M0,14 C25,21 75,7 100,14 C125,21 175,7 200,14 L200,28 L0,28 Z"
                        fill={totalGain >= 0 ? '#16A34A' : '#DC2626'}
                      />
                    </svg>
                  </div>
                )}
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <Briefcase
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    positionsCount === 0
                      ? isDark
                        ? 'text-slate-300'
                        : 'text-[#3F3F46]'
                      : totalGain >= 0
                      ? isDark
                        ? 'text-[#4ADE80]'
                        : 'text-[#15803D]'
                      : isDark
                      ? 'text-[#FB7185]'
                      : 'text-[#DC2626]'
                  }`}
                />
                <span className="relative z-10">Positions</span>
                {positionsCount > 0 && (
                  <span
                    className={`relative z-10 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0 ${
                      totalGain >= 0 ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                    }`}
                  >
                    {positionsCount}
                  </span>
                )}
              </button>

              {/* Smooth Glossy Sculpted 4-Dot Clover Navigation Button (Long-press to customize color) */}
              <div className="justify-self-center relative">
                {gridColorOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setGridColorOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      className={`absolute bottom-[56px] left-1/2 -translate-x-1/2 z-50 w-[238px] p-3 rounded-2xl border shadow-2xl animate-fade-in ${
                        isDark
                          ? 'bg-[#141C2B] border-white/15 text-slate-100'
                          : 'bg-white border-black/10 text-[#0D0E12]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                          <Palette className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>Button Color</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGridColorOpen(false)}
                          className="p-0.5 rounded-md opacity-60 hover:opacity-100 cursor-pointer"
                          aria-label="Close color picker"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        {GRID_COLOR_SWATCHES.map((swatch) => {
                          const selected = gridBtnColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => applyGridBtnColor(swatch.hex)}
                              title={swatch.label}
                              aria-label={`Set button color to ${swatch.label}`}
                              className={`w-6 h-6 rounded-full cursor-pointer transition-transform active:scale-90 ${
                                selected ? 'ring-2 ring-offset-2 ring-[#0F766E] scale-110' : 'ring-1 ring-black/15'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/8 dark:border-white/10">
                        <label className="flex items-center gap-1.5 text-[10.5px] font-bold cursor-pointer">
                          <input
                            type="color"
                            value={gridBtnColor || (isDark ? '#1A2233' : '#BEB999')}
                            onChange={(e) => applyGridBtnColor(e.target.value)}
                            className="w-6 h-6 rounded-md border-0 p-0 bg-transparent cursor-pointer"
                          />
                          <span>Custom</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            applyGridBtnColor(null);
                            setGridColorOpen(false);
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold bg-black/5 hover:bg-black/10 dark:bg-white/10 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onPointerDown={handleGridPointerDown}
                  onPointerMove={handleGridPointerMove}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (longPressFiredRef.current) {
                      longPressFiredRef.current = false;
                      return;
                    }
                    setGridColorOpen(false);
                    onToggleFan(true);
                  }}
                  style={
                    gridBtnColor
                      ? {
                          background: `linear-gradient(145deg, color-mix(in srgb, ${gridBtnColor} 68%, white 32%) 0%, color-mix(in srgb, ${gridBtnColor} 72%, transparent) 100%)`,
                          borderColor: 'rgba(255,255,255,0.72)',
                          boxShadow: '0 8px 20px rgba(13,14,18,0.16), inset 0 1px 0 rgba(255,255,255,0.78)',
                        }
                      : undefined
                  }
                  className={`relative w-[58px] h-[52px] rounded-[18px] active:scale-92 border backdrop-blur-2xl flex items-center justify-center transition-all duration-200 cursor-pointer overflow-hidden group select-none shadow-[0_10px_24px_rgba(13,14,18,0.19),inset_0_1.5px_0_rgba(255,255,255,0.98),inset_0_-2px_4px_rgba(110,100,82,0.16)] ${
                    gridBtnColor
                      ? 'border-white/65'
                      : isDark
                      ? 'bg-slate-100/10 border-white/25'
                      : 'bg-[linear-gradient(145deg,#FFFFFF_0%,#F0EEE7_38%,#DCD8CB_58%,#FFFFFF_100%)] hover:brightness-105 border-white'
                  }`}
                  aria-label="Open trading tools fan menu (long press to change color)"
                  title="Tap for tools · Long-press to change color"
                >
                  <span className="pointer-events-none absolute inset-[1px] rounded-[15px] bg-gradient-to-br from-white/65 via-white/10 to-transparent opacity-90" />
                  <span className="pointer-events-none absolute -top-3 -left-2 h-7 w-14 rotate-[-28deg] rounded-full bg-white/55 blur-md" />
                  {!isDark && <span className="pointer-events-none absolute inset-x-2 bottom-2 h-px bg-gradient-to-r from-transparent via-[#A9A18F]/35 to-transparent" />}
                  <svg
                    viewBox="0 0 28 28"
                    className="relative z-10 w-[22px] h-[22px] group-hover:scale-105 transition-transform"
                    fill={
                      gridBtnColor
                        ? getContrastColor(gridBtnColor)
                        : isDark
                        ? '#F8FAFC'
                        : '#111216'
                    }
                  >
                    <rect x="4.5" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="4.5" width="7.8" height="7.8" rx="3.2" />
                    <rect x="4.5" y="15.7" width="7.8" height="7.8" rx="3.2" />
                    <rect x="15.7" y="15.7" width="7.8" height="7.8" rx="3.2" />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDrawer('orders')}
                className={`justify-self-end relative h-[40px] min-w-[104px] px-4 rounded-2xl border flex items-center gap-2 text-[11.5px] font-extrabold hover:brightness-99 active:scale-95 transition-all cursor-pointer overflow-hidden whitespace-nowrap ${
                  isDark
                    ? 'bg-[#151C2A] border-white/12 text-slate-100 shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                    : 'bg-gradient-to-b from-white via-[#FAFBF6] to-[#EBECE1] border-white text-[#111216] shadow-[0_4px_12px_rgba(13,14,18,0.1),inset_0_1.5px_0.5px_rgba(255,255,255,0.95),inset_0_-1.5px_3px_rgba(0,0,0,0.05)]'
                }`}
              >
                {!isDark && (
                  <span className="pointer-events-none absolute top-0 left-2 right-2 h-[44%] rounded-full bg-gradient-to-b from-white/85 to-transparent" />
                )}
                <ClipboardList className={`relative z-10 w-3.5 h-3.5 shrink-0 ${isDark ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'}`} />
                <span className="relative z-10">Orders</span>
                {openOrdersCount > 0 && (
                  <span className="relative z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-[#2563EB] text-white text-[8.5px] font-extrabold font-mono flex items-center justify-center shrink-0">
                    {openOrdersCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Enhanced Interactive 5-Petal Radial Fan with Single Non-Overlapping Label on Hover */
          <div className="relative h-[160px] w-full flex flex-col items-center justify-end pb-0.5 select-none">
            <div
              className="relative w-[348px] h-[156px]"
              onMouseLeave={() => setSelectedFanId(null)}
            >
              {fanItems.map(({ id, label, shortLabel, angle, delayMs, tint, accentRing, Icon }) => {
                const isSelected = selectedFanId === id;
                const hasSelection = selectedFanId !== null;
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseEnter={() => setSelectedFanId(id)}
                    onFocus={() => setSelectedFanId(id)}
                    onBlur={() => setSelectedFanId((curr) => (curr === id ? null : curr))}
                    onClick={() => onOpenDrawer(id)}
                    style={
                      {
                        '--petal-deg': `${angle}deg`,
                        transform: `rotate(${angle}deg) ${
                          isSelected ? 'scale(1.12)' : hasSelection ? 'scale(0.84)' : 'scale(1)'
                        }`,
                        animationDelay: `${delayMs}ms`,
                        left: '50%',
                        bottom: '22px',
                        marginLeft: isSelected ? '-38px' : hasSelection ? '-23px' : '-26px',
                        transformOrigin: '50% 100%',
                      } as React.CSSProperties
                    }
                    className={`fan-petal-item group absolute flex flex-col items-center justify-start cursor-pointer focus:outline-none transition-all duration-300 ease-[cubic-bezier(0.22,1.3,0.36,1)] ${
                      isSelected
                        ? 'z-30 w-[76px] h-[156px] pt-2 opacity-100'
                        : hasSelection
                        ? 'z-10 w-[46px] h-[106px] pt-1 opacity-55 hover:opacity-85'
                        : 'z-10 w-[52px] h-[126px] pt-1.5 opacity-100 hover:h-[136px]'
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    <span
                      className={`absolute inset-0 bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? 'opacity-100 shadow-[0_12px_28px_rgba(13,14,18,0.22)]'
                          : 'opacity-95 shadow-[0_3px_10px_rgba(13,14,18,0.08)] group-hover:brightness-95'
                      }`}
                      style={{
                        clipPath: 'polygon(50% 100%, 4% 22%, 18% 4%, 50% 0%, 82% 4%, 96% 22%)',
                        borderRadius: isSelected ? '38px 38px 8px 8px' : '26px 26px 6px 6px',
                      }}
                    />
                    <span
                      className={`absolute top-0 left-0 rounded-full bg-gradient-to-b ${tint} transition-all duration-300 ${
                        isSelected
                          ? `w-[76px] h-[76px] opacity-100 ring-[3px] ${accentRing} shadow-[0_8px_20px_rgba(13,14,18,0.18)]`
                          : hasSelection
                          ? 'w-[46px] h-[46px] opacity-90 shadow-xs'
                          : 'w-[52px] h-[52px] opacity-95 shadow-xs'
                      }`}
                    />
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-10 rounded-full shadow-sm ring-1 ring-black/6 bg-white flex items-center justify-center transition-all duration-300 ${
                        isSelected
                          ? 'w-[60px] h-[60px] scale-105 shadow-lg'
                          : hasSelection
                          ? 'w-[34px] h-[34px]'
                          : 'w-[38px] h-[38px] group-hover:scale-108 group-active:scale-95'
                      }`}
                    >
                      <Icon />
                    </span>
                    <span
                      style={{ transform: `rotate(${-angle}deg)` }}
                      className={`relative z-20 mt-1 rounded-full whitespace-nowrap leading-none transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#111216] text-white text-[9.5px] font-extrabold px-2 py-[3px] shadow-md'
                          : hasSelection
                          ? 'opacity-0 pointer-events-none'
                          : 'bg-white/92 text-[#111216] text-[7.5px] font-bold px-1.5 py-[2px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}

              {/* Center Glossy White Circle X Close Button */}
              <button
                type="button"
                onClick={() => onToggleFan(false)}
                className={`absolute left-1/2 -translate-x-1/2 bottom-[2px] z-40 w-[46px] h-[46px] rounded-full border flex items-center justify-center hover:brightness-98 active:scale-90 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#1A2233] border-white/15 text-slate-100 shadow-[0_8px_20px_rgba(0,0,0,0.5)]'
                    : 'bg-gradient-to-b from-white to-[#F1F1EB] border-white text-[#0D0E12] shadow-[0_6px_14px_rgba(0,0,0,0.14),inset_0_1.5px_1px_rgba(255,255,255,0.9)]'
                }`}
                aria-label="Close tools menu"
              >
                <X className="w-5.5 h-5.5 stroke-[2.2]" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Bar: Hamburger Menu (≡) + Search Capsule + Glowing Cobalt Ring Orb */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 pt-1 pb-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDrawer('menu')}
            className={`w-[36px] h-[38px] rounded-xl flex items-center justify-center shrink-0 active:scale-90 transition-all cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
            }`}
            aria-label="Open menu"
          >
            <svg viewBox="0 0 28 20" className="w-[24px] h-[17px]" fill="none">
              <line x1="2" y1="3" x2="26" y2="3" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="10" x2="26" y2="10" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="2" y1="17" x2="26" y2="17" stroke={isDark ? '#E2E8F0' : '#18181B'} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('search')}
            className={`flex-1 h-[38px] rounded-full border px-3.5 flex items-center justify-center transition-colors cursor-pointer min-w-0 ${
              isDark
                ? 'bg-[#151C2A] border-white/15 hover:bg-[#1C2538]'
                : 'bg-[#F9F9F4] border-[#9E9F93] shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] hover:bg-white'
            }`}
            aria-label={`Search ${activeAsset}`}
          >
            <span className={`text-[14px] font-normal tracking-[-0.01em] truncate ${isDark ? 'text-slate-200' : 'text-[#0D0E12]'}`}>
              {activeAsset === 'Crypto'
                ? 'Search crypto coins & tokens'
                : activeAsset === 'US Stocks'
                ? 'Search US stocks & tech'
                : activeAsset === 'MF/ETF'
                ? "Search MF's, ETF's & Bonds"
                : 'Search For stocks,ipo &'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('quicktrade')}
            className="ace-blue-orb w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 relative active:scale-90 transition-transform cursor-pointer"
            aria-label="Instant quick trade pad"
          >
            <span className="animate-orb-ring w-[22px] h-[22px] rounded-full border-[2px] border-[#3B82F6] shadow-[0_0_8px_#2563EB,inset_0_0_6px_#60A5FA] block" />
          </button>
        </div>

        <div className="h-[env(safe-area-inset-bottom,2px)]" />
      </div>
      </>
    </div>
  );
};
