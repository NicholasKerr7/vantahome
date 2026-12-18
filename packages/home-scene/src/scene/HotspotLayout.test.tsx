// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { BufferAttribute, LineSegments, PerspectiveCamera, Vector3 } from 'three';
import { afterEach, assert, expect, it, vi } from 'vitest';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS, type SceneAccess } from '../sceneAccess';
import { HotspotLayout, useHotspotLayout, useHotspotLeaderProjection } from './HotspotLayout';
import * as placement from './arrangeHotspots';

const frame = vi.hoisted(() => ({ draw: () => {}, leader: () => {} }));
const renderer = { camera: new PerspectiveCamera(48, 1, 0.1, 500), size: { width: 440, height: 440 } };
vi.mock('@react-three/fiber', () => ({
  useFrame: (draw: () => void, priority?: number) => {
    if (priority === -1) frame.draw = draw;
    else frame.leader = draw;
  },
  useThree: (select: (state: typeof renderer) => unknown) => select(renderer),
}));

afterEach(() => {
  renderer.camera = new PerspectiveCamera(48, 1, 0.1, 500);
  renderer.size = { width: 440, height: 440 };
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('clears the garden room picker and bottom tabs without moving the floor plan markers', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.createElement('div'));
  const projected = [
    { id: 'lower-guest-ac', x: 367, y: 64 },
    { id: 'lower-guest-smoke', x: 361, y: 62 },
    { id: 'lower-guest-bedside', x: 80, y: 400 },
  ];
  vi.spyOn(placement, 'projectHotspotAnchors').mockReturnValue(projected);
  let layout: ReturnType<typeof useHotspotLayout>;
  /** Observe the same screen positions as the interactive device markers. */
  function Probe() {
    layout = useHotspotLayout();
    return null;
  }
  /** Reuse the scene across a transition from the immersive lens to the cutaway. */
  function present(view: 'immersive' | 'lower') {
    act(() => root.render(<HotspotLayout roomId="lower-guest" view={view}><Probe /></HotspotLayout>));
    frame.draw();
    return layout!.current;
  }
  try {
    const markers = Object.values(present('immersive'));
    expect(markers).toHaveLength(projected.length);
    for (const [index, [x, y]] of markers.entries()) {
      expect(y - 22).toBeGreaterThanOrEqual(84);
      expect(y + 22).toBeLessThanOrEqual(renderer.size.height - 76);
      for (const [px, py] of markers.slice(index + 1)) expect(Math.hypot(x - px, y - py)).toBeGreaterThanOrEqual(56);
    }
    expect(present('lower')).toEqual(placement.arrangeHotspots(projected, renderer.size.width, renderer.size.height));
  } finally {
    act(() => root.unmount());
  }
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

it('keeps a settled Landscape leader idle and follows the next pose, lens, resize, move and grant', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.createElement('div'));
  const { camera } = renderer;
  camera.position.set(0, 80, 30);
  camera.lookAt(8, 0, -8);
  camera.updateMatrixWorld();
  const line = { current: new LineSegments() };
  const project = vi.spyOn(line.current, 'worldToLocal');
  let position: [number, number, number] = [0, 1, 0];
  let layout: ReturnType<typeof useHotspotLayout>;
  /** Keep the control offset from a real anchor so the leader must reach its screen target. */
  function Probe() {
    layout = useHotspotLayout();
    const vertices = useHotspotLeaderProjection('entry-gate', position, line);
    if (!line.current.geometry.attributes.position)
      line.current.geometry.setAttribute('position', new BufferAttribute(vertices, 3));
    return null;
  }
  /** Run layout before the line as in a Three.js frame. */
  function draw() {
    frame.draw();
    frame.leader();
  }
  /** Change external inputs without remounting the existing line. */
  function present(access = FULL_SCENE_ACCESS) {
    act(() => root.render(
      <HotspotLayout roomId="grounds" view="exterior" access={access}><Probe /></HotspotLayout>,
    ));
    draw();
  }
  /** A displaced line must still terminate at the exact button location. */
  function checkLeader() {
    const vertices = line.current.geometry.attributes.position;
    expect(Array.from(vertices.array.slice(0, 3))).toEqual(position);
    const end = new Vector3().fromBufferAttribute(vertices, 1).project(camera);
    const target = layout?.current['entry-gate'];
    assert(target);
    expect((end.x + 1) * renderer.size.width / 2).toBeCloseTo(target[0], 3);
    expect((1 - end.y) * renderer.size.height / 2).toBeCloseTo(target[1], 3);
  }

  try {
    present();
    expect(line.current.visible).toBe(true);
    checkLeader();
    for (let i = 0; i < 180; i++) draw();
    position = [...position];
    present();
    expect(project).toHaveBeenCalledTimes(1);
    camera.position.x += 1;
    camera.updateMatrixWorld();
    draw();
    camera.zoom += 0.1;
    camera.updateProjectionMatrix();
    draw();
    renderer.size = { width: 640, height: 440 };
    present();
    position = [2, 3, 1];
    present();
    expect(project).toHaveBeenCalledTimes(5);
    checkLeader();
    present(EMPTY_SCENE_ACCESS);
    expect(line.current.visible).toBe(false);
    present();
    expect(line.current.visible).toBe(true);
    expect(project).toHaveBeenCalledTimes(6);
  } finally {
    act(() => root.unmount());
    line.current.geometry.dispose();
  }
});
