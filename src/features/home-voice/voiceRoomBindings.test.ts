import { DEVICES, getRoom, isPositionDevice } from '../../../packages/home-scene/src/data';
import { createDefaultSimulationSnapshot } from '../../../packages/home-scene/src/simulationBridgeProtocol';
import { isComfortKind } from '../../../shared/home-concierge/contract';
import { buildAssistantContext } from '../home-assistant/assistantContext';
import { resolveVoiceConversation } from '../home-assistant/voiceConversation';
import { virtualSceneHome } from '../scenes/sceneTestFixtures';
import { resolveModelSceneAccess } from '../three-d-home/modelSceneAccess';
import { parseHomeVoiceCommand } from './voiceCommandParser';
import { permittedVoiceVocabulary, voicePropertyContext } from './voicePropertyContext';

/** Exercise direct voice and Hey Vanta through the same signed-in simulation registry. */
function voiceContexts(grant?: string) {
  const home = virtualSceneHome();
  const now = Date.now();
  if (grant) {
    home.household = [{ ...home.household[0], role: 'Guest', accessExpiresAt: new Date(now + 60_000).toISOString() }];
    home.roomMembers = [{ memberId: home.activeMemberId, roomIds: [`registry-room:${grant}`] }];
  }
  const snapshot = { ready: true, status: 'saved' as const, state: createDefaultSimulationSnapshot(), access: resolveModelSceneAccess(home) };
  const context = voicePropertyContext(home, snapshot);
  const assistant = buildAssistantContext(home, snapshot, now);
  return {
    hints: permittedVoiceVocabulary(home, null),
    direct: (words: string) => parseHomeVoiceCommand(words, context),
    ask: (words: string) => resolveVoiceConversation(words, assistant, null, now).resolution,
  };
}

// The same physical suite keeps its stable ID after the 180° turn.
describe.each([
  ['South east', 1, 'Northwest'], ['South west', 2, 'Northeast'],
  ['North east', 3, 'Southwest'], ['North west', 4, 'Southeast'],
] as const)('%s rooms after rotation', (spoken, roomNumber, previous) => {
  const direction = spoken.replace(' ', '');
  const bedroom = `bedroom-${roomNumber}`;
  const bathroom = `bath-${roomNumber}`;

  test('comfort commands keep the intended room and fixture', () => {
    const { ask, direct } = voiceContexts();
    const lights = [`${bedroom}-light`, `${bedroom}-bedside-left`, `${bedroom}-bedside-right`];
    const commands = [
      [`turn on ${direction} suite lights`, lights],
      [`turn all ${spoken} bedroom lights off`, lights],
      [`dim ${spoken} bedroom left bedside lamp to forty percent`, [`${bedroom}-bedside-left`]],
      [`set ${spoken} suite temperature to 22 degrees`, [`${bedroom}-ac`]],
      [`close curtains in the ${direction} bedroom`, [`${bedroom}-curtains`]],
      [`turn on ${spoken} bathroom fan`, [`${bathroom}-fan`]],
      [`turn off ${direction} bathroom ceiling light`, [`${bathroom}-light`]],
    ] as const;
    for (const [phrase, deviceIds] of commands) {
      expect(direct(phrase)).toMatchObject({ command: { deviceIds } });
      expect(ask(phrase)).toMatchObject({ kind: 'command', command: { deviceIds } });
    }
  });

  test('split compass words and bedroom synonyms never open the closet with the suite door', () => {
    const { direct, ask } = voiceContexts();
    for (const phrase of [`open ${spoken} suite door`, `close the door in the ${direction} bedroom`]) {
      expect(direct(phrase)).toMatchObject({ command: { deviceIds: [`${bedroom}-door`] } });
      expect(ask(phrase)).toHaveProperty('kind', 'reply');
    }
    expect(direct(`open ${spoken} bedroom closet`)).toMatchObject({ command: { deviceIds: [`${bedroom}-closet-door`] } });
    expect(direct(`close ${spoken} bathroom door`)).toMatchObject({ command: { deviceIds: [`${bathroom}-door`] } });
    expect(direct(`open ${direction} suite windows`)).toHaveProperty('error');
    expect(ask(`open ${direction} bedroom windows`)).toHaveProperty('kind', 'reply');
  });

  test('a guest sees only the current suite and no former room or adjacent bathroom controls', () => {
    const { direct, ask, hints } = voiceContexts(bedroom);
    expect(hints).toContain(`${direction} suite`);
    expect(hints).not.toContain(`${previous} suite`);
    expect(ask(`turn on the ${spoken} bedroom ceiling light`)).toMatchObject({ command: { deviceIds: [`${bedroom}-light`] } });
    for (const phrase of [`turn on ${previous} suite lights`, `turn on ${direction} bathroom fan`]) {
      expect(direct(phrase)).toHaveProperty('error');
      expect(ask(phrase)).toHaveProperty('kind', 'reply');
    }
  });
});

test('room-first and fixture-first names select only the registered device or require full controls', () => {
  const { direct, ask } = voiceContexts();
  for (const device of DEVICES) {
    const room = getRoom(device.roomId).name;
    const verb = isPositionDevice(device) ? 'open' : 'turn on';
    const protectedDevice = ['camera', 'smoke', 'air', 'gas-meter', 'gas-leak', 'battery', 'water', 'solar', 'energy'].includes(device.kind)
      || device.id === 'side-gate' || (device.kind === 'window' && device.id !== 'kitchen-window');
    for (const phrase of [`${verb} ${room} ${device.name}`, `${verb} ${device.name} in ${room}`]) {
      const result = direct(phrase);
      if (protectedDevice) expect(result).toHaveProperty('error');
      else expect(result).toMatchObject({ command: { deviceIds: [device.id] } });
      if (isComfortKind(device.kind)) expect(ask(phrase)).toMatchObject({ kind: 'command', command: { deviceIds: [device.id] } });
      else expect(ask(phrase).kind).not.toBe('command');
    }
  }
});

test('a missing bedroom door and ambiguous front door requests cannot fall back to a closet or other openings', () => {
  const { direct } = voiceContexts();
  const context = { rooms: [{ id: 'bedroom-1', name: 'Southeast suite' }],
    devices: DEVICES.filter(device => device.id === 'bedroom-1-closet-door') };
  expect(parseHomeVoiceCommand('open south east bedroom door', context)).toHaveProperty('error');
  expect(parseHomeVoiceCommand('open door', context)).toHaveProperty('error');
  expect(direct('open southeast suite front door')).toHaveProperty('error');
  expect(direct('open family room door')).toHaveProperty('error');
  expect(direct('open all doors')).toHaveProperty('error');
  expect(direct('open front door in guest bathroom')).toHaveProperty('error');
  expect(direct('open the front entry door')).toMatchObject({ command: { deviceIds: ['entry-door'] } });
});

describe('garden level voice scope', () => {
  test.each([
    ['turn on the garden kitchen lights', ['lower-kitchen-light']],
    ['turn on the kitchen lights', ['kitchen-light', 'dining-light']],
    ['turn the lights off in the lower level kitchen', ['lower-kitchen-light']],
    ['turn the lower guest bedroom bedside lamp on', ['lower-guest-bedside']],
    ['turn on the garden lounge TV', ['lower-lounge-tv']],
    ['open the lower bedroom curtains', ['lower-bedroom-curtains']],
    ['set garden bedroom temperature to twenty two degrees', ['lower-bedroom-ac']],
    ['turn on the garden ensuite fan', ['lower-ensuite-fan']],
    ['turn off the garden guest bathroom fan', ['lower-bath-fan']],
    ['turn off the guest bathroom fan', ['bath-6-fan']],
  ])('matches the same devices through direct control and Ask for %s', (phrase, deviceIds) => {
    const { direct, ask } = voiceContexts();
    expect(direct(phrase)).toMatchObject({ command: { deviceIds } });
    expect(ask(phrase)).toMatchObject({ kind: 'command', command: { deviceIds } });
  });

  test.each(['turn off all lower floor lights', 'turn all lights off on the lower level', 'dim lights to 35 percent on the lower floor'])(
    'includes only accessible light fixtures on that floor for %s', phrase => {
      const lights = DEVICES.filter(device => device.kind === 'light' && getRoom(device.roomId).floor === 'lower');
      const owner = voiceContexts();
      const guest = voiceContexts('lower-guest');
      const guestIds = lights.filter(light => light.roomId === 'lower-guest').map(light => light.id);
      expect(guestIds).toEqual(['lower-guest-light', 'lower-guest-bedside']);
      expect(owner.direct(phrase)).toMatchObject({ command: { deviceIds: lights.map(light => light.id) } });
      expect(guest.direct(phrase)).toMatchObject({ command: { deviceIds: guestIds } });
      expect(guest.ask(phrase)).toMatchObject({ command: { deviceIds: guestIds } });
    });

  test('a garden guest cannot target the other bedroom, the kitchen or an unauthorized floor', () => {
    const { direct, ask, hints } = voiceContexts('lower-guest');
    expect(hints).toContain('Garden guest room');
    expect(hints).not.toContain('Garden bedroom');
    for (const phrase of ['turn on upper floor lights', 'turn off garden bedroom lights', 'turn on kitchen lights']) {
      expect(direct(phrase)).toHaveProperty('error');
      expect(ask(phrase)).toHaveProperty('kind', 'reply');
    }
  });

  test('ground-floor lights exclude outdoor fixtures, and broad opening requests are never inferred', () => {
    const { direct } = voiceContexts();
    const indoor = DEVICES.filter(device => device.kind === 'light' && getRoom(device.roomId).floor === 'ground' && !getRoom(device.roomId).outdoor);
    expect(direct('turn on the ground floor lights')).toMatchObject({ command: { deviceIds: indoor.map(device => device.id) } });
    expect(direct('open lower floor doors')).toHaveProperty('error');
    expect(direct('open the garden kitchen window')).toHaveProperty('error');
    expect(direct('open the lower guest room door')).toMatchObject({ command: { deviceIds: ['lower-guest-door'] } });
    expect(direct('open kitchen window')).toMatchObject({ command: { deviceIds: ['kitchen-window'] } });
  });
});
