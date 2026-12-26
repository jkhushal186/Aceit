import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Building2,
  Check,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  REAL_ESTATE_LISTINGS,
  type RealEstateCategory,
  type RealEstateListing,
} from '../data/realEstateData';

interface RealEstateViewProps {
  onBack: () => void;
  onNotify?: (message: string) => void;
}

const CATEGORIES: ('All' | RealEstateCategory)[] = [
  'All',
  'REITs',
  'Commercial',
  'Residential',
  'Plots',
  'Fractional',
];

type RealEstateSort = 'yield' | 'roi' | 'priceLow' | 'priceHigh' | 'name';

interface OwnedProperty { id: string; registrationNo: string; reraNo: string; }

const SAVED_KEY = 'ace_it_real_estate_saved_v1';

function formatArea(sqft: number): string {
  if (sqft >= 10000000) return `${(sqft / 10000000).toFixed(1)} Cr sq.ft`;
  if (sqft >= 100000) return `${(sqft / 100000).toFixed(1)} L sq.ft`;
  return `${sqft.toLocaleString('en-IN')} sq.ft`;
}

/**
 * Simple, uncluttered dedicated Real Estate browser — intentionally distinct
 * from the trading rocket/fan dashboard.
 */
export const RealEstateView: React.FC<RealEstateViewProps> = ({
  onBack,
  onNotify,
}) => {
  const [category, setCategory] = useState<'All' | RealEstateCategory>('All');
  const [sortBy, setSortBy] = useState<RealEstateSort>('yield');
  const [query, setQuery] = useState('');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [selected, setSelected] = useState<RealEstateListing | null>(null);
  const [investAmount, setInvestAmount] = useState<number>(1000000);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [inquiredIds, setInquiredIds] = useState<string[]>([]);
  const [owned, setOwned] = useState<OwnedProperty[]>(() => { try { const v = JSON.parse(localStorage.getItem('ace_it_owned_v1') || '[]'); return Array.isArray(v) ? v.map((p: any) => ({ id: String(p.id || `owned-${Date.now()}`), registrationNo: String(p.registrationNo || ''), reraNo: String(p.reraNo || '') })) : []; } catch { return []; } });
  const [propertyReference, setPropertyReference] = useState({ registrationNo: '', reraNo: '' });
  useEffect(() => { try { localStorage.setItem('ace_it_owned_v1', JSON.stringify(owned)); } catch { onNotify?.('Could not save property references'); } }, [owned]);
  const saveOwned = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!propertyReference.registrationNo.trim() || !propertyReference.reraNo.trim()) return;
    setOwned((prev) => [{ ...propertyReference, id: `land-${Date.now()}` }, ...prev]);
    setPropertyReference({ registrationNo: '', reraNo: '' });
    onNotify?.('Property reference saved. Official registry and OTP verification are not connected yet.');
  };

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedIds));
    } catch {
      // ignore
    }
  }, [savedIds]);

  const toggleSave = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      onNotify?.(exists ? 'Removed from watchlist' : 'Watchlist property');
      return next;
    });
  };

  const handleInterest = (item: RealEstateListing) => {
    if (!inquiredIds.includes(item.id)) {
      setInquiredIds((prev) => [...prev, item.id]);
    }
    onNotify?.(`Interest registered for ${item.name}`);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = REAL_ESTATE_LISTINGS.filter((item) => {
      
      if (showSavedOnly && !savedIds.includes(item.id)) return false;
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.developer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });

    const copy = [...list];
    copy.sort((a, b) => {
      switch (sortBy) {
        case 'yield':
          return b.yieldPercent - a.yieldPercent || b.expectedRoi - a.expectedRoi;
        case 'roi':
          return b.expectedRoi - a.expectedRoi;
        case 'priceLow':
          return a.priceValue - b.priceValue;
        case 'priceHigh':
          return b.priceValue - a.priceValue;
        case 'name':
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });
    return copy;
  }, [category, query, sortBy, showSavedOnly, savedIds]);

  const estAnnualRent = selected
    ? Math.round((investAmount * selected.yieldPercent) / 100)
    : 0;
  const estMonthlyRent = Math.round(estAnnualRent / 12);
  const estFiveYearValue = selected
    ? Math.round(investAmount * Math.pow(1 + selected.expectedRoi / 100, 5))
    : 0;

  return (
    <div className="w-full h-full bg-[#FAF9F5] text-[#1C1917] flex flex-col overflow-hidden">
      {/* Simple, Clean Sticky Top Header */}
      <header className="shrink-0 bg-[#FAF9F5]/95 backdrop-blur-md border-b border-[#E7E5E0] px-4 sm:px-6 pt-[max(env(safe-area-inset-top,14px),14px)] pb-3">
        <div className="max-w-4xl mx-auto flex flex-col gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-4 rounded-xl bg-[linear-gradient(145deg,#FFFFFF,#E9E5D9_52%,#FFFFFF)] border border-white text-[#29251E] shadow-[0_7px_18px_rgba(41,37,30,0.12),inset_0_1px_0_rgba(255,255,255,1),inset_0_-2px_3px_rgba(120,113,98,0.14)] hover:brightness-105 active:scale-[0.98] inline-flex items-center gap-1.5 text-[13px] font-bold cursor-pointer transition-all shrink-0"
              aria-label="Back to assets"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Assets</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-[19px] sm:text-[21px] font-bold tracking-[-0.02em] leading-tight flex items-center gap-1.5 truncate">
                <Building2 className="w-5 h-5 text-[#78350F] shrink-0" />
                <span>Real Estate</span>
              </h1>
              <p className="text-[11.5px] text-[#78716C] truncate">
                {REAL_ESTATE_LISTINGS.length} curated properties · India
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full">
          <button
            type="button"
            onClick={onBack}
            className="h-11 px-4 rounded-2xl bg-white border border-[#E5E7EB] text-[#344054] shadow-[0_5px_16px_rgba(15,23,42,0.06),inset_0_1px_0_white] inline-flex items-center justify-center gap-2 text-[12.5px] font-bold cursor-pointer active:scale-[0.98] transition-all"
          >
            <ArrowLeft className="w-4 h-4" /> Assets
          </button>
          <button
            type="button"
            onClick={() => setShowSavedOnly((s) => !s)}
            className={`h-11 px-4 rounded-2xl text-[12.5px] font-bold inline-flex items-center justify-center gap-2 border cursor-pointer transition-all shadow-[0_7px_18px_rgba(41,37,30,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] ${
              showSavedOnly
                ? 'bg-gradient-to-br from-[#6B4C2A] via-[#8B6840] to-[#4D3824] text-white border-[#A78B65]'
                : 'bg-[linear-gradient(145deg,#FFFFFF,#E9E5D9_55%,#FFFFFF)] text-[#29251E] border-white hover:brightness-105'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${showSavedOnly ? 'fill-white' : ''}`} />
            <span className="tabular-nums">Watchlist ({savedIds.length})</span>
          </button>
          </div>
        </div>
      </header>

      {/* Scrollable Clean Workspace */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-4 pb-[max(env(safe-area-inset-bottom,24px),28px)]">
        <div className="max-w-4xl mx-auto space-y-4">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city, REIT, developer, or project..."
              className="w-full h-11 pl-10 pr-9 rounded-xl bg-white border border-[#E5E2DC] text-[13.5px] text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#78350F]/60 focus:ring-2 focus:ring-[#78350F]/10"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="w-7 h-7 rounded-full flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 text-[#78716C] hover:bg-black/5 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Clean Underline Category Tabs */}
          <div className="flex items-center gap-5 border-b border-[#E7E5E0] overflow-x-auto no-scrollbar">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`pb-2.5 text-[13.5px] font-semibold whitespace-nowrap border-b-2 cursor-pointer transition-colors ${
                    active
                      ? 'border-[#78350F] text-[#1C1917]'
                      : 'border-transparent text-[#78716C] hover:text-[#1C1917]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <>
          {/* Count + Sort Row */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] text-[#78716C] font-medium tabular-nums">
              {filtered.length} {filtered.length === 1 ? 'listing' : 'listings'}
            </span>
            <label className="inline-flex items-center gap-2 text-[12px] text-[#57534E]">
              <span className="font-medium">Sort</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as RealEstateSort)}
                className="h-9 rounded-lg bg-white border border-[#E5E2DC] px-2.5 text-[12.5px] font-semibold text-[#1C1917] focus:outline-none focus:border-[#78350F]/60 cursor-pointer"
              >
                <option value="yield">Highest Yield</option>
                <option value="roi">Highest Est. ROI</option>
                <option value="priceLow">Price: Low to High</option>
                <option value="priceHigh">Price: High to Low</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </label>
          </div>

          {/* Property Cards Grid */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E5E2DC] py-12 px-6 text-center space-y-2">
              <Building2 className="w-8 h-8 text-[#A8A29E] mx-auto" />
              <div className="text-[15px] font-semibold text-[#1C1917]">
                No matching properties
              </div>
              <p className="text-[12.5px] text-[#78716C]">
                Try clearing your search filter or switching categories.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filtered.map((item) => {
                const isSaved = savedIds.includes(item.id);
                const isInquired = inquiredIds.includes(item.id);
                return (
                  <article
                    key={item.id}
                    onClick={() => {
                      setSelected(item);
                      setInvestAmount(item.category === 'REITs' ? 250000 : 1000000);
                    }}
                    className="group rounded-2xl bg-white border border-[#E5E2DC] hover:border-[#C8BFB3] p-4 flex flex-col justify-between gap-4 cursor-pointer transition-all hover:shadow-[0_6px_24px_rgba(28,25,23,0.06)]"
                  >
                    {/* Header */}
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#78716C]">
                            <span style={{ color: item.accentColor }}>{item.category}</span>
                            <span>·</span>
                            <span>{item.status}</span>
                            {isInquired && (
                              <>
                                <span>·</span>
                                <span className="text-[#15803D]">Requested</span>
                              </>
                            )}
                          </div>
                          <h2 className="text-[16.5px] font-bold text-[#1C1917] leading-snug mt-1 group-hover:text-[#78350F] transition-colors">
                            {item.name}
                          </h2>
                          <div className="flex items-center gap-1 text-[12px] text-[#78716C] mt-0.5 truncate">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {item.location}, {item.city}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => toggleSave(item.id, e)}
                          className="w-9 h-9 rounded-xl hover:bg-[#F5F2EB] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          aria-label={isSaved ? 'Remove bookmark' : 'Save property'}
                        >
                          <Bookmark
                            className={`w-4.5 h-4.5 ${
                              isSaved
                                ? 'fill-[#78350F] text-[#78350F]'
                                : 'text-[#A8A29E]'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Clean Horizontal Metrics Rule */}
                    <div className="pt-3 border-t border-[#F0EDE8] grid grid-cols-3 gap-2">
                      <div>
                        <div className="text-[10.5px] font-medium text-[#78716C]">Price</div>
                        <div className="text-[14px] font-bold font-mono tabular-nums text-[#1C1917] mt-0.5">
                          {item.priceLabel}
                        </div>
                        <div className="text-[10px] text-[#A8A29E]">{item.unitLabel}</div>
                      </div>
                      <div>
                        <div className="text-[10.5px] font-medium text-[#78716C]">
                          {item.yieldPercent > 0 ? 'Rental Yield' : 'Appreciation'}
                        </div>
                        <div className="text-[14px] font-bold font-mono tabular-nums text-[#15803D] mt-0.5">
                          {item.yieldPercent > 0
                            ? `${item.yieldPercent.toFixed(1)}% / yr`
                            : 'Land Play'}
                        </div>
                        <div className="text-[10px] text-[#A8A29E]">
                          Est. ROI {item.expectedRoi.toFixed(1)}%
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10.5px] font-medium text-[#78716C]">Min Invest</div>
                        <div className="text-[14px] font-bold font-mono tabular-nums text-[#1C1917] mt-0.5">
                          {item.minInvest}
                        </div>
                        <div className="text-[10px] text-[#A8A29E]">
                          {formatArea(item.areaSqFt)}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
            </>
          <section className="sticky bottom-0 z-20 -mx-4 sm:-mx-6 mt-7 px-4 sm:px-6 pt-4 pb-3 border-t border-[#E7E5E0] bg-[#FAF9F5]/95 backdrop-blur-xl shadow-[0_-10px_26px_rgba(28,25,23,0.06)] space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0"><p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-[#8A5A35]">Your holdings</p><h2 className="text-[17px] font-bold">Physical Land</h2><p className="text-[10.5px] text-[#78716C]">Registration references only · verified details populate from authorised records.</p></div>
              <span className="text-[10px] font-bold text-[#8A5A35] bg-[#F1EADF] rounded-full px-2.5 py-1">{owned.length} saved</span>
            </div>
            <form onSubmit={saveOwned} className="rounded-2xl bg-white border border-[#E5E2DC] p-4 space-y-3 shadow-[0_5px_18px_rgba(41,37,30,0.05)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-[11px] font-semibold text-[#57534E]">Registration No.<input required value={propertyReference.registrationNo} onChange={(e)=>setPropertyReference((v)=>({...v,registrationNo:e.target.value}))} placeholder="Enter registration / deed no." className="mt-1 w-full h-10 rounded-lg border border-[#E5E2DC] px-3 text-[13px] outline-none focus:border-[#9A6B45]" /></label>
                <label className="text-[11px] font-semibold text-[#57534E]">RERA No.<input required value={propertyReference.reraNo} onChange={(e)=>setPropertyReference((v)=>({...v,reraNo:e.target.value}))} placeholder="Enter RERA registration no." className="mt-1 w-full h-10 rounded-lg border border-[#E5E2DC] px-3 text-[13px] outline-none focus:border-[#9A6B45]" /></label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10.5px] text-[#8A8175]">OTP and auto-fetch activate after state registry + SMS provider integration.</p><button type="submit" className="h-10 px-5 rounded-xl bg-gradient-to-br from-[#6B4C2A] via-[#8B6840] to-[#4D3824] text-white text-[12px] font-bold shadow-[0_5px_14px_rgba(107,76,42,0.2)]">Add land reference</button></div>
            </form>
            {owned.length ? <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{owned.map((p)=><article key={p.id} className="rounded-2xl bg-white border border-[#E5E2DC] p-4 space-y-2"><div className="flex items-center justify-between"><span className="text-[10px] font-extrabold uppercase tracking-wider text-[#8A5A35]">Physical land</span><span className="text-[9px] font-bold rounded-full bg-amber-50 text-amber-700 px-2 py-1">Verification pending</span></div><div className="text-[11px] text-[#A8A29E]">Registration No.</div><div className="text-[13px] font-bold break-all">{p.registrationNo}</div><div className="text-[11px] text-[#A8A29E]">RERA No.</div><div className="text-[13px] font-semibold break-all">{p.reraNo}</div><p className="text-[10px] text-[#8A8175] pt-2 border-t border-[#F0EDE8]">Property details will populate after official verification is connected.</p></article>)}</div> : <div className="rounded-2xl border border-dashed border-[#D6D0C7] p-6 text-center text-[12px] text-[#78716C]">Your physical land references will appear here.</div>}
          </section>
        </div>
      </div>

      {/* Simple Property Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] max-h-[90dvh] rounded-t-[28px] sm:rounded-[24px] bg-white text-[#1C1917] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 pt-4 pb-3 border-b border-[#F0EDE8] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold" style={{ color: selected.accentColor }}>
                  {selected.category} · {selected.status} · {selected.reraOrTicker}
                </div>
                <h2 className="text-[19px] font-bold text-[#1C1917] leading-snug mt-0.5">
                  {selected.name}
                </h2>
                <div className="flex items-center gap-1 text-[12px] text-[#78716C] mt-0.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {selected.location}, {selected.city}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="w-9 h-9 rounded-full hover:bg-black/5 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Close property details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Key Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4 border-b border-[#F0EDE8]">
                <div>
                  <div className="text-[11px] text-[#78716C]">Price</div>
                  <div className="text-[15px] font-bold font-mono tabular-nums mt-0.5">
                    {selected.priceLabel}
                  </div>
                  <div className="text-[10px] text-[#A8A29E]">{selected.unitLabel}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#78716C]">Yield</div>
                  <div className="text-[15px] font-bold font-mono tabular-nums text-[#15803D] mt-0.5">
                    {selected.yieldPercent > 0 ? `${selected.yieldPercent.toFixed(1)}%` : '—'}
                  </div>
                  <div className="text-[10px] text-[#A8A29E]">Annual dist.</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#78716C]">Est. ROI</div>
                  <div className="text-[15px] font-bold font-mono tabular-nums mt-0.5">
                    {selected.expectedRoi.toFixed(1)}%
                  </div>
                  <div className="text-[10px] text-[#A8A29E]">5Y projected</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#78716C]">Min Ticket</div>
                  <div className="text-[15px] font-bold font-mono tabular-nums mt-0.5">
                    {selected.minInvest}
                  </div>
                  <div className="text-[10px] text-[#A8A29E]">{selected.occupancy ?? 'Freehold'}</div>
                </div>
              </div>

              {/* Quick Yield & 5Y Return Estimator */}
              <div className="rounded-2xl bg-[#FAF9F5] border border-[#E7E5E0] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-bold text-[#1C1917] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#78350F]" />
                    Return Estimator
                  </span>
                  <span className="text-[13px] font-bold font-mono tabular-nums text-[#78350F]">
                    ₹{(investAmount / 100000).toFixed(investAmount % 100000 === 0 ? 0 : 1)} Lakh
                  </span>
                </div>
                <input
                  type="range"
                  min={100000}
                  max={10000000}
                  step={100000}
                  value={investAmount}
                  onChange={(e) => setInvestAmount(Number(e.target.value))}
                  className="w-full accent-[#78350F] cursor-pointer"
                />
                <div className="grid grid-cols-3 gap-2 pt-1 text-[12px]">
                  <div>
                    <div className="text-[#78716C] text-[10.5px]">Monthly Rent</div>
                    <div className="font-bold font-mono tabular-nums">
                      ₹{estMonthlyRent.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#78716C] text-[10.5px]">Yearly Income</div>
                    <div className="font-bold font-mono tabular-nums">
                      ₹{estAnnualRent.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[#78716C] text-[10.5px]">5Y Est. Value</div>
                    <div className="font-bold font-mono tabular-nums text-[#15803D]">
                      ₹{(estFiveYearValue / 100000).toFixed(1)}L
                    </div>
                  </div>
                </div>
              </div>

              {/* Property Details & Highlights */}
              <div className="space-y-2">
                <div className="text-[12.5px] font-bold text-[#1C1917]">
                  Developer: <span className="font-medium text-[#57534E]">{selected.developer}</span>
                </div>
                <div className="text-[12.5px] font-bold text-[#1C1917]">Highlights</div>
                <ul className="space-y-1.5">
                  {selected.highlights.map((h) => (
                    <li key={h} className="text-[12.5px] text-[#57534E] flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Footer CTA */}
            <div className="px-5 py-3.5 border-t border-[#F0EDE8] flex items-center gap-2.5 shrink-0 pb-[max(env(safe-area-inset-bottom,14px),14px)]">
              <button
                type="button"
                onClick={(e) => toggleSave(selected.id, e)}
                className="h-11 px-4 rounded-xl border border-[#E5E2DC] text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-[#FAF9F5] cursor-pointer"
              >
                <Bookmark
                  className={`w-4 h-4 ${
                    savedIds.includes(selected.id)
                      ? 'fill-[#78350F] text-[#78350F]'
                      : 'text-[#78716C]'
                  }`}
                />
                <span>{savedIds.includes(selected.id) ? 'Saved' : 'Save'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleInterest(selected)}
                className={`flex-1 h-11 rounded-xl text-[13.5px] font-bold cursor-pointer transition-colors ${
                  inquiredIds.includes(selected.id)
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#1C1917] hover:bg-[#292524] text-white'
                }`}
              >
                {inquiredIds.includes(selected.id)
                  ? 'Interest Registered'
                  : 'Express Interest'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
