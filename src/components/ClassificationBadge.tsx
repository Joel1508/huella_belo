import type { IncomeClassification } from '../types'

const CLASS_BADGE: Record<IncomeClassification, { label: string; className: string }> = {
  real_income: { label: 'Ingreso real', className: 'bg-emerald-100 text-emerald-800' },
  conversion_only: { label: 'Solo conversión', className: 'bg-slate-200 text-slate-700' },
  own_transfer: { label: 'Traslado propio', className: 'bg-sky-100 text-sky-800' },
  expense_payment: { label: 'Pago / egreso', className: 'bg-orange-100 text-orange-800' },
}

export default function ClassificationBadge({ value }: { value: IncomeClassification }) {
  const { label, className } = CLASS_BADGE[value]
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ${className}`}>
      {label}
    </span>
  )
}
