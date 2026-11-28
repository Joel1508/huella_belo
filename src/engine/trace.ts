import type { TraceEvent } from '../types';
import { TRACE_EVENTS } from '../data/events';

export interface TraceNode {
  event: TraceEvent;
  depth: number;
  children: TraceNode[];
}

export interface Trace {
  rootTraceId: string;
  originFingerprint: string;
  roots: TraceNode[];
  /** Recorrido en profundidad (padre antes que hijos), útil para timelines. */
  flat: TraceNode[];
  events: TraceEvent[];
}

const byTime = (a: TraceEvent, b: TraceEvent) =>
  new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime() || a.id.localeCompare(b.id);

/** Agrupa por rootTraceId; cada grupo queda ordenado cronológicamente. */
export function groupByRootTraceId(events: TraceEvent[] = TRACE_EVENTS): Map<string, TraceEvent[]> {
  const groups = new Map<string, TraceEvent[]>();
  for (const e of events) {
    const list = groups.get(e.rootTraceId) ?? [];
    list.push(e);
    groups.set(e.rootTraceId, list);
  }
  for (const list of groups.values()) list.sort(byTime);
  return groups;
}

/** Arma el árbol por parentEventId. Eventos cuyo padre no está en el grupo se tratan como raíces. */
export function buildTraceTree(events: TraceEvent[]): TraceNode[] {
  const sorted = [...events].sort(byTime);
  const ids = new Set(sorted.map((e) => e.id));
  const childrenOf = new Map<string | null, TraceEvent[]>();
  for (const e of sorted) {
    const parent = e.parentEventId && ids.has(e.parentEventId) ? e.parentEventId : null;
    const list = childrenOf.get(parent) ?? [];
    list.push(e);
    childrenOf.set(parent, list);
  }
  const visited = new Set<string>();
  const build = (e: TraceEvent, depth: number): TraceNode => {
    visited.add(e.id);
    return {
      event: e,
      depth,
      children: (childrenOf.get(e.id) ?? []).filter((c) => !visited.has(c.id)).map((c) => build(c, depth + 1)),
    };
  };
  return (childrenOf.get(null) ?? []).map((e) => build(e, 0));
}

export function flattenTree(roots: TraceNode[]): TraceNode[] {
  const out: TraceNode[] = [];
  const visit = (n: TraceNode) => {
    out.push(n);
    n.children.forEach(visit);
  };
  roots.forEach(visit);
  return out;
}

/** Todas las trazas, ordenadas por fecha de su primer evento. */
export function getTraces(events: TraceEvent[] = TRACE_EVENTS): Trace[] {
  return [...groupByRootTraceId(events).entries()].map(([rootTraceId, list]) => {
    const roots = buildTraceTree(list);
    return {
      rootTraceId,
      originFingerprint: roots[0]?.event.originFingerprint ?? list[0].originFingerprint,
      roots,
      flat: flattenTree(roots),
      events: list,
    };
  }).sort((a, b) => byTime(a.events[0], b.events[0]));
}

export function getTrace(rootTraceId: string, events: TraceEvent[] = TRACE_EVENTS): Trace | undefined {
  return getTraces(events).find((t) => t.rootTraceId === rootTraceId);
}
