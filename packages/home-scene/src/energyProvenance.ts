import type { EnergyRuntime } from './energySimulation';

export type EnergyOrigin = 'solar' | 'grid' | 'generator' | 'unknown';
export type EnergyOriginAmounts = Record<EnergyOrigin, number>;
export interface EnergyProvenanceBaseline {
  elapsedSeconds: number;
  solarKwh: number;
  gridKwh: number;
  generatorKwh: number;
  loadKwh: number;
}
export interface EnergyProvenance {
  version: 1;
  /** Existing counters establish a prospective period, never invented historical attribution. */
  baseline: EnergyProvenanceBaseline;
  initialStoredKwh: number;
  storedKwh: EnergyOriginAmounts;
  directKwh: EnergyOriginAmounts;
  chargedKwh: EnergyOriginAmounts;
  dischargedKwh: EnergyOriginAmounts;
  curtailedKwh: number;
  unservedKwh: number;
}
export interface EnergyProvenanceRoutes {
  directKw: EnergyOriginAmounts;
  chargeKw: EnergyOriginAmounts;
  batteryToHomeKw: number;
  curtailedKw: number;
  unservedKw: number;
}
export interface EnergyProvenanceSummary {
  targetPercent: 99;
  solarPercent: number | null;
  hasTrackedEnergy: boolean;
  trackedSeconds: number;
  totalDeliveredKwh: number;
  batteryKwh: number;
  sourceRows: {
    id: EnergyOrigin;
    label: string;
    deliveredKwh: number;
    directKwh: number;
    batteryDeliveredKwh: number;
    storedKwh: number;
    chargedKwh: number;
  }[];
  gridImportKwh: number;
  generatorKwh: number;
  curtailedKwh: number;
  unservedKwh: number;
  lossesMode: 'not-modeled';
}

const ORIGINS: readonly EnergyOrigin[] = ['solar', 'grid', 'generator', 'unknown'];
const LABELS: Record<EnergyOrigin, string> = { solar: 'Solar', grid: 'JPS grid', generator: 'Generator', unknown: 'Unknown origin' };
const BASELINE_FIELDS = ['elapsedSeconds', 'solarKwh', 'gridKwh', 'generatorKwh', 'loadKwh'] as const;
const LEDGER_FIELDS = ['version', 'baseline', 'initialStoredKwh', 'storedKwh', 'directKwh', 'chargedKwh', 'dischargedKwh', 'curtailedKwh', 'unservedKwh'];
const MAX_COUNTER = 1_000_000_000;
const EPSILON = 1e-10;

/** Allocate independent buckets; callers never share a mutable empty accumulator. */
export function emptyEnergyOrigins(): EnergyOriginAmounts { return { solar: 0, grid: 0, generator: 0, unknown: 0 }; }

/** Sum every origin, including unknown energy, without treating storage as another source. */
function total(amounts: EnergyOriginAmounts): number { return ORIGINS.reduce((sum, origin) => sum + amounts[origin], 0); }

/** Read exactly the permitted numeric fields before using saved ledger data. */
function finiteRecord<K extends string>(input: unknown, fields: readonly K[], maximum: number): Record<K, number> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  if (Object.keys(value).length !== fields.length || fields.some((field) => !Object.hasOwn(value, field)
    || typeof value[field] !== 'number' || !Number.isFinite(value[field]) || value[field] < 0 || value[field] > maximum)) return null;
  return Object.fromEntries(fields.map((field) => [field, value[field]])) as Record<K, number>;
}

/** Permit floating integration noise while rejecting materially inconsistent saved balances. */
function sameEnergy(left: number, right: number): boolean {
  return Math.abs(left - right) <= 1e-7 + Math.max(Math.abs(left), Math.abs(right)) * 1e-10;
}

/** Strict validation ties the source ledger to the same battery and lifetime counters it explains. */
export function parseEnergyProvenance(input: unknown, runtime: Pick<EnergyRuntime, keyof EnergyProvenanceBaseline | 'batteryKwh'>, batteryCapacityKwh: number): EnergyProvenance | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  if (Object.keys(value).length !== LEDGER_FIELDS.length || LEDGER_FIELDS.some((field) => !Object.hasOwn(value, field)) || value.version !== 1) return null;
  const baseline = finiteRecord(value.baseline, BASELINE_FIELDS, MAX_COUNTER);
  const storedKwh = finiteRecord(value.storedKwh, ORIGINS, batteryCapacityKwh);
  const directKwh = finiteRecord(value.directKwh, ORIGINS, MAX_COUNTER);
  const chargedKwh = finiteRecord(value.chargedKwh, ORIGINS, MAX_COUNTER);
  const dischargedKwh = finiteRecord(value.dischargedKwh, ORIGINS, MAX_COUNTER);
  const counters = finiteRecord({ initialStoredKwh: value.initialStoredKwh, curtailedKwh: value.curtailedKwh, unservedKwh: value.unservedKwh },
    ['initialStoredKwh', 'curtailedKwh', 'unservedKwh'] as const, MAX_COUNTER);
  if (!baseline || !storedKwh || !directKwh || !chargedKwh || !dischargedKwh || !counters
    || counters.initialStoredKwh > batteryCapacityKwh || directKwh.unknown !== 0 || chargedKwh.unknown !== 0
    || BASELINE_FIELDS.some((field) => baseline[field] > runtime[field])
    || !sameEnergy(total(storedKwh), runtime.batteryKwh)) return null;
  for (const origin of ORIGINS) {
    const initial = origin === 'unknown' ? counters.initialStoredKwh : 0;
    if (!sameEnergy(storedKwh[origin] + dischargedKwh[origin], initial + chargedKwh[origin])) return null;
  }
  for (const origin of ['solar', 'grid', 'generator'] as const) {
    const field = `${origin}Kwh` as const;
    if (!sameEnergy(Math.min(MAX_COUNTER, baseline[field] + directKwh[origin] + chargedKwh[origin]), runtime[field])) return null;
  }
  if (!sameEnergy(Math.min(MAX_COUNTER, baseline.loadKwh + total(directKwh) + total(dischargedKwh)), runtime.loadKwh)) return null;
  return { version: 1, baseline, ...counters, storedKwh, directKwh, chargedKwh, dischargedKwh };
}

/** Existing charge has no recorded origin; begin a new prospective ledger without resetting energy. */
export function createEnergyProvenance(runtime: Pick<EnergyRuntime, keyof EnergyProvenanceBaseline | 'batteryKwh'>): EnergyProvenance {
  return {
    version: 1,
    baseline: Object.fromEntries(BASELINE_FIELDS.map((field) => [field, runtime[field]])) as unknown as EnergyProvenanceBaseline,
    initialStoredKwh: runtime.batteryKwh,
    storedKwh: { ...emptyEnergyOrigins(), unknown: runtime.batteryKwh },
    directKwh: emptyEnergyOrigins(), chargedKwh: emptyEnergyOrigins(), dischargedKwh: emptyEnergyOrigins(),
    curtailedKwh: 0, unservedKwh: 0,
  };
}

/** Integrate actual accepted routes; discharge takes each origin in proportion to its stored share. */
export function advanceEnergyProvenance(runtime: EnergyRuntime, routes: EnergyProvenanceRoutes, seconds: number): EnergyProvenance {
  const previous = runtime.provenance ?? createEnergyProvenance(runtime);
  const hours = seconds / 3600;
  const storedKwh = { ...previous.storedKwh };
  const directKwh = { ...previous.directKwh };
  const chargedKwh = { ...previous.chargedKwh };
  const dischargedKwh = { ...previous.dischargedKwh };
  const storedTotal = total(previous.storedKwh);
  const discharged = Math.min(storedTotal, Math.max(0, routes.batteryToHomeKw * hours));
  for (const origin of ORIGINS) {
    const dischargedOrigin = storedTotal > 0 ? discharged * previous.storedKwh[origin] / storedTotal : 0;
    const chargedOrigin = routes.chargeKw[origin] * hours;
    storedKwh[origin] = Math.max(0, previous.storedKwh[origin] - dischargedOrigin) + chargedOrigin;
    dischargedKwh[origin] += dischargedOrigin;
    chargedKwh[origin] += chargedOrigin;
    directKwh[origin] += routes.directKw[origin] * hours;
  }
  return { ...previous, storedKwh, directKwh, chargedKwh, dischargedKwh,
    curtailedKwh: previous.curtailedKwh + routes.curtailedKw * hours,
    unservedKwh: previous.unservedKwh + routes.unservedKw * hours };
}

/** Present known solar-origin consumption over this tracked simulation period, never an annual forecast. */
export function readEnergyProvenance(runtime: EnergyRuntime): EnergyProvenanceSummary {
  const ledger = runtime.provenance ?? createEnergyProvenance(runtime);
  const sourceRows = ORIGINS.map((id) => ({ id, label: LABELS[id], directKwh: ledger.directKwh[id],
    batteryDeliveredKwh: ledger.dischargedKwh[id], deliveredKwh: ledger.directKwh[id] + ledger.dischargedKwh[id],
    storedKwh: ledger.storedKwh[id], chargedKwh: ledger.chargedKwh[id] }));
  const totalDeliveredKwh = sourceRows.reduce((sum, source) => sum + source.deliveredKwh, 0);
  const hasTrackedEnergy = totalDeliveredKwh > EPSILON;
  return { targetPercent: 99, hasTrackedEnergy,
    solarPercent: hasTrackedEnergy ? Math.max(0, Math.min(100, sourceRows[0].deliveredKwh / totalDeliveredKwh * 100)) : null,
    trackedSeconds: Math.max(0, runtime.elapsedSeconds - ledger.baseline.elapsedSeconds),
    totalDeliveredKwh, batteryKwh: runtime.batteryKwh, sourceRows,
    gridImportKwh: ledger.directKwh.grid + ledger.chargedKwh.grid,
    generatorKwh: ledger.directKwh.generator + ledger.chargedKwh.generator,
    curtailedKwh: ledger.curtailedKwh, unservedKwh: ledger.unservedKwh, lossesMode: 'not-modeled' };
}
