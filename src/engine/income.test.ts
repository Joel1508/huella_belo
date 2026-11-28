import { describe, expect, it } from 'vitest';
import { TRACE_EVENTS } from '../data/events';
import { excludedEvents, incomeAparente, incomeReal, incomeSummary } from './income';

describe('income', () => {
  it('ingreso real = solo las dos nóminas en COP', () => {
    expect(incomeReal()).toBe(2000 * 4010 + 2000 * 4015);
  });

  it('ingreso aparente suma todos los abonos a cuentas propias', () => {
    // oct: 8.020.000 + 5.551.748 + 949.050 + 1.593.100 ; nov: 8.030.000 + 5.941.798 + 849.150 + 1.393.400 + 249.750 + 979.147
    expect(incomeAparente()).toBe(16_113_898 + 17_443_245);
  });

  it('el resumen cuadra y el aparente supera al real', () => {
    const s = incomeSummary();
    expect(s.dobleConteoEvitado).toBe(s.aparente - s.real);
    expect(s.aparente).toBeGreaterThan(s.real);
    const sumExcluidos = s.excluidos.reduce((t, x) => t + x.montoAparenteCop, 0);
    expect(sumExcluidos).toBe(s.dobleConteoEvitado);
  });

  it('lista los excluidos con motivo', () => {
    const ex = excludedEvents();
    expect(ex).toHaveLength(TRACE_EVENTS.filter((e) => !e.countsAsNewIncome).length);
    expect(ex.every((x) => x.motivo.length > 0)).toBe(true);
    const pago = ex.find((x) => x.event.id === 'evt-05')!;
    expect(pago.montoAparenteCop).toBe(0);
    expect(pago.motivo).toMatch(/tercero/);
  });
});
