import type { HomeInvite } from '../../services/cloudRegistry';

/** Reject elapsed or malformed expiry values; legacy invitations without a value remain server-checked. */
export function isInvitationExpired(invite: HomeInvite, now = Date.now()) {
  const deadlines = [invite.expires_at, invite.role === 'guest' ? invite.access_expires_at : null];
  return deadlines.some((value) => value != null && (!Number.isFinite(Date.parse(value)) || Date.parse(value) <= now));
}

/** Format both invitation and access deadlines in the same local clock and date style. */
function localDeadline(deadline: Date) {
  return deadline.toLocaleString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

/** Present the actual server expiry in the user’s local time without inventing a deadline. */
export function invitationExpiryLabel(invite: HomeInvite, now = Date.now()) {
  if (!invite.expires_at || !Number.isFinite(Date.parse(invite.expires_at))) return undefined;
  const deadline = new Date(invite.expires_at);
  return `Invitation ${deadline.getTime() <= now ? 'expired' : 'expires'} ${localDeadline(deadline)}`;
}

/** A guest's use of the home can end before the invitation itself expires. */
export function guestDeadlineLabel(invite: HomeInvite, now = Date.now()) {
  if (invite.role !== 'guest') return undefined;
  if (invite.access_expires_at == null) return 'Guest access has no automatic expiry';
  const deadline = new Date(invite.access_expires_at);
  if (!Number.isFinite(deadline.getTime())) return 'Guest access unavailable';
  return `Access ${deadline.getTime() <= now ? 'ended' : 'ends'} ${localDeadline(deadline)}`;
}
