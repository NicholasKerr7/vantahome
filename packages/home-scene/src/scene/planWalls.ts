import { Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { AUTHORED_DEVICES, getRoom, type DeviceDefinition, type FloorId } from '../data';
import { curtainTracks } from './bedroomCurtains';
import { disposeHouseDetail } from './houseExterior';
import { InteriorBuilder } from './interiorBuilder';
import { addGroundPartitions, alignGroundWalls } from './groundPartitions';
import { planCorners } from './planCorners';
import { roomPerimeter } from './planPerimeter';
import { PLAN_BLIND_RAIL, PLAN_SASH_HEIGHT, PLAN_TRACK, PLAN_WALL_HEIGHT, sectionSill } from './planSection';

const joinery = 'floor-plan-joinery';
const plaster = new Color('#f6f1ea');
const shadow = new Color('#b3aaa0');
const bronze = new Color('#bd976b');
const cut = new Color('#41383a');

/** Use the export's bevel normals to separate warm plaster, the fine edge and the cut surface. */
function tintSection(wall: Mesh) {
  const positions = wall.geometry.getAttribute('position');
  const normals = wall.geometry.getAttribute('normal');
  const colors = new Float32BufferAttribute(new Float32Array(positions.count * 3), 3);
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const facing = normals.getY(i);
    let tone = y < 0.01 ? shadow : plaster;
    if (y > PLAN_WALL_HEIGHT - 0.01 && facing > 0.4) tone = facing > 0.93 ? cut : bronze;
    colors.setXYZ(i, tone.r, tone.g, tone.b);
  }
  wall.geometry.setAttribute('color', colors);
}

/** Support the moving panes on the actual wall line, including the kitchen's one-piece awning. */
function addReveal(builder: InteriorBuilder, pane: DeviceDefinition) {
  const [x, , z] = pane.position;
  const split = pane.id !== 'kitchen-window';
  const width = pane.dimensions[0] + (split ? 0 : 0.08);
  const frame = '#433c39';
  const sill = sectionSill(pane);
  const middle = sill + PLAN_SASH_HEIGHT / 2;
  builder.local(x, z, pane.rotation[1], () => {
    if (!split) {
      const rise = sill - 0.01 - PLAN_WALL_HEIGHT;
      builder.box('matte', '#ffffff', [0, PLAN_WALL_HEIGHT + rise / 2, 0], [width + 0.04, rise, 0.152]);
    }
    builder.box('metal', '#b09069', [0, sill - 0.005, 0], [width + 0.04, 0.01, 0.165]);
    for (const side of [-1, 1]) {
      builder.box('metal', frame, [side * (width / 2 - 0.017), middle, 0], [0.034, PLAN_SASH_HEIGHT, 0.087]);
    }
    if (split) builder.box('metal', frame, [0, middle, 0], [0.051, PLAN_SASH_HEIGHT, 0.078]);
    builder.box('metal', frame, [0, sill + PLAN_SASH_HEIGHT + 0.017, 0], [width, 0.034, 0.095]);
    if (pane.id === 'master-window') {
      builder.box('metal', '#a87b52', [0, PLAN_BLIND_RAIL, 0.151], [1.08, 0.025, 0.096]);
    }
  });
}

/** One static batch for corners and one for frames tie the shortened drapery and its brass tracks to the reveals. */
export function finishPlanWalls(model: Object3D, floor: FloorId, isolatedRoom: string, source: Object3D) {
  const wall = model.getObjectByName(floor + '--ivory');
  const builder = new InteriorBuilder(true);
  if (isolatedRoom) {
    // Room isolation discards shared triangles. Rebuild just this room's wall runs from the plan outline.
    if (wall) wall.visible = false;
    const room = getRoom(isolatedRoom);
    const original = source.getObjectByName(floor + '--ivory');
    if (room.id === isolatedRoom && room.floor === floor && original instanceof Mesh) {
      // Take only the permitted room's outline from the corrected wall ends.
      const adjusted = floor === 'ground' ? original.geometry.clone() : undefined;
      if (adjusted) {
        alignGroundWalls(adjusted);
        addGroundPartitions(builder, isolatedRoom);
      }
      for (const { x, z, width, depth } of roomPerimeter(adjusted ?? original.geometry, room)) {
        builder.box('matte', '#ffffff', [x, PLAN_WALL_HEIGHT / 2, z], [width, PLAN_WALL_HEIGHT, depth]);
      }
      adjusted?.dispose();
    }
  } else if (wall instanceof Mesh && wall.visible && wall.material instanceof MeshStandardMaterial) {
    wall.geometry = wall.geometry.clone();
    if (floor === 'ground') {
      alignGroundWalls(wall.geometry);
      addGroundPartitions(builder);
    }
    for (const { x, z, width, depth } of planCorners(wall.geometry)) {
      builder.box('matte', '#ffffff', [x, PLAN_WALL_HEIGHT / 2, z], [width, PLAN_WALL_HEIGHT, depth]);
    }
    tintSection(wall);
    wall.material = wall.material.clone();
    wall.material.vertexColors = true;
    wall.userData.planSection = true;
  }
  for (const pane of AUTHORED_DEVICES) {
    if (pane.kind !== 'window' || getRoom(pane.roomId).floor !== floor) continue;
    if (!isolatedRoom || pane.roomId === isolatedRoom) addReveal(builder, pane);
  }
  for (const [room, tracks] of Object.entries(curtainTracks)) {
    if (getRoom(room).floor !== floor || (isolatedRoom && room !== isolatedRoom)) continue;
    for (const [x, z, yaw, length] of tracks) {
      builder.local(x, z, yaw, () => {
        builder.box('metal', '#624937', [0, PLAN_TRACK + 0.019, 0.103], [length, 0.04, 0.216]);
        builder.box('metal', '#ca995f', [0, PLAN_TRACK + 0.006, 0.213], [length, 0.01, 0.008]);
        for (const sign of [-1, 1]) {
          // Short returns extend down to the plaster, clear of the glass and motor path.
          const rise = PLAN_TRACK - PLAN_WALL_HEIGHT;
          builder.box('metal', '#735745', [sign * (length / 2 - 0.02), PLAN_WALL_HEIGHT + rise / 2, 0],
            [0.04, rise, 0.075]);
        }
      });
    }
  }
  const trim = builder.build(joinery);
  const masonry = trim.getObjectByName(joinery + '-matte');
  if (masonry instanceof Mesh) tintSection(masonry);
  model.add(trim);
}

/** Leave private geometry to its own disposer and preserve all shared wall textures. */
export function disposePlanWalls(model: Object3D, floor: FloorId) {
  const wall = model.getObjectByName(floor + '--ivory');
  if (wall instanceof Mesh && wall.userData.planSection) {
    wall.geometry.dispose();
    wall.material.dispose();
  }
  disposeHouseDetail(model.getObjectByName(joinery));
}
