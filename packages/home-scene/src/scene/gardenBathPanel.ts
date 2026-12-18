import type { DeviceDefinition } from '../data';
import type { InteriorBuilder, Point } from './interiorBuilder';

/** Switch locations on the two end walls, expressed in floor-local metres. */
const panels = {
  'lower-ensuite': { x: 3.68, z: -0.124, face: -1 },
  'lower-bath': { x: 2.438, z: -16.066, face: 1 },
};

/** The arrival lens looks below the ceiling. Attach markers to the fixtures' wall switches instead. */
export function gardenSwitchAnchor(device: DeviceDefinition): Point | undefined {
  const room = device.roomId;
  if (room !== 'lower-ensuite' && room !== 'lower-bath') return;
  if (device.id !== room + '-light' && device.id !== room + '-fan') return;
  const panel = panels[room];
  return [panel.x, device.kind === 'light' ? 1.312 : 1.21, panel.z + panel.face * 0.037];
}

/** Mount a paired brass-edged touch plate using just the room's existing surface batches. */
export function addGardenBathPanel(b: InteriorBuilder, guest: boolean) {
  const { x, z, face } = panels[guest ? 'lower-bath' : 'lower-ensuite'];
  b.local(x, z, face === 1 ? 0 : Math.PI, () => {
    b.box('metal', '#c79c66', [0, 1.261, 0.012], [0.142, 0.237, 0.024], 0.01);
    b.box('matte', '#21232a', [0, 1.261, 0.024], [0.13, 0.225, 0.012], 0.006);
    for (const y of [1.312, 1.21]) {
      b.box('matte', '#32343a', [0, y, 0.032], [0.108, 0.094, 0.008], 0.004);
      b.box('metal', '#dac7af', [0, y - 0.027, 0.037], [0.033, 0.003, 0.002]);
    }
  });
}
