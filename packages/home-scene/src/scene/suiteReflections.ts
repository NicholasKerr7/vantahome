import { Mesh, MeshStandardMaterial, SRGBColorSpace, TextureLoader, Vector3, Vector4, type Group } from 'three';
import { getRoom } from '../data';
import { bathLayout } from './guestBath';
import { guestBaths, type GuestBathId } from './guestFinishes';
import guestReflections from './guest-reflections.webp?inline';
import { interiorBounds } from './interiorBounds';
import reflections from './suite-reflections.webp?inline';
import studioReflection from './studio-reflection.webp?inline';
import { UPPER_ELEVATION } from './types';

// Project a view ray onto the opposite wall. The 2x2 atlas contains neutral, unoccupied room
// renders from the console, twin basins, bath and valet, in that order. No extra scene pass.
const silvering = `
  vec3 eyeRay = suitePoint + vec3(0.0, ${UPPER_ELEVATION}, 0.0) - cameraPosition;
  bool sideWall = suitePoint.z < -13.0;
  bool bedroom = suitePoint.x > 8.0;
  bool bath = suitePoint.x < 5.0;
  vec2 slope = sideWall ? vec2(-eyeRay.z, eyeRay.y) / max(eyeRay.x, 0.01) : eyeRay.xy / max(eyeRay.z, 0.01);
  vec2 origin = sideWall ? vec2(-suitePoint.z, suitePoint.y) : suitePoint.xy;
  vec2 centre = sideWall ? (bath ? vec2(15.345, 1.39) : vec2(14.79, 1.48))
                         : (bedroom ? vec2(10.0, 1.36) : vec2(6.215, 1.33));
  float depth = sideWall ? (bath ? 1.8 : 2.07) : (bedroom ? 4.45 : 3.46);
  float height = sideWall ? (bath ? 2.52 : 2.43) : (bedroom ? 3.54 : 2.86);
  vec2 projected = (origin - centre + slope * depth) / vec2(height * 1.33333, height);
  vec2 tile = vec2(bedroom || bath ? 0.0 : 0.5, sideWall ? 0.0 : 0.5);
  vec3 image = texture2D(map, tile + 0.5 * clamp(projected + 0.5, 0.025, 0.975), 0.95).rgb;
  float coverage = 1.0 - smoothstep(0.35, 0.51, max(abs(projected.x), abs(projected.y)));
  vec3 haze = vec3(0.2, 0.245, 0.24) + 0.035 * sin(dot(origin, vec2(2.7, -4.8)));
  diffuseColor.rgb = mix(haze, vec3(0.052, 0.065, 0.063) + image * 0.74, coverage * 0.94);
`;

// The bath and studio captures look away from the mirror with a 68° vertical field of view.
// Project onto a wall plane and feather the edges so adjacent tiles never enter the mirror.
const projectedSilvering = `
  vec3 eyeRay = suitePoint + vec3(0.0, wall.w, 0.0) - cameraPosition;
  bool sideWall = tile.z > 0.5;
  vec2 slope = sideWall ? eyeRay.zy / max(-eyeRay.x, 0.01) : eyeRay.xy / max(eyeRay.z, 0.01);
  vec2 origin = vec2(sideWall ? suitePoint.z - wall.y : suitePoint.x - wall.x, suitePoint.y - atlasSize.z);
  vec2 projected = (origin / wall.z + slope) / vec2(1.799, 1.349);
  vec2 uv = (tile.xy + clamp(projected + 0.5, 0.03, 0.97)) / atlasSize.xy;
  vec3 image = texture2D(map, uv, 0.95).rgb;
  float coverage = 1.0 - smoothstep(0.36, 0.5, max(abs(projected.x), abs(projected.y)));
  diffuseColor.rgb = mix(vec3(0.19, 0.24, 0.25), vec3(0.041, 0.058, 0.063) + image * 0.68, coverage * 0.92);
`;

/** Match the neutral capture to the mirror's wall orientation and elevation. */
function mirrorPlane(id: GuestBathId | 'gym') {
  // The studio is a single capture, looking straight back along the length of the equipment mat.
  if (id === 'gym') return {
    wall: new Vector4(11.419, -2.405, 4.34, UPPER_ELEVATION),
    tile: new Vector3(0, 0, 0),
    atlasSize: new Vector3(1, 1, 1.486),
  };
  const { x, z, yaw } = bathLayout[id].vanity;
  const [left, right, back, front] = interiorBounds[id];
  const side = yaw === Math.PI / 2;
  const depth = (side ? right - left : front - back) - 0.149;
  const index = guestBaths.indexOf(id);
  return {
    atlasSize: new Vector3(3, 2, 1.57),
    wall: new Vector4(x, z, depth, getRoom(id).floor === 'upper' ? UPPER_ELEVATION : 0),
    tile: new Vector3(index % 3, 1 - Math.floor(index / 3), Number(side)),
  };
}

/** Load only the active suite's atlas. The plan and isolated rooms retain plain silver. */
export function finishSuiteMirrors(interior: Group) {
  if (typeof document === 'undefined') return;
  const bath = guestBaths.find((id) => interior.getObjectByName(id));
  const room = bath ?? (interior.getObjectByName('gym-mirror') ? 'gym' : undefined);
  if (!room && !interior.getObjectByName('master')) return;
  const projection = room && mirrorPlane(room);
  const asset = room === 'gym' ? studioReflection : bath ? guestReflections : reflections;
  const atlas = new TextureLoader().load(asset);
  atlas.colorSpace = SRGBColorSpace;
  interior.traverse((mesh) => {
    if (!(mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial) || !mesh.name.endsWith('-mirror')) return;
    const material = mesh.material;
    material.map = atlas;
    material.customProgramCacheKey = () => projection ? 'projected-reflection-v2' : 'suite-reflection-v1';
    material.onBeforeCompile = (shader) => {
      const varying = 'varying vec3 suitePoint;\n';
      if (projection) {
        shader.uniforms.wall = { value: projection.wall };
        shader.uniforms.tile = { value: projection.tile };
        shader.uniforms.atlasSize = { value: projection.atlasSize };
        shader.fragmentShader = 'uniform vec3 atlasSize;\nuniform vec4 wall;\nuniform vec3 tile;\n' + shader.fragmentShader;
      }
      shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsuitePoint = position;');
      shader.fragmentShader = varying + shader.fragmentShader.replace('#include <map_fragment>', '')
        .replace('#include <color_fragment>', projection ? projectedSilvering : silvering);
    };
  });
}
