import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowUp,
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  ExternalLink,
  FileBarChart2,
  Gift,
  Globe2,
  Headphones,
  Landmark,
  LogOut,
  Newspaper,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AssetClass,
  CustomWatchlist,
  DrawerType,
  Instrument,
  IpoListing,
  MarketEvent,
  OrderStatus,
  Position,
  SectorInfo,
  SortDir,
  SortKey,
  TradeOrder,
  UserProfile,
  WatchlistType,
} from '../types/trading';
import { buildOptionChain, SECTOR_ID_TO_TAG } from '../data/marketData';
import { formatMarketCap, sortInstruments } from '../lib/marketMeta';
import {
  BOND_LISTINGS,
  CRYPTO_FUTURES,
  MF_NFOS,
  UPCOMING_ALTCOINS,
  US_ETF_LISTINGS,
  US_IPO_LISTINGS,
} from '../data/assetToolsData';
import {
  buildInstrumentFromSearch,
  fetchBseDirectory,
  fetchLiveQuotes,
  fetchSectorDirectory,
  formatCompactVolume,
  fetchStockNews,
  getYahooSymbol,
  searchRemoteInstruments,
  type BseDirectoryItem,
  type RemoteSearchResult,
  type StockNewsItem,
} from '../lib/liveMarket';
import { getProfileAvatarUrl, getProfileInitials } from '../lib/avatar';
import { isFiveXEligible } from '../lib/margin';
import { StockCircleBadge } from './StockBadge';

interface DrawersProps {
  activeDrawer: DrawerType;
  onClose: () => void;
  instruments: Instrument[];
  allInstruments?: Instrument[];
  indices: Instrument[];
  watchlistIds: string[];
  onToggleWatch: (id: string) => void;
  onOpenInstrument: (id: string) => void;
  onOpenRemoteInstrument?: (inst: Instrument) => void;
  positions: Position[];
  onSquareOff: (positionId: string) => void;
  onSquareOffAll: () => void;
  orders: TradeOrder[];
  onCancelOrder: (orderId: string) => void;
  events: MarketEvent[];
  ipos: IpoListing[];
  onApplyIpo: (ipoId: string) => void;
  fundsBalance: number;
  onUpdateFunds: (delta: number) => void;
  activeAsset: AssetClass;
  onSwitchAsset: (asset: AssetClass) => void;
  onSignOut: () => void;
  onStartOnboarding: () => void;
  userProfile: UserProfile | null;
  onQuickTrade: (instrumentId: string, side: 'BUY' | 'SELL', qty: number) => void;
  onSwitchDrawer: (drawer: Exclude<DrawerType, null>) => void;
  selectedSector: SectorInfo | null;
  allSectors?: SectorInfo[];
  customWatchlists?: CustomWatchlist[];
  onCreateWatchlist?: (params: { name: string; type: WatchlistType; color: string; assetClass: AssetClass }) => string;
  onDeleteWatchlist?: (id: string) => void;
  onRenameWatchlist?: (id: string, name: string) => void;
  onToggleWatchInList?: (watchlistId: string, instrumentId: string) => void;
  isDark?: boolean;
  onUpdateAvatar?: (avatarUrl: string) => void;
}

const TITLES: Record<Exclude<DrawerType, null>, string> = {
  menu: 'Ace it Menu',
  watchlist: 'Watchlist',
  events: 'Market Events',
  positions: 'Positions',
  orders: 'Orders',
  funds: 'Funds & Margin',
  profile: 'Account',
  search: 'Search Markets',
  options: 'Options Chain (CALL / PUT)',
  ipo: 'IPO Hub',
  portfolio: 'Portfolio Holdings',
  commodities: 'MCX Commodities',
  screener: 'Intraday Screener',
  quicktrade: 'Instant Quick Trade',
  allstocks: 'All Markets',
  sector: 'Sector Stocks',
  altcoins: 'Upcoming Alt Coins',
  futures: 'Crypto Perpetual Futures',
  sip: 'SIP Return Calculator',
  nfos: 'Open & Upcoming NFOs',
  bonds: 'Bonds & T-Bills',
  usipos: 'Upcoming US IPOs',
  usetfs: 'Popular US ETFs',
};

export const Drawers: React.FC<DrawersProps> = ({
  activeDrawer,
  onClose,
  instruments,
  allInstruments,
  indices,
  watchlistIds,
  onToggleWatch,
  onOpenInstrument,
  onOpenRemoteInstrument,
  positions,
  onSquareOff,
  onSquareOffAll,
  orders,
  onCancelOrder,
  events,
  ipos,
  onApplyIpo,
  fundsBalance,
  onUpdateFunds,
  activeAsset,
  onSwitchAsset,
  onSignOut,
  onStartOnboarding,
  userProfile,
  onQuickTrade,
  onSwitchDrawer,
  selectedSector,
  allSectors = [],
  customWatchlists = [],
  onCreateWatchlist,
  onDeleteWatchlist,
  onRenameWatchlist,
  onToggleWatchInList,
  isDark = false,
  onUpdateAvatar,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [remoteResults, setRemoteResults] = useState<RemoteSearchResult[]>([]);
  const [remoteSearching, setRemoteSearching] = useState(false);
  const [openingRemoteSymbol, setOpeningRemoteSymbol] = useState<string | null>(null);
  const [orderFilter, setOrderFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [screenerTab, setScreenerTab] = useState<'all' | 'gainers' | 'losers' | 'sectors' | 'bse'>('all');
  const [screenerSortKey, setScreenerSortKey] = useState<SortKey>('marketCap');
  const [screenerSortDir, setScreenerSortDir] = useState<SortDir>('desc');
  const [screenerSectorId, setScreenerSectorId] = useState<string | null>(null);
  const [sectorListSort, setSectorListSort] = useState<'chgDesc' | 'chgAsc' | 'name'>('chgDesc');
  const [allStocksSortKey, setAllStocksSortKey] = useState<SortKey>('marketCap');
  const [allStocksSortDir, setAllStocksSortDir] = useState<SortDir>('desc');
  const [allStocksTab, setAllStocksTab] = useState<'curated' | 'bse'>('curated');
  const [bseQuery, setBseQuery] = useState('');
  const [bseGroup, setBseGroup] = useState('ALL');
  const [bseItems, setBseItems] = useState<BseDirectoryItem[]>([]);
  const [bseTotal, setBseTotal] = useState(0);
  const [bseFilteredTotal, setBseFilteredTotal] = useState(0);
  const [bseGroupCounts, setBseGroupCounts] = useState<Record<string, number>>({});
  const [bseLoading, setBseLoading] = useState(false);
  const [bseLoadingMore, setBseLoadingMore] = useState(false);
  const [bseError, setBseError] = useState<string | null>(null);
  const [openingBseSymbol, setOpeningBseSymbol] = useState<string | null>(null);
  const [sectorSortKey, setSectorSortKey] = useState<SortKey>('marketCap');
  const [sectorSortDir, setSectorSortDir] = useState<SortDir>('desc');
  const [activeWatchlistId, setActiveWatchlistId] = useState<string | null>(null);
  const [wlSortKey, setWlSortKey] = useState<SortKey>('marketCap');
  const [wlSortDir, setWlSortDir] = useState<SortDir>('desc');
  const [wlCreateOpen, setWlCreateOpen] = useState(false);
  const [wlNewName, setWlNewName] = useState('');
  const [wlNewType, setWlNewType] = useState<WatchlistType>('Swing');
  const [wlNewColor, setWlNewColor] = useState('#0F766E');
  const [wlRenameOpen, setWlRenameOpen] = useState(false);
  const [wlRenameText, setWlRenameText] = useState('');
  const [wlAddOpen, setWlAddOpen] = useState(false);
  const [wlAddQuery, setWlAddQuery] = useState('');
  const [activeMenuItem, setActiveMenuItem] = useState<'reports' | 'upi' | 'autopay' | 'refer' | 'support' | null>(null);
  const [showAccountDetails, setShowAccountDetails] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [fundAmount, setFundAmount] = useState('10000');
  const [quickQty, setQuickQty] = useState(5);
  const [trackedIds, setTrackedIds] = useState<string[]>([]);
  const [appliedToolIds, setAppliedToolIds] = useState<string[]>([]);
  const [sipMonthly, setSipMonthly] = useState(10000);
  const [sipYears, setSipYears] = useState(10);
  const [sipRate, setSipRate] = useState(12);
  const [calMonth, setCalMonth] = useState<{ year: number; month: number }>({
    year: 2026,
    month: 11, // December (0-indexed)
  });
  const [eventsTab, setEventsTab] = useState<'calendar' | 'global' | 'news'>('calendar');
  const [eventCategoryFilter, setEventCategoryFilter] = useState<'All' | 'Macro' | 'Dividend' | 'Split' | 'Rights' | 'Earnings'>('All');
  const [macroFilter, setMacroFilter] = useState<'all' | 'india' | 'trump' | 'global'>('all');
  const [fundMethod, setFundMethod] = useState<'upi' | 'bank'>('upi');
  const [assetNews, setAssetNews] = useState<StockNewsItem[]>([]);
  const [assetNewsLoading, setAssetNewsLoading] = useState(false);
  const [macroNews, setMacroNews] = useState<Array<StockNewsItem & { topic: 'India PM & FM' | 'Trump & US' | 'Global & Fed' }>>([]);
  const [macroNewsLoading, setMacroNewsLoading] = useState(false);
  const [sectorDirectoryStocks, setSectorDirectoryStocks] = useState<Instrument[]>([]);
  const [sectorDirectoryLoading, setSectorDirectoryLoading] = useState(false);
  const [sectorDirectoryError, setSectorDirectoryError] = useState<string | null>(null);
  const localInstrumentsRef = useRef(instruments);
  localInstrumentsRef.current = instruments;

  useEffect(() => {
    if (activeDrawer !== 'sector' || activeAsset !== 'Stocks' || !selectedSector) {
      setSectorDirectoryStocks([]);
      setSectorDirectoryError(null);
      setSectorDirectoryLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setSectorDirectoryStocks([]);
    setSectorDirectoryLoading(true);
    setSectorDirectoryError(null);

    const loadSectorUniverse = async () => {
      const directory = await fetchSectorDirectory(selectedSector.id, controller.signal);
      if (!active || controller.signal.aborted) return;
      if (directory.error) {
        setSectorDirectoryError(directory.error);
        setSectorDirectoryLoading(false);
        return;
      }

      const quotes = await fetchLiveQuotes(
        directory.items.map((item) => item.yahooSymbol),
        controller.signal,
      );
      if (!active || controller.signal.aborted) return;

      const local = localInstrumentsRef.current;
      const bySymbol = new Map(local.map((item) => [item.symbol.toUpperCase(), item]));
      const byYahooSymbol = new Map(
        local.map((item) => [getYahooSymbol(item).toUpperCase(), item]),
      );

      const expanded: Instrument[] = directory.items.map((entry) => {
        const existing =
          bySymbol.get(entry.symbol.toUpperCase()) ??
          byYahooSymbol.get(entry.yahooSymbol.toUpperCase());
        const quote = quotes[entry.yahooSymbol];
        const price = quote?.price ?? existing?.price ?? 0;
        const open = quote?.open ?? existing?.open ?? price;
        const high = quote?.high ?? existing?.high ?? price;
        const low = quote?.low ?? existing?.low ?? price;
        const prevClose = quote?.prevClose ?? existing?.prevClose ?? price;

        return {
          ...(existing ?? ({} as Instrument)),
          id:
            existing?.id ??
            `nse-${entry.symbol.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          symbol: entry.symbol,
          name: entry.name,
          shortName: existing?.shortName ?? entry.name,
          exchange: 'NSE',
          assetClass: 'Stocks',
          price,
          open,
          high,
          low,
          prevClose,
          change: quote?.change ?? existing?.change ?? 0,
          changePercent: quote?.changePercent ?? existing?.changePercent ?? 0,
          sector: existing?.sector ?? entry.industry,
          volume: quote
            ? formatCompactVolume(quote.volume, existing?.volume ?? '—')
            : existing?.volume ?? '—',
          currency: '₹',
          badgeKey: existing?.badgeKey ?? entry.symbol.toLowerCase(),
          lotSize: existing?.lotSize ?? 1,
          yahooSymbol: entry.yahooSymbol,
          isLive: Boolean(quote || existing?.isLive),
          history: existing?.history ?? [],
        };
      });

      setSectorDirectoryStocks(expanded);
      setSectorDirectoryLoading(false);
    };

    loadSectorUniverse().catch((err) => {
      if (!active || controller.signal.aborted) return;
      setSectorDirectoryError(
        err instanceof Error ? err.message : 'Unable to load sector stock universe',
      );
      setSectorDirectoryLoading(false);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [activeDrawer, activeAsset, selectedSector?.id]);

  useEffect(() => {
    if ((activeDrawer !== 'allstocks' && activeDrawer !== 'screener') || activeAsset !== 'Stocks') return;
    if (activeDrawer === 'allstocks' && allStocksTab !== 'bse' && bseTotal > 0) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setBseLoading(activeDrawer === 'screener' || allStocksTab === 'bse');
      setBseError(null);
      fetchBseDirectory(
        { q: bseQuery, group: bseGroup, offset: 0, limit: 60 },
        controller.signal,
      )
        .then((res) => {
          if (controller.signal.aborted) return;
          if (res.error && res.items.length === 0) {
            setBseError(res.error);
          } else {
            setBseItems(res.items);
            setBseTotal(res.total);
            setBseFilteredTotal(res.filteredTotal);
            setBseGroupCounts(res.groupCounts);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setBseLoading(false);
        });
    }, bseQuery ? 220 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeDrawer, activeAsset, allStocksTab, bseQuery, bseGroup, bseTotal]);

  useEffect(() => {
    if (activeAsset !== 'Stocks' && allStocksTab === 'bse') {
      setAllStocksTab('curated');
    }
  }, [activeAsset, allStocksTab]);

  useEffect(() => {
    if (activeDrawer !== 'events' || eventsTab !== 'news') return;
    const queryMap: Record<AssetClass, string> = {
      Stocks: 'Indian stock market Nifty 50 Sensex',
      Crypto: 'Bitcoin Ethereum crypto market',
      'MF/ETF': 'India mutual fund ETF Nifty SIP',
      'US Stocks': 'US stock market S&P 500 Nasdaq Fed',
      'Real Estate': 'India real estate REIT housing market',
    };
    const controller = new AbortController();
    setAssetNewsLoading(true);
    fetchStockNews(queryMap[activeAsset], controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setAssetNews(items.slice(0, 12));
          setAssetNewsLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setAssetNewsLoading(false);
      });
    return () => controller.abort();
  }, [activeDrawer, eventsTab, activeAsset]);

  // Fetch global political & macro headlines (PM Modi, FM Budget, Trump tariffs, Fed/Global)
  useEffect(() => {
    if (activeDrawer !== 'events' || eventsTab !== 'global') return;
    const controller = new AbortController();
    setMacroNewsLoading(true);
    Promise.all([
      fetchStockNews('PM Modi Nirmala Sitharaman India economy budget', controller.signal).then((r) =>
        r.slice(0, 4).map((item) => ({ ...item, topic: 'India PM & FM' as const })),
      ),
      fetchStockNews('Donald Trump tariffs US economy market', controller.signal).then((r) =>
        r.slice(0, 4).map((item) => ({ ...item, topic: 'Trump & US' as const })),
      ),
      fetchStockNews('Federal Reserve global economy oil OPEC inflation', controller.signal).then((r) =>
        r.slice(0, 4).map((item) => ({ ...item, topic: 'Global & Fed' as const })),
      ),
    ])
      .then(([india, trump, global]) => {
        if (!controller.signal.aborted) {
          const combined = [...india, ...trump, ...global].sort(
            (a, b) => (b.publishedAt || 0) - (a.publishedAt || 0),
          );
          setMacroNews(combined);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setMacroNews([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setMacroNewsLoading(false);
      });
    return () => controller.abort();
  }, [activeDrawer, eventsTab]);

  useEffect(() => {
    if (activeDrawer !== 'search') {
      setRemoteResults([]);
      setRemoteSearching(false);
      return;
    }
    const q = searchQuery.trim();
    if (q.length < 2) {
      setRemoteResults([]);
      setRemoteSearching(false);
      return;
    }

    const controller = new AbortController();
    setRemoteSearching(true);
    const timer = window.setTimeout(async () => {
      const results = await searchRemoteInstruments(q, controller.signal);
      if (!controller.signal.aborted) {
        setRemoteResults(results);
        setRemoteSearching(false);
      }
    }, 280);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [activeDrawer, searchQuery]);
  const [selectedIsoDate, setSelectedIsoDate] = useState<string | null>('2026-12-23');

  const allMap = useMemo(() => {
    const map = new Map<string, Instrument>();
    [...indices, ...(allInstruments ?? instruments)].forEach((i) => map.set(i.id, i));
    return map;
  }, [indices, allInstruments, instruments]);

  const spotInstrument = useMemo(() => {
    if (activeAsset === 'Crypto') {
      return (allInstruments ?? instruments).find((i) => i.id === 'cry-btc') ?? indices[0];
    }
    if (activeAsset === 'US Stocks') {
      return indices[0];
    }
    return indices[0];
  }, [activeAsset, allInstruments, instruments, indices]);

  const spotPrice = spotInstrument?.price || 24986.4;
  const spotCurr = spotInstrument?.currency || '₹';
  const spotLabel =
    activeAsset === 'Crypto'
      ? 'BTC / USDT Spot'
      : activeAsset === 'US Stocks'
      ? `${spotInstrument?.shortName || 'S&P 500'} Spot`
      : 'NIFTY 50 Spot';
  const spotTradeId = spotInstrument?.id || 'idx-nifty50';
  const optionChain = useMemo(() => buildOptionChain(spotPrice), [spotPrice]);

  if (!activeDrawer) return null;

  const renderSortBar = (
    sortKey: SortKey,
    sortDir: SortDir,
    setKey: (k: SortKey) => void,
    setDir: (d: SortDir) => void,
  ) => (
    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
      {(
        [
          { key: 'marketCap', label: 'Mkt Cap' },
          { key: 'changePercent', label: '% Chg' },
          { key: 'price', label: 'Price' },
          { key: 'volume', label: 'Vol' },
          { key: 'name', label: 'Name' },
        ] as { key: SortKey; label: string }[]
      ).map((s) => {
        const active = sortKey === s.key;
        return (
          <button
            key={s.key}
            type="button"
            onClick={() => {
              if (sortKey === s.key) setDir(sortDir === 'desc' ? 'asc' : 'desc');
              else {
                setKey(s.key);
                setDir(s.key === 'name' ? 'asc' : 'desc');
              }
            }}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-0.5 shrink-0 cursor-pointer transition-colors border ${
              active
                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                : 'bg-white text-[#4B5563] border-black/8 hover:bg-black/5'
            }`}
          >
            <span>{s.label}</span>
            {active &&
              (sortDir === 'desc' ? (
                <ArrowDown className="w-2.5 h-2.5" />
              ) : (
                <ArrowUp className="w-2.5 h-2.5" />
              ))}
          </button>
        );
      })}
    </div>
  );

  const renderInstrumentRow = (
    item: Instrument,
    showStar = true,
    customStarCheck?: (id: string) => boolean,
    customStarToggle?: (id: string) => void,
    openRemote = false,
  ) => {
    const isUp = item.change >= 0;
    const isWatched = customStarCheck ? customStarCheck(item.id) : watchlistIds.includes(item.id);
    const mcapLabel = formatMarketCap(item);
    const canOpen = item.price > 0;
    const chartValues = item.history.slice(-18).map((candle) => candle.close).filter((value) => Number.isFinite(value));
    const chartMin = chartValues.length ? Math.min(...chartValues) : 0;
    const chartMax = chartValues.length ? Math.max(...chartValues) : 0;
    const chartPoints = chartValues.map((value, index) => `${chartValues.length > 1 ? (index / (chartValues.length - 1)) * 56 : 28},${chartMax === chartMin ? 10 : 20 - ((value - chartMin) / (chartMax - chartMin)) * 18}`).join(' ');
    const openItem = () => {
      if (!canOpen) return;
      onClose();
      if (openRemote && onOpenRemoteInstrument) onOpenRemoteInstrument(item);
      else onOpenInstrument(item.id);
    };

    return (
      <div
        key={item.id}
        className={`w-full min-h-[54px] flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all ${
          isDark
            ? 'bg-[#151D2A]/95 border-white/10 hover:bg-[#1C293D]'
            : 'bg-white border-black/[0.06] hover:border-black/10 shadow-[0_2px_10px_rgba(15,23,42,0.035)]'
        }`}
      >
        <button
          type="button"
          onClick={openItem}
          disabled={!canOpen}
          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer disabled:cursor-not-allowed"
        >
          <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={isUp} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className={`text-[12.5px] leading-tight font-extrabold ${isDark ? 'text-slate-100' : 'text-[#111827]'}`}>
                {item.name || item.shortName || item.symbol}
              </span>
              {isFiveXEligible(item) && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#DCFCE7] text-[#15803D] text-[8px] font-extrabold shrink-0">5x</span>
              )}
            </div>
            <div className={`mt-1 text-[9px] font-medium ${isDark ? 'text-slate-400' : 'text-[#8A929F]'}`}>
              {item.symbol} · {item.exchange}{mcapLabel ? ` · ${mcapLabel}` : ''}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openItem}
            disabled={!canOpen}
            className="text-right cursor-pointer min-w-[92px] disabled:cursor-not-allowed"
          >
            {canOpen ? (
              <>
                <div className={`text-[12px] font-extrabold font-mono tabular-nums ${isDark ? 'text-slate-100' : 'text-[#111827]'}`}>
                  {item.currency}{item.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="mt-0.5 flex items-center justify-end gap-1.5 text-[9px] font-semibold font-mono tabular-nums">
                  <span className={isUp ? 'text-[#16A34A]' : 'text-[#DC2626]'}>{isUp ? '+' : ''}{item.changePercent.toFixed(2)}%</span>
                  <span className={isDark ? 'text-slate-500' : 'text-[#A0A7B2]'}>· Vol {item.volume || '—'}</span>
                </div>
              </>
            ) : <span className="text-[9.5px] font-semibold text-[#9CA3AF]">Quote unavailable</span>}
          </button>
          {chartValues.length > 1 && (
            <svg viewBox="0 0 56 22" className="w-[54px] h-[25px] shrink-0" aria-label={`${item.name || item.symbol} recent price trend`}>
              <polyline points={chartPoints} fill="none" stroke={isUp ? '#16A34A' : '#DC2626'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}

          {showStar && !openRemote && (
            <button
              type="button"
              onClick={() => (customStarToggle ? customStarToggle(item.id) : onToggleWatch(item.id))}
              className={`p-1.5 rounded-xl cursor-pointer ${isDark ? 'hover:bg-white/8' : 'hover:bg-black/5'}`}
              aria-label="Toggle watchlist"
            >
              <Star className={`w-4 h-4 ${isWatched ? 'fill-[#B0A024] text-[#B0A024]' : 'text-[#9CA3AF]'}`} />
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (activeDrawer) {
      case 'menu': {
        const menuItems = [
          {
            id: 'reports' as const,
            label: 'Reports',
            sub: 'P&L, Tax & Contract Notes',
            icon: FileBarChart2,
            iconBg: 'bg-[#EEF2FF] text-[#4338CA]',
          },
          {
            id: 'upi' as const,
            label: 'UPI',
            sub: 'Manage linked UPI handles',
            icon: Smartphone,
            iconBg: 'bg-[#ECFDF5] text-[#059669]',
          },
          {
            id: 'autopay' as const,
            label: 'Bank Autopay',
            sub: 'SIP & e-Mandate limits',
            icon: Landmark,
            iconBg: 'bg-[#FFFBEB] text-[#B45309]',
          },
          {
            id: 'refer' as const,
            label: 'Refer & Earn',
            sub: 'Earn ₹500 per active friend',
            icon: Gift,
            iconBg: 'bg-[#FDF2F8] text-[#BE185D]',
          },
          {
            id: 'support' as const,
            label: 'Customer Support',
            sub: '24×7 help desk & call support',
            icon: Headphones,
            iconBg: 'bg-[#F0F9FF] text-[#0369A1]',
          },
        ];

        if (activeMenuItem) {
          const detailMap = {
            reports: {
              title: 'Reports',
              rows: [
                { k: 'P&L Statement (FY 26–27)', v: 'Ready' },
                { k: 'Tax Loss & STCG Summary', v: 'Download PDF' },
                { k: 'Contract Notes', v: `${orders.length} Orders` },
                { k: 'Ledger Balance', v: `₹${fundsBalance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` },
              ],
            },
            upi: {
              title: 'UPI',
              rows: [
                { k: 'Primary UPI ID', v: userProfile?.email ? `${userProfile.email.split('@')[0]}@upi` : 'Not Linked' },
                { k: 'Instant Deposit Limit', v: '₹1,00,000 / txn' },
                { k: 'Last Deposit Status', v: fundsBalance > 0 ? 'Active' : 'No deposits yet' },
              ],
            },
            autopay: {
              title: 'Bank Autopay',
              rows: [
                { k: 'Bank e-Mandate', v: userProfile?.ifsc ? `${userProfile.ifsc} Active` : 'Not Linked' },
                { k: 'Daily Autopay Limit', v: userProfile?.bankAccount ? '₹50,000' : '—' },
                { k: 'Active SIP Mandates', v: '0 Scheduled' },
              ],
            },
            refer: {
              title: 'Refer & Earn',
              rows: [
                { k: 'Referral Reward', v: '₹500 / invite' },
                { k: 'Total Earned', v: '₹0' },
                { k: 'Pending Rewards', v: '₹0' },
              ],
            },
            support: {
              title: 'Customer Support',
              rows: [
                { k: 'Trade Desk Phone', v: '1800-102-8840' },
                { k: 'Support Email', v: 'help@aceit.app' },
                { k: 'Live Chat Hours', v: 'Mon–Fri, 8:30 AM – 8 PM' },
              ],
            },
          }[activeMenuItem];

          return (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setActiveMenuItem(null)}
                className="inline-flex items-center gap-1 text-[12px] font-bold text-[#8E2E42] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back to Menu</span>
              </button>
              <div className="bg-white rounded-2xl border border-black/6 divide-y divide-black/6 overflow-hidden">
                {detailMap.rows.map((r) => (
                  <div key={r.k} className="flex items-center justify-between px-3.5 py-2.5 gap-2">
                    <span className="text-[12px] text-[#4B5563]">{r.k}</span>
                    <span className="text-[12px] font-bold text-[#0D0E12] font-mono tabular-nums text-right">{r.v}</span>
                  </div>
                ))}
              </div>
              {activeMenuItem === 'refer' && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText('ACEIT500').catch(() => {});
                    setCopiedRef(true);
                    window.setTimeout(() => setCopiedRef(false), 1800);
                  }}
                  className="w-full h-10 rounded-xl bg-[#0D0E12] text-white text-[12px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedRef ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedRef ? 'Code ACEIT500 Copied' : 'Copy Code: ACEIT500'}</span>
                </button>
              )}
            </div>
          );
        }

        return (
          <div className="bg-white rounded-2xl border border-black/6 divide-y divide-black/6 overflow-hidden shadow-xs">
            {menuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveMenuItem(item.id)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-[#FAFBF2] active:bg-[#F2F3E6] transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${item.iconBg}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold text-[#101828] leading-tight">
                        {item.label}
                      </div>
                      <div className="text-[10.5px] text-[#6B7280] leading-tight truncate mt-0.5">
                        {item.sub}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                </button>
              );
            })}
          </div>
        );
      }

      case 'watchlist': {
        const assetLists = customWatchlists.filter((w) => w.assetClass === activeAsset);
        const activeList =
          assetLists.find((w) => w.id === activeWatchlistId) ?? assetLists[0] ?? null;

        const WL_TYPES: WatchlistType[] = [
          'Swing',
          'Intraday',
          'Long Term',
          'Dividend',
          'Breakout',
          'Custom',
        ];
        const WL_COLORS = ['#0F766E', '#2563EB', '#7C3AED', '#E11D48', '#D97706', '#059669'];

        const rawItems = activeList
          ? (activeList.instrumentIds
              .map((id) => allMap.get(id))
              .filter(Boolean) as Instrument[]).filter((i) => i.assetClass === activeAsset)
          : (watchlistIds
              .map((id) => allMap.get(id))
              .filter(Boolean) as Instrument[]).filter((i) => i.assetClass === activeAsset);

        const sortedItems = sortInstruments(rawItems, wlSortKey, wlSortDir);

        const addCandidates = wlAddOpen
          ? instruments.filter((item) => {
              const q = wlAddQuery.trim().toLowerCase();
              if (!q) return true;
              return (
                item.symbol.toLowerCase().includes(q) ||
                item.name.toLowerCase().includes(q)
              );
            })
          : [];

        return (
          <div className="space-y-3">
            {/* Multi-Watchlist Tabs + Create New button */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {assetLists.map((wl) => {
                const selected = activeList?.id === wl.id;
                return (
                  <button
                    key={wl.id}
                    type="button"
                    onClick={() => {
                      setActiveWatchlistId(wl.id);
                      setWlRenameOpen(false);
                      setWlAddOpen(false);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer border transition-colors ${
                      selected
                        ? 'bg-[#0D0E12] text-white border-[#0D0E12]'
                        : 'bg-white text-[#374151] border-black/10 hover:bg-black/5'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: wl.color }}
                    />
                    <span>{wl.name}</span>
                    <span className="text-[9px] opacity-65 font-mono">{wl.instrumentIds.length}</span>
                  </button>
                );
              })}

              {onCreateWatchlist && (
                <button
                  type="button"
                  onClick={() => {
                    setWlCreateOpen((v) => !v);
                    setWlAddOpen(false);
                    setWlRenameOpen(false);
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer bg-[#0F766E] text-white hover:bg-[#0D625B]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New</span>
                </button>
              )}
            </div>

            {/* Inline Create Watchlist Form */}
            {wlCreateOpen && onCreateWatchlist && (
              <div className="rounded-2xl bg-white border border-black/10 p-3 space-y-2.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-extrabold text-[#0D0E12]">
                    Create {activeAsset} Watchlist
                  </span>
                  <button
                    type="button"
                    onClick={() => setWlCreateOpen(false)}
                    className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                  >
                    <span className="text-[10px] font-semibold text-[#6B7280]">Close</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={wlNewName}
                  onChange={(e) => setWlNewName(e.target.value)}
                  placeholder="e.g. Momentum Breakouts"
                  className="w-full h-9 rounded-xl border border-black/12 px-3 text-[12px] font-semibold outline-none bg-[#FAFBF2]"
                />
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {WL_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setWlNewType(t)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer border ${
                        wlNewType === t
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-white text-[#4B5563] border-black/10'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {WL_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setWlNewColor(hex)}
                        className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                          wlNewColor === hex ? 'ring-2 ring-offset-2 ring-[#0D0E12] scale-110' : ''
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Color ${hex}`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!wlNewName.trim()}
                    onClick={() => {
                      const createdId = onCreateWatchlist({
                        name: wlNewName.trim(),
                        type: wlNewType,
                        color: wlNewColor,
                        assetClass: activeAsset,
                      });
                      setActiveWatchlistId(createdId);
                      setWlNewName('');
                      setWlCreateOpen(false);
                    }}
                    className="h-8 px-3.5 rounded-lg bg-[#0D0E12] text-white text-[11px] font-bold cursor-pointer disabled:opacity-40"
                  >
                    Create List
                  </button>
                </div>
              </div>
            )}

            {/* Active Watchlist Header + Rename / Delete / Add */}
            {activeList && (
              <div className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2 border border-black/6">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeList.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-extrabold text-[#0D0E12] truncate">
                      {activeList.name}
                    </div>
                    <div className="text-[9.5px] font-semibold text-[#6B7280]">
                      {activeList.type} · {sortedItems.length} saved
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onToggleWatchInList && (
                    <button
                      type="button"
                      onClick={() => {
                        setWlAddOpen((v) => !v);
                        setWlRenameOpen(false);
                      }}
                      className="h-7 px-2 rounded-lg bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add</span>
                    </button>
                  )}
                  {onRenameWatchlist && (
                    <button
                      type="button"
                      onClick={() => {
                        setWlRenameText(activeList.name);
                        setWlRenameOpen((v) => !v);
                        setWlAddOpen(false);
                      }}
                      className="w-7 h-7 rounded-lg hover:bg-black/5 flex items-center justify-center cursor-pointer text-[#4B5563]"
                      aria-label="Rename watchlist"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {onDeleteWatchlist && assetLists.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteWatchlist(activeList.id);
                        setActiveWatchlistId(null);
                      }}
                      className="w-7 h-7 rounded-lg hover:bg-rose-50 flex items-center justify-center cursor-pointer text-[#DC2626]"
                      aria-label="Delete watchlist"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Inline Rename Form */}
            {wlRenameOpen && activeList && onRenameWatchlist && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={wlRenameText}
                  onChange={(e) => setWlRenameText(e.target.value)}
                  className="flex-1 h-8 rounded-lg border border-black/15 px-2.5 text-[12px] font-semibold bg-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (wlRenameText.trim()) onRenameWatchlist(activeList.id, wlRenameText.trim());
                    setWlRenameOpen(false);
                  }}
                  className="h-8 px-3 rounded-lg bg-[#0D0E12] text-white text-[11px] font-bold cursor-pointer"
                >
                  Save
                </button>
              </div>
            )}

            {/* Inline Add Instruments Picker */}
            {wlAddOpen && activeList && onToggleWatchInList && (
              <div className="rounded-2xl bg-white border border-black/10 p-2.5 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                  <input
                    type="text"
                    value={wlAddQuery}
                    onChange={(e) => setWlAddQuery(e.target.value)}
                    placeholder={`Search ${activeAsset} to add…`}
                    className="w-full h-8 rounded-lg border border-black/10 pl-8 pr-3 text-[11.5px] bg-[#FAFBF2] outline-none"
                  />
                </div>
                <div className="max-h-[190px] overflow-y-auto divide-y divide-black/5">
                  {addCandidates.map((item) => {
                    const added = activeList.instrumentIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onToggleWatchInList(activeList.id, item.id)}
                        className="w-full flex items-center justify-between gap-2 py-2 px-1.5 text-left hover:bg-black/[0.03] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-bold text-[#0D0E12] truncate">{item.symbol}</div>
                          <div className="text-[9.5px] text-[#6B7280] truncate">{item.name} · {formatMarketCap(item)}</div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                            added ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-black/5 text-[#374151]'
                          }`}
                        >
                          {added ? 'Added' : '+ Add'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sort Bar */}
            {sortedItems.length > 1 &&
              renderSortBar(wlSortKey, wlSortDir, setWlSortKey, setWlSortDir)}

            {/* Watchlist Rows */}
            <div className="space-y-2">
              {sortedItems.length === 0 ? (
                <p className="text-[13px] text-[#6B7280] text-center py-8">
                  No items in {activeList ? `"${activeList.name}"` : 'this watchlist'} yet. Tap <strong>+ Add</strong> above to add {activeAsset}.
                </p>
              ) : (
                sortedItems.map((item) =>
                  renderInstrumentRow(
                    item,
                    true,
                    activeList
                      ? (id) => activeList.instrumentIds.includes(id)
                      : undefined,
                    activeList && onToggleWatchInList
                      ? (id) => onToggleWatchInList(activeList.id, id)
                      : undefined,
                  ),
                )
              )}
            </div>
          </div>
        );
      }

      case 'events': {
        const monthStart = new Date(calMonth.year, calMonth.month, 1);
        const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
        // Monday-first offset (0 = Mon ... 6 = Sun)
        const startOffset = (monthStart.getDay() + 6) % 7;
        const monthLabel = monthStart.toLocaleString('en-US', {
          month: 'long',
          year: 'numeric',
        });

        const eventsByDate = new Map<string, MarketEvent[]>();
        events.forEach((evt) => {
          const arr = eventsByDate.get(evt.isoDate) ?? [];
          arr.push(evt);
          eventsByDate.set(evt.isoDate, arr);
        });

        const cells: (number | null)[] = [
          ...Array.from({ length: startOffset }, () => null),
          ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
        ];
        while (cells.length % 7 !== 0) cells.push(null);

        const formatIso = (day: number) =>
          `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(
            day,
          ).padStart(2, '0')}`;

        const visibleEvents = selectedIsoDate
          ? events.filter((e) => e.isoDate === selectedIsoDate)
          : events;

        const changeMonth = (delta: number) => {
          setCalMonth((prev) => {
            const d = new Date(prev.year, prev.month + delta, 1);
            return { year: d.getFullYear(), month: d.getMonth() };
          });
        };

        const formatRelTime = (epochSec: number) => {
          if (!epochSec) return 'Latest';
          const diff = Math.max(0, Math.floor(Date.now() / 1000) - epochSec);
          if (diff < 60) return 'Just now';
          if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
          if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
          return `${Math.floor(diff / 86400)}d ago`;
        };

        const filteredByCategory = events.filter((evt) => {
          if (eventCategoryFilter === 'All') return true;
          if (eventCategoryFilter === 'Macro') return evt.category === 'Global' || evt.category === 'Policy' || evt.category === 'Economic';
          if (eventCategoryFilter === 'Dividend') return evt.category === 'Dividend';
          if (eventCategoryFilter === 'Split') return evt.category === 'Split' || evt.category === 'Bonus';
          if (eventCategoryFilter === 'Rights') return evt.category === 'Rights Issue' || evt.category === 'Buyback';
          if (eventCategoryFilter === 'Earnings') return evt.category === 'Earnings';
          return true;
        });

        const visibleEventsFiltered = selectedIsoDate
          ? filteredByCategory.filter((e) => e.isoDate === selectedIsoDate)
          : filteredByCategory;

        const visibleMacroNews = macroNews.filter((item) => {
          if (macroFilter === 'all') return true;
          if (macroFilter === 'india') return item.topic === 'India PM & FM';
          if (macroFilter === 'trump') return item.topic === 'Trump & US';
          return item.topic === 'Global & Fed';
        });

        return (
          <div className="space-y-3">
            {/* Segmented Tab Switch: Calendar | Global & Macro | Asset News */}
            <div className="grid grid-cols-3 gap-1 bg-black/5 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setEventsTab('calendar')}
                className={`py-2 px-1 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-all whitespace-nowrap ${
                  eventsTab === 'calendar'
                    ? 'bg-white text-[#0D0E12] shadow-xs'
                    : 'text-[#6B7280]'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Calendar</span>
              </button>
              <button
                type="button"
                onClick={() => setEventsTab('global')}
                className={`py-2 px-1 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-all whitespace-nowrap ${
                  eventsTab === 'global'
                    ? 'bg-white text-[#0D0E12] shadow-xs'
                    : 'text-[#6B7280]'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5 shrink-0" />
                <span>Global</span>
              </button>
              <button
                type="button"
                onClick={() => setEventsTab('news')}
                className={`py-2 px-1 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-all whitespace-nowrap ${
                  eventsTab === 'news'
                    ? 'bg-white text-[#0D0E12] shadow-xs'
                    : 'text-[#6B7280]'
                }`}
              >
                <Newspaper className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{activeAsset}</span>
              </button>
            </div>

            {eventsTab === 'global' ? (
              <div className="space-y-2.5">
                {/* Interactive Macro Source Filter */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {([
                    { id: 'all', label: 'All World' },
                    { id: 'india', label: 'PM & FM India' },
                    { id: 'trump', label: 'Trump & US' },
                    { id: 'global', label: 'Fed & Global' },
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMacroFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        macroFilter === tab.id
                          ? 'bg-[#0D0E12] text-white'
                          : 'bg-black/5 text-[#4B5563] hover:bg-black/10'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {macroNewsLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3, 4].map((k) => (
                      <div key={k} className="h-[72px] rounded-2xl bg-white/70 border border-black/6 animate-pulse" />
                    ))}
                  </div>
                ) : visibleMacroNews.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 text-center text-[12.5px] text-[#6B7280] border border-black/6">
                    No live global headlines available right now. Check back shortly.
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-black/6 divide-y divide-black/6 overflow-hidden">
                    {visibleMacroNews.map((item, idx) => (
                      <a
                        key={item.id || `mac-news-${idx}`}
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-2.5 p-3 hover:bg-[#FAFBF4] active:bg-[#F3F4E4] transition-colors"
                      >
                        {item.thumbnail && (
                          <img
                            src={item.thumbnail}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-xl object-cover shrink-0 bg-black/5"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[10.5px] font-medium text-[#6B7280] truncate">
                            <span className="font-semibold text-[#0D0E12]">{item.topic}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{item.publisher}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{formatRelTime(item.publishedAt)}</span>
                          </div>
                          <div className="text-[12.5px] font-semibold text-[#0D0E12] leading-snug mt-0.5 line-clamp-2">
                            {item.title}
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-[#6B7280] shrink-0 mt-0.5" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ) : eventsTab === 'news' ? (
              <div className="space-y-2.5">
                {assetNewsLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3, 4].map((k) => (
                      <div key={k} className="h-[74px] rounded-2xl bg-white/70 border border-black/6 animate-pulse" />
                    ))}
                  </div>
                ) : assetNews.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 text-center text-[12.5px] text-[#6B7280] border border-black/6">
                    No live {activeAsset} headlines available right now. Try again shortly.
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-black/6 divide-y divide-black/6 overflow-hidden">
                    {assetNews.map((item, idx) => (
                      <a
                        key={item.id || `ev-news-${idx}`}
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-2.5 p-3 hover:bg-[#FAFBF4] transition-colors"
                      >
                        {item.thumbnail && (
                          <img
                            src={item.thumbnail}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-xl object-cover shrink-0 bg-black/5"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[10.5px] font-medium text-[#6B7280] truncate">
                            <span className="text-[#15803D] font-semibold">{item.publisher}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{formatRelTime(item.publishedAt)}</span>
                          </div>
                          <div className="text-[12.5px] font-semibold text-[#0D0E12] leading-snug mt-0.5 line-clamp-2">
                            {item.title}
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-[#6B7280] shrink-0 mt-0.5" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
            {/* Monthly Calendar Card */}
            <div className="bg-white rounded-2xl p-3 border border-black/8 shadow-xs">
              <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-black/6">
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  className="w-8 h-8 rounded-lg hover:bg-black/5 flex items-center justify-center cursor-pointer"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4 text-[#0D0E12]" />
                </button>
                <span className="text-[13.5px] font-bold text-[#0D0E12]">
                  {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => changeMonth(1)}
                  className="w-8 h-8 rounded-lg hover:bg-black/5 flex items-center justify-center cursor-pointer"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4 text-[#0D0E12]" />
                </button>
              </div>

              {/* Weekday Header */}
              <div className="grid grid-cols-7 text-center text-[10px] font-bold text-[#6B7280] mb-1">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              {/* Calendar Day Grid */}
              <div className="grid grid-cols-7 gap-y-1 text-center">
                {cells.map((day, idx) => {
                  if (day === null) {
                    return <div key={`empty-${idx}`} className="h-9" />;
                  }
                  const iso = formatIso(day);
                  const dayEvents = eventsByDate.get(iso) ?? [];
                  const isToday = iso === '2026-12-23';
                  const isSelected = iso === selectedIsoDate;
                  const hasHigh = dayEvents.some((e) => e.impact === 'High');

                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() =>
                        setSelectedIsoDate((prev) => (prev === iso ? null : iso))
                      }
                      className={`h-9 w-9 mx-auto rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer relative ${
                        isSelected
                          ? 'bg-[#8E2E42] text-white font-bold shadow-xs'
                          : isToday
                          ? 'bg-[#EDEFD9] text-[#0D0E12] font-bold ring-1 ring-[#B0A024]'
                          : 'hover:bg-black/5 text-[#0D0E12]'
                      }`}
                    >
                      <span className="text-[11.5px] font-mono tabular-nums leading-none">
                        {day}
                      </span>
                      {dayEvents.length > 0 && (
                        <div className="flex items-center gap-0.5 mt-1">
                          {dayEvents.slice(0, 3).map((ev) => (
                            <span
                              key={ev.id}
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected
                                  ? 'bg-[#FDE047]'
                                  : hasHigh && ev.impact === 'High'
                                  ? 'bg-[#DC2626]'
                                  : ev.category === 'Dividend'
                                  ? 'bg-[#15803D]'
                                  : 'bg-[#B0A024]'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-black/6 text-[10px] text-[#6B7280]">
                <div className="flex items-center gap-2.5">
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" /> High
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#B0A024]" /> Medium
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" /> Dividend
                  </span>
                </div>
                {selectedIsoDate && (
                  <button
                    type="button"
                    onClick={() => setSelectedIsoDate(null)}
                    className="font-semibold text-[#8E2E42] cursor-pointer"
                  >
                    Show all
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Controls for Corporate Actions & Macro */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(['All', 'Macro', 'Dividend', 'Split', 'Rights', 'Earnings'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setEventCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    eventCategoryFilter === cat
                      ? 'bg-[#0D0E12] text-white'
                      : 'bg-black/5 text-[#4B5563] hover:bg-black/10'
                  }`}
                >
                  {cat === 'Split' ? 'Splits & Bonus' : cat === 'Rights' ? 'Rights & Buyback' : cat}
                </button>
              ))}
            </div>

            {/* Selected Date / Upcoming Events Agenda */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-[#6B7280]">
                <span>
                  {selectedIsoDate
                    ? `Events on ${selectedIsoDate}`
                    : `${eventCategoryFilter === 'All' ? 'All' : eventCategoryFilter} Upcoming Events (${visibleEventsFiltered.length})`}
                </span>
                {selectedIsoDate && (
                  <button
                    type="button"
                    onClick={() => setSelectedIsoDate(null)}
                    className="text-[#8E2E42] cursor-pointer hover:underline"
                  >
                    All dates
                  </button>
                )}
              </div>

              {visibleEventsFiltered.length === 0 ? (
                <div className="bg-white/80 rounded-2xl p-4 text-center text-[12px] text-[#6B7280] border border-black/5">
                  No matching events for this filter/date.
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-black/6 divide-y divide-black/6 overflow-hidden">
                  {visibleEventsFiltered.map((evt) => {
                    const linked = evt.symbol ? allMap.get(evt.symbol) : undefined;
                    return (
                      <div
                        key={evt.id}
                        className="p-3.5 flex items-start justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[10.5px] font-medium text-[#6B7280]">
                            <span>{evt.category}</span>
                            {evt.region && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{evt.region}</span>
                              </>
                            )}
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{evt.date}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{evt.time}</span>
                          </div>
                          <div className="text-[13px] font-bold text-[#0D0E12] mt-0.5 leading-snug">
                            {evt.title}
                          </div>
                          {evt.details && (
                            <p className="text-[11.5px] text-[#6B7280] mt-0.5 leading-snug">
                              {evt.details}
                            </p>
                          )}
                          {(evt.ratioOrAmount || evt.exDate || evt.recordDate) && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-[10.5px] font-mono tabular-nums text-[#374151]">
                              {evt.ratioOrAmount && (
                                <span className="font-bold text-[#15803D]">{evt.ratioOrAmount}</span>
                              )}
                              {evt.exDate && (
                                <span className="text-[#6B7280]">Ex: {evt.exDate}</span>
                              )}
                              {evt.recordDate && (
                                <span className="text-[#6B7280]">Rec: {evt.recordDate}</span>
                              )}
                            </div>
                          )}
                          {linked && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenInstrument(linked.id);
                              }}
                              className="mt-1.5 text-[11px] font-semibold text-[#8E2E42] flex items-center gap-0.5 hover:underline cursor-pointer"
                            >
                              View {linked.symbol} chart
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <span
                          className={`text-[10.5px] font-bold shrink-0 ${
                            evt.impact === 'High'
                              ? 'text-[#B91C1C]'
                              : evt.impact === 'Medium'
                              ? 'text-[#B45309]'
                              : 'text-[#4B5563]'
                          }`}
                        >
                          {evt.impact}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
              </>
            )}
          </div>
        );
      }

      case 'positions': {
        const curr = activeAsset === 'Crypto' || activeAsset === 'US Stocks' ? '$' : '₹';
        const scopedPositions = positions.filter((pos) => {
          const inst = allMap.get(pos.instrumentId);
          return inst ? inst.assetClass === activeAsset : activeAsset === 'Stocks';
        });
        const totalPnl = scopedPositions.reduce((sum, pos) => {
          const live = allMap.get(pos.instrumentId)?.price ?? pos.avgPrice;
          return sum + (live - pos.avgPrice) * pos.qty;
        }, 0);
        const pnlPos = totalPnl >= 0;

        return (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl p-3.5 border border-black/6 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-[#6B7280]">{activeAsset} Open P&amp;L</div>
                <div
                  className={`text-[22px] font-bold font-mono tabular-nums ${
                    pnlPos ? 'text-[#15803D]' : 'text-[#DC2626]'
                  }`}
                >
                  {pnlPos ? '+' : ''}
                  {curr}
                  {totalPnl.toFixed(2)}
                </div>
              </div>
              {scopedPositions.length > 0 && (
                <button
                  type="button"
                  onClick={onSquareOffAll}
                  className="px-3.5 py-2 rounded-xl bg-[#8E2E42] text-white text-[11.5px] font-semibold cursor-pointer hover:bg-[#7A2537]"
                >
                  Exit All
                </button>
              )}
            </div>

            {scopedPositions.length === 0 ? (
              <p className="text-[13px] text-[#6B7280] text-center py-8">
                No active {activeAsset} positions. Execute a trade to see live P&amp;L here.
              </p>
            ) : (
              scopedPositions.map((pos) => {
                const live = allMap.get(pos.instrumentId)?.price ?? pos.avgPrice;
                const pnl = (live - pos.avgPrice) * pos.qty;
                const up = pnl >= 0;
                return (
                  <div
                    key={pos.id}
                    className="bg-white/95 rounded-2xl p-3.5 border border-black/6 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[13.5px] font-bold text-[#0D0E12]">
                          {pos.symbol}
                        </span>
                        <span className="text-[10.5px] text-[#6B7280] ml-2">
                          {pos.qty} Qty · {pos.product}
                        </span>
                      </div>
                      <span
                        className={`text-[13px] font-bold font-mono tabular-nums ${
                          up ? 'text-[#15803D]' : 'text-[#DC2626]'
                        }`}
                      >
                        {up ? '+' : ''}
                        {pos.currency}
                        {pnl.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#6B7280] font-mono tabular-nums">
                      <span>
                        Avg {pos.currency}
                        {pos.avgPrice.toFixed(2)} · LTP {pos.currency}
                        {live.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSquareOff(pos.id)}
                        className="font-sans font-semibold text-[#8E2E42] hover:underline cursor-pointer"
                      >
                        Square Off
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        );
      }

      case 'orders': {
        const scopedOrders = orders.filter((o) => {
          const inst = allMap.get(o.instrumentId);
          return inst ? inst.assetClass === activeAsset : activeAsset === 'Stocks';
        });
        const filtered = scopedOrders.filter((o) =>
          orderFilter === 'ALL' ? true : o.status === orderFilter,
        );
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-1 bg-black/5 p-1 rounded-xl">
              {(['ALL', 'OPEN', 'EXECUTED', 'CANCELLED'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setOrderFilter(tab)}
                  className={`flex-1 py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors ${
                    orderFilter === tab
                      ? 'bg-white text-[#0D0E12] shadow-sm'
                      : 'text-[#6B7280]'
                  }`}
                >
                  {tab === 'ALL' ? 'All' : tab[0] + tab.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <p className="text-[13px] text-[#6B7280] text-center py-8">
                No {orderFilter === 'ALL' ? '' : `${orderFilter.toLowerCase()} `}{activeAsset} orders yet.
              </p>
            ) : (
              <div className="space-y-2">
                {filtered.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white/95 rounded-2xl p-3 border border-black/6 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10.5px] font-extrabold ${
                            ord.side === 'BUY' ? 'text-[#15803D]' : 'text-[#DC2626]'
                          }`}
                        >
                          {ord.side}
                        </span>
                        <span className="text-[13px] font-bold text-[#0D0E12]">
                          {ord.symbol}
                        </span>
                        <span className="text-[10px] text-[#6B7280]">
                          {ord.qty} · {ord.type}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-[#6B7280] font-mono mt-0.5">
                        {ord.id} · {ord.timestamp} · {ord.currency}
                        {ord.price.toFixed(2)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[10.5px] font-bold ${
                          ord.status === 'EXECUTED'
                            ? 'text-[#15803D]'
                            : ord.status === 'OPEN'
                            ? 'text-[#B45309]'
                            : 'text-[#6B7280]'
                        }`}
                      >
                        {ord.status}
                      </span>
                      {ord.status === 'OPEN' && (
                        <button
                          type="button"
                          onClick={() => onCancelOrder(ord.id)}
                          className="p-1 rounded-lg hover:bg-red-50 text-[#DC2626] cursor-pointer"
                          aria-label="Cancel order"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'funds': {
        const curr = activeAsset === 'Crypto' || activeAsset === 'US Stocks' ? '$' : '₹';
        const amt = Math.max(curr === '$' ? 10 : 100, Number(fundAmount) || 0);
        const scopedPos = positions.filter((p) => {
          const inst = allMap.get(p.instrumentId);
          return inst ? inst.assetClass === activeAsset : activeAsset === 'Stocks';
        });
        const usedMargin = scopedPos.reduce((sum, p) => {
          const live = allMap.get(p.instrumentId)?.price ?? p.avgPrice;
          return sum + Math.abs(p.qty) * live;
        }, 0);
        const openingBalance = fundsBalance + usedMargin;
        const withdrawable = Math.max(0, fundsBalance);
        const presets = curr === '$' ? ['100', '500', '1000', '5000'] : ['5000', '10000', '25000', '50000'];

        const usedPct =
          openingBalance > 0 ? Math.min(100, Math.round((usedMargin / openingBalance) * 100)) : 0;

        return (
          <div className="space-y-4">
            {/* Compact High-Efficiency Wallet Card */}
            <div className="rounded-2xl bg-[#0F172A] text-white p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-white/60">
                    {activeAsset} trading balance
                  </div>
                  <div className="text-[30px] leading-tight font-bold font-mono tabular-nums tracking-tight mt-0.5">
                    {curr}
                    {fundsBalance.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-1.5 font-mono tabular-nums">
                  <div>
                    <div className="text-[10px] font-sans text-white/55">Used margin</div>
                    <div className="text-[12.5px] font-semibold text-white">
                      {curr}{usedMargin.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-white/55">Withdrawable</div>
                    <div className="text-[12.5px] font-semibold text-[#4ADE80]">
                      {curr}{withdrawable.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Margin Utilization Meter */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10.5px] text-white/60">
                  <span>Margin utilization</span>
                  <span className="font-mono tabular-nums text-white/85">{usedPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#4ADE80] transition-all duration-300"
                    style={{ width: `${usedPct}%` }}
                  />
                </div>
              </div>

              {/* Primary Transfer CTAs */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onUpdateFunds(amt)}
                  className="h-11 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] active:scale-[0.985] text-[#052E16] font-bold text-[13px] flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <ArrowDownLeft className="w-4 h-4 stroke-[2.4]" />
                  <span>Add Funds</span>
                </button>
                <button
                  type="button"
                  disabled={fundsBalance <= 0}
                  onClick={() => onUpdateFunds(-Math.min(amt, fundsBalance))}
                  className="h-11 rounded-xl bg-white/12 hover:bg-white/20 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.985] text-white font-semibold text-[13px] flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <ArrowUpRight className="w-4 h-4 stroke-[2.2]" />
                  <span>Withdraw</span>
                </button>
              </div>
            </div>

            {/* Streamlined Quick Amount & Method Selector */}
            <div className="space-y-2.5 px-0.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#0D0E12]">
                  Transfer amount
                </span>
                <div className="flex items-center gap-1 bg-black/5 p-0.5 rounded-lg">
                  {([
                    { id: 'upi', label: 'UPI' },
                    { id: 'bank', label: 'NetBanking' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFundMethod(m.id)}
                      className={`px-2.5 py-1 rounded-md text-[10.5px] font-semibold cursor-pointer transition-colors ${
                        fundMethod === m.id ? 'bg-white text-[#0D0E12] shadow-xs' : 'text-[#6B7280]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 bg-white rounded-xl border border-black/10 px-3 h-11">
                <span className="text-[15px] font-bold text-[#6B7280] font-mono">{curr}</span>
                <input
                  type="number"
                  min={curr === '$' ? 10 : 100}
                  value={fundAmount}
                  onChange={(e) => setFundAmount(e.target.value)}
                  className="flex-1 bg-transparent font-mono tabular-nums font-bold text-[16px] text-[#0D0E12] outline-none"
                />
                <span className="text-[10.5px] text-[#15803D] font-medium shrink-0">
                  {fundMethod === 'upi' ? 'Instant · 0% fee' : 'T+0 settlement'}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {presets.map((preset) => {
                  const val = Number(preset);
                  const active = Number(fundAmount) === val;
                  const label = val >= 1000 ? `+${curr}${val / 1000}k` : `+${curr}${val}`;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFundAmount(preset)}
                      className={`h-9 rounded-lg text-[11.5px] font-mono tabular-nums font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#0D0E12] text-white'
                          : 'bg-black/5 hover:bg-black/10 text-[#0D0E12]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean Hairline Ledger */}
            <div className="bg-white rounded-2xl border border-black/6 divide-y divide-black/6 overflow-hidden">
              {[
                { label: 'Opening balance', value: `${curr}${openingBalance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`, accent: false },
                { label: 'Available cash', value: `${curr}${fundsBalance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`, accent: true },
                { label: 'Used margin', value: `${curr}${usedMargin.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`, accent: false },
                { label: 'Pledged collateral', value: `${curr}0.00`, accent: false },
                { label: 'Withdrawable balance', value: `${curr}${withdrawable.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`, accent: true },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between px-4 py-2.5 gap-2">
                  <span className="text-[12.5px] text-[#6B7280]">{row.label}</span>
                  <span
                    className={`text-[12.5px] font-semibold font-mono tabular-nums ${
                      row.accent ? 'text-[#15803D]' : 'text-[#0D0E12]'
                    }`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
              {/* Inline Linked Bank Row */}
              <div className="flex items-center justify-between px-4 py-3 gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Landmark className="w-4 h-4 text-[#0F766E] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-[#0D0E12] truncate">
                      {userProfile?.bankAccount
                        ? `Bank A/C •••• ${userProfile.bankAccount.slice(-4)}`
                        : 'No bank account linked'}
                    </div>
                    <div className="text-[10.5px] text-[#6B7280] truncate">
                      {userProfile?.bankAccount
                        ? userProfile.ifsc || 'Primary settlement account'
                        : 'Link your bank during KYC to enable withdrawals'}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[11px] font-semibold shrink-0 ${
                    userProfile?.bankAccount ? 'text-[#15803D]' : 'text-[#B45309]'
                  }`}
                >
                  {userProfile?.bankAccount ? 'Verified' : 'Pending'}
                </span>
              </div>
            </div>
          </div>
        );
      }

      case 'profile': {
        const isGuest = !userProfile || userProfile.authMethod === 'guest';
        const avatarUrl = getProfileAvatarUrl(userProfile);
        const initials = getProfileInitials(userProfile);
        const maskedAcct = userProfile?.bankAccount
          ? `•••• ${userProfile.bankAccount.slice(-4)}`
          : 'Not Linked';
        const displayName = isGuest ? 'Guest Trader' : userProfile.fullName;
        const displayPan = isGuest || !userProfile?.pan ? 'NOT LINKED' : userProfile.pan;
        const displayDob = isGuest || !userProfile?.dob ? '—' : userProfile.dob;

        const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
          const file = e.target.files?.[0];
          if (!file || !onUpdateAvatar) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              setAvatarFailed(false);
              onUpdateAvatar(reader.result);
            }
          };
          reader.readAsDataURL(file);
        };

        return (
          <div className="space-y-5">
            {/* Apple-inspired Account identity */}
            <div className="relative overflow-hidden bg-gradient-to-br from-white via-[#F8FAFC] to-[#E8EDF5] rounded-[26px] p-5 border border-white flex items-center gap-4 shadow-[0_14px_36px_rgba(15,23,42,0.09),inset_0_1px_0_white]">
              <div className="pointer-events-none absolute -right-8 -top-10 w-36 h-36 rounded-full bg-gradient-to-br from-sky-100/70 to-violet-100/60 blur-2xl" />
              <div className="relative z-10 w-[62px] h-[62px] rounded-full p-[2px] bg-gradient-to-br from-[#60A5FA] via-[#A78BFA] to-[#34D399] shrink-0 shadow-[0_5px_18px_rgba(59,130,246,0.22)]">
                <div className="w-full h-full rounded-full overflow-hidden bg-[#6B0F33] text-white flex items-center justify-center font-bold text-[17px]">
                  {avatarUrl && !avatarFailed ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    initials
                  )}
                </div>
                {!isGuest && onUpdateAvatar && (
                  <label
                    className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#0D0E12] text-white flex items-center justify-center border-[1.5px] border-white cursor-pointer hover:scale-105 transition-transform"
                    title="Upload profile / PAN photo"
                  >
                    <Camera className="w-2.5 h-2.5" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              <div className="relative z-10 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="text-[17px] font-extrabold tracking-tight text-[#101828] truncate">
                    {displayName}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold shrink-0 ${
                      isGuest
                        ? 'bg-[#FEF3C7] text-[#B45309]'
                        : 'bg-[#DCFCE7] text-[#15803D]'
                    }`}
                  >
                    {isGuest ? 'Guest' : 'KYC Active'}
                  </span>
                </div>
                <div className="text-[12px] text-[#667085] truncate mt-1">
                  {isGuest
                    ? 'Complete PAN & KYC to activate full investing'
                    : userProfile.email || `+91 ${userProfile.phone}`}
                </div>
              </div>
            </div>

            {/* Digital PAN Card Preview showing Person Photo linked to Login Mail */}
            {!isGuest && (
              <div className="relative overflow-hidden rounded-[24px] p-4 bg-gradient-to-br from-[#DCEBFA] via-[#E9F2FC] to-[#C8DDF4] border border-white shadow-[0_12px_28px_rgba(34,84,135,0.13),inset_0_1px_0_white] text-[#123B5D]">
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#0369A1]/15">
                  <div>
                    <div className="text-[8.5px] font-extrabold tracking-widest uppercase text-[#075985]">
                      Income Tax Department
                    </div>
                    <div className="text-[10px] font-bold text-[#0C4A6E]">
                      Permanent Account Number Card
                    </div>
                  </div>
                  <span className="px-1.5 py-0.5 rounded bg-[#0284C7]/15 text-[8.5px] font-extrabold tracking-wider text-[#075985]">
                    PAN
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 mt-2.5">
                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div>
                      <div className="text-[8px] font-bold uppercase tracking-wider text-[#0369A1]/75">
                        Name
                      </div>
                      <div className="text-[12.5px] font-extrabold text-[#082F49] truncate uppercase">
                        {displayName}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div>
                        <div className="text-[8px] font-bold uppercase tracking-wider text-[#0369A1]/75">
                          PAN Number
                        </div>
                        <div className="text-[12px] font-black font-mono tracking-wider text-[#082F49]">
                          {displayPan}
                        </div>
                      </div>
                      <div>
                        <div className="text-[8px] font-bold uppercase tracking-wider text-[#0369A1]/75">
                          DOB
                        </div>
                        <div className="text-[11px] font-bold font-mono text-[#082F49]">
                          {displayDob}
                        </div>
                      </div>
                    </div>
                    {userProfile.email && (
                      <div className="text-[9.5px] font-semibold text-[#075985] truncate">
                        Linked mail: {userProfile.email}
                      </div>
                    )}
                  </div>

                  {/* PAN Portrait Photo Box */}
                  <div className="relative w-[62px] h-[72px] rounded-lg overflow-hidden bg-white border-[2px] border-white shadow-md shrink-0">
                    {avatarUrl && !avatarFailed ? (
                      <img
                        src={avatarUrl}
                        alt={`${displayName} PAN photo`}
                        className="w-full h-full object-cover"
                        onError={() => setAvatarFailed(true)}
                      />
                    ) : (
                      <div className="w-full h-full bg-[#075985] text-white flex items-center justify-center font-extrabold text-[18px]">
                        {initials}
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#075985]/80 text-[6.5px] text-white font-bold text-center py-[1px] tracking-wider uppercase">
                      Verified
                    </div>
                  </div>
                </div>
              </div>
            )}

            {isGuest && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartOnboarding();
                }}
                className="w-full h-12 rounded-2xl bg-gradient-to-b from-[#1677E8] to-[#075CC7] hover:brightness-105 text-white font-bold text-[13px] shadow-[0_8px_20px_rgba(22,119,232,0.22),inset_0_1px_0_rgba(255,255,255,0.3)] cursor-pointer transition-all active:scale-[0.985]"
              >
                Complete Sign Up &amp; KYC
              </button>
            )}

            {showAccountDetails ? (
              <div className="space-y-3 animate-fade-in">
                <button
                  type="button"
                  onClick={() => setShowAccountDetails(false)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white border border-[#E4E7EC] text-[12px] font-bold text-[#344054] hover:bg-[#F8FAFC] cursor-pointer shadow-sm"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Back to Account</span>
                </button>

                {/* Account & Demat Details */}
                <div className="bg-white rounded-[22px] border border-[#E5E7EB] overflow-hidden shadow-[0_8px_24px_rgba(15,23,42,0.055)]">
                  <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#EAECF0] text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#667085]">
                    Account Details
                  </div>
                  <div className="divide-y divide-black/5">
                    {[
                      { label: 'Client ID', value: isGuest || !userProfile?.kycComplete ? 'Pending KYC' : `ACE-${(userProfile.phone || '0000').slice(-4)}` },
                      { label: 'Demat BO ID', value: 'Not Linked' },
                      { label: 'PAN', value: displayPan },
                      { label: 'Date of Birth', value: displayDob },
                      { label: 'Mobile', value: userProfile?.phone ? `+91 ${userProfile.phone}` : 'Not Linked' },
                      { label: 'Email', value: userProfile?.email || 'Not Linked' },
                      { label: 'Segments', value: 'NSE · BSE · F&O · CRYPTO' },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between px-4 py-3 gap-3">
                        <span className="text-[12px] text-[#667085]">{row.label}</span>
                        <span className="text-[12px] font-semibold text-[#101828] font-mono tabular-nums truncate">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Linked Bank & Profile */}
                <div className="bg-white rounded-2xl border border-black/6 overflow-hidden shadow-xs">
                  <div className="px-3.5 py-2 bg-[#FAFBF2] border-b border-black/6 text-[10.5px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                    Bank &amp; Nominee
                  </div>
                  <div className="divide-y divide-black/5">
                    {[
                      { label: 'Primary Bank', value: userProfile?.bankAccount ? `A/C ${maskedAcct}` : 'Not Linked' },
                      { label: 'IFSC Code', value: userProfile?.ifsc || 'Not Linked' },
                      { label: 'Income Range', value: userProfile?.incomeRange || '—' },
                      { label: 'Experience', value: userProfile?.experience || '—' },
                      { label: 'Nominee', value: userProfile?.nominee || 'Not Added' },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between px-3.5 py-2 gap-2">
                        <span className="text-[11.5px] text-[#6B7280]">{row.label}</span>
                        <span className="text-[11.5px] font-bold text-[#0D0E12] font-mono tabular-nums truncate">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAccountDetails(true)}
                className="w-full bg-white rounded-[20px] px-4 py-4 border border-[#E4E7EC] shadow-[0_8px_22px_rgba(15,23,42,0.055)] flex items-center gap-3.5 hover:bg-[#F8FAFC] active:scale-[0.99] transition-all cursor-pointer text-left"
              >
                <div className="w-11 h-11 rounded-[15px] bg-gradient-to-br from-[#E8F1FF] to-[#D9E8FF] text-[#1769C2] flex items-center justify-center shrink-0">
                  <UserRound className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold text-[#0D0E12] leading-tight">
                    Account Details
                  </div>
                  <div className="text-[11px] text-[#667085] mt-1 truncate">
                    Personal · Demat · PAN · Bank &amp; Nominee
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
              </button>
            )}

            {/* Market Workspace Selector */}
            <div className="space-y-3">
              <div className="text-[10px] font-extrabold tracking-[0.13em] uppercase text-[#667085] px-1">
                Market Workspace
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['Stocks', 'Crypto', 'MF/ETF', 'US Stocks', 'Real Estate'] as AssetClass[]).map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => {
                      onSwitchAsset(cls);
                      onClose();
                    }}
                    className={`h-11 rounded-[15px] text-[12px] font-bold border cursor-pointer transition-all shadow-sm ${cls === 'Real Estate' ? 'col-span-2 ' : ''}${
                      activeAsset === cls
                        ? isDark
                          ? 'bg-[#4ADE80] text-[#052E16] border-[#4ADE80]'
                          : 'bg-[#0D0E12] text-white border-[#0D0E12]'
                         : cls === 'Real Estate' ? 'bg-gradient-to-r from-[#FFF7ED] to-[#F5E8D8] text-[#75421F] border-[#E7C9A5] shadow-[0_5px_16px_rgba(120,75,35,0.08)]' : 'bg-white text-[#344054] border-[#E4E7EC] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="w-full h-12 rounded-[18px] border border-[#FECACA] bg-white text-[#DC2626] font-bold text-[13px] flex items-center justify-center gap-2 hover:bg-[#FEF2F2] cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Return to Welcome Screen</span>
            </button>
          </div>
        );
      }

      case 'search': {
        const q = searchQuery.trim().toLowerCase();
        const combined = [...indices, ...instruments];
        const results = q
          ? combined.filter(
              (item) =>
                item.symbol.toLowerCase().includes(q) ||
                item.name.toLowerCase().includes(q) ||
                item.assetClass.toLowerCase().includes(q) ||
                (item.sector?.toLowerCase().includes(q) ?? false),
            )
          : combined.slice(0, 14);

        const existingYahoo = new Set(combined.map((item) => getYahooSymbol(item).toUpperCase()));
        const extraRemote = remoteResults.filter(
          (r) => !existingYahoo.has(r.yahooSymbol.toUpperCase()),
        );

        const handlePickRemote = async (item: RemoteSearchResult) => {
          if (!onOpenRemoteInstrument || openingRemoteSymbol) return;
          setOpeningRemoteSymbol(item.yahooSymbol);
          const quotes = await fetchLiveQuotes([item.yahooSymbol]);
          const inst = buildInstrumentFromSearch(item, quotes[item.yahooSymbol]);
          setOpeningRemoteSymbol(null);
          onClose();
          onOpenRemoteInstrument(inst);
        };

        return (
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any NSE, BSE, US stock, ETF, Crypto..."
                className="w-full h-11 rounded-full bg-white border border-black/15 pl-10 pr-4 text-[13.5px] outline-none focus:border-[#8E2E42]"
              />
            </div>

            <div className="space-y-2">
              {results.map((item) => renderInstrumentRow(item, true))}

              {q.length >= 2 && (remoteSearching || extraRemote.length > 0) && (
                <div className="pt-2 space-y-2">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B7280] px-1">
                    {remoteSearching ? 'Searching global markets…' : 'Live Market Results'}
                  </div>
                  {extraRemote.map((item) => {
                    const isOpening = openingRemoteSymbol === item.yahooSymbol;
                    return (
                      <button
                        key={item.yahooSymbol}
                        type="button"
                        disabled={Boolean(openingRemoteSymbol)}
                        onClick={() => handlePickRemote(item)}
                        className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white border border-black/8 hover:bg-[#FAFBF4] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 text-left"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-bold text-[#0D0E12] truncate">
                              {item.symbol}
                            </span>
                            <span className="text-[9.5px] font-semibold px-1.5 py-[1px] rounded-full bg-[#EEF2FF] text-[#3730A3]">
                              {item.exchange}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6B7280] truncate">{item.name}</p>
                        </div>
                        <span className="text-[11px] font-semibold text-[#15803D] shrink-0">
                          {isOpening ? 'Loading…' : 'Open Live →'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {results.length === 0 && !remoteSearching && extraRemote.length === 0 && (
                <p className="text-[12.5px] text-[#6B7280] text-center py-6">
                  No matching instruments found.
                </p>
              )}
            </div>
          </div>
        );
      }

      case 'options': {
        const optQty = activeAsset === 'Crypto' || activeAsset === 'US Stocks' ? 1 : 25;
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11.5px] bg-white rounded-xl p-2.5 border border-black/6">
              <span className="font-bold text-[#0D0E12]">{spotLabel}</span>
              <span className="font-mono tabular-nums font-bold text-[#15803D]">
                {spotCurr}
                {spotPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-black/6 overflow-hidden">
              <div className="grid grid-cols-[0.72fr_1.45fr_0.92fr_1.45fr_0.72fr] text-[10px] font-bold text-[#6B7280] bg-black/[0.03] px-1.5 py-2 text-center">
                <span>OI</span>
                <span className="text-[#15803D]">CALL (B/S)</span>
                <span>Strike</span>
                <span className="text-[#DC2626]">PUT (B/S)</span>
                <span>OI</span>
              </div>
              {optionChain.map((row) => (
                <div
                  key={row.strike}
                  className="grid grid-cols-[0.72fr_1.45fr_0.92fr_1.45fr_0.72fr] items-center text-[10.5px] font-mono tabular-nums px-1.5 py-2 border-t border-black/5 text-center gap-0.5"
                >
                  <span className="text-[#6B7280] text-[9.5px]">{row.callOi}</span>

                  {/* CALL side: Price + Buy / Sell buttons */}
                  <div className="flex flex-col items-center gap-1">
                    <span className="font-bold text-[#15803D] leading-none">
                      {spotCurr}
                      {row.callLtp.toFixed(1)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onQuickTrade(spotTradeId, 'BUY', optQty);
                          onClose();
                        }}
                        aria-label={`Buy ${row.strike} Call`}
                        className="px-2 py-[2px] rounded-md bg-[#16A34A] hover:bg-[#15803D] active:scale-95 text-white font-sans text-[9.5px] font-extrabold leading-none cursor-pointer transition-all"
                      >
                        Buy
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onQuickTrade(spotTradeId, 'SELL', optQty);
                          onClose();
                        }}
                        aria-label={`Sell ${row.strike} Call`}
                        className="px-2 py-[2px] rounded-md bg-[#DC2626] hover:bg-[#B91C1C] active:scale-95 text-white font-sans text-[9.5px] font-extrabold leading-none cursor-pointer transition-all"
                      >
                        Sell
                      </button>
                    </div>
                  </div>

                  <span className="font-bold text-[#0D0E12] bg-[#EDEFD9]/80 rounded-md py-1 text-[10.5px]">
                    {row.strike}
                  </span>

                  {/* PUT side: Price + Buy / Sell buttons */}
                  <div className="flex flex-col items-center gap-1">
                    <span className="font-bold text-[#DC2626] leading-none">
                      {spotCurr}
                      {row.putLtp.toFixed(1)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onQuickTrade(spotTradeId, 'BUY', optQty);
                          onClose();
                        }}
                        aria-label={`Buy ${row.strike} Put`}
                        className="px-2 py-[2px] rounded-md bg-[#16A34A] hover:bg-[#15803D] active:scale-95 text-white font-sans text-[9.5px] font-extrabold leading-none cursor-pointer transition-all"
                      >
                        Buy
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onQuickTrade(spotTradeId, 'SELL', optQty);
                          onClose();
                        }}
                        aria-label={`Sell ${row.strike} Put`}
                        className="px-2 py-[2px] rounded-md bg-[#DC2626] hover:bg-[#B91C1C] active:scale-95 text-white font-sans text-[9.5px] font-extrabold leading-none cursor-pointer transition-all"
                      >
                        Sell
                      </button>
                    </div>
                  </div>

                  <span className="text-[#6B7280] text-[9.5px]">{row.putOi}</span>
                </div>
              ))}
            </div>
            <p className="text-[10.5px] text-[#6B7280] text-center">
              Use Buy or Sell on any CALL or PUT strike to place an instant {activeAsset === 'Stocks' ? '1-lot' : '1-unit'} order.
            </p>
          </div>
        );
      }

      case 'ipo':
        return (
          <div className="space-y-2.5">
            {ipos.map((ipo) => (
              <div
                key={ipo.id}
                className="bg-white rounded-2xl p-3.5 border border-black/6 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[13.5px] font-bold text-[#0D0E12]">
                      {ipo.name}
                    </div>
                    <div className="text-[11px] text-[#6B7280] mt-0.5">
                      {ipo.status} · Band {ipo.priceBand} · Min {ipo.minInvest}
                    </div>
                  </div>
                  <span className="text-[11px] font-bold font-mono text-[#15803D] shrink-0">
                    {ipo.gmp}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-black/6 text-[11px]">
                  <span className="text-[#6B7280] font-mono">
                    Sub: {ipo.subscription} · Closes {ipo.closes}
                  </span>
                  {ipo.status === 'Open' && (
                    <button
                      type="button"
                      disabled={ipo.applied}
                      onClick={() => onApplyIpo(ipo.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        ipo.applied
                          ? 'bg-green-100 text-[#15803D]'
                          : 'bg-[#142C6E] text-white hover:bg-[#0E2054]'
                      }`}
                    >
                      {ipo.applied ? (
                        <>
                          <Check className="w-3 h-3" /> Applied
                        </>
                      ) : (
                        'Apply Now'
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        );

      case 'portfolio': {
        const assetPositions = positions.filter((pos) => {
          const inst = allMap.get(pos.instrumentId);
          return inst ? inst.assetClass === activeAsset : activeAsset === 'Stocks';
        });
        const displayPositions = assetPositions.length > 0 ? assetPositions : [];
        const curr = activeAsset === 'Crypto' || activeAsset === 'US Stocks' ? '$' : '₹';
        const invested = displayPositions.reduce((s, p) => s + p.avgPrice * p.qty, 0);
        const current = displayPositions.reduce(
          (s, p) => s + (allMap.get(p.instrumentId)?.price ?? p.avgPrice) * p.qty,
          0,
        );
        const gain = current - invested;
        const pct = invested > 0 ? (gain / invested) * 100 : 0;

        return (
          <div className="space-y-3">
            <div className="bg-[#0D0E12] text-white rounded-2xl p-4 space-y-2">
              <div className="text-[11px] text-white/65">{activeAsset} Portfolio Value</div>
              <div className="text-[26px] font-bold font-mono tabular-nums">
                {curr}
                {current.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="flex items-center justify-between text-[11.5px] pt-2 border-t border-white/15 font-mono tabular-nums">
                <span className="text-white/70">Invested {curr}{invested.toFixed(0)}</span>
                <span className={gain >= 0 ? 'text-[#4ADE80]' : 'text-[#F87171]'}>
                  {gain >= 0 ? '+' : ''}
                  {curr}
                  {gain.toFixed(2)} ({pct.toFixed(2)}%)
                </span>
              </div>
            </div>

            {displayPositions.length === 0 ? (
              <div className="bg-white rounded-2xl p-5 border border-black/6 text-center space-y-1">
                <div className="text-[13px] font-bold text-[#0D0E12]">No {activeAsset} holdings yet</div>
                <p className="text-[11.5px] text-[#6B7280]">
                  Buy any {activeAsset} instrument to track live holdings and P&amp;L here.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {displayPositions.map((pos) => {
                  const live = allMap.get(pos.instrumentId)?.price ?? pos.avgPrice;
                  const val = live * pos.qty;
                  const pnl = val - pos.avgPrice * pos.qty;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenInstrument(pos.instrumentId);
                      }}
                      className="w-full bg-white rounded-2xl p-3 border border-black/6 flex items-center justify-between text-left cursor-pointer hover:bg-neutral-50"
                    >
                      <div>
                        <div className="text-[13px] font-bold text-[#0D0E12]">
                          {pos.symbol}
                        </div>
                        <div className="text-[11px] text-[#6B7280] font-mono">
                          {pos.qty} units · Avg {pos.currency}
                          {pos.avgPrice.toFixed(2)}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-[12.5px] font-bold">
                          {pos.currency}
                          {val.toFixed(0)}
                        </div>
                        <div
                          className={`text-[10.5px] font-semibold ${
                            pnl >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                          }`}
                        >
                          {pnl >= 0 ? '+' : ''}
                          {pos.currency}
                          {pnl.toFixed(2)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      case 'commodities': {
        const pool = allInstruments ?? instruments;
        const commodities = pool.filter((i) => i.assetClass === 'Commodity');
        return (
          <div className="space-y-2">
            {commodities.map((item) => renderInstrumentRow(item, true))}
          </div>
        );
      }

      case 'screener': {
        const drilledSector = screenerSectorId
          ? allSectors.find((s) => s.id === screenerSectorId) ?? null
          : null;

        const indexPool = instruments;
        const basePool =
          screenerTab === 'gainers'
            ? indexPool.filter((i) => i.changePercent >= 0)
            : screenerTab === 'losers'
            ? indexPool.filter((i) => i.changePercent < 0)
            : indexPool;

        const effectivePool = basePool;

        const sortedList = sortInstruments(effectivePool, screenerSortKey, screenerSortDir);

        const sortedSectors = [...allSectors].sort((a, b) => {
          if (sectorListSort === 'chgDesc') return b.changePercent - a.changePercent;
          if (sectorListSort === 'chgAsc') return a.changePercent - b.changePercent;
          return a.name.localeCompare(b.name);
        });

        return (
          <div className="space-y-3">
            {/* Tabs: All / Gainers / Losers / Sectors */}
            <div className="flex items-center gap-1 bg-black/5 p-1 rounded-xl">
              {(
                [
                  ['all', `All (${indexPool.length})`],
                  ['gainers', 'Gainers'],
                  ['losers', 'Losers'],
                  ['sectors', 'Sectors'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setScreenerTab(id);
                    setScreenerSectorId(null);
                    if (id === 'gainers') {
                      setScreenerSortKey('changePercent');
                      setScreenerSortDir('desc');
                    } else if (id === 'losers') {
                      setScreenerSortKey('changePercent');
                      setScreenerSortDir('asc');
                    }
                  }}
                  className={`flex-1 py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer whitespace-nowrap px-1 ${
                    screenerTab === id
                      ? 'bg-white text-[#0D0E12] shadow-sm'
                      : 'text-[#6B7280]'
                  }`}
                >
                  {label}
                </button>
              ))}
              {activeAsset === 'Stocks' && (
                <button
                  type="button"
                  onClick={() => { setScreenerTab('bse'); setScreenerSectorId(null); }}
                  className={`flex-1 py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer whitespace-nowrap px-1 ${screenerTab === 'bse' ? 'bg-white text-[#0D0E12] shadow-sm' : 'text-[#6B7280]'}`}
                >
                  BSE ({bseTotal ? bseTotal.toLocaleString('en-IN') : '5,500+'})
                </button>
              )}
            </div>

            {screenerTab === 'bse' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-bold text-[#6B7280]">
                  <span>Active BSE equity directory</span>
                  <span>{bseFilteredTotal.toLocaleString('en-IN')} listed results</span>
                </div>
                <input
                  value={bseQuery}
                  onChange={(e) => setBseQuery(e.target.value)}
                  placeholder="Search BSE company, symbol, scrip code or ISIN"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-black/10 text-[12px] outline-none focus:border-[#0F766E]"
                />
                {bseLoading && bseItems.length === 0 ? (
                  <div className="py-8 text-center text-[12px] text-[#6B7280]">Loading BSE equity master…</div>
                ) : bseError && bseItems.length === 0 ? (
                  <div className="py-8 text-center text-[12px] text-rose-600">{bseError}</div>
                ) : (
                  <div className="divide-y divide-black/5 rounded-xl overflow-hidden bg-white">
                    {bseItems.map((entry) => (
                      <button
                        key={entry.isin || entry.scripCode}
                        type="button"
                        onClick={async () => {
                          if (!onOpenRemoteInstrument || openingBseSymbol) return;
                          setOpeningBseSymbol(entry.yahooSymbol);
                          try {
                            const quotes = await fetchLiveQuotes([entry.yahooSymbol]);
                            const inst = buildInstrumentFromSearch({
                              yahooSymbol: entry.yahooSymbol,
                              symbol: entry.symbol,
                              name: entry.name,
                              exchange: 'BSE',
                              quoteType: 'EQUITY',
                            }, quotes[entry.yahooSymbol] ?? null);
                            onClose();
                            onOpenRemoteInstrument({ ...inst, assetClass: 'Stocks', currency: '₹', exchange: 'BSE' });
                          } finally {
                            setOpeningBseSymbol(null);
                          }
                        }}
                        disabled={Boolean(openingBseSymbol)}
                        className="w-full min-h-[54px] flex items-center justify-between gap-2.5 px-3 py-2.5 text-left hover:bg-[#F8FAF6] disabled:opacity-60"
                      >
                        <span className="min-w-0 flex items-center gap-2">
                          <StockCircleBadge badgeKey={entry.symbol.toLowerCase()} symbol={entry.symbol} size="sm" isPositive />
                          <span className="min-w-0">
                            <span className="block text-[11px] font-extrabold truncate">{entry.symbol}</span>
                            <span className="block text-[9.5px] text-[#667085] truncate">{entry.name} · {entry.scripCode}</span>
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 shrink-0 text-[#667085]" />
                      </button>
                    ))}
                  </div>
                )}
                {bseItems.length < bseFilteredTotal && (
                  <button type="button" disabled={bseLoadingMore} onClick={() => {
                    if (bseLoadingMore) return;
                    setBseLoadingMore(true);
                    fetchBseDirectory({ q: bseQuery, group: bseGroup, offset: bseItems.length, limit: 60 })
                      .then((res) => setBseItems((prev) => {
                        const seen = new Set(prev.map((x) => x.isin || x.scripCode));
                        return [...prev, ...res.items.filter((x) => !seen.has(x.isin || x.scripCode))];
                      }))
                      .finally(() => setBseLoadingMore(false));
                  }} className="w-full py-2.5 rounded-xl bg-[#0D0E12] text-white text-[11px] font-bold">
                    {bseLoadingMore ? 'Loading…' : `Load more · ${Math.max(0, bseFilteredTotal - bseItems.length).toLocaleString('en-IN')} remaining`}
                  </button>
                )}
              </div>
            ) : screenerTab === 'sectors' ? (
              drilledSector ? (() => {
                const tag = SECTOR_ID_TO_TAG[drilledSector.id];
                const members = indexPool.filter((i) => (tag ? i.sector === tag : false));
                const sortedMembers = sortInstruments(
                  members,
                  screenerSortKey,
                  screenerSortDir,
                );
                return (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setScreenerSectorId(null)}
                      className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#0F766E] cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>All Sectors</span>
                    </button>
                    <div className="rounded-xl bg-white border border-black/8 px-3 py-2 flex items-center justify-between">
                      <div>
                        <div className="text-[13px] font-extrabold text-[#0D0E12]">{drilledSector.name}</div>
                        <div className="text-[10px] text-[#6B7280]">
                          {sortedMembers.length} {activeAsset} assets
                        </div>
                      </div>
                      <span
                        className={`text-[12px] font-mono font-extrabold ${
                          drilledSector.changePercent >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                        }`}
                      >
                        {drilledSector.changePercent >= 0 ? '+' : ''}
                        {drilledSector.changePercent.toFixed(2)}%
                      </span>
                    </div>
                    {renderSortBar(
                      screenerSortKey,
                      screenerSortDir,
                      setScreenerSortKey,
                      setScreenerSortDir,
                    )}
                    <div className="space-y-2">
                      {sortedMembers.map((item) => renderInstrumentRow(item, true))}
                    </div>
                  </div>
                );
              })() : (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ['chgDesc', 'Top % ↓'],
                        ['chgAsc', 'Weak % ↑'],
                        ['name', 'Name A–Z'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSectorListSort(id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer border ${
                          sectorListSort === id
                            ? 'bg-[#0F766E] text-white border-[#0F766E]'
                            : 'bg-white text-[#4B5563] border-black/8'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2">
                    {sortedSectors.map((sec) => {
                      const up = sec.changePercent >= 0;
                      const tot = sec.advances + sec.declines || 1;
                      const pct = Math.round((sec.advances / tot) * 100);
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => setScreenerSectorId(sec.id)}
                          className="w-full rounded-xl bg-white border border-black/6 p-3 text-left hover:bg-[#FAFBF2] cursor-pointer space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[13px] font-extrabold text-[#0D0E12] truncate">
                                {sec.name}
                              </div>
                              <div className="text-[10px] text-[#6B7280]">
                                {sec.advances} Adv · {sec.declines} Dec
                              </div>
                            </div>
                            <span
                              className={`text-[12px] font-mono tabular-nums font-extrabold ${
                                up ? 'text-[#15803D]' : 'text-[#DC2626]'
                              }`}
                            >
                              {up ? '+' : ''}
                              {sec.changePercent.toFixed(2)}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#FEE2E2] overflow-hidden">
                            <div
                              className="h-full bg-[#16A34A]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                    {sortedSectors.length === 0 && (
                      <p className="text-[12px] text-[#6B7280] text-center py-8">
                        No sector groups available for {activeAsset}.
                      </p>
                    )}
                  </div>
                </div>
              )
            ) : (
              <>
                {renderSortBar(
                  screenerSortKey,
                  screenerSortDir,
                  setScreenerSortKey,
                  setScreenerSortDir,
                )}
                <div className="space-y-2">
                  {sortedList.map((item) => renderInstrumentRow(item, true))}
                  {sortedList.length === 0 && <p className="text-[12px] text-[#6B7280] text-center py-8">No constituents available for this index in the current market data.</p>}
                </div>
              </>
            )}
          </div>
        );
      }

      case 'quicktrade': {
        const featured = instruments.slice(0, 6);
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between bg-white rounded-xl p-2.5 border border-black/6">
              <span className="text-[12px] font-semibold text-[#0D0E12]">
                Default Quick Qty
              </span>
              <div className="flex items-center gap-1">
                {[1, 5, 10, 25].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuickQty(q)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer ${
                      quickQty === q
                        ? 'bg-[#0D0E12] text-white'
                        : 'bg-black/5 text-[#4B5563]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {featured.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl p-2.5 border border-black/6 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenInstrument(item.id);
                    }}
                    className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                  >
                    <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={item.change >= 0} />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold text-[#0D0E12] truncate flex items-center gap-1">
                        {item.symbol}
                        <ArrowUpRight className="w-3 h-3 text-[#6B7280]" />
                      </div>
                      <div className="text-[10.5px] font-mono tabular-nums text-[#4B5563]">
                        {item.currency}
                        {item.price.toFixed(2)}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onQuickTrade(item.id, 'BUY', quickQty)}
                      className="h-8 px-3 rounded-lg bg-[#15803D] text-white text-[11px] font-bold cursor-pointer hover:bg-[#166534] active:scale-95"
                    >
                      B {quickQty}
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickTrade(item.id, 'SELL', quickQty)}
                      className="h-8 px-3 rounded-lg bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer hover:bg-[#B91C1C] active:scale-95"
                    >
                      S {quickQty}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'allstocks': {
        const filtered = instruments.filter((i) => i.assetClass === activeAsset);
        const pool = filtered.length > 0 ? filtered : instruments;
        const sorted = sortInstruments(pool, allStocksSortKey, allStocksSortDir);
        const isStocks = activeAsset === 'Stocks';
        const bseGroups = ['ALL', 'A', 'B', 'X', 'T', 'M', 'XT', 'MT', 'Z'];

        const handleOpenBseCompany = async (entry: BseDirectoryItem) => {
          const existing = instruments.find(
            (i) =>
              i.assetClass === 'Stocks' &&
              (i.symbol.toUpperCase() === entry.symbol.toUpperCase() ||
                i.yahooSymbol?.toUpperCase() === entry.yahooSymbol.toUpperCase()),
          );
          if (existing) {
            onClose();
            onOpenInstrument(existing.id);
            return;
          }
          if (!onOpenRemoteInstrument || openingBseSymbol) return;
          setOpeningBseSymbol(entry.yahooSymbol);
          try {
            const quotes = await fetchLiveQuotes([entry.yahooSymbol]);
            const quote = quotes[entry.yahooSymbol] ?? null;
            const inst = buildInstrumentFromSearch(
              {
                yahooSymbol: entry.yahooSymbol,
                symbol: entry.symbol,
                name: entry.name,
                exchange: 'BSE',
                quoteType: 'EQUITY',
              },
              quote,
            );
            onClose();
            onOpenRemoteInstrument({
              ...inst,
              assetClass: 'Stocks',
              currency: '₹',
              exchange: 'BSE',
            });
          } finally {
            setOpeningBseSymbol(null);
          }
        };

        const handleLoadMoreBse = () => {
          if (bseLoadingMore || bseItems.length >= bseFilteredTotal) return;
          setBseLoadingMore(true);
          fetchBseDirectory({
            q: bseQuery,
            group: bseGroup,
            offset: bseItems.length,
            limit: 60,
          })
            .then((res) => {
              setBseItems((prev) => {
                const seen = new Set(prev.map((x) => x.isin || x.scripCode));
                const extra = res.items.filter((x) => !seen.has(x.isin || x.scripCode));
                return [...prev, ...extra];
              });
              setBseFilteredTotal(res.filteredTotal);
            })
            .finally(() => setBseLoadingMore(false));
        };

        return (
          <div className="space-y-2.5">
            {isStocks && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/5">
                <button
                  type="button"
                  onClick={() => setAllStocksTab('curated')}
                  className={`py-1.5 rounded-lg text-[11.5px] font-bold transition-all cursor-pointer ${
                    allStocksTab === 'curated'
                      ? 'bg-[#0D0E12] text-white shadow-xs'
                      : 'text-[#4B5563] hover:text-[#0D0E12]'
                  }`}
                >
                  Live Tracked ({sorted.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAllStocksTab('bse')}
                  className={`py-1.5 rounded-lg text-[11.5px] font-bold transition-all cursor-pointer ${
                    allStocksTab === 'bse'
                      ? 'bg-[#0F766E] text-white shadow-xs'
                      : 'text-[#4B5563] hover:text-[#0D0E12]'
                  }`}
                >
                  All BSE ({bseTotal > 0 ? bseTotal.toLocaleString('en-IN') : '5,200+'})
                </button>
              </div>
            )}

            {(!isStocks || allStocksTab === 'curated') ? (
              <>
                <div className="flex items-center justify-between text-[11px] font-bold text-[#6B7280] px-0.5">
                  <span>All {activeAsset}</span>
                  <span className="font-mono">{sorted.length} assets</span>
                </div>
                {renderSortBar(
                  allStocksSortKey,
                  allStocksSortDir,
                  setAllStocksSortKey,
                  setAllStocksSortDir,
                )}
                <div className="space-y-2">
                  {sorted.map((item) => renderInstrumentRow(item, true))}
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#6B7280] px-0.5">
                  <span>BSE Equity Master</span>
                  <span className="font-mono tabular-nums">
                    {bseFilteredTotal.toLocaleString('en-IN')} of{' '}
                    {bseTotal.toLocaleString('en-IN')} companies
                  </span>
                </div>

                {/* Search across all 5,200+ BSE listed companies */}
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={bseQuery}
                    onChange={(e) => setBseQuery(e.target.value)}
                    placeholder="Search symbol, company, scrip code or ISIN..."
                    className="w-full h-9 pl-9 pr-8 rounded-xl bg-white border border-black/10 text-[12.5px] font-medium text-[#0D0E12] placeholder:text-[#9CA3AF] outline-none focus:border-[#0F766E]"
                  />
                  {bseQuery && (
                    <button
                      type="button"
                      onClick={() => setBseQuery('')}
                      className="p-1 absolute right-2 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#0D0E12] cursor-pointer"
                      aria-label="Clear BSE search"
                    >
                      <span className="text-[10px] font-semibold">Close</span>
                    </button>
                  )}
                </div>

                {/* BSE Group Filter Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {bseGroups.map((grp) => {
                    const active = bseGroup === grp;
                    const count = grp === 'ALL' ? bseTotal : (bseGroupCounts[grp] ?? 0);
                    return (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setBseGroup(grp)}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0F766E] text-white'
                            : 'bg-white border border-black/8 text-[#4B5563] hover:bg-black/[0.03]'
                        }`}
                      >
                        {grp === 'ALL' ? 'All' : `Grp ${grp}`}
                        {count > 0 && (
                          <span className="ml-1 opacity-75 font-mono text-[9.5px]">
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {bseLoading && bseItems.length === 0 ? (
                  <div className="py-10 text-center text-[12.5px] font-medium text-[#6B7280]">
                    Loading live BSE equity directory...
                  </div>
                ) : bseError && bseItems.length === 0 ? (
                  <div className="py-8 text-center text-[12.5px] text-[#DC2626] bg-white/80 rounded-xl border border-rose-200 px-4">
                    Could not load BSE master ({bseError}). Try again or use live search.
                  </div>
                ) : bseItems.length === 0 ? (
                  <div className="py-8 text-center text-[12.5px] text-[#6B7280]">
                    No BSE companies match &ldquo;{bseQuery}&rdquo;.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {bseItems.map((entry) => {
                      const isOpening = openingBseSymbol === entry.yahooSymbol;
                      return (
                        <button
                          key={entry.isin || `${entry.scripCode}-${entry.symbol}`}
                          type="button"
                          onClick={() => handleOpenBseCompany(entry)}
                          disabled={Boolean(openingBseSymbol)}
                          className="w-full flex items-center justify-between gap-2.5 py-2.5 px-3 rounded-xl bg-white/90 border border-black/5 hover:bg-white transition-colors text-left cursor-pointer disabled:opacity-60"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <StockCircleBadge
                              badgeKey={entry.symbol.toLowerCase()}
                              symbol={entry.symbol}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[12.5px] font-bold text-[#0D0E12] truncate">
                                  {entry.symbol}
                                </span>
                                <span className="px-1.5 py-[1px] rounded bg-black/6 text-[#374151] text-[9px] font-bold shrink-0">
                                  Grp {entry.group}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#6B7280] truncate">
                                {entry.name} · BSE {entry.scripCode}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[10px] font-semibold text-[#0F766E]">
                              {isOpening ? 'Opening...' : 'Live'}
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#6B7280]" />
                          </div>
                        </button>
                      );
                    })}

                    {bseItems.length < bseFilteredTotal && (
                      <button
                        type="button"
                        onClick={handleLoadMoreBse}
                        disabled={bseLoadingMore}
                        className="w-full py-2.5 rounded-xl bg-[#0D0E12] text-white text-[12px] font-bold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60"
                      >
                        {bseLoadingMore
                          ? 'Loading more...'
                          : `Load more (${(bseFilteredTotal - bseItems.length).toLocaleString('en-IN')} remaining)`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'sector': {
        if (!selectedSector) {
          return (
            <div className="text-center py-8 text-[13px] text-[#6B7280]">
              Select a sector from the rocket panel to view its stocks.
            </div>
          );
        }
        const tag = SECTOR_ID_TO_TAG[selectedSector.id];
        const mergedSectorStocks = new Map<string, Instrument>();
        instruments
          .filter((i) => (tag ? i.sector === tag : false))
          .forEach((item) => mergedSectorStocks.set(item.symbol.toUpperCase(), item));
        // Union the complete NSE Total Market sector feed with any locally tracked
        // instruments that are not present in that official constituent file.
        sectorDirectoryStocks.forEach((item) =>
          mergedSectorStocks.set(item.symbol.toUpperCase(), item),
        );
        const sectorStocks = Array.from(mergedSectorStocks.values());
        const localIds = new Set(instruments.map((item) => item.id));
        const remoteIds = new Set(
          sectorDirectoryStocks.filter((item) => !localIds.has(item.id)).map((item) => item.id),
        );
        const sorted = sortInstruments(sectorStocks, sectorSortKey, sectorSortDir);
        const liveSectorStocks = sectorStocks.filter((item) => item.isLive);
        const advances = liveSectorStocks.filter((item) => item.changePercent > 0).length;
        const declines = liveSectorStocks.filter((item) => item.changePercent < 0).length;
        const unchanged = liveSectorStocks.length - advances - declines;
        const liveTotal = liveSectorStocks.length;
        const breadthBase = liveTotal || 1;
        const advPct = (advances / breadthBase) * 100;
        const flatPct = (unchanged / breadthBase) * 100;
        const decPct = (declines / breadthBase) * 100;
        const isUp = selectedSector.changePercent >= 0;

        return (
          <div className="space-y-3">
            {/* Sector Summary Card */}
            <div className="rounded-2xl bg-white p-3.5 border border-black/6 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Sector Breadth · {sorted.length} stocks · {liveTotal} live quotes
                  </div>
                  <div className="text-[13px] font-bold text-[#0D0E12] mt-0.5">
                    {advances} Advancing · {unchanged} Unchanged · {declines} Declining
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[13px] font-extrabold font-mono tabular-nums ${
                    isUp ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEE2E2] text-[#DC2626]'
                  }`}
                >
                  {isUp ? '+' : ''}
                  {selectedSector.changePercent.toFixed(2)}%
                </span>
              </div>
              <div
                className="mt-2.5 h-2 rounded-full bg-[#FEE2E2] overflow-hidden flex"
                aria-label={`${advances} advancing, ${unchanged} unchanged, ${declines} declining from ${liveTotal} live quotes`}
              >
                <div
                  className="h-full bg-gradient-to-r from-[#22C55E] to-[#16A34A] transition-all duration-500"
                  style={{ width: `${advPct}%` }}
                />
                <div
                  className="h-full bg-slate-400/65 transition-all duration-500"
                  style={{ width: `${flatPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-[#F87171] to-[#DC2626] transition-all duration-500"
                  style={{ width: `${decPct}%` }}
                />
              </div>
            </div>

            {activeAsset === 'Stocks' && (
              <div className="text-[10px] text-[#6B7280] px-1">
                {sectorDirectoryLoading
                  ? 'Loading expanded NSE sector constituents…'
                  : sectorDirectoryError
                  ? `NSE sector feed unavailable · showing locally available stocks`
                  : `NSE Indices · Nifty Total Market · ${sectorDirectoryStocks.length.toLocaleString('en-IN')} classified constituents`}
              </div>
            )}

            {/* Universal Sort Bar: Mkt Cap, % Chg, Price, Vol, Name */}
            {renderSortBar(sectorSortKey, sectorSortDir, setSectorSortKey, setSectorSortDir)}

            {/* Full sector constituent list — scrolls within the sheet without a top-N cap */}
            <div className="space-y-2">
              {sorted.map((item) =>
                renderInstrumentRow(
                  item,
                  !remoteIds.has(item.id),
                  undefined,
                  undefined,
                  remoteIds.has(item.id),
                ),
              )}
              {sorted.length === 0 && (
                <div className="text-center py-6 text-[12.5px] text-[#6B7280]">
                  {sectorDirectoryLoading
                    ? 'Loading sector constituents…'
                    : 'No constituents found for this sector.'}
                </div>
              )}
            </div>
          </div>
        );
      }
      case 'altcoins': {
        return (
          <div className="space-y-2.5">
            {UPCOMING_ALTCOINS.map((coin) => {
              const tracked = trackedIds.includes(coin.id);
              return (
                <div
                  key={coin.id}
                  className="bg-white rounded-2xl p-3.5 border border-black/6 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13.5px] font-extrabold text-[#0D0E12] truncate">
                          {coin.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md bg-[#EDE9FE] text-[#6D28D9] text-[9.5px] font-bold">
                          {coin.symbol}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5">
                        {coin.category} · {coin.chain} · {coin.allocation}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[12.5px] font-mono tabular-nums font-bold text-[#0D0E12]">
                        {coin.estPrice}
                      </div>
                      <div className="text-[10px] font-semibold text-[#7C3AED]">
                        Score {coin.hypeScore}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-black/6 text-[11px]">
                    <span className="text-[#6B7280] font-medium">
                      Launch: <strong className="text-[#0D0E12]">{coin.launchDate}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setTrackedIds((prev) =>
                          prev.includes(coin.id) ? prev.filter((x) => x !== coin.id) : [...prev, coin.id],
                        )
                      }
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        tracked
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#6D28D9] text-white hover:bg-[#5B21B6]'
                      }`}
                    >
                      {tracked ? 'Alert Set ✓' : 'Notify Me'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'futures': {
        return (
          <div className="space-y-2.5">
            {CRYPTO_FUTURES.map((fut) => {
              const live = allMap.get(fut.instrumentId);
              const price = live?.price ?? 0;
              const isUp = (live?.changePercent ?? 0) >= 0;
              return (
                <div
                  key={fut.id}
                  className="bg-white rounded-2xl p-3.5 border border-black/6 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13.5px] font-extrabold text-[#0D0E12]">
                          {fut.contract}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#0F172A] text-[#7DD3FC] text-[9.5px] font-mono font-bold">
                          {fut.maxLeverage}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-[#6B7280] font-mono mt-0.5">
                        OI {fut.openInterest} · 24h Vol {fut.volume24h}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-[13px] font-bold text-[#0D0E12]">
                        ${price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div className={`text-[10.5px] font-semibold ${isUp ? 'text-[#15803D]' : 'text-[#DC2626]'}`}>
                        {isUp ? '+' : ''}
                        {(live?.changePercent ?? 0).toFixed(2)}%
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-black/6">
                    <span className="text-[10.5px] text-[#6B7280] font-mono">
                      Funding: <strong className={fut.fundingRate.startsWith('-') ? 'text-[#DC2626]' : 'text-[#15803D]'}>{fut.fundingRate}</strong>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onQuickTrade(fut.instrumentId, 'BUY', 1);
                          onClose();
                        }}
                        className="px-3 py-1 rounded-lg bg-[#16A34A] text-white text-[11px] font-bold cursor-pointer hover:bg-[#15803D]"
                      >
                        Long
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onQuickTrade(fut.instrumentId, 'SELL', 1);
                          onClose();
                        }}
                        className="px-3 py-1 rounded-lg bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer hover:bg-[#B91C1C]"
                      >
                        Short
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'sip': {
        const months = sipYears * 12;
        const r = sipRate / 100 / 12;
        const invested = sipMonthly * months;
        const fv = Math.round(sipMonthly * ((Math.pow(1 + r, months) - 1) / r) * (1 + r));
        const gains = Math.max(0, fv - invested);
        const investedPct = Math.round((invested / (fv || 1)) * 100);
        return (
          <div className="space-y-3.5">
            <div className="bg-[#064E3B] text-white rounded-2xl p-4 space-y-2.5">
              <div className="text-[11px] text-white/75">Estimated Maturity Value</div>
              <div className="text-[28px] font-extrabold font-mono tabular-nums leading-none">
                ₹{fv.toLocaleString('en-IN')}
              </div>
              <div className="h-2.5 rounded-full bg-white/15 overflow-hidden flex">
                <div className="h-full bg-white/55" style={{ width: `${investedPct}%` }} />
                <div className="h-full bg-[#34D399]" style={{ width: `${100 - investedPct}%` }} />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                <span className="text-white/80">Invested ₹{invested.toLocaleString('en-IN')}</span>
                <span className="text-[#6EE7B7] font-bold">+₹{gains.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-black/6 space-y-4">
              <div>
                <div className="flex justify-between text-[12px] font-bold text-[#0D0E12] mb-1.5">
                  <span>Monthly SIP</span>
                  <span className="font-mono text-[#047857]">₹{sipMonthly.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={100000}
                  step={500}
                  value={sipMonthly}
                  onChange={(e) => setSipMonthly(Number(e.target.value))}
                  className="w-full accent-[#059669]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[12px] font-bold text-[#0D0E12] mb-1.5">
                  <span>Time Period</span>
                  <span className="font-mono text-[#047857]">{sipYears} Years</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={30}
                  step={1}
                  value={sipYears}
                  onChange={(e) => setSipYears(Number(e.target.value))}
                  className="w-full accent-[#059669]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[12px] font-bold text-[#0D0E12] mb-1.5">
                  <span>Expected Return (p.a.)</span>
                  <span className="font-mono text-[#047857]">{sipRate}%</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={22}
                  step={0.5}
                  value={sipRate}
                  onChange={(e) => setSipRate(Number(e.target.value))}
                  className="w-full accent-[#059669]"
                />
              </div>
            </div>
          </div>
        );
      }

      case 'nfos': {
        return (
          <div className="space-y-2.5">
            {MF_NFOS.map((nfo) => {
              const applied = appliedToolIds.includes(nfo.id);
              return (
                <div
                  key={nfo.id}
                  className="bg-white rounded-2xl p-3.5 border border-black/6 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[13.5px] font-bold text-[#0D0E12]">{nfo.name}</div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5">
                        {nfo.amc} · {nfo.category} · Risk: {nfo.risk}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold shrink-0 ${
                        nfo.status === 'Open'
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#EEF2FF] text-[#3730A3]'
                      }`}
                    >
                      {nfo.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-black/6 text-[11px]">
                    <span className="text-[#6B7280] font-mono">
                      Min {nfo.minSip} · Closes {nfo.closes}
                    </span>
                    <button
                      type="button"
                      disabled={applied}
                      onClick={() => setAppliedToolIds((prev) => [...prev, nfo.id])}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        applied
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#047857] text-white hover:bg-[#065F46]'
                      }`}
                    >
                      {applied ? 'Applied ✓' : 'Invest'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'bonds': {
        return (
          <div className="space-y-2.5">
            {BOND_LISTINGS.map((bond) => {
              const applied = appliedToolIds.includes(bond.id);
              return (
                <div
                  key={bond.id}
                  className="bg-white rounded-2xl p-3.5 border border-black/6 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[#0D0E12] leading-snug">
                        {bond.name}
                      </div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5">
                        {bond.issuer} · {bond.type} · Rating {bond.rating}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[15px] font-mono tabular-nums font-extrabold text-[#B45309]">
                        {bond.yieldPct}
                      </div>
                      <div className="text-[9.5px] text-[#6B7280]">YTM</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-black/6 text-[11px]">
                    <span className="text-[#6B7280] font-mono">
                      Mat: {bond.maturity} · Min {bond.minInvest}
                    </span>
                    <button
                      type="button"
                      disabled={applied}
                      onClick={() => setAppliedToolIds((prev) => [...prev, bond.id])}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        applied
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#B45309] text-white hover:bg-[#92400E]'
                      }`}
                    >
                      {applied ? 'Order Placed' : 'Buy Bond'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'usipos': {
        return (
          <div className="space-y-2.5">
            {US_IPO_LISTINGS.map((ipo) => {
              const tracked = trackedIds.includes(ipo.id);
              return (
                <div
                  key={ipo.id}
                  className="bg-white rounded-2xl p-3.5 border border-black/6 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13.5px] font-extrabold text-[#0D0E12]">{ipo.name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] text-[9.5px] font-mono font-bold">
                          ${ipo.ticker}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5">
                        {ipo.sector} · {ipo.status} · Est. Val {ipo.valuation}
                      </div>
                    </div>
                    <span className="text-[11.5px] font-mono font-bold text-[#15803D] shrink-0">
                      {ipo.expectedRange}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-black/6 text-[11px]">
                    <span className="text-[#6B7280]">Window: <strong className="text-[#0D0E12]">{ipo.window}</strong></span>
                    <button
                      type="button"
                      onClick={() =>
                        setTrackedIds((prev) =>
                          prev.includes(ipo.id) ? prev.filter((x) => x !== ipo.id) : [...prev, ipo.id],
                        )
                      }
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        tracked
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                      }`}
                    >
                      {tracked ? 'Tracking ✓' : 'Track IPO'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'usetfs': {
        const handleOpenUsEtf = async (etf: (typeof US_ETF_LISTINGS)[number]) => {
          if (!onOpenRemoteInstrument || openingRemoteSymbol) return;
          setOpeningRemoteSymbol(etf.yahooSymbol);
          const quotes = await fetchLiveQuotes([etf.yahooSymbol]);
          const inst = buildInstrumentFromSearch(
            {
              yahooSymbol: etf.yahooSymbol,
              symbol: etf.symbol,
              name: etf.name,
              exchange: 'NYSE',
              quoteType: 'ETF',
            },
            quotes[etf.yahooSymbol] ?? {
              symbol: etf.yahooSymbol,
              price: etf.fallbackPrice,
              open: etf.fallbackPrice,
              high: etf.fallbackPrice * 1.005,
              low: etf.fallbackPrice * 0.995,
              prevClose: etf.fallbackPrice / (1 + etf.fallbackChangePct / 100),
              change: Number((etf.fallbackPrice * (etf.fallbackChangePct / 100)).toFixed(2)),
              changePercent: etf.fallbackChangePct,
              volume: 42000000,
              currency: '$',
              exchange: 'NYSE',
              marketState: 'REGULAR',
              timestamp: Date.now(),
            },
          );
          setOpeningRemoteSymbol(null);
          onClose();
          onOpenRemoteInstrument({ ...inst, assetClass: 'US Stocks', currency: '$' });
        };

        return (
          <div className="space-y-2.5">
            {US_ETF_LISTINGS.map((etf) => {
              const isOpening = openingRemoteSymbol === etf.yahooSymbol;
              const isUp = etf.fallbackChangePct >= 0;
              return (
                <button
                  key={etf.id}
                  type="button"
                  disabled={Boolean(openingRemoteSymbol)}
                  onClick={() => handleOpenUsEtf(etf)}
                  className="w-full bg-white rounded-2xl p-3.5 border border-black/6 flex items-center justify-between gap-2 text-left hover:bg-[#FAFBF4] cursor-pointer disabled:opacity-60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13.5px] font-extrabold text-[#0D0E12]">{etf.symbol}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] text-[9.5px] font-bold">
                        {etf.category}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6B7280] truncate mt-0.5">
                      {etf.name} · Exp {etf.expenseRatio}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="text-[12.5px] font-bold text-[#0D0E12]">
                      {isOpening ? 'Loading…' : `$${etf.fallbackPrice.toFixed(2)}`}
                    </div>
                    <div className={`text-[10.5px] font-semibold ${isUp ? 'text-[#15803D]' : 'text-[#DC2626]'}`}>
                      {isUp ? '+' : ''}
                      {etf.fallbackChangePct.toFixed(2)}%
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        );
      }
    }
  };

  const isMenuSheet = activeDrawer === 'menu';

  return (
    <section className="fixed inset-0 z-50 w-full h-[100dvh] min-h-0 flex flex-col animate-fade-in">
      <div
        className={`w-full h-full max-h-none max-w-none rounded-none border-0 shadow-none flex flex-col overflow-hidden ${
          isDark
            ? 'ace-dark-sheet bg-[#0F141E] border-white/10'
            : 'bg-[#F5F6E8] border-black/8'
        }`}
      >
        <div className={`flex items-center justify-between px-4 sm:px-5 py-3 border-b shrink-0 ${isDark ? 'border-white/10 bg-[#0F141E]' : 'border-black/8 bg-white/35'}`}>
          <h2 className={`text-[15.5px] font-bold ${isDark ? 'text-slate-100' : 'text-[#0D0E12]'}`}>
            {activeDrawer === 'sector' && selectedSector
              ? selectedSector.name
              : activeDrawer === 'profile' && showAccountDetails
              ? 'Account Details'
              : isMenuSheet && activeMenuItem
              ? {
                  reports: 'Reports',
                  upi: 'UPI',
                  autopay: 'Bank Autopay',
                  refer: 'Refer & Earn',
                  support: 'Customer Support',
                }[activeMenuItem]
              : TITLES[activeDrawer]}
          </h2>
          <button
            type="button"
            onClick={() => {
              setActiveMenuItem(null);
              setShowAccountDetails(false);
              onClose();
            }}
            className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${isDark ? 'hover:bg-white/10 text-slate-100' : 'hover:bg-black/5 text-[#0D0E12]'}`}
            aria-label="Close panel"
          >
            <span className="text-[10px] font-extrabold tracking-wide">Close</span>
          </button>
        </div>

        <div className={`flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 pb-[max(env(safe-area-inset-bottom,24px),28px)] ${isDark ? 'thin-scrollbar-dark' : 'thin-scrollbar'} ${activeDrawer === 'profile' ? 'bg-[#F2F2F7]' : ''}`}>
          {renderContent()}
        </div>
      </div>
    </section>
  );
};
