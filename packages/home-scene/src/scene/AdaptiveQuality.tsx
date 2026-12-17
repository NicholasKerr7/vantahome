import { useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import {
  initialRenderQuality,
  performanceBounds,
  updateRenderQuality,
  type PerformanceSignal,
  type RenderQualityTier,
} from './renderQuality';

/** Adapt after measured performance windows without permanently disabling recovery. */
export function AdaptiveQuality({ onChange, ambientMotion }: {
  onChange: (tier: RenderQualityTier) => void;
  ambientMotion: boolean;
}) {
  const quality = useRef(initialRenderQuality());
  // A deliberate ambient frame cap is not a GPU slowdown. Discard partial sample windows on idle.
  const mode = useThree((state) => state.frameloop);
  if (mode === 'never' || (mode === 'demand' && !ambientMotion)) return null;

  /** Keep sampling counters outside React; only a visible quality change rerenders. */
  function sample(signal: PerformanceSignal) {
    const previous = quality.current;
    const next = updateRenderQuality(previous, signal);
    quality.current = next;
    if (next.tier !== previous.tier) onChange(next.tier);
  }

  // Drei counts every incline/decline as a flip, including repeated good windows.
  // Its default unlimited sampling lets a device recover after a temporary slowdown.
  return <PerformanceMonitor
    key={mode}
    bounds={() => performanceBounds(mode)}
    onIncline={() => sample('healthy')}
    onDecline={() => sample('strained')}
  />;
}
