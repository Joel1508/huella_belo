import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Clock, Fingerprint, RefreshCw, ShieldCheck, X } from 'lucide-react'
import type { Quote } from '../types'
import { ACCOUNTS } from '../data/accounts'
import { quoteRoutes } from '../engine/quote'
import { formatEta, formatMoney, formatPct, formatRate } from '../lib/format'
import { Waterfall, type ConfirmLocationState } from './Simulator'
import { useOperations } from '../store/OperationsContext'

const CANCEL_REASONS = ['Costo alto', 'No entiendo el costo', 'Tarda mucho', 'Otro'] as const
const CANCEL_STORAGE_KEY = 'huella.cancelReasons'

function recordCancelReason(reason: string, quote: Quote) {
  try {
    const prev = JSON.parse(localStorage.getItem(CANCEL_STORAGE_KEY) ?? '[]') as unknown[]
    prev.push({ reason, routeId: quote.routeId, at: new Date().toISOString() })
    localStorage.setItem(CANCEL_STORAGE_KEY, JSON.stringify(prev))
  } catch {
    // Métrica opcional del prototipo; si el almacenamiento falla no bloquea el flujo.
  }
}

export default function Confirm() {
  const navigate = useNavigate()
  const state = useLocation().state as ConfirmLocationState | null
  const { addConfirmedQuote } = useOperations()

  const [quote, setQuote] = useState<Quote | null>(state?.quote ?? null)
  const [now, setNow] = useState(() => Date.now())
  const [reviewed, setReviewed] = useState(false)
  const [rootTraceId, setRootTraceId] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    if (rootTraceId) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [rootTraceId])

  if (!quote || !state) {
    return (
      <div className="max-w-lg mx-auto bg-surface rounded-2xl border border-slate-200 p-6 text-center space-y-3">
        <p className="text-slate-600">No hay una cotización para confirmar.</p>
        <Link to="/simulador" className="inline-flex items-center gap-2 text-brand-ink font-medium hover:underline">
          <ArrowLeft size={16} /> Ir al simulador
        </Link>
      </div>
    )
  }

  const { form } = state
  const origin = ACCOUNTS.find((a) => a.id === form.originId)
  const destination = ACCOUNTS.find((a) => a.id === form.destinationId)
  const remainingMs = Math.max(0, quote.expiresAt - now)
  const remaining = Math.ceil(remainingMs / 1000)
  const expired = remainingMs === 0
  const canConfirm = reviewed && !expired

  const requote = () => {
    const [fresh] = quoteRoutes([quote.route], quote.montoOrigen)
    setQuote(fresh)
    setNow(Date.now())
    setReviewed(false)
  }

  const backToSimulator = () => navigate('/simulador', { state: { form } })

  if (rootTraceId) {
    return (
      <div className="max-w-lg mx-auto bg-surface rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <CheckCircle2 size={48} className="mx-auto text-emerald-500" />
        <h1 className="text-2xl sm:text-3xl font-bold">Operación confirmada (simulada)</h1>
        <p className="text-slate-600 text-sm">
          Recibirás {formatMoney(quote.neto, quote.currencyDestino)} en {destination?.provider}. Todos los saltos
          comparten la misma huella de origen.
        </p>
        <div className="rounded-lg bg-brand-soft px-4 py-3 text-sm">
          <div className="text-xs text-slate-500">rootTraceId</div>
          <code className="font-mono text-brand-ink font-medium">{rootTraceId}</code>
        </div>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            to={`/huella/${rootTraceId}`}
            className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 shadow-glow text-sm font-medium text-white hover:bg-brand-strong"
          >
            <Fingerprint size={16} /> Ver huella
          </Link>
          <Link to="/simulador" className="inline-flex items-center rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
            Nueva simulación
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Confirmación</h1>
          <p className="text-slate-500 text-sm mt-1">Revisa el resumen. Nada se mueve hasta que confirmes.</p>
        </div>
        <div
          className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium tabular-nums ${
            expired ? 'bg-rose-100 text-rose-700' : remaining <= 10 ? 'bg-amber-100 text-amber-800' : 'bg-brand-soft text-brand-ink'
          }`}
        >
          <Clock size={16} />
          {expired ? 'Cotización expirada' : `Expira en ${remaining} s`}
        </div>
      </div>

      <div className="bg-surface rounded-2xl border border-slate-200 divide-y divide-slate-100">
        <div className="p-5 grid sm:grid-cols-2 gap-4 text-sm">
          <Field label="Desde" value={origin ? `${origin.label} · ${origin.provider}` : quote.currencyOrigen} sub={origin?.accountMask} />
          <Field label="Hacia" value={destination ? `${destination.label} · ${destination.provider}` : quote.currencyDestino} sub={destination?.accountMask} />
          <Field label="Envías" value={formatMoney(quote.montoOrigen, quote.currencyOrigen)} />
          <Field label="Recibes (neto)" value={formatMoney(quote.neto, quote.currencyDestino)} strong />
          <Field
            label="Tasa mid / tasa efectiva"
            value={`${formatRate(quote.tasaMid)} / ${formatRate(quote.tasaEfectiva)}`}
            sub={`${quote.currencyDestino} por ${quote.currencyOrigen}`}
          />
          <Field
            label="Costo total"
            value={`${formatMoney(quote.costoTotal, quote.currencyDestino)} (${formatPct(quote.costoTotalPct)})`}
          />
          <Field label="ETA" value={formatEta(quote.etaMinutes)} />
          <Field label="Registros generados" value={String(quote.registrosGenerados)} sub={quote.route.hops.map((h) => h.name).join(' → ')} />
        </div>
        <div className="p-5">
          <Waterfall quote={quote} />
        </div>
        <div className="p-5 space-y-4">
          {expired && (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">
              La cotización expiró. Recotiza para ver tasas actualizadas.
              <button
                type="button"
                onClick={requote}
                className="inline-flex items-center gap-1.5 rounded-lg bg-surface border border-rose-200 px-3 py-1.5 font-medium hover:bg-rose-100"
              >
                <RefreshCw size={14} /> Recotizar
              </button>
            </div>
          )}
          <label className="flex items-start gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-brand"
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
            />
            <span>
              <span className="font-medium">Revisé costo total, tasa y monto neto</span>
              <span className="block text-slate-500 text-xs">Obligatorio para confirmar.</span>
            </span>
          </label>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCancelling(true)}
              className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={() => setRootTraceId(addConfirmedQuote(quote, form.originId, form.destinationId))}
              className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 shadow-glow text-sm font-medium text-white hover:bg-brand-strong disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ShieldCheck size={16} /> Confirmar
            </button>
          </div>
        </div>
      </div>

      {cancelling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm bg-surface rounded-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">¿Por qué cancelas?</h2>
              <button type="button" onClick={() => setCancelling(false)} aria-label="Cerrar" className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-2">
              {CANCEL_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => {
                    recordCancelReason(reason, quote)
                    backToSimulator()
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-left hover:border-brand hover:bg-brand-soft"
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Field({ label, value, sub, strong }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={strong ? 'text-lg font-semibold' : 'font-medium'}>{value}</div>
      {sub && <div className="text-xs text-slate-400">{sub}</div>}
    </div>
  )
}
