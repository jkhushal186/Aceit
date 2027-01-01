import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AreaSeries,
  BarSeries,
  BaselineSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  Activity,
  AreaChart,
  ArrowLeft,
  BarChart2,
  BarChart3,
  Camera,
  CandlestickChart,
  Check,
  ChevronDown,
  GitCompare,
  Layers,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import type {
  CandlePoint,
  Instrument,
  OrderSide,
  OrderType,
  Position,
  ProductType,
} from '../types/trading';
import { fetchLiveChart, getYahooSymbol } from '../lib/liveMarket';
import { getIntradayMarginInfo } from '../lib/margin';
import {
  computeBollinger,
  computeEMA,
  computeHeikinAshi,
  computeMACD,
  computeRSI,
  computeSMA,
  computeVWAP,
} from '../lib/indicators';
import { StockCircleBadge } from './StockBadge';

type ChartStyle =
  | 'candles'
  | 'hollow'
  | 'heikin'
  | 'bars'
  | 'line'
  | 'area'
  | 'baseline';

type IndicatorId =
  | 'volume'
  | 'sma20'
  | 'sma50'
  | 'sma200'
  | 'ema9'
  | 'ema21'
  | 'bb'
  | 'vwap'
  | 'rsi'
  | 'macd';

interface FullScreenChartProps {
  chartOrders?: import('../types/trading').TradeOrder[];
  cancelChartOrder?: (id:string)=>void;

  instrument: Instrument;
  allInstruments: Instrument[];
  initialTimeframe: string;
  initialMode: 'line' | 'candle';
  fundsBalance: number;
  openPosition?: Position | null;
  isDarkDefault?: boolean;
  onSelectInstrument?: (instrument: Instrument) => void;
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
  onUpdatePositionLevels?: (
    positionId: string,
    levels: { stopLoss?: number; target?: number },
  ) => void;
  onSquareOffPosition?: (positionId: string) => void;
  onClose: () => void;
}

const TV_TIMEFRAMES = ['1m', '5m', '15m', '30m', '1H', '4H', '1D', '1W', '1M', 'All'] as const;

const CHART_STYLE_OPTIONS: {
  id: ChartStyle;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'candles', label: 'Candles', Icon: CandlestickChart },
  { id: 'hollow', label: 'Hollow', Icon: CandlestickChart },
  { id: 'heikin', label: 'Heikin Ashi', Icon: CandlestickChart },
  { id: 'bars', label: 'Bars (OHLC)', Icon: BarChart3 },
  { id: 'line', label: 'Line', Icon: Activity },
  { id: 'area', label: 'Area', Icon: AreaChart },
  { id: 'baseline', label: 'Baseline', Icon: BarChart2 },
];

const INDICATOR_CATALOG: {
  id: IndicatorId;
  label: string;
  shortLabel: string;
  group: 'Overlays' | 'Oscillators';
  color: string;
  desc: string;
}[] = [
  { id: 'volume', label: 'Volume', shortLabel: 'Vol', group: 'Overlays', color: '#26A69A', desc: 'Bull/bear bar volume histogram' },
  { id: 'sma20', label: 'SMA 20', shortLabel: 'SMA 20', group: 'Overlays', color: '#F59E0B', desc: '20-period Simple Moving Average' },
  { id: 'sma50', label: 'SMA 50', shortLabel: 'SMA 50', group: 'Overlays', color: '#38BDF8', desc: '50-period Simple Moving Average' },
  { id: 'sma200', label: 'SMA 200', shortLabel: 'SMA 200', group: 'Overlays', color: '#A855F7', desc: '200-period Simple Moving Average' },
  { id: 'ema9', label: 'EMA 9', shortLabel: 'EMA 9', group: 'Overlays', color: '#22D3EE', desc: 'Fast 9-period Exponential MA' },
  { id: 'ema21', label: 'EMA 21', shortLabel: 'EMA 21', group: 'Overlays', color: '#FB7185', desc: 'Slow 21-period Exponential MA' },
  { id: 'bb', label: 'Bollinger Bands', shortLabel: 'BB', group: 'Overlays', color: '#818CF8', desc: '20-period SMA ± 2σ volatility bands' },
  { id: 'vwap', label: 'VWAP', shortLabel: 'VWAP', group: 'Overlays', color: '#FACC15', desc: 'Volume-weighted average price' },
  { id: 'rsi', label: 'RSI (14)', shortLabel: 'RSI', group: 'Oscillators', color: '#C084FC', desc: 'Relative Strength Index momentum pane' },
  { id: 'macd', label: 'MACD (12,26,9)', shortLabel: 'MACD', group: 'Oscillators', color: '#38BDF8', desc: 'Trend & signal histogram pane' },
];

function buildAscendingTimestamps(candles: CandlePoint[]): UTCTimestamp[] {
  const base = Math.floor(Date.now() / 1000) - candles.length * 300;
  let last = 0;
  return candles.map((c, idx) => {
    let ts: number | null = null;
    if (c.time) {
      const parsed = Date.parse(c.time);
      if (Number.isFinite(parsed)) {
        ts = Math.floor(parsed / 1000);
      } else {
        const hhmm = c.time.match(/^(\d{1,2}):(\d{2})$/);
        if (hhmm) {
          const d = new Date();
          d.setHours(Number(hhmm[1]), Number(hhmm[2]), 0, 0);
          ts = Math.floor(d.getTime() / 1000);
        }
      }
    }
    const candidate = ts !== null ? ts : base + idx * 300;
    const safe = candidate <= last ? last + 60 : candidate;
    last = safe;
    return safe as UTCTimestamp;
  });
}

function getPriceFormat(price: number) {
  if (price > 0 && price < 0.01) {
    return { type: 'price' as const, precision: 6, minMove: 0.000001 };
  }
  if (price > 0 && price < 10) {
    return { type: 'price' as const, precision: 4, minMove: 0.0001 };
  }
  return { type: 'price' as const, precision: 2, minMove: 0.01 };
}

function fmtPrice(v: number): string {
  if (v > 0 && v < 0.01) return v.toFixed(6);
  if (v > 0 && v < 10) return v.toFixed(4);
  return v.toLocaleString('en-IN', {
    minimumFractionDigits: v >= 1000 ? 1 : 2,
    maximumFractionDigits: v >= 1000 ? 1 : 2,
  });
}

function makeFallbackSeries(base: number, count = 120): CandlePoint[] {
  const arr: CandlePoint[] = [];
  let p = base * 0.97;
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.23) * 0.004 + Math.cos(i * 0.11) * 0.003;
    const drift = ((i % 7) - 3) * 0.0012;
    const open = p;
    const close = Math.max(base * 0.5, open * (1 + wave + drift));
    const spread = Math.max(Math.abs(close - open) * 0.85, base * 0.0022);
    const high = Math.max(open, close) + spread * 0.6;
    const low = Math.min(open, close) - spread * 0.6;
    const d = new Date(now - (count - i) * 5 * 60 * 1000);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    arr.push({
      time: `${hh}:${mm}`,
      open: Number(open.toFixed(4)),
      high: Number(high.toFixed(4)),
      low: Number(low.toFixed(4)),
      close: Number(close.toFixed(4)),
      volume: Math.round(50000 + Math.abs(Math.sin(i * 0.7)) * 180000),
    });
    p = close;
  }
  return arr;
}

/**
 * TradingView-grade Full-Screen Chart built on official `lightweight-charts` v5
 * HTML5 Canvas rendering: 60fps kinetic pan, pinch-zoom, draggable right price/points axis,
 * 7 chart styles, technical overlays, synced RSI & MACD sub-panes, compare mode,
 * PNG snapshot, symbol switcher, live Entry/SL/TP price lines, and live order execution
 * with inline Add Funds support.
 */
export const FullScreenChart: React.FC<FullScreenChartProps> = ({
  instrument,
  allInstruments,
  initialTimeframe,
  initialMode,
  fundsBalance,
  openPosition,
  isDarkDefault = true,
  onSelectInstrument,
  chartOrders=[],cancelChartOrder,
  onExecuteOrder,
  onUpdateFunds,
  onUpdatePositionLevels,
  onSquareOffPosition,
  onClose,
}) => {
  const [showBook,setShowBook]=useState(false);
  const pending=chartOrders.filter(o=>o.status==='OPEN');
  const [dark, setDark] = useState(isDarkDefault);
  const [timeframe, setTimeframe] = useState(initialTimeframe || '5m');
  const [chartStyle, setChartStyle] = useState<ChartStyle>(
    initialMode === 'line' ? 'area' : 'candles',
  );
  const [activeIndicators, setActiveIndicators] = useState<IndicatorId[]>(['volume']);
  const [logScale, setLogScale] = useState(false);
  const [autoScale, setAutoScale] = useState(true);
  const [scaleTopPad, setScaleTopPad] = useState(0.12);
  const [scaleBottomPad, setScaleBottomPad] = useState(0.2);

  // Panels / modals
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [showIndicators, setShowIndicators] = useState(false);
  const [showSymbolModal, setShowSymbolModal] = useState(false);
  const [symbolQuery, setSymbolQuery] = useState('');
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareInstrument, setCompareInstrument] = useState<Instrument | null>(null);
  const [compareCandles, setCompareCandles] = useState<CandlePoint[] | null>(null);
  const [showOrderTicket, setShowOrderTicket] = useState(false);

  // Live order ticket state
  const lotSize = instrument.lotSize || 1;
  const [orderSide, setOrderSide] = useState<OrderSide>('BUY');
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [product, setProduct] = useState<ProductType>('MIS');
  const [qty, setQty] = useState<number>(lotSize);
  const [limitPriceInput, setLimitPriceInput] = useState<string>('');
  const [slInput, setSlInput] = useState<string>('');
  const [tpInput, setTpInput] = useState<string>('');
  const [quickAddAmount, setQuickAddAmount] = useState<string>('50000');
  const [showAddFunds, setShowAddFunds] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Candle state
  const [rawCandles, setRawCandles] = useState<CandlePoint[]>(() =>
    instrument.history && instrument.history.length >= 15
      ? instrument.history
      : makeFallbackSeries(instrument.price || 100),
  );
  const [loadingChart, setLoadingChart] = useState(false);
  const [hoveredCandle, setHoveredCandle] = useState<CandlePoint | null>(null);

  // Refs for charts & series
  const mainContainerRef = useRef<HTMLDivElement | null>(null);
  const rsiContainerRef = useRef<HTMLDivElement | null>(null);
  const macdContainerRef = useRef<HTMLDivElement | null>(null);
  const mainChartRef = useRef<IChartApi | null>(null);
  const rsiChartRef = useRef<IChartApi | null>(null);
  const macdChartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<
    'Candlestick' | 'Bar' | 'Line' | 'Area' | 'Baseline'
  > | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const timeToCandleRef = useRef<Map<number, CandlePoint>>(new Map());
  const lastBarMetaRef = useRef<{ time: UTCTimestamp; open: number; high: number; low: number } | null>(null);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 2400);
  }, []);

  // Reset qty when instrument changes
  useEffect(() => {
    setQty(instrument.lotSize || 1);
    setLimitPriceInput('');
    setSlInput('');
    setTpInput('');
  }, [instrument.id, instrument.lotSize]);

  // Keyboard Escape closes menus first, then exits full-screen chart
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSymbolModal) setShowSymbolModal(false);
        else if (showCompareModal) setShowCompareModal(false);
        else if (showIndicators) setShowIndicators(false);
        else if (showStyleMenu) setShowStyleMenu(false);
        else if (showOrderTicket) setShowOrderTicket(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showSymbolModal,
    showCompareModal,
    showIndicators,
    showStyleMenu,
    showOrderTicket,
    onClose,
  ]);

  // Fetch live candles for symbol + timeframe
  useEffect(() => {
    const fallback =
      instrument.history && instrument.history.length >= 15
        ? instrument.history
        : makeFallbackSeries(instrument.price || 100);
    setRawCandles(fallback);

    const yahooSym = getYahooSymbol(instrument);
    if (!yahooSym) return;

    const controller = new AbortController();
    setLoadingChart(true);
    fetchLiveChart(yahooSym, timeframe, controller.signal)
      .then((fetched) => {
        if (!controller.signal.aborted && fetched && fetched.length >= 10) {
          setRawCandles(fetched);
        }
      })
      .catch(() => {
        // retain fallback candles cleanly
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingChart(false);
      });
    return () => controller.abort();
  }, [instrument.id, timeframe]);

  // Fetch comparison symbol candles when enabled
  useEffect(() => {
    if (!compareInstrument) {
      setCompareCandles(null);
      return;
    }
    const fallback =
      compareInstrument.history && compareInstrument.history.length >= 10
        ? compareInstrument.history
        : makeFallbackSeries(compareInstrument.price || 100, rawCandles.length);
    setCompareCandles(fallback);
    const yahooSym = getYahooSymbol(compareInstrument);
    if (!yahooSym) return;
    const controller = new AbortController();
    fetchLiveChart(yahooSym, timeframe, controller.signal)
      .then((fetched) => {
        if (!controller.signal.aborted && fetched && fetched.length >= 10) {
          setCompareCandles(fetched);
        }
      })
      .catch(() => {
        // ignore
      });
    return () => controller.abort();
  }, [compareInstrument?.id, timeframe]);

  // Base plotted candles (does NOT depend on live tick price so panning/zooming never resets!)
  const plottedCandles = useMemo(() => {
    if (chartStyle === 'heikin') return computeHeikinAshi(rawCandles);
    return rawCandles;
  }, [rawCandles, chartStyle]);

  // Live latest candle snapshot for header OHLC display
  const liveCandles = useMemo(() => {
    if (rawCandles.length === 0) return [];
    const copy = rawCandles.slice();
    const last = copy[copy.length - 1];
    const live = instrument.price || last.close;
    copy[copy.length - 1] = {
      ...last,
      close: live,
      high: Math.max(last.high, live),
      low: Math.min(last.low, live),
    };
    return copy;
  }, [rawCandles, instrument.price]);

  const showRsi = activeIndicators.includes('rsi');
  const showMacd = activeIndicators.includes('macd');

  // Theme colors
  const theme = useMemo(
    () =>
      dark
        ? {
            bg: '#0B0F19',
            headerBg: '#0F1624',
            surface: '#151D2E',
            border: 'rgba(148,163,184,0.16)',
            text: '#F1F5F9',
            muted: '#94A3B8',
            grid: 'rgba(148,163,184,0.08)',
            up: '#22C55E',
            dn: '#F43F5E',
          }
        : {
            bg: '#FFFFFF',
            headerBg: '#F8FAFC',
            surface: '#F1F5F9',
            border: 'rgba(15,23,42,0.10)',
            text: '#0F172A',
            muted: '#64748B',
            grid: 'rgba(15,23,42,0.06)',
            up: '#16A34A',
            dn: '#DC2626',
          },
    [dark],
  );

  // Build & sync Main lightweight-charts instance
  useEffect(() => {
    const mainEl = mainContainerRef.current;
    if (!mainEl) return;

    const hasCompare = Boolean(compareInstrument && compareCandles && compareCandles.length > 0);
    const chart = createChart(mainEl, {
      width: mainEl.clientWidth || 360,
      height: mainEl.clientHeight || 420,
      layout: {
        background: { type: ColorType.Solid, color: theme.bg },
        textColor: theme.muted,
        fontSize: 11,
        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: theme.grid, style: LineStyle.SparseDotted },
        horzLines: { color: theme.grid, style: LineStyle.SparseDotted },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: dark ? 'rgba(226,232,240,0.4)' : 'rgba(15,23,42,0.32)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: dark ? '#1E293B' : '#0F172A',
        },
        horzLine: {
          color: dark ? 'rgba(226,232,240,0.4)' : 'rgba(15,23,42,0.32)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: dark ? '#1E293B' : '#0F172A',
        },
      },
      rightPriceScale: {
        borderColor: theme.border,
        minimumWidth: 58,
        entireTextOnly: true,
        mode: hasCompare
          ? PriceScaleMode.Percentage
          : logScale
          ? PriceScaleMode.Logarithmic
          : PriceScaleMode.Normal,
        autoScale,
        scaleMargins: {
          top: scaleTopPad,
          bottom: activeIndicators.includes('volume') ? Math.max(scaleBottomPad, 0.22) : scaleBottomPad,
        },
      },
      timeScale: {
        borderColor: theme.border,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });

    const samplePrice = plottedCandles[plottedCandles.length - 1]?.close ?? 100;
    const priceFormat = getPriceFormat(samplePrice);
    const times = buildAscendingTimestamps(plottedCandles);
    const lookup = new Map<number, CandlePoint>();
    plottedCandles.forEach((c, i) => lookup.set(times[i], c));
    timeToCandleRef.current = lookup;
    if (plottedCandles.length > 0) {
      const last = plottedCandles[plottedCandles.length - 1];
      lastBarMetaRef.current = {
        time: times[times.length - 1],
        open: last.open,
        high: last.high,
        low: last.low,
      };
    } else {
      lastBarMetaRef.current = null;
    }

    // 1. Primary series based on selected chartStyle
    let primary: ISeriesApi<'Candlestick' | 'Bar' | 'Line' | 'Area' | 'Baseline'>;
    if (chartStyle === 'candles' || chartStyle === 'heikin') {
      primary = chart.addSeries(CandlestickSeries, {
        upColor: theme.up,
        downColor: theme.dn,
        borderUpColor: theme.up,
        borderDownColor: theme.dn,
        wickUpColor: theme.up,
        wickDownColor: theme.dn,
        priceFormat,
      });
      primary.setData(
        plottedCandles.map((c, i) => ({
          time: times[i],
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        })),
      );
    } else if (chartStyle === 'hollow') {
      primary = chart.addSeries(CandlestickSeries, {
        upColor: 'rgba(0,0,0,0)',
        downColor: theme.dn,
        borderUpColor: theme.up,
        borderDownColor: theme.dn,
        wickUpColor: theme.up,
        wickDownColor: theme.dn,
        priceFormat,
      });
      primary.setData(
        plottedCandles.map((c, i) => ({
          time: times[i],
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        })),
      );
    } else if (chartStyle === 'bars') {
      primary = chart.addSeries(BarSeries, {
        upColor: theme.up,
        downColor: theme.dn,
        priceFormat,
      });
      primary.setData(
        plottedCandles.map((c, i) => ({
          time: times[i],
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        })),
      );
    } else if (chartStyle === 'line') {
      primary = chart.addSeries(LineSeries, {
        color: theme.up,
        lineWidth: 2,
        priceFormat,
      });
      primary.setData(plottedCandles.map((c, i) => ({ time: times[i], value: c.close })));
    } else if (chartStyle === 'baseline') {
      const baseValue = plottedCandles[0]?.close ?? samplePrice;
      primary = chart.addSeries(BaselineSeries, {
        baseValue: { type: 'price', price: baseValue },
        topLineColor: theme.up,
        topFillColor1: 'rgba(34,197,94,0.28)',
        topFillColor2: 'rgba(34,197,94,0.02)',
        bottomLineColor: theme.dn,
        bottomFillColor1: 'rgba(244,63,94,0.02)',
        bottomFillColor2: 'rgba(244,63,94,0.28)',
        priceFormat,
      });
      primary.setData(plottedCandles.map((c, i) => ({ time: times[i], value: c.close })));
    } else {
      primary = chart.addSeries(AreaSeries, {
        lineColor: '#38BDF8',
        lineWidth: 2,
        topColor: dark ? 'rgba(56,189,248,0.34)' : 'rgba(56,189,248,0.22)',
        bottomColor: 'rgba(56,189,248,0)',
        priceFormat,
      });
      primary.setData(plottedCandles.map((c, i) => ({ time: times[i], value: c.close })));
    }

    mainSeriesRef.current = primary;
    mainChartRef.current = chart;
    priceLinesRef.current = [];

    // 2. Volume Histogram
    if (activeIndicators.includes('volume')) {
      const vol = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: '',
      });
      vol.priceScale().applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      vol.setData(
        plottedCandles.map((c, i) => ({
          time: times[i],
          value: c.volume,
          color:
            c.close >= c.open
              ? dark
                ? 'rgba(34,197,94,0.35)'
                : 'rgba(22,163,74,0.28)'
              : dark
              ? 'rgba(244,63,94,0.35)'
              : 'rgba(220,38,38,0.28)',
        })),
      );
    }

    const closes = plottedCandles.map((c) => c.close);

    // 3. Technical Indicator Overlays
    const addLineOverlay = (
      values: (number | null)[],
      color: string,
      width: 1 | 2 = 1,
      style = LineStyle.Solid,
    ) => {
      const s = chart.addSeries(LineSeries, {
        color,
        lineWidth: width,
        lineStyle: style,
        crosshairMarkerVisible: false,
        lastValueVisible: false,
        priceLineVisible: false,
      });
      const pts: { time: UTCTimestamp; value: number }[] = [];
      values.forEach((v, i) => {
        if (v !== null && Number.isFinite(v)) {
          pts.push({ time: times[i], value: v });
        }
      });
      if (pts.length > 0) s.setData(pts);
    };

    if (activeIndicators.includes('sma20')) addLineOverlay(computeSMA(closes, 20), '#F59E0B', 2);
    if (activeIndicators.includes('sma50')) addLineOverlay(computeSMA(closes, 50), '#38BDF8', 2);
    if (activeIndicators.includes('sma200')) addLineOverlay(computeSMA(closes, 200), '#A855F7', 2);
    if (activeIndicators.includes('ema9')) addLineOverlay(computeEMA(closes, 9), '#22D3EE', 1);
    if (activeIndicators.includes('ema21')) addLineOverlay(computeEMA(closes, 21), '#FB7185', 1);
    if (activeIndicators.includes('vwap')) addLineOverlay(computeVWAP(plottedCandles), '#FACC15', 2, LineStyle.Dashed);
    if (activeIndicators.includes('bb')) {
      const bb = computeBollinger(closes, 20, 2);
      addLineOverlay(bb.upper, 'rgba(129,140,248,0.85)', 1);
      addLineOverlay(bb.basis, 'rgba(129,140,248,0.5)', 1, LineStyle.Dashed);
      addLineOverlay(bb.lower, 'rgba(129,140,248,0.85)', 1);
    }

    // 4. Compare Symbol Overlay (normalized percentage)
    if (hasCompare && compareCandles) {
      const cSeries = chart.addSeries(LineSeries, {
        color: '#F59E0B',
        lineWidth: 2,
        title: compareInstrument?.symbol || 'Compare',
      });
      const alignedLen = Math.min(times.length, compareCandles.length);
      const offset = compareCandles.length - alignedLen;
      const tOffset = times.length - alignedLen;
      const pts: { time: UTCTimestamp; value: number }[] = [];
      for (let i = 0; i < alignedLen; i++) {
        pts.push({
          time: times[tOffset + i],
          value: compareCandles[offset + i].close,
        });
      }
      if (pts.length > 0) cSeries.setData(pts);
    }

    // 5. Crosshair OHLC Legend update
    chart.subscribeCrosshairMove((param) => {
      if (!param.time || typeof param.time !== 'number') {
        setHoveredCandle(null);
        return;
      }
      setHoveredCandle(timeToCandleRef.current.get(param.time) ?? null);
    });

    // 6. Optional RSI & MACD sub-panes synced to logical range
    let rsiChart: IChartApi | null = null;
    let macdChart: IChartApi | null = null;

    if (showRsi && rsiContainerRef.current) {
      const el = rsiContainerRef.current;
      rsiChart = createChart(el, {
        width: el.clientWidth || 360,
        height: el.clientHeight || 72,
        layout: {
          background: { type: ColorType.Solid, color: theme.bg },
          textColor: theme.muted,
          fontSize: 9.5,
          fontFamily: 'JetBrains Mono, ui-monospace, monospace',
          attributionLogo: false,
        },
        grid: {
          vertLines: { color: theme.grid },
          horzLines: { color: theme.grid },
        },
        rightPriceScale: { borderColor: theme.border },
        timeScale: { visible: false },
      });
      const rsiSeries = rsiChart.addSeries(LineSeries, {
        color: '#C084FC',
        lineWidth: 2,
        title: 'RSI(14)',
      });
      const rsiValues = computeRSI(closes, 14);
      const rsiPts: { time: UTCTimestamp; value: number }[] = [];
      rsiValues.forEach((v, i) => {
        if (v !== null && Number.isFinite(v)) rsiPts.push({ time: times[i], value: v });
      });
      if (rsiPts.length > 0) rsiSeries.setData(rsiPts);
      rsiSeries.createPriceLine({ price: 70, color: '#F43F5E', lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false });
      rsiSeries.createPriceLine({ price: 30, color: '#22C55E', lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false });
      rsiChartRef.current = rsiChart;
    }

    if (showMacd && macdContainerRef.current) {
      const el = macdContainerRef.current;
      macdChart = createChart(el, {
        width: el.clientWidth || 360,
        height: el.clientHeight || 76,
        layout: {
          background: { type: ColorType.Solid, color: theme.bg },
          textColor: theme.muted,
          fontSize: 9.5,
          fontFamily: 'JetBrains Mono, ui-monospace, monospace',
          attributionLogo: false,
        },
        grid: {
          vertLines: { color: theme.grid },
          horzLines: { color: theme.grid },
        },
        rightPriceScale: { borderColor: theme.border },
        timeScale: { visible: false },
      });
      const macdData = computeMACD(closes);
      const hist = macdChart.addSeries(HistogramSeries, { priceScaleId: 'right' });
      const macdLine = macdChart.addSeries(LineSeries, { color: '#38BDF8', lineWidth: 1, title: 'MACD' });
      const sigLine = macdChart.addSeries(LineSeries, { color: '#F59E0B', lineWidth: 1, title: 'Sig' });

      const histPts: { time: UTCTimestamp; value: number; color: string }[] = [];
      const macdPts: { time: UTCTimestamp; value: number }[] = [];
      const sigPts: { time: UTCTimestamp; value: number }[] = [];
      macdData.hist.forEach((v, i) => {
        if (v !== null && Number.isFinite(v)) {
          histPts.push({ time: times[i], value: v, color: v >= 0 ? 'rgba(34,197,94,0.65)' : 'rgba(244,63,94,0.65)' });
        }
      });
      macdData.macd.forEach((v, i) => {
        if (v !== null && Number.isFinite(v)) macdPts.push({ time: times[i], value: v });
      });
      macdData.signal.forEach((v, i) => {
        if (v !== null && Number.isFinite(v)) sigPts.push({ time: times[i], value: v });
      });
      if (histPts.length > 0) hist.setData(histPts);
      if (macdPts.length > 0) macdLine.setData(macdPts);
      if (sigPts.length > 0) sigLine.setData(sigPts);
      macdChartRef.current = macdChart;
    }

    // Sync time scales across main -> RSI / MACD
    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (!range) return;
      if (rsiChart) rsiChart.timeScale().setVisibleLogicalRange(range);
      if (macdChart) macdChart.timeScale().setVisibleLogicalRange(range);
    });

    chart.timeScale().fitContent();

    const ro = new ResizeObserver((entries) => {
      entries.forEach((entry) => {
        const target = entry.target as HTMLElement;
        const w = Math.floor(entry.contentRect.width);
        const h = Math.floor(entry.contentRect.height);
        if (w <= 0 || h <= 0) return;
        if (target === mainEl) chart.applyOptions({ width: w, height: h });
        if (target === rsiContainerRef.current && rsiChart) rsiChart.applyOptions({ width: w, height: h });
        if (target === macdContainerRef.current && macdChart) macdChart.applyOptions({ width: w, height: h });
      });
    });
    ro.observe(mainEl);
    if (rsiContainerRef.current) ro.observe(rsiContainerRef.current);
    if (macdContainerRef.current) ro.observe(macdContainerRef.current);

    return () => {
      ro.disconnect();
      priceLinesRef.current = [];
      chart.remove();
      mainChartRef.current = null;
      mainSeriesRef.current = null;
      if (rsiChart) {
        rsiChart.remove();
        rsiChartRef.current = null;
      }
      if (macdChart) {
        macdChart.remove();
        macdChartRef.current = null;
      }
    };
  }, [
    plottedCandles,
    chartStyle,
    activeIndicators,
    dark,
    logScale,
    autoScale,
    scaleTopPad,
    scaleBottomPad,
    compareInstrument,
    compareCandles,
    showRsi,
    showMacd,
    theme,
  ]);

  // Stream live price tick smoothly in-place without rebuilding chart
  useEffect(() => {
    const main = mainSeriesRef.current;
    const meta = lastBarMetaRef.current;
    if (!main || !meta || !instrument.price) return;
    const nextHigh = Math.max(meta.high, instrument.price);
    const nextLow = Math.min(meta.low, instrument.price);
    meta.high = nextHigh;
    meta.low = nextLow;
    try {
      if (chartStyle === 'line' || chartStyle === 'area' || chartStyle === 'baseline') {
        main.update({ time: meta.time, value: instrument.price });
      } else {
        main.update({
          time: meta.time,
          open: meta.open,
          high: nextHigh,
          low: nextLow,
          close: instrument.price,
        });
      }
    } catch {
      // ignore if series switched
    }
  }, [instrument.price, chartStyle]);

  // Keep live Entry / SL / TP price lines updated without rebuilding chart
  useEffect(() => {
    const main = mainSeriesRef.current;
    if (!main) return;
    priceLinesRef.current.forEach((pl) => {
      try {
        main.removePriceLine(pl);
      } catch {
        // ignore
      }
    });
    priceLinesRef.current = [];

    for(const o of pending)priceLinesRef.current.push(main.createPriceLine({price:o.price,color:'#d97706',lineWidth:1,lineStyle:LineStyle.Dashed,axisLabelVisible:true,title:o.side+' '+o.qty+' LIMIT'}));
    if (!openPosition) return;
    const livePnl = (instrument.price - openPosition.avgPrice) * openPosition.qty;
    priceLinesRef.current.push(
      main.createPriceLine({
        price: openPosition.avgPrice,
        color: '#0EA5E9',
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `${openPosition.qty > 0 ? 'BUY' : 'SELL'} ${Math.abs(openPosition.qty)} (${livePnl >= 0 ? '+' : ''}${instrument.currency}${livePnl.toFixed(0)})`,
      }),
    );
    if (openPosition.stopLoss !== undefined) {
      priceLinesRef.current.push(
        main.createPriceLine({
          price: openPosition.stopLoss,
          color: '#F43F5E',
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: 'SL',
        }),
      );
    }
    if (openPosition.target !== undefined) {
      priceLinesRef.current.push(
        main.createPriceLine({
          price: openPosition.target,
          color: '#10B981',
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: 'TP',
        }),
      );
    }
  }, [openPosition, instrument.price, instrument.currency, plottedCandles, chartStyle, dark, chartOrders,activeIndicators,logScale,autoScale,scaleTopPad,scaleBottomPad,compareCandles,compareInstrument]);

  const toggleIndicator = (id: IndicatorId) => {
    setActiveIndicators((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleResetView = () => {
    setAutoScale(true);
    setScaleTopPad(0.12);
    setScaleBottomPad(0.2);
    mainChartRef.current?.priceScale('right').applyOptions({ autoScale: true });
    mainChartRef.current?.timeScale().fitContent();
    flashNotice('View auto-fitted');
  };

  const handleExpandVertical = (delta: number) => {
    setAutoScale(true);
    setScaleTopPad((p) => Math.max(0.02, Math.min(0.4, Number((p + delta).toFixed(2)))));
    setScaleBottomPad((p) => Math.max(0.08, Math.min(0.42, Number((p + delta).toFixed(2)))));
  };

  const handleScreenshot = () => {
    const chart = mainChartRef.current;
    if (!chart) return;
    try {
      const canvas = chart.takeScreenshot();
      const link = document.createElement('a');
      link.download = `${instrument.symbol.replace(/[^a-zA-Z0-9_-]/g, '_')}_${timeframe}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      flashNotice('Chart snapshot saved');
    } catch {
      flashNotice('Snapshot unavailable');
    }
  };

  // Margin & Order math
  const marginInfo = getIntradayMarginInfo(instrument);
  const effectiveLeverage = product === 'MIS' ? marginInfo.leverage : 1;
  const execPrice =
    orderType === 'LIMIT' && Number(limitPriceInput) > 0
      ? Number(limitPriceInput)
      : instrument.price;
  const estOrderValue = execPrice * qty;
  const estMargin = estOrderValue / effectiveLeverage;
  const insufficientForBuy = orderSide === 'BUY' && estMargin > fundsBalance;

  const handleSubmitOrder = () => {
    if (orderSide === 'BUY' && insufficientForBuy) {
      setShowAddFunds(true);
      flashNotice('Add funds to execute Buy order');
      return;
    }
    if(!Number.isFinite(qty)||qty<=0||!Number.isFinite(execPrice)||execPrice<=0||(orderType==='LIMIT'&&!(Number(limitPriceInput)>0))){window.alert('Enter a valid quantity and price.');return}
    const parsedSl = Number(slInput);
    const parsedTp = Number(tpInput);
    if((slInput&&(!(parsedSl>0)||(orderSide==='BUY'?parsedSl>=execPrice:parsedSl<=execPrice)))||(tpInput&&(!(parsedTp>0)||(orderSide==='BUY'?parsedTp<=execPrice:parsedTp>=execPrice)))){window.alert('Check stop and target prices for this side.');return}
    onExecuteOrder({
      instrument,
      side: orderSide,
      type: orderType,
      product,
      qty,
      limitPrice: orderType === 'LIMIT' && Number(limitPriceInput) > 0 ? Number(limitPriceInput) : undefined,
      stopLoss: parsedSl > 0 ? parsedSl : undefined,
      target: parsedTp > 0 ? parsedTp : undefined,
      keepSheetOpen: true,
    });
    setShowOrderTicket(false);
    setShowBook(orderType==="LIMIT");
    flashNotice(`${orderSide} ${qty} ${instrument.symbol} placed`);
  };

  const handleQuickDeposit = () => {
    const amt = Number(quickAddAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    onUpdateFunds?.(amt);
    setShowAddFunds(false);
    flashNotice(`Added ${instrument.currency}${amt.toLocaleString('en-IN')}`);
  };

  const nudgeSl = (dir: -1 | 1) => {
    if (!openPosition || !onUpdatePositionLevels) return;
    const step = Math.max(instrument.price * 0.0025, instrument.price < 10 ? 0.01 : 0.5);
    const base = openPosition.stopLoss ?? instrument.price;
    const next = Number((base + dir * step).toFixed(instrument.price < 10 ? 4 : 2));
    onUpdatePositionLevels(openPosition.id, { stopLoss: next, target: openPosition.target });
  };

  const nudgeTp = (dir: -1 | 1) => {
    if (!openPosition || !onUpdatePositionLevels) return;
    const step = Math.max(instrument.price * 0.0025, instrument.price < 10 ? 0.01 : 0.5);
    const base = openPosition.target ?? instrument.price;
    const next = Number((base + dir * step).toFixed(instrument.price < 10 ? 4 : 2));
    onUpdatePositionLevels(openPosition.id, { stopLoss: openPosition.stopLoss, target: next });
  };

  const addDefaultSlTp = (kind: 'sl' | 'tp') => {
    if (!openPosition || !onUpdatePositionLevels) return;
    const isLong = openPosition.qty > 0;
    const decimals = instrument.price < 10 ? 4 : 2;
    if (kind === 'sl') {
      const sl = Number((openPosition.avgPrice * (isLong ? 0.99 : 1.01)).toFixed(decimals));
      onUpdatePositionLevels(openPosition.id, { stopLoss: sl, target: openPosition.target });
    } else {
      const tp = Number((openPosition.avgPrice * (isLong ? 1.02 : 0.98)).toFixed(decimals));
      onUpdatePositionLevels(openPosition.id, { stopLoss: openPosition.stopLoss, target: tp });
    }
  };

  const activeCandle = hoveredCandle ?? liveCandles[liveCandles.length - 1];
  const isUp = instrument.change >= 0;

  const filteredSymbols = useMemo(() => {
    const q = symbolQuery.trim().toLowerCase();
    const list = q
      ? allInstruments.filter(
          (i) =>
            i.symbol.toLowerCase().includes(q) ||
            i.name.toLowerCase().includes(q) ||
            (i.sector ?? '').toLowerCase().includes(q),
        )
      : allInstruments;
    return list.slice(0, 60);
  }, [allInstruments, symbolQuery]);

  const livePnl = openPosition
    ? (instrument.price - openPosition.avgPrice) * openPosition.qty
    : 0;

  return (
    <div
      className="fixed inset-0 z-[80] flex flex-col overflow-hidden"
      style={{ backgroundColor: theme.bg, color: theme.text }}
    >
      {/* Top Bar — Always-visible pinned Back button */}
      <header
        className="shrink-0 flex items-center gap-2 px-2.5 sm:px-3 pt-[max(env(safe-area-inset-top,8px),8px)] pb-2 border-b"
        style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
      >
        <button
          type="button"
          onClick={onClose}
          className="h-9 px-2.5 rounded-lg inline-flex items-center gap-1 text-[12.5px] font-bold shrink-0 cursor-pointer transition-colors"
          style={{
            backgroundColor: theme.surface,
            color: theme.text,
            border: `1px solid ${theme.border}`,
          }}
          aria-label="Back"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden xs:inline">Back</span>
        </button>

        {/* Scrollable toolbar center */}
        <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
          {/* Symbol Switcher */}
          <button
            type="button"
            onClick={() => setShowSymbolModal(true)}
            className="h-9 px-2.5 rounded-lg inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
          >
            <StockCircleBadge badgeKey={instrument.badgeKey} symbol={instrument.symbol} size="sm" isPositive={isUp} />
            <span className="text-[12.5px] font-extrabold tracking-tight">{instrument.symbol}</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-60" />
          </button>

          {/* Chart Style Picker */}
          <button
            type="button"
            onClick={() => setShowStyleMenu((v) => !v)}
            className="h-9 px-2.5 rounded-lg inline-flex items-center gap-1 text-[11.5px] font-semibold shrink-0 cursor-pointer"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            title="Chart style"
          >
            <CandlestickChart className="w-3.5 h-3.5" />
            <span className="capitalize hidden sm:inline">{chartStyle}</span>
          </button>

          <button type="button" onClick={()=>setShowBook(x=>!x)} className="shrink-0 rounded-lg px-2 py-2 text-xs font-semibold border">Orders {pending.length}</button>
          {/* Indicators */}
          <button
            type="button"
            onClick={() => setShowIndicators(true)}
            className="h-9 px-2.5 rounded-lg inline-flex items-center gap-1 text-[11.5px] font-semibold shrink-0 cursor-pointer"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Fx</span>
            {activeIndicators.length > 0 && (
              <span className="text-[10px] font-mono opacity-75">({activeIndicators.length})</span>
            )}
          </button>

          {/* Compare Symbol */}
          <button
            type="button"
            onClick={() => setShowCompareModal(true)}
            className="h-9 px-2.5 rounded-lg inline-flex items-center gap-1 text-[11.5px] font-semibold shrink-0 cursor-pointer"
            style={{
              backgroundColor: compareInstrument ? 'rgba(245,158,11,0.18)' : theme.surface,
              border: `1px solid ${compareInstrument ? '#F59E0B' : theme.border}`,
              color: compareInstrument ? '#F59E0B' : theme.text,
            }}
            title="Compare symbol"
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{compareInstrument ? compareInstrument.symbol : 'Compare'}</span>
          </button>

          {/* Scale toggle */}
          <button
            type="button"
            onClick={() => setLogScale((v) => !v)}
            className="h-9 px-2 rounded-lg text-[10.5px] font-bold shrink-0 cursor-pointer"
            style={{
              backgroundColor: logScale ? 'rgba(56,189,248,0.18)' : theme.surface,
              border: `1px solid ${logScale ? '#38BDF8' : theme.border}`,
              color: logScale ? '#38BDF8' : theme.muted,
            }}
          >
            LOG
          </button>

          {/* Vertical Scale Expand / Compress & Auto */}
          <button
            type="button"
            onClick={() => handleExpandVertical(-0.05)}
            className="h-9 px-2 rounded-lg text-[10.5px] font-bold shrink-0 cursor-pointer"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            title="Expand price/points axis"
          >
            ↕+
          </button>
          <button
            type="button"
            onClick={() => handleExpandVertical(0.05)}
            className="h-9 px-2 rounded-lg text-[10.5px] font-bold shrink-0 cursor-pointer"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            title="Compress price/points axis"
          >
            ↕−
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="h-9 px-2 rounded-lg inline-flex items-center gap-1 text-[10.5px] font-bold shrink-0 cursor-pointer"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            title="Auto-fit chart"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Snapshot */}
          <button
            type="button"
            onClick={handleScreenshot}
            className="h-9 px-2 rounded-lg shrink-0 cursor-pointer flex items-center justify-center"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            title="Save PNG snapshot"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            className="h-9 px-2 rounded-lg shrink-0 cursor-pointer flex items-center justify-center"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            title="Toggle chart theme"
          >
            {dark ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Timeframes & Live OHLC Legend Strip */}
      <div
        className="shrink-0 px-3 py-1.5 flex items-center justify-between gap-2 border-b overflow-x-auto no-scrollbar"
        style={{ backgroundColor: theme.bg, borderColor: theme.border }}
      >
        <div className="flex items-center gap-1 shrink-0">
          {TV_TIMEFRAMES.map((tf) => {
            const active = timeframe === tf;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className="h-7 px-2 rounded-md text-[11px] font-bold cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? '#2563EB' : 'transparent',
                  color: active ? '#FFFFFF' : theme.muted,
                }}
              >
                {tf}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums shrink-0">
          <span className="font-extrabold text-[12.5px]">
            {instrument.currency}
            {fmtPrice(instrument.price)}
          </span>
          <span style={{ color: isUp ? theme.up : theme.dn }} className="font-bold">
            {isUp ? '+' : ''}
            {instrument.changePercent.toFixed(2)}%
          </span>
          {activeCandle && (
            <span className="hidden md:inline opacity-75">
              O {fmtPrice(activeCandle.open)} · H {fmtPrice(activeCandle.high)} · L{' '}
              {fmtPrice(activeCandle.low)} · C {fmtPrice(activeCandle.close)}
            </span>
          )}
          {loadingChart && <span className="text-[10px] opacity-60 font-sans">Syncing…</span>}
        </div>
      </div>

      {/* Style Dropdown */}
      {showStyleMenu && (
        <div
          className="fixed left-16 top-[56px] z-[95] rounded-xl shadow-2xl p-1.5 min-w-[160px] border"
          style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
        >
          {CHART_STYLE_OPTIONS.map(({ id, label, Icon }) => {
            const active = chartStyle === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setChartStyle(id);
                  setShowStyleMenu(false);
                }}
                className="w-full px-2.5 py-2 rounded-lg text-[12px] font-semibold flex items-center justify-between gap-2 cursor-pointer"
                style={{
                  backgroundColor: active ? 'rgba(37,99,235,0.18)' : 'transparent',
                  color: active ? '#60A5FA' : theme.text,
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </span>
                {active && <Check className="w-3.5 h-3.5" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Chart Canvas Stack */}
      <div className="relative flex-1 flex flex-col min-h-0">
        {notice && (
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-2.5 z-30 px-3 py-1 rounded-full bg-slate-900/95 text-white text-[11px] font-semibold shadow-lg">
            {notice}
          </div>
        )}

        {/* Primary Hardware-Accelerated Canvas Chart */}
        <div className="relative flex-1 w-full min-w-0 min-h-0 overflow-hidden">
          <div ref={mainContainerRef} className="absolute inset-0"/>
          <ChartStudio key={instrument.id+':'+timeframe} storageKey={'ace:draw:v1:'+instrument.id+':'+timeframe} chartRef={mainChartRef} seriesRef={mainSeriesRef} position={openPosition} update={onUpdatePositionLevels} dark={dark} notice={flashNotice} indicators={()=>setShowIndicators(true)} rsi={()=>toggleIndicator('rsi')} macd={()=>toggleIndicator('macd')} active={activeIndicators}/>
        </div>

        {/* Optional RSI(14) Sub-Pane */}
        {showRsi && (
          <div
            className="shrink-0 h-[clamp(64px,12svh,92px)] border-t relative"
            style={{ borderColor: theme.border }}
          >
            <div className="pointer-events-none absolute left-2 top-1 z-10 text-[9.5px] font-mono font-bold text-purple-400">
              RSI (14)
            </div>
            <div ref={rsiContainerRef} className="w-full min-w-0 h-full overflow-hidden" />
          </div>
        )}

        {/* Optional MACD Sub-Pane */}
        {showMacd && (
          <div
            className="shrink-0 h-[clamp(66px,12.5svh,96px)] border-t relative"
            style={{ borderColor: theme.border }}
          >
            <div className="pointer-events-none absolute left-2 top-1 z-10 text-[9.5px] font-mono font-bold text-sky-400">
              MACD (12, 26, 9)
            </div>
            <div ref={macdContainerRef} className="w-full min-w-0 h-full overflow-hidden" />
          </div>
        )}
      </div>

      {/* Live Position Strip (directly adjust SL/TP or exit) */}
      {openPosition && (
        <div
          className="shrink-0 px-3 py-2 border-t flex items-center justify-between gap-2 overflow-x-auto no-scrollbar"
          style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="px-2 py-0.5 rounded-md text-[10.5px] font-mono font-extrabold tabular-nums"
              style={{
                backgroundColor: livePnl >= 0 ? 'rgba(34,197,94,0.16)' : 'rgba(244,63,94,0.16)',
                color: livePnl >= 0 ? theme.up : theme.dn,
              }}
            >
              {openPosition.qty > 0 ? 'LONG' : 'SHORT'} {Math.abs(openPosition.qty)} ·{' '}
              {livePnl >= 0 ? '+' : ''}
              {instrument.currency}
              {livePnl.toFixed(2)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {openPosition.stopLoss === undefined ? (
              <button
                type="button"
                onClick={() => addDefaultSlTp('sl')}
                className="h-7 px-2 rounded-md bg-rose-500/15 text-rose-400 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <ShieldAlert className="w-3 h-3" />
                +SL
              </button>
            ) : (
              <div className="inline-flex items-center gap-0.5 rounded-md bg-rose-500/15 px-1 h-7 text-[10px] font-mono font-bold text-rose-400">
                <button type="button" onClick={() => nudgeSl(-1)} className="px-1 cursor-pointer">−</button>
                <span>SL {fmtPrice(openPosition.stopLoss)}</span>
                <button type="button" onClick={() => nudgeSl(1)} className="px-1 cursor-pointer">+</button>
              </div>
            )}

            {openPosition.target === undefined ? (
              <button
                type="button"
                onClick={() => addDefaultSlTp('tp')}
                className="h-7 px-2 rounded-md bg-emerald-500/15 text-emerald-400 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Target className="w-3 h-3" />
                +TP
              </button>
            ) : (
              <div className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/15 px-1 h-7 text-[10px] font-mono font-bold text-emerald-400">
                <button type="button" onClick={() => nudgeTp(-1)} className="px-1 cursor-pointer">−</button>
                <span>TP {fmtPrice(openPosition.target)}</span>
                <button type="button" onClick={() => nudgeTp(1)} className="px-1 cursor-pointer">+</button>
              </div>
            )}

            {onSquareOffPosition && (
              <button
                type="button"
                onClick={() => {
                  onSquareOffPosition(openPosition.id);
                  flashNotice(`Closed ${openPosition.symbol}`);
                }}
                className="h-7 px-2.5 rounded-md bg-rose-600 text-white text-[10.5px] font-bold cursor-pointer"
              >
                Exit
              </button>
            )}
          </div>
        </div>
      )}

      {showBook&&<section aria-label="Paper orders" className="shrink-0 max-h-[25svh] overflow-y-auto px-3 py-2 text-xs border-t" style={{borderColor:theme.border,background:theme.headerBg}}>
      <div className="flex justify-between items-center mb-1"><b>{instrument.symbol} · Paper orders</b><button type="button" onClick={()=>setShowBook(false)}>Close</button></div>
      {chartOrders.length===0&&<p>No orders for this instrument</p>}
      {chartOrders.map(o=><div key={o.id} className="flex items-center justify-between gap-2 py-2"><span style={{color:o.side==='BUY'?theme.up:theme.dn}}>{o.side} {o.qty} · {o.type} @ {fmtPrice(o.price)}</span><span>{o.status}</span>{o.status==='OPEN'&&<button type="button" className="rounded-lg px-3 py-2 bg-rose-600 text-white" onClick={()=>cancelChartOrder?.(o.id)}>Cancel</button>}</div>)}
      </section>}
      {/* Bottom Live Trade Bar */}
      <footer
        className="shrink-0 px-3 py-2 border-t pb-[max(env(safe-area-inset-bottom,10px),10px)] flex items-center justify-between gap-2.5"
        style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
      >
        <div className="min-w-0">
          <div className="text-[10px] font-medium" style={{ color: theme.muted }}>
            <button type="button" aria-expanded={showBook} onClick={()=>setShowBook(v=>!v)} className="underline font-bold">Paper orders ({pending.length})</button>
          </div>
          <button
            type="button"
            onClick={() => setShowAddFunds((v) => !v)}
            className="text-[13px] font-extrabold font-mono tabular-nums inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
          >
            <Wallet className="w-3.5 h-3.5 text-sky-400" />
            <span>
              {instrument.currency}
              {fundsBalance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </span>
            <span className="text-[10px] font-sans font-semibold text-sky-400">+Add</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setOrderSide('SELL');
              setShowOrderTicket(true);
            }}
            className="h-10 px-3 sm:px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] active:scale-95 text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <TrendingDown className="w-4 h-4" />
            <span>SELL</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOrderSide('BUY');
              setShowOrderTicket(true);
            }}
            className="h-10 px-3 sm:px-5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] active:scale-95 text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <TrendingUp className="w-4 h-4" />
            <span>BUY</span>
          </button>
        </div>
      </footer>

      {/* Quick Inline Add Funds Sheet */}
      {showAddFunds && (
        <div className="fixed inset-0 z-[96] flex items-end sm:items-center justify-center bg-black/50 p-3">
          <div
            className="w-full max-w-[380px] rounded-2xl p-4 border shadow-2xl space-y-3"
            style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold">Quick Add Funds</h3>
              <button type="button" onClick={() => setShowAddFunds(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {['10000', '50000', '200000'].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setQuickAddAmount(amt)}
                  className="h-9 rounded-lg text-[12px] font-mono font-bold border cursor-pointer"
                  style={{
                    backgroundColor: quickAddAmount === amt ? 'rgba(56,189,248,0.18)' : theme.surface,
                    borderColor: quickAddAmount === amt ? '#38BDF8' : theme.border,
                  }}
                >
                  +{instrument.currency}
                  {Number(amt).toLocaleString('en-IN')}
                </button>
              ))}
            </div>
            <input
              type="number"
              value={quickAddAmount}
              onChange={(e) => setQuickAddAmount(e.target.value)}
              className="w-full h-10 px-3 rounded-xl font-mono text-[13.5px] border focus:outline-none"
              style={{ backgroundColor: theme.bg, borderColor: theme.border, color: theme.text }}
              placeholder="Amount"
            />
            <button
              type="button"
              onClick={handleQuickDeposit}
              className="w-full h-10 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-[13px] cursor-pointer"
            >
              Deposit to Wallet
            </button>
          </div>
        </div>
      )}

      {/* Live Order Ticket Modal */}
      {showOrderTicket && (
        <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div
            className="w-full max-w-[440px] max-h-[94svh] overflow-y-auto rounded-t-[24px] sm:rounded-[22px] p-4 border shadow-2xl space-y-3 pb-[max(env(safe-area-inset-bottom,16px),16px)]"
            style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[15px] font-extrabold">
                  Paper · {orderSide} {instrument.symbol}
                </div>
                <div className="text-[11px]" style={{ color: theme.muted }}>
                  LTP {instrument.currency}
                  {fmtPrice(instrument.price)} · {effectiveLeverage > 1 ? `${effectiveLeverage}x MIS Margin` : '1x Cash'}
                </div>
              </div>
              <button type="button" onClick={() => setShowOrderTicket(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Buy / Sell & Product Toggles */}
            <div className="grid grid-cols-2 gap-2">
              <div className="grid grid-cols-2 rounded-lg p-0.5" style={{ backgroundColor: theme.surface }}>
                {(['BUY', 'SELL'] as OrderSide[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setOrderSide(s)}
                    className={`h-8 rounded-md text-[12px] font-bold cursor-pointer ${
                      orderSide === s
                        ? s === 'BUY'
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-[#DC2626] text-white'
                        : 'opacity-70'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 rounded-lg p-0.5" style={{ backgroundColor: theme.surface }}>
                {(['MIS', 'CNC'] as ProductType[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setProduct(p)}
                    className="h-8 rounded-md text-[11.5px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: product === p ? theme.bg : 'transparent',
                      color: product === p ? theme.text : theme.muted,
                    }}
                  >
                    {p === 'MIS' ? 'Intraday' : 'Delivery'}
                  </button>
                ))}
              </div>
            </div>

            {/* Order Type + Qty */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10.5px] font-semibold opacity-70">Order Type</label>
                <div className="grid grid-cols-2 rounded-lg p-0.5 mt-1" style={{ backgroundColor: theme.surface }}>
                  {(['MARKET', 'LIMIT'] as OrderType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setOrderType(t)}
                      className="h-8 rounded-md text-[11px] font-bold cursor-pointer"
                      style={{
                        backgroundColor: orderType === t ? theme.bg : 'transparent',
                        color: orderType === t ? theme.text : theme.muted,
                      }}
                    >
                      {t === 'MARKET' ? 'Market' : 'Limit'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-[10.5px] font-semibold opacity-70">Quantity</label>
                <div className="flex items-center gap-1 mt-1">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(lotSize, q - lotSize))}
                    className="w-9 h-8 rounded-lg flex items-center justify-center border cursor-pointer"
                    style={{ backgroundColor: theme.surface, borderColor: theme.border }}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div
                    className="flex-1 h-8 rounded-lg border flex items-center justify-center font-mono font-bold text-[12.5px]"
                    style={{ backgroundColor: theme.bg, borderColor: theme.border }}
                  >
                    {qty}
                  </div>
                  <button
                    type="button"
                    onClick={() => setQty((q) => q + lotSize)}
                    className="w-9 h-8 rounded-lg flex items-center justify-center border cursor-pointer"
                    style={{ backgroundColor: theme.surface, borderColor: theme.border }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {orderType === 'LIMIT' && (
              <div>
                <label className="text-[10.5px] font-semibold opacity-70">Limit Price</label>
                <input
                  type="number"
                  value={limitPriceInput}
                  onChange={(e) => setLimitPriceInput(e.target.value)}
                  placeholder={fmtPrice(instrument.price)}
                  className="w-full h-9 mt-1 px-3 rounded-lg border font-mono text-[13px] focus:outline-none"
                  style={{ backgroundColor: theme.bg, borderColor: theme.border, color: theme.text }}
                />
              </div>
            )}

            {/* SL / TP */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10.5px] font-semibold text-rose-400">Stop Loss (opt)</label>
                <input
                  type="number"
                  value={slInput}
                  onChange={(e) => setSlInput(e.target.value)}
                  placeholder="SL price"
                  className="w-full h-9 mt-1 px-3 rounded-lg border font-mono text-[12.5px] focus:outline-none"
                  style={{ backgroundColor: theme.bg, borderColor: theme.border, color: theme.text }}
                />
              </div>
              <div>
                <label className="text-[10.5px] font-semibold text-emerald-400">Target (opt)</label>
                <input
                  type="number"
                  value={tpInput}
                  onChange={(e) => setTpInput(e.target.value)}
                  placeholder="TP price"
                  className="w-full h-9 mt-1 px-3 rounded-lg border font-mono text-[12.5px] focus:outline-none"
                  style={{ backgroundColor: theme.bg, borderColor: theme.border, color: theme.text }}
                />
              </div>
            </div>

            {/* Required Margin Summary */}
            <div className="flex items-center justify-between text-[12px] pt-1">
              <span style={{ color: theme.muted }}>Required Margin</span>
              <span className="font-mono font-bold tabular-nums">
                {instrument.currency}
                {fmtPrice(estMargin)}
              </span>
            </div>

            {insufficientForBuy && (
              <div className="rounded-xl p-2.5 bg-rose-500/12 border border-rose-500/25 flex items-center justify-between gap-2 text-[11.5px] text-rose-400">
                <span>Insufficient funds ({instrument.currency}{fundsBalance.toFixed(0)} avail)</span>
                <button
                  type="button"
                  onClick={() => setShowAddFunds(true)}
                  className="px-2.5 py-1 rounded-lg bg-sky-500 text-white font-bold text-[11px] cursor-pointer"
                >
                  Add Funds
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleSubmitOrder}
              className={`w-full h-11 rounded-xl text-white font-bold text-[14px] cursor-pointer ${
                orderSide === 'BUY'
                  ? 'bg-[#16A34A] hover:bg-[#15803D]'
                  : 'bg-[#DC2626] hover:bg-[#B91C1C]'
              }`}
            >
              {insufficientForBuy
                ? 'Add Funds to Buy'
                : `Confirm ${orderSide} ${qty} ${instrument.symbol}`}
            </button>
          </div>
        </div>
      )}

      {/* Indicators Modal */}
      {showIndicators && (
        <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div
            className="w-full max-w-[440px] max-h-[80dvh] rounded-t-[24px] sm:rounded-[22px] border shadow-2xl flex flex-col overflow-hidden"
            style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
          >
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
              <h3 className="text-[15px] font-bold">Indicators &amp; Overlays</h3>
              <button type="button" onClick={() => setShowIndicators(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {INDICATOR_CATALOG.map((ind) => {
                const enabled = activeIndicators.includes(ind.id);
                return (
                  <button
                    key={ind.id}
                    type="button"
                    onClick={() => toggleIndicator(ind.id)}
                    className="w-full px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer"
                    style={{
                      backgroundColor: enabled ? 'rgba(37,99,235,0.14)' : theme.surface,
                      borderColor: enabled ? '#3B82F6' : theme.border,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[13px] font-bold">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: ind.color }} />
                        <span>{ind.label}</span>
                        <span className="text-[10px] opacity-60 font-medium">{ind.group}</span>
                      </div>
                      <div className="text-[11px] opacity-65 truncate mt-0.5">{ind.desc}</div>
                    </div>
                    {enabled && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Symbol Switcher & Compare Modal */}
      {(showSymbolModal || showCompareModal) && (
        <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div
            className="w-full max-w-[440px] max-h-[82dvh] rounded-t-[24px] sm:rounded-[22px] border shadow-2xl flex flex-col overflow-hidden"
            style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
          >
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
              <h3 className="text-[15px] font-bold">
                {showCompareModal ? 'Compare Symbol (%)' : 'Switch Symbol'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowSymbolModal(false);
                  setShowCompareModal(false);
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b" style={{ borderColor: theme.border }}>
              <div className="relative">
                <Search className="w-4 h-4 opacity-50 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={symbolQuery}
                  onChange={(e) => setSymbolQuery(e.target.value)}
                  placeholder="Search symbol, name, or sector..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border text-[13px] focus:outline-none"
                  style={{ backgroundColor: theme.bg, borderColor: theme.border, color: theme.text }}
                />
              </div>
              {showCompareModal && compareInstrument && (
                <button
                  type="button"
                  onClick={() => {
                    setCompareInstrument(null);
                    setShowCompareModal(false);
                  }}
                  className="mt-2 text-[11.5px] font-bold text-rose-400 cursor-pointer"
                >
                  Clear comparison ({compareInstrument.symbol})
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredSymbols.map((item) => {
                const up = item.changePercent >= 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (showCompareModal) {
                        setCompareInstrument(item.id === instrument.id ? null : item);
                        setShowCompareModal(false);
                      } else {
                        onSelectInstrument?.(item);
                        setShowSymbolModal(false);
                      }
                      setSymbolQuery('');
                    }}
                    className="w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 hover:bg-white/5 cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StockCircleBadge badgeKey={item.badgeKey} symbol={item.symbol} size="sm" isPositive={up} />
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold truncate">{item.symbol}</div>
                        <div className="text-[10.5px] opacity-60 truncate">
                          {item.name} {item.sector ? `· ${item.sector}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-[12.5px] font-bold">
                        {item.currency}
                        {fmtPrice(item.price)}
                      </div>
                      <div className="text-[10.5px]" style={{ color: up ? theme.up : theme.dn }}>
                        {up ? '+' : ''}
                        {item.changePercent.toFixed(2)}%
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

type MarkPoint = {time:number;price:number};
type ChartMark = {tool:string;points:MarkPoint[];color:string;note?:string};
const drawTools = [['Pan','✥'],['Trend line','╱'],['Horizontal','━'],['Vertical','┃'],['Ray','↗'],['Rectangle','▭'],['Fibonacci','≡'],['Measure','↔'],['Brush','✎'],['Text','T'],['Erase','⌫']];
function ChartStudio({chartRef,seriesRef,storageKey,position,update,dark,notice,indicators,rsi,macd,active}:{
 chartRef:React.RefObject<IChartApi|null>;seriesRef:React.RefObject<any>;storageKey:string;position?:Position|null;
 update:FullScreenChartProps['onUpdatePositionLevels']; dark:boolean;notice:(s:string)=>void; indicators:()=>void;rsi:()=>void;macd:()=>void;active:string[]
}){
 const [tool,setTool]=useState('Pan'),[color,setColor]=useState('#2688ed');
 const [marks,setMarks]=useState<ChartMark[]>(()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'[]')}catch{return []}});
 const [redo,setRedo]=useState<ChartMark[]>([]),[hidden,hide]=useState(false);
 const canvas=useRef<HTMLCanvasElement>(null),draft=useRef<ChartMark|null>(null);
 const handles=useRef<Record<string,HTMLButtonElement|null>>({});
 const drag=useRef<{key:'stopLoss'|'target';price:number}|null>(null);
 const [collapsed,fold]=useState(false);
 useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify(marks))}catch{notice('Drawing storage full')}},[marks,storageKey]);
 function coords(pt:MarkPoint){
   const scale=chartRef.current?.timeScale(),series=seriesRef.current;
   if(!scale||!series)return null;
   const x=scale.timeToCoordinate(pt.time as UTCTimestamp),y=series.priceToCoordinate(pt.price);
   return x==null||y==null?null:{x:Number(x),y:Number(y)};
 }
 function point(e:React.PointerEvent){
   const el=canvas.current,chart=chartRef.current,series=seriesRef.current;
   if(!el||!chart||!series)return null;
   const rect=el.getBoundingClientRect(),scale=chart.timeScale();
   const raw=scale.coordinateToLogical(Math.max(0,Math.min(scale.width()-1,e.clientX-rect.left)));
   const price=series.coordinateToPrice(e.clientY-rect.top);
   if(raw==null||price==null)return null;
   const item=series.dataByIndex(Math.round(raw),raw<0?1:-1);
   if(!item)return null;
   return {time:Number(item.time),price:Number(price)};
 }
 useEffect(()=>{
  let id=0,last='';
  function render(){
   id=requestAnimationFrame(render);
   const el=canvas.current,series=seriesRef.current,chart=chartRef.current;
   if(!el||!chart||!series)return;
   const scale=chart.timeScale(),w=scale.width(),h=el.clientHeight-chart.timeScale().height();
   if(w<1||h<1)return;
   const key=[w,h,scale.getVisibleLogicalRange()?.from,scale.getVisibleLogicalRange()?.to,series.coordinateToPrice(0),series.coordinateToPrice(h),draft.current?.points.length,draft.current?.points.at(-1)?.price,draft.current?.points.at(-1)?.time,drag.current?.price].join(':');
   if(last===key)return;last=key;
   const ratio=window.devicePixelRatio||1;
   if(el.width!==Math.round(el.clientWidth*ratio)||el.height!==Math.round(el.clientHeight*ratio)){el.width=Math.round(el.clientWidth*ratio);el.height=Math.round(el.clientHeight*ratio)}
   const c=el.getContext('2d');if(!c)return;c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,el.clientWidth,el.clientHeight);
   c.save();c.beginPath();c.rect(0,0,w,h);c.clip();c.font='600 11px system-ui';c.lineWidth=1.7;
   const line=(a:number,b:number,x:number,y:number)=>{c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke()};
   for(const m of [...(hidden?[]:marks),...(draft.current?[draft.current]:[])]){
    const points=m.points.map(coords).filter(Boolean) as {x:number;y:number}[];if(!points.length)continue;
    const a=points[0],b=points[points.length-1];c.strokeStyle=m.color;c.fillStyle=m.color;
    if(m.tool==='Horizontal')line(0,a.y,w,a.y);
    else if(m.tool==='Vertical')line(a.x,0,a.x,h);
    else if(m.tool==='Text')c.fillText(m.note||'T',a.x,a.y);
    else if(m.tool==='Brush'){c.beginPath();points.forEach(p=>c.lineTo(p.x,p.y));c.stroke()}
    else if(m.tool==='Fibonacci'){for(const r of [0,.236,.382,.5,.618,.786,1]){const y=a.y+r*(b.y-a.y);line(a.x,y,b.x,y);c.fillText(String(r),Math.min(a.x,b.x)+3,y-3)}}
    else if(m.tool==='Rectangle'||m.tool==='Measure'){c.globalAlpha=.12;c.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);c.globalAlpha=1;c.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);if(m.tool==='Measure'){const delta=m.points.at(-1)!.price-m.points[0].price;c.fillText(delta.toFixed(3)+'  '+(100*delta/m.points[0].price).toFixed(2)+'%',Math.max(2,Math.min(w-122,a.x,b.x)),Math.max(13,Math.min(a.y,b.y)-5))}}
    else if(m.tool==='Ray'&&a.x!==b.x){const end=b.x>a.x?w:0;line(a.x,a.y,end,a.y+(end-a.x)*(b.y-a.y)/(b.x-a.x))}
    else line(a.x,a.y,b.x,b.y);
    for(const p of [a,b]){c.beginPath();c.arc(p.x,p.y,3,0,Math.PI*2);c.fill()}
   }
   for(const k of ['stopLoss','target'] as const){
    const node=handles.current[k],value=drag.current?.key===k?drag.current.price:position?.[k];
    if(!node||value==null)continue;
    const y=series.priceToCoordinate(value);if(y==null)continue;
    node.style.top=Math.max(0,Math.min(h-26,y-13))+'px';
    node.textContent=(k==='stopLoss'?'SL ':'TP ')+Number(value.toPrecision(7))+(y<0?' ↑':y>h?' ↓':' ↕');
    if(drag.current?.key===k){c.strokeStyle=k==='stopLoss'?'#ef476f':'#00aa82';line(0,y,w,y)}
   }
   c.restore();
  }
  render();return()=>cancelAnimationFrame(id)
 },[marks,hidden,position,dark,tool,chartRef,seriesRef]);
 const undo=()=>{if(marks.length){setRedo([...redo,marks[marks.length-1]]);setMarks(marks.slice(0,-1))}};
 const rail=(name:string,icon:string,click:()=>void,pressed=false)=><button key={name} type="button" title={name} aria-label={name} aria-pressed={pressed} onClick={click} style={{height:33,width:34,flexShrink:0,borderRadius:7,fontSize:icon.length>1?10:17,fontWeight:600,background:pressed?'#2563eb':'transparent',color:pressed?'white':'inherit'}}>{icon}</button>;
 return <>
 <canvas ref={canvas} aria-label="Chart drawings" style={{position:'absolute',inset:0,width:'100%',height:'100%',zIndex:4,pointerEvents:tool==='Pan'?'none':'auto',touchAction:'none',cursor:'crosshair'}}
 onPointerDown={e=>{
  if(!e.isPrimary)return;const p=point(e);if(!p)return;e.currentTarget.setPointerCapture(e.pointerId);
  if(tool==='Erase'){const rect=e.currentTarget.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
   const idx=marks.map(m=>m.points.some(v=>{const a=coords(v);return a&&Math.hypot(a.x-x,a.y-y)<20})).lastIndexOf(true);
   if(idx>=0){setMarks(marks.filter((_,i)=>i!==idx));setRedo([])}else notice('Tap a drawing endpoint');return}
  draft.current={tool,color,points:[p]};
 }}
 onPointerMove={e=>{const m=draft.current;if(!m||!e.currentTarget.hasPointerCapture(e.pointerId))return;const p=point(e);if(!p)return;
 if(tool==='Brush'){if(m.points.length<1500)m.points.push(p)}else if(!['Text','Vertical','Horizontal'].includes(tool))m.points[1]=p}}
 onPointerCancel={()=>{draft.current=null}}
 onPointerUp={e=>{const m=draft.current;draft.current=null;if(!m)return;
 if(tool==='Text'){m.note=window.prompt('Chart label')?.trim().slice(0,80);if(!m.note)return}
 if(m.points.length<2&&!['Text','Vertical','Horizontal'].includes(tool)){notice('Drag across the chart');return}
 setMarks([...marks,m]);setRedo([]);setTool('Pan')}}/>
 <aside aria-label="Chart tools" style={{position:'absolute',left:3,top:3,maxHeight:'calc(100% - 6px)',overflowY:'auto',scrollbarWidth:'none',display:'flex',flexDirection:'column',padding:2,zIndex:8,background:dark?'#101b2df2':'#fffffff2',borderRadius:9,boxShadow:'0 1px 6px #0002'}}>
 {rail(collapsed?'Expand tools':'Collapse tools',collapsed?'›':'‹',()=>{fold(!collapsed);setTool('Pan')})}
 {!collapsed&&<>{drawTools.map(([name,icon])=>rail(name,icon,()=>{hide(false);setTool(name);notice(name==='Pan'?'Pan and zoom':name==='Erase'?'Tap an endpoint':name)},tool===name))}
 {rail('Undo','↶',undo)}{rail('Redo','↷',()=>{if(redo.length){setMarks([...marks,redo[redo.length-1]]);setRedo(redo.slice(0,-1))}})}
 {rail('Hide drawings','◉',()=>hide(!hidden),hidden)}
 <input aria-label="Drawing color" type="color" value={color} onChange={e=>setColor(e.target.value)} style={{width:30,minHeight:30,margin:2}}/>
 {rail('RSI','RSI',rsi,active.includes('rsi'))}{rail('MACD','MACD',macd,active.includes('macd'))}{rail('Indicators','ƒx',indicators)}
 {rail('Clear drawings','×',()=>{if(marks.length&&window.confirm('Clear drawings on this chart?')){setMarks([]);setRedo([])}})}</>}
 </aside>
 {position&&(['stopLoss','target'] as const).map(k=>position[k]==null?null:<button type="button" key={k} ref={node=>{handles.current[k]=node}} aria-label={k==='stopLoss'?'Drag stop loss':'Drag target'}
 style={{position:'absolute',left:k==='stopLoss'?45:'46%',top:0,zIndex:7,touchAction:'none',background:k==='stopLoss'?'#be123c':'#047857',color:'white',padding:'5px 7px',borderRadius:6,fontSize:10,cursor:'ns-resize'}}
 onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={key:k,price:position[k]!}}}
 onPointerMove={e=>{if(!drag.current||!canvas.current)return;const value=seriesRef.current?.coordinateToPrice(e.clientY-canvas.current.getBoundingClientRect().top);if(value>0)drag.current.price=+value.toPrecision(7)}}
 onPointerCancel={()=>{drag.current=null}}
 onPointerUp={()=>{const change=drag.current;drag.current=null;if(change)update?.(position.id,{stopLoss:position.stopLoss,target:position.target,[k]:change.price})}}/>)}
 </>
}
