import { Layers } from 'lucide-react';
import { EstateCameras } from './EstateCameras';
import { isEstateCamera } from '../estateCameras';
import { deviceFrame, practicalLightPoint } from './devicePose';
import { onSuiteCeiling, showsSuiteMarker } from './suiteViews';
import { useInteriorView } from '../InteriorInspection';
import { showsPavilionMarker, usePavilionPresentation } from '../PavilionInspection';
import { isPavilionDevice, presentPavilionDevice } from './pavilionLayout';
import { FULL_SCENE_ACCESS, canExploreInteriorLayout, canViewSceneDevice } from '../sceneAccess';
import { createEntryFinish, disposeHouseDetail, keepEntryPart } from './houseExterior';
import { memo, useEffect, useMemo, useRef, type RefObject } from 'react';
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Group, MathUtils } from 'three';
import {
  DEVICES,
  getRoom,
  type DeviceDefinition,
} from '../data';
import { gasStatusTone } from '../gasSimulation';
import { hotspotPresentation } from '../hotspotPresentation';
import type { DeviceState } from '../state';
import { Hotspot } from './Hotspot';
import { DeviceEffects } from './DeviceEffects';
import {
  FIXTURE_LIBRARY,
  getDeviceFixtureGeometry,
  type FixtureGeometry,
  type FixturePart,
  type VectorTuple,
} from './deviceGeometry';
import { floorElevation, readDevice, type HouseSceneProps } from './types';
import { usePageMotion } from './usePageMotion';
import { openingFraction, shutterPose } from './deviceMotion';
import { abovePlanWall, sectionPose } from './planSection';
import { deviceHotspot } from './deviceHotspot';
import { PEDESTRIAN_GATE_ID } from '../pedestrianGate';
import { isBedroomTreatment } from '../bedroomTreatments';
import { BLINDS_GEOMETRY, getBlindsPose } from '../blinds';
import { readLightAppearance, type LightAppearance } from '../lightAppearance';
import { fanPreviewVelocity } from '../devicePreviewBehavior';

type DeviceProps = Pick<
  HouseSceneProps,
  | 'view'
  | 'floor'
  | 'roomId'
  | 'deviceStates'
  | 'selectedDevice'
  | 'quickDeviceId'
  | 'hotspotControlMode'
  | 'access'
  | 'reducedMotion'
  | 'onSelectDevice'
  | 'interactionDisabled'
>;
const SYMBOLS: Record<string, string> = {
  light: '✧',
  fan: '✣',
  tv: '▣',
  washer: '◉',
  dryer: '◉',
  ac: '❄',
  blinds: '▤',
  gate: '▥',
  garage: '▥',
  door: '▯',
  window: '⊞',
  speaker: '♫',
  solar: '☀',
  battery: '▰',
  generator: 'ϟ',
  energy: 'ϟ',
  water: '◒',
  'water-heater': '♨',
  smoke: '◌',
  'gas-meter': '◴',
  'gas-leak': '◇',
  air: '≈',
  sprinkler: '⤨',
  coffee: '☕',
  fridge: '▯',
  stove: '◉',
  dishwasher: '▤',
  microwave: '▣',
  vacuum: '◎',
};

/** Use the same dimensioned primitive and material description as the Blender source. */
function FixturePartMesh({
  part,
  state,
  light,
  indicatorColor,
  offset = [0, 0, 0],
}: {
  part: FixturePart;
  state: DeviceState;
  light?: LightAppearance;
  indicatorColor?: string;
  offset?: VectorTuple;
}) {
  const surface = FIXTURE_LIBRARY.materials[part.material];
  const glow = part.role === 'glow' || part.role === 'display';
  const color = glow
    ? state.on
      ? part.role === 'display'
        ? indicatorColor ?? '#a8d5bb'
        : light?.colorHex ?? '#ffe2ad'
      : '#44483f'
    : surface.color;
  const material = (
    <meshStandardMaterial
      color={color}
      roughness={surface.roughness}
      metalness={surface.metalness}
      transparent={(surface.opacity ?? 1) < 1}
      opacity={surface.opacity ?? 1}
      emissive={glow ? color : '#000000'}
      emissiveIntensity={
        glow && state.on
          ? (part.role === 'display'
              ? Math.max(0.18, state.level / 100)
              : (light?.brightness ?? state.level) / 100) * 1.35
          : 0
      }
      toneMapped={!glow}
      side={surface.opacity ? 2 : 0}
    />
  );
  const position: VectorTuple = [
    part.position[0] - offset[0],
    part.position[1] - offset[1],
    part.position[2] - offset[2],
  ];
  if (part.shape === 'box')
    return (
      <RoundedBox
        args={part.size}
        radius={Math.min(...part.size) * 0.12}
        smoothness={1}
        bevelSegments={1}
        position={position}
        rotation={part.rotation}
        castShadow={!glow}
        receiveShadow
      >
        {material}
      </RoundedBox>
    );
  return (
    <mesh
      position={position}
      rotation={part.rotation}
      scale={part.size}
      castShadow={!glow}
      receiveShadow
    >
      {part.shape === 'cylinder' ? (
        <cylinderGeometry args={[0.5, 0.5, 1, 20]} />
      ) : (
        <sphereGeometry args={[0.5, 16, 10]} />
      )}
      {material}
    </mesh>
  );
}

/** Apply opening poses to grouped parts without changing their catalog anchor. */
function MovingAssembly({
  parts,
  geometry,
  device,
  state,
  reducedMotion,
  canAnimate,
}: {
  parts: FixturePart[];
  geometry: FixtureGeometry;
  device: DeviceDefinition;
  state: DeviceState;
  reducedMotion: boolean;
  canAnimate: RefObject<boolean>;
}) {
  const blindBottom = useRef<Group>(null);
  const rotor = useRef<Group>(null);
  const cover = useRef<Group>(null);
  const door = useRef<Group>(null);
  const entryFinish = useMemo(() => device.id === 'entry-door' ? createEntryFinish() : undefined, [device.id]);
  useEffect(() => () => disposeHouseDetail(entryFinish), [entryFinish]);
  const window = useRef<Group>(null);
  const robot = useRef<Group>(null);
  const slats = useRef<Group>(null);
  const openness = useRef(state.level / 100);
  const speed = useRef(0);
  const elapsed = useRef(0);
  const pivot: VectorTuple = geometry.pivot ?? [
    0,
    device.dimensions[1] * 0.4,
    0,
  ];
  const groups = useMemo(
    () =>
      Object.fromEntries(
        [
          'rotor',
          'door',
          'window',
          'shutter',
          'robot',
          'slat',
          'blindBottom',
        ].map((role) => [role, parts.filter((part) => part.role === role && (!entryFinish || keepEntryPart(part)))]),
      ),
    [parts, entryFinish],
  );
  const light = device.kind === 'light' ? readLightAppearance(device, state) : undefined;
  const gasTone = gasStatusTone(device.kind, state);
  const indicatorColor = gasTone === 'alarm' ? '#ff7465' : gasTone === 'warning' || gasTone === 'closed' ? '#efd391' : undefined;
  const rotorVelocity = device.kind === 'fan' ? fanPreviewVelocity(device, state) : state.on ? state.level * 0.13 : 0;
  // Static fixtures need neither empty transform groups nor per-frame pose calculations.
  const movable = entryFinish || groups.door.length || groups.window.length || groups.shutter.length
    || groups.slat.length || groups.blindBottom.length || groups.rotor.length || groups.robot.length;
  useFrame((_, delta) => {
    if (!movable || document.hidden) return;
    const dt = Math.min(delta, 0.07);
    openness.current = reducedMotion
      ? state.level / 100
      : MathUtils.damp(openness.current, state.level / 100, 4, dt);
    const amount = openingFraction(openness.current * 100),
      height = device.dimensions[1];
    if (door.current) door.current.rotation.y = (-Math.PI / 2) * amount;
    if (window.current) window.current.rotation.x = (Math.PI / 3) * amount;
    if (cover.current) {
      const pose = shutterPose(height, amount);
      cover.current.scale.y = pose.scale;
      cover.current.position.y = pose.rise;
    }
    if (slats.current || blindBottom.current) {
      const pose = getBlindsPose(amount * 100);
      slats.current?.children.forEach((part, index) => {
        part.position.y =
          BLINDS_GEOMETRY.firstSlatHeight -
          device.position[1] +
          pose.firstOffset -
          index * pose.gap;
        part.rotation.x = pose.tilt;
      });
      if (blindBottom.current) {
        blindBottom.current.position.y = BLINDS_GEOMETRY.firstSlatHeight - device.position[1] + pose.bottomOffset;
      }
    }
    // Dock is a target pose, so it still applies immediately with reduced motion.
    if (robot.current && !state.on) {
      elapsed.current = 0;
      const remaining = reducedMotion ? 0 : Math.exp(-dt * 4);
      robot.current.position.multiplyScalar(remaining);
      robot.current.rotation.y *= remaining;
    }
    if (canAnimate.current && rotor.current) {
      speed.current = MathUtils.damp(
        speed.current,
        rotorVelocity,
        2,
        dt,
      );
      rotor.current.rotation.y += speed.current * dt;
    }
    if (canAnimate.current && robot.current && state.on) {
      elapsed.current += dt;
      robot.current.position.set(
        Math.sin(elapsed.current * 0.4) * 0.2,
        0,
        Math.cos(elapsed.current * 0.4) * 0.15 - 0.15,
      );
      robot.current.rotation.y = Math.sin(elapsed.current * 0.4) * 0.4;
    }
  });
  const partMesh = (part: FixturePart, offset?: VectorTuple) => (
    <FixturePartMesh
      key={`${part.role}:${parts.indexOf(part)}:${part.name}`}
      part={part}
      state={state}
      light={light}
      indicatorColor={indicatorColor}
      offset={offset}
    />
  );
  return (
    <>
      {parts
        .filter((part) => part.role === 'static' || part.role === 'glow' || part.role === 'display')
        .map((part) => partMesh(part))}
      {groups.rotor.length > 0 && (
        <group ref={rotor} position={pivot} name={device.kind === 'fan' ? `fan-rotor:${device.id}` : undefined}>
          {groups.rotor.map((part) => partMesh(part, pivot))}
        </group>
      )}
      {(entryFinish || groups.door.length > 0) && (
        <group ref={door}>
          {entryFinish && <primitive object={entryFinish} />}
          {groups.door.map((part) => partMesh(part, [0, 0, 0]))}
        </group>
      )}
      {groups.window.length > 0 && (
        <group ref={window} position={[0, device.dimensions[1], 0]}>
          {groups.window.map((part) =>
            partMesh(part, [0, device.dimensions[1], 0]),
          )}
        </group>
      )}
      {groups.shutter.length > 0 && (
        <group ref={cover}>{groups.shutter.map((part) => partMesh(part))}</group>
      )}
      {groups.robot.length > 0 && (
        <group ref={robot}>{groups.robot.map((part) => partMesh(part))}</group>
      )}
      {groups.slat.length > 0 && (
        <group ref={slats}>
          {groups.slat.map((part) => (
            <group
              key={`${part.role}:${parts.indexOf(part)}:${part.name}`}
              position={[0, part.position[1], 0]}
            >
              {partMesh({ ...part, rotation: [0, 0, 0] }, [
                0,
                part.position[1],
                0,
              ])}
            </group>
          ))}
        </group>
      )}
      {groups.blindBottom.length > 0 && (
        <group ref={blindBottom} name="blind-bottom">
          {groups.blindBottom.map((part) =>
            partMesh(part, [0, part.position[1], 0]),
          )}
        </group>
      )}
    </>
  );
}

/** Memoize fixture shells so one control update does not rebuild every device subtree. */
export const Fixture = memo(function Fixture({
  device,
  cutaway = false,
  state,
  reducedMotion,
  onSelectDevice,
  canAnimate,
  interactionDisabled = false,
}: {
  device: DeviceDefinition;
  state: DeviceState;
  reducedMotion: boolean;
  onSelectDevice: (id: string) => void;
  canAnimate: RefObject<boolean>;
  interactionDisabled?: boolean;
  cutaway?: boolean;
}) {
  const pose = cutaway ? sectionPose(device) : undefined;
  const geometry = getDeviceFixtureGeometry(device);
  const parts = useMemo(
    () => geometry?.parts.filter((part) => device.templateDeviceId || device.roomId.startsWith('lower-') || part.role !== 'static') ?? [],
    [geometry, device.templateDeviceId, device.roomId],
  );
  return (
    <group
      position={pose?.position ?? device.position}
      scale={pose?.scale ?? 1}
      rotation={device.rotation}
      onClick={interactionDisabled ? undefined : (event) => {
        event.stopPropagation();
        onSelectDevice(device.id);
      }}
    >
      {geometry && parts.length > 0 && (
        <MovingAssembly
          parts={parts}
          geometry={geometry}
          device={device}
          state={state}
          reducedMotion={reducedMotion}
          canAnimate={canAnimate}
        />
      )}
      <DeviceEffects
        device={device}
        state={state}
        reducedMotion={reducedMotion}
        canAnimate={canAnimate}
      />
    </group>
  );
});

/** Keep compact markers recognizable and match the layer symbol used by the film controls. */
function hotspotSymbol(device: DeviceDefinition) {
  if (device.kind === 'privacy-glass') return <Layers size="1.12em" strokeWidth={1.7} aria-hidden="true" />;
  if (device.kind === 'camera') {
    return <svg width="1.12em" height="1.12em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3 5 4-2 14 6-4 7-14-6zM18 14l2 1 2-4-2-1M10 13l-2 5H3M3 15v6" />
    </svg>;
  }
  if (device.id === PEDESTRIAN_GATE_ID) {
    return <svg width="1.15em" height="1.15em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="14" cy="4" r="1.85" />
      <path d="m6 12 1-3 5-2 3.2 4 3.3 1M12 7l-2 7 4 2.8 1.6 5M10 14l-1.6 4.5L5 21" />
    </svg>;
  }
  return device.model === 'curtains' ? '◫' : SYMBOLS[device.kind] ?? '◉';
}

/** Limit projected controls to the chosen room, keeping dense bedroom plans usable. */
export function Devices({
  view,
  floor,
  roomId,
  deviceStates,
  selectedDevice,
  quickDeviceId,
  hotspotControlMode = 'quick',
  interactionDisabled = false,
  access = FULL_SCENE_ACCESS,
  reducedMotion,
  onSelectDevice,
}: DeviceProps) {
  const canAnimate = usePageMotion(reducedMotion);
  const { inspection, pose } = usePavilionPresentation();
  const { markers, suite } = useInteriorView();
  /** Keep a real shutter visible behind its controls while preserving its current position. */
  function inspectDevice(id: string) {
    if (id === 'utility-shutter') inspection?.showExterior();
    onSelectDevice(id);
  }

  const full = view === 'exterior' || view === 'immersive';
  const visible = DEVICES.filter((device) => {
    const room = getRoom(device.roomId);
    if (!canViewSceneDevice(access, device.id) || (inspection && device.roomId !== roomId)) return false;
    if (view === 'exterior' && !canExploreInteriorLayout(access) && !room.outdoor) return false;
    if (!canExploreInteriorLayout(access) && !full) return device.roomId === roomId;
    if (view === 'immersive' && getRoom(roomId).floor === 'lower') {
      return room.floor === 'lower' && (canExploreInteriorLayout(access) || device.roomId === roomId);
    }
    // Distant furnishings are already baked into the site. Keep their electronics out of other rooms.
    if (full && room.floor === 'lower' && suite?.id !== 'walkout') return false;
    return full || (!room.outdoor && room.floor === floor);
  });
  // Reserve one of the three room lights for the pavilion's generator bay when its ceiling group is on.
  const pavilionFillActive = roomId === 'utility' && view === 'immersive'
    && canViewSceneDevice(access, 'utility-light') && deviceStates['utility-light']?.on === true;
  // Prefer the adjusted fixture, then the pavilion's ceiling group, within the shared light budget.
  const practical = DEVICES.filter(
    (device) =>
      canViewSceneDevice(access, device.id) && device.roomId === roomId &&
      device.kind === 'light' &&
      device.model !== 'solar-streetlight' &&
      deviceStates[device.id]?.on,
  ).sort((left, right) =>
    (Number(right.id === selectedDevice) * 2 + Number(pavilionFillActive && right.id === 'utility-light'))
    - (Number(left.id === selectedDevice) * 2 + Number(pavilionFillActive && left.id === 'utility-light')))
    .slice(0, pavilionFillActive ? 2 : 3);
  return (
    <>
      {full && !inspection && floor !== 'lower' && <EstateCameras access={access} deviceStates={deviceStates}
        onSelectDevice={onSelectDevice} interactionDisabled={interactionDisabled} />}
      {visible.map((definition) => {
        const device = presentPavilionDevice(definition, pose);
        const room = getRoom(device.roomId);
        const elevation = full ? floorElevation(room.floor) : 0;
        const { position: [x, y, z], rotation } = deviceFrame(device);
        const usesOwnAssembly = isEstateCamera(device.id) || device.id === PEDESTRIAN_GATE_ID
          || isPavilionDevice(device.id) || isBedroomTreatment(device.id);
        const state = readDevice(deviceStates, device.id);
        const hotspot = hotspotPresentation(device, state);
        const showHotspot =
          markers && !interactionDisabled && device.roomId === roomId && device.id !== 'entry-gate'
          && showsPavilionMarker(inspection, device.id) && showsSuiteMarker(suite, device.id);
        return (
          <group key={device.id} name="scene-fixture" position={[x, y + elevation, z]} rotation={rotation}>
            {!usesOwnAssembly && (full || (!onSuiteCeiling(device.id) && !abovePlanWall(device))) && <Fixture
              cutaway={!full}
              device={device}
              state={state}
              reducedMotion={reducedMotion}
              onSelectDevice={onSelectDevice}
              canAnimate={canAnimate}
              interactionDisabled={interactionDisabled}
            />}
            {showHotspot && (
              <Hotspot
                id={device.id}
                label={device.name}
                icon={hotspotSymbol(device)}
                position={deviceHotspot(device, view, access, suite)}
                on={hotspot.active}
                monitoring={hotspot.monitoring}
                stateLabel={hotspot.stateLabel}
                tone={hotspot.tone}
                selected={selectedDevice === device.id}
                expanded={quickDeviceId === device.id}
                controlMode={hotspotControlMode}
                onSelect={inspectDevice}
              />
            )}
          </group>
        );
      })}
      {practical.map((definition) => {
        const device = presentPavilionDevice(definition, pose);
        const room = getRoom(device.roomId);
        const y = full ? floorElevation(room.floor) : 0;
        const light = readLightAppearance(device, readDevice(deviceStates, device.id));
        // A low lantern needs a shorter, softer pool than a ceiling fixture at the same setting.
        const bollard = device.model === 'bollard';
        return (
          <pointLight
            key={device.id}
            position={practicalLightPoint(device, y)}
            color={light.colorHex}
            intensity={light.brightness * (bollard ? 0.045 : 0.13)}
            distance={bollard || device.model === 'table-lamp' ? 2.5 : 6}
            decay={2}
          />
        );
      })}
    </>
  );
}
