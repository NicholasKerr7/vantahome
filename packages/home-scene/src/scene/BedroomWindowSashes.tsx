import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { InstancedMesh, MathUtils, Matrix4 } from 'three';
import { FULL_SCENE_ACCESS } from '../sceneAccess';
import { visibleBedroomWindows } from './bedroomWindows';
import { createSashParts, SASH_FINISHES, sashMatrix, type SashFinish } from './bedroomSashGeometry';
import { readDevice, type HouseSceneProps } from './types';

type SashProps = Pick<HouseSceneProps, 'access' | 'view' | 'floor' | 'roomId' | 'deviceStates'
  | 'reducedMotion' | 'interactionDisabled' | 'onSelectDevice'>;

/** Animate the ten awnings in three shared batches without allocating while the motors move. */
export function BedroomWindows({ access = FULL_SCENE_ACCESS, view, floor, roomId, deviceStates,
  reducedMotion, interactionDisabled, onSelectDevice }: SashProps) {
  const meshes = useRef(new Map<SashFinish, InstancedMesh>());
  const positions = useRef(new Map<string, number>());
  const matrix = useMemo(() => new Matrix4(), []);
  const complete = view === 'exterior' || view === 'immersive';
  const visible = visibleBedroomWindows(access, view, floor, roomId);
  // Host echoes replace the access object on ordinary moves. Only the visible IDs affect the buffers.
  const scope = visible.map(device => device.id).join('|');
  const batches = useMemo(() => {
    const parts = createSashParts(visible, complete);
    return (Object.keys(SASH_FINISHES) as SashFinish[]).map(finish => ({
      finish, parts: parts.filter(part => part.finish === finish),
    }));
  }, [scope, complete]);
  const targets = visible.map(device => ({ id: device.id, level: readDevice(deviceStates, device.id).level }));

  /** Seed saved positions before first paint, then upload only when a motor changes position. */
  function update(delta: number, initialize = false) {
    let changed = initialize;
    for (const { id, level } of targets) {
      const from = positions.current.get(id);
      const next = initialize || reducedMotion || from === undefined || Math.abs(level - from) < 0.01
        ? level : MathUtils.damp(from, level, 5, Math.min(delta, 0.07));
      changed ||= from !== next;
      positions.current.set(id, next);
    }
    if (!changed) return;
    for (const { finish, parts } of batches) {
      const mesh = meshes.current.get(finish);
      if (!mesh) continue;
      parts.forEach((part, index) => mesh.setMatrixAt(index, sashMatrix(part, positions.current.get(part.id) ?? 0, matrix)));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  useLayoutEffect(() => { update(0, true); }, [batches]);
  useFrame((_, delta) => { if (!document.hidden) update(delta); });
  if (!visible.length) return null;
  return <group name="operable-bedroom-windows">
    {batches.map(({ finish, parts }) => <instancedMesh key={finish} args={[undefined, undefined, parts.length]}
      ref={mesh => { if (mesh) meshes.current.set(finish, mesh); else meshes.current.delete(finish); }}
      castShadow={finish !== 'pane'} receiveShadow={finish !== 'pane'}
      onClick={interactionDisabled ? undefined : event => {
        const part = event.instanceId === undefined ? undefined : parts[event.instanceId];
        if (!part) return;
        event.stopPropagation();
        onSelectDevice(part.id);
      }}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial {...SASH_FINISHES[finish]} />
    </instancedMesh>)}
  </group>;
}
