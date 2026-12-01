import { describe, expect, it } from 'vitest';
import { FLOW_LAYERS, buildFlowGraph, layoutSankey } from './flow';
import { PRESETS } from './presets';
import { MATERIAL_IDS, computeRecovery } from './recovery';

describe('flow graph', () => {
  it('conserves tonnage at every transit node and ends exactly at the feed total', () => {
    for (const p of PRESETS) {
      const r = computeRecovery(p.scenario);
      const g = buildFlowGraph(r);
      const inT = new Map<string, number>();
      const outT = new Map<string, number>();
      for (const l of g.links) {
        outT.set(l.source, (outT.get(l.source) ?? 0) + l.valueT);
        inT.set(l.target, (inT.get(l.target) ?? 0) + l.valueT);
      }
      for (const n of g.nodes) {
        if (n.layer === 0 || n.layer === FLOW_LAYERS.length - 1) continue;
        expect(inT.get(n.id) ?? 0).toBeCloseTo(outT.get(n.id) ?? 0, 6);
      }
      const sinks = g.nodes.filter((n) => n.layer === FLOW_LAYERS.length - 1);
      const sinkTotal = sinks.reduce((a, n) => a + (inT.get(n.id) ?? 0), 0);
      expect(sinkTotal).toBeCloseTo(r.totals.feedT, 6);
      expect(inT.get('out:landfill') ?? 0).toBeCloseTo(r.totals.landfilledT, 6);
      expect(inT.get('out:product') ?? 0).toBeCloseTo(r.totals.productT, 6);
    }
  });

  it('keeps one ribbon identity per material and drops empty flows and nodes', () => {
    const base = PRESETS[0]!.scenario;
    const r = computeRecovery({ ...base, feed: { ...base.feed, ewaste: 0, organics: 0 } });
    const g = buildFlowGraph(r);
    expect(g.nodes.some((n) => n.id === 'feed:ewaste')).toBe(false);
    expect(g.nodes.some((n) => n.id === 'proc:ewaste')).toBe(false);
    expect(g.nodes.some((n) => n.id === 'proc:ad')).toBe(false);
    expect(g.links.every((l) => l.valueT > 0)).toBe(true);
    expect(g.links.every((l) => MATERIAL_IDS.includes(l.material))).toBe(true);
    expect(new Set(g.links.map((l) => l.id)).size).toBe(g.links.length);
  });
});

describe('sankey layout', () => {
  it('keeps every node inside the canvas, in column order, with finite geometry', () => {
    for (const p of PRESETS) {
      const g = layoutSankey(buildFlowGraph(computeRecovery(p.scenario)));
      const { options } = g;
      for (const n of g.nodes) {
        expect(Number.isFinite(n.x + n.y + n.h)).toBe(true);
        expect(n.y).toBeGreaterThanOrEqual(options.margin.top - 1e-6);
        expect(n.y + n.h).toBeLessThanOrEqual(options.height - options.margin.bottom + 1e-6);
        expect(n.x).toBe(g.columnX[n.layer]);
      }
      for (let i = 1; i < g.columnX.length; i++) expect(g.columnX[i]!).toBeGreaterThan(g.columnX[i - 1]!);
      for (const l of g.links) {
        expect(l.path).not.toMatch(/NaN|Infinity/);
        expect(l.width).toBeGreaterThan(0);
      }
    }
  });

  it('uses one px-per-tonne scale: ribbon widths are proportional to tonnage', () => {
    const g = layoutSankey(buildFlowGraph(computeRecovery(PRESETS[2]!.scenario)));
    for (const l of g.links) expect(l.width).toBeCloseTo(l.valueT * g.scale, 9);
  });

  it('handles an empty graph', () => {
    const g = layoutSankey({ nodes: [], links: [] });
    expect(g.nodes).toEqual([]);
    expect(g.links).toEqual([]);
    expect(g.scale).toBe(0);
  });
});
