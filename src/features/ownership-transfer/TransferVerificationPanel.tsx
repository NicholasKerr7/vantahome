import React, { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { DeepAction } from '../../components/deep/DeepScreen';
import { AuthAction, AuthField, AuthMessage } from '../auth-entry/AuthEntryFrame';
import { householdStyles } from '../household/householdStyles';
import type { useOwnershipTransfer } from './useOwnershipTransfer';

type Model = ReturnType<typeof useOwnershipTransfer>;

/** Collect one credential at a time. Leaving this step discards the entire input and selection. */
export function TransferVerificationPanel({ model, challenge }: { model: Model; challenge: NonNullable<Model['challenge']> }) {
  const [entry, setEntry] = useState('');
  const [index, setIndex] = useState(0);
  const code = challenge.kind === 'code';
  const factor = code ? challenge.factors[index] : null;
  const label = code ? 'Authenticator code' : 'Current password';
  const ready = code ? /^\d{6}$/.test(entry) && !!factor : entry.length > 0;

  /** Explicit submission never accepts or sends an offer. Even rejected replies clear the secret. */
  function submit() {
    if (model.busy || !ready) return;
    setEntry('');
    void model.verify(entry, factor?.id);
  }

  return <>
    <View style={householdStyles.inputGroup}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={householdStyles.title}>
        {code ? 'Enter your six-digit code' : 'Confirm your identity'}
      </Text>
      <Text style={householdStyles.subtitle}>
        {code ? 'Use your authenticator app. You can paste the code below.' : 'Enter the password for your signed-in account.'}
        {' '}You’ll review the transfer again before anything changes.
      </Text>
    </View>
    {code && challenge.factors.length > 1 && <View style={householdStyles.inputGroup}>
      {challenge.factors.map((item, position) => <DeepAction key={item.id} label={item.label}
        disabled={model.busy} icon={position === index ? 'radio-button-on-outline' : 'radio-button-off-outline'}
        accessibilityLabel={position === index ? item.label + ', selected' : item.label}
        onPress={() => { setIndex(position); setEntry(''); }} />)}
    </View>}
    <AuthField label={label} icon={code ? 'keypad-outline' : 'key-outline'} editable={!model.busy}
      autoCapitalize="none" autoCorrect={false} secureTextEntry={!code}
      autoComplete={code ? (Platform.OS === 'android' ? 'sms-otp' : 'one-time-code') : 'current-password'}
      textContentType={code ? 'oneTimeCode' : 'password'} keyboardType={code ? 'number-pad' : 'default'}
      returnKeyType="done" value={entry}
      onChangeText={(value) => setEntry(code ? value.replace(/\s/g, '') : value)} onSubmitEditing={submit} />
    {!!model.error && <AuthMessage error message={model.error} />}
    <AuthAction label={model.busy ? 'Verifying…' : code ? 'Verify code' : 'Verify password'} icon="shield-checkmark-outline"
      disabled={!ready} busy={model.busy} onPress={submit} />
    <DeepAction label="Cancel verification" disabled={model.busy} onPress={() => void model.refresh()} />
  </>;
}
