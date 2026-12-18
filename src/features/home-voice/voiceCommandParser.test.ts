import { DEVICES } from '../../../packages/home-scene/src/data';
import { parseHomeVoiceCommand } from './voiceCommandParser';

test('targets the room lights, including fixtures absent from the original demo dashboard', () => {
  expect(parseHomeVoiceCommand('Please turn on the kitchen lights.')).toMatchObject({ command: { type: 'power', on: true, deviceIds: ['kitchen-light', 'dining-light'] } });
  expect(parseHomeVoiceCommand('Switch southeast suite lights off')).toMatchObject({ command: { type: 'power', on: false, deviceIds: ['bedroom-1-light', 'bedroom-1-bedside-left', 'bedroom-1-bedside-right'] } });
  expect(parseHomeVoiceCommand('turn off all lights')).toMatchObject({ command: { deviceIds: DEVICES.filter((device) => device.kind === 'light').map((device) => device.id) } });
  expect(parseHomeVoiceCommand('turn all lights off')).toMatchObject({ command: { type: 'power', on: false, deviceIds: DEVICES.filter((device) => device.kind === 'light').map((device) => device.id) } });
});

test.each([
  ['south east', 1], ['south west', 2], ['north east', 3], ['north west', 4],
] as const)('routes the %s bedroom and bathroom to the same suite number', (direction, number) => {
  expect(parseHomeVoiceCommand(`turn on ${direction} bedroom ceiling light`)).toMatchObject({
    command: { deviceIds: [`bedroom-${number}-light`] },
  });
  expect(parseHomeVoiceCommand(`turn off ${direction} bathroom fan`)).toMatchObject({
    command: { deviceIds: [`bath-${number}-fan`] },
  });
});

test('a room grant follows the assigned room and never its former compass label', () => {
  const guest = { rooms: [{ id: 'bedroom-1', name: 'Southeast suite' }], selectedRoomId: 'bedroom-1' };
  expect(parseHomeVoiceCommand('open north west bedroom curtains', guest)).toHaveProperty('error');
  expect(parseHomeVoiceCommand('open south east bedroom curtains', guest)).toMatchObject({
    command: { deviceIds: ['bedroom-1-curtains'] },
  });
});

test('uses exact device names or ids without silently selecting another room', () => {
  expect(parseHomeVoiceCommand('Turn on the primary suite left bedside lamp')).toMatchObject({ command: { deviceIds: ['master-bedside-left'] } });
  expect(parseHomeVoiceCommand('Turn off bedroom-3-bedside-right')).toMatchObject({ command: { deviceIds: ['bedroom-3-bedside-right'] } });
  expect(parseHomeVoiceCommand('Turn off ceiling light')).toHaveProperty('error');
  expect(parseHomeVoiceCommand('Turn off lights')).toHaveProperty('error');
  expect(parseHomeVoiceCommand('Turn off kitchen')).toHaveProperty('error');
});

test('never expands existing door or gate voice commands to the pedestrian entrance', () => {
  expect(parseHomeVoiceCommand('Open side gate')).toEqual({ error: 'Use the pedestrian gate controls to review that opening.' });
  expect(parseHomeVoiceCommand('Close pedestrian gate')).toHaveProperty('error');
  expect(parseHomeVoiceCommand('Open entry gate')).toMatchObject({ command: { deviceIds: ['entry-gate'] } });
  expect(parseHomeVoiceCommand('Open gate', { selectedRoomId: 'grounds' })).toMatchObject({ command: { deviceIds: ['entry-gate'] } });
  expect(parseHomeVoiceCommand('Open door', { selectedRoomId: 'grounds' })).toHaveProperty('error');
});

test('supports bounded brightness, Celsius temperatures, and meaningful open/close actions', () => {
  expect(parseHomeVoiceCommand('Set primary suite lights to 40 percent')).toMatchObject({ command: { type: 'brightness', value: 40 } });
  expect(parseHomeVoiceCommand('Set northwest suite temperature to 22 degrees Celsius')).toMatchObject({ command: { type: 'temperature', value: 22, deviceIds: ['bedroom-4-ac'] } });
  expect(parseHomeVoiceCommand('Set primary suite air conditioning temperature to 21')).toMatchObject({ command: { type: 'temperature', value: 21 } });
  expect(parseHomeVoiceCommand('Open primary suite blinds')).toMatchObject({ command: { type: 'position', value: 100, deviceIds: ['master-blinds'] } });
  expect(parseHomeVoiceCommand('Close entry gate')).toMatchObject({ command: { type: 'position', value: 0, deviceIds: ['entry-gate'] } });
});

test.each([
  'set kitchen lights to 2.2 percent', 'set primary suite ac to 2.2 degrees', 'set kitchen lights to 150 percent', 'set primary suite ac to 30 degrees', 'set primary suite ac to 22 percent',
  'set family tv to 50 percent', 'open kitchen lights', 'turn off gas leak detector',
  'turn off smart gas meter', 'turn off entry camera', 'turn off primary suite blinds',
  'turn on kitchen lights and open entry gate', 'delete all devices', 'x'.repeat(241),
])('rejects unsupported or unsafe-to-guess commands: %s', (phrase) => {
  expect(parseHomeVoiceCommand(phrase)).toHaveProperty('error');
});

test.each([
  ['Could you turn lights off in the kitchen?', ['kitchen-light', 'dining-light']],
  ['turn lights off here', ['master-light', 'master-bedside-left', 'master-bedside-right']],
  ['set master bedroom lights to thirty percent', ['master-light', 'master-bedside-left', 'master-bedside-right']],
])('understands natural phrasing without guessing a different room: %s', (phrase, ids) => {
  expect(parseHomeVoiceCommand(phrase, { selectedRoomId: 'master' })).toMatchObject({ command: { deviceIds: ids } });
});

test.each(['do not turn off kitchen lights', 'turn off kitchen lights except dining', 'turn on kitchen lights if it is dark', 'set kitchen lights to -20 percent', 'set kitchen lights to twenty two point five percent'])('rejects qualifiers and invalid numeric speech: %s', (phrase) => {
  expect(parseHomeVoiceCommand(phrase)).toHaveProperty('error');
});

test('uses a supplied renamed catalog and never falls back to global model devices', () => {
  const definition = DEVICES.find((device) => device.id === 'living-light')!;
  const context = { devices: [{ ...definition, name: 'Gallery pendant' }], rooms: [{ id: 'living', name: 'Gallery' }] };
  expect(parseHomeVoiceCommand('turn gallery pendant off', context)).toMatchObject({ command: { deviceIds: ['living-light'] } });
  expect(parseHomeVoiceCommand('turn kitchen lights on', context)).toHaveProperty('error');
  expect(parseHomeVoiceCommand('turn all lights off', context)).toMatchObject({ command: { deviceIds: ['living-light'] } });
});

test.each([
  ['open the primary suite blinds', 'master-blinds', 100],
  ['close the primary bedroom curtains', 'master-curtains', 0],
  ['open the drapes in the north west bedroom', 'bedroom-4-curtains', 100],
  ['set northeast suite curtains to forty percent', 'bedroom-3-curtains', 40],
  ['set smart curtains to 65% in the southwest suite', 'bedroom-2-curtains', 65],
  ['close curtains in this room', 'bedroom-4-curtains', 0],
  ['set the upper guest suite curtain to 0 percent', 'bedroom-5-curtains', 0],
] as const)('separates spoken drapes from blinds and physical sashes: %s', (phrase, id, value) => {
  expect(parseHomeVoiceCommand(phrase, { selectedRoomId: 'bedroom-4' })).toMatchObject({
    command: { type: 'position', value, deviceIds: [id] },
  });
});

test('whole-house treatment requests never cross from drapes to blinds or to glazing', () => {
  const curtains = DEVICES.filter(device => device.model === 'curtains').map(device => device.id);
  expect(curtains).toHaveLength(7);
  expect(curtains).toContain('lower-bedroom-curtains');
  expect(parseHomeVoiceCommand('open all curtains')).toMatchObject({ command: { deviceIds: curtains } });
  expect(parseHomeVoiceCommand('close all blinds')).toMatchObject({ command: { deviceIds: ['master-blinds'] } });
  expect(parseHomeVoiceCommand('open primary suite blinds', { devices: DEVICES.filter(device => device.model === 'curtains') })).toHaveProperty('error');
});

test.each(['open all windows', 'open primary suite windows', 'close primary suite side window',
  'open curtains', 'set primary suite curtains to 105%', 'set primary suite curtains to 40 degrees',
  'turn on primary suite curtains', 'dim primary suite curtains to 10%', 'set curtains brightness to 20%'])(
  'requires deliberate, bounded treatment instructions: %s', phrase => {
    expect(parseHomeVoiceCommand(phrase)).toHaveProperty('error');
  });
