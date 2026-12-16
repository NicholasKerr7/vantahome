import React, { useState, type ComponentProps } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import Pressable from '../../components/Pressable';
import { entranceColors as colors } from '../entry-design/entranceColors';

export { EntranceFrame as AuthEntryFrame } from '../entry-design/EntranceFrame';

type Icon = ComponentProps<typeof Ionicons>['name'];
type FieldProps = TextInputProps & { label: string; icon?: Icon; onForgot?: () => void };
type ActionProps = {
  label: string;
  accessibilityLabel?: string;
  icon?: Icon;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
};

/** Keep labels and autofill on the native input, including when reviewing a password. */
export function AuthField({ label, icon, onForgot, secureTextEntry, onFocus, onBlur, ...props }: FieldProps) {
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);
  const glyph = icon ?? (secureTextEntry ? 'key-outline' : props.keyboardType === 'email-address' ? 'mail-outline' : undefined);
  return <View style={styles.field}>
    <View style={[styles.labelRow, !!onForgot && styles.recoveryRow]}>
      <Text style={styles.label}>{label}</Text>
      {onForgot && <Pressable style={styles.forgot} onPress={onForgot} disabled={props.editable === false}>
        <Text style={styles.forgotText}>Forgot password?</Text>
      </Pressable>}
    </View>
    <View style={[styles.inputRow, focused && styles.focused]}>
      {glyph && <Ionicons name={glyph} size={19} color={focused ? colors.violet : colors.muted} />}
      <TextInput {...props} accessibilityLabel={label} secureTextEntry={Boolean(secureTextEntry && !revealed)}
        onFocus={event => { setFocused(true); onFocus?.(event); }}
        onBlur={event => { setFocused(false); onBlur?.(event); }}
        placeholderTextColor={colors.muted} selectionColor={colors.violet} style={[styles.input, Platform.OS === 'web' && styles.browserInput]} />
      {secureTextEntry && <Pressable style={styles.reveal} onPress={() => setRevealed(value => !value)}
        accessibilityLabel={`${revealed ? 'Hide' : 'Show'} ${label.toLowerCase()}`}>
        <Ionicons name={revealed ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.soft} />
      </Pressable>}
    </View>
  </View>;
}

/** Keep form actions legible and reserve the same space for the busy indicator. */
export function AuthAction({ label, accessibilityLabel, icon = 'arrow-forward', onPress, disabled, busy }: ActionProps) {
  const blocked = Boolean(disabled || busy);
  return <Pressable style={styles.action} disabled={blocked} onPress={onPress} accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ disabled: blocked, busy: Boolean(busy) }}>
    <LinearGradient colors={blocked ? DISABLED : ACTIVE} start={LEFT} end={RIGHT} style={StyleSheet.absoluteFill} />
    <Text style={styles.actionText}>{label}</Text>
    {busy ? <ActivityIndicator color={colors.background} /> : <Ionicons name={icon} size={20} color={colors.background} />}
  </Pressable>;
}

/** Announce validation and delivery feedback without replacing the current form. */
export function AuthMessage({ message, error }: { message: string; error?: boolean }) {
  return <View style={styles.message} accessibilityLiveRegion="polite" accessibilityRole={error ? 'alert' : undefined}>
    <Ionicons name={error ? 'alert-circle-outline' : 'information-circle-outline'} size={19} color={error ? colors.danger : colors.bronze} />
    <Text style={[styles.messageText, error && styles.error]}>{message}</Text>
  </View>;
}

const ACTIVE = ['#DDC6FF', '#B584FF'] as const;
const DISABLED = ['#BDAAD9', '#A392C3'] as const;
const LEFT = { x: 0, y: 0 };
const RIGHT = { x: 1, y: 1 };
const styles = StyleSheet.create({
  field: { gap: 7 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 6 },
  recoveryRow: { marginTop: -8, marginBottom: -6 },
  forgot: { minHeight: 44, justifyContent: 'center' },
  forgotText: { color: colors.violet, fontSize: 13, fontWeight: '500' },
  label: { color: colors.soft, fontSize: 13, fontWeight: '500' },
  inputRow: { flexDirection: 'row', paddingLeft: 14, gap: 10, alignItems: 'center', borderRadius: 14, backgroundColor: colors.field, borderWidth: 1, borderColor: colors.line },
  focused: { borderColor: colors.violet },
  // The full row already supplies a visible rounded focus indicator.
  browserInput: { outlineStyle: 'solid', outlineWidth: 0 },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 11, paddingRight: 8, color: colors.title, fontSize: 16 },
  reveal: { width: 46, alignSelf: 'stretch', justifyContent: 'center', alignItems: 'center' },
  action: { minHeight: 52, overflow: 'hidden', flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.action, borderRadius: 15 },
  actionText: { color: colors.background, fontWeight: '600', fontSize: 16, textAlign: 'center', flexShrink: 1 },
  message: { padding: 12, borderRadius: 13, backgroundColor: colors.surface, flexDirection: 'row', gap: 9 },
  messageText: { color: colors.title, flex: 1, fontSize: 13, lineHeight: 19 },
  error: { color: colors.danger },
});
