import React, { type PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import Pressable from '../../components/Pressable';
import VantaHomeMark from '../../components/VantaHomeMark';
import { EntranceStage } from '../entry-design/EntranceStage';
import { entranceColors as colors } from '../entry-design/entranceColors';

type FrameProps = PropsWithChildren<{
  onBack: () => void;
  onRefresh?: () => void;
  busy: boolean;
  completed: boolean;
}>;

/** Use the same entrance as login, kept still during private reviews and unrelated to any actual gate. */
function PropertySeal({ completed, wide, compact }: { completed: boolean; wide: boolean; compact: boolean }) {
  return <View style={[styles.scene, compact && styles.sceneShort, wide && styles.sceneWide]} pointerEvents="none">
    <View style={styles.art} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <EntranceStage phase="rest" paused />
      <LinearGradient style={styles.art} colors={['transparent', 'rgba(13,11,24,0.12)', colors.panel]} />
    </View>
    <View style={styles.seal}>
      <VantaHomeMark size={30} decorative />
      <Text style={[styles.sealText, completed && styles.confirmed]}>{completed ? 'TRANSFER CONFIRMED' : 'HOME OWNERSHIP'}</Text>
    </View>
  </View>;
}

/** Keep navigation outside the protected panel, including when the keyboard occupies the lower screen. */
export function OwnershipFrame({ onBack, onRefresh, busy, completed, children }: FrameProps) {
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width >= 850 && width > height && fontScale < 1.4;
  const compact = height < 760 || fontScale > 1.2;
  return <SafeAreaView style={styles.root}>
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.frame, wide && styles.wide]}>
        <View style={styles.top}>
          <Pressable accessibilityLabel="Go back" style={styles.back} onPress={onBack}>
            <Ionicons name="chevron-back-outline" size={21} color={colors.title} />
            <Text style={styles.label}>Household</Text>
          </Pressable>
          {!!onRefresh && <Pressable accessibilityLabel="Refresh status" style={styles.refresh}
            accessibilityState={{ disabled: busy }} onPress={onRefresh} disabled={busy}>
            <Ionicons name="refresh-outline" size={21} color={busy ? colors.muted : colors.violet} />
          </Pressable>}
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} bounces={false}
          keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" decelerationRate="normal"
          directionalLockEnabled nestedScrollEnabled overScrollMode="never" showsVerticalScrollIndicator={false}>
          <View style={[styles.panel, wide && styles.split]}>
            <PropertySeal wide={wide} compact={compact} completed={completed} />
            <View style={[styles.body, compact && styles.bodyShort, wide && styles.bodyWide]}>{children}</View>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1, minHeight: 0 },
  frame: { flex: 1, minHeight: 0, width: '100%', maxWidth: 592, alignSelf: 'center', paddingHorizontal: 16 },
  wide: { maxWidth: 1120, paddingHorizontal: 24 },
  top: { alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 12, paddingVertical: 4 },
  back: { minHeight: 44, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  refresh: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.title, fontWeight: '500', fontSize: 16, flexShrink: 1 },
  scroll: { flex: 1, minHeight: 0, ...Platform.select({ web: { overscrollBehavior: 'contain' as const } }) },
  content: { flexGrow: 1, justifyContent: 'center', paddingVertical: 8 },
  panel: { borderRadius: 28, overflow: 'hidden', backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line },
  split: { flexDirection: 'row', minHeight: 452 },
  scene: { overflow: 'hidden', minHeight: 158, justifyContent: 'flex-end', paddingHorizontal: 18, paddingTop: 36 },
  sceneShort: { minHeight: 92 },
  sceneWide: { flex: 1, padding: 24, justifyContent: 'flex-end' },
  art: { ...StyleSheet.absoluteFillObject },
  seal: { flexDirection: 'row', gap: 10, alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 5 },
  sealText: { color: colors.bronze, fontSize: 11, fontWeight: '600', letterSpacing: 1.8, flexShrink: 1 },
  confirmed: { color: colors.violet },
  body: { padding: 18, gap: 12, minWidth: 0 },
  bodyShort: { padding: 14, gap: 9 },
  bodyWide: { flex: 1, padding: 26, justifyContent: 'center' },
});
