import { isFittedRoom } from './scene/roomViews';
import { ChevronDown, CookingPot, Eye, EyeOff, Utensils } from 'lucide-react';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { viewsForRoom, type SuiteView } from './scene/suiteViews';
import { canExploreInteriorLayout, canNavigateSceneRoom } from './sceneAccess';
import { useHomeStore } from './state';
import './interior-inspection.css';

interface InteriorView { dining: boolean; markers: boolean; suite?: SuiteView }
const initialView: InteriorView = { dining: false, markers: true };
const InteriorContext = createContext(initialView);

/** Start at the first viewpoint of the active room. Never carry a previous room's lens into another room. */
function roomView(room: string | null): InteriorView {
  return { ...initialView, suite: viewsForRoom(room).find((lens) => lens.room === room) };
}

/** Read camera and marker preferences without subscribing to unrelated device changes. */
export function useInteriorView() {
  return useContext(InteriorContext);
}

/** Keep lens changes local and use ordinary, permission-checked navigation across rooms. */
export function InteriorInspection({ room, showControls, children }: {
  room: string | null;
  showControls: boolean;
  children: ReactNode;
}) {
  const [previousRoom, setPreviousRoom] = useState(room);
  const [view, setView] = useState(() => roomView(room));
  if (previousRoom !== room) {
    setPreviousRoom(room);
    setView(roomView(room));
  }
  /** Cross the bathroom threshold without changing controls, scenes or room grants. */
  function chooseView(id: string) {
    const lens = viewsForRoom(room).find((option) => option.id === id);
    const home = useHomeStore.getState();
    if (!lens || !canExploreInteriorLayout(home.access) || !canNavigateSceneRoom(home.access, lens.room)) return;
    if (lens.room !== room) home.setRoom(lens.room);
    if (useHomeStore.getState().roomId !== lens.room) return;
    setPreviousRoom(lens.room);
    setView({ ...view, suite: lens });
  }
  const destination = view.dining ? 'Kitchen' : 'Dining';
  const DestinationIcon = view.dining ? CookingPot : Utensils;
  return <InteriorContext.Provider value={view}>
    {children}
    {room && showControls && <div className="interior-tools">
      <div className="interior-lenses" role="group" aria-label="Room viewpoints">
        {view.suite && <label className="interior-picker">
          <span aria-hidden="true">{view.suite.label}</span>
          <ChevronDown size={15} aria-hidden="true" />
          <select aria-label={isFittedRoom(room) ? 'Room viewpoint' : 'Suite viewpoint'} value={view.suite.id} onChange={(event) => chooseView(event.target.value)}>
            {viewsForRoom(room).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>}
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
