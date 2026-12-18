import { viewsForRoom } from './scene/suiteViews';
import { canExploreInteriorLayout, canViewPropertyOverview, canViewSceneRoom, canViewSceneDevice } from './sceneAccess';
import { getFireIncident } from './fireSafetySimulation';
import { SafetyPreview, useSafetyPreviewClock } from './SafetyPreview';
import { isEmbeddedScene, reportSceneStatus } from './embeddedHost';
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { clearSceneModels } from './scene/SceneModelLoader';
import { Layers3, RotateCcw } from 'lucide-react';
import { InteriorInspection, useInteriorView } from './InteriorInspection';
import { PavilionInspection } from './PavilionInspection';
import { SceneViewControls } from './SceneViewControls';
import HouseScene from './scene/HouseScene';
import { sceneReadinessKey } from './scene/scenePresentationAccess';
import { QuickDeviceControls } from './QuickDeviceControls';
import { DeviceControlSheet } from './DeviceControlSheet';
import { useInlineInspectorVisibility } from './useInlineInspectorVisibility';
import { useOrientationPaused } from './DeviceViewport';
import { getDevice, getRoom, type DeviceId } from './data';
import { DashboardHeader, DashboardRooms, DashboardRoomBar, DashboardScenes, DashboardDock } from './DashboardChrome';
import { DashboardInspector } from './DashboardInspector';
import { DashboardLibrary, type DashboardLibraryView } from './DashboardLibrary';
import { useHomeStore } from './state';
import { useScenePreviewStore } from './scenePreviewStore';
import { scenePreviewDisplayStates } from './scenePreviewClient';
import { projectEnergyDeviceStates, readEnergyFlow } from './energySimulation';
import { canViewEnergyFlow } from './energyAccess';
import { canViewPavilionEnergyFlow, derivePavilionEnergyFlow } from './scene/pavilionEnergyFlow';
import { PavilionEnergyDisplay } from './PavilionEnergyDisplay';
import { useScenePreview } from './useScenePreview';
import { ScenePreviewToolbar } from './ScenePreviewToolbar';
import { EnergySupplyReviewDialog } from './EnergySupplyReviewDialog';
import { useSimulationBridge } from './useSimulationBridge';
import { useLiveEnvironment, type LiveEnvironment } from './environment/useLiveEnvironment';
import { usePropertyWeatherLocation } from './environment/usePropertyWeatherLocation';
import { CinematicTourOverlay } from './CinematicTourOverlay';
import { RecenterViewControl } from './RecenterViewControl';
import { useIdleCinematic } from './useIdleCinematic';
import { SceneLoading } from './SceneLoading';
import { useCinematicStore } from './cinematicStore';
import { useHostPresentation } from './useHostPresentation';
import { useHomeChrome } from './useHomeChrome';
import { useViewportManipulation } from './useViewportManipulation';
import './styles.css';
import './device-catalog.css';
import './dashboard.css';
import './cinematic-ui.css';
import './idle-cinematic.css';

/** React to live operating-system motion changes without polling or duplicate listeners. */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    setReduced(query.matches);
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);
  return reduced;
}

/** Contain graphics failures so the ordinary device controls remain usable. */
class SceneErrorBoundary extends Component<{ children: ReactNode; onRetry: () => void; onError: () => void }, { failed: boolean }> {
  state = { failed: false };

  /** Replace an unsuccessful WebGL tree with a useful recovery action. */
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }

  /** Let the host offer its dashboard fallback when graphics fail. */
  componentDidCatch(): void { reportSceneStatus('error'); this.props.onError(); }

  /** Keep the fallback independent of the graphics runtime. */
  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return <div className="scene-fallback" role="alert">
      <Layers3 size={32} aria-hidden="true" />
      <h3>The 3D view couldn’t load.</h3>
      <p>You can still explore every device using the room controls. Try the view again, or use a browser with WebGL enabled.</p>
      <button className="button button-primary" onClick={this.props.onRetry}><RotateCcw size={15} aria-hidden="true" />Retry 3D view</button>
    </div>;
  }
}

/** Identify the lower level separately while keeping its layout-only views in the grounds picker. */
function ViewportIdentity({ label, title, caption }: { label: string; title: string; caption: string }) {
  const { suite } = useInteriorView();
  const gardenLevel = suite?.room === 'grounds' && suite.setting;
  return <div className="viewport-top"><div className="viewport-identity">
    <span className="eyebrow"><span className="viewport-live-mark" />{gardenLevel ? 'LOWER LEVEL' : label}</span>
    <h1>{gardenLevel ? 'Garden suite' : title}</h1>
    <p>{gardenLevel ? 'Layout only · Drag to look around.' : caption}</p>
  </div></div>;
}

/** Show the home with persistent, accessible scene controls and loading feedback. */
function HomeViewport({ environment, reducedMotion, onFullControls, onRooms, sheetDeviceId, onCloseFullControls, covered, idleAllowed }: { environment: LiveEnvironment; reducedMotion: boolean; onFullControls: (id: DeviceId) => void; onRooms: () => void; sheetDeviceId: DeviceId | null; onCloseFullControls: () => void; covered: boolean; idleAllowed: boolean }): ReactNode {
  const viewportRef = useViewportManipulation();
  const access = useHomeStore((state) => state.access);
  const showcase = useCinematicStore((state) => state.showcase);
  const setShowcase = useCinematicStore((state) => state.setShowcase);
  const orientationPaused = useOrientationPaused();
  const view = useHomeStore((state) => state.view);
  const floor = useHomeStore((state) => state.floor);
  const roomId = useHomeStore((state) => state.roomId);
  const night = useHomeStore((state) => state.night);
  const lightingMode = useHomeStore((state) => state.lightingMode);
  const deviceStates = useHomeStore((state) => state.deviceStates);
  const energy = useHomeStore((state) => state.energy);
  const energyMode = useHomeStore((state) => state.energyMode);
  const powerPausedDeviceIds = useHomeStore((state) => state.powerPausedDeviceIds);
  const preview = useScenePreviewStore((state) => state.active);
  const comparison = useScenePreviewStore((state) => state.comparison);
  const pavilionVisible = view === 'immersive' && roomId === 'utility' && !showcase && !preview
    && canViewPavilionEnergyFlow(access, deviceStates);
  const pavilionFlow = useMemo(() => pavilionVisible ? derivePavilionEnergyFlow({
    snapshot: { deviceStates, energy, energyMode, night, lightingMode, motionDisabled: reducedMotion }, access,
  }) : null, [pavilionVisible, deviceStates, energy, energyMode, night, lightingMode, reducedMotion, access]);
  const pavilionUnavailableReason = energyMode === 'shared-paused'
    ? 'Shared-home power flow is not connected yet. Local energy simulation is paused.'
    : energyMode === 'location-paused'
      ? 'Choose Day or Night in the time controls while the property location is verified.'
      : 'Open Power flow in the energy controller to start or resume the simulation.';
  const displayStates = useMemo(() => {
    const proposed = scenePreviewDisplayStates({ deviceStates, access, roomId, floor, view }, preview, comparison);
    // Supply projection is visual only; proposed scenes never advance storage or save a device change.
    if (energyMode && energyMode !== 'local') return proposed;
    if (energy?.enabled && canViewEnergyFlow(access)) return projectEnergyDeviceStates(proposed, readEnergyFlow(energy, proposed, night), energy);
    if (!powerPausedDeviceIds?.length) return proposed;
    // Scoped viewers receive only their own paused IDs, never hidden household totals or equipment.
    const visible = { ...proposed };
    for (const id of powerPausedDeviceIds) if (visible[id]?.on && canViewSceneDevice(access, id)) visible[id] = { ...visible[id], on: false };
    return visible;
  }, [deviceStates, access, roomId, floor, view, preview, comparison, energy, energyMode, night, powerPausedDeviceIds]);
  const selectedDevice = useHomeStore((state) => state.selectedDevice);
  const selectHotspotDevice = useHomeStore((state) => state.selectHotspotDevice);
  const inlineInspector = useInlineInspectorVisibility(selectedDevice);
  const idleEnabled = useCinematicStore((state) => state.idleEnabled);
  const [readyModels, setReadyModels] = useState<string[]>([]);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [quickDeviceId, setQuickDeviceId] = useState<DeviceId | null>(null);
  const quickTrigger = useRef<DeviceId | null>(null);

  /** Resolve the current hotspot because the 3D HTML layer can replace its DOM node. */
  const restoreHotspotFocus = useCallback(() => {
    const hotspot = quickTrigger.current ? document.querySelector<HTMLElement>(`[data-device-hotspot="${quickTrigger.current}"]`) : null;
    (hotspot ?? document.querySelector('canvas'))?.focus({ preventScroll: true });
  }, []);

  /** Select the dashboard device, or open quick controls when it is out of reach. */
  const openDeviceControls = useCallback((id: string) => {
    const device = getDevice(id);
    if (useScenePreviewStore.getState().active || !device || !canViewSceneDevice(useHomeStore.getState().access, id)) return;
    setShowcase(false);
    quickTrigger.current = device.id;
    selectHotspotDevice(device.id);
    setQuickDeviceId((current) => inlineInspector ? null : current === device.id ? null : device.id);
    if (inlineInspector) requestAnimationFrame(() => document.getElementById('device-control-title')?.focus({ preventScroll: true }));
  }, [inlineInspector, selectHotspotDevice, setShowcase]);

  /** Restore the opening hotspot only for an explicit dismiss, not an outside tap. */
  const closeQuickControls = useCallback((restoreFocus = true) => {
    setQuickDeviceId(null);
    if (restoreFocus) requestAnimationFrame(restoreHotspotFocus);
  }, [restoreHotspotFocus]);

  /** Expand the hotspot panel into the shared full-control sheet. */
  const openFullControls = useCallback((id: DeviceId) => {
    setQuickDeviceId(null);
    onFullControls(id);
  }, [onFullControls]);

  // Floor cutaways have distinct views; exterior picks can cross floors in place.
  useEffect(() => { setQuickDeviceId(null); }, [view]);
  // Dismiss transient controls while retaining the mounted scene and its camera.
  useEffect(() => {
    if (!orientationPaused) return;
    setQuickDeviceId(null);
  }, [orientationPaused]);
  useEffect(() => {
    if (quickDeviceId && selectedDevice !== quickDeviceId) setQuickDeviceId(null);
  }, [quickDeviceId, selectedDevice]);
  // Transfer transient controls only when rotation makes the inspector visible.
  const wasInlineInspector = useRef(inlineInspector);
  useEffect(() => {
    const becameVisible = inlineInspector && !wasInlineInspector.current;
    wasInlineInspector.current = inlineInspector;
    if (!becameVisible || (!quickDeviceId && !sheetDeviceId)) return;
    setQuickDeviceId(null);
    if (sheetDeviceId) onCloseFullControls();
    requestAnimationFrame(() => document.getElementById('device-control-title')?.focus({ preventScroll: true }));
  }, [inlineInspector, quickDeviceId, sheetDeviceId, onCloseFullControls]);
  // Immersive and exterior share one asset; device updates never reset loading.
  const displayView = showcase ? 'exterior' : view;
  const presentationKey = sceneReadinessKey(access, displayView, roomId);
  const readinessId = `${attempt}:${presentationKey}`;
  const ready = readyModels.includes(readinessId);
  const normalReady = readyModels.includes(`${attempt}:${sceneReadinessKey(access, view, roomId)}`);
  const onReady = useCallback(() => {
    // Canvas owns a separate React root: reject a previous presentation even
    // if its pending frame finishes before that root commits a scope change.
    const current = useHomeStore.getState();
    const currentView = useCinematicStore.getState().showcase ? 'exterior' : current.view;
    if (sceneReadinessKey(current.access, currentView, current.roomId) !== presentationKey) return;
    setReadyModels((previous) => previous.includes(readinessId) ? previous : [...previous, readinessId]);
    reportSceneStatus('ready');
  }, [presentationKey, readinessId]);
  const onSceneError = useCallback(() => { setSceneFailed(true); setShowcase(false); }, [setShowcase]);
  useIdleCinematic({
    eligible: !preview && idleAllowed && idleEnabled && normalReady && !sceneFailed && !covered && !orientationPaused && !reducedMotion && !quickDeviceId && canViewPropertyOverview(access),
    scopeKey: `${JSON.stringify(access)}:${view}:${floor}:${roomId}`,
  });
  const retryScene = useCallback(() => {
    clearSceneModels();
    setSceneFailed(false);
    setReadyModels([]);
    setAttempt((value) => value + 1);
  }, []);
  const room = getRoom(roomId);
  const layoutOnly = !canViewSceneRoom(access, roomId);
  const overviewLabel = !access.fullHome ? 'EXTERIOR OVERVIEW' : 'PROPERTY VIEW';
  const interiorLabel = layoutOnly ? 'SHARED INTERIOR TOUR' : view === 'immersive' ? 'ROOM VIEW' : canExploreInteriorLayout(access) ? `${floor.toUpperCase()} FLOOR` : 'YOUR ROOM';
  const toolsVisible = ready && !sceneFailed && !orientationPaused && !covered && !showcase && !quickDeviceId && !sheetDeviceId;
  const hasRoomViews = canExploreInteriorLayout(access) && viewsForRoom(roomId).length > 0;
  const interiorRoom = view === 'immersive' && !preview && hasRoomViews ? roomId : null;
  return <section ref={viewportRef} id="house-preview" data-scene-ready={ready && !sceneFailed} data-pavilion-immersive={roomId === 'utility' && displayView === 'immersive'} tabIndex={-1} className={`viewport ${night ? 'is-night' : ''} ${showcase ? 'is-cinematic' : ''}`} aria-label="Interactive furnished house preview">
    <PavilionInspection active={roomId === 'utility' && view === 'immersive' && !layoutOnly && !preview}
      showControls={toolsVisible}>
      <InteriorInspection room={interiorRoom} showControls={toolsVisible}>
        <ViewportIdentity label={displayView === 'exterior' ? overviewLabel : interiorLabel}
          title={displayView === 'exterior' ? 'Seaview grounds' : room.name}
          caption={displayView === 'exterior' ? 'The property, from arrival to home.' : layoutOnly ? 'Layout only · Controls stay in your assigned rooms.' : room.area} />
        <div className="scene-container">
          <SceneErrorBoundary key={attempt} onRetry={retryScene} onError={onSceneError}>
            <HouseScene access={access} pavilionEnergy={pavilionVisible ? pavilionFlow : undefined} daylight={lightingMode === 'auto' ? environment.daylight : Number(!night)} environment={environment} suspended={orientationPaused || covered} cinematic={showcase} interactionDisabled={Boolean(preview)} view={view} floor={floor} roomId={roomId} night={night} deviceStates={displayStates} selectedDevice={quickDeviceId ?? selectedDevice} quickDeviceId={quickDeviceId} hotspotControlMode={inlineInspector ? 'inspector' : 'quick'} reducedMotion={reducedMotion} onSelectDevice={openDeviceControls} onReady={onReady} />
            {!ready ? <SceneLoading /> : null}
          </SceneErrorBoundary>
        </div>
      </InteriorInspection>
    </PavilionInspection>
    {pavilionVisible && ready && !sceneFailed && !orientationPaused && !covered && !quickDeviceId && !sheetDeviceId
      ? <PavilionEnergyDisplay flow={pavilionFlow} unavailableReason={pavilionUnavailableReason} onInspect={openFullControls} reducedMotion={reducedMotion} /> : null}
    {!preview && !orientationPaused && quickDeviceId ? <QuickDeviceControls deviceId={quickDeviceId} onClose={closeQuickControls} onFullControls={openFullControls} /> : null}
    <ScenePreviewToolbar />
    <div className="viewport-bottom" inert={Boolean(preview)}>
      <span className="scene-instruction">
        <span className="mouse-indicator" />
        {view === 'immersive' ? 'Drag to look around · fixed viewpoint' : layoutOnly ? 'Drag to rotate · pinch to zoom' : 'Drag to rotate · pinch to zoom · select a device'}
      </span>
      <div className="scene-view-actions">
        <SceneViewControls onRooms={onRooms} />
        <RecenterViewControl unavailable={!ready || sceneFailed || covered || orientationPaused || Boolean(quickDeviceId)} />
      </div>
    </div>
  </section>;
}

/** Compose a fixed dashboard while keeping the scene and simulation state mounted. */
export default function App(): ReactNode {
  const embedded = isEmbeddedScene();
  const access = useHomeStore((state) => state.access);
  const hostSuspended = useHostPresentation();
  const { hydrated: simulationHydrated, syncError: simulationSyncError } = useSimulationBridge();
  useSafetyPreviewClock(!embedded && simulationHydrated);
  useEffect(() => {
    if (simulationHydrated && !access.roomIds.length && !canViewPropertyOverview(access) && !canExploreInteriorLayout(access)) reportSceneStatus('ready');
  }, [simulationHydrated, access]);
  const prefersReduced = usePrefersReducedMotion();
  const propertyWeather = usePropertyWeatherLocation();
  const liveEnvironment = useLiveEnvironment(propertyWeather.location, propertyWeather.ready);
  const environment = propertyWeather.status === 'unavailable'
    ? { ...liveEnvironment, status: 'unavailable' as const, error: 'Property weather location could not be verified.' }
    : liveEnvironment;
  const lightingMode = useHomeStore((state) => state.lightingMode);
  const syncAutomaticLighting = useHomeStore((state) => state.syncAutomaticLighting);
  // Apply dawn/dusk once per transition, leaving individual light overrides usable.
  useEffect(() => {
    if (!simulationHydrated || !propertyWeather.ready || lightingMode !== 'auto') return;
    // Reopening an embedded scene preserves pole overrides until the next dawn or dusk.
    if (!isEmbeddedScene() || useHomeStore.getState().night !== environment.isNight) syncAutomaticLighting(environment.isNight);
  }, [environment.isNight, lightingMode, simulationHydrated, propertyWeather.ready, syncAutomaticLighting]);
  const motionDisabled = useHomeStore((state) => state.motionDisabled);
  const persistenceError = useHomeStore((state) => state.persistenceError);
  const emergencyVisible = useHomeStore((state) => {
    const incident = getFireIncident(state.deviceStates);
    return incident.active && !incident.acknowledged;
  });
  const selectDevice = useHomeStore((state) => state.selectDevice);
  const reducedMotion = prefersReduced || motionDisabled;
  const emergencyActive = useHomeStore((state) => getFireIncident(state.deviceStates).active);
  const showcase = useCinematicStore((state) => state.showcase);
  const orientationPaused = useOrientationPaused();
  const [library, setLibrary] = useState<DashboardLibraryView | null>(null);
  const [sheetDeviceId, setSheetDeviceId] = useState<DeviceId | null>(null);
  const [documentHidden, setDocumentHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  const setShowcase = useCinematicStore((state) => state.setShowcase);
  const sheetTrigger = useRef<HTMLElement | null>(null);
  const sheetHotspot = useRef<string | null>(null);
  /** Native account preferences and the property clock reuse these existing scene destinations. */
  const openEnvironment = useCallback(() => { setShowcase(false); setLibrary('environment'); }, [setShowcase]);
  const openPreferences = useCallback(() => { setShowcase(false); setLibrary('settings'); }, [setShowcase]);
  /** Locate reveals the existing selected camera instead of retaining an earlier controls dialog. */
  const revealLocatedCamera = useCallback(() => { setLibrary(null); setSheetDeviceId(null); }, []);
  useHomeChrome({ environment, motionDisabled, systemReducedMotion: prefersReduced, hostSuspended, ready: simulationHydrated,
    onOpenEnvironment: openEnvironment, onOpenPreferences: openPreferences, onLocateCamera: revealLocatedCamera });

  /** Remember the actual opening control so every device sheet can return focus. */
  const openFullControls = useCallback((id: DeviceId) => {
    if (useScenePreviewStore.getState().active || !canViewSceneDevice(useHomeStore.getState().access, id)) return;
    setShowcase(false);
    sheetTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sheetHotspot.current = sheetTrigger.current?.closest('#quick-device-controls') ? id : null;
    setLibrary(null);
    setSheetDeviceId(id);
  }, [setShowcase]);

  /** Restore a live trigger, with a scene fallback when a browser card was removed. */
  const closeFullControls = useCallback(() => {
    setSheetDeviceId(null);
    requestAnimationFrame(() => {
      const hotspot = sheetHotspot.current ? document.querySelector<HTMLElement>(`[data-device-hotspot="${sheetHotspot.current}"]`) : null;
      const trigger = sheetTrigger.current;
      const target = hotspot ?? (trigger?.isConnected && trigger.checkVisibility() ? trigger : document.querySelector<HTMLCanvasElement>('canvas'));
      target?.focus({ preventScroll: true });
    });
  }, []);

  useEffect(() => {
    if (!orientationPaused) return;
    setLibrary(null);
    setSheetDeviceId(null);
  }, [orientationPaused]);

  // Cinematic playback never competes with dialogs or an accessibility motion preference.
  useEffect(() => {
    if (library || sheetDeviceId || reducedMotion || orientationPaused) setShowcase(false);
  }, [library, sheetDeviceId, reducedMotion, orientationPaused, setShowcase]);

  // Pause CSS transitions and camera playback while the WebView is backgrounded.
  useEffect(() => {
    const updateVisibility = () => {
      setDocumentHidden(document.hidden);
      if (document.hidden) setShowcase(false);
    };
    document.addEventListener('visibilitychange', updateVisibility);
    updateVisibility();
    return () => document.removeEventListener('visibilitychange', updateVisibility);
  }, [setShowcase]);

  // Dismiss lower dialogs once when a new incident needs attention, keeping its banner reachable.
  useEffect(() => {
    if (emergencyVisible) { setLibrary(null); setSheetDeviceId(null); setShowcase(false); }
  }, [emergencyVisible, setShowcase]);

  useEffect(() => {
    if (sheetDeviceId && !canViewSceneDevice(access, sheetDeviceId)) setSheetDeviceId(null);
  }, [access, sheetDeviceId]);

  const graphicsCovered = hostSuspended || library !== null || sheetDeviceId !== null || emergencyVisible;
  const scenePreviewActive = useScenePreviewStore((state) => Boolean(state.active));
  useScenePreview({ ready: simulationHydrated, hostSuspended,
    unavailable: library !== null || sheetDeviceId !== null || emergencyVisible || orientationPaused || showcase });
  if (!access.roomIds.length && !canViewPropertyOverview(access) && !canExploreInteriorLayout(access)) return <div className="scene-access-empty" role="status">
    <h1>{simulationHydrated ? 'No rooms assigned' : 'Preparing your rooms'}</h1>
    <p>{simulationHydrated ? 'Ask your household administrator to share a room with you.' : 'Checking your home access before showing the property.'}</p>
  </div>;
  return <div inert={showcase} data-rendering={graphicsCovered || orientationPaused || documentHidden ? 'paused' : 'active'} className={`app-shell dashboard-shell ${embedded ? 'is-embedded' : ''} ${reducedMotion ? 'reduce-motion' : ''} ${documentHidden ? 'is-backgrounded' : ''} ${showcase ? 'is-touring' : ''} ${scenePreviewActive ? 'is-scene-preview' : ''}`}>
    <a className="skip-link" href="#house-preview">Skip to house controls</a>
    {!embedded && <DashboardHeader environment={environment} onSettings={openPreferences} onEnvironment={openEnvironment} />}
    <DashboardRoomBar inert={scenePreviewActive} onRooms={() => setLibrary('rooms')} />
    <main id="home-workspace" className="workspace dashboard-workspace">
      {!embedded && <DashboardRooms inert={scenePreviewActive} onBrowse={() => setLibrary('rooms')} />}
      <div className="center-column"><HomeViewport environment={environment} reducedMotion={reducedMotion} onFullControls={openFullControls} onRooms={() => setLibrary('assigned-rooms')} sheetDeviceId={sheetDeviceId} onCloseFullControls={closeFullControls} covered={graphicsCovered} idleAllowed={simulationHydrated && !documentHidden && !emergencyActive} /><DashboardScenes inert={scenePreviewActive} /></div>
      <div id="room-controls" tabIndex={-1} inert={scenePreviewActive}><DashboardInspector onFullControls={openFullControls} onBrowseDevices={() => setLibrary('devices')} /></div>
    </main>
    {!embedded && <DashboardDock inert={scenePreviewActive} onRooms={() => setLibrary('rooms')} onDevices={() => setLibrary('devices')} />}
    {!orientationPaused && library ? <DashboardLibrary environment={environment} onEnvironment={() => setLibrary('environment')} key={library} view={library} reducedMotion={reducedMotion} systemReducedMotion={prefersReduced} onClose={() => setLibrary(null)} onDevice={(id) => { selectDevice(id); openFullControls(id); }} /> : null}
    {!orientationPaused && sheetDeviceId ? <DeviceControlSheet deviceId={sheetDeviceId} onClose={closeFullControls} /> : null}
    {!embedded ? <SafetyPreview /> : null}
    <EnergySupplyReviewDialog />
    {showcase ? <CinematicTourOverlay /> : null}
    {simulationSyncError || persistenceError ? <p className="storage-notice" role="status">{simulationSyncError ? "Your saved simulation couldn’t sync. Changes in this view may not be saved." : "Your browser couldn’t save these settings. The preview still works for this session."}</p> : null}
  </div>;
}
