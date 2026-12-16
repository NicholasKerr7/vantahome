import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Pressable from '../../components/Pressable';
import { AuthAction, AuthField, AuthMessage } from '../auth-entry/AuthEntryFrame';
import { EntranceFrame } from '../entry-design/EntranceFrame';
import { entranceColors as colors } from '../entry-design/entranceColors';
import { InvitationReview } from './InvitationReview';
import { useHomeAccess } from './useHomeAccess';

type Props = {
  userId: string;
  email?: string;
  onComplete: () => void;
  onContinue?: () => void;
  onOpenSecurity?: () => void;
};

type Access = ReturnType<typeof useHomeAccess>;

/** Keep navigation distinct from the one action that joins or creates a home. */
function AccessLink({ label, icon, disabled, onPress, subtle }: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  disabled: boolean;
  onPress: () => void;
  subtle?: boolean;
}) {
  return (
    <Pressable accessibilityLabel={label} disabled={disabled} style={[styles.link, disabled && styles.disabled]} onPress={onPress}>
      <Ionicons name={icon} size={17} color={subtle ? colors.soft : colors.violet} />
      <Text style={[styles.linkText, subtle && styles.accountText]}>{label}</Text>
    </Pressable>
  );
}

/** Keep a pending membership recoverable without repeating the invitation or creation request. */
function AccessFeedback({ access, creating }: { access: Access; creating: boolean }) {
  if (access.loading) {
    const status = access.finishingHome ? 'Confirming your home access…'
      : creating ? 'Checking your connection…' : 'Checking your invitations…';
    return (
      <View style={styles.loading} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.violet} />
        <Text style={styles.body}>{status}</Text>
      </View>
    );
  }
  if (access.error) {
    return (
      <View>
        <AuthMessage error message={access.error} />
        <AccessLink label="Retry" icon="refresh-outline" disabled={Boolean(access.busy)} onPress={() => void access.reload()} />
      </View>
    );
  }
  return !creating && access.notice ? <AuthMessage message={access.notice} /> : null;
}

/** Give the verified recipient a choice of homes without exposing any registry information. */
function InvitationInbox({ access, returning }: { access: Access; returning: boolean }) {
  const disabled = Boolean(access.busy) || access.finishingHome;
  if (access.invites.length) {
    return (
      <InvitationReview
        invites={access.invites}
        refreshing={access.loading}
        disabled={disabled}
        busyId={access.busy}
        onRespond={access.respond}
      />
    );
  }
  if (access.loading || access.error) return null;
  return (
    <View style={styles.empty}>
      {!access.notice && (
        <Text style={styles.body}>
          {returning ? 'No pending invitations for this account.' :
            'No pending invitations. Ask the owner to invite this account or renew your access.'}
        </Text>
      )}
      <AuthAction
        label={returning ? 'Refresh invitations' : 'Check access'}
        icon="refresh-outline"
        disabled={disabled}
        onPress={() => void access.reload()}
      />
    </View>
  );
}

/** Present signed-in home choices and explicit owner setup before mounting household controls. */
export default function HomeAccessScreen({ userId, email, onComplete, onContinue, onOpenSecurity }: Props) {
  const access = useHomeAccess({ userId, onComplete });
  const [creating, setCreating] = useState(false);
  const [homeName, setHomeName] = useState('');
  const showCreate = creating && !onContinue;
  const busy = access.loading || Boolean(access.busy);
  const disabled = busy || access.finishingHome;
  const canCreate = !disabled && Boolean(homeName.trim()) && homeName.length <= 80;
  const canRefresh = !showCreate && !access.loading && !access.error && access.invites.length > 0;

  /** Apply the same guard to the keyboard submit key and the primary button. */
  function submitName() {
    if (canCreate) void access.createHome(homeName);
  }

  return (
    <EntranceFrame
      eyebrow={showCreate ? 'Owner setup' : 'Home access'}
      title={showCreate ? 'Name your home' : 'Your invitations'}
      subtitle={showCreate ? 'Create a separate home as its owner. You can invite people later.' : undefined}
      busy={busy}
    >
      <View style={styles.identity}>
        <Ionicons name="person-circle-outline" size={22} color={colors.bronze} />
        <Text style={styles.email}>{email || 'Your verified account'}</Text>
        {canRefresh && (
          <Pressable
            accessibilityLabel={onContinue ? 'Refresh invitations' : 'Check home access and refresh invitations'}
            disabled={disabled}
            style={[styles.refresh, disabled && styles.disabled]}
            onPress={() => void access.reload()}
          >
            <Ionicons name="refresh-outline" size={21} color={colors.violet} />
          </Pressable>
        )}
      </View>
      <AccessFeedback access={access} creating={showCreate} />
      {showCreate ? (
        <>
          <AuthField
            label="Home name"
            icon="home-outline"
            placeholder="e.g. Hopewell"
            value={homeName}
            onChangeText={setHomeName}
            autoCapitalize="words"
            maxLength={80}
            editable={!disabled}
            returnKeyType="done"
            onSubmitEditing={submitName}
          />
          <AuthAction label="Create my home" disabled={!canCreate} busy={access.busy === 'create'} onPress={submitName} />
        </>
      ) : <InvitationInbox access={access} returning={Boolean(onContinue)} />}
      <View>
        {onContinue ? (
          <AccessLink label="Return to my home" icon="arrow-back" disabled={disabled} onPress={onContinue} />
        ) : (
          <AccessLink
            label={showCreate ? 'Back to invitations' : 'Set up my home'}
            icon={showCreate ? 'arrow-back' : 'add-circle-outline'}
            disabled={disabled}
            onPress={() => setCreating(!showCreate)}
          />
        )}
        <View style={styles.accountActions}>
          {onOpenSecurity && (
            <AccessLink subtle label="Security & sessions" icon="shield-checkmark-outline" disabled={Boolean(access.busy)} onPress={onOpenSecurity} />
          )}
          <AccessLink
            subtle
            label={access.busy === 'signout' ? 'Signing out…' : 'Sign out'}
            icon="log-out-outline"
            disabled={access.busy === 'signout'}
            onPress={() => void access.signOut()}
          />
        </View>
      </View>
    </EntranceFrame>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 },
  email: { flex: 1, minWidth: 0, color: colors.soft, fontSize: 14, lineHeight: 20 },
  refresh: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 },
  empty: { gap: 14 },
  body: { flexShrink: 1, color: colors.soft, fontSize: 14, lineHeight: 21 },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, maxWidth: '100%' },
  linkText: { color: colors.violet, fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  accountText: { color: colors.soft, fontSize: 13, fontWeight: '500' },
  disabled: { opacity: 0.5 },
  accountActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', flexWrap: 'wrap', columnGap: 14 },
});
