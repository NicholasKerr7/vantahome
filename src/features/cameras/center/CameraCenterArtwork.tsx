import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../../../theme/theme';
import type { CameraCenterCamera } from './CameraCenterTypes';
import { cameraCenterStyles as styles } from './CameraCenterStyles';

/** Fixed mounts use local stills from the 3D property. These illustrations cannot verify physical coverage. */
export const cameraCenterArtworkSources = {
  entry: require('../../../../assets/camera-views/entry.jpg'),
  driveway: require('../../../../assets/camera-views/driveway.jpg'),
  terrace: require('../../../../assets/camera-views/terrace.jpg'),
  'south-wall': require('../../../../assets/camera-views/south-wall.jpg'),
  veranda: require('../../../../assets/camera-views/veranda.jpg'),
  garden: require('../../../../assets/camera-views/garden.jpg'),
  rear: require('../../../../assets/camera-views/rear.jpg'),
  pavilion: require('../../../../assets/camera-views/pavilion.jpg'),
  arrival: require('../../../../assets/camera-views/arrival.jpg'),
  generic: require('../../../../assets/cinematic/room-grounds.jpg'),
} as const satisfies Record<CameraCenterCamera['view'], number>;

/** Show an aspect-preserving packaged illustration with no URL, audio, persistent media cache or animation loop. */
export function CameraCenterArtwork({ view }: { view: CameraCenterCamera['view'] }) {
  const [failedView, setFailedView] = useState<CameraCenterCamera['view'] | null>(null);
  return <View testID={`camera-center-art-${view}`} style={styles.artwork} accessible={false}
    accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
    {failedView === view ? <View style={[styles.stage, styles.unavailable]}>
      <Ionicons name="image-outline" size={28} color={theme.colors.accentText} />
      <Text style={styles.unavailableTitle}>Illustration unavailable</Text>
    </View> : <Image source={cameraCenterArtworkSources[view]} style={styles.artworkImage} contentFit="contain"
      cachePolicy="memory" recyclingKey={`camera-center-${view}`} transition={0} accessible={false}
      onError={() => setFailedView(view)} />}
  </View>;
}
