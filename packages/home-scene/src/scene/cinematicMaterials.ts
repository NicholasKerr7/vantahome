import { Mesh, MeshStandardMaterial, type Material, type Object3D } from 'three';
import { PARCEL_GRADE_GLSL } from './parcelGrade';

// Only the cut face below grass level receives a graphite plinth and a fine bronze reveal.
const parcelEdge = `
  vec3 face = abs(cross(dFdx(cinematicSurfacePosition), dFdy(cinematicSurfacePosition)));
  float depthBelowGrass = parcelGrade(cinematicSurfacePosition.x) - cinematicSurfacePosition.y;
  float antialias = max(fwidth(depthBelowGrass), 0.001);
  float reveal = 1.0 - smoothstep(0.006, 0.01 + antialias, abs(depthBelowGrass - 0.093));
  vec3 edgeColor = mix(vec3(0.028, 0.024, 0.033), vec3(0.29, 0.19, 0.104), reveal * min(1.0, 0.02 / antialias));
  float verticalEdge = step(face.y, max(face.x, face.z));
  diffuseColor.rgb = mix(diffuseColor.rgb, edgeColor, verticalEdge * smoothstep(0.001, 0.021, depthBelowGrass));
`;

interface SurfaceFinish {
  roughness: number;
  reflection: number;
  grain: number;
  profile: 'plaster' | 'stone' | 'wood' | 'metal' | 'ground' | 'fabric' | 'lawn';
}

const finishes: Readonly<Record<string, SurfaceFinish>> = {
  'House limestone': { roughness: 0.68, reflection: 0.72, grain: 0.09, profile: 'stone' },
  'House cedar': { roughness: 0.48, reflection: 0.8, grain: 0.19, profile: 'wood' },
  'House metal': { roughness: 0.34, reflection: 0.94, grain: 0.024, profile: 'metal' },
  'Pavilion metal': { roughness: 0.27, reflection: 1.0, grain: 0.01, profile: 'metal' },
  Furniture_linen: { roughness: 0.92, reflection: 0.4, grain: 0.04, profile: 'fabric' },
  'Luxury device linen': { roughness: 0.92, reflection: 0.4, grain: 0.04, profile: 'fabric' },
  'Pavilion wall': { roughness: 0.82, reflection: 0.65, grain: 0.04, profile: 'plaster' },
  'Pavilion stone': { roughness: 0.61, reflection: 0.8, grain: 0.065, profile: 'stone' },
  'Pavilion oak': { roughness: 0.43, reflection: 0.85, grain: 0.12, profile: 'wood' },
  Chalk: { roughness: 0.76, reflection: 0.62, grain: 0.035, profile: 'plaster' },
  Ivory: { roughness: 0.76, reflection: 0.62, grain: 0.035, profile: 'plaster' },
  'Site Wall': { roughness: 0.76, reflection: 0.62, grain: 0.04, profile: 'plaster' },
  Sand: { roughness: 0.58, reflection: 0.8, grain: 0.045, profile: 'stone' },
  Tile: { roughness: 0.48, reflection: 0.9, grain: 0.028, profile: 'stone' },
  Furniture_stone: { roughness: 0.42, reflection: 0.9, grain: 0.04, profile: 'stone' },
  'Site Paving': { roughness: 0.68, reflection: 0.72, grain: 0.055, profile: 'stone' },
  'Site Path': { roughness: 0.72, reflection: 0.7, grain: 0.045, profile: 'stone' },
  'Site Coping': { roughness: 0.57, reflection: 0.82, grain: 0.04, profile: 'stone' },
  'Site Curb': { roughness: 0.76, reflection: 0.64, grain: 0.045, profile: 'stone' },
  'Site Road': { roughness: 0.94, reflection: 0.42, grain: 0.065, profile: 'ground' },
  Teak: { roughness: 0.38, reflection: 0.85, grain: 0.11, profile: 'wood' },
  Furniture_teak: { roughness: 0.38, reflection: 0.85, grain: 0.11, profile: 'wood' },
  Furniture_oak: { roughness: 0.4, reflection: 0.85, grain: 0.1, profile: 'wood' },
  Clay: { roughness: 0.69, reflection: 0.58, grain: 0.045, profile: 'plaster' },
  ClayDark: { roughness: 0.69, reflection: 0.58, grain: 0.045, profile: 'plaster' },
  ClayLight: { roughness: 0.69, reflection: 0.58, grain: 0.045, profile: 'plaster' },
  Bronze: { roughness: 0.25, reflection: 1.05, grain: 0.012, profile: 'metal' },
  'Site Gate metal': { roughness: 0.27, reflection: 1.05, grain: 0.012, profile: 'metal' },
  'Site Lawn': { roughness: 0.94, reflection: 0.4, grain: 0.17, profile: 'lawn' },
  'Site Verge': { roughness: 1, reflection: 0.5, grain: 0.055, profile: 'ground' },
};

// Dominant-plane projection keeps grain readable on horizontal and upright faces
// without UV changes. Every frequency fades before it can shimmer at a distance.
export const surfaceFunctions = `
  varying vec3 cinematicSurfacePosition;
  vec2 cinematicSurfacePoint(vec3 position) {
    vec3 face = abs(cross(dFdx(position), dFdy(position)));
    if (face.y >= face.x && face.y >= face.z) return position.xz;
    return face.x >= face.z ? position.yz : position.yx;
  }
  float cinematicDetailVisibility(vec2 point) {
    float footprint = max(fwidth(point.x), fwidth(point.y));
    return 1.0 - smoothstep(0.25, 1.2, footprint);
  }
  float cinematicHash(vec2 cell) {
    vec3 p = fract(vec3(cell.xyx) * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float cinematicNoise(vec2 point) {
    vec2 cell = floor(point);
    vec2 blend = fract(point);
    blend = blend * blend * (3.0 - 2.0 * blend);
    float lower = mix(cinematicHash(cell), cinematicHash(cell + vec2(1.0, 0.0)), blend.x);
    float upper = mix(cinematicHash(cell + vec2(0.0, 1.0)), cinematicHash(cell + vec2(1.0, 1.0)), blend.x);
    return (mix(lower, upper, blend.y) * 2.0 - 1.0) * cinematicDetailVisibility(point);
  }
  // Surface-gradient bump mapping uses the already-filtered height, in metres.
  vec3 cinematicReliefNormal(vec3 surfaceNormal, vec3 position, float height) {
    vec3 tangentX = dFdx(position);
    vec3 tangentY = dFdy(position);
    vec3 acrossX = cross(tangentY, surfaceNormal);
    vec3 acrossY = cross(surfaceNormal, tangentX);
    float determinant = dot(tangentX, acrossX);
    vec3 gradient = sign(determinant) * (dFdx(height) * acrossX + dFdy(height) * acrossY);
    return normalize(max(abs(determinant), 0.00000001) * surfaceNormal - gradient);
  }
`;

/** Compile only the chosen finish pattern; the second channel supplies microrelief and roughness. */
const profileDetails: Record<SurfaceFinish['profile'], { shader: string; relief: number; roughness: number }> = {
  plaster: {
    shader: `
      float pores = cinematicNoise(point * 44.0);
      float cloud = cinematicNoise(point * 3.0);
      return vec2(cloud * 0.65 + pores * 0.35, pores);
    `,
    relief: 0.00045,
    roughness: 0.04,
  },
  stone: {
    shader: `
      float mineral = cinematicNoise(point * 7.0);
      float aggregate = cinematicNoise(point * 54.0);
      return vec2(mineral * 0.7 + aggregate * 0.3, aggregate * 0.7 + mineral * 0.3);
    `,
    relief: 0.00065,
    roughness: 0.055,
  },
  wood: {
    shader: `
      float drift = cinematicNoise(point * vec2(0.32, 2.4));
      vec2 fibers = vec2(point.x * 1.2, point.y * 68.0 + drift * 2.5);
      float fiber = cinematicNoise(fibers);
      float growth = point.y * 19.0 + drift * 1.5;
      float rings = sin(growth * 6.2831853) * cinematicDetailVisibility(vec2(growth));
      return vec2(rings * 0.45 + fiber * 0.35 + drift * 0.2, fiber * 0.65 + rings * 0.35);
    `,
    relief: 0.00035,
    roughness: 0.045,
  },
  metal: {
    shader: `
      float brushing = cinematicNoise(point * vec2(2.0, 95.0));
      return vec2(brushing * 0.35, brushing);
    `,
    relief: 0.000035,
    roughness: 0.035,
  },
  fabric: {
    shader: `
      vec2 weave = point * 135.0;
      float fibers = sin(weave.x * 6.2831853) * sin(weave.y * 6.2831853) * cinematicDetailVisibility(weave);
      return vec2(fibers, fibers);
    `,
    relief: 0.00018,
    roughness: 0.025,
  },
  lawn: {
    shader: `
      float pass = dot(point, vec2(0.385, 0.923));
      float mow = smoothstep(-0.42, 0.42, sin(pass * 1.78)) - 0.5;
      float blades = cinematicNoise(point * vec2(75.0, 39.0));
      float tufts = cinematicNoise(point * 9.3);
      return vec2(0.49 * mow + 0.55 * tufts + blades * 0.76, blades);
    `,
    relief: 0.0015,
    roughness: 0.036,
  },
  ground: {
    shader: `
      float ground = cinematicNoise(point * 2.5);
      float grit = cinematicNoise(point * 36.0);
      return vec2(ground * 0.45 + grit * 0.55, grit);
    `,
    relief: 0.0009,
    roughness: 0.04,
  },
};

/** Add metre-scaled color, roughness and shallow relief without assets or another render pass. */
function applySurfaceGrain(material: MeshStandardMaterial, source: MeshStandardMaterial, finish: SurfaceFinish): void {
  const previousCompile = source.onBeforeCompile;
  const previousKey = source.customProgramCacheKey();
  const detail = profileDetails[finish.profile];
  material.onBeforeCompile = (shader, renderer) => {
    previousCompile.call(material, shader, renderer);
    shader.vertexShader = `varying vec3 cinematicSurfacePosition;\n${shader.vertexShader}`;
    // Follow deformation and instance transforms so grouped source meshes retain their scale.
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec4 cinematicWorldPosition = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        cinematicWorldPosition = batchingMatrix * cinematicWorldPosition;
      #endif
      #ifdef USE_INSTANCING
        cinematicWorldPosition = instanceMatrix * cinematicWorldPosition;
      #endif
      cinematicSurfacePosition = (modelMatrix * cinematicWorldPosition).xyz;
    `);
    shader.fragmentShader = `${surfaceFunctions}
      ${finish.profile === 'lawn' ? PARCEL_GRADE_GLSL : ''}
      vec2 cinematicFinishDetail(vec2 point) { ${detail.shader} }
      ${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 surfaceDetail = cinematicFinishDetail(cinematicSurfacePoint(cinematicSurfacePosition));
      diffuseColor.rgb *= 1.0 + surfaceDetail.x * ${finish.grain.toFixed(4)};
      ${finish.profile === 'lawn' ? parcelEdge : ''}
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + surfaceDetail.y * ${detail.roughness.toFixed(4)}, 0.04, 1.0);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      #if !defined(USE_NORMALMAP_OBJECTSPACE) && !defined(USE_NORMALMAP_TANGENTSPACE) && !defined(USE_BUMPMAP)
        normal = cinematicReliefNormal(normal, -vViewPosition, surfaceDetail.y * ${detail.relief.toFixed(6)});
      #endif
    `);
  };
  // All generated shader constants participate; roughness/reflection remain normal uniforms.
  material.customProgramCacheKey = () => `${previousKey}:cinematic-surface-v4:${finish.profile}:${finish.grain}:${detail.roughness}:${detail.relief}`;
}

/** Enhance selected physical finishes on an already-cloned model without touching cached assets or device state. */
export function prepareCinematicMaterials(root: Object3D): { dispose: () => void } {
  const owned = new Map<Material, MeshStandardMaterial>();
  const restore: (() => void)[] = [];

  /** Reuse one owned clone per source material, keeping the authored mesh batching intact. */
  function prepare(source: Material): Material {
    const finish = finishes[source.name];
    if (!(source instanceof MeshStandardMaterial) || !finish || source.transparent || source.emissiveIntensity > 0 && source.emissive.getHex() !== 0) return source;
    const existing = owned.get(source);
    if (existing) return existing;
    const material = source.clone();
    // The baked grass map is very pale in midday light. Retain its mottling under a deeper tropical tint.
    if (finish.profile === 'lawn') material.color.set('#a5d2b1');
    material.roughness = finish.roughness;
    material.envMapIntensity = finish.reflection;
    applySurfaceGrain(material, source, finish);
    owned.set(source, material);
    return material;
  }

  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const original = node.material;
    const material = Array.isArray(original) ? original.map(prepare) : prepare(original);
    if (material === original || Array.isArray(original) && Array.isArray(material)
      && material.every((entry, index) => entry === original[index])) return;
    node.material = material;
    restore.push(() => { if (node.material === material) node.material = original; });
  });

  /** Restore only our assignments, then release only the materials allocated for this model. */
  function dispose(): void {
    restore.forEach((reset) => reset());
    owned.forEach((material) => material.dispose());
    restore.length = 0;
    owned.clear();
  }
  return { dispose };
}
