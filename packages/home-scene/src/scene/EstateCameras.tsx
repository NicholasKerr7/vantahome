import { useLayoutEffect, useMemo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { createEstateCameras, updateCameraLamps } from './estateCameraHardware';
import { disposeHouseDetail } from './houseExterior';
import type { SceneAccess } from '../sceneAccess';
import type { HouseSceneProps } from './types';

type CameraProps = Pick<HouseSceneProps, 'deviceStates' | 'onSelectDevice' | 'interactionDisabled'> & { access: SceneAccess };

/** Keep unauthorized hardware out of the shared property and reuse the same meshes between arm changes. */
export function EstateCameras({ access, deviceStates, onSelectDevice, interactionDisabled }: CameraProps) {
  const cameras = useMemo(() => createEstateCameras(access), [access]);
  useLayoutEffect(() => () => disposeHouseDetail(cameras?.assembly), [cameras]);
  useLayoutEffect(() => {
    if (cameras) updateCameraLamps(cameras, deviceStates);
  }, [cameras, deviceStates]);
  if (!cameras) return null;

  /** A tapped plate, lens or indicator opens the same camera as its projected marker. */
  function select(event: ThreeEvent<MouseEvent>) {
    if (event.instanceId === undefined) return;
    const id = cameras?.ids[event.instanceId];
    if (id) {
      event.stopPropagation();
      onSelectDevice(id);
    }
  }
  return <primitive object={cameras.assembly} onClick={interactionDisabled ? undefined : select} />;
}
