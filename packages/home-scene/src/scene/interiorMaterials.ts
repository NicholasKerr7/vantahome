import { DoubleSide, MeshStandardMaterial } from 'three';
import { surfaceFunctions } from './cinematicMaterials';
import type { Finish } from './interiorBuilder';

const finishSettings: Record<Finish, [roughness: number, metalness: number]> = {
  wood: [0.41, 0.02], stone: [0.34, 0.03], fabric: [0.89, 0], rug: [0.95, 0], floor: [0.53, 0.02],
  matte: [0.67, 0], metal: [0.31, 0.67], glass: [0.15, 0.62], leaf: [0.57, 0], lamp: [0.38, 0.1],
};

// Coordinates are metres. Filter out the fine weave, mineral veins and timber fibres before they shimmer.
const stone = `
  float cloud = cinematicNoise(uv * 2.6) + 0.38 * cinematicNoise(uv * 9.5);
  float strata = dot(uv, vec2(1.36, 2.48)) + cloud * 0.28 + grain * 0.023;
  float vein = abs(fract(strata * 0.47) - 0.5);
  float fine = 1.0 - smoothstep(0.001, 0.018 + fwidth(strata), vein);
  float veinWeight = fine * (1.0 - smoothstep(0.015, 0.09, fwidth(strata)));
  diffuseColor.rgb *= 1.0 + cloud * 0.081 - veinWeight * 0.075 - 0.042 * exp(-vein * 17.0) + grain * 0.062;
`;

const grainFor: Partial<Record<Finish, string>> = {
  stone,
  floor: stone + `
    vec2 slab = (uv + vec2(0.20, 0.11)) / 1.12;
    vec2 pixel = max(vec2(0.0001), fwidth(slab));
    vec2 joint = 0.5 - abs(fract(slab) - 0.5);
    vec2 grout = (1.0 - smoothstep(vec2(0.0), pixel + 0.0018, joint)) * min(vec2(1.0), 0.003 / pixel);
    diffuseColor.rgb *= 1.0 + 0.044 * cinematicHash(floor(slab)) - 0.46 * max(grout.x, grout.y);
  `,
  wood: `
    uv = uv.yx;
    float bow = cinematicNoise(uv * vec2(3.7, 1.8));
    float cut = uv.x * 54.0 + 0.47 * bow;
    float fibre = cinematicNoise(vec2(3.2 * cut, uv.y * 5.4));
    diffuseColor.rgb *= 1.0 + 0.185 * fibre + 0.084 * bow + 0.078 * sin(cut * 6.28) * cinematicDetailVisibility(uv * 126.0);
  `,
  fabric: `
    vec2 yarn = uv * 254.0;
    float weave = sin(yarn.x * 6.28) * sin(yarn.y * 6.28) * cinematicDetailVisibility(yarn);
    diffuseColor.rgb *= 1.0 + 0.134 * grain + 0.068 * weave + 0.045 * cinematicNoise(uv * 24.0);
  `,
  rug: `
    float tuft = cinematicNoise(uv * vec2(214.0, 135.0));
    diffuseColor.rgb *= 1.0 + 0.22 * tuft + 0.14 * grain + 0.068 * cinematicNoise(uv * 5.1);
  `,
};

/** Keep one shader per tactile finish, without texture downloads or a second lighting pass. */
export function interiorMaterial(finish: Finish) {
  const [roughness, metalness] = finishSettings[finish];
  const material = new MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: DoubleSide });
  material.name = 'Seaview ' + finish;
  const detail = grainFor[finish];
  if (!detail) return material;
  material.customProgramCacheKey = () => 'interior-grain-v1-' + finish;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 cinematicSurfacePosition;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      cinematicSurfacePosition = position;
    `);
    shader.fragmentShader = surfaceFunctions + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 uv = cinematicSurfacePoint(cinematicSurfacePosition);
      float grain = cinematicNoise(uv * 118.0);
      ${detail}
    `);
  };
  return material;
}
