import type { FlowKind } from '../engine/flow';
import type { MaterialId } from '../engine/recovery';

export const MATERIAL_COLORS: Record<MaterialId, string> = {
  organics: '#8bd450',
  pet: '#38bdf8',
  hdpe: '#818cf8',
  cardboard: '#f0b35e',
  metals: '#a9b8cc',
  ewaste: '#c084fc',
  residual: '#6b7685',
};

export const KIND_COLORS: Record<Exclude<FlowKind, 'feed'>, string> = {
  route: '#7d8ba0',
  gate: '#e9c46a',
  processor: '#5eead4',
  product: '#34d399',
  loss: '#fbbf24',
  landfill: '#f87171',
};
