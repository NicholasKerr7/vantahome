import { useEffect, useLayoutEffect, useMemo } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { SceneModelLoader } from './SceneModelLoader';
import { gardenFinishes } from './gardenFinishes';
import { disposeHouseDetail } from './houseExterior';
import { prepareLowerLevel } from './lowerLevel';
import { usePageMotion } from './usePageMotion';
import { useSceneFrameReady } from './useSceneFrameReady';
import type { HouseSceneProps } from './types';

type LowerProps = Pick<HouseSceneProps, 'deviceStates' | 'reducedMotion'> & {
  onReady?: () => void;
  mode: 'plan' | 'immersive' | 'site';
  assignedRoom: string;
};

/** Use the same real openings, furnishings and light fittings in both representations. */
export function LowerFloor({ mode, assignedRoom, deviceStates, onReady, reducedMotion }: LowerProps) {
  const plan = mode === 'plan';
  const { scene } = useLoader(SceneModelLoader, 'lower');
  const floor = useMemo(() => prepareLowerLevel(scene, plan, assignedRoom), [scene, plan, assignedRoom]);
  const active = usePageMotion(reducedMotion);
  // Small finishes share the same active floor and never add draw calls to Landscape.
  const detail = useMemo(() => mode === 'site' ? undefined : gardenFinishes(plan, assignedRoom), [plan, assignedRoom, mode]);
  useEffect(() => () => disposeHouseDetail(detail?.group), [detail]);
  useSceneFrameReady(floor.model, onReady);
  useLayoutEffect(() => {
    detail?.illuminate?.(deviceStates);
    floor.illuminate(deviceStates);
    floor.animate(deviceStates, 0, reducedMotion);
  }, [deviceStates, detail, floor, reducedMotion]);
  useFrame((_, delta) => floor.animate(deviceStates, delta, !active.current));
  useEffect(() => () => floor.dispose(), [floor]);
  return <primitive object={floor.model}>
    {detail && <primitive object={detail.group} />}
  </primitive>;
}
