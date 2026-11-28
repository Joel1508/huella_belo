import { useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Building2, CheckCircle2, Info, Lock, ShieldCheck, ShieldOff, XCircle } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import SimulatedBanner from '../components/SimulatedBanner'
import { findPacketByCode, verifyPacketHash, type OriginPacket } from '../engine/packet'
import { formatMoney } from '../lib/format'
import { verifyUrl } from '../lib/verifyUrl'
import { useAllEvents, useOperations, useVerifyEvents } from '../store/OperationsContext'

const dateFmt = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
const formatDate = (iso: string) => dateFmt.format(new Date(iso))

type ConsentStatus = 'vigente' | 'expirado' | 'revocado'

/**
 * Vista del banco receptor: portal sobrio y genérico (sin marcas reales). Usa colores fijos claros
 * en lugar de la escala slate del tema oscuro de la app.
 */
export default function Verify() {
  const { code = '' } = useParams()
  // Siempre todos los datos (ejemplo + confirmados). Un paquete emitido en modo demo limpio se calculó
  // sobre [evt-07, ...confirmados]; si no aparece en el conjunto completo, se busca también ahí.
  const allEvents = useVerifyEvents()
  const modeEvents = useAllEvents()
  const { consents, revokeConsent } = useOperations()
  const { packet, events } = useMemo(() => {
    const full = findPacketByCode(code, allEvents)
    if (full) return { packet: full, events: allEvents }
    return { packet: findPacketByCode(code, modeEvents), events: modeEvents }
  }, [code, allEvents, modeEvents])
  const hashOk = packet ? verifyPacketHash(packet, events) : false
  const [now] = useState(() => Date.now())

  const consent = packet ? (consents[packet.code] ?? packet.consentimiento) : null
  const revokedAt = consent && 'revokedAt' in consent ? consent.revokedAt : undefined
  const status: ConsentStatus | null = !consent
    ? null
    : revokedAt
      ? 'revocado'
      : new Date(consent.expiraAt).getTime() < now
        ? 'expirado'
        : 'vigente'

  return (
    <div className="min-h-screen bg-[#f3f4f6] text-[#1f2937]">
      <SimulatedBanner />

      <header className="bg-[#1e3a5f] text-white">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <Building2 size={20} /> Portal Empresas · Banco receptor
          </div>
          <span className="text-xs text-[#c7d2e0]">Vista del banco receptor (genérica)</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-[#6b7280]">Verificación de origen de fondos</div>
            <h1 className="text-2xl font-semibold text-[#111827]">Paquete de Origen {code.toUpperCase()}</h1>
          </div>
          <Link to="/huella" className="inline-flex items-center gap-1.5 text-sm text-[#1e3a5f] hover:underline">
            <ArrowLeft size={14} /> Volver a Huella
          </Link>
        </div>

        {!packet ? (
          <Box>
            <div className="flex items-start gap-3 text-sm">
              <XCircle className="text-[#b91c1c] shrink-0" size={20} />
              <div>
                <p className="font-medium">No se encontró un Paquete de Origen con el código {code}.</p>
                <p className="text-[#6b7280] mt-1">
                  En este prototipo los paquetes de operaciones nuevas viven solo en la sesión del navegador donde se
                  confirmaron.
                </p>
              </div>
            </div>
          </Box>
        ) : (
          <PacketView packet={packet} hashOk={hashOk} status={status!} consent={consent!} revokedAt={revokedAt} onRevoke={() => revokeConsent(packet.code)} />
        )}
      </main>
    </div>
  )
}

function PacketView({
  packet,
  hashOk,
  status,
  consent,
  revokedAt,
  onRevoke,
}: {
  packet: OriginPacket
  hashOk: boolean
  status: ConsentStatus
  consent: { otorgadoAt: string; expiraAt: string }
  revokedAt?: string
  onRevoke: () => void
}) {
  const visible = status === 'vigente'
  const d = packet.datosMinimosCambio

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {hashOk ? (
          <span className="inline-flex items-center gap-1.5 rounded border border-[#86efac] bg-[#f0fdf4] px-3 py-1 text-sm font-medium text-[#166534]">
            <ShieldCheck size={16} /> Origen verificado · hash válido
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded border border-[#fca5a5] bg-[#fef2f2] px-3 py-1 text-sm font-medium text-[#991b1b]">
            <XCircle size={16} /> Hash no coincide
          </span>
        )}
        <ConsentBadge status={status} />
      </div>

      {packet.esTrasladoPropio && (
        <div className="flex items-start gap-3 rounded border border-[#93c5fd] bg-[#eff6ff] px-4 py-3 text-sm text-[#1e3a8a]">
          <Info size={18} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Traslado entre cuentas propias: no constituye ingreso nuevo.</p>
            <p className="mt-0.5">
              Mismo titular en origen y destino. El ingreso de origen ya fue registrado en el salto inicial de la cadena.
            </p>
          </div>
        </div>
      )}

      {!visible ? (
        <Box>
          <div className="flex items-start gap-3 text-sm">
            <Lock className="text-[#6b7280] shrink-0" size={20} />
            <div>
              <p className="font-medium">
                {status === 'revocado' ? 'La titular revocó el consentimiento.' : 'El consentimiento expiró.'}
              </p>
              <p className="text-[#6b7280] mt-1">
                Los datos del paquete ya no están disponibles para este banco. Solo se conserva el código y el hash.
              </p>
            </div>
          </div>
        </Box>
      ) : (
        <div className="grid gap-5 md:grid-cols-[1fr_220px]">
          <div className="space-y-5">
            <Box title="Titular y origen">
              <dl className="grid gap-3 sm:grid-cols-2 text-sm">
                <Row label="Titular" value={packet.titular.nombre} />
                <Row label="RUT" value={packet.titular.rutEnmascarado} mono />
                <Row label="Contraparte de origen" value={packet.origen?.contraparte ?? '—'} />
                <Row label="NIT contraparte" value={packet.origen?.nit ?? '—'} mono />
                <Row label="País de origen" value={packet.origen ? `${packet.origen.paisNombre} (${packet.origen.pais})` : '—'} />
                <Row label="Naturaleza" value={packet.naturaleza} />
              </dl>
            </Box>

            <Box title="Datos mínimos para la declaración de cambio">
              <table className="w-full text-sm">
                <tbody className="divide-y divide-[#e5e7eb]">
                  <TRow label="Concepto" value={d.concepto} />
                  <TRow label="Monto" value={formatMoney(d.monto, d.moneda)} />
                  <TRow label="Moneda" value={d.moneda} />
                  <TRow label="Numeral cambiario sugerido" value={d.numeralSugerido} />
                  <tr>
                    <th className="py-2 pr-4 text-left align-top font-normal text-[#6b7280] w-48">Soportes</th>
                    <td className="py-2">
                      <ul className="list-disc pl-4 space-y-0.5">
                        {d.soportes.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-3 text-xs text-[#6b7280]">
                El numeral cambiario lo determina y valida el intermediario del mercado cambiario (IMC).
              </p>
            </Box>

            <Box title="Cadena de saltos">
              <ol className="space-y-0">
                {packet.saltos.map((h, i) => (
                  <li key={h.eventId} className="relative flex gap-3 pb-4 last:pb-0">
                    {i < packet.saltos.length - 1 && <span className="absolute left-[11px] top-6 bottom-0 w-px bg-[#cbd5e1]" aria-hidden />}
                    <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1e3a5f] text-[11px] font-semibold text-white">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="font-medium">{h.descripcion}</div>
                      <div className="text-[#4b5563]">
                        {h.desde} → {h.hacia}
                      </div>
                      <div className="text-xs text-[#6b7280] tabular-nums">
                        {formatMoney(h.monto, h.moneda)} → {formatMoney(h.neto, h.monedaNeto)} ·{' '}
                        <code className="font-mono">{h.eventId}</code>
                        {h.externo && ' · ingreso de origen (otra huella)'}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </Box>
          </div>

          <div className="space-y-5">
            <Box title="Código QR">
              <div className="flex flex-col items-center gap-2">
                <QRCodeSVG value={verifyUrl(packet.code)} size={160} />
                <code className="font-mono text-sm font-semibold">{packet.code}</code>
              </div>
            </Box>
            <Box title="Integridad">
              <div className="text-xs space-y-1">
                <div className="text-[#6b7280]">Hash ({packet.hashAlgoritmo})</div>
                <code className="block break-all font-mono text-[11px]">{packet.hash}</code>
                <div className="text-[#6b7280] pt-1">Huella de origen</div>
                <code className="block break-all font-mono text-[11px]">{packet.originFingerprint}</code>
              </div>
            </Box>
          </div>
        </div>
      )}

      <Box title="Consentimiento de la titular">
        <dl className="grid gap-3 sm:grid-cols-3 text-sm">
          <Row label="Estado" value={status === 'vigente' ? 'Vigente' : status === 'expirado' ? 'Expirado' : 'Revocado'} />
          <Row label="Otorgado" value={formatDate(consent.otorgadoAt)} />
          <Row label={revokedAt ? 'Revocado' : 'Expira'} value={formatDate(revokedAt ?? consent.expiraAt)} />
        </dl>
      </Box>

      <div className="rounded border-2 border-dashed border-[#c4b5fd] bg-[#faf5ff] p-4 text-sm space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-[#6d28d9]">Del lado de la titular (simulado)</div>
        <p className="text-[#4b5563]">
          Tú decides quién ve tu Paquete de Origen. Al revocar, el banco deja de ver los datos; el código y el hash se
          conservan como evidencia.
        </p>
        <button
          type="button"
          disabled={status === 'revocado'}
          onClick={onRevoke}
          className="inline-flex items-center gap-2 rounded bg-[#b91c1c] px-4 py-2 font-medium text-white hover:bg-[#991b1b] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ShieldOff size={16} /> {status === 'revocado' ? 'Consentimiento revocado' : 'Revocar'}
        </button>
      </div>
    </>
  )
}

function ConsentBadge({ status }: { status: ConsentStatus }) {
  if (status === 'vigente')
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-[#93c5fd] bg-[#eff6ff] px-3 py-1 text-sm font-medium text-[#1e40af]">
        <CheckCircle2 size={16} /> Consentimiento vigente
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-[#fcd34d] bg-[#fffbeb] px-3 py-1 text-sm font-medium text-[#92400e]">
      <AlertTriangle size={16} /> Consentimiento {status}
    </span>
  )
}

function Box({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded border border-[#d1d5db] bg-white p-4 shadow-sm">
      {title && <h2 className="mb-3 text-sm font-semibold text-[#1e3a5f] border-b border-[#e5e7eb] pb-2">{title}</h2>}
      {children}
    </section>
  )
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-[#6b7280]">{label}</dt>
      <dd className={`font-medium ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  )
}

function TRow({ label, value }: { label: string; value: string }) {
  return (
    <tr>
      <th className="py-2 pr-4 text-left align-top font-normal text-[#6b7280] w-48">{label}</th>
      <td className="py-2 font-medium">{value}</td>
    </tr>
  )
}
