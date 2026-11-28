import { describe, expect, it } from 'vitest';
import { PAYMENT_RAILS } from '../data/rails';
import { TRACE_EVENTS } from '../data/events';
import { quoteRoute } from './quote';
import { quoteToTraceEvents } from './operation';
import { buildOriginPacket, findPacketByCode, maskTaxId, simulatedSha256, verifyPacketHash } from './packet';

const rail = (id: string) => PAYMENT_RAILS.find((r) => r.id === id)!;

describe('buildOriginPacket', () => {
  it('arma el paquete de un ingreso laboral con datos mínimos y hash estable', () => {
    const p = buildOriginPacket('trc-oct-2026-001', TRACE_EVENTS);
    expect(p.code).toMatch(/^HUE-[0-9A-F]{4}$/);
    expect(p.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(buildOriginPacket('trc-oct-2026-001', TRACE_EVENTS).hash).toBe(p.hash);
    expect(p.titular).toEqual({ nombre: 'Sofía Ramírez', rutEnmascarado: '1.***.***.001-7' });
    expect(p.origen).toMatchObject({ contraparte: 'Northstar Cloud Labs Inc.', nit: '901.784.320-4', pais: 'US' });
    expect(p.esTrasladoPropio).toBe(false);
    expect(p.datosMinimosCambio).toMatchObject({ monto: 2000, moneda: 'USD', numeralSugerido: 'A validar por el IMC' });
    expect(p.datosMinimosCambio.soportes.length).toBeGreaterThan(0);
    expect(p.saltos).toHaveLength(6);
    expect(new Date(p.consentimiento.expiraAt).getTime()).toBeGreaterThan(new Date(p.consentimiento.otorgadoAt).getTime());
    expect(verifyPacketHash(p, TRACE_EVENTS)).toBe(true);
    expect(findPacketByCode(p.code, TRACE_EVENTS)?.rootTraceId).toBe('trc-oct-2026-001');
  });

  it('marca como traslado propio una operación confirmada y conserva el origen laboral', () => {
    const quote = quoteRoute({ id: 'x', hops: [rail('rail-usd-nequi-instant')] }, 500, { now: 0 });
    const evts = quoteToTraceEvents({
      quote, fromAccountId: 'acc-belo-usd', toAccountId: 'acc-nequi-cop',
      rootTraceId: 'trc-test', existingEvents: TRACE_EVENTS, now: 0,
    });
    const all = [...TRACE_EVENTS, ...evts];
    const p = buildOriginPacket('trc-test', all, { otorgadoAt: '2026-11-28T00:00:00.000Z' });
    expect(p.esTrasladoPropio).toBe(true);
    expect(p.origen?.contraparte).toBe('Northstar Cloud Labs Inc.');
    expect(p.saltos[0].externo).toBe(true);
    expect(p.saltos).toHaveLength(2);
    expect(p.consentimiento.expiraAt).toBe('2026-12-28T00:00:00.000Z');

    const tampered = all.map((e) => (e.id === evts[0].id ? { ...e, netAmount: e.netAmount + 1 } : e));
    expect(verifyPacketHash(p, tampered)).toBe(false);
  });

  it('utilidades: hash de 64 hex y RUT enmascarado', () => {
    expect(simulatedSha256('a')).not.toBe(simulatedSha256('b'));
    expect(maskTaxId('900.000.001-2')).toBe('9**.***.001-2');
  });
});
