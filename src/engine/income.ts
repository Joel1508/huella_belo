import type { Account, TraceEvent, TraceEventType } from '../types';
import { ACCOUNTS } from '../data/accounts';
import { TRACE_EVENTS } from '../data/events';

/** Convierte a COP usando la tasa mid registrada en el evento. */
export function toCop(amount: number, currency: string, fxMidRateUsed: number): number {
  return currency === 'COP' ? amount : amount * fxMidRateUsed;
}

const ownIds = (accounts: Account[]) => new Set(accounts.filter((a) => a.isOwnAccount).map((a) => a.id));

/** Un evento es abono visible si deposita un monto > 0 en una cuenta propia. */
function isOwnCredit(e: TraceEvent, own: Set<string>): boolean {
  return !!e.toAccountId && own.has(e.toAccountId) && e.netAmount > 0;
}

/** Valor en COP que llega a la cuenta destino (lo que "ve" la entidad receptora). */
export function creditCop(e: TraceEvent): number {
  return toCop(e.netAmount, e.netCurrency, e.fxMidRateUsed);
}

/** Suma ingenua: todo abono a cuentas propias, como lo vería cada entidad por separado. */
export function incomeAparente(events: TraceEvent[] = TRACE_EVENTS, accounts: Account[] = ACCOUNTS): number {
  const own = ownIds(accounts);
  return events.filter((e) => isOwnCredit(e, own)).reduce((s, e) => s + creditCop(e), 0);
}

/** Ingreso real: solo eventos marcados como ingreso nuevo. */
export function incomeReal(events: TraceEvent[] = TRACE_EVENTS): number {
  return events.filter((e) => e.countsAsNewIncome).reduce((s, e) => s + creditCop(e), 0);
}

const MOTIVOS: Record<TraceEventType, string> = {
  labor_income: 'Ingreso laboral sin marca de ingreso nuevo',
  fx_conversion: 'Conversión de moneda de un ingreso ya contado (mismo origen)',
  own_account_transfer: 'Traslado entre cuentas propias (mismo RUT)',
  third_party_payment: 'Pago a tercero: es un egreso, no un ingreso',
  trace_attestation: 'Registro de atestación: no mueve dinero',
};

export interface ExcludedEvent {
  event: TraceEvent;
  motivo: string;
  /** COP que este evento sumaba en el ingreso aparente (0 si no era abono a cuenta propia). */
  montoAparenteCop: number;
}

/** Eventos que no cuentan como ingreso real, con su motivo. */
export function excludedEvents(events: TraceEvent[] = TRACE_EVENTS, accounts: Account[] = ACCOUNTS): ExcludedEvent[] {
  const own = ownIds(accounts);
  return events
    .filter((e) => !e.countsAsNewIncome)
    .map((e) => ({
      event: e,
      motivo: MOTIVOS[e.eventType],
      montoAparenteCop: isOwnCredit(e, own) ? creditCop(e) : 0,
    }));
}

export interface IncomeSummary {
  aparente: number;
  real: number;
  dobleConteoEvitado: number;
  excluidos: ExcludedEvent[];
}

export function incomeSummary(events: TraceEvent[] = TRACE_EVENTS, accounts: Account[] = ACCOUNTS): IncomeSummary {
  const aparente = incomeAparente(events, accounts);
  const real = incomeReal(events);
  return { aparente, real, dobleConteoEvitado: aparente - real, excluidos: excludedEvents(events, accounts) };
}
