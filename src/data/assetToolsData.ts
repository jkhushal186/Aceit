export interface AltcoinLaunch {
  id: string;
  symbol: string;
  name: string;
  category: string;
  chain: string;
  launchDate: string;
  estPrice: string;
  hypeScore: string;
  allocation: string;
}

export interface CryptoFutureSpec {
  id: string;
  instrumentId: string;
  contract: string;
  underlying: string;
  fundingRate: string;
  openInterest: string;
  maxLeverage: string;
  volume24h: string;
}

export interface NfoListing {
  id: string;
  name: string;
  amc: string;
  category: string;
  minSip: string;
  closes: string;
  status: 'Open' | 'Upcoming';
  risk: 'Low' | 'Moderate' | 'High';
}

export interface BondListing {
  id: string;
  name: string;
  issuer: string;
  yieldPct: string;
  maturity: string;
  rating: string;
  minInvest: string;
  type: 'G-Sec' | 'AAA Corp' | 'T-Bill';
}

export interface UsIpoListing {
  id: string;
  name: string;
  ticker: string;
  sector: string;
  expectedRange: string;
  valuation: string;
  window: string;
  status: 'Filed' | 'Upcoming' | 'Roadshow';
}

export interface UsEtfSpec {
  id: string;
  symbol: string;
  yahooSymbol: string;
  name: string;
  category: string;
  expenseRatio: string;
  fallbackPrice: number;
  fallbackChangePct: number;
}

export const UPCOMING_ALTCOINS: AltcoinLaunch[] = [
  {
    id: 'alt-monad',
    symbol: 'MON',
    name: 'Monad Network',
    category: 'Layer 1',
    chain: 'Monad',
    launchDate: 'Q1 2027',
    estPrice: '$0.42',
    hypeScore: '9.4/10',
    allocation: 'Mainnet TGE',
  },
  {
    id: 'alt-berachain',
    symbol: 'BERA',
    name: 'Berachain Core',
    category: 'DeFi L1',
    chain: 'Proof-of-Liquidity',
    launchDate: 'Jan 2027',
    estPrice: '$3.80',
    hypeScore: '9.1/10',
    allocation: 'Exchange Listing',
  },
  {
    id: 'alt-hyper',
    symbol: 'HYP',
    name: 'HyperGrid AI',
    category: 'AI Compute',
    chain: 'Solana',
    launchDate: '12 Jan',
    estPrice: '$0.18',
    hypeScore: '8.7/10',
    allocation: 'Launchpool Open',
  },
  {
    id: 'alt-zkpulse',
    symbol: 'ZKP',
    name: 'zkPulse Rollup',
    category: 'Layer 2',
    chain: 'Ethereum',
    launchDate: '28 Jan',
    estPrice: '$0.65',
    hypeScore: '8.5/10',
    allocation: 'Whitelist Active',
  },
  {
    id: 'alt-arcusd',
    symbol: 'ARC',
    name: 'Arc RWA Protocol',
    category: 'RWA Yield',
    chain: 'Base',
    launchDate: 'Feb 2027',
    estPrice: '$1.15',
    hypeScore: '8.2/10',
    allocation: 'Testnet Points',
  },
];

export const CRYPTO_FUTURES: CryptoFutureSpec[] = [
  {
    id: 'fut-btc',
    instrumentId: 'cry-btc',
    contract: 'BTC-PERP',
    underlying: 'Bitcoin',
    fundingRate: '+0.0102%',
    openInterest: '$18.4B',
    maxLeverage: '50×',
    volume24h: '$42.1B',
  },
  {
    id: 'fut-eth',
    instrumentId: 'cry-eth',
    contract: 'ETH-PERP',
    underlying: 'Ethereum',
    fundingRate: '+0.0084%',
    openInterest: '$9.6B',
    maxLeverage: '25×',
    volume24h: '$21.8B',
  },
  {
    id: 'fut-sol',
    instrumentId: 'cry-sol',
    contract: 'SOL-PERP',
    underlying: 'Solana',
    fundingRate: '+0.0145%',
    openInterest: '$3.8B',
    maxLeverage: '20×',
    volume24h: '$8.9B',
  },
  {
    id: 'fut-bnb',
    instrumentId: 'cry-bnb',
    contract: 'BNB-PERP',
    underlying: 'BNB Chain',
    fundingRate: '+0.0061%',
    openInterest: '$1.9B',
    maxLeverage: '20×',
    volume24h: '$3.4B',
  },
  {
    id: 'fut-xrp',
    instrumentId: 'cry-xrp',
    contract: 'XRP-PERP',
    underlying: 'XRP',
    fundingRate: '-0.0022%',
    openInterest: '$2.4B',
    maxLeverage: '15×',
    volume24h: '$5.1B',
  },
];

export const MF_NFOS: NfoListing[] = [
  {
    id: 'nfo-1',
    name: 'Nippon India India-AI Index Fund',
    amc: 'Nippon India MF',
    category: 'Index Fund',
    minSip: '₹500',
    closes: '30 Dec',
    status: 'Open',
    risk: 'High',
  },
  {
    id: 'nfo-2',
    name: 'HDFC Short Duration Debt NFO',
    amc: 'HDFC Mutual Fund',
    category: 'Debt Fund',
    minSip: '₹1,000',
    closes: '04 Jan',
    status: 'Open',
    risk: 'Low',
  },
  {
    id: 'nfo-3',
    name: 'SBI Nifty EV & New Age ETF',
    amc: 'SBI Mutual Fund',
    category: 'Thematic ETF',
    minSip: '₹5,000',
    closes: '10 Jan',
    status: 'Upcoming',
    risk: 'High',
  },
  {
    id: 'nfo-4',
    name: 'ICICI Prudential Balanced Plus',
    amc: 'ICICI Pru MF',
    category: 'Hybrid Fund',
    minSip: '₹500',
    closes: '14 Jan',
    status: 'Upcoming',
    risk: 'Moderate',
  },
];

export const BOND_LISTINGS: BondListing[] = [
  {
    id: 'bond-gsec-2034',
    name: '7.18% GOI Sovereign Bond 2034',
    issuer: 'Govt. of India',
    yieldPct: '7.12%',
    maturity: 'Aug 2034',
    rating: 'SOV',
    minInvest: '₹10,000',
    type: 'G-Sec',
  },
  {
    id: 'bond-tbill-91',
    name: '91-Day Treasury Bill',
    issuer: 'RBI',
    yieldPct: '6.68%',
    maturity: '91 Days',
    rating: 'SOV',
    minInvest: '₹10,000',
    type: 'T-Bill',
  },
  {
    id: 'bond-hdfc-2029',
    name: '7.85% HDFC Bank Infra Bond',
    issuer: 'HDFC Bank Ltd',
    yieldPct: '7.85%',
    maturity: 'Jun 2029',
    rating: 'AAA',
    minInvest: '₹1,00,000',
    type: 'AAA Corp',
  },
  {
    id: 'bond-rec-2028',
    name: '7.62% REC Green Bond 2028',
    issuer: 'REC Limited',
    yieldPct: '7.64%',
    maturity: 'Nov 2028',
    rating: 'AAA',
    minInvest: '₹10,000',
    type: 'AAA Corp',
  },
  {
    id: 'bond-nhai-2031',
    name: '7.54% NHAI Tax-Free Series',
    issuer: 'NHAI',
    yieldPct: '7.48%',
    maturity: 'Mar 2031',
    rating: 'AAA',
    minInvest: '₹25,000',
    type: 'AAA Corp',
  },
];

export const US_IPO_LISTINGS: UsIpoListing[] = [
  {
    id: 'usipo-stripe',
    name: 'Stripe, Inc.',
    ticker: 'STRP',
    sector: 'Fintech',
    expectedRange: '$36 – $42',
    valuation: '$92B',
    window: 'Q1 2027',
    status: 'Roadshow',
  },
  {
    id: 'usipo-databricks',
    name: 'Databricks',
    ticker: 'DBRX',
    sector: 'AI & Data',
    expectedRange: '$48 – $54',
    valuation: '$64B',
    window: 'Feb 2027',
    status: 'Filed',
  },
  {
    id: 'usipo-klarna',
    name: 'Klarna Group',
    ticker: 'KLAR',
    sector: 'Payments',
    expectedRange: '$28 – $32',
    valuation: '$18B',
    window: 'Jan 2027',
    status: 'Roadshow',
  },
  {
    id: 'usipo-canva',
    name: 'Canva Pty Ltd',
    ticker: 'CNVA',
    sector: 'Cloud SaaS',
    expectedRange: '$40 – $46',
    valuation: '$32B',
    window: 'Q2 2027',
    status: 'Upcoming',
  },
];

export const US_ETF_LISTINGS: UsEtfSpec[] = [
  {
    id: 'usetf-spy',
    symbol: 'SPY',
    yahooSymbol: 'SPY',
    name: 'SPDR S&P 500 ETF Trust',
    category: 'Large Cap',
    expenseRatio: '0.09%',
    fallbackPrice: 598.4,
    fallbackChangePct: 0.42,
  },
  {
    id: 'usetf-qqq',
    symbol: 'QQQ',
    yahooSymbol: 'QQQ',
    name: 'Invesco QQQ Trust',
    category: 'Nasdaq 100',
    expenseRatio: '0.20%',
    fallbackPrice: 521.8,
    fallbackChangePct: 0.68,
  },
  {
    id: 'usetf-voo',
    symbol: 'VOO',
    yahooSymbol: 'VOO',
    name: 'Vanguard S&P 500 ETF',
    category: 'Index',
    expenseRatio: '0.03%',
    fallbackPrice: 549.2,
    fallbackChangePct: 0.39,
  },
  {
    id: 'usetf-dia',
    symbol: 'DIA',
    yahooSymbol: 'DIA',
    name: 'SPDR Dow Jones ETF',
    category: 'Blue Chip',
    expenseRatio: '0.16%',
    fallbackPrice: 429.6,
    fallbackChangePct: -0.14,
  },
  {
    id: 'usetf-soxx',
    symbol: 'SOXX',
    yahooSymbol: 'SOXX',
    name: 'iShares Semiconductor ETF',
    category: 'Semis',
    expenseRatio: '0.35%',
    fallbackPrice: 228.4,
    fallbackChangePct: 1.54,
  },
];

import type { AssetClass, MarketEvent } from '../types/trading';
import { MARKET_EVENTS } from './marketData';

export const ASSET_EVENTS_BY_CLASS: Record<AssetClass, MarketEvent[]> = {
  Stocks: MARKET_EVENTS,
  Crypto: [
    {
      id: 'cevt-1',
      title: 'BTC Monthly Options Expiry',
      date: '23 Dec',
      isoDate: '2026-12-23',
      time: '13:30 UTC',
      category: 'Economic',
      impact: 'High',
      symbol: 'cry-btc',
    },
    {
      id: 'cevt-2',
      title: 'Ethereum Pectra Devnet Check',
      date: '24 Dec',
      isoDate: '2026-12-24',
      time: '16:00 UTC',
      category: 'Policy',
      impact: 'High',
      symbol: 'cry-eth',
    },
    {
      id: 'cevt-3',
      title: 'US Spot BTC ETF Weekly Flows',
      date: '26 Dec',
      isoDate: '2026-12-26',
      time: '21:00 UTC',
      category: 'Economic',
      impact: 'Medium',
      symbol: 'cry-btc',
    },
    {
      id: 'cevt-4',
      title: 'Solana Ecosystem Token Unlocks',
      date: '28 Dec',
      isoDate: '2026-12-28',
      time: '09:00 UTC',
      category: 'Earnings',
      impact: 'Medium',
      symbol: 'cry-sol',
    },
    {
      id: 'cevt-5',
      title: 'SEC Crypto Custody Roundtable',
      date: '30 Dec',
      isoDate: '2026-12-30',
      time: '15:00 UTC',
      category: 'Policy',
      impact: 'High',
    },
    {
      id: 'cevt-6',
      title: 'XRP Cross-Border Settlement Update',
      date: '02 Jan',
      isoDate: '2027-01-02',
      time: '14:00 UTC',
      category: 'Policy',
      impact: 'Medium',
      symbol: 'cry-xrp',
    },
  ],
  'MF/ETF': [
    {
      id: 'mevt-1',
      title: 'RBI 91-Day T-Bill Auction',
      date: '23 Dec',
      isoDate: '2026-12-23',
      time: '10:30 IST',
      category: 'Policy',
      impact: 'High',
    },
    {
      id: 'mevt-2',
      title: 'Nifty 50 ETF Monthly Rebalance',
      date: '24 Dec',
      isoDate: '2026-12-24',
      time: '15:15 IST',
      category: 'Economic',
      impact: 'High',
      symbol: 'mf-niftybees',
    },
    {
      id: 'mevt-3',
      title: 'Gold BeES Quarterly Audit',
      date: '26 Dec',
      isoDate: '2026-12-26',
      time: '12:00 IST',
      category: 'Earnings',
      impact: 'Medium',
      symbol: 'mf-goldbees',
    },
    {
      id: 'mevt-4',
      title: 'CPSE ETF Dividend Ex-Date',
      date: '28 Dec',
      isoDate: '2026-12-28',
      time: '09:15 IST',
      category: 'Dividend',
      impact: 'Medium',
      symbol: 'etf-cpseetf',
    },
    {
      id: 'mevt-5',
      title: 'GOI 10-Year G-Sec Bond Auction',
      date: '31 Dec',
      isoDate: '2026-12-31',
      time: '11:00 IST',
      category: 'Policy',
      impact: 'High',
    },
  ],
  'US Stocks': [
    {
      id: 'uevt-1',
      title: 'FOMC Rate Guidance Remarks',
      date: '23 Dec',
      isoDate: '2026-12-23',
      time: '14:00 EST',
      category: 'Policy',
      impact: 'High',
      region: 'US',
      details: 'Federal Reserve commentary on 2027 interest rate cuts and liquidity.',
    },
    {
      id: 'uevt-trump',
      title: 'Donald Trump Trade & Tariff Remarks',
      date: '24 Dec',
      isoDate: '2026-12-24',
      time: '10:30 EST',
      category: 'Global',
      impact: 'High',
      region: 'US',
      details: 'Policy announcement on US tariffs, semiconductor exports, and tax plans.',
    },
    {
      id: 'uevt-2',
      title: 'Apple Quarterly Dividend Ex-Date',
      date: '24 Dec',
      isoDate: '2026-12-24',
      time: '09:30 EST',
      category: 'Dividend',
      impact: 'Medium',
      symbol: 'us-aapl',
      ratioOrAmount: '$0.25 / sh',
      exDate: '24 Dec',
      recordDate: '26 Dec',
      details: 'Quarterly cash dividend distribution for AAPL shareholders.',
      region: 'US',
    },
    {
      id: 'uevt-3',
      title: 'NVIDIA AI Chip Shipment Report',
      date: '26 Dec',
      isoDate: '2026-12-26',
      time: '16:05 EST',
      category: 'Earnings',
      impact: 'High',
      symbol: 'us-nvda',
      details: 'Updated Blackwell rack deployment and hyperscaler capex forecast.',
      region: 'US',
    },
    {
      id: 'uevt-4',
      title: 'Tesla Split & Q4 Delivery Watch',
      date: '28 Dec',
      isoDate: '2026-12-28',
      time: '08:30 EST',
      category: 'Split',
      impact: 'High',
      symbol: 'us-tsla',
      ratioOrAmount: 'Delivery Watch',
      details: 'Global vehicle delivery update alongside capital structure review.',
      region: 'US',
    },
    {
      id: 'uevt-msft',
      title: 'Microsoft Buyback & Dividend Check',
      date: '29 Dec',
      isoDate: '2026-12-29',
      time: '16:00 EST',
      category: 'Buyback',
      impact: 'Medium',
      symbol: 'us-msft',
      ratioOrAmount: '$0.83 / sh',
      exDate: '30 Dec',
      details: 'Ongoing $60B share repurchase execution & dividend schedule.',
      region: 'US',
    },
    {
      id: 'uevt-5',
      title: 'US Core PCE Inflation Print',
      date: '30 Dec',
      isoDate: '2026-12-30',
      time: '08:30 EST',
      category: 'Economic',
      impact: 'High',
      region: 'US',
    },
    {
      id: 'uevt-6',
      title: 'US Non-Farm Payrolls (NFP)',
      date: '02 Jan',
      isoDate: '2027-01-02',
      time: '08:30 EST',
      category: 'Economic',
      impact: 'High',
      region: 'US',
    },
  ],
  'Real Estate': [
    {
      id: 'reevt-1',
      title: 'RBI Repo Rate & Home Loan Impact',
      date: '24 Dec',
      isoDate: '2026-12-24',
      time: '10:00 IST',
      category: 'Policy',
      impact: 'High',
      region: 'India',
      details: 'Policy rate signal affecting floating home loan EMIs and developer financing.',
    },
    {
      id: 'reevt-2',
      title: 'Embassy REIT Quarterly Distribution',
      date: '27 Dec',
      isoDate: '2026-12-27',
      time: '15:30 IST',
      category: 'Dividend',
      impact: 'Medium',
      region: 'India',
      details: 'Quarterly distribution payout update for listed Indian REIT holders.',
    },
    {
      id: 'reevt-3',
      title: 'Union Budget Housing & Infra Watch',
      date: '30 Dec',
      isoDate: '2026-12-30',
      time: '14:00 IST',
      category: 'Global',
      impact: 'High',
      region: 'India',
      details: 'Upcoming announcements on housing incentives and Section 24 deductions.',
    },
  ],
};

