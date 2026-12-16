import { StyleSheet } from 'react-native';
import { theme } from '../../theme/theme';
import { entranceColors } from '../entry-design/entranceColors';

/** Match the baked film and native splash exactly, including letterboxed space. */
export const ARRIVAL_BACKGROUND = '#050612';

export const arrivalStyles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, zIndex: 1000, backgroundColor: ARRIVAL_BACKGROUND },
  opaque: { opacity: 1 },
  entranceRoot: { backgroundColor: entranceColors.background },
  entrance: { position: 'absolute', top: 0, width: '100%', height: '58%' },
  entranceWide: { position: 'absolute', left: 0, width: '54%', height: '100%' },
  entranceShade: { position: 'absolute', right: 0, width: '24%', height: '100%' },
  entranceStatus: { position: 'absolute', top: '53%', bottom: 0, width: '100%' },
  entranceStatusWide: { top: 0, right: 0, width: '46%' },
  entranceMessage: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 22, paddingBottom: 24, gap: 12 },
  entranceSeal: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: entranceColors.panel,
    borderWidth: 1, borderColor: entranceColors.line, alignItems: 'center', justifyContent: 'center',
  },
  entranceHeading: { color: entranceColors.title, fontSize: 26, fontWeight: '500', letterSpacing: -0.5, textAlign: 'center' },
  entranceRecoveryWide: { width: '46%', alignSelf: 'flex-end' },
  entranceRecoveryContent: { justifyContent: 'center' },
  fill: { flex: 1 },
  media: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  mediaHidden: { opacity: 0 },
  mediaDimmed: { opacity: 0.32 },
  safeArea: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 28, paddingVertical: 28 },
  contentCompact: { paddingHorizontal: 20, paddingVertical: 16 },
  contentWide: { paddingBottom: 16 },
  // Match the full-viewport 4:3 contain frame instead of moving the native splash artwork.
  brandStage: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  artworkFrameByWidth: { width: '100%', aspectRatio: 4 / 3 },
  artworkFrameByHeight: { height: '100%', aspectRatio: 4 / 3 },
  wordmarkDock: { position: 'absolute', top: '92%', left: 0, right: 0, alignItems: 'center' },
  wordmark: { color: '#DBD4EF', fontSize: 12, lineHeight: 18, fontWeight: '500', letterSpacing: 4, textAlign: 'center' },
  screenReaderStatus: { position: 'absolute', width: 1, height: 1, margin: -1, overflow: 'hidden' },
  footer: { width: '100%', maxWidth: 540, alignSelf: 'center' },
  footerWide: { maxWidth: 600 },
  title: { color: entranceColors.title, fontSize: 20, lineHeight: 28, fontWeight: '400', letterSpacing: -0.3, textAlign: 'center' },
  titleCompact: { fontSize: 17, lineHeight: 24 },
  recovery: { backgroundColor: entranceColors.panel, borderColor: entranceColors.line, borderWidth: 1, borderRadius: 24, padding: 23, gap: 12 },
  recoveryCompact: { padding: 18, borderRadius: 20 },
  statusLabel: { color: entranceColors.bronze, fontSize: 10, lineHeight: 16, fontWeight: '600', letterSpacing: 1.8, textAlign: 'center' },
  description: { color: entranceColors.soft, fontSize: 13, lineHeight: 20, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 7 },
  actionsLargeText: { flexDirection: 'column' },
  button: { minHeight: 48, flexGrow: 1, flexBasis: 120, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, paddingHorizontal: 18, borderRadius: 15, borderWidth: 1, borderColor: entranceColors.line },
  buttonSecurity: { flexBasis: 170 },
  buttonLargeText: { flexBasis: 'auto', width: '100%' },
  buttonPrimary: { backgroundColor: entranceColors.action, borderColor: entranceColors.action },
  buttonSecondary: { backgroundColor: entranceColors.surface },
  buttonText: { color: entranceColors.title, fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'center' },
  buttonTextPrimary: { color: '#180D29' },
  disabled: { opacity: 0.5 },
  actionError: { color: theme.colors.alarmText, fontSize: 13, lineHeight: 20, textAlign: 'center' },
});
