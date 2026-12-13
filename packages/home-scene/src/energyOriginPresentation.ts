import { readEnergyProvenance } from './energyProvenance';

export type EnergyOriginSummary = ReturnType<typeof readEnergyProvenance>;
export type EnergyOriginView = 'home' | 'battery' | 'accounting';
export type EnergyOriginId = EnergyOriginSummary['sourceRows'][number]['id'];
export const ENERGY_ORIGIN_COLORS: Record<EnergyOriginId, string> = {
  solar: '#D5B2FF', grid: '#7EC5DD', generator: '#EDBF85', unknown: '#968AAB',
};
export const ENERGY_ORIGIN_VIEWS: readonly { id: EnergyOriginView; label: string }[] = [
  { id: 'home', label: 'Home supply' }, { id: 'battery', label: 'Stored energy' }, { id: 'accounting', label: 'Accounting' },
];

/** Preserve meaningful small values without presenting demo readings as meter precision. */
export function formatOriginEnergy(value: number): string {
  if (value > 0 && value < 0.0001) return '<0.1 Wh';
  if (value < 1) return `${(value * 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })} Wh`;
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} kWh`;
}

/** Floor the headline so 98.96 percent never appears to have reached the 99 percent goal. */
export function formatSolarShare(value: number | null): string {
  return value === null ? '—' : `${Math.floor(Math.max(0, Math.min(100, value)) * 10) / 10}%`;
}

/** Label actual foreground simulation coverage, never a calendar-year or live-meter claim. */
export function formatOriginDuration(seconds: number): string {
  if (seconds < 60) return `${Math.floor(seconds)}s tracked`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m tracked`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m tracked`;
}

/** Draw a bounded source mix; an empty ledger remains an unfilled orbit. */
export function originRingSegments(summary: EnergyOriginSummary, battery: boolean) {
  const total = battery ? summary.batteryKwh : summary.totalDeliveredKwh;
  let offset = 0;
  return summary.sourceRows.flatMap((row) => {
    const value = battery ? row.storedKwh : row.deliveredKwh;
    if (total <= 0 || value <= 0) return [];
    const length = Math.min(100 - offset, value / total * 100);
    const segment = { id: row.id, color: ENERGY_ORIGIN_COLORS[row.id], length, offset };
    offset += length;
    return [segment];
  });
}

/** Keep imported energy separate from source-origin energy actually delivered to the home. */
export function originAccountingRows(summary: EnergyOriginSummary) {
  return [
    { label: 'Delivered to home', value: formatOriginEnergy(summary.totalDeliveredKwh) },
    { label: 'JPS imported', value: formatOriginEnergy(summary.gridImportKwh) },
    { label: 'Generator output', value: formatOriginEnergy(summary.generatorKwh) },
    { label: 'Solar curtailed', value: formatOriginEnergy(summary.curtailedKwh) },
    { label: 'Demand unserved', value: formatOriginEnergy(summary.unservedKwh) },
  ];
}
