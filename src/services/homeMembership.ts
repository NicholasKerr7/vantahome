import { hasCurrentMembershipAccess } from '../security/guestAccess';
import type { HouseholdMember } from '../store/useHomeStore';

/** Map only roles recognized by the household policy. Unknown values convey no authority. */
export function membershipRole(value: unknown): HouseholdMember['role'] | null {
  switch (value) {
    case 'owner': return 'Owner';
    case 'admin': return 'Admin';
    case 'member': return 'Member';
    case 'guest': return 'Guest';
    case 'tenant': return 'Tenant';
    default: return null;
  }
}

/** A stale guest membership may still be listed. Do not offer it or automatically open it. */
export function currentHomeMembership(row: unknown): { id: string; role: HouseholdMember['role'] } | null {
  if (!row || typeof row !== 'object' || !('home_id' in row) || !('role' in row)) return null;
  const id = row.home_id;
  const role = membershipRole(row.role);
  const accessExpiresAt = 'access_expires_at' in row ? row.access_expires_at : null;
  if (typeof id !== 'string' || !id || id.trim() !== id || !role ||
      (accessExpiresAt != null && typeof accessExpiresAt !== 'string') ||
      !hasCurrentMembershipAccess({ role, accessExpiresAt })) return null;
  return { id, role };
}
