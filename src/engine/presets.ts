import { MATERIAL_IDS, emptyFeed, type FeedMap, type Scenario } from './recovery';

export type PresetId = 'campus' | 'ewaste' | 'municipal';

export interface Preset {
  id: PresetId;
  name: string;
  tagline: string;
  scenario: Scenario;
  /** Upper bound for each feedstock slider. */
  feedMax: FeedMap;
}

/** Round up to a "nice" 1 / 2 / 5 × 10ⁿ number. */
export function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exp = Math.floor(Math.log10(value));
  const base = 10 ** exp;
  const frac = value / base;
  const nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10;
  return nice * base;
}

/** Slider step for a feed range — about 1/500 of the range as a 1/2/5 number, never below 1 t. */
export function feedStep(max: number): number {
  return Math.max(1, niceCeil(max / 500));
}

function feedMaxFor(feed: FeedMap, floor: number): FeedMap {
  const out = emptyFeed();
  for (const id of MATERIAL_IDS) out[id] = niceCeil(Math.max(feed[id] * 2, floor));
  return out;
}

const campusFeed: FeedMap = {
  organics: 1150,
  pet: 120,
  hdpe: 85,
  cardboard: 780,
  metals: 140,
  ewaste: 60,
  residual: 330,
};

const ewasteFeed: FeedMap = {
  organics: 20,
  pet: 40,
  hdpe: 180,
  cardboard: 120,
  metals: 260,
  ewaste: 1150,
  residual: 90,
};

const municipalFeed: FeedMap = {
  organics: 30000,
  pet: 2600,
  hdpe: 1700,
  cardboard: 11000,
  metals: 3000,
  ewaste: 900,
  residual: 24000,
};

export const PRESETS: Preset[] = [
  {
    id: 'campus',
    name: 'Campus Zero-Waste',
    tagline: 'A 30,000-student university: dining-hall organics, cardboard and clean source separation.',
    scenario: {
      name: 'Campus Zero-Waste',
      description:
        'A 30,000-student university with tri-stream bins, back-of-house food-scrap collection, an on-site anaerobic digester and an e-waste take-back cage.',
      feed: campusFeed,
      sourceSeparation: 0.86,
      contamination: 0.07,
      mrfEfficiency: 0.9,
      adShare: 0.7,
      recyclingYield: 0.92,
    },
    feedMax: feedMaxFor(campusFeed, 100),
  },
  {
    id: 'ewaste',
    name: 'E-Waste Precious Recovery',
    tagline: 'A regional take-back hub dismantling boards, devices and casings for copper, gold and palladium.',
    scenario: {
      name: 'E-Waste Precious Recovery',
      description:
        'A regional WEEE hub: manual dismantling lines, board-grade segregation and a downstream copper-smelter / precious-metal refinery contract.',
      feed: ewasteFeed,
      sourceSeparation: 0.92,
      contamination: 0.06,
      mrfEfficiency: 0.9,
      adShare: 0.3,
      recyclingYield: 0.93,
    },
    feedMax: feedMaxFor(ewasteFeed, 100),
  },
  {
    id: 'municipal',
    name: 'Municipal MRF Triage',
    tagline: 'A 250,000-resident city on single-stream collection with a dirty, mixed bin and an ageing MRF.',
    scenario: {
      name: 'Municipal MRF Triage',
      description:
        'A 250,000-resident city on single-stream collection: a contaminated mixed bin, an ageing MRF and a young curbside food-scrap pilot.',
      feed: municipalFeed,
      sourceSeparation: 0.42,
      contamination: 0.19,
      mrfEfficiency: 0.76,
      adShare: 0.35,
      recyclingYield: 0.85,
    },
    feedMax: feedMaxFor(municipalFeed, 100),
  },
];

export function getPreset(id: PresetId): Preset {
  const found = PRESETS.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown preset: ${id}`);
  return found;
}
