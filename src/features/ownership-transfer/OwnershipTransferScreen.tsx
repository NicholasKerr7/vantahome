import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../app/AppNavigator';
import { openHomeFeature } from '../../app/homeNavigation';
import { DeepAction, DeepPager } from '../../components/deep/DeepScreen';
import ScrollableCardPages from '../../components/ScrollableCardPages';
import { formatGuestAccessDeadline as formatHouseholdDeadline } from '../../security/guestAccessExtension';
import { householdStyles } from '../household/householdStyles';
import { useControllerFocused } from '../three-d-home/useControllerFocused';
import { theme } from '../../theme/theme';
import { AuthAction } from '../auth-entry/AuthEntryFrame';
import { entranceColors as colors } from '../entry-design/entranceColors';
import { OwnershipFrame } from './OwnershipFrame';
import { TransferVerificationPanel } from './TransferVerificationPanel';
import { useOwnershipTransfer } from './useOwnershipTransfer';

type Model = ReturnType<typeof useOwnershipTransfer>;
type Candidate = Model['candidates'][number];
type Offer = NonNullable<Model['offer']>;
type Decision = Parameters<Model['respond']>[1];

/** Verification never changes ownership. A fresh review always needs a new decision. */
function VerificationNote({ checked }: { checked: boolean }) {
  return <View style={styles.note} accessibilityLiveRegion="polite">
    <Ionicons accessible={false} name={checked ? 'shield-checkmark-outline' : 'lock-closed-outline'} size={16} color={colors.bronze} />
    <Text style={styles.noteCopy}>{checked
      ? 'Identity verified. Review these updated details before confirming.'
      : 'You may need to verify your password and a second factor.'}</Text>
  </View>;
}

/** Load ownership information only for the current foreground household. */
export default function OwnershipTransferScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'OwnershipTransfer'>) {
  const focused = useControllerFocused();
  const model = useOwnershipTransfer(focused);
  /** Direct entry may have no previous route to return to. */
  function goBack() {
    if (navigation.canGoBack()) navigation.goBack();
    else openHomeFeature(navigation.dispatch, 'Home');
  }
  return focused ? <OwnershipTransferView key={model.scopeKey ?? 'unavailable'} model={model} onBack={goBack} /> : null;
}

/** Keep role-change receipts separate from an offer awaiting someone else's decision. */
export function OwnershipTransferView({ model, onBack }: { model: Model; onBack: () => void }) {
  const ready = Boolean(model.scopeKey && model.role);
  const confirmed = ready ? model.completedHome : null;
  return <OwnershipFrame onBack={onBack} completed={!!confirmed} busy={model.busy || model.loading}
    onRefresh={ready && !model.challenge ? () => void model.refresh() : undefined}>
    <View style={styles.workspace} testID="ownership-transfer-workspace">
      {ready && !confirmed && !!model.notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{model.notice}</Text>}
      {confirmed ? <>
        <Heading title="You own this home" detail="You can now manage household access and future transfers. The previous Owner is now an Admin." />
        <HomeName name={confirmed} />
        <AuthAction label="Return to household" icon="checkmark-outline" onPress={onBack} />
      </> : <TransferContent model={model} />}
    </View>
  </OwnershipFrame>;
}

/** A failed refresh removes private choices and requires a fresh read before another decision. */
function TransferContent({ model }: { model: Model }) {
  if (!model.scopeKey || !model.role) {
    return <Heading title="Ownership unavailable" detail="Sign in to this home as its Owner, an Admin or a Member to review ownership offers." />;
  }
  if (model.loading) {
    return <Text accessibilityLiveRegion="polite" style={householdStyles.subtitle}>Checking home ownership…</Text>;
  }
  if (model.challenge) {
    return <TransferVerificationPanel key={model.challenge.kind} model={model} challenge={model.challenge} />;
  }
  if (model.error) {
    return <><Heading title="Check ownership status" /><Text accessibilityRole="alert" style={styles.error}>{model.error}</Text></>;
  }
  if (model.offer) {
    const offer = model.offer;
    const expectedDirection = model.role === 'Owner' ? 'outgoing' : 'incoming';
    if (offer.direction !== expectedDirection) return <Heading title="Ownership has changed" detail="Refresh to see your current offer and role." />;
    if (!(Date.parse(offer.expiresAt) > Date.now())) {
      return <Heading title="This offer has expired" detail="Refresh to check whether there is a new offer." />;
    }
    return <PendingOffer key={JSON.stringify([offer.id, offer.direction, offer.expiresAt, offer.homeName, offer.fromName, offer.toName])} offer={offer} model={model} />;
  }
  if (model.role !== 'Owner') {
    return <Heading title="No offer for you" detail="When the Owner chooses you, their offer will appear here for you to review." />;
  }
  if (!model.candidates.length) {
    return <Heading title="No eligible recipients yet" detail="An Admin or Member who has joined this home can receive ownership. Manage invitations in Household." />;
  }
  return <ChooseRecipient key={JSON.stringify(model.candidates.map(({ id, name, role, homeName }) => [id, name, role, homeName]))} model={model} />;
}

/** A recipient has to be displayed and reviewed by identity before an offer can be sent. */
function ChooseRecipient({ model }: { model: Model }) {
  const verified = model.verified?.action === 'offer' ? model.verified.target : null;
  const [page, setPage] = useState(() => Math.max(0, model.candidates.findIndex((person) => person.id === verified)));
  const [reviewId, setReviewId] = useState<string | null>(verified);
  const candidate = model.candidates[page];
  if (!candidate) return null;
  if (reviewId === candidate.id) {
    return <>
      <Heading eyebrow="REVIEW OFFER" title="Offer home ownership?"
        detail="They have 24 hours to accept in VantaHome. You can cancel a pending offer." />
      <HomeName name={candidate.homeName} />
      <RoleChanges newOwner={candidate.name} previousOwner="You" />
      <VerificationNote checked={!!model.verified} />
      <AuthAction label={model.busy ? 'Sending offer…' : 'Send ownership offer'} busy={model.busy}
        onPress={() => void model.send(candidate.id)} />
      <DeepAction label="Choose another person" disabled={model.busy} onPress={() => verified ? void model.refresh() : setReviewId(null)} />
    </>;
  }
  return <>
    <Heading eyebrow="OWNER CONTROLS" title="Choose the next Owner"
      detail="Offer this home to someone who already belongs to it. You remain Owner until they accept." />
    <RecipientPages candidates={model.candidates} page={page} onPage={setPage} />
    <AuthAction label="Review offer" icon="arrow-forward-outline" disabled={model.busy}
      onPress={() => setReviewId(candidate.id)} />
  </>;
}

/** Page one identity at a time so large households fit phones and swipe retains native momentum. */
function RecipientPages({ candidates, page, onPage }: { candidates: readonly Candidate[]; page: number; onPage: (page: number) => void }) {
  const { fontScale } = useWindowDimensions();
  const picker = useMemo(() => StyleSheet.create({ frame: { height: 24 + 54 * Math.max(1, fontScale) } }).frame, [fontScale]);
  return <>
    <View style={picker} testID="ownership-recipient-picker">
      <ScrollableCardPages page={page} count={candidates.length} resetKey={candidates.length} onChange={onPage}
        testID="ownership-recipient-pages" renderPage={(index) => {
          const person = candidates[index];
          return <View style={styles.person}>
            <Ionicons accessible={false} name="person-outline" size={22} color={theme.colors.accentText} />
            <View style={householdStyles.heading}>
              <Text numberOfLines={2} style={householdStyles.rowText}>{person.name}</Text>
              <Text style={householdStyles.detail}>{person.role}</Text>
            </View>
          </View>;
        }} />
    </View>
    {candidates.length > 1 && <DeepPager page={page} pageCount={candidates.length} onChange={onPage} label="eligible people" />}
  </>;
}

/** Separate reading an offer from acting on it, including cancellation and decline. */
function PendingOffer({ offer, model }: { offer: Offer; model: Model }) {
  const verified = model.verified?.action === 'accept' && model.verified.target === offer.id;
  const [review, setReview] = useState<Decision | null>(verified ? 'accept' : null);
  const incoming = offer.direction === 'incoming';
  const deadline = formatHouseholdDeadline(offer.expiresAt);
  if (review) {
    const decision = {
      accept: { title: 'Become the Owner?', detail: 'Acceptance transfers control of this home to you immediately.', label: 'Accept ownership' },
      cancel: { title: 'Cancel this offer?', detail: `The offer to ${offer.toName} will close. You keep ownership of this home.`, label: 'Confirm cancellation' },
      decline: { title: 'Decline ownership?', detail: `${offer.fromName} will keep ownership and this offer will close.`, label: 'Confirm decline' },
    }[review];
    return <>
      <Heading eyebrow="REVIEW DECISION" title={decision.title} detail={decision.detail} />
      <HomeName name={offer.homeName} />
      {review === 'accept' && <>
        <RoleChanges newOwner="You" previousOwner={offer.fromName} recipient={offer.toName} />
        <VerificationNote checked={!!model.verified} />
      </>}
      <AuthAction label={model.busy ? 'Submitting…' : decision.label} busy={model.busy}
        onPress={() => void model.respond(offer.id, review)} />
      <DeepAction label="Back to offer" disabled={model.busy} onPress={() => verified ? void model.refresh() : setReview(null)} />
    </>;
  }
  return <>
    <Heading eyebrow={incoming ? 'YOUR INVITATION' : 'PENDING OFFER'}
      title={incoming ? 'You have an ownership offer' : 'Awaiting acceptance'}
      detail={incoming ? `${offer.fromName} chose you to become the Owner of this home.` : `${offer.toName} can now review your offer in VantaHome.`} />
    <HomeName name={offer.homeName} />
    <View style={styles.note}>
      <Ionicons accessible={false} name="time-outline" size={18} color={colors.bronze} />
      <Text style={styles.deadline}>Expires {deadline}</Text>
    </View>
    {incoming && <AuthAction label="Review ownership" icon="key-outline" disabled={model.busy} onPress={() => setReview('accept')} />}
    <DeepAction label={incoming ? 'Decline offer' : 'Cancel offer'} disabled={model.busy}
      onPress={() => setReview(incoming ? 'decline' : 'cancel')} />
  </>;
}

/** Keep the exact property visible and allow the full name to wrap during a review. */
function HomeName({ name }: { name: string }) {
  return <View style={styles.note}>
    <Ionicons accessible={false} name="home-outline" size={18} color={colors.bronze} />
    <Text style={styles.homeName}>{name}</Text>
  </View>;
}

/** Spell out both resulting roles at the final decision point. */
function RoleChanges({ newOwner, previousOwner, recipient }: { newOwner: string; previousOwner: string; recipient?: string }) {
  return <View style={styles.roleSummary}>
    <Text style={styles.section}>AFTER ACCEPTANCE</Text>
    <View style={styles.note}>
      <Ionicons accessible={false} name="key-outline" size={17} color={colors.bronze} />
      <View style={householdStyles.heading}>
        <Text style={styles.identity}>{newOwner} · Owner</Text>
        {!!recipient && <Text style={[householdStyles.detail, styles.recipient]}>{recipient}</Text>}
      </View>
    </View>
    <View style={styles.note}>
      <Ionicons accessible={false} name="person-outline" size={17} color={colors.violet} />
      <Text style={styles.homeName}>{previousOwner} · Admin</Text>
    </View>
    <Text style={householdStyles.detail}>The Admin keeps whole-home access.</Text>
  </View>;
}

/** Give each review step one accessible heading and a short explanation. */
function Heading({ eyebrow, title, detail }: { eyebrow?: string; title: string; detail?: string }) {
  return <View style={styles.copy}>
    {!!eyebrow && <Text style={styles.section}>{eyebrow}</Text>}
    <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={householdStyles.title}>{title}</Text>
    {!!detail && <Text style={[householdStyles.subtitle, styles.recipient]}>{detail}</Text>}
  </View>;
}

/** Long addresses need a real line break inside the card, even without spaces. */
const addressWrap = Platform.select({ web: { overflowWrap: 'anywhere' as const } });

const styles = StyleSheet.create({
  workspace: { gap: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  noteCopy: { flex: 1, color: colors.soft, fontSize: 13, lineHeight: 18 },
  section: { color: colors.bronze, fontWeight: '600', fontSize: 11, letterSpacing: 1.6 },
  homeName: { flex: 1, minWidth: 0, color: colors.title, fontWeight: '500', fontSize: 15, lineHeight: 21, ...addressWrap },
  identity: { color: colors.title, fontWeight: '500', fontSize: 15, lineHeight: 21, ...addressWrap },
  recipient: { color: colors.soft, ...addressWrap },
  deadline: { flex: 1, color: colors.bronze, fontSize: 14, lineHeight: 20 },
  copy: { gap: 7 },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 15, backgroundColor: colors.surface },
  roleSummary: { borderWidth: 1, borderColor: colors.line, borderRadius: 17, backgroundColor: colors.surface, padding: 14, gap: 8 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  notice: { color: theme.colors.accentText, fontSize: 14, lineHeight: 20, padding: 12, borderRadius: 14, backgroundColor: colors.surface },
});
