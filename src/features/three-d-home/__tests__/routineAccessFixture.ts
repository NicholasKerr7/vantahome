import { FULL_SCENE_ACCESS } from '../../../../packages/home-scene/src/sceneAccess';

/** A fully authorized host grants shortcuts separately from the standalone renderer's controls. */
export const FULL_ROUTINE_ACCESS = { ...FULL_SCENE_ACCESS, routineDeviceIds: FULL_SCENE_ACCESS.deviceIds };
