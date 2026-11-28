import { describe, expect, it } from 'vitest';
import { PAYMENT_RAILS } from '../data/rails';
import { TRACE_EVENTS } from '../data/events';
import { quoteRoute } from './quote';
import { quoteToTraceEvents } from './operation';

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
