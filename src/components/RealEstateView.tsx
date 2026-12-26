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

const CATEGORIES: ('All' | 'Owned' | RealEstateCategory)[] = [
  'All',
  'REITs',
  'Commercial',
  'Residential',
  'Plots',
  'Fractional',
  'Owned',
];

type RealEstateSort = 'yield' | 'roi' | 'priceLow' | 'priceHigh' | 'name';

interface OwnedProperty { id: string; name: string; type: string; address: string; registrationNo: string; reraNo: string; purchaseDate: string; purchasePrice: string; area: string; ownership: string; }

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
  const [owned, setOwned] = useState<OwnedProperty[]>(() => { try { const v = JSON.parse(localStorage.getItem('ace_it_owned_v1') || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } });
  const [form, setForm] = useState({ name: '', type: 'Apartment', address: '', registrationNo: '', reraNo: '', purchaseDate: '', purchasePrice: '', area: '', ownership: 'Sole' });
  const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => { try { localStorage.setItem('ace_it_owned_v1', JSON.stringify(owned)); } catch { onNotify?.('Could not save owned property details'); } }, [owned]);
  const saveOwned = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const item = { ...form, id: editingId || `owned-${Date.now()}` }; setOwned((prev) => editingId ? prev.map((p) => p.id === editingId ? item : p) : [item, ...prev]); setForm({ name: '', type: 'Apartment', address: '', registrationNo: '', reraNo: '', purchaseDate: '', purchasePrice: '', area: '', ownership: 'Sole' }); setEditingId(null); onNotify?.('Owned property saved'); };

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
      onNotify?.(exists ? 'Removed from saved properties' : 'Saved property');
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
      if (category === 'Owned') return false;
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
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-3 rounded-xl bg-white border border-[#E5E2DC] text-[#1C1917] hover:bg-[#F5F2EB] active:scale-[0.98] inline-flex items-center gap-1.5 text-[13px] font-semibold cursor-pointer transition-all shrink-0"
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

          <button
            type="button"
            onClick={() => setShowSavedOnly((s) => !s)}
            className={`h-10 px-3.5 rounded-xl text-[12.5px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors shrink-0 ${
              showSavedOnly
                ? 'bg-[#78350F] text-white border-[#78350F]'
                : 'bg-white text-[#1C1917] border-[#E5E2DC] hover:bg-[#F5F2EB]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${showSavedOnly ? 'fill-white' : ''}`} />
            <span className="tabular-nums">Saved ({savedIds.length})</span>
          </button>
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

          {category === 'Owned' ? (
            <section className="space-y-4">
              <div><h2 className="text-[18px] font-bold">My owned properties</h2><p className="text-[12px] text-[#78716C]">Enter your purchase and registration details here. No separate section is needed.</p></div>
              <form onSubmit={saveOwned} className="rounded-2xl bg-white border border-[#E5E2DC] p-4 space-y-3">
                <h3 className="text-[14px] font-bold">{editingId ? 'Edit property' : 'Add purchased property'}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {([['name','Property name','text'],['address','Full property address','text'],['registrationNo','Registration / deed number','text'],['reraNo','RERA number (if applicable)','text'],['purchaseDate','Purchase date','date'],['purchasePrice','Purchase price (₹)','number'],['area','Area (sq. ft.)','text']] as const).map(([key,label,type]) => <label key={key} className="text-[11px] font-semibold text-[#57534E]">{label}<input type={type} required={key==='name'||key==='address'||key==='registrationNo'} value={form[key]} onChange={(e)=>setForm((f)=>({...f,[key]:e.target.value}))} className="mt-1 w-full h-10 rounded-lg border border-[#E5E2DC] px-3 text-[13px] outline-none focus:border-[#9A6B45]" /></label>)}
                  <label className="text-[11px] font-semibold text-[#57534E]">Property type<select value={form.type} onChange={(e)=>setForm((f)=>({...f,type:e.target.value}))} className="mt-1 w-full h-10 rounded-lg border border-[#E5E2DC] px-3 bg-white text-[13px]"><option>Apartment</option><option>Independent house</option><option>Plot / Land</option><option>Commercial</option><option>Other</option></select></label>
                  <label className="text-[11px] font-semibold text-[#57534E]">Ownership<select value={form.ownership} onChange={(e)=>setForm((f)=>({...f,ownership:e.target.value}))} className="mt-1 w-full h-10 rounded-lg border border-[#E5E2DC] px-3 bg-white text-[13px]"><option>Sole</option><option>Joint</option><option>Co-owned</option></select></label>
                </div>
                <div className="flex justify-end"><button type="submit" className="h-10 px-5 rounded-xl bg-[#78350F] text-white text-[12px] font-bold">{editingId ? 'Save changes' : 'Add to Owned'}</button></div>
              </form>
              {owned.length ? <div className="space-y-3">{owned.map((p)=><article key={p.id} className="rounded-2xl bg-white border border-[#E5E2DC] p-4 space-y-2"><div className="flex justify-between gap-2"><div><div className="text-[10px] font-bold uppercase tracking-wider text-[#8A5A35]">{p.type} · {p.ownership}</div><h3 className="font-bold text-[15px] mt-1">{p.name}</h3><p className="text-[11.5px] text-[#78716C]">{p.address}</p></div><button type="button" onClick={()=>{setForm({name:p.name,type:p.type,address:p.address,registrationNo:p.registrationNo,reraNo:p.reraNo,purchaseDate:p.purchaseDate,purchasePrice:p.purchasePrice,area:p.area,ownership:p.ownership});setEditingId(p.id);}} className="text-[11px] font-bold text-[#8A5A35]">Edit</button></div><div className="grid grid-cols-2 sm:grid-cols-3 gap-2 border-t border-[#F0EDE8] pt-3 text-[11px]"><div><span className="text-[#A8A29E]">Registration no.</span><div className="font-semibold break-all">{p.registrationNo}</div></div><div><span className="text-[#A8A29E]">RERA no.</span><div className="font-semibold break-all">{p.reraNo||'—'}</div></div><div><span className="text-[#A8A29E]">Purchase date</span><div className="font-semibold">{p.purchaseDate||'—'}</div></div><div><span className="text-[#A8A29E]">Purchase price</span><div className="font-semibold">{p.purchasePrice ? `₹${Number(p.purchasePrice).toLocaleString('en-IN')}` : '—'}</div></div><div><span className="text-[#A8A29E]">Area</span><div className="font-semibold">{p.area ? `${p.area} sq. ft.` : '—'}</div></div></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-[#D6D0C7] p-8 text-center text-[12px] text-[#78716C]">No owned properties added yet.</div>}
            </section>
          ) : (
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
          )}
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
