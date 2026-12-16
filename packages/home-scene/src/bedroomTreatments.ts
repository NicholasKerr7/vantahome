import type { DeviceDefinition } from './data';

type Treatment = Pick<DeviceDefinition, 'kind'> & Partial<Pick<DeviceDefinition, 'model'>>;

/** Share the motor-position protocol with blinds while keeping drapery physically distinct. */
export function isSmartCurtain(device: Treatment): boolean {
  return device.kind === 'blinds' && device.model === 'curtains';
}

/** Only the measured, built-in releases may be backfilled in an older saved home. */
export const BEDROOM_TREATMENT_IDS = [
  'master-window', 'master-window-2', 'master-curtains',
  'bedroom-1-window', 'bedroom-1-window-2', 'bedroom-1-curtains',
  'bedroom-2-window', 'bedroom-2-curtains',
  'bedroom-3-window', 'bedroom-3-window-2', 'bedroom-3-curtains',
  'bedroom-4-window', 'bedroom-4-curtains',
  'bedroom-5-window', 'bedroom-5-window-2', 'bedroom-5-curtains',
] as const;

const treatmentIds = new Set<string>(BEDROOM_TREATMENT_IDS);

/** Exclude placed items and the original kitchen window and primary blinds. */
export function isBedroomTreatment(id: string): boolean {
  return treatmentIds.has(id);
}
