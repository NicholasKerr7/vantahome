import React, { useId, useMemo } from 'react';
import { Animated, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, G, LinearGradient as Paint, Path, Rect, Stop } from 'react-native-svg';
import { curtainBrass, curtainLandscape, curtainPleats, curtainSilk, curtainSky } from '../../../packages/home-scene/src/BlindsControllerArtwork';
import { blindsControllerMaterials, blindsControllerStyles as styles, curtainPanelMotion } from './BlindsControllerStyles';
import { useDevicePositionMotion } from './useDevicePositionMotion';

/** Draw a stationary sunset behind two independently anchored halves of the same textile. */
export function CurtainWindow({ position, compact, motionAllowed }: { position: number; compact: boolean; motionAllowed: boolean }) {
  const id = useId().replace(/:/g, '');
  const animated = useDevicePositionMotion(position, motionAllowed);
  const motion = useMemo(() => curtainPanelMotion(animated), [animated]);
  return <LinearGradient testID="curtain-window-preview" colors={blindsControllerMaterials.window}
    style={[styles.window, compact && styles.windowCompact]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <View style={styles.curtainFrame}>
      <Svg width="100%" height="100%" viewBox="0 0 260 200" preserveAspectRatio="none" aria-hidden>
        <Defs>
          <Paint id={id + '-sky'} x1="0%" x2="0%" y1="0%" y2="100%">
            {curtainSky.map(([offset, stopColor]) => <Stop key={offset} offset={offset} stopColor={stopColor} />)}
          </Paint>
          <Paint id={id + '-brass'} x1="0%" x2="0%" y1="0%" y2="100%">
            {curtainBrass.map(([offset, stopColor]) => <Stop key={offset} offset={offset} stopColor={stopColor} />)}
          </Paint>
        </Defs>
        <Rect x={3} y={10} width={254} height={181} rx={6} fill="#241929" />
        <Rect x={26} y={15} width={208} height={163} fill={`url(#${id}-sky)`} />
        <Circle cx={159} cy={73} r={24} fill="#FFDE9D" opacity={0.2} />
        <Circle cx={159} cy={73} r={15} fill="#FFF0CA" />
        {curtainLandscape.map(({ d, fill }) => <Path key={d} d={d} fill={fill} />)}
        <Rect x={0} y={7} width={260} height={11} rx={4} fill={`url(#${id}-brass)`} />
        <Rect x={4} y={190} width={252} height={3} rx={1.5} fill={`url(#${id}-brass)`} />
      </Svg>
      {['left', 'right'].map(side => <Animated.View key={side} testID={`curtain-panel-${side}`}
        style={[styles.curtainPanel, side === 'left' ? styles.curtainLeft : styles.curtainRight, motion]}>
        <Svg width="100%" height="100%" viewBox="0 0 130 200" preserveAspectRatio="none" aria-hidden>
          <Defs>
            <Paint id={id + side} x1="0%" y1="0%" x2="100%" y2="0%">
              {curtainSilk.map(([offset, stopColor]) => <Stop key={offset} offset={offset} stopColor={stopColor} />)}
            </Paint>
          </Defs>
          <G transform={side === 'left' ? undefined : 'translate(130 0) scale(-1 1)'}>
            {curtainPleats.map(({ x, path, seam }) => <G key={x} transform={`translate(${x} 0)`}>
              <Path d={path} fill={`url(#${id}${side})`} />
              <Path d={seam} fill="#F8D6A0" opacity={0.66} />
            </G>)}
          </G>
        </Svg>
      </Animated.View>)}
    </View>
  </LinearGradient>;
}
