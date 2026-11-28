import { describe, expect, it } from 'vitest';
import { PAYMENT_RAILS } from '../data/rails';
import { CONCEPTO_BRUTO, CONCEPTO_NETO, getMidRate, quoteRoute, quoteRoutes, sortQuotesByNeto } from './quote';
import { generateRoutes } from './routes';

const rail = (id: string) => PAYMENT_RAILS.find((r) => r.id === id)!;

describe('quoteRoute', () => {
  it('aplica fee, spread y tasa mid en un salto', () => {
    const q = quoteRoute({ id: 'd', hops: [rail('rail-usd-bancolombia-direct')] }, 2000, { now: 0 });
    // fee = 1.5 + 2000*0.004 = 9.5 ; neto = 1990.5 * 4015 * (1 - 0.0085)
    expect(q.neto).toBeCloseTo(1997 * 4015 * 0.9975, 4);
    expect(q.tasaMid).toBe(4015);
    expect(q.costoTotal).toBeCloseTo(2000 * 4015 - q.neto, 6);
    expect(q.registrosGenerados).toBe(1);
    expect(q.expiresAt).toBe(60_000);
    expect(q.currencyOrigen).toBe('USD');
    expect(q.currencyDestino).toBe('COP');
  });

  it('el desglose cuadra: bruto + costos = neto', () => {
    const q = quoteRoute(
      { id: 'x', hops: [rail('rail-usd-nequi-instant'), rail('rail-nequi-bancolombia-own')] },
      2000,
    );
    const [first, ...rest] = q.desglose;
    const last = rest.pop()!;
    expect(first.concepto).toBe(CONCEPTO_BRUTO);
    expect(last.concepto).toBe(CONCEPTO_NETO);
    const costos = rest.reduce((s, l) => s + l.monto, 0);
    expect(first.monto + costos).toBeCloseTo(last.monto, 4);
    expect(-costos).toBeCloseTo(q.costoTotal, 4);
    expect(q.etaMinutes).toBe(5 + 4);
    expect(q.registrosGenerados).toBe(2);
  });

  it('getMidRate usa inverso y falla sin par', () => {
    expect(getMidRate('COP', 'COP')).toBe(1);
    expect(getMidRate('COP', 'USD')).toBeCloseTo(1 / 4015);
    expect(() => getMidRate('EUR', 'MXN')).toThrow();
  });
});

describe('sortQuotesByNeto', () => {
  it('ordena de mayor a menor neto y la mejor es directa', () => {
    const routes = generateRoutes({ type: 'digital_usd_wallet', currency: 'USD' }, { type: 'bank_cop', currency: 'COP' });
    const sorted = sortQuotesByNeto(quoteRoutes(routes, 2000));
    for (let i = 1; i < sorted.length; i++) expect(sorted[i - 1].neto).toBeGreaterThanOrEqual(sorted[i].neto);
    expect(sorted[0].routeId).toBe('rail-usd-bancolombia-direct');
    // más saltos ⇒ nunca más barato que la mejor ruta (los traslados propios pueden ser gratis)
    const fragmented = sorted.filter((q) => q.registrosGenerados > 1);
    expect(fragmented.every((q) => q.costoTotalPct >= sorted[0].costoTotalPct - 1e-9)).toBe(true);
  });
});
