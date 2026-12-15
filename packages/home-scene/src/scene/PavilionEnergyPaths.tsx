import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, InstancedMesh, Object3D, ShaderMaterial, Vector3 } from 'three';
import type { PavilionEnergyFlow } from './pavilionEnergyFlow';
import {
  createPavilionCableRoutes, PavilionCableSweep, pavilionCircuitPower, pavilionCorePoints, pavilionPacketCount, roundedPavilionCurve,
  PAVILION_BUS_POSITION, PAVILION_BUS_SIZE, PAVILION_OUTPUT_CHANNELS, PAVILION_TRANSFORM, type PavilionCableRoute,
} from './pavilionCableGeometry';
import { usePavilionInspection } from '../PavilionInspection';
import { PavilionSolarFlow } from './PavilionSolarFlow';
import { PAVILION_SW1 } from './pavilionLayout';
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
  uniform float uCount;
  uniform float uWidth;
  uniform float uDirection;
  uniform float uStrength;
  varying vec2 vCableUv;
  void main() {
    float offset = (fract((vCableUv.x - uPhase) * uCount) - 0.5) * uDirection;
    float head = 1.0 - smoothstep(0.0, uWidth * 0.24, abs(offset));
    float tail = smoothstep(-uWidth, 0.0, offset) * (1.0 - smoothstep(0.0, uWidth * 0.3, offset));
    vec3 base = uColor * (0.80 + uStrength * 0.35 + 0.5 * tail);
    gl_FragColor = vec4(mix(base, vec3(1.0), head * 0.85), 1.0);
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

interface CableProps extends PavilionEnergyPathsProps {
  route: PavilionCableRoute;
  canAnimate: RefObject<boolean>;
}

/** Sample the curved inset once. Reuse its tangents for direction markers without tracing bends every frame. */
function EnergyCable({ route, flow, reducedMotion, suspended, canAnimate }: CableProps) {
  const { kw, direction } = pavilionCircuitPower(flow, route.id);
  const active = kw > 0.000001 && direction !== 0;
  const strength = Math.min(1, Math.sqrt(Math.max(0, kw) / 12));
  const phase = useRef(0);
  const packets = useRef<InstancedMesh>(null);
  const model = useMemo(() => {
    const core = roundedPavilionCurve(pavilionCorePoints(route.points));
    const length = core.getLength();
    const count = pavilionPacketCount(length);
    const sweep = new PavilionCableSweep(core);
    return {
      length, count, distances: sweep.distances,
      samples: sweep.distances.map((d) => core.getPoint(d)),
      inset: sweep.tube(0.021, 8),
      halo: sweep.tube(0.052, 6),
      material: new ShaderMaterial({
        uniforms: {
          uColor: { value: new Color(route.color) }, uPhase: { value: 0 }, uStrength: { value: 0 },
          uCount: { value: count }, uWidth: { value: Math.min(0.35, 0.36 * count / length) }, uDirection: { value: 1 },
        },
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
    if (!packets.current || !active) return;
    for (let index = 0; index < model.count; index += 1) {
      const progress = (phase.current + (index + 0.5) / model.count) % 1;
      let start = 0;
      while (model.distances[start + 1] < progress) start += 1;
      const t = (progress - model.distances[start]) / (model.distances[start + 1] - model.distances[start]);
      model.transform.position.lerpVectors(model.samples[start], model.samples[start + 1], t);
      model.tangent.lerpVectors(model.inset.tangents[start], model.inset.tangents[start + 1], t).normalize().multiplyScalar(direction);
      model.transform.quaternion.setFromUnitVectors(PACKET_UP, model.tangent);
      model.transform.updateMatrix();
      packets.current.setMatrixAt(index, model.transform.matrix);
    }
    packets.current.instanceMatrix.needsUpdate = true;
  }

  useLayoutEffect(() => {
    model.material.uniforms.uDirection.value = direction;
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

  return <group name={`pavilion-circuit-${route.id}`} visible={active}>
    <mesh name={`pavilion-current-${route.id}`} geometry={model.inset} material={model.material} />
    <mesh geometry={model.halo} renderOrder={1}>
      <meshBasicMaterial color={route.color} transparent opacity={0.18 + strength * 0.09} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
    <instancedMesh ref={packets} args={[undefined, undefined, model.count]} frustumCulled={false}>
      <coneGeometry args={[0.033, 0.103, 6]} />
      <meshBasicMaterial color={route.color} toneMapped={false} />
    </instancedMesh>
  </group>;
}

/** A slim distribution enclosure visually joins the routes; its ports only light for supplied flow. */
function DistributionBus({ flow }: Pick<PavilionEnergyPathsProps, 'flow'>) {
  return <group name="pavilion-distribution-bus" position={PAVILION_BUS_POSITION}>
    {CABLE_ROUTES.slice(0, 4).map((route, index) => {
      const { kw } = pavilionCircuitPower(flow, route.id);
      return <mesh key={route.id} position={[-1.30 + index * 0.19, 0, PAVILION_BUS_SIZE[2] / 2 + 0.009]}>
        <boxGeometry args={[0.145, 0.029, 0.008]} /><meshBasicMaterial color={kw > 0.000001 ? route.color : '#35313f'} toneMapped={false} />
      </mesh>;
    })}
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
  return <mesh name={`pavilion-strip-spill-${circuit}`} visible={kw > 0} position={[PAVILION_SW1[0] + PAVILION_OUTPUT_CHANNELS[index].offset, -0.19, 0.23]} rotation={[-Math.PI / 2, 0, 0]} material={material}>
    <planeGeometry args={[0.22, 2.56]} />
  </mesh>;
}

/** Render a passive, permission-scoped schematic in the existing pavilion, with no new light or energy timers. */
export function PavilionEnergyPaths({ flow, reducedMotion, suspended = false }: PavilionEnergyPathsProps) {
  const canAnimate = usePageMotion(reducedMotion || suspended);
  const roof = usePavilionInspection()?.view === 'roof';
  const solar = pavilionCircuitPower(flow, 'solar');
  return <group name="pavilion-energy-paths" position={PAVILION_TRANSFORM.position} rotation={PAVILION_TRANSFORM.rotation}>
    {roof && solar.direction > 0 && <PavilionSolarFlow kw={solar.kw} canAnimate={canAnimate} />}
    <DistributionBus flow={flow} />
    {CABLE_ROUTES.map((route) => <EnergyCable key={route.id} route={route} canAnimate={canAnimate} flow={flow} reducedMotion={reducedMotion} suspended={suspended} />)}
    {PAVILION_OUTPUT_CHANNELS.map(({ id }, index) => <FloorStripSpill key={id} flow={flow} circuit={id} index={index} />)}
  </group>;
}
