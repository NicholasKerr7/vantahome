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
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BufferAttribute, Matrix4, Vector3, type LineSegments } from 'three';
import { DEVICES, getRoom } from '../data';
import {
  arrangeHotspots,
  projectHotspotAnchors,
  type ScreenPositions,
} from './arrangeHotspots';
import { floorElevation, type HouseSceneProps } from './types';

interface HotspotProjection {
  current: ScreenPositions;
  revision: number;
}

const LayoutContext = createContext<HotspotProjection | null>(null);

// Leave space for the two-line room heading, lens picker and bottom navigation.
// The placement solver adds the 22px button radius to both clearances.
const GARDEN_IMMERSIVE_INSETS = { top: 84, bottom: 76 };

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
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const insets = view === 'immersive' && getRoom(roomId).floor === 'lower' ? GARDEN_IMMERSIVE_INSETS : undefined;
  const anchors = useMemo(() => {
    if (!active || !markers) return [];
    const full = view === 'immersive' || view === 'exterior';
    const elevation = full ? floorElevation(getRoom(roomId).floor) : 0;
    return DEVICES.filter((device) =>
      device.roomId === roomId && canViewSceneDevice(access, device.id) && showsPavilionMarker(inspection, device.id)
        && showsSuiteMarker(suite, device.id),
    ).map((definition) => {
      const device = presentPavilionDevice(definition, pose);
      const [x, y, z] = deviceHotspot(device, view, access, suite);
      return { id: device.id, world: new Vector3(...deviceWorldPoint(device, [x, y + elevation, z])) };
    });
  }, [active, roomId, view, access, inspection, pose, markers, suite]);
  // A new grant, viewpoint or viewport starts with no positions from the previous layout.
  const projection = useMemo(() => ({
    current: {} as ScreenPositions,
    revision: 0,
    key: '',
    view: new Matrix4(),
    lens: new Matrix4(),
  }), [anchors, inspection?.view, size.width, size.height]);
  useFrame(() => {
    if (!anchors.length || document.hidden) return;
    if (projection.revision && projection.view.equals(camera.matrixWorldInverse)
      && projection.lens.equals(camera.projectionMatrix)) return;
    // Even when rounding leaves the same button coordinates, the line's depth can change.
    projection.revision += 1;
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
    if (key === projection.key) return;
    projection.key = key;
    projection.current = inspection
      ? arrangePavilionMarkers(projected, inspection.view, size.width, size.height)
      : arrangeHotspots(projected, size.width, size.height, insets);
  }, -1);
  return (
    <LayoutContext.Provider value={projection}>
      {children}
    </LayoutContext.Provider>
  );
}

/** Resolve projected positions without React state updates inside the render loop. */
export function useHotspotLayout() {
  return useContext(LayoutContext);
}

/** Reuse the line until its camera, device anchor or screen layout moves. */
export function useHotspotLeaderProjection(
  id: string,
  position: [number, number, number],
  line: RefObject<LineSegments | null>,
) {
  const layout = useHotspotLayout();
  const [x, y, z] = position;
  const previous = useMemo(() => ({ revision: -1 }), [layout, id, x, y, z]);
  const vertices = useMemo(() => new Float32Array(6), []);
  const point = useMemo(() => new Vector3(), []);
  const end = useMemo(() => new Vector3(), []);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  useFrame(() => {
    if (!line.current || previous.revision === layout?.revision || document.hidden) return;
    previous.revision = layout?.revision ?? 0;
    const coordinates = layout?.current[id];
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
  return vertices;
}

/** Keep an offset marker visibly connected to the exact physical device location. */
export function HotspotLeader({
  id,
  position,
}: {
  id: string;
  position: [number, number, number];
}) {
  const line = useRef<LineSegments>(null);
  const vertices = useHotspotLeaderProjection(id, position, line);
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
