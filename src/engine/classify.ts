import type { Account, Counterparty, IncomeClassification, TraceEventType } from '../types';

export type Party =
  | { kind: 'account'; account: Account }
  | { kind: 'counterparty'; counterparty: Counterparty };

export interface Classification {
  /** null = no encaja en ninguna regla; requiere revisión del usuario. */
  eventType: TraceEventType | null;
  incomeClassification: IncomeClassification | null;
  countsAsNewIncome: boolean;
  reason: string;
}

const INCOME_BY_TYPE: Record<TraceEventType, IncomeClassification> = {
  labor_income: 'real_income',
  fx_conversion: 'conversion_only',
  own_account_transfer: 'own_transfer',
  third_party_payment: 'expense_payment',
  trace_attestation: 'own_transfer',
};

export function incomeClassificationFor(eventType: TraceEventType): IncomeClassification {
  return INCOME_BY_TYPE[eventType];
}

const result = (eventType: TraceEventType, reason: string): Classification => ({
  eventType,
  incomeClassification: INCOME_BY_TYPE[eventType],
  countsAsNewIncome: eventType === 'labor_income',
  reason,
});

/** Clasifica la naturaleza de un movimiento origen → destino según las reglas del motor. */
export function classifyMovement(origin: Party, destination: Party): Classification {
  if (
    origin.kind === 'counterparty' &&
    destination.kind === 'account' &&
    destination.account.isOwnAccount &&
    (origin.counterparty.relationship === 'employer' || origin.counterparty.relationship === 'freelance_client')
  ) {
    return result('labor_income', `Ingreso desde ${origin.counterparty.name} (NIT ${origin.counterparty.taxId})`);
  }

  if (destination.kind === 'counterparty' && destination.counterparty.relationship === 'third_party') {
    return result('third_party_payment', `Pago a tercero ${destination.counterparty.name}`);
  }

  if (origin.kind === 'account' && destination.kind === 'account') {
    const a = origin.account;
    const b = destination.account;
    if (a.taxId === b.taxId) {
      return a.currency === b.currency
        ? result('own_account_transfer', `Mismo ${a.taxIdType} ${a.taxId} y misma moneda: traslado propio`)
        : result('fx_conversion', `Mismo ${a.taxIdType} ${a.taxId}, ${a.currency}→${b.currency}: conversión`);
    }
    return result('third_party_payment', 'Destino con identificación tributaria distinta: sale a tercero');
  }

  return {
    eventType: null,
    incomeClassification: null,
    countsAsNewIncome: false,
    reason: 'Movimiento sin regla de clasificación; requiere revisión del usuario',
  };
}
