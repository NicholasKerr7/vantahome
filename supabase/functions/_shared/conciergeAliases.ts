import {
  parseConciergeResponse,
  type ConciergeResponse,
  type ConciergeScene,
} from "../../../shared/home-concierge/contract.ts";
import type { ConciergeGeneration } from "./conciergeProvider.ts";

/** Translate only structured references. A draft cannot smuggle extra devices through its action list. */
function translate(answer: ConciergeResponse, ids: ReadonlyMap<string, string>): ConciergeResponse {
  /** Both sides are validated against the source directory before reaching this mapping. */
  function id(value: string) {
    const mapped = ids.get(value);
    if (!mapped) throw new Error("Missing concierge reference");
    return mapped;
  }
  /** Scenes and routines share the same explicit, device-scoped action shape. */
  function actions(draft: ConciergeScene) {
    return draft.actions.map(({ deviceId, values }) => ({ deviceId: id(deviceId), values }));
  }
  return {
    ...answer,
    deviceIds: answer.deviceIds.map(id),
    scene: answer.scene && { ...answer.scene, actions: actions(answer.scene) },
    ...(answer.routine && { routine: { ...answer.routine, actions: actions(answer.routine) } }),
  };
}

const UUID = /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi;

/** Give the model short handles valid only within this request. The map never leaves the edge process. */
export function prepareConciergeExchange(request: ConciergeGeneration) {
  const aliases = new Map<string, string>();
  const registry = new Map<string, string>();
  const devices = request.devices.map(({ id, kind, name, roomName, values, controllable }, index) => {
    const alias = "device_" + (index + 1);
    aliases.set(id, alias);
    registry.set(alias, id);
    return { id: alias, kind, name, roomName, values, controllable };
  });
  const previous = request.enhancements?.previous;
  const response = previous && parseConciergeResponse(previous.response, request.devices, request.canDraft);
  if (previous && !response) return null;

  // Even a user-entered label, question or earlier answer can include a pasted registry UUID.
  const input = JSON.stringify({
    mode: "simulation", question: request.question, devices, canDraft: request.canDraft,
    ...(previous && response && { previous: { question: previous.question, response: translate(response, aliases) } }),
  }, (_key, value: unknown) => typeof value === "string"
    ? value.replace(UUID, match => aliases.get(match) ?? "[identifier]") : value);

  /** Refuse raw IDs and invented handles before restoring references for the final authorization pass. */
  function resolve(output: unknown): ConciergeResponse | null {
    const parsed = parseConciergeResponse(output, devices, request.canDraft);
    if (!parsed || Object.hasOwn(parsed, "routine") !== Boolean(request.enhancements)) return null;
    return translate(parsed, registry);
  }
  return { input, resolve };
}
