import { useInteriorView } from '../InteriorInspection';
import { showsSuiteMarker } from './suiteViews';
import { SceneModelLoader } from './SceneModelLoader';
import { FULL_SCENE_ACCESS, canViewSceneDevice } from '../sceneAccess';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader, type ThreeEvent } from '@react-three/fiber';
import { Group, Mesh, type Object3D } from 'three';
import siteLayout from '../site-layout.json';
import { getDevice } from '../data';
import { hotspotPresentation } from '../hotspotPresentation';
import { Hotspot } from './Hotspot';
import { getGatePosition } from './siteGeometry';
import { readDevice, type HouseSceneProps } from './types';
import { usePageMotion } from './usePageMotion';
import { prepareVegetationWind, type VegetationWind } from './vegetationWind';
import { prepareCinematicMaterials } from './cinematicMaterials';
import { presentationGateLevel } from './cinematicPresentation';
import type { CinematicTourFrame } from './cinematicTour';
import { createGardenFilm } from './gardenPrivacy';
import { disposeEstateGrounds, fitEstateGrounds } from './estateGrounds';
import { fitMovingGate } from './estateGate';
import { disposeHouseDetail } from './houseExterior';
import { illuminateTrim } from './houseTrim';
import { readLightAppearance } from '../lightAppearance';
import { PEDESTRIAN_GATE_ID } from '../pedestrianGate';
import { createPedestrianLeaf, pedestrianAngle } from './pedestrianEntrance';
import { advanceGateMotion } from './gateMotion';

type LandscapeProps = Pick<HouseSceneProps, 'access' | 'view' | 'roomId' | 'deviceStates' | 'selectedDevice' | 'quickDeviceId' | 'hotspotControlMode' | 'reducedMotion' | 'onSelectDevice' | 'cinematic' | 'interactionDisabled'> & { liveLower?: boolean; allowInterior: boolean; suspended?: boolean; windSpeedKmh?: number; windDirectionDeg?: number; tourFrame?: CinematicTourFrame };
const gateLayout = siteLayout.runtime.gate;

/** Clone cached GLTF objects so shadows and parenting remain local to this scene. */
function prepareLandscapeModel(source: Object3D): Object3D {
  const copy = source.clone(true);
  copy.traverse((node) => {
    if (node instanceof Mesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
  return copy;
}

/** Render the traced parcel and move the Blender gate leaf along its real track. */
export function Landscape({ liveLower = false, allowInterior, access = FULL_SCENE_ACCESS, view, roomId, deviceStates, selectedDevice, quickDeviceId, hotspotControlMode = 'quick', interactionDisabled = false, reducedMotion, suspended = false, onSelectDevice, windSpeedKmh = 0, windDirectionDeg = 0, cinematic = false, tourFrame }: LandscapeProps) {
  const [{ scene: site }, { scene: leaf }] = useLoader(SceneModelLoader, ['landscape', 'gate']);
  const { preparedSite, grounds, film } = useMemo(() => {
    const copy = prepareLandscapeModel(site);
    if (liveLower) {
      for (const mesh of [...copy.children]) if (mesh.name.startsWith('estate-lower-')) copy.remove(mesh);
    }
    const film = createGardenFilm();
    return { preparedSite: copy, film, grounds: fitEstateGrounds(copy, false, allowInterior, film.frost) };
  }, [site, allowInterior, liveLower]);
  const pedestrian = useMemo(createPedestrianLeaf, []);
  const { preparedLeaf, gateFinish } = useMemo(() => {
    const copy = prepareLandscapeModel(leaf);
    return { preparedLeaf: copy, gateFinish: fitMovingGate(copy) };
  }, [leaf]);
  useEffect(() => () => disposeEstateGrounds(grounds), [grounds]);
  useEffect(() => () => disposeHouseDetail(pedestrian), [pedestrian]);
  useEffect(() => () => disposeHouseDetail(gateFinish), [gateFinish]);
  useLayoutEffect(() => {
    const siteFinish = prepareCinematicMaterials(preparedSite);
    const leafFinish = prepareCinematicMaterials(preparedLeaf);
    const walkFinish = prepareCinematicMaterials(pedestrian);
    return () => { siteFinish.dispose(); leafFinish.dispose(); walkFinish.dispose(); };
  }, [preparedSite, preparedLeaf, pedestrian]);
  useLayoutEffect(() => {
    // The distant facade shares the effective state without loading the moving Lower model.
    film.update(deviceStates, 0, true);
    const path = getDevice('grounds-light');
    const light = path && canViewSceneDevice(access, path.id)
      ? readLightAppearance(path, readDevice(deviceStates, path.id)) : undefined;
    illuminateTrim(grounds, light);
    illuminateTrim(gateFinish, light);
  }, [access, deviceStates, grounds, gateFinish, film]);
  const wind = useRef<VegetationWind | null>(null);
  const canAnimate = usePageMotion(reducedMotion);
  // Restore wind material clones before releasing the owned plant batches.
  useLayoutEffect(() => {
    const controller = prepareVegetationWind(preparedSite);
    wind.current = controller;
    return () => { controller.dispose(); wind.current = null; };
  }, [preparedSite]);
  const canViewGate = canViewSceneDevice(access, 'entry-gate');
  const gate = canViewGate ? readDevice(deviceStates, 'entry-gate') : { on: false, level: 0 };
  // An unassigned viewer sees the closed architectural leaf without the live open position.
  const canViewSide = canViewSceneDevice(access, PEDESTRIAN_GATE_ID);
  const sideLevel = canViewSide ? readDevice(deviceStates, PEDESTRIAN_GATE_ID).level : 0;
  const sideVisible = useRef(false);
  useLayoutEffect(() => {
    if (!canViewSide || !sideVisible.current || reducedMotion || suspended) {
      pedestrian.rotation.y = pedestrianAngle(sideLevel);
    }
    sideVisible.current = canViewSide;
  }, [pedestrian, canViewSide, sideLevel, reducedMotion, suspended]);
  const carriage = useRef<Group>(null);
  const position = useRef(gate.level);
  const wasCinematic = useRef(cinematic);
  useLayoutEffect(() => {
    // Restore the actual, authorized gate state before the first interactive frame.
    if ((wasCinematic.current && !cinematic) || !canViewGate) {
      position.current = gate.level;
      carriage.current?.position.set(...getGatePosition(gate.level));
    }
    wasCinematic.current = cinematic;
  }, [cinematic, canViewGate, gate.level]);
  // R3F must not reapply the target transform on every control update; animation owns it.
  const initialPosition = useRef(getGatePosition(gate.level));
  const { markers, suite } = useInteriorView();
  const showHotspot = markers && showsSuiteMarker(suite, 'entry-gate') && !interactionDisabled && !cinematic && canViewGate && roomId === 'grounds' && (view === 'exterior' || view === 'immersive');
  const gateDevice = getDevice('entry-gate');
  const hotspot = gateDevice ? hotspotPresentation(gateDevice, gate) : null;

  useFrame((_, delta) => {
    if (document.hidden) return;
    wind.current?.update(delta, windSpeedKmh, windDirectionDeg, canAnimate.current);
    // Only the driveway slider follows the tour. The pedestrian hinge has an independent state.
    if (canViewSide && canAnimate.current && !suspended) {
      const angle = pedestrianAngle(sideLevel, pedestrian.rotation.y, delta);
      if (angle !== pedestrian.rotation.y) pedestrian.rotation.y = angle;
    }
    if (!carriage.current) return;
    const tourActive = cinematic && (tourFrame?.active ?? false);
    const targetLevel = presentationGateLevel(cinematic, tourActive, (tourFrame?.gateOpen ?? 0) * 100, gate.level);
    // Covered canvases render on demand: synchronize there instead of replaying stale travel on reveal.
    position.current = reducedMotion || suspended || tourActive ? targetLevel : advanceGateMotion(position.current, targetLevel, gate, delta);
    carriage.current.position.set(...getGatePosition(position.current));
  });

  return <group name="seaview-landscape">
    <primitive object={preparedSite} />
    <primitive object={pedestrian} onClick={!interactionDisabled && canViewSide && !cinematic ? (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation();
      onSelectDevice(PEDESTRIAN_GATE_ID);
    } : undefined} />
    <group ref={carriage} name="entry-gate-carriage" position={initialPosition.current} rotation={[0, gateLayout.rotationY, 0]} onClick={!interactionDisabled && canViewGate && !cinematic ? (event) => { event.stopPropagation(); onSelectDevice('entry-gate'); } : undefined}>
      <primitive object={preparedLeaf} />
    </group>
    {showHotspot && hotspot && (
      <Hotspot
        id="entry-gate"
        label="Entry gate"
        icon="▥"
        position={[
          gateLayout.position[0],
          gateLayout.position[1] + gateLayout.height / 2 + 0.75,
          gateLayout.position[2],
        ]}
        on={hotspot.active}
        monitoring={hotspot.monitoring}
        stateLabel={hotspot.stateLabel}
        tone={hotspot.tone}
        selected={selectedDevice === 'entry-gate'}
        expanded={quickDeviceId === 'entry-gate'}
        controlMode={hotspotControlMode}
        onSelect={onSelectDevice}
      />
    )}
  </group>;
}
