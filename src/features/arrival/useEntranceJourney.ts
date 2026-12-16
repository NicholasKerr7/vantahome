import { useState } from 'react';
import type { ArrivalStatus } from './CinematicArrival';

type JourneyInput = {
  entryVisible: boolean;
  userId: string | null;
  scope: string;
  verifiedHome: boolean;
  status: ArrivalStatus;
};

type Journey = {
  userId: string | null;
  manual: boolean;
  admittedScope?: string;
};

export type EntrancePresentation = 'checking' | 'unavailable' | 'admitted' | 'still';

/** Remember the visible sign-in, password or household step, never a cached access decision. */
function nextJourney(previous: Journey | null, input: JourneyInput): Journey | null {
  const { entryVisible, userId, verifiedHome, scope, status } = input;
  if (entryVisible) {
    if (previous?.manual && !previous.admittedScope && previous.userId === userId) return previous;
    return { manual: true, userId };
  }
  if (status === 'inactive') return null;

  // Bind to the first signed-in account. Only bind to a home after admission,
  // since invitation acceptance may change the home and epoch in the same render.
  const journey = previous?.userId && previous.userId !== userId ? null : previous;
  if (status === 'unavailable') {
    if (journey && !journey.admittedScope && journey.userId === userId) return journey;
    return { manual: Boolean(journey?.manual && !journey.admittedScope), userId };
  }
  if (!journey) return null;
  if (journey.admittedScope) {
    // Interrupting an opening consumes it. A check or Home-tab return cannot replay it.
    return verifiedHome && journey.admittedScope === scope ? journey : null;
  }
  if (status === 'preparing' || status === 'checking') {
    return journey.userId === userId ? journey : { ...journey, userId };
  }
  return verifiedHome && userId ? { ...journey, userId, admittedScope: scope } : null;
}

/** Choose decoration only. Existing navigation and membership checks own access and readiness. */
export function useEntranceJourney(input: JourneyInput): EntrancePresentation | undefined {
  const [previous, setPrevious] = useState<Journey | null>(null);
  const journey = nextJourney(previous, input);
  // Settle before commit so a revoked or replacement account cannot paint an old opening.
  if (journey !== previous) setPrevious(journey);
  if (!journey || input.status === 'inactive') return undefined;
  if (input.status === 'unavailable') return 'unavailable';
  if (journey.admittedScope) return journey.manual ? 'admitted' : 'still';
  return 'checking';
}
