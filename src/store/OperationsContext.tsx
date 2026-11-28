import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Quote, TraceEvent } from '../types'
import { TRACE_EVENTS } from '../data/events'
import { quoteToTraceEvents } from '../engine/operation'

interface OperationsContextValue {
  confirmedEvents: TraceEvent[]
  /** Registra una operación confirmada por la usuaria y devuelve su rootTraceId. */
  addConfirmedQuote: (quote: Quote, fromAccountId: string, toAccountId: string) => string
}

const OperationsContext = createContext<OperationsContextValue | null>(null)

function newRootTraceId(): string {
  return `trc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function OperationsProvider({ children }: { children: ReactNode }) {
  const [confirmedEvents, setConfirmedEvents] = useState<TraceEvent[]>([])

  const addConfirmedQuote = useCallback(
    (quote: Quote, fromAccountId: string, toAccountId: string) => {
      const rootTraceId = newRootTraceId()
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

  const value = useMemo(() => ({ confirmedEvents, addConfirmedQuote }), [confirmedEvents, addConfirmedQuote])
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
