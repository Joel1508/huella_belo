import type { AccountType, CurrencyCode, PaymentRail, Route } from '../types';
import { PAYMENT_RAILS } from '../data/rails';

export interface RouteEndpoint {
  type: AccountType;
  currency: CurrencyCode;
}

export interface GenerateRoutesOptions {
  rails?: PaymentRail[];
  maxHops?: number;
  /** Incluir rieles de pago a terceros (por defecto no: el simulador mueve dinero entre cuentas propias). */
  includeThirdPartyRails?: boolean;
}

export const MAX_HOPS = 3;

/** Un riel es de salida a tercero si su id lo declara (convención de src/data/rails.ts). */
export function isThirdPartyRail(rail: PaymentRail): boolean {
  return rail.id.includes('thirdparty');
}

export function routeId(hops: PaymentRail[]): string {
  return hops.map((h) => h.id).join('>');
}

/**
 * Genera todas las rutas de 1 a `maxHops` saltos encadenando rieles: cada salto
 * debe partir del tipo de cuenta y moneda donde terminó el anterior.
 * Un mismo riel no se repite dentro de una ruta. Orden: menos saltos primero.
 */
export function generateRoutes(
  origin: RouteEndpoint,
  destination: RouteEndpoint,
  options: GenerateRoutesOptions = {},
): Route[] {
  const {
    rails = PAYMENT_RAILS,
    maxHops = MAX_HOPS,
    includeThirdPartyRails = false,
  } = options;
  const usable = rails.filter((r) => includeThirdPartyRails || !isThirdPartyRail(r));
  const routes: Route[] = [];

  const walk = (current: RouteEndpoint, path: PaymentRail[]) => {
    if (path.length >= maxHops) return;
    for (const rail of usable) {
      if (rail.fromAccountType !== current.type || rail.fromCurrency !== current.currency) continue;
      if (path.some((h) => h.id === rail.id)) continue;
      const next = [...path, rail];
      if (rail.toAccountType === destination.type && rail.toCurrency === destination.currency) {
        routes.push({ id: routeId(next), hops: next });
      }
      walk({ type: rail.toAccountType, currency: rail.toCurrency }, next);
    }
  };

  walk(origin, []);
  return routes.sort((a, b) => a.hops.length - b.hops.length);
}
