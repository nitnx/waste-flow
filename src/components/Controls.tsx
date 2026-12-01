import type { CSSProperties } from 'react';
import { feedStep, type Preset } from '../engine/presets';
import {
  LEVERS,
  LEVER_IDS,
  MATERIALS,
  MATERIAL_IDS,
  type LeverId,
  type MaterialId,
  type Scenario,
} from '../engine/recovery';
import { fmtNumber } from '../lib/format';
import { MATERIAL_COLORS } from '../ui/palette';

interface SliderProps {
  id: string;
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  swatch?: string;
  onChange: (v: number) => void;
}

function Slider({ id, label, hint, value, min, max, step, display, swatch, onChange }: SliderProps) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className="slider">
      <div className="slider-head">
        <label htmlFor={id}>
          {swatch && <i className="swatch" style={{ background: swatch }} aria-hidden="true" />}
          {label}
        </label>
        <output htmlFor={id}>{display}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--pct': `${Math.min(100, Math.max(0, pct))}%`, '--tint': swatch ?? 'var(--accent)' } as CSSProperties}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <p className="slider-hint">{hint}</p>}
    </div>
  );
}

interface Props {
  scenario: Scenario;
  preset: Preset;
  modified: boolean;
  onLever: (id: LeverId, value: number) => void;
  onFeed: (id: MaterialId, value: number) => void;
  onReset: () => void;
}

export function Controls({ scenario, preset, modified, onLever, onFeed, onReset }: Props) {
  const total = MATERIAL_IDS.reduce((acc, id) => acc + scenario.feed[id], 0);
  return (
    <aside className="panel controls" aria-label="Scenario controls">
      <div className="panel-head">
        <h2>Process levers</h2>
        <button type="button" className="ghost" onClick={onReset} disabled={!modified} title="Restore the preset values">
          Reset
        </button>
      </div>

      {LEVER_IDS.map((id) => {
        const meta = LEVERS[id];
        const v = scenario[id];
        return (
          <Slider
            key={id}
            id={`lever-${id}`}
            label={meta.label}
            hint={meta.hint}
            value={Math.min(meta.max, Math.max(meta.min, v))}
            min={meta.min}
            max={meta.max}
            step={meta.step}
            display={`${(v * 100).toFixed(id === 'contamination' ? 1 : 0)}%`}
            onChange={(next) => onLever(id, next)}
          />
        );
      })}

      <div className="panel-head feed-head">
        <h2>Feedstock</h2>
        <span className="total">
          {fmtNumber(total)} <small>t / yr</small>
        </span>
      </div>

      {MATERIAL_IDS.map((id) => {
        const max = preset.feedMax[id];
        return (
          <Slider
            key={id}
            id={`feed-${id}`}
            label={MATERIALS[id].label}
            value={Math.min(max, scenario.feed[id])}
            min={0}
            max={max}
            step={feedStep(max)}
            display={`${fmtNumber(scenario.feed[id])} t`}
            swatch={MATERIAL_COLORS[id]}
            onChange={(next) => onFeed(id, next)}
          />
        );
      })}
    </aside>
  );
}
