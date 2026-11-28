import { describe, expect, it } from 'vitest';
import { TRACE_EVENTS } from '../data/events';
import { buildTraceTree, flattenTree, getTrace, getTraces, groupByRootTraceId } from './trace';

describe('trace', () => {
  it('agrupa por rootTraceId en orden cronológico', () => {
    const groups = groupByRootTraceId();
    expect([...groups.keys()].sort()).toEqual(['trc-nov-2026-002', 'trc-oct-2026-001']);
    expect(groups.get('trc-oct-2026-001')).toHaveLength(6);
    for (const list of groups.values()) {
      for (let i = 1; i < list.length; i++) expect(list[i - 1].timestamp <= list[i].timestamp).toBe(true);
    }
  });

  it('arma el árbol desde el ingreso laboral', () => {
    const t = getTrace('trc-oct-2026-001')!;
    expect(t.roots).toHaveLength(1);
    const root = t.roots[0];
    expect(root.event.id).toBe('evt-01');
    expect(root.children.map((c) => c.event.id)).toEqual(['evt-02', 'evt-06']);
    expect(root.children[0].children.map((c) => c.event.id)).toEqual(['evt-03', 'evt-04', 'evt-05']);
    expect(t.flat.map((n) => n.event.id)).toEqual(['evt-01', 'evt-02', 'evt-03', 'evt-04', 'evt-05', 'evt-06']);
    expect(t.flat.every((n) => n.event.originFingerprint === t.originFingerprint)).toBe(true);
  });

  it('calcula profundidad y conserva todos los eventos', () => {
    const t = getTrace('trc-nov-2026-002')!;
    expect(t.flat).toHaveLength(t.events.length);
    expect(t.flat.find((n) => n.event.id === 'evt-12')!.depth).toBe(3);
  });

  it('eventos con padre ausente se tratan como raíces', () => {
    const subset = TRACE_EVENTS.filter((e) => ['evt-03', 'evt-04'].includes(e.id));
    expect(flattenTree(buildTraceTree(subset)).map((n) => n.depth)).toEqual([0, 0]);
  });

  it('getTraces ordena por fecha', () => {
    expect(getTraces().map((t) => t.rootTraceId)).toEqual(['trc-oct-2026-001', 'trc-nov-2026-002']);
  });
});
