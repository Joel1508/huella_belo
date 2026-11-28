import type { Account, PaymentRail, Quote, TraceEvent } from '../types';
import { ACCOUNTS } from '../data/accounts';
import { classifyMovement } from './classify';
import { getMidRate } from './quote';

export interface QuoteToEventsInput {
  quote: Quote;
  fromAccountId: string;
  toAccountId: string;
  rootTraceId: string;
  /** Eventos existentes; se usan para heredar el originFingerprint de los fondos de la cuenta origen. */
  existingEvents: TraceEvent[];
  accounts?: Account[];
  /** epoch ms; inyectable para tests. */
  now?: number;
  /** Prefijo de los ids de evento (por defecto rootTraceId). Necesario si varias operaciones comparten huella. */
  operationId?: string;
  /** Encadena la operación a una huella existente (mismo rootTraceId en vez de una huella nueva). */
  chainTo?: ChainTarget;
}

/** Punto de enganche en una huella existente: su último evento y su huella de origen. */
export interface ChainTarget {
  parentEventId: string;
  originFingerprint: string;
}

/** Último evento de la huella `rootTraceId` (por timestamp) y su originFingerprint. */
export function chainTargetFor(rootTraceId: string, events: TraceEvent[]): ChainTarget | undefined {
  const own = events
    .filter((e) => e.rootTraceId === rootTraceId)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  const last = own[own.length - 1];
  if (!last) return undefined;
  return { parentEventId: last.id, originFingerprint: own[0].originFingerprint };
}

/** Evento que fondeó la cuenta origen: el abono más reciente, priorizando ingresos laborales. */
export function findFundingEvent(fromAccountId: string, events: TraceEvent[]): TraceEvent | undefined {
  const credits = events
    .filter((e) => e.toAccountId === fromAccountId && e.netAmount > 0)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return credits.find((e) => e.eventType === 'labor_income') ?? credits[0];
}

/** Cuenta propia intermedia para un salto (tipo y moneda del riel), evitando las ya usadas. */
function intermediateAccount(hop: PaymentRail, avoid: string[], accounts: Account[]): Account | undefined {
  const candidates = accounts.filter(
    (a) => a.isOwnAccount && a.type === hop.toAccountType && a.currency === hop.toCurrency,
  );
  return candidates.find((a) => !avoid.includes(a.id)) ?? candidates[0];
}

/**
 * Convierte una cotización confirmada en TraceEvents: un evento por salto, todos con el mismo
 * rootTraceId y originFingerprint (heredado del ingreso que fondeó la cuenta origen), encadenados
 * por parentEventId. Ninguno cuenta como ingreso nuevo: es dinero que ya era de la usuaria.
 */
export function quoteToTraceEvents(input: QuoteToEventsInput): TraceEvent[] {
  const { quote, fromAccountId, toAccountId, rootTraceId, existingEvents, accounts = ACCOUNTS, now = Date.now(), chainTo } = input;
  const operationId = input.operationId ?? rootTraceId;
  const byId = (id: string) => accounts.find((a) => a.id === id);
  const origin = byId(fromAccountId);
  const destination = byId(toAccountId);
  if (!origin || !destination) throw new Error('Cuenta origen o destino desconocida');

  const funding = findFundingEvent(fromAccountId, existingEvents);
  const originFingerprint =
    chainTo?.originFingerprint ??
    funding?.originFingerprint ?? `FP-${origin.taxIdType}-${origin.taxId.replace(/\D/g, '')}-OP-${rootTraceId}`;
  const usdCop = getMidRate('USD', 'COP');

  const events: TraceEvent[] = [];
  let current = origin;
  let valor = quote.montoOrigen;
  let parentEventId: string | null = chainTo ? chainTo.parentEventId : (funding?.id ?? null);

  quote.route.hops.forEach((hop, i) => {
    const isLast = i === quote.route.hops.length - 1;
    const next = isLast ? destination : intermediateAccount(hop, [current.id, origin.id, destination.id], accounts);
    if (!next) throw new Error(`Sin cuenta propia para el salto ${hop.name}`);

    const mid = getMidRate(hop.fromCurrency, hop.toCurrency);
    const fee = Math.min(valor, hop.fixedFee + (valor * hop.percentageFeeBps) / 10000);
    const neto = (valor - fee) * mid * (1 - hop.spreadBps / 10000);
    const cls = classifyMovement({ kind: 'account', account: current }, { kind: 'account', account: next });
    const eventType = cls.eventType ?? 'own_account_transfer';
    const id = `${operationId}-h${i + 1}`;

    events.push({
      id,
      traceId: `${id}-trc`,
      rootTraceId,
      parentEventId,
      timestamp: new Date(now + i * 1000).toISOString(),
      eventType,
      incomeClassification: cls.incomeClassification ?? 'own_transfer',
      countsAsNewIncome: false,
      taxId: origin.taxId,
      counterpartyId: null,
      fromAccountId: current.id,
      toAccountId: next.id,
      railId: hop.id,
      amount: valor,
      currency: hop.fromCurrency,
      fxMidRateUsed: hop.fromCurrency === hop.toCurrency ? usdCop : mid,
      spreadBpsApplied: hop.spreadBps,
      feeAmount: fee,
      feeCurrency: hop.fromCurrency,
      netAmount: neto,
      netCurrency: hop.toCurrency,
      originFingerprint,
      description: `${hop.name}: ${current.provider} → ${next.provider} (simulado, confirmado por la usuaria)`,
      status: 'settled',
    });

    parentEventId = id;
    current = next;
    valor = neto;
  });

  return events;
}
