import { Mesh, MeshStandardMaterial, SRGBColorSpace, TextureLoader, type Group } from 'three';
import reflections from './suite-reflections.webp?inline';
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

/** Share one small reflection atlas within this full-layout model. Isolated rooms retain plain silver. */
export function finishSuiteMirrors(interior: Group) {
  if (typeof document === 'undefined') return;
  const atlas = new TextureLoader().load(reflections);
  atlas.colorSpace = SRGBColorSpace;
  interior.traverse((mesh) => {
    if (!(mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial) || !mesh.name.endsWith('-mirror')) return;
    const material = mesh.material;
    material.map = atlas;
    material.customProgramCacheKey = () => 'suite-reflection-v1';
    material.onBeforeCompile = (shader) => {
      const varying = 'varying vec3 suitePoint;\n';
      shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsuitePoint = position;');
      shader.fragmentShader = varying + shader.fragmentShader.replace('#include <map_fragment>', '')
        .replace('#include <color_fragment>', silvering);
    };
  });
}
