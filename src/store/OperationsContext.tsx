import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Quote, TraceEvent } from '../types'
import { TRACE_EVENTS } from '../data/events'
import { chainTargetFor, quoteToTraceEvents } from '../engine/operation'
import { CONSENT_DAYS } from '../engine/packet'

/** Consentimiento de la titular para compartir un Paquete de Origen (por código HUE-XXXX). */
export interface PacketConsent {
  otorgadoAt: string
  expiraAt: string
  revokedAt?: string
}

export type DemoMode = 'normal' | 'limpio'

/** Evento base del modo demo limpio: el ingreso laboral de noviembre. */
export const CLEAN_DEMO_BASE_ID = 'evt-07'
const CLEAN_BASE_EVENTS = TRACE_EVENTS.filter((e) => e.id === CLEAN_DEMO_BASE_ID)
const DEMO_STORAGE_KEY = 'huella.demo'

interface StoredDemo {
  mode: DemoMode
  confirmedEvents: TraceEvent[]
}

function loadDemo(): StoredDemo {
  let stored: StoredDemo = { mode: 'normal', confirmedEvents: [] }
  try {
    const raw = sessionStorage.getItem(DEMO_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredDemo>
      stored = {
        mode: parsed.mode === 'limpio' ? 'limpio' : 'normal',
        confirmedEvents: Array.isArray(parsed.confirmedEvents) ? parsed.confirmedEvents : [],
      }
    }
  } catch {
    // Sin almacenamiento disponible: se arranca con los datos de ejemplo.
  }
  // /?demo=limpio activa el modo; si ya estaba activo (p. ej. una recarga) conserva lo confirmado.
  const wantsClean = new URLSearchParams(window.location.search).get('demo') === 'limpio'
  if (wantsClean && stored.mode !== 'limpio') stored = { mode: 'limpio', confirmedEvents: [] }
  return stored
}

function baseEventsFor(mode: DemoMode): TraceEvent[] {
  return mode === 'limpio' ? CLEAN_BASE_EVENTS : TRACE_EVENTS
}

interface OperationsContextValue {
  mode: DemoMode
  /** Empieza el modo demo limpio: solo evt-07 como base y sin operaciones confirmadas. */
  startCleanDemo: () => void
  /** Vuelve al modo normal con los datos de ejemplo. */
  restoreSampleData: () => void
  confirmedEvents: TraceEvent[]
  /**
   * Eventos que generaría la operación. En modo limpio se encadenan a la huella de evt-07 (mismo
   * rootTraceId, parentEventId = último evento de esa huella, mismo originFingerprint).
   */
  draftEvents: (quote: Quote, fromAccountId: string, toAccountId: string, operationId: string) => TraceEvent[]
  /** Registra una operación confirmada por la usuaria y devuelve su rootTraceId. */
  addConfirmedQuote: (quote: Quote, fromAccountId: string, toAccountId: string, operationId?: string) => string
  consents: Record<string, PacketConsent>
  grantConsent: (code: string) => void
  revokeConsent: (code: string) => void
}

const OperationsContext = createContext<OperationsContextValue | null>(null)

export function newRootTraceId(): string {
  return `trc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function OperationsProvider({ children }: { children: ReactNode }) {
  const [demo, setDemo] = useState<StoredDemo>(loadDemo)
  const { mode, confirmedEvents } = demo

  useEffect(() => {
    try {
      sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demo))
    } catch {
      // Persistencia opcional; la demo sigue funcionando en memoria.
    }
  }, [demo])

  const startCleanDemo = useCallback(() => setDemo({ mode: 'limpio', confirmedEvents: [] }), [])
  const restoreSampleData = useCallback(() => {
    // Quita ?demo=limpio para que una recarga no vuelva a activar el modo limpio.
    const url = new URL(window.location.href)
    if (url.searchParams.has('demo')) {
      url.searchParams.delete('demo')
      window.history.replaceState(window.history.state, '', url)
    }
    setDemo({ mode: 'normal', confirmedEvents: [] })
  }, [])

  const draftEvents = useCallback(
    (quote: Quote, fromAccountId: string, toAccountId: string, operationId: string) => {
      const existingEvents = [...baseEventsFor(mode), ...confirmedEvents]
      const anchor = mode === 'limpio' ? CLEAN_BASE_EVENTS[0] : undefined
      const rootTraceId = anchor?.rootTraceId ?? operationId
      return quoteToTraceEvents({
        quote,
        fromAccountId,
        toAccountId,
        rootTraceId,
        operationId,
        existingEvents,
        chainTo: anchor ? chainTargetFor(anchor.rootTraceId, existingEvents) : undefined,
      })
    },
    [mode, confirmedEvents],
  )

  const addConfirmedQuote = useCallback(
    (quote: Quote, fromAccountId: string, toAccountId: string, operationId: string = newRootTraceId()) => {
      const events = draftEvents(quote, fromAccountId, toAccountId, operationId)
      setDemo((prev) => ({ ...prev, confirmedEvents: [...prev.confirmedEvents, ...events] }))
      return events[0]?.rootTraceId ?? operationId
    },
    [draftEvents],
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
    () => ({
      mode,
      startCleanDemo,
      restoreSampleData,
      confirmedEvents,
      draftEvents,
      addConfirmedQuote,
      consents,
      grantConsent,
      revokeConsent,
    }),
    [mode, startCleanDemo, restoreSampleData, confirmedEvents, draftEvents, addConfirmedQuote, consents, grantConsent, revokeConsent],
  )
  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>
}

export function useOperations(): OperationsContextValue {
  const ctx = useContext(OperationsContext)
  if (!ctx) throw new Error('useOperations debe usarse dentro de <OperationsProvider>')
  return ctx
}

/**
 * Eventos base del modo actual + operaciones confirmadas. Fuente para Home, Huella, Reporte y Confirmar.
 * En modo limpio la base es solo el ingreso de noviembre (evt-07).
 */
export function useAllEvents(): TraceEvent[] {
  const { mode, confirmedEvents } = useOperations()
  return useMemo(() => [...baseEventsFor(mode), ...confirmedEvents], [mode, confirmedEvents])
}

/** Todos los datos de ejemplo + confirmados, sin importar el modo. Fuente de /verificar. */
export function useVerifyEvents(): TraceEvent[] {
  const { confirmedEvents } = useOperations()
  return useMemo(() => [...TRACE_EVENTS, ...confirmedEvents], [confirmedEvents])
}
