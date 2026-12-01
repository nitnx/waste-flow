# WasteFlow

**Circular-economy material-recovery, contamination & landfill-diversion optimizer.**
Arbiter Hacks V1 · Theme Track: **Rethinking Waste**

- Live demo: https://nitnx.github.io/waste-flow/
- Source: https://github.com/nitnx/waste-flow
- License: MIT

WasteFlow follows every tonne of a waste system from the bin to its final outcome. A deterministic engine models six recoverable streams (organics, PET, HDPE, cardboard, metals, e-waste) plus non-recoverable residual. It runs them through source separation, MRF sorting, a contamination gate and recovery (anaerobic digestion, composting, recycling). The result is landfill-diversion %, net CO₂e avoided, and the dollar cost of contamination, all drawn as an interactive Sankey diagram.

Deep-link a preset with `?preset=campus`, `?preset=ewaste` or `?preset=municipal`.

## What you get

| Feature | Detail |
| --- | --- |
| Recovery engine | `src/engine/recovery.ts`: pure, deterministic, dependency-free, mass-balanced |
| Material-flow Sankey | Custom SVG layout (no d3). Ribbons keep their material colour from feedstock to outcome. Hover a node or ribbon to trace it. Click a legend chip to pin a trace. Nodes are keyboard-focusable. |
| 3 presets | Campus Zero-Waste · E-Waste Precious Recovery · Municipal MRF Triage |
| 5 process sliders + 7 feedstock sliders | Source separation, contamination, MRF efficiency, anaerobic-digestion share, recycling yield, plus tonnes per year for each stream |
| Lever sensitivity | "Where to push next" re-runs the engine one lever at a time, ranks the levers by CO₂e gained, and applies a lever in one click |
| Carbon ledger | Landfill emissions avoided + virgin production/grid energy displaced − process emissions = net avoided, with a per-stream breakdown |
| Export | JSON (machine-readable, includes assumptions), Markdown report, copy-to-clipboard |
| Zero external APIs | Everything runs in the browser. System fonts only. No tracking and no network calls. |

## Preset results

| Preset | Feedstock | Landfill diversion | Net CO₂e avoided |
| --- | ---: | ---: | ---: |
| Campus Zero-Waste | 2,665 t/yr | 74.1% | 1,791 t |
| E-Waste Precious Recovery | 1,860 t/yr | 84.3% | 4,442 t |
| Municipal MRF Triage | 73,200 t/yr | 31.6% | 19,463 t |

These come from the illustrative factors below. Treat them as scenario comparisons, not audited figures.

## The model

For each material `m` with feed `F`:

```
sourceSeparated = F · sourceSeparation            (residual: 0)
mixed           = F − sourceSeparated
mrfCaptured     = mixed · mrfCapture[m] · mrfEfficiency
mrfLeakage      = mixed − mrfCaptured             → landfill

rejectRate_ss   = min(0.9, contamination · 0.5 · sensitivity[m])   # clean bins
rejectRate_mix  = min(0.9, contamination · 1.5 · sensitivity[m])   # MRF-pulled, dirtier
rejected        = sourceSeparated · rejectRate_ss + mrfCaptured · rejectRate_mix   → landfill
accepted        = sourceSeparated + mrfCaptured − rejected
grade           = clamp(1 − 0.6 · slippedContamination, 0.3, 1)    # value + credit multiplier

organics:   AD share → digestate (80% mass) + biogas (220 kWh/t); rest → compost (45% mass)
recyclables: product = accepted · min(0.99, recyclingYield · yieldFactor[m]); remainder → landfill
```

Mass balance holds per material and in total: `feed = product + biogas/moisture + landfilled`. The engine reports the residual error (about 1e-13 t) and the tests assert it.

Carbon:

```
net CO₂e avoided = diverted · landfillKg[m]                 # landfill methane etc. avoided
                 + product · grade · displacementKg[m]      # virgin production displaced (net of reprocessing)
                 + AD kWh · 0.4 kg/kWh + digestate/compost credits
                 − mixed · 18 − sourceSeparated · 14        # MRF + extra collection rounds
                 − AD/compost process emissions
```

Diversion % is `(product + biogas/moisture) / feed`. Residual is never diverted.

### Honest limitations

All emission factors, prices and yields in `MATERIALS` and `MODEL` (in `recovery.ts`) are **illustrative planning values** chosen to sit inside published LCA / EPA-WARM-style ranges. They are not site measurements and not a regulatory inventory. They are exposed in the UI ("Model assumptions") and in every export so you can audit them or replace them with local data. Also:

- Glass, textiles and other fractions are collapsed into "Residual".
- One-at-a-time sensitivity ignores interactions between levers.
- The model is annual and steady-state: no seasonality, no capacity limits, no transport distances.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173/waste-flow/
npm test           # Vitest unit tests
npm run build      # typecheck + production build into dist/
npm run preview    # serve dist/ locally
```

Stack: TypeScript · Vite · React · Vitest (pinned versions in `package.json`).

## Tests

34 unit tests across 4 files:

- `recovery.test.ts`: mass balance, determinism, no input mutation, a grid of lever settings with no NaN or negatives, contamination monotonicity, MRF and source-separation effects, AD vs composting, yield, empty system, sanitising, sensitivity, presets.
- `flow.test.ts`: Sankey graph conservation at every transit node, empty-flow pruning, layout bounds and scale.
- `export.test.ts`: JSON round-trip, Markdown sections, deterministic exports, formatters.
- `App.test.tsx`: server-render smoke test of the whole UI.

## Deploy

The site is served from GitHub Pages under `/waste-flow/` (`base` in `vite.config.ts`).

```bash
npm run build
npx --yes gh-pages -d dist
```

## Project layout

```
src/
  engine/
    recovery.ts   material profiles, model constants, computeRecovery, leverSensitivity
    flow.ts       flow graph + Sankey layout
    presets.ts    the three scenarios and slider ranges
    export.ts     JSON + Markdown exporters
  components/     Sankey, Controls, Kpis, LeverImpact, CarbonLedger, MaterialTable, Assumptions
  lib/            formatters, download helpers, animated numbers
  ui/palette.ts   material colours
```

## License

[MIT](./LICENSE) © 2026 nitnx
