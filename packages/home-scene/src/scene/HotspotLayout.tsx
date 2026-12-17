import { deviceWorldPoint } from './devicePose';
import { deviceHotspot } from './deviceHotspot';
import { showsSuiteMarker } from './suiteViews';
import { useInteriorView } from '../InteriorInspection';
import { arrangePavilionMarkers } from './pavilionViews';
import { showsPavilionMarker, usePavilionPresentation } from '../PavilionInspection';
import { presentPavilionDevice } from './pavilionLayout';
import { FULL_SCENE_ACCESS, canViewSceneDevice } from '../sceneAccess';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BufferAttribute, Matrix4, Vector3 } from 'three';
import { DEVICES, getRoom } from '../data';
import {
  arrangeHotspots,
  projectHotspotAnchors,
  type ScreenPositions,
} from './arrangeHotspots';
import { UPPER_ELEVATION, type HouseSceneProps } from './types';

const LayoutContext = createContext<RefObject<ScreenPositions> | null>(null);

/** Share one deterministic screen layout with all of the selected room's HTML controls. */
export function HotspotLayout({
  roomId,
  view,
  active = true,
  access = FULL_SCENE_ACCESS,
  children,
}: Pick<HouseSceneProps, 'roomId' | 'view' | 'access'> & { active?: boolean; children: ReactNode }) {
  const { inspection, pose } = usePavilionPresentation();
  const { markers, suite } = useInteriorView();
  const positions = useRef<ScreenPositions>({});
  const previousProjection = useRef('');
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const anchors = useMemo(() => {
    if (!active || !markers) return [];
    const full = view === 'immersive' || view === 'exterior';
    const elevation = full && getRoom(roomId).floor === 'upper' ? UPPER_ELEVATION : 0;
    return DEVICES.filter((device) =>
      device.roomId === roomId && canViewSceneDevice(access, device.id) && showsPavilionMarker(inspection, device.id)
        && showsSuiteMarker(suite, device.id),
    ).map((definition) => {
      const device = presentPavilionDevice(definition, pose);
      const [x, y, z] = deviceHotspot(device, view, access, suite);
      return { id: device.id, world: new Vector3(...deviceWorldPoint(device, [x, y + elevation, z])) };
    });
  }, [active, roomId, view, access, inspection, pose, markers, suite]);
  // Keep the landscape mounted during tours. Never carry prior screen positions across grants.
  useLayoutEffect(() => {
    previousProjection.current = '';
    positions.current = {};
  }, [anchors]);
  // Device motion does not move anchors. Reproject only when a layout input or the camera changes.
  const projection = useMemo(() => ({
    valid: false,
    view: new Matrix4(),
    lens: new Matrix4(),
  }), [anchors, inspection?.view, size.width, size.height]);
  useFrame(() => {
    if (!anchors.length || document.hidden) return;
    if (projection.valid && projection.view.equals(camera.matrixWorldInverse)
      && projection.lens.equals(camera.projectionMatrix)) return;
    projection.valid = true;
    projection.view.copy(camera.matrixWorldInverse);
    projection.lens.copy(camera.projectionMatrix);
    const projected = projectHotspotAnchors(anchors, camera, size);
    // Skip the layout search on settled frames; quantization stays below one CSS pixel.
    const key =
      `${size.width}:${size.height}:${inspection?.view ?? ''}:` +
      projected
        .map(
          (anchor) =>
            `${anchor.id}:${anchor.x.toFixed(2)},${anchor.y.toFixed(2)}`,
        )
        .join(';');
    if (key === previousProjection.current) return;
    previousProjection.current = key;
    positions.current = inspection
      ? arrangePavilionMarkers(projected, inspection.view, size.width, size.height)
      : arrangeHotspots(projected, size.width, size.height);
  }, -1);
  return (
    <LayoutContext.Provider value={positions}>
      {children}
    </LayoutContext.Provider>
  );
}

/** Resolve projected positions without React state updates inside the render loop. */
export function useHotspotLayout() {
  return useContext(LayoutContext);
}

/** Keep an offset marker visibly connected to the exact physical device location. */
export function HotspotLeader({
  id,
  position,
}: {
  id: string;
  position: [number, number, number];
}) {
  const layout = useHotspotLayout();
  const line = useRef<import('three').LineSegments>(null);
  const vertices = useMemo(() => new Float32Array(6), []);
  const point = useMemo(() => new Vector3(), []);
  const end = useMemo(() => new Vector3(), []);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  useFrame(() => {
    const coordinates = layout?.current[id];
    if (!line.current || document.hidden) return;
    if (!coordinates) {
      line.current.visible = false;
      return;
    }
    line.current.updateWorldMatrix(true, false);
    point
      .set(...position)
      .applyMatrix4(line.current.matrixWorld)
      .project(camera);
    const distance = Math.hypot(
      ((point.x + 1) * size.width) / 2 - coordinates[0],
      ((1 - point.y) * size.height) / 2 - coordinates[1],
    );
    line.current.visible = distance > 4;
    if (distance <= 4) return;
    end
      .set(
        (coordinates[0] / size.width) * 2 - 1,
        1 - (coordinates[1] / size.height) * 2,
        point.z,
      )
      .unproject(camera);
    line.current.worldToLocal(end);
    // Compare at GPU precision so sub-float differences don't trigger buffer uploads.
    if (vertices[0] === Math.fround(position[0]) && vertices[1] === Math.fround(position[1])
      && vertices[2] === Math.fround(position[2]) && vertices[3] === Math.fround(end.x)
      && vertices[4] === Math.fround(end.y) && vertices[5] === Math.fround(end.z)) return;
    vertices.set(position, 0);
    end.toArray(vertices, 3);
    (line.current.geometry.attributes.position as BufferAttribute).needsUpdate =
      true;
    line.current.geometry.computeBoundingSphere();
  });
  return (
    <lineSegments ref={line} raycast={() => null}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[vertices, 3]} />
      </bufferGeometry>
      <lineBasicMaterial
        color="#DFC4FF"
        transparent
        opacity={0.6}
        depthTest={false}
        depthWrite={false}
      />
    </lineSegments>
  );
}
