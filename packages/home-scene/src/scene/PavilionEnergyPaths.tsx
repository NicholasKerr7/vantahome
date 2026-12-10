import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, InstancedMesh, Object3D, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import type { PavilionEnergyFlow } from './pavilionEnergyFlow';
import {
  createPavilionCableRoutes, pavilionCircuitPower, pavilionCorePoints, roundedPavilionCurve,
  PAVILION_BUS_POSITION, PAVILION_PACKET_COUNT, PAVILION_TRANSFORM, type PavilionCableRoute,
} from './pavilionCableGeometry';
import { usePageMotion } from './usePageMotion';

interface PavilionEnergyPathsProps {
  flow: PavilionEnergyFlow | null;
  reducedMotion: boolean;
  suspended?: boolean;
}

const CABLE_ROUTES = createPavilionCableRoutes();
const PACKET_UP = new Vector3(0, 1, 0);
const VERTEX_SHADER = `
  varying vec2 vCableUv;
  void main() {
    vCableUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uPhase;
  uniform float uActive;
  uniform float uStrength;
  varying vec2 vCableUv;
  void main() {
    float packet = abs(fract(vCableUv.x * 3.0 - uPhase * 3.0) - 0.5);
    float highlight = 1.0 - smoothstep(0.015, 0.14, packet);
    vec3 idle = vec3(0.07, 0.065, 0.09);
    vec3 energizedColor = uColor * (0.9 + uStrength * 0.6 + highlight * 1.1);
    gl_FragColor = vec4(mix(idle, energizedColor, uActive), 1.0);
  }
`;
const STRIP_GLOW_SHADER = `
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec2 vCableUv;
  void main() {
    float across = exp(-pow((vCableUv.x - 0.5) * 5.0, 2.0));
    float ends = smoothstep(0.0, 0.12, vCableUv.y) * smoothstep(0.0, 0.12, 1.0 - vCableUv.y);
    gl_FragColor = vec4(uColor, across * ends * uStrength * 0.23);
  }
`;

/** A rounded physical raceway carries a shader-lit inset and three bounded direction markers. */
function EnergyCable({ route, flow, reducedMotion, suspended }: PavilionEnergyPathsProps & { route: PavilionCableRoute }) {
  const { kw, direction } = pavilionCircuitPower(flow, route.id);
  const active = kw > 0.000001 && direction !== 0;
  const strength = Math.min(1, Math.sqrt(Math.max(0, kw) / 12));
  const phase = useRef(0);
  const packets = useRef<InstancedMesh>(null);
  const canAnimate = usePageMotion(reducedMotion || Boolean(suspended));
  const model = useMemo(() => {
    const curve = roundedPavilionCurve(route.points);
    const core = roundedPavilionCurve(pavilionCorePoints(route.points));
    return {
      curve: core,
      casing: new TubeGeometry(curve, 64, 0.035, 6, false),
      inset: new TubeGeometry(core, 64, 0.024, 6, false),
      halo: new TubeGeometry(core, 64, 0.052, 6, false),
      material: new ShaderMaterial({
        uniforms: { uColor: { value: new Color(route.color) }, uPhase: { value: 0 }, uActive: { value: 0 }, uStrength: { value: 0 } },
        vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, toneMapped: false,
      }),
      transform: new Object3D(),
      tangent: new Vector3(),
    };
  }, [route]);
  useEffect(() => () => {
    model.casing.dispose(); model.inset.dispose(); model.halo.dispose(); model.material.dispose();
  }, [model]);

  /** Update all markers together; reduced motion keeps their static arrow direction readable. */
  function placePackets() {
    if (!packets.current) return;
    for (let index = 0; index < PAVILION_PACKET_COUNT; index += 1) {
      const progress = ((phase.current + (index + 0.5) / PAVILION_PACKET_COUNT) % 1 + 1) % 1;
      model.curve.getPointAt(progress, model.transform.position);
      model.curve.getTangentAt(progress, model.tangent).multiplyScalar(direction || 1);
      model.transform.quaternion.setFromUnitVectors(PACKET_UP, model.tangent);
      model.transform.scale.setScalar(active ? 1 : 0);
      model.transform.updateMatrix();
      packets.current.setMatrixAt(index, model.transform.matrix);
    }
    packets.current.instanceMatrix.needsUpdate = true;
  }

  useLayoutEffect(() => {
    model.material.uniforms.uActive.value = active ? 1 : 0;
    model.material.uniforms.uStrength.value = strength;
    if (reducedMotion || suspended) phase.current = 0;
    model.material.uniforms.uPhase.value = phase.current;
    placePackets();
  });

  useFrame((_, delta) => {
    if (!active || !canAnimate.current || reducedMotion || suspended) return;
    // This phase is decorative only: the existing energy owner remains the sole simulation clock.
    phase.current = (phase.current + Math.min(delta, 0.05) * (0.07 + strength * 0.10) * direction + 1) % 1;
    model.material.uniforms.uPhase.value = phase.current;
    placePackets();
  });

  return <group name={`pavilion-circuit-${route.id}`}>
    <mesh geometry={model.casing}><meshStandardMaterial color="#24252e" metalness={0.72} roughness={0.39} /></mesh>
    <mesh geometry={model.inset} material={model.material} />
    {active && <mesh geometry={model.halo} renderOrder={1}>
      <meshBasicMaterial color={route.color} transparent opacity={0.18 + strength * 0.09} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>}
    <instancedMesh ref={packets} args={[undefined, undefined, PAVILION_PACKET_COUNT]} frustumCulled={false}>
      <coneGeometry args={[0.033, 0.105, 5]} />
      <meshBasicMaterial color={route.color} toneMapped={false} />
    </instancedMesh>
  </group>;
}

/** A slim distribution enclosure visually joins the routes; its ports only light for supplied flow. */
function DistributionBus({ flow }: Pick<PavilionEnergyPathsProps, 'flow'>) {
  return <group name="pavilion-distribution-bus" position={PAVILION_BUS_POSITION}>
    <mesh><boxGeometry args={[1.34, 0.19, 0.13]} /><meshStandardMaterial color="#252632" metalness={0.78} roughness={0.32} /></mesh>
    <mesh position={[0, 0, 0.071]}><boxGeometry args={[1.25, 0.12, 0.012]} /><meshStandardMaterial color="#11121d" roughness={0.34} metalness={0.48} /></mesh>
    {CABLE_ROUTES.slice(0, 4).map((route, index) => {
      const { kw } = pavilionCircuitPower(flow, route.id);
      return <mesh key={route.id} position={[-0.47 + index * 0.31, 0, 0.081]}>
        <boxGeometry args={[0.13, 0.023, 0.008]} /><meshBasicMaterial color={kw > 0.000001 ? route.color : '#35313f'} toneMapped={false} />
      </mesh>;
    })}
    {[-0.62, 0.62].map((x) => <mesh key={x} position={[x, 0, 0.083]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.012, 0.012, 0.008, 6]} /><meshStandardMaterial color="#77717f" metalness={0.8} roughness={0.32} />
    </mesh>)}
  </group>;
}

/** A tiny additive floor patch suggests strip-light spill without adding GPU lights or bloom. */
function FloorStripSpill({ flow, circuit, index }: Pick<PavilionEnergyPathsProps, 'flow'> & { circuit: 'ground' | 'upper' | 'services'; index: number }) {
  const { kw } = pavilionCircuitPower(flow, circuit);
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { uColor: { value: new Color('#b990ff') }, uStrength: { value: 0 } },
    vertexShader: VERTEX_SHADER, fragmentShader: STRIP_GLOW_SHADER,
    transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  }), []);
  useLayoutEffect(() => { material.uniforms.uStrength.value = kw > 0.000001 ? 0.5 + Math.min(1, kw / 5) : 0; }, [kw, material]);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh name={`pavilion-strip-spill-${circuit}`} position={[-1.4 + index * 0.14, -0.18, 0.62]} rotation={[-Math.PI / 2, 0, 0]} material={material}>
    <planeGeometry args={[0.34, 3.25]} />
  </mesh>;
}

/** The canopy's inset meter strip mirrors solar delivery, leaving absent or idle production dark. */
function SolarCanopyStrip({ flow }: Pick<PavilionEnergyPathsProps, 'flow'>) {
  const { kw } = pavilionCircuitPower(flow, 'solar');
  const active = kw > 0.000001;
  return <group name="pavilion-solar-canopy-strip" position={[0, 2.435, 1.23]}>
    <mesh><boxGeometry args={[4.86, 0.035, 0.03]} /><meshStandardMaterial color="#24252e" metalness={0.6} roughness={0.4} /></mesh>
    <mesh position={[0, 0, 0.019]}><boxGeometry args={[4.78, 0.014, 0.009]} /><meshBasicMaterial color={active ? '#ffe3a3' : '#282330'} toneMapped={false} /></mesh>
    {active && <mesh position={[0, 0, 0.021]}><planeGeometry args={[4.8, 0.06]} /><meshBasicMaterial color="#ffd59a" transparent opacity={0.12} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>}
  </group>;
}

/** Render a passive, permission-scoped schematic in the existing pavilion, with no new light or energy timers. */
export function PavilionEnergyPaths({ flow, reducedMotion, suspended = false }: PavilionEnergyPathsProps) {
  return <group name="pavilion-energy-paths" position={PAVILION_TRANSFORM.position} rotation={PAVILION_TRANSFORM.rotation}>
    <SolarCanopyStrip flow={flow} />
    <DistributionBus flow={flow} />
    {CABLE_ROUTES.map((route) => <EnergyCable key={route.id} route={route} flow={flow} reducedMotion={reducedMotion} suspended={suspended} />)}
    {(['ground', 'upper', 'services'] as const).map((circuit, index) => <FloorStripSpill key={circuit} flow={flow} circuit={circuit} index={index} />)}
  </group>;
}
