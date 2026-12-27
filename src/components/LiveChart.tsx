import React, { useEffect, useRef } from 'react';
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { Maximize2 } from 'lucide-react';
import type { CandlePoint } from '../types/trading';

export interface ChartPositionOverlay {
  positionId: string;
  qty: number; // positive = long, negative = short
  entryPrice: number;
  stopLoss?: number;
  target?: number;
  livePrice: number;
}

interface LiveChartProps {
  candles: CandlePoint[];
  mode: 'line' | 'candle';
  isPositive: boolean;
  currency: '₹' | '$';
  sessionHigh?: number;
  sessionLow?: number;
  isDark?: boolean;
  onHoverCandle?: (candle: CandlePoint | null) => void;
  positionOverlay?: ChartPositionOverlay | null;
  onChangeStopLoss?: (price: number) => void;
  onChangeTarget?: (price: number) => void;
  onOpenFullScreen?: () => void;
  height?: number;
  compactPriceScale?: boolean;
  hideSessionHighLow?: boolean;
}

function toChartTimestamps(candles: CandlePoint[]): UTCTimestamp[] {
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

function getPriceFormat(samplePrice: number) {
  if (samplePrice > 0 && samplePrice < 0.01) {
    return { type: 'price' as const, precision: 6, minMove: 0.000001 };
  }
  if (samplePrice > 0 && samplePrice < 10) {
    return { type: 'price' as const, precision: 4, minMove: 0.0001 };
  }
  return { type: 'price' as const, precision: 2, minMove: 0.01 };
}

/**
 * Hardware-accelerated HTML5 Canvas chart powered by TradingView's lightweight-charts v5.
 * Provides silky 60fps pan, pinch-zoom, draggable right price axis, crisp HiDPI rendering,
 * live crosshair callbacks, and native Entry / Stop Loss / Target price lines.
 */
export const LiveChart: React.FC<LiveChartProps> = ({
  candles,
  mode,
  isPositive,
  currency,
  sessionHigh,
  sessionLow,
  isDark = false,
  onHoverCandle,
  positionOverlay,
  onOpenFullScreen,
  height = 260,
  compactPriceScale = false,
  hideSessionHighLow = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<'Candlestick' | 'Area'> | null>(null);
  const volSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const timeToCandleRef = useRef<Map<number, CandlePoint>>(new Map());
  const onHoverRef = useRef(onHoverCandle);
  const hasInitialFitRef = useRef(false);

  useEffect(() => {
    onHoverRef.current = onHoverCandle;
  }, [onHoverCandle]);

  // Create chart once per mode change
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const upColor = isDark ? '#22C55E' : '#16A34A';
    const dnColor = isDark ? '#F43F5E' : '#DC2626';
    const lineAccent = isPositive ? upColor : dnColor;

    const chart = createChart(el, {
      width: el.clientWidth || 320,
      height: el.clientHeight || height,
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#0B1220' : '#FFFFFF' },
        textColor: isDark ? '#94A3B8' : '#64748B',
        fontSize: compactPriceScale ? 7 : 8,
        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        attributionLogo: false,
      },
      localization: compactPriceScale ? {
        priceFormatter: (price: number) => Math.abs(price) >= 1000
          ? `${(price / 1000).toFixed(1).replace(/\\.0$/, '')}k`
          : price.toFixed(0),
      } : undefined,
      grid: {
        vertLines: {
          color: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)',
          style: LineStyle.SparseDotted,
        },
        horzLines: {
          color: isDark ? 'rgba(148,163,184,0.09)' : 'rgba(15,23,42,0.06)',
          style: LineStyle.SparseDotted,
        },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: isDark ? 'rgba(226,232,240,0.45)' : 'rgba(15,23,42,0.3)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: isDark ? '#1E293B' : '#0F172A',
        },
        horzLine: {
          color: isDark ? 'rgba(226,232,240,0.45)' : 'rgba(15,23,42,0.3)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: isDark ? '#1E293B' : '#0F172A',
        },
      },
      rightPriceScale: {
        borderVisible: false,
        minimumWidth: compactPriceScale ? 48 : 62,
        scaleMargins: { top: 0.12, bottom: 0.22 },
        entireTextOnly: true,
      },
      timeScale: {
        borderColor: isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 5,
        fixLeftEdge: false,
        fixRightEdge: false,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });

    const samplePrice = candles[candles.length - 1]?.close ?? 100;
    const priceFormat = getPriceFormat(samplePrice);

    const volSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.80, bottom: 0 },
    });

    const mainSeries =
      mode === 'candle'
        ? chart.addSeries(CandlestickSeries, {
            upColor,
            downColor: dnColor,
            borderUpColor: upColor,
            borderDownColor: dnColor,
            wickUpColor: upColor,
            wickDownColor: dnColor,
            priceFormat,
          })
        : chart.addSeries(AreaSeries, {
            lineColor: lineAccent,
            lineWidth: 2,
            topColor: isPositive
              ? isDark
                ? 'rgba(34,197,94,0.34)'
                : 'rgba(22,163,74,0.22)'
              : isDark
              ? 'rgba(244,63,94,0.34)'
              : 'rgba(220,38,38,0.20)',
            bottomColor: 'rgba(0,0,0,0)',
            priceFormat,
          });

    chartRef.current = chart;
    hasInitialFitRef.current = false;
    mainSeriesRef.current = mainSeries;
    volSeriesRef.current = volSeries;
    priceLinesRef.current = [];

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || typeof param.time !== 'number') {
        onHoverRef.current?.(null);
        return;
      }
      const match = timeToCandleRef.current.get(param.time) ?? null;
      onHoverRef.current?.(match);
    });

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      const width = Math.floor(rect?.width || 0);
      const nextHeight = Math.floor(rect?.height || 0);
      if (width > 0 && nextHeight > 0) chart.applyOptions({ width, height: nextHeight });
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      priceLinesRef.current = [];
      chart.remove();
      chartRef.current = null;
      hasInitialFitRef.current = false;
      mainSeriesRef.current = null;
      volSeriesRef.current = null;
    };
  }, [mode, isDark, isPositive]);

  // Populate / update data cleanly
  useEffect(() => {
    const main = mainSeriesRef.current;
    const vol = volSeriesRef.current;
    const chart = chartRef.current;
    if (!main || !vol || !chart || candles.length === 0) return;

    const times = toChartTimestamps(candles);
    const map = new Map<number, CandlePoint>();
    const samplePrice = candles[candles.length - 1]?.close ?? 100;
    main.applyOptions({ priceFormat: getPriceFormat(samplePrice) });

    if (mode === 'candle') {
      main.setData(
        candles.map((c, i) => {
          map.set(times[i], c);
          return {
            time: times[i],
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
          };
        }),
      );
    } else {
      main.setData(
        candles.map((c, i) => {
          map.set(times[i], c);
          return {
            time: times[i],
            value: c.close,
          };
        }),
      );
    }

    vol.setData(
      candles.map((c, i) => ({
        time: times[i],
        value: c.volume,
        color:
          c.close >= c.open
            ? isDark
              ? 'rgba(34,197,94,0.34)'
              : 'rgba(22,163,74,0.28)'
            : isDark
            ? 'rgba(244,63,94,0.34)'
            : 'rgba(220,38,38,0.28)',
      })),
    );

    timeToCandleRef.current = map;
    if (!hasInitialFitRef.current) {
      chart.timeScale().fitContent();
      hasInitialFitRef.current = true;
    }
  }, [candles, mode, isDark]);

  // Sync live Entry / Stop Loss / Target price lines
  useEffect(() => {
    const main = mainSeriesRef.current;
    if (!main) return;

    priceLinesRef.current.forEach((pl) => {
      try {
        main.removePriceLine(pl);
      } catch {
        // ignore if series destroyed
      }
    });
    priceLinesRef.current = [];

    if (!positionOverlay) return;

    const pnl = (positionOverlay.livePrice - positionOverlay.entryPrice) * positionOverlay.qty;
    const entryTitle = `${positionOverlay.qty > 0 ? 'LONG' : 'SHORT'} ${Math.abs(positionOverlay.qty)} (${pnl >= 0 ? '+' : ''}${currency}${pnl.toFixed(0)})`;

    priceLinesRef.current.push(
      main.createPriceLine({
        price: positionOverlay.entryPrice,
        color: '#0EA5E9',
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: entryTitle,
      }),
    );

    if (positionOverlay.stopLoss !== undefined) {
      priceLinesRef.current.push(
        main.createPriceLine({
          price: positionOverlay.stopLoss,
          color: '#F43F5E',
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: 'SL',
        }),
      );
    }

    if (positionOverlay.target !== undefined) {
      priceLinesRef.current.push(
        main.createPriceLine({
          price: positionOverlay.target,
          color: '#10B981',
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: 'TP',
        }),
      );
    }
  }, [positionOverlay, currency, mode, isDark, isPositive]);

  const formatCallout = (v: number) =>
    v.toLocaleString('en-IN', {
      minimumFractionDigits: v >= 1000 ? 1 : 2,
      maximumFractionDigits: v >= 1000 ? 1 : 2,
    });

  return (
    <div className="relative w-full select-none rounded-xl overflow-hidden">
      {/* Top-left Full Screen Chart button */}
      {onOpenFullScreen && (
        <button
          type="button"
          onClick={onOpenFullScreen}
          className={`absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold border shadow-xs cursor-pointer transition-all hover:scale-[1.03] active:scale-95 ${
            isDark
              ? 'bg-[#1E293B]/92 text-sky-300 border-sky-400/25 hover:bg-[#1E293B]'
              : 'bg-white/95 text-[#0F172A] border-[#D1D5DB] hover:bg-[#F3F4F6]'
          }`}
          title="Open Full-Screen Chart"
          aria-label="Open full-screen chart"
        >
          <Maximize2 className="w-3 h-3" />
          <span>Full Chart</span>
        </button>
      )}

      {/* Compact H / L callouts */}
      {!hideSessionHighLow && sessionHigh !== undefined && sessionLow !== undefined && (
        <div
          className={`pointer-events-none absolute right-[72px] top-2 z-10 flex items-center gap-2 rounded-md px-1.5 py-0.5 text-[9.5px] font-mono tabular-nums border backdrop-blur-xs ${
            isDark
              ? 'bg-[#0F172A]/85 text-slate-200 border-white/10'
              : 'bg-white/90 text-[#111827] border-[#E5E7EB]'
          }`}
        >
          <span>
            <span className="opacity-60 font-sans">H </span>
            {formatCallout(sessionHigh)}
          </span>
          <span>
            <span className="opacity-60 font-sans">L </span>
            {formatCallout(sessionLow)}
          </span>
        </div>
      )}

      <div ref={containerRef} className="w-full min-w-0" style={{ height }} />
    </div>
  );
};
