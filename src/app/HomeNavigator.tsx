import React from 'react';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import FeatureScreenFrame from '../features/home-shell/FeatureScreenFrame';

/** Preserve nested links from existing room, camera, profile, and notification flows. */
export type HomeStackParamList = {
  Home: { cameraLocationToken?: string } | undefined;
  Automations: { deviceId?: string } | undefined;
  Scenes: { assistantDraftToken?: string; sceneEndId?: string } | undefined;
  Settings: { category: 'development'; requestId: string } | undefined;
};

const Stack = createNativeStackNavigator<HomeStackParamList>();

/** Load the renderer only after authentication has admitted the main home. */
function loadThreeDHomeScreen() {
  return require('../screens/ThreeDHomeScreen').default as typeof import('../screens/ThreeDHomeScreen').default;
}

/** Retain scene creation and execution inside the shared home frame. */
function ScenesFeature({ route, navigation }: NativeStackScreenProps<HomeStackParamList, 'Scenes'>) {
  const Screen = require('../screens/ScenesScreen').default as typeof import('../screens/ScenesScreen').default;
  return <FeatureScreenFrame title="Scenes" section="scenes"><Screen assistantDraftToken={route.params?.assistantDraftToken} sceneEndId={route.params?.sceneEndId} onSceneEndHandled={() => navigation.setParams({ sceneEndId: undefined })} /></FeatureScreenFrame>;
}

/** Retain schedules and the automation builder without a second dashboard. */
function AutomationsFeature({ route }: NativeStackScreenProps<HomeStackParamList, 'Automations'>) {
  const Screen = require('../screens/AutomationsScreen').default as typeof import('../screens/AutomationsScreen').default;
  return <FeatureScreenFrame title="Routines" section="automations"><Screen deviceId={route.params?.deviceId} /></FeatureScreenFrame>;
}

/** Keep account preferences and transport diagnostics reachable from the house. */
function SettingsFeature({ route }: NativeStackScreenProps<HomeStackParamList, 'Settings'>) {
  const Screen = require('../features/settings/SettingsWorkspace').default as typeof import('../features/settings/SettingsWorkspace').default;
  // A fresh Bridge visit targets Connection even when the stack reuses a previous Settings route.
  return <FeatureScreenFrame title="Settings" section="more">
    <Screen key={route.params?.requestId} initialCategory={route.params?.category} />
  </FeatureScreenFrame>;
}

/** One home entry replaces the old tab dashboard while preserving deep navigation. */
export default function HomeNavigator() {
  return <Stack.Navigator initialRouteName="Home" screenOptions={{ headerShown: false, animation: 'none' }}>
    <Stack.Screen name="Home" getComponent={loadThreeDHomeScreen} />
    <Stack.Screen name="Scenes" component={ScenesFeature} />
    <Stack.Screen name="Automations" component={AutomationsFeature} />
    <Stack.Screen name="Settings" component={SettingsFeature} />
  </Stack.Navigator>;
}
