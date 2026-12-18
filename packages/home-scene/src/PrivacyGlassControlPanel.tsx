import { Eye, EyeOff, Layers } from 'lucide-react';
import type { DeviceDefinition } from './data';
import { readOpeningPosition } from './openingPosition';
import { canViewSceneDevice } from './sceneAccess';
import { useHomeStore, type DeviceState } from './state';
import { PrivacyGlassArtwork } from './PrivacyGlassArtwork';
import './privacy-glass-controller.css';

interface PrivacyGlassProps {
  device: DeviceDefinition;
  current: DeviceState;
  controllable: boolean;
  supplyPaused: boolean;
}

const FILM_CHOICES = [
  { label: 'Clear', icon: Eye, on: true, action: 'privacy-glass-clear' },
  { label: 'Frosted', icon: EyeOff, on: false, action: 'privacy-glass-frost' },
] as const;

/** Only show a gap in the film preview if the viewer can also see the terrace door. */
function useTerraceOpening(terrace: boolean) {
  return useHomeStore((state) => {
    const door = 'lower-lounge-door';
    if (!terrace || !canViewSceneDevice(state.access, door)) return null;
    const opening = state.deviceStates[door];
    return opening ? readOpeningPosition(opening) : null;
  });
}

/**
 * The film is independent of the door motor. Never imply privacy across an opening
 * or reveal a door position the viewer cannot inspect.
 */
function filmHint(terrace: boolean, opening: number | null): string {
  if (!terrace) return 'The film covers the entire window. Curtains move separately.';
  if (opening === null) return 'Film preview only. The terrace door moves separately.';
  if (opening > 0) return `Terrace door ${opening}% open. The film leaves the gap visible.`;
  return 'The film changes all four panes without moving the terrace door.';
}

/** The pane shows the visible finish. The buttons select what to restore after a power interruption. */
export function PrivacyGlassController({ device, current, controllable, supplyPaused }: PrivacyGlassProps) {
  const motionDisabled = useHomeStore((state) => state.motionDisabled);
  const runDeviceAction = useHomeStore((state) => state.runDeviceAction);
  const terrace = device.id === 'lower-lounge-glass';
  const opening = useTerraceOpening(terrace);
  const clear = current.on && !supplyPaused;
  const scope = terrace ? 'Four terrace panels' : 'Picture window';

  return <section className="privacy-glass-stage" aria-label="Privacy glass controller" data-motion-disabled={motionDisabled}>
    <div className="privacy-glass-console">
      <div className="privacy-glass-brand">
        <Layers size={22} strokeWidth={1.4} aria-hidden="true" />
        <span>VANTAHOME<strong>PDLC FILM</strong></span>
      </div>
      <PrivacyGlassArtwork terrace={terrace} opening={opening} clear={clear} />
      <div className="privacy-glass-reading">
        <span>{scope}</span>
        <strong>{clear ? 'Clear' : 'Frosted'}</strong>
      </div>
      <div className="privacy-glass-choices" role="group" aria-label="Preferred glass finish">
        {FILM_CHOICES.map(({ label, icon: Icon, on, action }) => (
          <button key={action} type="button" aria-pressed={current.on === on} disabled={!controllable}
            onClick={() => { if (current.on !== on) runDeviceAction(device.id, action); }}>
            <Icon size={18} strokeWidth={1.6} aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <div className="privacy-glass-notes">
        {!controllable && <strong>View only</strong>}
        {supplyPaused && current.on && <strong>Clear resumes when power returns.</strong>}
        <p>{filmHint(terrace, opening)}</p>
      </div>
    </div>
  </section>;
}
