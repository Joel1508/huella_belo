import { useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Clock, FileStack, Layers, Star, Zap } from 'lucide-react'
import type { Account, Quote, QuoteLine } from '../types'
import { ACCOUNTS } from '../data/accounts'
import { generateRoutes } from '../engine/routes'
import { CONCEPTO_BRUTO, CONCEPTO_NETO, isFragmented, quoteRoutes, sortQuotesByNeto } from '../engine/quote'
import { formatEta, formatMoney, formatPct } from '../lib/format'

export interface SimulatorFormState {
  originId: string
  destinationId: string
  amount: number
}

export interface ConfirmLocationState {
  quote: Quote
  form: SimulatorFormState
}

const DEFAULT_FORM: SimulatorFormState = {
  originId: 'acc-belo-usd',
  destinationId: 'acc-bancolombia-cop',
  amount: 2000,
}

type Highlight = 'best' | 'fastest' | 'fragmented'

interface Pick {
  quote: Quote
  highlight?: Highlight
}

/** La mejor (neto), la de menor ETA y las 2 fragmentadas más baratas, sin repetir. */
function pickFeatured(sorted: Quote[]): Pick[] {
  if (sorted.length === 0) return []
  const picks: Pick[] = [{ quote: sorted[0], highlight: 'best' }]
  const taken = new Set([sorted[0].routeId])

  const fastest = [...sorted]
    .filter((q) => !taken.has(q.routeId))
    .sort((a, b) => a.etaMinutes - b.etaMinutes || b.neto - a.neto)[0]
  if (fastest) {
    picks.push({ quote: fastest, highlight: 'fastest' })
    taken.add(fastest.routeId)
  }

  sorted
    .filter((q) => isFragmented(q) && !taken.has(q.routeId))
    .slice(0, 2)
    .forEach((q) => picks.push({ quote: q, highlight: 'fragmented' }))

  return picks
}

function accountOption(a: Account) {
  return `${a.label} · ${a.provider} (${a.currency})`
}

const COUNTRY_LABEL: Record<string, string> = { CO: 'Colombia', LATAM: 'Regional (LATAM)' }
const countryLabel = (code: string) => COUNTRY_LABEL[code] ?? code
const unique = (xs: string[]) => [...new Set(xs)]

const SELECT_CLASS =
  'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand'

/** Primera cuenta que cumple el filtro, evitando la cuenta origen si hay alternativa. */
function firstAccount(filter: (a: Account) => boolean, avoidId: string): Account | undefined {
  const list = ACCOUNTS.filter(filter)
  return list.find((a) => a.id !== avoidId) ?? list[0]
}

export default function Simulator() {
  const navigate = useNavigate()
  const location = useLocation()
  const initial = (location.state as { form?: SimulatorFormState } | null)?.form ?? DEFAULT_FORM

  const [form, setForm] = useState<SimulatorFormState>(initial)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  const origin = ACCOUNTS.find((a) => a.id === form.originId)!
  const destination = ACCOUNTS.find((a) => a.id === form.destinationId)!
  const sameAccount = origin.id === destination.id
  const validAmount = Number.isFinite(form.amount) && form.amount > 0

  const sorted = useMemo(() => {
    if (sameAccount || !validAmount) return []
    const routes = generateRoutes(
      { type: origin.type, currency: origin.currency },
      { type: destination.type, currency: destination.currency },
    )
    return sortQuotesByNeto(quoteRoutes(routes, form.amount))
  }, [origin, destination, form.amount, sameAccount, validAmount])

  const bestId = sorted[0]?.routeId
  const featured = useMemo(() => pickFeatured(sorted), [sorted])
  const visible: Pick[] = showAll
    ? sorted.map((q) => featured.find((p) => p.quote.routeId === q.routeId) ?? { quote: q })
    : featured
  const selected = sorted.find((q) => q.routeId === selectedId) ?? null

  // País y entidad se derivan de la cuenta destino; cambiarlos elige la primera cuenta que coincida.
  const countries = unique(ACCOUNTS.map((a) => a.country))
  const entities = unique(ACCOUNTS.filter((a) => a.country === destination.country).map((a) => a.provider))
  const destinationOptions = ACCOUNTS.filter(
    (a) => a.country === destination.country && a.provider === destination.provider,
  )
  const changeCountry = (country: string) => {
    const next = firstAccount((a) => a.country === country, form.originId)
    if (next) update({ destinationId: next.id })
  }
  const changeEntity = (provider: string) => {
    const next = firstAccount((a) => a.country === destination.country && a.provider === provider, form.originId)
    if (next) update({ destinationId: next.id })
  }

  const update = (patch: Partial<SimulatorFormState>) => {
    setForm((f) => ({ ...f, ...patch }))
    setSelectedId(null)
  }

  const goConfirm = () => {
    if (!selected) return
    // Recotiza al pasar a confirmación para que el temporizador de 60 s arranque ahí.
    const [fresh] = quoteRoutes([selected.route], form.amount)
    const state: ConfirmLocationState = { quote: fresh, form }
    navigate('/confirmar', { state })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">Simulador pre-operación</h1>
        <p className="text-slate-500 text-sm mt-1">
          Compara rutas antes de mover tu dinero. Tasas y tarifas ilustrativas.
        </p>
      </div>

      <div className="grid lg:grid-cols-[340px_1fr] gap-6 items-start">
        {/* Formulario */}
        <form
          className="bg-surface rounded-2xl border border-slate-200 p-5 space-y-4 lg:sticky lg:top-4"
          onSubmit={(e) => e.preventDefault()}
        >
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Cuenta origen</span>
            <select
              className={SELECT_CLASS}
              value={form.originId}
              onChange={(e) => update({ originId: e.target.value })}
            >
              {ACCOUNTS.map((a) => (
                <option key={a.id} value={a.id}>{accountOption(a)}</option>
              ))}
            </select>
            <span className="text-xs text-slate-400">{origin.accountMask}</span>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">País destino</span>
              <select className={SELECT_CLASS} value={destination.country} onChange={(e) => changeCountry(e.target.value)}>
                {countries.map((c) => (
                  <option key={c} value={c}>{countryLabel(c)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Entidad</span>
              <select className={SELECT_CLASS} value={destination.provider} onChange={(e) => changeEntity(e.target.value)}>
                {entities.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Cuenta destino</span>
            <select
              className={SELECT_CLASS}
              value={form.destinationId}
              onChange={(e) => update({ destinationId: e.target.value })}
            >
              {destinationOptions.map((a) => (
                <option key={a.id} value={a.id}>{accountOption(a)}</option>
              ))}
            </select>
            <span className="text-xs text-slate-400">{destination.accountMask}</span>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Monto ({origin.currency})</span>
            <input
              type="number"
              min={0}
              step="any"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
              value={Number.isFinite(form.amount) ? form.amount : ''}
              onChange={(e) => update({ amount: e.target.valueAsNumber })}
            />
            <span className="text-xs text-slate-400">
              Saldo disponible: {formatMoney(origin.balance, origin.currency)}
            </span>
          </label>

          {sameAccount && (
            <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
              Elige cuentas origen y destino distintas.
            </p>
          )}
          {!validAmount && (
            <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2">Ingresa un monto mayor a 0.</p>
          )}
        </form>

        {/* Rutas */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">
              Rutas comparadas{' '}
              <span className="text-slate-400 font-normal text-sm">
                ({visible.length} de {sorted.length})
              </span>
            </h2>
            {sorted.length > featured.length && (
              <button
                type="button"
                className="text-sm text-brand-ink font-medium hover:underline"
                onClick={() => setShowAll((s) => !s)}
              >
                {showAll ? 'Ver destacadas' : 'Ver todas'}
              </button>
            )}
          </div>

          <FragmentationAlert sorted={sorted} />

          {sorted.length === 0 && !sameAccount && validAmount && (
            <p className="text-sm text-slate-500 bg-surface rounded-2xl border border-slate-200 p-5">
              No hay rutas simuladas entre estas cuentas.
            </p>
          )}

          {visible.map(({ quote, highlight }) => (
            <RouteCard
              key={quote.routeId}
              quote={quote}
              highlight={highlight}
              isBest={quote.routeId === bestId}
              selected={quote.routeId === selectedId}
              onSelect={() => setSelectedId((id) => (id === quote.routeId ? null : quote.routeId))}
              onConfirm={goConfirm}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

/** Aviso general: cuánto cuesta de más y cuántos registros extra genera la ruta fragmentada más barata. */
function FragmentationAlert({ sorted }: { sorted: Quote[] }) {
  const best = sorted[0]
  const fragmented = sorted.filter((q) => isFragmented(q) && q.routeId !== best?.routeId)
  if (!best || fragmented.length === 0) return null
  const cheapest = fragmented[0] // `sorted` ya va de mayor a menor neto
  const extraCost = Math.max(0, best.neto - cheapest.neto)
  const extraRecords = cheapest.registrosGenerados - best.registrosGenerados
  const maxHops = Math.max(...fragmented.map((q) => q.registrosGenerados))

  return (
    <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      <AlertTriangle size={18} className="shrink-0 mt-0.5" />
      <div>
        <p className="font-medium">
          {fragmented.length} {fragmented.length === 1 ? 'ruta fragmentada' : 'rutas fragmentadas'} (hasta {maxHops}{' '}
          saltos)
        </p>
        <p className="mt-0.5">
          La más barata de ellas te deja {formatMoney(extraCost, best.currencyDestino)} menos
          {extraRecords > 0 &&
            ` y genera ${extraRecords} ${extraRecords === 1 ? 'registro extra' : 'registros extra'}`}{' '}
          frente a la mejor ruta. Cada registro adicional puede leerse como un ingreso nuevo.
        </p>
      </div>
    </div>
  )
}

function HopChips({ quote }: { quote: Quote }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {quote.route.hops.map((hop, i) => {
        const [main, detail] = hop.name.split(' (')
        return (
          <span key={hop.id} className="flex items-center gap-1.5">
            {i > 0 && <ArrowRight size={14} className="text-slate-400" />}
            <span
              title={hop.notes}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700"
            >
              {main}
              {detail && <span className="text-slate-400">({detail}</span>}
            </span>
          </span>
        )
      })}
    </div>
  )
}

interface RouteCardProps {
  quote: Quote
  highlight?: Highlight
  isBest: boolean
  selected: boolean
  onSelect: () => void
  onConfirm: () => void
}

function RouteCard({ quote, highlight, isBest, selected, onSelect, onConfirm }: RouteCardProps) {
  const fragmented = isFragmented(quote)
  return (
    <div
      className={`bg-surface rounded-2xl border transition ${
        selected ? 'border-brand ring-2 ring-brand/20' : isBest ? 'border-brand/50' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <button type="button" onClick={onSelect} className="w-full text-left p-5 space-y-3" aria-expanded={selected}>
        <div className="flex flex-wrap items-center gap-2">
          {isBest && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand text-white px-2.5 py-0.5 text-xs font-medium">
              <Star size={12} /> Mejor neto
            </span>
          )}
          {highlight === 'fastest' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 text-sky-700 px-2.5 py-0.5 text-xs font-medium">
              <Zap size={12} /> Menor ETA
            </span>
          )}
          {fragmented && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-xs font-medium">
              <AlertTriangle size={12} /> Fragmentada: genera más registros
            </span>
          )}
        </div>

        <HopChips quote={quote} />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <Stat label="Neto a recibir" value={formatMoney(quote.neto, quote.currencyDestino)} strong />
          <Stat label="Costo total" value={formatPct(quote.costoTotalPct)} sub={formatMoney(quote.costoTotal, quote.currencyDestino)} />
          <Stat label="ETA" value={formatEta(quote.etaMinutes)} icon={<Clock size={12} />} />
          <Stat
            label="Registros generados"
            value={String(quote.registrosGenerados)}
            icon={<FileStack size={12} />}
          />
        </div>
      </button>

      {selected && (
        <div className="border-t border-slate-100 p-5 space-y-4">
          <Waterfall quote={quote} />
          {fragmented && (
            <p className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2 flex gap-2">
              <Layers size={14} className="shrink-0 mt-0.5" />
              Cada salto suma costo y deja un registro adicional que una entidad podría leer como un ingreso nuevo.
            </p>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onConfirm}
              className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 shadow-glow text-sm font-medium text-white hover:bg-brand-strong"
            >
              Revisar y confirmar <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, sub, strong, icon }: { label: string; value: string; sub?: string; strong?: boolean; icon?: ReactNode }) {
  return (
    <div>
      <div className="text-xs text-slate-500 flex items-center gap-1">{icon}{label}</div>
      <div className={strong ? 'text-lg font-semibold text-slate-900' : 'font-medium text-slate-800'}>{value}</div>
      {sub && <div className="text-xs text-slate-400">{sub}</div>}
    </div>
  )
}

/** Cascada horizontal: bruto → cada spread/comisión → neto. */
export function Waterfall({ quote }: { quote: Quote }) {
  const bruto = quote.desglose.find((l) => l.concepto === CONCEPTO_BRUTO)?.monto ?? 0
  const lines: QuoteLine[] = quote.desglose.filter(
    (l) => l.concepto === CONCEPTO_BRUTO || l.concepto === CONCEPTO_NETO || Math.abs(l.monto) >= 0.5,
  )
  const pct = (v: number) => (bruto > 0 ? (v / bruto) * 100 : 0)
  // Saldo restante después de cada costo, precalculado (sin mutar variables al dibujar).
  const remaining = lines.map((_, i) =>
    lines
      .slice(0, i + 1)
      .filter((l) => l.concepto !== CONCEPTO_BRUTO && l.concepto !== CONCEPTO_NETO)
      .reduce((acc, l) => acc - Math.abs(l.monto), bruto),
  )

  return (
    <div>
      <h3 className="text-sm font-semibold mb-3">Desglose en cascada</h3>
      <ul className="space-y-2">
        {lines.map((line, i) => {
          const isTotal = line.concepto === CONCEPTO_BRUTO || line.concepto === CONCEPTO_NETO
          let left = 0
          let width = pct(line.monto)
          if (!isTotal) {
            const cost = Math.abs(line.monto)
            left = pct(remaining[i])
            width = Math.max(pct(cost), 0.4)
          }
          return (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] items-center gap-3 text-xs">
              <span className={isTotal ? 'font-medium text-slate-800' : 'text-slate-600'}>{line.concepto}</span>
              <div className="relative h-3 rounded bg-slate-100">
                <div
                  className={`absolute inset-y-0 rounded ${
                    line.concepto === CONCEPTO_NETO ? 'bg-emerald-500' : isTotal ? 'bg-brand' : 'bg-rose-400'
                  }`}
                  style={{ left: `${left}%`, width: `${width}%` }}
                />
              </div>
              <span className={`tabular-nums text-right ${isTotal ? 'font-medium' : 'text-rose-600'}`}>
                {formatMoney(line.monto, line.currency)}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
