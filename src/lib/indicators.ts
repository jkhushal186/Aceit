import type { CandlePoint } from '../types/trading';

/**
 * Pure technical indicator calculations for the full-screen TradingView-style chart.
 * All series are aligned 1:1 with the input candles array (null where warm-up is insufficient).
 */

export function computeSMA(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (period <= 0) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) {
      sum -= values[i - period];
    }
    if (i >= period - 1) {
      out[i] = sum / period;
    }
  }
  return out;
}

export function computeEMA(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  const k = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i++) seed += values[i];
  let ema = seed / period;
  out[period - 1] = ema;
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

export interface BollingerResult {
  basis: Array<number | null>;
  upper: Array<number | null>;
  lower: Array<number | null>;
}

export function computeBollinger(
  values: number[],
  period = 20,
  mult = 2,
): BollingerResult {
  const basis = computeSMA(values, period);
  const upper: Array<number | null> = new Array(values.length).fill(null);
  const lower: Array<number | null> = new Array(values.length).fill(null);

  for (let i = period - 1; i < values.length; i++) {
    const mean = basis[i];
    if (mean === null) continue;
    let sqSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = values[j] - mean;
      sqSum += diff * diff;
    }
    const sd = Math.sqrt(sqSum / period);
    upper[i] = mean + mult * sd;
    lower[i] = mean - mult * sd;
  }

  return { basis, upper, lower };
}

export function computeVWAP(candles: CandlePoint[]): Array<number | null> {
  const out: Array<number | null> = new Array(candles.length).fill(null);
  let cumPV = 0;
  let cumV = 0;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const tp = (c.high + c.low + c.close) / 3;
    const vol = c.volume > 0 ? c.volume : 1;
    cumPV += tp * vol;
    cumV += vol;
    out[i] = cumV > 0 ? cumPV / cumV : tp;
  }
  return out;
}

export function computeRSI(values: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length <= period) return out;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss -= diff;
  }
  avgGain /= period;
  avgLoss /= period;

  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }

  return out;
}

export interface MACDResult {
  macd: Array<number | null>;
  signal: Array<number | null>;
  hist: Array<number | null>;
}

export function computeMACD(
  values: number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9,
): MACDResult {
  const fast = computeEMA(values, fastPeriod);
  const slow = computeEMA(values, slowPeriod);
  const macd: Array<number | null> = new Array(values.length).fill(null);

  const validMacd: number[] = [];
  const validIndices: number[] = [];

  for (let i = 0; i < values.length; i++) {
    const f = fast[i];
    const s = slow[i];
    if (f !== null && s !== null) {
      const m = f - s;
      macd[i] = m;
      validMacd.push(m);
      validIndices.push(i);
    }
  }

  const sigCompact = computeEMA(validMacd, signalPeriod);
  const signal: Array<number | null> = new Array(values.length).fill(null);
  const hist: Array<number | null> = new Array(values.length).fill(null);

  for (let j = 0; j < validIndices.length; j++) {
    const idx = validIndices[j];
    const sVal = sigCompact[j];
    const mVal = macd[idx];
    if (sVal !== null && mVal !== null) {
      signal[idx] = sVal;
      hist[idx] = mVal - sVal;
    }
  }

  return { macd, signal, hist };
}

export function computeHeikinAshi(candles: CandlePoint[]): CandlePoint[] {
  if (candles.length === 0) return [];
  const out: CandlePoint[] = [];
  let prevOpen = (candles[0].open + candles[0].close) / 2;
  let prevClose = (candles[0].open + candles[0].high + candles[0].low + candles[0].close) / 4;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const haOpen = i === 0 ? prevOpen : (prevOpen + prevClose) / 2;
    const haHigh = Math.max(c.high, haOpen, haClose);
    const haLow = Math.min(c.low, haOpen, haClose);
    out.push({
      time: c.time,
      open: Number(haOpen.toFixed(2)),
      high: Number(haHigh.toFixed(2)),
      low: Number(haLow.toFixed(2)),
      close: Number(haClose.toFixed(2)),
      volume: c.volume,
    });
    prevOpen = haOpen;
    prevClose = haClose;
  }
  return out;
}

export const FIB_LEVELS = [
  { ratio: 0, label: '0', color: '#94A3B8', fill: 'rgba(148,163,184,0.06)' },
  { ratio: 0.236, label: '0.236', color: '#F43F5E', fill: 'rgba(244,63,94,0.07)' },
  { ratio: 0.382, label: '0.382', color: '#F59E0B', fill: 'rgba(245,158,11,0.07)' },
  { ratio: 0.5, label: '0.5', color: '#22C55E', fill: 'rgba(34,197,94,0.08)' },
  { ratio: 0.618, label: '0.618', color: '#06B6D4', fill: 'rgba(6,182,212,0.08)' },
  { ratio: 0.786, label: '0.786', color: '#3B82F6', fill: 'rgba(59,130,246,0.07)' },
  { ratio: 1, label: '1', color: '#A855F7', fill: 'rgba(168,85,247,0.06)' },
] as const;
