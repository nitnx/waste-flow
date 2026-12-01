import {
  ENGINE_VERSION,
  LEVERS,
  LEVER_IDS,
  MATERIALS,
  MATERIAL_IDS,
  MODEL,
  leverSensitivity,
  type LeverImpact,
  type RecoveryResult,
} from './recovery';

const NOTE =
  'Illustrative planning model. Emission factors, prices and yields are indicative values within published LCA ranges, not site measurements or a regulatory inventory.';

const round = (n: number, dp = 4) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

const roundDeep = (value: unknown): unknown => {
  if (typeof value === 'number') return Number.isFinite(value) ? round(value) : 0;
  if (Array.isArray(value)) return value.map(roundDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, roundDeep(v)]));
  }
  return value;
};

/** Machine-readable export: scenario, full results and lever sensitivity. Deterministic (no timestamps). */
export function toJson(result: RecoveryResult, levers: LeverImpact[] = leverSensitivity(result.scenario)): string {
  const payload = {
    tool: 'WasteFlow',
    engineVersion: ENGINE_VERSION,
    note: NOTE,
    scenario: result.scenario,
    totals: result.totals,
    materials: result.materials,
    leverSensitivity: levers,
    assumptions: { materials: MATERIALS, model: MODEL },
  };
  return JSON.stringify(roundDeep(payload), null, 2);
}

const fmt = (n: number, dp = 0) =>
  n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const usd = (n: number) => `${n < 0 ? '-' : ''}$${fmt(Math.abs(n))}`;
const pct = (n: number, dp = 1) => `${fmt(n, dp)}%`;

/** Human-readable report. Deterministic (no timestamps). */
export function toMarkdown(result: RecoveryResult, levers: LeverImpact[] = leverSensitivity(result.scenario)): string {
  const { scenario: s, totals: t, materials } = result;
  const lines: string[] = [];

  lines.push(`# WasteFlow report — ${s.name}`, '');
  if (s.description) lines.push(`> ${s.description}`, '');
  lines.push(`_Engine v${ENGINE_VERSION} · deterministic · all quantities are metric tonnes per year unless stated._`, '');

  lines.push('## Headline', '');
  lines.push('| Metric | Value |', '| --- | ---: |');
  lines.push(`| Feedstock | ${fmt(t.feedT)} t |`);
  lines.push(`| Landfill diversion | **${pct(t.divertedPct)}** (${fmt(t.divertedT)} t) |`);
  lines.push(`| Landfilled | ${fmt(t.landfilledT)} t (${pct(t.landfilledPct)}) |`);
  lines.push(`| Net CO₂e avoided | **${fmt(t.co2e.netAvoidedT)} t CO₂e** (≈ ${fmt(t.co2e.carsEquivalent)} cars off the road for a year) |`);
  lines.push(`| Contamination rejects | ${fmt(t.rejectedT)} t (${pct(t.rejectRatePct)} of captured material) |`);
  lines.push(`| Contamination cost | ${usd(t.economics.contaminationLossUsd)} / yr |`);
  lines.push(`| Recovered-material + energy revenue | ${usd(t.economics.revenueUsd)} / yr |`);
  lines.push(`| Landfill gate fees avoided | ${usd(t.economics.landfillFeesAvoidedUsd)} / yr |`);
  lines.push('');

  lines.push('## Process levers', '');
  lines.push('| Lever | Setting |', '| --- | ---: |');
  for (const id of LEVER_IDS) lines.push(`| ${LEVERS[id].label} | ${pct(s[id] * 100, id === 'contamination' ? 1 : 0)} |`);
  lines.push('');

  lines.push('## Material balance', '');
  lines.push(
    '| Stream | Feed | Source-sep. | MRF captured | Rejected | Recovered product | Biogas & moisture | Landfilled | Diversion | Net CO₂e avoided |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  );
  for (const id of MATERIAL_IDS) {
    const m = materials[id];
    lines.push(
      `| ${m.label} | ${fmt(m.feedT)} | ${fmt(m.sourceSeparatedT)} | ${fmt(m.mrfCapturedT)} | ${fmt(m.rejectedT)} | ${fmt(m.productT)} | ${fmt(m.processLossT)} | ${fmt(m.landfilledT)} | ${pct(m.diversionPct)} | ${fmt(m.co2e.netAvoidedT)} t |`,
    );
  }
  lines.push(
    `| **Total** | **${fmt(t.feedT)}** | ${fmt(t.sourceSeparatedT)} | ${fmt(t.mrfCapturedT)} | ${fmt(t.rejectedT)} | ${fmt(t.productT)} | ${fmt(t.processLossT)} | ${fmt(t.landfilledT)} | **${pct(t.divertedPct)}** | **${fmt(t.co2e.netAvoidedT)} t** |`,
    '',
  );
  lines.push(`Mass-balance error: ${t.massBalanceErrorT.toExponential(2)} t (feed = product + biogas/moisture + landfilled).`, '');

  lines.push('## Carbon ledger', '');
  lines.push('| Component | t CO₂e / yr |', '| --- | ---: |');
  lines.push(`| Landfill emissions avoided | +${fmt(t.co2e.landfillAvoidedT)} |`);
  lines.push(`| Virgin production & grid energy displaced | +${fmt(t.co2e.displacementT)} |`);
  lines.push(`| Process emissions (collection, MRF, AD, composting) | −${fmt(t.co2e.processT)} |`);
  lines.push(`| **Net avoided** | **${fmt(t.co2e.netAvoidedT)}** |`);
  lines.push('');

  lines.push('## Highest-impact levers', '');
  lines.push('One-at-a-time nudge, everything else held constant.', '');
  lines.push('| Lever | Change | Δ Diversion | Δ Net CO₂e | Δ Value |', '| --- | ---: | ---: | ---: | ---: |');
  for (const l of levers) {
    const pts = `${l.change >= 0 ? '+' : '−'}${fmt(Math.abs(l.change) * 100, 0)} pts`;
    lines.push(
      `| ${l.label} | ${pts} | ${l.deltaDiversionPts >= 0 ? '+' : '−'}${fmt(Math.abs(l.deltaDiversionPts), 2)} pts | ${l.deltaCo2eT >= 0 ? '+' : '−'}${fmt(Math.abs(l.deltaCo2eT))} t | ${l.deltaValueUsd >= 0 ? '+' : '−'}${usd(Math.abs(l.deltaValueUsd))} |`,
    );
  }
  lines.push('', `_${NOTE}_`, '');
  return lines.join('\n');
}
