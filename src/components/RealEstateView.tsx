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
  landFormRequest?: number;
  destination?: string;
  historyIds?: string[];
  onViewed?: (id:string)=>void;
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

interface OwnedProperty { id: string; listingId?: string; name: string; category?: RealEstateCategory; location?: string; city?: string; quantity?: number; averagePrice: number; totalValue?: number; registrationNo?: string; reraNo?: string; units?: string; }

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
  landFormRequest = 0, destination='all', historyIds=[], onViewed,
}) => {
  const [category, setCategory] = useState<'All' | RealEstateCategory>(CATEGORIES.find(c=>c===destination) ?? 'All');
  const [sortBy, setSortBy] = useState<RealEstateSort>('yield');
  const [query, setQuery] = useState('');
  const showSavedOnly=destination==="watchlist";
  const [selected, setSelected] = useState<RealEstateListing | null>(()=>REAL_ESTATE_LISTINGS.find(p=>p.id===destination)??null);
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
  const [owned, setOwned] = useState<OwnedProperty[]>(() => { try { const v = JSON.parse(localStorage.getItem('ace_it_owned_v1') || '[]'); return Array.isArray(v) ? v.map((p: any) => ({ id: String(p.id || `owned-${Date.now()}`), listingId: p.listingId, name: String(p.name || ''), category: p.category, location: p.location, city: p.city, quantity: Number(p.quantity || p.units || 1), averagePrice: Number(p.averagePrice || 0), totalValue: Number(p.totalValue || 0), registrationNo: p.registrationNo, reraNo: p.reraNo, units: p.units })) : []; } catch { return []; } });
  useEffect(() => { try { localStorage.setItem('ace_it_owned_v1', JSON.stringify(owned)); } catch { onNotify?.('Could not save holdings'); } }, [owned]);
  const [showLandForm, setShowLandForm] = useState(destination==="physicalLand");
  useEffect(() => { if (landFormRequest > 0) setShowLandForm(true); }, [landFormRequest]);
  const [sellTarget, setSellTarget] = useState<OwnedProperty | null>(null);
  const [sellQuantity, setSellQuantity] = useState('1');
  const confirmSell = () => {
    if (!sellTarget) return;
    const held = Math.max(1, Number(sellTarget.quantity || 1));
    const qty = Number(sellQuantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > held) { onNotify?.('Enter a valid quantity to sell.'); return; }
    setOwned((prev) => prev.flatMap((p) => {
      if (p.id !== sellTarget.id) return [p];
      const remaining = held - qty;
      if (remaining === 0) return [];
      return [{ ...p, quantity: remaining, totalValue: (p.totalValue || 0) * remaining / held }];
    }));
    setSellTarget(null); setSellQuantity('1');
    onNotify?.(qty === held ? `${sellTarget.name} removed from holdings (demo sale).` : `${qty} unit(s) sold from ${sellTarget.name} (demo portfolio).`);
  };
  const [landForm, setLandForm] = useState({ name: '', registrationNo: '', reraNo: '', mobile: '', area: '', location: '', city: '', value: '' });
  const addPhysicalLand = () => {
    if (!landForm.name.trim() || !landForm.registrationNo.trim() || !landForm.mobile.trim()) { onNotify?.('Enter property name, registration number and registered mobile.'); return; }
    const amount = Number(landForm.value || 0);
    setOwned((prev) => [{ id: `land-${Date.now()}`, name: landForm.name.trim(), category: 'Plots', location: landForm.location.trim() || 'Location pending', city: landForm.city.trim(), quantity: 1, averagePrice: amount, totalValue: amount, registrationNo: landForm.registrationNo.trim(), reraNo: landForm.reraNo.trim(), units: landForm.area.trim() || 'Physical land' }, ...prev]);
    setLandForm({ name: '', registrationNo: '', reraNo: '', mobile: '', area: '', location: '', city: '', value: '' });
    setShowLandForm(false);
    onNotify?.('Physical land added to My Holdings. Registry auto-fetch / SMS OTP requires official API connection.');
  };
  const buySelected = () => {
    if (!selected) return;
    const quantity = selected.category === 'REITs' ? Math.max(1, Math.floor(investAmount / selected.priceValue)) : 1;
    const averagePrice = selected.category === 'REITs' ? selected.priceValue : investAmount;
    const totalValue = selected.category === 'REITs' ? quantity * averagePrice : investAmount;
    setOwned((prev) => {
      const existing = prev.find((item) => item.listingId === selected.id);
      if (existing) return prev.map((item) => item.id === existing.id ? { ...item, quantity: (item.quantity || 0) + quantity, totalValue: (item.totalValue || 0) + totalValue, averagePrice: ((item.totalValue || 0) + totalValue) / ((item.quantity || 0) + quantity) } : item);
      return [{ id: `holding-${Date.now()}`, listingId: selected.id, name: selected.name, category: selected.category, location: selected.location, city: selected.city, quantity, averagePrice, totalValue }, ...prev];
    });
    setSelected(null);
    onNotify?.(`${selected.name} added to your holdings (demo portfolio).`);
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

  useEffect(()=>{
    const item=REAL_ESTATE_LISTINGS.find(p=>p.id===destination);
    if(item){setSelected(item); setInvestAmount(item.category==='REITs'?250000:1000000)}
  },[destination]);
  useEffect(()=>{if(selected) onViewed?.(selected.id)},[selected]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = REAL_ESTATE_LISTINGS.filter((item) => {
      
      if(destination==="recentlyviewed" && !historyIds.includes(item.id)) return false;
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
    if(destination==='recentlyviewed')copy.sort((a,b)=>historyIds.indexOf(a.id)-historyIds.indexOf(b.id));
    return copy;
  }, [category, query, sortBy, showSavedOnly, savedIds, destination, historyIds]);

  const estAnnualRent = selected
    ? Math.round((investAmount * selected.yieldPercent) / 100)
    : 0;
  const estMonthlyRent = Math.round(estAnnualRent / 12);
  const estFiveYearValue = selected
    ? Math.round(investAmount * Math.pow(1 + selected.expectedRoi / 100, 5))
    : 0;

  const direct=REAL_ESTATE_LISTINGS.some(p=>p.id===destination);
  const closeDetails=()=>direct?onBack():setSelected(null);
  const browsing=destination==='explore' && category==='All';
  const title=({explore:category==='All'?'Explore':category,watchlist:'Watchlist',positions:'Holdings',recentlyviewed:'Recently viewed',search:'Search',screener:'Property Screener',yield:'Highest rental yield',allstocks:'Listings'} as Record<string,string>)[destination]||destination;
  const goBack=()=>destination==='explore'&&category!=='All'?setCategory('All'):onBack();
  useEffect(()=>{if((direct&&!selected)||(destination==='physicalLand'&&!showLandForm))onBack()},[selected,showLandForm,direct,destination]);
  return (
  <div className="estate-page relative h-full min-h-0 flex flex-col bg-white text-[#1C1917] overflow-hidden">
<style>{`
.estate-page{container-type:inline-size;overflow-wrap:anywhere}
.estate-page :is(article,article div,header h1,label,input,select,.estate-metrics>div){min-width:0}
.estate-page :is(input,select){max-width:100%}
.estate-page button{line-height:1.3;max-width:100%;text-wrap:pretty}
.estate-page button svg{flex-shrink:0}
.estate-page .estate-actions{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.45fr);gap:8px;padding:12px 16px max(12px,env(safe-area-inset-bottom));background:white}
.estate-page .estate-actions button{display:flex;align-items:center;justify-content:center;text-align:center;min-width:0;min-height:44px;height:auto;padding:10px 8px;white-space:normal}
.estate-actions button:last-child{grid-column:1/-1}
.estate-page .estate-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,106px),1fr));gap:12px 8px}
.estate-page .estate-metrics>div{text-align:left}
.estate-page .estate-metrics .tabular-nums{font-family:inherit;font-size:13px;line-height:1.4}
@container (max-width:365px){
.estate-page .estate-metrics{grid-template-columns:1fr}
.estate-page .estate-metrics>div{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:3px 10px}
.estate-page .estate-metrics>div>:nth-child(3){flex-basis:100%}
.estate-page article{padding:12px}}
@container (min-width:500px){.estate-page .estate-actions{grid-template-columns:1fr 1.4fr 1.9fr}.estate-page .estate-actions button:last-child{grid-column:auto}}
@media(max-height:520px){.estate-page .estate-actions{padding-block:6px}.estate-page .estate-actions button{min-height:34px;padding-block:5px}}
`}</style>
    {!selected&&!showLandForm&&!sellTarget&&!direct&&destination!=='physicalLand'&&<>
    <header className="shrink-0 flex items-center justify-between border-b px-4 py-3"><h1 className="font-bold text-lg">{title}</h1><button type="button" className="p-2 text-xs font-semibold" onClick={goBack}>Back</button></header>
    {destination==='positions'?(
      <section className="flex-1 min-h-0 overflow-y-auto z-30 w-full px-4 sm:px-7 lg:px-10 pt-3 pb-[max(env(safe-area-inset-bottom,10px),10px)] border-t border-[#E7E5E0] bg-white/95 backdrop-blur-2xl shadow-[0_-12px_30px_rgba(28,25,23,0.08)]">
        <div className="max-w-[1440px] mx-auto">
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <div className="min-w-0 flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E8F3EE] text-[#176B4D] flex items-center justify-center"><Building2 className="w-4.5 h-4.5" /></div>
              <div className="min-w-0"><p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-[#718078]">Portfolio</p><h2 className="text-[15px] font-bold leading-tight text-[#202923]">My Holdings <span className="text-[11px] font-semibold text-[#8A938D]">· {owned.length} assets</span></h2></div>

</div>
          </div>
{owned.length ? (
<PropertyRail label="Holdings">
              {owned.map((p) => (
                <article key={p.id} className="min-w-0 rounded-xl bg-[#FAFCFA] border border-[#E3EAE5] px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#39765B]">{p.category || 'Property'}</span>
                    <span className="text-[9px] font-bold rounded-full bg-[#E8F3EE] text-[#176B4D] px-2 py-1">Owned</span>
                    <button type="button" onClick={() => { setSellTarget(p); setSellQuantity(String(Math.max(1, Number(p.quantity || 1)))); }} className="text-[10px] font-bold rounded-lg border border-[#E7C9C5] bg-white text-[#B42318] px-3 py-2 hover:bg-[#FFF5F4]">Sell</button>
                  </div>
                  <div className="mt-1 text-[12px] font-bold text-[#252D28] whitespace-normal break-words">{p.name}</div>
                  <div className="mt-0.5 text-[10px] text-[#7C8780] whitespace-normal break-words">{p.location ? `${p.location}, ${p.city || ''}` : 'Real estate investment'}</div>
                  <div className="mt-2 estate-metrics border-t border-[#E8EEE9] pt-2">
                    <div><div className="text-[8px] text-[#89938C]">Quantity</div><div className="text-[11px] font-bold tabular-nums">{p.quantity || 1}</div></div>
                    <div><div className="text-[8px] text-[#89938C]">Avg. buy</div><div className="text-[11px] font-bold tabular-nums">₹{(p.averagePrice || 0).toLocaleString('en-IN',{maximumFractionDigits:2})}</div></div>
                    <div><div className="text-[8px] text-[#89938C]">Invested</div><div className="text-[11px] font-bold tabular-nums">₹{(p.totalValue || 0).toLocaleString('en-IN',{maximumFractionDigits:0})}</div></div>
                  </div>
                </article>
              ))}
</PropertyRail>
          ) : (
            <div className="rounded-xl border border-dashed border-[#D8E2DB] bg-[#FAFCFA] px-4 py-3 text-[11px] text-[#7A847D]">No holdings yet. Buy any listed asset and it will appear here automatically.</div>
          )}
        </div>
      </section>
    ):browsing?(
<div className="overflow-y-auto px-4 py-4"><PropertyRail label="Explore categories" compact>{CATEGORIES.slice(1).map(cat=><button key={cat} type="button" onClick={()=>setCategory(cat)} className="flex flex-col items-start justify-center rounded-2xl border border-emerald-900/15 bg-[#FAFCFA] p-4 gap-2 text-left hover:border-emerald-700"><Building2 className="w-5 h-5 text-emerald-700"/><span className="font-semibold text-sm">{cat}</span><span className="text-xs text-gray-500">{REAL_ESTATE_LISTINGS.filter(p=>p.category===cat).length} listings ›</span></button>)}</PropertyRail></div>
    ):(
    <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
      {['search','screener'].includes(destination)&&<>
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus={destination==="search"} placeholder="Search city, REIT, developer, or project..."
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

      </>}
      {['allstocks','screener'].includes(destination)&&<>
          {/* Clean Underline Category Tabs */}
          <div className="flex items-center gap-5 border-b border-[#E7E5E0] overflow-x-auto snap-x">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 pb-2.5 text-[13.5px] font-semibold whitespace-nowrap border-b-2 cursor-pointer transition-colors ${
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
      </>}
      {destination==='search'&&!query.trim()?null:<>
          {/* Count + Sort Row */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] text-[#78716C] font-medium tabular-nums">
              {filtered.length} {filtered.length === 1 ? 'listing' : 'listings'}
            </span>
            {!['recentlyviewed','yield'].includes(destination)&&<label className="inline-flex items-center gap-2 text-[12px] text-[#57534E]">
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
            </label>}
          </div>

          {/* Property Cards Grid */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E5E2DC] py-12 px-6 text-center space-y-2">
              <Building2 className="w-8 h-8 text-[#A8A29E] mx-auto" />
              <div className="text-[15px] font-semibold text-[#1C1917]">
                {showSavedOnly?'No saved properties yet':destination==='recentlyviewed'?'No recently viewed properties':'No matching properties'}
              </div>
              <p className="text-[12.5px] text-[#78716C]">
                {showSavedOnly?'Bookmark a property to see it here.':destination==='recentlyviewed'?'Open a property to see it here.':'Try a different search or category.'}
              </p>
            </div>
          ) : (
<PropertyRail label="Properties" key={JSON.stringify([category,query,sortBy])}>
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
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#78716C]">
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
                          <div className="flex items-center gap-1 text-[12px] text-[#78716C] mt-0.5 whitespace-normal break-words">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span className="whitespace-normal break-words">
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
                    <div className="pt-3 border-t border-[#F0EDE8] estate-metrics">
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
</PropertyRail>
          )}
      </>}
    </div>)}</>}
      {sellTarget && (
        <div className="absolute inset-0 z-[70] bg-white flex items-start justify-center overflow-y-auto" onClick={() => setSellTarget(null)}>
          <div className="w-full max-w-[400px] rounded-t-[22px] sm:rounded-[22px] bg-white p-5 shadow-none" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#B42318]">Portfolio action</p><h3 className="text-[18px] font-bold mt-1">Sell holding</h3><p className="text-[12px] text-[#78716C] mt-1">{sellTarget.name}</p></div><button type="button" onClick={() => setSellTarget(null)} className="shrink-0 w-8 h-8 rounded-full hover:bg-[#F5F5F4] flex items-center justify-center"><X className="w-4 h-4"/></button></div>
            <div className="mt-4"><label className="text-[11px] font-semibold text-[#57534E]">Quantity to sell (held: {Math.max(1, Number(sellTarget.quantity || 1))})</label><input type="number" min="1" max={Math.max(1, Number(sellTarget.quantity || 1))} step="1" value={sellQuantity} onChange={(e) => setSellQuantity(e.target.value)} className="mt-1 w-full h-11 rounded-lg border border-[#E7E5E0] px-3 text-[13px] outline-none focus:border-[#B42318]"/></div>
            <p className="mt-3 rounded-lg bg-[#FFF7F6] p-3 text-[10.5px] leading-relaxed text-[#8D514B]">This updates your demo holdings only. It does not place a real property or market sell order.</p>
            <div className="mt-4 flex gap-2"><button type="button" onClick={() => setSellTarget(null)} className="flex-1 min-h-11 px-2 py-2 rounded-lg border border-[#E7E5E0] text-[12px] font-semibold">Cancel</button><button type="button" onClick={confirmSell} className="flex-1 min-h-11 px-2 py-2 rounded-lg bg-[#B42318] text-white text-[12px] font-bold hover:bg-[#912018]">Confirm Sell</button></div>
          </div>
        </div>
      )}
      {showLandForm && (
        <div className="absolute inset-0 z-[60] bg-white flex items-start justify-center overflow-y-auto" onClick={() => setShowLandForm(false)}>
          <div className="w-full max-w-[540px] h-full max-h-full overflow-y-auto rounded-t-[24px] sm:rounded-[22px] bg-white p-5 shadow-none" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#176B4D]">My Holdings</p><h3 className="text-[19px] font-bold mt-1">Add Physical Land</h3><p className="text-[11px] text-[#78716C] mt-1">Enter registry identifiers to attach the land record.</p></div><button type="button" onClick={() => setShowLandForm(false)} className="shrink-0 w-8 h-8 rounded-full hover:bg-[#F5F5F4] flex items-center justify-center"><X className="w-4 h-4"/></button></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {([{key:'name',label:'Property / Land name',placeholder:'Name on registered deed'},{key:'registrationNo',label:'Registration / Deed number',placeholder:'Registration number'},{key:'reraNo',label:'RERA number (if applicable)',placeholder:'RERA ID'},{key:'mobile',label:'Registered mobile number',placeholder:'10-digit mobile'},{key:'area',label:'Land area',placeholder:'e.g. 2,400 sq.ft'},{key:'location',label:'Address / locality',placeholder:'Village, ward, locality'},{key:'city',label:'City / District',placeholder:'District, State'},{key:'value',label:'Purchase value (₹)',placeholder:'0'}] as const).map((f) => <label key={f.key} className="block"><span className="text-[11px] font-semibold text-[#57534E]">{f.label}</span><input value={landForm[f.key]} onChange={(e) => setLandForm((p) => ({...p,[f.key]:e.target.value}))} placeholder={f.placeholder} inputMode={f.key==='mobile'||f.key==='value'?'numeric':'text'} className="mt-1 w-full h-10 rounded-lg border border-[#E7E5E0] px-3 text-[12px] outline-none focus:border-[#176B4D]"/></label>)}
            </div>
            <div className="mt-4 rounded-xl bg-[#F7F8F5] border border-[#E7EAE4] p-3"><p className="text-[11px] font-semibold text-[#34443A]">Registry verification & auto-fill</p><p className="text-[10.5px] leading-relaxed text-[#737D75] mt-1">The app can store these details now. Sending an OTP to the registered mobile and fetching deed / RERA records automatically needs an authorised land-record or RERA API and an SMS OTP provider. Those services are not connected yet, so this form will not claim to verify ownership.</p></div>
            <button type="button" onClick={addPhysicalLand} className="mt-4 w-full min-h-11 px-3 py-3 rounded-xl bg-[#176B4D] hover:bg-[#12583F] text-white text-[13px] font-bold">Add land to Holdings</button>
          </div>
        </div>
      )}
      {/* Simple Property Detail Modal */}
      {selected && (
        <div
          className="absolute inset-0 z-50 flex items-start justify-center bg-white"
          onClick={closeDetails}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] h-full max-h-full rounded-t-[28px] sm:rounded-[24px] bg-white text-[#1C1917] shadow-none flex flex-col overflow-hidden"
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
                onClick={closeDetails}
                className="w-9 h-9 rounded-full hover:bg-black/5 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Close property details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto min-h-0 px-4 py-4 space-y-5">
              {/* Key Metrics */}
              <div className="grid grid-cols-2 gap-3 pb-4 border-b border-[#F0EDE8]">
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
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                <div className="estate-metrics pt-1 text-[12px]">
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
<div className="estate-actions border-t border-[#F0EDE8] shrink-0">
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
                className={`h-11 px-4 rounded-xl text-[12px] font-semibold cursor-pointer transition-colors ${
                  inquiredIds.includes(selected.id) ? 'bg-[#E8F3EE] text-[#176B4D]' : 'bg-[#F4F5F2] text-[#46534A]'
                }`}
              >
                {inquiredIds.includes(selected.id) ? 'Interest Saved' : 'Express Interest'}
              </button>
              <button
                type="button"
                onClick={buySelected}
                className="flex-1 h-11 rounded-xl text-[13.5px] font-bold cursor-pointer bg-[#176B4D] hover:bg-[#12583F] text-white transition-colors"
              >
                Buy & Add to Holdings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


function PropertyRail({children,label,compact=false}:{children:React.ReactNode;label:string;compact?:boolean}){
 const ref=React.useRef<HTMLDivElement>(null);
 const [edges,setEdges]=useState({left:false,right:false});
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  const sync=()=>setEdges({left:el.scrollLeft>2,right:el.scrollLeft+el.clientWidth<el.scrollWidth-2});
  const observer=new ResizeObserver(sync);observer.observe(el);sync();
  el.addEventListener('scroll',sync,{passive:true});
  return ()=>{observer.disconnect();el.removeEventListener('scroll',sync)};
 },[React.Children.count(children)]);
 const slide=(dir:number)=>{const el=ref.current;if(el)el.scrollBy({left:dir*((el.firstElementChild?.getBoundingClientRect().width||el.clientWidth)+12),behavior:'smooth'})};
 return <div className="w-full min-w-0">
 <div ref={ref} role="region" aria-label={label} tabIndex={0}
 onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();slide(e.key==='ArrowLeft'?-1:1)}}}
 className="grid grid-flow-col gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory pb-2 [&>*]:snap-start [&>*]:min-w-0"
 style={{gridAutoColumns:React.Children.count(children)===1?'min(100%,420px)':compact?'min(148px, 46%)':'min(380px, 91%)',scrollbarWidth:'thin',scrollbarColor:'#92ad9f transparent'}}>
 {children}
 </div>
 {(edges.left||edges.right)&&<div className="flex justify-end items-center gap-2 mt-2">
 {[-1,1].map(dir=><button key={dir} type="button" aria-label={(dir<0?'Previous ':'Next ')+label} disabled={dir<0?!edges.left:!edges.right} onClick={()=>slide(dir)} className="rounded-full border border-emerald-900/20 size-10 text-lg text-emerald-900 disabled:opacity-30">{dir<0?'←':'→'}</button>)}
 </div>}
 </div>
}