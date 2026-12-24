import type { Instrument, SortDir, SortKey } from '../types/trading';

/**
 * Reference market caps / AUMs for sorting & display:
 * - Indian Stocks & MF/ETF: ₹ Crore (1 Lakh Cr = 100,000 Cr)
 * - US Stocks & Crypto: $ Billion (1 Trillion = 1,000 B)
 */
export const MARKET_CAP_MAP: Record<string, number> = {
  // Indian Equities (₹ Cr)
  RELIANCE: 1984000,
  TCS: 1528000,
  HDFCBANK: 1326000,
  BHARTIARTL: 942000,
  ICICIBANK: 912000,
  INFY: 784000,
  SBIN: 746000,
  ITC: 598000,
  HINDUNILVR: 560000,
  LT: 506000,
  HCLTECH: 522000,
  BAJFINANCE: 436000,
  SUNPHARMA: 447000,
  MARUTI: 372000,
  'M&M': 382000,
  KOTAKBANK: 356000,
  AXISBANK: 352000,
  NTPC: 357000,
  TATAMOTORS: 348000,
  ULTRACEMCO: 329000,
  ONGC: 320000,
  HAL: 286000,
  ADANIENT: 284000,
  ADANIPORTS: 269000,
  TITAN: 296000,
  POWERGRID: 295000,
  WIPRO: 326000,
  ASIANPAINT: 225000,
  COALINDIA: 254000,
  BAJAJFINSV: 259000,
  'BAJAJ-AUTO': 254000,
  TRENT: 243000,
  ETERNAL: 238000,
  BEL: 215000,
  JSWSTEEL: 230000,
  NESTLEIND: 218000,
  JIOFIN: 204000,
  GRASIM: 174000,
  TATASTEEL: 177000,
  TECHM: 168000,
  DLF: 201000,
  HINDALCO: 153000,
  DIVISLAB: 156000,
  SBILIFE: 148000,
  VEDL: 182000,
  EICHERMOT: 133000,
  BPCL: 129000,
  SHRIRAMFIN: 112000,
  CIPLA: 123000,
  DRREDDY: 112000,
  BANKBARODA: 128000,
  PNB: 124000,
  CANBK: 94000,
  HEROMOTOCO: 88000,
  APOLLOHOSP: 99800,
  TATACONSUM: 95200,
  BRITANNIA: 117000,
  INDUSINDBK: 76700,
  GODREJPROP: 82600,
  OBEROIRLTY: 77100,
  JINDALSTEL: 93000,
  LUPIN: 101000,
  SUZLON: 84900,
  IREDA: 57700,
  IRCTC: 65100,
  HDFC: 156000,
  SUNTV: 28500,
  PVRINOX: 13900,
  ZEEL: 12700,
  LODHA: 137800,
  PRESTIGE: 72900,
  PHOENIXLTD: 58900,
  BRIGADE: 30400,
  SOBHA: 16900,
  SUNTECK: 7600,
  PIDILITIND: 149800,
  SRF: 68200,
  UPL: 40700,
  DEEPAKNTR: 34300,
  TATAPOWER: 131800,
  ADANIGREEN: 178100,
  ADANIPOWER: 211600,
  NHPC: 84900,
  GAIL: 130400,
  IOC: 201600,
  FEDERALBNK: 50100,
  UNIONBANK: 92600,
  LICI: 577100,
  RECLTD: 136500,
  PFC: 154500,
  POLICYBZR: 87800,
  IDEA: 56600,
  INDUSTOWER: 91900,
  TATACOMM: 49600,
  LTIM: 173100,
  PERSISTENT: 96300,
  COFORGE: 59600,
  TVSMOTOR: 118100,
  ASHOKLEY: 66600,
  MOTHERSON: 114200,
  AUROPHARMA: 74600,
  TORNTPHARM: 111500,
  BIOCON: 41800,
  SAIL: 49000,
  NMDC: 62800,
  NATIONALUM: 40200,
  DABUR: 91200,
  MARICO: 83200,
  VBL: 212400,
  DMART: 246200,
  HAVELLS: 106100,
  DIXON: 104400,
  NYKAA: 48100,
  MAZDOCK: 94500,
  COCHINSHIP: 41700,
  SIEMENS: 254300,
  ABB: 154300,
  BHEL: 84400,
  INDIGO: 169400,

  // US Equities ($B)
  AAPL: 3740,
  NVDA: 3490,
  MSFT: 3180,
  AMZN: 2250,
  GOOGL: 2240,
  META: 1510,
  TSLA: 1320,
  'BRK.B': 985,
  AVGO: 1040,
  TSM: 1020,
  LLY: 745,
  WMT: 735,
  JPM: 682,
  V: 615,
  MA: 486,
  XOM: 472,
  UNH: 465,
  ORCL: 478,
  COST: 418,
  NFLX: 382,
  PG: 398,
  BAC: 348,
  CRM: 312,
  KO: 268,
  AMD: 224,
  PLTR: 174,
  QCOM: 176,
  DIS: 204,
  INTC: 92,
  COIN: 68,

  // Crypto ($B)
  'BTC/USDT': 1910,
  'ETH/USDT': 419,
  'XRP/USDT': 134,
  'SOL/USDT': 102,
  'BNB/USDT': 99,
  'DOGE/USDT': 50,
  'ADA/USDT': 33,
  'TRX/USDT': 22,
  'AVAX/USDT': 16.3,
  'LINK/USDT': 15.6,
  'TON/USDT': 14.2,
  'SUI/USDT': 13.8,
  'SHIB/USDT': 12.9,
  'DOT/USDT': 11.4,
  'BCH/USDT': 9.8,
  'LTC/USDT': 8.4,
  'NEAR/USDT': 7.9,
  'UNI/USDT': 8.6,
  'PEPE/USDT': 8.2,
  'APT/USDT': 6.4,
  'ICP/USDT': 5.8,
  'AAVE/USDT': 5.4,
  'POL/USDT': 5.2,
  'RNDR/USDT': 4.6,
  'ARB/USDT': 3.9,
  'ATOM/USDT': 3.4,
  'OP/USDT': 3.1,
  'FIL/USDT': 3.5,
  'INJ/USDT': 2.6,

  // MF/ETF AUM (₹ Cr)
  NIFTYBEES: 42800,
  CPSEETF: 38200,
  BANKBEES: 14600,
  GOLDBEES: 13800,
  LIQUIDBEES: 11200,
  SETFGOLD: 10900,
  MON100: 8400,
  JUNIORBEES: 6800,
  ITBEES: 5400,
  HDFCSILVER: 4800,
  MID150BEES: 3900,
  PHARMABEES: 2100,
  PSUBNKBEES: 2450,
  AUTOBEES: 1850,
  GILT5YBEES: 1720,
  MAFANG: 2900,
  HNGSNGBEES: 1240,
  NV20: 980,
  CONSUMBEES: 840,
  MOM100: 1620,
};

export function getMarketCapValue(instrument: Instrument): number {
  if (instrument.marketCap && instrument.marketCap > 0) return instrument.marketCap;
  return MARKET_CAP_MAP[instrument.symbol] ?? Math.round(instrument.price * 25);
}

export function formatMarketCap(instrument: Instrument): string {
  const val = getMarketCapValue(instrument);
  if (instrument.assetClass === 'US Stocks' || instrument.assetClass === 'Crypto') {
    if (val >= 1000) return `$${(val / 1000).toFixed(2)}T`;
    if (val >= 1) return `$${val.toFixed(val >= 100 ? 0 : 1)}B`;
    return `$${(val * 1000).toFixed(0)}M`;
  }
  // Indian Stocks & MF/ETF in ₹ Cr
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L Cr`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(1)}K Cr`;
  return `₹${val.toFixed(0)} Cr`;
}

export function parseVolumeValue(volStr: string): number {
  if (!volStr || volStr === '—') return 0;
  const clean = volStr.replace(/[$,₹,\s]/g, '').toUpperCase();
  const num = parseFloat(clean);
  if (!Number.isFinite(num)) return 0;
  if (clean.endsWith('CR')) return num * 1e7;
  if (clean.endsWith('L')) return num * 1e5;
  if (clean.endsWith('T')) return num * 1e12;
  if (clean.endsWith('B')) return num * 1e9;
  if (clean.endsWith('M')) return num * 1e6;
  if (clean.endsWith('K')) return num * 1e3;
  return num;
}

export function sortInstruments(
  list: Instrument[],
  sortKey: SortKey,
  sortDir: SortDir,
): Instrument[] {
  const factor = sortDir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    switch (sortKey) {
      case 'marketCap':
        return (getMarketCapValue(a) - getMarketCapValue(b)) * factor;
      case 'changePercent':
        return (a.changePercent - b.changePercent) * factor;
      case 'price':
        return (a.price - b.price) * factor;
      case 'volume':
        return (parseVolumeValue(a.volume) - parseVolumeValue(b.volume)) * factor;
      case 'name':
        return a.symbol.localeCompare(b.symbol) * factor;
      default:
        return 0;
    }
  });
}

const INDEX_MEMBER_SYMBOLS: Record<string, string[]> = {
  // Indian Indices
  'idx-nifty50': [
    'HDFCBANK', 'RELIANCE', 'ICICIBANK', 'INFY', 'TCS', 'BHARTIARTL', 'SBIN', 'LT', 'ITC',
    'HINDUNILVR', 'KOTAKBANK', 'AXISBANK', 'HCLTECH', 'BAJFINANCE', 'SUNPHARMA', 'NTPC',
    'M&M', 'MARUTI', 'TATAMOTORS', 'TITAN', 'ULTRACEMCO', 'ONGC', 'POWERGRID', 'COALINDIA',
    'BAJAJFINSV', 'BAJAJ-AUTO', 'ASIANPAINT', 'WIPRO', 'TECHM', 'ADANIENT', 'ADANIPORTS',
    'GRASIM', 'TRENT', 'BEL', 'JSWSTEEL', 'TATASTEEL', 'HINDALCO', 'NESTLEIND', 'SBILIFE',
    'SHRIRAMFIN', 'BPCL', 'CIPLA', 'DRREDDY', 'DIVISLAB', 'APOLLOHOSP', 'EICHERMOT',
    'HEROMOTOCO', 'TATACONSUM', 'INDUSINDBK', 'BRITANNIA', 'HDFC',
  ],
  'idx-sensex': [
    'HDFCBANK', 'RELIANCE', 'ICICIBANK', 'INFY', 'TCS', 'BHARTIARTL', 'SBIN', 'LT', 'ITC',
    'HINDUNILVR', 'KOTAKBANK', 'AXISBANK', 'HCLTECH', 'BAJFINANCE', 'SUNPHARMA', 'NTPC',
    'M&M', 'MARUTI', 'TATAMOTORS', 'TITAN', 'ULTRACEMCO', 'POWERGRID', 'BAJAJFINSV',
    'ASIANPAINT', 'TECHM', 'ADANIPORTS', 'JSWSTEEL', 'TATASTEEL', 'NESTLEIND', 'INDUSINDBK',
  ],
  'idx-banknifty': [
    'HDFCBANK', 'ICICIBANK', 'SBIN', 'KOTAKBANK', 'AXISBANK', 'INDUSINDBK', 'BANKBARODA', 'PNB', 'CANBK',
  ],
  'idx-finnifty': [
    'HDFCBANK', 'ICICIBANK', 'SBIN', 'KOTAKBANK', 'AXISBANK', 'BAJFINANCE', 'BAJAJFINSV',
    'SBILIFE', 'HDFC', 'SHRIRAMFIN', 'JIOFIN', 'IREDA',
  ],
  'idx-midcap': [
    'ETERNAL', 'BEL', 'HAL', 'DLF', 'GODREJPROP', 'OBEROIRLTY', 'SUZLON', 'IREDA',
    'IRCTC', 'JINDALSTEL', 'LUPIN', 'VEDL', 'SUNTV', 'PVRINOX', 'ZEEL',
  ],

  // US Indices
  'idx-sp500': [
    'AAPL', 'NVDA', 'MSFT', 'AMZN', 'GOOGL', 'META', 'TSLA', 'BRK.B', 'AVGO', 'LLY',
    'WMT', 'JPM', 'V', 'MA', 'XOM', 'UNH', 'ORCL', 'COST', 'NFLX', 'PG', 'BAC', 'CRM',
    'KO', 'AMD', 'PLTR', 'QCOM', 'DIS', 'INTC',
  ],
  'idx-nasdaq': [
    'AAPL', 'NVDA', 'MSFT', 'AMZN', 'GOOGL', 'META', 'TSLA', 'AVGO', 'COST', 'NFLX',
    'AMD', 'PLTR', 'QCOM', 'INTC', 'COIN', 'TSM',
  ],
  'idx-dowjones': [
    'AAPL', 'MSFT', 'AMZN', 'JPM', 'V', 'WMT', 'UNH', 'PG', 'KO', 'DIS', 'CRM', 'INTC', 'NVDA',
  ],
  'idx-russell': ['COIN', 'PLTR', 'INTC', 'AMD', 'TSLA', 'DIS'],
  'idx-vix': ['NVDA', 'TSLA', 'AAPL', 'MSFT', 'AMZN', 'META', 'GOOGL', 'AMD', 'COIN'],
};

export function getIndexConstituents(
  index: Instrument,
  assetInstruments: Instrument[],
): Instrument[] {
  const explicitSymbols = INDEX_MEMBER_SYMBOLS[index.id];
  if (explicitSymbols) {
    const set = new Set(explicitSymbols);
    const matched = assetInstruments.filter((i) => set.has(i.symbol));
    if (matched.length > 0) return matched;
  }

  // For Crypto top-5 story rings: group by sector peers first, fallback to full crypto list
  if (index.assetClass === 'Crypto') {
    const peers = index.sector
      ? assetInstruments.filter((i) => i.sector === index.sector)
      : [];
    return peers.length >= 3 ? peers : assetInstruments;
  }

  // For MF/ETF top-5 story rings: group by category/sector
  if (index.assetClass === 'MF/ETF') {
    const peers = index.sector
      ? assetInstruments.filter((i) => i.sector === index.sector)
      : [];
    return peers.length >= 3 ? peers : assetInstruments;
  }

  return assetInstruments;
}
