/**
 * Material-flow graph + Sankey layout.
 *
 * `buildFlowGraph` turns a `RecoveryResult` into a layered, material-tagged link list
 * (one link per material per edge, so ribbons keep their identity end to end).
 * `layoutSankey` is a small deterministic layout engine — no d3 — that returns pixel
 * geometry (node rectangles + ribbon paths) ready for SVG.
 */
import { MATERIALS, MATERIAL_IDS, MODEL, type MaterialId, type RecoveryResult } from './recovery';

export type FlowKind = 'feed' | 'route' | 'gate' | 'processor' | 'product' | 'loss' | 'landfill';

export interface FlowNode {
  id: string;
  label: string;
  kind: FlowKind;
  /** Column index, 0 (feedstock) … 4 (outcomes). */
  layer: number;
  /** Position within the column (lower = higher up). */
  order: number;
  material?: MaterialId;
}

export interface FlowLink {
  id: string;
  source: string;
  target: string;
  material: MaterialId;
  valueT: number;
}

export interface FlowGraph {
  nodes: FlowNode[];
  links: FlowLink[];
}

export const FLOW_LAYERS = ['Feedstock', 'Collection', 'Quality gate', 'Recovery', 'Outcome'] as const;

const EPS = 1e-9;

const STATIC_NODES: FlowNode[] = [
  { id: 'route:source', label: 'Source-separated', kind: 'route', layer: 1, order: 0 },
  { id: 'route:mrf', label: 'Mixed → MRF sort line', kind: 'route', layer: 1, order: 1 },
  { id: 'gate', label: 'Contamination gate', kind: 'gate', layer: 2, order: 0 },
  { id: 'proc:ad', label: 'Anaerobic digestion', kind: 'processor', layer: 3, order: 0 },
  { id: 'proc:compost', label: 'Composting', kind: 'processor', layer: 3, order: 1 },
  { id: 'proc:plastics', label: 'Plastics reclaimer', kind: 'processor', layer: 3, order: 2 },
  { id: 'proc:fibre', label: 'Fibre mill', kind: 'processor', layer: 3, order: 3 },
  { id: 'proc:metals', label: 'Metals smelter', kind: 'processor', layer: 3, order: 4 },
  { id: 'proc:ewaste', label: 'E-waste refinery', kind: 'processor', layer: 3, order: 5 },
  { id: 'out:product', label: 'Recovered materials', kind: 'product', layer: 4, order: 0 },
  { id: 'out:loss', label: 'Biogas & moisture', kind: 'loss', layer: 4, order: 1 },
  { id: 'out:landfill', label: 'Landfill', kind: 'landfill', layer: 4, order: 2 },
];

const PROCESSOR_FOR: Record<Exclude<MaterialId, 'organics' | 'residual'>, string> = {
  pet: 'proc:plastics',
  hdpe: 'proc:plastics',
  cardboard: 'proc:fibre',
  metals: 'proc:metals',
  ewaste: 'proc:ewaste',
};

export function buildFlowGraph(result: RecoveryResult): FlowGraph {
  const links: FlowLink[] = [];
  const add = (source: string, target: string, material: MaterialId, valueT: number) => {
    if (valueT > EPS) links.push({ id: `${source}>${target}#${material}`, source, target, material, valueT });
  };

  for (const id of MATERIAL_IDS) {
    const m = result.materials[id];
    const feed = `feed:${id}`;

    add(feed, 'route:source', id, m.sourceSeparatedT);
    add(feed, 'route:mrf', id, m.mixedT);

    add('route:source', 'gate', id, m.sourceSeparatedT);
    add('route:mrf', 'gate', id, m.mrfCapturedT);
    add('route:mrf', 'out:landfill', id, m.mrfLeakageT);

    add('gate', 'out:landfill', id, m.rejectedT);

    if (id === 'organics') {
      add('gate', 'proc:ad', id, m.adT);
      add('gate', 'proc:compost', id, m.compostT);
      const adProduct = m.adT * MODEL.ad.digestateYield;
      const compostProduct = m.compostT * MODEL.compost.yield;
      add('proc:ad', 'out:product', id, adProduct);
      add('proc:ad', 'out:loss', id, m.adT - adProduct);
      add('proc:compost', 'out:product', id, compostProduct);
      add('proc:compost', 'out:loss', id, m.compostT - compostProduct);
    } else if (id !== 'residual') {
      const proc = PROCESSOR_FOR[id];
      add('gate', proc, id, m.acceptedT);
      add(proc, 'out:product', id, m.productT);
      add(proc, 'out:landfill', id, m.processResidueT);
    }
  }

  const used = new Set<string>();
  for (const l of links) {
    used.add(l.source);
    used.add(l.target);
  }

  const feedNodes: FlowNode[] = MATERIAL_IDS.map((id, order) => ({
    id: `feed:${id}`,
    label: MATERIALS[id].label,
    kind: 'feed' as const,
    layer: 0,
    order,
    material: id,
  }));

  const nodes = [...feedNodes, ...STATIC_NODES].filter((n) => used.has(n.id));
  return { nodes, links };
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Layout                                                                     */
/* ────────────────────────────────────────────────────────────────────────── */

export interface LayoutOptions {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
  nodeWidth: number;
  nodePadding: number;
}

export const DEFAULT_LAYOUT: LayoutOptions = {
  width: 1120,
  height: 640,
  margin: { top: 40, right: 168, bottom: 18, left: 160 },
  nodeWidth: 14,
  nodePadding: 12,
};

export interface LaidOutNode extends FlowNode {
  valueT: number;
  inT: number;
  outT: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LaidOutLink extends FlowLink {
  width: number;
  /** Top-edge y at the source and target ends. */
  y0: number;
  y1: number;
  x0: number;
  x1: number;
  /** Closed ribbon path (filled). */
  path: string;
}

export interface LaidOutGraph {
  nodes: LaidOutNode[];
  links: LaidOutLink[];
  options: LayoutOptions;
  /** Pixels per tonne. */
  scale: number;
  /** x-coordinate of each column's left edge. */
  columnX: number[];
}

const MIN_NODE_PX = 1.5;

export function layoutSankey(graph: FlowGraph, opts: LayoutOptions = DEFAULT_LAYOUT): LaidOutGraph {
  const { margin, nodeWidth, nodePadding } = opts;
  const innerW = opts.width - margin.left - margin.right;
  const innerH = opts.height - margin.top - margin.bottom;
  const layerCount = FLOW_LAYERS.length;

  const inT = new Map<string, number>();
  const outT = new Map<string, number>();
  for (const l of graph.links) {
    outT.set(l.source, (outT.get(l.source) ?? 0) + l.valueT);
    inT.set(l.target, (inT.get(l.target) ?? 0) + l.valueT);
  }

  const columnX: number[] = Array.from({ length: layerCount }, (_, i) =>
    margin.left + (i * (innerW - nodeWidth)) / (layerCount - 1),
  );

  const byLayer: FlowNode[][] = Array.from({ length: layerCount }, () => []);
  for (const n of graph.nodes) byLayer[n.layer]?.push(n);
  for (const col of byLayer) col.sort((a, b) => a.order - b.order);

  const valueOf = (id: string) => Math.max(inT.get(id) ?? 0, outT.get(id) ?? 0);

  // One shared scale (px per tonne) so ribbon widths are comparable across columns.
  let scale = Infinity;
  for (const col of byLayer) {
    const total = col.reduce((acc, n) => acc + valueOf(n.id), 0);
    if (total <= 0) continue;
    const room = innerH - nodePadding * Math.max(0, col.length - 1);
    scale = Math.min(scale, Math.max(room, 1) / total);
  }
  if (!Number.isFinite(scale)) scale = 0;

  const nodes: LaidOutNode[] = [];
  byLayer.forEach((col, layer) => {
    let cursor = margin.top;
    for (const n of col) {
      const value = valueOf(n.id);
      const h = value > 0 ? Math.max(MIN_NODE_PX, value * scale) : 0;
      let y = cursor;
      // Landfill sits on the floor so its inbound ribbons sweep down and away from live nodes.
      if (n.kind === 'landfill') y = Math.max(cursor, margin.top + innerH - h);
      nodes.push({
        ...n,
        valueT: value,
        inT: inT.get(n.id) ?? 0,
        outT: outT.get(n.id) ?? 0,
        x: columnX[layer] ?? 0,
        y,
        w: nodeWidth,
        h,
      });
      cursor = y + h + nodePadding;
    }
  });

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const materialRank = new Map(MATERIAL_IDS.map((id, i) => [id, i]));

  // Stack ribbons inside each node, sorted by the far end's vertical position to limit crossings.
  const outCursor = new Map<string, number>();
  const inCursor = new Map<string, number>();
  for (const n of nodes) {
    outCursor.set(n.id, n.y);
    inCursor.set(n.id, n.y);
  }

  const outgoing = new Map<string, FlowLink[]>();
  const incoming = new Map<string, FlowLink[]>();
  const push = (map: Map<string, FlowLink[]>, key: string, link: FlowLink) => {
    const list = map.get(key);
    if (list) list.push(link);
    else map.set(key, [link]);
  };
  for (const l of graph.links) {
    push(outgoing, l.source, l);
    push(incoming, l.target, l);
  }

  const sy = new Map<string, number>();
  const ty = new Map<string, number>();
  const rank = (l: FlowLink) => materialRank.get(l.material) ?? 0;

  for (const [id, list] of outgoing) {
    list.sort(
      (a, b) =>
        (nodeById.get(a.target)?.y ?? 0) - (nodeById.get(b.target)?.y ?? 0) || rank(a) - rank(b),
    );
    let y = outCursor.get(id) ?? 0;
    for (const l of list) {
      sy.set(l.id, y);
      y += l.valueT * scale;
    }
    outCursor.set(id, y);
  }
  for (const [id, list] of incoming) {
    list.sort(
      (a, b) =>
        (nodeById.get(a.source)?.y ?? 0) - (nodeById.get(b.source)?.y ?? 0) || rank(a) - rank(b),
    );
    let y = inCursor.get(id) ?? 0;
    for (const l of list) {
      ty.set(l.id, y);
      y += l.valueT * scale;
    }
    inCursor.set(id, y);
  }

  const links: LaidOutLink[] = graph.links.map((l) => {
    const s = nodeById.get(l.source)!;
    const t = nodeById.get(l.target)!;
    const width = l.valueT * scale;
    const x0 = s.x + s.w;
    const x1 = t.x;
    const y0 = sy.get(l.id) ?? s.y;
    const y1 = ty.get(l.id) ?? t.y;
    const xm = (x0 + x1) / 2;
    const f = (n: number) => n.toFixed(2);
    const path =
      `M${f(x0)},${f(y0)}C${f(xm)},${f(y0)} ${f(xm)},${f(y1)} ${f(x1)},${f(y1)}` +
      `L${f(x1)},${f(y1 + width)}C${f(xm)},${f(y1 + width)} ${f(xm)},${f(y0 + width)} ${f(x0)},${f(y0 + width)}Z`;
    return { ...l, width, x0, x1, y0, y1, path };
  });

  return { nodes, links, options: opts, scale, columnX };
}
