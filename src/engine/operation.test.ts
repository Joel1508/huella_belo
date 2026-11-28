import { describe, expect, it } from 'vitest';
import { PAYMENT_RAILS } from '../data/rails';
import { TRACE_EVENTS } from '../data/events';
import { quoteRoute } from './quote';
import { chainTargetFor, quoteToTraceEvents } from './operation';

const rail = (id: string) => PAYMENT_RAILS.find((r) => r.id === id)!;

describe('quoteToTraceEvents', () => {
  it('un evento por salto, encadenado, con huella heredada y sin ingreso nuevo', () => {
    const quote = quoteRoute({ id: 'x', hops: [rail('rail-usd-nequi-instant'), rail('rail-nequi-bancolombia-own')] }, 2000, { now: 0 });
    const evts = quoteToTraceEvents({
      quote, fromAccountId: 'acc-belo-usd', toAccountId: 'acc-bancolombia-cop',
      rootTraceId: 'trc-test', existingEvents: TRACE_EVENTS, now: 0,
    });
    expect(evts).toHaveLength(2);
    expect(evts.map((e) => e.eventType)).toEqual(['fx_conversion', 'own_account_transfer']);
    expect(evts.every((e) => e.rootTraceId === 'trc-test' && !e.countsAsNewIncome)).toBe(true);
    expect(evts[1].parentEventId).toBe(evts[0].id);
    expect(evts[0].toAccountId).toBe('acc-nequi-cop');
    expect(evts[0].originFingerprint).toBe('FP-RUT-10000000017-EMP-NORTHSTAR-202611');
    expect(evts[1].netAmount).toBeCloseTo(quote.neto, 4);
  });
});

describe('quoteToTraceEvents encadenado (modo demo limpio)', () => {
  const base = TRACE_EVENTS.filter((e) => e.id === 'evt-07');
  const root = base[0].rootTraceId;

  it('engancha la conversión y luego un traslado propio a la huella de evt-07', () => {
    const q1 = quoteRoute({ id: 'a', hops: [rail('rail-usd-bancolombia-direct')] }, 2000, { now: 0 });
    const op1 = quoteToTraceEvents({
      quote: q1, fromAccountId: 'acc-belo-usd', toAccountId: 'acc-bancolombia-cop',
      rootTraceId: root, operationId: 'op-1', existingEvents: base,
      chainTo: chainTargetFor(root, base), now: Date.parse('2026-11-20T00:00:00Z'),
    });
    expect(op1[0]).toMatchObject({
      rootTraceId: root, parentEventId: 'evt-07', originFingerprint: base[0].originFingerprint, id: 'op-1-h1',
    });

    const all = [...base, ...op1];
    const q2 = quoteRoute({ id: 'b', hops: [rail('rail-bancolombia-nequi-own')] }, 100000, { now: 0 });
    const op2 = quoteToTraceEvents({
      quote: q2, fromAccountId: 'acc-bancolombia-cop', toAccountId: 'acc-nequi-cop',
      rootTraceId: root, operationId: 'op-2', existingEvents: all,
      chainTo: chainTargetFor(root, all), now: Date.parse('2026-11-21T00:00:00Z'),
    });
    expect(op2[0]).toMatchObject({
      rootTraceId: root, parentEventId: 'op-1-h1', originFingerprint: base[0].originFingerprint,
      eventType: 'own_account_transfer', countsAsNewIncome: false,
    });
  });
});
