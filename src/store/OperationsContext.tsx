import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Quote, TraceEvent } from '../types'
import { TRACE_EVENTS } from '../data/events'
import { quoteToTraceEvents } from '../engine/operation'
import { CONSENT_DAYS } from '../engine/packet'

/** Consentimiento de la titular para compartir un Paquete de Origen (por código HUE-XXXX). */
export interface PacketConsent {
  otorgadoAt: string
  expiraAt: string
  revokedAt?: string
}

interface OperationsContextValue {
  confirmedEvents: TraceEvent[]
  /** Registra una operación confirmada por la usuaria y devuelve su rootTraceId. */
  addConfirmedQuote: (quote: Quote, fromAccountId: string, toAccountId: string, rootTraceId?: string) => string
  consents: Record<string, PacketConsent>
  grantConsent: (code: string) => void
  revokeConsent: (code: string) => void
}

const OperationsContext = createContext<OperationsContextValue | null>(null)

export function newRootTraceId(): string {
  return `trc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function OperationsProvider({ children }: { children: ReactNode }) {
  const [confirmedEvents, setConfirmedEvents] = useState<TraceEvent[]>([])

  const addConfirmedQuote = useCallback(
    (quote: Quote, fromAccountId: string, toAccountId: string, rootTraceId: string = newRootTraceId()) => {
      const events = quoteToTraceEvents({
        quote,
        fromAccountId,
        toAccountId,
        rootTraceId,
        existingEvents: [...TRACE_EVENTS, ...confirmedEvents],
      })
      setConfirmedEvents((prev) => [...prev, ...events])
      return rootTraceId
    },
    [confirmedEvents],
  )

  const [consents, setConsents] = useState<Record<string, PacketConsent>>({})

  const grantConsent = useCallback((code: string) => {
    const now = Date.now()
    setConsents((prev) => ({
      ...prev,
      [code]: {
        otorgadoAt: new Date(now).toISOString(),
        expiraAt: new Date(now + CONSENT_DAYS * 86_400_000).toISOString(),
      },
    }))
  }, [])

  const revokeConsent = useCallback((code: string) => {
    setConsents((prev) => {
      const current = prev[code]
      const revokedAt = new Date().toISOString()
      return { ...prev, [code]: current ? { ...current, revokedAt } : { otorgadoAt: revokedAt, expiraAt: revokedAt, revokedAt } }
    })
  }, [])

  const value = useMemo(
    () => ({ confirmedEvents, addConfirmedQuote, consents, grantConsent, revokeConsent }),
    [confirmedEvents, addConfirmedQuote, consents, grantConsent, revokeConsent],
  )
  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>
}

export function useOperations(): OperationsContextValue {
  const ctx = useContext(OperationsContext)
  if (!ctx) throw new Error('useOperations debe usarse dentro de <OperationsProvider>')
  return ctx
}

/** Eventos mock + operaciones confirmadas en esta sesión. Fuente única para todas las páginas. */
export function useAllEvents(): TraceEvent[] {
  const { confirmedEvents } = useOperations()
  return useMemo(() => [...TRACE_EVENTS, ...confirmedEvents], [confirmedEvents])
}
