import type { CandlePoint, Instrument } from '../types/trading';

export interface LiveQuote {
  symbol: string;
  price: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  change: number;
  changePercent: number;
  volume: number;
  currency: string;
  exchange: string;
  marketState: string;
  timestamp: number;
}

export interface RemoteSearchResult {
  yahooSymbol: string;
  symbol: string;
  name: string;
  exchange: string;
  quoteType: string;
}

const INDEX_YAHOO_MAP: Record<string, string> = {
  'idx-nifty50': '^NSEI',
  'idx-sensex': '^BSESN',
  'idx-banknifty': '^NSEBANK',
  'idx-finnifty': 'NIFTY_FIN_SERVICE.NS',
  'idx-midcap': 'NIFTY_MID_SELECT.NS',
  'idx-sp500': '^GSPC',
  'idx-nasdaq': '^IXIC',
  'idx-dowjones': '^DJI',
  'idx-russell': '^RUT',
  'idx-vix': '^VIX',
};

const SPECIAL_YAHOO_MAP: Record<string, string> = {
  'stk-hdfc': 'HDFCLIFE.NS',
  'cry-btc': 'BTC-USD',
  'cry-eth': 'ETH-USD',
  'cry-sol': 'SOL-USD',
  'cry-bnb': 'BNB-USD',
  'cry-xrp': 'XRP-USD',
  'cry-doge': 'DOGE-USD',
  'cry-ada': 'ADA-USD',
  'cry-avax': 'AVAX-USD',
  'cry-link': 'LINK-USD',
  'cmd-gold': 'GC=F',
  'cmd-crude': 'CL=F',
  'cmd-silver': 'SI=F',
  'cmd-natgas': 'NG=F',
  'mf-niftybees': 'NIFTYBEES.NS',
  'mf-goldbees': 'GOLDBEES.NS',
  'etf-bankbees': 'BANKBEES.NS',
  'etf-juniorbees': 'JUNIORBEES.NS',
  'etf-liquidbees': 'LIQUIDBEES.NS',
  'etf-itbees': 'ITBEES.NS',
  'etf-mon100': 'MON100.NS',
  'etf-cpseetf': 'CPSEETF.NS',
  'etf-sbigold': 'SETFGOLD.NS',
  'etf-hdfcsilver': 'HDFCSILVER.NS',
};

export function getYahooSymbol(inst: Instrument): string {
  if (inst.yahooSymbol) return inst.yahooSymbol;
  if (INDEX_YAHOO_MAP[inst.id]) return INDEX_YAHOO_MAP[inst.id];
  if (SPECIAL_YAHOO_MAP[inst.id]) return SPECIAL_YAHOO_MAP[inst.id];
  if (inst.assetClass === 'US Stocks') return inst.symbol;
  if (inst.assetClass === 'Crypto') return inst.symbol.replace('/USDT', '-USD');
  if (inst.exchange === 'BSE') return `${inst.symbol}.BO`;
  return `${inst.symbol}.NS`;
}

export function formatCompactVolume(vol: number, fallback: string): string {
  if (!Number.isFinite(vol) || vol <= 0) return fallback;
  if (vol >= 1e7) return `${(vol / 1e7).toFixed(2)}Cr`;
  if (vol >= 1e5) return `${(vol / 1e5).toFixed(2)}L`;
  if (vol >= 1e3) return `${(vol / 1e3).toFixed(1)}K`;
  return String(Math.round(vol));
}

export async function fetchLiveQuotes(
  yahooSymbols: string[],
  signal?: AbortSignal,
  onBatch?: (quotes: Record<string,LiveQuote>) => void,
): Promise<Record<string, LiveQuote>> {
  if (yahooSymbols.length === 0) return {};
  const unique = Array.from(new Set(yahooSymbols));
  const merged: Record<string, LiveQuote> = {};

  // The API accepts up to 100 symbols per request; larger batches avoid
  // serial round-trips during the initial market sync without exceeding its limit.
  const chunkSize = 100;
  let offset=0;
  const worker=async()=>{while(offset<unique.length){
    const i=offset; offset+=chunkSize;
    if (signal?.aborted) break;
    const chunk = unique.slice(i, i + chunkSize);
    const request=new AbortController();
    const abort=()=>request.abort();
    signal?.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(abort,16000);
    try {
      const resp = await fetch(`/api/quotes?symbols=${encodeURIComponent(chunk.join(','))}`, {
        signal:request.signal,
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!resp.ok) continue;
      const data = (await resp.json()) as { quotes?: Record<string, LiveQuote> };
      if (data.quotes) {
        Object.assign(merged, data.quotes);
        if(!signal?.aborted && Object.keys(data.quotes).length) onBatch?.(data.quotes);
      }
    } catch {
      // Keep prior values for unavailable batches.
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort',abort);
    }
  }};
  await Promise.all([worker(),worker()]);
  return merged;
}

export interface SectorDirectoryEntry {
  symbol: string;
  name: string;
  industry: string;
  yahooSymbol: string;
}

export interface SectorDirectoryResponse {
  sectorId: string;
  total: number;
  items: SectorDirectoryEntry[];
  source?: string;
  refreshedEveryHours?: number;
  error?: string;
}

export async function fetchSectorDirectory(
  sectorId: string,
  signal?: AbortSignal,
): Promise<SectorDirectoryResponse> {
  try {
    const resp = await fetch(`/api/sector-directory?sector=${encodeURIComponent(sectorId)}`, {
      signal,
    });
    const data = (await resp.json()) as SectorDirectoryResponse;
    if (!resp.ok) {
      return {
        sectorId,
        total: 0,
        items: [],
        error: data.error || `HTTP ${resp.status}`,
      };
    }
    return {
      sectorId,
      total: Number(data.total) || 0,
      items: Array.isArray(data.items) ? data.items : [],
      source: data.source,
      refreshedEveryHours: data.refreshedEveryHours,
    };
  } catch (err) {
    return {
      sectorId,
      total: 0,
      items: [],
      error: err instanceof Error ? err.message : 'Unable to load sector constituents',
    };
  }
}

export async function fetchLiveChart(
  yahooSymbol: string,
  timeframe: string,
  signal?: AbortSignal,
): Promise<CandlePoint[]> {
  try {
    const resp = await fetch(
      `/api/chart?symbol=${encodeURIComponent(yahooSymbol)}&tf=${encodeURIComponent(timeframe)}`,
      { signal },
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as { candles?: CandlePoint[] };
    return Array.isArray(data.candles) ? data.candles : [];
  } catch {
    return [];
  }
}

export interface StockNewsItem {
  id: string;
  title: string;
  publisher: string;
  link: string;
  publishedAt: number;
  thumbnail?: string;
}

export async function fetchStockNews(
  query: string,
  signal?: AbortSignal,
): Promise<StockNewsItem[]> {
  const q = query.trim();
  if (!q) return [];
  try {
    const resp = await fetch(`/api/news?q=${encodeURIComponent(q)}`, { signal });
    if (!resp.ok) return [];
    const data = (await resp.json()) as { items?: StockNewsItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function searchRemoteInstruments(
  query: string,
  signal?: AbortSignal,
): Promise<RemoteSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const resp = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal });
    if (!resp.ok) return [];
    const data = (await resp.json()) as { results?: RemoteSearchResult[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}

export interface BseDirectoryItem {
  scripCode: string;
  symbol: string;
  name: string;
  isin: string;
  group: string;
  yahooSymbol: string;
}

export interface BseDirectoryResponse {
  total: number;
  filteredTotal: number;
  offset: number;
  limit: number;
  groupCounts: Record<string, number>;
  items: BseDirectoryItem[];
  source?: string;
  error?: string;
}

export async function fetchBseDirectory(
  params: { q?: string; group?: string; offset?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<BseDirectoryResponse> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.group && params.group !== 'ALL') qs.set('group', params.group);
  if (typeof params.offset === 'number') qs.set('offset', String(params.offset));
  if (typeof params.limit === 'number') qs.set('limit', String(params.limit));

  try {
    const resp = await fetch(`/api/bse-directory?${qs.toString()}`, { signal });
    if (!resp.ok) {
      return {
        total: 0,
        filteredTotal: 0,
        offset: params.offset ?? 0,
        limit: params.limit ?? 60,
        groupCounts: {},
        items: [],
        error: `HTTP ${resp.status}`,
      };
    }
    return (await resp.json()) as BseDirectoryResponse;
  } catch {
    return {
      total: 0,
      filteredTotal: 0,
      offset: params.offset ?? 0,
      limit: params.limit ?? 60,
      groupCounts: {},
      items: [],
      error: 'Network error',
    };
  }
}

export function buildInstrumentFromSearch(
  item: RemoteSearchResult,
  quote?: LiveQuote | null,
): Instrument {
  const isUsd =
    quote?.currency === '$' ||
    (!item.yahooSymbol.endsWith('.NS') &&
      !item.yahooSymbol.endsWith('.BO') &&
      !item.yahooSymbol.includes('^NSE') &&
      !item.yahooSymbol.includes('^BSE'));
  const price = quote?.price ?? 100;
  const open = quote?.open ?? price;
  const high = quote?.high ?? price;
  const low = quote?.low ?? price;
  const prevClose = quote?.prevClose ?? price;
  const change = quote?.change ?? 0;
  const changePercent = quote?.changePercent ?? 0;

  const assetClass: Instrument['assetClass'] =
    item.quoteType === 'INDEX'
      ? 'Index'
      : item.quoteType === 'CRYPTOCURRENCY'
      ? 'Crypto'
      : item.quoteType === 'ETF'
      ? 'MF/ETF'
      : item.quoteType === 'FUTURE'
      ? 'Commodity'
      : isUsd
      ? 'US Stocks'
      : 'Stocks';

  return {
    id: `live-${item.yahooSymbol.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    symbol: item.symbol,
    name: item.name,
    shortName: item.symbol,
    exchange: item.exchange,
    assetClass,
    price,
    open,
    high,
    low,
    prevClose,
    change,
    changePercent,
    volume: quote ? formatCompactVolume(quote.volume, '—') : '—',
    currency: isUsd ? '$' : '₹',
    badgeKey: item.symbol.toLowerCase(),
    lotSize: assetClass === 'Index' ? 25 : 1,
    yahooSymbol: item.yahooSymbol,
    isLive: Boolean(quote),
    history: [
      {
        time: '09:15',
        open,
        high,
        low,
        close: price,
        volume: quote?.volume ?? 0,
      },
    ],
  };
}
