import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import Ionicons from '@expo/vector-icons/Ionicons';
import Pressable from '../components/Pressable';
import { AuthAction, AuthEntryFrame, AuthField, AuthMessage } from '../features/auth-entry/AuthEntryFrame';
import { useAuthEntry, type AuthEntryProps } from '../features/auth-entry/useAuthEntry';
import { entranceColors as colors } from '../features/entry-design/entranceColors';
import { INVITATION_CODE_MAX_LENGTH } from '../config/invitationCode';

WebBrowser.maybeCompleteAuthSession();

const COPY = {
  login: { action: 'Sign in', title: 'Welcome home.', eyebrow: 'Private access', subtitle: undefined },
  invite: { action: 'Verify invitation', title: 'You’re invited.', eyebrow: 'Invitation', subtitle: 'Enter the email and code from your invitation. You’ll review your access before joining.' },
  recovery: { action: 'Send reset link', title: 'Reset your password', eyebrow: 'Account recovery', subtitle: 'Enter your account email to request a reset link. Open it on this device.' },
  owner: { action: 'Create account', title: 'A home of your own.', eyebrow: 'Owner setup', subtitle: 'Create a personal account to set up a new home.' },
};

type EntryModel = ReturnType<typeof useAuthEntry>;

/** Switching paths is intentional. Re-selecting the current tab keeps the form intact. */
function EntryTabs({ model }: { model: EntryModel }) {
  if (model.mode !== 'login' && model.mode !== 'invite') return null;
  return <View style={styles.tabs} accessibilityRole="tablist">
    {(['login', 'invite'] as const).map(entry => {
      const selected = model.mode === entry;
      return <Pressable key={entry} style={[styles.tab, selected && styles.selected]}
        onPress={() => { if (!selected) model.chooseMode(entry); }} disabled={model.busy}
        accessibilityRole="tab" accessibilityState={{ selected, disabled: model.busy }}>
        <Text style={[styles.tabText, selected && styles.selectedText]}>
          {entry === 'login' ? 'Sign in' : 'Accept invitation'}
        </Text>
      </Pressable>;
    })}
  </View>;
}

/** Only expose providers and independent home enrollment enabled by this project. */
function SignInOptions({ model }: { model: EntryModel }) {
  const enabled = (['apple', 'google'] as const).filter(provider => model.providers[provider]);
  return <>
    {enabled.length > 0 && <View style={styles.providers}>
      {enabled.map(provider => {
        const name = provider === 'apple' ? 'Apple' : 'Google';
        return <Pressable key={provider} style={styles.provider} disabled={model.busy}
          onPress={() => void model.signInWithProvider(provider)} accessibilityLabel={`Continue with ${name}`}>
          <Ionicons name={provider === 'apple' ? 'logo-apple' : 'logo-google'} size={18} color={colors.title} />
          <Text style={styles.link}>{name}</Text>
        </Pressable>;
      })}
    </View>}
    {model.providers.signupAllowed
      ? <Pressable style={styles.textAction} disabled={model.busy} onPress={() => model.chooseMode('owner')}>
          <Text style={styles.link}>Set up a new home</Text>
        </Pressable>
      : <Text style={styles.accessHint}>Access is by invitation only.</Text>}
  </>;
}

/** Present native credential fields for just the active step. Password visibility never carries over. */
function EntryFields({ model }: { model: EntryModel }) {
  const { mode, busy } = model;
  const ownerPassword = mode === 'owner' && model.ownerPasswordStep;
  const recovery = mode === 'recovery';

  /** Respect the same validation and in-flight guard for keyboard and touch. */
  function submitIfReady() {
    if (model.canSubmit) void model.submit();
  }

  return <>
    {mode === 'owner' && !ownerPassword && <AuthField label="Your name" icon="person-outline"
      value={model.name} onChangeText={model.setName} autoComplete="name" maxLength={120} editable={!busy} />}
    {!ownerPassword && <AuthField label="Email" placeholder="you@example.com"
      returnKeyType={recovery ? 'send' : 'default'} onSubmitEditing={recovery ? submitIfReady : undefined}
      value={model.email} onChangeText={model.setEmail} keyboardType="email-address"
      autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={320} editable={!busy} />}
    {mode === 'invite' && <AuthField label="Invitation code" icon="keypad-outline"
      onSubmitEditing={submitIfReady} value={model.code} onChangeText={model.setCode} keyboardType="number-pad"
      autoComplete="one-time-code" maxLength={INVITATION_CODE_MAX_LENGTH} editable={!busy} />}
    {(mode === 'login' || ownerPassword) && <AuthField key={mode}
      onForgot={ownerPassword ? undefined : () => model.chooseMode('recovery')}
      returnKeyType={ownerPassword ? 'default' : 'go'} onSubmitEditing={ownerPassword ? undefined : submitIfReady}
      label={ownerPassword ? 'Create password' : 'Password'} value={model.password} onChangeText={model.setPassword}
      autoCapitalize="none" autoCorrect={false} autoComplete={ownerPassword ? 'new-password' : 'current-password'}
      secureTextEntry editable={!busy} />}
    {ownerPassword && <>
      <AuthField label="Confirm password" returnKeyType="done" onSubmitEditing={submitIfReady}
        value={model.confirm} onChangeText={model.setConfirm} autoCapitalize="none"
        autoCorrect={false} autoComplete="new-password" secureTextEntry editable={!busy} />
      <Text style={styles.hint}>Use at least eight characters.</Text>
    </>}
  </>;
}

/** Keep personal sign-in and invited access separate from optional owner enrollment. */
export default function AuthScreen(props: AuthEntryProps) {
  const model = useAuthEntry(props);
  const { mode, busy, notice } = model;
  const { title, subtitle, eyebrow, action } = COPY[mode];
  const ownerDetails = mode === 'owner' && !model.ownerPasswordStep;
  const backToDetails = mode === 'owner' && model.ownerPasswordStep;
  return <AuthEntryFrame title={title} subtitle={subtitle} eyebrow={eyebrow} busy={busy}
    preview={props.preview} onClose={busy ? undefined : props.onClose}>
    <EntryTabs model={model} />
    <EntryFields model={model} />
    {notice && <AuthMessage message={notice.text} error={notice.error} />}
    {!model.configured && !props.preview &&
      <AuthMessage message="Account sign-in is not available in this build. Please use the configured VantaHome app." />}
    {ownerDetails
      ? <AuthAction label="Continue" onPress={model.continueOwnerSetup} disabled={!model.detailsValid || busy} />
      : <AuthAction label={action} onPress={() => void model.submit()} disabled={!model.canSubmit} busy={busy} />}
    {mode === 'login' && <SignInOptions model={model} />}
    {(mode === 'owner' || mode === 'recovery') && <Pressable style={styles.textAction} disabled={busy}
      onPress={() => model.chooseMode(backToDetails ? 'owner' : 'login')}>
      <Text style={styles.link}>{backToDetails ? 'Back to your details' : 'Back to sign in'}</Text>
    </Pressable>}
  </AuthEntryFrame>;
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', borderRadius: 15, padding: 3, backgroundColor: colors.field },
  tab: { flex: 1, minHeight: 44, paddingHorizontal: 6, justifyContent: 'center', alignItems: 'center', borderRadius: 12 },
  selected: { backgroundColor: '#342946', borderWidth: 1, borderColor: '#5A4577' },
  tabText: { color: colors.soft, textAlign: 'center', fontSize: 13, fontWeight: '500' },
  selectedText: { color: '#E1C8FF', fontWeight: '600' },
  textAction: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  link: { color: colors.violet, fontSize: 14, textAlign: 'center', fontWeight: '500' },
  hint: { color: colors.soft, fontSize: 12 },
  accessHint: { color: colors.muted, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  providers: { flexDirection: 'row', gap: 10 },
  provider: { flex: 1, minHeight: 48, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
});
