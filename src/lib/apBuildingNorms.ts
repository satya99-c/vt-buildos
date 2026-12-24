/**
 * Reference Kakinada (KMC / KUDA) — Andhra Pradesh Building Rules 2017
 * (G.O.Ms.No. 119, MA&UD Dept., Table-17 Non-High-Rise progressive guidelines)
 *
 * NOTE: Reference estimate for preliminary BOQ planning only. Always confirm
 * final setbacks, road-widening lines, and fees with a licensed AP architect
 * against KMC / KUDA master plan records before filing DPMS permissions.
 */

export type NormBuildingType = 'individual' | 'group' | 'apartment';

export interface CustomSetbacksFt {
  front?: number | null;
  rear?: number | null;
  left?: number | null;
  right?: number | null;
}

export interface NormInputs {
  plotWidthFt: number;
  plotLengthFt: number;
  /** Number of upper floors above Ground (0 = G only, 3 = G+3, or custom) */
  floorsAboveGround: number;
  roadWidthM: number;
  buildingType: NormBuildingType;
  hasStilt: boolean;
  customSetbacksFt?: CustomSetbacksFt;
  /** Optional per-floor custom built-up areas (sq.ft), index 0 = first habitable floor */
  customFloorAreasSqFt?: Array<number | null | undefined>;
}

export interface NormResult {
  plotAreaSqFt: number;
  plotAreaSqYds: number;
  plotAreaSqM: number;
  frontSetbackM: number;
  rearSetbackM: number;
  sideSetbackM: number;
  leftSetbackM: number;
  rightSetbackM: number;
  frontSetbackFt: number;
  rearSetbackFt: number;
  sideSetbackFt: number;
  leftSetbackFt: number;
  rightSetbackFt: number;
  isCustomSetback: boolean;
  buildableWidthFt: number;
  buildableLengthFt: number;
  footprintSqFt: number;
  coveragePct: number;
  habitableFloors: number;
  buildingHeightM: number;
  commonAreaPct: number;
  stiltParkingSqFt: number;
  netBuiltUpTotalSqFt: number;
  effectiveBoqAreaSqFt: number;
  warnings: string[];
  applicableRule: string;
}

const M_TO_FT = 3.28084;
const SQFT_TO_SQM = 10.7639;
const FLOOR_HEIGHT_M = 3.0;

export const BUILDING_TYPE_META: Record<
  NormBuildingType,
  { label: string; desc: string; commonAreaPct: number }
> = {
  individual: {
    label: 'Individual House',
    desc: 'Single-family home (no shared corridor loading)',
    commonAreaPct: 0,
  },
  group: {
    label: 'Group House',
    desc: 'Row / clustered villas (~10% shared circulation allowance)',
    commonAreaPct: 10,
  },
  apartment: {
    label: 'Apartment',
    desc: 'Multi-unit block (~15% lift, stair & lobby loading)',
    commonAreaPct: 15,
  },
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculateKakinadaNorms(input: NormInputs): NormResult {
  const w = Math.max(0, Number(input.plotWidthFt) || 0);
  const l = Math.max(0, Number(input.plotLengthFt) || 0);
  const aboveG = Math.min(20, Math.max(0, Math.floor(Number(input.floorsAboveGround) || 0)));
  const roadM = Number.isFinite(Number(input.roadWidthM)) ? Math.max(0, Number(input.roadWidthM)) : 9;
  const type = input.buildingType;
  const hasStilt = Boolean(input.hasStilt);

  const plotAreaSqFt = w * l;
  const plotAreaSqYds = plotAreaSqFt > 0 ? plotAreaSqFt / 9 : 0;
  const plotAreaSqM = plotAreaSqFt > 0 ? plotAreaSqFt / SQFT_TO_SQM : 0;

  // Habitable floors: G+N = N+1 floors when no stilt; with stilt, parking is on ground + N+1 residential floors capped at G+3 structure profile
  const habitableFloors = hasStilt ? Math.max(1, aboveG) : aboveG + 1;
  const buildingHeightM = round2((habitableFloors + (hasStilt ? 1 : 0)) * FLOOR_HEIGHT_M);
  const commonAreaPct = BUILDING_TYPE_META[type].commonAreaPct;

  // Front setback (Building Line) driven by abutting road width + building class
  let frontSetbackM = 3.0;
  if (roadM <= 9) {
    if (plotAreaSqM <= 100 && type === 'individual') frontSetbackM = 1.5;
    else if (plotAreaSqM <= 300 && type !== 'apartment') frontSetbackM = 2.0;
    else frontSetbackM = 3.0;
  } else if (roadM <= 12) {
    frontSetbackM = 3.0;
  } else if (roadM <= 18) {
    frontSetbackM = plotAreaSqM <= 300 && type === 'individual' ? 3.0 : 4.0;
  } else {
    frontSetbackM = type === 'apartment' && plotAreaSqM > 500 ? 6.0 : 5.0;
  }

  // Side & rear setbacks (Table-17 progressive structure by plot area in sq.m & height)
  let sideSetbackM = 1.5;
  if (plotAreaSqM <= 50) {
    sideSetbackM = buildingHeightM <= 7 ? 0.75 : 1.0;
  } else if (plotAreaSqM <= 100) {
    sideSetbackM = buildingHeightM <= 10 ? 0.75 : 1.0;
  } else if (plotAreaSqM <= 200) {
    sideSetbackM = buildingHeightM <= 10 ? 1.0 : 1.5;
  } else if (plotAreaSqM <= 300) {
    sideSetbackM = buildingHeightM <= 12 ? 1.5 : 2.0;
  } else if (plotAreaSqM <= 500) {
    sideSetbackM = buildingHeightM <= 12 ? 2.0 : 2.5;
  } else if (plotAreaSqM <= 750) {
    sideSetbackM = buildingHeightM <= 12 ? 2.5 : 3.0;
  } else {
    sideSetbackM = buildingHeightM <= 12 ? 3.0 : 3.5;
  }

  // Enforce practical minimum open spaces for G+3 / Apartment blocks
  if (type === 'apartment') {
    sideSetbackM = Math.max(sideSetbackM, buildingHeightM >= 12 ? 2.0 : 1.5);
  } else if (type === 'group') {
    sideSetbackM = Math.max(sideSetbackM, 1.5);
  }

  const rearSetbackM = sideSetbackM;

  const autoFrontFt = round2(frontSetbackM * M_TO_FT);
  const autoRearFt = round2(rearSetbackM * M_TO_FT);
  const autoSideFt = round2(sideSetbackM * M_TO_FT);

  const custom = input.customSetbacksFt;
  const hasCustomFront = typeof custom?.front === 'number' && Number.isFinite(custom.front) && custom.front >= 0;
  const hasCustomRear = typeof custom?.rear === 'number' && Number.isFinite(custom.rear) && custom.rear >= 0;
  const hasCustomLeft = typeof custom?.left === 'number' && Number.isFinite(custom.left) && custom.left >= 0;
  const hasCustomRight = typeof custom?.right === 'number' && Number.isFinite(custom.right) && custom.right >= 0;
  const isCustomSetback = hasCustomFront || hasCustomRear || hasCustomLeft || hasCustomRight;

  const frontSetbackFt = hasCustomFront ? round2(custom!.front!) : autoFrontFt;
  const rearSetbackFt = hasCustomRear ? round2(custom!.rear!) : autoRearFt;
  const leftSetbackFt = hasCustomLeft ? round2(custom!.left!) : autoSideFt;
  const rightSetbackFt = hasCustomRight ? round2(custom!.right!) : autoSideFt;
  const sideSetbackFt = round2((leftSetbackFt + rightSetbackFt) / 2);

  const effFrontM = round2(frontSetbackFt / M_TO_FT);
  const effRearM = round2(rearSetbackFt / M_TO_FT);
  const effLeftM = round2(leftSetbackFt / M_TO_FT);
  const effRightM = round2(rightSetbackFt / M_TO_FT);

  const buildableWidthFt = Math.max(0, round2(w - leftSetbackFt - rightSetbackFt));
  const buildableLengthFt = Math.max(0, round2(l - frontSetbackFt - rearSetbackFt));

  const footprintSqFt = Math.round(buildableWidthFt * buildableLengthFt);
  const coveragePct = plotAreaSqFt > 0 ? Math.round((footprintSqFt / plotAreaSqFt) * 100) : 0;

  const stiltParkingSqFt = hasStilt ? footprintSqFt : 0;
  let rawHabitableSqFt = footprintSqFt * habitableFloors;
  const customAreas = input.customFloorAreasSqFt;
  const hasAnyCustomFloorArea =
    Array.isArray(customAreas) &&
    customAreas.slice(0, habitableFloors).some((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0);
  if (hasAnyCustomFloorArea) {
    let sum = 0;
    for (let i = 0; i < habitableFloors; i += 1) {
      const override = customAreas![i];
      sum +=
        typeof override === 'number' && Number.isFinite(override) && override >= 0
          ? override
          : footprintSqFt;
    }
    rawHabitableSqFt = Math.round(sum);
  }
  const netBuiltUpTotalSqFt = rawHabitableSqFt;
  // For BOQ costing, include stilt slab at ~55% equivalent civil cost rate
  const effectiveBoqAreaSqFt = Math.round(rawHabitableSqFt + stiltParkingSqFt * 0.55);

  const warnings: string[] = [];
  if (plotAreaSqFt > 0 && (buildableWidthFt <= 0 || buildableLengthFt <= 0)) {
    warnings.push('Plot dimensions are too small for the required front, rear, and side setbacks.');
  }
  if (type === 'apartment' && plotAreaSqM > 0 && plotAreaSqM < 150) {
    warnings.push('Apartment blocks normally need a larger plot (>150 sq.m) and stilt parking in KMC / KUDA.');
  }
  if (roadM === 0) {
    warnings.push('Abutting road width is 0m; enter the actual road width to verify building-line setbacks.');
  } else if (type === 'apartment' && roadM < 9) {
    warnings.push('Abutting road below 9m may require road-widening dedication before setbacks.');
  }
  if (aboveG >= 3 && plotAreaSqM > 0 && plotAreaSqM < 100) {
    warnings.push('G+3 on plots under 100 sq.m may be height-restricted under Table-17.');
  }
  if (type === 'apartment' && !hasStilt && plotAreaSqM >= 150) {
    warnings.push('Stilt parking is typically required for G+2 / G+3 apartment permissions.');
  }

  return {
    plotAreaSqFt: Math.round(plotAreaSqFt),
    plotAreaSqYds: Number(plotAreaSqYds.toFixed(1)),
    plotAreaSqM: Number(plotAreaSqM.toFixed(1)),
    frontSetbackM: effFrontM,
    rearSetbackM: effRearM,
    sideSetbackM: round2((effLeftM + effRightM) / 2),
    leftSetbackM: effLeftM,
    rightSetbackM: effRightM,
    frontSetbackFt,
    rearSetbackFt,
    sideSetbackFt,
    leftSetbackFt,
    rightSetbackFt,
    isCustomSetback,
    buildableWidthFt,
    buildableLengthFt,
    footprintSqFt,
    coveragePct,
    habitableFloors,
    buildingHeightM,
    commonAreaPct,
    stiltParkingSqFt,
    netBuiltUpTotalSqFt,
    effectiveBoqAreaSqFt,
    warnings,
    applicableRule: isCustomSetback
      ? 'Custom Setbacks Override (base: AP G.O.Ms.No.119 · Table-17)'
      : 'AP Building Rules 2017 · G.O.Ms.No.119 · Table-17 (Non-High-Rise, up to G+3)',
  };
}
