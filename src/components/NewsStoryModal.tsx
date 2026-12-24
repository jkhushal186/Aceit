import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Newspaper,
  Pause,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import type { Instrument } from '../types/trading';
import { fetchStockNews, type StockNewsItem } from '../lib/liveMarket';
import { StockCircleBadge } from './StockBadge';

interface NewsStoryModalProps {
  instrument: Instrument;
  onClose: () => void;
  onOpenTrade: (instrumentId: string) => void;
}

const STORY_DURATION_MS = 6000;

function formatRelativeTime(epochSec: number): string {
  if (!epochSec) return 'Latest';
  const nowSec = Math.floor(Date.now() / 1000);
  const diff = Math.max(0, nowSec - epochSec);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function fmtPrice(val: number): string {
  return val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const BACKDROP_GRADIENTS = [
  'from-[#0E1E2A] via-[#132C36] to-[#0B0E14]',
  'from-[#1F172A] via-[#2A1B3D] to-[#0D0E12]',
  'from-[#1E2418] via-[#183024] to-[#0C0F0D]',
  'from-[#2A1818] via-[#3A1C22] to-[#0E0B0C]',
];

export const NewsStoryModal: React.FC<NewsStoryModalProps> = ({
  instrument,
  onClose,
  onOpenTrade,
}) => {
  const [items, setItems] = useState<StockNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});
  const [dragOffsetY, setDragOffsetY] = useState(0);

  const closedRef = useRef(false);
  const elapsedRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const safeIdxRef = useRef(0);
  const slidesLenRef = useRef(1);
  const gestureStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const onCloseRef = useRef(onClose);

  pausedRef.current = paused;
  onCloseRef.current = onClose;

  const safeClose = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    onCloseRef.current();
  }, []);

  const primaryQuery = useMemo(
    () => instrument.shortName || instrument.symbol,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [instrument.id],
  );
  const fallbackQuery = useMemo(
    () => instrument.symbol.replace(/\/.*$/, ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [instrument.id],
  );
  const summarySnapshot = useMemo(
    () => ({
      name: instrument.name,
      price: instrument.price,
      currency: instrument.currency,
      exchange: instrument.exchange,
      isUp: instrument.change >= 0,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [instrument.id],
  );

  const isUp = instrument.change >= 0;

  useEffect(() => {
    closedRef.current = false;
    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setItems([]);
    setBrokenThumbs({});
    setActiveIdx(0);
    setProgress(0);
    setPaused(false);
    elapsedRef.current = 0;

    (async () => {
      try {
        let fetched = await fetchStockNews(primaryQuery, controller.signal);
        if (cancelled || controller.signal.aborted || closedRef.current) return;
        if (
          fetched.length === 0 &&
          fallbackQuery.toLowerCase() !== primaryQuery.toLowerCase()
        ) {
          fetched = await fetchStockNews(fallbackQuery, controller.signal);
        }
        if (cancelled || controller.signal.aborted || closedRef.current) return;
        setItems(Array.isArray(fetched) ? fetched.slice(0, 6) : []);
      } catch {
        if (!cancelled && !controller.signal.aborted && !closedRef.current) {
          setItems([]);
        }
      } finally {
        if (!cancelled && !controller.signal.aborted && !closedRef.current) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [instrument.id, primaryQuery, fallbackQuery]);

  const slides = useMemo(() => {
    if (items.length > 0) {
      return items.map((item, i) => ({
        kind: 'news' as const,
        key: item.id || `news-${i}`,
        title: item.title,
        publisher: item.publisher || 'Market Wire',
        timeLabel: formatRelativeTime(item.publishedAt),
        link: item.link,
        thumbnail: item.thumbnail,
        gradient: BACKDROP_GRADIENTS[i % BACKDROP_GRADIENTS.length],
      }));
    }
    return [
      {
        kind: 'summary' as const,
        key: `summary-${instrument.id}`,
        title: summarySnapshot.isUp
          ? `${summarySnapshot.name} trades higher at ${summarySnapshot.currency}${fmtPrice(summarySnapshot.price)}`
          : `${summarySnapshot.name} eases to ${summarySnapshot.currency}${fmtPrice(summarySnapshot.price)} today`,
        publisher: `${summarySnapshot.exchange} Market Pulse`,
        timeLabel: 'Live now',
        link: '',
        thumbnail: undefined,
        gradient: summarySnapshot.isUp
          ? 'from-[#0E281C] via-[#133827] to-[#0A0F0D]'
          : 'from-[#2D1216] via-[#3A161D] to-[#0D0A0B]',
      },
    ];
  }, [items, instrument.id, summarySnapshot]);

  const safeIdx = Math.min(activeIdx, Math.max(0, slides.length - 1));
  const current = slides[safeIdx];
  safeIdxRef.current = safeIdx;
  slidesLenRef.current = slides.length;

  useEffect(() => {
    elapsedRef.current = 0;
    lastFrameRef.current = null;
    setProgress(0);
    setPaused(false);
  }, [safeIdx, instrument.id]);

  // Smooth rAF timer that respects closedRef and never traps the modal open
  useEffect(() => {
    if (loading || paused || closedRef.current) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (closedRef.current || pausedRef.current) {
        lastFrameRef.current = null;
        return;
      }
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      } else {
        const dt = Math.min(120, Math.max(0, now - lastFrameRef.current));
        lastFrameRef.current = now;
        elapsedRef.current += dt;
        const pct = Math.min(100, (elapsedRef.current / STORY_DURATION_MS) * 100);
        if (pct >= 100) {
          elapsedRef.current = 0;
          lastFrameRef.current = null;
          if (safeIdxRef.current < slidesLenRef.current - 1) {
            setActiveIdx(safeIdxRef.current + 1);
          } else {
            safeClose();
          }
          return;
        }
        setProgress(pct);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [loading, paused, safeIdx, slides.length, safeClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') safeClose();
      if (e.key === 'ArrowRight') {
        if (safeIdxRef.current < slidesLenRef.current - 1) setActiveIdx(safeIdxRef.current + 1);
        else safeClose();
      }
      if (e.key === 'ArrowLeft' && safeIdxRef.current > 0) setActiveIdx(safeIdxRef.current - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [safeClose]);

  const goPrev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    elapsedRef.current = 0;
    lastFrameRef.current = null;
    if (safeIdx > 0) setActiveIdx(safeIdx - 1);
    else setProgress(0);
  };

  const goNext = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    elapsedRef.current = 0;
    lastFrameRef.current = null;
    if (safeIdx < slides.length - 1) setActiveIdx(safeIdx + 1);
    else safeClose();
  };

  // Dedicated pointer handlers on the center media zone only (never blocks Close X or footer CTAs)
  const onMediaPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    gestureStartRef.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    setPaused(true);
  };

  const onMediaPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!gestureStartRef.current) return;
    const dy = e.clientY - gestureStartRef.current.y;
    if (dy > 0) {
      setDragOffsetY(Math.min(180, dy));
    }
  };

  const onMediaPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = gestureStartRef.current;
    gestureStartRef.current = null;
    setPaused(false);
    setDragOffsetY(0);

    if (!start) return;
    const dy = e.clientY - start.y;
    const elapsed = Date.now() - start.t;

    // Swipe down to dismiss immediately
    if (dy > 72) {
      safeClose();
      return;
    }

    // Quick tap left/right to navigate
    if (elapsed < 380 && Math.abs(dy) < 28) {
      const rect = e.currentTarget.getBoundingClientRect();
      const xRatio = (e.clientX - rect.left) / (rect.width || 1);
      if (xRatio < 0.35) goPrev();
      else goNext();
    }
  };

  const onMediaPointerCancel = () => {
    gestureStartRef.current = null;
    setPaused(false);
    setDragOffsetY(0);
  };

  const showThumb = Boolean(current.thumbnail && !brokenThumbs[current.thumbnail]);

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/92 backdrop-blur-md flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={`${instrument.shortName} news stories`}
      onClick={safeClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: dragOffsetY }}
        transition={
          dragOffsetY > 0
            ? { duration: 0 }
            : { type: 'spring', stiffness: 360, damping: 32 }
        }
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-[100dvh] sm:w-[440px] sm:h-[88dvh] sm:max-h-[820px] sm:rounded-[28px] overflow-hidden bg-[#0D0E12] shadow-2xl flex flex-col justify-between select-none"
      >
        {/* Background gradient & optional article photo */}
        <div className={`absolute inset-0 bg-gradient-to-br ${current.gradient} transition-colors duration-500 pointer-events-none`} />
        {showThumb && current.thumbnail && (
          <img
            src={current.thumbnail}
            alt=""
            referrerPolicy="no-referrer"
            onError={() =>
              setBrokenThumbs((prev) => ({
                ...prev,
                [current.thumbnail as string]: true,
              }))
            }
            className="absolute inset-0 w-full h-full object-cover opacity-45 scale-105 pointer-events-none"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/30 to-black/92 pointer-events-none" />

        {/* Dedicated Middle Interaction Zone (never covers Header Close button or Bottom Controls) */}
        <div
          className="absolute inset-x-0 top-[88px] bottom-[150px] z-10 cursor-pointer touch-none"
          onPointerDown={onMediaPointerDown}
          onPointerMove={onMediaPointerMove}
          onPointerUp={onMediaPointerUp}
          onPointerCancel={onMediaPointerCancel}
          onPointerLeave={onMediaPointerCancel}
        />

        {/* Standalone Unblocked Top Header & Progress Bars */}
        <div className="relative z-40 px-3.5 pt-[max(env(safe-area-inset-top,12px),12px)] space-y-2.5">
          {/* Progress indicator */}
          <div className="flex items-center gap-1 pointer-events-none">
            {slides.map((s, idx) => {
              const fillPct = idx < safeIdx ? 100 : idx === safeIdx ? progress : 0;
              return (
                <div
                  key={s.key}
                  className="flex-1 h-[3px] rounded-full bg-white/25 overflow-hidden"
                >
                  <div
                    className="h-full bg-white rounded-full"
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0 pointer-events-none">
              <div className="rounded-full p-[2px] bg-gradient-to-tr from-[#22C55E] via-[#FACC15] to-[#E1306C] shrink-0">
                <StockCircleBadge
                  badgeKey={instrument.badgeKey}
                  symbol={instrument.symbol}
                  size="sm"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[14px] font-extrabold text-white tracking-tight truncate">
                    {instrument.symbol}
                  </span>
                  <span className="text-[11px] font-medium text-white/65 shrink-0">
                    {current.timeLabel}
                  </span>
                  {paused && (
                    <span className="inline-flex items-center gap-0.5 text-white/90 text-[10px] font-semibold">
                      <Pause className="w-2.5 h-2.5" />
                      Paused
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-0.5 font-mono tabular-nums text-[11.5px]">
                  <span className="font-bold text-white/95">
                    {instrument.currency}{fmtPrice(instrument.price)}
                  </span>
                  <span className={`inline-flex items-center gap-0.5 font-bold ${isUp ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'}`}>
                    {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {isUp ? '+' : ''}{instrument.changePercent.toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Guaranteed 44x44 Standalone Close Hitbox */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                safeClose();
              }}
              className="relative z-50 w-11 h-11 rounded-full bg-white/15 hover:bg-white/28 active:scale-90 backdrop-blur-md flex items-center justify-center text-white cursor-pointer shrink-0 transition-all"
              aria-label="Close news story"
            >
              <X className="w-5 h-5 stroke-[2.4]" />
            </button>
          </div>
        </div>

        {/* Lower Story Body & Controls */}
        <div className="relative z-30 px-5 pb-[max(env(safe-area-inset-bottom,18px),20px)] space-y-4">
          {loading ? (
            <div className="space-y-3 py-6 pointer-events-none">
              <div className="h-4 w-28 rounded bg-white/15 animate-pulse" />
              <div className="h-7 w-full rounded-lg bg-white/15 animate-pulse" />
              <div className="h-7 w-4/5 rounded-lg bg-white/15 animate-pulse" />
            </div>
          ) : (
            <div key={current.key} className="space-y-3">
              <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-white/80">
                <Newspaper className="w-3.5 h-3.5 text-[#86EFAC]" />
                <span>{current.publisher}</span>
                <span aria-hidden="true">·</span>
                <span>{current.timeLabel}</span>
              </div>

              <h2 className="text-[22px] sm:text-[24px] leading-[1.28] font-bold text-white tracking-[-0.02em]">
                {current.title}
              </h2>

              {current.kind === 'summary' && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="rounded-xl bg-white/10 backdrop-blur-md p-2.5">
                    <div className="text-[10px] text-white/60 font-medium">Day Low</div>
                    <div className="text-[12.5px] font-mono tabular-nums font-bold text-white mt-0.5">
                      {instrument.currency}{fmtPrice(instrument.low)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/10 backdrop-blur-md p-2.5">
                    <div className="text-[10px] text-white/60 font-medium">Day High</div>
                    <div className="text-[12.5px] font-mono tabular-nums font-bold text-white mt-0.5">
                      {instrument.currency}{fmtPrice(instrument.high)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/10 backdrop-blur-md p-2.5">
                    <div className="text-[10px] text-white/60 font-medium">Volume</div>
                    <div className="text-[12.5px] font-mono tabular-nums font-bold text-white mt-0.5">
                      {instrument.volume}
                    </div>
                  </div>
                </div>
              )}

              {current.link && (
                <a
                  href={current.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white/90 hover:text-white underline underline-offset-4 decoration-white/40"
                >
                  <span>Read full article</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {/* Bottom Controls */}
          <div className="flex items-center gap-2 pt-1">
            {slides.length > 1 && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={safeIdx === 0}
                  className="w-11 h-11 rounded-full bg-white/14 hover:bg-white/24 disabled:opacity-35 flex items-center justify-center text-white cursor-pointer transition-colors"
                  aria-label="Previous story"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="w-11 h-11 rounded-full bg-white/14 hover:bg-white/24 flex items-center justify-center text-white cursor-pointer transition-colors"
                  aria-label="Next story"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                safeClose();
                onOpenTrade(instrument.id);
              }}
              className={`flex-1 h-11 rounded-full font-bold text-[13.5px] flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-[0.98] transition-all ${
                isUp
                  ? 'bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16]'
                  : 'bg-white hover:bg-[#F3F4F6] text-[#0D0E12]'
              }`}
            >
              <span>Open Chart &amp; Trade</span>
              <ArrowRight className="w-4 h-4 stroke-[2.4]" />
            </button>
          </div>

          <div className="text-center text-[10.5px] text-white/45 pointer-events-none">
            Swipe down or tap outside to close · {safeIdx + 1} of {slides.length}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
