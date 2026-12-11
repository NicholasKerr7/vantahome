import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, InstancedMesh, Object3D, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import type { PavilionEnergyFlow } from './pavilionEnergyFlow';
import {
  createPavilionCableRoutes, pavilionCircuitPower, pavilionCorePoints, roundedPavilionCurve,
  PAVILION_BUS_POSITION, PAVILION_OUTPUT_CHANNELS, PAVILION_PACKET_COUNT, PAVILION_TRANSFORM, type PavilionCableRoute,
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
    vec3 energizedColor = uColor * (0.8 + uStrength * 0.25 + highlight * 0.65);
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
    const core = roundedPavilionCurve(pavilionCorePoints(route.points));
    return {
      curve: core,
      length: Math.max(core.getLength(), 0.1),
      inset: new TubeGeometry(core, 64, 0.016, 8, false),
      halo: new TubeGeometry(core, 64, 0.038, 6, false),
      material: new ShaderMaterial({
        uniforms: { uColor: { value: new Color(route.color) }, uPhase: { value: 0 }, uActive: { value: 0 }, uStrength: { value: 0 } },
        vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, toneMapped: false,
      }),
      transform: new Object3D(),
      tangent: new Vector3(),
    };
  }, [route]);
  useEffect(() => () => {
    model.inset.dispose(); model.halo.dispose(); model.material.dispose();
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
    // Distance-based speed keeps short ceiling feeders and longer floor paths visually coherent.
    phase.current = (phase.current + Math.min(delta, 0.05) * (0.25 + strength * 0.35) / model.length * direction + 1) % 1;
    model.material.uniforms.uPhase.value = phase.current;
    placePackets();
  });

  return <group name={`pavilion-circuit-${route.id}`}>
    <mesh name={`pavilion-current-${route.id}`} geometry={model.inset} material={model.material} />
    {active && <mesh geometry={model.halo} renderOrder={1}>
      <meshBasicMaterial color={route.color} transparent opacity={0.11 + strength * 0.08} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>}
    <instancedMesh ref={packets} args={[undefined, undefined, PAVILION_PACKET_COUNT]} frustumCulled={false}>
      <coneGeometry args={[0.026, 0.080, 6]} />
      <meshBasicMaterial color={route.color} toneMapped={false} />
    </instancedMesh>
  </group>;
}

/** A slim distribution enclosure visually joins the routes; its ports only light for supplied flow. */
function DistributionBus({ flow }: Pick<PavilionEnergyPathsProps, 'flow'>) {
  return <group name="pavilion-distribution-bus" position={PAVILION_BUS_POSITION}>
    {CABLE_ROUTES.slice(0, 4).map((route, index) => {
      const { kw } = pavilionCircuitPower(flow, route.id);
      return <mesh key={route.id} position={[-0.48 + index * 0.32, 0, 0.081]}>
        <boxGeometry args={[0.14, 0.018, 0.008]} /><meshBasicMaterial color={kw > 0.000001 ? route.color : '#35313f'} toneMapped={false} />
      </mesh>;
    })}
    {[-0.69, 0.69].map((x) => <mesh key={x} position={[x, 0, 0.083]} rotation={[Math.PI / 2, 0, 0]}>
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
  return <mesh name={`pavilion-strip-spill-${circuit}`} position={[PAVILION_OUTPUT_CHANNELS[index].x, -0.18, 0.28]} rotation={[-Math.PI / 2, 0, 0]} material={material}>
    <planeGeometry args={[0.22, 2.56]} />
  </mesh>;
}

/** Render a passive, permission-scoped schematic in the existing pavilion, with no new light or energy timers. */
export function PavilionEnergyPaths({ flow, reducedMotion, suspended = false }: PavilionEnergyPathsProps) {
  return <group name="pavilion-energy-paths" position={PAVILION_TRANSFORM.position} rotation={PAVILION_TRANSFORM.rotation}>
    <DistributionBus flow={flow} />
    {CABLE_ROUTES.map((route) => <EnergyCable key={route.id} route={route} flow={flow} reducedMotion={reducedMotion} suspended={suspended} />)}
    {PAVILION_OUTPUT_CHANNELS.map(({ id }, index) => <FloorStripSpill key={id} flow={flow} circuit={id} index={index} />)}
  </group>;
}
