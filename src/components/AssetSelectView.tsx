import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  Briefcase,
  Building2,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CreditCard,
  HandCoins,
  Landmark,
  ReceiptText,
  TrendingUp,
} from 'lucide-react';
import type { AssetClass } from '../types/trading';
import { AceCrest, AceWordmark } from './AceLogo';

type Links=Record<string,{name:string,amount:number}>;
interface AssetSelectViewProps {
  quoteStatus:string;
  links:Links;
  setLinks:React.Dispatch<React.SetStateAction<Links>>;
  selectedAsset: AssetClass;
  onSelectAsset: (asset: AssetClass) => void;
  marketHeatmap: { symbol: string; changePercent: number }[];
}

const LAUNCH_DELAY_MS = 260;

type HeatmapTile = { symbol: string; changePercent: number; x: number; y: number; width: number; height: number };

const buildHeatmapLayout = (items: { symbol: string; changePercent: number }[], balanceSmallTiles = false): HeatmapTile[] => {
  const minWeight = balanceSmallTiles ? Math.max(.12, ...items.map(item => Math.abs(item.changePercent) * .32)) : .12;
  const ranked = items
    .filter((item) => Number.isFinite(item.changePercent))
    .slice(0, 28)
    .map((item) => ({ ...item, weight: Math.max(minWeight, Math.abs(item.changePercent)) }))
    .sort((a, b) => b.weight - a.weight);
  const total = ranked.reduce((sum, item) => sum + item.weight, 0) || 1;
  const output: HeatmapTile[] = [];

  const split = (group: typeof ranked, x: number, y: number, width: number, height: number) => {
    if (!group.length || width <= 0 || height <= 0) return;
    if (group.length === 1) {
      const { symbol, changePercent } = group[0];
      output.push({ symbol, changePercent, x, y, width, height });
      return;
    }
    const groupWeight = group.reduce((sum, item) => sum + item.weight, 0);
    let running = 0;
    let cut = 1;
    let best = Infinity;
    for (let i = 1; i < group.length; i += 1) {
      running += group[i - 1].weight;
      const score = Math.abs(groupWeight / 2 - running);
      if (score < best) { best = score; cut = i; }
    }
    const first = group.slice(0, cut);
    const firstWeight = first.reduce((sum, item) => sum + item.weight, 0);
    const ratio = firstWeight / groupWeight;
    if (width >= height) {
      const partWidth = width * ratio;
      split(first, x, y, partWidth, height);
      split(group.slice(cut), x + partWidth, y, width - partWidth, height);
    } else {
      const partHeight = height * ratio;
      split(first, x, y, width, partHeight);
      split(group.slice(cut), x, y + partHeight, width, height - partHeight);
    }
  };

  // Use the strongest movers first; every rectangle shares the same full-bleed canvas.
  const normalized = ranked.map((item) => ({ ...item, weight: item.weight / total }));
  split(normalized, 0, 0, 100, 100);
  return output;
};

const LAUNCH_THEMES: Record<
  AssetClass,
  {
    label: string;
    meta: string;
    bg: string;
    accent: string;
    accentSoft: string;
    ringStroke: string;
    renderEmblem: () => React.ReactNode;
  }
> = {
  Stocks: {
    label: 'Stocks',
    meta: 'NSE · BSE · Equity & F&O Desk',
    bg: 'radial-gradient(circle at 50% 44%, #0E3F29 0%, #071F15 52%, #050B08 100%)',
    accent: '#4ADE80',
    accentSoft: 'rgba(74, 222, 128, 0.16)',
    ringStroke: 'rgba(74, 222, 128, 0.45)',
    renderEmblem: () => (
      <div className="w-[88px] h-[88px] rounded-[26px] bg-white text-[#0D0E12] flex items-center justify-center shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        <TrendingUp className="w-11 h-11 stroke-[2.5] text-[#15803D]" />
      </div>
    ),
  },
  'MF/ETF': {
    label: "MF's, ETF's & Bonds",
    meta: 'SIPs · Index Funds · Fixed Income',
    bg: 'radial-gradient(circle at 50% 44%, #0B4A41 0%, #052622 52%, #040E0D 100%)',
    accent: '#2DD4BF',
    accentSoft: 'rgba(45, 212, 191, 0.16)',
    ringStroke: 'rgba(94, 234, 212, 0.42)',
    renderEmblem: () => (
      <div className="w-[88px] h-[88px] rounded-[26px] bg-[#064E3B] text-white flex items-center justify-center border border-white/20 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        <Briefcase className="w-10 h-10 stroke-[2.1]" />
      </div>
    ),
  },
  Crypto: {
    label: 'Crypto',
    meta: '24×7 Spot · Perps · Options',
    bg: 'radial-gradient(circle at 50% 44%, #3D2109 0%, #160D06 50%, #06080D 100%)',
    accent: '#F7931A',
    accentSoft: 'rgba(247, 147, 26, 0.2)',
    ringStroke: 'rgba(251, 146, 60, 0.48)',
    renderEmblem: () => (
      <div className="w-[88px] h-[88px] rounded-[26px] bg-[#F7931A] text-white flex items-center justify-center font-black text-[46px] leading-none shadow-[0_24px_60px_rgba(247,147,26,0.35)]">
        ₿
      </div>
    ),
  },
  'US Stocks': {
    label: 'US Stocks',
    meta: 'NASDAQ · NYSE · Global Leaders',
    bg: 'radial-gradient(circle at 50% 44%, #102B5C 0%, #08152C 52%, #04070E 100%)',
    accent: '#60A5FA',
    accentSoft: 'rgba(96, 165, 250, 0.18)',
    ringStroke: 'rgba(147, 197, 253, 0.44)',
    renderEmblem: () => (
      <div className="w-[88px] h-[88px] rounded-[26px] bg-[#111827] text-white flex items-center justify-center font-extrabold text-[44px] leading-none border border-[#60A5FA]/35 shadow-[0_24px_60px_rgba(59,130,246,0.28)]">
        $
      </div>
    ),
  },
  'Real Estate': {
    label: 'Real Estate',
    meta: 'REITs · Commercial · Homes · Plots',
    bg: 'radial-gradient(circle at 50% 44%, #3B2D1F 0%, #1C150F 52%, #090807 100%)',
    accent: '#D4A373',
    accentSoft: 'rgba(212, 163, 115, 0.2)',
    ringStroke: 'rgba(212, 163, 115, 0.45)',
    renderEmblem: () => (
      <div className="w-[88px] h-[88px] rounded-[26px] bg-[#78350F] text-white flex items-center justify-center border border-[#FCD34D]/25 shadow-[0_24px_60px_rgba(120,53,15,0.4)]">
        <Building2 className="w-10 h-10 stroke-[2]" />
      </div>
    ),
  },
};

const ASSET_ROWS: {
  id: AssetClass;
  label: string;
  sub: string;
  renderIcon: () => React.ReactNode;
}[] = [
  {
    id: 'Stocks',
    label: 'Stocks',
    sub: 'NSE · BSE · F&O',
    renderIcon: () => (
      <span className="w-10 h-10 rounded-xl bg-[#0D0E12]/[0.05] flex items-center justify-center shrink-0">
        <TrendingUp className="w-5 h-5 text-[#18181B] stroke-[2.4]" />
      </span>
    ),
  },
  {
    id: 'MF/ETF',
    label: "MF's, Etf's & Bonds",
    sub: 'SIPs · Sovereign & Corp Bonds',
    renderIcon: () => (
      <span className="w-10 h-10 rounded-xl bg-[#064E3B] text-white flex items-center justify-center shrink-0">
        <Briefcase className="w-4.5 h-4.5 stroke-[2.2]" />
      </span>
    ),
  },
  {
    id: 'Real Estate',
    label: 'Real Estate',
    sub: 'REITs · Property · Land',
    renderIcon: () => (
      <span className="w-10 h-10 rounded-xl bg-[#0D0E12]/[0.05] text-[#18181B] flex items-center justify-center shrink-0">
        <Building2 className="w-5 h-5 stroke-[2.1]" />
      </span>
    ),
  },
  {
    id: 'Crypto',
    label: 'Crypto',
    sub: 'Spot · Perpetuals · Options',
    renderIcon: () => (
      <span className="w-10 h-10 rounded-xl bg-[#F7931A] text-white flex items-center justify-center font-black text-[18px] leading-none shrink-0">
        ₿
      </span>
    ),
  },
  {
    id: 'US Stocks',
    label: 'Us Stocks',
    sub: 'NASDAQ · NYSE · ETFs',
    renderIcon: () => (
      <span className="w-10 h-10 rounded-xl bg-[#111216] text-white flex items-center justify-center font-extrabold text-[16px] leading-none shrink-0">
        $
      </span>
    ),
  },
];

const LIABILITY_ROWS = [
  {
    id: 'margin',
    label: 'Margin Borrowed',
    sub: 'MTF & Intraday leverage',
    note: 'No active margin borrowing linked to this account.',
    Icon: Landmark,
  },
  {
    id: 'loan',
    label: 'Personal Loans',
    sub: 'No active loans linked',
    note: 'Link or track personal loans and repayment schedules.',
    Icon: HandCoins,
  },
  {
    id: 'cards',
    label: 'Credit Cards',
    sub: 'Track upcoming card dues',
    note: 'No credit cards added yet. Track billing cycles cleanly here.',
    Icon: CreditCard,
  },
  {
    id: 'emi',
    label: 'Monthly EMIs',
    sub: '0 scheduled mandates',
    note: 'No active EMI auto-debit mandates scheduled.',
    Icon: ReceiptText,
  },
];

/** Expanded quote viewer: each horizontally swipeable page has readable weighted tiles. */
const ExpandedMarketHeatmap: React.FC<{
  items: AssetSelectViewProps['marketHeatmap'];
  onRestore: () => void;
}> = ({ items, onRestore }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{pointerId:number; x:number; left:number} | null>(null);
  const [page, setPage] = useState(0);
  const unique = [...new Map(items.filter(item => Number.isFinite(item.changePercent)).map(item => [item.symbol, item])).values()];
  const pageSize = 8;
  const pages = Array.from({length: Math.max(1, Math.ceil(unique.length / pageSize))}, (_, i) => unique.slice(i * pageSize, (i + 1) * pageSize));
  const maxMove = Math.max(.01, ...unique.map(item => Math.abs(item.changePercent)));
  const currentPage = Math.min(page, pages.length - 1);
  const movePage = (direction: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(pages.length - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth)) + direction));
    el.scrollTo({left: next * el.clientWidth, behavior: 'smooth'});
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== e.pointerId) return;
    const el = e.currentTarget;
    dragRef.current = null;
    el.style.scrollSnapType = '';
    el.style.cursor = '';
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    el.scrollTo({left:Math.round(el.scrollLeft / Math.max(1,el.clientWidth))*el.clientWidth,behavior:'smooth'});
  };
  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}} className="absolute inset-0 z-20 flex flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center items-center gap-2 pt-[max(env(safe-area-inset-top,8px),8px)] pb-2 drop-shadow-[0_1px_2px_rgba(255,255,255,.8)]">
        <AceCrest className="w-9 h-[46px]" leftRayColor="#B91C3B" rightRayColor="#111827"/>
        <AceWordmark size="sm" className="text-[26px]"/>
      </div>
      <div ref={scrollRef}
        role="region" aria-label="Full screen market heatmap" tabIndex={0}
        onScroll={e => {const el=e.currentTarget; setPage(Math.round(el.scrollLeft / Math.max(1,el.clientWidth)));}}
        onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();movePage(e.key==='ArrowLeft'?-1:1);}}}
        onPointerDown={e=>{if(e.pointerType!=='mouse'||e.button!==0)return; const el=e.currentTarget; if(el.scrollWidth<=el.clientWidth)return; dragRef.current={pointerId:e.pointerId,x:e.clientX,left:el.scrollLeft};el.setPointerCapture(e.pointerId);el.style.scrollSnapType='none';el.style.cursor='grabbing';}}
        onPointerMove={e=>{const drag=dragRef.current;if(drag?.pointerId===e.pointerId)e.currentTarget.scrollLeft=drag.left+drag.x-e.clientX;}}
        onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}
        className="absolute inset-0 z-10 flex h-full w-full overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x snap-mandatory touch-pan-x thin-scrollbar select-none cursor-grab focus:outline-none">
        {pages.map((group, i) => (
          <div key={i} className="relative h-full w-full shrink-0 snap-start overflow-hidden" aria-label={`Heatmap page ${i+1}`}>
            {group.length === 0 && <div className="absolute inset-0 grid place-items-center text-sm text-slate-700">Market data unavailable</div>}
            {buildHeatmapLayout(group, true).map(tile => {
              const positive = tile.changePercent >= 0;
              const fill = Math.max(12, Math.min(88, 12 + Math.abs(tile.changePercent) / maxMove * 76));
              const animateTile = Math.abs(i-currentPage)<=1;
              const liquid = positive ? 'linear-gradient(180deg,#35FF78 0%,#00E85D 48%,#00C853 100%)' : 'linear-gradient(180deg,#FF5268 0%,#FF1744 48%,#E6002E 100%)';
              return (
                <div key={tile.symbol}
                  className="absolute overflow-hidden"
                  style={{left:`${tile.x}%`,top:`${tile.y}%`,width:`${tile.width}%`,height:`${tile.height}%`,background:'#FFFFFF',outline:'0.5px solid rgba(38,51,54,.20)',outlineOffset:'-0.5px'}}
                  aria-label={`${tile.symbol} ${tile.changePercent>0?'+':''}${tile.changePercent.toFixed(2)}%`}>
                  <motion.div className="absolute inset-x-0 bottom-0" initial={false}
                    animate={animateTile?{height:[`${Math.max(8,fill-2)}%`,`${Math.min(92,fill+2)}%`,`${fill}%`]}:{height:`${fill}%`}}
                    transition={animateTile?{duration:4.2+(Math.abs(tile.symbol.length)%5)*.35,repeat:Infinity,ease:'easeInOut'}:{duration:.25}}
                    style={{height:`${fill}%`,background:liquid}} aria-hidden="true">
                    <motion.div className="absolute -top-[10px] left-[-18%] h-[20px] w-[136%] rounded-[46%]"
                      style={{background:positive?'rgba(62,234,120,.76)':'rgba(255,99,119,.78)'}}
                      animate={animateTile?{x:['-7%','5%','-7%'],scaleX:[1,1.08,1],scaleY:[.72,1.12,.72],rotate:[-1.5,1.5,-1.5],borderRadius:['46% 54% 48% 52%','54% 46% 56% 44%','46% 54% 48% 52%']}:undefined}
                      transition={animateTile?{duration:3.1+(tile.symbol.length%4)*.38,repeat:Infinity,ease:'easeInOut'}:undefined}/>
                    <motion.div className="absolute -top-[6px] left-[-22%] h-[15px] w-[144%] rounded-[50%]"
                      style={{background:positive?'rgba(0,158,64,.54)':'rgba(204,0,44,.48)'}}
                      animate={animateTile?{x:['5%','-6%','5%'],scaleX:[1.06,.94,1.06],scaleY:[1,.68,1]}:undefined}
                      transition={animateTile?{duration:4.2+(tile.symbol.length%3)*.45,repeat:Infinity,ease:'easeInOut'}:undefined}/>
                  </motion.div>
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-1 text-center text-[#10251C] [text-shadow:0_1px_1px_rgba(255,255,255,.22)]">
                    <span className="max-w-full break-all text-[clamp(10px,3vw,15px)] leading-tight font-bold">{tile.symbol}</span>
                    <span className="whitespace-nowrap font-black tabular-nums text-[clamp(12px,3.8vw,19px)]">{tile.changePercent>0?'+':''}{tile.changePercent.toFixed(2)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-center px-4 pt-2 pb-[max(env(safe-area-inset-bottom,10px),10px)]">
        <button type="button" aria-label="Reopen asset selector" onClick={onRestore} className="pointer-events-auto w-10 h-10 grid place-items-center rounded-full border border-[#263342]/30 bg-white/90 text-[#263342] shadow-sm"><ChevronUp size={23}/></button>
        {pages.length>1 && <span className="absolute right-4 text-[11px] tabular-nums font-semibold text-[#263342] [text-shadow:0_1px_2px_white]" aria-live="polite">{currentPage+1}/{pages.length}</span>}
      </div>
    </motion.div>
  );
};

/**
 * Responsive full-screen Asset Selector with Framer Motion shared-origin
 * iris wipe and precision reticle reveal when launching any asset desk.
 */
export const AssetSelectView: React.FC<AssetSelectViewProps> = ({
  selectedAsset, links, setLinks,
  onSelectAsset,
  marketHeatmap,
}) => {
  const [tab, setTab] = useState<'assets' | 'liabilities'>('assets');
  const [heatmapExpanded, setHeatmapExpanded] = useState(false);
  const [expandedLiability, setExpandedLiability] = useState<string | null>(null);
  const [launching, setLaunching] = useState<{
    asset: AssetClass;
    originX: string;
    originY: string;
  } | null>(null);
  const [swipingAsset, setSwipingAsset] = useState<AssetClass | null>(null);
  const launchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (launchTimerRef.current) window.clearTimeout(launchTimerRef.current);
    };
  }, []);

  const handleLaunchAsset = (
    asset: AssetClass,
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (launching) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ox = Math.round(((rect.left + 32) / (window.innerWidth || 1)) * 100);
    const oy = Math.round(((rect.top + rect.height / 2) / (window.innerHeight || 1)) * 100);
    const launchOrigin = {
      asset,
      originX: `${ox}%`,
      originY: `${oy}%`,
    };
    // Swipe the selected asset across its row before revealing its desk.
    setSwipingAsset(asset);
    launchTimerRef.current = window.setTimeout(() => {
      setSwipingAsset(null);
      setLaunching(launchOrigin);
      launchTimerRef.current = window.setTimeout(() => {
        onSelectAsset(asset);
      }, LAUNCH_DELAY_MS);
    }, 120);
  };

  const launchTheme = launching ? LAUNCH_THEMES[launching.asset] : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative w-full h-full bg-[#EDEFD9] flex flex-col overflow-hidden">
        {/* Subtle Ace of Spades watermark in top cream area */}
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
          <img
            src="/assets/aistudio/image_d58afaf8.png"
            alt=""
            className="w-full h-full object-cover object-center opacity-[0.045] mix-blend-multiply scale-[1.08]"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(237,239,217,0.10)_0%,rgba(237,239,217,0.06)_34%,rgba(237,239,217,0.16)_60%,rgba(237,239,217,0.82)_100%)]" />
        </div>

        {heatmapExpanded ? (
          <ExpandedMarketHeatmap items={marketHeatmap} onRestore={()=>setHeatmapExpanded(false)}/>
        ) : (<>
        {/* Full-bleed proportional market treemap; liquid fill reflects each move */}
        <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden" aria-hidden="true">
          {buildHeatmapLayout(marketHeatmap).map((tile, index) => {
            const move = Math.abs(tile.changePercent);
            const maxMove = Math.max(0.01, ...marketHeatmap.slice(0, 60).map((item) => Math.abs(item.changePercent)));
            const fill = Math.max(12, Math.min(88, 12 + (move / maxMove) * 76));
            const positive = tile.changePercent >= 0;
            const animateTile = index < 8;
            const liquid = positive
              ? 'linear-gradient(180deg, #35FF78 0%, #00E85D 48%, #00C853 100%)'
              : 'linear-gradient(180deg, #FF5268 0%, #FF1744 48%, #E6002E 100%)';
            return (
              <div
                key={tile.symbol}
                className="absolute overflow-hidden border-[0.5px] border-[#EDEFD9]/65"
                style={{
                  left: `${tile.x}%`, top: `${tile.y}%`, width: `${tile.width}%`, height: `${tile.height}%`,
                  background: positive ? 'rgba(0,200,83,.055)' : 'rgba(255,23,68,.055)',
                  boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.10)',
                }}
              >
                <motion.div
                  className="absolute inset-x-0 bottom-0 overflow-hidden"
                  style={{ height: `${fill}%`, background: liquid, boxShadow: 'inset 0 5px 12px rgba(255,255,255,.22), inset 0 -8px 14px rgba(0,0,0,.13)' }}
                  animate={animateTile ? { height: [`${Math.max(8, fill - 2)}%`, `${Math.min(92, fill + 2)}%`, `${fill}%`] } : undefined}
                  transition={animateTile ? { duration: 4.2 + (index % 5) * 0.35, repeat: Infinity, ease: 'easeInOut' } : undefined}
                >
                  {animateTile && (
                    <>
                      <motion.div
                        className="absolute -top-[10px] left-[-18%] h-[20px] w-[136%] rounded-[46%]"
                        style={{ background: positive ? 'rgba(209,250,229,.72)' : 'rgba(255,228,230,.74)' }}
                        animate={{
                          x: ['-7%', '5%', '-7%'],
                          scaleX: [1, 1.08, 1],
                          scaleY: [0.72, 1.12, 0.72],
                          rotate: [-1.5, 1.5, -1.5],
                          borderRadius: ['46% 54% 48% 52%', '54% 46% 56% 44%', '46% 54% 48% 52%'],
                        }}
                        transition={{ duration: 3.1 + (index % 4) * 0.38, repeat: Infinity, ease: 'easeInOut' }}
                      />
                      <motion.div
                        className="absolute -top-[6px] left-[-22%] h-[15px] w-[144%] rounded-[50%] opacity-55"
                        style={{ background: positive ? 'rgba(0,200,83,.52)' : 'rgba(230,0,46,.48)' }}
                        animate={{
                          x: ['5%', '-6%', '5%'],
                          scaleX: [1.06, 0.94, 1.06],
                          scaleY: [1, 0.68, 1],
                        }}
                        transition={{ duration: 4.2 + (index % 3) * 0.45, repeat: Infinity, ease: 'easeInOut' }}
                      />
                    </>
                  )}
                  <div className="absolute inset-x-0 top-0 h-7 bg-gradient-to-b from-white/20 to-transparent" />
                </motion.div>
                <div className="absolute inset-0 flex flex-col items-center justify-center px-1 text-center">
                  <span className="max-w-full truncate text-[clamp(7px,0.75vw,10px)] font-extrabold text-[#10251C] drop-shadow-[0_1px_1px_rgba(255,255,255,.75)]">{tile.symbol}</span>
                  <span className="whitespace-nowrap text-[clamp(8px,0.85vw,11px)] font-black tabular-nums text-[#10251C] drop-shadow-[0_1px_1px_rgba(255,255,255,.75)]">{tile.changePercent > 0 ? '+' : ''}{tile.changePercent.toFixed(2)}%</span>
                </div>
              </div>
            );
          })}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(237,239,217,0.015)_0%,rgba(237,239,217,0.02)_58%,rgba(237,239,217,0.48)_100%)]" />
          {marketHeatmap.length === 0 && (
            <div className="absolute top-3 right-3 text-[10px] text-slate-800">Market data unavailable</div>
          )}
        </div>

        {/* Top Brand Stage */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 h-[55%] min-h-0 shrink-0 flex flex-col items-center justify-center px-6 pt-[max(env(safe-area-inset-top,8px),10px)] pb-3 overflow-hidden"
        >
          <div className="relative z-[2] flex flex-col items-center px-7 py-4">
            <AceCrest
              className="relative z-10 w-[88px] h-[112px] drop-shadow-[0_4px_5px_rgba(0,0,0,0.38)] drop-shadow-[0_0_18px_rgba(245,158,11,0.38)]"
              leftRayColor="#B91C3B"
              rightRayColor="#111827"
            />
            <div className="relative z-10 mt-2 [text-shadow:0_2px_3px_rgba(0,0,0,0.22),0_0_18px_rgba(245,158,11,0.24)]">
              <AceWordmark size="lg" className="text-[60px] sm:text-[64px]" />
            </div>
          </div>
        </motion.div>

        {/* Crisp White Rounded-Top Bottom Sheet */}
        <motion.section
          initial={{ y: 28, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 h-[45%] min-h-0 shrink-0 w-full max-w-[560px] mx-auto stock-paper rounded-t-[30px] px-4 sm:px-6 pt-3 pb-[max(env(safe-area-inset-bottom,10px),12px)] shadow-[0_-10px_36px_rgba(13,14,18,0.07)] flex flex-col"
        >
          <button type="button" aria-label="Collapse asset selector and expand heatmap" title="Expand heatmap" onClick={()=>setHeatmapExpanded(true)} className="absolute z-30 top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 grid place-items-center rounded-full bg-[#EDEFD9] border border-[#263342]/25 text-[#263342] shadow-sm"><ChevronDown size={21}/></button>
          {/* Two Centered Circular Toggles: ASSETS & LIABILITIES */}
          <div className="flex items-center justify-center gap-8 pb-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTab('assets')}
              className="flex flex-col items-center gap-1.5 cursor-pointer group focus:outline-none"
              aria-pressed={tab === 'assets'}
            >
              <motion.div
                whileTap={{ scale: 0.94 }}
                className={`w-[62px] h-[62px] rounded-full flex flex-col items-center justify-center transition-all duration-200 ${
                  tab === 'assets'
                    ? 'bg-gradient-to-b from-[#FBBF24] to-[#F59E0B] text-[#111216] shadow-[0_8px_20px_rgba(245,158,11,0.32)] ring-2 ring-[#F59E0B]/40 scale-105'
                    : 'bg-[#F4F6FA] text-[#374151] hover:bg-[#ECEFF5]'
                }`}
              >
                <svg viewBox="0 0 36 36" className="w-8 h-8" fill="none">
                  <path
                    d="M6 17 L13 10 L19 15 L29 7"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M24 7 H29 V12"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <rect x="7" y="20" width="22" height="10" rx="2.5" stroke="currentColor" strokeWidth="2.1" />
                  <circle cx="18" cy="25" r="2.2" fill="currentColor" />
                </svg>
                <span className="text-[7px] font-black tracking-[0.14em] uppercase mt-0.5 leading-none">
                  ASSETS
                </span>
              </motion.div>
            </button>

            <button
              type="button"
              onClick={() => setTab('liabilities')}
              className="flex flex-col items-center gap-1.5 cursor-pointer group focus:outline-none"
              aria-pressed={tab === 'liabilities'}
            >
              <motion.div
                whileTap={{ scale: 0.94 }}
                className={`w-[58px] h-[58px] rounded-full flex flex-col items-center justify-center transition-all duration-200 ${
                  tab === 'liabilities'
                    ? 'bg-gradient-to-b from-[#334155] to-[#0F172A] text-white shadow-[0_8px_20px_rgba(15,23,42,0.28)] ring-2 ring-[#0F172A]/25 scale-105'
                    : 'bg-[#F4F6FA] text-[#111216] hover:bg-[#ECEFF5]'
                }`}
              >
                <HandCoins className="w-7 h-7 stroke-[1.9]" />
                <span className="max-w-full px-[1px] whitespace-nowrap text-[5.2px] font-black tracking-[0.02em] uppercase mt-1 leading-none">
                  LIABILITIES
                </span>
              </motion.div>
            </button>
          </div>

          {/* Divider-Separated Asset / Liability Rows */}
          {tab === 'assets' ? (
            <div className="w-full max-w-[440px] mx-auto min-h-0 flex-1 overflow-y-auto thin-scrollbar overscroll-contain border-t border-[#111216]/12 divide-y divide-[#111216]/10">
              {ASSET_ROWS.map((row, idx) => {
                const isSelected = selectedAsset === row.id;
                return (
                  <motion.button
                    key={row.id}
                    type="button"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.3,
                      delay: idx * 0.045,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileTap={{ scale: 0.985 }}
                    disabled={Boolean(launching)}
                    onClick={(e) => handleLaunchAsset(row.id, e)}
                    className="relative isolate overflow-hidden w-full flex items-center justify-between gap-3 text-left cursor-pointer transition-colors group py-2 px-3 rounded-xl hover:bg-[#FAFBF4] active:bg-[#F1F3E6]"
                  >
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 z-0 rounded-xl"
                      style={{ width: '100%', background: 'linear-gradient(90deg, rgba(16,185,129,0.22) 0%, rgba(45,212,191,0.16) 58%, rgba(255,255,255,0.02) 100%)', transformOrigin: 'left' }}
                      initial={{ scaleX: 0, opacity: 0 }}
                      animate={{ scaleX: swipingAsset === row.id ? 1 : 0, opacity: swipingAsset === row.id ? 1 : 0 }}
                      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    />
                    <motion.div
                      className="relative z-10 flex items-center gap-3 min-w-0"
                      animate={{ x: swipingAsset === row.id ? 220 : 0 }}
                      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <div className="transition-transform duration-200 group-hover:scale-105">
                        {row.renderIcon()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold text-[#0D0E12] tracking-[-0.015em] truncate ${
                            row.id === 'Real Estate' ? 'text-[17px] sm:text-[18px]' : 'text-[17px] sm:text-[18px]'
                          }`}>
                            {row.label}
                          </span>
                          {isSelected && (
                            <span className="text-[11px] font-semibold text-[#15803D] shrink-0">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] mt-0.5 truncate text-[#6B7280]">
                          {row.sub}
                        </div>
                      </div>
                    </motion.div>
                    <motion.div
                      className="relative z-10"
                      animate={{ opacity: swipingAsset === row.id ? 0 : 1 }}
                      transition={{ duration: 0.18 }}
                    >
                      <ChevronRight className="w-5 h-5 stroke-[1.8] shrink-0 text-[#111216]/75 group-hover:translate-x-1 transition-transform" />
                    </motion.div>
                  </motion.button>
                );
              })}
            </div>
          ) : (
            <div className="w-full max-w-[440px] mx-auto min-h-0 flex-1 overflow-y-auto thin-scrollbar border-t border-[#111216]/12 divide-y divide-[#111216]/10">
              {LIABILITY_ROWS.map(({ id, label, sub, Icon }) => {
                const isOpen = expandedLiability === id;
              const entry=links[id];
                return (
                  <div key={id}>
                    <button
                      type="button"
                      aria-expanded={isOpen} aria-label={(entry?'Manage ':'Link ')+label}
                    onClick={() => setExpandedLiability(isOpen ? null : id)}
                      className="w-full py-2.5 px-3 flex items-center justify-between gap-3 text-left cursor-pointer rounded-xl hover:bg-[#FAFBF4] active:bg-[#F1F3E6] transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-[#0F172A] flex items-center justify-center shrink-0">
                          <Icon className="w-4.5 h-4.5 stroke-[2.1]" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[17px] sm:text-[19px] font-semibold text-[#0D0E12] tracking-[-0.015em] truncate">
                            {label}
                          </div>
                          <div className="text-[11px] text-[#6B7280] mt-0.5 truncate">{entry?entry.name+' · ₹'+entry.amount.toLocaleString('en-IN'):sub}</div>
                        </div>
                      </div>
                      <span className="text-teal-800 text-sm font-semibold underline underline-offset-4">{isOpen?'Close':entry?'Manage':'Link'}</span>
                  </button>
                    {isOpen && (
                    <form ref={el=>{if(el && !el.dataset.shown){el.dataset.shown='true';el.parentElement?.scrollIntoView({block:'nearest'})}}}
                      className="px-3 pb-4 space-y-2 text-xs text-slate-800"
                      onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);
                        const name=String(f.get('nickname')).trim(), amount=Number(f.get('amount'));
                        if(!name||!(amount>0))return;
                        setLinks(prev=>({...prev,[id]:{name,amount}}));setExpandedLiability(null)}}>
                      <p>Manual entry · This session only. No bank sync.</p>
                      <label className="block">Account nickname
                        <input name="nickname" autoComplete="off" pattern=".*[^ ].*" placeholder="Nickname only, no account numbers" required maxLength={40} defaultValue={entry?.name} className="block w-full border-b border-black/30 py-2 bg-transparent text-sm"/>
                      </label>
                      <label className="block">{id==='emi'?'Monthly payment':'Amount due'} (₹)
                        <input name="amount" type="number" inputMode="decimal" step="0.01" min="0.01" required defaultValue={entry?.amount} className="block w-full border-b border-black/30 py-2 bg-transparent text-sm"/>
                      </label>
                      <div className="flex items-center justify-between">
                        <button type="submit" className="py-2 text-teal-800 font-bold">{entry?'Save changes':'Link manually'}</button>
                        {entry&&<button type="button" className="py-2 text-rose-800" onClick={()=>{setLinks(prev=>{const next={...prev};delete next[id];return next});setExpandedLiability(null)}}>Unlink</button>}
                      </div>
                    </form>
                  )}
                  </div>
                );
              })}
            </div>
          )}
        </motion.section>
        </>)}

        {/* Minimal white asset launch: selected asset mark with rotating orbit loader */}
        <AnimatePresence>
          {launchTheme && launching && (
            <motion.div
              key={launching.asset}
              className="fixed inset-0 z-[95] flex flex-col items-center justify-center overflow-hidden"
              style={{ background: '#EDEFD9' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              aria-live="polite"
            >
              {/* Soft landing-page tone, kept almost white */}
              <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_50%_43%,rgba(237,239,217,0.48)_0%,rgba(255,255,255,0)_58%)]" />

              {/* Orbiting loader rings */}
              <div className="relative z-10 w-[190px] h-[190px] sm:w-[220px] sm:h-[220px] flex items-center justify-center">
                <motion.svg
                  viewBox="0 0 220 220"
                  className="absolute inset-0 w-full h-full"
                  initial={{ opacity: 0, rotate: -70, scale: 0.82 }}
                  animate={{ opacity: 1, rotate: 290, scale: 1 }}
                  transition={{ opacity: { duration: 0.35 }, rotate: { duration: 3.8, repeat: Infinity, ease: 'linear' }, scale: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } }}
                >
                  <circle cx="110" cy="110" r="88" fill="none" stroke="#E5E7EB" strokeWidth="1.5" />
                  <circle cx="110" cy="110" r="88" fill="none" stroke={launchTheme.accent} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="42 512" />
                  <circle cx="110" cy="22" r="4" fill={launchTheme.accent} />
                </motion.svg>
                <motion.svg
                  viewBox="0 0 220 220"
                  className="absolute inset-0 w-full h-full"
                  initial={{ opacity: 0, rotate: 35, scale: 0.9 }}
                  animate={{ opacity: 1, rotate: -325, scale: 1 }}
                  transition={{ opacity: { duration: 0.45, delay: 0.1 }, rotate: { duration: 5.2, repeat: Infinity, ease: 'linear' }, scale: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } }}
                >
                  <circle cx="110" cy="110" r="73" fill="none" stroke="#DDE2D8" strokeWidth="1" strokeDasharray="2 7" />
                  <circle cx="110" cy="37" r="2.5" fill="#A3A3A3" />
                </motion.svg>

                {/* Selected asset becomes the only central mark */}
                <motion.div
                  initial={{ scale: 0.72, opacity: 0, y: 8, filter: 'blur(5px)' }}
                  animate={{ scale: 1, opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ delay: 0.08, type: 'spring', stiffness: 240, damping: 23 }}
                  className="relative z-10 w-[76px] h-[76px] rounded-[24px] bg-white border border-[#E7E9E1] shadow-[0_12px_36px_rgba(15,23,42,0.10)] flex items-center justify-center"
                >
                  {launching.asset === 'Stocks' && <TrendingUp className="w-9 h-9" style={{ color: launchTheme.accent }} strokeWidth={2.2} />}
                  {launching.asset === 'MF/ETF' && <Briefcase className="w-9 h-9" style={{ color: launchTheme.accent }} strokeWidth={2.1} />}
                  {launching.asset === 'Real Estate' && <Building2 className="w-9 h-9" style={{ color: launchTheme.accent }} strokeWidth={2.1} />}
                  {launching.asset === 'Crypto' && <span className="text-[38px] font-black leading-none" style={{ color: launchTheme.accent }}>₿</span>}
                  {launching.asset === 'US Stocks' && <span className="text-[36px] font-extrabold leading-none" style={{ color: launchTheme.accent }}>$</span>}
                </motion.div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 mt-7 flex flex-col items-center text-center px-6"
              >
                <div className="text-[9px] font-bold uppercase tracking-[0.28em] text-[#92988F] mb-2">
                  ACE IT · MARKET DESK
                </div>
                <div className="text-[26px] sm:text-[30px] font-semibold text-[#171B18] tracking-[-0.04em] leading-tight">
                  {launchTheme.label}
                </div>
                <div className="text-[10px] sm:text-[11px] font-medium text-[#81877F] mt-2 tracking-[0.12em] uppercase">
                  {launchTheme.meta}
                </div>
              </motion.div>

              <div className="relative z-10 mt-8 w-[112px] h-[2px] rounded-full bg-[#E8EBE4] overflow-hidden">
                <motion.div
                  className="h-full origin-left rounded-full"
                  style={{ backgroundColor: launchTheme.accent }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.12, duration: 0.78, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
};
