/**
 * WasteFlow material-recovery engine.
 *
 * A pure, deterministic, dependency-free model of how a mixed waste system
 * turns tonnes of material into recovered products, residue and avoided CO2e.
 *
 *   feed ─┬─ source-separated ───────────────┐
 *         └─ mixed ── MRF sort ── captured ──┴─ contamination gate ─┬─ rejects ──────► landfill
 *                  └─ leakage ─► landfill                          └─ accepted ─► AD / compost / recycling
 *                                                                                  ├─ product
 *                                                                                  ├─ biogas & moisture loss
 *                                                                                  └─ process residue ─► landfill
 *
 * Mass balance (per material and in total, in tonnes per year):
 *   feed = product + processLoss + landfilled
 *
 * Every emission factor, price and yield below is an *illustrative planning
 * value* chosen to sit inside publicly reported LCA / EPA-WARM-style ranges.
 * They are exposed (and exported in reports) so they can be audited and swapped
 * for site-specific data. This is a decision-support model, not an inventory
 * for regulatory reporting.
 */

export const ENGINE_VERSION = '1.0.0';

/* ────────────────────────────────────────────────────────────────────────── */
/* Types                                                                      */
/* ────────────────────────────────────────────────────────────────────────── */

export const MATERIAL_IDS = [
  'organics',
  'pet',
  'hdpe',
  'cardboard',
  'metals',
  'ewaste',
  'residual',
] as const;

export type MaterialId = (typeof MATERIAL_IDS)[number];
export type FeedMap = Record<MaterialId, number>;

export const LEVER_IDS = [
  'sourceSeparation',
  'contamination',
  'mrfEfficiency',
  'adShare',
  'recyclingYield',
] as const;

export type LeverId = (typeof LEVER_IDS)[number];

export interface Scenario {
  name: string;
  description: string;
  /** Feedstock in metric tonnes per year, by stream. */
  feed: FeedMap;
  /** Share (0–1) of each recoverable stream collected separately at source. */
  sourceSeparation: number;
  /** Baseline contamination rate (0–1) of collected recyclable/organic streams. */
  contamination: number;
  /** MRF sorting performance (0–1) relative to best-in-class capture rates. */
  mrfEfficiency: number;
  /** Share (0–1) of accepted organics routed to anaerobic digestion (rest is composted). */
  adShare: number;
  /** Average reprocessing yield (0–1) for dry recyclables, before material factors. */
  recyclingYield: number;
}

export interface MaterialProfile {
  id: MaterialId;
  label: string;
  note: string;
  /** Best-in-class MRF capture of this material from the mixed stream (0–1). */
  mrfCapture: number;
  /** How strongly contamination hurts this stream (1 = average). */
  contaminationSensitivity: number;
  /** Multiplier on `recyclingYield` for this material's reprocessor. */
  yieldFactor: number;
  /** kg CO2e avoided per tonne of recycled product (net of reprocessing, vs virgin). */
  displacementKg: number;
  /** kg CO2e emitted per tonne landfilled (net landfill methane etc.). */
  landfillKg: number;
  /** Indicative USD per tonne of recycled product. */
  priceUsd: number;
}

export interface MaterialResult {
  id: MaterialId;
  label: string;
  feedT: number;
  sourceSeparatedT: number;
  mixedT: number;
  mrfCapturedT: number;
  mrfLeakageT: number;
  rejectedSourceSepT: number;
  rejectedMixedT: number;
  rejectedT: number;
  acceptedT: number;
  adT: number;
  compostT: number;
  productT: number;
  /** Mass that leaves as biogas, CO2 and moisture during AD / composting (diverted, not landfilled). */
  processLossT: number;
  /** Reprocessor residue sent to landfill. */
  processResidueT: number;
  landfilledT: number;
  divertedT: number;
  diversionPct: number;
  /** Share of captured material removed at the contamination gate (0–100). */
  rejectRatePct: number;
  /** Quality grade of accepted material (0.3–1). 1 = clean bale. */
  gradeFactor: number;
  /** Effective reprocessing yield applied (0 for organics/residual). */
  recyclingYieldEff: number;
  co2e: {
    landfillAvoidedT: number;
    displacementT: number;
    processT: number;
    netAvoidedT: number;
  };
  economics: {
    revenueUsd: number;
    contaminationLossUsd: number;
  };
}

export interface RecoveryTotals {
  feedT: number;
  divertedT: number;
  landfilledT: number;
  divertedPct: number;
  landfilledPct: number;
  sourceSeparatedT: number;
  mixedT: number;
  mrfCapturedT: number;
  mrfLeakageT: number;
  rejectedT: number;
  rejectRatePct: number;
  acceptedT: number;
  adT: number;
  compostT: number;
  productT: number;
  processLossT: number;
  processResidueT: number;
  biogasKwh: number;
  massBalanceErrorT: number;
  co2e: {
    baselineT: number;
    scenarioT: number;
    landfillAvoidedT: number;
    displacementT: number;
    processT: number;
    netAvoidedT: number;
    carsEquivalent: number;
  };
  economics: {
    revenueUsd: number;
    landfillFeesAvoidedUsd: number;
    contaminationLossUsd: number;
    netValueUsd: number;
  };
}

export interface RecoveryResult {
  engineVersion: string;
  scenario: Scenario;
  materials: Record<MaterialId, MaterialResult>;
  totals: RecoveryTotals;
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Parameters                                                                 */
/* ────────────────────────────────────────────────────────────────────────── */

export const MATERIALS: Record<MaterialId, MaterialProfile> = {
  organics: {
    id: 'organics',
    label: 'Organics',
    note: 'Food scraps and yard trimmings',
    mrfCapture: 0.12,
    contaminationSensitivity: 1.1,
    yieldFactor: 0,
    displacementKg: 0,
    landfillKg: 520,
    priceUsd: 0,
  },
  pet: {
    id: 'pet',
    label: 'PET plastics',
    note: 'Bottles and thermoformed trays',
    mrfCapture: 0.88,
    contaminationSensitivity: 0.9,
    yieldFactor: 0.93,
    displacementKg: 1750,
    landfillKg: 25,
    priceUsd: 380,
  },
  hdpe: {
    id: 'hdpe',
    label: 'HDPE plastics',
    note: 'Jugs, crates and device casings',
    mrfCapture: 0.84,
    contaminationSensitivity: 0.8,
    yieldFactor: 0.97,
    displacementKg: 1500,
    landfillKg: 25,
    priceUsd: 520,
  },
  cardboard: {
    id: 'cardboard',
    label: 'Cardboard & fibre',
    note: 'OCC, paper and packaging board',
    mrfCapture: 0.86,
    contaminationSensitivity: 1.2,
    yieldFactor: 1.0,
    displacementKg: 650,
    landfillKg: 150,
    priceUsd: 110,
  },
  metals: {
    id: 'metals',
    label: 'Metals',
    note: 'Ferrous, aluminium and copper scrap',
    mrfCapture: 0.94,
    contaminationSensitivity: 0.35,
    yieldFactor: 1.08,
    displacementKg: 2600,
    landfillKg: 10,
    priceUsd: 420,
  },
  ewaste: {
    id: 'ewaste',
    label: 'E-waste',
    note: 'Boards, devices, batteries and cabling',
    mrfCapture: 0.4,
    contaminationSensitivity: 0.25,
    yieldFactor: 1.0,
    displacementKg: 3400,
    landfillKg: 30,
    priceUsd: 1650,
  },
  residual: {
    id: 'residual',
    label: 'Residual',
    note: 'Non-recoverable remainder',
    mrfCapture: 0,
    contaminationSensitivity: 0,
    yieldFactor: 0,
    displacementKg: 0,
    landfillKg: 120,
    priceUsd: 0,
  },
};

/** Cross-cutting model constants. All values are illustrative planning numbers. */
export const MODEL = {
  /** Contamination multiplier for source-separated streams (cleaner than mixed). */
  sourceSepContaminationFactor: 0.5,
  /** Contamination multiplier for streams pulled from the mixed bin by the MRF. */
  mixedContaminationFactor: 1.5,
  /** Upper bound on the share of a captured stream rejected at the gate. */
  maxRejectRate: 0.9,
  /** How much residual contamination degrades the grade (and value) of accepted material. */
  gradePenalty: 0.6,
  /** Lowest possible grade factor. */
  minGrade: 0.3,
  /** Upper bound on any reprocessing yield. */
  maxRecyclingYield: 0.99,
  /** kg CO2e per tonne passed through the MRF (electricity + loader diesel). */
  mrfKgPerTonne: 18,
  /** Incremental kg CO2e per tonne for extra source-separated collection rounds. */
  separateCollectionKgPerTonne: 14,
  ad: {
    /** Share of mass leaving AD as digestate (rest becomes biogas and moisture loss). */
    digestateYield: 0.8,
    /** Net electricity exported per tonne of organics digested. */
    kwhPerTonne: 220,
    /** Fertiliser-displacement credit for digestate, kg CO2e per tonne digested. */
    digestateCreditKg: 30,
    /** Fugitive methane + process energy, kg CO2e per tonne digested. */
    processKg: 45,
    digestatePriceUsd: 18,
  },
  compost: {
    /** Share of mass leaving composting as finished compost. */
    yield: 0.45,
    /** Peat / fertiliser displacement credit, kg CO2e per tonne composted. */
    creditKg: 35,
    /** Turning energy, CH4 and N2O, kg CO2e per tonne composted. */
    processKg: 110,
    priceUsd: 35,
  },
  /** Grid carbon intensity displaced by AD electricity. */
  gridKgPerKwh: 0.4,
  electricityUsdPerKwh: 0.09,
  landfillTipFeeUsdPerTonne: 75,
  /** Typical passenger vehicle, kg CO2e per year (US EPA ≈ 4.6 t). */
  carKgPerYear: 4600,
} as const;

export interface LeverMeta {
  id: LeverId;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  better: 'higher' | 'lower';
  /** Size of the "what if we improve this?" nudge used by the sensitivity analysis. */
  improvementStep: number;
}

export const LEVERS: Record<LeverId, LeverMeta> = {
  sourceSeparation: {
    id: 'sourceSeparation',
    label: 'Source separation',
    hint: 'Share of each recoverable stream collected in its own bin or take-back channel instead of the mixed bin.',
    min: 0,
    max: 1,
    step: 0.01,
    better: 'higher',
    improvementStep: 0.1,
  },
  contamination: {
    id: 'contamination',
    label: 'Contamination rate',
    hint: 'Baseline share of non-target material (food residue, wrong plastics, film) in collected streams. Mixed collection amplifies it.',
    min: 0,
    max: 0.4,
    step: 0.005,
    better: 'lower',
    improvementStep: 0.05,
  },
  mrfEfficiency: {
    id: 'mrfEfficiency',
    label: 'MRF sorting efficiency',
    hint: 'Optical sorters, magnets and eddy currents: how close the MRF gets to best-in-class capture of each material.',
    min: 0.4,
    max: 1,
    step: 0.01,
    better: 'higher',
    improvementStep: 0.1,
  },
  adShare: {
    id: 'adShare',
    label: 'Anaerobic digestion share',
    hint: 'Share of accepted organics sent to anaerobic digestion (biogas + digestate) rather than open-windrow composting.',
    min: 0,
    max: 1,
    step: 0.01,
    better: 'higher',
    improvementStep: 0.1,
  },
  recyclingYield: {
    id: 'recyclingYield',
    label: 'Recycling process yield',
    hint: 'Average mass that survives reprocessing (washing, melting, refining) for dry recyclables. Scaled per material.',
    min: 0.6,
    max: 0.98,
    step: 0.01,
    better: 'higher',
    improvementStep: 0.05,
  },
};

/* ────────────────────────────────────────────────────────────────────────── */
/* Helpers                                                                    */
/* ────────────────────────────────────────────────────────────────────────── */

const MAX_FEED_T = 10_000_000;

function clamp(value: number, lo: number, hi: number): number {
  if (!Number.isFinite(value)) return lo;
  return Math.min(hi, Math.max(lo, value));
}

function sum(values: number[]): number {
  let total = 0;
  for (const v of values) total += v;
  return total;
}

export function emptyFeed(): FeedMap {
  return {
    organics: 0,
    pet: 0,
    hdpe: 0,
    cardboard: 0,
    metals: 0,
    ewaste: 0,
    residual: 0,
  };
}

export function cloneScenario(s: Scenario): Scenario {
  return { ...s, feed: { ...s.feed } };
}

export function scenariosEqual(a: Scenario, b: Scenario): boolean {
  if (
    a.sourceSeparation !== b.sourceSeparation ||
    a.contamination !== b.contamination ||
    a.mrfEfficiency !== b.mrfEfficiency ||
    a.adShare !== b.adShare ||
    a.recyclingYield !== b.recyclingYield
  ) {
    return false;
  }
  return MATERIAL_IDS.every((id) => a.feed[id] === b.feed[id]);
}

/** Clamp every field to a valid range. Never throws; NaN/∞ become 0. */
export function sanitizeScenario(input: Omit<Partial<Scenario>, 'feed'> & { feed?: Partial<FeedMap> }): Scenario {
  const feed = emptyFeed();
  for (const id of MATERIAL_IDS) {
    feed[id] = clamp(input.feed?.[id] ?? 0, 0, MAX_FEED_T);
  }
  return {
    name: typeof input.name === 'string' ? input.name : 'Untitled scenario',
    description: typeof input.description === 'string' ? input.description : '',
    feed,
    sourceSeparation: clamp(input.sourceSeparation ?? 0, 0, 1),
    contamination: clamp(input.contamination ?? 0, 0, 1),
    mrfEfficiency: clamp(input.mrfEfficiency ?? 0, 0, 1),
    adShare: clamp(input.adShare ?? 0, 0, 1),
    recyclingYield: clamp(input.recyclingYield ?? 0, 0, 1),
  };
}

/** Revenue per accepted tonne at grade 1, split into energy (ungraded) and product (graded). */
function unitRevenue(profile: MaterialProfile, adShare: number, yieldEff: number) {
  if (profile.id === 'organics') {
    const energy = adShare * MODEL.ad.kwhPerTonne * MODEL.electricityUsdPerKwh;
    const product =
      adShare * MODEL.ad.digestateYield * MODEL.ad.digestatePriceUsd +
      (1 - adShare) * MODEL.compost.yield * MODEL.compost.priceUsd;
    return { energy, product };
  }
  return { energy: 0, product: yieldEff * profile.priceUsd };
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Core model                                                                 */
/* ────────────────────────────────────────────────────────────────────────── */

function computeMaterial(profile: MaterialProfile, feedT: number, sc: Scenario): MaterialResult {
  const isResidual = profile.id === 'residual';
  const isOrganics = profile.id === 'organics';

  // 1 ─ Collection routing
  const sourceSeparatedT = isResidual ? 0 : feedT * sc.sourceSeparation;
  const mixedT = feedT - sourceSeparatedT;

  // 2 ─ MRF sorting of the mixed stream
  const mrfCapturedT = mixedT * profile.mrfCapture * sc.mrfEfficiency;
  const mrfLeakageT = mixedT - mrfCapturedT;

  // 3 ─ Contamination gate (mixed capture is dirtier than clean source separation)
  const ssRate = Math.min(
    MODEL.maxRejectRate,
    sc.contamination * MODEL.sourceSepContaminationFactor * profile.contaminationSensitivity,
  );
  const mxRate = Math.min(
    MODEL.maxRejectRate,
    sc.contamination * MODEL.mixedContaminationFactor * profile.contaminationSensitivity,
  );
  const rejectedSourceSepT = sourceSeparatedT * ssRate;
  const rejectedMixedT = mrfCapturedT * mxRate;
  const rejectedT = rejectedSourceSepT + rejectedMixedT;
  const acceptedSS = sourceSeparatedT - rejectedSourceSepT;
  const acceptedMx = mrfCapturedT - rejectedMixedT;
  const acceptedT = acceptedSS + acceptedMx;
  const capturedT = sourceSeparatedT + mrfCapturedT;
  const rejectRatePct = capturedT > 0 ? (rejectedT / capturedT) * 100 : 0;

  // Contamination that slips through degrades the grade of what is accepted.
  const slippedContamination = acceptedT > 0 ? (acceptedSS * ssRate + acceptedMx * mxRate) / acceptedT : 0;
  const gradeFactor = clamp(1 - MODEL.gradePenalty * slippedContamination, MODEL.minGrade, 1);

  // 4 ─ Recovery: AD / composting for organics, reprocessing for dry recyclables
  let adT = 0;
  let compostT = 0;
  let productT = 0;
  let processLossT = 0;
  let processResidueT = 0;
  let recyclingYieldEff = 0;

  if (isOrganics) {
    adT = acceptedT * sc.adShare;
    compostT = acceptedT - adT;
    productT = adT * MODEL.ad.digestateYield + compostT * MODEL.compost.yield;
    processLossT = acceptedT - productT;
  } else if (!isResidual) {
    recyclingYieldEff = Math.min(MODEL.maxRecyclingYield, sc.recyclingYield * profile.yieldFactor);
    productT = acceptedT * recyclingYieldEff;
    processResidueT = acceptedT - productT;
  }

  const landfilledT = mrfLeakageT + rejectedT + processResidueT;
  const divertedT = productT + processLossT;
  const diversionPct = feedT > 0 ? (divertedT / feedT) * 100 : 0;

  // 5 ─ Carbon ledger (kg → t)
  const landfillAvoidedKg = divertedT * profile.landfillKg;
  let displacementKg = 0;
  let revenueUsd = 0;
  let gradeLossUsd = 0;

  if (isOrganics) {
    const energyKg = adT * MODEL.ad.kwhPerTonne * MODEL.gridKgPerKwh;
    const soilKg = adT * MODEL.ad.digestateCreditKg + compostT * MODEL.compost.creditKg;
    displacementKg = energyKg + soilKg * gradeFactor;
    const energyUsd = adT * MODEL.ad.kwhPerTonne * MODEL.electricityUsdPerKwh;
    const soilUsdFull =
      adT * MODEL.ad.digestateYield * MODEL.ad.digestatePriceUsd + compostT * MODEL.compost.yield * MODEL.compost.priceUsd;
    revenueUsd = energyUsd + soilUsdFull * gradeFactor;
    gradeLossUsd = soilUsdFull * (1 - gradeFactor);
  } else if (!isResidual) {
    displacementKg = productT * gradeFactor * profile.displacementKg;
    revenueUsd = productT * gradeFactor * profile.priceUsd;
    gradeLossUsd = productT * profile.priceUsd * (1 - gradeFactor);
  }

  const processKg =
    mixedT * MODEL.mrfKgPerTonne +
    sourceSeparatedT * MODEL.separateCollectionKgPerTonne +
    adT * MODEL.ad.processKg +
    compostT * MODEL.compost.processKg;

  const unit = unitRevenue(profile, sc.adShare, Math.min(MODEL.maxRecyclingYield, sc.recyclingYield * profile.yieldFactor));
  const contaminationLossUsd = rejectedT * (unit.energy + unit.product) + gradeLossUsd;

  const landfillAvoidedT = landfillAvoidedKg / 1000;
  const displacementT = displacementKg / 1000;
  const processT = processKg / 1000;

  return {
    id: profile.id,
    label: profile.label,
    feedT,
    sourceSeparatedT,
    mixedT,
    mrfCapturedT,
    mrfLeakageT,
    rejectedSourceSepT,
    rejectedMixedT,
    rejectedT,
    acceptedT,
    adT,
    compostT,
    productT,
    processLossT,
    processResidueT,
    landfilledT,
    divertedT,
    diversionPct,
    rejectRatePct,
    gradeFactor,
    recyclingYieldEff,
    co2e: {
      landfillAvoidedT,
      displacementT,
      processT,
      netAvoidedT: landfillAvoidedT + displacementT - processT,
    },
    economics: { revenueUsd, contaminationLossUsd },
  };
}

/** Run the full recovery model. Pure and deterministic: same scenario → identical result. */
export function computeRecovery(input: Scenario): RecoveryResult {
  const scenario = sanitizeScenario(input);
  const materials = {} as Record<MaterialId, MaterialResult>;
  for (const id of MATERIAL_IDS) {
    materials[id] = computeMaterial(MATERIALS[id], scenario.feed[id], scenario);
  }
  const list = MATERIAL_IDS.map((id) => materials[id]);
  const pick = (f: (m: MaterialResult) => number) => sum(list.map(f));

  const feedT = pick((m) => m.feedT);
  const divertedT = pick((m) => m.divertedT);
  const landfilledT = pick((m) => m.landfilledT);
  const productT = pick((m) => m.productT);
  const processLossT = pick((m) => m.processLossT);
  const rejectedT = pick((m) => m.rejectedT);
  const mrfCapturedT = pick((m) => m.mrfCapturedT);
  const sourceSeparatedT = pick((m) => m.sourceSeparatedT);
  const capturedT = sourceSeparatedT + mrfCapturedT;
  const adT = pick((m) => m.adT);

  const landfillAvoidedT = pick((m) => m.co2e.landfillAvoidedT);
  const displacementT = pick((m) => m.co2e.displacementT);
  const processT = pick((m) => m.co2e.processT);
  const netAvoidedT = landfillAvoidedT + displacementT - processT;
  const baselineT = sum(MATERIAL_IDS.map((id) => (scenario.feed[id] * MATERIALS[id].landfillKg) / 1000));
  const scenarioT = baselineT - netAvoidedT;

  const revenueUsd = pick((m) => m.economics.revenueUsd);
  const landfillFeesAvoidedUsd = divertedT * MODEL.landfillTipFeeUsdPerTonne;

  const totals: RecoveryTotals = {
    feedT,
    divertedT,
    landfilledT,
    divertedPct: feedT > 0 ? (divertedT / feedT) * 100 : 0,
    landfilledPct: feedT > 0 ? (landfilledT / feedT) * 100 : 0,
    sourceSeparatedT,
    mixedT: pick((m) => m.mixedT),
    mrfCapturedT,
    mrfLeakageT: pick((m) => m.mrfLeakageT),
    rejectedT,
    rejectRatePct: capturedT > 0 ? (rejectedT / capturedT) * 100 : 0,
    acceptedT: pick((m) => m.acceptedT),
    adT,
    compostT: pick((m) => m.compostT),
    productT,
    processLossT,
    processResidueT: pick((m) => m.processResidueT),
    biogasKwh: adT * MODEL.ad.kwhPerTonne,
    massBalanceErrorT: Math.abs(feedT - (productT + processLossT + landfilledT)),
    co2e: {
      baselineT,
      scenarioT,
      landfillAvoidedT,
      displacementT,
      processT,
      netAvoidedT,
      carsEquivalent: (netAvoidedT * 1000) / MODEL.carKgPerYear,
    },
    economics: {
      revenueUsd,
      landfillFeesAvoidedUsd,
      contaminationLossUsd: pick((m) => m.economics.contaminationLossUsd),
      netValueUsd: revenueUsd + landfillFeesAvoidedUsd,
    },
  };

  return { engineVersion: ENGINE_VERSION, scenario, materials, totals };
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Lever sensitivity                                                          */
/* ────────────────────────────────────────────────────────────────────────── */

export interface LeverImpact {
  lever: LeverId;
  label: string;
  /** Signed change applied to the lever (e.g. +0.10, or −0.05 for contamination). */
  change: number;
  from: number;
  to: number;
  deltaDiversionPts: number;
  deltaCo2eT: number;
  deltaValueUsd: number;
}

/** Move one lever one improvement step in its beneficial direction (clamped to its range). */
export function applyLever(scenario: Scenario, lever: LeverId): Scenario {
  const meta = LEVERS[lever];
  const current = scenario[lever];
  const next =
    meta.better === 'higher'
      ? Math.max(current, Math.min(meta.max, current + meta.improvementStep))
      : Math.min(current, Math.max(meta.min, current - meta.improvementStep));
  return { ...cloneScenario(scenario), [lever]: next };
}

/**
 * One-at-a-time sensitivity: how much do diversion, net CO2e and value improve if
 * each lever is nudged one improvement step? Sorted by CO2e gain (ties by lever id).
 */
export function leverSensitivity(scenario: Scenario): LeverImpact[] {
  const base = computeRecovery(scenario);
  const impacts = LEVER_IDS.map((lever): LeverImpact => {
    const next = computeRecovery(applyLever(base.scenario, lever));
    return {
      lever,
      label: LEVERS[lever].label,
      change: next.scenario[lever] - base.scenario[lever],
      from: base.scenario[lever],
      to: next.scenario[lever],
      deltaDiversionPts: next.totals.divertedPct - base.totals.divertedPct,
      deltaCo2eT: next.totals.co2e.netAvoidedT - base.totals.co2e.netAvoidedT,
      deltaValueUsd: next.totals.economics.netValueUsd - base.totals.economics.netValueUsd,
    };
  });
  return impacts.sort((a, b) => b.deltaCo2eT - a.deltaCo2eT || a.lever.localeCompare(b.lever));
}
