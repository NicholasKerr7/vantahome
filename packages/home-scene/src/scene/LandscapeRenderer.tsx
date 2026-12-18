import { useLayoutEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { createLandscapeLayers } from './landscapeLayers';

interface Props {
  onHiddenFans: (ids?: ReadonlySet<string>) => void;
  wind: boolean;
}

/** Run after the camera, weather and motors. The normal Fiber renderer owns all other views. */
export function LandscapeRenderer({ onHiddenFans, wind }: Props) {
  const layers = useMemo(() => createLandscapeLayers(onHiddenFans), [onHiddenFans]);
  const renderer = useThree(state => state.gl);
  useLayoutEffect(() => {
    const canvas = renderer.domElement;
    // Drop the geometry before the replacement context arrives. MaterialEnvironment wakes the first paint.
    canvas.addEventListener('webglcontextlost', layers.reset);
    return () => {
      canvas.removeEventListener('webglcontextlost', layers.reset);
      layers.reset();
    };
  }, [layers, renderer]);
  useFrame(({ gl, scene, camera, frameloop }) => {
    if (gl.getContext().isContextLost()) return;
    layers.render(gl, scene, camera, frameloop === 'demand' && !document.hidden, wind);
  }, 1);
  return null;
}
