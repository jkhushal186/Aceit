// Maps every built-in stock, ETF, crypto, US equity, and index to its official brand domain
// so StockCircleBadge renders authentic original logos with crisp vector fallback on error.

const BADGE_DOMAIN_MAP: Record<string, string> = {
  // Indices
  nifty50: 'nseindia.com',
  sensex: 'bseindia.com',
  banknifty: 'nseindia.com',
  finnifty: 'nseindia.com',
  midcap: 'nseindia.com',
  sp500: 'spglobal.com',
  nasdaq: 'nasdaq.com',
  dowjones: 'dowjones.com',
  russell: 'ftserussell.com',
  vix: 'cboe.com',

  // Major Indian Stocks (Nifty 50 + Leaders)
  hdfcbank: 'hdfcbank.com',
  hdfc: 'hdfclife.com',
  reliance: 'ril.com',
  infosys: 'infosys.com',
  infy: 'infosys.com',
  icici: 'icicibank.com',
  icicibank: 'icicibank.com',
  tcs: 'tcs.com',
  tatamotors: 'tatamotors.com',
  sbin: 'sbi.co.in',
  itc: 'itcportal.com',
  sunpharma: 'sunpharma.com',
  hindalco: 'hindalco.com',
  dlf: 'dlf.in',
  hcltech: 'hcltech.com',
  wipro: 'wipro.com',
  techm: 'techmahindra.com',
  mm: 'mahindra.com',
  maruti: 'marutisuzuki.com',
  bajaj: 'bajajauto.com',
  'bajaj-auto': 'bajajauto.com',
  bob: 'bankofbaroda.in',
  bankbaroda: 'bankofbaroda.in',
  pnb: 'pnbindia.in',
  canbk: 'canarabank.com',
  cipla: 'cipla.com',
  drreddy: 'drreddys.com',
  lupin: 'lupin.com',
  tatasteel: 'tatasteel.com',
  jswsteel: 'jsw.in',
  vedl: 'vedantalimited.com',
  godrejprop: 'godrejproperties.com',
  oberoi: 'oberoirealty.com',
  hul: 'hul.co.in',
  hindunilvr: 'hul.co.in',
  britannia: 'britannia.co.in',
  nestle: 'nestle.in',
  nestleind: 'nestle.in',
  suntv: 'suntv.in',
  pvr: 'pvrcinemas.com',
  pvrinox: 'pvrcinemas.com',
  zeel: 'zee.com',
  kotakbank: 'kotak.com',
  axisbank: 'axisbank.com',
  indusindbk: 'indusind.com',
  bhartiartl: 'airtel.in',
  lt: 'larsentoubro.com',
  bajfinance: 'bajajfinserv.in',
  bajajfinsv: 'bajajfinserv.in',
  sbilife: 'sbilife.co.in',
  shriramfin: 'shriramfinance.in',
  asianpaint: 'asianpaints.com',
  titan: 'titancompany.in',
  ultracemco: 'ultratechcement.com',
  grasim: 'grasim.com',
  ntpc: 'ntpc.co.in',
  powergrid: 'powergrid.in',
  ongc: 'ongcindia.com',
  coalindia: 'coalindia.in',
  bpcl: 'bharatpetroleum.in',
  adanient: 'adani.com',
  adaniports: 'adaniports.com',
  eichermot: 'eicher.in',
  heromotoco: 'heromotocorp.com',
  divislab: 'divislabs.com',
  apollohosp: 'apollohospitals.com',
  tataconsum: 'tataconsumer.com',
  trent: 'trentlimited.com',
  bel: 'bel-india.in',
  hal: 'hal-india.co.in',
  jiofin: 'jfs.in',
  eternal: 'zomato.com',
  irctc: 'irctc.co.in',
  suzlon: 'suzlon.com',
  ireda: 'ireda.in',
  jindalstel: 'jindalsteelpower.com',

  // ETFs, Mutual Funds & Bonds
  niftybees: 'nipponindiaim.com',
  goldbees: 'nipponindiaim.com',
  bankbees: 'nipponindiaim.com',
  juniorbees: 'nipponindiaim.com',
  liquidbees: 'nipponindiaim.com',
  itbees: 'nipponindiaim.com',
  mon100: 'motilaloswalmf.com',
  cpseetf: 'nipponindiaim.com',
  sbigold: 'sbimf.com',
  hdfcsilver: 'hdfcfund.com',

  // Crypto
  btc: 'bitcoin.org',
  'btc/usdt': 'bitcoin.org',
  eth: 'ethereum.org',
  'eth/usdt': 'ethereum.org',
  sol: 'solana.com',
  'sol/usdt': 'solana.com',
  bnb: 'bnbchain.org',
  'bnb/usdt': 'bnbchain.org',
  xrp: 'ripple.com',
  'xrp/usdt': 'ripple.com',
  doge: 'dogecoin.com',
  'doge/usdt': 'dogecoin.com',
  ada: 'cardano.org',
  'ada/usdt': 'cardano.org',
  avax: 'avax.network',
  'avax/usdt': 'avax.network',
  link: 'chain.link',
  'link/usdt': 'chain.link',

  // US Stocks
  nvda: 'nvidia.com',
  aapl: 'apple.com',
  tsla: 'tesla.com',
  msft: 'microsoft.com',
  googl: 'google.com',
  amzn: 'amazon.com',
  meta: 'meta.com',
  nflx: 'netflix.com',
  amd: 'amd.com',
  jpm: 'jpmorganchase.com',
  v: 'visa.com',
  'brk-b': 'berkshirehathaway.com',
  tsm: 'tsmc.com',
  pltr: 'palantir.com',
  intc: 'intel.com',
};

const BRAND_COLORS: string[] = [
  '#0F766E',
  '#1D4ED8',
  '#7C3AED',
  '#B45309',
  '#BE123C',
  '#0369A1',
  '#15803D',
  '#374151',
];

const CRYPTO_BADGE_KEYS = new Set([
  'btc', 'btc/usdt', 'eth', 'eth/usdt', 'sol', 'sol/usdt',
  'bnb', 'bnb/usdt', 'xrp', 'xrp/usdt', 'doge', 'doge/usdt',
  'ada', 'ada/usdt', 'avax', 'avax/usdt', 'link', 'link/usdt',
]);

function cleanTicker(symbol: string): string {
  return symbol
    .trim()
    .split('/')[0]
    .replace(/\.(NS|BO)$/i, '')
    .toUpperCase();
}

export function getStockLogoUrl(badgeKey: string, symbol: string): string | null {
  const key = badgeKey.toLowerCase();
  const sym = symbol.toLowerCase();
  const ticker = cleanTicker(symbol);

  // Crypto logos use the dedicated coin catalog so tickers shared with
  // listed companies (for example LINK) cannot resolve to the wrong brand.
  if (CRYPTO_BADGE_KEYS.has(key) || symbol.includes('/')) {
    return `https://logoapi.sh/crypto/${encodeURIComponent(ticker)}.svg`;
  }

  // Prefer the vector brand catalog over Google favicons, which often upscale
  // tiny 16px site icons and look soft inside 24–28px stock badges.
  const domain = BADGE_DOMAIN_MAP[key] ?? BADGE_DOMAIN_MAP[sym];
  if (domain) return `https://logoapi.sh/icon/${domain}.svg`;

  // Dynamic / newly searched listings are resolved directly by ticker.
  return `https://logoapi.sh/ticker/${encodeURIComponent(ticker)}.svg?shape=square`;
}

export function getTickerLogoFallbackUrl(symbol: string): string {
  // Independent ticker lookup fallback for missing mapped brand-domain icons.
  const ticker = cleanTicker(symbol);
  return `https://logoapi.sh/ticker/${encodeURIComponent(ticker)}.svg?shape=square`;
}

export function getFallbackBrandColor(symbol: string): string {
  let hash = 0;
  for (let i = 0; i < symbol.length; i++) {
    hash = (hash * 31 + symbol.charCodeAt(i)) >>> 0;
  }
  return BRAND_COLORS[hash % BRAND_COLORS.length];
}
