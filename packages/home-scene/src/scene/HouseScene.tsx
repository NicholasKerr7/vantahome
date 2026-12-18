import { HOUSE_POSE } from '../housePose';
import { planFootprints } from './planPerimeter';
import { disposePlanWalls, finishPlanWalls } from './planWalls';
import { useInteriorView } from '../InteriorInspection';
import { addExteriorCurtains, bedroomCurtains, moveBedroomCurtains } from './bedroomCurtains';
import { BedroomWindows } from './BedroomWindowSashes';
import { bedroomWindowScope, prepareBedroomWindows, disposeBedroomWindows } from './bedroomWindows';
import { fitSharedSpaces, sharedPresentation } from './sharedSpaces';
import { interiorGroup } from './roomViews';
import { laundryLoads, turnLaundryLoads } from './laundryDrums';
import { usePavilionInspection } from '../PavilionInspection';
import { FULL_SCENE_ACCESS, canExploreInteriorLayout, canViewSceneDevice } from '../sceneAccess';
import { createHouseExterior, disposeHouseDetail, HOUSE_DETAIL, updateHouseExterior } from './houseExterior';
import { disposeInteriors, fitInteriors, lightInteriors } from './interiorRooms';
import { readLightAppearance } from '../lightAppearance';
import { getDevice, getRoom } from '../data';
import { disposeRoomGeometry, isolateRoomGeometry, prepareExteriorOverview, disposeExteriorOverview } from './roomPrivacy';
import { requiresRoomIsolation, scopeSceneDeviceStates } from './scenePresentationAccess';
import { SceneModelLoader } from './SceneModelLoader';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { ACESFilmicToneMapping, Mesh, PCFSoftShadowMap } from 'three';
import { CameraRig } from './CameraRig';
import { CinematicStage } from './CinematicStage';
import { PropertyCompass, PropertyCompassProjection, type CompassMarkers } from './PropertyCompass';
import { Devices } from './Devices';
import { RoomDoors } from './RoomDoors';
import { PavilionBuilding } from './PavilionBuilding';
import { PavilionEnergyPaths } from './PavilionEnergyPaths';
import { canViewEnergyFlow } from '../energyAccess';
import { hideBakedRoomDoors } from './roomDoorPresentation';
import { HotspotLayout } from './HotspotLayout';
import { LowerFloor } from './LowerFloor';
import { hasGardenFacadeChanges } from './lowerLevel';
import { Landscape } from './Landscape';
import { MaterialEnvironment } from './MaterialEnvironment';
import { SceneLighting } from './SceneLighting';
import { SolarLightPools } from './SolarLightPools';
import { WeatherEffects } from './WeatherEffects';
import siteLayout from '../site-layout.json';
import { readDevice, UPPER_ELEVATION, type HouseSceneProps } from './types';
import { usePageMotion } from './usePageMotion';
import { useSceneFrameReady } from './useSceneFrameReady';
import { SceneScheduling } from './SceneScheduling';
import { LandscapeRenderer } from './LandscapeRenderer';
import { weatherPrecipitation } from './weatherGeometry';
import { RENDER_QUALITY, type RenderQualityTier } from './renderQuality';
import { landscapeCadence, landscapePlacementKey, landscapeTargets, landscapeShadowBounds, STUDIO_SHADOW_FLOOR } from './landscapeRendering';
import { canPresentCinematic } from './cinematicPresentation';
import { createCinematicTourFrame } from './cinematicTour';
import { CinematicAtmosphere } from './CinematicAtmosphere';
import { prepareCinematicMaterials } from './cinematicMaterials';
import { currentWeather } from '../environment/weatherPresentation';
import './scene.css';

type ModelProps = Pick<HouseSceneProps, 'view' | 'roomId' | 'access' | 'deviceStates' | 'reducedMotion' | 'onReady' | 'cinematic'>;

/** Load a faithful Blender export and animate its preserved washing-machine part. */
function HouseModel({ view, roomId, access = FULL_SCENE_ACCESS, deviceStates, reducedMotion, onReady, cinematic = false }: ModelProps) {
  const model = view === 'ground' || view === 'upper' ? view : 'exterior';
  const { scene } = useLoader(SceneModelLoader, model);
  const canAnimate = usePageMotion(reducedMotion);
  const privateRoomId = requiresRoomIsolation(access, view) ? roomId : '';
  const exteriorOnly = view === 'exterior' && (cinematic || !canExploreInteriorLayout(access));
  const room = getRoom(roomId);
  const furnishedFloor = view === 'ground' || view === 'upper' ? view
    : view === 'immersive' && !room.outdoor ? room.floor : null;
  // Connected rooms reuse their geometry while lenses and device scopes change.
  const furnishedGroup = view === 'immersive' ? interiorGroup(room.id) : undefined;
  const sashScope = model === 'exterior' && !exteriorOnly && !privateRoomId ? bedroomWindowScope(access) : '';
  const shared = sharedPresentation(view, room.id, access);
  const preparedScene = useMemo(() => {
    const copy = privateRoomId ? isolateRoomGeometry(scene, getRoom(privateRoomId), model === 'exterior')
      : exteriorOnly ? prepareExteriorOverview(scene) : scene.clone(true);
    // Replace the original presentation lawn only in the complete house view.
    const oldSite = copy.getObjectByName(siteLayout.runtime.replaceExistingGroup);
    if (model === 'exterior' && oldSite) oldSite.visible = false;
    hideBakedRoomDoors(copy);
    copy.traverse((node) => {
      if (node instanceof Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
    if (sashScope) prepareBedroomWindows(copy, sashScope);
    if (model === 'exterior' && !privateRoomId) copy.add(createHouseExterior(copy));
    if (furnishedFloor) fitInteriors(copy, model !== 'exterior', privateRoomId, furnishedFloor, furnishedGroup, shared === 'downstairs');
    fitSharedSpaces(copy, shared);
    if (model !== 'exterior') finishPlanWalls(copy, model, privateRoomId, scene);
    if (sashScope) addExteriorCurtains(copy, sashScope);
    return copy;
  }, [scene, model, exteriorOnly, privateRoomId, furnishedFloor, furnishedGroup, shared, sashScope]);
  useSceneFrameReady(preparedScene, onReady);

  useLayoutEffect(() => {
    const finish = prepareCinematicMaterials(preparedScene);
    return () => finish.dispose();
  }, [preparedScene]);

  useLayoutEffect(() => {
    lightInteriors(preparedScene, access, deviceStates);
    const exterior = preparedScene.getObjectByName(HOUSE_DETAIL);
    if (!exterior) return;
    const path = getDevice('grounds-light');
    updateHouseExterior(exterior, {
      arrival: path && canViewSceneDevice(access, path.id)
        ? readLightAppearance(path, readDevice(deviceStates, path.id)) : undefined,
      showEntryDevice: !exteriorOnly && canViewSceneDevice(access, 'entry-door'),
      showWindowDevice: !exteriorOnly && canViewSceneDevice(access, 'kitchen-window'),
    });
  }, [access, deviceStates, exteriorOnly, preparedScene]);

  useEffect(() => () => {
    if (model !== 'exterior') disposePlanWalls(preparedScene, model);
    disposeBedroomWindows(preparedScene);
    disposeInteriors(preparedScene);
    disposeHouseDetail(preparedScene.getObjectByName(HOUSE_DETAIL));
    if (privateRoomId) disposeRoomGeometry(preparedScene);
    if (exteriorOnly) disposeExteriorOverview(preparedScene);
  }, [preparedScene, privateRoomId, exteriorOnly, model]);

  const curtains = useMemo(() => bedroomCurtains(preparedScene), [preparedScene]);
  const loads = useMemo(() => laundryLoads(preparedScene, access), [preparedScene, access]);
  useFrame((_, delta) => {
    moveBedroomCurtains(curtains, access, deviceStates, delta, canAnimate.current && !cinematic);
    if (loads.length && canAnimate.current && !cinematic) turnLaundryLoads(loads, deviceStates, delta);
  });

  return <primitive object={preparedScene} />;
}

const landscapeFloor = landscapeShadowBounds();
const studioFloor = { position: [8, STUDIO_SHADOW_FLOOR, -8] as const, size: [200, 200] as const };

/** Render the furnished house with accessible hotspots and synchronized devices. */
export default function HouseScene({ suspended = false, ...props }: HouseSceneProps & { suspended?: boolean }) {
  const [qualityTier, setQualityTier] = useState<RenderQualityTier>('high');
  const quality = RENDER_QUALITY[qualityTier];
  const weather = currentWeather(props.environment, props.environment.now);
  const access = props.access ?? FULL_SCENE_ACCESS;
  const cinematic = canPresentCinematic(props.cinematic ?? false, access, props.reducedMotion, suspended);
  const view = cinematic ? 'exterior' : props.view;
  const tourFrame = useMemo(createCinematicTourFrame, []);
  const roomOnly = requiresRoomIsolation(access, view);
  const inspection = usePavilionInspection();
  const { suite } = useInteriorView();
  const lower = view === 'lower' || (view === 'immersive' && getRoom(props.roomId).floor === 'lower');
  const terrace = !roomOnly && view === 'immersive' && (lower || suite?.setting === 'outdoor' || Boolean(suite?.windowId));
  const pavilionRoom = view === 'immersive' && props.roomId === 'utility';
  const studio = pavilionRoom && Boolean(inspection);
  const showSite = !roomOnly && !studio && (view === 'exterior' || view === 'immersive');
  // Only use the articulated model when its facade can be seen. The tour retains the baked shell.
  const visibleStates = useMemo(() => scopeSceneDeviceStates(props.deviceStates, access), [props.deviceStates, access]);
  const liveLower = lower || (showSite && !cinematic && canExploreInteriorLayout(access)
    && (suite?.id === 'walkout' || (view === 'exterior' && hasGardenFacadeChanges(visibleStates))));
  const exteriorOnly = props.view === 'exterior' && !canExploreInteriorLayout(access);
  const isolated = roomOnly ? getRoom(props.roomId) : undefined;
  // Follow the same L-shaped boundary as the walls, without drawing a slab under neighbouring rooms.
  const slabs = !lower && isolated?.bounds && isolated.id !== 'utility'
    ? (view === 'ground' || view === 'upper' ? planFootprints(isolated) : [isolated.bounds]) : [];
  const slabHeight = view === 'immersive' && isolated?.floor === 'upper' ? UPPER_ELEVATION : 0;
  const landscape = view === 'exterior' && !cinematic;
  const shadowFloor = showSite ? landscapeFloor : studioFloor;
  const [hiddenFans, setHiddenFans] = useState<ReadonlySet<string>>();
  const cadence = landscape ? landscapeCadence(visibleStates, weather, hiddenFans) : 'normal';
  const targets = useMemo(() => cadence === 'normal' ? '' : landscapeTargets(visibleStates), [cadence, visibleStates]);
  // Outdoor navigation remembers the last plan tab. Its bookmarked floor is never the site's elevation.
  const sceneFloor = getRoom(props.roomId).outdoor ? 'ground' : props.floor;
  const visibleProps = { ...props, floor: sceneFloor, access, view, cinematic, deviceStates: visibleStates };
  // Reset animation history immediately on revocation instead of easing from a formerly visible reading.
  const presentationScope = `${access.deviceIds.join('|')}:${canExploreInteriorLayout(access)}`;
  const compassMarkers = useRef<CompassMarkers>({});
  const showCompass = !cinematic && !roomOnly && props.view === 'exterior';
  return <><Canvas className={`house-canvas ${view === 'immersive' ? 'is-immersive' : ''}`} shadows dpr={[1, quality.maxDpr]} camera={{ position: [28, 20, 16], fov: 42, near: 0.08, far: 500 }} gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping }} onCreated={({ gl }) => {
      gl.shadowMap.type = PCFSoftShadowMap;
      gl.domElement.tabIndex = 0;
      gl.domElement.setAttribute('role', 'img');
      gl.domElement.setAttribute('aria-label', 'Interactive furnished house. Drag to orbit, pinch or scroll to zoom. In immersive mode, drag or use arrow keys to look around.');
    }} fallback={null}>
      <SceneScheduling onQualityChange={setQualityTier} landscape={landscape} cadence={cadence}
        motionKey={`${presentationScope}:${props.daylight}:${weather?.cloudCover}:${targets}`}
        suspended={suspended} reducedMotion={props.reducedMotion} />
      <MaterialEnvironment />
      {landscape && !suspended && !props.reducedMotion && !(weather && weatherPrecipitation(weather).ratePerHour > 0)
        && <LandscapeRenderer key={`${presentationScope}:${landscapePlacementKey()}`}
          wind={Boolean(weather && weather.windSpeedKmh > 0)} onHiddenFans={setHiddenFans} />}
      <SceneLighting key={`lighting:${presentationScope}`} cinematic={cinematic} daylight={props.daylight} environment={props.environment} night={props.night} view={view} floor={sceneFloor} roomId={props.roomId} deviceStates={visibleStates} reducedMotion={props.reducedMotion} shadowMapSize={quality.shadowMapSize} />
      <CameraRig roomOnly={requiresRoomIsolation(access, props.view)} exteriorOnly={exteriorOnly} view={props.view} floor={sceneFloor} roomId={props.roomId} reducedMotion={props.reducedMotion} suspended={suspended} tourFrame={tourFrame} tourAllowed={cinematic} />
      {(cinematic || terrace) && <CinematicAtmosphere terrace={terrace} daylight={props.daylight} weather={weather} reducedMotion={props.reducedMotion} />}
      {!cinematic && !roomOnly && props.view !== 'immersive' && <CinematicStage exterior={props.view === 'exterior'} />}
      <PropertyCompassProjection markers={compassMarkers} enabled={showCompass} />
      <Suspense key={`model:${presentationScope}`} fallback={null}>
        <group name="house" visible={!studio} {...HOUSE_POSE}>
          {liveLower && <LowerFloor mode={view === 'lower' ? 'plan' : lower ? 'immersive' : 'site'} assignedRoom={roomOnly ? props.roomId : ''}
            onReady={lower ? props.onReady : undefined} deviceStates={visibleStates} reducedMotion={props.reducedMotion || suspended} />}
          {!lower && <HouseModel access={access} roomId={props.roomId} view={view} cinematic={cinematic} deviceStates={visibleStates} reducedMotion={props.reducedMotion} onReady={props.onReady} />}
          {!lower && !studio && !cinematic && <BedroomWindows {...visibleProps} />}
          {!lower && !studio && <RoomDoors {...visibleProps} />}
        </group>
        {!cinematic && !props.interactionDisabled && studio
          && canViewEnergyFlow(access) && props.pavilionEnergy !== undefined
          ? <PavilionEnergyPaths key={presentationScope} flow={props.pavilionEnergy} reducedMotion={props.reducedMotion} suspended={suspended} /> : null}
        <HotspotLayout active={!cinematic && !props.interactionDisabled} access={props.access} roomId={props.roomId} view={view}>
          {!cinematic && <Devices {...visibleProps} />}
          {(showSite || pavilionRoom) && <PavilionBuilding illuminate={pavilionRoom} access={access} deviceStates={visibleStates} reducedMotion={props.reducedMotion || suspended} />}
          {showSite && <Landscape {...visibleProps} liveLower={liveLower} allowInterior={canExploreInteriorLayout(access)} suspended={suspended} tourFrame={tourFrame} windSpeedKmh={weather?.windSpeedKmh ?? 0} windDirectionDeg={weather?.windDirectionDeg ?? 0} />}
        </HotspotLayout>
        {showSite && <SolarLightPools deviceStates={visibleStates} reducedMotion={props.reducedMotion} />}
        {!roomOnly && !studio && weather ? <WeatherEffects weather={weather} view={view} roomId={props.roomId} reducedMotion={props.reducedMotion} /> : null}
      </Suspense>
      {slabs.length > 0 && <group {...HOUSE_POSE}>
        {slabs.map(([left, right, back, front]) => <mesh key={back} position={[(left + right) / 2, slabHeight - 0.08, (back + front) / 2]} receiveShadow>
          <boxGeometry args={[right - left, 0.12, front - back]} /><meshStandardMaterial color="#b6aca0" roughness={0.7} />
        </mesh>)}
      </group>}
      {!studio && <mesh position={shadowFloor.position} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={shadowFloor.size} /><shadowMaterial color="#02080c" transparent opacity={0.42} depthWrite={false} /></mesh>}
    </Canvas>
    {showCompass && <PropertyCompass markers={compassMarkers} />}
    </>;
}

export type { HouseSceneProps } from './types';
