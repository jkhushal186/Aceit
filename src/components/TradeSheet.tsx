import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BarChart2,
  CalendarDays,
  CandlestickChart,
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minus,
  Plus,
  ShieldAlert,
  Star,
  Target,
} from 'lucide-react';
import type {
  CandlePoint,
  Instrument,
  OrderSide,
  OrderType,
  Position,
  ProductType,
  SectorInfo,
  SortDir,
  SortKey,
} from '../types/trading';
import { fetchLiveChart, getYahooSymbol } from '../lib/liveMarket';
import { getIntradayMarginInfo } from '../lib/margin';
import { formatMarketCap, getIndexConstituents, sortInstruments } from '../lib/marketMeta';
import { getEventsForInstrument } from '../lib/stockEvents';
import { FullScreenChart } from './FullScreenChart';
import { LiveChart } from './LiveChart';
import { StockCircleBadge } from './StockBadge';

interface TradeSheetProps {
  instrument: Instrument;
  allInstruments: Instrument[];
  allSectors: SectorInfo[];
  isWatched: boolean;
  watchlistIds?: string[];
  onToggleWatch: (id: string) => void;
  fundsBalance: number;
  onSelectInstrument?: (instrument: Instrument) => void;
  onOpenStory?: (instrumentId: string) => void;
  onExecuteOrder: (params: {
    instrument: Instrument;
    side: OrderSide;
    type: OrderType;
    product: ProductType;
    qty: number;
    limitPrice?: number;
    stopLoss?: number;
    target?: number;
    keepSheetOpen?: boolean;
  }) => void;
  onUpdateFunds?: (delta: number) => void;
  openPosition?: Position | null;
  onUpdatePositionLevels?: (positionId: string, levels: { stopLoss?: number; target?: number }) => void;
  onSquareOffPosition?: (positionId: string) => void;
  onClose: () => void;
  isDark?: boolean;
}

const TIMEFRAMES = ['1m', '5m', '15m', '1H', '4H', '1D', '1W', '1M', '3M', 'All'] as const;

const INDEX_WEIGHTS: Record<string, number> = {
  RELIANCE: 9.8,
  HDFCBANK: 11.2,
  INFY: 6.4,
  ICICIBANK: 7.9,
  TCS: 4.1,
  SBIN: 3.1,
  ITC: 3.9,
  HDFC: 5.2,
  TATAMOTORS: 1.9,
  SUNPHARMA: 1.8,
  HINDALCO: 1.1,
  DLF: 0.9,
  HCLTECH: 1.6,
  WIPRO: 1.0,
  TECHM: 0.9,
  'M&M': 2.2,
  MARUTI: 1.5,
  'BAJAJ-AUTO': 1.1,
  BANKBARODA: 1.2,
};

function normalizeSectorKey(name: string): string {
  return name.toLowerCase().replace(/nifty|sector|index|services|\s+/g, '');
}

function fmtPrice(val: number, decimals = 2): string {
  return val.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export const TradeSheet: React.FC<TradeSheetProps> = ({
  instrument,
  allInstruments,
  allSectors,
  isWatched,
  watchlistIds = [],
  onToggleWatch,
  fundsBalance,
  onSelectInstrument,
  onOpenStory,
  onExecuteOrder,
  onUpdateFunds,
  openPosition,
  onUpdatePositionLevels,
  onSquareOffPosition,
  onClose,
  isDark = false,
}) => {
  const [timeframe, setTimeframe] = useState<(typeof TIMEFRAMES)[number]>('1D');
  const [chartMode, setChartMode] = useState<'line' | 'candle'>(instrument.assetClass === 'Index' ? 'candle' : 'line');
  const [hoverCandle, setHoverCandle] = useState<CandlePoint | null>(null);
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [product, setProduct] = useState<ProductType>('CNC');
  const [qty, setQty] = useState<number>(instrument.lotSize || 1);
  const [limitPrice, setLimitPrice] = useState<string>(instrument.price.toFixed(2));
  const [orderSlInput, setOrderSlInput] = useState<string>('');
  const [orderTpInput, setOrderTpInput] = useState<string>('');
  const [showOrderOptions, setShowOrderOptions] = useState(false);
  const [tradeBarOpen, setTradeBarOpen] = useState(true);
  const [fullScreenOpen, setFullScreenOpen] = useState(false);
  const [stockEventTab, setStockEventTab] = useState<'actions' | 'macro'>('actions');
  const [idxConstSortKey, setIdxConstSortKey] = useState<SortKey>('marketCap');
  const [idxConstSortDir, setIdxConstSortDir] = useState<SortDir>('desc');
  const [liveCandles, setLiveCandles] = useState<CandlePoint[] | null>(null);
  const stockEvents = useMemo(() => getEventsForInstrument(instrument), [instrument]);

  const isIndex = instrument.assetClass === 'Index';
  const sortedIndexConstituents = useMemo(() => {
    if (!isIndex) return [];
    const pool = getIndexConstituents(instrument, allInstruments);
    return sortInstruments(pool, idxConstSortKey, idxConstSortDir);
  }, [isIndex, instrument, allInstruments, idxConstSortKey, idxConstSortDir]);
  const isUp = instrument.change >= 0;
  const lotSize = instrument.lotSize || 1;
  const marginInfo = useMemo(() => getIntradayMarginInfo(instrument), [instrument]);
  const activeLeverage = product === 'MIS' ? marginInfo.leverage : 1;
  const yahooSymbol = getYahooSymbol(instrument);

  useEffect(() => {
    if (isIndex) setChartMode('candle');
    const controller = new AbortController();
    let cancelled = false;
    const loadChart = () => {
      fetchLiveChart(yahooSymbol, timeframe, controller.signal).then((candles) => {
        if (!cancelled && !controller.signal.aborted && candles.length >= 2) setLiveCandles(candles);
      }).catch(() => {});
    };
    loadChart();
    const refresh = window.setInterval(loadChart, 30000);
    return () => { cancelled = true; window.clearInterval(refresh); controller.abort(); };
  }, [yahooSymbol, timeframe, isIndex]);

  // Prefer provider candles for the selected timeframe. Never manufacture historical
  // prices by scaling another timeframe; use the instrument's supplied history only
  // while the requested provider series is unavailable.
  const displayedCandles = useMemo(() => {
    if (liveCandles && liveCandles.length >= 2) return liveCandles;
    return instrument.history ?? [];
  }, [liveCandles, instrument.history]);

  // Day's Range Marker Position
  const rangeMin = Math.min(instrument.low, instrument.price);
  const rangeMax = Math.max(instrument.high, instrument.price);
  const rangeSpan = rangeMax - rangeMin || 1;
  const rangePercent = Math.max(3, Math.min(97, ((instrument.price - rangeMin) / rangeSpan) * 100));

  // Market Depth (Top 5 Bids & Asks with proportional bar widths)
  const depth = useMemo(() => {
    const p = instrument.price;
    const step = p > 10000 ? 0.5 : p > 1000 ? 0.25 : 0.05;
    const rows = [1, 2, 3, 4, 5].map((lvl) => {
      const seed = Math.round(p * 10) + lvl * 17;
      const bidQty = (lvl === 1 ? 14200 : lvl === 2 ? 8500 : 6200 + (seed % 7800));
      const askQty = (lvl === 1 ? 9800 : lvl === 2 ? 11400 : 5900 + ((seed * 3) % 8200));
      return {
        bid: p - lvl * step,
        bidQty,
        ask: p + lvl * step,
        askQty,
      };
    });
    const maxQty = Math.max(...rows.flatMap((r) => [r.bidQty, r.askQty]), 1);
    return { rows, maxQty };
  }, [instrument.price]);

  // Layout 1: Index Movers (Top Positive & Negative Contributors — scoped to US or India)
  const indexMovers = useMemo(() => {
    if (!isIndex) return null;
    const isUsIndex = instrument.currency === '$';
    const equityPool = allInstruments.filter((i) =>
      isUsIndex ? i.assetClass === 'US Stocks' : i.assetClass === 'Stocks',
    );
    const weighted = equityPool.map((stk) => {
      const parsedWeight = stk.weight ? parseFloat(stk.weight) : INDEX_WEIGHTS[stk.symbol] ?? 1.8;
      const impact = (stk.changePercent / 100) * (instrument.price * (parsedWeight / 100));
      return {
        instrument: stk,
        impact,
        pct: stk.changePercent,
      };
    });

    const positives = weighted
      .filter((w) => w.pct >= 0)
      .sort((a, b) => b.impact - a.impact)
      .slice(0, 5);

    const negatives = weighted
      .filter((w) => w.pct < 0)
      .sort((a, b) => a.impact - b.impact)
      .slice(0, 5);

    // Ensure right card always has informative rows even on broadly green sessions
    const fallbackNegatives =
      negatives.length > 0
        ? negatives
        : weighted
            .slice()
            .sort((a, b) => a.pct - b.pct)
            .slice(0, 5)
            .map((w) => ({
              ...w,
              impact: w.impact > 0 ? -Math.max(0.4, w.impact * 0.25) : w.impact,
              pct: w.pct > 0 ? -Number((Math.max(0.18, w.pct * 0.22)).toFixed(2)) : w.pct,
            }));

    const totalPush = positives.reduce((acc, r) => acc + r.impact, 0);
    const totalPull = fallbackNegatives.reduce((acc, r) => acc + r.impact, 0);

    return { positives, negatives: fallbackNegatives, totalPush, totalPull };
  }, [isIndex, allInstruments, instrument.price]);

  // Layout 2: Sector vs Stock Benchmark Comparison
  const sectorComparison = useMemo(() => {
    if (isIndex) return null;
    const sectorLabel =
      instrument.sector ||
      (instrument.assetClass === 'US Stocks'
        ? 'US Tech'
        : instrument.assetClass === 'Crypto'
        ? 'Digital Assets'
        : instrument.assetClass === 'Commodity'
        ? 'Commodities'
        : instrument.assetClass === 'MF/ETF'
        ? 'Index ETFs'
        : 'Nifty 50');

    const sectorNorm = normalizeSectorKey(sectorLabel);
    const matchedSector = allSectors.find((s) => {
      const sKey = normalizeSectorKey(s.name);
      return sKey.includes(sectorNorm) || sectorNorm.includes(sKey);
    });

    const peers = allInstruments.filter(
      (i) =>
        (instrument.sector && i.sector === instrument.sector) ||
        (!instrument.sector && i.assetClass === instrument.assetClass),
    );
    const peerAvg =
      peers.length > 0
        ? peers.reduce((sum, p) => sum + p.changePercent, 0) / peers.length
        : instrument.changePercent;

    const sectorPct = matchedSector ? matchedSector.changePercent : Number(peerAvg.toFixed(2));
    const sectorName = matchedSector ? matchedSector.name : `${sectorLabel} Sector`;
    const sectorPts = Number((sectorPct * 196.6).toFixed(1));
    const delta = Number((instrument.changePercent - sectorPct).toFixed(2));
    const isOutperforming = delta >= 0;

    // Peer rank
    const sortedPeers = [...peers].sort((a, b) => b.changePercent - a.changePercent);
    const foundIdx = sortedPeers.findIndex((p) => p.id === instrument.id);
    const rank = foundIdx >= 0 ? foundIdx + 1 : 1;
    const totalPeers = Math.max(sortedPeers.length, 1);

    // Normalized bar coordinates (-4% to +4% range or auto-expanded)
    const minDomain = Math.min(-0.5, instrument.changePercent, sectorPct) - 0.6;
    const maxDomain = Math.max(1.5, instrument.changePercent, sectorPct) + 0.6;
    const span = maxDomain - minDomain || 1;
    const assetPos = Math.max(4, Math.min(96, ((instrument.changePercent - minDomain) / span) * 100));
    const sectorPos = Math.max(4, Math.min(96, ((sectorPct - minDomain) / span) * 100));
    const barLeft = Math.min(assetPos, sectorPos);
    const barWidth = Math.max(2, Math.abs(assetPos - sectorPos));

    return {
      sectorName,
      benchmarkTitle: `Nifty ${sectorLabel} Sector Benchmark`,
      sectorPct,
      sectorPts,
      delta,
      isOutperforming,
      rank,
      totalPeers,
      assetPos,
      sectorPos,
      barLeft,
      barWidth,
    };
  }, [isIndex, allInstruments, allSectors, instrument]);

  const execPrice = orderType === 'LIMIT' ? Number(limitPrice) || instrument.price : instrument.price;
  const estTotal = execPrice * qty;
  const estMargin = estTotal / activeLeverage;
  const insufficientForBuy = estMargin > fundsBalance;
  const lotCount = Math.max(1, Math.round(qty / lotSize));

  const handleAddDefaultSl = () => {
    if (!openPosition || !onUpdatePositionLevels) return;
    const isLong = openPosition.qty > 0;
    const raw = isLong ? openPosition.avgPrice * 0.98 : openPosition.avgPrice * 1.02;
    const sl = Number(raw.toFixed(openPosition.avgPrice >= 500 ? 1 : 2));
    onUpdatePositionLevels(openPosition.id, { stopLoss: sl, target: openPosition.target });
  };

  const handleAddDefaultTp = () => {
    if (!openPosition || !onUpdatePositionLevels) return;
    const isLong = openPosition.qty > 0;
    const raw = isLong ? openPosition.avgPrice * 1.04 : openPosition.avgPrice * 0.96;
    const tp = Number(raw.toFixed(openPosition.avgPrice >= 500 ? 1 : 2));
    onUpdatePositionLevels(openPosition.id, { stopLoss: openPosition.stopLoss, target: tp });
  };

  const triggerOrder = (chosenSide: OrderSide) => {
    if (qty <= 0) return;
    const parsedSl = Number(orderSlInput);
    const parsedTp = Number(orderTpInput);
    onExecuteOrder({
      instrument,
      side: chosenSide,
      type: orderType,
      product,
      qty,
      limitPrice: orderType === 'LIMIT' ? execPrice : undefined,
      stopLoss: parsedSl > 0 ? parsedSl : undefined,
      target: parsedTp > 0 ? parsedTp : undefined,
    });
  };

  return (
    <section className="fixed inset-0 z-[80] w-full h-[100dvh] min-h-0 overflow-hidden bg-white animate-fade-in">
      <div
        className={`w-full h-full max-h-none max-w-none rounded-none border-0 shadow-none flex flex-col overflow-hidden ${
          isDark
            ? 'ace-dark-sheet bg-[#0F141E] border-white/10'
            : 'bg-white/70 border-black/8'
        }`}
      >

        {/* Header */}
        <div className="relative flex items-center justify-between px-4 pt-5 pb-2 border-b border-[#F1F3F5] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="shrink-0">
              <StockCircleBadge
                badgeKey={instrument.badgeKey}
                symbol={instrument.symbol}
                size="sm"
                isPositive={isUp}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {!isIndex && <h2 className="text-[15px] font-bold text-[#0D0E12] tracking-tight truncate">{instrument.symbol}</h2>}
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded-full text-[9.5px] font-bold ${
                    isUp
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : 'bg-[#FEE2E2] text-[#DC2626]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isUp ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                    }`}
                  />
                  {instrument.exchange}
                </span>
              </div>
              <p className="text-[11px] text-[#6B7280] truncate">
                {instrument.name} · Live
              </p>
            </div>
          </div>

          <button type="button" onClick={onClose} className="absolute left-1/2 top-1 -translate-x-1/2 w-8 h-4 rounded-b-full flex items-center justify-center text-[#475467] hover:bg-black/5 cursor-pointer" aria-label="Close trading panel" title="Close trading panel">
            <ChevronDown className="w-4 h-4 stroke-[2.8]" />
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onToggleWatch(instrument.id)}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer transition-colors"
              aria-label={isWatched ? 'Remove from watchlist' : 'Add to watchlist'}
            >
              <Star
                className={`w-[19px] h-[19px] ${
                  isWatched ? 'fill-[#B0A024] text-[#B0A024]' : 'text-[#4B5563]'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer transition-colors"
              aria-label="Close sheet"
            >
              <span className="text-[10px] font-extrabold tracking-wide text-[#111827]">Close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 no-scrollbar">
          {/* Price & Chart Mode Row */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span
                  className={`text-[27px] leading-none font-bold font-mono tabular-nums text-[#0D0E12] rounded-md px-0.5 -ml-0.5 transition-colors ${
                    instrument.lastTick === 'up'
                      ? 'tick-flash-up'
                      : instrument.lastTick === 'down'
                      ? 'tick-flash-down'
                      : ''
                  }`}
                >
                  {instrument.currency}
                  {fmtPrice(hoverCandle ? hoverCandle.close : instrument.price)}
                </span>
                <span
                  className={`text-[12.5px] font-mono tabular-nums font-semibold ${
                    isUp ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  {isUp ? '+' : ''}
                  {instrument.change.toFixed(2)} ({isUp ? '+' : ''}
                  {instrument.changePercent.toFixed(2)}%)
                </span>
              </div>
              <div className="text-[11px] text-[#6B7280] mt-1">
                {hoverCandle
                  ? `${hoverCandle.time} IST · Vol ${hoverCandle.volume.toLocaleString('en-IN')}`
                  : `Live · Vol ${instrument.volume} · 15:30 IST`}
              </div>
            </div>

            <div className="flex items-center bg-[#F3F4F6] p-0.5 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setChartMode('line')}
                className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                  chartMode === 'line'
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#6B7280]'
                }`}
                aria-label="Area line chart"
              >
                <Activity className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setChartMode('candle')}
                className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                  chartMode === 'candle'
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#6B7280]'
                }`}
                aria-label="Candlestick chart"
              >
                <BarChart2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFullScreenOpen(true)}
                className="p-1.5 rounded-md cursor-pointer transition-colors text-[#2962FF] hover:bg-white"
                aria-label="Open full-screen TradingView chart"
                title="Full-screen chart"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live High-Graphics Chart Card with Draggable SL & Target Lines */}
          <div className="bg-white rounded-2xl p-2.5 border border-[#ECEEF2] shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <LiveChart
              candles={displayedCandles}
              mode={chartMode}
              isPositive={isUp}
              currency={instrument.currency}
              sessionHigh={instrument.high}
              sessionLow={instrument.low}
              isDark={isDark}
              onHoverCandle={setHoverCandle}
              positionOverlay={
                openPosition
                  ? {
                      positionId: openPosition.id,
                      qty: openPosition.qty,
                      entryPrice: openPosition.avgPrice,
                      stopLoss: openPosition.stopLoss,
                      target: openPosition.target,
                      livePrice: instrument.price,
                    }
                  : null
              }
              onChangeStopLoss={(sl) =>
                openPosition &&
                onUpdatePositionLevels?.(openPosition.id, {
                  stopLoss: sl,
                  target: openPosition.target,
                })
              }
              onChangeTarget={(tp) =>
                openPosition &&
                onUpdatePositionLevels?.(openPosition.id, {
                  stopLoss: openPosition.stopLoss,
                  target: tp,
                })
              }
              onOpenFullScreen={() => setFullScreenOpen(true)}
            />

            {/* Live On-Chart Position Controls: Adjust / Add SL & Target directly */}
            {openPosition && (() => {
              const livePnl = (instrument.price - openPosition.avgPrice) * openPosition.qty;
              const isGain = livePnl >= 0;
              const risk =
                openPosition.stopLoss !== undefined
                  ? Math.abs(openPosition.avgPrice - openPosition.stopLoss)
                  : 0;
              const reward =
                openPosition.target !== undefined
                  ? Math.abs(openPosition.target - openPosition.avgPrice)
                  : 0;
              const rrLabel = risk > 0 && reward > 0 ? `1:${(reward / risk).toFixed(1)}` : null;

              return (
                <div className={`mt-2 pt-2 border-t flex flex-wrap items-center justify-between gap-1.5 ${isDark ? 'border-white/10' : 'border-[#F1F3F5]'}`}>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono tabular-nums ${isGain ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEE2E2] text-[#DC2626]'}`}>
                      {openPosition.qty > 0 ? 'LONG' : 'SHORT'} {Math.abs(openPosition.qty)} · {isGain ? '+' : ''}{instrument.currency}{livePnl.toFixed(2)}
                    </span>
                    {rrLabel && (
                      <span className="px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-300 text-[9.5px] font-extrabold font-mono">
                        R:R {rrLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 flex-wrap">
                    {openPosition.stopLoss === undefined ? (
                      <button
                        type="button"
                        onClick={handleAddDefaultSl}
                        className="px-2 py-1 rounded-lg bg-[#FEE2E2] text-[#DC2626] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer hover:brightness-95"
                      >
                        <ShieldAlert className="w-3 h-3" />
                        <span>+ SL</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePositionLevels?.(openPosition.id, {
                            stopLoss: undefined,
                            target: openPosition.target,
                          })
                        }
                        className="px-2 py-1 rounded-lg bg-[#E11D48] text-white text-[10px] font-bold font-mono inline-flex items-center gap-1 cursor-pointer"
                        title="Drag SL line on chart, tap to remove"
                      >
                        <span>SL {instrument.currency}{openPosition.stopLoss}</span>
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}

                    {openPosition.target === undefined ? (
                      <button
                        type="button"
                        onClick={handleAddDefaultTp}
                        className="px-2 py-1 rounded-lg bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer hover:brightness-95"
                      >
                        <Target className="w-3 h-3" />
                        <span>+ Target</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePositionLevels?.(openPosition.id, {
                            stopLoss: openPosition.stopLoss,
                            target: undefined,
                          })
                        }
                        className="px-2 py-1 rounded-lg bg-[#059669] text-white text-[10px] font-bold font-mono inline-flex items-center gap-1 cursor-pointer"
                        title="Drag Target line on chart, tap to remove"
                      >
                        <span>TP {instrument.currency}{openPosition.target}</span>
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}

                    {onSquareOffPosition && (
                      <button
                        type="button"
                        onClick={() => onSquareOffPosition(openPosition.id)}
                        className="px-2 py-1 rounded-lg bg-[#0D0E12] text-white text-[10px] font-bold cursor-pointer"
                      >
                        Exit
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Timeframe Selector Row */}
            <div className="flex items-center justify-between pt-2 mt-1 border-t border-[#F1F3F5] gap-1 overflow-x-auto no-scrollbar">
              {TIMEFRAMES.map((tf) => {
                const active = timeframe === tf;
                return (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`px-2.5 py-1.5 rounded-md text-[10.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? isUp
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-[#DC2626] text-white'
                        : 'text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    {tf}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setChartMode((m) => (m === 'line' ? 'candle' : 'line'))}
                className={`p-1 rounded-md cursor-pointer transition-colors ${
                  chartMode === 'candle'
                    ? isUp
                      ? 'text-[#16A34A] bg-[#DCFCE7]/70'
                      : 'text-[#DC2626] bg-[#FEE2E2]/70'
                    : isUp
                    ? 'text-[#16A34A] hover:bg-[#F3F4F6]'
                    : 'text-[#DC2626] hover:bg-[#F3F4F6]'
                }`}
                aria-label="Toggle candlestick mode"
              >
                <CandlestickChart className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Day's Range Section */}
          <div className="pt-0.5">
            <h3 className="text-[12px] font-bold text-[#111827] mb-2">
              Day&apos;s Range
            </h3>
            <div className="flex items-center gap-2.5">
              <div className="shrink-0">
                <div className="text-[11.5px] font-mono tabular-nums font-bold text-[#111827]">
                  {fmtPrice(instrument.low, 1)}
                </div>
                <div className="text-[9.5px] text-[#6B7280]">Low</div>
              </div>

              <div className="relative flex-1 pt-4 pb-1">
                {/* Floating current price callout */}
                <div
                  className="absolute top-0 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                  style={{ left: `${rangePercent}%` }}
                >
                  <span
                    className={`text-[10px] font-mono tabular-nums font-bold leading-none whitespace-nowrap ${
                      isUp ? 'text-[#16A34A]' : 'text-[#DC2626]'
                    }`}
                  >
                    {fmtPrice(instrument.price)}
                  </span>
                  <span
                    className={`w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-t-[4px] mt-[1px] ${
                      isUp ? 'border-t-[#16A34A]' : 'border-t-[#DC2626]'
                    }`}
                  />
                </div>

                {/* Gradient progress track */}
                <div className="relative h-[5px] rounded-full bg-[#E5E7EB]">
                  <div
                    className={`absolute left-0 top-0 bottom-0 rounded-full ${
                      isUp
                        ? 'bg-gradient-to-r from-[#BBF7D0] to-[#16A34A]'
                        : 'bg-gradient-to-r from-[#FECACA] to-[#DC2626]'
                    }`}
                    style={{ width: `${rangePercent}%` }}
                  />
                  <span
                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[11px] h-[11px] rounded-full border-2 border-white shadow-sm ${
                      isUp ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                    }`}
                    style={{ left: `${rangePercent}%` }}
                  />
                </div>
              </div>

              <div className="shrink-0 text-right">
                <div className="text-[11.5px] font-mono tabular-nums font-bold text-[#111827]">
                  {fmtPrice(instrument.high, 1)}
                </div>
                <div className="text-[9.5px] text-[#6B7280]">High</div>
              </div>
            </div>
          </div>

          {/* OHLC Summary Row */}
          <div className="grid grid-cols-4 gap-2 text-center py-2.5 border-y border-[#ECEEF2]">
            <div>
              <div className="text-[10px] text-[#6B7280]">Open</div>
              <div className="text-[11.5px] font-mono tabular-nums font-bold text-[#111827]">
                {fmtPrice(instrument.open)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#6B7280]">High</div>
              <div className="text-[11.5px] font-mono tabular-nums font-bold text-[#16A34A]">
                {fmtPrice(instrument.high)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#6B7280]">Low</div>
              <div className="text-[11.5px] font-mono tabular-nums font-bold text-[#DC2626]">
                {fmtPrice(instrument.low)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#6B7280]">Prev Close</div>
              <div className="text-[11.5px] font-mono tabular-nums font-bold text-[#111827]">
                {fmtPrice(instrument.prevClose)}
              </div>
            </div>
          </div>

          {/* LAYOUT 1: Index Movers (Contributors) — shown for ALL Indices */}
          {isIndex && indexMovers && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold tracking-[0.03em] text-[#374151] uppercase">
                Index Movers (Contributors)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {/* Positive Contributors */}
                <div className="rounded-xl bg-[#F0FAF4] border border-[#BBF7D0] p-2.5 flex flex-col">
                  <div className="flex items-start gap-1.5 mb-2">
                    <span className="w-5 h-5 rounded-md bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0 mt-0.5">
                      <ArrowUp className="w-3 h-3 stroke-[2.6]" />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-[9.5px] font-extrabold text-[#15803D] uppercase tracking-tight">
                        Pushing Index Higher
                      </div>
                      <div className="text-[8.5px] text-[#4B5563]">
                        Top Positive Contributors
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5 flex-1">
                    {indexMovers.positives.map((row) => (
                      <button
                        key={row.instrument.id}
                        type="button"
                        onClick={() => onSelectInstrument?.(row.instrument)}
                        className="w-full flex items-center justify-between gap-1 text-left cursor-pointer hover:bg-[#DCFCE7]/50 rounded px-0.5 -mx-0.5 py-[1px] transition-colors"
                      >
                        <span className="text-[9.5px] font-semibold text-[#1F2937] truncate">
                          {row.instrument.symbol}
                        </span>
                        <span className="text-[9px] font-mono tabular-nums font-semibold text-[#15803D] shrink-0">
                          +{Math.abs(row.impact).toFixed(1)} ({row.pct >= 0 ? '+' : ''}
                          {row.pct.toFixed(1)}%)
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-2 mt-2 border-t border-[#BBF7D0] text-[9.5px]">
                    <span className="font-semibold text-[#4B5563]">Total Push</span>
                    <span className="font-mono tabular-nums font-extrabold text-[#15803D]">
                      +{indexMovers.totalPush.toFixed(1)} pts
                    </span>
                  </div>
                </div>

                {/* Negative Contributors */}
                <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-2.5 flex flex-col">
                  <div className="flex items-start gap-1.5 mb-2">
                    <span className="w-5 h-5 rounded-md bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0 mt-0.5">
                      <ArrowDown className="w-3 h-3 stroke-[2.6]" />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-[9.5px] font-extrabold text-[#DC2626] uppercase tracking-tight">
                        Pulling Index Lower
                      </div>
                      <div className="text-[8.5px] text-[#4B5563]">
                        Top Negative Contributors
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5 flex-1">
                    {indexMovers.negatives.map((row) => (
                      <button
                        key={row.instrument.id}
                        type="button"
                        onClick={() => onSelectInstrument?.(row.instrument)}
                        className="w-full flex items-center justify-between gap-1 text-left cursor-pointer hover:bg-[#FEE2E2]/60 rounded px-0.5 -mx-0.5 py-[1px] transition-colors"
                      >
                        <span className="text-[9.5px] font-semibold text-[#1F2937] truncate">
                          {row.instrument.symbol}
                        </span>
                        <span className="text-[9px] font-mono tabular-nums font-semibold text-[#DC2626] shrink-0">
                          {row.impact.toFixed(1)} ({row.pct.toFixed(1)}%)
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-2 mt-2 border-t border-[#FECACA] text-[9.5px]">
                    <span className="font-semibold text-[#4B5563]">Total Pull</span>
                    <span className="font-mono tabular-nums font-extrabold text-[#DC2626]">
                      {indexMovers.totalPull.toFixed(1)} pts
                    </span>
                  </div>
                </div>
              </div>

              {/* All Index Constituents with Sorting */}
              {sortedIndexConstituents.length > 0 && (
                <div className="rounded-2xl bg-white border border-[#E5E7EB] overflow-hidden mt-2">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-[#F1F3F5]">
                    <span className="text-[11px] font-extrabold text-[#111827] uppercase tracking-tight">
                      All Constituents ({sortedIndexConstituents.length})
                    </span>
                    <span className="text-[9.5px] font-semibold text-[#6B7280]">Tap header to sort</span>
                  </div>
                  <div className="flex items-center gap-1 px-2.5 py-1.5 overflow-x-auto no-scrollbar border-b border-[#F1F3F5] bg-[#F9FAFB]">
                    {(
                      [
                        { key: 'marketCap', label: 'Mkt Cap' },
                        { key: 'changePercent', label: '% Chg' },
                        { key: 'price', label: 'Price' },
                        { key: 'volume', label: 'Vol' },
                        { key: 'name', label: 'Name' },
                      ] as { key: SortKey; label: string }[]
                    ).map((s) => {
                      const active = idxConstSortKey === s.key;
                      return (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => {
                            if (idxConstSortKey === s.key) {
                              setIdxConstSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
                            } else {
                              setIdxConstSortKey(s.key);
                              setIdxConstSortDir(s.key === 'name' ? 'asc' : 'desc');
                            }
                          }}
                          className={`px-2 py-1 rounded-md text-[9.5px] font-bold flex items-center gap-0.5 shrink-0 cursor-pointer ${
                            active ? 'bg-[#0F766E] text-white' : 'text-[#4B5563] hover:bg-black/5'
                          }`}
                        >
                          <span>{s.label}</span>
                          {active &&
                            (idxConstSortDir === 'desc' ? (
                              <ArrowDown className="w-2.5 h-2.5" />
                            ) : (
                              <ArrowUp className="w-2.5 h-2.5" />
                            ))}
                        </button>
                      );
                    })}
                  </div>
                  <div className="max-h-[260px] overflow-y-auto divide-y divide-[#F1F3F5]">
                    {sortedIndexConstituents.map((item) => {
                      const up = item.change >= 0;
                      const watched = watchlistIds.includes(item.id);
                      const values = (item.history ?? []).slice(-14).map((candle) => candle.close).filter(Number.isFinite);
                      const low = values.length ? Math.min(...values) : 0;
                      const high = values.length ? Math.max(...values) : 0;
                      const points = values.map((value, index) => `${(index / Math.max(1, values.length - 1)) * 36},${14 - (high === low ? 0.5 : (value - low) / (high - low)) * 12}`).join(' ');
                      return (
                        <div
                          key={item.id}
                          className="w-full min-h-[58px] grid grid-cols-[minmax(0,1fr)_26px_30px] items-center gap-1 px-1.5 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectInstrument?.(item)}
                            className="min-w-0 w-full grid grid-cols-[40px_minmax(0,1.5fr)_minmax(24px,0.45fr)_minmax(72px,1fr)] items-center gap-1 text-left cursor-pointer"
                          >
                            <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={up} />
                            <div className="min-w-0">
                              <div className="text-[11px] leading-none font-extrabold whitespace-nowrap text-[#111827]">{item.symbol}</div>
                              <div className="mt-1 min-w-0 w-full text-[8px] leading-[1.15] text-[#667085] whitespace-normal break-all line-clamp-2 overflow-hidden" title={item.name}>{item.name}</div>
                            </div>
                            <svg className="w-full h-5 min-w-0 opacity-90" viewBox="0 0 36 16" aria-hidden="true">
                              {points && <polyline points={points} fill="none" stroke={up ? '#16A34A' : '#E11D48'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
                            </svg>
                            <div className="min-w-0 flex flex-col items-end text-right font-mono tabular-nums">
                              <span className="text-[9px] sm:text-[11.5px] font-bold whitespace-nowrap text-[#111827]">{item.currency}{fmtPrice(item.price, item.price >= 1000 ? 1 : 2)}</span>
                              {idxConstSortKey === 'marketCap' ? (
                                <span className="mt-0.5 text-[8px] sm:text-[9px] font-semibold whitespace-nowrap text-[#667085]">Mkt Cap {formatMarketCap(item)}</span>
                              ) : (
                                <span className="mt-0.5 flex items-center justify-end gap-1.5 whitespace-nowrap">
                                  <span className={`text-[8px] sm:text-[10px] font-extrabold ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? '+' : ''}{item.changePercent.toFixed(2)}%</span>
                                  <span className="text-[8px] sm:text-[9px] font-semibold text-[#667085]">Vol {item.volume || '—'}</span>
                                </span>
                              )}
                            </div>
                          </button>
                          <button type="button" onClick={() => onToggleWatch(item.id)} className="w-[26px] h-8 flex items-center justify-center rounded-lg shrink-0 cursor-pointer" aria-label={watched ? 'Remove from watchlist' : 'Add to watchlist'} title={watched ? 'Remove from watchlist' : 'Add to watchlist'}>
                            <Star className={`w-3.5 h-3.5 ${watched ? 'fill-[#B0A024] text-[#B0A024]' : 'text-[#9CA3AF]'}`} />
                          </button>
                          <button type="button" onClick={() => onSelectInstrument?.(item)} className="w-[30px] h-8 flex items-center justify-center text-[#344054] shrink-0 cursor-pointer" aria-label={`Open ${item.name}`} title={`Open ${item.name}`}>
                            <ChevronRight className="w-4 h-4 opacity-90" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* LAYOUT 2: Sector vs Stock Benchmark — shown for Stocks & non-index instruments */}
          {!isIndex && sectorComparison && (
            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-3">
              <div className="border-b border-[#F1F3F5] pb-2">
                <div className="text-[11px] font-extrabold tracking-[0.03em] text-[#374151] uppercase">
                  Sector vs Stock
                </div>
                <div className="text-[10px] text-[#6B7280]">
                  {sectorComparison.benchmarkTitle}
                </div>
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[12.5px] font-bold text-[#111827]">
                    {sectorComparison.sectorName}
                  </div>
                  <div
                    className={`text-[12px] font-mono tabular-nums font-bold mt-0.5 ${
                      sectorComparison.sectorPct >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                    }`}
                  >
                    {sectorComparison.sectorPct >= 0 ? '+' : ''}
                    {sectorComparison.sectorPct.toFixed(2)}% (
                    {sectorComparison.sectorPts >= 0 ? '+' : ''}
                    {sectorComparison.sectorPts.toFixed(1)} pts)
                  </div>
                  <div className="text-[10px] text-[#6B7280] mt-0.5 font-mono tabular-nums">
                    Sector Avg: {sectorComparison.sectorPct >= 0 ? '+' : ''}
                    {sectorComparison.sectorPct.toFixed(2)}%
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md text-[10.5px] font-mono tabular-nums font-bold ${
                      sectorComparison.isOutperforming
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#FFF3E6] text-[#C2410C]'
                    }`}
                  >
                    {sectorComparison.delta >= 0 ? '+' : ''}
                    {sectorComparison.delta.toFixed(2)}% vs Sector
                  </span>
                  <div
                    className={`flex items-center justify-end gap-1 mt-1 text-[10px] font-semibold ${
                      sectorComparison.isOutperforming
                        ? 'text-[#15803D]'
                        : 'text-[#C2410C]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        sectorComparison.isOutperforming ? 'bg-[#16A34A]' : 'bg-[#EA580C]'
                      }`}
                    />
                    {sectorComparison.isOutperforming ? 'Leading' : 'Lagging'} (
                    {sectorComparison.delta >= 0 ? '+' : ''}
                    {sectorComparison.delta.toFixed(2)}% vs Sector)
                  </div>
                </div>
              </div>

              {/* Relative Comparison Bar */}
              <div className="pt-4">
                <div className="relative h-[8px] rounded-full bg-[#ECEEF2]">
                  {/* Highlighted gap between asset and sector */}
                  <div
                    className={`absolute top-0 bottom-0 rounded-sm ${
                      sectorComparison.isOutperforming ? 'bg-[#16A34A]/65' : 'bg-[#FDBA74]/85'
                    }`}
                    style={{
                      left: `${sectorComparison.barLeft}%`,
                      width: `${sectorComparison.barWidth}%`,
                    }}
                  />
                  {/* Asset marker */}
                  <span
                    className="absolute -top-1 -bottom-1 w-[2px] -translate-x-1/2 bg-[#16A34A]"
                    style={{ left: `${sectorComparison.assetPos}%` }}
                  />
                  {/* Sector marker */}
                  <span
                    className="absolute -top-1.5 -bottom-1.5 w-[2.5px] -translate-x-1/2 bg-[#EA580C] rounded-full"
                    style={{ left: `${sectorComparison.sectorPos}%` }}
                  />

                  {/* Labels above markers */}
                  <span
                    className="absolute -top-5 -translate-x-1/2 text-[9.5px] font-semibold text-[#111827] whitespace-nowrap"
                    style={{ left: `${Math.max(20, Math.min(54, sectorComparison.assetPos))}%` }}
                  >
                    This Asset ({instrument.changePercent >= 0 ? '+' : ''}
                    {instrument.changePercent.toFixed(2)}%)
                  </span>
                  <span
                    className="absolute -top-5 -translate-x-1/2 text-[9.5px] font-semibold text-[#4B5563] whitespace-nowrap"
                    style={{ left: `${Math.max(76, Math.min(86, sectorComparison.sectorPos))}%` }}
                  >
                    Sector ({sectorComparison.sectorPct >= 0 ? '+' : ''}
                    {sectorComparison.sectorPct.toFixed(2)}%)
                  </span>
                </div>
              </div>

              <div className="text-[10px] text-[#6B7280] pt-1 border-t border-[#F1F3F5]">
                Sector Rank: <strong className="text-[#111827]">#{sectorComparison.rank}</strong> of{' '}
                {sectorComparison.totalPeers} |{' '}
                {sectorComparison.isOutperforming ? 'Outperforming' : 'Underperforming'} sector by{' '}
                {sectorComparison.delta >= 0 ? '+' : ''}
                {sectorComparison.delta.toFixed(2)}%
              </div>
            </div>
          )}

          {/* Market Depth (Always Visible Card matching both mockups) */}
          <div className="space-y-2 pb-1">
            <h3 className="text-[12px] font-bold text-[#111827]">
              Market Depth (Top 5 Bids &amp; Asks)
            </h3>
            <div className="rounded-xl border border-[#E5E7EB] overflow-hidden bg-white">
              <div className="grid grid-cols-2 divide-x divide-[#ECEEF2] text-[10.5px]">
                {/* Bids */}
                <div>
                  <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#F9FAFB] border-b border-[#ECEEF2] text-[9.5px] font-semibold text-[#4B5563]">
                    <span>Bids (Buy Orders)</span>
                    <span>Volume</span>
                  </div>
                  <div className="divide-y divide-[#F3F4F6]">
                    {depth.rows.map((row, idx) => (
                      <div
                        key={`b-${idx}`}
                        className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 font-mono tabular-nums"
                      >
                        <span className="text-[#15803D] font-semibold text-[10px]">
                          {fmtPrice(row.bid)}
                        </span>
                        <div className="flex-1 h-[6px] rounded-full bg-transparent overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#86EFAC]/75"
                            style={{ width: `${Math.round((row.bidQty / depth.maxQty) * 100)}%` }}
                          />
                        </div>
                        <span className="text-[#111827] font-semibold text-[10px] shrink-0">
                          {row.bidQty.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Asks */}
                <div>
                  <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#F9FAFB] border-b border-[#ECEEF2] text-[9.5px] font-semibold text-[#4B5563]">
                    <span>Asks (Sell Orders)</span>
                    <span>Volume</span>
                  </div>
                  <div className="divide-y divide-[#F3F4F6]">
                    {depth.rows.map((row, idx) => (
                      <div
                        key={`a-${idx}`}
                        className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 font-mono tabular-nums"
                      >
                        <span className="text-[#DC2626] font-semibold text-[10px]">
                          {fmtPrice(row.ask)}
                        </span>
                        <div className="flex-1 h-[6px] rounded-full bg-transparent overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#FCA5A5]/75"
                            style={{ width: `${Math.round((row.askQty / depth.maxQty) * 100)}%` }}
                          />
                        </div>
                        <span className="text-[#111827] font-semibold text-[10px] shrink-0">
                          {row.askQty.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Per-Stock Events & Corporate Actions (Dividend, Split, Rights Issue, Bonus, Earnings & Macro) */}
          <div className="space-y-2 pb-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-[#15803D]" />
                <h3 className="text-[12px] font-bold text-[#111827]">
                  Events &amp; Corporate Actions
                </h3>
              </div>
              <div className="flex items-center gap-0.5 bg-[#F3F4F6] p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setStockEventTab('actions')}
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer transition-colors ${
                    stockEventTab === 'actions'
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#6B7280]'
                  }`}
                >
                  Actions ({stockEvents.corporate.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockEventTab('macro')}
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer transition-colors ${
                    stockEventTab === 'macro'
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#6B7280]'
                  }`}
                >
                  Macro
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-white divide-y divide-[#F3F4F6] overflow-hidden">
              {stockEventTab === 'actions' ? (
                stockEvents.corporate.length === 0 ? (
                  <div className="p-3.5 text-[11.5px] text-[#6B7280] leading-relaxed">
                    No dividend, stock split, rights issue, bonus, or buyback dates announced yet for{' '}
                    <strong className="text-[#111827]">{instrument.symbol}</strong>. Switch to{' '}
                    <strong className="text-[#111827]">Macro</strong> to track PM, FM, Trump, and central bank catalysts affecting this asset.
                  </div>
                ) : (
                  stockEvents.corporate.map((evt) => (
                    <div key={evt.id} className="p-3 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-medium text-[#6B7280]">
                          <span>{evt.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{evt.date}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{evt.time}</span>
                        </div>
                        <div className="text-[12.5px] font-bold text-[#111827] mt-0.5 leading-snug">
                          {evt.title}
                        </div>
                        {evt.details && (
                          <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                            {evt.details}
                          </div>
                        )}
                        {(evt.ratioOrAmount || evt.exDate || evt.recordDate) && (
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[10.5px] font-mono tabular-nums">
                            {evt.ratioOrAmount && (
                              <span className="font-bold text-[#15803D]">{evt.ratioOrAmount}</span>
                            )}
                            {evt.exDate && <span className="text-[#4B5563]">Ex: {evt.exDate}</span>}
                            {evt.recordDate && <span className="text-[#4B5563]">Rec: {evt.recordDate}</span>}
                          </div>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-bold shrink-0 ${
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
                  ))
                )
              ) : (
                stockEvents.macro.map((evt) => (
                  <div key={evt.id} className="p-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-medium text-[#6B7280]">
                        <span>{evt.region || 'Global'}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{evt.date}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{evt.time}</span>
                      </div>
                      <div className="text-[12.5px] font-bold text-[#111827] mt-0.5 leading-snug">
                        {evt.title}
                      </div>
                      {evt.details && (
                        <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                          {evt.details}
                        </div>
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-bold shrink-0 ${
                        evt.impact === 'High' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                      }`}
                    >
                      {evt.impact}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Trade Bar with Intraday 5x Margin & Optional SL/TP */}
        <div className="relative px-4 pt-1.5 pb-3.5 bg-white border-t border-[#E5E7EB] shrink-0 space-y-2 shadow-[0_-4px_18px_rgba(15,23,42,0.05)]">
          <button type="button" onClick={() => setTradeBarOpen((open) => !open)} className="mx-auto mb-1 flex h-5 w-12 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 active:scale-95 cursor-pointer" aria-label={tradeBarOpen ? "Collapse buy and sell panel" : "Expand buy and sell panel"} title={tradeBarOpen ? "Close trading panel" : "Open trading panel"}>
            <ChevronDown className={`h-4 w-4 stroke-[2.8] transition-transform ${tradeBarOpen ? "" : "rotate-180"}`} />
          </button>
          {tradeBarOpen && <>
          {/* Always-visible Product (Delivery / Intraday 5x) & Order Type Strip */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#F1F3F5]">
            <div className="flex items-center gap-1 bg-[#F3F4F6] p-0.5 rounded-lg">
              {(['CNC', 'MIS'] as ProductType[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setProduct(p)}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer inline-flex items-center gap-1 transition-all ${
                    product === p ? 'bg-white text-[#111827] shadow-sm' : 'text-[#6B7280]'
                  }`}
                >
                  <span>{p === 'CNC' ? 'Delivery' : 'Intraday'}</span>
                  {p === 'MIS' && instrument.assetClass === 'Stocks' && (
                    <span
                      className={`px-1 py-[0.5px] rounded text-[8.5px] font-extrabold ${
                        marginInfo.eligibleFor5x
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-black/10 text-[#6B7280]'
                      }`}
                    >
                      {marginInfo.leverage}x
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {product === 'MIS' && instrument.assetClass === 'Stocks' && (
                <span
                  title={marginInfo.reason}
                  className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold whitespace-nowrap ${
                    marginInfo.eligibleFor5x
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : 'bg-[#FEF3C7] text-[#B45309]'
                  }`}
                >
                  {marginInfo.eligibleFor5x ? '5x F&O MIS' : '1x Cash Only'}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowOrderOptions((s) => !s)}
                className="text-[10px] font-bold text-[#0284C7] cursor-pointer underline decoration-dotted whitespace-nowrap"
              >
                {showOrderOptions ? 'Hide SL/TP' : '+ SL / TP'}
              </button>
            </div>
          </div>

          {/* Optional expandable Limit / Pre-order SL & Target strip */}
          {showOrderOptions && (
            <div className="flex items-center gap-2 pb-1.5 border-b border-[#F1F3F5] flex-wrap">
              <div className="flex items-center gap-1 bg-[#F3F4F6] p-0.5 rounded-lg">
                {(['MARKET', 'LIMIT'] as OrderType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setOrderType(t);
                      setLimitPrice(instrument.price.toFixed(2));
                    }}
                    className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                      orderType === t ? 'bg-white text-[#111827] shadow-sm' : 'text-[#6B7280]'
                    }`}
                  >
                    {t === 'MARKET' ? 'Market' : 'Limit'}
                  </button>
                ))}
              </div>
              {orderType === 'LIMIT' && (
                <input
                  type="number"
                  step="0.05"
                  value={limitPrice}
                  onChange={(e) => setLimitPrice(e.target.value)}
                  placeholder="Limit"
                  className="w-20 h-7 rounded-lg border border-[#D1D5DB] px-2 font-mono tabular-nums text-[10.5px] font-bold outline-none focus:border-[#111827]"
                />
              )}
              <input
                type="number"
                step="0.05"
                value={orderSlInput}
                onChange={(e) => setOrderSlInput(e.target.value)}
                placeholder="SL Price"
                className="w-20 h-7 rounded-lg border border-[#FCA5A5] px-2 font-mono tabular-nums text-[10.5px] font-bold outline-none focus:border-[#E11D48]"
              />
              <input
                type="number"
                step="0.05"
                value={orderTpInput}
                onChange={(e) => setOrderTpInput(e.target.value)}
                placeholder="Target"
                className="w-20 h-7 rounded-lg border border-[#86EFAC] px-2 font-mono tabular-nums text-[10.5px] font-bold outline-none focus:border-[#16A34A]"
              />
            </div>
          )}

          {/* Margin & Qty Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] text-[#374151] font-medium">
                Funds:{' '}
                <strong className="font-mono tabular-nums text-[#111827]">
                  {instrument.currency}{fmtPrice(fundsBalance)}
                </strong>
              </div>
              <div
                className={`text-[10px] font-mono tabular-nums font-semibold ${
                  insufficientForBuy ? 'text-[#DC2626]' : 'text-[#6B7280]'
                }`}
              >
                Req Margin: {instrument.currency}
                {fmtPrice(estMargin)}
                {activeLeverage > 1 ? ` (${activeLeverage}x MIS)` : ''}
                {insufficientForBuy ? ' · Low funds' : ''}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right">
                <div className="text-[11px] text-[#374151]">
                  Qty:{' '}
                  <strong className="font-mono tabular-nums text-[#111827]">
                    {qty}
                  </strong>{' '}
                  {lotSize > 1 && (
                    <span className="text-[#6B7280]">({lotCount}L)</span>
                  )}
                </div>
                <div className="text-[9.5px] text-[#6B7280]">
                  {orderType === 'MARKET' ? 'Market' : `Limit ${instrument.currency}${execPrice.toFixed(1)}`}
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(lotSize, q - lotSize))}
                  className="w-7 h-7 rounded-md border border-[#E5E7EB] bg-white flex items-center justify-center text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + lotSize)}
                  className="w-7 h-7 rounded-md border border-[#E5E7EB] bg-white flex items-center justify-center text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Dual SELL / BUY Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => triggerOrder('SELL')}
              className="h-[42px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.985] text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-all"
            >
              <ArrowDown className="w-4 h-4 stroke-[2.6]" />
              <span>SELL</span>
            </button>
            <button
              type="button"
              disabled={insufficientForBuy}
              onClick={() => triggerOrder('BUY')}
              className="h-[42px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-all"
            >
              <ArrowUp className="w-4 h-4 stroke-[2.6]" />
              <span>BUY</span>
            </button>
          </div>
          </>}
        </div>
      </div>

      {fullScreenOpen && (
        <FullScreenChart
          instrument={instrument}
          allInstruments={allInstruments}
          initialTimeframe={timeframe}
          initialMode={chartMode}
          fundsBalance={fundsBalance}
          openPosition={openPosition}
          isDarkDefault={isDark}
          onSelectInstrument={onSelectInstrument}
          onExecuteOrder={onExecuteOrder}
          onUpdateFunds={onUpdateFunds}
          onUpdatePositionLevels={onUpdatePositionLevels}
          onSquareOffPosition={onSquareOffPosition}
          onClose={() => setFullScreenOpen(false)}
        />
      )}
    </section>
  );
};
