// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { PerspectiveCamera } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { FULL_SCENE_ACCESS, type SceneAccess } from '../sceneAccess';
import { HotspotLayout, useHotspotLayout } from './HotspotLayout';
import * as placement from './arrangeHotspots';

const frame = vi.hoisted(() => ({ draw: () => {} }));
const renderer = { camera: new PerspectiveCamera(48, 1, 0.1, 500), size: { width: 440, height: 440 } };
vi.mock('@react-three/fiber', () => ({
  useFrame: (draw: () => void) => { frame.draw = draw; },
  useThree: (select: (state: typeof renderer) => unknown) => select(renderer),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('skips static projections and hidden tour markers, then restores only the current grant', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.createElement('div'));
  const project = vi.spyOn(placement, 'projectHotspotAnchors');
  const { camera } = renderer;
  camera.position.set(0, 45, 20);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  let layout: ReturnType<typeof useHotspotLayout>;
  /** Read the same coordinate ref as the mounted labels without requiring WebGL. */
  function Probe() {
    layout = useHotspotLayout();
    return null;
  }
  /** Switch presentation without remounting the property. */
  function present(active: boolean, access: SceneAccess = FULL_SCENE_ACCESS) {
    act(() => root.render(
      <HotspotLayout roomId="living" view="ground" access={access} active={active}><Probe /></HotspotLayout>,
    ));
    frame.draw();
    return Object.keys(layout?.current ?? {});
  }

  try {
    expect(present(true).length).toBeGreaterThan(1);
    frame.draw();
    expect(project).toHaveBeenCalledTimes(1);
    camera.zoom = 1.1;
    camera.updateProjectionMatrix();
    frame.draw();
    expect(project).toHaveBeenCalledTimes(2);
    expect(present(false)).toEqual([]);
    camera.position.x += 1;
    camera.updateMatrixWorld();
    frame.draw();
    expect(project).toHaveBeenCalledTimes(2);
    const grant = { fullHome: false, roomIds: ['living'], deviceIds: ['living-light'], controllableDeviceIds: [] };
    expect(present(true, grant)).toEqual(['living-light']);
    expect(project).toHaveBeenCalledTimes(3);
  } finally {
    act(() => root.unmount());
  }
});
