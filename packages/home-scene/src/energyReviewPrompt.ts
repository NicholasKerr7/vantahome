import type { EnergySupplyImpact } from './energySupplyReview';

export interface EnergyReviewPrompt {
  impact: EnergySupplyImpact;
  expiresAt: number;
  isCurrent: () => boolean;
  confirm: () => void;
  cancel: () => void;
}
let current: EnergyReviewPrompt | null = null;
let expiry: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

/** Ephemeral one-at-a-time review, shared across controls/scenes but never persisted. */
export function getEnergyReviewPrompt(): EnergyReviewPrompt | null { return current; }

/** Subscribe both platform hosts through React's external-store contract. */
export function subscribeEnergyReviewPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Publish an atomic review transition before invoking any command callback. */
function publish(prompt: EnergyReviewPrompt | null): void {
  current = prompt;
  listeners.forEach((listener) => listener());
}

/** Cancel on dismissal, replacement, expiry, backgrounding or lost account authority. */
export function cancelEnergyReviewPrompt(): void {
  const previous = current;
  clearTimeout(expiry);
  expiry = undefined;
  publish(null);
  previous?.cancel();
}

/** Confirm only the displayed review, once; the command still rechecks current impact at commit. */
export function confirmEnergyReviewPrompt(prompt: EnergyReviewPrompt): void {
  if (!prompt || current !== prompt) return;
  if (Date.now() >= prompt.expiresAt || !prompt.isCurrent()) { cancelEnergyReviewPrompt(); return; }
  clearTimeout(expiry);
  expiry = undefined;
  publish(null);
  prompt.confirm();
}

/** Replace older proposals rather than accumulating delayed source-off commands. */
export function requestEnergyReviewPrompt(impact: EnergySupplyImpact,
  callbacks: Pick<EnergyReviewPrompt, 'isCurrent' | 'confirm' | 'cancel'>): void {
  cancelEnergyReviewPrompt();
  const prompt = { impact, expiresAt: Date.now() + 90_000, ...callbacks };
  publish(prompt);
  expiry = setTimeout(() => { if (current === prompt) cancelEnergyReviewPrompt(); }, 90_000);
}

/** Allow scene transactions to await a decision without blocking the simulation's clock queue. */
export function reviewEnergySupply(impact: EnergySupplyImpact, isCurrent: () => boolean): Promise<string> {
  return new Promise((resolve, reject) => requestEnergyReviewPrompt(impact, { isCurrent,
    confirm: () => resolve(impact.key), cancel: () => reject(new Error('Energy change canceled. Current supply is unchanged.')) }));
}
