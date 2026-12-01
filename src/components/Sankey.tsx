import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { FLOW_LAYERS, type FlowKind, type LaidOutGraph, type LaidOutLink, type LaidOutNode } from '../engine/flow';
import { MATERIALS, MATERIAL_IDS, type MaterialId } from '../engine/recovery';
import { fmtPct, fmtTonnes } from '../lib/format';
import { KIND_COLORS, MATERIAL_COLORS } from '../ui/palette';

interface Props {
  layout: LaidOutGraph;
  focus: MaterialId | null;
}

type Hover = { kind: 'node' | 'link'; id: string } | null;

function nodeColor(n: LaidOutNode): string {
  return n.kind === 'feed' && n.material ? MATERIAL_COLORS[n.material] : KIND_COLORS[n.kind as Exclude<FlowKind, 'feed'>];
}

export function Sankey({ layout, focus }: Props) {
  const [hover, setHover] = useState<Hover>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const { options, nodes, links, columnX } = layout;

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const linkById = useMemo(() => new Map(links.map((l) => [l.id, l])), [links]);

  const materialFeed = useMemo(() => {
    const out = {} as Record<MaterialId, number>;
    for (const id of MATERIAL_IDS) out[id] = 0;
    for (const l of links) if (l.source.startsWith('feed:')) out[l.material] += l.valueT;
    return out;
  }, [links]);
  const totalFeed = useMemo(() => MATERIAL_IDS.reduce((acc, id) => acc + materialFeed[id], 0), [materialFeed]);

  const activeLinks = useMemo<Set<string> | null>(() => {
    if (hover?.kind === 'node') {
      return new Set(links.filter((l) => l.source === hover.id || l.target === hover.id).map((l) => l.id));
    }
    if (hover?.kind === 'link') {
      const h = linkById.get(hover.id);
      if (h) return new Set(links.filter((l) => l.material === h.material).map((l) => l.id));
    }
    if (focus) return new Set(links.filter((l) => l.material === focus).map((l) => l.id));
    return null;
  }, [hover, focus, links, linkById]);

  const activeNodes = useMemo<Set<string> | null>(() => {
    if (!activeLinks) return null;
    const set = new Set<string>();
    for (const l of links) {
      if (activeLinks.has(l.id)) {
        set.add(l.source);
        set.add(l.target);
      }
    }
    return set;
  }, [activeLinks, links]);

  const readout = useMemo(() => {
    if (hover?.kind === 'node') {
      const n = nodeById.get(hover.id);
      if (!n) return null;
      const share = totalFeed > 0 ? (n.valueT / totalFeed) * 100 : 0;
      const transit = n.inT > 0 && n.outT > 0;
      return {
        title: n.label,
        body: transit
          ? `${fmtTonnes(n.valueT)} passes through (${fmtPct(share)} of total feed)`
          : `${fmtTonnes(n.valueT)} · ${fmtPct(share)} of total feed`,
      };
    }
    if (hover?.kind === 'link') {
      const l = linkById.get(hover.id);
      if (!l) return null;
      return linkReadout(l, nodeById, materialFeed);
    }
    return null;
  }, [hover, nodeById, linkById, materialFeed, totalFeed]);

  const onMove = (e: PointerEvent) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPointer({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const dimmed = activeLinks !== null;
  const wrapWidth = wrapRef.current?.clientWidth ?? 0;
  const tipLeft = pointer ? Math.min(pointer.x + 16, Math.max(0, wrapWidth - 250)) : 0;

  return (
    <div className="sankey-wrap" ref={wrapRef} onPointerLeave={() => { setHover(null); setPointer(null); }}>
      <svg
        className="sankey"
        viewBox={`0 0 ${options.width} ${options.height}`}
        role="group"
        aria-label="Material flow Sankey diagram from feedstock through collection, contamination gate and recovery to outcomes"
      >
        <defs>
          {MATERIAL_IDS.map((id) => (
            <linearGradient key={id} id={`grad-${id}`} gradientUnits="userSpaceOnUse" x1={0} x2={options.width} y1={0} y2={0}>
              <stop offset="0" stopColor={MATERIAL_COLORS[id]} stopOpacity="0.95" />
              <stop offset="1" stopColor={MATERIAL_COLORS[id]} stopOpacity="0.55" />
            </linearGradient>
          ))}
        </defs>

        {FLOW_LAYERS.map((name, i) => (
          <text
            key={name}
            className="col-label"
            x={(columnX[i] ?? 0) + (i === 0 ? 0 : i === FLOW_LAYERS.length - 1 ? options.nodeWidth : options.nodeWidth / 2)}
            y={16}
            textAnchor={i === 0 ? 'start' : i === FLOW_LAYERS.length - 1 ? 'end' : 'middle'}
          >
            {name.toUpperCase()}
          </text>
        ))}

        <g className="links">
          {links.map((l) => {
            const on = activeLinks?.has(l.id) ?? false;
            const isHover = hover?.kind === 'link' && hover.id === l.id;
            const opacity = !dimmed ? 0.46 : on ? (isHover ? 1 : 0.82) : 0.05;
            return (
              <path
                key={l.id}
                className="ribbon"
                d={l.path}
                fill={`url(#grad-${l.material})`}
                opacity={opacity}
                onPointerEnter={() => setHover({ kind: 'link', id: l.id })}
                onPointerMove={onMove}
                onPointerLeave={() => setHover(null)}
              />
            );
          })}
        </g>

        <g className="nodes">
          {nodes.map((n) => {
            const dim = activeNodes ? !activeNodes.has(n.id) : false;
            const left = n.layer === 0;
            const tx = left ? n.x - 9 : n.x + n.w + 9;
            const cy = n.y + n.h / 2;
            const tall = n.h >= 26;
            const label = `${n.label}: ${fmtTonnes(n.valueT)}`;
            return (
              <g
                key={n.id}
                className={`node${dim ? ' dim' : ''}`}
                tabIndex={0}
                role="img"
                aria-label={label}
                onPointerEnter={() => setHover({ kind: 'node', id: n.id })}
                onPointerMove={onMove}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover({ kind: 'node', id: n.id })}
                onBlur={() => setHover(null)}
              >
                <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={3} fill={nodeColor(n)} />
                <rect className="node-hit" x={n.x - 4} y={n.y - 2} width={n.w + 8} height={n.h + 4} fill="transparent" />
                {tall ? (
                  <>
                    <text className="node-label" x={tx} y={cy - 6} textAnchor={left ? 'end' : 'start'} dominantBaseline="central">
                      {n.label}
                    </text>
                    <text className="node-sub" x={tx} y={cy + 8} textAnchor={left ? 'end' : 'start'} dominantBaseline="central">
                      {fmtTonnes(n.valueT)}
                    </text>
                  </>
                ) : (
                  <text className="node-label" x={tx} y={cy} textAnchor={left ? 'end' : 'start'} dominantBaseline="central">
                    {n.label}
                    <tspan className="node-inline" dx="6">
                      {fmtTonnes(n.valueT)}
                    </tspan>
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {readout && pointer && (
        <div className="tooltip" style={{ left: tipLeft, top: pointer.y + 18 }} aria-hidden="true">
          <strong>{readout.title}</strong>
          <span>{readout.body}</span>
        </div>
      )}

      <p className="readout" aria-live="polite">
        {readout ? (
          <>
            <strong>{readout.title}</strong> — {readout.body}
          </>
        ) : focus ? (
          <>
            Tracing <strong>{MATERIALS[focus].label}</strong> end to end. Click the chip again to clear.
          </>
        ) : (
          'Hover a node to see its in/out tonnage, or a ribbon to trace one material from bin to outcome. Click a legend chip to pin a trace.'
        )}
      </p>
    </div>
  );
}

function linkReadout(
  l: LaidOutLink,
  nodeById: Map<string, LaidOutNode>,
  materialFeed: Record<MaterialId, number>,
): { title: string; body: string } {
  const src = nodeById.get(l.source)?.label ?? l.source;
  const dst = nodeById.get(l.target)?.label ?? l.target;
  const feed = materialFeed[l.material];
  const share = feed > 0 ? (l.valueT / feed) * 100 : 0;
  return {
    title: `${MATERIALS[l.material].label}: ${src} → ${dst}`,
    body: `${fmtTonnes(l.valueT)} · ${fmtPct(share)} of this stream's feed`,
  };
}
