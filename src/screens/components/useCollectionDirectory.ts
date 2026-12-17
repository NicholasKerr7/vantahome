import { useMemo } from 'react';
import { labelSharedDeviceNames } from './collectionDeviceLabels';
import { useShallow } from 'zustand/react/shallow';
import { selectVisibleDevices, selectVisibleRooms, useHomeStore } from '../../store/useHomeStore';
import type { CollectionDirectory } from './collectionDescriptions';
import { sceneIsVisible } from '../../features/scenes/sceneScope';

/** Keep card descriptions in the same visibility scope as the device and scene editors. */
export function useCollectionDirectory() {
  const devices = useHomeStore(useShallow(selectVisibleDevices));
  const rooms = useHomeStore(useShallow(selectVisibleRooms));
  const scenes = useHomeStore((state) => state.scenes);
  const household = useHomeStore((state) => state.household);
  return { devices, rooms, scenes: scenes.filter((scene) => sceneIsVisible(scene, rooms, devices)), household };
}

/** Share a display-only directory across the cross-room editors, search and summaries. */
export function useLabeledDirectory({ devices, rooms, scenes, household }: ReturnType<typeof useCollectionDirectory>): CollectionDirectory {
  const labeledDevices = useMemo(() => labelSharedDeviceNames(devices, rooms), [devices, rooms]);
  return { devices: labeledDevices, scenes, household };
}
