import { currentHomeMembership } from '../../services/homeMembership';
import type { HouseholdMember } from '../../store/useHomeStore';

export type AccountHome = { id: string; name: string; role: HouseholdMember['role'] };

/** Accept only this person's current memberships with a matching, server-visible home. */
export function accountHomes(rows: unknown, userId: string): AccountHome[] {
  if (!Array.isArray(rows)) return [];
  const homes = new Map<string, AccountHome>();
  for (const row of rows as unknown[]) {
    if (!row || typeof row !== 'object' || !('user_id' in row) || row.user_id !== userId || !('homes' in row)) continue;
    const home = row.homes;
    if (!home || typeof home !== 'object' || !('id' in home) || !('name' in home)) continue;
    const membership = currentHomeMembership(row);
    if (!membership || home.id !== membership.id) continue;
    const name = typeof home.name === 'string' ? home.name.trim() : '';
    if (name) homes.set(membership.id, { ...membership, name });
  }
  return [...homes.values()].sort((left, right) => left.name.localeCompare(right.name));
}
