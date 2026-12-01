import { useCallback, useEffect, useMemo, useState } from 'react';
import { Assumptions } from './components/Assumptions';
import { CarbonLedger } from './components/CarbonLedger';
import { Controls } from './components/Controls';
import { Kpis } from './components/Kpis';
import { LeverImpactPanel } from './components/LeverImpact';
import { MaterialTable } from './components/MaterialTable';
import { Sankey } from './components/Sankey';
import { toJson, toMarkdown } from './engine/export';
import { buildFlowGraph, layoutSankey } from './engine/flow';
import { PRESETS, getPreset, type PresetId } from './engine/presets';
import {
  MATERIALS,
  MATERIAL_IDS,
  applyLever,
  cloneScenario,
  computeRecovery,
  leverSensitivity,
  scenariosEqual,
  type LeverId,
  type MaterialId,
  type Scenario,
} from './engine/recovery';
import { copyText, downloadText, slugify } from './lib/download';
import { MATERIAL_COLORS } from './ui/palette';

function initialPreset(): PresetId {
  if (typeof window === 'undefined') return 'campus';
  const q = new URLSearchParams(window.location.search).get('preset');
  return PRESETS.find((p) => p.id === q)?.id ?? 'campus';
}

function Logo() {
  return (
    <svg className="logo" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#0d141c" stroke="rgba(255,255,255,0.12)" />
      <path d="M10 20 C30 20 30 32 54 32" fill="none" stroke="url(#logo-g)" strokeWidth="7" strokeLinecap="round" />
      <path d="M10 32 C28 32 34 44 54 44" fill="none" stroke="#6c8cff" strokeWidth="5" strokeLinecap="round" opacity=".9" />
      <path d="M10 44 C26 44 32 22 54 20" fill="none" stroke="#f2b66d" strokeWidth="4" strokeLinecap="round" opacity=".85" />
    </svg>
  );
}

export default function App() {
  const [presetId, setPresetId] = useState<PresetId>(initialPreset);
  const [scenario, setScenario] = useState<Scenario>(() => cloneScenario(getPreset(initialPreset()).scenario));
  const [focus, setFocus] = useState<MaterialId | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const preset = getPreset(presetId);
  const modified = !scenariosEqual(scenario, preset.scenario);

  const result = useMemo(() => computeRecovery(scenario), [scenario]);
  const impacts = useMemo(() => leverSensitivity(scenario), [scenario]);
  const layout = useMemo(() => layoutSankey(buildFlowGraph(result)), [result]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const selectPreset = useCallback((id: PresetId) => {
    setPresetId(id);
    setScenario(cloneScenario(getPreset(id).scenario));
    setFocus(null);
    const url = new URL(window.location.href);
    url.searchParams.set('preset', id);
    window.history.replaceState(null, '', url);
  }, []);

  const setLever = useCallback((id: LeverId, value: number) => {
    setScenario((s) => ({ ...s, [id]: value }));
  }, []);

  const setFeed = useCallback((id: MaterialId, value: number) => {
    setScenario((s) => ({ ...s, feed: { ...s.feed, [id]: value } }));
  }, []);

  const exportable = useMemo(
    () => (modified ? computeRecovery({ ...scenario, name: `${scenario.name} (custom)` }) : result),
    [modified, scenario, result],
  );

  const exportJson = () => {
    downloadText(`${slugify(scenario.name)}.wasteflow.json`, 'application/json', toJson(exportable, impacts));
    setToast('Exported JSON');
  };
  const exportMarkdown = () => {
    downloadText(`${slugify(scenario.name)}.wasteflow.md`, 'text/markdown', toMarkdown(exportable, impacts));
    setToast('Exported Markdown report');
  };
  const copyMarkdown = async () => {
    const ok = await copyText(toMarkdown(exportable, impacts));
    setToast(ok ? 'Markdown copied to clipboard' : 'Clipboard unavailable — use Export instead');
  };

  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to results
      </a>

      <header className="topbar">
        <div className="brand">
          <Logo />
          <div>
            <h1>WasteFlow</h1>
            <p>Material-recovery &amp; landfill-diversion optimizer</p>
          </div>
        </div>

        <div className="presets" role="group" aria-label="Scenario presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`preset${p.id === presetId ? ' active' : ''}`}
              aria-pressed={p.id === presetId}
              onClick={() => selectPreset(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={exportJson}>
            Export JSON
          </button>
          <button type="button" className="btn primary" onClick={exportMarkdown}>
            Export Markdown
          </button>
          <button type="button" className="btn" onClick={copyMarkdown}>
            Copy
          </button>
        </div>
      </header>

      <main id="main" className="grid">
        <Controls
          scenario={scenario}
          preset={preset}
          modified={modified}
          onLever={setLever}
          onFeed={setFeed}
          onReset={() => selectPreset(presetId)}
        />

        <div className="stage">
          <div className="scenario-line">
            <div>
              <h2>
                {preset.name}
                {modified && <span className="badge">modified</span>}
              </h2>
              <p>{preset.scenario.description}</p>
            </div>
          </div>

          <Kpis totals={result.totals} />

          <section className="card sankey-card" aria-labelledby="sankey-title">
            <header className="card-head">
              <div>
                <h2 id="sankey-title">Material-flow Sankey</h2>
                <p className="card-sub">
                  Ribbon width = tonnes per year. Colour = material. Everything that ends in red is a recovery you didn’t make.
                </p>
              </div>
              <div className="legend" role="group" aria-label="Trace a material">
                {MATERIAL_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="chip-btn"
                    aria-pressed={focus === id}
                    onClick={() => setFocus(focus === id ? null : id)}
                  >
                    <i className="swatch" style={{ background: MATERIAL_COLORS[id] }} aria-hidden="true" />
                    {MATERIALS[id].label}
                  </button>
                ))}
              </div>
            </header>
            <Sankey layout={layout} focus={focus} />
          </section>

          <div className="two-col">
            <LeverImpactPanel impacts={impacts} onApply={(id) => setScenario((s) => applyLever(s, id))} />
            <CarbonLedger result={result} />
          </div>

          <MaterialTable result={result} focus={focus} onFocus={setFocus} />
          <Assumptions />
        </div>
      </main>

      <footer className="footer">
        <span>
          WasteFlow · Arbiter Hacks V1 · Theme Track: <strong>Rethinking Waste</strong>
        </span>
        <span>MIT licensed · deterministic engine · zero external APIs · factors are illustrative</span>
      </footer>

      <div className={`toast${toast ? ' show' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
