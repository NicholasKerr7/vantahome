import { StyleSheet } from 'react-native';
import { ENERGY_ORIGIN_COLORS } from '../../../packages/home-scene/src/energyOriginPresentation';
import { theme } from '../../theme/theme';

/** A compact source ledger shares the console materials and retains readable text and 44pt choices. */
export const energyOriginStyles = StyleSheet.create({
  panel: { gap: 8 }, panelCompact: { gap: 5 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderWidth: 1, borderColor: '#493655', borderRadius: 18, backgroundColor: '#130D1D' },
  heroCompact: { gap: 8, padding: 5 },
  orbit: { width: 88, height: 88 }, orbitCompact: { width: 64, height: 64 },
  headline: { flex: 1, minWidth: 0, gap: 3 },
  kicker: { color: theme.colors.accentText, fontSize: 10, letterSpacing: 1.4 },
  value: { color: theme.colors.text, fontSize: 30, lineHeight: 34, fontWeight: '300', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  valueCompact: { fontSize: 25, lineHeight: 29 },
  goal: { color: theme.colors.subtext, fontSize: 11, lineHeight: 15 },
  tabs: { flexDirection: 'row', gap: 5 },
  tab: { flex: 1, minWidth: 44, minHeight: 44, padding: 5, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#675674', borderRadius: 12, backgroundColor: '#24192F' },
  tabActive: { borderColor: theme.colors.accent, backgroundColor: '#49305C' },
  tabLabel: { fontSize: 11, color: theme.colors.text, textAlign: 'center' },
  ledger: { gap: 3 },
  source: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingVertical: 3 },
  sourceCompact: { minHeight: 29, paddingVertical: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  solar: { backgroundColor: ENERGY_ORIGIN_COLORS.solar }, grid: { backgroundColor: ENERGY_ORIGIN_COLORS.grid },
  generator: { backgroundColor: ENERGY_ORIGIN_COLORS.generator }, unknown: { backgroundColor: ENERGY_ORIGIN_COLORS.unknown },
  sourceCopy: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontSize: 13, fontWeight: '500', color: theme.colors.text },
  sourceDetail: { color: theme.colors.subtext, fontSize: 10, lineHeight: 14 },
  amount: { color: theme.colors.accentText, fontSize: 13, fontWeight: '500', fontVariant: ['tabular-nums'] },
  account: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 25, paddingHorizontal: 4, paddingVertical: 2 },
  note: { color: theme.colors.subtext, fontSize: 11, lineHeight: 15 },
  warning: { color: ENERGY_ORIGIN_COLORS.generator, fontSize: 11, lineHeight: 15 },
  empty: { minHeight: 230, padding: 16, gap: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#160E22', borderRadius: 18 },
  emptyTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '500', textAlign: 'center' },
  emptyBody: { color: theme.colors.subtext, fontSize: 12, lineHeight: 19, textAlign: 'center' },
  pressed: { opacity: 0.8 },
});
