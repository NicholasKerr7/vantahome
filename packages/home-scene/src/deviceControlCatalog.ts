import { gateSafetyCapabilities, gateSafetyDefaults, gateSafetyStoredFields } from './gateSafetyCatalog';
import { fireCapabilities, fireDefaults, fireStoredFields } from './fireSafetyCatalog';
import { gasCapabilities, gasDefaults, gasStoredFields } from './gasDeviceCatalog';
import type { ControlGroup, DeviceActionOperation, DeviceCapability, DeviceKind } from './deviceCapabilities';
import type { SettingValue } from './simulationTypes';

/** Keep extra controls typed and separate from the generated original capability export. */
function range(kind: DeviceKind, field: string, label: string, min: number, max: number, unit?: string, group: ControlGroup = 'controls', step = 1): DeviceCapability {
  return { id: `${kind}-${field}`, type: 'range', field, label, min, max, step, unit, group };
}

/** Give enum controls only the explicitly supported local values. */
function choice(kind: DeviceKind, field: string, label: string, values: readonly (string | [string, string])[], group: ControlGroup = 'modes'): DeviceCapability {
  return { id: `${kind}-${field}`, type: 'enum', field, label, group, options: values.map((value) => typeof value === 'string' ? { label: value, value } : { label: value[0], value: value[1] }) };
}

/** Build switches whose labels remain meaningful outside the original screen. */
function toggle(kind: DeviceKind, field: string, label: string, group: ControlGroup = 'modes'): DeviceCapability {
  return { id: `${kind}-${field}`, type: 'toggle', field, label, group };
}

/** Expose a reading without allowing a control to overwrite it. */
function stat(kind: DeviceKind, field: string, label: string, unit?: string): DeviceCapability {
  return { id: `${kind}-${field}`, type: 'stat', field, label, unit, group: 'status' };
}

/** Catalog actions carry bounded local patches or an explicit simulation operation. */
function action(kind: DeviceKind, id: string, label: string, patch: Record<string, SettingValue> = {}, operation?: DeviceActionOperation): DeviceCapability {
  return { id: `${kind}-${id}`, type: 'action', label, group: 'controls', patch, ...(operation ? { operation } : {}) };
}

/** Reuse the same honest, local playback controls for the TV and speaker previews. */
function mediaControls(kind: 'tv' | 'speaker'): DeviceCapability[] {
  return [
    action(kind, 'play-pause', 'Play / pause preview', {}, { type: 'media', command: 'play-pause' }),
    ...(['rewind', 'forward', 'previous', 'next'] as const).map((command) => action(kind, command, `${command[0].toUpperCase()}${command.slice(1)} preview`, {}, { type: 'media', command })),
    stat(kind, 'playbackState', 'Preview playback'), stat(kind, 'playbackPositionSec', 'Preview position', 's'), stat(kind, 'trackIndex', 'Preview track'),
  ];
}

/** Cycle actions record accepted activity while preserving static samples and saved programs. */
function cycleControls(kind: 'washer' | 'dryer' | 'dishwasher'): DeviceCapability[] {
  const activityField = kind === 'dishwasher' ? 'dishwasherActivity' : 'laundryActivity';
  return [
    action(kind, 'start', 'Start', { isOn: true, [activityField]: 'running' }),
    action(kind, 'pause', 'Pause', { isOn: false, [activityField]: 'paused' }),
    action(kind, 'stop', 'Stop', { isOn: false, [activityField]: 'stopped' }),
    stat(kind, activityField, 'Preview activity'),
  ];
}

/** Cover commands share the same position reducer as their percentage slider. */
function coverControls(kind: 'gate' | 'garage' | 'door' | 'window' | 'blinds'): DeviceCapability[] {
  return [action(kind, 'command-open', 'Open', { openPercent: 100 }), action(kind, 'command-close', 'Close', { openPercent: 0 })];
}

/** Fixture position steps use current accepted state and do not add gate or lock behavior. */
function openingControls(kind: 'garage' | 'door' | 'window'): DeviceCapability[] {
  return [
    ...coverControls(kind),
    action(kind, 'position-up', 'Open 5% more', {}, { type: 'increment', field: 'openPercent', delta: 5 }),
    action(kind, 'position-down', 'Close 5% more', {}, { type: 'increment', field: 'openPercent', delta: -5 }),
  ];
}

/** Keep the controller swatches and validated color selector on the same palette. */
export const LIGHT_COLOR_PRESETS = [
  { label: 'Amber', value: '#FFD166' }, { label: 'Ice', value: '#A0E9FF' },
  { label: 'Rose', value: '#FF9AA2' }, { label: 'Lavender', value: '#B69CFF' },
  { label: 'Mint', value: '#A5FF9B' }, { label: 'White', value: '#FFFFFF' },
] as const;

/** Shared manual white choices retain the original catalog's four temperatures. */
export const LIGHT_WHITE_PRESETS = [
  { label: 'Warm', value: 2400 }, { label: 'Soft', value: 3000 },
  { label: 'Neutral', value: 4000 }, { label: 'Daylight', value: 5200 },
] as const;

/** Share the allowlisted local TV sources with both remote interfaces. */
export const TV_SOURCE_OPTIONS = ['Live TV', 'Guide', 'YouTube', 'Netflix', 'Settings', 'Home'] as const;

// These fields are the extra controls authored directly in the original detail screens.
export const supplementalCapabilities: Partial<Record<DeviceKind, DeviceCapability[]>> = {
  // The film has two distinct electrical states, independent of the underlying opening.
  'privacy-glass': [
    action('privacy-glass', 'frost', 'Frost glass', { isOn: false }),
    action('privacy-glass', 'clear', 'Clear glass', { isOn: true }),
  ],
  ...gasCapabilities,
  light: [
    choice('light', 'color', 'Color', LIGHT_COLOR_PRESETS.map(({ label, value }): [string, string] => [label, value]), 'controls'),
    action('light', 'brightness-up', 'Brighter', {}, { type: 'increment', field: 'brightness', delta: 5 }),
    action('light', 'brightness-down', 'Dimmer', {}, { type: 'increment', field: 'brightness', delta: -5 }),
    action('light', 'mode-white', 'White light', { lightColorMode: 'temperature', lightEffect: 'none' }),
    action('light', 'mode-color', 'Color light', { lightColorMode: 'color', lightEffect: 'none' }),
    range('light', 'colorTempK', 'White temperature', 2000, 6500, 'K', 'controls', 100),
    choice('light', 'lightColorMode', 'Color mode', [['Color', 'color'], ['White temperature', 'temperature']]),
    choice('light', 'lightEffect', 'Effect preview', [['None', 'none'], ['Focus', 'focus'], ['Relax', 'relax'], ['Sunset', 'sunset'], ['Party', 'party']]),
    toggle('light', 'adaptiveLighting', 'Adaptive lighting'), toggle('light', 'motionBoost', 'Motion boost'), toggle('light', 'nightShift', 'Night shift'),
    range('light', 'autoOffMin', 'Auto-off preference', 0, 120, 'min', 'schedule'),
    action('light', 'scene-warm', 'Warm scene', { isOn: true, brightness: 60, color: '#FFD166', lightColorMode: 'color', lightEffect: 'none' }),
    action('light', 'scene-cool', 'Cool scene', { isOn: true, brightness: 70, color: '#A0E9FF', lightColorMode: 'color', lightEffect: 'none' }),
    action('light', 'scene-focus', 'Focus scene', { isOn: true, brightness: 80, color: '#FFFFFF', lightColorMode: 'color', lightEffect: 'none' }),
    ...LIGHT_WHITE_PRESETS.map(({ label, value }) => action('light', `white-${value}`, label === 'Daylight' ? label : `${label} white`, { isOn: true, colorTempK: value, lightColorMode: 'temperature', lightEffect: 'none' })),
  ],
  tv: [
    choice('tv', 'source', 'Preview source', TV_SOURCE_OPTIONS, 'controls'),
    action('tv', 'volume-up', 'Volume +', {}, { type: 'increment', field: 'volume', delta: 5 }),
    action('tv', 'volume-down', 'Volume −', {}, { type: 'increment', field: 'volume', delta: -5 }),
    range('tv', 'channel', 'Preview channel', 1, 999),
    action('tv', 'channel-up', 'Channel +', {}, { type: 'increment', field: 'channel', delta: 1 }),
    action('tv', 'channel-down', 'Channel −', {}, { type: 'increment', field: 'channel', delta: -1 }),
    ...(['Guide', 'YouTube', 'Netflix', 'Settings'] as const).map((source) => action('tv', `source-${source.toLowerCase()}`, `${source} preview`, { isOn: true, source })),
    ...(['up', 'left', 'select', 'right', 'down', 'home', 'back'] as const).map((direction) => action('tv', `remote-${direction}`, direction === 'select' ? 'OK' : `${direction[0].toUpperCase()}${direction.slice(1)}`, {}, { type: 'navigate', direction })),
    ...mediaControls('tv'), stat('tv', 'remoteFocus', 'Preview focused tile'), stat('tv', 'remoteSelection', 'Preview selected tile'), stat('tv', 'remoteAction', 'Last remote input'),
  ],
  ac: [
    range('ac', 'acFanSpeed', 'Fan speed', 0, 100, '%'),
    action('ac', 'temperature-up', 'Temperature +', {}, { type: 'increment', field: 'tempC', delta: 1 }),
    action('ac', 'temperature-down', 'Temperature −', {}, { type: 'increment', field: 'tempC', delta: -1 }),
    action('ac', 'fan-up', 'Fan +', {}, { type: 'increment', field: 'acFanSpeed', delta: 10 }),
    action('ac', 'fan-down', 'Fan −', {}, { type: 'increment', field: 'acFanSpeed', delta: -10 }),
    action('ac', 'preset-normal', 'Normal airflow', { acEcoMode: false, acTurboMode: false, acQuietMode: false }),
    choice('ac', 'acSwingMode', 'Swing', [['Off', 'off'], ['Vertical', 'vertical'], ['Horizontal', 'horizontal'], ['Both', 'both']]),
    toggle('ac', 'acEcoMode', 'Eco airflow preview'), toggle('ac', 'acTurboMode', 'Turbo airflow preview'), toggle('ac', 'acQuietMode', 'Quiet airflow preview'),
    range('ac', 'acTargetHumidity', 'Target humidity', 30, 60, '%'), stat('ac', 'acFilterLife', 'Filter life', '%'),
  ],
  fan: [
    action('fan', 'speed-up', 'Speed +', {}, { type: 'increment', field: 'speed', delta: 10 }),
    action('fan', 'speed-down', 'Speed −', {}, { type: 'increment', field: 'speed', delta: -10 }),
    action('fan', 'breeze', 'Breeze', { isOn: true, speed: 35 }), action('fan', 'standard', 'Standard', { isOn: true, speed: 60 }), action('fan', 'turbo', 'Turbo', { isOn: true, speed: 90 }),
    toggle('fan', 'fanOscillation', 'Oscillation'), choice('fan', 'fanDirection', 'Direction', [['Forward', 'forward'], ['Reverse', 'reverse']]),
    toggle('fan', 'fanLightOn', 'Integrated light'), toggle('fan', 'fanAutoMode', 'Auto mode'), toggle('fan', 'fanSleepMode', 'Sleep speed preview'),
    range('fan', 'fanTimerMin', 'Timer preference', 0, 240, 'min', 'schedule'),
  ],
  washer: cycleControls('washer'),
  dryer: cycleControls('dryer'),
  dishwasher: cycleControls('dishwasher'),
  fridge: [
    { ...action('fridge', 'temperature-up', 'Fridge target +', {}, { type: 'increment', field: 'tempC', delta: 1 }), configurationOnly: true },
    { ...action('fridge', 'temperature-down', 'Fridge target −', {}, { type: 'increment', field: 'tempC', delta: -1 }), configurationOnly: true },
    { ...action('fridge', 'freezer-up', 'Freezer target +', {}, { type: 'increment', field: 'freezerTempC', delta: 1 }), configurationOnly: true },
    { ...action('fridge', 'freezer-down', 'Freezer target −', {}, { type: 'increment', field: 'freezerTempC', delta: -1 }), configurationOnly: true },
    range('fridge', 'freezerTempC', 'Freezer temperature', -24, -12, '°C'),
    choice('fridge', 'fridgeMode', 'Mode', [['Eco', 'eco'], ['Normal', 'normal'], ['Boost', 'boost'], ['Vacation', 'vacation']]),
    toggle('fridge', 'fridgeQuickCool', 'Quick cool'), toggle('fridge', 'fridgeQuickFreeze', 'Quick freeze'), toggle('fridge', 'fridgeIceMaker', 'Ice maker'),
    toggle('fridge', 'fridgeDoorAlarm', 'Door alarm'), toggle('fridge', 'fridgeEnergySaver', 'Energy saver'),
    range('fridge', 'fridgeHumidity', 'Humidity target', 30, 70, '%'), stat('fridge', 'fridgeDoorOpen', 'Door open'), stat('fridge', 'fridgeFilterLife', 'Filter life', '%'),
  ],
  coffee: [
    { ...action('coffee', 'cups-up', 'Cups +', {}, { type: 'increment', field: 'coffeeCupCount', delta: 1 }), configurationOnly: true },
    { ...action('coffee', 'cups-down', 'Cups −', {}, { type: 'increment', field: 'coffeeCupCount', delta: -1 }), configurationOnly: true },
    range('coffee', 'coffeeCupCount', 'Cups', 1, 6), range('coffee', 'coffeeTempC', 'Brew temperature', 80, 98, '°C'),
    range('coffee', 'coffeeKeepWarmMin', 'Keep-warm preference', 0, 60, 'min', 'schedule'),
    toggle('coffee', 'coffeeGrinder', 'Grinder'), toggle('coffee', 'coffeeMilkFrother', 'Milk frother'),
    choice('coffee', 'coffeeAutoBrewTime', 'Auto-brew preference', ['06:30', '07:00', '07:30', '08:00'], 'schedule'),
    stat('coffee', 'coffeeBeanLevel', 'Beans', '%'), stat('coffee', 'coffeeDescaleNeeded', 'Descaling needed'),
  ],
  vacuum: [
    action('vacuum', 'pause', 'Pause cleaning', { isOn: false, status: 'paused' }),
    { ...action('vacuum', 'suction-up', 'Suction +', {}, { type: 'increment', field: 'vacuumSuction', delta: 10 }), configurationOnly: true },
    { ...action('vacuum', 'suction-down', 'Suction −', {}, { type: 'increment', field: 'vacuumSuction', delta: -10 }), configurationOnly: true },
    choice('vacuum', 'vacuumMode', 'Cleaning mode', [['Auto', 'auto'], ['Spot', 'spot'], ['Edge', 'edge'], ['Room', 'room']]),
    range('vacuum', 'vacuumSuction', 'Suction', 0, 100, '%'), toggle('vacuum', 'vacuumMop', 'Mop'), toggle('vacuum', 'vacuumQuietMode', 'Quiet mode'),
    stat('vacuum', 'vacuumBinFull', 'Bin full'), stat('vacuum', 'vacuumBrushDirty', 'Brush needs cleaning'), stat('vacuum', 'vacuumFilterLife', 'Filter life', '%'),
    stat('vacuum', 'vacuumAreaM2', 'Sample cleaned area', 'm²'), stat('vacuum', 'vacuumRuntimeMin', 'Sample runtime', 'min'),
  ],
  gate: [...coverControls('gate'), ...gateSafetyCapabilities, toggle('gate', 'autoOpenEnabled', 'Auto-open preference')],
  garage: openingControls('garage'), door: openingControls('door'),
  blinds: [
    ...coverControls('blinds'),
    action('blinds', 'position-up', 'Raise 5%', {}, { type: 'increment', field: 'openPercent', delta: 5 }),
    action('blinds', 'position-down', 'Lower 5%', {}, { type: 'increment', field: 'openPercent', delta: -5 }),
  ],
  window: [...openingControls('window'), action('window', 'vent', 'Vent', { openPercent: 25 })],
  stove: [
    ...(['heat', 'timer'] as const).flatMap((control) => ([-1, 1] as const).map((direction) => ({
      ...action('stove', `${control}-${direction > 0 ? 'up' : 'down'}`, `${control === 'heat' ? 'Heat' : 'Timer'} ${direction > 0 ? '+' : '−'}`, {},
        { type: 'increment', field: control === 'heat' ? 'burnerLevel' : 'stoveTimerMin', delta: direction * (control === 'heat' ? 1 : 5) }),
      configurationOnly: true,
    }))),
  ],
  microwave: [
    { ...action('microwave', 'power-up', 'Power +', {}, { type: 'increment', field: 'microwavePower', delta: 1 }), configurationOnly: true },
    { ...action('microwave', 'power-down', 'Power −', {}, { type: 'increment', field: 'microwavePower', delta: -1 }), configurationOnly: true },
    ...([30, 60, 120] as const).map((delta) => action('microwave', `add-${delta}`, `+${delta < 60 ? `${delta}s` : `${delta / 60}m`}`, {}, { type: 'increment', field: 'timeRemainingSec', delta })),
  ],
  camera: [
    action('camera', 'snapshot', 'Simulate snapshot', { cameraPreviewEvent: 'Simulated snapshot' }),
    action('camera', 'known-visitor', 'Simulate known visitor', { cameraPreviewEvent: 'Known visitor preview' }),
    action('camera', 'unknown-visitor', 'Simulate unknown visitor', { cameraPreviewEvent: 'Unknown visitor preview' }),
    stat('camera', 'cameraPreviewEvent', 'Local preview event'),
  ],
  energy: [
    action('energy', 'outage', 'Simulate grid outage', { gridAvailable: false }), action('energy', 'restore-grid', 'Restore sample grid', { gridAvailable: true }),
  ],
  water: [
    action('water', 'budget-up', 'Usage budget +', {}, { type: 'increment', field: 'waterBudgetL', delta: 20 }),
    action('water', 'budget-down', 'Usage budget −', {}, { type: 'increment', field: 'waterBudgetL', delta: -20 }),
  ],
  sprinkler: [
    { ...action('sprinkler', 'duration-up', 'Duration +', {}, { type: 'increment', field: 'durationMin', delta: 5 }), configurationOnly: true },
    { ...action('sprinkler', 'duration-down', 'Duration −', {}, { type: 'increment', field: 'durationMin', delta: -5 }), configurationOnly: true },
  ],
  'water-heater': [
    { ...action('water-heater', 'temperature-up', 'Target temperature +', {}, { type: 'increment', field: 'tempC', delta: 1 }), configurationOnly: true },
    { ...action('water-heater', 'temperature-down', 'Target temperature −', {}, { type: 'increment', field: 'tempC', delta: -1 }), configurationOnly: true },
    choice('water-heater', 'waterHeaterType', 'Heater type', [['Electric tank', 'electric-tank'], ['Gas tank', 'gas-tank'], ['Heat pump', 'heat-pump'], ['Tankless', 'tankless']]),
  ],
  air: [
    range('air', 'airAlertAqi', 'AQI alert threshold', 50, 200), range('air', 'airAlertCo2', 'CO₂ alert threshold', 600, 2000, 'ppm'),
    range('air', 'airAlertPm25', 'PM2.5 alert threshold', 10, 120, 'µg/m³'), range('air', 'airAlertPm10', 'PM10 alert threshold', 20, 160, 'µg/m³'),
    range('air', 'airAlertVoc', 'VOC alert threshold', 80, 800, 'ppb'), range('air', 'airAlertPollen', 'Pollen alert threshold', 1, 5),
  ],
  speaker: [
    ...mediaControls('speaker'),
    action('speaker', 'volume-up', 'Volume up', {}, { type: 'increment', field: 'volume', delta: 5 }),
    action('speaker', 'volume-down', 'Volume down', {}, { type: 'increment', field: 'volume', delta: -5 }),
  ],
  smoke: [...fireCapabilities.smoke,
    choice('smoke', 'smokeSensorStatus', 'Sample sensor status', [['OK', 'ok'], ['Warning', 'warning'], ['Error', 'error']]),
    stat('smoke', 'smokeSilenced', 'Preview silenced'), stat('smoke', 'coDetected', 'Sample CO alarm'),
  ],
};

const scheduledKinds: readonly DeviceKind[] = ['light', 'ac', 'fan', 'tv', 'coffee', 'vacuum', 'washer', 'dryer', 'dishwasher', 'water-heater', 'sprinkler', 'blinds', 'gate', 'garage', 'window', 'door', 'speaker'];

/** A single bounded schedule preference avoids pretending to run a background automation. */
export function scheduleCapabilities(kind: DeviceKind): DeviceCapability[] {
  if (!scheduledKinds.includes(kind)) return [];
  return [
    toggle(kind, 'scheduleEnabled', 'Save schedule preference', 'schedule'),
    range(kind, 'scheduleHour', 'Hour (24-hour)', 0, 23, undefined, 'schedule'),
    range(kind, 'scheduleMinute', 'Minute', 0, 59, undefined, 'schedule'),
    choice(kind, 'scheduleDays', 'Days', [['Every day', 'daily'], ['Weekdays', 'weekdays'], ['Weekends', 'weekends'], ['Monday', 'monday'], ['Tuesday', 'tuesday'], ['Wednesday', 'wednesday'], ['Thursday', 'thursday'], ['Friday', 'friday'], ['Saturday', 'saturday'], ['Sunday', 'sunday']], 'schedule'),
  ];
}

const playbackDefaults = { playbackState: 'stopped', playbackPositionSec: 0, trackIndex: 1 };
const scheduleDefaults = Object.fromEntries(scheduledKinds.map((kind) => [kind, { scheduleEnabled: false, scheduleHour: 7, scheduleMinute: 0, scheduleDays: 'daily' }])) as Partial<Record<DeviceKind, Record<string, SettingValue>>>;
const customDefaults: Partial<Record<DeviceKind, Record<string, SettingValue>>> = {
  ...gasDefaults,
  light: { color: '#FFD166', colorTempK: 3200, lightColorMode: 'color', lightEffect: 'none', adaptiveLighting: false, motionBoost: false, nightShift: false, autoOffMin: 0 },
  tv: { source: 'Live TV', channel: 1, ...playbackDefaults, remoteFocus: 5, remoteSelection: 0, remoteAction: 'none' },
  ac: { acFanSpeed: 60, acSwingMode: 'both', acEcoMode: false, acTurboMode: false, acQuietMode: false, acTargetHumidity: 45, acFilterLife: 100 },
  fan: { fanOscillation: true, fanDirection: 'forward', fanLightOn: true, fanAutoMode: false, fanSleepMode: false, fanTimerMin: 0 },
  fridge: { freezerTempC: -18, fridgeMode: 'normal', fridgeQuickCool: false, fridgeQuickFreeze: false, fridgeIceMaker: true, fridgeDoorAlarm: true, fridgeEnergySaver: true, fridgeHumidity: 50, fridgeDoorOpen: false, fridgeFilterLife: 100 },
  coffee: { coffeeCupCount: 2, coffeeTempC: 92, coffeeKeepWarmMin: 20, coffeeGrinder: true, coffeeMilkFrother: false, coffeeAutoBrewTime: '07:00', coffeeBeanLevel: 55, coffeeDescaleNeeded: false },
  vacuum: { vacuumMode: 'auto', vacuumSuction: 70, vacuumMop: false, vacuumQuietMode: false, vacuumBinFull: false, vacuumBrushDirty: false, vacuumFilterLife: 100, vacuumAreaM2: 0, vacuumRuntimeMin: 0 },
  gate: { autoOpenEnabled: false, ...gateSafetyDefaults }, camera: { cameraPreviewEvent: 'No preview events' },
  'water-heater': { waterHeaterType: 'electric-tank' },
  air: { airAlertAqi: 100, airAlertCo2: 1200, airAlertPm25: 35, airAlertPm10: 50, airAlertVoc: 300, airAlertPollen: 3 },
  speaker: playbackDefaults, smoke: { ...fireDefaults.smoke, smokeSensorStatus: 'ok' },
};
export const supplementalDefaults = Object.fromEntries([...new Set([...Object.keys(scheduleDefaults), ...Object.keys(customDefaults)])].map((key) => {
  const kind = key as DeviceKind;
  return [kind, { ...scheduleDefaults[kind], ...customDefaults[kind] }];
})) as Partial<Record<DeviceKind, Record<string, SettingValue>>>;

/** These allowlisted outcome fields can cross the bridge but remain read-only in the UI. */
function playbackStatus(kind: 'tv' | 'speaker'): DeviceCapability[] {
  return [choice(kind, 'playbackState', '', ['stopped', 'playing', 'paused']), range(kind, 'playbackPositionSec', '', 0, 3600), range(kind, 'trackIndex', '', 1, 99)];
}

/** Bound persisted cycle samples without making telemetry editable or generating a countdown. */
function cycleStatus(kind: 'washer' | 'dryer' | 'dishwasher'): DeviceCapability[] {
  return [
    choice(kind, kind === 'dishwasher' ? 'dishwasherActivity' : 'laundryActivity', '', ['idle', 'running', 'paused', 'stopped']),
    range(kind, 'progress', '', 0, 100), range(kind, 'remainingMin', '', 0, 1440),
    ...(kind === 'dryer' ? [toggle(kind, 'lintFilterOk', '')] : []),
  ];
}
export const simulatedStatusFields: Partial<Record<DeviceKind, DeviceCapability[]>> = {
  ...gasStoredFields, ...fireStoredFields, gate: gateSafetyStoredFields,
  tv: [...playbackStatus('tv'), range('tv', 'remoteFocus', '', 1, 9), range('tv', 'remoteSelection', '', 0, 9), choice('tv', 'remoteAction', '', ['none', 'up', 'down', 'left', 'right', 'select', 'home', 'back'])],
  speaker: playbackStatus('speaker'),
  washer: cycleStatus('washer'), dryer: cycleStatus('dryer'), dishwasher: cycleStatus('dishwasher'),
};
