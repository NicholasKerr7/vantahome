import 'react-native-url-polyfill/auto';
import React from 'react';
import { registerRootComponent } from 'expo';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import RendererLab from '../../src/features/renderer-lab/RendererLab';
import { labColors } from '../../src/features/renderer-lab/styles';
import { canShareDemoDevices } from '../../src/features/three-d-home/simulationSession';
import { runtimeMode } from '../../src/config/runtimeMode';
import { useHomeStore } from '../../src/store/useHomeStore';

/** Mount the comparison only for the isolated, offline demo. Never start the household app. */
function LabApp() {
  const allowed = useHomeStore((state) => canShareDemoDevices(state, runtimeMode));
  return <SafeAreaProvider>
    <SafeAreaView style={styles.screen}>
      {allowed ? <RendererLab active /> : <Text style={styles.notice}>VantaHome Lab requires the offline demo.</Text>}
    </SafeAreaView>
  </SafeAreaProvider>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: labColors.background },
  notice: { color: labColors.text, textAlign: 'center', padding: 24 },
});

registerRootComponent(LabApp);
