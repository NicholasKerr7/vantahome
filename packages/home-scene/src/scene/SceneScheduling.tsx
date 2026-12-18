import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera } from 'three';
import { AdaptiveQuality } from './AdaptiveQuality';
import { glassPassScale, type AmbientCadence } from './landscapeRendering';
import type { RenderQualityTier } from './renderQuality';
import { bindSceneVisibilityScheduling } from './visibilityScheduling';

interface ScheduleProps {
  suspended: boolean;
  reducedMotion: boolean;
  landscape: boolean;
  cadence: AmbientCadence;
  motionKey: string;
  onQualityChange: (tier: RenderQualityTier) => void;
}

/** Allow the longest gate travel and damped motors to finish even on a slow device. */
const SETTLE_SECONDS = 5;

/** Sleep only after a calm Landscape has actually painted its transitions. */
export function SceneScheduling({ suspended, reducedMotion, landscape, cadence, motionKey, onQualityChange }: ScheduleProps) {
  const setFrameloop = useThree((state) => state.setFrameloop);
  const invalidate = useThree((state) => state.invalidate);
  const renderer = useThree((state) => state.gl);
  const size = useThree((state) => state.size);
  const remaining = useRef(SETTLE_SECONDS);
  const schedule = useRef<ReturnType<typeof bindSceneVisibilityScheduling> | null>(null);
  const [idle, setIdle] = useState<AmbientCadence>('normal');
  const canSettle = cadence !== 'normal' && !suspended && !reducedMotion;

  useLayoutEffect(() => {
    remaining.current = SETTLE_SECONDS;
    setIdle('normal');
  }, [canSettle, cadence, motionKey, size.width, size.height]);

  // Keep one input subscription across automatic transitions so an active drag always finishes.
  useEffect(() => {
    const binding = bindSceneVisibilityScheduling(document, suspended, setFrameloop, invalidate, reducedMotion);
    schedule.current = binding;
    return () => {
      schedule.current = null;
      binding.dispose();
    };
  }, [invalidate, setFrameloop, suspended, reducedMotion]);
  useEffect(() => { schedule.current?.setCadence(idle); }, [idle]);
  useEffect(() => {
    if (reducedMotion && !suspended && !document.hidden) invalidate();
  });
  useLayoutEffect(() => {
    const original = renderer.transmissionResolutionScale;
    return () => { renderer.transmissionResolutionScale = original; };
  }, [renderer, landscape]);

  useFrame(({ camera, frameloop }, delta) => {
    if (landscape && camera instanceof PerspectiveCamera) {
      renderer.transmissionResolutionScale = glassPassScale(
        camera, renderer.domElement.height, renderer.transmissionResolutionScale,
      );
    }
    if (!canSettle || idle === 'still' || document.hidden) return;
    // Nearby plants keep the normal cadence. A zoom gesture always runs at full speed.
    const target = cadence === 'breeze' && renderer.transmissionResolutionScale === 1 ? 'normal' : cadence;
    if (target === idle) return;
    remaining.current -= Math.min(delta, 0.05);
    if (remaining.current <= 0 && frameloop === 'demand') setIdle(target);
  });

  return <AdaptiveQuality onChange={onQualityChange} ambientMotion={!suspended && !reducedMotion && idle === 'normal'} />;
}
