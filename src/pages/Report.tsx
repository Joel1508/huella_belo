import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, Eye, ShieldCheck, Sparkles } from 'lucide-react'
import type { TraceEvent } from '../types'
import { ACCOUNTS, SOFIA_RUT } from '../data/accounts'
import { COUNTERPARTIES } from '../data/counterparties'
import { creditCop, incomeAparente, incomeReal, incomeSummary } from '../engine/income'
import { formatMoney, formatPct } from '../lib/format'
import { useAllEvents } from '../store/OperationsContext'

const COLOR_APARENTE = '#4a4856' // neutro
const COLOR_REAL = '#6a35f2' // brand

const monthFmt = new Intl.DateTimeFormat('es-CO', { month: 'short', year: 'numeric' })
const dateFmt = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' })
const compactCop = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 })

const monthKey = (e: TraceEvent) => e.timestamp.slice(0, 7)

function byMonth(events: TraceEvent[]) {
  const groups = new Map<string, TraceEvent[]>()
  for (const e of events) groups.set(monthKey(e), [...(groups.get(monthKey(e)) ?? []), e])
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => ({
      mes: monthFmt.format(new Date(`${key}-15T12:00:00`)),
      aparente: incomeAparente(list),
      real: incomeReal(list),
    }))
}

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`

function downloadCertificate(events: TraceEvent[]) {
  const real = events.filter((e) => e.countsAsNewIncome)
  const header = [
    'eventId',
    'rootTraceId',
    'fecha',
    'pagador',
    'NIT pagador',
    'RUT beneficiario',
    'monto',
    'moneda',
    'tasa mid',
    'monto COP',
    'originFingerprint',
  ]
  const rows = real.map((e) => {
    const cp = COUNTERPARTIES.find((c) => c.id === e.counterpartyId)
    return [
      e.id,
      e.rootTraceId,
      e.timestamp,
      cp?.name ?? '',
      cp?.taxId ?? '',
      e.taxId,
      e.netAmount,
      e.netCurrency,
      e.fxMidRateUsed,
      Math.round(creditCop(e)),
      e.originFingerprint,
    ]
  })
  const total = Math.round(real.reduce((s, e) => s + creditCop(e), 0))
  const lines = [
    [csvCell('Certificado de origen de fondos (SIMULADO). Prototipo con datos simulados. No constituye asesoría tributaria ni integración real con DIAN/bancos.')],
    [csvCell(`Beneficiario RUT ${SOFIA_RUT}`), csvCell(`Generado ${new Date().toISOString()}`)],
    [],
    header.map(csvCell),
    ...rows.map((r) => r.map(csvCell)),
    [],
    [csvCell('Total ingreso real COP'), csvCell(total)],
  ]
  const blob = new Blob(['﻿' + lines.map((l) => l.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'certificado-origen-fondos-SIMULADO.csv'
  a.click()
  URL.revokeObjectURL(url)
}

export default function Report() {
  const events = useAllEvents()
  const summary = useMemo(() => incomeSummary(events, ACCOUNTS), [events])
  const chartData = useMemo(() => byMonth(events), [events])
  const pctEvitado = summary.aparente > 0 ? (summary.dobleConteoEvitado / summary.aparente) * 100 : 0
  const excluidos = [...summary.excluidos].sort((a, b) => b.montoAparenteCop - a.montoAparenteCop)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Reporte de ingresos</h1>
          <p className="text-slate-500 text-sm mt-1">
            Lo que vería cada entidad por separado vs. el ingreso real trazado desde su origen.
          </p>
        </div>
        <button
          type="button"
          onClick={() => downloadCertificate(events)}
          className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 shadow-glow text-sm font-medium text-white hover:bg-brand-strong"
        >
          <Download size={16} /> Descargar certificado de origen de fondos (simulado)
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi
          icon={Eye}
          label="Ingreso aparente"
          value={formatMoney(summary.aparente)}
          sub="Suma ingenua de abonos a cuentas propias"
        />
        <Kpi
          icon={ShieldCheck}
          label="Ingreso real"
          value={formatMoney(summary.real)}
          sub="Solo eventos que cuentan como ingreso nuevo"
          accent
        />
        <Kpi
          icon={Sparkles}
          label="Doble conteo evitado"
          value={formatMoney(summary.dobleConteoEvitado)}
          sub={`${formatPct(pctEvitado)} del ingreso aparente`}
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-surface p-5">
        <h2 className="font-medium">Aparente vs. real por mes (COP)</h2>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barGap={4} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#2b2a33" />
              <XAxis dataKey="mes" tickLine={false} axisLine={false} tick={{ fill: '#a09dad', fontSize: 12 }} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={56}
                tick={{ fill: '#a09dad', fontSize: 12 }}
                tickFormatter={(v: number) => compactCop.format(v)}
              />
              <Tooltip formatter={(v) => formatMoney(Number(v))} cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={{ background: '#1f1e26', border: '1px solid #3b3a45', borderRadius: 12, color: '#f6f5f9' }} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="aparente" name="Ingreso aparente" fill={COLOR_APARENTE} radius={[4, 4, 0, 0]} />
              <Bar dataKey="real" name="Ingreso real" fill={COLOR_REAL} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-surface">
        <div className="p-5 pb-3">
          <h2 className="font-medium">Movimientos excluidos del ingreso real</h2>
          <p className="text-sm text-slate-500">
            {excluidos.length} eventos no son ingreso nuevo; los que llegaron a cuentas propias inflaban el aparente.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-5 py-2 font-medium">Fecha</th>
                <th className="px-5 py-2 font-medium">Movimiento</th>
                <th className="px-5 py-2 font-medium">Motivo de exclusión</th>
                <th className="px-5 py-2 font-medium text-right">Sumaba al aparente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {excluidos.map(({ event: e, motivo, montoAparenteCop }) => (
                <tr key={e.id}>
                  <td className="px-5 py-2.5 whitespace-nowrap text-slate-500">{dateFmt.format(new Date(e.timestamp))}</td>
                  <td className="px-5 py-2.5">
                    <div>{e.description}</div>
                    <code className="font-mono text-[11px] text-slate-400">
                      {e.id} · {e.rootTraceId}
                    </code>
                  </td>
                  <td className="px-5 py-2.5 text-slate-600">{motivo}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums whitespace-nowrap">
                    {montoAparenteCop > 0 ? formatMoney(montoAparenteCop) : <span className="text-slate-400">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function Kpi({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: typeof Eye
  label: string
  value: string
  sub: string
  accent?: boolean
}) {
  return (
    <div className={`rounded-2xl border p-5 ${accent ? 'border-brand bg-brand-soft' : 'border-slate-200 bg-surface'}`}>
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Icon size={16} className={accent ? 'text-brand-ink' : undefined} /> {label}
      </div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${accent ? 'text-brand-ink' : ''}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-500">{sub}</div>
    </div>
  )
}
