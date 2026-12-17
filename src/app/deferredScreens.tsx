import React, { type ComponentType } from "react";

/**
 * Resolve each bundled component only when React first mounts that branch.
 * A stable wrapper keeps route state across renders. Metro caches each synchronous
 * require, so switching routes needs neither a network request nor a fallback UI.
 */
function onDemand<Props extends object>(load: () => ComponentType<Props>) {
  /** Preserve the screen's own props, including navigation and account callbacks. */
  return function DeferredScreen(props: Props) {
    const Screen = load();
    return <Screen {...props} />;
  };
}

export const AccountSecurityScreen = onDemand(() =>
  require("../screens/AccountSecurityScreen").default as typeof import("../screens/AccountSecurityScreen").default);
export const AuditLogScreen = onDemand(() =>
  require("../screens/AuditLogScreen").default as typeof import("../screens/AuditLogScreen").default);
export const AuthRequiredScreen = onDemand(() =>
  require("../screens/AuthRequiredScreen").default as typeof import("../screens/AuthRequiredScreen").default);
export const AuthScreen = onDemand(() =>
  require("../screens/AuthScreen").default as typeof import("../screens/AuthScreen").default);
export const AutomationBuilderScreen = onDemand(() =>
  require("../screens/AutomationBuilderScreen").default as typeof import("../screens/AutomationBuilderScreen").default);
export const CameraViewerScreen = onDemand(() =>
  require("../screens/CameraViewerScreen").default as typeof import("../screens/CameraViewerScreen").default);
export const CamerasScreen = onDemand(() =>
  require("../screens/CamerasScreen").default as typeof import("../screens/CamerasScreen").default);
export const CommandFeedbackProvider = onDemand(() =>
  require("../components/command-feedback/CommandFeedbackProvider").default as typeof import("../components/command-feedback/CommandFeedbackProvider").default);
export const DeviceDetailRoute = onDemand(() =>
  require("../screens/DeviceDetailRoute").default as typeof import("../screens/DeviceDetailRoute").default);
export const HomeAccessScreen = onDemand(() =>
  require("../features/home-access/HomeAccessScreen").default as typeof import("../features/home-access/HomeAccessScreen").default);
export const HomeNavigator = onDemand(() =>
  require("./HomeNavigator").default as typeof import("./HomeNavigator").default);
export const ManageRoomsScreen = onDemand(() =>
  require("../screens/ManageRoomsScreen").default as typeof import("../screens/ManageRoomsScreen").default);
export const ModelHomeSync = onDemand(() =>
  require("../features/three-d-home/ModelHomeSync").default as typeof import("../features/three-d-home/ModelHomeSync").default);
export const NotificationsScreen = onDemand(() =>
  require("../screens/NotificationsScreen").default as typeof import("../screens/NotificationsScreen").default);
export const PasswordRecoveryScreen = onDemand(() =>
  require("../screens/PasswordRecoveryScreen").default as typeof import("../screens/PasswordRecoveryScreen").default);
export const ProfileScreen = onDemand(() =>
  require("../screens/ProfileScreen").default as typeof import("../screens/ProfileScreen").default);

/** Only Room hosts a device bottom sheet. Scope its portal and animations to this authorized route. */
export function RoomScreen(props: React.ComponentProps<typeof import("../screens/RoomScreen").default>) {
  const { BottomSheetModalProvider } = require("@gorhom/bottom-sheet") as typeof import("@gorhom/bottom-sheet");
  const Screen = require("../screens/RoomScreen").default as typeof import("../screens/RoomScreen").default;
  return <BottomSheetModalProvider><Screen {...props} /></BottomSheetModalProvider>;
}
