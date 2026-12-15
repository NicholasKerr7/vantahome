import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CircleGeometry, MathUtils, type Group } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { usePavilionInspection } from '../PavilionInspection';
import { PavilionStudio } from './PavilionStudio';
import { getDevice } from '../data';
import { readLabLightState } from '../lightAppearance';
import { canViewSceneDevice } from '../sceneAccess';
import { createPavilionArchitecture, createPavilionDoors, createPavilionRoof, createPavilionShutter, disposePavilionArchitecture, PAVILION_DOWNLIGHTS } from './pavilionArchitecture';
import { PAVILION_EQUIPMENT, PAVILION_INDICATORS, PAVILION_ORIGIN, PAVILION_ROTATION, type PavilionDeviceId, type PavilionPoint } from './pavilionLayout';
import { prepareCinematicMaterials } from './cinematicMaterials';
import { readDevice, type HouseSceneProps } from './types';
import { openingFraction } from './deviceMotion';
import { usePageMotion } from './usePageMotion';

type BuildingProps = Required<Pick<HouseSceneProps, 'access'>> & Pick<HouseSceneProps, 'deviceStates' | 'reducedMotion'> & { illuminate?: boolean };
const SHUTTER_HEIGHT = 2.30;

interface StatusStripProps {
  position: PavilionPoint;
  size?: PavilionPoint;
  active: boolean;
  color?: string;
  sideMounted?: boolean;
}

/** A small physical indicator reads only the state already authorized for the viewer. */
function StatusStrip({ position: [x, y, z], size = [0.23, 0.013, 0.009], active, color = '#bd8dff', sideMounted = false }: StatusStripProps) {
  // Sit just ahead of the shared glass face instead of fighting it for the same depth.
  return <mesh position={[x - (sideMounted ? 0.005 : 0), y, z + (sideMounted ? 0 : 0.005)]}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={active ? color : '#24232b'} emissive={color} emissiveIntensity={active ? 1.5 : 0} roughness={0.3} toneMapped={false} />
  </mesh>;
}

/** One draw for the thirteen inset lamps, including the four above the generator. */
function createDownlights() {
  const lights = PAVILION_DOWNLIGHTS.map(({ radius, position }) =>
    new CircleGeometry(radius, 20).rotateX(Math.PI / 2).translate(...position));
  const geometry = mergeGeometries(lights);
  lights.forEach((light) => light.dispose());
  return geometry;
}

/** Replace the original pavilion shell while keeping all device behavior in the existing state owner. */
export function PavilionBuilding({ access, deviceStates, reducedMotion, illuminate = false }: BuildingProps) {
  const inspection = usePavilionInspection();
  const inspecting = illuminate && inspection !== null;
  const cutaway = inspecting && inspection.view !== 'roof';
  const building = useMemo(createPavilionArchitecture, []);
  const roof = useMemo(createPavilionRoof, []);
  const doors = useMemo(createPavilionDoors, []);
  const downlights = useMemo(createDownlights, []);
  const shutterModel = useMemo(createPavilionShutter, []);
  const shutter = useRef<Group>(null);
  const canAnimate = usePageMotion(reducedMotion);
  /** Hidden devices remain neutral; an exterior layout never reveals private equipment state. */
  function permitted(id: PavilionDeviceId) {
    return canViewSceneDevice(access, id) ? readDevice(deviceStates, id) : { on: false, level: 0 };
  }
  const shutterState = permitted('utility-shutter');
  const fraction = openingFraction(shutterState.level);
  const opening = useRef(fraction);
  const lightDevice = getDevice('utility-light')!;
  const light = readLabLightState(lightDevice, permitted('utility-light'));
  const lit = light.on && light.brightness > 0;
  useLayoutEffect(() => {
    const finishes = [building, roof, doors].map(prepareCinematicMaterials);
    return () => finishes.forEach((finish) => finish.dispose());
  }, [building, roof, doors]);
  useEffect(() => () => {
    [building, roof, doors, shutterModel].forEach(disposePavilionArchitecture);
    downlights.dispose();
  }, [building, roof, doors, shutterModel, downlights]);
  useLayoutEffect(() => {
    // Revoke private shutter state before paint, including during an in-place scope change.
    if (!canViewSceneDevice(access, 'utility-shutter')) opening.current = 0;
    if (reducedMotion) opening.current = fraction;
    positionShutter();
  }, [access, fraction, reducedMotion]);
  /** Retract from the bottom into the existing top cassette without changing the open target. */
  function positionShutter() {
    if (!shutter.current) return;
    const remaining = Math.max(0.018, 1 - opening.current);
    shutter.current.scale.y = remaining;
    shutter.current.position.y = 2.10 - SHUTTER_HEIGHT * remaining / 2;
  }
  useFrame((_, delta) => {
    if (document.hidden) return;
    opening.current = canAnimate.current ? MathUtils.damp(opening.current, fraction, 5.5, Math.min(delta, 0.05)) : fraction;
    positionShutter();
  });
  return <group name="energy-pavilion-building" position={PAVILION_ORIGIN} rotation={[0, PAVILION_ROTATION, 0]}>
    <primitive object={building} />
    {inspecting && <PavilionStudio cutaway={cutaway} color={light.colorHex} amount={lit ? light.brightness / 100 : 0} />}
    {illuminate && lit && <pointLight position={[4.65, 2.47, 0.94]} color={light.colorHex} intensity={light.brightness * 0.095} distance={5} decay={2} />}
    <group name="pavilion-envelope" visible={!cutaway}>
      <primitive object={roof} />
      <primitive object={doors} />
      <group ref={shutter} name="pavilion-roller-shutter" position={PAVILION_EQUIPMENT['utility-shutter'].position}>
        <primitive object={shutterModel} />
      </group>
      <mesh name="pavilion-canopy-light" position={[1.9, 2.811, 2.452]}>
        <boxGeometry args={[9.586, 0.018, 0.012]} />
        <meshStandardMaterial color={lit ? light.colorHex : '#5b5146'} emissive={light.colorHex} emissiveIntensity={lit ? light.brightness * 0.025 : 0} />
      </mesh>
      <mesh geometry={downlights}>
        <meshStandardMaterial color={lit ? light.colorHex : '#55504b'} emissive={light.colorHex} emissiveIntensity={lit ? light.brightness * 0.024 : 0} />
      </mesh>
    </group>
    {PAVILION_INDICATORS.battery.map((position) => <StatusStrip key={position[1]} position={position} active={permitted('utility-battery').on} />)}
    <StatusStrip position={PAVILION_INDICATORS.inverter} size={[0.30, 0.015, 0.008]} active={permitted('utility-energy').on} />
    <StatusStrip position={PAVILION_INDICATORS.generator} size={[0.20, 0.065, 0.008]} active={permitted('utility-generator').on} color="#ffcc8c" />
    <StatusStrip position={PAVILION_INDICATORS.heater} size={[0.008, 0.075, 0.095]} active={permitted('utility-water-heater').on} sideMounted />
    <mesh name="pavilion-sill-light" position={[1.9, -0.325, 2.456]}>
      <boxGeometry args={[9.54, 0.016, 0.01]} />
      <meshStandardMaterial color={lit ? light.colorHex : '#5b5146'} emissive={light.colorHex} emissiveIntensity={lit ? light.brightness * 0.025 : 0} />
    </mesh>
  </group>;
}
