import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group } from 'three';
import { getDevice } from '../data';
import { readLabLightState } from '../lightAppearance';
import { canViewSceneDevice } from '../sceneAccess';
import { createPavilionArchitecture, createPavilionShutter, disposePavilionArchitecture } from './pavilionArchitecture';
import { PAVILION_INDICATORS, PAVILION_ORIGIN, PAVILION_ROTATION, type PavilionDeviceId, type PavilionPoint } from './pavilionLayout';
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
function StatusStrip({ position: [x, y, z], size = [0.25, 0.013, 0.009], active, color = '#bd8dff', sideMounted = false }: StatusStripProps) {
  // Sit just ahead of the shared glass face instead of fighting it for the same depth.
  return <mesh position={[x + (sideMounted ? 0.005 : 0), y, z + (sideMounted ? 0 : 0.005)]}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={active ? color : '#24232b'} emissive={color} emissiveIntensity={active ? 1.5 : 0} roughness={0.3} toneMapped={false} />
  </mesh>;
}

/** Replace the original pavilion shell while keeping all device behavior in the existing state owner. */
export function PavilionBuilding({ access, deviceStates, reducedMotion, illuminate = false }: BuildingProps) {
  const building = useMemo(createPavilionArchitecture, []);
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
    const finish = prepareCinematicMaterials(building);
    return () => finish.dispose();
  }, [building]);
  useEffect(() => () => { disposePavilionArchitecture(building); disposePavilionArchitecture(shutterModel); }, [building, shutterModel]);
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
    {/* One localized fill shares the ceiling-light setting; the existing left-bay light makes two of the three room-light budget. */}
    {illuminate && lit && <pointLight position={[1.85, 2.21, 1.15]} color={light.colorHex} intensity={light.brightness * 0.07} distance={4} decay={2} />}
    <group ref={shutter} name="pavilion-roller-shutter" position={[-1, 0.95, 1.49]}>
      <primitive object={shutterModel} />
    </group>
    {PAVILION_INDICATORS.battery.map((position) => <StatusStrip key={position[1]} position={position} active={permitted('utility-battery').on} />)}
    <StatusStrip position={PAVILION_INDICATORS.inverter} size={[0.30, 0.015, 0.008]} active={permitted('utility-energy').on} />
    <StatusStrip position={PAVILION_INDICATORS.generator} size={[0.20, 0.065, 0.008]} active={permitted('utility-generator').on} color="#ffcc8c" />
    <StatusStrip position={PAVILION_INDICATORS.heater} size={[0.008, 0.075, 0.095]} active={permitted('utility-water-heater').on} sideMounted />
    <mesh name="pavilion-canopy-light" position={[0, 2.245, 1.574]}>
      <boxGeometry args={[5.47, 0.018, 0.013]} />
      <meshStandardMaterial color={lit ? light.colorHex : '#5b5146'} emissive={light.colorHex} emissiveIntensity={lit ? light.brightness * 0.015 : 0} />
    </mesh>
    <mesh name="pavilion-sill-light" position={[0, -0.166, 1.574]}>
      <boxGeometry args={[5.47, 0.012, 0.013]} />
      <meshStandardMaterial color={lit ? light.colorHex : '#5b5146'} emissive={light.colorHex} emissiveIntensity={lit ? light.brightness * 0.015 : 0} />
    </mesh>
    {[-1.9, 0.2, 1.9].map((x) => <mesh key={x} position={[x, 2.309, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.047, 20]} />
      <meshStandardMaterial color={lit ? light.colorHex : '#55504b'} emissive={light.colorHex} emissiveIntensity={lit ? light.brightness * 0.015 : 0} />
    </mesh>)}
  </group>;
}
