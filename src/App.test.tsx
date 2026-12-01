import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App smoke render', () => {
  it('renders the studio shell, all presets, the Sankey and export controls without throwing', () => {
    const html = renderToString(<App />);
    expect(html).toContain('WasteFlow');
    expect(html).toContain('Campus Zero-Waste');
    expect(html).toContain('E-Waste Precious Recovery');
    expect(html).toContain('Municipal MRF Triage');
    expect(html).toContain('Material-flow Sankey');
    expect(html).toContain('Export JSON');
    expect(html).toContain('Export Markdown');
    expect(html).toContain('Landfill diversion');
    expect(html).toContain('Net CO₂e avoided');
    expect(html).not.toMatch(/NaN|Infinity/);
  });
});
