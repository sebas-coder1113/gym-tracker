import { describe, expect, it } from 'vitest';
import { compareSets, compareWeight, convertWeight, epley1RM, formatSet, parseNumber, toKg } from './units';

describe('comparación entre unidades', () => {
  it('convierte libras a kilos solo para comparar', () => {
    expect(toKg(100, 'lb')).toBeCloseTo(45.359, 3);
    expect(toKg(45, 'kg')).toBe(45);
    expect(convertWeight(50, 'kg', 'lb')).toBeCloseTo(110.231, 3);
    expect(convertWeight(110, 'lb', 'lb')).toBe(110);
  });

  it('120 lb pesa más que 54 kg y 110 lb menos que 50 kg', () => {
    expect(compareWeight({ weight: 120, unit: 'lb', reps: 1 }, { weight: 54, unit: 'kg', reps: 1 })).toBe(1);
    expect(compareWeight({ weight: 110, unit: 'lb', reps: 1 }, { weight: 50, unit: 'kg', reps: 1 })).toBe(-1);
  });

  it('trata como igual el mismo peso expresado en las dos unidades', () => {
    const kg = { weight: 45.36, unit: 'kg' as const, reps: 10 };
    const lb = { weight: 100, unit: 'lb' as const, reps: 10 };
    expect(compareWeight(kg, lb)).toBe(0);
    expect(compareSets(kg, { ...lb, reps: 12 })).toBe(-1);
  });

  it('en la misma unidad no hay errores de redondeo', () => {
    expect(compareWeight({ weight: 22.5, unit: 'kg', reps: 5 }, { weight: 22.5, unit: 'kg', reps: 8 })).toBe(0);
    expect(compareSets({ weight: 20, unit: 'kg', reps: 15 }, { weight: 22.5, unit: 'kg', reps: 5 })).toBe(-1);
  });
});

describe('1RM estimado (Epley)', () => {
  it('aplica peso × (1 + reps / 30)', () => {
    expect(epley1RM(100, 10)).toBeCloseTo(133.33, 2);
    expect(epley1RM(60, 30)).toBe(120);
  });
  it('con una repetición es el mismo peso', () => {
    expect(epley1RM(80, 1)).toBe(80);
    expect(epley1RM(80, 0)).toBe(0);
  });
});

describe('formato', () => {
  it('muestra cada tipo de carga como se anota', () => {
    expect(formatSet({ weight: 18, unit: 'kg', reps: 10 }, 'total')).toBe('18 kg × 10');
    expect(formatSet({ weight: 26, unit: 'kg', reps: 10 }, 'per_side')).toBe('26 kg/lado × 10');
    expect(formatSet({ weight: 0, unit: 'kg', reps: 14 }, 'bodyweight')).toBe('14 rep');
    expect(formatSet({ weight: 10, unit: 'kg', reps: 10 }, 'bodyweight_plus')).toBe('+10 kg × 10');
    expect(formatSet({ weight: 0, unit: 'kg', reps: 8 }, 'bodyweight_plus')).toBe('sin lastre × 8');
    expect(formatSet({ weight: 22.5, unit: 'lb', reps: 8 }, 'total')).toBe('22,5 lb × 8');
  });
  it('lee números con coma o punto', () => {
    expect(parseNumber('22,5')).toBe(22.5);
    expect(parseNumber('22.5')).toBe(22.5);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
  });
});
