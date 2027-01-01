import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AssetSelectView } from './components/AssetSelectView';
import { DashboardView } from './components/DashboardView';
import { Drawers } from './components/Drawers';
import { NewsStoryModal } from './components/NewsStoryModal';
import { REAL_ESTATE_LISTINGS } from './data/realEstateData';
import { SplashView } from './components/SplashView';
import { TradeSheet } from './components/TradeSheet';
import {
  ASSET_DEFAULT_IDS,
  ASSET_SECTORS_BY_CLASS,
  DEFAULT_WATCHLIST,
  INITIAL_INDICES,
  INITIAL_INSTRUMENTS,
  INITIAL_IPOS,
  RECENTLY_VIEWED_DEFAULT,
  SECTOR_ID_TO_TAG,
  US_INDICES,
} from './data/marketData';
import { ASSET_EVENTS_BY_CLASS } from './data/assetToolsData';
import {
  fetchLiveQuotes,
  formatCompactVolume,
  getYahooSymbol,
  type LiveQuote,
} from './lib/liveMarket';
import { getIntradayMarginInfo } from './lib/margin';
import type {
  AppScreen,
  AssetClass,
  CustomWatchlist,
  DrawerType,
  Instrument,
  IpoListing,
  OrderSide,
  OrderType,
  Position,
  ProductType,
  SectorInfo,
  TradeOrder,
  UserProfile,
  WatchlistType,
} from './types/trading';

const LEGACY_STORAGE_KEY = 'ace_it_trading_state_v1';
const STORAGE_KEY = 'ace_it_trading_state_v2';
const WATCHLISTS_STORAGE_KEY = 'ace_it_watchlists_v1';

function createDefaultWatchlists(seedIds: string[]): CustomWatchlist[] {
  const byClass = (cls: AssetClass) =>
    INITIAL_INSTRUMENTS.filter((i) => i.assetClass === cls && seedIds.includes(i.id)).map((i) => i.id);
  return [
    {
      id: 'wl-stocks-core',
      name: 'Core Stocks',
      type: 'Long Term',
      color: '#0F766E',
      assetClass: 'Stocks',
      instrumentIds: byClass('Stocks').length > 0 ? byClass('Stocks') : ['stk-reliance', 'stk-hdfcbank', 'stk-infy', 'stk-tcs'],
    },
    {
      id: 'wl-stocks-swing',
      name: 'Swing Picks',
      type: 'Swing',
      color: '#2563EB',
      assetClass: 'Stocks',
      instrumentIds: ['stk-tatamotors', 'stk-icicibank', 'stk-sunpharma'],
    },
    {
      id: 'wl-crypto-core',
      name: 'Crypto Watch',
      type: 'Breakout',
      color: '#7C3AED',
      assetClass: 'Crypto',
      instrumentIds: byClass('Crypto').length > 0 ? byClass('Crypto') : ['cry-btc', 'cry-eth', 'cry-sol'],
    },
    {
      id: 'wl-us-tech',
      name: 'US Tech',
      type: 'Long Term',
      color: '#059669',
      assetClass: 'US Stocks',
      instrumentIds: byClass('US Stocks').length > 0 ? byClass('US Stocks') : ['us-nvda', 'us-aapl', 'us-msft'],
    },
    {
      id: 'wl-mf-core',
      name: 'Core ETFs',
      type: 'Dividend',
      color: '#D97706',
      assetClass: 'MF/ETF',
      instrumentIds: byClass('MF/ETF').length > 0 ? byClass('MF/ETF') : ['mf-niftybees', 'mf-goldbees'],
    },
  ];
}

function loadCustomWatchlists(seedIds: string[]): CustomWatchlist[] {
  try {
    const raw = localStorage.getItem(WATCHLISTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CustomWatchlist[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultWatchlists(seedIds);
}

interface SavedState {
  screen: AppScreen;
  activeAsset: AssetClass;
  fundsBalance: number;
  watchlistIds: string[];
  recentlyViewedIds: string[];
  positions: Position[];
  orders: TradeOrder[];
  appliedIpoIds: string[];
  userProfile: UserProfile | null;
  cryptoDarkMode?: boolean;
}

function loadSavedState(): Partial<SavedState> {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      return JSON.parse(rawV2) as Partial<SavedState>;
    }
    // Migrate non-financial preferences from v1 while clearing seeded fake funds/positions/orders
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const legacy = JSON.parse(rawV1) as Partial<SavedState>;
      return {
        screen: legacy.screen,
        activeAsset: legacy.activeAsset,
        watchlistIds: legacy.watchlistIds,
        recentlyViewedIds: legacy.recentlyViewedIds,
        appliedIpoIds: legacy.appliedIpoIds,
        userProfile: legacy.userProfile,
        cryptoDarkMode: legacy.cryptoDarkMode,
        fundsBalance: 0,
        positions: [],
        orders: [],
      };
    }
    return {};
  } catch {
    return {};
  }
}

export default function App() {
  const saved = useMemo(() => loadSavedState(), []);

  // Always show the login/front page on a fresh app launch.
  // Saved market data and profile remain intact; navigation after sign-in works as before.
  const [screen, setScreen] = useState<AppScreen>('splash');
  const [links,setLinks]=useState<Record<string,{name:string,amount:number}>>({});
  const [activeAsset, setActiveAsset] = useState<AssetClass>(
    saved.activeAsset ?? 'Stocks',
  );
  const [fanOpen, setFanOpen] = useState(false);
  const [onboardingMode, setOnboardingMode] = useState(false);
  const [cryptoDarkMode, setCryptoDarkMode] = useState<boolean>(
    false,
  );
  const isCryptoDark = activeAsset === 'Crypto' && cryptoDarkMode;

  const [indices, setIndices] = useState<Instrument[]>(INITIAL_INDICES);
  const [usIndices, setUsIndices] = useState<Instrument[]>(US_INDICES);
  const [instruments, setInstruments] = useState<Instrument[]>(INITIAL_INSTRUMENTS);

  const [fundsBalance, setFundsBalance] = useState<number>(
    saved.fundsBalance ?? 0,
  );
  const [customWatchlists, setCustomWatchlists] = useState<CustomWatchlist[]>(() =>
    loadCustomWatchlists(saved.watchlistIds ?? DEFAULT_WATCHLIST),
  );
  const [watchlistIds, setWatchlistIds] = useState<string[]>(() => {
    const initialLists = loadCustomWatchlists(saved.watchlistIds ?? DEFAULT_WATCHLIST);
    return Array.from(new Set(initialLists.flatMap((w) => w.instrumentIds)));
  });
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(
    saved.recentlyViewedIds ?? RECENTLY_VIEWED_DEFAULT,
  );
  const [positions, setPositions] = useState<Position[]>(
    saved.positions ?? [],
  );
  const [orders, setOrders] = useState<TradeOrder[]>(
    saved.orders ?? [],
  );
  const [ipos, setIpos] = useState<IpoListing[]>(() =>
    INITIAL_IPOS.map((ipo) => ({
      ...ipo,
      applied: saved.appliedIpoIds?.includes(ipo.id) ?? false,
    })),
  );

  const [selectedInstrumentId, setSelectedInstrumentId] = useState<string | null>(
    null,
  );
  const [storyInstrumentId, setStoryInstrumentId] = useState<string | null>(
    null,
  );
  const [userProfile, setUserProfile] = useState<UserProfile | null>(
    saved.userProfile ?? null,
  );
  const [activeDrawer, setActiveDrawer] = useState<DrawerType>(null);
  const [selectedSector, setSelectedSector] = useState<SectorInfo | null>(null);
  const [boostFire, setBoostFire] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Persist user portfolio, orders, watchlist & screen state cleanly
  useEffect(() => {
    try {
      const payload: SavedState = {
        screen,
        activeAsset,
        fundsBalance,
        watchlistIds,
        recentlyViewedIds,
        positions,
        orders,
        appliedIpoIds: ipos.filter((i) => i.applied).map((i) => i.id),
        userProfile,
        cryptoDarkMode,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [screen, activeAsset, fundsBalance, watchlistIds, recentlyViewedIds, positions, orders, ipos, userProfile, cryptoDarkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLISTS_STORAGE_KEY, JSON.stringify(customWatchlists));
    } catch {
      // ignore quota errors
    }
    setWatchlistIds(Array.from(new Set(customWatchlists.flatMap((w) => w.instrumentIds))));
  }, [customWatchlists]);

  const [quoteStatus,setQuoteStatus]=useState('Checking quotes…');
  const lastCheck=useRef(0);
  const lastTonCheck=useRef(0);
  const [quoteTimes,setQuoteTimes]=useState<Record<string,number>>({});
  const clock=(time:number)=>new Date(time).toLocaleTimeString('en-GB',{hour12:false});
  // Publish each successful quote batch without waiting for slower markets.
  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;
    let quoteSyncInFlight = false;

    const applyQuote = (item: Instrument, quote?: LiveQuote): Instrument => {
      if (!quote) return item;
      const lastTick: 'up' | 'down' | null =
        quote.price > item.price
          ? 'up'
          : quote.price < item.price
          ? 'down'
          : item.lastTick ?? null;

      const lastCandle = item.history[item.history.length - 1];
      const nextHistory = lastCandle
        ? [
            ...item.history.slice(0, -1),
            {
              ...lastCandle,
              close: quote.price,
              high: Math.max(lastCandle.high, quote.high),
              low: Math.min(lastCandle.low, quote.low),
              volume: quote.volume || lastCandle.volume,
            },
          ]
        : item.history;

      return {
        ...item,
        price: quote.price,
        open: quote.open,
        high: quote.high,
        low: quote.low,
        prevClose: quote.prevClose,
        change: quote.change,
        changePercent: quote.changePercent,
        volume: formatCompactVolume(quote.volume, item.volume),
        history: nextHistory,
        lastTick,
        isLive: true,
      };
    };

    const syncQuotes = async () => {
      // Never let a slow quote response overlap the next polling cycle.
      if (!mounted || quoteSyncInFlight || document.visibilityState === 'hidden') return;
      quoteSyncInFlight = true;
      try {
        const symbolList = [
          ...INITIAL_INDICES.map(getYahooSymbol),
          ...US_INDICES.map(getYahooSymbol),
          ...INITIAL_INSTRUMENTS.map(getYahooSymbol),
        ];
        const received = await fetchLiveQuotes(symbolList, controller.signal, quotes=>{
        if (!mounted || Object.keys(quotes).length === 0) return;
        setQuoteTimes(prev=>({...prev,...Object.fromEntries(Object.entries(quotes).map(([key,q])=>[key,q.timestamp*1000]))}));

        setIndices((prev) => prev.map((idx) => applyQuote(idx, quotes[getYahooSymbol(idx)])));
        setUsIndices((prev) => prev.map((idx) => applyQuote(idx, quotes[getYahooSymbol(idx)])));
        setInstruments((prev) => prev.map((stk) => applyQuote(stk, quotes[getYahooSymbol(stk)])));
      });
      if (!mounted) return;
      const values=Object.values(received);
      if(values.length){
        lastCheck.current=Date.now();
        if(received["TON11419-USD"])lastTonCheck.current=Date.now();
        const newest=Math.max(...values.map(q=>q.timestamp||0))*1000;
        const stamp=newest?new Date(newest).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'unknown';
        setQuoteStatus('Checked '+clock(lastCheck.current)+' · Quote '+stamp+(Date.now()-lastTonCheck.current>180000?' · TON pending':''));
      } else setQuoteStatus(lastCheck.current?'Retrying · Last check '+clock(lastCheck.current):'Quotes unavailable · Retrying');
      } finally {
        quoteSyncInFlight = false;
      }
    };

    const handleVisible = () => {
      if (document.visibilityState === 'visible') syncQuotes();
    };
    syncQuotes();
    // Keep the asset-selector treemap fresh while the app is open, and
    // immediately refresh after a tab/app returns from the background.
    const pollInterval = window.setInterval(syncQuotes, 7_500);
    window.addEventListener('focus', syncQuotes);
    document.addEventListener('visibilitychange', handleVisible);

    return () => {
      mounted = false;
      controller.abort();
      window.clearInterval(pollInterval);
      window.removeEventListener('focus', syncQuotes);
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, []);

  const triggerRocketBoost = useCallback(() => {
    setBoostFire(true);
    window.setTimeout(() => setBoostFire(false), 750);
  }, []);

  const handleOpenInstrument = useCallback((id: string) => {
    setSelectedInstrumentId(id);
    if (!id.startsWith('idx-')) {
      setRecentlyViewedIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 8));
    }
  }, []);

  const handleOpenRemoteInstrument = useCallback((inst: Instrument) => {
    setInstruments((prev) => {
      const existing = prev.find(
        (item) =>
          item.id === inst.id ||
          (inst.yahooSymbol && getYahooSymbol(item).toUpperCase() === inst.yahooSymbol.toUpperCase()),
      );
      if (existing) return prev;
      return [inst, ...prev];
    });
    setSelectedInstrumentId(inst.id);
    if (inst.assetClass !== 'Index') {
      setRecentlyViewedIds((prev) => [inst.id, ...prev.filter((x) => x !== inst.id)].slice(0, 8));
    }
  }, []);

  const handleToggleWatch = useCallback(
    (id: string) => {
      const targetInst = [...indices, ...usIndices, ...instruments].find((i) => i.id === id);
      const cls: AssetClass =
        targetInst?.assetClass === 'Stocks' ||
        targetInst?.assetClass === 'Crypto' ||
        targetInst?.assetClass === 'MF/ETF' ||
        targetInst?.assetClass === 'US Stocks' ||
        targetInst?.assetClass === 'Real Estate'
          ? targetInst.assetClass
          : activeAsset;
      setCustomWatchlists((prev) => {
        const idx = prev.findIndex((w) => w.assetClass === cls);
        if (idx === -1) return prev;
        const list = prev[idx];
        const exists = list.instrumentIds.includes(id);
        showToast(exists ? `Removed from ${list.name}` : `Added to ${list.name}`);
        const nextList: CustomWatchlist = {
          ...list,
          instrumentIds: exists
            ? list.instrumentIds.filter((x) => x !== id)
            : [id, ...list.instrumentIds],
        };
        const copy = prev.slice();
        copy[idx] = nextList;
        return copy;
      });
    },
    [indices, usIndices, instruments, activeAsset, showToast],
  );

  const handleCreateWatchlist = useCallback(
    ({
      name,
      type,
      color,
      assetClass,
    }: {
      name: string;
      type: WatchlistType;
      color: string;
      assetClass: AssetClass;
    }) => {
      const id = `wl-${Date.now()}`;
      setCustomWatchlists((prev) => [
        ...prev,
        { id, name, type, color, assetClass, instrumentIds: [] },
      ]);
      showToast(`Created "${name}" watchlist`);
      return id;
    },
    [showToast],
  );

  const handleDeleteWatchlist = useCallback(
    (id: string) => {
      setCustomWatchlists((prev) => prev.filter((w) => w.id !== id));
      showToast('Watchlist deleted');
    },
    [showToast],
  );

  const handleRenameWatchlist = useCallback(
    (id: string, name: string) => {
      setCustomWatchlists((prev) =>
        prev.map((w) => (w.id === id ? { ...w, name } : w)),
      );
      showToast('Watchlist renamed');
    },
    [showToast],
  );

  const handleToggleWatchInList = useCallback(
    (watchlistId: string, instrumentId: string) => {
      setCustomWatchlists((prev) =>
        prev.map((w) => {
          if (w.id !== watchlistId) return w;
          const exists = w.instrumentIds.includes(instrumentId);
          return {
            ...w,
            instrumentIds: exists
              ? w.instrumentIds.filter((x) => x !== instrumentId)
              : [instrumentId, ...w.instrumentIds],
          };
        }),
      );
    },
    [],
  );

  const handleExecuteOrder = useCallback(
    ({
      instrument,
      side,
      type,
      product,
      qty,
      limitPrice,
      stopLoss,
      target,
      keepSheetOpen,
    }: {
      instrument: Instrument;
      side: OrderSide;
      type: OrderType;
      product: ProductType;
      qty: number;
      limitPrice?: number;
      stopLoss?: number;
      target?: number;
      keepSheetOpen?: boolean;
    }) => {
      const execPrice = type === 'LIMIT' && limitPrice ? limitPrice : instrument.price;
      const totalValue = execPrice * qty;
      const marginInfo = getIntradayMarginInfo(instrument);
      const leverage = product === 'MIS' ? marginInfo.leverage : 1;
      const marginUsed = totalValue / leverage;
      const now = new Date();
      const timestamp = now.toTimeString().slice(0, 8);
      const orderId = `ORD-${Math.floor(10000 + Math.random() * 89999)}`;

      const isInstant = type === 'MARKET';

      const newOrder: TradeOrder = {
        id: orderId,
        instrumentId: instrument.id,
        symbol: instrument.symbol,
        exchange: instrument.exchange,
        side,
        type,
        product,
        qty,
        price: execPrice,
        currency: instrument.currency,
        status: isInstant ? 'EXECUTED' : 'OPEN',
        timestamp,
      };

      setOrders((prev) => [newOrder, ...prev]);

      if (isInstant) {
        setFundsBalance((bal) =>
          side === 'BUY' ? Math.max(0, bal - marginUsed) : bal + marginUsed,
        );

        setPositions((prev) => {
          const existing = prev.find(
            (p) => p.instrumentId === instrument.id && p.product === product,
          );
          const signedQty = side === 'BUY' ? qty : -qty;

          if (!existing) {
            return [
              {
                id: `pos-${Date.now()}`,
                instrumentId: instrument.id,
                symbol: instrument.symbol,
                name: instrument.name,
                exchange: instrument.exchange,
                currency: instrument.currency,
                qty: signedQty,
                avgPrice: execPrice,
                product,
                stopLoss,
                target,
              },
              ...prev,
            ];
          }

          const newQty = existing.qty + signedQty;
          if (newQty === 0) {
            return prev.filter((p) => p.id !== existing.id);
          }

          const newAvg =
            (existing.avgPrice * Math.abs(existing.qty) + execPrice * qty) /
            (Math.abs(existing.qty) + qty);

          return prev.map((p) =>
            p.id === existing.id
              ? {
                  ...p,
                  qty: newQty,
                  avgPrice: Number(newAvg.toFixed(2)),
                  stopLoss: stopLoss ?? p.stopLoss,
                  target: target ?? p.target,
                }
              : p,
          );
        });

        triggerRocketBoost();
      }

      if (!keepSheetOpen) {
        setSelectedInstrumentId(null);
      }
      showToast(
        isInstant
          ? `${side} ${qty} ${instrument.symbol} @ ${instrument.currency}${execPrice.toFixed(2)}${leverage > 1 ? ` (${leverage}x MIS)` : ''}`
          : `Limit order placed: ${side} ${qty} ${instrument.symbol}`,
      );
    },
    [showToast, triggerRocketBoost],
  );

  const handleUpdatePositionLevels = useCallback(
    (positionId: string, levels: { stopLoss?: number; target?: number }) => {
      setPositions((prev) =>
        prev.map((p) =>
          p.id === positionId
            ? { ...p, stopLoss: levels.stopLoss, target: levels.target }
            : p,
        ),
      );
    },
    [],
  );

  const handleQuickTrade = useCallback(
    (instrumentId: string, side: OrderSide, qty: number) => {
      const target = [...indices, ...instruments].find((i) => i.id === instrumentId);
      if (!target) return;
      handleExecuteOrder({
        instrument: target,
        side,
        type: 'MARKET',
        product: 'MIS',
        qty,
      });
    },
    [indices, instruments, handleExecuteOrder],
  );

  const handleSquareOff = useCallback(
    (positionId: string) => {
      const pos = positions.find((p) => p.id === positionId);
      if (!pos) return;
      const live =
        [...indices, ...instruments].find((i) => i.id === pos.instrumentId)?.price ??
        pos.avgPrice;

      setFundsBalance((b) => b + live * Math.abs(pos.qty));
      setPositions((prev) => prev.filter((p) => p.id !== positionId));
      setOrders((prev) => [
        {
          id: `ORD-${Math.floor(10000 + Math.random() * 89999)}`,
          instrumentId: pos.instrumentId,
          symbol: pos.symbol,
          exchange: pos.exchange,
          side: pos.qty > 0 ? 'SELL' : 'BUY',
          type: 'MARKET',
          product: pos.product,
          qty: Math.abs(pos.qty),
          price: live,
          currency: pos.currency,
          status: 'EXECUTED',
          timestamp: new Date().toTimeString().slice(0, 8),
        },
        ...prev,
      ]);
      triggerRocketBoost();
      showToast(`Squared off ${pos.symbol} @ ${pos.currency}${live.toFixed(2)}`);
    },
    [positions, indices, instruments, showToast, triggerRocketBoost],
  );

  const handleSquareOffAll = useCallback(() => {
    const recovered = positions.reduce((sum, pos) => {
      const live =
        [...indices, ...instruments].find((i) => i.id === pos.instrumentId)?.price ??
        pos.avgPrice;
      return sum + live * Math.abs(pos.qty);
    }, 0);
    setFundsBalance((b) => b + recovered);
    setPositions([]);
    triggerRocketBoost();
    showToast('All open positions squared off');
  }, [positions, indices, instruments, showToast, triggerRocketBoost]);

  const handleCancelOrder = useCallback(
    (orderId: string) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'CANCELLED' } : o)),
      );
      showToast('Order cancelled');
    },
    [showToast],
  );

  const handleApplyIpo = useCallback(
    (ipoId: string) => {
      setIpos((prev) =>
        prev.map((ipo) => (ipo.id === ipoId ? { ...ipo, applied: true } : ipo)),
      );
      triggerRocketBoost();
      showToast('IPO mandate request submitted');
    },
    [showToast, triggerRocketBoost],
  );

  // Strict per-asset isolation slices (same layout, zero cross-asset mixing)
  const assetInstruments = useMemo(
    () => instruments.filter((i) => i.assetClass === activeAsset),
    [instruments, activeAsset],
  );

  const realEstateIndices = useMemo<Instrument[]>(() => {
    const base = indices[0];
    return ['REITs','Commercial','Residential','Plots','Fractional'].map(name=>{
      const group=REAL_ESTATE_LISTINGS.filter(p=>p.category===name);
      const yieldRate=group.reduce((s,p)=>s+p.yieldPercent,0)/Math.max(1,group.length);
      return {...base,id:'re-'+name,symbol:name,name,shortName:name,exchange:'PROPERTY',assetClass:'Index' as const,change:yieldRate,changePercent:yieldRate,badgeKey:name,yahooSymbol:undefined,isLive:false};
    });
  }, [indices]);

  const activeTopIndices = useMemo(() => {
    if (activeAsset === 'Real Estate') return realEstateIndices;
    if (activeAsset === 'US Stocks') return usIndices;
    if (activeAsset === 'Crypto') return assetInstruments.slice(0, 5);
    if (activeAsset === 'MF/ETF') return assetInstruments.slice(0, 5);
    return indices;
  }, [activeAsset, indices, usIndices, assetInstruments, realEstateIndices]);

  const activeSectors = useMemo(() => {
    if(activeAsset==='Real Estate'){
      const sectors=realEstateIndices.map(idx=>{
        const group=REAL_ESTATE_LISTINGS.filter(p=>p.category===idx.name);
        return {id:idx.id,name:idx.name,changePercent:idx.changePercent,advances:group.length,declines:0,topStockId:group[0]?.id||'',sparkline:group.map(p=>p.yieldPercent).concat(idx.changePercent)};
      }).sort((a,b)=>b.changePercent-a.changePercent);
      return {top:sectors.slice(0,3),weak:sectors.slice(3)};
    }
    const base = ASSET_SECTORS_BY_CLASS[activeAsset] ?? ASSET_SECTORS_BY_CLASS.Stocks;
    // Build the treemap only from instruments with a successfully refreshed live quote.
    // Never fall back to the demo/static sector percentages when live members are absent.
    const liveSectors = [...base.top, ...base.weak].flatMap((sector) => {
      const tag = SECTOR_ID_TO_TAG[sector.id];
      if (!tag) return [];
      const members = assetInstruments.filter(
        (instrument) =>
          instrument.sector === tag &&
          instrument.isLive &&
          Number.isFinite(instrument.changePercent),
      );
      if (members.length === 0) return [];
      const advances = members.filter((member) => member.changePercent > 0).length;
      const declines = members.filter((member) => member.changePercent < 0).length;
      const avg = members.reduce((sum, member) => sum + member.changePercent, 0) / members.length;
      const strongest = members.reduce((best, member) =>
        member.changePercent > best.changePercent ? member : best,
      );
      return [{
        ...sector,
        changePercent: Number(avg.toFixed(2)),
        advances,
        declines,
        topStockId: strongest.id,
      }];
    });
    return {
      top: liveSectors.filter((sector) => sector.changePercent >= 0).sort((a, b) => b.changePercent - a.changePercent),
      weak: liveSectors.filter((sector) => sector.changePercent < 0).sort((a, b) => a.changePercent - b.changePercent),
    };
  }, [activeAsset, assetInstruments]);

  const recentlyViewedInstruments = useMemo(() => {
    const map = new Map(assetInstruments.map((i) => [i.id, i]));
    return recentlyViewedIds
      .map((id) => map.get(id))
      .filter((item): item is Instrument => Boolean(item))
      .filter((item) => item.assetClass === activeAsset);
  }, [assetInstruments, recentlyViewedIds, activeAsset]);

  const selectedInstrument = useMemo(
    () =>
      selectedInstrumentId
        ? [...indices, ...usIndices, ...instruments].find((i) => i.id === selectedInstrumentId) ?? null
        : null,
    [selectedInstrumentId, indices, usIndices, instruments],
  );

  const storyInstrument = useMemo(
    () =>
      storyInstrumentId
        ? [...indices, ...usIndices, ...instruments].find((i) => i.id === storyInstrumentId) ?? null
        : null,
    [storyInstrumentId, indices, usIndices, instruments],
  );

  const assetInstrumentIds = useMemo(
    () => new Set(assetInstruments.map((i) => i.id)),
    [assetInstruments],
  );

  const assetPositions = useMemo(
    () => positions.filter((p) => assetInstrumentIds.has(p.instrumentId)),
    [positions, assetInstrumentIds],
  );

  const assetWatchlistCount = useMemo(
    () => watchlistIds.filter((id) => assetInstrumentIds.has(id)).length,
    [watchlistIds, assetInstrumentIds],
  );

  const portfolioGainStats = useMemo(() => {
    const priceMap = new Map(assetInstruments.map((i) => [i.id, i.price]));
    let invested = 0;
    let pnl = 0;
    const rows = assetPositions.map((pos) => {
      const live = priceMap.get(pos.instrumentId) ?? pos.avgPrice;
      const posPnl = (live - pos.avgPrice) * pos.qty;
      invested += Math.abs(pos.qty) * pos.avgPrice;
      pnl += posPnl;
      return {
        id: pos.id,
        instrumentId: pos.instrumentId,
        symbol: pos.symbol,
        qty: pos.qty,
        product: pos.product,
        avgPrice: pos.avgPrice,
        livePrice: live,
        currency: pos.currency,
        pnl: posPnl,
      };
    });
    const pct = invested > 0 ? (pnl / invested) * 100 : 0;
    return {
      totalGain: pnl,
      totalGainPercent: pct,
      holdingsCount: assetPositions.length,
      rows,
    };
  }, [assetPositions, assetInstruments]);

  const activeOpenPosition = useMemo(
    () =>
      selectedInstrument
        ? positions.find((p) => p.instrumentId === selectedInstrument.id) ?? null
        : null,
    [selectedInstrument, positions],
  );

  const openOrdersCount = useMemo(
    () =>
      orders.filter((o) => o.status === 'OPEN' && assetInstrumentIds.has(o.instrumentId)).length,
    [orders, assetInstrumentIds],
  );

  const handleCompleteOnboarding = useCallback(
    (profile: UserProfile) => {
      setUserProfile(profile);
      setOnboardingMode(false);
      triggerRocketBoost();
      showToast(`Welcome ${profile.fullName} — Ready to trade!`);
    },
    [showToast, triggerRocketBoost],
  );

  const handleGuestLogin = useCallback(() => {
    setUserProfile({
      authMethod: 'guest',
      fullName: 'Guest Trader',
      email: '',
      phone: '',
      pan: '',
      dob: '',
      bankAccount: '',
      ifsc: '',
      incomeRange: '',
      experience: '',
      nominee: '',
      kycComplete: false,
    });
    setOnboardingMode(false);
    triggerRocketBoost();
    showToast('Logged in as Guest');
  }, [showToast, triggerRocketBoost]);

  return (
    <div
      className={`flex w-full min-h-[100dvh] h-[100dvh] justify-center overflow-hidden bg-[#0D0E12] ${
        screen === 'dashboard' && isCryptoDark ? 'bg-[#0B0E14]' : 'bg-[#EDEFD9]'
      }`}
    >
      <main data-desk={screen} data-panel={selectedInstrument?"trade":activeDrawer?"drawer":"none"}
        className={`relative mx-auto w-full max-w-[430px] h-full overflow-hidden shadow-[0_0_48px_rgba(0,0,0,0.28)] border-x border-black/10 transition-colors duration-300 ${
          screen === 'dashboard' && isCryptoDark ? 'bg-[#0B0E14]' : 'bg-[#EDEFD9]'
        }`}
      >
        {screen === 'splash' && (
          <SplashView
            onPhoneSignIn={(digits) => {
              setUserProfile((prev) => ({
                authMethod: 'phone',
                fullName: prev?.fullName && prev.fullName !== 'Guest Trader' ? prev.fullName : 'Ace Trader',
                email: prev?.email || '',
                phone: `+91 ${digits}`,
                pan: prev?.pan || '',
                dob: prev?.dob || '',
                bankAccount: prev?.bankAccount || '',
                ifsc: prev?.ifsc || '',
                incomeRange: prev?.incomeRange || '',
                experience: prev?.experience || '',
                nominee: prev?.nominee || '',
                kycComplete: prev?.kycComplete ?? false,
              }));
              setScreen('assets');
              setFanOpen(false);
              setOnboardingMode(false);
              triggerRocketBoost();
              showToast(`Signed in with +91 ${digits}`);
            }}
            onGuestLogin={() => {
              handleGuestLogin();
              setScreen('assets');
              setFanOpen(false);
            }}
          />
        )}

        {screen === 'assets' && (
          <AssetSelectView quoteStatus={quoteStatus} links={links} setLinks={setLinks}
            selectedAsset={activeAsset}
            marketHeatmap={[...indices, ...usIndices, ...instruments]
              .filter((item) => item.isLive && Number.isFinite(item.changePercent) && (item.assetClass!=='Crypto' || item.symbol==='USDT/USD' || Date.now()-(quoteTimes[getYahooSymbol(item)]||0)<180000))
              .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
              .map((item) => ({ symbol: item.symbol, changePercent: item.changePercent }))}
            onSelectAsset={(asset) => {
              setActiveAsset(asset);
              setFanOpen(false);
              setSelectedSector(null);
              setScreen('dashboard');
            }}
          />
        )}

        {screen === 'dashboard' && (
          <DashboardView
            activeAsset={activeAsset}
            indices={activeTopIndices}
            assetInstruments={assetInstruments}
            recentlyViewed={recentlyViewedInstruments}
            topSectors={activeSectors.top}
            underperformingSectors={activeSectors.weak}
            fanOpen={fanOpen}
            onToggleFan={setFanOpen}
            onOpenInstrument={handleOpenInstrument}
            onQuickTrade={handleQuickTrade}
            onOpenStory={(id) => setStoryInstrumentId(id)}
            onOpenDrawer={(drawer) => setActiveDrawer(drawer)}
            onGoToAssets={() => setScreen('assets')}
            boostFire={boostFire}
            fundsBalance={fundsBalance}
            positionsCount={assetPositions.length}
            openOrdersCount={openOrdersCount}
            watchlistCount={assetWatchlistCount}
            totalGain={portfolioGainStats.totalGain}
            totalGainPercent={portfolioGainStats.totalGainPercent}
            onOpenSector={(sector) => {
              setSelectedSector(sector);
              setActiveDrawer('sector');
            }}
            onboardingMode={onboardingMode}
            onSetOnboardingMode={setOnboardingMode}
            onCompleteOnboarding={handleCompleteOnboarding}
            onGuestLogin={handleGuestLogin}
            userProfile={userProfile}
            isDark={isCryptoDark}
            onToggleCryptoDark={() => setCryptoDarkMode((d) => !d)}
            rocketPositions={portfolioGainStats.rows}
            onSquareOffAll={handleSquareOffAll}
            actionContent={
              <>


      {/* Instagram-style Stock News Story Modal */}
      {storyInstrument && (
        <NewsStoryModal
          key={storyInstrument.id}
          instrument={storyInstrument}
          onClose={() => setStoryInstrumentId(null)}
          onOpenTrade={(id) => handleOpenInstrument(id)}
        />
      )}

      {/* Real-Time Chart & Instant Trade Sheet */}
      {selectedInstrument && (
        <TradeSheet
          chartOrders={orders.filter(o=>o.instrumentId===selectedInstrument.id)}
          cancelChartOrder={handleCancelOrder}
          key={selectedInstrument.id}
          instrument={selectedInstrument}
          allInstruments={assetInstruments}
          allSectors={[...activeSectors.top, ...activeSectors.weak]}
          isWatched={watchlistIds.includes(selectedInstrument.id)}
          watchlistIds={watchlistIds}
          onToggleWatch={handleToggleWatch}
          fundsBalance={fundsBalance}
          onSelectInstrument={(inst) => handleOpenInstrument(inst.id)}
          onExecuteOrder={handleExecuteOrder}
          onUpdateFunds={(delta) => {
            const curr = activeAsset === 'Crypto' || activeAsset === 'US Stocks' ? '$' : '₹';
            setFundsBalance((prev) => Math.max(0, prev + delta));
            showToast(
              delta >= 0
                ? `Added ${curr}${delta.toLocaleString('en-IN')} to wallet`
                : `Withdrew ${curr}${Math.abs(delta).toLocaleString('en-IN')}`,
            );
          }}
          openPosition={activeOpenPosition}
          onUpdatePositionLevels={handleUpdatePositionLevels}
          onSquareOffPosition={handleSquareOff}
          onClose={() => setSelectedInstrumentId(null)}
          isDark={isCryptoDark}
        />
      )}

      {/* Interactive Tool & Menu Drawers */}
      <Drawers
        activeDrawer={activeDrawer}
        onClose={() => setActiveDrawer(null)}
        instruments={assetInstruments}
        allInstruments={instruments}
        recentlyViewed={recentlyViewedInstruments}
        indices={activeTopIndices}
        watchlistIds={watchlistIds}
        onToggleWatch={handleToggleWatch}
        onOpenInstrument={handleOpenInstrument}
        onOpenRemoteInstrument={handleOpenRemoteInstrument}
        positions={positions}
        onSquareOff={handleSquareOff}
        onSquareOffAll={handleSquareOffAll}
        orders={orders}
        onCancelOrder={handleCancelOrder}
        events={ASSET_EVENTS_BY_CLASS[activeAsset] ?? ASSET_EVENTS_BY_CLASS.Stocks}
        ipos={ipos}
        onApplyIpo={handleApplyIpo}
        fundsBalance={fundsBalance}
        onUpdateFunds={(delta) => {
          const curr = activeAsset === 'Crypto' || activeAsset === 'US Stocks' ? '$' : '₹';
          setFundsBalance((prev) => Math.max(0, prev + delta));
          showToast(
            delta >= 0
              ? `Added ${curr}${delta.toLocaleString('en-IN')} to wallet`
              : `Withdrew ${curr}${Math.abs(delta).toLocaleString('en-IN')}`,
          );
        }}
        activeAsset={activeAsset}
        onSwitchAsset={(asset) => {
          setActiveAsset(asset);
          setSelectedSector(null);
        }}
        onSignOut={() => {
          setActiveDrawer(null);
          setFanOpen(false);
          setOnboardingMode(false);
          setLinks({});setScreen('splash');
        }}
        onStartOnboarding={() => {
          setScreen('dashboard');
          setFanOpen(false);
          setOnboardingMode(true);
        }}
        userProfile={userProfile}
        onQuickTrade={handleQuickTrade}
        onSwitchDrawer={(drawer) => setActiveDrawer(drawer)}
        selectedSector={selectedSector}
        allSectors={[...activeSectors.top, ...activeSectors.weak]}
        customWatchlists={customWatchlists}
        onCreateWatchlist={handleCreateWatchlist}
        onDeleteWatchlist={handleDeleteWatchlist}
        onRenameWatchlist={handleRenameWatchlist}
        onToggleWatchInList={handleToggleWatchInList}
        isDark={isCryptoDark}
        onUpdateAvatar={(avatarUrl) => {
          setUserProfile((prev) => (prev ? { ...prev, avatarUrl } : prev));
          showToast('Profile & PAN photo updated');
        }}
      />
              </>
            }
          />
        )}

        {/* Subtle Instant Trade / Action Confirmation Toast */}
        {toast && (
          <div className="pointer-events-none fixed top-[max(env(safe-area-inset-top,14px),14px)] left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-full bg-[#0D0E12] text-white text-[12px] font-semibold shadow-xl flex items-center gap-2 whitespace-nowrap animate-fade-in">
            <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
            <span>{toast}</span>
          </div>
        )}
      </main>


    </div>
  );
}
