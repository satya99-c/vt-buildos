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
    expect(withStilt.buildingHeightM).toBe(withoutStilt.buildingHeightM);
    expect(withStilt.footprintSqFt).toBe(withoutStilt.footprintSqFt);
    expect(withStilt.stiltParkingSqFt).toBe(withStilt.footprintSqFt);
    expect(withStilt.effectiveBoqAreaSqFt).toBe(
      Math.round(withStilt.netBuiltUpTotalSqFt + withStilt.stiltParkingSqFt * 0.55)
    );
    expect(withStilt.effectiveBoqAreaSqFt).toBeLessThan(withoutStilt.effectiveBoqAreaSqFt);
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

  it('includes stilt level in buildingHeightM and enforces 2.0m apartment side setback at 12m', () => {
    const res = calculateKakinadaNorms({
      plotWidthFt: 40,
      plotLengthFt: 60,
      floorsAboveGround: 3,
      roadWidthM: 12,
      buildingType: 'apartment',
      hasStilt: true,
    });
    expect(res.buildingHeightM).toBe(12);
    expect(res.sideSetbackM).toBeGreaterThanOrEqual(2.0);
  });

  it('preserves roadWidthM: 0 and emits a warning instead of defaulting to 9m', () => {
    const res = calculateKakinadaNorms({
      plotWidthFt: 40,
      plotLengthFt: 60,
      floorsAboveGround: 1,
      roadWidthM: 0,
      buildingType: 'individual',
      hasStilt: false,
    });
    expect(res.warnings.some((w) => w.includes('0m'))).toBe(true);
  });
});
