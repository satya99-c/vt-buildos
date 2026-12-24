import { describe, it, expect } from 'vitest';
import { calculateKakinadaNorms } from '../apBuildingNorms';

describe('calculateKakinadaNorms', () => {
  it('computes plot area, setbacks, and built-up total for a standard individual G+1 plot', () => {
    const res = calculateKakinadaNorms({
      plotWidthFt: 40,
      plotLengthFt: 60,
      floorsAboveGround: 1,
      roadWidthM: 9,
      buildingType: 'individual',
      hasStilt: false,
    });
    expect(res.plotAreaSqFt).toBe(2400);
    expect(res.effectiveBoqAreaSqFt).toBeGreaterThan(0);
    expect(res.frontSetbackFt).toBeGreaterThan(0);
    expect(res.rearSetbackFt).toBeGreaterThan(0);
    expect(res.coveragePct).toBeGreaterThan(0);
    expect(res.coveragePct).toBeLessThanOrEqual(100);
  });

  it('adds stilt allowance when hasStilt is true', () => {
    const withoutStilt = calculateKakinadaNorms({
      plotWidthFt: 40,
      plotLengthFt: 60,
      floorsAboveGround: 3,
      roadWidthM: 12,
      buildingType: 'apartment',
      hasStilt: false,
    });
    const withStilt = calculateKakinadaNorms({
      plotWidthFt: 40,
      plotLengthFt: 60,
      floorsAboveGround: 3,
      roadWidthM: 12,
      buildingType: 'apartment',
      hasStilt: true,
    });
    expect(withStilt.stiltParkingSqFt).toBeGreaterThan(0);
    expect(withStilt.effectiveBoqAreaSqFt).toBeGreaterThan(withoutStilt.effectiveBoqAreaSqFt);
  });

  it('respects custom setback overrides and per-floor area overrides', () => {
    const res = calculateKakinadaNorms({
      plotWidthFt: 30,
      plotLengthFt: 50,
      floorsAboveGround: 1,
      roadWidthM: 9,
      buildingType: 'individual',
      hasStilt: false,
      customSetbacksFt: { front: 10, rear: 5, left: 4, right: 6 },
      customFloorAreasSqFt: [900, 800],
    });
    expect(res.frontSetbackFt).toBe(10);
    expect(res.rearSetbackFt).toBe(5);
    expect(res.leftSetbackFt).toBe(4);
    expect(res.rightSetbackFt).toBe(6);
    expect(res.netBuiltUpTotalSqFt).toBe(1700);
  });
});
