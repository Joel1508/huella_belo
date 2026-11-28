import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ChevronDown, Clock, FileCheck2, Fingerprint, Info, RefreshCw, ShieldCheck, X } from 'lucide-react'
import type { Quote } from '../types'
import { ACCOUNTS } from '../data/accounts'
import { quoteRoutes } from '../engine/quote'
import { formatEta, formatMoney, formatPct, formatRate } from '../lib/format'
import { Waterfall, type ConfirmLocationState } from './Simulator'
import { newRootTraceId, useAllEvents, useOperations } from '../store/OperationsContext'
import { buildOriginPacket, type OriginPacket } from '../engine/packet'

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
  const { addConfirmedQuote, draftEvents, grantConsent } = useOperations()
  const allEvents = useAllEvents()

  const [quote, setQuote] = useState<Quote | null>(state?.quote ?? null)
  const [now, setNow] = useState(() => Date.now())
  const [reviewed, setReviewed] = useState(false)
  const [rootTraceId, setRootTraceId] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  // El id de operación se reserva antes de confirmar para poder mostrar el código HUE-XXXX en la referencia.
  const [draftRootTraceId] = useState(newRootTraceId)
  const [attachPacket, setAttachPacket] = useState(true)
  const [showPreview, setShowPreview] = useState(false)
  const [packetCode, setPacketCode] = useState<string | null>(null)

  // Vista previa del paquete con los eventos que se crearían al confirmar (solo antes de confirmar).
  const previewPacket = useMemo<OriginPacket | null>(() => {
    if (!quote || !state || rootTraceId) return null
    try {
      // En modo demo limpio el borrador se encadena a la huella de evt-07 (rootTraceId distinto del draft).
      const draft = draftEvents(quote, state.form.originId, state.form.destinationId, draftRootTraceId)
      if (draft.length === 0) return null
      return buildOriginPacket(draft[0].rootTraceId, [...allEvents, ...draft])
    } catch {
      return null
    }
  }, [quote, state, rootTraceId, draftRootTraceId, allEvents, draftEvents])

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

  const confirm = () => {
    const id = addConfirmedQuote(quote, form.originId, form.destinationId, draftRootTraceId)
    if (attachPacket && previewPacket) {
      grantConsent(previewPacket.code)
      setPacketCode(previewPacket.code)
    }
    setRootTraceId(id)
  }

  const reference = `${attachPacket && previewPacket ? `${previewPacket.code} · ` : ''}${
    previewPacket?.esTrasladoPropio ? 'Traslado entre cuentas propias' : 'Transferencia'
  }`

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
        {packetCode && (
          <div className="rounded-lg border border-slate-200 px-4 py-3 text-sm">
            <div className="text-xs text-slate-500">Paquete de Origen adjunto · referencia del pago</div>
            <code className="font-mono font-semibold">{packetCode}</code>
            <Link to={`/verificar/${packetCode}`} className="block mt-1 text-brand-ink hover:underline">
              Ver lo que verá el banco receptor
            </Link>
          </div>
        )}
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
          <Field label="Referencia / concepto del pago" value={reference} />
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
          <PacketToggle
            packet={previewPacket}
            attach={attachPacket}
            onAttachChange={setAttachPacket}
            open={showPreview}
            onOpenChange={setShowPreview}
          />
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
              onClick={confirm}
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


function PacketToggle({
  packet,
  attach,
  onAttachChange,
  open,
  onOpenChange,
}: {
  packet: OriginPacket | null
  attach: boolean
  onAttachChange: (v: boolean) => void
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  if (!packet) return null
  const d = packet.datosMinimosCambio
  return (
    <div className="rounded-xl border border-slate-200">
      <label className="flex items-start gap-3 p-4 text-sm cursor-pointer">
        <input
          type="checkbox"
          role="switch"
          className="mt-0.5 h-4 w-4 accent-brand"
          checked={attach}
          onChange={(e) => onAttachChange(e.target.checked)}
        />
        <span className="flex-1">
          <span className="flex items-center gap-1.5 font-medium">
            <FileCheck2 size={16} className="text-brand-ink" /> Adjuntar Paquete de Origen a esta transferencia
          </span>
          <span className="block text-slate-500 text-xs">
            El banco receptor podrá verificar el origen con el código{' '}
            <code className="font-mono text-slate-700">{packet.code}</code>. Puedes revocar el acceso cuando quieras.
          </span>
        </span>
      </label>
      {attach && (
        <>
          <button
            type="button"
            onClick={() => onOpenChange(!open)}
            aria-expanded={open}
            className="flex w-full items-center justify-between border-t border-slate-100 px-4 py-2.5 text-sm text-brand-ink hover:bg-slate-100"
          >
            Lo que verá el banco receptor
            <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
          {open && (
            <div className="border-t border-slate-100 p-4 space-y-3 text-sm">
              {packet.esTrasladoPropio && (
                <div className="flex items-start gap-2 rounded-lg bg-sky-100 px-3 py-2 text-sky-800 text-xs">
                  <Info size={14} className="shrink-0 mt-0.5" />
                  Traslado entre cuentas propias: no constituye ingreso nuevo.
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Titular" value={packet.titular.nombre} sub={`RUT ${packet.titular.rutEnmascarado}`} />
                <Field
                  label="Origen"
                  value={packet.origen?.contraparte ?? '—'}
                  sub={packet.origen ? `NIT ${packet.origen.nit} · ${packet.origen.paisNombre}` : undefined}
                />
                <Field label="Naturaleza" value={packet.naturaleza} />
                <Field label="Concepto" value={d.concepto} />
                <Field label="Monto" value={formatMoney(d.monto, d.moneda)} sub={`Numeral: ${d.numeralSugerido}`} />
                <Field
                  label="Saltos / consentimiento"
                  value={`${packet.saltos.length} saltos en la cadena`}
                  sub="Vigencia 30 días desde que confirmes"
                />
              </div>
              <div className="text-xs text-slate-500">
                Soportes: {d.soportes.join(' · ')}
              </div>
              <code className="block break-all font-mono text-[11px] text-slate-400">hash {packet.hash}</code>
            </div>
          )}
        </>
      )}
    </div>
  )
}
