import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Building2,
  ChevronRight,
  CircleDollarSign,
  Fingerprint,
  Send,
  Smartphone,
  Sparkles,
  TrendingUp,
  Layers,
  RotateCcw,
  Eraser,
  type LucideIcon,
} from 'lucide-react'
import { ACCOUNTS } from '../data/accounts'
import { useAllEvents, useOperations } from '../store/OperationsContext'
import { incomeSummary } from '../engine/income'
import { formatMoney, formatPct } from '../lib/format'
import ClassificationBadge from '../components/ClassificationBadge'
import type { AccountType, TraceEventType } from '../types'

const ACCOUNT_ICON: Record<AccountType, LucideIcon> = {
  digital_usd_wallet: CircleDollarSign,
  bank_cop: Building2,
  mobile_wallet_cop: Smartphone,
}

const EVENT_ICON: Record<TraceEventType, LucideIcon> = {
  labor_income: ArrowDownLeft,
  fx_conversion: ArrowLeftRight,
  own_account_transfer: ArrowLeftRight,
  third_party_payment: ArrowUpRight,
  trace_attestation: Fingerprint,
}

const dateFmt = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' })

export default function Home() {
  const events = useAllEvents()
  const { mode, startCleanDemo, restoreSampleData } = useOperations()
  const summary = useMemo(() => incomeSummary(events), [events])
  const recent = useMemo(
    () => [...events].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).slice(0, 6),
    [events],
  )
  const pctEvitado = summary.aparente > 0 ? (summary.dobleConteoEvitado / summary.aparente) * 100 : 0
  const firstName = ACCOUNTS[0]?.ownerName.split(' ')[0] ?? 'Sofía'

  return (
    <div className="space-y-8">
      {/* Saludo + CTA */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#0b0620] via-[#24107a] to-brand px-5 py-7 sm:px-8 sm:py-10">
        <span className="inline-flex rounded-full bg-brand px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-white">
          Mi dinero
        </span>
        <h1 className="mt-4 text-3xl sm:text-5xl font-bold leading-[1.05] text-white">
          Hola, {firstName}.
          <br />
          <span className="text-white/70">Tu dinero, con su huella.</span>
        </h1>
        <p className="mt-3 max-w-md text-sm sm:text-base text-white/70">
          Revisa tus saldos, compara rutas antes de mover tu plata y conserva el origen de cada peso.
        </p>
        <Link
          to="/simulador"
          className="mt-6 inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-base font-semibold text-[#0e0e10] shadow-xl transition-transform hover:scale-[1.02]"
        >
          <Send size={18} /> Simular un envío <ArrowRight size={18} />
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/60">
          {mode === 'limpio' ? (
            <>
              <span className="rounded-full border border-white/30 px-2 py-0.5 text-white/80">Demo en limpio</span>
              <button type="button" onClick={restoreSampleData} className="inline-flex items-center gap-1 hover:text-white hover:underline">
                <RotateCcw size={12} /> Restaurar datos de ejemplo
              </button>
            </>
          ) : (
            <button type="button" onClick={startCleanDemo} className="inline-flex items-center gap-1 hover:text-white hover:underline">
              <Eraser size={12} /> Empezar demo en limpio
            </button>
          )}
        </div>
      </section>

      {/* Cuentas */}
      <section className="space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-widest text-slate-500">Tus cuentas</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {ACCOUNTS.map((a) => {
            const Icon = ACCOUNT_ICON[a.type]
            return (
              <div key={a.id} className="rounded-2xl border border-slate-200 bg-surface p-4 sm:p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
                    <Icon size={18} />
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-slate-500">
                    {a.currency}
                  </span>
                </div>
                <div className="mt-4 text-sm font-medium text-slate-900 truncate">{a.provider}</div>
                <div className="text-xs text-slate-400 truncate">{a.label}</div>
                <div className="mt-2 font-display text-lg sm:text-2xl font-bold tracking-tight tabular-nums truncate">
                  {formatMoney(a.balance, a.currency)}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-400">{a.accountMask}</div>
              </div>
            )
          })}
        </div>
      </section>

      {/* KPIs */}
      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="text-xs font-medium uppercase tracking-widest text-slate-500">Tus ingresos</h2>
          <Link to="/reporte" className="inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:underline">
            Ver reporte <ChevronRight size={16} />
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Kpi
            to="/reporte"
            icon={TrendingUp}
            label="Ingreso real"
            value={formatMoney(summary.real)}
            sub="Trazado desde su origen"
            accent
          />
          <Kpi
            to="/reporte"
            icon={Layers}
            label="Ingreso aparente"
            value={formatMoney(summary.aparente)}
            sub="Suma ingenua de abonos"
          />
          <Kpi
            to="/reporte"
            icon={Sparkles}
            label="Doble conteo evitado"
            value={formatMoney(summary.dobleConteoEvitado)}
            sub={`${formatPct(pctEvitado)} del aparente`}
            mint
          />
        </div>
      </section>

      {/* Movimientos */}
      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="text-xs font-medium uppercase tracking-widest text-slate-500">Últimos movimientos</h2>
          <Link to="/huella" className="inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:underline">
            Ver huella <ChevronRight size={16} />
          </Link>
        </div>
        <ul className="rounded-2xl border border-slate-200 bg-surface divide-y divide-slate-200 overflow-hidden">
          {recent.map((e) => {
            const Icon = EVENT_ICON[e.eventType]
            const outgoing = e.eventType === 'third_party_payment'
            return (
              <li key={e.id}>
                <Link
                  to={`/huella/${e.rootTraceId}`}
                  className="flex items-center gap-3 px-4 py-3.5 hover:bg-slate-100 transition-colors"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                      e.countsAsNewIncome ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{e.description}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <ClassificationBadge value={e.incomeClassification} />
                      <span className="text-xs text-slate-400">{dateFmt.format(new Date(e.timestamp))}</span>
                    </div>
                  </div>
                  <div
                    className={`shrink-0 text-right text-sm font-semibold tabular-nums ${
                      e.countsAsNewIncome ? 'text-emerald-700' : outgoing ? 'text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    {e.countsAsNewIncome ? '+' : outgoing ? '−' : ''}
                    {formatMoney(e.netAmount, e.netCurrency)}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

function Kpi({
  to,
  icon: Icon,
  label,
  value,
  sub,
  accent,
  mint,
}: {
  to: string
  icon: LucideIcon
  label: string
  value: string
  sub: string
  accent?: boolean
  mint?: boolean
}) {
  return (
    <Link
      to={to}
      className={`group block rounded-2xl border p-5 transition-colors ${
        accent ? 'border-brand bg-brand-soft hover:bg-[#2b2056]' : 'border-slate-200 bg-surface hover:border-slate-300'
      }`}
    >
      <div className="flex items-center justify-between text-sm text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Icon size={16} className={accent ? 'text-brand-ink' : mint ? 'text-mint' : undefined} /> {label}
        </span>
        <ChevronRight size={16} className="text-slate-400 transition-transform group-hover:translate-x-0.5" />
      </div>
      <div
        className={`mt-2 font-display text-2xl font-bold tracking-tight tabular-nums ${
          accent ? 'text-brand-ink' : mint ? 'text-mint' : ''
        }`}
      >
        {value}
      </div>
      <div className="mt-1 text-xs text-slate-400">{sub}</div>
    </Link>
  )
}
