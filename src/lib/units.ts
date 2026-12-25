import type { LoadType, Unit } from './types';

export const KG_PER_LB = 0.45359237;
/** Diferencias menores a esto (en kg) se consideran el mismo peso al comparar entre unidades. */
const EPS_KG = 0.01;

export interface Liftable {
  weight: number;
  unit: Unit;
  reps: number;
}

export function toKg(weight: number, unit: Unit): number {
  return unit === 'lb' ? weight * KG_PER_LB : weight;
}

export function convertWeight(weight: number, from: Unit, to: Unit): number {
  if (from === to) return weight;
  return from === 'lb' ? weight * KG_PER_LB : weight / KG_PER_LB;
}

/** Compara solo el peso. Devuelve 1 si a pesa más, -1 si menos, 0 si igual. */
export function compareWeight(a: Liftable, b: Liftable): number {
  if (a.unit === b.unit) {
    const d = a.weight - b.weight;
    return Math.abs(d) < 1e-9 ? 0 : Math.sign(d);
  }
  const d = toKg(a.weight, a.unit) - toKg(b.weight, b.unit);
  return Math.abs(d) < EPS_KG ? 0 : Math.sign(d);
}

/** Primero el peso; a igual peso, las repeticiones. */
export function compareSets(a: Liftable, b: Liftable): number {
  return compareWeight(a, b) || Math.sign(a.reps - b.reps);
}

/** 1RM estimado con la fórmula de Epley. Es una estimación, no una marca real. */
export function epley1RM(weight: number, reps: number): number {
  if (reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export function formatNumber(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

export function parseNumber(text: string): number | null {
  const n = Number(text.trim().replace(',', '.'));
  return text.trim() !== '' && Number.isFinite(n) ? n : null;
}

export function usesWeight(loadType: LoadType): boolean {
  return loadType !== 'bodyweight';
}

export function formatLoad(weight: number, unit: Unit, loadType: LoadType): string {
  switch (loadType) {
    case 'bodyweight':
      return '';
    case 'bodyweight_plus':
      return weight > 0 ? `+${formatNumber(weight)} ${unit}` : 'sin lastre';
    case 'per_side':
      return `${formatNumber(weight)} ${unit}/lado`;
    default:
      return `${formatNumber(weight)} ${unit}`;
  }
}

export function formatSet(set: Liftable, loadType: LoadType): string {
  const load = formatLoad(set.weight, set.unit, loadType);
  return load ? `${load} × ${set.reps}` : `${set.reps} rep`;
}

/** Cuánto mejoró una marca frente a otra: "+2 kg" si subió el peso, "+1 rep" si subieron las repeticiones. */
export function formatGain(current: Liftable, previous: Liftable): string {
  if (compareWeight(current, previous) > 0) {
    const diff = current.weight - convertWeight(previous.weight, previous.unit, current.unit);
    return `+${formatNumber(Math.round(diff * 10) / 10)} ${current.unit}`;
  }
  return `+${current.reps - previous.reps} rep`;
}

export const LOAD_TYPE_LABEL: Record<LoadType, string> = {
  total: 'Peso total',
  per_side: 'Peso por lado',
  bodyweight: 'Peso corporal',
  bodyweight_plus: 'Peso corporal con lastre',
};
