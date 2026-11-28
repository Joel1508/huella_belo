import { describe, expect, it } from 'vitest';
import { generateRoutes } from './routes';

const USD = { type: 'digital_usd_wallet', currency: 'USD' } as const;
const BANK = { type: 'bank_cop', currency: 'COP' } as const;

describe('generateRoutes', () => {
  const routes = generateRoutes(USD, BANK);

  it('incluye las rutas directas de 1 salto', () => {
    const direct = routes.filter((r) => r.hops.length === 1).map((r) => r.id);
    expect(direct).toEqual(
      expect.arrayContaining(['rail-usd-bancolombia-direct', 'rail-usd-bancolombia-express', 'rail-usd-davivienda-batch']),
    );
  });

  it('encadena saltos coherentes y respeta el máximo de 3', () => {
    expect(routes.length).toBeGreaterThan(3);
    for (const r of routes) {
      expect(r.hops.length).toBeGreaterThanOrEqual(1);
      expect(r.hops.length).toBeLessThanOrEqual(3);
      expect(r.hops[0].fromAccountType).toBe('digital_usd_wallet');
      expect(r.hops.at(-1)!.toAccountType).toBe('bank_cop');
      for (let i = 1; i < r.hops.length; i++) {
        expect(r.hops[i].fromAccountType).toBe(r.hops[i - 1].toAccountType);
        expect(r.hops[i].fromCurrency).toBe(r.hops[i - 1].toCurrency);
      }
      expect(new Set(r.hops.map((h) => h.id)).size).toBe(r.hops.length);
    }
    expect(routes.map((r) => r.id)).toContain('rail-usd-nequi-instant>rail-nequi-bancolombia-own');
  });

  it('excluye rieles a terceros por defecto y ordena por n.º de saltos', () => {
    expect(routes.some((r) => r.hops.some((h) => h.id.includes('thirdparty')))).toBe(false);
    const lengths = routes.map((r) => r.hops.length);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
  });

  it('devuelve vacío si no hay camino', () => {
    expect(generateRoutes(BANK, USD)).toEqual([]);
  });
});
