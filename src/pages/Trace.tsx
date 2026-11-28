import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowRightLeft,
  BadgeCheck,
  Briefcase,
  FileCheck2,
  Fingerprint,
  Repeat,
  Send,
  type LucideIcon,
} from 'lucide-react'
import type { IncomeClassification, TraceEvent, TraceEventType } from '../types'
import { ACCOUNTS } from '../data/accounts'
import { COUNTERPARTIES } from '../data/counterparties'
import { getTraces, type Trace as TraceData } from '../engine/trace'
import { formatMoney, formatRate } from '../lib/format'
import { useAllEvents, useOperations } from '../store/OperationsContext'
import { buildOriginPacket } from '../engine/packet'

const EVENT_ICON: Record<TraceEventType, LucideIcon> = {
  labor_income: Briefcase,
  fx_conversion: Repeat,
  own_account_transfer: ArrowRightLeft,
  third_party_payment: Send,
  trace_attestation: BadgeCheck,
}

const EVENT_LABEL: Record<TraceEventType, string> = {
  labor_income: 'Ingreso laboral',
  fx_conversion: 'Conversión de moneda',
  own_account_transfer: 'Traslado propio',
  third_party_payment: 'Pago a tercero',
  trace_attestation: 'Atestación de origen',
}

const CLASS_BADGE: Record<IncomeClassification, { label: string; className: string }> = {
  real_income: { label: 'Ingreso real', className: 'bg-emerald-100 text-emerald-800' },
  conversion_only: { label: 'Solo conversión', className: 'bg-slate-200 text-slate-700' },
  own_transfer: { label: 'Traslado propio', className: 'bg-sky-100 text-sky-800' },
  expense_payment: { label: 'Pago / egreso', className: 'bg-orange-100 text-orange-800' },
}

const dateFmt = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
const formatDate = (iso: string) => dateFmt.format(new Date(iso))

function accountName(id?: string): string | null {
  if (!id) return null
  const a = ACCOUNTS.find((x) => x.id === id)
  return a ? `${a.provider} · ${a.accountMask}` : id
}

function counterpartyName(id: string | null): string | null {
  return id ? (COUNTERPARTIES.find((c) => c.id === id)?.name ?? id) : null
}

/** Origen y destino legibles: la contraparte ocupa el extremo que no es una cuenta. */
function parties(e: TraceEvent): { from: string; to: string } {
  const cp = counterpartyName(e.counterpartyId)
  return {
    from: accountName(e.fromAccountId) ?? cp ?? '—',
    to: accountName(e.toAccountId) ?? cp ?? '—',
  }
}

function traceSummary(t: TraceData) {
  const first = t.events[0]
  return {
    date: first.timestamp,
    origin: counterpartyName(first.counterpartyId) ?? parties(first).from,
    amount: formatMoney(first.amount, first.currency),
  }
}

export default function Trace() {
  const { rootTraceId } = useParams()
  const events = useAllEvents()
  const traces = useMemo(() => [...getTraces(events)].reverse(), [events]) // más reciente primero
  const selected = rootTraceId ? traces.find((t) => t.rootTraceId === rootTraceId) : traces[0]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">Huella del dinero</h1>
        <p className="text-slate-500 text-sm mt-1">
          Cada pago conserva el hilo de su origen en todos los saltos, para no contarlo dos veces.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-2">
          <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">Huellas</h2>
          {traces.map((t) => {
            const s = traceSummary(t)
            const active = t.rootTraceId === selected?.rootTraceId
            return (
              <Link
                key={t.rootTraceId}
                to={`/huella/${t.rootTraceId}`}
                className={`block rounded-xl border p-3 text-sm transition ${
                  active ? 'border-brand bg-brand-soft' : 'border-slate-200 bg-surface hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{s.origin}</span>
                  <span className="tabular-nums font-medium shrink-0">{s.amount}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{formatDate(s.date)}</span>
                  <span>{t.events.length} eventos</span>
                </div>
                <code className="mt-1 block truncate font-mono text-[11px] text-slate-400">{t.rootTraceId}</code>
              </Link>
            )
          })}
        </aside>

        <section>
          {selected ? (
            <TraceTimeline trace={selected} events={events} />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-surface p-6 text-center text-slate-600">
              No se encontró la huella <code className="font-mono">{rootTraceId}</code>.{' '}
              <Link to="/huella" className="text-brand-ink hover:underline">
                Ver la más reciente
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function TraceTimeline({ trace, events }: { trace: TraceData; events: TraceEvent[] }) {
  const n = trace.flat.length
  const ids = new Set(trace.events.map((e) => e.id))
  const navigate = useNavigate()
  const { grantConsent } = useOperations()

  const generatePacket = () => {
    const packet = buildOriginPacket(trace.rootTraceId, events)
    grantConsent(packet.code)
    navigate(`/verificar/${packet.code}`)
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-b from-[#0b0620] via-[#2a1380] to-brand p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm opacity-80">
            <Fingerprint size={16} /> originFingerprint
          </div>
          <button
            type="button"
            onClick={generatePacket}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/30 hover:bg-white/25"
          >
            <FileCheck2 size={14} /> Generar Paquete de Origen
          </button>
        </div>
        <code className="mt-1 block break-all font-mono text-lg font-semibold">{trace.originFingerprint}</code>
        <p className="mt-2 text-sm opacity-90">
          El origen se conserva en los {n} {n === 1 ? 'salto' : 'saltos'} · rootTraceId{' '}
          <code className="font-mono">{trace.rootTraceId}</code>
        </p>
      </div>

      <ol className="relative">
        {trace.flat.map(({ event: e, depth }, i) => {
          const Icon = EVENT_ICON[e.eventType]
          const badge = CLASS_BADGE[e.incomeClassification]
          const { from, to } = parties(e)
          const isLast = i === trace.flat.length - 1
          const externalParent = e.parentEventId && !ids.has(e.parentEventId) ? e.parentEventId : null
          return (
            <li key={e.id} className="relative flex gap-4 pb-4" style={{ marginLeft: depth * 16 }}>
              {!isLast && <span className="absolute left-5 top-10 bottom-0 w-0.5 bg-brand/30" aria-hidden />}
              <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink ring-4 ring-slate-50">
                <Icon size={18} />
              </div>
              <div className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-surface p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">
                      {EVENT_LABEL[e.eventType]} · {formatDate(e.timestamp)}
                    </div>
                    <div className="font-medium">{e.description}</div>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>{badge.label}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
                  <span>{from}</span>
                  <ArrowRight size={14} className="text-slate-400" />
                  <span>{to}</span>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <Stat label="Monto" value={formatMoney(e.amount, e.currency)} />
                  <Stat label="Neto" value={formatMoney(e.netAmount, e.netCurrency)} />
                  <Stat
                    label="FX mid · spread"
                    value={`${formatRate(e.fxMidRateUsed)} · ${e.spreadBpsApplied} pb`}
                  />
                  <Stat label="Fee" value={formatMoney(e.feeAmount, e.feeCurrency)} />
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
                  <span className={e.countsAsNewIncome ? 'font-medium text-emerald-700' : 'text-slate-500'}>
                    Cuenta como ingreso: {e.countsAsNewIncome ? 'Sí' : 'No'}
                  </span>
                  <code className="font-mono text-slate-400">
                    {e.id}
                    {e.parentEventId && ` ← ${e.parentEventId}`}
                  </code>
                </div>
                {externalParent && (
                  <p className="text-xs text-slate-500">
                    Fondeado por <code className="font-mono">{externalParent}</code>, de otra huella con el mismo origen.
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  )
}
