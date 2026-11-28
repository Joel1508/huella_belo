import type { Counterparty } from '../types';

export const COUNTERPARTIES: Counterparty[] = [
  {
    id: 'cp-employer-northstar',
    name: 'Northstar Cloud Labs Inc.',
    relationship: 'employer',
    taxId: '901.784.320-4',
    taxIdType: 'NIT',
    country: 'US',
    defaultCurrency: 'USD',
    categoryLabel: 'Empleador extranjero (Nómina remota)',
    verified: true,
  },
  {
    id: 'cp-client-andes-studio',
    name: 'Andes Product Studio SpA',
    relationship: 'freelance_client',
    taxId: '901.912.558-1',
    taxIdType: 'NIT',
    country: 'CL',
    defaultCurrency: 'USD',
    categoryLabel: 'Cliente freelance (Consultoría producto)',
    verified: true,
  },
  {
    id: 'cp-thirdparty-arrendamientos',
    name: 'Inmobiliaria Sabana Central S.A.S.',
    relationship: 'third_party',
    taxId: '830.114.902-6',
    taxIdType: 'NIT',
    country: 'CO',
    defaultCurrency: 'COP',
    categoryLabel: 'Tercero (Canon de arrendamiento)',
    verified: true,
  },
];