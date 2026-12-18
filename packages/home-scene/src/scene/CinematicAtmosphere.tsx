import { terraceSky } from './terraceSky';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BackSide, BufferGeometry, Float32BufferAttribute, FogExp2, MathUtils, Mesh, MeshStandardMaterial, ShaderMaterial, Vector3 } from 'three';
import site from '../site-layout.json';
import { parcelGrade } from './parcelGrade';
import { parcelSections } from './siteGeometry';
import {
  createCinematicAtmosphereState, updateCinematicAtmosphereState, type CinematicWeather,
} from './cinematicAtmospherePalette';

const skyVertex = `
  varying vec3 skyDirection;
  void main() {
    skyDirection = position;
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = clip.xyww;
  }
`;
const skyFragment = `
  uniform vec3 zenith; uniform vec3 horizon; uniform vec3 sunColor;
  uniform vec3 celestialDirection; uniform float sunVisibility; uniform float moonVisibility;
  varying vec3 skyDirection;
  #ifdef TERRACE_SKY
    ${terraceSky}
  #endif
  void main() {
    vec3 direction = normalize(skyDirection);
    float elevation = max(direction.y, 0.0);
    vec3 sky = mix(horizon, zenith, pow(smoothstep(0.0, 0.82, elevation), 0.48));
    float alignment = max(dot(direction, celestialDirection), 0.0);
    float aureole = pow(alignment, 22.0) * 0.13 + pow(alignment, 180.0) * 0.19;
    float disc = smoothstep(0.99991, 0.99997, alignment);
    sky += sunColor * (aureole + disc * 1.6) * sunVisibility;
    sky += vec3(0.49, 0.66, 0.89) * (pow(alignment, 120.0) * 0.026 + disc * 0.72) * moonVisibility;
    #ifdef TERRACE_SKY
      sky = terraceHorizon(sky, direction);
    #endif
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Follow the road grade to its edge, leaving the entire parcel open for the lower-level rooms. */
function createSurroundingTerrain() {
  const end = site.road.bounds[1];
  const sections = [
    { x: -600, front: 0, back: 0 }, ...parcelSections(),
    { x: end, front: 0, back: 0 }, { x: 600, front: 0, back: 0 },
  ];
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const [i, { x, front, back }] of sections.entries()) {
    const y = parcelGrade(Math.min(x, end)) - 0.145;
    for (const z of [-600, front, back, 600]) vertices.push(x, y, z);
    if (i === 0) continue;
    // Join only the two outside strips. Bridging front to back would slice through the hillside.
    for (const left of [4 * i - 4, 4 * i - 2]) {
      const right = left + 4;
      indices.push(left, left + 1, right, left + 1, right + 1, right);
    }
  }
  const terrain = new BufferGeometry();
  terrain.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  terrain.setIndex(indices);
  terrain.computeVertexNormals();
  return terrain;
}

/** Use the weather-aware tour sky for open balconies and terraces as well. */
export function CinematicAtmosphere({ daylight, weather, reducedMotion, terrace = false }: {
  daylight: number;
  weather: CinematicWeather;
  reducedMotion: boolean;
  terrace?: boolean;
}) {
  const scene = useThree((state) => state.scene);
  const sky = useRef<Mesh>(null);
  const terrain = useRef<MeshStandardMaterial>(null);
  const surround = useMemo(() => terrace ? null : createSurroundingTerrain(), [terrace]);
  const visibleDaylight = useRef(daylight);
  const atmosphere = useMemo(createCinematicAtmosphereState, []);
  const fog = useMemo(() => new FogExp2('#e6dfc9', 0.0028), []);
  const material = useMemo(() => new ShaderMaterial({
    defines: terrace ? { TERRACE_SKY: 1 } : {},
    side: BackSide, depthWrite: false, toneMapped: false,
    uniforms: {
      zenith: { value: atmosphere.zenith }, horizon: { value: atmosphere.horizon },
      sunColor: { value: atmosphere.sun }, celestialDirection: { value: new Vector3(-12, 18, 16).normalize() },
      dayAmount: { value: 1 }, overcast: { value: 0 },
      sunVisibility: { value: 1 }, moonVisibility: { value: 0 },
    },
    vertexShader: skyVertex, fragmentShader: skyFragment,
  }), [atmosphere, terrace]);

  // Fog selects a shader variant. Set it before Fiber submits the first tour frame.
  useLayoutEffect(() => {
    // The terrace has depth in the sky itself. Keep the indoor shader variants warm across lens changes.
    if (terrace) return;
    const previousBackground = scene.background;
    const previousFog = scene.fog;
    scene.background = null;
    scene.fog = fog;
    return () => {
      if (scene.background === null) scene.background = previousBackground;
      if (scene.fog === fog) scene.fog = previousFog;
    };
  }, [scene, fog, terrace]);
  useEffect(() => () => { material.dispose(); }, [material]);
  useEffect(() => () => { surround?.dispose(); }, [surround]);

  useFrame(({ camera }, delta) => {
    visibleDaylight.current = reducedMotion ? daylight
      : MathUtils.damp(visibleDaylight.current, daylight, 2, Math.min(delta, 0.08));
    updateCinematicAtmosphereState(atmosphere, visibleDaylight.current, weather);
    material.uniforms.sunVisibility!.value = atmosphere.sunVisibility;
    material.uniforms.moonVisibility!.value = atmosphere.moonVisibility;
    material.uniforms.dayAmount.value = MathUtils.clamp(visibleDaylight.current, 0, 1);
    material.uniforms.overcast.value = MathUtils.clamp((weather?.cloudCover ?? 0) / 100, 0, 1);
    fog.color.copy(atmosphere.horizon);
    fog.density = atmosphere.fogDensity;
    terrain.current?.color.copy(atmosphere.terrain);
    // A camera-centred shell has no distant seam or parallax and stays inside the far plane.
    sky.current?.position.copy(camera.position);
  });

  return <group name="cinematic-property-atmosphere">
    <mesh ref={sky} material={material} frustumCulled={false} renderOrder={terrace ? 100 : -100}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
    {surround && <mesh name="cinematic-surrounding-terrain" geometry={surround} receiveShadow>
      <meshStandardMaterial ref={terrain} color="#879180" roughness={1} metalness={0} />
    </mesh>}
  </group>;
}
