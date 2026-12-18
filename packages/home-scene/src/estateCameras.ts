/** Only these exterior cameras may be absent from a stored Preview 138 home. */
export const ADDED_CAMERA_IDS = [
  'south-wall-camera', 'veranda-camera', 'garden-camera', 'rear-camera', 'pavilion-camera', 'arrival-camera',
] as const;

/** Only fixed estate cameras share the site's articulated mounts. Owner-placed devices keep their own poses. */
export const ESTATE_CAMERA_IDS = ['entry-camera', 'drive-camera', 'terrace-camera', ...ADDED_CAMERA_IDS] as const;

const mounted = new Set<string>(ESTATE_CAMERA_IDS);

/** Avoid drawing a second LED through the generic fixture path. */
export function isEstateCamera(id: string): id is typeof ESTATE_CAMERA_IDS[number] {
  return mounted.has(id);
}
