import { describe, expect, it } from 'vitest';
import {
  CORE_MATERIAL_PRESETS,
  getMaterialStep,
  getPlainProgressLabel,
  getWorkerInitials,
} from '../visualUiHelpers';

describe('visualUiHelpers', () => {
  it('computes clean worker initials across name formats', () => {
    expect(getWorkerInitials('M. Rajesh')).toBe('MR');
    expect(getWorkerInitials('Raju Narayana')).toBe('RN');
    expect(getWorkerInitials('Lakshmi')).toBe('LA');
    expect(getWorkerInitials('  Suresh   Kumar  Rao ')).toBe('SK');
    expect(getWorkerInitials('   ')).toBe('W');
  });

  it('picks intuitive tap step increments by unit and category', () => {
    expect(getMaterialStep('Bags', 'Cement')).toBe(5);
    expect(getMaterialStep('Bags (50kg)', 'Cement')).toBe(5);
    expect(getMaterialStep('MT', 'Steel')).toBe(1);
    expect(getMaterialStep('Metric Ton (MT)', 'Steel')).toBe(1);
    expect(getMaterialStep('Loads', 'Aggregates')).toBe(1);
    expect(getMaterialStep('Tippers (20T)', 'Aggregates')).toBe(1);
    expect(getMaterialStep('Ton', 'Steel')).toBe(1);
    expect(getMaterialStep('Nos', 'Masonry')).toBe(50);
    expect(getMaterialStep('Pieces', 'Masonry')).toBe(50);
    expect(getMaterialStep('Pcs', 'Electrical')).toBe(50);
    expect(getMaterialStep('Cft', 'Aggregates')).toBe(10);
    expect(getMaterialStep('Sq.ft', 'Finishes')).toBe(10);
  });

  it('provides all 4 core material quick-add presets with positive values', () => {
    expect(CORE_MATERIAL_PRESETS.map((p) => p.shortLabel)).toEqual([
      'Cement',
      'Steel',
      'Sand',
      'Bricks',
    ]);
    for (const preset of CORE_MATERIAL_PRESETS) {
      expect(preset.openingStock).toBeGreaterThan(0);
      expect(preset.minSafetyLevel).toBeGreaterThan(0);
      expect(preset.unitRate).toBeGreaterThan(0);
      expect(preset.name.trim().length).toBeGreaterThan(0);
    }
  });

  it('maps site progress percentages to plain everyday labels', () => {
    expect(getPlainProgressLabel(0)).toBe('Not Started');
    expect(getPlainProgressLabel(-15)).toBe('Not Started');
    expect(getPlainProgressLabel(Number.NaN)).toBe('Not Started');
    expect(getPlainProgressLabel(10)).toBe('Just Started');
    expect(getPlainProgressLabel(35)).toBe('In Progress');
    expect(getPlainProgressLabel(50)).toBe('Halfway Done');
    expect(getPlainProgressLabel(78)).toBe('Almost Ready');
    expect(getPlainProgressLabel(95)).toBe('Finishing Up');
    expect(getPlainProgressLabel(100)).toBe('Completed');
    expect(getPlainProgressLabel(130)).toBe('Completed');
  });
});
