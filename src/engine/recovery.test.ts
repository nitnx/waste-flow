import { describe, expect, it } from 'vitest';
import { PRESETS, feedStep, getPreset, niceCeil } from './presets';
import {
  LEVERS,
  LEVER_IDS,
  MATERIALS,
  MATERIAL_IDS,
  applyLever,
  cloneScenario,
  computeRecovery,
  emptyFeed,
  leverSensitivity,
  sanitizeScenario,
  scenariosEqual,
  type Scenario,
} from './recovery';

const campus = () => cloneScenario(getPreset('campus').scenario);
const municipal = () => cloneScenario(getPreset('municipal').scenario);

describe('mass balance & determinism', () => {
  it('conserves mass for every preset: feed = product + biogas/moisture + landfilled', () => {
    for (const p of PRESETS) {
      const { totals } = computeRecovery(p.scenario);
      expect(totals.massBalanceErrorT).toBeLessThan(1e-6);
      expect(totals.productT + totals.processLossT + totals.landfilledT).toBeCloseTo(totals.feedT, 6);
    }
  });

  it('conserves mass per material, not just in total', () => {
    const { materials } = computeRecovery(municipal());
    for (const id of MATERIAL_IDS) {
      const m = materials[id];
      expect(m.productT + m.processLossT + m.landfilledT).toBeCloseTo(m.feedT, 6);
      expect(m.divertedT + m.landfilledT).toBeCloseTo(m.feedT, 6);
    }
  });

  it('is deterministic: identical input yields deep-equal output', () => {
    const a = computeRecovery(campus());
    const b = computeRecovery(campus());
    expect(a).toEqual(b);
  });

  it('does not mutate its input', () => {
    const s = campus();
    const snapshot = JSON.stringify(s);
    computeRecovery(s);
    leverSensitivity(s);
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('never produces negative tonnages or NaN across a grid of lever settings', () => {
    const levels = [0, 0.25, 0.5, 1];
    for (const sourceSeparation of levels)
      for (const contamination of levels)
        for (const mrfEfficiency of levels) {
          const r = computeRecovery({ ...municipal(), sourceSeparation, contamination, mrfEfficiency, adShare: 0.5, recyclingYield: 0.8 });
          for (const id of MATERIAL_IDS) {
            const m = r.materials[id];
            for (const v of [m.productT, m.processLossT, m.landfilledT, m.divertedT, m.rejectedT, m.acceptedT]) {
              expect(Number.isFinite(v)).toBe(true);
              expect(v).toBeGreaterThanOrEqual(-1e-9);
            }
          }
          expect(r.totals.divertedPct).toBeGreaterThanOrEqual(0);
          expect(r.totals.divertedPct).toBeLessThanOrEqual(100);
        }
  });
});

describe('landfill diversion behaviour', () => {
  it('sends residual to landfill 100% of the time', () => {
    const r = computeRecovery(campus());
    expect(r.materials.residual.diversionPct).toBe(0);
    expect(r.materials.residual.landfilledT).toBeCloseTo(r.materials.residual.feedT, 9);
  });

  it('more contamination lowers diversion, net CO2e and revenue (monotonic)', () => {
    let prev = computeRecovery({ ...municipal(), contamination: 0 }).totals;
    for (const c of [0.05, 0.1, 0.2, 0.3, 0.4]) {
      const next = computeRecovery({ ...municipal(), contamination: c }).totals;
      expect(next.divertedPct).toBeLessThan(prev.divertedPct);
      expect(next.co2e.netAvoidedT).toBeLessThan(prev.co2e.netAvoidedT);
      expect(next.economics.revenueUsd).toBeLessThan(prev.economics.revenueUsd);
      expect(next.economics.contaminationLossUsd).toBeGreaterThan(prev.economics.contaminationLossUsd);
      prev = next;
    }
  });

  it('zero contamination means zero rejects and a perfect grade', () => {
    const r = computeRecovery({ ...campus(), contamination: 0 });
    expect(r.totals.rejectedT).toBe(0);
    expect(r.totals.economics.contaminationLossUsd).toBe(0);
    for (const id of MATERIAL_IDS) {
      if (r.materials[id].acceptedT > 0) expect(r.materials[id].gradeFactor).toBe(1);
    }
  });

  it('mixed collection is dirtier than source separation at the same contamination rate', () => {
    const allSource = computeRecovery({ ...municipal(), sourceSeparation: 1 });
    const allMixed = computeRecovery({ ...municipal(), sourceSeparation: 0 });
    expect(allSource.materials.cardboard.rejectRatePct).toBeLessThan(allMixed.materials.cardboard.rejectRatePct);
  });

  it('better MRF efficiency raises diversion for dry recyclables in the mixed stream', () => {
    const lo = computeRecovery({ ...municipal(), mrfEfficiency: 0.5 });
    const hi = computeRecovery({ ...municipal(), mrfEfficiency: 1 });
    expect(hi.totals.divertedPct).toBeGreaterThan(lo.totals.divertedPct);
    expect(hi.materials.metals.mrfCapturedT).toBeGreaterThan(lo.materials.metals.mrfCapturedT);
  });

  it('higher source separation raises diversion, most strongly for organics (which the MRF barely captures)', () => {
    const lo = computeRecovery({ ...municipal(), sourceSeparation: 0.1 });
    const hi = computeRecovery({ ...municipal(), sourceSeparation: 0.9 });
    expect(hi.totals.divertedPct).toBeGreaterThan(lo.totals.divertedPct + 10);
    expect(hi.materials.organics.diversionPct - lo.materials.organics.diversionPct).toBeGreaterThan(
      hi.materials.metals.diversionPct - lo.materials.metals.diversionPct,
    );
  });
});

describe('anaerobic digestion, recycling yield and CO2e', () => {
  it('anaerobic digestion beats composting on CO2e but not on diversion', () => {
    const compost = computeRecovery({ ...campus(), adShare: 0 });
    const digest = computeRecovery({ ...campus(), adShare: 1 });
    expect(digest.totals.co2e.netAvoidedT).toBeGreaterThan(compost.totals.co2e.netAvoidedT);
    expect(digest.totals.divertedPct).toBeCloseTo(compost.totals.divertedPct, 6);
    expect(digest.totals.biogasKwh).toBeGreaterThan(0);
    expect(compost.totals.biogasKwh).toBe(0);
  });

  it('a higher reprocessing yield recovers more product and avoids more CO2e', () => {
    const lo = computeRecovery({ ...campus(), recyclingYield: 0.7 });
    const hi = computeRecovery({ ...campus(), recyclingYield: 0.95 });
    expect(hi.materials.pet.productT).toBeGreaterThan(lo.materials.pet.productT);
    expect(hi.totals.co2e.netAvoidedT).toBeGreaterThan(lo.totals.co2e.netAvoidedT);
  });

  it('net CO2e equals landfill avoided + displacement − process, and baseline − scenario', () => {
    for (const p of PRESETS) {
      const c = computeRecovery(p.scenario).totals.co2e;
      expect(c.netAvoidedT).toBeCloseTo(c.landfillAvoidedT + c.displacementT - c.processT, 6);
      expect(c.baselineT - c.scenarioT).toBeCloseTo(c.netAvoidedT, 6);
    }
  });

  it('e-waste recovers far more CO2e per tonne than organics', () => {
    const r = computeRecovery(getPreset('ewaste').scenario);
    const perT = (id: 'ewaste' | 'organics') => r.materials[id].co2e.netAvoidedT / r.materials[id].divertedT;
    expect(perT('ewaste')).toBeGreaterThan(perT('organics') * 3);
  });

  it('keeps preset outcomes in plausible, distinct bands', () => {
    const div = (id: 'campus' | 'ewaste' | 'municipal') => computeRecovery(getPreset(id).scenario).totals.divertedPct;
    expect(div('municipal')).toBeGreaterThan(20);
    expect(div('municipal')).toBeLessThan(45);
    expect(div('campus')).toBeGreaterThan(60);
    expect(div('ewaste')).toBeGreaterThan(75);
    expect(div('campus')).toBeGreaterThan(div('municipal'));
    const perT = (id: 'campus' | 'ewaste' | 'municipal') => {
      const t = computeRecovery(getPreset(id).scenario).totals;
      return t.co2e.netAvoidedT / t.feedT;
    };
    expect(perT('ewaste')).toBeGreaterThan(perT('campus'));
    expect(perT('campus')).toBeGreaterThan(perT('municipal'));
  });
});

describe('input handling', () => {
  it('handles an empty system without NaN or division by zero', () => {
    const r = computeRecovery({ ...campus(), feed: emptyFeed() });
    expect(r.totals.feedT).toBe(0);
    expect(r.totals.divertedPct).toBe(0);
    expect(r.totals.co2e.netAvoidedT).toBe(0);
    expect(r.totals.rejectRatePct).toBe(0);
    expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity|null/);
  });

  it('sanitises out-of-range, negative and non-finite values', () => {
    const s = sanitizeScenario({
      name: 'x',
      sourceSeparation: 7,
      contamination: -3,
      mrfEfficiency: Number.NaN,
      adShare: Infinity,
      recyclingYield: 0.5,
      feed: { organics: -50, pet: Number.NaN, metals: 100 },
    });
    expect(s.sourceSeparation).toBe(1);
    expect(s.contamination).toBe(0);
    expect(s.mrfEfficiency).toBe(0);
    expect(s.adShare).toBe(0);
    expect(s.feed.organics).toBe(0);
    expect(s.feed.pet).toBe(0);
    expect(s.feed.metals).toBe(100);
    expect(s.feed.ewaste).toBe(0);
  });

  it('compares scenarios by value', () => {
    const a = campus();
    const b = campus();
    expect(scenariosEqual(a, b)).toBe(true);
    b.feed.pet += 1;
    expect(scenariosEqual(a, b)).toBe(false);
  });
});

describe('lever sensitivity', () => {
  it('ranks levers by CO2e gain, never recommends a harmful move, and covers every lever', () => {
    for (const p of PRESETS) {
      const impacts = leverSensitivity(p.scenario);
      expect(impacts.map((i) => i.lever).sort()).toEqual([...LEVER_IDS].sort());
      for (let i = 1; i < impacts.length; i++) {
        expect(impacts[i - 1]!.deltaCo2eT).toBeGreaterThanOrEqual(impacts[i]!.deltaCo2eT);
      }
      for (const imp of impacts) {
        expect(imp.deltaCo2eT).toBeGreaterThanOrEqual(-1e-9);
        expect(imp.deltaDiversionPts).toBeGreaterThanOrEqual(-1e-9);
      }
    }
  });

  it('applyLever moves each lever in its beneficial direction and respects the slider limits', () => {
    const s = municipal();
    for (const id of LEVER_IDS) {
      const next = applyLever(s, id);
      const meta = LEVERS[id];
      if (meta.better === 'higher') expect(next[id]).toBeGreaterThan(s[id]);
      else expect(next[id]).toBeLessThan(s[id]);
      expect(next[id]).toBeGreaterThanOrEqual(meta.min);
      expect(next[id]).toBeLessThanOrEqual(meta.max);
    }
    const maxed: Scenario = { ...municipal(), sourceSeparation: 1, contamination: 0 };
    expect(applyLever(maxed, 'sourceSeparation').sourceSeparation).toBe(1);
    expect(applyLever(maxed, 'contamination').contamination).toBe(0);
  });
});

describe('model parameters & presets', () => {
  it('ships exactly the three named presets', () => {
    expect(PRESETS.map((p) => p.name)).toEqual(['Campus Zero-Waste', 'E-Waste Precious Recovery', 'Municipal MRF Triage']);
  });

  it('models every required stream with sane parameters', () => {
    for (const id of MATERIAL_IDS) {
      const m = MATERIALS[id];
      expect(m.mrfCapture).toBeGreaterThanOrEqual(0);
      expect(m.mrfCapture).toBeLessThanOrEqual(1);
      expect(m.landfillKg).toBeGreaterThanOrEqual(0);
    }
    expect(MATERIAL_IDS).toEqual(expect.arrayContaining(['organics', 'pet', 'hdpe', 'ewaste', 'cardboard', 'metals']));
  });

  it('derives sensible slider ranges', () => {
    expect(niceCeil(1150 * 2)).toBe(5000);
    expect(niceCeil(0)).toBe(1);
    expect(feedStep(5000)).toBe(10);
    expect(feedStep(100000)).toBe(200);
    expect(feedStep(50)).toBe(1);
    for (const p of PRESETS) {
      for (const id of MATERIAL_IDS) expect(p.feedMax[id]).toBeGreaterThanOrEqual(p.scenario.feed[id]);
    }
  });
});
