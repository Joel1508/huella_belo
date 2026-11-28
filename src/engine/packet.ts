import type { Account, Counterparty, CurrencyCode, TraceEvent, TraceEventType } from '../types';
import { ACCOUNTS } from '../data/accounts';
import { COUNTERPARTIES } from '../data/counterparties';

/**
 * Paquete de Origen: resumen mínimo y verificable del origen de unos fondos, que la titular
 * decide compartir con el banco receptor. Todo es simulado: el hash NO es criptográfico.
 */
export interface PacketHop {
  eventId: string;
  eventType: TraceEventType;
  descripcion: string;
  desde: string;
  hacia: string;
  monto: number;
  moneda: CurrencyCode;
  neto: number;
  monedaNeto: CurrencyCode;
  /** true si el salto pertenece a otra huella (el ingreso que fondeó esta operación). */
  externo: boolean;
}

export interface OriginPacket {
  code: string;
  rootTraceId: string;
  originFingerprint: string;
  hash: string;
  hashAlgoritmo: 'sha256-simulado';
  titular: { nombre: string; rutEnmascarado: string };
  origen: { contraparte: string; nit: string; pais: string; paisNombre: string; relacion: string } | null;
  naturaleza: string;
  datosMinimosCambio: {
    concepto: string;
    monto: number;
    moneda: CurrencyCode;
    numeralSugerido: 'A validar por el IMC';
    soportes: string[];
  };
  saltos: PacketHop[];
  esTrasladoPropio: boolean;
  consentimiento: { otorgadoAt: string; expiraAt: string };
}

export interface BuildPacketOptions {
  accounts?: Account[];
  counterparties?: Counterparty[];
  /** ISO; por defecto, la fecha del último evento de la huella. */
  otorgadoAt?: string;
  vigenciaDias?: number;
}

export const CONSENT_DAYS = 30;

const NATURALEZA: Record<TraceEventType, string> = {
  labor_income: 'Ingreso laboral',
  fx_conversion: 'Conversión de moneda',
  own_account_transfer: 'Traslado entre cuentas propias',
  third_party_payment: 'Pago a tercero',
  trace_attestation: 'Atestación de origen',
};

/** Hash determinista de 256 bits (64 hex) — imitación simple de SHA-256, NO criptográfico. */
export function simulatedSha256(input: string): string {
  let out = '';
  for (let seed = 0; seed < 8; seed++) {
    let h = (0x811c9dc5 ^ Math.imul(seed + 1, 0x9e3779b1)) >>> 0;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    out += (h >>> 0).toString(16).padStart(8, '0');
  }
  return out;
}

/** `1.000.000.001-7` → `1.***.***.001-7`: conserva el primer dígito, los 3 últimos y el DV. */
export function maskTaxId(taxId: string): string {
  const [body, dv] = taxId.split('-');
  const total = body.replace(/\D/g, '').length;
  let seen = 0;
  const masked = body.replace(/\d/g, (d) => {
    seen++;
    return seen === 1 || seen > total - 3 ? d : '*';
  });
  return dv !== undefined ? `${masked}-${dv}` : masked;
}

function packetHashInput(rootTraceId: string, fingerprint: string, events: TraceEvent[]): string {
  const montos = events.map((e) => `${e.id}:${e.amount.toFixed(2)}${e.currency}>${e.netAmount.toFixed(2)}${e.netCurrency}`);
  return [rootTraceId, fingerprint, ...montos].join('|');
}

const byTime = (a: TraceEvent, b: TraceEvent) =>
  new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime() || a.id.localeCompare(b.id);

function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(['es'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * Construye el Paquete de Origen de una huella. `events` puede incluir eventos de otras huellas:
 * se usan para seguir parentEventId hasta el ingreso que originó los fondos.
 */
export function buildOriginPacket(
  rootTraceId: string,
  events: TraceEvent[],
  options: BuildPacketOptions = {},
): OriginPacket {
  const { accounts = ACCOUNTS, counterparties = COUNTERPARTIES, vigenciaDias = CONSENT_DAYS } = options;
  const own = events.filter((e) => e.rootTraceId === rootTraceId).sort(byTime);
  if (own.length === 0) throw new Error(`Huella desconocida: ${rootTraceId}`);

  // Sube por parentEventId (cruzando huellas) hasta el evento sin padre: el origen de los fondos.
  const byId = new Map(events.map((e) => [e.id, e]));
  let originEvent = own[0];
  const seen = new Set<string>();
  while (originEvent.parentEventId && byId.has(originEvent.parentEventId) && !seen.has(originEvent.id)) {
    seen.add(originEvent.id);
    originEvent = byId.get(originEvent.parentEventId)!;
  }
  const originIsExternal = originEvent.rootTraceId !== rootTraceId;

  const accountLabel = (id?: string) => {
    const a = id ? accounts.find((x) => x.id === id) : undefined;
    return a ? `${a.provider} · ${a.accountMask}` : null;
  };
  const cp = originEvent.counterpartyId ? counterparties.find((c) => c.id === originEvent.counterpartyId) : undefined;
  const cpName = cp?.name ?? null;
  const toHop = (e: TraceEvent, externo: boolean): PacketHop => ({
    eventId: e.id,
    eventType: e.eventType,
    descripcion: e.description,
    desde: accountLabel(e.fromAccountId) ?? (e.counterpartyId === cp?.id ? cpName : null) ?? '—',
    hacia: accountLabel(e.toAccountId) ?? '—',
    monto: e.amount,
    moneda: e.currency,
    neto: e.netAmount,
    monedaNeto: e.netCurrency,
    externo,
  });
  const saltos = [...(originIsExternal ? [toHop(originEvent, true)] : []), ...own.map((e) => toHop(e, false))];

  const titularAccount = accounts.find((a) => a.taxId === own[0].taxId);
  const fingerprint = own[0].originFingerprint;
  const hash = simulatedSha256(packetHashInput(rootTraceId, fingerprint, own));
  const esTrasladoPropio = own.every((e) => !e.countsAsNewIncome && e.eventType !== 'third_party_payment');

  const first = own[0];
  const naturalezaOrigen = NATURALEZA[originEvent.eventType];
  const naturaleza = esTrasladoPropio ? `Traslado entre cuentas propias · origen: ${naturalezaOrigen.toLowerCase()}` : naturalezaOrigen;
  const concepto = esTrasladoPropio
    ? `Monetización/traslado de divisas propias de origen ${naturalezaOrigen.toLowerCase()}`
    : originEvent.eventType === 'labor_income'
      ? 'Ingreso por servicios personales prestados a contraparte del exterior'
      : naturalezaOrigen;

  const soportes = [
    ...(cp ? [`Contrato / certificado de ${cp.relationship === 'employer' ? 'vinculación laboral' : 'servicios'} — ${cp.name} (simulado)`] : []),
    `Comprobante de abono de origen ${originEvent.id} (simulado)`,
    ...own.filter((e) => e.eventType === 'fx_conversion').map((e) => `Liquidación de conversión ${e.id} (simulado)`),
    `Huella de origen ${fingerprint}`,
  ];

  const otorgadoAt = options.otorgadoAt ?? new Date(own[own.length - 1].timestamp).toISOString();
  const expiraAt = new Date(new Date(otorgadoAt).getTime() + vigenciaDias * 86_400_000).toISOString();

  return {
    code: `HUE-${hash.slice(0, 4).toUpperCase()}`,
    rootTraceId,
    originFingerprint: fingerprint,
    hash,
    hashAlgoritmo: 'sha256-simulado',
    titular: {
      nombre: titularAccount?.ownerName ?? '—',
      rutEnmascarado: maskTaxId(first.taxId),
    },
    origen: cp
      ? { contraparte: cp.name, nit: cp.taxId, pais: cp.country, paisNombre: countryName(cp.country), relacion: cp.categoryLabel }
      : null,
    naturaleza,
    datosMinimosCambio: {
      concepto,
      monto: first.amount,
      moneda: first.currency,
      numeralSugerido: 'A validar por el IMC',
      soportes,
    },
    saltos,
    esTrasladoPropio,
    consentimiento: { otorgadoAt, expiraAt },
  };
}

/** Recalcula el hash a partir de los eventos y lo compara con el del paquete. */
export function verifyPacketHash(packet: OriginPacket, events: TraceEvent[]): boolean {
  const own = events.filter((e) => e.rootTraceId === packet.rootTraceId).sort(byTime);
  if (own.length === 0) return false;
  return simulatedSha256(packetHashInput(packet.rootTraceId, own[0].originFingerprint, own)) === packet.hash;
}

/** Busca el paquete cuyo código coincide entre todas las huellas conocidas. */
export function findPacketByCode(code: string, events: TraceEvent[]): OriginPacket | undefined {
  const roots = [...new Set(events.map((e) => e.rootTraceId))];
  for (const root of roots) {
    const p = buildOriginPacket(root, events);
    if (p.code === code.toUpperCase()) return p;
  }
  return undefined;
}
