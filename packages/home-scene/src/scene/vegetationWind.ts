import { Mesh, MeshDepthMaterial, MeshDistanceMaterial, RGBADepthPacking, Vector2, type Material, type Object3D } from 'three';
import { PARCEL_GRADE_GLSL, parcelGrade } from './parcelGrade';
import { weatherMagnitude, windTravelDirection } from './weatherGeometry';

interface WindUniforms {
  [name: string]: { value: number | Vector2 };
  landscapeTime: { value: number };
  landscapeWind: { value: number };
  landscapeDirection: { value: Vector2 };
}

export interface VegetationWind {
  update: (delta: number, windSpeedKmh: number, windDirectionDeg: number, animate: boolean) => void;
  dispose: () => void;
}

const plantMaterialNames = new Set(['Site Leaf dark', 'Site Leaf light', 'Site Leaf middle', 'Site Trunk', 'Site Bark']);
// World-space crown centres from the six edited Blender trunk end rings.
// Shared phase and bend keep the fronds attached to their stem as gusts pass.
const palmCrowns = [
  [-3.181, 2.296, -20.309], [3.895, 2.510, -20.554], [18.954, -0.294, -20.686],
  [31.600, -1.321, -5.592], [23.451, -0.851, -1.716], [12.717, 1.194, 4.319],
] as const;
const crownLookup = palmCrowns.map(([x, y, z], index) => `
  float distance${index} = distance(point.xz, vec2(${x.toFixed(3)}, ${z.toFixed(3)}));
  if (distance${index} < nearest) {
    nearest = distance${index};
    crown = vec3(${x.toFixed(3)}, ${(y - parcelGrade(x)).toFixed(4)}, ${z.toFixed(3)});
  }
`).join('');

/** Select the motion profile per batch so border plants below a crown never bend like a palm. */
function windShader(palm: boolean): string {
  return `
  ${PARCEL_GRADE_GLSL}
  uniform float landscapeTime; uniform float landscapeWind; uniform vec2 landscapeDirection;
  vec3 landscapeBend(vec3 point) {
    float rootHeight = max(0., point.y - parcelGrade(point.x));
    ${palm ? `
    float nearest = 1000.; vec3 crown = vec3(0.);
    ${crownLookup}
    float phase = crown.x * .63 + crown.z * .41;
    float bend = pow(clamp(rootHeight/crown.y,0.,1.),2.) * .085;
    ` : `
    float phase = floor(point.x*1.8)*.57 + floor(point.z*1.8)*.43;
    float bend = pow(clamp((rootHeight-.057)/.65,0.,1.),2.) * .025;
    `}
    // Gusts relax around a downwind mean instead of bending equally into the incoming wind.
    float gust = .62 + sin(landscapeTime*.95 + phase)*.25 + sin(landscapeTime*.41 + phase*1.7)*.13;
    point.xz += landscapeDirection * landscapeWind * bend * gust;
    // Fronds flutter away from their supported crown; no movement is added at the trunk root.
    ${palm ? `float leafTip = smoothstep(.12,1.25,nearest) * smoothstep(.1,.6,rootHeight);
    point.y += sin(landscapeTime*2.2 + phase + nearest*3.4) * landscapeWind * leafTip * .027;` : ''}
    return point;
  }
`;
}

/** Add identical deformation to visible and shadow shaders without altering cached GLTF materials. */
function applyWindShader(material: Material, uniforms: WindUniforms, palm: boolean): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = windShader(palm) + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = landscapeBend(transformed);');
  };
  material.customProgramCacheKey = () => `vantahome-rooted-vegetation-wind-v3-${palm ? 'palm' : 'border'}`;
}

/** Animate only the named botanical batches; all foundations, pots and architecture remain untouched. */
export function prepareVegetationWind(root: Object3D): VegetationWind {
  const uniforms: WindUniforms = {
    landscapeTime: { value: 0 }, landscapeWind: { value: 0 }, landscapeDirection: { value: new Vector2(0, 1) },
  };
  const ownedMaterials: Material[] = [];
  const restoreMeshes: (() => void)[] = [];
  root.traverseVisible((node) => {
    if (!(node instanceof Mesh) || Array.isArray(node.material) || !plantMaterialNames.has(node.material.name)) return;
    const originalMaterial = node.material;
    const originalDepth = node.customDepthMaterial;
    const originalDistance = node.customDistanceMaterial;
    const originalCulling = node.frustumCulled;
    const material = originalMaterial.clone();
    const palm = node.name.startsWith('estate-palm-');
    applyWindShader(material, uniforms, palm);
    node.material = material;
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    const distance = new MeshDistanceMaterial();
    applyWindShader(depth, uniforms, palm);
    applyWindShader(distance, uniforms, palm);
    node.customDepthMaterial = depth;
    node.customDistanceMaterial = distance;
    ownedMaterials.push(material, depth, distance);
    // Deformation is under 15 cm; expand culling bounds without mutating shared cached geometry.
    node.frustumCulled = false;
    restoreMeshes.push(() => {
      if (node.material !== material) return;
      node.material = originalMaterial;
      node.customDepthMaterial = originalDepth;
      node.customDistanceMaterial = originalDistance;
      node.frustumCulled = originalCulling;
    });
  });
  return {
    /** Pause smoothly when hidden; reduced motion immediately restores the authored plant silhouette. */
    update(delta, windSpeedKmh, windDirectionDeg, animate) {
      uniforms.landscapeDirection.value.set(...windTravelDirection(windDirectionDeg));
      uniforms.landscapeWind.value = animate ? Math.min(1.2, weatherMagnitude(windSpeedKmh, 80) / 30) : 0;
      if (animate) uniforms.landscapeTime.value += Math.min(delta, 0.06);
    },
    /** Release only this scene's cloned materials, leaving the shared asset cache intact. */
    dispose() { restoreMeshes.forEach((restore) => restore()); ownedMaterials.forEach((material) => material.dispose()); },
  };
}
