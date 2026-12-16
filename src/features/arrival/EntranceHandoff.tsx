import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { EntranceMasthead } from '../entry-design/EntranceFrame';
import { entranceColors } from '../entry-design/entranceColors';
import { EntranceStage } from '../entry-design/EntranceStage';
import { arrivalStyles as styles } from './arrivalStyles';
import type { EntrancePresentation } from './useEntranceJourney';

const FADE_START = { x: 0, y: 0.5 };
const FADE_END = { x: 1, y: 0.5 };

type EntranceHandoffProps = {
  presentation: EntrancePresentation;
  signingOut: boolean;
  wide: boolean;
  message: string;
  detailed: boolean;
};

/** Keep the same generic entrance mounted behind checking, admission and recovery. */
export function EntranceHandoff({ presentation, signingOut, wide, message, detailed }: EntranceHandoffProps) {
  const still = presentation === 'still';
  // A late verification can race a sign-out request. Keep the entrance closed while it settles.
  const phase = signingOut ? 'rest' : still ? 'admitted' : presentation;
  const admitted = phase === 'admitted';
  return <>
    <View style={wide ? styles.entranceWide : styles.entrance} pointerEvents="none"
      accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* The stage resolves motion preferences itself. An unknown preference is not a pause. */}
      <EntranceStage phase={phase} paused={still || signingOut} />
      {wide && <LinearGradient style={styles.entranceShade} start={FADE_START} end={FADE_END}
        colors={['transparent', entranceColors.background]} />}
      <EntranceMasthead />
    </View>
    {!detailed && <SafeAreaView style={[styles.entranceStatus, wide && styles.entranceStatusWide]}>
      <ScrollView directionalLockEnabled contentContainerStyle={styles.entranceMessage} showsVerticalScrollIndicator={false}
        bounces={false} overScrollMode="never" decelerationRate="normal">
        <View style={styles.entranceSeal} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Ionicons name={admitted ? 'checkmark' : 'lock-closed-outline'} size={21} color={admitted ? entranceColors.violet : entranceColors.bronze} />
        </View>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.entranceHeading}>
          {signingOut ? 'Signing out…' : admitted ? 'Access verified' : message}
        </Text>
        {admitted && <Text accessibilityLiveRegion="polite" style={styles.description}>{message}</Text>}
      </ScrollView>
    </SafeAreaView>}
  </>;
}
