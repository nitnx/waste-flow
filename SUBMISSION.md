# WasteFlow: Devpost Submission

Everything below is ready to paste into Devpost.

## Title

WasteFlow

## Tagline

Trace every tonne from bin to recovery. See your landfill diversion and CO₂e impact move in real time.

## Category

Theme Track: Rethinking Waste

## Built With

`typescript` · `react` · `vite` · `vitest` · `svg` · `github-pages` · `html5` · `css3`

## Links

- Live demo: https://nitnx.github.io/waste-flow/
- Source code: https://github.com/nitnx/waste-flow
- License: MIT

Direct links to each preset:

- https://nitnx.github.io/waste-flow/?preset=campus
- https://nitnx.github.io/waste-flow/?preset=ewaste
- https://nitnx.github.io/waste-flow/?preset=municipal

---

## Story

### Inspiration

Most waste dashboards report one number: a recycling rate. That number hides the questions a city, campus or recycler needs answered. Where does the material go missing? Is the problem the bin, the sorting line or the contamination? Which fix is worth the money?

One fact kept pulling us back. Contamination quietly wrecks recovery. A greasy pizza box doesn't just fail to become paper. It can drag clean cardboard down with it and turn a sellable bale into a landfill bill. We wanted a tool that makes this visible, so you can see a tonne leave the bin, watch it get rejected, and ask what happens if collection gets cleaner.

"Rethinking waste" suggested a question to us: what if waste wasn't a pile, but a flow we could design?

### What it does

WasteFlow is a material-recovery and landfill-diversion optimizer that runs entirely in your browser.

You pick a scenario, or build your own with sliders. Six recoverable streams (organics, PET, HDPE, cardboard, metals, e-waste) plus non-recoverable residual move through a full system:

1. **Collection:** how much is source-separated versus dropped in the mixed bin.
2. **MRF sorting:** how much of the mixed stream a sorting line can actually capture, material by material.
3. **Contamination gate:** mixed capture is dirtier than clean bins, so more of it gets rejected. What slips through is down-graded.
4. **Recovery:** anaerobic digestion (biogas plus digestate) or composting for organics, and reprocessing yields for plastics, fibre, metals and e-waste.
5. **Outcomes:** recovered materials, biogas and moisture loss, or landfill.

The centrepiece is an interactive **material-flow Sankey**. Ribbon width is tonnes per year, and every ribbon keeps its material colour from feedstock to outcome. Hover a ribbon to trace one material end to end. Click a legend chip to pin the trace. Everything that ends in red is a recovery you didn't make.

Around it, you get:

- **Landfill diversion %** and **net CO₂e avoided** (landfill emissions avoided + virgin production and grid energy displaced − collection, MRF, digestion and composting emissions), plus the dollar cost of contamination.
- **"Where to push next":** a sensitivity analysis that nudges each lever one step, re-runs the engine, ranks levers by CO₂e gained, and applies the best one with one click.
- **Three realistic presets:**
  - *Campus Zero-Waste* (a 30,000-student university): 74.1% diversion, about 1,791 t CO₂e avoided.
  - *E-Waste Precious Recovery* (a regional take-back hub): 84.3% diversion, about 4,442 t CO₂e avoided.
  - *Municipal MRF Triage* (a 250,000-resident city with a dirty mixed bin): 31.6% diversion, about 19,463 t CO₂e avoided.
- **JSON and Markdown export**, including every assumption, so a scenario can go straight into a memo or a grant application.

The sensitivity results are surprising. In the municipal preset, a +10-point improvement in source separation beats the same step on MRF efficiency by a wide margin. The cheapest fix is often upstream of the machinery.

### How we built it

- **A deterministic engine first.** `src/engine/recovery.ts` is a pure TypeScript function with no dependencies and no randomness: scenario in, result out. Mass is conserved per material and in total (`feed = product + biogas/moisture + landfilled`), and the engine reports its own balance error.
- **A custom Sankey.** Instead of pulling in a chart library, we wrote the layout: layered nodes, one shared pixel-per-tonne scale so ribbon widths are comparable across columns, crossing-aware ribbon stacking, and landfill pinned to the floor so rejected material sweeps down and away from the live system.
- **React + Vite + TypeScript** for the studio-style dark UI, with accessible native range inputs, keyboard-focusable Sankey nodes, a skip link, and reduced-motion support.
- **34 Vitest tests** covering mass conservation, determinism, monotonic contamination penalties, AD vs composting, input sanitising, Sankey conservation at every transit node, exports and a full-UI smoke render.
- **Zero external APIs.** No keys, no network calls, system fonts only. It deploys as static files on GitHub Pages.

### Challenges we ran into

- **Making a model that's simple enough to explain and still teaches something.** Every term had to earn its place. Contamination, for example, is modelled twice on purpose: once as rejection at the gate, and once as a grade penalty on what gets through. That's why dirty mixed collection hurts both volume and price.
- **Keeping the Sankey honest.** Ribbons skip columns (MRF leakage goes straight to landfill), and tiny flows can vanish or collide with labels. We solved it with a single shared scale, minimum node heights, top-aligned columns and a bottom-pinned landfill node.
- **Being truthful about the numbers.** Emission factors vary enormously by geography and by study. We chose illustrative values inside published LCA ranges, put them in plain sight in the UI and every export, and labelled the tool as decision support rather than an inventory.

### Accomplishments that we're proud of

- A model where moving one slider produces an explainable change you can see in the flow, not just a new number.
- A mass balance that closes to floating-point precision, asserted in the test suite.
- A sensitivity panel that turns "what should we do?" into a ranked, one-click answer.
- A polished, keyboard-accessible interface that runs with zero backend.

### What we learned

- **Upstream beats downstream.** In the municipal scenario, what households do at the bin matters more than the quality of the sorting line, because organics are almost uncapturable once they're in the mixed stream.
- **Anaerobic digestion vs composting is a carbon story, not a diversion story.** Both divert the same tonnes. Digestion wins on CO₂e through biogas and lower process emissions.
- **E-waste is small by weight and huge by impact.** It carries the highest avoided emissions per tonne, so a take-back hub can out-perform a whole city's organics programme tonne for tonne.
- A clear mass balance is a design tool as well as a correctness check. It stops you from fooling yourself.

### What's next for WasteFlow

- Region packs: swap in local emission factors, grid intensity, tipping fees and commodity prices.
- Glass, textiles and wood as first-class streams, and multi-year trajectories with capacity limits.
- Cost-aware optimization: given a budget, which combination of levers maximizes CO₂e avoided?
- Shareable scenario links and side-by-side scenario comparison.
- Import of real weigh-bridge or audit data to calibrate the presets.

### A note on the numbers

WasteFlow is a planning and storytelling tool. All emission factors, prices and yields are **illustrative** values chosen within published LCA / EPA-WARM-style ranges. They are shown in the app and included in every export so they can be audited and replaced with site-specific data. It isn't a regulatory inventory.
