import { BatteryCharging, ChevronDown, Droplets, Eye, EyeOff, Layers3, PanelsTopLeft, Zap } from 'lucide-react';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { PAVILION_DETAIL, PAVILION_SITE } from './scene/pavilionLayout';
import { inPavilionView, type PavilionView } from './scene/pavilionViews';
import './pavilion-inspection.css';

const studies = [
  { id: 'all', label: 'All', name: 'Full pavilion cutaway', Icon: Layers3 },
  { id: 'power', label: 'Power', name: 'Power wall', Icon: BatteryCharging },
  { id: 'water', label: 'Water', name: 'Water equipment', Icon: Droplets },
  { id: 'backup', label: 'Backup', name: 'Generator bay', Icon: Zap },
  { id: 'roof', label: 'Roof', name: 'Solar roof and exterior', Icon: PanelsTopLeft },
] as const;

interface Inspection {
  view: PavilionView;
  markers: boolean;
  showExterior: () => void;
}
const InspectionContext = createContext<Inspection | null>(null);

/** Share the inspection lens with the camera, architecture and projected controls only. */
export function usePavilionInspection() {
  return useContext(InspectionContext);
}

/** Keep the camera, projected controls and light targets in the same frame as the building. */
export function usePavilionPresentation(allowInspection = true) {
  const context = usePavilionInspection();
  const inspection = allowInspection ? context : null;
  return { inspection, pose: inspection ? PAVILION_DETAIL : PAVILION_SITE };
}

/** Filter controls and their collision anchors together. Device authorization is checked separately. */
export function showsPavilionMarker(inspection: Inspection | null, id: string): boolean {
  return !inspection || (inspection.markers && inPavilionView(inspection.view, id));
}

/** Keep camera preferences local. A cutaway never sends an open command to the roller door. */
export function PavilionInspection({ active, showControls, children }: {
  active: boolean;
  showControls: boolean;
  children: ReactNode;
}) {
  const [view, setView] = useState<PavilionView>('all');
  const [markers, setMarkers] = useState(true);
  const value = useMemo(() => active ? {
    view, markers,
    // A shutter command should reveal the actual moving leaf, never a cutaway with an invisible door.
    showExterior: () => setView('roof'),
  } : null, [active, view, markers]);
  // Reset the inspection on exit, without remounting the WebGL canvas.
  if (!active && (view !== 'all' || !markers)) {
    setView('all');
    setMarkers(true);
  }
  const Lens = studies.find((study) => study.id === view)!.Icon;
  return <InspectionContext.Provider value={value}>
    {children}
    {active && showControls && <div className="pavilion-tools">
      <div role="group" aria-label="Pavilion views" className="pavilion-lenses">
        <label className="pavilion-compact-lens">
          <Lens size={16} aria-hidden="true" /><ChevronDown size={13} aria-hidden="true" />
          <select aria-label="Pavilion view" value={view} onChange={(event) => {
            const chosen = studies.find((study) => study.id === event.target.value);
            if (chosen) setView(chosen.id);
          }}>
            {studies.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        {studies.map(({ id, label, name, Icon }) => <button key={id} type="button" aria-label={name}
          aria-pressed={view === id} onClick={() => setView(id)}>
          <Icon size={16} aria-hidden="true" />
          <span>{label}</span>
        </button>)}
        <button className="pavilion-markers" type="button" aria-label="Device markers"
          aria-pressed={markers} title={markers ? 'Hide device markers' : 'Show device markers'} onClick={() => setMarkers(!markers)}>
          {markers ? <Eye size={17} aria-hidden="true" /> : <EyeOff size={17} aria-hidden="true" />}
        </button>
      </div>
    </div>}
  </InspectionContext.Provider>;
}
