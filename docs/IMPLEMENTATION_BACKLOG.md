# VantaHome implementation backlog

Maintained December 18, 2026. This is the current delivery queue, not a claim that
every undiscovered defect has been found. Start with [working context](WORKING_CONTEXT.md)
for current build/deployment evidence. Preserve the purple 3D-first design and
simulation-only staging scope. Recheck volatile external state before changing it.

## Hillside and garden suite — on-device checks

- The user chose the browser only for the new Lower floor. Keep staging at
  migration 035 and leave Preview 140 on the phone until a rollout is requested.
- When requested, verify and install a compatible preview before applying
  `036_model_lower_level.sql` on staging. Recheck existing registry state first.
  Confirm a v6 receipt for 26 spaces and 174 authored devices, with previous
  user fixtures, room grants and simulation revisions intact. Older clients
  cannot accept the expanded shared catalog.
- On a signed-in phone, test Lower → Garden lounge, terrace door travel, the
  bedroom curtains at Half and the kitchen awning. Reopen from Devices and
  verify the same readings. Confirm the bathroom controls, room-restricted
  accounts, floor-specific voice commands, and fourth pavilion circuit.
- Check both Lower privacy films on the phone. Frost the lounge and open
  the terrace doors. Check the opening from Lower terrace, the separate
  bedroom film and curtains, and both saved finishes after relaunch.
  The 50 W per clear bank is a simulation estimate pending film selection.
- On the next physical build check oblique reflections on the terrace glass,
  the dimmable ceiling coves, and the reverse Seating and Appliances angles.
  The browser pass does not establish the cost on mobile GPUs.
- Recheck the arrival bridge, lower terrace, rain and wind during a tour,
  and repeat the stationary and moving performance runs. Physical iPad
  verification remains deferred.

## Exterior cameras — revised angles after Preview 139

- The hillside supersedes the flat Blender study at `43463b0`. Camera Center
  uses updated daytime previews. Inspect CAM 04 at the new bridge, where
  the handrail masks part of the paving. These simulated views do not
  establish physical security coverage.
- Preview 140 replaced 138 over Wi-Fi before staging migration 035.
  Keep other clients on 140 or later before enabling shared simulation.
  Preview 138 cannot read the six extra IDs and the superseded local
  Preview 139 package expects the earlier walk-in camera.
- On Preview 140, check the signed-in registry and confirm that permitted
  accounts see all nine views and restricted accounts retain their scope.
  On the phone, check Locate, Watch, saved favorites and the original
  arming preferences across a restart. Inspect the 3D gate positions with
  both gates open and closed, in daylight and at night. Camera Center
  thumbnails show a fixed daytime scene. Verify 01 frames both gates, 02
  looks along the south wall, 08 faces due south and 09 frames the pavilion.

## Performance — Landscape layers and Preview 137

- In Preview 138 on the iPhone, orbit Landscape in daylight and at night, then
  zoom fully out. Confirm the flat roof stays evenly paved around the clay
  tiles and the dark edge trim stays visible. Browser checks passed.
- The [visibility and shadow changes](PHYSICAL_PERFORMANCE_BASELINE.md#landscape-layers-after-preview-136)
  passed browser checks and the [Preview 137 stationary iPhone test](PHYSICAL_PERFORMANCE_BASELINE.md#preview-137-stationary-landscape).
  Device GPU use and estimated whole-phone consumption fell in this pair.
  Repeat with matched weather and device states. Isolate calm, hidden fan,
  wind with fan and visible motion, and correlate renderer cadence with
  phone readings. Keep the tour separate from stationary results.
- The [tour power investigation](PHYSICAL_PERFORMANCE_BASELINE.md#preview-137-tour-power-investigation)
  found no repeat of the 2:03–2:11 whole-phone spike on the same build.
  Leave visuals and pacing unchanged. If sustained bursts return, correlate
  camera time with CPU and allocation events across Preview, WebContent
  and graphics processes. The existing trace cannot attribute the burst.

- Local optimizations and [browser measurements](PHYSICAL_PERFORMANCE_BASELINE.md#december-17-2026--local-performance-comparison)
  are complete. The [two eight-minute runs](PHYSICAL_PERFORMANCE_BASELINE.md#two-completed-eight-minute-runs)
  finished over Wi-Fi with nominal thermals. The user confirmed smooth tour
  playback, a cool phone and the return of the hotspots after tapping.
- Preview 136 installed over Wi-Fi. [Landscape changes](PHYSICAL_PERFORMANCE_BASELINE.md#december-17-2026--landscape-rendering-changes-after-preview-135)
  reduce distant glass work, avoid steady idle redraws and keep automatic
  wake-ups at the ambient frame rate. The [charging phone trace](PHYSICAL_PERFORMANCE_BASELINE.md#preview-136-iphone-display-and-thermal-recording)
  showed nominal thermals, no repeat of either early dip and one late 10 fps
  sample at 7:56.
- The [tour retest](PHYSICAL_PERFORMANCE_BASELINE.md#preview-136-tour-retest)
  recorded no full samples below 27 fps. Device GPU use was higher and
  estimated power slightly higher than the Preview 135 tour.
- [Stationary Landscape](PHYSICAL_PERFORMANCE_BASELINE.md#preview-136-stationary-landscape)
  completed unplugged with the tour off. Device GPU use and display rate
  fell together. Estimated power did not improve. Browser measurements now
  distinguish idle, wind, fan, gate and lighting work.
- A matched Preview 134 comparison for startup, first-use route latency,
  memory, heat and power still requires equivalent device conditions.
- Local 20-cycle test held geometry and texture counts steady. Collected
  JavaScript heap rose 2.89 MB overall, including 0.61 MB in the last ten
  cycles. Check longer phone runs for retained objects and a memory plateau.
  No confirmed leak. A repeatable battery benefit remains unverified.
- Check Reduce Motion, background recovery and a permissions
  change while Home is covered. Keep physical iPad testing deferred.

## Ask follow-ups and routine drafts — Preview 134 installed

- The staging service is live with version 2 support. Preview 134 is on the
  phone. Legacy request compatibility passed automated checks.
- Test as Owner and Member in the Living room. Review a weekday 7 PM pendant
  at 30%, revise to 8 PM at 20%, and save paused. Reopen the app to verify the
  paused definition. The light must stay unchanged until enabled and due.
- Check spoken revisions, **New topic**, expiration and an account switch. Verify
  Guest cannot draft routines and has no prior account context. Check scoped
  recommendations without sending a question. No production or hub work.

## Revised house orientation — Preview 133 installed

- Preview 132 looked right on the phone. Preview 133 passed all 272 fixture
  phrases in both command paths, including expected refusals. Test spoken
  split compass names on the phone and check the verbal room confirmation.
  Try a suite ceiling light followed by its bathroom fan. Check that the
  closet stays closed when using the door control.
- Staging matched the full catalog and grants. Confirm with a fresh sign-in
  that the same grant still opens the same bedroom, an existing scene targets
  its light and Ask uses the revised room names.
- In Preview 134, check Grounds & entry → Arrival path
  lighting at night. Inspect the light on the lawn, the seven guide pairs,
  veranda step and west terrace. Verify both gate controls independently.
  The browser checks passed. Compare setbacks with a revised dimensioned
  site drawing if the owner supplies one.
- Check the kitchen refrigerator and stacked laundry pair sit under the
  cutaway walls. Select each machine separately and verify full height in
  Immersive.
- In the ground plan, open both south suite doors and wardrobes. Check the
  doors face across the hall and the fixed linen panel stays separate. In
  Immersive, look through the southwest bifold and southeast walk-in.
- Open the north hall cupboard with Northwest suite open. Check both bedroom
  wardrobes, the separate dining cupboard and the upstairs guest and landing
  cupboards. Confirm no tall cabinets protrude above the plan or into a passage.
  Browser and model checks passed. Visual checks on the iPhone remain pending.

## Switch home — included in Preview 131

- Use one authorized test account with two current homes to verify
  Account → Switch home, the displayed roles and the selected home after relaunch.
- Confirm a paused pendant routine and saved scene survive switching away
  and back. Confirm an expired membership is unavailable and a removed device
  pauses its dependent routines. Verify a single-home account has no picker.
  These checks passed with synthetic data. The live membership query and
  physical iPhone switch still need verification.
- Definitions remain local to one account on one device. Household sync and
  app-closed scheduling remain deferred.
- Test maintenance, low priority. The app suite passes but logs React act
  warnings for ScrollableCardPages and speaker and coffee artwork. Await
  motion preference updates in those tests and isolate the Expo Go
  notification warning in tests that do not exercise native notifications.

## Preview 130 — device routines installed on iPhone December 16

- The signed staging build is installed over Wi-Fi. The user confirmed the
  Owner/Admin clock, New action and scheduled Living room pendant change.
  The automated restart check passed. Confirm the switch stays off on iPhone
  after closing and reopening Preview with the same account. Remove the
  temporary test routine and restore the original light settings after verification.
- Test a signed-in Member's eligible light via the Full controls clock. Adjust
  the suggested brightness, set the time a few minutes ahead in property time
  and save. Verify no immediate command, one change while the app stays open,
  a matching routine in Devices and Routines, and a pause that survives reopening.
  Check a restricted Guest has no shortcut and the Owner has a separate list.
- Try one permitted gate status notification with notifications enabled.
  Confirm no gate movement on save. Check editing with large text and
  foreground voice enabled. Verify the existing routine is retained when
  cancelling an edit. No real devices or background scheduling.

## Earlier checks still due on the phone

- Check Home → Devices → Scenes → Routines → Home and confirm a single dock,
  saved room light changes and device edits. Test More → House → Settings → Feel and
  returning to Settings. Verify restricted roles still see only eligible tools.
- When testing a device without a 3D model, confirm dismissal on a room move
  and that Member, Guest and Tenant have no local edit or removal action.
  Keep the permitted Member routine shortcut filtered to that device.
- The separate [VantaHome Lab](RENDERER_COMPARISON.md) opens in the iPhone
  simulator. Physical Filament comparison and Android native execution are
  pending. Keep these separate from main app acceptance.

- [Cinematic account access](CINEMATIC_ACCESS_EXPERIENCE.md) covers sign-in,
  verification, invitations, recovery, owner setup and ownership transfer.
  Verify iPhone autofill, email link return, one-time codes and backgrounding
  during admission. Test a slow and a fast Home load and reduced motion.
- A hosted two-account ownership handover still needs an authorized disposable
  test home. Check password freshness and an enrolled authenticator, cancel an
  offer and verify the final role change on both accounts. Other factor types
  stay blocked. The local tests used synthetic accounts.
- Physical iPad and Android acceptance remain deferred.

## Preview 125 — pedestrian gate with the original driveway installed on December 16

- Check independent operation on the phone through the walking-person marker
  and Devices. After saving, reopen and confirm a partial position is retained
  independently of the driveway gate. Browser checks passed on both form factors.

## Preview 123 — floor plan walls installed on December 16

- The 78 cm wall cut, opening frames and room-only perimeters passed browser
  checks. On the updated iPhone, check both floors, the front door and
  the kitchen awning, then switch between the primary plan and Immersive.
  Confirm a room-only account still shows just its assigned room.

## Preview 122 — bedroom controls installed on December 15

- Staging and the iPhone now have six smart curtain motors and ten separate
  bedroom windows. The user confirmed paired curtains at Half and independent
  right window, left window and blind operation in the primary suite.
- Reopen from Devices after saving and confirm the same percentages. Check
  the short southeast curtains above the desk and a two-window guest suite.
  Exercise room-only permissions on the next household acceptance pass.
- Keep the fixtures simulated. A physical window integration requires
  equipment-specific capabilities and independent safety review.

## Preview 121 — iOS 27 startup verified on December 15

- Installed over Wi-Fi. The user confirmed that the upgraded property loads.
  Keep the signed scene-manifest check and verify the process survives startup
  after Xcode updates. A successful launch request alone missed the 120 crash.
- On the next account and lifecycle pass, check cold and warm invitation
  links, background and resume, and returning to Home without a second root.
  The room checks below remain pending. Physical iPad testing stays deferred.

## Seaview stair, galleries and terraces — Preview 121 phone checks

- In Living room, try Arrival with the entry controls, Stairs → Turn, then
  Family room → Landing. Check the glass edge, pendant lights and both plans.
  Confirm revoking layout access in the Loggia returns the resident to the
  assigned plan or permitted exterior overview.
- Try Balcony and Terrace from Family room, Breakfast from Primary suite
  and Deck from Exercise room. Check door swing and touch reach, the evening
  horizon and a grounds-light toggle. Recheck warm navigation and sustained
  rendering on the phone. The model and browser checks do not certify device
  thermals, construction clearances or real wiring.

## Seaview family room, exercise room and laundry — Preview 121 phone checks

- Check Cinema → Lounge → Library and Studio → Strength → Cardio on the
  physical phone. Confirm the TV remains usable, the bike clears the bench
  view and the two room lights operate independently across the passage.
  In Laundry, switch between Stack and Linen. Start one simulated machine,
  then both, then pause one. Verify the loads independently and with Reduce
  Motion enabled. Check frame pacing and heat while switching both floors.

## Seaview guest suites — Preview 121 phone checks

- Compare both floors and switch between guest bedrooms, lounges or desks,
  vanities and showers. In the southeast and shared upper baths, choose Soak.
  Check the northeast desk plant, the raised southeast lamp and the two tubs
  in portrait. Confirm both bedside controls stay usable and bathroom lighting
  stays independent. Switch from a furnished tour to an assigned room and
  verify only the assigned controls remain. Watch memory and heat across
  repeated transitions. Physical iPad testing stays deferred.

## Primary suite — Preview 121 phone checks

- In Upper → Primary suite → Immersive, check all six viewpoints with the
  native picker. Test both bedside lamps, the moving blind, terrace and
  dressing doors, then dim the spa independently. Return to the floor plan
  and compare device placement. Check memory and heat across repeated
  transitions between upper and lower floors. Physical iPad testing stays deferred.

## Seaview interiors — Preview 121 phone checks

- Open Living room, then Kitchen & dining in Immersive. Check the portrait
  camera, hide and restore markers, switch to Dining and return to Kitchen.
  Verify the speaker and both pendants respond at their new visual positions.
  Compare the ground plan with device placement and try the entry, terrace
  and bedroom doors. Check returning from the idle tour and repeated room
  switches for heat or memory pressure. Keep physical iPad testing deferred.

## House exterior and grounds — Preview 121 phone checks

- Compare the updated roof and verandas from Landscape, Gate view and the
  idle tour. Open and close the front door and kitchen awning. Verify the
  entrance sconces and tread dim with Arrival path lighting, including off.
  Keep exterior-only sharing opaque with no unassigned fixture state.
- On a physical phone compare orbit, zoom, memory and heat with the previous
  build during repeated floor changes and tour entry. The browser draw count
  rose by 22 on the reference overview. No phone measurements yet.
- The grounds update added ten more draws in the same daytime browser view.
  On iPhone, check Gate view framing, open/close and hold, wind and reduced
  motion. Dim the sign, drive guides and wall lights with Arrival path lighting.
  Recheck the closed, unlit gate in the placement editor and restricted
  overview. Confirm the solar poles retain independent night operation.

## P06 pavilion — Preview 121 phone checks

- In local simulation, check Energy pavilion → Immersive on a phone. Switch
  between All, Power, Water, Backup and Roof, toggle markers, then inspect the
  shutter and light. Confirm the cutaway leaves all saved device states intact.
- Check charging reversal, idle sources, backup warm-up, night lighting and
  reduced motion. Return to the property and confirm the compact roof and
  walkway alignment. Browser checks passed. Physical iPad testing and parity in
  the separate Filament lab remain deferred.
- Retain whole-home checks and the existing pause in shared mode until a
  single shared energy authority is available.

## Pavilion siting — P1 before physical design or procurement

- Verify the [private P06 single-roof option](PROPERTY_ELECTRICAL_SYSTEM_PLAN.md#energy-pavilion-coordination-drawings-p06)
  against a survey, including roof and slab setbacks, service access, the
  assumed house and tank positions, drainage field and buried services.
- Require written manufacturer acceptance for the selected standby set under
  the shared roof. Review the fixed side fins, cooling, exhaust dispersion,
  openings, neighbours and maintenance access. If incompatible, revise the
  bay or revisit the uncovered P04 option.
- Confirm solar module sizes, roof-edge offsets, fire access, wind uplift,
  drainage, support and exhaust exposure before fixing the array layout.
- Obtain approved terminal drawings, source and protection studies, engineering
  and utility review before installation. Keep the simulation independent.

## Energy source accounting — December 13 implemented, phone acceptance pending

- Local simulation records direct source delivery, battery charging origins and
  proportional discharge; **Sources** exposes supplied/stored/accounting views.
  Opening charge is unknown and old totals are not retroactively credited.
  Saved history, migration, malformed-cache handling, host authority, read-only
  inspection and restricted access are covered by focused tests.
- The current share tracks supplied energy only. Unserved demand stays visible;
  grid imports and battery delivery are distinct. Losses remain unmodeled and
  this is not evidence that 99% of an actual year will be solar-powered.
- Browser scene rebuilt; no signed iPhone update installed. **Next acceptance:**
  install a new build, open Home energy controller → Sources, compare Home/Devices,
  check pause/resume and cold reopen. Physical iPad acceptance remains deferred.
- **Future modeling (P2, required for annual claims):** chronological local
  irradiance/weather, representative load profiles, measured/specified storage
  and conversion losses, seasonal coverage and reliability accounting. This is
  a modeling gap, not a demonstrated defect in current source bookkeeping.
- **Existing shared authority gap (P1):** no new local clock or household ticking
  was enabled; shared energy remains paused until a canonical energy owner and
  persistence/tick policy are implemented. Real source telemetry stays deferred.
  [Method, implementation and limits](ENERGY_SOURCE_ACCOUNTING.md).

## Energy source continuity — December 12 repairs complete, physical acceptance pending

- **E1/E2 resolved in simulation:** disabled/high-charge storage no longer causes
  Auto cycling; sustained capacity shortfall starts backup and replacement supply
  must be stable before normal islanded handoff. Manual stop/fuel failure preserved.
- **E3 resolved:** grid qualification tracks actually waiting loads, retaining
  recovered solar/backup supply while staging genuinely deferred demand.
- **E4 implemented:** shared source-impact review across console/quick/voice/scene
  commands, latest-state checks and ephemeral confirmation. Scene changes/receipts
  remain atomic. Older demo catalog writes that would remove supply are reverted
  and directed to full controls. Native alerts avoid stacked-modal presentation.
- 519 app tests, eight packaging tests, TypeScript, 12 responsive browser profiles,
  packaged-frame approval transport and rerun original probes pass. Evidence and
  limitations: [audit and implementation](ENERGY_SOURCE_TRANSITION_AUDIT.md).
- **Next acceptance:** build/install a signed iPhone update, test warnings from
  Home/Devices/Ask/scene Run, cancel/confirm, Auto release versus Manual stop,
  source handoff and settings retention. Physical iPad testing stays deferred.
  No signed iPhone app or install was produced in this repair.
- **Before real equipment:** actual observed-state adapters, local plant authority,
  transfer/protection design and measured commissioning remain required. A bounded
  demonstration forecast or confirmation is not an electrical protection device.
- Shared-home energy remains paused until a separate authoritative model and tick
  policy exist. This implementation does not activate hub or shared-energy work.

## Reference pavilion and realistic property materials — scene built

- December 15. The room energy strip scrolls automatically with a hidden scrollbar
  and no pause button. Check touch gestures and reduced motion on the iPhone
  after the next install.

- December 11 refinement completes the organized equipment wall, separate output
  riser, aligned source ports, channel trim and smaller immersive markers with
  full touch targets. Browser checks include stored state, restricted views and
  reduced motion. The latest scene is served by the full browser app; physical
  iPhone visual/heat acceptance remains pending and requires a new signed build.
- The approved image's split pavilion layout is implemented with rounded
  equipment and architecture, neutral static infrastructure and permission-scoped
  energy display. Stored devices/settings are preserved; phone/tablet framing,
  eight hotspot targets, shutter motion, reload and restricted grants are checked.
- Whole-property surface finishes and neutral lighting are improved. This is not
  a complete high-detail remodelling of the house/furnishings or offline-render
  quality. Next visual scope: detailed hero assets and baked/contact lighting,
  retaining performance tiers and profiling on the actual iPhone before expanding.
- Physical iPhone installation/acceptance remains pending; no new signed app was
  built for this task. No change to the deferred iPad/hub scope.
- **P2 renderer parity:** for the separate Filament lab, export the reference pavilion
  and its revised presentation coordinates to its asset path. The primary
  Three.js model currently owns the refit; do not claim the optional lab matches.
- If the base landscape GLB is regenerated, re-audit connected-part replacement
  bounds and approach-path retention before publishing the rebuilt scene.
  [Evidence and details](ENERGY_PAVILION_FLOW.md).

## Energy Pavilion routing — scene built, iPhone acceptance pending

- Immersive cables/strips and room-consumption readout implemented using the
  existing energy allocator. Higgsfield supplied the visual reference; runtime
  geometry is lightweight and state driven. No actual telemetry or new clock.
- Privacy, pause, scene proposals, reduced motion, background lifecycle, small
  watts, waiting demand and responsive layouts are checked. A browser shader
  compilation issue was caught and fixed; no unresolved defect from this slice.
- 103 scene + 30 native tests, TypeScript, eight packaging tests and nine browser
  profiles pass. Offline scene rebuilt, no signed iPhone build/install yet.
  Next: physical motion/readability and day/night/outage acceptance. See
  [implementation and evidence](ENERGY_PAVILION_FLOW.md).
- Existing **P1 shared energy authority** remains required before shared-home
  paths can display ongoing coordinated power; do not infer supply from each
  device's independent samples or run a second local clock. Real adapters and
  physical electrical design remain separate hub/hardware work.

## Device-change review — installed in Preview 121, phone acceptance pending

- Move/removal dependency cards, permission-safe scene/routine recovery, explicit
  repair and paused-state persistence are implemented. Invalid definitions cannot
  run; unchanged device commands and IDs survive repair. Mid-delay routine edits
  cancel old work, and old editors cannot silently re-enable paused routines.
- Removal uses its own focused review; existing device settings are preserved on
  moves. No live registry mutations or hardware changes were performed by browser
  tests. See [implementation and phone acceptance](DEVICE_CHANGE_REVIEW.md).
- **461 tests / 33 suites**, types, secret scan and 15 responsive browser profiles
  pass. Preview **119** was built and verified. Preview **121** includes this
  work. The move and repair flows still need physical acceptance.

## Flow review — December 2, source findings and next choices

Read-only implementation review at `c1e08bf`; no app behavior or deployment
changed. The following findings are separate from already implemented controls
and explicitly deferred hardware work. Evidence: 28 existing scene-scope,
routine-access and ownership-service tests pass; this is not new browser or
physical acceptance. Log: `work/flow-review-dec02-tests.log`.

- **Device-change impact (P2) implemented December 3.** The source findings below
  drove the completed review/repair flow above: deleted references used to hide
  whole scenes, and room-scoped scenes could retain moved targets. Preserved the
  existing control grants and separated repair visibility from execution access.
- **In-app ownership verification** is implemented for password and verified
  authenticator apps in Preview 126. See the hosted acceptance work above.
- **Release/recovery improvement (P2, recommendation):** generalize the prior-
  release saved-home fixture checks added in Preview 118 to every catalog/schema
  change. Consider a versioned upgrade record and validated recovery checkpoint,
  preserving current failed-read data and strict live validation. Existing Retry
  and corruption notices already exist; no new migration failure was demonstrated
  here. The before-sharing backup is not a general restore/new-phone workflow.
- **Keep deferrals explicit:** shared simulated device state is implemented, but
  scene/routine/profile definitions and favorites remain local. New-phone and
  second-phone continuity need their own scoped recovery/sync design before
  being promised. Always-on routines and shared energy authority remain planned
  hub/server work. Do not enable any deferred scope from this review.

## Interactive room doors — dashboard recovery accepted, door checks pending

- All 27 authored room, bathroom, closet and terrace doors now have independent
  controls and measured 3D hinges/folding leaves. Bedroom 2 doorway obstruction
  repaired; floor-plan doors match wall cutaway height. Staging catalog 030 is
  deployed and reverified; existing settings/grants/physical data are preserved.
- Preview **117 installed**, but the user found **Preparing your rooms** never
  completed. Its stored migration missed the new door identities. The correction
  preserves the real 92-device saved catalog and adds only known door defaults;
  27 shared + 84 native tests, types and scene build pass. Real prior-catalog
  browser startup/save/reopen passes. Preview **118 installed over USB and
  launched**, with package, signature and Apple inventory verified.
  **December 2: user confirms the physical iPhone dashboard works.** Loading
  recovery is accepted. Next: check a room door and folding closet, partial
  position, Home/Devices agreement and reopen retention.
  Check a room-assigned account separately: authorized interior door available,
  exterior entries still governed by entry-security permission. See
  [implementation and acceptance](ROOM_DOOR_CONTROLS.md).
- Web/native layouts, scope, persistence, SQL upgrade and bounded renderer motion
  checks pass. Physical hinges/motors and optional Filament lab door parity are
  outside this slice; Three.js remains the shipped main renderer.
- Older Preview clients should update before using the expanded catalog. Future
  catalog upgrades must preserve the one-time receipt and deleted-room/device
  behavior rather than rebuilding a household from defaults.

## Coordinated energy simulation — implementation complete, physical acceptance pending

- Opt-in local power flow now coordinates the four consoles and 3D load supply;
  settings survive deferral/recovery/reopen. See [implementation](ENERGY_SIMULATION.md).
- Visual refinement complete: lightweight power map, directional paths, source
  explanations, waiting-device names and bounded phone/tablet controls. Reviewed
  permission loss, idle paths, motion suspension and large-text wrapping. No new
  verified model/authority defect found in this presentation pass.
- Preview **116 installed and launched over USB November 27**; signing, staging,
  exact scene package and Apple app inventory verified. Next: accept Day/Night,
  outage, generator request/release, staged grid restore, pause/resume and
  cross-view persistence on iPhone. Physical feature acceptance remains pending.
- **P1 before shared energy:** implement server-owned energy revision/step authority.
  Local flow deliberately pauses in shared-home mode; never reuse the gate tick
  lease or submit competing client energy clocks as commands.
- Future measurement fidelity: supported telemetry, real duty/startup/phase limits,
  losses and PV/weather modeling. Current capacities are illustrative, with no
  physical command, engineer approval or annual solar target claim.

## Property energy planning — research complete

The owner electrical dossier is complete; see [planning record](PROPERTY_ELECTRICAL_SYSTEM_PLAN.md).
Next physical-project gate is a load/site/service survey and qualified Jamaican
engineering, including written JPS/Ministry capacity and connection-route
clarification. Do not select capacities from simulation samples or enable real
energy controls. Physical energy adapters and verified telemetry remain future
work after supported hardware is selected; existing app/hub deferrals are unchanged.

## Current voice delivery and adjacent follow-up

- **Preview 115 installed and launched:** bounded room/value corrections and transcript-unit
  reliability complete. 461 tests / 23 suites (87 realistic phrases), TypeScript,
  and a separate opt-in Mac resolver benchmark pass. Completed actions cannot be
  silently moved or undone. Physical correction/clarification and audible latency
  acceptance remain pending; see working context and [voice design](VOICE_CONVERSATION.md).
- **Preview 114 installed and manually opened:** conversational references and
  guarded room/device choices are complete, with eight-second wake-free replies
  after eligible spoken output and 60-second transient target memory. 366 tests /
  22 suites, TypeScript, six real-panel viewport fixtures and native package checks
  pass. New scene execution remains separate. Physical follow-up/choice acceptance,
  latency, noise/accent accuracy, interruptions and energy remain pending. Preview
  113 basic wake Off/On was accepted by the user. See working context for receipts.
- **Dependency maintenance.** The December 16 review cleared all 50 npm
  findings and retired the node-forge patch and advisory exceptions.
  Revisit the [build adapters](DEPENDENCY_SECURITY.md) on the next Expo
  or Jest upgrade. Keep the template extraction and coverage tests in CI.
- **Opportunity after physical voice acceptance:** replace archived Voice 3.2.4 with a
  maintained native recognition library, preserving final-only execution, consent,
  microphone/TTS ownership and permission scopes. Evaluate Android vocabulary adaptation
  and real-device timing as part of that work; no provider/API or hardware migration now.
  The pinned candidate exposes an iOS nonfinal-to-final mapping that must be resolved
  before migration. See [the dated assessment](VOICE_CONVERSATION.md#recognition-maintenance-assessment).

## Latest delivery

| Work | State | Acceptance boundary |
| --- | --- | --- |
| Studio speaker artwork upgrade | Preview 112 installed and launched November 13; physical acceptance pending | One shared graphite/walnut cabinet with recessed drivers and acoustic light replaces different Home/Devices drawings. Existing lifecycle-aware compositor/native-driver pulse follows audible simulation only; silent/reduced/covered states remain calm. Controls, permissions and saved preferences unchanged. 39 shared/embedded + 20 native tests, types/builds and 13 actual-app profiles with state/reload/live motion pass. Ordinary views fit; tiny Home fallback retained, native/page overflow zero. Existing signed staging package, both speaker markers and exact 32,345,722-byte offline scene reverified before in-place installation; Apple inventory confirms 1.0.0 (112), and launch succeeded. Last installed 112; physical feature acceptance pending. Cinematic account access remains design only. |
| Ceiling-fan mount refinement | Preview 111 built and verified; installation deferred | Closed tapered canopy, concealed stem joints and continuous graphite motor with restrained seams. Shared lightweight SVG; walnut blades, motion, dimensions, extractor art and controls unchanged. 17 embedded + 28 native tests, application/scene types/builds and 13 actual-app viewport/state/reload cases pass. Regular views fit; tiny fallback and 44px controls remain. Signed staging package, both mount markers and exact 32,342,407-byte offline scene verified; production metadata restored. Last installed 104, physical acceptance pending. |
| Suspended ceiling-fan console | Preview 110 built and verified; installation deferred | Shared walnut/graphite SVG with fixed housing and tilted rotating blades. Ceiling-only acceleration/coast/rest-before-reverse, phase-preserving rapid commands and immediate lifecycle/reduced-motion cancellation. Extractors unchanged. 62 scene/shared + 41 native tests, types/builds, 13 actual-app viewport cases and live compositor checks pass; Home/Devices agreement and reload retained. Standard views fit, tiny contained fallback/44px controls remain. Signed staging package/exact 32,341,818-byte scene verified; production metadata restored. No dependency, transport or saved-state change. Physical acceptance pending; last installed 104. |
| Bathroom ventilation correction | Preview 109 built and verified; installation deferred | Seven extractors now have fixed-grille ventilation consoles, one-way exhaust, Quiet/Normal/Boost and Quiet cap. Reverse/oscillation/lamp/auto removed from extractor controls; legacy settings preserved and ignored where unsupported, ceiling Reverse retained. Unsupported writes and old scene commands rejected atomically. 132 scene/shared + 148 app tests, types, web/offline build and 13 actual-app browser cases pass, including Home/Devices agreement and reload. Regular views fit; tiny internal fallback and 44px targets retained. Signed staging package/exact 32,334,840-byte scene verified; production metadata restored. No new engine/schema/deployment. Physical acceptance pending; last installed 104. |
| Shared household simulation | Staging migration 029 deployed; Preview 108 built and verified; installation deferred | Explicit Owner baseline review, per-device revisions, current account/grant enforcement, durable shared authority, single gate lease, safe reconnect and local-cache backup. 1,030 app tests/93 suites, TypeScript, 984 SQL assertions/19 suites, five real races and 96 browser cases pass. Signed staging package/exact unchanged scene verified; production metadata restored. Initial staging connection failure resolved by one service restart without password changes. Source/grants/realtime and unchanged existing data verified; no home enabled. Hosted two-user/native acceptance pending. Definitions/hub/iPad deferrals retained. See [feature notes](HOUSEHOLD_SIMULATION_SYNC.md). |
| Home ownership transfer | Staging migration 028 deployed; Preview 107 built and verified | Exact verified recipient and home review, 24-hour offer, recipient acceptance/decline, Owner cancellation and former Owner → Admin. Current session, recent password and enrolled-MFA checks enforced by SQL. Atomic decision, membership-change invalidation and protected owner column. 174 app tests/types, 883 SQL assertions, eight concurrent races and 53 browser cases pass. Signed staging package/native markers/exact unchanged scene verified; production metadata restored. Includes deferred 105/106. Hosted two-user/native acceptance pending. Installation deferred, last installed 104. |
| Device Health | Preview 106 built and verified; installation deferred | More → Connections → Device Health, scoped searchable/swipeable artwork cards, source-aware details and local example alerts. Explicit model bindings only; physical status/freshness remain unreported. Guest/camera grants, expiry and lifecycle cleanup retained. 128 tests, app types, 21 responsive cases plus nine final layout/detail cases and touch/wheel flows pass. No physical health transport, saved-home writes, dependency or idle animation. Signed staging package/native markers/exact unchanged scene verified; production metadata restored. Includes deferred Preview 105 lighting work. Last installed remains Preview 104; hands-on acceptance pending. |
| Lighting connection preparation | Preview 105 reverified; user deferred installation November 2 | Shared native lighting presentation plus isolated Owner/Admin sample connection under Vanta Bridge preparation. Explicit power-only/dimmer/color capabilities; normal/slow/failure/offline/stale states; acknowledgment separate from observation; no saved-home writes. Access/account/home/role changes, background/blur and close invalidate pending work. 110 tests, app types and 28 browser layout cases pass. Regular viewports fit; tiny-screen recovery, 44px targets and reduced motion retained. Physical routing/power-only pilot unchanged; no hardware connected. Signed staging package, new native markers and exact unchanged scene verified; production metadata restored. Last installed remains Preview 104; physical acceptance pending. |
| Smoke and CO console | Preview 104 installed and launched; physical acceptance pending | Shared ceramic detector SVG and steady incident signal, explicit sample/scenario/silence/acknowledge/selected-clear commands and original extras under More. Unknown samples remain unavailable; silence/checks/acknowledgment never clear sources; clearing preserves the latch; reset retains gate hold. Cross-device scenario grants enforced. 27 renderer + 26 native tests, types/offline build and 22 browser profiles pass, with bidirectional Home/Devices agreement and reload/fresh disk retention. Regular viewports fit without scrolling; tiny/large-text fallback retained. Signed staging package/exact 32,332,144-byte scene verified; production metadata restored. Reverified and installed in place November 1; Apple inventory confirms 1.0.0 (104) and launch succeeded. Physical acceptance remains pending; no real detection or emergency response. See handoff for receipts. |
| Induction cooktop console | Included in installed Preview 104; physical acceptance pending | Shared beveled-glass SVG with accepted power/heat glow, independent power, bounded shared heat/timer steps, mode/lock preferences and all extras under More. No physical heat, independent zones, countdown, auto-stop or enforced lock. 51 renderer + 21 native tests, types/offline build and 22 browser profiles pass. Bidirectional Home/Devices state, reload and fresh disk retention pass; regular views fit without scrolling. Signed staging package/exact 32,319,420-byte scene verified; production metadata restored. Included in Preview 104, installed in place and launched November 1. Physical acceptance remains pending. |
| Gas leak detector console | Included in installed Preview 104; physical acceptance pending | Shared pearl-metal SVG, persistent visible leak through silence/self-test, explicit scenario commands and all extras under More. Strict unknown/mismatch display, canonical linked valve and grant behavior retained. 29 renderer + 42 native tests, app/scene types/offline build, 11 standalone + six native-source + five actual Home profiles pass. Short-stage readout layout preserves touch size and no ordinary scrolling. Bidirectional state/reload and fresh disk retention pass. Signed staging package/exact 32,306,364-byte scene verified; production metadata restored. Included in Preview 104, installed in place and launched November 1. Physical acceptance remains pending. |
| Gas meter console | Included in installed Preview 104; physical acceptance pending | Shared sculpted metal meter SVG with accepted valve lever, sample supply/usage/flow, explicit preview valve and usage/refill commands, saved alerts and all extras under More. Leak interlocks retain priority; clearing/refill never reopens. Strict unknown-value display, no power toggle or live claims. 19 renderer + 41 native tests, types/offline build, 11 standalone + six native-source + five actual Home browser profiles, bidirectional state and fresh disk retention pass. Signed staging package/exact 32,293,069-byte scene verified; production metadata restored. Included in Preview 104, installed in place and launched November 1. Physical acceptance remains pending. |
| Microwave console | Included in installed Preview 104; physical acceptance pending | Shared black-glass appliance SVG, fixed duration readout, independent mode/power preferences, quick-add, Start 1 min and Stop & clear in Home/Devices. All extras remain under More. Bounded atomic steps reject malformed time/power; no countdown, automatic finish or cooking engine. 82 renderer + 40 native tests, app/scene types/build, 11 standalone + six native-source + five actual Home profiles, bidirectional agreement and fresh-session disk retention pass. Measured artwork sizing resolves ordinary viewport overflow; tiny/large-text fallback retained. Signed staging package/exact 32,279,005-byte scene verified; production metadata restored. Included in Preview 104, installed in place and launched November 1. Physical acceptance remains pending. |
| Coffee console | Included in installed Preview 104; physical acceptance pending | Shared sculpted espresso machine SVG and accepted-state steam in Home/Devices; independent strength, size and atomic cup-count preferences, explicit Brew/Stop and all extras under More. No timer, consumption, live temperature or real brewing. Shared motion hook preserves irrigation and stops when reduced/backgrounded/covered. 70 renderer + 50 native tests, app/scene types/build, 11 standalone + six native-source + five actual Home profiles pass, including bidirectional state, reload and fresh native disk-session retention. Fixed height-constrained artwork sizing; ordinary viewports do not scroll, tiny/large-text fallback remains. Signed staging package/exact 32,265,219-byte scene verified; production metadata restored. Included in Preview 104, installed in place and launched November 1. Physical acceptance remains pending. |
| Refrigerator console | Included in installed Preview 104; physical acceptance pending | Shared pearl-metal French-door SVG, independent fridge/freezer target steppers, C/F presentation, Normal/Eco/Boost/Vacation and quick preferences in Home/Devices; all extras remain under More. Atomic steps preserve power/settings; malformed explicit targets remain unavailable. No live temperature/cooling claims or new dependency/animation loop. 50 renderer + 60 native tests, app/scene types/build, 11 standalone + six native-source + five actual Home profiles pass. Bidirectional state agreement, reload and fresh native disk-session retention verified. Regular viewports have no vertical overflow; small-screen/large-text fallback retained. Signed staging package and exact 32,249,927-byte scene verified; production metadata restored. Included in Preview 104, installed in place and launched November 1. Physical acceptance remains pending. |
| Air quality console | Included in installed Preview 104; physical acceptance pending | Shared ceramic SVG sensor and recessed AQI display in Home/Devices; fixed PM2.5/CO₂/VOC/humidity samples, sample acknowledgement, saved alerts and AQI presets, all extras under More. Six saved-limit comparisons match existing strict-greater-than reports; alerts-off and partial missing data cannot conceal a known exceedance. No live sensor/purifier/history claims. Five missing host preference projections fixed. 69 renderer + 88 native tests, app/scene types/build, 11 standalone + six native-source + five actual Home browser profiles, bidirectional state and reload pass. Measured-height sizing fixes short-phone overflow; tiny/large-text contained fallback retained. Signed staging package/exact 32,233,386-byte scene verified, signing renewed through November 3, and production metadata restored. Reverified and updated in place October 27; Apple inventory confirmed 1.0.0 (97). Automatic launch was denied by iOS with a signing/trust message; manual opening/profile approval requested. Preview 104 supersedes 97; its successful November 1 launch supersedes the manual-launch request. Physical acceptance remains pending. |
| Irrigation console | Included in installed Preview 104; physical acceptance pending | Shared sculpted sprinkler SVG and accepted-power spray in Home/Devices, Start/Stop, existing zone/duration preferences, guarded five-minute steps and 5/15/30 presets; all advanced controls retained. Preferences never create a timer, automatic stop or active-zone mapping. Motion stops when reduced, covered/backgrounded or unmounted. 58 renderer + 83 native tests, app/scene types/build, 11 standalone + five native-source + five actual Home layout profiles, reload retention and bidirectional Home/Devices agreement pass. Short-phone overflow corrected through stage-based artwork sizing; tiny/large-text contained fallback retained. Signed staging package and exact 32,218,552-byte scene verified; production metadata restored. Included in Preview 97 installed in place October 27 with renewed signing. Also included in Preview 104, installed in place and launched November 1. Irrigation physical acceptance remains pending. |
| Energy equipment SVG artwork | Preview 95 installed and launched; physical acceptance pending | Four consoles redesigned and checked sequentially against the fan/laundry/vacuum presentation. Larger three-module solar array, ceramic battery tower, substantial generator and circular home instrument share lightweight typed SVG geometry with metallic/radial materials and device-local indicators. Centered artwork and compact readout rows use available space; small-screen contained fallback retained. No new network/dependency/animation loops or control changes. 46 renderer + 23 native tests, app/scene types/build, 20 embedded + 20 native-source browser layout cases and signed staging package pass. Reverified and updated in place October 26; an interrupted transfer resolved on one retry. Launch succeeded; Apple inventory confirms 1.0.0 (95), superseding 92. All-four artwork/fit/More acceptance requested. |
| End scene and reviewed restoration | Included in installed Preview 95; physical acceptance pending | Dashboard and Scenes End open a guarded review. Restore eligible previous comfort settings or keep current settings; later edits and sensitive controls stay unchanged. Latest-run receipt survives reopening in the same member/home, shares canonical atomic persistence, and never crosses renderer messages. Stale/unauthorized/canceled reviews cannot mutate; disk retry does not replay restoration. Native default materialization regression fixed. 223 host + 43 renderer tests, app/scene types/builds, ten review and five dashboard browser sizes, cancel/restore/keep/reload pass. Signed staging package/exact scene verified; production metadata restored. Included in installed Preview 95; physical restoration/Keep/reopening checks remain pending. |
| Camera Center | Preview 92 iPhone layout/navigation accepted; persistence pending | Cameras / Sample Activity, cinematic reference imagery, responsive focus/wall, scoped durable favorites, Watch, VISION Controls and Locate use existing camera identities. Current membership/room/protected access and timed Guest expiry enforced; mixed physical catalogs retain authorized configured viewers. 174 host + 52 scene tests, app/scene types/builds, ten Center and five VISION browser profiles pass. Favorite/event reload and full Controls/Activity/3D navigation verified with zero browser errors. Signed staging package, restored source metadata and exact 32,193,340-byte scene reverified. Updated in place and launched on October 24; Apple inventory confirms 1.0.0 (92). User confirms smooth camera scrolling, comfortable fit without vertical scrolling, Expand/All cameras, Controls and Locate/hotspot/Watch. User deferred the physical favorite/Night-preference reopening check for later. Simulation only; no connected media, recording or talk. See handoff. |
| Spatial Ask, isolated scene preview and foreground voice | Preview 91 installed and launched; physical checks underway | Room-aware permitted context, exact before/after card and display-only Current/Proposed/Exit preserve canonical state and camera; existing Review → Create → separate Run retained. Native five-minute opt-in Home-only phone speech recognition and synthetic system replies; no background wake engine, Realtime audio or command tool. 277 host tests/20 suites and 1,649 scene tests/131 suites pass; seven panel profiles and seven actual scene profiles checked. Original server model/schema unchanged; no paid requests or deployments during implementation. Signature/exact scene reverified and updated in place; Apple inventory confirms 1.0.0 (91). First room/preview/no-change check requested; physical permissions/audio/accuracy and complete acceptance remain pending. |
| Camera VISION console | Preview 90 installed and launched; physical acceptance pending | Architectural sample monitor in Home/Devices, guarded Arm/Disarm, Night/Alerts preferences and simulated snapshot; all advanced camera controls retained under More. Arming remains independent of host power; sample events never open gates, change presence or capture media. Canonical Demo and authenticated simulation routing added; real camera/protected access preserved. 200 focused tests, TypeScript, scene builds and bounded review pass. Eleven embedded and six native profiles fit regular sizes with ≥44px targets; tiny embedded fallback retained. Home/Devices agreement, reload persistence, More/Back and zero browser errors verified. Signed staging package/exact scene verified (32,180,310 bytes); production metadata restored and QA excluded. Installed and launched; Apple inventory confirms 1.0.0 (90). Physical camera acceptance remains pending. See handoff. |
| Door, garage and window consoles | Preview 89 installed and launched; physical acceptance pending | Distinct hinged entry, roller shutter and awning window artwork in Home/Devices, guarded Open/Close, atomic ±5% and window Vent25. Canonical saved position and all More controls retained; unknown state remains neutral with explicit recovery. Short lifecycle/reduced-motion-aware transitions, no motor/lock/sensor claims or permission expansion. 271 distinct focused tests, TypeScript, scene builds and bounded review pass. Thirteen embedded and five native profiles per fixture fit regular sizes with ≥44px targets; tiny contained fallback retained. Bidirectional Home/Devices reload retention and zero browser errors verified. Signed staging package/exact scene verified (32,163,524 bytes); production metadata restored. Package reverified and installed at the user’s request; launch succeeded and Apple inventory confirms 1.0.0 (89). Physical acceptance remains pending. See handoff. |
| Dishwasher wash console | Included in installed Preview 89; physical acceptance pending | Distinct glass chamber/racks and motion-aware spray preview in Home/Devices. Guarded Start/Resume/Pause/Stop, six programs, temperature and Dry Boost; all existing extras retained under More. Durable activity preserves legacy Pause through edits; time/progress stay fixed samples. 294 focused tests, TypeScript, scene builds and bounded review pass. Thirteen embedded and five native profiles fit regular sizes with ≥44px targets; tiny contained fallback retained. Advanced-page retention, Home/Devices agreement, bidirectional reload retention and zero browser errors verified. Signed staging package and exact scene verified (32,147,185 bytes); production metadata restored. Included in installed Preview 89; physical acceptance remains pending. See handoff. |
| Washer and dryer laundry consoles | Included in installed Preview 89; physical acceptance pending | Sculpted Home/Devices consoles reflect the authored dryer-above-washer arrangement while keeping controls and saved state independent. Guarded Start/Resume/Pause/Stop, program, temperature/spin and heat/dryness; More retains advanced settings. Durable activity preserves legacy pauses through edits; fixed time/progress samples remain explicit. Shared rotor respects visibility and reduced motion. 306 focused tests, TypeScript, scene builds and bounded review pass. Thirteen embedded and five native profiles per machine checked; regular sizes fit with ≥44px targets, tiny fallback retained. Home/Devices agreement, reload retention, More/Back and zero browser errors verified. Signed staging package and exact scene verified (32,130,770 bytes); production metadata restored. Included in installed Preview 89; physical acceptance remains pending. See handoff. |
| Fan airflow console | Included in installed Preview 89; physical acceptance pending | Sculpted Home/Devices AIRFLOW console for three ceiling fans and seven extractors. Power-preserving speed steps/presets, direction and Sleep share the property's rotor semantics; effective Sleep cap of 35% remains distinct from saved speed. Phase-preserving compositor/native-driver motion stops when hidden, off/zero or reduced motion is enabled. More retains saved-only extras. 174 focused tests, TypeScript, scene builds and bounded review pass. Thirteen embedded and five native profiles checked; regular sizes fit with ≥44px targets, tiny fallback retained. More/Back, Home/Devices agreement and reload retention verified; final browser errors zero after SVG compatibility fix. Signed staging package and exact scene verified (32,111,070 bytes); production metadata restored. Included in installed Preview 89; physical fan acceptance remains pending. See handoff. |
| Speaker audio console | Included in installed Preview 89; physical acceptance pending | Sculpted Home/Devices AUDIO console with guarded power, playback, bounded sample tracks, relative volume, mute and saved source/sound preferences. Shared status respects power, mute and zero volume; no stream or provider connection. More retains advanced controls. 163 focused tests, TypeScript, scene builds and bounded review pass. Thirteen embedded and five native profiles checked; regular sizes fit with ≥44px targets, tiny embedded fallback retained. Home/Devices agreement, More/Back and reload retention verified; final browser errors zero. Signed staging package and exact scene verified (32,096,522 bytes); production metadata restored. Included in installed Preview 89; speaker/vacuum physical acceptance remains pending. See handoff. |
| Robot vacuum console | Included in installed Preview 89; physical acceptance pending | Sculpted Home/Devices console with guarded Start/Pause/Resume/Dock, bounded relative suction and saved mode/Mop/Quiet preferences. Shared activity fixes paused/docked summaries; samples and maintenance remain truthful. 149 focused tests, TypeScript, scene builds and bounded review pass. Thirteen embedded and five native profiles checked; regular sizes fit with ≥44px targets, tiny embedded fallback retained. More/Back, Home/Devices agreement and reload retention verified; final browser errors zero. Signed staging package and exact scene verified (32,080,275 bytes); production metadata restored. Included in installed Preview 89; physical vacuum tests remain pending. See handoff. |
| Water heater and meter consoles | Preview 83 installed; iPhone interaction accepted | Sculpted Home/Devices controls retain guarded local state, bounded relative target/budget actions, profile C/F and advanced controls. Heater settings preserve power and do not imply measured heat; meter sample checks preserve readings. Budget/alerts retain existing simulated condition reports; no connected valve or new engine. 231 distinct focused tests, app/scene TypeScript and scene builds pass. Ten embedded and five native profiles per console fit with ≥44px targets; tiny embedded 320×568 keeps an internal fallback. Reload retention, Home/Devices agreement and More/Back verified; final browser errors zero. Package/signature/staging/scene checks pass (32,064,613 bytes); production metadata restored. Installed; Apple inventory confirms 1.0.0 (83). iOS initially rejected automatic launch with a developer trust/security message, but the user confirmed manual launch works; no rebuild needed. User accepted smooth interaction and comfortable fit for both consoles; physical Home/Devices agreement and reopening persistence remain pending. See handoff. |
| Entry gate console | Preview 82 installed; planned iPhone checks accepted | Home/Devices consoles project the existing entry gate only, with a single sliding leaf following accepted position and no independent clock or idle loop. Existing guarded Open/Close/Hold/Release/Resume only; no Stop, pedestrian command, engine or hardware expansion. Safety, paused restoration, countdown, holds, reload agreement and More/Back verified. 98 web/shared + 121 native tests (219 distinct), TypeScript, scene web/native builds and review pass. Fourteen embedded and five native profiles fit with ≥44px targets; 320×568 retains a 146px internal fallback with zero page overflow. Final fresh browser errors are zero. Build/signature/staging/asset/scene checks pass (32,044,461 bytes); production metadata restored. Package reverified; installation and launch succeeded after USB reconnect, and Apple inventory confirms 1.0.0 (82), superseding Preview 81. The earlier CoreDevice 4016 connection failure is resolved. User accepted iPhone fit, animation, Open/Close, Hold/Release and More/Back, then confirmed Home/Devices agreement, hold retention after full app restart and successful Release/Close. Broader safety scenarios are not implied; energy acceptance remains pending. See handoff. |
| Energy consoles | Preview 81 installed and launched; physical acceptance pending | Four selected-device Home/Devices consoles use code/SVG artwork without idle loops or invented combined flow. Battery power preserves charge/reserve/mode; reserve/storage and generator start mode remain saved preferences only. Current view grants intersect library scope for selected controls and fallback room/search/favorite results, including edit-footer removal. 113 web/shared + 106 native tests (219 distinct), TypeScript and scene web/native builds pass. Eleven embedded profiles and five native profiles fit with ≥44px controls; 320×568 keeps a 147px internal fallback with zero page overflow. Home/Devices state, More/Back focus, reload, isolated meter outage/restore, explicit generator Start/Stop and unchanged solar sample verified; final browser errors are zero. Final package signing/staging/scene hash and size (32,030,057 bytes) verified; production metadata restored. Installed and launched; Apple inventory confirms 1.0.0 (81). Physical energy acceptance remains pending. See handoff. |
| Tactile lighting controller | Preview 80 user accepted | User accepted the overall lighting experience; individual unreported physical scenarios are not claimed separately. Sculpted Home/Devices controls share power-preserving dimming, white/color presets and effect-aware appearance; More retains advanced settings. Fixed saved Color mode overwritten by unchanged temperature-only host records. 172 distinct focused tests, TypeScript, web/native scene builds and review pass. Eleven embedded profiles and five native-component browser profiles fit with targets ≥44px; tiny 320×568 keeps internal fallback. Off/on-at-zero, effects, Home/Devices agreement and reload retention verified; final fresh browser has zero errors. Signature/staging/scene hash and size (32,011,709 bytes) verified; Apple inventory confirms 1.0.0 (80). No transport or permission expansion. See handoff. |
| Smart blinds controller | Preview 79 user accepted | User says the blinds work great; individual unreported physical scenarios are not claimed separately. Sculpted Home/Devices controllers share saved position, geometry, bounded ±5% actions and presets; More preserves advanced controls. 61 scene + 49 native tests, TypeScript and web/native scene builds pass. Embedded responsive boundaries, interaction, reload retention and Home/Devices synchronization verified. No ordinary scrolling at 13 tested phone/tablet/boundary profiles; 320×568 retains accessible internal fallback. Five native-component browser profiles fit. Final fresh browser run has no errors. Signature/staging/scene hash and size (31,997,819 bytes) verified; Apple inventory confirmed 1.0.0 (79), since superseded by Preview 80. No hub, motor or permission expansion. See handoff. |
| Dashboard shell focus outline | Preview 78 user accepted | User confirmed the reported outline fix works. One CSS rule removes the whole-property-panel outline while retaining the focus-return target and interactive outlines. Ten existing tests, scene TypeScript/builds and package verification passed. No separate physical keyboard skip-link acceptance is claimed. No logic/layout/state/security change. See handoff. |
| Centered climate layout in embedded Home | Preview 77 installed and launched; physical acceptance pending | CSS-only padding and tiered layout retain a centered 208px ring in embedded Home; middle tier ≤536px, compact only ≤500px. Actual Expo host 440×860 (96px native safe-area allowance) yields iframe 440×723, 560.75px stage, 531px console and 208px ring without overflow; all 14 targets ≥44px. Boundary and other phone/tablet profiles passed. At host 320×568, the existing 103px internal stage overflow remains as an accessible scroll fallback; no page overflow. Eight panel tests, scene TypeScript and web/native builds passed; power/target and More/Back focus passed, zero errors, CSS review no findings. Preview 77 signature/staging/scene hash and size (31,986,079 bytes) passed; production metadata restored. Apple inventory confirms 1.0.0 (77). Physical acceptance remains pending; logic, authorization and persistence unchanged. See handoff. |
| Climate controller spacing | Preview 76 superseded by Preview 77 centered layout | Responds to the user's crowded orb/buttons and caption report. Web CSS adds 15px regular / 8px compact face-to-key clearance, preserves 44px keys and centers the caption at 9px / 8px; no state or native changes. Eight existing panel tests, scene TypeScript and web/native builds passed. The 11-profile standalone scene App browser sweep passed its target/overlap/overflow/caption and 23→24→23 checks with zero console errors, but missed embedded native chrome; see Preview 77 correction. Signature, staging and packaged scene hash/size (31,985,826 bytes) verified; production metadata restored. Apple inventory confirmed 1.0.0 (76) at that milestone; Preview 77 is now installed. Physical climate acceptance remains pending. Prior 212-test feature evidence is separate. See handoff. |
| Climate controller | Preview 75 installed and launched; iPhone acceptance pending | Shared controller in Home and native Devices, with advanced controls under More. Relative temperature/fan actions preserve power and existing guarded local persistence; C/F preference is scoped presentation over canonical Celsius. 147 scene + 48 native + 17 host tests (212 distinct), final app TypeScript and scene web/native builds passed. Eleven standalone scene App browser viewports passed, all 14 controls ≥44px with no overlap/overflow, reduced motion, focus, state changes and reload retention verified. Preview signature, identity, staging configuration, climate/TV markers and packaged scene hash/size (31,985,650 bytes; 30.5 MiB) passed; production metadata restored. Existing package reverified, installed and launched at the user's request; Apple inventory confirms 1.0.0 (75). Physical climate acceptance remains pending; simulation-only, no hub or expanded permissions. See handoff. |
| Tactile TV remote | Preview 74 installed; planned iPhone acceptance complete | Code-rendered remote in Home hotspot and native Devices controls; More retains advanced pages. Shared bounded Back and relative-volume actions use existing guarded local persistence. 134 scene + 31 native tests, app/scene TypeScript, scene build and ten actual App browser viewports passed; 21 keys ≥44px, no overlap/overflow, reload retention and focus verified. Signature, staging identity and bundled scene checks passed. Apple app inventory confirms 1.0.0 (74). User confirms comfortable Home remote interaction, matching source/volume/paused state through Devices, and retention after fully closing/reopening. No new dependency, renderer, permission or provider control. See handoff. |
| Arrow-free dashboard scenes and quieter Home return | Preview 73 installed; physical Home-return checks accepted | Full-width momentum scrolling, keyboard/focus recovery, no scene arrows. Initial launch film no longer replays for same-session renderer recovery after the 45-second retention budget; membership shielding remains. 75 scene + 137 native/root tests, eight browser viewport checks. User confirmed both 5-second and 60-second foreground tab returns without launch replay, with usable navigation; before/after app PID unchanged. Physical swipe feel remains unreported. See handoff. |
| Vanta home assistant | Preview 71 bounded Owner, Guest and Member checks accepted | Two real staging answers independently verified (HTTP 200, 6.4/12.1 s). Owner scene flow, Guest room/draft restrictions and account-switch cleanup, plus actual Member manual/AI scene creation, explicit Run and local restart retention passed by user report. Broader role/override configurations and quality/cost remain follow-up. No key expansion or new native build was needed. See handoff. |
| Actual card scrolling | Installed in Preview 69 | Supersedes rejected Preview 68 footer rails: cards themselves scroll horizontally with momentum; arrows move the same surface. No vertical page scrolling or gesture-triggered actions. See handoff for installation and physical acceptance. |
| Cleaner hotspot controls | Complete in Preview 67 | Decorative identity photos removed from quick/full hotspot headers; card artwork elsewhere remains. |
| Saved-device editing | Complete in Preview 66 source/staging | Rename, compatible room move and 3D reposition preserve device identity/settings. Revision conflicts and durable retries prevent stale overwrite or resurrection. See handoff for native/physical status. |
| Durable Add device and 3D placement | Complete in Preview 65 source/staging | Eight supported templates, furnished placement editor, authoritative registration/removal, restart-safe retry receipts, scoped runtime catalog. See handoff for native install and physical verification. |
| Smooth gate closing | Complete in Preview 64 source | Steady travel between one-second simulation samples; pause/interlock guards and covered-view synchronization. Native install status is in the handoff. |
| Official geography and directional weather | Complete in Preview 63 source | NLA frontage calibration, Owner-confirmed property weather pin, shared true-bearing wind/rain/plants, stable orbit compass. See handoff for map limits and install status. |
| Property compass, road markings and triangle cleanup | Complete in Preview 62 source | Original plan calibration superseded by Preview 63; unchanged property/camera placement; bounded compass, one road-paint mesh, 96 defective triangles removed. See handoff for installation and survey limits. |
| Account recovery and independent security access | Complete in Preview 61 source | Security remains reachable without a home; reviewed verified-email recovery; persistent credential completion; captured-token password mutation; home authority/runtime gate. See handoff for native installation and remaining physical/email checks. |
| Sent invitations | Complete in Preview 60 source/staging | Authorized household list, explicit pending/expired state, scoped cancellation, accept/reissue races, no implied account deletion or membership removal. See current handoff for native installation status. |
| Account sessions | Complete in Preview 60 source/staging | Private current-account inventory, deliberate other-session sign-out, exact token binding, truthful acknowledgement and token-expiry limits, native/web recovery. Physical interaction review remains separate. |
| Latest reliability audit | Complete in Preview 59 / `5ff96ad` | All 11 confirmed groups addressed; evidence in [deep rescan](DEEP_RELIABILITY_RESCAN.md). This does not replace an independent release review. |

## Remaining dedicated device consoles

All currently authored device kinds now have a dedicated primary console in Home
and Devices, including smoke/CO. The generic inspector remains the fallback for
unsupported or view-only cases and still provides advanced settings. This completes
this presentation queue, not hardware integration or physical acceptance. Prioritize
the outstanding iPhone interaction/persistence checks before another console family;
keep hub execution, scene/routine/profile definition sync and physical iPad testing deferred.
Shared simulated device states are now authorized; see the latest delivery above.

## Most recent adjacent findings

**Ownership handoff boundaries:** peer membership labels can all be “Member”, so
the Owner-only directory now supplies verified emails and the property name for
review. Direct owner-column updates are removed. Pending offers are invalidated
when either membership changes, preventing remove/re-add resurrection. Acceptance
reconciles local authority even after an uncertain reply. Staging schema checks and
disposable concurrency tests pass. Hands-on verification with two hosted users is
still needed, and broader session revocation remains a separate priority.

**Health provenance and touch boundaries:** local `lastSeenAt` and air timestamps
are synthesized by some setting changes, so the health view does not use them as
physical observations. Unknown/malformed values stay unreported and powered-off
never means offline. Authored samples require an explicit hydrated model binding;
local examples are scoped and discarded on leave/background/access changes. The
new view owns a Guest-expiry deadline rather than depending on store traffic.
Browser review fixed height retained across resizing and outer `scrollEnabled=false`
blocking nested web swipes. Touch/wheel flows pass; real health cadence and native
physical acceptance remain separate follow-up work.

**Smoke incident semantics and scope:** a sample check must not look like an alarm
scenario or hardware self-test. Acknowledgment and silence preserve active sources;
clearing one sensor retains the incident until a deliberate globally-clear reset.
The emergency gate hold persists after reset. New main-panel scenarios require
all affected device grants; native canonical transactions continue to reject
unauthorized collateral changes. Unknown values never become reassuring clear
readings. Browser/native tests cover emergency navigation and persisted latches;
physical protection remains outside this simulation scope.

**Cooktop preferences versus operation:** the generic device level is unrelated
to burner heat. The new console reads only the validated burner preference and
accepted power; it shows no heat glow for off/zero/unknown. One shared setting
cannot imply independent zones. Timer and child lock have no execution engine,
so they remain explicitly saved-only. New relative actions preserve power and
refuse malformed values; persistence and room grants reuse the canonical paths.

**Detector status versus test result:** a passed preview test and a silenced alarm
must not displace a known leak. The new primary status and steady signal ring retain
that alarm even with alerts off or a missing concentration. Explicit malformed
samples stay unknown; a nonzero sample with no leak flag shows a mismatch. All
commands still pass through canonical linked-state and permission checks. Fresh
native disk-session tests preserve detector state and the closed valve; physical
hardware detection/protection is outside scope.

**Gas sample and interlock presentation:** the monitor is always on, while its
preview valve is independent. A disabled auto-shutoff preference can leave an
active-leak preview with the valve still open; the new console states that clearly,
keeps Close available and prevents its main-panel usage/open actions. Alert
preferences never hide the interlock. Clearing/refill preserve a closed valve and
usage totals. Existing advanced semantics and full gas projection remain intact.
Malformed explicit data stays unknown. Tests cover linked state, grants, disk
retention and cross-surface agreement; physical gas operation is outside scope.


**Microwave duration semantics:** the existing field is named timeRemainingSec,
but the simulator does not tick it. The console therefore labels a fixed set
duration, and explicitly says there is no countdown or automatic stop. Quick-add
starts/extends the preview; Start resets it to one minute; Stop clears duration
only. New power steps preserve activity and preferences. Malformed explicit time/
power cannot be incremented into plausible values or accidentally start a preview.
All current projection fields were already present. Browser state agreement and
fresh native disk-session retention pass; physical acceptance remains pending.

**Coffee recipes and motion reuse:** the existing coffee power state represents
an explicit brewing preview, while recipe and schedule fields are saved
preferences. Cup steps must preserve activity and reject malformed counts. Fixed
reservoir samples come from the catalog and must not be written as editable
telemetry. The existing irrigation pulse is now reusable across both surfaces,
with lifecycle/reduced-motion tests and no new timer. Home/Devices and fresh disk
retention pass; actual brewing, scheduling and automatic completion remain outside
this simulation scope. Physical recipe/Stop/More/reopening acceptance is pending.

**Refrigerator targets and operation semantics:** existing refrigerator fields are
saved configuration, including target temperatures and quick modes. The new
relative commands preserve accepted power and both compartments independently;
malformed explicit targets disable relative adjustments rather than turning them
into plausible readings. All existing host projection fields were already present.
C/F conversion is presentation only; no cooling engine or live telemetry is added.
Fresh native disk-session retention and actual Home/Devices agreement are verified;
physical appliance behavior remains outside this simulation scope.

**Air preference projection and incomplete readings:** five existing saved air
preferences were missing from the host projection allowlist; the new round-trip
coverage verifies them alongside canonical readings. This did not change current
condition reports, which already read canonical simulation directly. Known
exceedances remain visible with alerts disabled and when another sample is absent;
unknown data cannot be substituted with a clear/zero reading. There is no live
sensor connection or physical purifier behavior. Signed-package and physical
acceptance boundaries are tracked in the handoff.

**Irrigation duration and host sizing:** malformed duration values cannot be
incremented into plausible saved preferences; explicit choices recover them.
Accepted power remains independent of zone, duration and zero-minute settings.
Actual Home iframe checks found and fixed a 12px short-phone overflow missed by
standalone sizing; this is why controller QA includes the host's header/navigation
space. No countdown, automatic stop, weather skip, soil/flow telemetry or physical
zone delivery exists. Those require a separate simulator/driver design and are
not inferred from saved preferences. Current evidence is bounded; physical iPhone
acceptance remains pending.

**Camera Center integration:** fixed duplicate navigation stacks, mixed physical /
simulation viewer routing and legacy fallback on unverified/expired access.
Protected content now remounts after camera-scope changes and actual background;
biometric inactive transitions only hide it. Guest expiry runs without another
store update. Favorites never overwrite corrupt/failed reads with defaults and
cannot be changed by stale callbacks. The small native VISION Watch-row overflow
was corrected. Relevant tests/browser evidence is in the handoff; real-media
session/cache/revocation remains unimplemented, not certified by simulation QA.


**AI preview and voice boundaries:** scene preview is an ephemeral derived rendering
layer, never a saved device transaction. The renderer rejects stale baselines,
unsupported comfort fields, denied grants and sensitive devices, and blocks both
ordinary controls and the embedded saved-scene Run transport during comparison.
Selected-room reporting omits labels/readings and returns null for layout-only
rooms. Account/home/grant/room changes retire request, preview and speech context.
The five-minute voice window requires explicit opt-in and cannot restart itself;
phone speech services may process audio and permitted vocabulary. Preview 113 routes
confirmed clear comfort requests locally through existing guarded controls; sensitive
devices and scene Run stay outside wake execution. Session identity and serialized native
cleanup prevent late transcripts or spoken replies from reviving ended consent.
Physical permission, audio/interruption, accuracy and energy behavior still need
an actual-device check. Browser/unit evidence is not native microphone acceptance.

**Camera simulation and privacy boundaries:** canonical simulation `on` is arming;
host camera power remains independent. Camera controls now share validated
presentation and retain all existing saved-only preferences. The sample monitor
and preview events do not represent footage, face detection, recording or audio.
Actual feed routes and camera permission guards remain unchanged. Future work
requires scoped, expiring feed provisioning and real playback/recording state;
never introduce reusable stream URLs or automatic gate actions via this console.
Native switch Space-key handling was added and tested during review. Physical
camera-console fit/touch/persistence acceptance remains pending.

**Resolved opening-position consistency:** door/garage/window consoles and status
read canonical position instead of stale power or last-command text. Unknown
position omits the moving leaf, disables relative changes and prevents NaN
sliders in both main and More views. Explicit targets recover valid state;
unknown-to-known recovery snaps instead of replaying a fabricated closed pose.
Shared persistence, projection, revoked grants and fire/gate isolation are tested.

These three fixtures have no lock state, obstruction sensor, ongoing motor timer
or auto-close engine. Future hardware controls must derive supported mechanisms,
locking/interlocks and observed positions from the actual devices through the
existing authorized transport; do not copy gate safety semantics onto them.
Preview 89 is installed and launched; physical acceptance remains pending.

**Resolved dishwasher pause consistency:** generic Idle previously hid accepted
Pause after last-action feedback was cleared. The validated activity field now
survives preferences, quick-level edits, native projection and stored restoration,
with power authoritative. Existing Dry Boost remains mapped to `extraSpin`;
renaming its storage key would lose saved preferences. All legacy modes remain
reachable through More. Native root-local gradient definitions and web artwork
aspect ratio were corrected before packaging.

The wash chamber and spray arm are decorative local previews. They do not claim
live water flow, rack occupancy, physical door position or a measured wash phase.
Samples do not advance, and program/temperature/drying/soil/rinse/schedule controls
remain saved preferences. Future hardware work needs appliance capability and
remote-start/door-interlock telemetry through the existing guarded transport path.
The dishwasher console is installed in Preview 89; physical acceptance remains pending.

**Resolved laundry pause persistence:** older washer/dryer activity relied on
last-action feedback, which preference edits clear. A validated activity field
now survives shared storage and native projection; legacy Pause is promoted
before settings or quick-level edits clear feedback. Power stays authoritative.
Tests cover malformed samples, isolated washer/dryer mutations, read-only and
revoked grants, lifecycle cleanup and preserved advanced controls. The stack
indicator describes authored geometry only; it does not share partner telemetry,
grant control or certify hardware compatibility.

Laundry program, temperature/spin, heat/dryness and schedules remain saved
preferences. Start/Pause/Stop control a local visual preview; no cycle timer,
physical remote-start interlock, temperature telemetry or completion engine was
added. Future hardware integration must derive supported programs, door locks
and remote-start availability from the actual appliance/hub capabilities.
The laundry consoles are installed in Preview 89; physical laundry acceptance
and earlier water persistence remain pending.

**Fan saved speed and effective preview:** Sleep already caps rotor speed at 35%
without changing the setpoint. The new console shows both values and keeps Sleep
enabled when a speed preset is selected. Unlike older More actions that power on,
the console's presets only change speed. Shared status now distinguishes zero
speed from running, and guarded relative actions read the latest state. Phase
preservation, motion lifecycle, access revocation and advanced-control retention
have focused regression coverage. No new motor, oscillation or lamp capability
was invented; Auto, timer and schedules remain saved preferences.

**Resolved speaker status consistency:** remembered transport feedback could
contradict current mute, zero volume or playback state. The shared projection
now serves both consoles and generic summaries; power remains authoritative.
Off pauses playback and powering on does not resume it. Invalid track/playback
samples remain unavailable; malformed volume recovers through the existing
schema before relative steps. Tests cover bounds, rapid taps, power retention,
read-only controls and revoked access. TV behavior is unchanged.

Speaker source, sound/EQ, spatial/party/night, assistant and schedule settings
remain saved preferences. Playback and numbered tracks are a silent simulation,
without a provider connection, real music metadata or advancing progress. Future
audio transport needs actual provider/hub capability and existing authorization
boundaries. Preview 85 is built, but the user's Install later choice still applies;
speaker and vacuum physical tests and water persistence remain separate.

**Resolved vacuum activity consistency:** generic Running/Idle summaries could
lose Paused/Docked after a preference edit. The shared power-authoritative
projection now also serves advanced Activity and both consoles. Maintenance
warnings use one shared precedence/threshold policy. Tests cover contradictory
saved values, malformed samples, action bounds, rapid relative taps and access
revocation. These are bounded fixes, not an exhaustive device audit.

Vacuum modes, suction, Mop, Quiet and schedules remain saved preferences. Only
Start/Pause/Dock change activity; no route, coverage, battery consumption or
scheduled cleaning engine is implied. A future live map needs actual vendor/hub
telemetry and the existing transport/review gates. Preview 84 installation is
explicitly deferred by the user; water persistence and energy physical acceptance
remain pending separately.

**Water state and reporting boundaries:** heater targets/modes are configuration
only, but water usage budget and alert preferences already drive local condition
reports. Keep that distinction: marking the new budget step actions
configuration-only would misrepresent existing behavior. Regression coverage
verifies budget alerts over unchanged samples and suppresses missing snapshots.
Sample acknowledgement does not override detected/unknown leak status. Relative
actions resolve against the latest reducer state, preserving rapid taps and
off-state settings; More retains heater type, schedules, sanitize, thresholds
and automatic-shutoff preferences. No new live device transport was added.

**Gate action and state boundaries:** the existing engine has no Stop or
pedestrian command. The new console uses only existing guarded actions and is
limited to `entry-gate`, whose clock is currently hardcoded. Artwork follows the
accepted single sliding leaf position; it never extrapolates toward a target.
Resume auto-close is shown only for the fully open, paused timer-rearm case.
Beam/sensor/vehicle safety, active emergency and hold guards remain authoritative.
Review removed duplicate web/native live announcements and fixed SVG gradient units
for vertical pickets. No engine, hardware or permission expansion was added.

Gate browser checks verified blocked controls, paused full-open restoration,
a fresh countdown after Resume, persistent holds, Home/Devices agreement and
manual closing through 100% → 75% → 0%. The final test state is closed, unheld,
beam clear and auto-close Off. All 219 distinct focused tests pass; fourteen
embedded and five native profiles fit, with a 146px internal fallback only at
the tested tiny embedded host and zero page overflow. Final browser errors are
zero. Preview 82 passed package checks again and is installed and launched;
Apple inventory confirms 1.0.0 (82), superseding Preview 81. The USB reconnect
resolved the earlier unavailable-device installation failure (CoreDevice 4016);
see the handoff receipts. User accepted the iPhone Open/Close, Hold/Release,
More/Back, smooth animation and comfortable fit without clipping. User also
confirmed matching open/held state with Close disabled through Home and Devices,
hold retention after full app restart and successful Release hold → Close.
Planned iPhone checks are accepted; broader safety scenarios, automatic-close
recovery and real hardware are not implied.
Energy Preview 81 physical acceptance is still pending: requesting the next
controller did not constitute acceptance.

**Resolved energy visibility defect:** a stale selected identity and library list
could project plausible sample defaults after its scene view grant was revoked.
Selected controls and fallback browser rooms/search/favorites now share the
intersection of current device/room grants and supplied library IDs. Rejected
selection also restores the library heading and hides edit/remove affordances.
Regression cases preserve read-only controls and optional-access compatibility;
deferred commands still use the existing live authority guard. This bounded fix
does not constitute an exhaustive security audit.

Energy samples remain selected-device readings: meter and solar values are
independent, battery charge is not editable, and reserve/storage/generator Auto
preferences do not become charging or automatic-start behavior. Browser tests
verified battery power retention, isolated meter outage/restore, generator
explicit Start/Stop and unchanged solar. All 219 distinct focused tests pass.
Native regular spacing was tightened by one point after actual-height checks;
tiny embedded 320×568 retains its 147px internal fallback with no page overflow.
Final Preview 81 packaging passed and the app was installed/launched, since
superseded by Preview 82; physical energy acceptance remains pending. Use the
handoff receipts for the final build.

**Resolved lighting persistence defect:** unchanged host temperature defaults no
longer replace an explicit saved Color mode. Real temperature edits still select
white, and legacy temperature-only records still infer white. Three new regression
cases and all 37 mapping tests pass. Browser reload retained Color/Rose/65% and the
separate 3000K white choice. Shared effects, solar streetlight rules, fire overrides,
runtime device IDs and revoked authority were checked; no new bypass was added.
Existing adaptive lighting/motion/night/auto-off preferences do not become a
hub-backed automation engine through this controller. The user accepted the
overall Preview 80 lighting experience; unreported individual physical scenarios
are not implied. Climate acceptance, hub/sync and physical iPad work remain separate.

The blinds controller uses the shared guarded state and existing cache formats,
including relative actions evaluated against current state. Review caught two
responsive fit bands; measured 540px/500px thresholds resolve them. RN-web omits
`accessibilityState.checked`, so the new preset radios also explicitly expose
`aria-checked`. These fixes do not change room grants or persistence authority.
The 320×568 host needs an internal scroll fallback; do not claim every viewport
is scroll-free. The user has accepted the overall blinds experience; physical
climate acceptance remains pending.

**P2 adjacent accessibility follow-up (source-confirmed pattern, UI check pending):**
native TV source and climate mode/preset/swing radios use the same
`accessibilityState.checked`-only pattern that RN-web omitted for blinds. Check
their web DOM/announcements and add the explicit cross-platform `aria-checked`
alias with native state retained. This is about the native components rendered
on web; do not infer broken iPhone VoiceOver behavior. Blinds is fixed and verified.

The user accepted the Preview 78 dashboard shell outline fix. Interactive focus
outlines and stable focus return remain; a separate physical keyboard skip-link
test was not reported. Existing deferrals remain.

Preview 76's standalone scene App browser sweep missed the native chrome that
reduces available height in embedded Home. The centered-layout correction uses
actual Expo embedded measurements, retains the 208px ring through the middle
tier and moves compact layout to ≤500px stage height. Host 440×860 and boundary
profiles pass; the smallest 320×568 host keeps its existing 103px internal scroll
fallback with no page overflow. Avoid claiming all profiles are scroll-free.
Eight panel tests, scene TypeScript/builds, interactions and focused CSS review
passed. Preview 77 built, passed package verification and installed/launched;
Apple inventory confirms 1.0.0 (77). Physical acceptance remains pending. State, authorization and persistence are unchanged. New
`climate-centered` evidence is separate from the earlier spacing sweep and the
original 212-test feature verification; see the handoff.

Climate temperature and fan keys now reduce current shared state, preserving
rapid presses and off-state power. Manual fan changes clear conflicting presets;
Normal clears all preset flags in one action, while older saved conflicts use the
same conservative priority as the scene airflow. The C/F presentation bridge
covers delayed preference hydration and account recovery without changing stored
Celsius targets or device authority. Browser reload retained 25°C, Dry, fan 70%,
Horizontal and Quiet; current hydration, scope/membership and save-recovery guards
remain in force. These focused checks do not replace physical climate acceptance
or independent security review; no room-temperature reading or real AC control
is implied. Preview 75 is package-verified, installed and launched; physical
acceptance remains pending. Evidence is linked in the handoff.

TV remote volume keys now dispatch relative actions against current shared state,
avoiding lost presses from a stale displayed value. Back has bounded sample-menu
semantics and persisted allowlisting. Existing hydration, access revocation and
save recovery remain in force; no remote-specific state store or permission grant
was introduced. The Home remote physical fit/interaction check passed by user
report on Preview 74, including repeated volume presses and More/Back. The user
also confirmed matching source, volume and paused state through Devices and after
fully closing/reopening the app. The planned iPhone checklist is complete by user
report; iPad/Android physical testing and real TV integration remain separate.

The reported Home "restart" was clarified as the launch animation followed by
Home. The confirmed source cause was renderer retention expiry feeding an ordinary
reload into the initial arrival film. Preview 73 separates initial admission from
later renderer loading, preserves memory release and access shielding, and covers
error/retry plus stale callbacks across account/home changes. The existing
background membership policy may still remount navigation; no process crash was
established. Preview 73 is now installed and launched at the user's request. The
user confirmed 5-second and 60-second foreground tab returns without launch replay,
with navigation working; before/after inventories showed the same app PID. This
bounded Home-return acceptance is complete; physical swipe review remains unreported.

The reported missing Member scene-creation option was clarified on October 17:
the user was still signed in as Guest. Its hidden creation tools are expected;
Member has scene authority by default, subject to explicit overrides. No defect
or permission expansion was established. The user then confirmed the Guest's
comfort-only scene request produced no review button, saved scene or light change;
the unassigned-bedroom question reported the room was not listed. The mixed
scene/door request reported scene drafting unavailable, and returning to Owner
restored Owner options with Guest answer/draft cleared. This bounded Guest checklist
is complete by user report; the separate Member checklist also passed as recorded below.
These are user-operated checks, not independent inspection of
provider answers or mixed-prompt device state; see HOME_CONCIERGE.md.

The physical Send test exposed insufficient operational diagnostics: all provider
HTTP failures became the same unavailable outcome. Fixed, bounded categories now
distinguish quota, permission, model, request, service and transport failures without
retaining provider messages, questions or keys. Public errors remain compatible
with Preview 71. The user resolved the empty API balance privately; two live
`answered` operations now corroborate their success report. Availability still
only checks configuration presence. The user subsequently confirmed the one-light
scene through Review/Create/Run. The bounded Guest acceptance is recorded above;
broader permission configurations and scene quality remain separate follow-up work.

The first physical AI connection check exposed a gap hidden by the ready-simulation
test fixture: signed-in accounts enable a transport setting with an empty endpoint,
which the assistant incorrectly treated as a configured live hub. The corrected
guard, endpoint-sensitive cancellation and actual local snapshot retry now have
real hook/client/session/persistence coverage. Generic HTTP 503 failures no longer
claim a missing key. Persistence write errors that retain unsaved in-memory edits
remain separate from read recovery; do not reset that data to make AI available.

The assistant review fixed imported scene settings expanding into unrelated editor
defaults, old tokens erasing newer reviews, pre-aborted promise rejections,
foreground availability recovery and compact keyboard/tap layout. Scope/Guest
expiry and delayed responses are covered. Local context uses current simulation
readings, not stale device registry power flags. This does not constitute an
independent security review or live-provider acceptance. See [assistant design](HOME_CONCIERGE.md).

The Preview 65 Add-device work replaces the previous local-only add path. Tests
cover uncertain saves, double submission, restart, stale account callbacks,
direct-table authority, revoked membership, removal and room binding. Standalone
TV geometry and its SQL footprint now agree. Preview 66 delivers
server-backed rename/reposition/move with optimistic revisions and exact retry
receipts. Additional fixture templates and exact furniture collision checks remain
follow-up opportunities. Household registry
placement persistence is delivered. Historical scope at that milestone: shared simulation control-state sync remained
deferred. See the handoff for verified evidence, not a claim of exhaustive review.

Preview 66's bounded edit review also fixed missing-catalog crashes in open guest
controls, a browser-only import in the native bridge, stale edit callbacks crossing
household scope, pre-write cancellation locking the draft, removed-device recovery,
and duplicate inspector/removal keys. Tests preserve same-ID lamp, fan, AC, speaker,
TV and air-sensor settings across metadata edits and cold restart. Old-room guest
commands, including queued commands, fail after a move. Physical rename/move/reopen
acceptance is the remaining feature check; no shared control-state sync is implied.

The Preview 61 review closed recovery continuity after restart, mutable-session
password targeting, stale sign-out callbacks, overlapping credential tasks and
rapid background/resume session loading. Home admission now waits for all current
credential tasks and fresh membership; a cached or stale response cannot reopen it.
See the handoff for evidence and boundaries. No new schema or production changes.

The Preview 62 geometry pass preserved vertex/material/transform data and fixed
an export-order dependency: gas fixture preservation hashes must be established
after baseline triangle cleanup. Browser checks also caught and removed an initial
compass DOM-root teardown race. The final 21-capture sweep had no browser errors.

**Resolved in Preview 63 source:** compass and all wind/rain/plant renderers now
share an official-map true-north basis and meteorological "from" semantics.
Additional confirmed findings were fixed: main rain lacked time-dependent sideways
travel, and mixing finite-world and directional compass projections caused label
jumps at close zoom. Reduced motion, wind-path roof clearance, resource ownership,
native worklet isolation and per-household weather configuration were reviewed.
Official map alignment is not a certified survey; regional weather still cannot
represent every on-site gust. The Owner confirmed saving the official parcel pin.
See the handoff for build/install evidence and remaining physical review.

The Preview 64 manual-close report identified a confirmed presentation-cadence
mismatch: exponential easing made the gate surge at each one-second safety sample.
Constant-speed confirmed-sample animation resolves it. Adjacent rapid reversal,
pause/fault, partial target, obstruction reopening, reduced motion, scope revocation
and full-controls reveal were covered. Simulator/permission behavior is unchanged;
optional renderer labs were not changed because the report concerns the main scene.

## Next implementation priorities

**Immediate AI phase-one acceptance:** Preview 91 is installed and launched on the
iPhone 16 Pro Max; Apple inventory confirms build 91. The first Living room / light
preview / unchanged-state check is awaiting the user's observation. Test restricted-room
isolation; exact before/after values; Preview → Current / Proposed → Exit with no
saved-state changes; Review → Create without execution; and explicit Run with
Home/Devices agreement and restart retention. Check preview expiry, account/grant
changes and background recovery. On iPhone, separately check microphone/speech
permission allow/deny, opt-in wake phrase recognition, manual dictation/Hear,
synthetic reply audio, interruptions, Stop, the five-minute deadline and leaving
Home/locking the phone. No background listening or autonomous commands are intended.
Finish the dependency review above before claiming release readiness. Android and
physical iPad tests remain deferred; do not repeat already accepted older scene
flows without a relevant change.

**Gate acceptance completed:** on installed Preview 82, the user confirmed fit,
smooth animation, Open/Close, Hold/Release and More/Back, followed by Home/Devices
agreement with Close disabled while held, hold retention after full app restart,
and successful Release hold → Close. No further repetition of those checks is
needed without a change or regression. Broader safety scenarios and automatic-close
recovery remain separate physical follow-ups; preserve simulation-only commands
and paused restart behavior, with no inferred real gate or motor success.

**Immediate energy follow-up:** on installed Preview 82, open Energy pavilion
and check each energy device's full controls. Verify battery power/reserve/storage,
generator explicit Start/Stop, meter outage/restore, and More/Back. Confirm
Home/Devices settings agreement and retention after reopening. Browser/shared-state
checks already pass; physical fit/touch acceptance remains pending.

The user has accepted the overall blinds Preview 79 and lighting Preview 80
experiences and the dashboard shell fix. Individual unreported physical scenarios
remain unverified rather than being silently marked complete.

**Immediate climate follow-up:** collect the centered layout, spacing and caption
fit on the iPhone running installed Preview 77 with native chrome. Follow with full interaction, matching Home/Devices
settings and close/reopen retention, including remembered settings while powered
off. Physical layout and controller acceptance remain pending; iPad testing,
hub execution and household sync remain explicitly deferred.

**Member scene acceptance completed:** the separately invited account showed Member
and Create scene, saved a manual scene without running it, applied 30% on explicit
Run and retained its one-light scene/settings after restart. AI Review → Create
then saved Member calm without changing the light from 30%, and explicit Run
applied 20%. All outcomes are by user confirmation; Guest was preserved. See
HOME_CONCIERGE.md for the bounded evidence and untested override configurations.

Initial live assistant acceptance is complete: real authenticated answers pass,
one small scene passed Review scene, Create and explicit Run scene on the iPhone,
and the bounded Guest checklist is complete by user report. Broader role/override
configurations remain distinct follow-up work beyond the completed Member checklist.
Record actual quality, latency and cost without treating two requests as a benchmark.
Do not treat the availability response as a provider health test. Never read or store the key in
chat, repository, screenshots or evidence. See the handoff for prepared tabs/state.

0. **Finish shared simulation acceptance:** migration 029 is deployed and Preview
   108 is verified. Recheck signing, install when requested and perform the Owner/Guest two-phone
   acceptance in [feature notes](HOUSEHOLD_SIMULATION_SYNC.md). No existing home
   has been enabled. Hosted signed-in synchronization must still be demonstrated.
1. **Account lifecycle:** safe email changes, account deletion with ownership/data
   dependencies, and optional whole-app biometric lock. Ownership transfer is
   implemented in staging migration 028 with browser/native-source tests.
   Hosted two-user and physical iPhone acceptance remain pending.
   Establish recent server-verified authentication for high-impact operations;
   sensitive-action local biometrics already exist and must not be confused with
   whole-app locking or server authorization.
   Dependencies confirmed in the current source: email changes require a dedicated
   account-bound PKCE intent and hosted dual-mailbox confirmation checks; refresh
   JWT email claims and invitation lists only after confirmation. Deleting an Auth
   owner currently cascades through `homes.owner_id` (`001_init.sql`), so the new
   ownership handoff and data-dependency review must precede any account-deletion endpoint.
   Whole-app locking needs one native gate for UI, runtimes and commands plus
   enrollment/storage recovery and real biometric tests; a visual overlay alone
   is insufficient. Do not reuse simulation-skipped action confirmation as a lock.
2. **Session revocation enforcement:** assess session-aware checks throughout the
   database/API authorization paths before promising immediate revocation.
   Supabase sign-out prevents future refresh; existing JWT access can last until
   expiry. Inventory can show only stored sign-ins, not online physical devices.
   Current own-session access must remain usable without granting household access.
3. **Performance:** finish controlled full-scene frame-rate and static-versus-tour
   energy measurements, then optimize measured bottlenecks. The earlier 100%-brightness
   whole-device estimate is not an app-only battery result. See
   [physical baseline](PHYSICAL_PERFORMANCE_BASELINE.md).
4. **Native release evidence:** smoke-test changed Preview paths, establish Android
   native/device coverage, and production signing/store build workflows. Complete
   an independent security review before public/customer release.

## Explicitly deferred

- **Further AI scope** includes persistent preferences, measured energy and
  water explanations, maintenance history, richer audio and unattended automation.
  See the [AI experience roadmap](AI_EXPERIENCE_ROADMAP.md). The December update
  uses a single prior exchange, existing permitted values and local paused drafts.
- Hub pairing, real-device bindings/observations and durable app-closed routines:
  no hub yet; NUC 15 is the intended direction. Reuse the existing SQLite worker
  foundation rather than recreating it. Respect the supervised one-light pilot.
- Household scene/routine/profile sync. Current personal data and definitions
  remain local; generic peer identity is not completed profile sync.
- Physical iPad testing, at the user's request. Responsive browser evidence is
  still required for tablet portrait and landscape.

## Integration work after the foundations

- **Unified physical-device consoles — accepted November 1:** bring physical and
  unbound device detail screens into the same visual design as the 3D consoles
  when real-device integration is prepared. Current split:
  `src/screens/DeviceDetailRoute.tsx` sends model-bound devices to shared simulation
  controls and physical devices to `DeviceDetailScreen`; preserve that separation
  until a physical adapter is implemented and verified. Extract reusable artwork,
  layout and typed presentation contracts, with separate simulation and physical
  command/observation adapters. Device kind alone must not enable a capability:
  show controls, ranges, units and interlocks supported by the actual device/hub.
  Keep simulation scenarios and sample telemetry out of the physical command path.
  Distinguish pending delivery, observed success, failure, stale readings and
  unavailable/offline state; stored preferences must not masquerade as current
  observations. Preserve household/action grants and sensitive-action checks at
  dispatch. Start with the existing supervised Owner-only one-light pilot after
  hub prerequisites are met; then migrate one family at a time. Retain a usable
  fallback until capability coverage, denied access, disconnect/reconnect,
  conflicting observations and native responsive interaction pass. This records
  the remaining hardware direction; hub execution and broader hardware authorization
  remain deferred. **November 2 software foundation completed:** lighting has an
  explicit capability/presentation contract, its existing simulation adapter,
  and an isolated in-memory connection rehearsal reachable through hub preparation.
  110 tests and 28 browser layout cases verify pending/observed/failed/offline/stale
  states, access/lifecycle cancellation and no household/persistent writes. The
  actual physical adapter and routing migration are not implemented. Next: once
  the hub exists, validate exact reported capabilities and observed-state
  correlation through the supervised power-only light pilot before activating
  any physical console route or claiming real dimming/color support.
- **Verified device health feeds:** the Device Health simulation foundation is
  complete in source. Connect only authenticated per-device observations with
  explicit connectivity and freshness/cadence semantics; local setting timestamps
  must not refresh physical health. Validate manufacturer-specific battery/care
  meaning before durable reminders or notifications. No hub or physical health
  adapter is connected; schedule this alongside the supervised hardware pilot.
- Remote push with tested closed-app delivery, preferences and quiet hours.
- **Authenticated camera media:** the simulation Camera Center slice from the
  [camera plan](CAMERA_EXPERIENCE_DESIGN.md) is implemented; native interaction
  acceptance is pending. Before real footage, resolve media-session provisioning/expiry/revocation,
  thumbnail cache isolation, resume/freshness, the missing recordings timeline
  and legacy recognition/entry coupling. Validate native playback and exact
  Frigate/go2rtc/hub compatibility in a separately scoped camera pilot.
- Assistant commands confirmed by actual observed device state.
- Shared backup/restore and event retention design alongside household sync.

## Useful opportunities, not confirmed defects

- **Richer Routines:** open-for-duration and conditional branches in the canonical
  editor/executor, with restart/DST policy decided before durable hub execution.

## Discovery discipline

For each milestone, trace UI → service → authorization/storage → response → UI.
Check account changes, permission loss, stale callbacks, offline recovery,
concurrent edits, background/resume, malformed data and responsive accessibility
where relevant. Add a regression for each demonstrated correctness/security bug.
Move completed work out of the active queue with evidence, and retain a concise
next action for open work. Broader audit passes should have a defined scope;
passing tests never establishes that no further vulnerability exists.
