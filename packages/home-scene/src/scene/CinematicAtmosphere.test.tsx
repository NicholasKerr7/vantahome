// @vitest-environment jsdom
import { createRoot, extend, flushSync } from '@react-three/fiber';
import { Color, Fog, FogExp2, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Scene, SphereGeometry } from 'three';
import { expect, it, vi } from 'vitest';
import { CinematicAtmosphere } from './CinematicAtmosphere';

it('installs the tour fog before Fiber can draw and restores the prior sky on a terrace', async () => {
  // Exercise the actual Fiber commit order without a browser GPU or a frame loop.
  extend({ Group, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry });
  const root = createRoot(document.createElement('canvas'));
  const scene = new Scene();
  const background = new Color('#12042c');
  const fog = new Fog('#ffffff', 20, 80);
  scene.background = background;
  scene.fog = fog;
  const firstFrame = vi.fn();
  const gl = { render: vi.fn(), setSize: vi.fn(), setPixelRatio: vi.fn() };
  await root.configure({
    gl, scene, frameloop: 'never',
    onCreated: ({ scene }) => firstFrame(scene.background, scene.fog),
  });
  try {
    root.render(<CinematicAtmosphere daylight={1} weather={null} reducedMotion={false} />);
    expect(firstFrame).toHaveBeenCalledWith(null, expect.any(FogExp2));
    flushSync(() => { root.render(<CinematicAtmosphere daylight={1} weather={null} reducedMotion={false} terrace />); });
    expect(scene.background).toBe(background);
    expect(scene.fog).toBe(fog);
  } finally {
    root.unmount();
  }
});
