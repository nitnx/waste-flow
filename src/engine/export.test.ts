import { describe, expect, it } from 'vitest';
import { toJson, toMarkdown } from './export';
import { PRESETS } from './presets';
import { ENGINE_VERSION, MATERIAL_IDS, computeRecovery } from './recovery';
import { fmtSigned, fmtTonnes, fmtUsd } from '../lib/format';

describe('exports', () => {
  it('JSON export round-trips and carries scenario, totals, materials and sensitivity', () => {
    for (const p of PRESETS) {
      const parsed = JSON.parse(toJson(computeRecovery(p.scenario)));
      expect(parsed.tool).toBe('WasteFlow');
      expect(parsed.engineVersion).toBe(ENGINE_VERSION);
      expect(parsed.scenario.name).toBe(p.name);
      expect(Object.keys(parsed.materials)).toEqual([...MATERIAL_IDS]);
      expect(parsed.totals.divertedPct).toBeGreaterThan(0);
      expect(parsed.leverSensitivity).toHaveLength(5);
      expect(parsed.assumptions.model.landfillTipFeeUsdPerTonne).toBeGreaterThan(0);
    }
  });

  it('Markdown export contains the headline, material table, ledger and levers', () => {
    const r = computeRecovery(PRESETS[2]!.scenario);
    const md = toMarkdown(r);
    expect(md).toContain('# WasteFlow report — Municipal MRF Triage');
    expect(md).toContain('## Headline');
    expect(md).toContain('## Material balance');
    expect(md).toContain('## Carbon ledger');
    expect(md).toContain('## Highest-impact levers');
    expect(md).toContain('PET plastics');
    expect(md).toMatch(/Landfill diversion \| \*\*\d+\.\d%\*\*/);
    expect(md).not.toMatch(/NaN|undefined/);
  });

  it('exports are deterministic (no timestamps or randomness)', () => {
    const r = computeRecovery(PRESETS[0]!.scenario);
    expect(toJson(r)).toBe(toJson(computeRecovery(PRESETS[0]!.scenario)));
    expect(toMarkdown(r)).toBe(toMarkdown(computeRecovery(PRESETS[0]!.scenario)));
  });
});

describe('formatters', () => {
  it('formats tonnes, dollars and signed deltas', () => {
    expect(fmtTonnes(1234.5)).toBe('1,235 t');
    expect(fmtTonnes(12.34)).toBe('12.3 t');
    expect(fmtTonnes(0.5)).toBe('0.50 t');
    expect(fmtUsd(950)).toBe('$950');
    expect(fmtUsd(14633)).toBe('$15k');
    expect(fmtUsd(3_320_224)).toBe('$3.32M');
    expect(fmtSigned(12)).toBe('+12');
    expect(fmtSigned(-12)).toBe('−12');
    expect(fmtSigned(0.0001, 1)).toBe('0.0');
  });
});
