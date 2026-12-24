import type { Instrument, MarketEvent } from '../types/trading';
import { ASSET_EVENTS_BY_CLASS } from '../data/assetToolsData';

/**
 * Macro & political events visible across asset classes so traders never miss
 * PM / FM policy speeches, US President / Trump tariff remarks, Fed, RBI, or OPEC+.
 */
export const GLOBAL_MACRO_EVENTS: MarketEvent[] = [
  {
    id: 'macro-pm-1',
    title: 'PM Economic Growth & Infra Address',
    date: '24 Dec',
    isoDate: '2026-12-24',
    time: '11:00 IST',
    category: 'Global',
    impact: 'High',
    region: 'India',
    details: 'Keynote on manufacturing PLI, rail capex, and FY27 GDP targets.',
  },
  {
    id: 'macro-fm-1',
    title: 'FM Pre-Budget Industry Consultation',
    date: '26 Dec',
    isoDate: '2026-12-26',
    time: '15:30 IST',
    category: 'Policy',
    impact: 'High',
    region: 'India',
    details: 'Capital gains tax, STT review, and fiscal deficit roadmap briefing.',
  },
  {
    id: 'macro-trump-1',
    title: 'Donald Trump Trade & Tariff Remarks',
    date: '27 Dec',
    isoDate: '2026-12-27',
    time: '19:00 IST',
    category: 'Global',
    impact: 'High',
    region: 'US',
    details: 'Policy commentary on import tariffs, tech exports, and USD outlook.',
  },
  {
    id: 'macro-fed-1',
    title: 'US Fed Chair Policy Outlook Speech',
    date: '29 Dec',
    isoDate: '2026-12-29',
    time: '23:30 IST',
    category: 'Global',
    impact: 'High',
    region: 'US',
    details: 'Signals on 2027 interest rate path, QT pace, and inflation goals.',
  },
  {
    id: 'macro-opec-1',
    title: 'OPEC+ Crude Supply Review Meeting',
    date: '30 Dec',
    isoDate: '2026-12-30',
    time: '17:00 IST',
    category: 'Global',
    impact: 'High',
    region: 'Global',
    details: 'Output quota guidance impacting oil, paint, aviation, and inflation.',
  },
  {
    id: 'macro-ecb-1',
    title: 'ECB & BoE Global Rate Coordination Note',
    date: '03 Jan',
    isoDate: '2027-01-03',
    time: '18:15 IST',
    category: 'Global',
    impact: 'Medium',
    region: 'Global',
    details: 'European monetary easing outlook and sovereign bond yield impact.',
  },
];

/**
 * Returns exact corporate actions (Dividend, Split, Rights Issue, Bonus, Buyback,
 * Earnings) and relevant macro catalysts for any individual stock or instrument.
 */
export function getEventsForInstrument(instrument: Instrument): {
  corporate: MarketEvent[];
  macro: MarketEvent[];
} {
  const pool: MarketEvent[] = [
    ...ASSET_EVENTS_BY_CLASS.Stocks,
    ...ASSET_EVENTS_BY_CLASS['US Stocks'],
    ...ASSET_EVENTS_BY_CLASS.Crypto,
    ...ASSET_EVENTS_BY_CLASS['MF/ETF'],
  ];

  const symLower = instrument.symbol.toLowerCase();
  const idLower = instrument.id.toLowerCase();

  const corporate = pool.filter((ev) => {
    if (!ev.symbol) return false;
    const evSym = ev.symbol.toLowerCase();
    return evSym === idLower || evSym.endsWith(`-${symLower}`);
  });

  // Deduplicate by id
  const seen = new Set<string>();
  const uniqueCorp = corporate.filter((ev) => {
    if (seen.has(ev.id)) return false;
    seen.add(ev.id);
    return true;
  });

  const relevantMacro = GLOBAL_MACRO_EVENTS.filter((ev) => {
    if (instrument.assetClass === 'US Stocks') {
      return ev.region === 'US' || ev.region === 'Global';
    }
    if (instrument.assetClass === 'Crypto') {
      return ev.region === 'US' || ev.region === 'Global';
    }
    return true;
  }).slice(0, 4);

  return {
    corporate: uniqueCorp,
    macro: relevantMacro,
  };
}
