import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const SYMBOL_REGEX = /^[A-Za-z0-9.^=_-]{1,24}$/;
const YAHOO_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'application/json',
};

interface CachedEntry<T> {
  expiresAt: number;
  data: T;
}

interface QuotePayload {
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

interface CandlePayload {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface SearchItemPayload {
  yahooSymbol: string;
  symbol: string;
  name: string;
  exchange: string;
  quoteType: string;
}

interface NewsItemPayload {
  id: string;
  title: string;
  publisher: string;
  link: string;
  publishedAt: number;
  thumbnail?: string;
}

const quoteCache = new Map<string, CachedEntry<QuotePayload>>();
const chartCache = new Map<string, CachedEntry<CandlePayload[]>>();
const searchCache = new Map<string, CachedEntry<SearchItemPayload[]>>();
const newsCache = new Map<string, CachedEntry<NewsItemPayload[]>>();

const QUOTE_TTL_MS = 7_000;
const CHART_TTL_MS = 15_000;
const SEARCH_TTL_MS = 60_000;
const NEWS_TTL_MS = 120_000;

function formatCandleTime(unixSeconds: number, range: string): string {
  const d = new Date(unixSeconds * 1000);
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (range === '1d') {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  if (range === '5d' || range === '1mo') {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${d.getDate()} ${monthNames[d.getMonth()]} ${hh}:${mm}`;
  }
  return `${d.getDate()} ${monthNames[d.getMonth()]}`;
}

function getTimeframeParams(tf: string): { range: string; interval: string } {
  switch (tf) {
    case '1m':
      return { range: '1d', interval: '1m' };
    case '5m':
      return { range: '5d', interval: '5m' };
    case '15m':
      return { range: '5d', interval: '15m' };
    case '30m':
      return { range: '1mo', interval: '30m' };
    case '1H':
      return { range: '1mo', interval: '60m' };
    case '4H':
      return { range: '3mo', interval: '60m' };
    case '1D':
      return { range: '1y', interval: '1d' };
    case '1W':
      return { range: '2y', interval: '1wk' };
    case '1M':
      return { range: '5y', interval: '1mo' };
    case '3M':
      return { range: '3mo', interval: '1d' };
    case '1Y':
      return { range: '1y', interval: '1d' };
    case 'All':
      return { range: '5y', interval: '1wk' };
    default:
      return { range: '1d', interval: '5m' };
  }
}

// Rolling 24-hour data from public spot market tickers.
const cryptoPairs:Record<string,string> = {"BTC-USD":"BTCUSDT","ETH-USD":"ETHUSDT","SOL-USD":"SOLUSDT","BNB-USD":"BNBUSDT","XRP-USD":"XRPUSDT","DOGE-USD":"DOGEUSDT","ADA-USD":"ADAUSDT","AVAX-USD":"AVAXUSDT","LINK-USD":"LINKUSDT","SUI20947-USD":"SUIUSDT","TON11419-USD":"TONUSDT","TRX-USD":"TRXUSDT","DOT-USD":"DOTUSDT","UNI7083-USD":"UNIUSDT","AAVE-USD":"AAVEUSDT","NEAR-USD":"NEARUSDT","LTC-USD":"LTCUSDT","BCH-USD":"BCHUSDT","APT21794-USD":"APTUSDT","POL28321-USD":"POLUSDT","ARB11841-USD":"ARBUSDT","OP-USD":"OPUSDT","SHIB-USD":"SHIBUSDT","PEPE24478-USD":"PEPEUSDT","ATOM-USD":"ATOMUSDT","ICP-USD":"ICPUSDT","RENDER-USD":"RENDERUSDT","FIL-USD":"FILUSDT","INJ-USD":"INJUSDT"};
let exchangeCache: {until:number; quotes:Map<string,QuotePayload>} | undefined;
let exchangeInFlight:Promise<Map<string,QuotePayload>>|undefined;
async function exchangeQuotes():Promise<Map<string,QuotePayload>>{
  if(exchangeCache && exchangeCache.until>Date.now())return exchangeCache.quotes;
  if(exchangeInFlight)return exchangeInFlight;
  exchangeInFlight=(async()=>{
    const results=new Map<string,QuotePayload>();
    const pairs=new Set(Object.values(cryptoPairs));
    const put=(symbol:string,price:number,prevClose:number,high:number,low:number,volume:number,timestamp:number,exchange:string)=>{
      if(!pairs.has(symbol)||![price,prevClose,high,low,volume,timestamp].every(Number.isFinite)||price<=0||prevClose<=0||timestamp<=0||Math.abs(Date.now()-timestamp*1000)>180000)return;
      results.set(symbol,{symbol,price,prevClose,open:prevClose,high,low,volume,change:price-prevClose,changePercent:Number(((price/prevClose-1)*100).toFixed(2)),currency:'$',exchange,marketState:'LIVE',timestamp});
    };
    // Dedicated TON request avoids skipping the coin when a bulk exchange feed omits it.
    const tonTask=(async()=>{try{
      const r=await fetch('https://api.bitget.com/api/v2/spot/market/tickers?symbol=TONUSDT',{signal:AbortSignal.timeout(4500)});
      if(r.ok){const json=await r.json() as any;
        if(json.code==='00000')for(const t of json.data||[]){
          const price=+t.lastPr, pct=+t.change24h;
          if(!results.has('TONUSDT'))put('TONUSDT',price,price/(1+pct),+t.high24h,+t.low24h,+t.baseVolume,Math.floor(+t.ts/1000),'Bitget Spot');
        }
      }
    }catch{}})();
    try {
      const r=await fetch('https://api.bybit.com/v5/market/tickers?category=spot',{signal:AbortSignal.timeout(4500)});
      if(r.ok){const json=await r.json() as any;if(json.retCode===0)for(const t of json.result.list||[]){
        put(t.symbol,+t.lastPrice,+t.prevPrice24h,+t.highPrice24h,+t.lowPrice24h,+t.volume24h,Math.floor(json.time/1000),'Bybit Spot');
      }}
    }catch{}
    if([...pairs].some(p=>!results.has(p)))try {
      const r=await fetch('https://www.okx.com/api/v5/market/tickers?instType=SPOT',{signal:AbortSignal.timeout(3500)});
      if(r.ok){const json=await r.json() as any;if(json.code==='0')for(const t of json.data||[]){
        const symbol=String(t.instId).replace('-','');
        if(!results.has(symbol))put(symbol,+t.last,+t.open24h,+t.high24h,+t.low24h,+t.vol24h,Math.floor(+t.ts/1000),'OKX Spot');
      }}
    }catch{}
    const missing=[...pairs].filter(p=>!results.has(p));
    if(missing.length)try {
      const r=await fetch('https://data-api.binance.vision/api/v3/ticker/24hr',{signal:AbortSignal.timeout(4500)});
      if(r.ok){const ticks=await r.json() as any[];for(const t of ticks){
        if(!results.has(t.symbol))put(t.symbol,+t.lastPrice,+t.openPrice,+t.highPrice,+t.lowPrice,+t.volume,Math.floor(t.closeTime/1000),'Binance Spot');
      }}
    }catch{}
    await tonTask;
    if(!results.has('TONUSDT'))try{
      const r=await fetch('https://api.gateio.ws/api/v4/spot/tickers?currency_pair=TON_USDT',{signal:AbortSignal.timeout(3500)});
      if(r.ok){const data=await r.json() as any[];const t=data.find(t=>t.currency_pair==='TON_USDT');
        const receivedAt=Date.parse(r.headers.get('date')||'');
        if(t&&Number.isFinite(receivedAt)){
          const price=+t.last,pct=+t.change_percentage/100;
          put('TONUSDT',price,price/(1+pct),+t.high_24h,+t.low_24h,+t.base_volume,Math.floor(receivedAt/1000),'Gate Spot snapshot');
        }
      }
    }catch{}
    exchangeCache={until:Date.now()+7000,quotes:results};
    return results;
  })().finally(()=>{exchangeInFlight=undefined});
  return exchangeInFlight;
}

async function fetchYahooQuote(yahooSymbol: string): Promise<QuotePayload | null> {
  const pair=cryptoPairs[yahooSymbol];
  if(pair){
    const quote=(await exchangeQuotes()).get(pair);
    return quote?{...quote,symbol:yahooSymbol}:null;
  }
  const cached = quoteCache.get(yahooSymbol);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooSymbol,
    )}?interval=5m&range=1d`;
    const resp = await fetch(url, {
      headers: YAHOO_HEADERS,
      signal: AbortSignal.timeout(6500),
    });
    if (!resp.ok) return null;

    const json = (await resp.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            symbol?: string;
            currency?: string;
            exchangeName?: string;
            regularMarketPrice?: number;
            regularMarketOpen?: number;
            regularMarketDayHigh?: number;
            regularMarketDayLow?: number;
            regularMarketVolume?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            regularMarketTime?: number;
          };
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };

    const result = json.chart?.result?.[0];
    const meta = result?.meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number' || !Number.isFinite(meta.regularMarketPrice)) {
      return null;
    }

    const q = result?.indicators?.quote?.[0];
    const validOpens = (q?.open ?? []).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const validHighs = (q?.high ?? []).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const validLows = (q?.low ?? []).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

    const price = Number(meta.regularMarketPrice.toFixed(2));
    const prevCloseRaw =
      typeof meta.previousClose === 'number' && meta.previousClose > 0
        ? meta.previousClose
        : typeof meta.chartPreviousClose === 'number' && meta.chartPreviousClose > 0
        ? meta.chartPreviousClose
        : price;
    const prevClose = Number(prevCloseRaw.toFixed(2));
    const openRaw =
      typeof meta.regularMarketOpen === 'number' && meta.regularMarketOpen > 0
        ? meta.regularMarketOpen
        : validOpens[0] ?? prevClose;
    const highRaw =
      typeof meta.regularMarketDayHigh === 'number' && meta.regularMarketDayHigh > 0
        ? meta.regularMarketDayHigh
        : validHighs.length > 0
        ? Math.max(...validHighs, price)
        : price;
    const lowRaw =
      typeof meta.regularMarketDayLow === 'number' && meta.regularMarketDayLow > 0
        ? meta.regularMarketDayLow
        : validLows.length > 0
        ? Math.min(...validLows, price)
        : price;

    const change = Number((price - prevClose).toFixed(2));
    const changePercent = prevCloseRaw > 0
    ? Number((((meta.regularMarketPrice - prevCloseRaw) / prevCloseRaw) * 100).toFixed(2)) : 0;

    const data: QuotePayload = {
      symbol: yahooSymbol,
      price,
      open: Number(openRaw.toFixed(2)),
      high: Number(Math.max(highRaw, price).toFixed(2)),
      low: Number(Math.min(lowRaw, price).toFixed(2)),
      prevClose,
      change,
      changePercent,
      volume: typeof meta.regularMarketVolume === 'number' ? meta.regularMarketVolume : 0,
      currency: meta.currency === 'USD' ? '$' : '₹',
      exchange: meta.exchangeName ?? (yahooSymbol.endsWith('.NS') ? 'NSE' : yahooSymbol.endsWith('.BO') ? 'BSE' : 'NASDAQ'),
      marketState: 'LIVE',
      timestamp: typeof meta.regularMarketTime === 'number' ? meta.regularMarketTime : 0,
    };

    quoteCache.set(yahooSymbol, { data, expiresAt: Date.now() + QUOTE_TTL_MS });
    return data;
  } catch {
    return null;
  }
}

async function fetchYahooChart(yahooSymbol: string, tf: string): Promise<CandlePayload[]> {
  const cacheKey = `${yahooSymbol}:${tf}`;
  const cached = chartCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const { range, interval } = getTimeframeParams(tf);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooSymbol,
    )}?interval=${interval}&range=${range}`;
    const resp = await fetch(url, {
      headers: YAHOO_HEADERS,
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) return [];

    const json = (await resp.json()) as {
      chart?: {
        result?: Array<{
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };

    const result = json.chart?.result?.[0];
    const ts = result?.timestamp ?? [];
    const q = result?.indicators?.quote?.[0];
    if (!ts.length || !q) return [];

    const rawCandles: CandlePayload[] = [];
    for (let i = 0; i < ts.length; i++) {
      const o = q.open?.[i];
      const h = q.high?.[i];
      const l = q.low?.[i];
      const c = q.close?.[i];
      if (
        typeof o !== 'number' ||
        typeof h !== 'number' ||
        typeof l !== 'number' ||
        typeof c !== 'number' ||
        !Number.isFinite(c)
      ) {
        continue;
      }
      rawCandles.push({
        time: formatCandleTime(ts[i], range),
        open: Number(o.toFixed(2)),
        high: Number(h.toFixed(2)),
        low: Number(l.toFixed(2)),
        close: Number(c.toFixed(2)),
        volume: Math.max(0, Math.round(q.volume?.[i] ?? 0)),
      });
    }

    // Keep max ~260 candles so SMA 200, MACD, RSI, zoom & pan feel like TradingView
    let sampled = rawCandles;
    if (rawCandles.length > 260) {
      sampled = rawCandles.slice(rawCandles.length - 260);
    }

    if (sampled.length > 0) {
      chartCache.set(cacheKey, { data: sampled, expiresAt: Date.now() + CHART_TTL_MS });
    }
    return sampled;
  } catch {
    return [];
  }
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await fn(items[i]);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

const app = express();
app.disable('x-powered-by');

app.get('/api/quotes', async (req, res) => {
  // Quote responses must never be held by a browser or intermediary cache:
  // the asset-selector heatmap polls this endpoint continuously.
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  const rawSymbols = typeof req.query.symbols === 'string' ? req.query.symbols : '';
  const symbols = rawSymbols
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && SYMBOL_REGEX.test(s))
    .slice(0, 100);

  if (symbols.length === 0) {
    res.json({ quotes: {}, updatedAt: Date.now() });
    return;
  }

  const fetched = await runWithConcurrency(symbols, 8, (sym) => fetchYahooQuote(sym));
  const quotes: Record<string, QuotePayload> = {};
  for (let i = 0; i < symbols.length; i++) {
    const q = fetched[i];
    if (q) quotes[symbols[i]] = q;
  }

  res.json({
    quotes,
    count: Object.keys(quotes).length,
    updatedAt: Date.now(),
  });
});

app.get('/api/chart', async (req, res) => {
  const symbol = typeof req.query.symbol === 'string' ? req.query.symbol.trim() : '';
  const tf = typeof req.query.tf === 'string' ? req.query.tf.trim() : '1D';

  if (!symbol || !SYMBOL_REGEX.test(symbol)) {
    res.status(400).json({ error: 'Invalid symbol', candles: [] });
    return;
  }

  const candles = await fetchYahooChart(symbol, tf);
  res.json({ symbol, tf, candles, updatedAt: Date.now() });
});

app.get('/api/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 2 || q.length > 48) {
    res.json({ results: [] });
    return;
  }

  const cacheKey = q.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json({ results: cached.data });
    return;
  }

  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      q,
    )}&quotesCount=14&newsCount=0`;
    const resp = await fetch(url, {
      headers: YAHOO_HEADERS,
      signal: AbortSignal.timeout(5500),
    });
    if (!resp.ok) {
      res.json({ results: [] });
      return;
    }
    const json = (await resp.json()) as {
      quotes?: Array<{
        symbol?: string;
        shortname?: string;
        longname?: string;
        exchange?: string;
        exchDisp?: string;
        quoteType?: string;
      }>;
    };

    const allowedTypes = new Set(['EQUITY', 'ETF', 'INDEX', 'CRYPTOCURRENCY', 'FUTURE']);
    const results: SearchItemPayload[] = (json.quotes ?? [])
      .filter((item) => item.symbol && allowedTypes.has(item.quoteType ?? ''))
      .slice(0, 12)
      .map((item) => {
        const ySym = item.symbol ?? '';
        const cleanSym = ySym.replace(/\.(NS|BO)$/i, '').replace(/-USD$/i, '/USDT');
        const exch =
          ySym.endsWith('.NS')
            ? 'NSE'
            : ySym.endsWith('.BO')
            ? 'BSE'
            : item.exchDisp || item.exchange || 'MARKET';
        return {
          yahooSymbol: ySym,
          symbol: cleanSym,
          name: item.shortname || item.longname || cleanSym,
          exchange: exch,
          quoteType: item.quoteType || 'EQUITY',
        };
      });

    searchCache.set(cacheKey, { data: results, expiresAt: Date.now() + SEARCH_TTL_MS });
    res.json({ results });
  } catch {
    res.json({ results: [] });
  }
});

app.get('/api/news', async (req, res) => {
  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const query = rawQuery.slice(0, 64);
  if (query.length < 1) {
    res.json({ items: [] });
    return;
  }

  const cacheKey = query.toLowerCase();
  const cached = newsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json({ items: cached.data });
    return;
  }

  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      query,
    )}&quotesCount=0&newsCount=6`;
    const resp = await fetch(url, {
      headers: YAHOO_HEADERS,
      signal: AbortSignal.timeout(5500),
    });
    if (!resp.ok) {
      res.json({ items: [] });
      return;
    }

    const json = (await resp.json()) as {
      news?: Array<{
        uuid?: string;
        title?: string;
        publisher?: string;
        link?: string;
        providerPublishTime?: number;
        thumbnail?: {
          resolutions?: Array<{ url?: string; width?: number }>;
        };
      }>;
    };

    const items: NewsItemPayload[] = (json.news ?? [])
      .filter((n) => n.title && n.link && /^https?:\/\//i.test(n.link))
      .slice(0, 6)
      .map((n, idx) => {
        const resList = n.thumbnail?.resolutions ?? [];
        const bestThumb =
          resList.find((r) => (r.width ?? 0) >= 300)?.url || resList[0]?.url;
        return {
          id: n.uuid || `${cacheKey}-${idx}`,
          title: String(n.title),
          publisher: String(n.publisher || 'Market Wire'),
          link: String(n.link),
          publishedAt:
            typeof n.providerPublishTime === 'number'
              ? n.providerPublishTime
              : Math.floor(Date.now() / 1000),
          thumbnail:
            bestThumb && /^https?:\/\//i.test(bestThumb) ? bestThumb : undefined,
        };
      });

    newsCache.set(cacheKey, { data: items, expiresAt: Date.now() + NEWS_TTL_MS });
    res.json({ items });
  } catch {
    res.json({ items: [] });
  }
});

interface BseDirectoryEntry {
  scripCode: string;
  symbol: string;
  name: string;
  isin: string;
  group: string;
  yahooSymbol: string;
}

const BSE_MASTER_URL =
  'https://assets.upstox.com/market-quote/instruments/exchange/BSE.json.gz';
const BSE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const BSE_GROUP_RANK: Record<string, number> = {
  A: 0,
  B: 1,
  X: 2,
  T: 3,
  M: 4,
  XT: 5,
  MT: 6,
  Z: 7,
  P: 8,
  E: 9,
  IF: 10,
  MS: 11,
  ZP: 12,
  TS: 13,
  R: 14,
};

let bseDirectoryCache: {
  expiresAt: number;
  items: BseDirectoryEntry[];
  groupCounts: Record<string, number>;
} | null = null;
let bseDirectoryInflight: Promise<{
  items: BseDirectoryEntry[];
  groupCounts: Record<string, number>;
}> | null = null;

async function loadBseDirectory(): Promise<{
  items: BseDirectoryEntry[];
  groupCounts: Record<string, number>;
}> {
  if (bseDirectoryCache && bseDirectoryCache.expiresAt > Date.now()) {
    return {
      items: bseDirectoryCache.items,
      groupCounts: bseDirectoryCache.groupCounts,
    };
  }
  if (bseDirectoryInflight) return bseDirectoryInflight;

  bseDirectoryInflight = (async () => {
    const resp = await fetch(BSE_MASTER_URL, {
      headers: {
        'User-Agent': YAHOO_HEADERS['User-Agent'],
        Accept: 'application/gzip, application/octet-stream, */*',
      },
      signal: AbortSignal.timeout(15000),
    });
    if (!resp.ok) {
      throw new Error(`BSE master HTTP ${resp.status}`);
    }
    const buf = Buffer.from(await resp.arrayBuffer());
    const jsonText = zlib.gunzipSync(buf).toString('utf8');
    const raw = JSON.parse(jsonText) as Array<{
      segment?: string;
      instrument_type?: string;
      exchange_token?: string | number;
      trading_symbol?: string;
      name?: string;
      isin?: string;
    }>;

    const seen = new Set<string>();
    const groupCounts: Record<string, number> = {};
    const items: BseDirectoryEntry[] = [];

    for (const row of raw) {
      if (row.segment !== 'BSE_EQ') continue;
      const group = String(row.instrument_type || '').toUpperCase().trim();
      // Exclude fixed-income bonds/debentures (F) and government securities (G)
      if (!group || group === 'F' || group === 'G') continue;
      const symbol = String(row.trading_symbol || '').trim();
      const scripCode = String(row.exchange_token || '').trim();
      const isin = String(row.isin || '').trim();
      const dedupeKey = isin || `${symbol}:${scripCode}`;
      if (!symbol || !scripCode || seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const name = String(row.name || symbol).trim();
      groupCounts[group] = (groupCounts[group] || 0) + 1;
      items.push({
        scripCode,
        symbol,
        name,
        isin,
        group,
        yahooSymbol: `${symbol}.BO`,
      });
    }

    items.sort((a, b) => {
      const ra = BSE_GROUP_RANK[a.group] ?? 99;
      const rb = BSE_GROUP_RANK[b.group] ?? 99;
      if (ra !== rb) return ra - rb;
      return a.symbol.localeCompare(b.symbol);
    });

    bseDirectoryCache = {
      expiresAt: Date.now() + BSE_CACHE_TTL_MS,
      items,
      groupCounts,
    };
    return { items, groupCounts };
  })();

  try {
    return await bseDirectoryInflight;
  } finally {
    bseDirectoryInflight = null;
  }
}

app.get('/api/bse-directory', async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase().slice(0, 64);
  const groupParam = String(req.query.group || 'ALL').trim().toUpperCase().slice(0, 8);
  const offsetRaw = Number(req.query.offset);
  const limitRaw = Number(req.query.limit);
  const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? Math.floor(offsetRaw) : 0;
  const limit =
    Number.isFinite(limitRaw) && limitRaw > 0
      ? Math.min(200, Math.floor(limitRaw))
      : 60;

  try {
    const { items, groupCounts } = await loadBseDirectory();
    let filtered = items;
    if (groupParam && groupParam !== 'ALL') {
      filtered = filtered.filter((item) => item.group === groupParam);
    }
    if (q) {
      filtered = filtered.filter(
        (item) =>
          item.symbol.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.scripCode.includes(q) ||
          item.isin.toLowerCase().includes(q),
      );
      // Prioritize exact symbol & prefix matches
      filtered = [...filtered].sort((a, b) => {
        const aSym = a.symbol.toLowerCase();
        const bSym = b.symbol.toLowerCase();
        const aScore = aSym === q ? 0 : aSym.startsWith(q) ? 1 : a.name.toLowerCase().startsWith(q) ? 2 : 3;
        const bScore = bSym === q ? 0 : bSym.startsWith(q) ? 1 : b.name.toLowerCase().startsWith(q) ? 2 : 3;
        if (aScore !== bScore) return aScore - bScore;
        const ra = BSE_GROUP_RANK[a.group] ?? 99;
        const rb = BSE_GROUP_RANK[b.group] ?? 99;
        if (ra !== rb) return ra - rb;
        return a.symbol.localeCompare(b.symbol);
      });
    }

    res.json({
      total: items.length,
      filteredTotal: filtered.length,
      offset,
      limit,
      groupCounts,
      items: filtered.slice(offset, offset + limit),
      source: 'BSE Master',
    });
  } catch (err) {
    res.status(502).json({
      total: 0,
      filteredTotal: 0,
      offset,
      limit,
      groupCounts: {},
      items: [],
      error: err instanceof Error ? err.message : 'Unable to load BSE directory',
    });
  }
});


interface NseSectorDirectoryEntry {
  symbol: string;
  name: string;
  industry: string;
  yahooSymbol: string;
}

const NSE_TOTAL_MARKET_URLS = [
  'https://nsearchives.nseindia.com/content/indices/ind_niftytotalmarket_list.csv',
  'https://www.niftyindices.com/IndexConstituent/ind_niftytotalmarket_list.csv',
];
const NSE_SECTOR_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
let nseSectorDirectoryCache: {
  expiresAt: number;
  items: NseSectorDirectoryEntry[];
  source: string;
} | null = null;
let nseSectorDirectoryInflight: Promise<{
  items: NseSectorDirectoryEntry[];
  source: string;
}> | null = null;

// Map the app's visible sector groups to official NSE Indices industry labels.
// This is deliberately based on industry labels, not guessed ticker lists.
const NSE_SECTOR_INDUSTRY_RULES: Record<string, RegExp> = {
  'sec-it': /(information technology|it\s*[-&]\s*(software|services)|software|computer software)/i,
  'sec-auto': /(automobile and auto components|automobiles?|auto components?|auto ancillaries|tyres|automotive)/i,
  'sec-psu': /financial services/i,
  'sec-bank': /financial services/i,
  'sec-fin': /financial services/i,
  'sec-pharma': /healthcare/i,
  'sec-metal': /(metals?\s*&\s*mining|metals?|mining|iron\s*&\s*steel|aluminium|copper|zinc|minerals)/i,
  'sec-realty': /realty/i,
  'sec-fmcg': /fast moving consumer goods/i,
  'sec-media': /media entertainment\s*&\s*publication/i,
  'sec-energy': /oil gas\s*&\s*consumable fuels/i,
  'sec-power': /power/i,
  'sec-infra': /(capital goods|construction|construction materials)/i,
  'sec-consumer': /(consumer durables|consumer services)/i,
  'sec-defence': /./i,
  'sec-telecom': /telecommunication/i,
  'sec-chem': /chemicals/i,
};

const PSU_BANK_NAME_RE =
  /state bank of india|bank of baroda|bank of india|punjab national bank|canara bank|union bank of india|indian bank|central bank of india|indian overseas bank|uco bank|bank of maharashtra|punjab\s*&\s*sind bank|idbi bank/i;

const NSE_DEFENCE_INDEX_URL =
  'https://www.niftyindices.com/IndexConstituent/ind_niftyindiadefence_list.csv';
let nseDefenceDirectoryCache: {
  expiresAt: number;
  items: NseSectorDirectoryEntry[];
} | null = null;

async function loadNseDefenceDirectory(): Promise<NseSectorDirectoryEntry[]> {
  if (nseDefenceDirectoryCache && nseDefenceDirectoryCache.expiresAt > Date.now()) {
    return nseDefenceDirectoryCache.items;
  }

  const resp = await fetch(NSE_DEFENCE_INDEX_URL, {
    headers: {
      'User-Agent': YAHOO_HEADERS['User-Agent'],
      Accept: 'text/csv,text/plain,application/octet-stream,*/*',
      Referer: 'https://www.niftyindices.com/',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) throw new Error(`NSE India Defence constituent source HTTP ${resp.status}`);

  const rows = parseNseCsv(await resp.text());
  if (rows.length < 2) throw new Error('NSE India Defence index returned no constituents');

  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const symbolIdx = headers.findIndex((h) => h === 'symbol' || h.endsWith('symbol'));
  const companyIdx = headers.findIndex((h) => h.includes('companyname') || h === 'company' || h === 'name');
  if (symbolIdx < 0) throw new Error('NSE India Defence file did not include a Symbol column');

  const bySymbol = new Map<string, NseSectorDirectoryEntry>();
  for (const cells of rows.slice(1)) {
    const symbol = String(cells[symbolIdx] || '').trim().toUpperCase();
    const name = String((companyIdx >= 0 ? cells[companyIdx] : '') || symbol).trim();
    if (!symbol || !/^[A-Z0-9&.\-_]{1,30}$/.test(symbol) || bySymbol.has(symbol)) continue;
    bySymbol.set(symbol, {
      symbol,
      name,
      industry: 'Defence',
      yahooSymbol: `${symbol}.NS`,
    });
  }

  const items = Array.from(bySymbol.values()).sort((a, b) => a.symbol.localeCompare(b.symbol));
  nseDefenceDirectoryCache = { expiresAt: Date.now() + NSE_SECTOR_CACHE_TTL_MS, items };
  return items;
}

function parseNseCsv(csvText: string): string[][] {
  const text = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (ch === ',' && !quoted) {
      row.push(field.trim());
      field = '';
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field.trim());
      field = '';
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  return rows;
}

async function loadNseSectorDirectory(): Promise<{
  items: NseSectorDirectoryEntry[];
  source: string;
}> {
  if (nseSectorDirectoryCache && nseSectorDirectoryCache.expiresAt > Date.now()) {
    return {
      items: nseSectorDirectoryCache.items,
      source: nseSectorDirectoryCache.source,
    };
  }
  if (nseSectorDirectoryInflight) return nseSectorDirectoryInflight;

  nseSectorDirectoryInflight = (async () => {
    let lastError = 'NSE Total Market constituent file unavailable';

    for (const url of NSE_TOTAL_MARKET_URLS) {
      try {
        const resp = await fetch(url, {
          headers: {
            'User-Agent': YAHOO_HEADERS['User-Agent'],
            Accept: 'text/csv,text/plain,application/octet-stream,*/*',
            Referer: 'https://www.niftyindices.com/',
          },
          signal: AbortSignal.timeout(15000),
        });
        if (!resp.ok) {
          lastError = `NSE constituent source HTTP ${resp.status}`;
          continue;
        }

        const rows = parseNseCsv(await resp.text());
        if (rows.length < 2) {
          lastError = 'NSE constituent file returned no rows';
          continue;
        }

        const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
        const symbolIdx = headers.findIndex((h) => h === 'symbol' || h.endsWith('symbol'));
        const industryIdx = headers.findIndex((h) => h.includes('industry'));
        const companyIdx = headers.findIndex((h) => h.includes('companyname') || h === 'company' || h === 'name');
        const seriesIdx = headers.findIndex((h) => h === 'series');

        if (symbolIdx < 0 || industryIdx < 0) {
          lastError = 'NSE constituent file did not include Symbol and Industry columns';
          continue;
        }

        const bySymbol = new Map<string, NseSectorDirectoryEntry>();
        for (const cells of rows.slice(1)) {
          const symbol = String(cells[symbolIdx] || '').trim().toUpperCase();
          const industry = String(cells[industryIdx] || '').trim();
          const name = String((companyIdx >= 0 ? cells[companyIdx] : '') || symbol).trim();
          const series = seriesIdx >= 0 ? String(cells[seriesIdx] || '').trim().toUpperCase() : 'EQ';
          if (!symbol || !industry || (series && series !== 'EQ')) continue;
          if (!/^[A-Z0-9&.\-_]{1,30}$/.test(symbol) || bySymbol.has(symbol)) continue;

          bySymbol.set(symbol, {
            symbol,
            name,
            industry,
            yahooSymbol: `${symbol}.NS`,
          });
        }

        const items = Array.from(bySymbol.values()).sort((a, b) => a.symbol.localeCompare(b.symbol));
        if (items.length === 0) {
          lastError = 'NSE constituent file contained no eligible equity rows';
          continue;
        }

        nseSectorDirectoryCache = {
          expiresAt: Date.now() + NSE_SECTOR_CACHE_TTL_MS,
          items,
          source: 'NSE Indices · Nifty Total Market',
        };
        return { items, source: nseSectorDirectoryCache.source };
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Unable to load NSE constituents';
      }
    }
    throw new Error(lastError);
  })();

  try {
    return await nseSectorDirectoryInflight;
  } finally {
    nseSectorDirectoryInflight = null;
  }
}

app.get('/api/sector-directory', async (req, res) => {
  const sectorId = String(req.query.sector || '').trim().slice(0, 48);
  const industryRule = NSE_SECTOR_INDUSTRY_RULES[sectorId];
  if (!industryRule) {
    res.status(400).json({ items: [], total: 0, error: 'Unknown sector group' });
    return;
  }

  try {
    const { items, source } = await loadNseSectorDirectory();
    let sectorItems: NseSectorDirectoryEntry[];

    if (sectorId === 'sec-defence') {
      sectorItems = await loadNseDefenceDirectory();
    } else if (sectorId === 'sec-psu') {
      sectorItems = items.filter(
        (item) => /financial services/i.test(item.industry) && PSU_BANK_NAME_RE.test(item.name),
      );
    } else if (sectorId === 'sec-bank') {
      sectorItems = items.filter(
        (item) =>
          /financial services/i.test(item.industry) &&
          /\bbank\b/i.test(item.name) &&
          !PSU_BANK_NAME_RE.test(item.name),
      );
    } else if (sectorId === 'sec-fin') {
      sectorItems = items.filter(
        (item) => /financial services/i.test(item.industry) && !/\bbank\b/i.test(item.name),
      );
    } else {
      sectorItems = items.filter((item) => industryRule.test(item.industry));
    }

    res.json({
      sectorId,
      total: sectorItems.length,
      items: sectorItems,
      source: sectorId === 'sec-defence' ? 'NSE Indices · Nifty India Defence' : source,
      refreshedEveryHours: 12,
    });
  } catch (err) {
    res.status(502).json({
      sectorId,
      total: 0,
      items: [],
      error: err instanceof Error ? err.message : 'Unable to load NSE sector constituents',
    });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ace it server listening on http://localhost:${PORT}`);
  });
}

export default app;

// Vercel imports this Express app as a serverless function; local development
// and the standalone server still start normally.
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
