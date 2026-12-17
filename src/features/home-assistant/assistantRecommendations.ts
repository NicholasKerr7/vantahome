import { getDevice, getRoom } from '../../../packages/home-scene/src/data';
import {
  MAX_CONCIERGE_CONTEXT_AGE_MS, MAX_CONCIERGE_QUESTION_LENGTH, parseConciergeValues, type ComfortKind,
} from '../../../shared/home-concierge/contract';
import type { Scene } from '../../store/useHomeStore';
import type { AssistantContext, AssistantDevice } from './assistantContext';

export type AssistantIdea = {
  topic: ComfortKind;
  title: string;
  reason: string;
  question: string;
};

/** Suggest one concrete, editable weekly target from this scope, favoring dimmable lights. */
export function routineQuestion(devices: readonly AssistantDevice[]): string | null {
  const available = devices.filter(device => device.controllable && device.kind !== 'blinds');
  const target = available.find(device => device.kind === 'light' && device.values.brightness !== undefined) ?? available[0];
  if (!target) return null;
  const subject = `${JSON.stringify(target.name)} in ${JSON.stringify(target.roomName)}`;
  const setting = target.kind === 'light' && target.values.brightness !== undefined ? 'on at 30% brightness' : 'off';
  return `Draft a weekday routine at 7 PM property time. Turn only ${subject} ${setting}.`.slice(0, MAX_CONCIERGE_QUESTION_LENGTH);
}

/** Match only complete, in-scope scenes. A hidden action disqualifies the entire scene, even for ranking. */
function savedSettings(devices: readonly AssistantDevice[], scenes: readonly Scene[]) {
  const directory = new Map(devices.map(device => [device.id, device]));
  const levels = new Map<string, number>();
  for (const scene of scenes) {
    if (scene.modelPreset || !scene.actions.every(action => {
      const device = directory.get(action.deviceId);
      return device && (scene.scope === 'home' || scene.roomId === device.roomId);
    })) continue;
    for (const action of scene.actions) {
      if (action.type !== 'patch' || action.patch.isOn === false || levels.has(action.deviceId)) continue;
      const device = directory.get(action.deviceId)!;
      // Use explicit levels only. A stored power toggle carries no preferred brightness or temperature.
      const field = device.kind === 'light' ? 'brightness' : device.kind === 'ac' ? 'tempC' : null;
      if (!field) continue;
      const level = parseConciergeValues({ [field]: action.patch[field] }, device.kind)?.[field];
      if (level && level !== device.values[field]) levels.set(action.deviceId, level);
    }
  }
  return levels;
}

/** Format the AC set point locally without sharing the person's unit preference or measuring room temperature. */
function target(value: number, fahrenheit: boolean): string {
  return fahrenheit ? `${Math.round(value * 9 / 5 + 32)}°F` : `${value}°C`;
}

/** Offer an editable advice question. Saved levels and scene details never enter the question text. */
function ideaFor(device: AssistantDevice, saved: number | undefined, fahrenheit: boolean) {
  const { kind, values, roomName, name } = device;
  const subject = `${JSON.stringify(name)} in ${JSON.stringify(roomName)}`;
  /** The observation is the visible reason for the idea, independent of any AI-generated explanation. */
  function idea(title: string, observation: string, question: string, priority: number) {
    return { priority, topic: kind, title, reason: `${observation} · ${roomName} · ${name}`,
      question: `${question} Give advice only.` };
  }

  if (kind === 'blinds' && values.openPercent !== undefined && values.openPercent > 50) {
    return idea('Explore a little more shade', `${values.openPercent}% open`,
      `How could I adjust ${subject} for more shade while keeping some daylight?`, 2);
  }
  if (values.isOn === false && kind === 'light') {
    return idea('Plan a gentle glow', 'Off', `What brightness would give ${subject} a gentle glow?`, 0);
  }
  if (!values.isOn) return null;
  if (kind === 'light' && values.brightness) {
    const observation = `${values.brightness}% brightness`;
    if (saved) return idea(`A saved scene uses ${saved}%`, observation,
      `Which brightness levels could I compare for ${subject}, and how would they feel?`, 4);
    if (values.brightness >= 60) return idea('Try softer lighting', observation,
      `How could I soften ${subject} while keeping enough light to read?`, 3);
    return idea('Find a reading level', observation, `What brightness could I try for reading with ${subject}?`, 1);
  }
  if (kind === 'ac' && values.tempC !== undefined) {
    const observation = `Target ${target(values.tempC, fahrenheit)}`;
    if (saved) return idea(`A saved scene uses ${target(saved, fahrenheit)}`, observation,
      `How would adjusting the target for ${subject} affect comfort?`, 4);
    if (values.tempC < 24) return idea(`Consider a ${target(values.tempC + 1, fahrenheit)} target`, observation,
      `What would a slightly warmer target mean for comfort with ${subject}?`, 3);
  }
  if ((kind === 'tv' || kind === 'speaker') && values.volume !== undefined && values.volume > 45) {
    return idea('Try quieter playback', `Volume ${values.volume}%`, `What lower volume could I try for ${subject}?`, 2);
  }
  return null;
}

/** Rank up to three distinct topics locally, using only the selected room's permitted simulation readings. */
export function assistantRecommendations(context: AssistantContext, scenes: readonly Scene[], fahrenheit: boolean,
  now = Date.now()): AssistantIdea[] {
  if (!Number.isSafeInteger(now) || !Number.isSafeInteger(context.capturedAt) || !context.available || context.requestContext?.mode !== 'simulation' || context.capturedAt > now
    || now - context.capturedAt > MAX_CONCIERGE_CONTEXT_AGE_MS
    || (context.expiresAt !== null && context.expiresAt <= now)) return [];
  const devices = context.devices.filter(device => {
    const model = getDevice(device.modelDeviceId);
    return device.controllable && (context.roomId === null || context.roomId === device.roomId)
      && model?.kind === device.kind && !getRoom(model.roomId).outdoor;
  });
  const levels = savedSettings(devices, context.canDraft ? scenes : []);
  const topics = new Map<ComfortKind, AssistantIdea & { priority: number }>();
  for (const device of devices) {
    const candidate = ideaFor(device, levels.get(device.id), fahrenheit);
    if (!candidate || candidate.question.length > MAX_CONCIERGE_QUESTION_LENGTH) continue;
    const previous = topics.get(candidate.topic);
    if (!previous || candidate.priority > previous.priority) topics.set(candidate.topic, candidate);
  }
  return [...topics.values()].sort((a, b) => b.priority - a.priority).slice(0, 3);
}
