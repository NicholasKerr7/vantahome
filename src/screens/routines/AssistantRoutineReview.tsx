import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { DeepScreen } from '../../components/deep/DeepScreen';
import { assistantAuthorizationFingerprint } from '../../features/home-assistant/assistantContext';
import { consumeAssistantRoutine } from '../../features/home-assistant/assistantRoutineDraft';
import { useHomeStore } from '../../store/useHomeStore';
import type { RoutineDraft } from '../../store/routineModel';
import { theme } from '../../theme/theme';
import { RoutineEditor } from '../AutomationBuilderScreen';

type Props = {
  token: string;
  onClose: () => void;
  onSaved: (notice: string) => void;
};

/** Consume after mount so repeated renders and React strict checks cannot spend a receipt twice. */
export default function AssistantRoutineReview({ token, onClose, onSaved }: Props) {
  const consumed = useRef<string | null>(null);
  const [review, setReview] = useState<{ token: string; draft: RoutineDraft | null; scope: string }>();
  useEffect(() => {
    if (consumed.current === token) return;
    consumed.current = token;
    const scope = assistantAuthorizationFingerprint(useHomeStore.getState());
    setReview({ token, draft: consumeAssistantRoutine(token), scope });
  }, [token]);

  if (review?.token === token && review.draft) {
    return <RoutineEditor key={token} params={{}} assistant={{
      draft: review.draft, scope: review.scope, scopeFor: assistantAuthorizationFingerprint,
    }}
      onClose={onClose} onSaved={onSaved} />;
  }
  return <DeepScreen title="Review routine" eyebrow="ASK · SIMULATION" onBack={onClose}>
    <Text accessibilityLiveRegion="polite" style={styles.notice}>
      {review?.token === token && !review.draft ? 'This draft expired or your access changed. Ask Vanta for a fresh routine.' : 'Checking your draft…'}
    </Text>
  </DeepScreen>;
}

const styles = StyleSheet.create({
  notice: { color: theme.colors.subtext, fontSize: 15, lineHeight: 22, padding: 20 },
});
