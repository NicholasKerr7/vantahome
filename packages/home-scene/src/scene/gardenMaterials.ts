import { FrontSide, MeshStandardMaterial, Vector2, type Texture } from 'three';
import { surfaceFunctions } from './cinematicMaterials';
import { createGardenFilm, filmFragment, filmVertex } from './gardenPrivacy';
import { interiorMaterial } from './interiorMaterials';

// The glass is a closed solid. Only its nearest skin should tint the garden, even from outside.
const reflection = `
  vec3 eye = normalize(vViewPosition);
  vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
  float grazing = pow(1.0 - clamp(abs(dot(eye, normal)), 0.0, 1.0), 3.0);
  float sweep = dot(ray, vec3(0.16, 0.52, 0.82));
  float veil = 1.0 - smoothstep(0.0, 0.14, abs(sweep + 0.08));
  float silk = 1.0 - smoothstep(0.0, 0.016, abs(sweep + 0.24));
  float secondBay = 1.0 - smoothstep(0.0, 0.085, abs(sweep - 0.53));
  float highlight = 0.92 * veil + 0.55 * silk + 0.66 * secondBay;
  // Reflect the existing sky and fixtures. The shine fades along with the light in the room.
  vec3 sky = mix(vec3(0.30, 0.68, 0.72), vec3(0.79, 0.95, 1.0), smoothstep(-0.45, 0.6, ray.y));
  vec3 illumination = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse * 0.35;
  outgoingLight = mix(outgoingLight, sky * illumination * 1.8, 0.38)
    + illumination * (highlight + grazing) + reflectedLight.indirectSpecular;
  diffuseColor.a += 0.39 * grazing + 0.24 * highlight;
`;

// Make the narrow top facet legible at phone scale without a black transom over the opening.
const section = `
  vec3 face = inverseTransformDirection(normal, viewMatrix);
  float edge = smoothstep(0.70, 0.93, abs(face.y));
  outgoingLight = mix(outgoingLight * vec3(0.34, 0.98, 1.15),
    vec3(0.15, 0.78, 0.85) * (0.46 + outgoingLight), edge);
  diffuseColor.a = mix(0.67, 0.96, edge);
`;

/** Single-pass low-iron glazing for both the baked estate and the moving garden doors. */
export function gardenGlass(plan: boolean, frost = new Vector2(1, 1), estate = false) {
  const pane = new MeshStandardMaterial({
    color: plan ? '#77ced7' : '#c3f2ff', roughness: 0.14, metalness: 0.12,
    transparent: true, opacity: plan ? 0.67 : 0.13, depthWrite: false, side: FrontSide,
  });
  pane.name = 'Garden glazing';
  pane.customProgramCacheKey = () => estate ? 'garden-estate' : plan ? 'garden-section' : 'garden-sky';
  pane.onBeforeCompile = shader => {
    shader.uniforms.gardenFrost = { value: frost };
    const varying = 'varying vec3 gardenPane;\n';
    shader.vertexShader = varying + 'uniform vec2 gardenFrost;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n' + filmVertex(estate));
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>',
      (plan ? section : reflection) + filmFragment + '\n#include <opaque_fragment>');
  };
  return pane;
}

/** Fluted satin doors stay opaque. Sample local coordinates so the ribs travel with the slider. */
function satinPanel() {
  const panel = new MeshStandardMaterial({ vertexColors: true, metalness: 0.34, roughness: 0.27 });
  panel.name = 'Garden fluted privacy panel';
  panel.customProgramCacheKey = () => 'garden-satin';
  panel.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 cinematicSurfacePosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\ncinematicSurfacePosition = position;');
    shader.fragmentShader = surfaceFunctions + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec2 planar = cinematicSurfacePoint(cinematicSurfacePosition);
      float rib = planar.y * 33.0;
      float resolve = cinematicDetailVisibility(vec2(rib));
      // Bronze pulls share the door batch but retain their own smooth surface.
      float satin = step(vColor.r, vColor.g) * resolve;
      float flute = sin(rib * 6.2831853);
      vec3 across = cross(normal, viewMatrix[1].xyz);
      normal = normalize(normal + across * (0.32 * flute * satin));
      diffuseColor.rgb *= 1.0 + satin * (0.21 * flute + 0.08 * cos(rib * 12.56637));
    `);
  };
  return panel;
}

/** All opaque Blender batches use the same baked contact-shadow atlas. Borrow it from the loader. */
export function gardenSurfaces(plan: boolean) {
  const film = createGardenFilm();
  const materials = new Map<string, MeshStandardMaterial>();
  /** Reuse a single material per finish, including both sliding and fixed banks of glass. */
  function surface(role: string, map: Texture | null) {
    const finish = role.endsWith('glass') ? 'glass' : role === 'pocket' ? 'reeds' : role;
    const cached = materials.get(finish);
    if (cached) return cached;
    let material: MeshStandardMaterial;
    switch (finish) {
      case 'glass': material = gardenGlass(plan, film.frost); break;
      case 'reeds': material = satinPanel(); break;
      case 'metal': case 'mirror': case 'fabric': case 'wood': case 'stone':
        material = interiorMaterial(finish);
        material.side = FrontSide;
        break;
      default: return;
    }
    material.map = map;
    materials.set(finish, material);
    return material;
  }
  /** The shared texture and geometry outlive any one floor selection. */
  function dispose() {
    for (const material of materials.values()) material.dispose();
    materials.clear();
  }
  return { surface, updateFilm: film.update, dispose };
}
