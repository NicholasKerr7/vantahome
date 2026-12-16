import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Pressable from '../../components/Pressable';
import type { HomeInvite } from '../../services/cloudRegistry';
import { AuthAction } from '../auth-entry/AuthEntryFrame';
import { entranceColors as colors } from '../entry-design/entranceColors';
import { guestDeadlineLabel, invitationExpiryLabel, isInvitationExpired } from './invitationExpiry';

type ReviewActions = {
  disabled: boolean;
  busyId: string | null;
  onRespond: (invite: HomeInvite, action: 'accept' | 'decline') => Promise<void>;
};
type Props = ReviewActions & { invites: HomeInvite[]; refreshing: boolean };

/** The invitation contains room IDs only. Show the scope without looking up a private room list. */
function invitationScope(invite: HomeInvite) {
  const count = new Set(invite.room_ids).size;
  if (count) return `${count} assigned ${count === 1 ? 'room' : 'rooms'}`;
  return invite.role === 'admin' || invite.role === 'member' ? 'Whole home' : 'No rooms assigned';
}

/** Update the visible deadline at expiry or on foregrounding, without a continuously running clock. */
function useInvitationDeadline(invite: HomeInvite) {
  const [now, setNow] = useState(Date.now);
  const guestDeadline = invite.role === 'guest' ? invite.access_expires_at : null;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** Long deadlines can exceed the maximum native timeout. Recompute after each bounded wait. */
    function refresh() {
      clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      const pending = [invite.expires_at, guestDeadline].map((value) => Date.parse(value || '')).filter((date) => date > current);
      if (pending.length) timer = setTimeout(refresh, Math.min(Math.min(...pending) - current, 2_147_000_000));
    }
    refresh();
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    return () => { clearTimeout(timer); listener.remove(); };
  }, [invite.expires_at, guestDeadline]);

  return {
    expired: isInvitationExpired(invite, now),
    expiry: invitationExpiryLabel(invite, now),
    guestExpiry: guestDeadlineLabel(invite, now),
  };
}

/** Keep the invitation deadline distinct from a guest's separate period of access. */
function ReviewDetails({ invite, busyId, disabled, onRespond }: ReviewActions & { invite: HomeInvite }) {
  const [confirmDecline, setConfirmDecline] = useState(false);
  const { expired, expiry, guestExpiry } = useInvitationDeadline(invite);
  const role = invite.role === 'admin' ? 'Administrator' : invite.role.charAt(0).toUpperCase() + invite.role.slice(1);
  const roleSummary = `${role} · ${invitationScope(invite)}`;
  const accepting = !confirmDecline;
  const action = accepting ? 'Accept invitation' : 'Confirm decline';

  return (
    <View style={styles.details}>
      <View style={styles.home}>
        <View style={styles.icon}>
          <Ionicons name="home-outline" size={22} color={colors.bronze} />
        </View>
        <View style={styles.description}>
          <Text accessibilityRole="header" style={styles.name}>{invite.home_name}</Text>
          <Text style={styles.scope}>{roleSummary}</Text>
        </View>
      </View>
      <View accessibilityLiveRegion="polite" style={styles.terms}>
        {expiry && <Text style={styles.term}>{expiry}</Text>}
        {guestExpiry && <Text style={styles.term}>{guestExpiry}</Text>}
        {expired && !confirmDecline && <Text style={styles.warning}>Ask the owner for a new invitation.</Text>}
        {confirmDecline && <Text style={styles.warning}>Declining removes this invitation. You’ll need a new one to join.</Text>}
      </View>
      <View style={styles.actions}>
        <View style={styles.primary}>
          <AuthAction
            label={action}
            icon={accepting ? 'arrow-forward' : 'close-circle-outline'}
            accessibilityLabel={accepting ? `Accept invitation to ${invite.home_name}` : `Confirm decline for ${invite.home_name}`}
            disabled={disabled || (accepting && expired)}
            busy={busyId === invite.id}
            onPress={() => void onRespond(invite, accepting ? 'accept' : 'decline')}
          />
        </View>
        <Pressable
          accessibilityLabel={accepting ? `Decline invitation to ${invite.home_name}` : `Cancel decline for ${invite.home_name}`}
          disabled={disabled}
          style={[styles.secondary, disabled && styles.disabled]}
          onPress={() => setConfirmDecline(!confirmDecline)}
        >
          <Text style={styles.secondaryText}>{accepting ? 'Decline' : 'Cancel'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Show one invitation at a time. Selection follows its server ID through refreshes, never a list index. */
export function InvitationReview({ invites, refreshing, ...props }: Props) {
  const [selectedId, setSelectedId] = useState<string>();
  const index = Math.max(0, invites.findIndex((invite) => invite.id === selectedId));
  const invite = invites[index];
  if (refreshing || !invite) return null;
  const previous = invites[index - 1];
  const next = invites[index + 1];
  return (
    <View>
      {invites.length > 1 && (
        <View style={styles.pager}>
          <Pressable
            accessibilityLabel="Previous invitation"
            disabled={props.disabled || !previous}
            onPress={() => setSelectedId(previous.id)}
            style={[styles.arrow, (props.disabled || !previous) && styles.disabled]}
          >
            <Ionicons name="chevron-back" size={20} color={colors.violet} />
          </Pressable>
          <Text style={styles.position} accessibilityLiveRegion="polite">Invitation {index + 1} of {invites.length}</Text>
          <Pressable
            accessibilityLabel="Next invitation"
            disabled={props.disabled || !next}
            onPress={() => setSelectedId(next.id)}
            style={[styles.arrow, (props.disabled || !next) && styles.disabled]}
          >
            <Ionicons name="chevron-forward" size={20} color={colors.violet} />
          </Pressable>
        </View>
      )}
      <ReviewDetails key={invite.id} invite={invite} {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  arrow: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  position: { flexShrink: 1, textAlign: 'center', fontSize: 13, color: colors.soft },
  details: { gap: 10 },
  home: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 15, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  description: { flex: 1, minWidth: 0, gap: 3 },
  name: { color: colors.title, fontSize: 20, fontWeight: '600', letterSpacing: -0.4 },
  scope: { color: colors.bronze, fontSize: 14, lineHeight: 20 },
  terms: { gap: 3 },
  term: { color: colors.soft, fontSize: 13, lineHeight: 19 },
  warning: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  primary: { flexGrow: 4, flexBasis: 166, maxWidth: '100%' },
  secondary: { flexGrow: 1, minHeight: 48, maxWidth: '100%', justifyContent: 'center', paddingHorizontal: 6 },
  secondaryText: { color: colors.soft, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  disabled: { opacity: 0.45 },
});
