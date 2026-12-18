import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { viewsForRoom, type SuiteView } from './scene/suiteViews';
import { canExploreInteriorLayout, canNavigateSceneRoom } from './sceneAccess';
import { useHomeStore } from './state';
import './interior-inspection.css';

interface InteriorView { markers: boolean; suite?: SuiteView }
const initialView: InteriorView = { markers: true };
const InteriorContext = createContext(initialView);

/** Start at the first viewpoint of the active room. Never carry a previous room's lens into another room. */
function roomView(room: string | null): InteriorView {
  return { ...initialView, suite: viewsForRoom(room).find((lens) => lens.room === room) };
}

/** Read camera and marker preferences without subscribing to unrelated device changes. */
export function useInteriorView() {
  return useContext(InteriorContext);
}

/** Keep room entrances easy to reach above the lower floor's individual detail lenses. */
function ViewOptions({ room }: { room: string }) {
  const lenses = viewsForRoom(room);
  /** Preserve authored labels and IDs so native pickers and keyboard selection agree. */
  const option = ({ id, label }: SuiteView) => <option key={id} value={id}>{label}</option>;
  if (!room.startsWith('lower-')) return lenses.map(option);
  return <>
    <optgroup label="Garden rooms">{lenses.filter((lens) => lens.id === lens.room).map(option)}</optgroup>
    <optgroup label="Detail views">{lenses.filter((lens) => lens.id !== lens.room).map(option)}</optgroup>
  </>;
}

/** Keep lens changes local and use ordinary, permission-checked navigation across rooms. */
export function InteriorInspection({ room, showControls, heading, children }: {
  room: string | null;
  showControls: boolean;
  heading: ReactNode;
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
  const suitePicker = room === 'master' || room?.startsWith('bedroom-') || room?.startsWith('bath-');
  // Share a single row so long room names can wrap before reaching the picker.
  const controlsVisible = room && showControls;
  const header = <div className="viewport-top">
    {heading}
    {controlsVisible && <div className="interior-lenses" role="group" aria-label="Room viewpoints">
      {view.suite && <label className="interior-picker">
        <span aria-hidden="true">{view.suite.label}</span>
        <ChevronDown size={15} aria-hidden="true" />
        <select aria-label={suitePicker ? 'Suite viewpoint' : 'Room viewpoint'} value={view.suite.id} onChange={(event) => chooseView(event.target.value)}>
          <ViewOptions room={room} />
        </select>
      </label>}
      {(!view.suite?.setting || view.suite.markerId) && <button type="button" aria-label="Device markers" aria-pressed={view.markers}
        title={view.markers ? 'Hide device markers' : 'Show device markers'}
        onClick={() => setView({ ...view, markers: !view.markers })}>
        {view.markers ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
      </button>}
    </div>}
  </div>;
  return <InteriorContext.Provider value={view}>
    {controlsVisible ? <div className="interior-tools">{header}</div> : header}
    {children}
  </InteriorContext.Provider>;
}
