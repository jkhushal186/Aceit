import type { Instrument } from '../types/trading';

/**
 * Curated list of NSE Group-1 / NIFTY 50 & liquid F&O equities eligible for
 * up to 5x intraday (MIS) leverage under SEBI peak-margin rules (20% VAR+ELM).
 * Non-F&O, illiquid, surveillance, or higher-volatility mid/small-cap stocks
 * remain at 1x (100% cash margin required).
 */
const FIVE_X_ELIGIBLE_NSE = new Set<string>([
  'RELIANCE',
  'HDFCBANK',
  'ICICIBANK',
  'INFY',
  'TCS',
  'SBIN',
  'ITC',
  'KOTAKBANK',
  'AXISBANK',
  'LT',
  'BHARTIARTL',
  'HINDUNILVR',
  'BAJFINANCE',
  'BAJAJFINSV',
  'MARUTI',
  'M&M',
  'SUNPHARMA',
  'TATAMOTORS',
  'TATASTEEL',
  'JSWSTEEL',
  'HCLTECH',
  'WIPRO',
  'TECHM',
  'BAJAJ-AUTO',
  'CIPLA',
  'DRREDDY',
  'LUPIN',
  'INDUSINDBK',
  'BANKBARODA',
  'PNB',
  'CANBK',
  'HINDALCO',
  'VEDL',
  'BRITANNIA',
  'NESTLEIND',
  'DLF',
  'GODREJPROP',
  'OBEROIRLTY',
  'SBILIFE',
  'NTPC',
  'POWERGRID',
  'ONGC',
  'ADANIENT',
  'ADANIPORTS',
  'COALINDIA',
  'ASIANPAINT',
  'TITAN',
  'ULTRACEMCO',
  'EICHERMOT',
  'GRASIM',
  'HEROMOTOCO',
  'BPCL',
  'DIVISLAB',
  'APOLLOHOSP',
]);

export interface IntradayMarginInfo {
  leverage: number;
  marginPercent: number;
  eligibleFor5x: boolean;
  label: string;
  reason: string;
}

export function isFiveXEligible(instrument: Pick<Instrument, 'symbol' | 'assetClass' | 'exchange'>): boolean {
  if (instrument.assetClass !== 'Stocks') return false;
  const exch = instrument.exchange.toUpperCase();
  if (!exch.includes('NSE') && !exch.includes('BSE')) return false;
  return FIVE_X_ELIGIBLE_NSE.has(instrument.symbol.toUpperCase());
}

export function getIntradayMarginInfo(
  instrument: Pick<Instrument, 'symbol' | 'assetClass' | 'exchange'>,
): IntradayMarginInfo {
  if (instrument.assetClass !== 'Stocks') {
    return {
      leverage: 1,
      marginPercent: 100,
      eligibleFor5x: false,
      label: '1x Cash',
      reason: 'Full margin required',
    };
  }
  if (isFiveXEligible(instrument)) {
    return {
      leverage: 5,
      marginPercent: 20,
      eligibleFor5x: true,
      label: '5x Margin',
      reason: 'NSE F&O liquid Group-1 eligible (20% MIS)',
    };
  }
  return {
    leverage: 1,
    marginPercent: 100,
    eligibleFor5x: false,
    label: '1x Only',
    reason: 'Non-F&O / high-volatility (100% margin)',
  };
}
