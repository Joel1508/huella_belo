import type { FxRate } from '../types';

export const FX_RATES: FxRate[] = [
  {
    id: 'fx-usd-cop',
    pair: 'USD/COP',
    baseCurrency: 'USD',
    quoteCurrency: 'COP',
    midRate: 4015.0,
    referenceLabel: 'TRM / Mid ilustrativo COP',
    updatedAt: '2026-11-28T07:00:00-05:00',
  },
  {
    id: 'fx-cop-usd',
    pair: 'COP/USD',
    baseCurrency: 'COP',
    quoteCurrency: 'USD',
    midRate: 1 / 4015.0,
    referenceLabel: 'Inverso mid ilustrativo USD',
    updatedAt: '2026-11-28T07:00:00-05:00',
  },
  {
    id: 'fx-usd-eur',
    pair: 'USD/EUR',
    baseCurrency: 'USD',
    quoteCurrency: 'EUR',
    midRate: 0.92,
    referenceLabel: 'Mid ilustrativo EUR',
    updatedAt: '2026-11-28T07:00:00-05:00',
  },
  {
    id: 'fx-usd-mxn',
    pair: 'USD/MXN',
    baseCurrency: 'USD',
    quoteCurrency: 'MXN',
    midRate: 18.4,
    referenceLabel: 'Mid ilustrativo MXN',
    updatedAt: '2026-11-28T07:00:00-05:00',
  },
];