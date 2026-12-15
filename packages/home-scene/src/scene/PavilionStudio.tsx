import { useMemo } from 'react';
import { AdditiveBlending, Color } from 'three';

// Studio floor fades into the scene backdrop with subtle tile joints, soft footing shadows and warm sill spill.
const floorVertex = `
  varying vec2 plan;
  void main() {
    plan = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;
const floorFragment = `
  varying vec2 plan;
  uniform vec3 uLamp;
  uniform float uAmount;
  void main() {
    vec2 p = abs(plan) - vec2(4.85, 2.05);
    float distanceToBase = length(max(p, 0.0));
    float glow = exp(-distanceToBase * 0.44);
    vec2 grid = plan / 1.025;
    vec2 tile = abs(fract(grid - 0.5) - 0.5) / max(fwidth(grid), vec2(0.0001));
    float seam = 1.0 - smoothstep(0., 0.85, min(tile.x, tile.y));
    float inset = smoothstep(0., 0.38, distanceToBase);
    vec3 slate = mix(vec3(0.014, 0.010, 0.032), vec3(0.085, 0.078, 0.116), glow);
    slate *= (0.14 + 0.86 * inset) * (1.0 - seam * 0.31 * glow);
    float spill = exp(-distanceToBase * 3.6) * smoothstep(0.0, 0.10, distanceToBase);
    slate += uLamp * spill * uAmount * 0.34 * smoothstep(0.0, 1.0, -plan.y);
    gl_FragColor = vec4(slate, 1.0 - smoothstep(1.5, 14.0, distanceToBase));
    #include <colorspace_fragment>
  }`;

// Contact shading on the tiles anchors the tall cabinets, wall returns, pump and raised standby pad.
const contactFragment = `
  varying vec2 plan;
  float shadow(vec2 center, vec2 halfSize) {
    vec2 gap = abs(plan - center) - halfSize;
    return exp(-length(max(gap, 0.0)) * 8.0);
  }
  void main() {
    float ao = shadow(vec2(-3.0, 1.225), vec2(1.78, 0.24));
    ao = max(ao, shadow(vec2(-0.07, 1.38), vec2(0.42, 0.38)));
    ao = max(ao, shadow(vec2(2.88, 0.47), vec2(1.04, 0.65)));
    ao = max(ao, shadow(vec2(-4.74, 0.43), vec2(0.07, 1.47)));
    ao = max(ao, shadow(vec2(-1.04, 0.43), vec2(0.07, 1.47)));
    ao = max(ao, shadow(vec2(0.92, 0.43), vec2(0.07, 1.47)));
    gl_FragColor = vec4(0.045, 0.029, 0.085, ao * 0.46);
  }`;

// Analytic bloom confines light to the fittings, without a full-screen postprocessing pass.
const trimFragment = `
  varying vec2 plan;
  uniform vec3 uLamp;
  uniform float uAmount;
  void main() {
    float edge = smoothstep(0.0, 0.075, 4.79 - abs(plan.x));
    float band = exp(-abs(plan.y) * 25.0) * 0.80 + exp(-abs(plan.y) * 12.0) * 0.20;
    gl_FragColor = vec4(uLamp, band * edge * uAmount);
    #include <colorspace_fragment>
  }`;

/** Keep the foreground light wash and shadows attached to the same local slab as the equipment. */
export function PavilionStudio({ amount, color, cutaway }: { amount: number; color: string; cutaway: boolean }) {
  const uniforms = useMemo(() => ({ uLamp: { value: new Color(color) }, uAmount: { value: amount } }), [amount, color]);
  return <>
    {/* Two soft pools from the entrance downlights. The real lamp setting controls their tint and output. */}
    <pointLight position={[-1.51, 2.38, 2.12]} distance={3.2} intensity={amount * 8} color={color} />
    <pointLight position={[1.43, 2.38, 2.13]} distance={3.2} intensity={amount * 7} color={color} />
    <mesh name="pavilion-inspection-floor" rotation={[-Math.PI / 2, 0, 0]} position={[1.9, -0.402, 0.4]}>
      <planeGeometry args={[40, 36]} />
      <shaderMaterial transparent depthWrite={false} uniforms={uniforms} vertexShader={floorVertex} fragmentShader={floorFragment} />
    </mesh>
    <mesh name="pavilion-contact-shadows" rotation={[-Math.PI / 2, 0, 0]} position={[1.9, -0.196, 0.4]}>
      <planeGeometry args={[9.69, 4.09]} />
      <shaderMaterial transparent depthWrite={false} vertexShader={floorVertex} fragmentShader={contactFragment} />
    </mesh>
    {[2.811, -0.325].map((height) => <mesh key={height} position={[1.9, height, 2.469]}
      visible={amount > 0 && (height < 0 || !cutaway)}>
      <planeGeometry args={[9.58, 0.38]} />
      <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} uniforms={uniforms}
        vertexShader={floorVertex} fragmentShader={trimFragment} />
    </mesh>)}
  </>;
}
