import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, type ShaderMaterial } from 'three';
import { pavilionPlanPoint } from './pavilionLayout';

// UV coordinates run left-to-right and front-to-back. Each half-string joins the central seam,
// then travels towards the electrical room drop at (1890, 3660) on the P06 plan.
const vertexShader = `
  varying vec2 vPlan;
  void main() {
    vPlan = vec2(0.1) + uv * vec2(9.5, 3.9);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const fragmentShader = `
  varying vec2 vPlan;
  uniform float uTravel;
  uniform float uStrength;
  float pulse(float distanceLeft) {
    float head = abs(fract(distanceLeft * 0.84 + uTravel) - 0.5);
    return 0.38 + 0.62 * (1.0 - smoothstep(0.0, 0.135, head));
  }
  float rail(float gap) {
    float line = 1.0 - smoothstep(0.009, 0.009 + max(fwidth(gap), 0.009), gap);
    return line + 0.35 * exp(-gap * 23.);
  }
  void main() {
    float column = clamp(floor((vPlan.x - 0.09125) / 1.0575), 0.0, 8.0);
    float panelX = 0.62 + column * 1.0575;
    float offset = abs(vPlan.y - 2.05);
    float across = abs(vPlan.x - 1.89);
    float drop = clamp(vPlan.y, 2.05, 3.66);
    float collector = rail(length(vPlan - vec2(1.89, drop))) * pulse(3.66 - drop);
    float run = rail(length(vPlan - vec2(clamp(vPlan.x, 0.62, 9.08), 2.05))) * pulse(across + 1.61);
    float branch = rail(abs(vPlan.x - panelX)) * (1.0 - smoothstep(1.10, 1.55, offset))
      * pulse(offset + abs(panelX - 1.89) + 1.61);
    float glow = max(max(run, collector), branch * 0.56);
    gl_FragColor = vec4(vec3(1., 0.78, 0.37), glow * uStrength);
  }`;

/** Visualize the one authorized solar total across the field, with no inferred per-panel readings. */
export function PavilionSolarFlow({ kw, canAnimate }: { kw: number; canAnimate: RefObject<boolean> }) {
  const shader = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTravel: { value: 0 }, uStrength: { value: 0 } }), []);
  useFrame((_, delta) => {
    if (!shader.current) return;
    const state = shader.current.uniforms;
    const strength = Math.min(1, Math.sqrt(kw / 12));
    state.uStrength.value = 0.6 + 0.4 * strength;
    if (canAnimate.current) state.uTravel.value = (state.uTravel.value + Math.min(delta, 0.05) * (0.35 + 0.25 * strength)) % 1;
  });
  return <mesh name="pavilion-solar-collection" position={pavilionPlanPoint(4850, 2050, 3296)} rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={[9.5, 3.9]} />
    <shaderMaterial ref={shader} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}
      transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
  </mesh>;
}
