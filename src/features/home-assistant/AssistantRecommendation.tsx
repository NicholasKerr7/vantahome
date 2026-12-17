import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Pressable from '../../components/Pressable';
import { useHomeStore } from '../../store/useHomeStore';
import { theme } from '../../theme/theme';
import { assistantContextIsCurrent, type AssistantContext } from './assistantContext';
import { assistantRecommendations, type AssistantIdea } from './assistantRecommendations';

type Props = { context: AssistantContext; onChoose: (question: string) => void };
const icons = {
  light: 'bulb-outline', ac: 'snow-outline', blinds: 'partly-sunny-outline', fan: 'leaf-outline',
  tv: 'tv-outline', speaker: 'volume-medium-outline',
} as const;

/** Offer one idea at a time. The selection is local to the current room and resets on access changes. */
export function AssistantRecommendation({ context, onChoose }: Props) {
  const scenes = useHomeStore(state => state.scenes);
  const active = useHomeStore(state => assistantContextIsCurrent(context, state));
  const fahrenheit = useHomeStore(state => state.profile.tempUnit === 'F');
  const [choice, setChoice] = useState<{ scope: string; topic: AssistantIdea['topic'] } | null>(null);
  if (!active) return null;
  const ideas = assistantRecommendations(context, scenes, fahrenheit);
  const index = choice?.scope === context.fingerprint ? Math.max(0, ideas.findIndex(i => i.topic === choice.topic)) : 0;
  const current = ideas[index];
  if (!current) return null;

  /** Recheck account and room grants before an older card can put text into the composer. */
  function choose() {
    if (assistantContextIsCurrent(context, useHomeStore.getState())) onChoose(current.question);
  }

  return <View style={styles.card} testID="assistant-recommendation">
    <Pressable style={styles.idea} onPress={choose} accessibilityLabel={`Ask about this suggestion. ${current.title}. ${current.reason}`}
      accessibilityHint="Fills an editable question for you to review and send">
      <View style={styles.icon}><Ionicons name={icons[current.topic]} size={20} color={theme.colors.accentText} /></View>
      <View style={styles.copy} accessibilityLiveRegion="polite">
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.reason}>{current.reason}</Text>
      </View>
    </Pressable>
    {ideas.length > 1 && <Pressable style={styles.cycle} accessibilityLabel="Another suggestion"
      onPress={() => setChoice({ scope: context.fingerprint, topic: ideas[(index + 1) % ideas.length].topic })}>
      <Ionicons name="refresh-outline" size={19} color={theme.colors.accentText} />
    </Pressable>}
  </View>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', minWidth: 0, borderWidth: 1, borderColor: theme.colors.glow,
    borderRadius: theme.radius.md, backgroundColor: theme.colors.surfaceRaised, paddingRight: theme.spacing(0.5) },
  idea: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: theme.spacing(1.25),
    padding: theme.spacing(1.25), minHeight: 60, borderRadius: theme.radius.md },
  icon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: theme.colors.overlay },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  title: { color: theme.colors.text, fontSize: 14, lineHeight: 18, fontWeight: '600' },
  reason: { color: theme.colors.subtext, fontSize: 11, lineHeight: 15 },
  cycle: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.sm },
});
