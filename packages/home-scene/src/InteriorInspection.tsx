import { CookingPot, Eye, EyeOff, Utensils } from 'lucide-react';
import { createContext, useContext, useState, type ReactNode } from 'react';
import './interior-inspection.css';

interface InteriorView { dining: boolean; markers: boolean }
const initialView: InteriorView = { dining: false, markers: true };
const InteriorContext = createContext(initialView);

/** Read the local point of view without changing the room, its access or the selected device. */
export function useInteriorView() {
  return useContext(InteriorContext);
}

/** Both ends of the open kitchen share a device list. Reset the view without remounting the canvas. */
export function InteriorInspection({ room, showControls, children }: {
  room: string | null;
  showControls: boolean;
  children: ReactNode;
}) {
  const [previousRoom, setPreviousRoom] = useState(room);
  const [view, setView] = useState(initialView);
  if (previousRoom !== room) {
    setPreviousRoom(room);
    setView(initialView);
  }
  const destination = view.dining ? 'Kitchen' : 'Dining';
  const DestinationIcon = view.dining ? CookingPot : Utensils;
  return <InteriorContext.Provider value={view}>
    {children}
    {room && showControls && <div className="interior-tools">
      <div className="interior-lenses" role="group" aria-label="Room viewpoints">
        {room === 'kitchen' && <button type="button" aria-label={'View ' + destination.toLowerCase() + ' area'}
          onClick={() => setView({ ...view, dining: !view.dining })}>
          <DestinationIcon size={16} aria-hidden="true" /><span>{destination}</span>
        </button>}
        <button type="button" aria-label="Device markers" aria-pressed={view.markers}
          title={view.markers ? 'Hide device markers' : 'Show device markers'}
          onClick={() => setView({ ...view, markers: !view.markers })}>
          {view.markers ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
        </button>
      </div>
    </div>}
  </InteriorContext.Provider>;
}
