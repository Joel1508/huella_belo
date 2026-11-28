import type { CurrencyCode, FrictionRisk, FxRate, Quote, QuoteLine, Route } from '../types';
import { FX_RATES } from '../data/fx';

export const QUOTE_TTL_MS = 60_000;

export const CONCEPTO_BRUTO = 'Monto bruto a tasa mid';
export const CONCEPTO_NETO = 'Neto a recibir';

const RISK_ORDER: FrictionRisk[] = ['low', 'medium', 'high'];

/** Tasa mid de `from` a `to` (1 si es la misma moneda). Usa el par directo o su inverso. */
export function getMidRate(from: CurrencyCode, to: CurrencyCode, fxRates: FxRate[] = FX_RATES): number {
  if (from === to) return 1;
  const direct = fxRates.find((r) => r.baseCurrency === from && r.quoteCurrency === to);
  if (direct) return direct.midRate;
  const inverse = fxRates.find((r) => r.baseCurrency === to && r.quoteCurrency === from);
  if (inverse) return 1 / inverse.midRate;
  throw new Error(`Sin tasa mid para ${from}→${to}`);
}

export interface QuoteOptions {
  fxRates?: FxRate[];
  /** epoch ms; inyectable para tests. */
  now?: number;
}

/**
 * Cotiza una ruta. Por salto: fee = fixedFee + bruto*percentageFeeBps/10000 (moneda origen del salto),
 * tasa = mid*(1 - spreadBps/10000), neto = (bruto - fee) * tasa; el neto es el bruto del siguiente salto.
 * El desglose va en moneda destino (costos valorizados a tasa mid) para poder dibujar la cascada:
 * bruto → spread/comisiones por salto → neto. Primera línea = bruto, última = neto (hopRailId '').
 */
export function quoteRoute(route: Route, montoOrigen: number, options: QuoteOptions = {}): Quote {
  const { fxRates = FX_RATES, now = Date.now() } = options;
  if (route.hops.length === 0) throw new Error('La ruta no tiene saltos');

  const currencyOrigen = route.hops[0].fromCurrency;
  const currencyDestino = route.hops[route.hops.length - 1].toCurrency;
  const toDest = (amount: number, currency: CurrencyCode) =>
    amount * getMidRate(currency, currencyDestino, fxRates);

  let tasaMid = 1;
  let valor = montoOrigen;
  const costos: QuoteLine[] = [];

  for (const hop of route.hops) {
    const mid = getMidRate(hop.fromCurrency, hop.toCurrency, fxRates);
    tasaMid *= mid;

    const fee = Math.min(valor, hop.fixedFee + (valor * hop.percentageFeeBps) / 10000);
    const trasFee = valor - fee;
    const spreadLoss = trasFee * mid * (hop.spreadBps / 10000); // en moneda destino del salto
    valor = trasFee * mid - spreadLoss;

    costos.push(
      { concepto: `Spread · ${hop.name}`, hopRailId: hop.id, monto: -toDest(spreadLoss, hop.toCurrency), currency: currencyDestino },
      { concepto: `Comisiones · ${hop.name}`, hopRailId: hop.id, monto: -toDest(fee, hop.fromCurrency), currency: currencyDestino },
    );
  }

  const bruto = montoOrigen * tasaMid;
  const neto = valor;
  const costoTotal = bruto - neto;

  return {
    routeId: route.id,
    route,
    montoOrigen,
    currencyOrigen,
    currencyDestino,
    tasaMid,
    tasaEfectiva: montoOrigen > 0 ? neto / montoOrigen : 0,
    desglose: [
      { concepto: CONCEPTO_BRUTO, hopRailId: '', monto: bruto, currency: currencyDestino },
      ...costos,
      { concepto: CONCEPTO_NETO, hopRailId: '', monto: neto, currency: currencyDestino },
    ],
    costoTotal,
    costoTotalPct: bruto > 0 ? (costoTotal / bruto) * 100 : 0,
    neto,
    etaMinutes: route.hops.reduce((s, h) => s + h.etaMinutes, 0),
    registrosGenerados: route.hops.length,
    frictionRisk: route.hops.reduce<FrictionRisk>(
      (worst, h) => (RISK_ORDER.indexOf(h.frictionRisk) > RISK_ORDER.indexOf(worst) ? h.frictionRisk : worst),
      'low',
    ),
    expiresAt: now + QUOTE_TTL_MS,
  };
}

export function quoteRoutes(routes: Route[], montoOrigen: number, options: QuoteOptions = {}): Quote[] {
  return routes.map((r) => quoteRoute(r, montoOrigen, options));
}

/** Copia ordenada de mayor a menor neto; a igual neto, menos saltos primero. */
export function sortQuotesByNeto(quotes: Quote[]): Quote[] {
  return [...quotes].sort((a, b) => Math.round(b.neto) - Math.round(a.neto) || a.registrosGenerados - b.registrosGenerados);
}

export function isFragmented(quote: Quote): boolean {
  return quote.registrosGenerados > 1;
}
