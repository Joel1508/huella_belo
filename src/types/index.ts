export type CurrencyCode = 'USD' | 'COP' | 'EUR' | 'MXN';

export type AccountType =
  | 'digital_usd_wallet'
  | 'bank_cop'
  | 'mobile_wallet_cop';

export type FrictionRisk = 'low' | 'medium' | 'high';

export type CounterpartyRelationship =
  | 'employer'
  | 'freelance_client'
  | 'third_party';

export type TraceEventType =
  | 'labor_income'
  | 'fx_conversion'
  | 'own_account_transfer'
  | 'third_party_payment'
  | 'trace_attestation';

export type IncomeClassification =
  | 'real_income'
  | 'conversion_only'
  | 'own_transfer'
  | 'expense_payment';

export interface Account {
  id: string;
  ownerName: string;
  taxId: string;
  taxIdType: 'RUT' | 'NIT';
  label: string;
  provider: string;
  type: AccountType;
  currency: CurrencyCode;
  country: string;
  balance: number;
  accountMask: string;
  isOwnAccount: boolean;
  status: 'active';
}

export interface Counterparty {
  id: string;
  name: string;
  relationship: CounterpartyRelationship;
  taxId: string;
  taxIdType: 'NIT' | 'RUT';
  country: string;
  defaultCurrency: CurrencyCode;
  categoryLabel: string;
  verified: boolean;
}

export interface PaymentRail {
  id: string;
  name: string;
  fromAccountType: AccountType;
  toAccountType: AccountType;
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  spreadBps: number;
  fixedFee: number;
  percentageFeeBps: number;
  etaMinutes: number;
  frictionRisk: FrictionRisk;
  notes: string;
}

export interface FxRate {
  id: string;
  pair: string;
  baseCurrency: CurrencyCode;
  quoteCurrency: CurrencyCode;
  midRate: number;
  referenceLabel: string;
  updatedAt: string;
}

export interface TraceEvent {
  id: string;
  traceId: string;
  rootTraceId: string;
  parentEventId: string | null;
  timestamp: string;
  eventType: TraceEventType;
  incomeClassification: IncomeClassification;
  countsAsNewIncome: boolean;
  taxId: string;
  counterpartyId: string | null;
  fromAccountId?: string;
  toAccountId?: string;
  railId: string | null;
  amount: number;
  currency: CurrencyCode;
  fxMidRateUsed: number;
  spreadBpsApplied: number;
  feeAmount: number;
  feeCurrency: CurrencyCode;
  netAmount: number;
  netCurrency: CurrencyCode;
  originFingerprint: string;
  description: string;
  status: 'settled' | 'verified';
}

// ---- Tipos del simulador (motor de cotización) ----
export interface Route {
  id: string;
  hops: PaymentRail[];
}

export interface QuoteLine {
  concepto: string;
  hopRailId: string;
  monto: number;
  currency: CurrencyCode;
}

export interface Quote {
  routeId: string;
  route: Route;
  montoOrigen: number;
  currencyOrigen: CurrencyCode;
  currencyDestino: CurrencyCode;
  tasaMid: number;          // tasa mid efectiva origen→destino
  tasaEfectiva: number;     // neto / montoOrigen
  desglose: QuoteLine[];
  costoTotal: number;       // en moneda destino, vs. conversión a tasa mid sin costos
  costoTotalPct: number;
  neto: number;
  etaMinutes: number;
  registrosGenerados: number;
  frictionRisk: FrictionRisk;
  expiresAt: number;        // epoch ms
}
