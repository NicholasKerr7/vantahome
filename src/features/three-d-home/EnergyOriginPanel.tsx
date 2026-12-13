import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { readEnergyProvenance } from '../../../packages/home-scene/src/energyProvenance';
import type { EnergyRuntime } from '../../../packages/home-scene/src/energySimulation';
import { ENERGY_ORIGIN_VIEWS, formatOriginDuration, formatOriginEnergy, formatSolarShare, originAccountingRows, originRingSegments, type EnergyOriginView, type EnergyOriginSummary } from '../../../packages/home-scene/src/energyOriginPresentation';
import { energyOriginStyles as styles } from './EnergyOriginStyles';

interface Props { runtime?: EnergyRuntime | null; canView: boolean; paused: boolean; pauseReason?: string; compact?: boolean }

/** A static vector orbit displays actual source proportions without animation, timers or a GPU scene. */
function OriginOrbit({ summary, battery, compact }: { summary: EnergyOriginSummary; battery: boolean; compact: boolean }) {
  const circumference = 2 * Math.PI * 37;
  return <View style={[styles.orbit, compact && styles.orbitCompact]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={45} fill="none" stroke="#705385" strokeWidth={0.5} strokeDasharray="1 5" />
      <Circle cx={50} cy={50} r={37} fill="none" stroke="#34283F" strokeWidth={5} />
      {originRingSegments(summary, battery).map((segment) => <Circle key={segment.id} cx={50} cy={50} r={37} fill="none" stroke={segment.color} strokeWidth={5}
        strokeDasharray={[segment.length / 100 * circumference, (100 - segment.length) / 100 * circumference]}
        strokeDashoffset={-segment.offset / 100 * circumference} rotation={-90} origin="50, 50" />)}
      <Path d="M44 53 49 43 54 49 59 40 M42 60H60" fill="none" stroke="#DEC6F3" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </View>;
}

/** Keep whole-home source history read-only, bounded and separate from equipment control. */
export function EnergyOriginPanel({ runtime, canView, paused, pauseReason, compact = false }: Props) {
  const [view, setView] = useState<EnergyOriginView>('home');
  if (!canView || !runtime) return <View accessibilityLabel="Energy source tracking" style={styles.empty}>
    <Text style={styles.kicker}>ENERGY ORIGINS</Text><Text style={styles.emptyTitle}>Every source, accounted for</Text>
    <Text style={styles.emptyBody}>{canView ? 'Start energy simulation in Power flow to track the home’s solar share and the origin of stored energy.' : 'Whole-home energy access is required to view source history.'}</Text>
    <Text style={styles.note}>99% annual solar goal · Simulation first</Text>
  </View>;
  const summary = readEnergyProvenance(runtime);
  const battery = view === 'battery';
  const total = battery ? summary.batteryKwh : summary.totalDeliveredKwh;
  const inactive = paused || !runtime.enabled;
  return <View accessibilityLabel="Energy source tracking" testID="energy-origin-panel" style={[styles.panel, compact && styles.panelCompact]}>
    <View style={[styles.hero, compact && styles.heroCompact]}>
      <OriginOrbit summary={summary} battery={battery} compact={compact} />
      <View style={styles.headline}><Text style={styles.kicker}>{battery ? 'BATTERY ORIGIN' : 'SOLAR TO HOME'}</Text>
        <Text style={[styles.value, compact && styles.valueCompact]}>{battery ? formatOriginEnergy(summary.batteryKwh) : formatSolarShare(summary.solarPercent)}</Text>
        <Text style={styles.goal}>{battery ? 'Known sources + opening charge' : '99% annual goal · Simulated share'}</Text>
        <Text style={styles.note}>{`${inactive ? 'Tracking paused · ' : ''}${formatOriginDuration(summary.trackedSeconds)}`}</Text>
      </View>
    </View>
    <View accessibilityRole="radiogroup" accessibilityLabel="Source ledger view" style={styles.tabs}>
      {ENERGY_ORIGIN_VIEWS.map((tab) => <Pressable key={tab.id} accessibilityRole="radio" accessibilityLabel={tab.label} accessibilityState={{ checked: view === tab.id }}
        onPress={() => setView(tab.id)} style={({ pressed }) => [styles.tab, view === tab.id && styles.tabActive, pressed && styles.pressed]}>
        <Text style={styles.tabLabel}>{tab.label}</Text>
      </Pressable>)}
    </View>
    {view === 'accounting' ? <View accessibilityLabel="Tracked energy accounting" style={styles.ledger}>
      {originAccountingRows(summary).map((row) => <View style={styles.account} key={row.label}><Text style={styles.label}>{row.label}</Text><Text style={styles.amount}>{row.value}</Text></View>)}
      <Text style={styles.note}>Imports include battery charging. Losses are not modeled.</Text>
    </View> : <View accessibilityLabel={battery ? 'Stored energy by original source' : 'Home energy by original source'} style={styles.ledger}>
      {summary.sourceRows.map((row) => {
        const value = battery ? row.storedKwh : row.deliveredKwh;
        const detail = battery ? total > 0 ? `${Math.floor(value / total * 1000) / 10}% of stored energy` : 'No stored energy'
          : `${formatOriginEnergy(row.directKwh)} direct · ${formatOriginEnergy(row.batteryDeliveredKwh)} via battery`;
        return <View key={row.id} accessible accessibilityLabel={`${row.label}: ${formatOriginEnergy(value)}. ${detail}`} style={[styles.source, compact && styles.sourceCompact]}>
          <View style={[styles.dot, styles[row.id]]} /><View style={styles.sourceCopy}><Text style={styles.label}>{row.label}</Text><Text style={styles.sourceDetail}>{detail}</Text></View>
          <Text style={styles.amount}>{formatOriginEnergy(value)}</Text>
        </View>;
      })}
    </View>}
    {summary.unservedKwh > 0 && <Text style={styles.warning}>{formatOriginEnergy(summary.unservedKwh)} unserved · Solar share covers supplied energy only.</Text>}
    <Text style={styles.note}>{inactive && paused ? pauseReason : view === 'battery'
      ? 'Battery sources use a proportional mix. Opening charge remains unknown.'
      : view === 'accounting' ? 'Since tracking began · No annual projection or measured equipment data.'
        : summary.hasTrackedEnergy ? 'Unknown origin stays in the total. This sample does not prove annual performance.' : 'No energy delivered yet. Existing charge is unknown, never assumed solar.'}</Text>
  </View>;
}
