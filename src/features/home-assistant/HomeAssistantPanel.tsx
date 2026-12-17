import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import CinematicSurface from '../../components/CinematicSurface';
import Pressable from '../../components/Pressable';
import { theme } from '../../theme/theme';
import HomeVoicePanel from '../home-voice/HomeVoicePanel';
import { useVoiceRecognition } from '../home-voice/useVoiceRecognition';
import { useHomeConcierge, type AssistantPreview } from './useHomeConcierge';
import { assistantStyles as styles } from './assistantStyles';
import AssistantScopePicker from './AssistantScopePicker';
import AssistantProposal from './AssistantProposal';
import { routineQuestion } from './assistantRecommendations';
import { AssistantRecommendation } from './AssistantRecommendation';
import AssistantVoiceControls, { type AssistantVoiceController } from './AssistantVoiceControls';
import AssistantVoiceClarification from './AssistantVoiceClarification';
import { useAssistantVoiceRequests, type AssistantVoiceRequest } from './useAssistantVoiceRequests';
import type { useSimulationControls } from '../three-d-home/useSimulationControls';

type Props = {
  onClose: () => void; onReviewScene: (token: string) => void; onReviewRoutine?: (token: string) => void;
  initialRoomId?: string | null; onPreview?: (preview: AssistantPreview) => void;
  previewing?: boolean; previewNotice?: string | null;
  voice?: AssistantVoiceController; voiceRequest?: AssistantVoiceRequest | null;
  onRoomChange?: (roomId: string | null) => void;
  onVoiceRequestConsumed?: () => void;
  modal?: boolean;
  simulation?: ReturnType<typeof useSimulationControls>;
};
type AssistantMode = 'ask' | 'controls';
const PROMPTS = [
  { label: 'Home brief', icon: 'home-outline', question: 'Give me a concise brief of my permitted home simulation settings.' },
  { label: 'Set a mood', icon: 'sparkles-outline', question: 'Draft a calm evening scene using the lights and comfort devices I can control.' },
  { label: 'Routine', icon: 'repeat-outline', question: null },
  { label: 'Save energy', icon: 'leaf-outline', question: 'Which of my current simulation settings could I adjust to use less energy? Do not estimate bills or savings.' },
] as const;

/** Keep AI advice and explicit local commands distinct within the existing home assistant entry. */
export default function HomeAssistantPanel({ onClose, onReviewScene, onReviewRoutine, initialRoomId = null, onPreview, previewing = false, previewNotice, voice, voiceRequest, onVoiceRequestConsumed, onRoomChange, modal = false, simulation }: Props) {
  const [roomId, setRoomId] = useState<string | null>(initialRoomId);
  const assistant = useHomeConcierge({ roomId, controls: simulation });
  const { context, status, response, error, canAsk, canReview } = assistant;
  const [mode, setMode] = useState<AssistantMode>('ask');
  const [input, setInput] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
  const { height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const availableHeight = height - insets.top - insets.bottom - 28;
  const compact = availableHeight < 690 || fontScale > 1.15;
  const largeText = fontScale > 1.15;
  const typing = inputFocused || input.length > 0;
  const sizing = useMemo(() => StyleSheet.create({ card: { height: Math.max(220, Math.min(840, availableHeight)) } }), [availableHeight]);
  const contentRef = useRef<ScrollView>(null);
  const asking = status === 'asking';
  const routinePrompt = assistant.canDraftRoutine && onReviewRoutine ? routineQuestion(context.devices) : null;
  /** Dictation prepares a question only; an explicit Send is required before cloud processing. */
  const receiveDictation = useCallback((phrase: string) => setInput(phrase.slice(0, 600)), []);
  const speech = useVoiceRecognition(receiveDictation, { contextualStrings: [...context.availableRooms.map((room) => room.name), ...context.devices.map((device) => device.name)] });
  /** Spoken Ask captures text visibly while the microphone waits for the response. */
  const prepareSpokenQuestion = useCallback((question: string) => {
    setMode('ask'); setInput(question); setInputFocused(false); Keyboard.dismiss(); speech.cancel();
  }, [speech.cancel]);
  const discardVoiceRequest = useAssistantVoiceRequests({
    request: voiceRequest, voice, assistant, roomId, previewing,
    onConsumed: onVoiceRequestConsumed, onPrepared: prepareSpokenQuestion,
  });
  const previousScope = useRef(context.fingerprint);
  useEffect(() => {
    // Unsent questions can contain private room names; never carry them into another grant or home.
    if (previousScope.current !== context.fingerprint) {
      previousScope.current = context.fingerprint;
      discardVoiceRequest(); speech.cancel(); Keyboard.dismiss(); setInput(''); setInputFocused(false);
    }
  }, [context.fingerprint, discardVoiceRequest, speech.cancel]);
  useEffect(() => { if (!context.available) speech.cancel(); }, [context.available, speech.cancel]);
  useEffect(() => {
    if (previewing) { speech.cancel(); voice?.pause(); }
  }, [previewing, speech.cancel, voice?.pause]);
  useEffect(() => {
    // A blur may precede a Review tap. Wait for keyboard dismissal to avoid moving that target mid-press.
    const subscription = Keyboard.addListener('keyboardDidHide', () => setInputFocused(false));
    return () => subscription.remove();
  }, []);

  // A fresh reply replaces the previous turn. Clear submitted text only after success, preserving edits on failure.
  useEffect(() => {
    if (!response) return;
    contentRef.current?.scrollTo({ y: 0, animated: false });
    if (assistant.lastQuestion) setInput(text => text.trim() === assistant.lastQuestion ? '' : text);
  }, [response, assistant.lastQuestion]);

  /** Retire pending AI and microphone work before leaving this panel. */
  const close = () => { discardVoiceRequest(); speech.cancel(); assistant.cancel(); assistant.clear(); Keyboard.dismiss(); voice?.pause(); voice?.resume(); onClose(); };
  /** Restore mode navigation explicitly when the user finishes composing, including web previews. */
  const finishTyping = () => { Keyboard.dismiss(); setInputFocused(false); };
  /** Switching modes discards advice so no delayed response can reappear beside direct controls. */
  const changeMode = (next: AssistantMode) => {
    if (next === mode) return;
    discardVoiceRequest(); voice?.stop(); speech.cancel(); assistant.cancel(); assistant.clear(); Keyboard.dismiss(); setInput(''); setInputFocused(false); setMode(next);
  };
  /** Explicitly forget the last exchange without changing the selected room or saved settings. */
  const startOver = () => {
    discardVoiceRequest(); voice?.pause(); speech.cancel(); assistant.clear();
    setInput(''); setInputFocused(false); Keyboard.dismiss(); voice?.resume();
  };
  /** Ideas and templates prepare text locally. Only Send submits it. */
  const prefill = (question: string) => {
    discardVoiceRequest(); voice?.pause(); speech.cancel(); setInput(question);
  };
  /** Send one consented question without clearing it on a connection failure. */
  const send = () => {
    if (!canAsk || asking || speech.listening || !input.trim()) return;
    discardVoiceRequest(); voice?.pause(); Keyboard.dismiss(); setInputFocused(false); void assistant.ask(input.trim());
  };
  /** Review consumes a fresh scoped token; this action never saves or runs device changes. */
  const review = () => {
    const openEditor = response?.routine ? onReviewRoutine : onReviewScene;
    if (!openEditor) return;
    const token = response?.routine ? assistant.prepareRoutineReview() : assistant.prepareReview();
    if (!token) return;
    discardVoiceRequest(); voice?.stop(); speech.cancel(); Keyboard.dismiss(); openEditor(token);
  };
  /** A fresh preview payload only changes the renderer's isolated display layer. */
  const preview = () => {
    const proposal = assistant.preparePreview();
    if (!proposal || !onPreview) return;
    discardVoiceRequest(); speech.cancel(); voice?.pause(); Keyboard.dismiss(); onPreview(proposal);
  };
  /** Changing room scope retires private text, voice work and the previous scene proposal. */
  const changeRoom = (next: string | null) => { discardVoiceRequest(); voice?.stop(); speech.cancel(); assistant.cancel(); assistant.clear(); setInput(''); setRoomId(next); onRoomChange?.(next); };
  /** Cancellation also retires automatic narration from a request completing at the same moment. */
  const cancelRequest = () => { discardVoiceRequest(); voice?.pause(); assistant.cancel(); };
  /** A visible choice is an explicit local answer; revalidate the pending request before any change. */
  const chooseVoiceReply = (reply: string) => {
    if (previewing || asking || !context.available
      || !assistant.voiceClarification?.choices.some((choice) => choice.reply === reply)) return;
    const token = voice?.readSessionToken() ?? null;
    speech.cancel(); voice?.pause(); Keyboard.dismiss(); setInput(''); setInputFocused(false);
    const result = assistant.respondLocally(reply, () => true);
    if (result && voice?.isSessionCurrent(token)) {
      voice.allowFollowUp(assistant.readVoiceFollowUp());
      void voice.speak(result.answer);
    }
  };
  /** Cancel the unresolved action as well as its optional wake-free listening window. */
  const cancelVoiceChoice = () => {
    discardVoiceRequest(); assistant.clear(); voice?.pause(); voice?.resume(); setInput('');
  };
  /** Typing or dictating takes control of the microphone away from the hands-free queue. */
  const pauseVoiceForInput = () => { discardVoiceRequest(); voice?.pause(); };

  const content = <CinematicSurface style={[styles.card, sizing.card, compact && styles.compact]}>
    <View accessibilityViewIsModal onAccessibilityEscape={close} style={[styles.panelBody, compact && styles.compactBody]}>
    <View style={styles.header}>
      {inputFocused && <Pressable accessibilityLabel="Finish typing" onPress={finishTyping} style={styles.inputAction}><Ionicons name="chevron-back" size={22} color={theme.colors.accentText} /></Pressable>}
      {!largeText && !inputFocused && <View style={styles.brand}><Ionicons name="sparkles-outline" size={23} color={theme.colors.text} /></View>}
      <View style={styles.headerCopy}><Text accessibilityRole={inputFocused ? 'header' : undefined} style={styles.eyebrow}>VANTA ASSISTANT</Text>{!inputFocused && <Text accessibilityRole="header" style={[styles.title, largeText && styles.accessibleTitle]}>{largeText ? 'Your home' : 'Home intelligence'}</Text>}</View>
      <Pressable accessibilityLabel="Close home assistant" onPress={close} style={styles.done}><Text style={styles.doneText}>Done</Text></Pressable>
    </View>
    {!inputFocused && <View accessibilityRole="tablist" style={styles.tabs}>
      <Pressable accessibilityRole="tab" accessibilityLabel="Ask assistant" accessibilityState={{ selected: mode === 'ask' }} onPress={() => changeMode('ask')} style={[styles.tab, mode === 'ask' && styles.selectedTab]}>
        <Ionicons name="sparkles-outline" size={17} color={theme.colors.text} /><Text style={[styles.tabText, mode === 'ask' && styles.selectedTabText]}>Ask</Text>
      </Pressable>
      <Pressable accessibilityRole="tab" accessibilityLabel="Direct voice controls" accessibilityState={{ selected: mode === 'controls' }} onPress={() => changeMode('controls')} style={[styles.tab, mode === 'controls' && styles.selectedTab]}>
        <Ionicons name="mic-outline" size={18} color={theme.colors.text} /><Text style={[styles.tabText, mode === 'controls' && styles.selectedTabText]}>Controls</Text>
      </Pressable>
    </View>}
    {voice && (voice.enabled || voice.phase === 'speaking' || voice.error) && <AssistantVoiceControls voice={voice} compact available={context.available && !previewing} onStop={discardVoiceRequest} />}
    {mode === 'controls' ? <ScrollView style={styles.controls} contentContainerStyle={styles.controlsContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never">
      <HomeVoicePanel />
    </ScrollView> : <>
      <ScrollView ref={contentRef} testID="assistant-content" style={styles.content} contentContainerStyle={styles.contentContainer} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never">
        {!inputFocused && <AssistantScopePicker rooms={assistant.availableRooms ?? []} roomId={roomId} label={assistant.scopeLabel ?? 'My permitted rooms'} onChange={changeRoom} />}
        {previewNotice && <Text accessibilityLiveRegion="polite" style={styles.detail}>{previewNotice}</Text>}
        {!response && !typing && canAsk && !assistant.voiceClarification
          && <AssistantRecommendation context={context} onChoose={prefill} />}
        {!response && canAsk && !typing && <View style={styles.prompts}>
          {PROMPTS.map(prompt => {
            const question = prompt.question ?? routinePrompt;
            if (!question || (prompt.label === 'Set a mood' && !context.canDraft)) return null;
            return <Pressable key={prompt.label} accessibilityLabel={prompt.label}
              accessibilityHint="Fills a question for you to review and send" onPress={() => prefill(question)} style={styles.prompt}>
              <Ionicons name={prompt.icon} size={18} color={theme.colors.accentText} />
              <Text style={styles.promptLabel}>{prompt.label}</Text>
            </Pressable>;
          })}
        </View>}
        {context.available && !response && <View testID="assistant-local-brief" style={styles.snapshot}>
          <View style={styles.snapshotHeading}><Ionicons name="phone-portrait-outline" size={13} color={theme.colors.accentText} /><Text style={styles.snapshotLabel}>On-device snapshot · Simulation</Text></View>
          <View style={styles.metrics}>
            <View style={styles.metric}><Text style={styles.metricValue}>{context.brief.roomCount}</Text><Text style={styles.metricLabel}>rooms in view</Text></View>
            <View style={styles.metric}><Text style={styles.metricValue}>{context.brief.lightsOnCount}</Text><Text style={styles.metricLabel}>lights on</Text></View>
            <View style={styles.metric}><Text style={styles.metricValue}>{context.brief.climateOnCount}</Text><Text style={styles.metricLabel}>climate on</Text></View>
          </View>
        </View>}
        {!typing && !response && voice && !voice.enabled && voice.phase !== 'speaking' && !voice.error && <AssistantVoiceControls voice={voice} available={context.available && !previewing} onStop={discardVoiceRequest} />}
        {status === 'checking' && !response && <View style={styles.notice} accessibilityLiveRegion="polite"><View style={styles.noticeHeader}><ActivityIndicator color={theme.colors.accent} /><Text style={styles.noticeTitle}>Connecting your assistant</Text></View><Text style={styles.detail}>Your local controls stay available.</Text></View>}
        {status === 'unavailable' && <View style={styles.notice} accessibilityLiveRegion="polite"><View style={styles.noticeHeader}><Ionicons name="cloud-offline-outline" size={20} color={theme.colors.accentText} /><Text style={styles.noticeTitle}>{context.available ? 'AI is not connected yet' : 'Home information unavailable'}</Text></View><Text style={styles.detail}>{context.available ? error || 'Your on-device brief and direct Controls are available. Cloud answers need the secure assistant connection.' : context.reason || 'Reopen the assistant after your home access and simulation are ready.'}</Text><Pressable accessibilityLabel="Check assistant connection" onPress={assistant.retryAvailability} style={styles.inlineAction}><Text style={styles.inlineActionText}>Check connection</Text></Pressable></View>}
        {!context.available && status !== 'unavailable' && <View style={styles.notice}><Text style={styles.noticeTitle}>Home information unavailable</Text><Text style={styles.detail}>{context.reason || 'Reopen the assistant after your home access and simulation are ready.'}</Text></View>}
        {asking && <View style={styles.notice} accessibilityLiveRegion="polite"><View style={styles.noticeHeader}><ActivityIndicator color={theme.colors.accent} /><Text style={styles.noticeTitle}>Considering your home</Text></View><Text style={styles.detail}>Using only your permitted simulation settings.</Text><Pressable accessibilityLabel="Cancel assistant request" onPress={cancelRequest} style={styles.inlineAction}><Text style={styles.inlineActionText}>Cancel</Text></Pressable></View>}
        {(status === 'error' || (error && status !== 'unavailable' && !asking)) && <View style={styles.notice} accessibilityRole="alert"><Text style={styles.noticeTitle}>Let’s try that again</Text><Text style={styles.detail}>{error || 'The answer could not be completed. Your question is still here.'}</Text>{!canAsk && <Pressable accessibilityLabel="Check assistant connection" onPress={assistant.retryAvailability} style={styles.inlineAction}><Text style={styles.inlineActionText}>Check connection</Text></Pressable>}</View>}
        {assistant.voiceClarification && <AssistantVoiceClarification {...assistant.voiceClarification}
          disabled={!context.available || previewing || asking} onChoose={chooseVoiceReply} onCancel={cancelVoiceChoice} />}
        {response && !asking && !assistant.voiceClarification && <View testID="assistant-response" style={styles.response}>
          {assistant.lastQuestion && <View style={styles.thread}>
            <View style={styles.threadCopy}>
              <Text style={styles.scopeCaption}>{assistant.canFollowUp ? 'FOLLOW-UP AVAILABLE' : 'YOUR QUESTION'}</Text>
              <Text numberOfLines={2} style={styles.threadQuestion}>{assistant.lastQuestion}</Text>
            </View>
            <Pressable accessibilityLabel="Start a new topic" accessibilityHint="Forgets this exchange and keeps the selected rooms" style={styles.newTopic} onPress={startOver}>
              <Ionicons name="add-circle-outline" size={18} color={theme.colors.accentText} />
              <Text style={styles.inlineActionText}>New topic</Text>
            </Pressable>
          </View>}
          <View style={styles.responseHeading}>
            <Ionicons name="sparkles-outline" size={17} color={theme.colors.accentText} />
            <Text accessibilityRole="header" style={styles.responseTitle}>{response.title}</Text>
            {voice?.supported && <Pressable accessibilityLabel={voice.phase === 'speaking' ? 'Stop spoken reply' : 'Hear assistant answer'}
              onPress={() => { if (voice.phase === 'speaking') voice.pause(); else voice.speak(response.answer); }} style={styles.inputAction}>
              <Ionicons name={voice.phase === 'speaking' ? 'stop-circle-outline' : 'volume-high-outline'} size={22} color={theme.colors.accentText} />
            </Pressable>}
          </View>
          <Text style={styles.answer}>{response.answer}</Text>
          <Text style={styles.answerSource}>{assistant.responseSource === 'local' ? 'On-device response · Simulation' : 'AI suggestion · Based on your permitted simulation snapshot'}</Text>
          <AssistantProposal response={response} compact={compact} devices={assistant.proposalDevices ?? context.devices}
            canReview={response.routine ? assistant.canReviewRoutine && Boolean(onReviewRoutine) : canReview}
            onReview={review} onPreview={onPreview ? preview : undefined} />
        </View>}
      </ScrollView>
      <View style={styles.composer}>
        {speech.error && <Text accessibilityRole="alert" style={styles.detail}>{speech.error}</Text>}
        {speech.listening && <Text accessibilityLiveRegion="polite" style={styles.detail}>Listening… Your words fill the question. Tap Send when ready.</Text>}
        <View style={styles.inputRow}>
          <TextInput accessibilityLabel="Question for Vanta assistant" value={input} onChangeText={setInput} onFocus={() => { pauseVoiceForInput(); setInputFocused(true); }} placeholder={assistant.canFollowUp ? 'Ask a follow-up…' : roomId ? 'Ask about this room…' : 'Ask about your home…'} placeholderTextColor={theme.colors.muted} maxLength={600} editable={!asking && !speech.listening} returnKeyType="send" onSubmitEditing={send} style={styles.input} />
          {Platform.OS !== 'web' && <Pressable accessibilityLabel={speech.listening ? 'Finish assistant dictation' : 'Dictate assistant question'} accessibilityState={{ disabled: asking || !context.available, busy: speech.listening }} disabled={asking || !context.available} onPress={() => { pauseVoiceForInput(); Keyboard.dismiss(); if (speech.listening) speech.stop(); else void speech.start(); }} style={[styles.inputAction, speech.listening && styles.listening, (asking || !context.available) && styles.disabled]}><Ionicons name={speech.listening ? 'stop-outline' : 'mic-outline'} size={20} color={theme.colors.accentText} /></Pressable>}
          <Pressable accessibilityLabel="Send assistant question" accessibilityState={{ disabled: !canAsk || asking || speech.listening || !input.trim() }} disabled={!canAsk || asking || speech.listening || !input.trim()} onPress={send} style={[styles.inputAction, styles.send, (!canAsk || asking || speech.listening || !input.trim()) && styles.disabled]}><Ionicons name="arrow-up" size={22} color={theme.colors.bg0} /></Pressable>
        </View>
        <Text style={styles.consent}>{assistant.canFollowUp
          ? 'Send shares the last question and answer with OpenAI along with this question and current permitted simulation settings. New topic clears that context.'
          : 'Send shares your question, room/device names and permitted simulation settings with OpenAI. Camera feeds and account details are not added.'}{Platform.OS !== 'web' ? ' Dictation uses your phone’s speech service.' : ''}</Text>
      </View>
    </>}
    </View>
  </CinematicSurface>;
  // Keep the hook and review state above Modal: native Modal unmounts its children while hidden.
  // A preview can therefore dismiss the native window without losing the private scene proposal.
  return modal ? <Modal transparent visible={!previewing} animationType="none" onRequestClose={close}>
    <SafeAreaView style={styles.modalOverlay}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalWrap}>{content}</KeyboardAvoidingView></SafeAreaView>
  </Modal> : content;
}
