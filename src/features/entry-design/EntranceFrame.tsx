import React, { useState, type PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import Pressable from '../../components/Pressable';
import { EntranceStage } from './EntranceStage';
import { entranceColors as colors } from './entranceColors';

type FrameProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  eyebrow?: string;
  busy?: boolean;
  preview?: boolean;
  onClose?: () => void;
}>;

/** Keep the wordmark steady as the credential panel gives way to the home check. */
export function EntranceMasthead({ onClose }: { onClose?: () => void }) {
  return <SafeAreaView edges={['top', 'left', 'right']}>
      <View style={styles.masthead}>
        <Text style={styles.brand} maxFontSizeMultiplier={1.4}>VANTA<Text style={styles.brandTail}>HOME</Text></Text>
        {onClose && <Pressable style={styles.close} onPress={onClose} accessibilityLabel="Close account access">
          <Ionicons name="close" size={22} color={colors.title} />
        </Pressable>}
      </View>
    </SafeAreaView>;
}

/** Keep the entry doors behind the controls in portrait and alongside them on wide tablets. */
export function EntranceFrame({ title, subtitle, eyebrow = 'Private access', busy, preview, onClose, children }: FrameProps) {
  const { width, height } = useWindowDimensions();
  const wide = width >= 900 && width > height;
  const compact = height < 740 || width <= 350;
  // Any interaction ends the introductory light for this visit, including a hardware keyboard.
  const [interacted, setInteracted] = useState(false);
  const stopIntro = () => setInteracted(true);

  const courtyard = <View style={[styles.hero, compact && styles.heroCompact, wide && styles.heroWide]}>
    <View style={wide ? StyleSheet.absoluteFill : styles.backdrop}>
      <EntranceStage phase={busy ? 'checking' : 'rest'} paused={preview || (interacted && !busy)} />
      {wide && <LinearGradient colors={['transparent', colors.background]} start={FADE_START} end={FADE_END} style={styles.edge} />}
    </View>
    <EntranceMasthead onClose={onClose} />
  </View>;

  return <KeyboardAvoidingView style={[styles.root, wide && styles.split]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    {wide && courtyard}
    <ScrollView onTouchStart={stopIntro} onFocus={stopIntro} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} bounces={false} overScrollMode="never"
      decelerationRate="normal" showsVerticalScrollIndicator={false} automaticallyAdjustContentInsets={false}>
      {!wide && courtyard}
      <SafeAreaView edges={wide ? ALL_EDGES : PANEL_EDGES} style={[styles.slot, compact && styles.slotCompact, wide && styles.slotWide]}>
        <View style={[styles.panel, compact && styles.panelCompact]}>
          <View style={styles.heading}>
            <View style={styles.kicker}>
              <Ionicons name={preview ? 'eye-outline' : 'lock-closed-outline'} size={14} color={colors.bronze} />
              <Text style={styles.eyebrow}>{preview ? 'Account access preview' : eyebrow}</Text>
            </View>
            <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          </View>
          {children}
          {preview && <Text style={styles.preview}>Explore the screens. Account creation, email delivery and sign-in are disabled in this preview.</Text>}
        </View>
      </SafeAreaView>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const PANEL_EDGES = ['bottom', 'left', 'right'] as const;
const ALL_EDGES = ['top', ...PANEL_EDGES] as const;
const FADE_START = { x: 0, y: 0.5 };
const FADE_END = { x: 1, y: 0.5 };
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  split: { flexDirection: 'row' },
  scroll: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  hero: { width: '100%', flexGrow: 1, minHeight: 174 },
  heroCompact: { minHeight: 104 },
  heroWide: { width: '54%', flexGrow: 0 },
  backdrop: { ...StyleSheet.absoluteFillObject, bottom: -56 },
  edge: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '24%' },
  masthead: { alignItems: 'center', justifyContent: 'center', minHeight: 56 },
  brand: { fontSize: 14, color: colors.title, fontWeight: '700', letterSpacing: 4, textShadowColor: '#070413', textShadowRadius: 9 },
  brandTail: { color: '#E3CCFF', fontWeight: '300' },
  close: { position: 'absolute', right: 12, height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: 'rgba(13,11,24,0.8)' },
  slot: { width: '100%', maxWidth: 498, paddingHorizontal: 16, paddingBottom: 16 },
  slotCompact: { paddingHorizontal: 10, paddingBottom: 8 },
  slotWide: { paddingHorizontal: 24, paddingVertical: 20 },
  panel: { borderRadius: 28, borderWidth: 1, borderColor: '#393346', borderTopColor: '#725D63', backgroundColor: colors.panel, padding: 22, gap: 15 },
  panelCompact: { borderRadius: 22, padding: 16, gap: 10 },
  heading: { gap: 7 },
  kicker: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  eyebrow: { flexShrink: 1, color: colors.bronze, fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 2.1 },
  title: { color: colors.title, fontSize: 31, fontWeight: '500', letterSpacing: -0.9 },
  titleCompact: { fontSize: 26 },
  subtitle: { color: colors.soft, fontSize: 14, lineHeight: 20 },
  preview: { color: colors.soft, fontSize: 12, textAlign: 'center', lineHeight: 18 },
});
