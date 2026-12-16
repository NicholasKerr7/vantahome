import React, { useCallback, useEffect, useId, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useDecorativeMotionState } from '../../components/useDecorativeMotion';
import EntranceFilm from './EntranceFilm';
import { entranceColors as colors } from './entranceColors';

const CLOSED = require('../../../assets/brand/entrance/closed.jpg');
const OPEN = require('../../../assets/brand/entrance/open.jpg');

type StageProps = {
  phase: 'rest' | 'checking' | 'admitted' | 'unavailable';
  paused?: boolean;
};

/** A single brief response in the reader, never a timer for account progress. */
function ReaderLight({ checking }: { checking: boolean }) {
  const gradient = 'entrance-light-' + useId().replace(/:/g, '');
  const intensity = useSharedValue(0);
  const glow = useAnimatedStyle(() => ({ opacity: intensity.value }), [intensity]);
  useEffect(() => {
    intensity.value = withSequence(
      withTiming(checking ? 1 : 0.68, { duration: checking ? 200 : 520 }),
      withTiming(0, { duration: 740 }),
    );
    return () => cancelAnimation(intensity);
  }, [checking, intensity]);
  return <Animated.View style={[styles.reader, glow]} testID="entrance-reader">
    <Svg width="100%" height="100%">
      <Defs>
        <RadialGradient id={gradient} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#F2E7FF" stopOpacity="0.82" />
          <Stop offset="0.16" stopColor="#C074FF" stopOpacity="0.58" />
          <Stop offset="1" stopColor="#A651FF" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${gradient})`} />
    </Svg>
    <LinearGradient style={styles.glimmer} start={LEFT} end={RIGHT}
      colors={['rgba(197,128,255,0)', '#CA93FF', '#FAEDFF', '#CA93FF', 'rgba(197,128,255,0)']} />
  </Animated.View>;
}

/** Consume the reveal on motion changes, app suspension, decode failure or completion. */
function GateReveal({ animate, pending }: { animate: boolean; pending: boolean }) {
  const [finished, setFinished] = useState(false);
  const finish = useCallback(() => setFinished(true), []);
  const still = finished || (!pending && !animate);
  useEffect(() => {
    if (still) return;
    // A stalled decoder must never leave the poster closed indefinitely.
    const timeout = setTimeout(finish, 1800);
    return () => clearTimeout(timeout);
  }, [still, finish]);
  useEffect(() => { if (still) finish(); }, [still, finish]);
  return <>
    <Image testID="entrance-open" style={[styles.poster, !still && styles.hidden]}
      source={OPEN} resizeMode="cover" fadeDuration={0} accessible={false} />
    {animate && !still && <EntranceFilm onFinish={finish} />}
  </>;
}

/** A fictional, bundled facade. Its only input is presentation state, never gate control or user data. */
export function EntranceStage({ phase, paused = false }: StageProps) {
  const { allowed, reducedMotion } = useDecorativeMotionState(!paused && phase !== 'unavailable');
  return <View style={styles.stage} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Image testID="entrance-closed" source={CLOSED} style={styles.poster} resizeMode="cover" fadeDuration={0} accessible={false} />
    {phase === 'admitted'
      ? <GateReveal animate={allowed} pending={!paused && reducedMotion === null} />
      : allowed && <ReaderLight checking={phase === 'checking'} />}
    <LinearGradient style={StyleSheet.absoluteFill} locations={[0, 0.25, 0.65, 1]}
      colors={['rgba(9,6,27,0.89)', 'rgba(9,6,27,0.06)', 'rgba(13,11,24,0)', colors.background]} />
  </View>;
}

const LEFT = { x: 0, y: 0.5 };
const RIGHT = { x: 1, y: 0.5 };
const styles = StyleSheet.create({
  stage: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, overflow: 'hidden' },
  poster: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  reader: { width: 128, height: 128 },
  glimmer: { position: 'absolute', top: '50%', left: -30, right: -30, height: 1 },
  hidden: { opacity: 0 },
});
