import type { InventoryItem } from '../types';

export function getWorkerInitials(name: string): string {
  const parts = name
    .replace(/\./g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'W';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function getMaterialStep(unit: string, category: string): number {
  const u = unit.trim().toLowerCase();
  const c = category.trim().toLowerCase();
  if (
    u.includes('mt') ||
    u.includes('ton') ||
    u.includes('load') ||
    u.includes('tipper') ||
    u.includes('brass')
  ) {
    return 1;
  }
  if (
    u.includes('nos') ||
    u.includes('pcs') ||
    u.includes('piece') ||
    u.includes('brick') ||
    u.includes('block') ||
    c === 'masonry'
  ) {
    return 50;
  }
  if (u.includes('cft') || u.includes('sq.ft') || u.includes('sqft')) {
    return 10;
  }
  return 5;
}

export interface CoreMaterialPreset {
  key: 'cement' | 'steel' | 'sand' | 'bricks';
  shortLabel: string;
  name: string;
  category: InventoryItem['category'];
  unit: string;
  openingStock: number;
  minSafetyLevel: number;
  unitRate: number;
}

export const CORE_MATERIAL_PRESETS: ReadonlyArray<CoreMaterialPreset> = [
  {
    key: 'cement',
    shortLabel: 'Cement',
    name: 'Cement (50kg Bags)',
    category: 'Cement',
    unit: 'Bags',
    openingStock: 50,
    minSafetyLevel: 25,
    unitRate: 385,
  },
  {
    key: 'steel',
    shortLabel: 'Steel',
    name: 'TMT Steel Bars',
    category: 'Steel',
    unit: 'MT',
    openingStock: 5,
    minSafetyLevel: 2,
    unitRate: 62000,
  },
  {
    key: 'sand',
    shortLabel: 'Sand',
    name: 'River Sand',
    category: 'Aggregates',
    unit: 'Loads',
    openingStock: 4,
    minSafetyLevel: 2,
    unitRate: 4500,
  },
  {
    key: 'bricks',
    shortLabel: 'Bricks',
    name: 'Red Clay Bricks',
    category: 'Masonry',
    unit: 'Nos',
    openingStock: 2000,
    minSafetyLevel: 500,
    unitRate: 9,
  },
];

export function getPlainProgressLabel(progress: number): string {
  const pct = Math.max(0, Math.min(100, Math.round(Number.isFinite(progress) ? progress : 0)));
  if (pct === 0) return 'Not Started';
  if (pct < 25) return 'Just Started';
  if (pct < 45) return 'In Progress';
  if (pct < 65) return 'Halfway Done';
  if (pct < 90) return 'Almost Ready';
  if (pct < 100) return 'Finishing Up';
  return 'Completed';
}
