import { AUTHORED_DEVICES, getDevice, type DeviceDefinition } from '../data';
import { isBedroomTreatment, isSmartCurtain } from '../bedroomTreatments';
import type { SuiteView } from './suiteViews';

/** Look back along the inward wall normal. Pull back on phones to keep the folds and sill in frame. */
export function bedroomWindowViews(room: string): SuiteView[] {
  const windows = AUTHORED_DEVICES.filter(d => d.roomId === room && d.kind === 'window' && isBedroomTreatment(d.id));
  return windows.map((pane, index) => {
    const [x, , z] = pane.position;
    const yaw = pane.rotation[1];
    const depth = Math.min(3.01, Math.max(2.18, (pane.dimensions[0] + 0.48) * 1.35));
    const aimY = room === 'bedroom-4' ? 1.51 : 1.36;
    return {
      room, id: index ? 'window-2' : 'window', windowId: pane.id,
      label: windows.length === 1 ? 'Window' : 'Window ' + (index + 1),
      eye: [x + Math.sin(yaw) * 2.08, 1.54, z + Math.cos(yaw) * 2.08],
      portraitEye: [x + Math.sin(yaw) * depth, 1.47, z + Math.cos(yaw) * depth],
      aim: [x, aimY, z],
    };
  });
}

/** On corner suites, the same motor serves both tracks. Place its marker on the visible track. */
export function suiteHotspot(device: DeviceDefinition, lens?: SuiteView): DeviceDefinition['hotspot'] {
  if (!lens?.windowId || !isSmartCurtain(device) || device.roomId !== lens.room) return device.hotspot;
  const pane = getDevice(lens.windowId);
  if (!pane) return device.hotspot;
  const [x, , z] = pane.position;
  const yaw = pane.rotation[1];
  const offset = pane.dimensions[0] * 0.31;
  return [x + Math.sin(yaw) * 0.29 + Math.cos(yaw) * offset, device.hotspot[1],
    z + Math.cos(yaw) * 0.29 - Math.sin(yaw) * offset];
}
