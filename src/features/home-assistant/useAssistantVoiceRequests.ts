import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeVoiceText } from '../home-voice/voiceCommandLanguage';
import type { AssistantVoiceController } from './AssistantVoiceControls';
import type { useHomeConcierge } from './useHomeConcierge';

/** A short-lived question bound to the foreground session and room that heard it. */
export type AssistantVoiceRequest = {
  id: number;
  question: string;
  sessionToken: number;
  roomId: string | null;
  expiresAt: number;
};

type Props = {
  request?: AssistantVoiceRequest | null;
  voice?: AssistantVoiceController;
  assistant: ReturnType<typeof useHomeConcierge>;
  roomId: string | null;
  previewing: boolean;
  onConsumed?: () => void;
  onPrepared: (question: string) => void;
};

/** Bind automatic submission and narration to one consented request; manual actions can retire it. */
export function useAssistantVoiceRequests({ request, voice, assistant, roomId, previewing, onConsumed, onPrepared }: Props) {
  const consumed = useRef(0);
  const pending = useRef<{ id: number; token: number; fingerprint: string } | null>(null);
  const lastSession = useRef<number | null>(null);
  const [completed, setCompleted] = useState<number | null>(null);
  const { context, status, response, error, canAsk, ask } = assistant;

  /** Cancel queued and in-flight automatic speech without affecting explicit manual Hear actions. */
  const discard = useCallback(() => {
    pending.current = null;
    assistant.resetVoiceConversation();
    voice?.allowFollowUp(null);
    if (request && consumed.current < request.id) {
      consumed.current = request.id;
      onConsumed?.();
    }
  }, [request, onConsumed, assistant.resetVoiceConversation, voice?.allowFollowUp]);

  useEffect(() => {
    if (!voice?.enabled || previewing) {
      lastSession.current = null;
      assistant.resetVoiceConversation();
      voice?.allowFollowUp(null);
    }
  }, [voice?.enabled, voice?.allowFollowUp, previewing, assistant.resetVoiceConversation]);

  useEffect(() => {
    if (!request || consumed.current >= request.id) return;
    consumed.current = request.id;
    onConsumed?.();
    if (!voice?.isSessionCurrent(request.sessionToken) || request.roomId !== roomId
      || request.expiresAt <= Date.now() || previewing) return;
    if (lastSession.current !== request.sessionToken) {
      assistant.resetVoiceConversation();
      lastSession.current = request.sessionToken;
    }
    const words = normalizeVoiceText(request.question).replace(/^(?:can|could|would|will) you /, '');
    const editing = assistant.canFollowUp && Boolean(response?.scene || response?.routine);
    if (assistant.canFollowUp && /^(?:cancel|stop|never ?mind|forget it|new topic|start over)$/.test(words)) {
      assistant.clear();
      onPrepared('');
      voice.allowFollowUp(null);
      void voice.speak('New topic. Nothing changed.');
      return;
    }
    if (editing && /^(?:run|start|activate|enable|save|apply|execute)\b/.test(words)) {
      voice.allowFollowUp(null);
      void voice.speak('Open Review to check and save this draft. Nothing has changed.');
      return;
    }
    // Keep edits away from immediate controls, including pronouns that could target a selected room's AC.
    const continuing = editing || (assistant.canFollowUp && /^(?:(?:set|make|change|move|dim|turn|switch) (?:it|that|them)\b|instead\b)/.test(words));
    onPrepared(request.question);
    const local = continuing ? null : assistant.respondLocally(request.question, () => Boolean(voice.isSessionCurrent(request.sessionToken)));
    if (local) {
      if (voice.isSessionCurrent(request.sessionToken)) {
        voice.allowFollowUp(assistant.readVoiceFollowUp());
        void voice.speak(local.answer);
      }
      return;
    }
    voice.allowFollowUp(null);
    if (!canAsk) {
      voice.speak(context.reason || error || 'The assistant is still connecting. Please try your question again shortly.');
      return;
    }
    pending.current = { id: request.id, token: request.sessionToken, fingerprint: context.fingerprint };
    // Advice and drafts still use cloud Ask; no proposal creates, saves or executes a scene.
    void ask(request.question).finally(() => {
      if (pending.current?.id === request.id) setCompleted(request.id);
    });
  }, [request, voice?.isSessionCurrent, voice?.speak, voice?.allowFollowUp, roomId, previewing, canAsk, context.reason, context.fingerprint, error, ask, assistant.canFollowUp, assistant.clear, response, assistant.respondLocally, assistant.resetVoiceConversation, assistant.readVoiceFollowUp, onConsumed, onPrepared]);

  useEffect(() => {
    const current = pending.current;
    if (!current || completed !== current.id || status === 'asking') return;
    pending.current = null;
    if (!voice?.isSessionCurrent(current.token) || current.fingerprint !== context.fingerprint || !context.available || previewing) return;
    if (error) { void voice.speak(error); return; }
    void voice.speak(response
      ? `${response.answer}${response.scene ? ' Nothing has changed. Preview and review the scene, then save it. Run scene is a separate action.'
        : response.routine ? ' Nothing scheduled. Review and save paused, then enable it separately in Routines.' : ''}`
      : 'I could not complete that request. Your controls are available.');
  }, [completed, status, response, error, context.fingerprint, context.available, previewing, voice?.isSessionCurrent, voice?.speak]);

  useEffect(() => {
    // A permission change, hidden preview or unmount retires late async completion callbacks.
    return () => { pending.current = null; assistant.resetVoiceConversation(); voice?.allowFollowUp(null); };
  }, [context.fingerprint, previewing, assistant.resetVoiceConversation, voice?.allowFollowUp]);
  return discard;
}
