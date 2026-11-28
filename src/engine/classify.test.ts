import { describe, expect, it } from 'vitest';
import { ACCOUNTS } from '../data/accounts';
import { COUNTERPARTIES } from '../data/counterparties';
import { classifyMovement, type Party } from './classify';

const acc = (id: string): Party => ({ kind: 'account', account: ACCOUNTS.find((a) => a.id === id)! });
const cp = (id: string): Party => ({ kind: 'counterparty', counterparty: COUNTERPARTIES.find((c) => c.id === id)! });

describe('classifyMovement', () => {
  it('mismo RUT y misma moneda ⇒ traslado propio', () => {
    const r = classifyMovement(acc('acc-bancolombia-cop'), acc('acc-nequi-cop'));
    expect(r.eventType).toBe('own_account_transfer');
    expect(r.countsAsNewIncome).toBe(false);
  });

  it('mismo RUT con cambio de moneda ⇒ conversión', () => {
    expect(classifyMovement(acc('acc-belo-usd'), acc('acc-bancolombia-cop')).eventType).toBe('fx_conversion');
  });

  it('desde empleador o cliente freelance ⇒ ingreso laboral', () => {
    const r = classifyMovement(cp('cp-employer-northstar'), acc('acc-belo-usd'));
    expect(r.eventType).toBe('labor_income');
    expect(r.incomeClassification).toBe('real_income');
    expect(r.countsAsNewIncome).toBe(true);
    expect(classifyMovement(cp('cp-client-andes-studio'), acc('acc-belo-usd')).eventType).toBe('labor_income');
  });

  it('hacia tercero ⇒ pago a tercero', () => {
    const r = classifyMovement(acc('acc-bancolombia-cop'), cp('cp-thirdparty-arrendamientos'));
    expect(r.eventType).toBe('third_party_payment');
    expect(r.incomeClassification).toBe('expense_payment');
  });

  it('sin regla ⇒ requiere revisión', () => {
    expect(classifyMovement(cp('cp-thirdparty-arrendamientos'), acc('acc-nequi-cop')).eventType).toBeNull();
  });
});
