import type { CurrencyCode } from '../types';

const cache = new Map<string, Intl.NumberFormat>();

/** Formatea dinero con locale es-CO. COP sin decimales; otras monedas con 2. */
export function formatMoney(amount: number, currency: CurrencyCode = 'COP'): string {
  let fmt = cache.get(currency);
  if (!fmt) {
    const digits = currency === 'COP' ? 0 : 2;
    fmt = new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    cache.set(currency, fmt);
  }
  return fmt.format(amount);
}

export function formatPct(pct: number): string {
  return `${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(pct)} %`;
}

export function formatRate(rate: number): string {
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(rate);
}

export function formatEta(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
