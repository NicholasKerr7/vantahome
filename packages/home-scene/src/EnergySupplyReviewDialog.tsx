import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { ShieldCheck } from 'lucide-react';
import { cancelEnergyReviewPrompt, confirmEnergyReviewPrompt, getEnergyReviewPrompt, subscribeEnergyReviewPrompt } from './energyReviewPrompt';
import { energySupplyImpactMessage } from './energySupplyReview';
import { useHomeStore } from './state';
import { subscribeScenePresentation } from './scenePresentation';
import './energy-supply-review.css';

/** Native HTML modality provides focus containment and returns focus to the source control. */
export function EnergySupplyReviewDialog() {
  const prompt = useSyncExternalStore(subscribeEnergyReviewPrompt, getEnergyReviewPrompt, getEnergyReviewPrompt);
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (!prompt) return;
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, [prompt]);
  useEffect(() => {
    const unsubscribe = useHomeStore.subscribe(() => {
      const pending = getEnergyReviewPrompt();
      if (pending && !pending.isCurrent()) cancelEnergyReviewPrompt();
    });
    const onVisibility = () => { if (document.hidden) cancelEnergyReviewPrompt(); };
    const stopPresentation = subscribeScenePresentation(window, (suspended) => { if (suspended) cancelEnergyReviewPrompt(); });
    document.addEventListener('visibilitychange', onVisibility);
    return () => { unsubscribe(); stopPresentation(); document.removeEventListener('visibilitychange', onVisibility); cancelEnergyReviewPrompt(); };
  }, []);
  if (!prompt) return null;
  return <dialog ref={dialog} className="energy-supply-review" aria-labelledby="energy-review-title"
    onCancel={(event) => { event.preventDefault(); cancelEnergyReviewPrompt(); }}>
    <div className="energy-review-badge"><ShieldCheck size={26} aria-hidden="true" /><span>POWER CONTINUITY · SIMULATION</span></div>
    <h2 id="energy-review-title">Keep your home powered</h2>
    <p>{energySupplyImpactMessage(prompt.impact)}</p>
    <div className="energy-review-actions">
      <button type="button" autoFocus onClick={cancelEnergyReviewPrompt}>Keep current supply</button>
      <button type="button" className="energy-review-continue" aria-label="Continue simulated interruption" onClick={() => confirmEnergyReviewPrompt(prompt)}>Continue simulation</button>
    </div>
  </dialog>;
}
