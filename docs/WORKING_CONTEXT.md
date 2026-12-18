# VantaHome working context

Last maintained: **2026-12-18**. Read this before rediscovering the project.

Track remaining work and deeper implementation opportunities in the maintained
[implementation backlog](IMPLEMENTATION_BACKLOG.md). Update it at meaningful
milestones; preserve explicit hub/definition-sync/iPad deferrals and distinguish verified
defects from ideas or untested risks.

## Locations and branch

- Active checkout: `/Users/nick007/Library/Caches/VantaHome/native-device-test`
- Branch: `3d-home-integration`; remote: `NicholasKerr7/vantahome`
- Logs, screenshots, build helpers: `/Users/nick007/Library/Caches/VantaHome/work`
- iOS derived data: `/Users/nick007/Library/Caches/VantaHome/native-derived-data`
- Public staging build configuration (outside Metro/repository):
  `/Users/nick007/Library/Caches/VantaHome/work/staging-client-public.env`
- Scene source: `packages/home-scene/src`; host bridge: `src/features/three-d-home`
- Generated scene bundles are ignored and rebuilt with `npm run build:home-scene`.
  Do not edit generated bundles or rebuild/retest everything without a reason.

## Product decisions to preserve

- 3D-first VantaHome with the original purple palette, modern navigation/cards,
  large furnished mid-poly property, cinematic but subtle motion.
- iPhone/Android phone portrait and tablet portrait/landscape; desktop tablet
  preview. No vertical page scrolling; preserve reduced-motion/touch behavior.
- Three.js is the main scene. Filament is confined to the separate offline
  [VantaHome Lab](RENDERER_COMPARISON.md) demo. No product references to Codex.
- Device hotspots: quick controls on mobile, full controls available; tablet
  avoids duplicating the adjacent inspector's quick toggle.
- Simulation first. No hub purchased or connected; NUC 15 is the user's intended
  hub direction. The 26-space/174-authored-device model and up to 32 household-added
  fixtures are simulation-only.
- Accepted November 1: bring physical-device detail screens into the same console
  design when preparing real-device integration. Reuse artwork/layout through
  capability-aware presentation and separate physical command/observation adapters;
  never route physical equipment through the simulation client. The staged migration
  and acceptance criteria are in the backlog; no hardware scope is activated yet.
- Individual accounts and household invitations. Owner/Admin/Member have whole
  home role scope; Guest/Tenant live information and controls follow room grants.
- Property overview is separate from permissions: current invitees see the
  exterior/grounds. Only the Owner can optionally share furnished interiors.
  Shared layout never grants device readings/actions, occupancy, cameras, or
  activity. Unassigned rooms remain layout-only. Do not grant `fullHome` to
  implement this. All source GLBs are still bundled: visual privacy is not
  confidential asset delivery.
- Existing finite Guests use **Extend / Renew access**, not another invitation.
  Owner/authorized Admin can add 1 hour / 24 hours / 7 days or set a custom local deadline within
  365 days. Preserve rooms/actions, reset optional interior consent, and cancel
  superseded pending invitations. The Guest cannot extend their own access.
- Production remains unchanged; iPad physical testing is deferred.

## December 18 — Preview 141 installed and Lower enabled on staging

- The signed Release from `c0b8b98` replaced Preview 140 over Wi-Fi on the
  iPhone 16 Pro Max. The embedded 18.3 MiB scene matched the tested browser
  package (`a3ff348fd44b`). The signing profile expires December 23 at
  05:58 UTC. Production metadata was restored.
- After iOS confirmed build 141, applied only `036_model_lower_level.sql`
  to staging. The prepared home now has 26 spaces and 174 simulated devices.
  The transaction preserved prior rooms, devices, three members, nine grants
  and device state. A fresh read verified catalog v6, all 32 new bindings,
  both film actions, access restrictions and both 206-device sync limits.
  Shared simulation remains off. No production or physical device changes.
- All 175 host and 35 scene checks passed. iOS confirmed launch and the same
  process stayed running after deployment. Evidence is in `work/preview141`
  and `work/preview141-installed-receipt.json`. See the
  [on-device checks](IMPLEMENTATION_BACKLOG.md#hillside-and-garden-suite--on-device-checks).
- Open the standalone scene at `/home-scene/index.html` and choose Lower.
  The Blender walkout has six indoor rooms with 15 immersive viewpoints,
  32 simulated devices, a cutaway and its own pavilion circuit. Grounds
  keeps the entrance and lower terrace. The fixed bedroom window has a
  centre-draw curtain. The kitchen window is a separate awning sash.
- Search Devices for PDLC or tap the layers marker at Terrace doors or
  Picture window. Each room saves Clear or Frosted independently. The film
  covers the Garden bedroom picture window and all four Garden lounge panes.
  The moving panels retain their finish and leave any open gap visible.
  Curtains and door travel are separate controls. Clear is the initial
  preference. Each bank has an illustrative 50 W load while clear and
  frosts at 0 W if supply pauses. An explicit Frosted choice persists
  through restoration. The kitchen glazing stays untreated.
- The local 036 rehearsal also upgraded a 172-device v6 home twice, adding
  both films once and preserving existing settings. Browser checks covered
  both films, a reload, open doors, reduced motion, day and night views and
  the Lower terrace from outside.
- The glass refresh keeps the solid 78 cm cutaway and uses a 95 cm glass
  section at the walkout. Lounge, kitchen and bedroom open towards the garden.
  Seating and Appliances show the reverse controls. The ceiling lights also
  dim the coves. Browser checks covered all 15 views at four sizes, night
  lighting, six saved device changes and movement between floors.
- The lower kitchen entrance and lounge terrace doors use exterior permissions.
  Each of the four pocket doors follows its own room grant. Layout sharing
  and floor navigation never create device grants. The Garden lounge and
  Family room TVs are independently selectable in scenes.
- The local upgrade rehearsal covered versions 4, 5 and 6, existing room grants,
  custom devices, shared-state revisions, and homes with no model installed.
  Browser checks included all six room cards and 30 full controls. After a
  reload, the curtain position, kitchen sash, terrace door, en suite door,
  bedside lamp and lounge light matched the saved values.

## December 18 — Preview 140 installed and staging updated

- Signed Release Preview 140 from `eb6f08d` replaced 138 over Wi-Fi on
  the iPhone 16 Pro Max. The app includes the verified browser scene
  `574873e3f3da`, the garden suite and all nine camera images. The
  signing profile covers the phone through December 23 at 05:58 UTC.
  Production metadata was restored and Renderer Lab remains separate.
- After iOS reported build 140, applied only `035_model_estate_cameras.sql`
  to staging. The sole prepared home went from 136 to 142 simulated devices
  with all nine expected cameras. Existing devices, 20 rooms, three members,
  nine room grants and existing state were preserved. The transaction
  checked prior rows before commit. A second read verified the migration
  digest, bindings, sync limits and function permissions. Shared simulation
  remains off. No production or real-device changes.
- All 204 focused compatibility, camera and access tests passed. iOS
  confirmed launch after migration and the process stayed running. Inspect
  the signed-in dashboard and sightlines on the phone using the
  [backlog](IMPLEMENTATION_BACKLOG.md#hillside-and-garden-suite--on-device-checks).
  Evidence is in `work/preview140` and `work/preview140-installed-receipt.json`.

## December 18 — Hillside property and garden suite

- The app uses the owner's edited `01   Estate` from
  `~/Downloads/Seaview-Estate-Rebuilt.blend` (SHA-256 prefix `bf26cfd0242f`).
  Only that scene changed. The previous backup below predates these edits.
  The new landscape includes the slope, bridge, curved path, terrace, garden,
  railings and furnished walkout. Both moving gates and the existing device
  IDs stay in the simulation. The flat comparison site stays in Renderer Lab.
- Open Grounds & entry → Gate view → Entrance to inspect Lower terrace and
  the six room views. These are architectural views with no new controls or
  floor-plan tabs. Interior layout access is required. Exterior-only and
  placement views omit the furnishings and make the lower glazing opaque.
- The local export and inspection workspace is `work/estate-import`.
  Blender 5.2.2 evaluated the visible geometry on a copy. The export uses
  material batches, baked contact shading and separate meshes for moving
  foliage, privacy glass and lights. See the scene README for export rules.
  Browser checks covered 440 × 956, 834 × 1194 and 1194 × 834. The offline
  bundle is 16.7 MiB. The subsequent Preview 140 rollout is recorded above.

## December 18 — Original Seaview Blender edition

- For recovery of the pre-edit model only, extract
  `output/Seaview-Blender/Seaview-Estate-Backup.zip` in the original workspace
  to a fresh folder. The older 111 KB file contains only three objects.
  The rebuilt model has four scenes and 736 objects in Estate. It captures `43463b0`
  with the completed room finishes and the revised nine exterior views.
  Edit the full-height house in Estate. Ground and Upper are independent
  cutaways. Pavilion shows the equipment at design scale while Estate keeps
  the app’s 72% representation. Changes do not sync back to VantaHome.
- Blender 5.2.2 reopened the file with script execution disabled. All 30
  textures were packed. Checks covered scene framing, six curtain shape keys,
  both gate controls and renders from all nine exterior cameras. Local build
  and verification evidence is in `work/estate-blend`. The camera rollout
  remains deferred.

## December 17 — revised exterior sightlines after Preview 139

- The [revised layout](CAMERA_EXPERIENCE_DESIGN.md#december-17--exterior-camera-layout)
  retains nine cameras. Four risers sit on existing wall piers. Camera 01
  now sees both gates. The unreleased walk-in view became a separate south
  wall device at 02. The rear lawn and pavilion have distinct views at 08
  and 09. Fixed map numbers appear on the Camera Center location line.
- The matching web and offline scene is `83babd3ff7a0`. See `work/camera140`
  for the comparison, two heights, five gate configurations, six Landscape
  sizes and Camera Center checks. Host and scene tests, TypeScript, script
  checks, local PostgreSQL tests and a v4 upgrade rehearsal passed.
- The old Preview 139 package and original local migration 035 predate the
  revised catalog. Use a fresh build and the revised migration for rollout.
  Preview 138 is the last verified phone installation. No remote database,
  physical device or production changes. Follow the
  [rollout order](IMPLEMENTATION_BACKLOG.md#exterior-cameras--revised-angles-after-preview-139).

## December 17 — Preview 139 exterior cameras

- Source `2b4b0a0` adjusts the three original mounts and adds six
  [exterior cameras](CAMERA_EXPERIENCE_DESIGN.md#december-17--exterior-camera-layout).
  Camera Center uses a still from each simulated lens. The original device
  IDs, saved settings, favorites and camera access checks are preserved.
  Sharing the layout alone does not expose camera controls or hotspots.
- Checked all nine supports and central sightlines against the scene. All
  nine hotspots were reachable at six Landscape sizes. Camera Center passed
  ten browser sizes, including navigation to the last page and a saved
  favorite across reload. See `work/camera139` for the map, views and checks.
- The host, scene, scripts and local PostgreSQL suites passed. Rehearsed
  migration 035 on existing homes. Staging and production remain unchanged.
  Follow the [rollout order](IMPLEMENTATION_BACKLOG.md#exterior-cameras--revised-angles-after-preview-139)
  before upgrading shared homes.
- Signed Preview 139 is local in `work/preview139`. Verified the target profile,
  all nine images, the matching browser and embedded scene `dcce537f55f9`,
  and restored release metadata. The profile expires December 23 at 05:58 UTC.
  Preview 138 remains the last verified installation on the phone.

## December 17 — Preview 138 Landscape roof fix

- The flat roof paving sits 5 mm above the white slab. At a distance the two
  could share a depth value, exposing bright triangles. A fixed depth offset
  on the paving keeps the slab covered without changing lighting or geometry.
- Web and offline scenes match (`6fffa555be9d`). Chrome comparisons against
  the same scene with the slab's top faces hidden found bright patches in 41
  of 64 views with the offset disabled and none with it enabled. See
  `work/roof138` for the day/night sweep and comparison.
- Installed Preview 138 (`a610eb5`) over Preview 137 on the iPhone 16 Pro Max
  via Wi-Fi. Verified the signature, exact tested scene in the signed app,
  restored release metadata, installed version and running process. See
  `work/preview138-installed-receipt.json`. Visual inspection on the phone
  is pending. The signing profile expires December 23 at 05:58 UTC.

## December 17 — Preview 137 Landscape rendering layers

- Updated the iPhone 16 Pro Max from Preview 136 to 137 (`082eef6`) over Wi-Fi.
  Verified the staging app signature, matching embedded and web scene
  `75810577a69a` (15,080,476 bytes), restored release metadata and launch.
  The profile expires December 23 at 05:58 UTC. See `work/preview137`
  and `work/preview137-installed-receipt.json`. No backend or production changes.
- Settled Landscape now retains separate camera and light visibility results
  and updates changed regions of the existing shadow map. The entire sweep
  of a fan must be hidden in both views before it can stop driving redraws.
  Camera movement, a new model, changed access or placement and graphics
  recovery discard the relevant results. Close views and the tour retain
  the original rendering path.
- [Browser comparison](PHYSICAL_PERFORMANCE_BASELINE.md#landscape-layers-after-preview-136)
  covers the four viewports, controls, reduced motion and graphics recovery.
- The [eight-minute phone test](PHYSICAL_PERFORMANCE_BASELINE.md#preview-137-stationary-landscape)
  completed unplugged with the tour off. The user reported 85% to 84%, cool
  and stable. Thermals stayed nominal. Compared with Preview 136, device GPU
  use fell from 78.23% to 59.01% and estimated whole-phone consumption from
  1.709 to 1.126 percentage points. Repeat with controlled weather and loads
  before generalizing this result.
- The [eight-minute tour recording](PHYSICAL_PERFORMANCE_BASELINE.md#preview-137-cinematic-tour)
  finished on the same phone and process. The first 480 seconds averaged
  70.51% device GPU and 32.22 display fps, with nominal thermals and
  1.195 estimated battery percentage points. No display sample lasting
  at least 0.9 seconds fell below 28 fps. The end gauge and return to the
  hotspots are unconfirmed. Neither tour trace can prove continuous motion.
- A [second eight-minute tour](PHYSICAL_PERFORMANCE_BASELINE.md#preview-137-tour-power-investigation)
  on the same build did not reproduce the 2:03 spike at either the same
  elapsed time or the matching graphics workload. The tour averaged 30 fps
  across three offline browser loops. Preserve the existing renderer and
  pacing. The whole-phone trace cannot identify the source of the burst.

## December 17 — Preview 136 Landscape and cinematic rendering

- Updated the paired iPhone 16 Pro Max from 135 to 136 (`fa1fd9e`) over Wi-Fi.
  Verified the signed staging build, embedded scene `c05862b33ecd`
  (15,068,396 bytes), running process and restored production metadata.
  Signing expires December 23 at 05:58 UTC. Installation evidence is under
  `work/preview136` and `work/preview136-installed-receipt.json`.
- Calm Landscape can sleep. Distant wind alone runs at 20 fps. Automatic
  transitions use ambient pacing and gestures retain full speed. The glass
  pass returns to full resolution on approach. Keep the scene's camera,
  device grants, animation targets and reduced motion in the wake-up tests.
- See [performance results](PHYSICAL_PERFORMANCE_BASELINE.md#december-17-2026--landscape-rendering-changes-after-preview-135)
  and `work/perf136` for the browser comparison. No production changes.
- The [eight-minute phone trace](PHYSICAL_PERFORMANCE_BASELINE.md#preview-136-iphone-display-and-thermal-recording)
  stayed nominal and did not repeat the two early dips. One low sample near
  7:56 remains unexplained. Charging prevented a discharge measurement.
  Do not compare this unconfirmed workload directly to either Preview 135 run.
- A [fresh tour retest](PHYSICAL_PERFORMANCE_BASELINE.md#preview-136-tour-retest)
  started from a reported 95% and yielded 99.76% power coverage. The early
  dip did not repeat and the minimum full sample was 27 fps. Device-wide GPU
  use rose to 73.6% from 55.7% on the earlier tour. The whole-phone estimate
  was 1.165 percentage points over the recording. Keep this separate from
  the stationary Landscape comparison and the user's battery gauge.
- [Stationary Landscape](PHYSICAL_PERFORMANCE_BASELINE.md#preview-136-stationary-landscape)
  completed with the tour off, unplugged, cool and stable per user. Across
  the first 480 seconds, device GPU use fell from 79.68% to 78.23% and
  display rate from 30.33 to 26.80 fps. Whole-phone use was estimated at
  1.709 percentage points versus 1.666 on Preview 135. No battery saving
  demonstrated. The 95% readings were during the test and at its end.

## December 17 — Preview 135 installed and profiled over Wi-Fi

- Verified signed staging build 135 from `2e7dbd6`, the 15,063,554-byte scene
  `66daaaff06c6`, staging identity, profile coverage and restored source metadata.
  Updated the paired iPhone 16 Pro Max from 134 to 135 in place. Confirmed
  version and launch. Signing expires December 23 at 05:58 UTC.
- After an initial disconnect, [both eight-minute tests](PHYSICAL_PERFORMANCE_BASELINE.md#two-completed-eight-minute-runs)
  completed with the same native process, 100% brightness and nominal thermal
  state. Landscape ran with the tour off (78% → 78%). The user confirmed camera
  motion on the second run (78% → 77%), smooth playback, a cool phone and the
  return of hotspots. Investigate the higher device GPU use in Landscape and
  a short display dip early in the tour. No matched Preview 134 battery test yet.
- Local evidence is in `work/preview135` and `work/preview135-installed-receipt.json`.
  No production, backend or physical device control changes.

## December 17 — startup and sustained rendering, local verification

- Deferred private routes and optional SDK loading, coalesced covered renderer
  observations, compressed offline models individually and reused indexed geometry.
  Gestures run at full rate, ambient animation targets 30 fps and a settled
  Reduce Motion scene draws on demand. Tours skip hidden hotspot projection.
- [Performance comparison](PHYSICAL_PERFORMANCE_BASELINE.md#december-17-2026--local-performance-comparison)
  records methodology and limits. Browser medians improved from 968 to 880 ms
  for scene readiness and 39.28 to 28.38 MB for retained JavaScript heap.
- TypeScript, 5,418 app tests, 2,359 scene tests and 69 script checks passed.
  Web and offline builds passed. iOS and Android exports each reference one
  byte-identical offline scene (`66daaaff06c6`). Local logs under `work/perf135`.
  The signed installation is recorded separately above.

## December 17 — Ask follow-ups and routine drafts in Preview 134

- Version 2 of home-concierge supports one authorized previous exchange with
  fresh simulation readings. The client retains the legacy service path.
  [Assistant guide](HOME_CONCIERGE.md) covers data, expiry, supported settings,
  foreground listening and routine review. Local ideas use only permitted readings
  and eligible scenes. Review saves paused and enabling stays separate.
- Both app and function type checks passed. All 5,411 tests passed with the
  voice benchmark enabled. Verified with simulated replies in Chromium at 320×568, 390×844, 440×956,
  820×1180 and 1180×820. Exercised prefill, second-turn time and level changes,
  editor handoff and paused simulation save. Evidence is under work/ask-routines.
- Deployed only home-concierge to staging from `eaebd33`. Supabase revision 5
  serves protocol 2 and retains JWT verification. All 10 previous modules
  matched the prior code and all 11 deployed modules matched the new commit.
  A signed-out availability call returned HTTP 401 and requested sign-in.
  The staging key name is present. Its value was never read.
  The function type check, 200 targeted tests and 20 packaging checks passed.
- Installed the signed staging Preview 134 over Wi-Fi on the iPhone 16 Pro Max.
  Inventory changed from 133 to 134. The same process was running 44 seconds
  after launch. Verified the embedded Ask controls and scene `b80140e3dcdc`.
  Signing expires December 23 at 05:58 UTC. See `work/preview134` and
  `work/preview134-installed-receipt.json`. No production or database changes.
- Signed-in live AI response, follow-up and paused-save acceptance remain open.

## December 16 — Grounds & entry paving

- The front walk meets the motor court squarely and widens across the veranda
  step. The terrace landing follows the rotated house. The retired curb,
  overlapping drive surface and old steps no longer render or intercept taps.
- Seven pairs of guides follow the stone borders. The original arrival light
  now sits on the lawn, with its hotspot and lamp on the same post. Saved
  placements, gates, permissions and the pavilion approach stay unchanged.
- The web and offline builds passed, along with app type checking, 10 packaging
  checks and 2,347 scene tests. Reviewed day and night renders and checked
  the three entrance markers at four viewport sizes. The packaged mobile web
  simulation toggled the light twice and opened full controls with both gates
  closed. Evidence in `work/arrival-court`. Native scene `b80140e3dcdc` was
  verified in Preview 134. No staging or production changes.

## December 16 — Flipped house checks and Preview 133

- Staging readback matched 20 room identities and names, every one of the 136
  authored fixtures by name, type and room, and all nine room grants. No writes.
  The owner confirmed the rotated property on Preview 132.
- Split compass phrases now distinguish the suite door from its closet.
  Hey Vanta confirms a single room by name. Global scenes and routines
  distinguish repeated fixture names by permitted room. Both Hall markers
  follow their cupboard doors in furnished views. Room-only grants stay isolated.
- All 5,360 app tests (including the optional voice benchmark), 2,343 scene
  tests, TypeScript, demo export and 10 packaging checks passed. One scene
  test timed out during concurrent browser checks. The full suite passed
  with three workers. Existing React act and Expo Go warnings remain.
  Browser checks covered 20 room cards, 136 floor and exterior markers and
  full controls, six suite/bath pairs, the shared upper bath and two Hall
  views. Scene and routine label checks passed at four phone/tablet sizes.
  Evidence in `work/plan-audit132`. Voice tests used transcripts.
- Installed signed staging Preview 133 from `600e645` over Wi-Fi. Confirmed
  the device build, exact scene `2c34e2bc3f47` and same process 18 seconds
  after launch. See `work/preview133-installed-receipt.json`. No staging
  changes or production rollout. Physical microphone testing remains open.

## December 16 — Revised house orientation in Preview 132

- Both floors turn 180° in Three.js. The terrace meets the existing court,
  with a lower railing opening and a lit walk around to the front veranda.
  The road, gates, pavilion, true compass and weather bearings stay fixed.
  Placement is inferred from the existing geometry and the requested turn.
  [Coordinate rules and name mapping](../packages/home-scene/README.md#revised-house-orientation)
  supersede earlier compass names in these notes.
- Bedroom/bath pairs 1–4 are now Southeast, Southwest, Northeast, Northwest.
  Preserve original room, device, hinge and grant IDs. Placement stays local
  indoors. Existing path lights are retained, with edit warnings for overlaps.
  Staging migrations 033 and 034 applied together. All eight original room
  labels and 12 door and closet labels updated. No custom labels in that set.
  Verified the placement trigger, access restrictions and migration hashes.
  Transaction checks preserved all other fields, 136 devices, 20 rooms, nine
  room grants, three memberships, device state and commands. No production changes.
  See `work/preview132/staging-verified.json`.
- Builds passed for web and offline native scene `9418ca1f8043`. Checks passed
  for 5,339 app tests, 2,338 scene tests, 69 script tests, TypeScript and 1,064
  assertions across 22 local SQL suites. The existing React act and Expo Go
  warnings remain. Browser checks covered 4 sizes, including all directional
  suites and both floors. Captures and logs are in `work/half-turn`.
- Signed staging Preview 132 from `1f6331d` passed all 10 packaging tests.
  Verified staging identity, signature, phone coverage, exact offline scene
  and restored release metadata. Profile expires December 23 at 05:58 UTC.
  Updated 131 in place over Wi-Fi. The phone reported 132 and the same
  process was running 18 seconds after launch. See `work/preview132/` and
  `work/preview132-installed-receipt.json`. Visual inspection is pending.

## December 16 — Preview 131 installed over Wi-Fi

- Signed staging build 131 from `cf55042` is in `work/preview131/vantahome.app`.
  All 10 packaging tests passed. Verified the signature, paired phone coverage,
  staging identity, bundled scene hash (`8e84e577029d` prefix) and restored
  release metadata. The signing profile expires December 23 at 05:58 UTC.
- Updated Preview 130 in place over Wi-Fi. The iPhone reported 131 and the
  same app process was running 18 seconds after launch. Receipt in
  `work/preview131-installed-receipt.json`. Floor plan visual inspection and
  live home switching remain pending. No production or hosted data changes.

## December 16 — Tall kitchen and laundry appliances in Preview 131

- The fitted refrigerator and stacked machines in Floor Plan and placement
  now top out at 770 mm under the 780 mm wall cut. Keep the plan readouts,
  drum centres and hotspot anchors together in `scene/planSection.ts`.
  Device records, placement footprints and full-height Immersive views are unchanged.
- Checked 2,310 scene tests, four browser sizes and matching before/after
  Immersive captures. Web and offline builds completed. Local comparisons
  are in `work/appliance-section.aRbhC9`. Phone verification remains pending.

## December 16 — Both corridors and upstairs landing in Preview 131

- A101 and A102 review corrected the two north suite entrances, closet returns,
  independent hall linen storage and door swings. The northeast bedroom floor
  now reaches its south wall. Keep D05 as a fixed panel. See
  [room door geometry](ROOM_DOOR_CONTROLS.md) for the rendered stops and
  original asset coordinates. Keep the 780 mm cut and the 27 door identities.
- Full and cutaway renders, room-only access, 21 sampled positions for each
  door and four browser sizes checked. Captures in `work/all-storage.5RxSDM`.

## December 16 — Southeast corridor and wardrobe in Preview 131

- Ground plan A101 separates dining storage (D09) from Bedroom 4's folding
  wardrobe (D12). The shared Three.js views now complete the corridor wall,
  separate both recesses and clear the D14/D15 jambs. Keep the 780 mm cut,
  original door anchors and isolated-room boundaries. The corrections act on
  exported mesh copies. Recheck the measured ends if the GLBs change.
- All 2,294 scene tests passed. Web and offline scenes rebuilt. Inspected
  the four doors open in a browser, the suite and dining close-ups and the
  isolated floor plan. Local captures are in `work/corridor.W09zzK`.

## December 16 — Switch home and keep local scenes and routines

- In Preview 131, Account → Switch home appears for two or
  more current memberships on the same sign-in. The list uses the verified
  person's memberships and home names. Selecting a home requests that exact
  registry and fresh permissions. Closing the sheet cancels a pending switch.
- The existing account cache keeps separate scenes, rules and flows per home
  on this device. An authorized switch publishes the new home in one update.
  It retains personal preferences and leaves playback, previous device readings
  and in-flight routine edits behind. Removed memberships pause saved schedules.
  Only the active home runs foreground routines. No household definition sync.
- All 5,331 app tests passed across 342 suites, including the opt-in voice
  benchmark. TypeScript, version and auth redirect checks passed. The full
  run logged React act warnings for artwork and card pages and Expo Go
  notification warnings. See `work/homes131.3S1R8i/finalSuite.log`.
- Verified the account sheet with synthetic data at 320 × 568, 375 × 667,
  440 × 956, 820 × 1180 and 1180 × 820. The offline harness and screenshots
  are in `work/account-switch-ui.7rWLJ4`. Live two-home acceptance is pending.

## December 16 — Preview 130 brings signed-in routines into full controls

- Signed staging Preview 130 from `0386413` is at `work/preview130/vantahome.app`.
  Verified the signature, phone coverage, routine UI in both bundles,
  staging identity, absence of Lab assets, property hash and restored production
  metadata. The profile expires December 23 at 05:58 UTC. Updated the iPhone
  from Preview 125 over Wi-Fi on December 16. Apple confirmed build 130 and the same
  process after 16 seconds. See `work/preview130-installed-receipt.json`.
  The user confirmed the Owner/Admin clock and New action on iPhone and saw
  the Living room pendant change at the scheduled time. The iPhone pause
  check is pending. No database changes or production deployment were needed.
- Home → a modeled device → Full controls → clock and Devices → the same
  device → clock open one scoped workspace. Back returns to the same device.
  The main Routines collection uses the same editor and local save checks.
- Only unambiguous, visible simulation bindings receive a shortcut. Recheck
  household identity, routine rights, device grants and nested scene actions at
  save and execution. Drafts close on revocation, room moves or session changes.
  Reminders use monitor power, never a simulated hazard or sensor threshold.
  No scheduled entry or supply controls. Hands-free wake pauses during editing.
- Preview 130 retains definitions after reopening or signing back in to the
  same home. It predates the multi-home retention change above. Do not test
  a second household with this build if the first has definitions to keep.
  No hub, hardware, deployment or production change.
- The foreground executor waits for a confirmed save, reads the current
  simulation and writes through its normal queue. Confirmed shared simulation
  changes may be visible to other authorized people. Property time applies.
  No catch-up for missed minutes when the app is closed.
- 7,778 checks passed (5,291 app, 2,291 scene, 127 bridge, 69 scripts).
  Five browser viewports from 320 × 568 to 1180 × 820 passed list, editor,
  saving, pause, reload, removal and return from Home and Devices. In a
  separate browser clock test, saving left the pendant at 70%. At 19:00
  property time the simulator changed it to 30%. Browser tests used
  offline demo data and blocked external weather.
  The signed-in flow was tested with isolated membership and storage fixtures.
  Follow-up checks passed in 13 suites (266 tests) with TypeScript. These
  cover cancelling edits, blocking voice interruptions, revoking Member access,
  larger text, and gate alerts including mute and queued-notification suppression.
  Exiting a device routine permits wake listening to be enabled again. It does
  not automatically restart the prior microphone session.
  Physical delivery of OS notifications remains unverified.
- A separate simulation test restored a paused pendant routine from account
  storage and skipped the next scheduled minute in Jamaica. After an explicit
  resume, the next day's run set brightness to 30% exactly once. All 75 focused
  tests and TypeScript passed.
- Vite 7.3.8 (f89de21) resolved the build-tool audit failure. Lockfile
  dry run, dependency checks and tracked-file/history secret scan passed.

## December 16 — Preview 129 verifies the Lab and room controls

- Signed Preview 129 from `fc60c8e` is ready at `work/preview129/vantahome.app`.
  Staging settings, signature, profile coverage, a single unchanged property
  document and absence of Lab assets were verified. The profile expires
  December 23 at 05:58 UTC. Installation remains deferred. Preview 125 is
  the last confirmed physical install.

- Restored the standalone Lab's foreground gate and energy clock,
  power confirmation and simulated incident recovery. Neither household sync
  nor the placement editor is mounted in Lab.
- Room quick controls close after a device move, lost access or session change.
  Both legacy device editing and local removal require a current Owner or
  Admin. Members with routine access retain the device-specific shortcut.
- A direct web export after a staging build reused staging sign-in in demo
  mode. Metro now separates transformed modules by project and public settings.
  Demo → staging → demo without clearing the cache matched the corresponding
  standalone web bundles byte for byte. Keep using `npm run build` for release.
- 7,707 tests passed across app, scene, bridge and script suites. Dependency
  and secret scans passed. Browser checks covered 105 dashboard and saved
  light steps at five viewport sizes, 27 staging access and property steps,
  and 12 standalone Lab steps including alarm recovery. One earlier local
  reload timed out during parallel builds. All five repeat reloads succeeded.
  Weather requests were deliberately blocked in the isolated browser runs.

## December 16 — Preview 128 separates VantaHome Lab and simplifies navigation

- The signed staging build from `dcf73c4` is in the sibling
  `work/preview128/vantahome.app`. Its verification receipt and source tree are
  alongside it. Installation is deferred. Preview 125 is the last confirmed
  physical install. Recheck the target and signature before installation.
  The current profile expires December 23 at 05:58 UTC.
- The signed app went from 156,673,954 to 102,926,749 raw bytes (34.3% smaller).
  Its single 32,770,883-byte property document matched the current manifest.
  The previous preview, all authored models and the editable Lab sources remain.
- Home, Devices, Scenes and Routines each use one main entry. More has nine
  secondary destinations before permission filtering. Retired unused intro,
  alternate home, whole-home room mode and standalone presentation branches.
  Settings opens the existing Feel and Integrations views. Bridge opens
  Connection. The profile keeps Security and sign-out. Preserve access guards,
  direct camera and notification routes, real device fallbacks and editor outcomes.
- Lab uses a separate Expo workspace, app identifier and public directory.
  Start with `npm run lab:web` on port 5190. The old public switch is inert.
  Normal builds never import Filament, Worklets Core or loose model copies.
  Native Lab controls exclude household routines and the placement editor.
- Full local verification passed 7,692 tests including the voice benchmark.
  Dependency and secret scans passed. A clean install and web build with the
  old flag enabled excluded Lab. Browser checks passed 54 navigation steps,
  27 access and property checks and nine Lab checks across three viewport sizes.
  Both apps exported iOS, Android and web bundles. The Lab iOS simulator build
  launched its Three.js bedroom. This does not verify Filament performance or
  physical device behavior. No backend or production release changes.

## December 16 — Preview 127 packaged for later installation

- Signed the staging Release from `def6870` with the dependency updates and
  cinematic entrance. The user deferred installation. Preview 125 remains
  the last confirmed phone install. No phone or backend changes.
- Saved a verified copy at `work/preview127/vantahome.app` in the sibling
  work folder. Its profile covers the previous test phone and expires at
  2026-12-23 05:58:52 UTC. Recheck signing and the target before installation.
  Rebuild with fresh signing if needed. The local receipt is `verification.json`.
- The online audit, release assets and 10 packaging tests passed. Verified
  the saved signature, preview identity, staging settings, both media sets,
  and the 32,771,065-byte property against its manifest. Production metadata
  and both dependency lockfiles matched their pre-build hashes.

## December 16 — dependency security after Preview 126

- On Node 22.22.3 and npm 10.9.8 the full registry audit went from 50
  findings to 42 after the urgent fixes, then to zero. The production-only
  audit and a fresh locked install also returned zero. The gate requires
  a complete online result with no advisory exemptions. See
  [dependency security](DEPENDENCY_SECURITY.md) for the build adapters.
- Expo SDK 54 and React Native 0.81.5 remain in place. The SDK check,
  iOS locked pod install, app and edge type checks, and release checks
  passed. The full run passed 5,186 app tests, 2,288 scene tests, 127
  bridge tests, 64 script tests and 46 installed dependency tests. Retired
  tests covered the removed advisory exceptions.
- The clean install exported web and both mobile platforms. The property
  bundle matches the previous SHA-256. The staging web export passed 27
  browser checks on phone, portrait tablet and landscape tablet. Use
  `npm run build` for web exports. It clears Metro's cache after we saw
  a previous unconfigured build reused with staging settings. Local evidence is in the sibling
  `work/security126/` folder. No signed build, phone install or deployment.

## December 16 — cleanup after packaging Preview 126

- Removed unused dashboard components, redundant styles, type shims, obsolete
  test helpers and four unreferenced animations. Retained the physical-device
  screens, renderer lab and cinematic entrance. Android shares the approved
  icon. Keep the site layout in `packages/home-scene/src/site-layout.json`.
  Development and web builds serve that file at the existing model URL.
- Updated stale native test fixtures and navigation paths. All 5,206 app tests
  including the voice benchmark, 2,288 scene tests, 127 bridge tests and 64
  script tests passed. The 21 browser comparisons found no layout changes
  across phone and both tablet orientations. Type checks, release checks,
  scene builds and Expo web export passed. The following dependency pass
  resolved the audit. Evidence is in the sibling `work/cleanup126/` folder.
- The rebuilt local property bundle is 32,771,065 bytes. The signed Preview
  126 predates cleanup. No installation, deployment or home data change.

## December 16 — Preview 126 cinematic account entrance

- [VantaHome Arrival](CINEMATIC_ACCESS_EXPERIENCE.md) now uses a fictional
  twilight gate through sign-in, recovery, invitations and ownership review.
  A verified manual home admission can open the gate while 3D loads. It has
  no control of either property gate. Keep the matching media exports together.
- Ownership stays under authenticated Household management. The server can ask
  for recent password authentication and an enrolled authenticator code. The
  transfer panel rechecks the original account and refreshes the exact review
  before a new confirmation. No live transfer, provider change or migration.
- Packaged and verified signed Preview 126. The native bundle contains
  both posters and the silent film (2,113,321 bytes total). The 32,787,911-byte
  property matches the previous scene hash. Production metadata was restored.
  No phone installation. Preview 125 was the last confirmed install.
- 684 tests across 49 suites, TypeScript and the local phone/tablet browser
  checks passed. Browser checks used fixtures and the staging app with no
  real credential submission. Hosted transfer and physical acceptance remain
  open. See the local work folder under `arrival126/` for receipts and artwork.

## December 16 — Preview 125 restores the original driveway

- The user chose to remove the new pedestrian pathway. The right-hand gate
  opens directly onto the original inlaid driveway. Its perimeter lights
  are restored and the sliding gate rail ends at the shared pier.
- Both gates retain their separate permissions and positions. Staging remains
  on migration 032. No data changes were required for this revision.
- Verified 2,288 scene tests, 241 focused native tests, eight packaging tests,
  TypeScript, secret scan, daylight and night renders and four browser sizes.
  Browser reload preserved a 45% pedestrian opening with the vehicle gate closed.
- Installed signed Preview 125 over Wi-Fi and verified the on-device version.
  Launch succeeded after unlock. The same process was running at 4 and 20 seconds.
  The phone cache matched the signed scene with the pedestrian leaf and no added
  walkway. See preview125-installed-receipt.json in the work folder.

## December 16 — Preview 124 pedestrian entrance installed over Wi-Fi

- Facing the house from the road, the new 1.24 m opening is on the right.
  The 4.50 m vehicle slider, dressed piers and swinging gate share the original
  6.62 m frontage. The property, solar pole and 780 mm plan cut stay in place.
  The original limestone walk was removed in Preview 125.
- Grounds & entry → Gate view → walking-person marker. The cedar leaf has its
  own Open, Close and position controls. Only the vehicle slider participates
  in the cinematic arrival and gate timer. The pedestrian gate starts closed
  in upgraded saves and follows existing exterior door permissions.
- Staging migration 032 upgraded the one prepared simulation to catalog 4
  (136 devices). Verified one new gate, no prior device or membership changes,
  no shared homes and no physical state or command changes. Production untouched.
- All 2,290 scene tests, 241 focused native tests, 1,046 local database checks,
  eight packaging tests and TypeScript passed. Verified independent motion and
  restricted access on 320 × 640, 440 × 956, 820 × 1180 and 1180 × 820 browsers.
  Six unrelated native suites also failed on 8b70e13 with the same errors.
- Signed staging Preview 124 installed and launched over Wi-Fi. The same process
  ran at 4 and 20 seconds. The phone cache matched the entire signed scene.
  See preview124-installed-receipt.json in the work folder.

## December 16 — Preview 123 floor plan walls installed over Wi-Fi

- Retain the 780 mm cut on both furnished plans. Matched full-height studies
  obscured the dining area, bathrooms and gym. Immersive and exterior views
  keep their full heights. The comparison is a design study only.
- The plan now has capped wall runs, closed corner gaps, framed windows and
  a shorter front door and primary blind. High wall equipment is omitted
  from the cut. Its markers remain operable on the wall line.
- Single-room plans rebuild plain wall segments from the assigned perimeter.
  The kitchen and dining area share an L-shaped footprint. Access and device
  grants, model coordinates and saved simulation state are unchanged.
- Verified the embedded scene build, 2,275 scene tests, eight packaging tests,
  type checks and five browser sizes from 320 × 640 to 1180 × 820, including
  portrait tablet.
- Installed signed Preview 123 from `39858a0` over Wi-Fi on the paired iPhone.
  Verified the embedded scene and native cache key match, the staging build
  number is 123 and the same process was running at 4 and 20 seconds.
  Physical visual checks are pending. See `preview123-installed-receipt.json`
  in the work folder.

## December 15 — Preview 122 bedroom windows and smart curtains

- Each suite has its own Smart curtains control. The primary, northwest,
  southwest and upper guest suites each have two windows and paired tracks.
  The northeast and southeast suites each have one window. Each of the ten
  awning windows has a separate position. The primary blind remains independent.
- Select a bedroom, then Immersive and Window or Window 1 / Window 2. The
  visible track shares the suite motor. The console has 25%, 50%, 75% presets
  and 5% steps. Voice resolves curtains and drapes independently of blinds.
  Bedroom window commands require the on-screen opening controls.
- The 3D scene uses one pleated mesh per suite and at most three instanced
  sash batches. Reduced motion settles immediately. Restricted views retain
  existing scope and do not inherit permissions from the architecture.
- Migration 031 applied to staging only. Verified one prepared home, 16 new
  simulation fixtures and a catalog of 135. Existing devices, membership,
  shared states, physical records and commands stayed unchanged. No shared
  simulation was active. Local SQL verifies shared upgrades and 167-device limit.
- All ten views passed at five sizes. In a browser demo, an actual 119-device
  manifest upgraded and kept curtains at 45%, the primary blind at 37%, left
  window closed and right window open across reloads. See the treatments
  logs in the work folder. All 31 migrations passed 1,023 checks locally.
- Signed Preview 122 installed over Wi-Fi. Verified build number, bundled
  scene, signature and launch on the paired iPhone after 4 and 20 seconds.
  The user confirmed paired curtains at Half, with the right window opening
  independently and the left window and blind unchanged. The final runs passed
  2,263 scene tests, 1,591 native tests and eight packaging tests, plus types
  and the tracked-file and history secret scan.
  Production settings were restored. See preview122-verification.json,
  preview122-installed-app.json and preview122-processcheck.log in work.

## December 15 — Preview 121 installed over Wi-Fi

- The paired iPhone 16 Pro Max on iOS 27.2.1 had Preview 118. Preview 120
  installed but UIKit stopped it before React started. Xcode 27.3 requires
  [scene-based startup on iOS 27](https://developer.apple.com/documentation/uikit/transitioning-to-the-uikit-scene-based-life-cycle).
  Preview 121 moves the single React window into VantaHomeSceneDelegate,
  preserves the Expo subscriber callbacks and forwards initial and warm links.
  Keep the delegate and matching scene manifest together in native upgrades.
- Strict signature, staging identity, scene delegate and the exact Seaview
  scene from the entry below passed verification. All ten iOS packaging tests
  passed. The phone reported 1.0.0 (121) after the in-place wireless update.
  The same process survived repeated checks and the user confirmed Home loads
  the upgraded property. The profile expires December 23 at 05:58:52 UTC.
- Receipts in `work/preview121-{verification,install,installed-app,launch}.json`
  and `work/preview121-processcheck.log`. The packaging receipt predates install.
  The older build entries below are historical. Detailed room and controller
  checks remain separate from startup acceptance. Staging simulation only.

## Seaview stair, galleries and terraces — December 15 / browser built, phone pending

- In Immersive, Living room adds Arrival, Stairs, Turn, Hall and Gallery.
  Kitchen & dining has a Kitchen / Dining / Loggia menu. Family room adds
  Landing, Hall, Balcony and Terrace. Primary suite adds Breakfast and the
  exercise room adds Deck. The 12 new angles require interior layout access.
  Revoking layout access restores the assigned plan or permitted overview.
  Door markers still require their own device grants.
- The two flights share a 16-riser stair and a half landing. The gallery
  lights use the living and family circuits. Outdoor fittings use the grounds
  circuit. One existing fill moves for close-ups, keeping the six-light budget.
  The outdoor horizon is an artistic interpretation driven by light and
  weather. No surveyed terrain, device definitions or permissions changed.
- Browser preview `http://127.0.0.1:5188/` serves the 32,759,281-byte offline
  scene, SHA-256 `c4c81579a587ae17dbe37c5a0d20581467d7e4f633d26b59df9881fd2d190ae1`.
  The web and offline builds, both type checks, 2,218 scene tests and eight
  packaging checks passed. Coverage includes stair and door clearance, cache
  reuse, fixture states and scope. See `work/passage-quality-final.log`,
  `work/passage-verified.log`, `work/passage-scope.log` and `work/passage-layout.log`.
  All 12 lenses fit five phone and tablet sizes. Seaview-Galleries includes
  a 20-second walkthrough and before, daylight and evening comparisons.
  No iOS install.

## Seaview family room, exercise room and laundry — December 15 / browser built, phone pending

- The family room has Cinema, Lounge and Library views. The exercise room has
  Studio, Strength and Cardio. Upstairs the shared opening keeps both rooms
  furnished while switching views. The laundry has Stack and Linen. Its first
  view uses the kitchen passage for a full-height view of the two machines.
  These viewpoints require layout access. Room-only views and placement use
  the assigned room only. The original device IDs, grants and controls remain.
- The studio mirror projects a neutral 12,990-byte view of the model. Its
  reflection shifts with the camera and does not indicate live device state.
  The two laundry loads turn independently with their authorized simulations.
  Pause, hidden-page and reduced-motion handling keep the drums still.
- The browser preview at `http://127.0.0.1:5188/` served the new 32,728,265-byte
  embedded scene, SHA-256 `f8a2a50cf743a24f0d1c85ee7d5703dd16b584af5c7e1002dc7ff4e8b1dc1484`.
  Both type checks, the web and offline builds, 2,209 scene tests and eight
  packaging checks passed. The embedded simulation covered eight lenses at
  five sizes, keyboard navigation, marker visibility, TV and lighting controls,
  both appliance controls, plan returns and a washer-only grant. Motion and
  gallery checks passed. See `work/retreat-native-final.log` and
  `work/retreat-activity.log`. No signed phone install in this pass.

## Seaview guest suites — December 15 / browser built, phone pending

- All five remaining bedrooms and six bathrooms use fitted interiors. The
  northwest, northeast, southwest, southeast and upper guest suites pair with
  baths 1, 2, 3, 4 and 6 respectively. Bath 7 is shared and has no bedroom
  link. Bath 5 remains the primary spa. Room names and device IDs are unchanged.
- There are 22 new immersive viewpoints. Bedroom and bathroom navigation
  uses the existing room grants. Only the current guest suite is built in
  immersive mode. Floor plans include low furnishings throughout the floor.
  Placement and restricted views stay in the assigned room. The six mirrors
  project neutral empty-room renders from one 8,214-byte image. Reflections
  respond to the viewing angle and do not report device or door state.
- The full browser preview at `http://127.0.0.1:5188/` served 32,683,849 bytes
  for the embedded scene, SHA-256 `97657066977ed66d01caa90ad93f094a9f2f90e30a71b82dc974caae90a6f83b`.
  Host and scene type checks, 2,204 scene tests and 8 packaging tests passed.
  Browser checks covered all 22 views on a large phone, four representative
  views on two smaller phones and both tablet orientations, the marker toggle,
  keyboard selection, both bedside controls, a bathroom light, plan return and
  one-lamp isolation. See `work/guest-native-final.log` and
  `work/guest-final-tests.log`. Simulation only.
  No deployment or signed phone installation.

## Seaview primary suite — December 15 / browser built, phone pending

- Upper-floor plan, placement and immersive views share the new bedroom and spa.
  The dressing room requires furnished layout access. Only the active floor
  gets new furnishings. The plan removes overhead shells but keeps their
  controls. The bedroom circuit lights the dressing gallery. The spa and
  bedside lamps retain independent control.
- The immersive picker links Bedroom, Lounge, Vanity, Wardrobe, Bath and Shower.
  Switching to and from the spa uses normal room navigation. Mirrors sample
  neutral room renders from the bundled 32 KB atlas, so they do not duplicate
  the live scene or show live state. No additional lights or network requests.
- The full browser preview at `http://127.0.0.1:5188/` served 32,643,779 bytes
  for the embedded scene, SHA-256 `b285139beb9e10479b4c783d986e8848d3d26ba605079a9aa57a22b126a6c3cc`.
  Host and scene type checks, 2,199 scene tests and 8 packaging tests passed.
  Browser checks covered six views across five phone/tablet layouts, five
  quick controls, keyboard selection, plan return and revoking layout access
  down to one bedside lamp. See `work/suite-native2.log`, `work/suite-tests.log`
  and `work/suite-controls-final.log`. No signed device build or deployment.

## Seaview living room, kitchen and dining — December 15 / browser built, phone pending

- The Three.js ground plan, immersive rooms and device placement editor share
  the fitted furniture in `scene/interiorRooms.ts`. Preserve the L-shaped
  kitchen footprint and the adjacent bedroom. The living speaker and hotspot
  now sit on the reeded panel beside the bedroom door. No device IDs changed.
- Kitchen and Dining are two viewpoints in the same authorized room. The eye
  hides markers locally. Viewpoints reset on room exit. Accent lighting follows
  the three existing authorized circuits. The placement editor stays unlit.
- The preview at `http://127.0.0.1:5188/` served the **32,568,621-byte** bundle
  with SHA-256 `41af2276f1d34642af5c94c39d99bbb565cffc37ab53867c92544e9b345850da`.
  Host and scene TypeScript, 2,192 scene tests and eight packaging tests passed.
  The packaged browser checks covered marker and viewpoint changes on three
  phone sizes and two tablet orientations, plus five quick controls and keyboard
  navigation. See `work/interior-native2.log`, `work/interior-controls-retry.log`
  and `work/interior-final-tests.log`. Physical phone performance is unmeasured.

## Seaview grounds — December 15 / browser built, phone pending

- The main scene and outdoor placement share the same inlaid drive, limestone
  boundary, bronze-trimmed cedar gate, eight planting beds and six palms. Keep
  the original gate carriage, track, wheels and P06 clearance pass. The neutral
  placement view has a stationary, unlit gate. Gate view frames the name wall
  and both piers. The default property camera and floor plans are unchanged.
- Gate, sign, wall and drive accents use the authorized Arrival path lighting
  state. The four solar poles keep their own behavior. The new vegetation uses
  the existing wind and reduced-motion controls. This is a visual simulation.
- `http://127.0.0.1:5188/` served the verified **32,534,481-byte** offline scene
  with SHA-256 `c4766c159eabd623fef478695a50843cbca8df0ad929169c6c46f2fae19e4a9d`.
  Both TypeScript checks, 2,189 scene tests in 181 files and eight packaging
  tests passed. The browser covered gate motion, dimming, restricted access,
  three packaged phone/tablet layouts and P06 energy updates. See the
  `work/estate-*.log` checks and `work/estate-gate-view-*.png` captures.
- The daytime overview went from 634 draws and 694,100 triangles to 644
  and 748,074 including shadows on the same browser. Phone performance and
  installation remain pending.

## House exterior — December 15 / browser built, phone pending

- Three.js adds the new cladding, window frames, hip tiles, terrace finishes and
  foundation planting to a clone of the complete exterior. Keep the original
  house footprint, floor plans and compact P06 overview scale. Outdoor placement
  uses a closed, unlit version. Treat these finishes as a visual concept.
- Arrival path lighting controls the facade in simulation. Dim, power off or
  lose permission and the light washes follow. The front door and kitchen sash
  use opaque infills in the tour and when their interactive fixtures are absent.
- The earlier house-only build served the offline scene
  (**32,512,687 bytes**, SHA-256
  `433f79b7e6d2d3cb3904649d708264e4efb21584a67f8a835d1b8990626e45ca`).
  2,172 scene tests in 177 files, both TypeScript checks, eight packaging
  checks and the secret scan passed. Browser checks covered three packaged
  layouts, door and window movement, path dimming, access changes, returning
  from a floor plan, the tour and day/night views. See `work/facade-*.log`
  and `work/house-finished.log`. No physical installation.
- In the same desktop overview capture, the new exterior took 634 draws and
  694,100 triangles including shadows, up from 612 and 651,306. Check on a
  physical phone before treating that increase as performance-neutral.

## P06 pavilion in 3D Home — December 15 / browser built, phone pending

- The [immersive pavilion](ENERGY_PAVILION_FLOW.md) follows the P06 single-roof
  concept in Three.js, including the property and placement previews. Use All,
  Power, Water, Backup or Roof. The eye hides markers. Inspecting the cutaway
  never changes the shutter, device settings or energy simulation.
- The property view, tour and placement preview show a compact pavilion at
  72% scale. Keep the interactive inspection, paths and P06 drawings at full
  scale. The overview cannot be used to measure physical clearances.
- The earlier pavilion build matched the browser at **32,488,195 bytes**, SHA-256
  `75162dba47d4d94e60b82f76c5e24bb18edf96aaf9bdc08c40f258395369d6ad`.
- 2,163 scene tests in 173 files, host and scene TypeScript and eight packaging
  tests passed. Five views at nine sizes, three packaged browser profiles,
  energy changes, restricted access, interrupted navigation and reduced motion
  passed. See `work/scale-*.log` and `work/p06-*.log`. No physical install.

## Pavilion room energy strip — December 15

- The readings use the full strip with a hidden scrollbar and no pause button.
  Automatic scrolling pauses on touch, hover and keyboard focus. Swiping and
  keyboard scrolling remain available. Reduced motion keeps the strip still.
- 24 focused tests, TypeScript, the offline build and eight packaging checks pass.
  Six browser sizes verified the full-width strip, hidden scrollbar, absent toggle,
  automatic movement where visible, and no page overflow. Hover and reduced-motion
  keyboard scrolling also passed. Evidence is in `work/pavilion-strip-cleanup-*`.

## Energy source tracking — December 13 / browser built, phone pending

- Added **Home energy controller → Full controls → Sources** with Home supply,
  Stored energy and Accounting views on native and embedded consoles. Solar share
  counts direct solar plus solar-origin battery delivery divided by all supplied
  energy, including unknown origin. Charging is not double-counted as consumption.
- Existing battery charge starts unknown; legacy counters establish a prospective
  baseline without resetting the home. Stored origins use proportional mixing.
  Imports, generator contribution, curtailment and unserved demand remain separate;
  losses are explicitly unmodeled. The 99% annual goal is not an annual result.
- Ledger is versioned, validated and saved with the existing scoped runtime.
  Forecasts/inspection cannot write it, frames cannot forge host totals, restricted
  views receive no property-wide ledger, and shared energy remains paused.
- Verification: **450 app tests across 23 suites**, eight packaging checks,
  root/scene TypeScript and secret checks pass. An independent 20,000-step
  mixed-source probe retained conservation and parsed each serialized runtime.
  Native-sheet and standalone browser checks pass six sizes each and all three
  source views with 44pt targets and no page scrolling. Standalone cold reload
  retains the ledger. The packaged frame passes phone/tablet inspection, zero-write
  tab changes, read-only command denial and immediate history revocation. Physical
  iPhone acceptance remains pending.
- Offline scene rebuilt: **32,461,708 bytes**, SHA-256
  `9c20170b2213f555aeb96130467b0772be6e7849f3f26747743a6afefbf84143`.
  The complete app at `http://127.0.0.1:5188/` serves this exact scene.
  No signed iPhone build/install, real equipment or production changes.
- Evidence: cached `work/energy-origin-*` logs, screenshots and receipts.
  [Accounting method and limits](ENERGY_SOURCE_ACCOUNTING.md). Next: physical
  readability/pause/reopen acceptance; annual weather/load/loss modeling and
  coordinated shared-energy authority remain separate future work.

## Energy continuity repairs — December 12 / browser built, phone pending

- Completed E1/E2 capacity-aware Auto generation, E3 grid-restoration continuity,
  and E4 shared source-loss review from the December 11 audit. Generator dispatch
  uses usable supply, a three-second demand trigger and five-second stable handoff;
  recovered backup loads are no longer dropped during grid qualification.
- Console/quick/voice/scene source commands review affected supply before writes.
  Confirmation rechecks current grants/impact; cancel, expiry, scope change and
  stale actions cannot replay. Scenes save receipts only after an accepted run.
  Legacy demo catalog source-off is reverted and routed to full controls.
- Native warnings use platform alerts above existing sheets; web uses the purple
  review. Native copy avoids private room names; stale OS alerts may remain until
  dismissed but cannot execute. Voice explains Auto manual-release semantics and
  cancels an earlier pending review when a new explicit command arrives.
- Verification: **519 app tests across 24 suites**, eight packaging checks,
  root/scene TypeScript, 12 responsive browser profiles (six each scene/native-web),
  actual packaged battery-console approval transport, and the 12 original model
  probes. Includes settings retention, cancel/reopen, raw/stale host rejection,
  permissions, scene atomicity, fuel failure and repeated grid transitions.
- Offline scene rebuilt: **32,449,380 bytes**, SHA-256
  `e88a52b5109d6432978256c54675fe32f6c07c9e00141d9fbfb39b544aed4c85`.
  HTTP hash matches the complete app at `http://127.0.0.1:5188/`.
  This does not install an iPhone update. No signed app built or installed here;
  physical warning presentation/transition/heat acceptance remains pending.
- Cache evidence: `work/energy-repair-{scene,native}-final.log`,
  `energy-continuity-{after.json,browser.json,build.log,packaging.log,served.json}`,
  `energy-review-{native-browser.json,embedded.json}` and native alert tests.
  [Audit and implementation details](ENERGY_SOURCE_TRANSITION_AUDIT.md).
- All capacities/timings remain illustrative. Initial startup with no bridging
  source, deliberate last-source stop and fuel exhaustion still lose simulated
  supply. Shared energy authority, real adapters and electrical commissioning
  remain separate deferred work; no real equipment or production was changed.

## Pavilion immersive refinement — December 11 / browser scene built

- Refined the approved reference layout: aligned battery mounting spine, layered
  inverter and generator panels, compact plumbing board, larger floor slabs,
  cable saddles and shallow terrace channels. Moved the inverter presentation
  left to clear a dedicated three-lane output riser; device identities/settings
  and the property's position/orientation are unchanged.
- Source routes terminate at distinct bus ports; output paths stay parallel until
  the terrace. Restrained currents travel at consistent distance-based speed.
  Small 30px markers retain 44px targets only in pavilion immersive mode; other
  rooms keep their existing presentation. Camera framing clears the floor readout.
- 98 focused tests, root/scene types, eight packaging checks, six responsive
  browser profiles and three packaged profiles pass. Verified shutter/light state,
  reopen, inspection, grants/revocation, idle/shared pause and reduced motion.
- Latest offline scene: 32,443,704 bytes / SHA-256
  `40dc391f0b1b0c452206d8170e2543cdebe9daf877f47af1bf6b37b126b48c9a`.
  Full app remains at `http://127.0.0.1:5188/`; no signed iPhone build/install.
  Evidence: cached `work/pavilion-refinement-*`; details in
  [pavilion flow](ENERGY_PAVILION_FLOW.md). Physical acceptance remains pending.

## Complete browser preview — December 11

- The complete Expo app is at `http://127.0.0.1:5188/`, running in watch mode
  from this checkout with the existing public staging configuration. Recheck the
  server before reusing this address. `http://127.0.0.1:5190/` is the standalone
  scene preview, not the complete app; the earlier link caused version confusion.
- The full app's sign-in screen was observed in the in-app browser. No account
  credentials were entered or browser data cleared. The authenticated dashboard
  has not been checked in this browser session.
- HTTP checks verified that `/home-scene/embedded.html` exactly matches the latest
  local scene from `ee78233`, including the pavilion and material-update markers:
  32,439,399 bytes / SHA-256 `69bf0a2ec9d470be89b0d4e3617752cf91592d8c254828bfd986e5de6a7d76e8`.
  Cached receipt/log: `work/full-app-browser-latest-verification.json` and
  `work/full-app-browser-latest.log` under `/Users/nick007/Library/Caches/VantaHome`.
- This was a browser preview correction only. No iPhone build/install, account
  reset, production change or application version-number change was made.

## Energy Pavilion drawings — December 15 / private coordination issue

The [P06 drawing record](PROPERTY_ELECTRICAL_SYSTEM_PLAN.md#energy-pavilion-coordination-drawings-p06)
locates the private package. A-102 and A-103 show a single solar roof over
a level floor and a smaller standby bay. The generator retains a separate
support, side screen and open front and rear. S-003 compares the clearances
with one supplier example. Confirm model acceptance, air paths, exhaust and
solar access before final design. The house, septic tank and field at B are
still concept positions. The app now shows the P06 pavilion. The source plan, house and
septic locations in the app and the physical system are unchanged.

## Earlier pavilion and property finishes — December 10 / pavilion superseded by P06

- Rebuilt the pavilion against the approved Higgsfield image: graphite canopy,
  three rounded battery cabinets, inverter, compact water station, side-mounted
  heater and separate slatted generator bay. Whole connected old model parts are
  removed without clipping the approach path. IDs/settings/permissions persist.
- New camera/hotspot placement follows the equipment; all eight controls remain
  reachable. Shutter motion, night lighting, isolated room grants and neutral
  layout-only presentation verified. Power routing keeps its existing authority.
- Physical wood/stone/plaster/metal/linen finishes now apply to the whole property
  outside tours too. More natural daylight; no new media/dependency/bloom pass.
  This is a material foundation, not complete photo-real remodelling of every room.
- 82 focused visual + 108 energy/access/UI tests, TypeScript, eight packaging tests,
  responsive browsers and packaged-scene checks pass. Final offline scene:
  32,439,399 bytes / SHA-256 `69bf0a2ec9d470be89b0d4e3617752cf91592d8c254828bfd986e5de6a7d76e8`. No new signed iPhone app/build/install in this task.
- Next: physical iPhone visual/heat acceptance and staged high-detail property
  asset work. Disabled Filament lab still uses original pavilion geometry.
  See [implementation, scope and evidence](ENERGY_PAVILION_FLOW.md).

## Energy Pavilion routing — December 10 / scene built, phone pending

- Higgsfield-inspired graphite cables, source-colored currents, reverse charging,
  floor strips and responsive room-consumption readout now appear in the Energy
  pavilion immersive view. Uses exact canonical load admission; no new clock,
  settings, assets or dependencies. Simulation only; the reference refit above
  subsequently revises the pavilion equipment presentation.
- Complete whole-home visibility is required. Paused/shared/location modes show
  no current, revocation removes readings, and proposals/tours hide the display.
  Reduced motion keeps static direction; hidden/covered scenes stop animation.
- 103 focused scene + 30 native controller tests, TypeScript, eight packaging
  tests and nine responsive browser profiles pass. Offline scene rebuilt at
  32,420,654 bytes (`cf5b9bbae00b…`), below 32 MiB. No new signed iPhone package or
  installation. See [design, evidence and acceptance](ENERGY_PAVILION_FLOW.md).
- Shared energy authority and real telemetry remain deferred. Preview 119 is
  still the latest packaged app; its old signing profile needs renewal before
  a later installation. Previous physical acceptance gaps remain unchanged.

## Device-change review — December 3 / Preview 119 built, not installed

- Added move/removal impact review, authorized **Needs review** scene/routine
  recovery and explicit repairs that preserve unchanged commands. Whole-home
  links follow device identity; room-scoped mismatches cannot run until repaired.
- Complete registry refreshes persist invalid routines paused; repairs never
  silently restart them. Delayed routines stop on definition changes, and stale
  editors cannot overwrite a newer pause. Permission-filtered directories never
  imply deletion. Visible light-only repair does not require camera access.
- Removal now uses a separate bounded review so the controller is not squeezed;
  its completion correctly closes after its own registry refresh.
- **461 tests / 33 suites**, types, secret scan and 15 responsive browser
  profiles pass. Preview **119** built; signing, staging identity, review markers
  and unchanged scene hash are verified. Older-save dashboard/control/reopen
  browser smoke also passes. Not installed; physical acceptance is
  pending. Signing expires December 4, 20:26:45 UTC; refresh for later installs. See
  [device-change review](DEVICE_CHANGE_REVIEW.md) for boundaries and acceptance.
- No backend, hardware, scene/routine sync or permission expansion. The ownership
  MFA completion gap and other explicit deferrals below remain separate work.

## Flow review — December 2 / recommendations only

- Reviewed current source and backlog; no app code, server, package or phone
  change. The review recommended the now-implemented device move/removal flow:
  deleting a referenced device previously hid the whole scene; moving one could
  leave a room-labeled scene targeting its new room. Keep existing access guards.
- Ownership transfer has a conditional MFA completion gap: the server requires
  verification for enrolled factors, but the app has no inline challenge flow.
  Add same-account reauthentication plus fresh review before promising that path.
- Record release-wide older-save checks and recovery improvements as proposals;
  definition sync/new-phone continuity, cinematic arrival and hub authority remain
  separately scoped/deferred. See the [dated flow review](IMPLEMENTATION_BACKLOG.md#flow-review--december-2-source-findings-and-next-choices).
- 28 existing scene-scope/routine-access/ownership tests pass. This source review
  does not establish physical acceptance. The user separately confirmed the
  Preview 118 dashboard works on iPhone December 2. Door interaction and saved-
  setting checks remain pending. Last verified installation remains November 28.

## Saved-home upgrade correction — November 28 / Preview 118 installed

- Physical acceptance of Preview 117 found the dashboard stuck at **Preparing
  your rooms**. The persisted-snapshot migration allowed the two earlier gas
  fixtures but omitted the 27 newly authored doors, so a valid Preview 116
  92-device cache was rejected as corrupt and no initial scene state arrived.
  The cache was retained; no user data was cleared or overwritten during diagnosis.
- Stored migration now adds only those known new doors, closed, alongside the
  existing gas upgrade. Existing settings, placements, energy runtime and scene
  restoration receipts survive. Missing original fixtures/placed state, invalid
  values and incomplete live snapshots remain rejected; no access grants change.
- **27 shared protocol/migration tests and 84 native persistence/session/access
  tests**, application types and scene build pass. Explicit fixtures cover actual
  92-device and pre-gas 90-device saves, Owner/demo startup, receipt preservation
  and cold reopen. The prior test created today's catalog then removed only gas
  IDs; it did not cover a genuine pre-door save. Future catalog additions must
  test saved snapshots from the prior released catalog before installation.
- Actual Expo/browser upgrade seeded from the committed Preview 116 catalog
  passes dashboard readiness, retained blinds, a new door command/save and cold
  reopen with zero application errors. No customer cache was read or reset.
- Preview **1.0.0 (118)** signed package, staging identity and exact scene verified:
  **32,404,526 bytes**, SHA-256 `a559c36b480affabd8841f30e0d581955679744c76117376f85275a5fe34190d`.
  Installed in place over USB and launched; Apple inventory confirms 118.
  Production metadata restored. Signing expires December 4 at 20:26:45 UTC.
  **Dashboard recovery accepted by the user on iPhone December 2:** the physical
  dashboard works. Door interaction, cross-view agreement and saved-setting
  retention remain separate pending checks. Receipts: `work/preview118-{verification,install,launch,installed-app}.json`.
  Logs use `work/room-door-upgrade-*` and `work/room-door-preview118-*`.

## Interactive room doors — November 28 / Preview 117 installed

- Added the 27 measured architectural doors to the existing entry controls:
  hinged room/bathroom doors, paired terrace doors and folding closets. Room
  assignment, independent position/settings, Home/Devices controls and reload
  persistence use the existing guarded simulation. Open passages remain open.
- Four instanced material batches at most, continuous opening/reversal, static
  reduced motion and floor-plan-height cutaways. Replaced only the original
  teak leaf batches. Corrected the Northeast suite hallway return that crossed
  its doorway; asset byte sizes, property placement and furnishings are unchanged.
- Interior simulation doors require ordinary room/device control. Six new exterior
  doors retain entry-security permission; existing front door/gate/physical rules
  remain. Shared architecture never exposes another room's live door position.
- Migration **030 deployed and reverified on staging only**. One prepared home
  upgraded to catalog version 2 / 119 authored devices. All prior devices, member
  grants, shared states and physical records preserved; no observations/commands
  created. Existing shared-home count is zero; local SQL fixtures exercise its
  additive upgrade and 151-device limit (119 authored + 32 placed).
- Checks: 2,028 scene tests in the broad run; final focused scene 74 and native
  152 tests; all 30 migrations / 1,015 SQL assertions; 12 asset checks; types and
  offline build. Actual browser: all 27 controls, six embedded layouts, 15 native
  console/layout cases, saved position, More/Back, 44px targets, no page overflow
  or browser errors. Live mesh samples confirm smooth reversal and stable meshes
  across ordinary access snapshots. Source sweep audit found no leaf intersections
  with the sampled architecture/furnishings; this is not physical hinge clearance.
- Preview **1.0.0 (117)** Release built and signed; staging configuration, both
  control surfaces and exact **32,404,526-byte** scene verified (`77d695b2f506…`).
  Production metadata restored. Signing expires **December 4, 2026 at 20:26:45 UTC**.
  Installed in place over **USB and launched November 28**. Apple app inventory
  confirms **1.0.0 (117)**, superseding 116. Package/signature/staging/scene checks
  were repeated immediately before installation. Physical acceptance found the
  saved-home loading regression documented above; 117 is not accepted. Receipts: `work/preview117-{verification,install,launch,installed-app}.json`,
  `work/room-door-staging.json`; evidence/logs: `work/room-door-*`.
- See [room-door implementation](ROOM_DOOR_CONTROLS.md) for source geometry,
  catalog/migration maintenance, limitations and the short iPhone acceptance flow.

## Coordinated energy simulation — November 27

- **Visual refinement complete:** shared vector miniature power map, correctly
  directed charging/supply arrows, read-only source inspection and named waiting
  loads. One lifecycle-aware decorative pulse; reduced motion remains static.
  Header/view controls share a row; ordinary phone/tablet profiles need no scroll,
  with the existing tiny-screen/large-text fallback retained.
- Focused refinement checks: 64 scene tests + 30 native tests, TypeScript/offline
  build, six embedded and 24 native console/profile checks, source inspection and
  outage/warm-up/motion cases. No energy physics, command authority or persistence
  changed. Preview 116 is now installed; physical acceptance remains pending.

- Implemented opt-in **Home energy controller → Power flow** linking solar,
  battery, JPS, generator and load priorities. Four consoles share instantaneous
  readings; deferred loads retain requested settings and dim/stop only in the
  display projection. Start/warm/run/cool, finite fuel/storage, reserve,
  curtailment and delayed/staged JPS restoration are explicit simulation states.
- Canonical optional runtime persists across Home/Devices/reopen. One foreground
  clock, no background catch-up; automatic property night works without Home
  mounted. Missing verified location pauses automatic energy. Full-home/source
  grants guard activation; scoped viewers receive no whole-property totals.
- Shared homes pause local energy; server energy authority remains future work.
  Existing gate lease and physical adapters are untouched. Demo capacities and
  samples are not installation ratings or a verified 99% solar result.
- 988 app integration tests and 1,925 scene tests passed in the broad run;
  subsequent focused checks add coverage for self-use defaults and short outages.
  TypeScript, offline scene build, six embedded flow profiles and 24 native
  console/profile browser checks pass. Source/cache evidence: `work/energy-*`.
  Preview **1.0.0 (116)** Release package, signing, staging, source markers and exact
  **32,379,326-byte** offline scene (`bcbc31fb6cf4…`) verified. Production metadata
  restored. Installed in place over USB and launched November 27; Apple inventory
  confirms 116, superseding Preview 115. New signing profile expires
  **December 4, 2026 at 20:26:45 UTC**. Receipts: `work/preview116-*.json`;
  logs: `work/energy-preview116-*`.
  Physical energy acceptance remains pending. See [energy simulation](ENERGY_SIMULATION.md).

## Property electrical dossier — November 22

- Completed the owner's 27-page illustrated electrical planning dossier, editable
  text and 24-source register. All pages rendered and visually reviewed; power
  flow, outage/recovery, sizing examples and source-link structure checked.
- See [property electrical planning](PROPERTY_ELECTRICAL_SYSTEM_PLAN.md) for local
  artifact/cache paths, Jamaican approval constraints and the survey/design gates.
  Private plan extracts and coordinates remain outside tracked/shipped assets.
- Solar-first, generator-compatible local autonomy is a proposed physical design,
  not implemented app dispatch. No hardware sizing, installation, app behavior,
  native build or deployment changed. Survey/engineer/JPS clarification comes next.

## Voice correction reliability — November 21 / Preview 115 installed

- Added bounded pending-room corrections (“No, the family room” / “I meant…”),
  same-target numeric corrections (“Actually, make it 40 percent”), compact `%`/`°C`
  transcripts, bare-No cancellation and remembered-blind percentage positioning.
  Invalid prefixed corrections no longer retain a stale pending action.
- A room-only correction after completion explicitly says the prior command already
  ran; it cannot silently undo or retarget that action. Current permissions, transient
  memory, final speech, eight-second follow-ups and separate scene Run remain.
- **461 tests / 23 suites**, including **87 phrase-evaluation cases** and eight added
  reducer/persistence cases, plus TypeScript pass. The opt-in benchmark also passes
  separately. Mac resolver-only p95 spans **0.008–1.338 ms** across five categories;
  this is not microphone/recognition/TTS or physical-device latency.
- Evidence: `work/voice-reliability-{all-tests,final-corpus,lint,benchmark}.log`.
  No new UI styles, provider, dependency, native speech adapter or scene assets.
  Detailed behavior, timing methodology and limitations: [voice design](VOICE_CONVERSATION.md).
- Preview **1.0.0 (115)** native Release build, signature, staging identity, correction
  markers and exact unchanged **32,345,722-byte** scene verified. Production metadata
  restored. Signing profile expires **November 27 at 06:56:03 UTC**. Receipt:
  `work/preview115-verification.json`; build/verification logs use
  `work/voice-reliability-preview115-*`. Secret scan passes for tracked files/history.
  Installed in place and launched successfully; Apple inventory confirms
  **1.0.0 (115)**. Receipts: `work/preview115-{install,launch,installed-app}.json`.
  Physical correction/clarification acceptance is requested and remains pending.
- Existing node-forge upstream-review failure remains a separate backlog item; this
  slice adds no dependency. Android noise/accent, battery, interruption and measured
  audible-response acceptance also remain pending.

## Conversational Hey Vanta — November 20 / Preview 114 installed

- Added short-lived permitted device references, relative light adjustment and
  explicit room/device clarification with touch-momentum horizontal choices. No
  ambiguous action runs before a current choice. “Home brief”/new intents retire
  pending commands. Existing simulation permissions and separate scene Run remain.
- After a successful spoken control or clarification, a single-use eight-second
  wake-free window accepts only recognized continuations. Memory lasts at most
  60 seconds; scope/consent/background/preview changes clear it. Final-only native
  recognition, output ownership and the original five-minute opt-in are preserved.
- **366 tests / 22 suites**, TypeScript and six real-panel browser fixtures pass
  (phone/tablet/keyboard height, 44 px targets, horizontal last-choice reachability,
  Cancel, reduced motion and zero browser errors). Real reducer/save/reopen tests
  cover persistence; fixtures do not establish physical audio quality.
- Preview **1.0.0 (114)** native Release build, signature, staging identity, new
  conversational markers and exact unchanged scene verified: **32,345,722 bytes**,
  SHA-256 `bed2d2ff288300ac04ced617501d34e302a2bf6bc8df669f92b33b678172a3df`.
  Production metadata restored; new signing profile expires **November 27,
  2026 at 06:56:03 UTC**. Receipt: `work/preview114-verification.json`.
- Installed in place; Apple inventory confirms **1.0.0 (114)**. Automatic launch
  returned Apple’s security/trust error; the user opened it manually and confirmed
  it works. Physical continuation/clarification acceptance is pending. Installation
  receipts: `work/preview114-{install,launch,installed-app}.json`.
  Evidence: `work/voice-followup-{all-tests,lint,browser}.log`, browser JSON/screenshots,
  `work/voice-followup-preview114-{build,verification}.log`.
- Live dependency audit rechecked November 20 and still rejects changed node-forge
  upstream release metadata; installed reviewed backport checks pass. No dependency
  gate was bypassed and no dependency changed. Evidence: `work/voice-followup-dependencies.log`.
- [Conversation design and maintenance review](VOICE_CONVERSATION.md) records the
  recognition migration finality incompatibility and remaining physical tests.

## Hey Vanta recognition and local commands — November 14 / Preview 113 installed

- Clear confirmed wake requests resolve locally against current permitted registered
  names and room aliases; simple power/brightness/AC/blinds commands reuse the guarded
  simulation executor. “Here” uses the selected Ask room. General advice and drafts
  retain cloud Ask; Review → Create → separate Run is unchanged. Sensitive entry and
  security devices do not enter wake execution. Common status answers identify simulated
  values, and temperature replies distinguish targets from measured temperatures.
- Shared speech endpoint requests finalization after 1 second of stable relevant text,
  with a 2.5-second confirmed-final grace. This removes the old fixed-cycle wait without
  executing provisional speech. iOS native adapter preserves finalization, accepts bounded
  permitted vocabulary and rejects stale recognition/authorization callbacks. No new
  library, AI provider, deployment, background listener or persisted transcript.
- Warm controls live only during Home opt-in/panel activity. Consent, account, home,
  room, grants, background and preview boundaries retain cancellation. Clear commands
  work independently of cloud availability; live membership verification is still needed.
- Verification: **257 tests / 19 suites**, **12 patch/build-helper tests**, TypeScript,
  six real-panel browser profiles (320×568 through tablet landscape, plus keyboard
  height), zero page overflow/browser errors, reduced-motion and minimum touch targets.
  Native Release build, signature, staging identity, compiled speech adapter and exact
  unchanged scene pass. Production metadata restored; receipt `work/preview113-verification.json`.
  Physical speech accuracy,
  finalization timing, audio interruptions and energy acceptance remain pending.
- Installed in place and launched successfully; Apple inventory confirms **1.0.0 (113)**.
  The user confirmed Living room wake-command Off → On both work, change only that
  room, speak their results and respond faster. This is qualitative physical acceptance,
  not a measured latency claim. Selected-room target, interruptions and energy remain
  pending. Receipts: `work/preview113-{install,launch,installed-app}.json`.
- Evidence: `work/voice-upgrade-{tests,types,build-tests,browser}.log`,
  `work/voice-upgrade-browser.json` and corresponding screenshots;
  native build log `work/voice-upgrade-preview113-build.log`; package verification
  `work/voice-upgrade-preview113-verification.log`. Signing profile expires November 18
  at 06:20:50 UTC; check live before a later installation.
- Adjacent dependency finding: installed reviewed source backports remain verified, but
  the **live dependency audit fails its upstream-review gate** because npm now publishes
  node-forge 1.4.3, beyond the previously reviewed 1.4.0 catalog. Evidence:
  `work/voice-upgrade-dependencies.log`, `work/voice-upgrade-node-forge-registry.json`.
  No guard was weakened or unreviewed dependency installed. Review/retire the existing
  backport in a separate dependency task. Do not report the live audit as passing.
- Next physical check: microphone → Ask → Enable; test “Hey Vanta, turn the living
  room lights off”, select Primary suite → “Vanta, set the temperature here to twenty-two
  degrees”, then a scene draft (no change before Run). Check Stop/background and verify
  unsupported entry commands do not execute. Current build status must be checked live.

## Cinematic account access — November 13 study, implemented in Preview 126

- User requested research before execution for a cinematic gate and credential
  panel covering sign-in, recovery, invitations and ownership transfer. The
  proposed [VantaHome Arrival design](CINEMATIC_ACCESS_EXPERIENCE.md) records the
  storyboard, responsive/motion rules, current source seams, official research,
  media pipeline, security boundaries and staged acceptance plan.
- Recommend a generic rendered entrance plus native fields and short state-linked
  transitions. Do not mount the full property before auth, reveal private home
  information, open the decorative gate before verified admission, or command a
  real gate. Ownership handover stays authenticated and separately reviewed.
- The November study preceded the December implementation above.
  Preview 112 was subsequently installed at the user's request; see below. Prior
  deferrals remain unchanged.

## Studio speaker artwork — November 12 / Preview 112 installed November 13

- Home and Devices now share one three-quarter studio-speaker SVG: continuous satin
  graphite frame, curved walnut side, recessed tweeter/woofer, fine baffle texture,
  touch-deck details and a recessed plinth. Replaced the previous two unrelated
  illustrations without changing control layout, saved settings or device commands.
  The shared drawing uses the established typed SVG adapter; no raster asset,
  blur filter, new renderer, audio stream or dependency is added.
- A single decorative acoustic/light layer uses the existing 2.4-second opacity
  pulse. It appears only for powered-on, playing, unmuted, nonzero-volume preview.
  Native motion now receives the inspector's existing policy and uses the native
  driver; reduced motion, background/coverage, More/picker and unmount stop loops.
  This is playback decoration, not an analyzed audio waveform or provider connection.
- **39 shared/embedded + 20 native tests**, application/scene TypeScript and
  web/offline builds pass. **13 actual-app browser profiles** verify ≥44px targets,
  More/Back, source/sound, playback, mute, relative volume, bidirectional settings
  and reload retention. Live compositor opacity changes and reduced-motion freeze
  pass; silent states remove the light. All ordinary views fit with zero overflow;
  tiny 320×568 retains 41px contained Home scrolling, with zero native/page overflow.
  Phone/tablet screenshots reviewed and browser errors are zero.
- Evidence: `work/speaker-upgrade-{scene-tests,native-tests,types,scene-build}.log`,
  `work/speaker-upgrade-browser.json`, `work/speaker-upgrade-{home,native}-console.png`,
  `work/speaker-upgrade-study.png`. Signed staging Preview 112, shared speaker
  markers in both adapters and the exact 32,345,722-byte offline scene are verified;
  production metadata is restored. Receipt: `work/preview112-verification.json`;
  build log: `work/speaker-upgrade-preview112-build.log`. Signing expires
  **2026-11-18 06:20:50 UTC**; reverify or rebuild before later installation.
  Reverified the existing signed package on November 13, then installed it in place
  and launched it on the user's USB-connected iPhone. Apple app inventory confirms
  **VantaHome Preview 1.0.0 (112)**. Installation/launch/inventory evidence:
  `work/preview112-{install,launch,installed-app}.json`; the verification receipt
  records installation. Last installed is now 112; no rebuild or app code change
  was needed. Physical speaker/fan acceptance and household/hub/iPad deferrals
  remain. The cinematic account-access design is not part of this package.

## Ceiling-fan mount refinement — November 12 / Preview 111 built and verified; installation deferred

- Replaced the open-looking canopy and motor with closed graphite surfaces, a
  tapered canopy, concealed stem connections, softened motor shoulders and subtle
  bronze/violet seams. Both Home and Devices use the same lightweight typed SVG;
  no filters, raster images, dependency or new animation work is added. Walnut
  blade geometry is byte-equivalent to Preview 110. Motion, dimensions, extractor
  artwork, control behavior and saved settings are unchanged.
- **17 embedded panel + 28 native controller tests**, application/scene TypeScript
  and web/offline scene builds pass. Corrected a missing callback type in the
  existing native rotor-containment test found by the application type check.
  **13 actual-app browser viewport cases** pass, including Home/Devices agreement,
  More/Back, direction/Sleep and reload retention, with no browser errors. Regular
  views have zero overflow; 320×568 retains the existing contained 67px Home / 88px
  Devices fallback and all controls remain at least 44px. Phone and tablet artwork
  screenshots were visually reviewed; this is not physical-device acceptance.
- Evidence: `work/fan-mount-{scene-tests,native-tests,types,scene-build}.log`,
  `work/fan-mount-browser.json`, `work/fan-mount-{home,native}-console.png`,
  `work/fan-mount-study.png`. Signed staging Preview 111, mount markers in both
  adapters and the exact 32,342,407-byte offline scene are verified; production
  metadata is restored. Receipt: `work/preview111-verification.json`; build log:
  `work/fan-mount-preview111-build.log`. Signing expires **2026-11-18 06:20:50 UTC**;
  reverify or rebuild before later installation. Installation remains deferred and
  last installed remains 104; household/hub/iPad deferrals are unchanged.

## Suspended ceiling-fan console — November 10 / Preview 110 built and verified; installation deferred

- Three authored ceiling fans and compatible added fans now have a suspended walnut
  three-blade/graphite-canopy illustration shared between Home and Devices. A fixed
  downrod/motor surrounds a tilted blade plane; only its inner rotor rotates. Shared
  typed SVG geometry uses gradients and restrained grain, without raster assets,
  blur filters, another WebGL renderer or a new dependency. Bathroom extractor
  artwork and its one-way exhaust behavior remain unchanged.
- Dedicated ceiling-motion hooks accelerate over 500ms and coast for 420ms. Reverse
  decelerates to zero, rests 80ms and accelerates oppositely while preserving blade
  phase. Rapid commands rebase displayed momentum. Background, covered/blurred views,
  reduced motion and unmount cancel immediately. Native timing uses the native driver;
  the browser uses a compositor loop with JavaScript frames only during finite ramps.
  This is decorative motion; saved speed, power, direction and Sleep controls are unchanged.
- **62 renderer/shared tests + 41 native tests**, app/scene TypeScript and web/offline
  scene builds pass. **13 actual-app viewport cases** cover Home and native-source
  Devices, ≥44px targets, More/Back, power-preserving settings, direction/Sleep,
  bidirectional agreement and reload retention. Standard viewports have zero page
  or controller overflow; 320×568 keeps a contained fallback (67px Home / 88px Devices).
  Live browser compositor checks verify actual acceleration/coast/reversal, fixed
  housing/plane and reduced-motion freeze, with zero browser errors.
- Evidence: `work/ceiling-{scene-tests,panel-final-tests,native-tests,native-final-tests,types,scene-build}.log`,
  `work/ceiling-browser.json`, `work/ceiling-motion-browser.json`,
  `work/ceiling-{home,native}-console.png`, `work/ceiling-console-motion.webm`.
  Signed Preview 110, staging identity/feature markers and exact 32,341,818-byte
  offline scene verified; production metadata restored. Receipt: `work/preview110-verification.json`;
  build log: `work/ceiling-preview110-build.log`. Signing expires **2026-11-18 06:20:50 UTC**;
  reverify or rebuild before later installation. Installation stays deferred; last
  installed remains 104. Physical acceptance and prior household/hub/iPad deferrals remain.

## Bathroom ventilation correction — November 10 / Preview 109 built and verified; installation deferred

- All seven authored bathroom extractors now use a dedicated **VENTILATION** console
  in embedded Home and native Devices, with a fixed protective grille, one-way
  Bathroom → Outdoors display, Quiet/Normal/Boost presets and the existing speed cap
  presented as **Quiet mode**. Existing ceiling fans retain their Reverse control.
- Model-aware capabilities remove Direction, Oscillation, Integrated light and Auto
  mode from extractor controls and More. Unsupported writes are rejected before
  touching state. Console, status and property rotor share a fixed exhaust direction;
  legacy saved Reverse values remain stored but have no effect on extractors.
  Speed, power, quiet and timer preferences survive hydration unchanged.
- Catalog projection and scene authoring/execution use the same filtered capabilities.
  Old scenes containing unsupported extractor settings require editing before any
  device changes; scene restoration retains current-state conflict checks.
  Generic fan save/shared-home schemas remain compatible; no migration or deployment.
- **132 distinct renderer/shared tests + 148 native/application tests**, application
  and scene TypeScript, and web/offline scene builds pass. Browser checks cover
  **13 actual-app Home/Devices viewport cases**, filtered More/Back, power-preserving
  presets, Quiet cap, ceiling Reverse, bidirectional state and full reload retention.
  No page overflow or browser errors; regular viewports need no scrolling. The existing
  320×568 internal fallback remains (67px Home / 66px Devices); all controls are ≥44px.
  Existing reduced-motion/visibility-aware rotor lifecycle is unchanged; no new loop,
  dependency, physical device command, humidity sensor or timed automation is added.
- Evidence: `work/extractor-{scene-tests,catalog-tests,native-regression,types,scene-build}.log`,
  `work/extractor-browser.json`, `work/extractor-{home,native}-console.png`.
  Signed Preview 109, staging identity/feature markers and exact 32,334,840-byte offline
  scene verified; production metadata restored. Receipt: `work/preview109-verification.json`;
  build log: `work/extractor-preview109-build.log`. Signing expires **2026-11-11 04:54:44 UTC**;
  reverify or rebuild before later installation. Installation remains deferred; last
  installed stays 104. Physical extractor acceptance and deferred household checks remain.

## Shared household simulation — November 9 / Preview 108 built and verified; migration 029 deployed

- User authorized shared simulated device states so the Owner can observe permitted
  household changes across phones. The [implementation and acceptance notes](HOUSEHOLD_SIMULATION_SYNC.md)
  describe source, authority, recovery and remaining work. Scene/routine/profile
  definitions remain local; hub execution and physical iPad testing stay deferred.
- Account → Household / Profile → People → **Shared home** adds explicit Owner
  review of the canonical home and this phone's saved baseline. First enable only;
  other phones adopt the server state after preserving their original local cache.
  Nothing is enabled automatically. Existing room/camera/control grants remain.
- Per-device atomic revisions, idempotent receipts, current stored-session checks,
  fail-closed restart/offline behavior, stale-account rejection and one foreground
  server-leased gate clock are implemented. Accepted peer edits invalidate local
  scene restoration even after edit-back. Reconnect reads without command replay.
  Normal syncing has no Home banner; recovery is visible without restarting 3D.
- Migration **029 is deployed only to staging** dcevusczjtmdpzrxpdou. Independent
  verification matches source, restricted RPCs/direct writes, private clock and
  receipt tables, default opaque replica identity and realtime publication.
  Existing home/member/device/physical-state fingerprints are unchanged and
  zero homes were enabled. Production is untouched.
- The initial staging database-management HTTP 500 / SQLSTATE 28P01 failure is
  resolved: one staging-only service restart restored healthy database status and
  successful queries without changing passwords or restoring data. User reported
  no known prior password/restore change. Evidence: `household-sync-staging-recovery.log`,
  `household-sync-staging-deployment.log`, `household-sync-staging-verification.log`
  and `household-sync-staging.json` in the work directory.
- **1,030 application tests across 93 suites**, application TypeScript, all 29
  migrations / **984 SQL assertions across 19 suites**,
  five real two-connection races and 96 UI state/viewport combinations pass.
  See the feature document and `work/household-sync-*` evidence for exact counts.
  Signed Preview 108, staging identity/feature markers, all packaged artwork and
  the exact unchanged 32,332,144-byte scene passed verification; production metadata
  was restored. Package receipt: `work/preview108-verification.json`. Provisioning
  expires **2026-11-11 04:54:44 UTC**; reverify or rebuild before later installation.
  Hosted two-user and native acceptance remain pending; last installed stays 104.

## Home ownership transfer — November 3 / Preview 107 built and verified; installation deferred

- Account → Household → Members → Ownership opens a guarded workspace for the
  verified Owner, Admin or Member. The Owner reviews the exact household and
  recipient's verified email, then sends an offer lasting 24 hours. The recipient
  separately reviews and accepts or declines. The Owner can cancel a pending offer.
  On acceptance the recipient becomes Owner and the previous Owner becomes Admin.
- Additive migration **028** is deployed only to staging dcevusczjtmdpzrxpdou.
  Schema, private receipts and RPC grants are verified against the checked source.
  Existing ownership/member fingerprints matched before and after deployment.
  No offer or acceptance was performed against an existing user's household.
- The server requires a stored current session and confirmed account. Offer and
  acceptance additionally require password AMR within five minutes, and aal2 for
  an enrolled verified MFA factor. The screen explains fresh sign-in recovery.
  It uses captured account credentials, rejects stale callbacks, disables duplicate
  submissions and clears private choices on role/roster/account/focus/background
  changes. Explicit Refresh reconciles authoritative membership. Acceptance and
  ambiguous acceptance replies also reconcile membership or gate home access.
- SQL serializes decisions with membership management on the home row. Closed,
  expired, removed/re-added and role-changed offers cannot be revived. Direct client
  changes to the owner column are denied while existing home-name editing remains
  available. Both role changes, canonical owner, removal of obsolete participant
  overrides and the decision receipt commit together. Other room grants and device
  records are preserved. The old Owner's later Auth deletion cannot cascade through
  the transferred home's owner reference. Account deletion itself is a future flow.
- **174 application tests across six suites**, app TypeScript, **883 pgTAP
  assertions across 18 suites** and eight real two-connection race schedules pass.
  Database tests used a disposable PostgreSQL 17 Auth-schema fixture. They cover
  fresh/stale/wrong-session authentication, MFA, eligible identities, cancelled/
  expired/replaced offers, competing acceptance/removal/demotion, retry, stale
  invitation replay, existing permissions and ownership-dependent data.
- **53 browser layout/state cases** pass with actual Profile navigation, screen,
  hook, service and reconciliation against isolated synthetic responses. Includes
  phone, tablet portrait/landscape, 320×568 fallback, 145% enlarged browser text,
  long verified emails, finger swipes, keyboard activation, reduced motion,
  offer/cancel/decline/accept and stale-sign-in/read-failure recovery. Ordinary
  viewports have no vertical overflow and actions remain at least 44px. Zero
  browser page errors or external requests.
- Evidence in `work/` uses the `ownership-transfer-` prefix for final-tests.log,
  types.log, postgres-summary.log, race-summary.log, browser.{log,json},
  screenshots and staging.json. The staging source SHA-256 is
  b2b519af4d82cc6b4c43f53b0e80b6484ab9d7646f3acd8b011e1bc6ca5eba1e.
- Preview **107** is built and verified, including deferred 105 lighting and 106
  Device Health work. Signing, staging identity/native feature markers, packaged
  artwork and restored production metadata pass. The provisioning profile expires
  November 11 at 04:54:44 UTC. The unchanged scene is **32,332,144 bytes**, SHA-256
  `414e7e42b55884e6a143655b203b17f237a29063a9bb3794e1948c7a5c792c71`.
  Build evidence: `ownership-transfer-preview107-build.log`,
  `ownership-transfer-preview107-verification.log` and `preview107-verification.json`.
  iPhone installation remains deferred, with 104 the last verified installed build.
- Acceptance still needed with two real signed-in staging users and native iPhone
  interaction. Existing peers learn new roles through explicit refresh,
  foreground verification or the current 60-second membership refresh. Server
  mutations recheck current authority. Personal local scene/routine/profile data
  retain their existing scope; household synchronization remains deferred.
  Next account work is safe deletion/data dependency handling and email changes.

## Device Health — November 2 / Preview 106 built and verified; installation deferred

- More → Connections → Device Health now presents permitted devices as searchable,
  horizontally scrollable artwork cards with All, Attention and Unreported views.
  Details explain battery/care samples and link explicitly to ordinary controls.
  Responsive phone/tablet layouts are bounded; small screens and large text retain
  a contained vertical fallback. Existing momentum, reduced motion and 44px targets
  are preserved, with no added dependency, idle animation or background polling.
- This is a simulation-first foundation, not a connected health monitor. Only
  explicit, hydrated model bindings may supply samples. Physical/unbound records
  remain unreported; absent/malformed percentages remain unknown. Power never
  establishes online/offline state, and energy-storage charge is not a sensor
  battery warning. Authored defaults are accepted only for missing model fields;
  explicit malformed saved fields never fall back to a reassuring default.
- Try examples adds up to four local, capability-aware battery/care/offline/delayed
  examples after access filtering. End examples, leaving, backgrounding or changing
  identity/access discards them. No device command, history, reminder, notification
  or saved simulation state is changed. Example details cannot open controls.
- Counts, room names, cards and examples use current device/camera permissions and
  Guest/Tenant room grants. Direct routing is guarded; the screen owns a Guest
  expiry timer and rechecks identity/grants/focus before retained action callbacks.
  New files are under `src/features/device-health`; no new backend is deployed.
- **128 tests across seven suites** and app TypeScript pass. Coverage includes
  malformed samples, binding/hydration boundaries, physical-value rejection,
  role/grant revocation, exact Guest expiry, account/home changes, background/blur,
  recovery, local example isolation and navigation. Independent read-only review
  found no actionable adjacent authorization/lifecycle defect; this is not a
  comprehensive security certification.
- **21 browser layout cases across seven sizes** passed, followed by nine focused
  layout/detail cases after final polish. Actual app entry/search/paging/details,
  finger swipe, horizontal wheel, reduced/default motion, no accidental card
  activation, leave/reopen reset and unchanged simulation storage pass with zero
  page errors. Review fixed retained content height after viewport resize and a
  disabled outer ScrollView that blocked nested web touch scrolling. Native touch
  feel and physical accessibility acceptance remain untested.
- Evidence in `work/`: `device-health-{tests,types}.log`,
  `device-health-browser.{log,json}`, `device-health-final-browser.{log,json}`,
  `device-health-touch-{inspect,debug}.log`, `device-health-preview.png`,
  `device-health-detail.png` and viewport captures.
- Signed staging Preview **106** built successfully. Strict signature, staging
  identity/redirects, new native health markers and the exact unchanged
  **32,332,144-byte** scene pass verification. SHA-256 remains
  `414e7e42b55884e6a143655b203b17f237a29063a9bb3794e1948c7a5c792c71`.
  Production metadata is restored; the owned QA server is stopped. Receipts:
  `work/device-health-preview106-{build,xcodebuild,verification}.log` and
  `work/preview106-verification.json`. This package includes the deferred Preview
  105 lighting work and supersedes that uninstalled build. Installation remains
  explicitly deferred; last verified installed build is **104**. Reverify signing
  before installation: the current profile expires **2026-11-03 15:11:57 UTC**.
- Next hardware step: define authenticated per-device connectivity and report
  freshness/cadence with a real adapter. Existing `lastSeenAt`/`airLastUpdatedAt`
  can be synthesized from local settings and are deliberately excluded. Real
  battery/maintenance alerts, schedules and push require separately verified
  hardware reports; hub execution, household sync and physical iPad remain deferred.

## Lighting connection preparation — November 2 / Preview 105 built; not installed

- With no physical hardware required, More → Connections → Integrations → Vanta
  Bridge → Prepare home hub → Try a sample light opens an isolated rehearsal.
  Owner/Admin and the unbound Demo administrator can try power-only, dimmable,
  and full-color samples with normal, slow, failed, offline and stale conditions.
  Closing starts a fresh sample next time; household devices/settings never change.
- `src/features/device-consoles/LightingConsole.tsx` is now the shared native
  lighting presentation. The existing simulation controller remains a guarded
  adapter; the new in-memory rehearsal has no transport, persistence or household
  writes. Physical device routing and the on/off-only bridge pilot are unchanged.
  Controls depend on explicit capabilities; unsupported white presets are hidden.
  Command submission/acknowledgment never changes observed power or artwork.
- Access/scope changes dispose the sample synchronously. App/document background,
  navigation blur and closing cancel pending reports; returning never replays them.
  Offline readings are labeled last-known, stale readings are unavailable, and
  unavailable/offline artwork stays dark. Review caught and fixed a 0–1 versus
  0–100 artwork brightness mismatch, with an adapter-to-SVG regression.
- **110 tests across six suites** and app TypeScript pass. Includes the existing
  simulation lighting and Integrations suites, explicit capabilities/ranges,
  delayed/failure/recovery, held callbacks after account/role/home changes,
  background/unmount/StrictMode, navigation blur and unchanged home/storage state.
  **28 browser layout cases across seven viewport sizes** pass, plus actual app
  entry, pending-versus-observed artwork, failures, unavailable samples and
  close/reopen. Regular phone/tablet/desktop previews have no vertical overflow;
  the 320×568 fallback stays contained, all targets remain at least 44px, and
  the reduced-motion run reports zero page errors. No dependency or idle loop added.
- Evidence in `work/`: `lighting-preparation-{tests,types,lifecycle-tests}.log`,
  `lighting-preparation-browser.{log,json}`, `lighting-preparation-console.png`
  and viewport screenshots. Owned QA server is stopped.
- Signed staging Preview **105** built successfully and passes strict signature,
  staging/redirect identity, native rehearsal markers and exact unchanged
  **32,332,144-byte** scene verification. Scene SHA-256 remains
  `414e7e42b55884e6a143655b203b17f237a29063a9bb3794e1948c7a5c792c71`.
  Production metadata is restored; profile expiry is **2026-11-03 15:11:57 UTC**.
  Receipts: `work/lighting-preparation-preview105-{build,xcodebuild}.log`,
  `work/lighting-preview105-verification.log`, `work/preview105-verification.json`.
  **Not installed**; last verified installation remains Preview 104. Reverify
  signing before installation. Physical fit/lifecycle acceptance, actual hardware
  transport, hub execution, household sync and physical iPad tests remain pending.
- November 2 installation follow-up: the existing Preview 105 package was
  reverified successfully (strict signature, staging identity, new native markers,
  exact scene hash and restored production metadata). Evidence:
  `work/lighting-preview105-install-verification.log`. Apple reported the paired
  iPhone unavailable, with no developer service/tunnel; readiness details are in
  `work/preview105-device-{readiness,details}.{json,log}`. The user chose **Install
  later**. No install or launch was attempted, and no rebuild is needed solely
  for connection availability. Installation and hands-on rehearsal tests are
  explicitly deferred; recheck signing expiry/device availability when resumed.

## Smoke and CO console — October 31–November 1 / Preview 104 installed and launched; physical acceptance pending

- Home and Devices share sculpted ceramic detector SVG artwork with a steady
  accepted-state signal. Explicit Check sample, smoke/CO scenarios, Silence,
  Acknowledge sensor and Clear this sensor replace generic primary controls.
  All original settings and the deliberate incident reset remain under More.
  No dependency, idle animation, physical detection or emergency response is added.
- Sample checks, silence and acknowledgment never clear a known alarm. Clearing
  this sensor preserves its incident latch; another active source prevents reset.
  Reset never releases the gate hold or restores preview lights. Explicit invalid
  samples remain unavailable, and an active source takes priority over sensor
  warnings. Scenario buttons require grants for the affected lights and gate.
- **27 renderer tests across three suites + 26 native tests across three suites**
  pass, including fresh disk/session retention, sample/scenario separation,
  multi-source/reset/gate behavior, More/Back, hydration and revoked access.
  Native artwork sizing was rechecked with its five-test controller suite.
  App/scene TypeScript and the offline scene build pass.
- **22 browser profiles** pass: 11 standalone, six native-source, five actual Home.
  Regular phone/tablet/desktop previews have no vertical overflow and targets
  remain at least 44px/pt. Tiny-screen and large-text contained fallback remains.
  Home/Devices state agrees in both directions; alarm acknowledgment, silence and
  clear-but-latched state survive reload. Emergency controls remain reachable.
  Final browser runs report zero page errors; owned QA servers are stopped.
  A transient viewport-change click in the test was resolved by waiting for the
  responsive layout to settle; no emergency/bridge behavior change was needed.
- Evidence under `work/`: `smoke-{web,native}-tests.log`,
  `smoke-native-sizing-tests.log`, `smoke-types.log`, `smoke-scene-build.log`,
  `smoke-{web,native,host}-browser.json`, `smoke-console-preview.png` and
  `smoke-native-console.png`. Physical fit, incident interaction and reopening
  acceptance are still pending; simulation/browser evidence is not hardware proof.
- Signed staging Preview **104** is built and verified. Strict signature,
  staging identity, final native copy/artwork markers and exact **32,332,144-byte**
  scene match pass; production metadata is restored. Scene SHA-256:
  `414e7e42b55884e6a143655b203b17f237a29063a9bb3794e1948c7a5c792c71`.
  Profile expiry: **2026-11-03 15:11:57 UTC**. Evidence:
  `work/smoke-preview104-build.log`, `work/smoke-preview104-xcodebuild.log`,
  `work/preview104-verification.json`.
- On November 1, the existing package was reverified and installed in place on
  the iPhone. Apple inventory confirms **1.0.0 (104)** for
  `com.anonymous.vantahome.preview`; launch succeeded with process ID **29561**.
  Reverification passed strict signature, staging identity and the exact scene
  size/hash above; production metadata remained unchanged. Receipts:
  `work/smoke-preview104-install-verification.log` and
  `work/preview104-{install,launch,installed-apps,installation-receipt}.json`.
  Preview 104 supersedes installed Preview 97 and includes the previously
  uninstalled refrigerator (98), coffee (99), microwave (100), gas meter (101),
  gas leak detector (102) and cooktop (103) consoles, plus smoke/CO (104).
  Successful launch supersedes the outstanding Preview 97 manual-launch request.
  Installation and launch do not establish physical interaction or persistence
  acceptance. Existing physical acceptance, hub execution, household sync and
  iPad deferrals remain in the backlog.

## Induction cooktop console — October 30 / Included in installed Preview 104; physical acceptance pending

- Home and Devices now share lightweight beveled induction-glass SVG artwork,
  explicit power, a single shared heat preference, Simmer/Boil/Sear/Warm choices,
  a saved timer, a clearly labeled child-lock preference and all original extras
  under More. No renderer, bitmap, dependency or idle animation loop was added.
- Ring illumination requires accepted power and a known positive heat setting;
  off, zero and unknown heat stay unlit. The unrelated legacy level is never used
  for heat. This does not invent independent zone controls or physical heating.
- Heat and five-minute timer steps use bounded canonical actions, preserve power
  and unrelated preferences, and reject malformed current values. All four fields
  were already projected across Home/Devices. Power off retains them. Timer and
  child lock remain saved preferences: no countdown, auto-stop or enforced lock.
- **51 renderer tests across four suites + 21 native tests across two suites**
  pass. These cover exact validation, bounds/rapid taps, independent power,
  storage formats, fresh disk/session retention for both power states, More/Back,
  hydration and revoked access. Native unknown-lock labeling now explicitly says
  unavailable for screen readers. App/scene TypeScript and offline scene build pass.
- **22 browser profiles** pass: 11 standalone, six native-source, five actual Home.
  All controls retain 44px/pt targets; regular phone/tablet/desktop previews have
  no vertical overflow. Tiny-screen and large-text contained fallback remains.
  Both surfaces agree in both directions, and all preferences/power survive
  reload. Final runs report zero page errors. Off retains remembered heat while
  removing the decorative glow. Owned QA servers stopped after verification.
- Evidence under `work/`: `cooktop-web-tests.log`, `cooktop-types.log`,
  `cooktop-scene-build.log`, `cooktop-native-tests.log`, and
  `cooktop-{web,native,host}-browser.json`. Native client suite also passed all
  16 tests including two new fresh-disk cooktop cases. Actual console captures:
  `cooktop-console-preview.png`, `cooktop-native-console.png`.
- Signed staging Preview **103** is built and verified. Strict signature,
  staging identity, final native accessibility marker and exact **32,319,420-byte**
  scene match pass; production metadata is restored. Scene SHA-256:
  `9be70750727e3f779de4d667ea82d6f7225441286e809a95a198bf85b846863d`.
  Profile expiry: **2026-11-03 15:11:57 UTC**. Evidence:
  `work/cooktop-preview103-build.log`, `work/cooktop-preview103-xcodebuild.log`,
  `work/preview103-verification.json`. This console is included in Preview 104,
  installed in place and launched on November 1. Physical fit/More/persistence
  acceptance remain pending. Existing physical acceptance, hub, household sync
  and iPad deferrals are unchanged.

## Gas leak detector console — October 30 / Included in installed Preview 104; physical acceptance pending

- Home and Devices now share a pearl-metal detector with recessed sensing vents
  and a steady signal ring. One typed lightweight SVG supplies both surfaces;
  no raster, renderer, dependency, flashing alarm or idle animation was added.
- Main controls show sample concentration, sample battery, test count/result,
  explicit preview self-test, silence, simulate/clear scenario and saved leak-alert/
  preview auto-shutoff preferences. More preserves all original advanced controls.
  This remains simulation only, with no physical detection or protection claim.
- A known leak retains its primary amber status after silence, self-test or alerts
  being disabled. Unknown/malformed readings remain unavailable; inconsistent
  no-leak/nonzero-concentration samples show a mismatch instead of clear. Preview
  tests cannot be presented as passed with an unknown or zero test count.
- The canonical linked valve behavior remains unchanged: auto-shutoff can be
  disabled, enabling it during a leak closes the preview valve, and clearing the
  scenario never reopens it. No new power toggle, permission or telemetry schema.
  Existing native partial-grant checks reject collateral meter changes before
  publishing. Controls before hydration or after revocation remain unavailable.
- **29 renderer tests across five suites + 42 native tests across three suites**
  pass, covering the new console and prior gas meter/interlocks, malformed data,
  More/Back, permissions, and a fresh disk-session restoration of silenced leak,
  test result, alert preference and closed linked valve. App/scene types pass.
- Eleven standalone, six native-source and five actual Home browser profiles pass
  with 44px/pt controls, no page errors and no ordinary vertical scrolling.
  A short-stage readout rearrangement and tighter gaps resolve embedded overflow;
  active/silenced alarm fits too. Tiny-screen and large-text fallback remains
  contained. Home/Devices agree in both directions and after reload; clearing a
  scenario leaves the linked meter closed. Initial native-source reload QA ran
  during a bundle rebuild and stalled; rerunning against the stable build passed.
- App/scene TypeScript and offline scene build pass. Evidence:
  `work/gas-leak-{web-tests,native-tests,types,scene-build}.log`,
  `work/gas-leak-{web,native,host}-browser.json`, and actual console capture
  `work/gas-leak-console-preview.png`. Owned QA servers stopped.
- Signed staging Preview **102** is built and verified, including its exact
  **32,306,364-byte** offline scene, all current console markers, strict code
  signature and restored production metadata. Scene SHA-256:
  `20439fbdb888e4f62b537bb719321f79f926495ec1a9395f0927d067854cebd4`.
  Profile expiry: **2026-11-03 15:11:57 UTC**. Evidence:
  `work/gas-leak-preview102-build.log`, `work/gas-leak-preview102-xcodebuild.log`
  and `work/preview102-verification.json`. This console is included in Preview 104,
  installed in place and launched on November 1.
  Physical fit, scenario/More/preference and reopening acceptance remain pending.
  Hub/sync/iPad deferrals remain unchanged.

## Gas meter console — October 29 / Included in installed Preview 104; physical acceptance pending

- Home and Devices share a sculpted metal meter with copper unions, recessed
  sample-supply gauge and a valve lever that follows accepted open/closed state.
  One typed lightweight SVG serves both surfaces; no raster, dependency, renderer
  or idle animation was added. Visual QA corrected open-path fills and a gradient
  lever with zero-area bounds; the lever now uses visible bounded geometry.
- Main controls expose sample LPG remaining, today/month usage, last sample flow,
  explicit Open/Close preview valve, Simulate 30m usage, Refill demo supply and
  saved usage/refill alerts. More retains every original budget, threshold,
  status and scenario control. Monitoring is never presented as a power toggle.
- Leak state takes priority over budget/refill notices and remains visible with
  alerts off. Main-panel usage/open commands are unavailable during an interlock;
  Close remains available if the preview valve is still open. Clearing a leak or
  refilling never reopens the valve. Existing advanced scenario semantics remain
  unchanged, including the disabled auto-shutoff preference. No physical gas
  monitoring, valve operation, protection or background consumption is implied.
- Strict display projection uses defaults only for absent fields, leaving malformed
  explicit quantities/flags unknown. Derived supply/budget readings use their
  source quantities. Unknown counters block main-panel usage; no extra telemetry
  schema or permission expansion was needed. Existing gas mapping already covers
  the complete preference/state set.
- **19 renderer tests across three suites + 41 native tests across three suites**
  pass, including sample depletion/refill, leak interlocks, malformed data,
  permissions/hydration, More/Back focus and fresh native disk-session persistence.
  App/scene TypeScript and the offline scene build pass. A native inspector test
  timed out during concurrent build/browser load; its isolated rerun passes with
  no timeout relaxation. Final verification evidence is from completed runs.
- Eleven standalone, six native-source and five actual Home iframe profiles pass,
  with 44px/pt controls and no page errors. Measured-stage artwork sizing fixes
  a small embedded overflow; regular phone/tablet views do not scroll. Tiny-screen
  and large-text fallback stays contained. Bidirectional Home/Devices state and
  reload retention pass. These are isolated Demo browser checks, not physical
  iPhone acceptance. Owned QA servers stopped.
- Evidence: `work/gas-meter-{web-tests,native-tests,types,scene-build}.log`,
  `work/gas-meter-{web,native,host}-browser.json`, and actual controller capture
  `work/gas-meter-console-preview.png`, build logs
  `work/gas-meter-preview101-{build,xcodebuild}.log` and
  `work/preview101-verification.json`.
- Preview **101** built and passed signature, staging identity, current console
  markers and exact bundled scene checks (**32,293,069 bytes**, SHA-256 in
  the receipt). Production metadata was restored; signing expires November 3 at
  15:11:57 UTC. This console is included in Preview 104, installed in place and
  launched on November 1. Physical fit, valve/usage/refill/alerts/More and
  reopening checks remain pending. Hub/sync/iPad deferrals are unchanged.

## Microwave console — October 29 / Included in installed Preview 104; physical acceptance pending

- Home and Devices now share a sculpted black-glass microwave with a metal
  chassis, recessed cavity, ceramic bowl and accepted-power light. One lightweight
  typed SVG drawing feeds both surfaces; no raster image, dependency, renderer
  or idle animation loop was added.
- The main panel exposes fixed set duration, Reheat/Defrost/Grill/Popcorn
  preferences, atomic 1–10 power steps, +30s/+1min/+2min, Start 1 min and Stop &
  clear. More retains every original field and action. Mode/power edits preserve
  activity. Existing quick-add commands start/extend the preview up to 15 minutes;
  Start explicitly sets one minute; Stop clears duration while retaining mode
  and power. No countdown, automatic finish or physical cooking is claimed.
- Hardened relative microwave duration/power commands against malformed explicit
  values. Unknown values stay unavailable; Start/Stop or an explicit advanced
  selection can recover the relevant field. Existing refrigerator/coffee exact
  numeric validation is retained. Host projection already included all three
  microwave preferences, so no projection or permission expansion was needed.
- **82 renderer tests across six suites + 40 native tests across three suites**
  pass. Coverage includes off-state edits, rapid taps, exact bounds, malformed
  values/recovery, grants/hydration, More/Back focus, complete native client/session/
  disk retention and prior coffee/refrigerator increment behavior. App/scene
  TypeScript and the offline scene build pass.
- Eleven standalone, six native-source and five actual Home iframe profiles pass
  with 44px/pt controls and zero browser page errors. Fixed native and embedded
  height overflow by scaling decorative artwork and shortening the simulation
  note; regular viewports do not scroll, tiny-screen/large-text fallback remains
  contained. Bidirectional Home/Devices agreement and reload retention pass.
  These are isolated browser Demo checks, not physical iPhone acceptance.
- Evidence: `work/microwave-{web-tests,native-tests,types,scene-build}.log`,
  `work/microwave-{web,native,host}-browser.json`, actual console capture
  `work/microwave-console-preview.png`, and
  `work/microwave-preview100-{build,xcodebuild}.log`.
- Preview **100** built and passed signature, staging identity, current console
  markers and exact bundled scene verification (**32,279,005 bytes**, SHA-256 in
  `work/preview100-verification.json`). Production metadata was restored; signing
  expires November 3 at 15:11:57 UTC. Owned QA servers stopped. This console is
  included in Preview 104, installed in place and launched on November 1.
  Physical fit, mode/power, quick-add/Stop/More/reopening checks remain pending.
  Hub/sync/iPad deferrals are unchanged.

## Coffee console — October 29 / Included in installed Preview 104; physical acceptance pending

- Kitchen's Espresso machine now uses a sculpted satin-metal machine with a
  smoked hopper, bronze details and ceramic cup. Home and Devices share one
  lightweight typed SVG drawing; a single optional steam/pour layer follows the
  accepted brewing preview. No image asset, renderer or dependency was added.
- Strength, cup size and bounded cup-count steps save recipes independently of
  Brew/Stop. Custom cup sizes selected in More remain visible. Atomic relative
  steps preserve activity, extras and other devices. Explicit invalid counts
  remain unavailable and require an explicit selection to recover.
- More retains brew temperature, grinder, milk frother, keep-warm/auto-brew
  preferences and fixed reservoir/maintenance samples. Recipe settings do not
  create schedules, consumption, temperature readings, timers or automatic stop.
  The existing brewing preview continues until Stop; no physical brewing occurs.
- Extracted the existing irrigation opacity pulse into shared web/native hooks.
  Coffee and irrigation stop decorative motion when reduced, backgrounded,
  covered/unfocused or unmounted. No per-frame React state updates were added.
- **70 renderer tests across six suites + 50 native tests across four suites**
  pass, including recipe/activity independence, bounds, malformed values, rapid
  commands, revoked grants, hydration, More/Back focus, motion lifecycle and the
  existing refrigerator/irrigation regressions. Fresh native persistence/session
  reopening retains every recipe/extra and brewing state. App/scene types and the
  offline scene build pass. Test fixtures were corrected to read fixed reservoir
  samples through the catalog rather than trying to persist read-only telemetry.
- Eleven standalone, six native-source and five actual Home iframe profiles pass.
  All targets retain 44px/pt touch size; regular phone/tablet profiles avoid
  vertical overflow, with contained scrolling for tiny screens/large text.
  Fixed native bottom overflow and short-phone/tablet Home fitting by scaling
  artwork to available space. Home/Devices agree in both directions and after
  reopening, with zero browser page errors. Browser QA uses isolated Demo data;
  it does not represent a physical iPhone acceptance test.
- Evidence: `work/coffee-{web-tests,native-tests,types,scene-build}.log`,
  `work/coffee-{web,native,host}-browser.json`, actual console capture
  `work/coffee-console-preview.png` and build logs
  `work/coffee-preview99-{build,xcodebuild}.log`.
- Preview **99** built and passed signature, staging identity, coffee/current
  console markers and exact bundled scene checks (**32,265,219 bytes**, SHA-256
  recorded in `work/preview99-verification.json`). Production metadata was
  restored. The signing profile expires November 3 at 15:11:57 UTC. Owned QA
  servers stopped. This console is included in Preview 104, installed in place
  and launched on November 1. Physical fit/touch, recipe/Brew/Stop/More/reopening
  acceptance remain pending. Hub/sync/iPad deferrals are unchanged.

## Refrigerator console — October 28 / Included in installed Preview 104; physical acceptance pending

- Home and Devices share a sculpted pearl-metal French-door refrigerator with
  a recessed dispenser, dimensional handles and freezer drawers. One lightweight
  typed SVG drawing feeds both surfaces, with instance-local gradients and one
  accepted-power indicator; no raster asset, renderer, dependency, idle loop or
  live-temperature animation was added.
- Fridge and freezer targets remain independent at the existing 1–8°C and
  −24 to −12°C bounds. Relative steps resolve against the latest guarded state,
  preserve power and unrelated settings, and announce the 1.8°F equivalent when
  Fahrenheit is selected. Explicit malformed targets stay unavailable; relative
  steps cannot silently coerce them. Existing advanced target fields can recover
  them through an explicit selection.
- Normal/Eco/Boost/Vacation, Quick cool and Quick freeze use existing saved
  preferences. Ice maker, door alarm, energy saver, humidity and remaining extras
  stay under More. No measured compartment temperature, cooling progress, food
  safety classification, timer or physical appliance operation is implied.
- **50 renderer tests across four suites + 60 native tests across four suites**
  pass. Coverage includes independent targets, bounds, rapid commands, malformed
  preferences, off-state edits, C/F presentation, More/Back focus, hydration and
  revoked grants. The real native client/session/disk path preserves targets and
  every extra preference in a fresh persistence instance. App/scene TypeScript
  and the offline scene build pass.
- Eleven embedded standalone, six native-source and five actual Home iframe
  profiles pass with 44px/pt targets and no regular viewport overflow. Small
  320×568 screens retain contained scrolling instead of shrinking controls;
  large text retains the established fallback. Home → Devices and Devices → Home
  agreement and reload retention pass with zero browser page errors. The initial
  host script assumed the Kitchen remained selected after reopening; the final
  check explicitly reopens Kitchen before checking saved refrigerator settings.
- Evidence: `work/refrigerator-{web-tests-final,native-tests,types-final,scene-build}.log`,
  `work/refrigerator-{web,native,host}-browser.json`, and actual controller capture
  `work/refrigerator-console-preview.png`.
- Preview **98** built and passed signature, staging identity and exact bundled
  scene checks (**32,249,927 bytes**, SHA-256 recorded in
  `work/preview98-verification.json`). Native/embedded refrigerator, air, irrigation,
  energy and End-scene markers are present; production metadata was restored.
  The signing profile expires November 3 at 15:11:57 UTC. Build logs:
  `work/refrigerator-preview98-{build,xcodebuild}.log`. Owned QA servers stopped.
- This console is included in Preview 104, installed in place and launched on
  November 1. Physical refrigerator fit/touch/More/reopening checks and earlier
  physical acceptance remain pending.
  Hub/sync/iPad deferrals unchanged.

## Air quality console — October 27 / Included in installed Preview 104; physical acceptance pending

- Home and Devices now show a distinct ceramic air sensor with a recessed AQI
  screen, metallic bezel and perforated enclosure. Both use one lightweight typed
  SVG drawing, instance-local gradients and accessible text readings. No raster
  asset, extra renderer, dependency, sensor permission or animation loop was
  added. The console stays calm under reduced motion and backgrounding.
- AQI, PM2.5, CO₂, VOC and humidity are explicitly fixed simulation samples.
  Check sample acknowledges the existing monitor sample without changing values,
  fabricating an observation time, toggling physical power or starting a purifier.
  The tone compares six samples with existing saved limits; strict greater-than
  matches current condition reports. Equality says At saved limit. Alerts-off
  never hides a known exceedance; incomplete data stays unavailable and cannot
  conceal another known exceeded limit. These are preference comparisons, not
  official health categories or a live sensor assessment.
- Alerts preference and AQI presets 75/100/150 use existing guarded settings and
  canonical persistence. More retains all thresholds, detailed samples and saved
  purifier/ventilation/ionizer settings. No new purifier execution, background
  delivery, history, confidence or environmental effect is claimed.
- Fixed a host projection omission: airAlertsEnabled, airPurifierMode,
  airPurifierSpeed, airIonizerEnabled and airAutoVentilation now project into the
  existing host device catalog. Canonical settings already persisted; the missing
  fields could leave host consumers on old/default preferences. Projection and
  round-trip tests cover all five without changing telemetry or access scope.
- **69 renderer tests across five suites + 88 native tests across eight suites**
  pass. Coverage includes invalid/zero samples, exact thresholds, independent
  preferences, More/Back, revoked visibility/control, hydration, projection,
  canonical client/persistence, added-device rename/move/reopen and existing
  notification behavior. App/scene TypeScript and the offline scene build pass.
- Eleven standalone embedded, six native-source and five actual Home iframe
  profiles pass with 44px/pt targets, centered AQI text and no regular vertical
  overflow. Shorter native sheets size from measured available height; the
  embedded console uses measured-stage queries. The 390×744 host case exposed
  26px overflow, fixed by reducing artwork before touch targets. Tiny 320×568 and
  large type retain contained scrolling without page overflow. Both directions of
  Home/Devices agreement and reopening are verified with zero browser page errors.
  A separate advanced-controls check lowered CO₂ limit to 600 against the fixed
  620 ppm sample: the sensor changed to exceeded and kept that indication after
  alerts were turned off (`work/air-quality-limit-browser.json`).
- Preview **97** is signed and verified as staging, with the exact **32,233,386**
  byte offline scene and native/embedded air consoles. Irrigation, energy artwork
  and End-scene markers remain present. Production metadata was restored.
  `work/preview97-verification.json` records hashes and package checks; the renewed
  signing profile expires November 3 at 15:11:57 UTC. Build logs are
  `work/air-quality-preview97-{build,xcodebuild}.log`.
- Evidence: `work/air-quality-{web-tests,native-tests,native-ui-final}.log`,
  `work/air-quality-{web-browser,native-browser,host-browser}.json`, and actual
  capture `work/air-quality-console-preview.png`.
- Reverified the existing package and updated the iPhone in place on October 27;
  no uninstall or data reset. Apple inventory confirmed **1.0.0 (97)**, superseding
  95 and including irrigation from 96. Automatic launch was denied by iOS with a
  signing/entitlements/developer-trust security message despite successful local
  signature/profile checks. User was asked to open Preview manually and approve
  the existing developer profile if prompted; manual launch confirmation was not
  recorded for that build. Receipts: `work/preview97-install-verification.log` and
  `work/preview97-{install,launch,installed-app}.json`.
- Preview 104 supersedes Preview 97 and includes this console. Its successful
  November 1 launch supersedes the earlier manual-launch request; it does not
  establish physical interaction or persistence acceptance.
- Physical air/irrigation fit, touch, More and reopening checks remain pending.
  Earlier deferred acceptance, hub/sync and physical iPad work remain unchanged.

## Irrigation console — October 27 / Included in installed Preview 104; physical acceptance pending

- Home and Devices now share a sculpted brushed-metal sprinkler, recessed nozzle,
  subtle spray and tactile purple controls. Lightweight typed SVG geometry reuses
  the equipment adapters introduced for energy; no images, filters, renderer,
  dependency, permission or network service was added. Existing energy artwork
  retains its exact geometry through the adapter rename.
- Start / Stop follows accepted canonical simulation power. Front yard, Back yard
  and Garden, duration steps of five minutes, and 5/15/30-minute presets save the
  existing settings. They do not turn water on, start a countdown, automatically
  stop it, map active watering zones or imply weather/soil/flow readings. The
  console explains this explicitly. All additional controls remain under More.
- Relative duration actions resolve against current guarded state, retain power
  and unrelated settings, and clamp to 0–60 minutes. Malformed stored durations
  stay unavailable; relative commands cannot coerce them into valid settings.
  Explicit presets recover them. Current account/room grants and canonical
  persistence are unchanged; no duplicate device or separate local controller
  state was created.
- Native spray opacity uses the native driver; embedded spray uses one compositor
  animation. Power-off, More/unmount, reduced motion, app background and covered
  scene/route states stop decorative loops. A still spray remains visible when
  watering is on but motion is reduced. There are no per-frame React updates.
- **58 renderer tests across six suites + 83 native tests across five suites**
  pass, including irrigation UI/reducer/motion, shared energy artwork/controller,
  canonical client, persistence and catalog regressions. App/scene TypeScript and
  offline scene build pass. Eleven embedded standalone profiles and five
  native-source browser profiles pass; preferences survive reload, Start/Stop and
  More/Back work, and controls retain 44px/pt targets.
- Five actual Home iframe profiles also pass, including 440×860 and 390×744 with
  header/navigation space reserved, plus tablet portrait/landscape. This check
  caught 12px overflow at 390×744; an extra measured-stage artwork size now removes
  it. Regular profiles have no vertical overflow. At 320×568 the established
  contained fallback remains (143px inside the actual Home controller; 38px in
  native-source controls), with no page overflow. Large text remains accessible
  through that fallback. Home → Devices and Devices → Home agree on power,
  duration and zone, with zero browser page errors.
- Preview **96** is signed and verified as staging, with the exact **32,218,552**
  byte offline scene and both irrigation controllers. Energy artwork and End-scene
  markers remain packaged; production metadata was restored. Receipt:
  `work/preview96-verification.json`; final build logs:
  `work/irrigation-preview96-final-{build,xcodebuild}.log`. The signing
  profile for that historical package expired October 27 at 11:57:55 UTC.
  Preview 97 supersedes it with the renewed November 3 signing profile.
- Evidence: `work/irrigation-{web-tests,motion-tests,native-tests-fixed,guard-persistence-tests}.log`,
  `work/irrigation-{sprinkler-browser,native-browser,host-browser}.json`, and actual
  controller capture `work/irrigation-console-preview.png`. Included in Preview
  97 installed in place on October 27; Apple inventory confirmed build 97.
  This console remains included in Preview 104, installed in place and launched
  on November 1. Physical irrigation fit/touch/More/reopening checks remain
  pending; prior deferred checks remain open.

## Energy equipment artwork — October 26 / Preview 95 installed and launched; physical acceptance pending

- Completed sequentially: solar array, solar battery, backup generator, then home
  energy. Each received control-regression and five-size browser checks before
  proceeding to the next. The redesign replaces the first pass's small isometric
  forms with larger near-front equipment inspired by the fan/laundry/vacuum
  consoles: a three-module solar array, bright ceramic battery tower, substantial
  generator with a deep cooling grille, and a broad circular home instrument.
  Metallic frames, radial recessed glass and restrained reflections give each
  piece a distinct silhouette; contact shadows replace the common plinth.
- Both native and embedded controllers render one shared typed geometry model,
  with instance-local gradients and no raw SVG markup, images, blur filters, extra
  WebGL context, dependencies, timers or continuous animation. Unused paint servers
  are removed per device/state; final SVGs have 46–77 descendant nodes. Embedded
  artwork centers when its measured stage has enough height. Native artwork is
  larger, with a horizontal reading row for normal-type non-solar consoles;
  larger text retains stacked readings. Compact layouts retain the established
  controls and contained scroll fallback.
- All commands, advanced controls, permissions and persistence use the existing
  paths. Solar artwork does not pretend to follow live sunlight. Battery charge
  stays separate from power, reserve and storage preferences. Generator lighting
  follows explicit simulated power; Auto does not start it. Home grid indicators
  distinguish available, outage and unknown, without inferred backup/energy flows.
- **46 renderer tests across three suites + 23 native controller tests** pass;
  app/scene TypeScript and scene build pass. Each embedded console passes 320×568,
  390×844, 440×956, 820×1180 and 1180×820: no page overflow, 44px targets and
  More/Back focus. The smallest battery retains 8px contained vertical overflow;
  normal profiles need none. All 20 native-source browser cases also pass, including
  solar sample checks and generator Start/Stop. Native Home Energy now fits the
  390×844 profile with 164px artwork and its more compact horizontal reading row.
  Native 320×568 retains the existing contained-scroll fallback for longer controls.
  Independent review found no further actionable defect.
- Native browser QA holds development WebSockets locally without closing them.
  Closing Metro's HMR socket caused the lazy device-library screen to reload;
  this was a test-harness issue. No application behavior was changed for it.
- Preview **95** supersedes the first artwork pass in 94 and includes the earlier
  End-scene work in 93. It is signed and verified, staging-only, with the exact **32,203,378**
  byte offline scene and all four native/embedded SVGs. Production metadata was
  restored. Evidence: `work/energy-redesign-*`, `work/preview95-verification.json`.
  `work/energy-redesign-gallery.png` shows the four actual native SVG illustrations.
  Signing profile expires October 27 at 11:57:55 UTC. On October 26, the package
  signature, profile, staging identity and exact scene were reverified, then it
  was updated in place on the iPhone 16 Pro Max. The first transfer failed with
  CoreDevice 3002 / IXRemoteErrorDomain 6 (connection interrupted); one retry
  succeeded. Launch succeeded and Apple inventory confirms **1.0.0 (95)**,
  superseding Preview 92. No rebuild, uninstall or data reset was needed.
  Receipts: `work/preview95-install-verification.log`,
  `work/preview95-{install,install-retry,launch,installed-app}.json`.
- Next: user check of all four full-controls artwork/readings and More → Back;
  no preference changes are needed for the visual acceptance. Physical iPhone
  artwork/layout acceptance and previous End-scene/Camera Center
  saving checks remain pending. Hub/sync and physical iPad remain deferred.

## End scene — October 25 / included in installed Preview 95; physical acceptance pending

- Latest scene now has **End** on the dashboard, its Scenes card, header and
  details. It opens a review; nothing changes until **Restore previous settings**
  or **Keep current settings** is confirmed. The saved scene remains available;
  Details retains Run. Older runs with no receipt offer Keep only.
- Only the most recent simulation run can be restored. Host-only before/after
  receipts share one atomic local-storage envelope with canonical settings,
  survive reopening under the same account/home/member, and never cross the
  renderer bridge. A new run supersedes its predecessor. Malformed receipts
  disable restoration without discarding valid device state; corrupt canonical
  data still fails closed.
- Restore is allowlisted to comfort controls and unchanged local scene lighting.
  Later edits, including changed-then-changed-back values, remain untouched.
  Entry/security/cameras, energy, water/gas/safety and appliance cycles are never
  reversed by End; review explains skipped controls. Permission, session, scope,
  scene deletion, repeated runs and stale reviews are rechecked at commit.
  Backgrounding/navigation cancels pending confirmation before mutation.
- Save acknowledgement precedes clearing the last-used selection. Failure keeps
  accepted values in memory and supports refreshing/Keep to retry the write
  without applying restoration twice. Browser QA found native default-field
  materialization falsely disqualified freshly run devices; equivalent defaults
  now retain eligibility, while actual edits still invalidate it.
- **223 host tests across 21 suites + 43 renderer tests across four suites** pass;
  app/scene TypeScript and scene build pass. Actual Demo browser review passes
  ten phone/tablet/desktop-preview sizes and five dashboard End sizes, with 48px
  decisions, no page overflow, restore/cancel/keep/reload and zero page errors.
  Small screens retain contained device-detail scrolling and horizontal pages.
- Browser harness uses an isolated Expo Demo development session; WebSocket
  routing is closed in Playwright to avoid Metro’s opaque-origin HMR reconnect
  error. This is browser/native-source QA, not production-web certification.
- Evidence: `work/scene-end-*`; `work/preview93-verification.json` records signed
  staging package/exact scene checks. Production metadata is restored. No new
  dependency, hardware command, network API or deployment was introduced.
- Next: in installed Preview 95, run a scene, adjust one affected light
  manually, End → review/Restore, verify the manual choice is preserved and other
  eligible settings restore. Check Keep and reopening. Camera Center favorite/Night reopening check is still
  deferred by the user. Hub/sync and physical iPad remain deferred.

## Camera Center — October 24 / Preview 92 iPhone layout/navigation accepted; persistence pending

- The user authorized implementation from the saved camera plan, simulation first.
  **More → House → Cameras** now has Cameras / Activity, phone hero + touch strip,
  tablet portrait hero + tiles, landscape companion views and a paged camera wall.
  Focused view retains All cameras, Controls and Locate; 3D hotspots and VISION
  provide Watch. Short screens use named 48px camera choices; normal profiles
  need no vertical page scrolling. Large text retains contained access.
- Existing bundled cinematic images are marked **Generated illustration / Demo
  preview**, not actual property coverage or live footage. Sample Activity shows
  only the canonical last saved simulation event, no invented capture time or
  photo. No new player, network media URL, audio permission, dependency, ongoing
  animation loop or second 3D renderer was added. VISION retains all its extras.
- Favorites are locally persisted per account/home/member with validated IDs,
  ordered writes, failure recovery and stale-callback guards. Controls use the
  existing guarded canonical simulation. Default Member viewing/history remains
  distinct from management; Guest/Tenant property sharing adds no camera grant.
- Current account/home verification, role, device/room scope and protected access
  guard presentation. Guest expiry ticks even while content is inactive. Changed
  grants reset the protected session; background unmounts it without interrupting
  the iOS biometric sheet. Mixed catalogs preserve authorized configured viewers;
  denied/unverified targets cannot fall back to the older media path.
- Watch/All cameras reuses existing navigation entries. Locate uses a 30-second,
  one-use intent bound to the current camera scope and waits for the existing
  renderer. It selects the exact authorized camera, never writes device state,
  and rejects stale, invalid or preview-conflicting navigation.
- **174 host tests across 15 suites + 52 scene tests across four suites** pass.
  App and scene TypeScript, web/native scene builds and bounded review pass.
  Browser: ten actual-app profiles (320×568 through tablet/desktop preview),
  focus/wall, ≥48px Center targets and zero page/internal overflow. Favorite and
  sample-event reopening retention, Controls → Snapshot → Watch → Activity,
  Locate → exact selected hotspot → Watch pass with zero browser errors.
  Five VISION profiles fit; a 41px 320×568 regression from the new Watch row was
  fixed by shrinking only compact decorative artwork. Receipts are
  `work/camera-center-{host-tests,scene-tests,typecheck,scene-build}.log`,
  `work/camera-center-browser.{json,log}`, `work/camera-center-*.png` and
  `work/camera-controller-layout-review.jsonl`.
- Preview **92 is built and signed**. Signature, staging identity/redirects,
  packaged illustrations, Camera Center/navigation markers, release assets and
  exact 32,193,340-byte scene hash verified; production source metadata restored.
  `work/preview92-verification.json` records the package; build logs are
  `work/camera-center-preview92-{build,xcodebuild}.log`. Existing profile expires
  October 27. On October 24, the existing package was reverified and updated
  in place on the iPhone 16 Pro Max; launch succeeded and Apple inventory confirms
  **1.0.0 (92)**, superseding Preview 91. No rebuild, uninstall or data reset was
  needed. Receipts: `work/preview92-{install,launch,installed-app}.json`;
  reverification: `work/preview92-install-verification.log`. The user confirmed
  comfortable fit without vertical scrolling and smooth camera-strip swiping,
  Expand → All cameras, Controls, and Locate → matching hotspot → Watch on the
  iPhone. The user deferred the next physical check: favorite Driveway, change its Night
  preference, wait for the local save acknowledgement, then fully close/reopen
  under the same account and verify both values. Sample Activity, background/
  privacy and broader role scenarios have no separate physical acceptance yet.
  Physical iPad and Android checks remain deferred. Real media authorization/
  cache/revocation,
  recorded timeline, freshness, talk, hardware integration and legacy recognition
  coupling remain future work; no connected-camera safety claim is implied.

## AI phase 1 — October 22 / Preview 91 installed and launched; physical checks underway

- The user authorized the first slice from the [AI experience roadmap](AI_EXPERIENCE_ROADMAP.md).
  Room-aware Ask, exact before/after scene changes and an isolated 3D preview are
  now implemented. [Home concierge](HOME_CONCIERGE.md) records current behavior;
  later roadmap phases remain proposals rather than implemented features.
- The scene reports only an authorized selected-room ID. Ask can use that room or
  the user's permitted rooms; layout-only sharing adds no assistant access.
  Scope changes cancel requests, answers, drafts and queued speech. Fresh context,
  current control grants and automation permission are rechecked before preview
  and review. Original provider model, schema and server authorization are unchanged.
- **Preview in 3D** uses detached display state, with **Preview · no device changes**,
  Current / Proposed comparison and Exit. It preserves the exact model/camera
  position and blocks ordinary device controls and saved-scene Run while open.
  No canonical state, persistence or command writes occur. Malformed/sensitive/
  denied targets are rejected; expiry, suspension, scope/access changes and
  incoming affected-device values clear the preview. Review → Create → separate
  Run remains the only scene-save/execution flow; preview does not consume review.
- Native voice adds an explicit **Enable** consent window, limited to five minutes
  on foreground Home. “Hey VantaHome” / “Vanta” questions enter Ask, never direct
  commands. Phone speech recognition may process audio through the phone's speech
  service; only the wake-prefixed question enters the existing text API. Replies
  use a synthetic system voice through `expo-speech`. There is no background wake
  engine or OpenAI Realtime/cloud-audio integration. Manual Hear and ordinary
  dictation remain available. Session tokens, microphone ownership and serialized
  teardown discard stale transcripts/queued questions/speech on Stop, expiry,
  background/lock, route/scope/access changes and unmount; listening pauses during
  generation, spoken replies and preview.
- **277 host/assistant/voice tests across 20 suites** pass
  (`work/ai-phase-one-jest.log`); **1,649 scene tests across all 131 suites** pass,
  including zero-write, transport, lifecycle, scope and existing-state regressions.
  Scene TypeScript and diff checks pass. Browser evidence uses fixtures, not paid
  model requests: `work/ai-panel-browser.json` covers seven panel profiles/states;
  `work/concierge-scene-preview-browser.json` covers seven actual scene phone/tablet
  profiles. Scene checks confirm no overflow, ≥44px actions, unchanged canonical
  state and exact camera pose, no storage writes/patch/Run messages and no app errors.
  Screenshots use `work/concierge-preview-*-{current,proposed}.png`. Owned test
  browser/server closed; no scene QA fixture remains in the repository.
- Preview **91 is built and signed**, with exact bundled-scene verification
  (`work/preview91-verification.json`; 32,191,201 bytes). Release assets, version,
  redirects, app/scene types and source metadata restoration pass. The final retry
  recovered from disk exhaustion by removing only regenerable VantaHome simulator
  build and npm download caches. No user files were removed. At the user's
  subsequent installation request, signature, bundle identity, build number,
  speech/microphone usage descriptions and the exact scene hash were reverified.
  The existing app was updated in place and launched on the iPhone 16 Pro Max;
  Apple app inventory confirms **1.0.0 (91)**, superseding Preview 90. Receipts:
  `work/preview91-install.json`, `preview91-launch.json` and
  `preview91-installed-app.json`. No rebuild, uninstall or data reset was needed.
  The first physical check has been requested: Living room scope, Pendant light
  Off → proposed On at 30%, Current/Proposed comparison, then Exit/Done and
  confirmation that canonical power remains Off. No result is recorded yet.
  Physical speech permissions, audio routing/interruption, recognition accuracy,
  heat/battery and complete Preview 91 preview → review → create → separate Run
  acceptance remain pending; installation is not interaction acceptance. Android
  and physical iPad testing remain deferred.
- Dependency verification passes after compatible updates to Vite 7.3.7, Vitest/
  `@vitest/mocker` 4.1.12 and `ip-address` 10.7.4. Existing braces/node-forge local
  backports still pass source hashes and attack regressions; upstream audit metadata
  continues to list those patched versions. npm 11.17.0 was used for installation
  because npm 10 hit an optional-peer Arborist error. The new ExpoSpeech pod is
  14.0.8; no major runtime upgrade was made. No paid AI requests,
  provider/schema changes, deployments or credential changes were made for this
  slice. Camera Center implementation was authorized subsequently (see above);
  hub/sync and restricted private-pilot boundaries remain unchanged.

## Camera experience research — October 20 / simulation slice now implemented

The original research-only request was superseded by the explicit Camera Center
implementation request. The [camera plan](CAMERA_EXPERIENCE_DESIGN.md) retains the
full intended experience and remaining authenticated-media/hardware gaps. The
simulation delivery above does not authorize a real-camera pilot or imply that
Frigate/go2rtc, the planned NUC, or native live playback has been validated.

## Camera VISION console — October 20 / Preview 90 installed and launched

- Added sculpted VISION controls in embedded Home and native Devices for the three
  modeled cameras. Code/SVG architectural illustrations are explicitly sample
  previews; no media player, private feed, image capture, microphone permission,
  idle animation loop or new dependency was added.
- Arm/Disarm uses canonical simulation arming, independently of native camera
  power. Night and Alerts preserve saved preferences; Snapshot records the
  existing local event only. More retains recording, microphone, two-way audio,
  sensitivity, sample visitor actions, status and routines. Sample visitors do not
  update household presence or open the gate. No hardware/recording claim is made.
- The binding selector routes canonical Demo and authenticated simulation cameras
  to the console; real camera detail/viewer/protected-access routes are retained.
  Existing camera.live/camera.manage and room restrictions remain authoritative.
  Invalid preview events show unavailable; preference validation uses the catalog.
- **200 focused tests** pass: 112 shared/catalog/state, 22 embedded controller
  tests, 47 native controls/pagination/routing and 19 host projection/catalog.
  App/scene TypeScript, web/native scene builds and bounded code review pass.
  Receipts: `work/camera-{shared,web,native,projection}-tests.log`,
  `work/camera-{typecheck,native-typecheck,scene-build}.log`.
- Eleven embedded and six native browser profiles pass horizontal overflow and
  44px-target checks. Regular profiles fit without scrolling. Embedded 320×568
  keeps a 98px contained fallback; shorter phones use monitor/status columns.
  CSS thresholds are 570/390. Native 320×568 fits using its existing compact mode.
  Evidence: `work/camera-browser{,-native}-layouts.json`, `camera-home.png`,
  `camera-home-compact.png` and `camera-native.png`.
- Home Night/Alerts/disarm/sample snapshot agree in Devices; native arming and
  preference changes survive full reload into Home with the sample event intact.
  More/Back and focus return pass. Final rebuilt scene has no QA CSS override;
  browser errors are zero. Evidence: `work/camera-reload-check.json` and
  `work/camera-final-browser-errors.json`. Demo was left Armed/Night/Alerts on.
- Final source scene is **32,180,310 bytes**, SHA-256 prefix `df525edbb710`,
  1,374,122 bytes below the 32 MiB budget. Source preflight receipt:
  `work/camera-preview90-source-preflight.json`. Signed staging identity, exact
  bundled scene, profile, retained controller markers and QA exclusion pass;
  production metadata restored. Receipt: `work/camera-preview90-package.json`.
  Profile expires October 27. Installed and launched on the connected iPhone;
  Apple inventory confirms **1.0.0 (90)**, superseding Preview 89. Receipts:
  `work/camera-preview90-{install,launch,apps}.json`. Temporary browser fixture,
  QA browser and owned servers were removed/stopped.
- Physical camera-console acceptance, earlier water persistence, hub/sync and
  physical iPad testing remain pending/deferred. Real feed provisioning,
  credentials/revocation, playback and actual recordings remain future work.

## Door, garage and window consoles — October 20 / Preview 89 installed and launched

- Added distinct ENTRY, GARAGE and WINDOW consoles in embedded Home and native
  Devices. Lightweight architectural artwork represents the authored side-hinged
  entry door, roller shutter and top-hinged awning window. Blinds already had a
  separate console. Property geometry and gate controls are unchanged.
- Open/Close, bounded ±5% steps and the existing window Vent 25% use the guarded
  store and canonical saved position. Embedded Home also provides a position
  slider. More retains all existing settings and the routines destination.
  No lock telemetry, obstruction sensing, travel timer, Stop, auto-close or
  physical motor behavior was added. Room grants do not bypass door/garage
  action permissions; fire/gate emergency state stays independent.
- Malformed positions show Position unavailable, with no moving leaf or false
  Closed claim. Main and More sliders/relative commands stay disabled; explicit
  Open/Close/Vent can restore valid state. Relative rejection also occurs in the
  reducer. Status follows position rather than stale power or last-command text.
- Short accepted-position transitions respect reduced motion, visibility/host
  suspension, native route focus/background and unmount. Unknown recovery snaps
  to the first known pose; no idle loop or per-frame React rendering was added.
  The native navigation-focus hook is shared with existing rotor motion.
- **271 distinct focused tests** pass: 151 shared state/catalog, 15 generic web
  capability/pagination, 30 web console regressions, 72 native controller/generic/
  pagination/lifecycle and 3 host projection. Overlapping runs are deduplicated.
  App/scene TypeScript, scene web/native builds and bounded review pass. Receipts:
  `work/opening-{shared-tests,more-shared-tests,web-tests,native-tests,
  more-native-tests,projection-tests,final-typecheck,scene-build}.log`.
  A stale pagination focus test was updated to the current light Color field.
- Thirteen embedded and five native profiles **per fixture** pass horizontal
  overflow and 44px-target checks (39/15 checks). Regular sizes fit without
  scrolling; embedded 320×568 retains a 127px contained fallback. Final embedded
  CSS thresholds are 550/370. At 440×956 with 96px host safe-area allowance, the
  web console is 542px in a 574px stage; native is 451px in a 602px stage.
  Evidence: `work/opening-browser{,-native}-layouts.json` and
  `work/opening-{door,garage,window}-{home,native}.png`.
- Browser actions verified endpoints, rapid steps, Vent, More/Back focus and
  existing command/routine pages. Native door 70%, garage 40% and window 25%
  survived reload into Home. Home window 35% survived reload into Devices;
  door/garage Closed also survived. Demo was left with all three Closed.
  Final browser errors are zero (`work/opening-final-browser-errors.json`).
- Preview 89 signature, staging identity, profile and exact scene verification
  pass: **32,163,524 bytes**, SHA-256 prefix `fcf60bd120df`, 1,390,908 bytes below
  the scene budget. Profile expires October 27. All previous controller markers
  remain present; production metadata restored and QA fixture excluded. Receipt:
  `work/opening-preview89-package.json`; build/verification logs use the same
  prefix. Current app at `native-derived-data/Build/Products/Release-iphoneos/
  vantahome.app` is Preview 89. Temporary QA surface/servers/fixture were removed.
- At the user's request, the existing package was reverified, installed and
  launched on the connected iPhone on October 20. Apple app inventory confirms
  **1.0.0 (89)**, superseding Preview 83 and including the deferred Preview 84–88
  controllers. Receipts: `work/opening-preview89-{install,launch,apps}.json`;
  reverification: `work/opening-preview89-install-verification.log`.
  Physical acceptance for these newer consoles, earlier water persistence,
  hub/sync and physical iPad work remain pending/deferred. Installation and launch
  do not establish physical interaction or persistence acceptance.

## Dishwasher console — October 20 / Preview 88 verified; installation deferred

- Added a distinct DISHWASH console in embedded Home and native Devices, with a
  rectangular glass cutaway, racks/plates and restrained decorative spray-arm
  motion. Start/Resume/Pause/Stop, six programs, temperature and Dry Boost use
  existing guarded state. Dry Boost retains its legacy `extraSpin` storage field.
- More retains all existing settings: soil, rinse count, Prewash, Steam,
  Sanitize, Auto Dose, Dry Boost, Eco Wash, status and the routines destination.
  Preferences do not start activity. Time/progress remain fixed samples; no
  countdown, cycle-phase inference, water telemetry, door actuation or physical
  remote-start behavior was introduced. Property geometry is unchanged.
- Durable validated `dishwasherActivity` preserves Pause/Stop through settings,
  native projection and storage. Legacy Pause is promoted before preference or
  quick-level edits clear last-action feedback. Shared cycle catalog helpers
  retain independent washer/dryer state and commands.
- **294 focused tests** pass: 200 shared/catalog/state, 23 host projection/catalog,
  18 web controller/rotor lifecycle, 53 native controller/lifecycle/pagination.
  App/scene TypeScript, scene builds and bounded review pass. Existing motion
  lifecycle handles hidden, host suspension, background/route blur, More,
  reduced motion and unmount without per-frame React updates. Receipts:
  `work/dishwasher-{shared-tests,projection-tests,web-tests,native-tests,
  native-typecheck,scene-build}.log`.
- Thirteen embedded and five native browser profiles pass ≥44px targets and
  horizontal-overflow checks. Regular sizes need no scrolling; 320×568 embedded
  retains a 169px internal fallback. At 440×956 with 96px host safe-area allowance,
  the 559px web console fits a 574px stage; native is 529px. Final CSS thresholds
  are 550/440. The middle-tier artwork retains its aspect ratio so the separate
  spray arm stays aligned; native gradient definitions are scoped to their SVG
  root and regression-tested. Evidence: `work/dishwasher-browser-layouts.json`,
  `work/dishwasher-browser-native-layouts.json`, `work/dishwasher-{home,native}.png`.
- Browser checks verified all four More/Modes pages, routines access, More/Back
  focus restoration and Home/Devices agreement. Native Stopped/Intensive/Hot/
  Dry Boost On survived reopening in Home. Home Paused/Quick/Cold/Dry Boost Off
  survived reopening in Devices. Demo was restored to Stopped/Auto/Hot/Dry Boost
  Off. A running spray transform and state-dependent lighting were observed;
  final browser errors are zero (`work/dishwasher-final-browser-errors.json`).
  Full advanced-page text is in `work/dishwasher-extra-controls.json`.
- Preview 88 signature, staging identity, profile and exact scene verification
  pass: **32,147,185 bytes**, SHA-256 prefix `1a28126c4837`, 1,407,247 bytes below
  the scene budget. Profile expires October 27. Dishwasher and prior controller
  code is present; production metadata restored and QA fixture excluded.
  Receipt: `work/dishwasher-preview88-package.json`; build log:
  `work/dishwasher-preview88-build.log`. The current app at
  `native-derived-data/Build/Products/Release-iphoneos/vantahome.app` is Preview 88.
  Temporary QA tab, viewport override, servers and `.arrival-preview.tsx` were removed.
- Installation remains deferred by the prior **Install later** choice.
  Preview 83 remains the latest verified installed build; physical dishwasher/
  laundry/fan/speaker/vacuum acceptance, water persistence, hub/sync and physical
  iPad work remain pending or deferred.

## Laundry consoles — October 20 / Preview 87 verified; installation deferred

- Added sculpted washer and dryer consoles in embedded Home and native Devices.
  The authored laundry geometry already places the dryer above the washer; a
  positional stack diagram highlights the selected machine without exposing the
  partner's state or issuing linked commands. Other washer/dryer definitions use
  the single-machine presentation. No property geometry was changed and no
  manufacturer stacking compatibility is asserted.
- Start/Resume/Pause/Stop use the guarded simulation state. Durable, validated
  activity survives preferences, host projection and reopening; legacy saves
  that recorded Pause only in lastAction are retained before edits clear that
  feedback. Program, temperature/spin and heat/dryness remain independent saved
  preferences. More retains all advanced controls. Time/progress are explicitly
  fixed samples, not a countdown or physical cycle-completion signal.
- Lightweight drum artwork uses the shared compositor/native-driver rotor hook,
  extracted without changing fan semantics. Slow decorative rotation is unrelated
  to saved spin RPM; pause/off, hidden/background, host suspension, native route
  blur, More, reduced motion and unmount stop it without per-frame React updates.
- **306 focused tests** pass: 208 shared/catalog/state/storage, 20 host
  projection/catalog, 26 web controller/lifecycle, 52 native controller/lifecycle/
  pagination. App/scene TypeScript, scene web/native builds and bounded review
  pass. Receipts: `work/laundry-{shared-tests,projection-tests,web-tests,native-tests,
  native-typecheck,scene-typecheck,scene-build}.log`.
- Thirteen embedded profiles per machine and five native browser profiles per
  machine pass horizontal-overflow and 44px-target checks. Regular sizes fit
  without scrolling; embedded 320×568 retains a 146px contained fallback. At
  440×956 with 96px host safe-area allowance, the 564px web console fits its
  574px stage; the native console is 525px. Existing responsive sheet behavior
  required reopening it after changing to landscape. Evidence:
  `work/laundry-browser-layouts.json`, `work/laundry-browser-native-layouts.json`;
  images `work/laundry-{washer,dryer}-{home,native}.png`.
- Browser checks verified independent state, Start/Pause/Resume/Stop, preferences,
  More/Back, web focus restoration and bidirectional Home/Devices agreement after
  reload. Washer Paused/Delicate/Cold/800 and dryer Running/Air Fluff/Low/Damp
  matched Devices; native washer Stopped/Eco and dryer Paused/Med survived reload
  into Home with other preferences retained. Final Demo state is both Stopped,
  Normal; washer Warm/1000 rpm and dryer Med/Dry. Browser errors are zero
  (`work/laundry-final-browser-errors.json`).
- Preview 87 signature, staging identity, profile and exact scene verification
  pass: **32,130,770 bytes**, SHA-256 prefix `3f6780e0577f`, 1,423,662 bytes below
  the scene budget. Profile expires October 27. Laundry and prior controller
  code is present; production metadata was restored and the QA fixture excluded.
  Receipt: `work/laundry-preview87-package.json`; build log:
  `work/laundry-preview87-build.log`. The current app at
  `native-derived-data/Build/Products/Release-iphoneos/vantahome.app` held Preview 87
  at that milestone; see the latest section for the current package.
  Temporary QA tab/viewport override, servers and `.arrival-preview.tsx` were removed.
- Installation remains deferred by
  the user's prior **Install later** choice. Preview 83 is still the latest
  verified installed build; physical laundry/fan/speaker/vacuum acceptance,
  water persistence, hub/sync and physical iPad work remain pending or deferred.

## Fan airflow console — October 20 / Preview 86 verified; installation deferred

- Added sculpted AIRFLOW consoles in embedded Home and native Devices for the
  three authored ceiling fans and seven extractors. Power, relative ±10 speed,
  Calm/Balanced/Boost, direction and Sleep use existing guarded saved state.
  Speed presets preserve power and Sleep; More retains all advanced controls.
  Oscillation, lamp, Auto and timer remain saved-only preferences.
- A shared activity projection keeps the property rotor and controls on the
  same bounded velocity. Sleep caps effective preview speed at 35% without
  replacing the saved setpoint. Off and zero speed visibly stop the rotor.
  Status/feedback now distinguish Off, Stopped at 0%, Running and Sleep preview.
  No sensor readings, physical motor connection or automation engine were added.
- Web compositor rotation and native-driver rotation preserve blade position
  across speed/direction changes. Off/zero, reduced-motion settings, background,
  host suspension/native navigation blur, More and unmount stop the animation.
  Motion has no per-frame React state update or additional renderer/dependency.
- **174 focused tests** pass: 122 shared/catalog, 18 web controller/lifecycle,
  34 native controller/lifecycle/pagination. App/scene TypeScript, web/native
  scene builds, diff checks and bounded review pass. Evidence:
  `work/fan-{shared-tests,web-tests,native-tests,native-typecheck,scene-build}.log`.
- Thirteen embedded profiles and five native browser profiles passed 44px
  targets and horizontal-overflow checks. Regular sizes need no scrolling;
  320×568 embedded retains a 162px contained fallback with no page overflow.
  At 440×956 with 96px host safe-area allowance, the 559px console fits the
  574px stage. Tablet landscape required reopening the existing responsive
  sheet before measurement. Receipts: `work/fan-browser-layouts.json`,
  `work/fan-browser-native-layouts.json`; screenshots `work/fan-home.png`,
  `work/fan-native.png`, `work/fan-extractor-home.png`.
- Browser flow verified power-preserving presets, direction, Sleep, both
  More/Back paths, web focus restoration and Home/Devices agreement. Home
  Off/100%/Reverse/Sleep On survived reload into Devices; native
  On/70%/Forward/Sleep Off survived reload into Home. Extractor controls also
  matched the Sleep cap. Demo settings were restored to living fan
  On/35%/Forward/Sleep Off and bathroom fan Off/45%/Forward/Sleep Off.
- Fixed a native SVG browser warning by using an explicit rotation transform.
  The affected 14-test suite passed again; a fresh browser console has zero
  errors (`work/fan-final-browser-errors.json`). The fix is verified in Hermes.
- Preview 86 signature, staging identity, profile and exact scene verification
  pass: **32,111,070 bytes**, SHA-256 prefix `1f9668927a3f`, 1,443,362 bytes below
  the scene budget. Profile expires October 27. Fan and prior controller markers
  are present; production metadata was restored and the QA fixture is excluded.
  Receipts: `work/fan-preview86-package.json`, `work/fan-preview86-svg-package.json`;
  build log: `work/fan-preview86-build.log`. The current app at
  `native-derived-data/Build/Products/Release-iphoneos/vantahome.app` held Preview 86
  at that milestone; see the latest section for the current package.
  Temporary QA tabs/viewport override, servers and `.arrival-preview.tsx` were removed.
- Installation remains deferred by the user's prior **Install later** choice.
  Preview 83 is still the latest verified installed build; fan/speaker/vacuum
  physical acceptance, water persistence, hub/sync and physical iPad work remain
  pending or deferred.

## Speaker audio console — October 20 / Preview 85 verified; installation deferred

- Added sculpted AUDIO consoles in embedded Home and native Devices for speaker
  devices. Power, Play/Pause, bounded Previous/Next, relative volume steps and
  Mute share the existing guarded saved simulation. Source and sound selectors
  preserve power/playback; More retains every advanced control. The static SVG
  indicator follows playing, mute and volume. No new dependency, renderer,
  continuous animation, media stream or provider connection was introduced.
- Shared playback status now keeps the console, library, advanced controls and
  action feedback aligned after power/mute/volume changes. Power Off pauses;
  powering back on does not resume. Unknown playback/track data stays unavailable,
  and malformed volume uses the existing catalog default. TV behavior is unchanged.
  Preview tracks are sample numbers; there is no fabricated song or progress clock.
- **163 focused tests** pass: 123 shared/catalog, 8 web, 32 native/pagination.
  App/scene TypeScript, web/native scene builds, diff checks and bounded source
  review pass. Evidence: `work/speaker-{shared-tests,web-tests,native-tests,
  native-typecheck,scene-build}.log`.
- Thirteen embedded profiles, including intermediate height boundaries, fit with
  44px targets and zero page/horizontal overflow. Regular phone/tablet sizes need
  no scrolling; 320×568 retains a 137px contained fallback. At 440×956 with 96px
  host safe-area allowance, the 535px console fits a 574px stage. Five native
  browser profiles also fit with 44px targets and no overflow. Receipts:
  `work/speaker-browser-layouts.json`, `work/speaker-browser-native-layouts.json`;
  screenshots `work/speaker-home.png` and `work/speaker-native.png`.
- Actual App browser flow verified both More/Back paths, web focus restoration,
  power/mute/playback consistency, bounds and Home/Devices agreement. Off/43%/
  Muted/AirPlay/Bass survived reload. Native On/Paused/43%/unmuted/Bluetooth/
  Vocal/track 2 then survived reload and appeared in Home. Local demo ended
  On/Paused/28%/unmuted/Spotify/Warm/track 1. Final browser errors: zero
  (`work/speaker-final-browser-errors.json`). Temporary QA entry and owned
  servers were removed/stopped; no product navigation change was needed.
- Preview 85 passed build, signature, staging identity/redirect, provisioning,
  controller-marker and exact packaged scene checks. Scene **32,096,522 bytes**
  (30.610 MiB), SHA prefix **c133b926b1da**, within the 32 MiB budget. Profile
  expires October 27; production metadata restored and QA fixture excluded.
  Receipt: `work/speaker-preview85-package.json`; build logs:
  `work/speaker-preview85-build*`.
- The user's **Install later** choice remains in force. Preview 83 is the latest
  verified installed build. Preview 85 occupied the shared derived-data app path
  at this milestone; later builds replace it. Reverify the current package,
  profile and device reachability before a requested installation. Speaker
  and vacuum physical acceptance, water physical persistence, hub/sync and
  physical iPad work remain pending or deferred as previously recorded.

## Robot vacuum console — October 20 / Preview 84 verified; installation deferred

- Added sculpted robot/dock consoles in embedded Home and native Devices. Start,
  Pause, Resume and Dock use the existing guarded saved simulation; four cleaning
  modes, bounded relative suction steps, Mop and Quiet preserve power/activity.
  More retains every original advanced setting. No dependency, extra renderer,
  continuous animation, route engine or hardware transport was introduced.
- Fixed a real consistency issue: paused/docked activity previously appeared as
  Idle in generic device summaries after a preference change. A shared activity
  projection now keeps hotspots, library, advanced Activity and both consoles
  aligned with authoritative power. Both consoles share maintenance warnings;
  invalid samples remain unavailable. Battery, area and runtime do not advance.
- **149 focused tests** pass: 117 shared/catalog, 7 web, 25 native/pagination.
  App/scene TypeScript, web/native scene builds, diff checks and bounded source
  review pass. Evidence: `work/vacuum-{shared-final-tests,web-tests,native-tests,
  native-typecheck,scene-build}.log`.
- Thirteen embedded profiles including intermediate height boundaries fit with
  44px targets and no page/horizontal overflow. Regular phone/tablet profiles
  need no scrolling; 320×568 retains a 167px contained fallback. At 440×956 with
  96px host safe-area allowance, the 553.5px console fits a 574px stage. Five
  native-component browser profiles also fit with 44px targets and no overflow.
  Receipts: `work/vacuum-browser-layouts.json`,
  `work/vacuum-browser-native-layouts.json`; screenshots `work/vacuum-home.png`
  and `work/vacuum-native.png`.
- Actual App browser flow verified Start/Pause/Resume/Dock, bounds, editing
  preferences while paused/docked, both More/Back paths, web focus restoration,
  and Home/Devices agreement. Paused/Spot/100%/Mop On/Quiet On survived reload;
  native Dock/Edge/90% then survived reload and appeared in embedded Home.
  Local demo ended Docked/Auto/70%/Mop Off/Quiet Off. Battery remained 86%.
  Final browser errors: zero (`work/vacuum-final-browser-errors.json`). Metro
  initially served pre-edit native modules; restarting its local QA cache fixed
  that stale preview. No product navigation change was needed.
- Preview 84 built and passed signature, staging identity/redirect, profile,
  retained controller and exact packaged scene checks. Scene **32,080,275 bytes**
  (30.594 MiB), SHA prefix **b8353fe33168**, within the 32 MiB budget. Production
  metadata restored; temporary QA entry excluded from Hermes. Receipt:
  `work/vacuum-preview84-package.json`; build logs `work/vacuum-preview84-build*`.
- User chose **Install later**. Do not install until asked. Preview 83 remains
  the latest verified installed build. Preview 85 has since replaced the Preview
  84 package at the shared derived-data app path; reverify the current package,
  profile and device reachability before later installation. Vacuum physical
  interaction/persistence is pending. Water physical persistence is also deferred
  by the user; hub/sync and physical iPad deferrals are unchanged.

## Water consoles — October 20 / Preview 83 installed; iPhone interaction accepted

- Added sculpted water-heater and water-meter consoles in embedded Home and
  native Devices. Lightweight SVG tanks/instruments share the existing guarded
  simulation state; no extra renderer, media asset, dependency or idle loop.
  The existing **Water pressure system** is the meter, not a newly registered
  device. More retains every original advanced setting.
- Heater power, bounded ±1°C target steps, Eco/Standard/Boost/Vacation and
  recirculation preserve accepted settings and power independently. C/F follows
  the profile preference. Targets and modes do not invent measured tank
  temperature, heat-up time or a thermal engine.
- Meter flow, daily usage, pressure, water temperature and leak state remain
  samples. Check sample acknowledges the sample without altering readings or
  pretending to close a valve. Budget and alert preferences continue to feed
  existing scoped local condition reports; automatic shutoff remains a saved
  preference without a connected valve. Invalid readings remain unavailable.
- **98 web/shared + 125 native controller + 8 activity tests (231 distinct
  focused tests)** pass, along with app/scene TypeScript and web/native scene
  builds. Final header changes also passed the 10 web and 28 native affected
  tests. Coverage includes rapid relative actions, bounds, off-state retention,
  malformed readings, current access guards, C/F and More/Back. The budget
  regression proves 120→100 L triggers the existing report over unchanged
  120 L usage; returning to 120 L clears it, with missing snapshots hidden.
  Evidence: `work/water-{web-tests,native-tests,native-typecheck,scene-build}.log`
  and `work/water-budget-{report,catalog}-tests.log`.
- Ten embedded profiles per console passed fit checks. Regular phone/tablet
  profiles have no internal overflow and 44px targets; 320×568 retains contained
  fallbacks of 164px (heater) and 171px (meter). At 440×956 with 96px host safe
  area, the heater is 459px and meter 527.2px within a 574px stage. Meter sample
  refresh moved into the header to preserve space. Evidence:
  `work/water-browser-layouts.json`, `work/water-{heater,meter}-home.png`.
- Browser verified heater Off/54°C/Boost/recirculation Off after reload, and meter
  260 L/leak alerts Off after reload with unchanged 8 L/min, 120 L, 52 psi and
  18°C samples. Home More/Back restores focus. Final local demo defaults were
  restored to heater On/52°C/Eco/recirculation On and meter budget 220 L with both
  alerts On; sample acknowledgement remains checked.
- Five native-component browser profiles per console also fit with 44px targets
  and no internal overflow. Both native More/Back paths worked. Native heater
  Off/53°C and meter 240 L/pressure alerts Off survived reload and appeared in
  embedded Home, then were restored to the defaults above. Evidence:
  `work/water-browser-native-layouts.json`, `work/water-{heater,meter}-native.png`.
  Final browser error receipt is empty: `work/water-final-browser-errors.json`.
  A temporary QA proxy lacked Expo's WebSocket HMR connection, causing lazy
  module registration to reload the page. Eager loading fixed that test setup;
  no production navigation change was needed.
- Preview 83 build, signature, staging identity/redirects, retained controllers,
  asset manifest and exact packaged scene checks passed: **32,064,613 bytes**
  (30.579 MiB), below 32 MiB. Production metadata was restored. Installed
  successfully; Apple inventory confirms **1.0.0 (83)**, now the latest verified
  installed build. Receipts: `work/water-preview83-{package,install,apps}.json`.
- Automatic launch was rejected with CoreDevice 10002 / developer trust-security
  message. The embedded profile includes the iPhone and is valid October 20–27;
  signing certificates are valid through April 2027. User was asked to open
  Preview manually and, if prompted, trust their existing developer profile.
  Do not assume trust is the only possible cause or rebuild solely for this
  message. `work/water-preview83-launch.{json,log}` records the failure. The user
  subsequently confirmed **the app opens manually**, resolving the launch
  follow-up without a rebuild. The user then confirmed both consoles fit and
  work smoothly after heater power/target/mode/recirculation, More/Back, meter
  budget and alert checks. Physical Home/Devices agreement and reopening
  persistence are the final pending checks; previous gate acceptance is unchanged.

## Entry gate console — October 18 / Preview 82 installed; planned iPhone checks accepted

- Added coordinated sculpted Home/Devices gate consoles with a single sliding
  leaf that follows the accepted position, not the closing target. The lightweight
  SVG has no idle animation loop or independent clock. The console projects only
  `entry-gate`, matching the existing simulation clock's scope; other gate devices
  retain the original inspector. No new engine, dependency, transport or hardware
  control was introduced.
- Existing guarded **Open / Close / Hold open / Release hold / Resume auto-close**
  commands remain the action boundary; there is no Stop or pedestrian command.
  Safety inputs, holds, movement and actual countdown state are explicit. Resume
  rearms a paused, fully open gate's enabled auto-close timer; it does not restart
  a partial close. More preserves safety, timer, position and other advanced
  controls. Existing access, hydration and save guards remain in force.
- **98 web/shared tests / six suites + 121 native tests / eight suites
  (219 distinct focused tests)** passed, along with TypeScript, scene web/native
  builds and focused review. Review removed duplicate web/native live announcements
  so only status announces position changes, and corrected SVG gradient units so
  vertical pickets remain visible. Evidence:
  `work/gate-{web-tests,native-tests,native-typecheck,scene-build}.log`.
- Fourteen embedded phone/tablet/boundary profiles passed fit checks, including
  the 550px/510px thresholds. At 440×860 the console is 549.5px within a 574px
  stage. Tiny 320×568 retains a **146px internal scroll fallback** with zero page
  overflow. Five native-component browser profiles fit; all measured controls
  are at least 44px. Evidence: `work/gate-browser-layouts.json` and
  `work/gate-browser-native-layouts.json`.
- Browser verified that a blocked beam disables commands; restored countdown
  state is paused at 100%, and Resume creates a fresh countdown observed at 29s.
  Hold stops the countdown and blocks closing; holds survive reload and agree
  between Home and Devices. Manual Close accepts the command at 100%, then the
  existing clock advances to 75% and ultimately 0%. Home More/Back restores focus;
  native Back retains the same state. The final test state is closed, unheld,
  beam clear and auto-close Off. Screenshots: `work/gate-{home,native}.png`.
  Final fresh browser receipt has **zero errors**:
  `work/gate-final-browser-errors.json`. These are browser checks, not physical
  iPhone acceptance.
- Preview 82 built and passed signature, staging identity/URL schemes, asset
  manifest, retained controller and exact generated/package scene checks:
  **32,044,461 bytes** (30.560 MiB), below 32 MiB. Production metadata was restored.
  Package receipt: `work/gate-preview82-package.json`.
  Reverified the package, then installed and launched after the USB reconnect;
  Apple inventory confirms **1.0.0 (82)**, the latest verified installed build.
  Receipts: `work/gate-preview82-{install-connected,apps,launch}.json`.
  `work/gate-preview82-device-details.json` confirms a wired, connected device.
  The earlier unavailable-device attempt failed with CoreDevice 4016
  (`work/gate-preview82-install.json`); it is no longer an installation blocker.
  User confirmed the iPhone Open/Close, Hold open/Release hold and More/Back
  test fits comfortably and works smoothly, without clipping. User subsequently
  confirmed matching open/held state with Close disabled through Home and Devices,
  hold retention after fully closing/reopening, and successful Release hold → Close.
  Planned iPhone interaction and persistence checks are accepted. Broader safety
  scenarios, automatic-close recovery and real-motor acceptance are not inferred.
  Physical energy acceptance remains pending; asking for the next controller
  did not accept that milestone. Existing physical climate, iPad, hub and
  household-sync deferrals remain unchanged.

## Energy consoles — October 18 / Preview 81 installed

- Added coordinated Home/Devices consoles for the energy meter, solar array,
  battery and generator. Each has distinct sculpted code/SVG appliance artwork,
  a prominent current sample, supporting readings and guarded primary controls;
  More/Back preserves advanced settings. No new dependencies, renderer, idle
  animation loops or real-device transport. Independent device samples are not
  combined into invented home totals, import/export or directional energy flow.
- Meter outage/restore and sample checks remain local simulations. Solar shows
  its own generation/yield/inverter samples. Battery Enable/Disable preserves
  charge and preferences; reserve and storage mode are saved preferences only,
  without simulated charging. Generator Manual/Auto is also a saved preference;
  only the explicit Start/Stop simulation action changes its running preview.
- Fixed a selected-device view-grant gap: the current scene device/room grants
  are intersected with the library allowlist before rendering either selected
  controls or the fallback browser. Revoked devices no longer reappear through
  stale library room lists, search or favorites, and rejected selections use the
  library header without stale edit/remove affordances. Guarded actions still
  recheck current authority; this does not expand permissions or shared state.
- **113 web/shared tests / five suites + 106 native tests / seven suites
  (219 distinct focused tests)** passed, along with TypeScript, scene web/native
  builds and focused review. Coverage includes power/settings retention, sample
  isolation, revoked callbacks and fallback visibility, More/Back, existing
  controllers and editing. The editing suite retains its existing non-failing
  reduced-motion async-act warning. Evidence:
  `work/energy-{web-tests,native-tests,native-typecheck,scene-build}.log`.
- Eleven embedded phone/tablet/boundary profiles passed fit checks. The tiny
  320×568 host retains a **147px internal scroll fallback**, with zero page
  overflow. Five native-component browser profiles fit after reducing the regular
  body gap from 10px to 9px; all measured controls are at least 44px. Evidence:
  `work/energy-browser-layouts.json`, `work/energy-browser-native-layouts.json`.
- Browser verified Home/Devices battery toggling while retaining **78% charge,
  47% reserve and Self-Use**, More/Back focus, and full reload retention. Meter
  outage was isolated, restored and sample-checked; generator Manual did not
  start it, while explicit Start showed **3.90 kW** and Stop **0.00 kW**. Solar's
  **3.20 kW** sample remained unchanged. Final fresh browser receipt has zero
  errors: `work/energy-final-browser-errors.json`. Screenshots:
  `work/energy-battery-{home,native}.png`. This is browser evidence, not physical
  iPhone acceptance of the new consoles.
- Final Preview 81 passed signature/signed identity, staging/redirect markers,
  retained controllers and exact generated/package scene hash and size checks:
  **32,030,057 bytes** (30.546 MiB), below 32 MiB. Battery header power and final
  550px/490px fit tiers are present. Production metadata was restored. A disk-full
  build was retried successfully after removing only reproducible old Expo exports
  and simulator compiler caches; source, assets and verification evidence remain.
  Package evidence: `work/energy-preview81-{build.log,package.json}`.
  Installed and launched on the iPhone; Apple inventory confirms **1.0.0 (81)**,
  since superseded by Preview 82. Receipts:
  `work/energy-preview81-{install,apps,launch}.json`.
  Physical energy acceptance, existing climate checks, physical iPad testing,
  hub execution and household sync remain separate; production is unchanged.

## Tactile lighting controller — October 18 / Preview 80 user accepted

- User confirmed the blinds work great and delegated the next controller choice.
  Chose lighting for everyday usefulness: sculpted Home/Devices consoles, a
  brightness-responsive opal preview, bounded ±5% dimming, White/Color modes,
  four white temperatures and six color presets. Home also has precision sliders;
  Devices retains precise settings in More. More/Back preserves advanced controls.
  No new renderer, dependency, idle animation loop or real-device transport.
- Both surfaces use guarded canonical state and the scene's existing appearance
  projection. Changing brightness/color/temperature preserves power. Off and
  on-at-zero show no emitted light; effects use their effective preview while
  retaining the saved brightness readout. Manual choices clear effects, and an
  active effect does not falsely select manual presets. Relative feedback says
  Off when appropriate. Solar scheduling and fire overrides retain authority.
- Fixed an adjacent confirmed persistence defect: an unchanged temperature-only
  host record could overwrite explicitly saved Color mode. Saved intent now wins
  unless the temperature actually changed; legacy white inference remains.
  Three regression cases cover saved mode, real edits and legacy records.
- **67 scene tests / eight suites + 68 native tests / five suites + 37 mapping
  tests (172 distinct tests)** passed, plus app/scene TypeScript, scene web/native
  builds and focused React/accessibility review. Tests include rapid steps,
  bounds, off-state edits, effects, runtime-added devices, saved formats,
  authorization/revoked callbacks and solar/fire authority. Evidence:
  `work/lighting-{combined-tests,native-tests,native-typecheck,shared-typecheck,scene-build}.log`.
- Actual embedded Home at 440×860 (96px phone safe-area allowance) has a 526px
  console and 224px dial with no overflow. Eleven phone/tablet/boundary profiles
  fit, including both sides of 540px/490px stage-content thresholds. Tiny 320×568
  keeps an accessible 139px internal scroll fallback, with no page overflow.
  Five native-component browser profiles fit; 440×860 viewport/content are both
  602px. All measured targets are at least 44px. Evidence:
  `work/lighting-browser-layouts.json`, `work/lighting-browser-native-layouts.json`.
- Browser verified power-preserving edits, zero brightness, effect/manual
  transitions, More/Back focus, precise temperature, Home/Devices synchronization
  and full reload retaining 65%, Rose, On and the remembered 3000K white choice.
  Final fresh browser run has zero console errors. Screenshots and error receipt:
  `work/lighting-iphone-{home,devices}.png`, `work/lighting-final-browser-errors.json`.
  These checks are browser evidence, not physical iPhone acceptance.
- Preview 80 passed signature, staging identity/redirects, retained controller
  markers and exact generated/package scene hash and size (**32,011,709 bytes**,
  below 32 MiB). Production metadata was restored. Installed and launched on
  the iPhone; Apple inventory confirmed **1.0.0 (80)**, since superseded by Preview 81.
  Evidence: `work/lighting-preview80-{build.log,package.json,install.json,apps.json,launch.json}`.
  The user subsequently accepted the overall lighting experience before the
  energy work. Individual unreported physical scenarios are not claimed
  separately; browser evidence above remains distinct from that overall report.

## Smart blinds controller — October 18 / Preview 79 user accepted

- User confirmed the dashboard outline fix works and asked for the next device.
  Added sculpted blinds controllers to embedded Home and native Devices, following
  TV/climate: shared slat geometry, opening percentage, Open/Close, bounded ±5%
  actions, Privacy 25% / Half 50% / Daylight 75% presets and More/Back. Home has a
  primary precision slider; Devices retains it in More. No extra 3D renderer,
  dependency, independent tilt, fake Stop command or physical motor claim.
- All commands use the current guarded shared device state. `openPercent` aliases
  canonical `level`, with coherent open/closed state and preserved unrelated
  settings. Tests cover rapid taps, limits, native/browser persisted formats,
  external changes, read-only access, stale revoked callbacks and device switching.
  The shared action feedback now reports opening position for relative commands.
- **61 scene tests / seven suites and 49 native tests / four suites**, app/scene
  TypeScript and scene web/native builds passed. Focused React/accessibility review
  found responsive threshold gaps; corrected and measured both sides of 540px
  and 500px stage-content thresholds. Explicit `aria-checked` also fixes RN-web
  preset announcements while retaining native accessibility state.
- Actual embedded host 440×860 allows 96px for physical phone safe areas:
  iframe 440×723, stage content 560.75px, console 532.55px; all nine targets ≥44px.
  Thirteen phone/tablet/boundary profiles fit with no internal/page overflow.
  The tiny 320×568 host retains an accessible 109px internal scroll fallback,
  with no page overflow. Native Devices fits five measured phone/tablet profiles;
  at 440×860 its viewport/content are both 602px. These are browser measurements,
  not physical-device acceptance.
- Browser verified presets, rapid steps, precise slider, Open/Close limits,
  More/Back focus, full reload retaining 75%, Home → Devices agreement, and
  native adjustment to 50% returning correctly to Home. Evidence:
  `work/blinds-{combined-tests,native-tests,native-typecheck,scene-build}.log`,
  `work/blinds-browser-layouts.json`, `work/blinds-browser-native-layouts.json`,
  `work/blinds-iphone-{home,devices}.png`. Final fresh-load browser run has zero
  console errors (`work/blinds-final-browser-errors.json`); fixed decorative SVG
  DOM attributes as well as preset announcements. Native radio selection now
  exposes `aria-checked=true` in the actual browser, matching the visual state.
- Preview 79 passed signature, staging identity, redirects, controller markers,
  scene SHA-256 and size checks (**31,997,819 bytes**, below 32 MiB). The final
  native bundle was generated after the last accessibility fixes; production
  metadata was restored. Installed and launched on the iPhone; Apple inventory
  confirms **1.0.0 (79)** at that milestone. Evidence:
  `work/blinds-preview79-{build.log,package.json,install.json,apps.json,launch.json}`.
  User subsequently confirmed “the blinds work great” before requesting lighting.
  This accepts the overall experience; individual unreported physical scenarios
  are not claimed separately. Preview 80 supersedes this installed build.

## Dashboard shell focus outline — October 18 / Preview 78 user accepted

- At the user's request, removed the unintended purple outline around the whole
  property panel with one documented CSS rule:
  `#house-preview[tabindex='-1']:focus { outline: none; }`. The stable programmatic
  focus-return target remains; canvas, buttons and hotspots retain their outlines.
  No TypeScript, logic, layout, state or security behavior changed.
- **10 existing RecenterViewControl / SceneViewControls tests**, scene TypeScript
  and web/native builds passed; focused review found no issues. Evidence:
  `work/dashboard-shell-focus-tests.log`,
  `work/dashboard-shell-focus-scene-build.log`,
  `work/dashboard-shell-focus-preview78-build.log`.
- Browser verification stopped when the CUA transport closed, including after
  a bounded reconnect attempt. **No new visual verification or screenshot was
  completed.** Preview 78 built, passed signature/staging/scene hash and exact
  shell-rule verification, and installed and launched on the iPhone. Apple
  inventory confirmed **1.0.0 (78)** at that milestone. The scene was
  **31,986,128 bytes**, below 32 MiB; production metadata was restored. Evidence:
  `work/dashboard-shell-focus-preview78-{package,devices,install,apps,launch}.json`.
  User subsequently confirmed “it works” before requesting the next controller;
  the reported shell-outline issue is accepted. This does not establish a
  separate physical keyboard skip-link test. Climate checks below remain pending.

## Centered climate layout in embedded Home — October 18 / Preview 77 installed

- Corrected the CSS layout against the Expo embedded Home surface, whose native
  chrome leaves less scene space than the earlier standalone browser checks.
  Sheet padding is 14px/12px (from 22px/20px), sheet/workspace gaps are 8px/6px,
  and stage padding is 4px/8px. The centered 208px ring remains: a middle layout
  at stage heights ≤536px uses an 8px console gap and 12px padding, trimming the
  decorative vent to fit 494px tall; only ≤500px uses the 140px ring and 378px
  compact console.
- Embedded browser verification allowed 96px for native safe areas from a
  440×956 phone: host **440×860**, iframe **440×723**, stage content **560.75px**,
  console **531px**, ring **208px**. It has no overflow and all 14 targets are
  ≥44px. Boundary hosts 440×836/835 yield 537/536px stages and 531/494px consoles;
  440×794/793 yield 501/500px stages and 208/140px rings. Other passing hosts:
  428×832, 414×805, 390×748, 375×716, 768×928 and 1024×720.
- The **320×568 host retains its pre-existing 103px internal stage overflow**,
  with no page overflow. Keep the accessible internal scroll fallback; these
  results do not establish a scroll-free layout at every size. The earlier
  Preview 76 standalone sweep did not include this embedded-chrome constraint.
- The **8 ClimateControlPanel tests**, scene TypeScript and web/native builds
  passed; a focused CSS review found no findings. Embedded browser power/target
  interaction passed from off at 22°C to on at 23°C, and More/Back restored focus,
  with zero error logs. Evidence:
  `work/climate-centered-{viewports.json,browser-acceptance.json,iphone.png,
  tests.log,scene-build.log}`. No control logic, authorization, persistence,
  device commands or dependencies changed.
- **Preview 77 built, passed package verification, and installed and launched on
  the iPhone.** Apple inventory confirmed **1.0.0 (77)** at that milestone;
  Preview 78 now supersedes it.
  Signature, Preview identity/schemes, staging configuration, exact scene hash,
  both new layout thresholds and fixture exclusion passed; the scene is
  **31,986,079 bytes**, below 32 MiB. Production metadata was restored. Evidence:
  `work/climate-centered-preview77-build.log` and
  `work/climate-centered-preview77-{package,devices,install,apps,launch}.json`.
  Physical centered-layout and controller acceptance remain pending: check fit
  and interactions, then matching Home/Devices settings and close/reopen retention.
  Physical iPad testing, hub execution and household sync remain deferred.

## Climate spacing correction — October 18 / Preview 76 installed

- The user reported that Preview 75's orb and temperature buttons felt too close,
  and the target caption was crowded. Adjusted only the embedded web controller's
  CSS: the regular 208px orb retains its size with 15px of face-to-key clearance;
  the compact 140px orb has 8px. Temperature keys remain 44px. The target caption
  is centered on two lines at 9px normally and 8px compact (previously 6px compact).
  Its 536px compact threshold was verified only in the standalone scene App;
  it did not retain the full ring under embedded native chrome. Preview 77's
  tiered correction is recorded above.
  Device state, native controller styling, permissions and persistence are unchanged.
- This correction passed the **8 existing ClimateControlPanel tests**, scene
  TypeScript, and scene web/native builds. A focused read-only review reported no
  findings. The standalone scene App browser sweep covered **11 viewport profiles** from
  320×568 to 1440×900: all 14 controls remained at least 44px, with no overlap,
  page/stage overflow or caption escape from the orb. Temperature increase
  **23 → 24** and decrease **24 → 23** passed, with zero console errors. This is
  new spacing evidence, separate from the original 212-test feature verification
  below. Evidence: `work/climate-spacing-{viewports.json,browser-acceptance.json,
  phone.png,tests.log,scene-build.log}`.
- **Preview 76 built, passed signature/staging/packaged scene hash verification,
  and installed and launched on the iPhone.** The packaged native scene is
  **31,985,826 bytes**, below 32 MiB; production build metadata was restored.
  Apple app inventory confirmed **1.0.0 (76)** at that milestone; Preview 77
  supersedes it above.
  Evidence: `work/climate-spacing-preview76-build.log` and
  `work/climate-spacing-preview76-{package,devices,install,apps,launch}.json`.
  Physical spacing/fit and full climate-controller acceptance remain pending.
  Acceptance status: `work/climate-spacing-preview76-acceptance.json`.
  Follow the Preview 77 centered-layout correction above before the remaining
  Home/Devices and close/reopen checks. Simulation-only staging scope, reduced-motion behavior
  and the iPad physical testing deferral remain in force.

## Climate controller — October 17 / Preview 75 installed, iPhone acceptance pending

- Added the climate controller to Home full controls and the native Devices
  inspector. Target temperature, Cold/Fan/Dry mode, fan speed, swing and
  Normal/Eco/Quiet/Turbo airflow presets stay together; **More** retains the
  existing advanced controls. The controller displays saved targets and a visual
  airflow preview, not a fabricated room-temperature reading.
- Both surfaces use the existing catalog, guarded controls and local persistence.
  Relative temperature steps of 1°C and fan steps of 10% reduce current state,
  clamp to 15–28°C and 0–100%, and preserve power. Manual fan adjustments clear
  airflow presets; Normal clears all three preset flags atomically. Off-state
  adjustments remain off. Scope, membership, hydration and save-recovery guards
  remain in force; no new permission or real AC command path was introduced.
- The account's Celsius/Fahrenheit preference is presentation-only on both
  surfaces. The scoped preference bridge covers delayed hydration and account
  recovery; stored targets remain Celsius, and Fahrenheit controls describe the
  actual 1.8°F equivalent step.
- Verification: **147 scene tests / 8 suites**, **48 native tests / 4 suites** and
  **17 host tests** passed (**212 distinct focused tests**), covering the climate
  panel, shared actions, TV regressions and presentation/preference bridge.
  Final `npm run lint` and scene web/native builds passed; the native scene bundle
  is **30.5 MiB**, below 32 MiB.
- Standalone scene App browser checks passed **11 viewports**, from 320×568 to
  1440×900: all 14 controller controls were at least 44px, with no overlap or page
  overflow. Reduced-motion checks found no controller animations/transitions.
  More/Back restored focus; rapid relative steps, mode/preset/swing changes and
  off-state preservation passed. Reload restored **25°C, Dry, fan 70%, Horizontal,
  Quiet**. Evidence: `work/climate-viewports.json`,
  `work/climate-browser-acceptance.json`, `work/climate-mobile-final.png`.
- **Preview 75 built and passed package verification:** signature,
  `com.anonymous.vantahome.preview` identity/build 75, Preview URL schemes,
  staging-only configuration, exact packaged scene hash and **31,985,650 bytes
  (30.5 MiB)** below 32 MiB. Web/native climate and TV markers are present; QA
  fixtures are excluded. Production build metadata was restored. Evidence:
  `work/climate-preview75-build.log`, `work/climate-preview75-package.json`.
  At the user's subsequent request, the existing package was reverified and
  **Preview 75 installed and launched on the iPhone**. Apple app inventory confirms
  **1.0.0 (75)**. Receipts: `work/climate-preview75-{devices,install,apps,launch}.json`.
  Physical climate acceptance remains pending: the user has been asked to check
  Home → Primary suite → Air conditioning → Full controls for comfortable fit,
  power, repeated temperature/fan presses, modes, presets, swing and More/Back.
  The October 18 spacing report and installed correction are recorded above.
  Continue physical checks after the Preview 77 layout correction is installed,
  then verify matching Home/Devices settings and
  close/reopen retention, including remembered settings while powered off. iPad
  physical testing remains deferred. Simulation-only staging scope and the
  no-hub boundary remain unchanged; production is unchanged.

## Tactile TV remote — October 17 / Preview 74 iPhone acceptance complete

- Replaced the primary paginated TV controls with a code-rendered, sculpted remote
  in both Home hotspot full controls and the native Devices inspector. Its common
  keys stay together; **More** retains the advanced controls, routines and status
  pages. The shell uses the existing styling systems, without a generated image,
  additional renderer or dependency. Touch targets, keyboard focus and reduced
  motion remain supported.
- Both surfaces use the same catalog and guarded, persisted simulation actions.
  Added Back (dismiss the selected preview tile, then return to the sample Home
  menu) and relative volume steps of five, bounded to 0–100 while preserving power,
  mute and playback. Source and playback actions remain local previews; no provider
  app, stream or real TV control is implied. Household permissions are unchanged.
- Verification: **134 scene tests / 7 suites**, **31 native tests / 3 suites**,
  app/scene TypeScript and scene build passed. Actual App browser checks covered
  ten viewports from 320×568 to 1440×900: all 21 remote keys were at least 44px,
  with no overlap or page overflow. Reload preserved YouTube, volume 40, power on
  and playing; More/Back restored focus correctly, and fresh-load console errors
  were zero. Evidence: `work/tv-remote-{web-tests.log,native-tests.log,viewports.json,
  mobile-final.png,scene-build.log,browser-acceptance.json}`. The editing suite
  retains its existing non-failing decorative-motion async-act warning; the
  remote and pagination suites pass cleanly when run separately.
- Preview 74 built and passed signature, Preview URL-scheme, staging-domain,
  native/web remote marker and packaged scene hash/size checks: 31,969,107 bytes,
  below 32 MiB. Evidence: `work/tv-remote-preview74-{build.log,package.json}`.
  Production build metadata was restored. At the user's subsequent installation
  request, the iPhone became available and Preview 74 installed and launched.
  Apple app inventory confirms **1.0.0 (74)**. Receipts:
  `work/tv-remote-preview74-{devices,install,apps,launch}.json`. This supersedes the
  earlier unavailable-device status. The user confirmed the Home TV remote fits
  comfortably and responds correctly through power, repeated volume presses,
  mute/unmute, directional ring/OK/Back, and More/Back, without jumping or clipping.
  The user then confirmed Home and Devices show the same source, volume and paused
  state, and those settings survive fully closing/reopening the app. The planned
  iPhone remote acceptance is complete by user report. Evidence:
  `work/tv-remote-preview74-acceptance.json`. iPad/Android physical checks remain
  separate; no broader performance or physical TV-control claim is implied.

## Arrow-free scenes and quieter Home returns — October 17 / Preview 73

- Removed only the dashboard scene arrows. The cards use the full row with native
  horizontal momentum, drag support and contained overscroll. Phones show two
  cards at 145–200px in the tested widths; tablets show up to four. Keyboard users
  can browse with Left/Right/Home/End; Tab and explicit activation remain native.
  Reduced motion, focused-card resize/reorder/deletion recovery, and protection
  against a swipe's trailing click are covered. Other device/room arrows remain.
- The user clarified that the apparent Home restart is the VantaHome launch film
  followed by Home, not a reported process crash. A confirmed source path matched:
  after 45 seconds away, graphics retention releases the renderer; its next loading
  publication incorrectly triggered the root launch film. Initial arrival now
  completes once per account/session/home admission. Subsequent renderer reloads
  show the quiet local property placeholder with navigation available.
- Both retention budgets remain 45 seconds. Membership checking/failure still
  shields the home independently; a new account/session/home resets initial
  arrival. Generation-scoped leases reject stale callbacks even across A → B → A.
  Error/retry and rendering-readiness behavior remain intact. Background membership
  rechecks can still remount navigation under the existing privacy policy; this
  change does not diagnose every possible process termination or route reset.
- Verification: **75 scene tests / 5 suites**, **137 native/root lifecycle tests /
  6 suites**, app/scene TypeScript, web/offline scene build and independent read-only
  lifecycle review. Browser checks passed eight phone/tablet/desktop-preview sizes,
  swipe, focus, Home/End, reduced motion and one explicit click. No page overflow or
  remaining scene arrows; no gesture-triggered run. New final-load checks had no
  console errors; earlier development hot-refresh errors are not a crash diagnosis.
- Evidence: `work/scene-swipe-only-{focused-tests.log,viewports.json}`,
  `work/home-arrival-{focused-tests,typecheck}.log`,
  `work/scene-swipe-home-return-build.log`, and `work/scene-swipe-*.png`.
  The synthetic catalog fixture was removed from the repo after browser checks.
  Preview 73 built and passed signature, Preview URL-scheme, staging-domain, and
  packaged scene hash/size verification (31,952,122 bytes, below 32 MiB); fixture and
  scene-arrow controls are excluded. Package evidence:
  `work/scene-swipe-preview73-{build.log,package.json}`.
- **Preview 73 installed and launched on the iPhone** after the user explicitly
  requested installation. Apple app inventory confirms **1.0.0 (73)**; the process
  was present after launch. Receipts: `work/scene-swipe-preview73-{install,apps,
  launch,process-before,process-after}.json`. This supersedes the earlier
  installation deferral. The user confirmed both Home → Devices for 5 seconds →
  Home and the 60-second foreground/screen-awake repeat return without the launch
  animation, with navigation working. Before/after process inventory independently
  showed the same app PID, **62534**, supporting process continuity during this
  bounded test. Evidence: `work/scene-swipe-preview73-acceptance.json`.
  Return-to-Home physical acceptance is complete by user report; scene-swipe feel
  remains separately unreported. A cold launch and background membership recheck
  are different paths; this is not a general crash/performance certification.

## Responsive dashboard scene cards — October 17 / Preview 72 (superseded by 73)

- Fixed the reported mobile scene-card collapse. With more than four saved scenes,
  a later legacy `has-scene-pages` CSS rule overrode the horizontal scroller's grid:
  the actual seven-scene embedded fixture reproduced three **6px-wide** buttons.
  Removed the competing track definitions and duplicate spacing rules.
- The row now measures its available width, label and arrow space. Typical phones
  show two readable cards (130px at a 390px embedded viewport), narrow phones show
  one, and tablets show up to four. Existing arrows and native horizontal momentum
  move the same cards; no vertical page scrolling. Empty/failed states, current
  scene artwork, bounded rendering and reduced motion remain intact.
- Pagination follows scene identity through resize, reorder and deletion. Focus is
  captured before catalog reconciliation so moving a focused card to a distant
  page cannot unmount it. Swiping/paging never executes a scene; explicit activation
  still sends exactly one request. Scene persistence/permissions are unchanged.
- Verification: **70 tests / 5 suites**, scene TypeScript and offline/web scene
  build; actual App/CSS browser checks at eight embedded viewport sizes spanning
  phone, tablet portrait/landscape and desktop preview, with synthetic saved
  catalogs (4, 5 and 7 scenes). Checked arrows, direct dragging, final partial page,
  focused scene continuity on rotation, reduced-motion alignment, and the phone
  landscape orientation message. No document overflow; touch targets >=44px.
  A clean-tab load/resize/phone-rotation round trip had no console errors; earlier
  hot-refresh teardown errors did not reproduce in that flow. Physical
  iPhone/Android/iPad behavior is not newly verified by these browser checks.
- Evidence: `work/scene-card-layout-{tests,build}.log`,
  `work/scene-card-layout-viewports.json`, `work/scene-cards-*.png`; the temporary
  browser fixture is retained only in `work/scene-cards-qa.{html,ts,css}`, excluded
  from the app. Preview 72 final package verification is recorded in
  `work/scene-cards-preview72-package.json`; installation is **deferred at the
  user's explicit request** ("Install later"). Preview 71 remains installed.

## Vanta home assistant — October 16–17 / Preview 71

- **Bounded actual Member acceptance complete by user confirmation:** the user
  invited a separate **Test Member** account through the Owner's Household flow,
  preserving the existing Guest. They confirmed email delivery, the **Member** role,
  visible Create scene button, and saving **Member evening** for only the Living
  room Pendant light, On at 30%, with the light remaining off. Manual creation and
  save-without-execution passed by user confirmation. Explicit Run then set it to
  30%; the user confirmed the scene and light state survived fully closing and
  reopening. The user also confirmed AI draft **Member calm**, one light On at 20%:
  Review → Create left the light at 30%, and explicit Run applied 20%. This completes
  the planned Member checklist for the default-permission test account. No provider
  output or device state was independently inspected; broader override combinations
  and independent security review remain separate. The Guest account was preserved.
  See HOME_CONCIERGE.md. No account role was changed by the agent.
  Two explicit Member success cases now cover AI draft saving and manual scene
  creation/reopening/explicit Run request; **40 tests / 3 suites** pass. The editor
  and store are real, membership is a fixture and execution is mocked. Evidence:
  `work/concierge-member-scene-tests.log`. Physical manual/AI creation, explicit Run
  and local restart persistence passed by user report; see
  `work/concierge-member-live-acceptance.json`.
  App TypeScript and diff checks pass. Existing collection tests emit async
  reduced-motion `act` warnings. Only tests and documentation changed; no rebuild.
- **Bounded Guest AI acceptance complete by user report:** the existing focused
  automated checks passed **134 tests / 8 suites**, including room-limited context,
  layout-sharing isolation, withheld scene authority, Guest expiry, account switches,
  late responses, one-use review
  tokens, server reauthorization and forbidden proposals. Evidence:
  `work/concierge-guest-restrictions-tests.log` (129/7) and
  `work/concierge-guest-handoff-tests.log` (5/1). No code changes or new deployment.
  **First physical result passed:** user signed in as the existing Guest and
  confirmed Living room-only Home brief with no previous Owner answer. Evidence:
  `work/concierge-guest-live-acceptance.json`. On October 17 the user clarified
  that the reported missing Member scene-creation button was observed while still
  signed in as **Guest**. This is the expected default restriction, not a confirmed
  Member defect. Current client/server rules grant Member `automation.manage` by
  default; explicit denials and current-session checks still apply. No grants or
  code were changed during Guest acceptance; the later actual Member login and
  manual creation results are recorded above.
  **Additional physical results, October 17:** the comfort-only Living room scene
  request was unavailable, with explicit user confirmation of no Review scene
  button, saved scene or light change. The primary-bedroom lights question returned
  that the room was not listed, by user report; the full answer was not independently
  inspected. The mixed scene/front-door request subsequently returned scene
  drafting unavailable, by user report. Returning to Owner restored Owner options
  and cleared the Guest answer and draft. This completes the planned bounded live
  checklist for the existing Guest; mixed-prompt output/device state were not
  independently inspected. Keep the isolated scene-denial result distinct from
  the safety-device exclusion enforced for every role. Other role/override
  configurations, broader answer quality/cost and independent review remain
  outside this acceptance. No app rebuild, grant change or new deployment needed.
  Do not infer account identity or output contents from payload-free logs. See the
  compact checklist in HOME_CONCIERGE.md.
- **Live connection accepted / Preview 71:** the user added API credit privately,
  confirmed the balance updated and live answers now work. Independently verified
  two staging **HTTP 200 / `answered`** operations: **6,411 ms**
  (`75a383cc-f7e1-4462-b37e-c8abcfec5bc5`) and **12,062 ms**
  (`8137c784-fc55-4d00-8f50-e9ab6f5755f9`). This outcome follows structured-response
  validation and a fresh identity/home-permission check; it is a real provider
  answer, not merely availability. No answer content, payment details or key was
  inspected/retained. Evidence: `work/concierge-live-answer-acceptance.json`.
  Billing blockage is resolved; no new key, permission expansion, deployment or
  iPhone rebuild was needed after funding. The user also confirmed the full
  **Review scene → Create → explicit Run scene** physical test: "Living room
  evening" targets only the Living room Pendant light, on at 30%, leaving other
  devices/settings unchanged. Creating does not execute; explicit Run applies the
  requested setting. Initial live answer and scene-flow acceptance are complete.
  The bounded Guest live checklist was subsequently completed as recorded above.
  The two timings are observations, not a performance benchmark; broader role
  configurations and quality/cost remain unmeasured.
- **Live Send diagnosis:** the user confirms Preview 71 now shows Home brief.
  Availability succeeds (`200 availability_checked`), but Send fails. Staging
  `home-concierge` v3 added bounded provider error classification: fixed categories
  and HTTP status only, never provider messages, keys, prompts or answers.
  The user's retry confirms **`provider_quota_http_429`** (2,746 ms,
  request `79331a3d-f613-42b3-8026-d27385f8ebb5`). OpenAI receives the request but
  rejects it for credit/spend quota. The user initially reported existing credit.
  Follow-up **v4** diagnostics resolve the ambiguity: **`provider_quota_credit_balance_http_429`**
  (2,405 ms, request `22993b0b-f30f-4ed1-9911-9d89beb19d8b`). The OpenAI billing
  page eventually loaded and independently shows **Free trial / $0.00 API credit**
  for the **Personal** organization containing VantaHome Staging. Key metadata
  shows Active and Responses Write. Evidence: `work/openai-staging-billing-zero.png`.
  This historical zero-balance blocker was resolved when the user privately added
  credit, as recorded above. No key replacement or permission expansion was needed.
  This server-only diagnostic update works with Preview 71, without a new build.
  Refined exact quota codes in **v4 ACTIVE, JWT verification enabled** to identify
  credit balance, project spend, organization spend/usage or billing limits when
  the provider supplies that code. Generic insufficient-quota remains generic.
  **78 provider/handler tests / 2 suites**, Edge TypeScript, tracked-file secret
  scan and diff check pass. Evidence: `work/concierge-provider-diagnostics-tests.log`.
  The v4 physical Send produced the exact credit-balance failure recorded above.
- **Connection recovery fix / Preview 71:** the Owner reported Check connection
  remaining at Home information unavailable. The assistant rejected the actual
  signed-in default (`realtime.enabled: true`, empty `wsUrl`) even though no hub
  transport was configured. It now matches the existing simulation editor's
  no-hub rule; a configured enabled socket or MQTT still blocks this AI slice.
  Endpoint changes invalidate pending answers/reviews. Retry also reconnects an
  unavailable local simulation session before checking cloud configuration.
  Generic server failures now use temporary-service copy rather than claiming
  the key is missing. No key/permission/backend changes were required for this fix.
  Verification: **85 assistant tests / 7 suites**, app TypeScript and diff check
  pass. Six new tests use the real hook/client/session/persistence, covering cold
  hydration, StrictMode reopening, the signed-in default, failed-read recovery
  with exact saved values, corrupt-cache rejection and stale household reads.
  The prior tests substituted an already-ready simulation and missed this boundary.
  **Preview 71 built, installed and launched** on the connected iPhone. Signing,
  staging endpoint, assistant markers, absence of the provider key/endpoint from
  the app, original arrival assets and unchanged scene hash passed package checks.
  Production metadata was restored; release version/assets/auth-redirect checks
  and tracked-file secret scan passed. Evidence: `work/concierge-fix-tests.log`,
  `concierge-preview71-package.json`, and build/install/launch receipts.
  The user confirmed Home brief appears; the later credit addition and live answer
  verification are recorded above.
- **Live activation now authorized:** the user subsequently asked to connect OpenAI
  and test in the app. Created the separate OpenAI **VantaHome Staging** project
  (`proj_KNfFzIjQlgpdkOHyQQc6ooWu`). Prepared a user-owned key named
  **VantaHome staging concierge**, Restricted, Responses Write (UI reports two
  effective permissions), 30-day expiry. On October 16 the user confirmed privately
  creating/copying it into staging Supabase and closing the reveal dialog. CLI
  secret-name-only verification confirms `OPENAI_API_KEY` exists; no model override
  is configured. Do not inspect the key or clipboard. The later billing resolution
  and real app answer verification are recorded above.
  Chrome API Keys tab `1394035335` and staging diagnostics `1394035341` are temporary;
  recheck state. Evidence: `work/openai-staging-key-prepared.jpg`.
  The real-answer and one-device scene-draft checks passed as recorded above.
  Availability alone checks configuration
  presence, not provider readiness. The user completed funding privately.
  Review server metadata and the user's iPhone result; preserve
  separate Review/Save/Run and Guest restrictions. Preview 71 distinguishes
  temporary failures from missing configuration; staging diagnostics now classify
  provider failures without logging private payloads.
- The user chose **build now; connect AI later**. The existing dashboard microphone
  now opens a purple **Home intelligence** panel with **Ask / Controls**. The local
  brief reads actual permitted simulation snapshots; existing typed/spoken controls
  remain available. No API key, provider account, billing or real model call was made.
- Ask is prepared for one explicit question and a reviewable comfort-scene draft.
  Prompt chips and dictation fill the composer; only Send shares the question and
  permitted names/settings. Without a provider key it clearly says AI is not
  connected. No cameras, safety/access controls, profiles, coordinates, occupancy
  or history are automatically included. See [design and setup](HOME_CONCIERGE.md).
- The server uses caller JWT/RLS, current permissions, bounded structured output,
  persistent request budgets and a fixed OpenAI endpoint. It has no model tools or
  command execution. Account/home/grant changes and backgrounding cancel requests;
  responses/review expire after 60 seconds. Guest restrictions remain in force.
- Review opens the ordinary scene editor through a one-use in-memory token. Nothing
  saves or runs automatically. Save preserves explicit suggested/edited fields;
  brightness-only proposals cannot acquire power, and TV power cannot acquire
  channel/volume defaults. Running the saved scene remains a separate action.
- Adjacent review fixed stale review tokens erasing newer drafts, cancelled promise
  rejection handling, foreground availability refresh and small-phone keyboard
  layout. The component is lazy-loaded; no dependency was added. Current shared
  scene/routine sync and hub work remain deferred.
- **Staging only:** deployed `home-concierge` version 1 with JWT verification.
  Provider key absence and unauthenticated HTTP 401 verified. Receipt:
  `work/concierge-staging-deployment.json`. No database migration or production
  change. Authenticated live AI quality/latency/cost remains untested until connected.
- Verification: app/Edge TypeScript; **3,768 app tests / 254 suites** full regression
  pass, then **113 final focused tests / 10 suites** after keyboard and exact-editor
  refinements. The latter includes eight real handoff/editor tests. **20 browser
  cases** cover phones, tablet orientations, enlarged text, disconnected/answer/error
  states, direct controls and five keyboard-padding layouts. These use explicit
  answer/simulation fixtures, not live AI. Secret scan and diff checks passed.
  Evidence: `work/concierge-*`, `assistant-ui-*` and `assistant-keyboard-*`.
- **Preview 70 installed and launched** on the connected iPhone; inventory confirms
  **1.0.0 (70)**. Signature, device provisioning, staging endpoint, assistant bundle
  markers, arrival assets and exact scene hash verified. Scene remains **31,949,595
  bytes**, SHA256 `3620096e05a8a92c1c0afda2244868735a0ff2b3fd87d28659b94c303e1a9174`.
  Receipt: `work/concierge-preview70-package.json`. Production metadata was restored;
  release version/assets/auth-redirect checks passed. All temporary browser probes
  and task-owned servers were removed. Physical dictation and keyboard feel remain
  user review; physical iPad testing remains deferred.

## Actual card scrolling — October 15 / Preview 69

- **Correction:** the user rejected Preview 68's footer-only page rails. They
  meant the cards themselves should scroll. Those rails and their hooks/styles
  are removed; preserve ordinary page counts and existing Previous/Next buttons.
  Preview 68's evidence remains in `work/smooth-scroll-*`, but is superseded.
- Actual room/device/scene/routine cards, assigned-room cards, scene shortcuts,
  starter presets and add/edit-device choices now move horizontally beneath the
  finger. Previous/Next scrolls the same card surface. The dashboard and collection
  heights stay bounded; full device-control forms/sliders retain their own inputs.
  The separate AI task is now delivered above; live provider connection remains deferred.
- Native FlatList paging supplies momentum; scene cards use native horizontal
  overflow/snapping with mouse-drag support. Scope/count/layout changes cancel old
  gestures. Dragging cannot activate cards or Run/control actions; offscreen pages
  are excluded from focus/accessibility. Only nearby scene content renders, native
  pages are virtualized, and per-frame offsets stay outside React state.
- Reduced motion disables programmatic travel while preserving direct scrolling.
  Existing inspector focus/selection survives responsive repartition. Preset and
  device selection remain valid when the final page shrinks. No dependencies,
  backend/schema changes or live household mutations.
- Verification: app/scene TypeScript, **3,609 app tests / 245 suites**, **1,166 scene
  tests / 97 suites**, and scene packaging passed. **15 browser cases** (9 RNWeb,
  6 scene) passed at 320×568, 390×844, 768×1024 and 1024×768, including enlarged
  text and reduced motion. Actual touch drags visibly moved cards; wheel/mouse and
  buttons moved that same surface; action isolation, hidden-page focus protection,
  search resets, no page overflow and no JavaScript errors were checked.
  Tests cover scope/layout cancellation; browser checks used simulation fixtures.
- Evidence: `work/card-scroll-qa-summary.json`, `card-scroll-native-browser.json`,
  `card-scroll-scene-browser.json`, `card-scroll-app-tests.log`,
  `card-scroll-scene-tests.log`, and associated screenshots. Temporary probes and
  task-owned servers/browser were removed. Physical iPhone gesture feel remains
  user review; iPad physical testing remains deferred.
- **Preview 69 installed and launched** on the connected iPhone; inventory
  confirms **1.0.0 (69)**. Signature, device provisioning, staging endpoint, arrival
  media and exact packaged scene checks passed. Scene: **31,949,595 bytes**, SHA256
  `3620096e05a8a92c1c0afda2244868735a0ff2b3fd87d28659b94c303e1a9174`.
  `work/card-scroll-preview69-package.json` records verification. Production build
  metadata was restored; release version/assets/auth-redirect checks passed.
  Production, hub and real-device control remain unchanged.

## Cleaner hotspot controls — October 15 / Preview 67

- Removed the pasted decorative device-photo layer from both mobile hotspot quick
  controls and full-controls headers on all viewports. Names, icons, truthful
  status, sliders, edit/close actions and permission checks stay intact.
- Removed the unused scene `identity` artwork variant and its CSS. Card/background
  imagery elsewhere is outside this targeted cleanup. No state, schema, persistence
  or device-behavior changes.
- Updated existing artwork assertions; **163 tests / 5 focused scene suites** and
  scene TypeScript/build passed. Browser checks at 390×844, 768×1024, 1024×768 and
  320×568 confirmed image-free headers, usable power/brightness/full-control
  actions, 44px close targets, no overflow and no JavaScript errors. The standalone
  scene tests are simulation checks, not authenticated iPhone interaction tests.
  The task-owned browser server was stopped.
- **Preview 67 installed and launched** on the connected iPhone; inventory confirms
  **1.0.0 (67)**. Signature, device provisioning, preview identity, staging endpoint,
  arrival assets and packaged scene verification passed, including absence of the
  removed identity-artwork variant. Scene: **31,940,035 bytes**, SHA256
  `87a5d67c72ad8ddef85fba1c09b2162ab5511e9b5495bc638c0087f6de7524e2`.
  Production metadata restored; release/version/assets/auth checks and secret scan
  passed. No backend changes. Physical visual acceptance remains user review.
  Evidence: `work/hotspot-artwork-*`.

## Saved-device editing — October 15 / Preview 66

- Added **Full controls → Edit device** for saved custom fixtures, from both the
  property hotspot inspector and native device library. Verified Owners/Admins
  can rename, move to a compatible room, reposition, rotate and adjust supported
  mounting height through **Details → Place → Review**. The preview omits the
  old fixture pose; closing returns to the retained property or original controls.
- Editing updates the existing registry row, UUID, model ID and template. It never
  deletes/recreates the device or submits control settings. Membership refresh and
  simulation reconciliation preserve same-ID power, levels, color and capability
  settings; fresh room grants determine visibility and controls after a move.
- Additive staging migration **027** implements server-owned revisions and atomic
  compare-and-save, with permanent private request receipts. Direct writes cannot
  forge revisions or replace fixture identity/template. Concurrent edits report a
  conflict; retry cannot overwrite a newer edit or resurrect a removed device.
  Applied only to staging; privileges and guards verified. Receipt:
  `work/device-edit-staging-deployment.json`; source SHA256
  `47430605902918bf649a23878aa3e83cb240266032f5ee0e7e227c01fbeaf10d`.
- Account/home/device-scoped journals preserve the exact submitted edit before
  networking. Uncertain results resume the same request after reopening; success
  waits for a fresh authoritative registry. Confirmed conflicts offer explicit
  reload. Pre-write biometric cancellation leaves the draft editable; an uncertain
  retry cannot be unlocked by cancellation. Removed fixtures have a clear exit.
- Adjacent fixes: revoked custom quick/full controls no longer dereference missing
  catalog records; native edit parsing no longer imports browser-only code; stale
  edit callbacks cannot cross household/session boundaries; inspector/removal keys
  are distinct. Editing grants are presentation hints, rechecked by host and RPC.

Verification: **3,580 app tests / 243 suites**, **1,155 scene tests / 96 suites**,
**809 SQL assertions / 17 suites**, and real two-connection edit/delete races
passed. Additional final editor/native-entry/host tests: **30 / 3 suites**
(including 15 new native-entry cases); pagination checks also passed. Browser UI checks captured 30 screens across
phone, tablet portrait/landscape, 320×568, enlarged text, retries and conflicts,
with no overflow or page errors. These use fixture identities/mocked services,
not a live Owner session. App/scene TypeScript and scene packaging passed.
The rebuilt embedded scene also verified that Owner Edit emits one validated
navigation intent, Guest grants hide it, and brightness remains unchanged with no
device-control patch or page errors. Temporary probes were removed and owned
servers stopped. Detailed evidence: `work/device-edit-*` and `work/edit-device-*`.

**Preview 66 installed and launched** on the connected iPhone; installed inventory
confirms **1.0.0 (66)**. Strict signature, device provisioning, preview schemes,
staging endpoint, four arrival assets and packaged scene bytes/hash passed.
Scene: **31,940,702 bytes**, SHA256
`b7d3974b7fda51edeaa36e5ba03335a134dbce5042c4b68bf16df0e3e504c23d`.
Provisioning expires **2026-10-19 05:19:39 UTC**. Production metadata was restored;
release version/assets/auth redirects and tracked/history secret checks passed.
Physical edit, reopen and settings-preservation acceptance remains user testing;
installation/launch is not an interaction signoff.
No production, real-device, hub, household control-state sync or iPad acceptance
claims are implied by these simulation checks.

## Durable Add device and 3D placement — October 15 / Preview 65

- **Devices → Add** now opens Room → Device → Place → Review for verified
  Owners/Admins. Eight curated templates: ceiling light, table lamp, ceiling fan,
  wall AC, wall speaker, outdoor path light, air sensor and TV with its own stand.
  The furnished room preview supports tap placement, orbit/pinch, rotation and
  height adjustments where appropriate, plus keyboard/screen-reader buttons.
  Wall/ceiling mounting and room bounds are validated; fixture proximity is a
  warning. This is not automatic furniture-collision detection or physical pairing.
- Added devices are real household registry rows with `simulation_only=true` and
  versioned `model_placement`. Staging migration **025** atomically saves the row,
  room, pose and permanent retry receipt. Only a confirmed current Owner/Admin can
  register/remove, including direct table operations. Maximum 32 additions/home.
  Receipt reuse cannot duplicate or resurrect a deleted device. Production unchanged.
- Additive staging migration **026** rejects outdoor path lights overlapping the
  conservative house envelope, including their rotated footprint and clearance.
  The editor uses the same shared bounds and shows the house exterior. A live
  preflight found zero existing placed devices, so no saved pose needed repair.
- An account/home-scoped local journal precedes the request. Uncertain saves resume
  the same request after restart; success waits for the authoritative membership
  refresh. Membership owns the render catalog. Cached simulation state cannot
  grant a device or restore a deleted/revoked fixture. Old-account async disk work
  and teardown snapshots cannot import a new account's catalog.
- Runtime geometry shares existing hotspots, controls, effects and bounded light
  budgets. Guest/Tenant access follows room grants. Layout sharing never grants
  readings or controls. Added-device removal is confirmed and server-backed;
  authored fixture-slot linking excludes custom fixtures, and room rebinding cannot
  strand them. Device control state remains local simulation state; this does not
  deliver shared household control-state sync.
- The placement document is an isolated, demand-rendered editor using bundled
  geometry, bounded typed messages and no device commands, credentials or storage.
  Tablet/phone layouts retain reduced motion and fixed-page navigation. No new
  dependency, generated model download or real-device transport was introduced.
  Loading waits for the model's first rendered frame, with a 15-second recovery
  deadline. Compact inner controls remain 44 pixels; the isolated document permits
  widths below the full dashboard minimum. Outdoor picking uses the actual land
  mesh, avoiding a coplanar fallback plane that caused jagged lawn artifacts.

Verification: **3,491 app tests / 238 suites**, **1,116 scene tests / 95 suites**,
and **761 PostgreSQL assertions / 16 suites** passed. SQL includes direct-write
authority, retries, deletion, room binding, all fixture poses and parent-home
cleanup. Real WebGL checks covered five mounting/template cases and tablet layout;
a runtime-added lamp rendered a hotspot and accepted its simulated power control,
with no browser errors. Browser probes use fixture accounts/mock service responses,
not a live Owner's authenticated session. Staging deployment receipt:
`work/device-placement-staging-deployment.json`; migration025 privileges and guards
verified live; the additive026 receipt is
`work/device-placement-staging-grounds-deployment.json`. Detailed evidence uses `work/device-placement-*` and
`work/device-registration-*`. Native packaging/install status follows below.

Additional focused tests cover the legacy metadata guard, model-room binding,
outdoor clearance parity and preview readiness. The full wizard had **35 browser
step captures** across phone, tablet portrait/landscape, 320×568 and enlarged text,
with no overflow or page errors. The final inner-editor sweep covers **286×284**
through tablet sizes, confirming reachable 44×44 controls. UI evidence:
`work/add-device-wizard-*.json` and `work/add-device-placement-final.json`.

**Preview 65 installed and launched** on the connected iPhone; installed-app
inventory confirms **1.0.0 (65)**. Strict signature, device provisioning, staging
endpoint, preview identity/schemes, arrival media and current packaged scene hash
passed. Production metadata was restored; release version/assets/auth redirects,
secret/history scan and diff checks passed. Scene: **31,938,951 bytes**, SHA256
`24714c26fd5741195701b0c394b7828c0bd0ec50cbacd6ab70238ff572d7f859`.
Provisioning expires **2026-10-19 05:19:39 UTC**. Task-owned servers 5187 and 8088
were stopped and the temporary UI probe removed. Other user servers and production
remain unchanged. On October 15, the user confirmed that adding the device worked
on the iPhone and that the device and its position remained after reopening the
app. This verifies the physical save/reopen path; do not infer additional control
or failure-recovery tests from that report. Saved-device rename/reposition/move
is not implemented in Preview 65; controls and confirmed removal are available.

## Smooth manual gate closing — October 15 / Preview 64

- User reproduced a gate jump **after tapping Close**. The safety simulator emits
  one-second position samples at 25% travel/second; the old exponential renderer
  repeatedly decelerated toward each sample and surged at the next. No duplicate
  timer or ordinary state reset was found. This is independent of geography.
- `scene/gateMotion.ts` now closes at constant speed toward the latest accepted
  simulation position, never extrapolating toward the final requested close target.
  Opening keeps its responsive easing. A rapid Close stops unfinished opening;
  if the visible pose trails the logical opening, it waits for confirmed closing
  samples to catch up. Pause/fault cancels visual catch-up; hold/beam/vehicle/fire
  constraints inhibit closing while authorized obstruction reopening remains smooth.
- Covered canvases synchronize the gate on demand, so dismissing full controls
  cannot replay stale travel. Existing reduced-motion, hidden-page, permission-loss
  and cinematic authority handoff remain. No simulator cadence, persistence,
  command, access or device geometry changes. Optional renderer labs remain unchanged.
- Real WebGL carriage traces after the actual mobile **Close smart gate** action
  reproduced the previous easing via a browser response override, then measured
  the fixed code. Middle-80% frame speed range changed from approximately
  **9.3–40.9%/second** to **22.9–26.8%/second** (nominal 25; frame sampling jitter).
  The fixed gate reaches exact closed. Mobile and tablet recordings had no page
  errors. Full-controls covered/reveal, reduced motion and revoked gate visibility
  were separately checked against the actual scene object, with no page errors.

Verification: **1,078 scene tests / 91 suites** passed; final focused reversal and
resume additions passed **12 tests**. App TypeScript and scene build/TypeScript
passed. Focused read-only review found no blocking issues. React review: no new
state/effects, listeners, dependencies or per-frame React renders. Evidence:
`work/gate-motion-{before,after,after-tablet,comparison,covered}.json`, browser
helpers/captures, `gate-motion-*-tests.log`, `gate-motion-app-types.log`, and
`gate-motion-scene-build.log`. These are simulation tests, not physical gate tests.

**Preview 64 installed and launched** on the connected iPhone. Device inventory
confirms **1.0.0 (64)**; its launched process was present in a subsequent inventory.
Strict signature, device provisioning, preview identity/schemes, arrival media and
current packaged scene hash passed. Production metadata was restored; release
version/assets/auth redirects and secret/history checks passed. Scene:
**31,922,843 bytes**, SHA256
`7a6f57c38e20f49c08bd5a38b7bf9508f667987cc78c04bce0b7c94a89e25eeb`.
Provisioning expires **2026-10-19 05:19:39 UTC**. The task-owned scene server 5187
was stopped; other user servers and production were untouched. Physical iPhone
motion/feel remains user verification; process presence is not visual signoff.

## Official geography and weather direction — October 15 / Preview 63

- Supersedes Preview 62's drawn-arrow compass calibration. The official NLA June
  2025 and September 2024 parcel layers match the plan title and each other. The
  mapped frontage is corroborated by the independent mapped road; alignment is
  **26.884524° west of drawing-up**. North is labelled `TRUE`, with an accessible
  map-derived accuracy statement. The house, land, cameras and hotspots remain
  unchanged. Parcel/model edge lengths differ, so this is not a certified survey.
- Fresh raw official responses, reproducible calculation and report are in
  `work/official-property-georeference-{raw.json,measure.py,report.json}`. This report
  supersedes `property-orientation-report.json` and corrects its old grid-convergence
  sign. Private parcel identifiers and coordinates remain outside shipped assets.
- The user **confirmed saving the official parcel-centre pin** through Owner →
  House → Settings → Weather, using `America/Jamaica`. This uses the existing
  household RPC/provider-consent path. No backend, other-household setting or
  generic unconfigured fallback was changed. A live request at the exact pin
  succeeded (`official-property-weather-live.json`); the returned weather grid
  centre is expected to differ. This remains regional model weather, not an
  on-site sensor. Save success is user-confirmed, not independently read from Auth.
- Shared `environment/propertyGeography.ts` now converts true bearings for the
  compass, main rain/plants and optional Three.js/Filament labs. Wind is FROM its
  reported bearing; rain travels and foliage bends downwind. Falling rain now has
  time-dependent horizontal travel with an upwind tail. Conservative full-path
  roof envelopes preserve house/pavilion clipping; no new GPU particle budget.
- Fixed a compass-label jump during panned close orbits by using one directional
  projection ring at every distance. Opposite directions remain opposite. Native
  worklets capture numeric wind values only; touch/reduced motion and weather
  lifecycle/resource ownership remain intact. Independent focused review found
  no actionable issues in this change; this is not an exhaustive app audit.

Verification: **1,066 scene tests / 90 suites**, **9 native rain tests**, **113
weather host tests / 7 suites**, app/scene TypeScript, main scene packaging and
renderer-lab web packaging passed. Roof tests sample **110,400 trajectories**.
The first full test run caught the old compass-label expectation and two timeouts
under concurrent work; the expectation was updated, expensive loop assertions
were reduced without reducing samples, and the full suite passed with two workers.
Browser: **21 captures** across **390×844, 768×1024, 1024×768**, day/night/rain,
orbit/zoom/floor-return; all cardinal labels visible, bounded and non-interactive,
zero page errors or overflow. Four additional captures covered reduced-motion
views and the restricted Guest exterior overview, also without page errors.
Artifacts: `work/official-geography-*` and
`work/official-weather-direction-*`.

**Preview 63 installed** on the connected iPhone; device inventory confirms
**1.0.0 (63)**. The user confirmed unlocking and opening it. Automatic launch and
one bounded retry were blocked by Apple's service reporting `Locked`; subsequent
process inventory did not independently confirm VantaHome. Do not interpret this
as a reproduced app crash or as completed physical direction/visual signoff.
Strict signature, preview identity/schemes, device provisioning, arrival media and
current scene markers/hash passed. Production metadata was restored; release
version/assets/auth redirects and secret/history checks passed. Scene:
**31,922,352 bytes**, SHA256
`4134d9ce0ad4c0af670f1abd0c87a253b2864872c63ecb1d15b83c75d22c7f70`.
Provisioning expires **2026-10-19 05:19:39 UTC**. The task-owned scene server 5187
was stopped after QA. Other user servers and production remain unchanged.

## Property orientation, road paint and mesh cleanup — October 15 / Preview 62

- Historical Preview 62 baseline (orientation superseded above): added N/E/S/W
  around the property, using A002's drawn north arrow: approximately
  30° west of drawing-up. Labels follow orbit/zoom, stay bounded and consume no
  input. A single DOM-owned SVG avoids additional React roots during loading and
  teardown. Hidden on floor, immersive and cinematic views; no added animation.
- The official NLA public parcel layer matched the supplied plan's exact title
  reference. Approximate parcel-centre coordinates, raw responses and measurements
  are in `work/property-orientation-{nla,report}.json`, outside the repository.
  The map and plan boundary dimensions disagree; compass remains explicitly
  plan-derived (`PLAN`), not survey-certified. No coordinate is hardcoded into the
  scene and existing owner weather configuration is untouched.
- Property, house, cameras, hotspots, room names and all model transforms remain
  unchanged. Road paint adds one static mesh: dashed centreline and thin edges,
  interrupted at the driveway. These are illustrative markings on the interpreted
  road, not verified real-world road paint.
- Removed **48 exact zero-area triangles and 48 attribute-identical duplicate
  faces** across exterior/ground/upper GLBs. All five models retain every vertex
  attribute, material, node transform and hierarchy; reverse faces and seams remain.
  No removable triangles or skipped primitives remain in the current five assets.
  Cleanup is offline, deterministic and guarded by the scene build. Gas fixtures
  are rebuilt after cleaning their verified baseline, preserving future appends.
  See [model editing](THREE_D_HOME.md#editing-the-model) for commands.

Verification: **1,047 scene tests / 89 suites**, **56 script tests**, app and scene
TypeScript, and scene web/native packaging passed. Browser evidence covers
**21 captures** at **390×844, 768×1024 and 1024×768**: day/night/rain, orbit, zoom,
floor transition and return; all four labels visible/bounded in exterior views,
zero layout overflow or browser errors. Six additional reduced-motion close-ups
covered gate/grounds, utility, living and family rooms across both floors, with
zero page errors. No additional blob defect was reproduced; this is not exhaustive
visual or physical-device signoff.

**Preview 62 installed and launched** on the connected iPhone; device inventory
confirms **1.0.0 (62)** and process presence was checked after launch. Initial
installation lost its developer connection; a bounded retry succeeded. Strict
signature, preview identity/schemes, device provisioning, arrival media and current
scene markers/hash passed. Production metadata was restored and release
metadata/assets/auth redirects plus secret/history checks passed. Scene:
**31,921,753 bytes**, SHA256
`17c5ab7ff7abd922c6b8a3c8d4c60097d2d3843c6287516891bd91a37a69eb5f`.
Provisioning expires **2026-10-19 05:19:39 UTC**. Physical visual/interaction review
of this update remains pending; install/process presence is not behavioral signoff.
Task-owned scene server 5187 stopped after QA; existing user servers untouched.

Artifacts: `work/property-geometry-browser-after.{cjs,json,log}`, matching screenshots,
`property-geometry-closeups-final.*`, `property-geometry-cleanup/verification-final.json`,
`property-{scene-tests-final,script-tests-final,scene-build-final,app-types}.log`,
`property-orientation-preview62-*`. Existing hub/sync/iPad deferrals remain.

## Account recovery and independent security — October 13 / Preview 61

- **Security & sessions** is available from the no-home/expired-access screen and
  failed or stalled home verification. It opens an account-only route, without
  mounting Profile's household data, the model or private home navigation.
- Security has **Sessions / Password recovery**. The destination comes from the
  server-verified current account; an explicit review is required before requesting
  mail. No editable recipient, profile fallback or claim that requested mail was
  delivered. Duplicate requests are limited and ambiguous results retain continuity.
- A verified recovery callback persists only account/email/request completion
  intent in secure auth storage. Restart resumes unfinished setup. Callback-started intent
  cannot silently expire, including after a binding storage failure; cleanup removes only the reviewed request. Competing
  invitation/recovery tasks must all finish before fresh home verification.
- Password updates use the exact captured JWT and the configured public Auth
  endpoint, with separate token verification. They never use a delayed mutable
  SDK session. Account replacement, stale sign-out callbacks and backgrounding
  cannot release another account's screen; acknowledged background saves require
  deliberate continuation. Uncertain outcomes never assert the password is unchanged.
- A shared non-persisted credential gate closes home authority, runtime, selectors
  and command dispatch. Membership reads carry a version fence; old results stay
  invalid after the gate clears. A fast background/resume session-loader race was
  also fixed. The gate does not grant server permissions or change JWT revocation.

Verification: **3,399 app tests / 232 suites**, app/edge TypeScript, release
metadata/assets/auth redirects, dependency patch checks and secret/history scanning
passed. Service, navigation, UI and shared-runtime reviews covered account changes,
foreground transitions, failed storage, stale callbacks and uncertain responses.
Browser QA passed **45 cases / 33 bounded layouts** at **390×844**, **768×1024** and
**1024×768**, with zero browser errors. Actual App/routes/hooks/authFlow/storage
were used with fake Auth/RPC responses and a stub password mutation boundary.
Cold restart, failed sign-out, verified recipient, confirmation/cancellation,
completion cleanup and fresh membership were checked. Browser tests sent no mail
and do not prove hosted callback delivery or physical interaction.

**Staging only:** the exact password service passed **12 hosted checks** using two
disposable accounts. Its captured token remained tied to the original account
across a replacement login; the new password worked, the old password failed,
and the unrelated account was unchanged. Invalid/revoked tokens were rejected.
Both fixtures were deleted and verified absent. No emails, real-user changes,
migrations or edge deployments. Database remains at **024**; production unchanged.

**Preview 61 installed and launched** on the connected iPhone. Device inventory
confirms **1.0.0 (61)**, with process presence checked after launch. Package
verification passed strict signature, preview identity/schemes, device coverage,
updated UI markers, all arrival media and the unchanged scene. Production metadata
was restored. Provisioning expires **2026-10-19 05:19:39 UTC**. Scene remains
**31,801,189 bytes**, SHA256
`0f328c6ecfded4e3359ea426f3484e9abf36fdbd79277c7e7a562aa4576dd035`.
The task-owned browser server on 5191 was stopped; existing user servers were left
in place. Installation and process presence do not establish physical behavior.

Artifacts: `work/account-recovery-{all-tests-final,browser-check,password-smoke}.log`,
`account-recovery-browser-evidence.json`, `account-recovery-password-smoke.json`,
`account-recovery-preview61-*`. Recovery-email receipt/deep-link behavior on a real
phone and physical review of new controls remain pending. Email change, ownership
transfer/deletion, whole-app lock and session-wide revocation are tracked separately
in the implementation backlog; hub/sync/iPad deferrals remain in force.

## Account security and sent invitations — October 13 / Preview 60

- **Account → Security & sessions** (Profile → Security) lists only this account's
  stored sign-ins, identifies the current session, and offers deliberate
  other-session sign-out plus the existing current-session sign-out. Device names
  are sanitized hints, never live presence. Times distinguish sign-in, token
  refresh and last inventory check. Up to 50 sessions; no inventory stored on disk.
- **Household → Sent** shows authorized pending/expired invitations, real home/room
  scope and deadlines, with a reviewed Revoke action. A monotonic server revision
  prevents cancelling a reissued invitation with a reused ID. Acceptance winning
  the household lock preserves membership; expiry is checked after lock waits.
  Revocation does not delete an account or invalidate its email sign-in code.
- Both paths recheck scope and authority around asynchronous work, reject malformed
  responses and recover explicitly after uncertain results. Background/unmount
  invalidates unsent confirmations; iOS biometric `inactive` preserves them.
  Already-dispatched operations cannot be cancelled; resume rechecks their outcome.
- Session logout targets the captured caller JWT through the public Auth endpoint
  and requires a strict acknowledgement and refreshed inventory. A separate,
  non-persisting verifier prevents an obsolete token error clearing a newer login.
  Existing access tokens can remain usable until expiry; the UI states this.
  Account lifecycle changes and app-wide session-aware enforcement remain backlog.
- The user requested lasting continuity and deeper adjacent investigation.
  `AGENTS.md` now routes future work through the prioritized
  [implementation backlog](IMPLEMENTATION_BACKLOG.md), with evidence and explicit
  deferrals. This is a work practice, not unattended monitoring or exhaustive audit.

Verification: **3,251 app tests / 226 suites**, app/edge TypeScript, release
metadata/assets/auth redirects and local security patch checks passed. All **24
migrations** passed **654 SQL assertions / 14 suites** in isolated PostgreSQL.
Three additional two-connection lock tests covered cancellation, acceptance and
expiry while waiting. Independent service/migration/lifecycle review found and
fixed stale confirmation, biometric foreground and token-verifier isolation edges.

**Staging only:** migrations **023–024** deployed to `dcevusczjtmdpzrxpdou`.
Catalog confirms checked RPCs, private Auth tables and closed invitation writes.
Hosted tests passed **28 checks** using five disposable accounts and one household;
all fixtures were deleted and verified absent. No invitation emails were sent and
no real household/session was mutated. Production and edge functions unchanged.

Browser QA: **37 cases / 27 bounded layouts** at **390×844**, **768×1024** and
**1024×768**, zero browser errors. Covered pagination, long names, expiry, keyboard
confirmation/cancellation, account changes, failed reads/mutations and explicit
refresh. Normal demo routes and isolated fixtures used exact components/services;
mock browser responses are separate from the hosted API checks above.

**Preview 60 installed and launched** on the connected iPhone. Device inventory
confirms **1.0.0 (60)**; process presence checked after launch. Package verification:
strict signature, preview identity/schemes,
device coverage, current UI markers, arrival media and bundled scene. Production
metadata restored. Provisioning expires **2026-10-19 05:19:39 UTC**. Physical
interaction and native biometric review of the new controls remain pending;
installation is not behavioral signoff. Scene **31,801,189 bytes**, SHA256
`0f328c6ecfded4e3359ea426f3484e9abf36fdbd79277c7e7a562aa4576dd035`.

Evidence: `work/account-security-full-tests-final.log`, `*-types-final.log`,
`*-sql-summary.log`, `*-invitation-races.log`, `*-staging-deployment.json`,
`*-hosted-invitations.json`, `*-session-smoke.json`, `*-browser-evidence.json`,
browser screenshots and `*-preview60-{build-status.log,package.json,install.json,
launch.json,apps.json,process.json}`. Temporary QA browser profiles and Metro 5190
closed; existing user Metro 5188 retained.

## Deep rescan fixes — October 13 / Preview 59

The **11 finding groups** in [Deep reliability rescan](DEEP_RELIABILITY_RESCAN.md)
are addressed. The original evidence remains in that report; its new resolution
section records the implementation and limits. Preserve these boundaries:

- Migration **022** replaces direct membership, room-membership and permission
  writes with checked operations. Admin delegation cannot exceed its effective
  actions; expired-Guest replacement preserves explicit denials. Invitation
  creation is checked before email delivery and again under a household lock.
  Initial finite Guest invitations remain capped at 30 days; renewal allows 365.
- A shared read/mutation fence prevents old membership responses (including null
  and errors) from undoing a home change or confirmed policy update. Permission
  reset/removal requires an exact authoritative RPC result. Completion of an old
  login's request cannot invalidate a newer login's verification; this orders local
  reads, without pretending to cancel an already-sent server operation.
- Renderer/native patches include their actual sender baseline. Field rebasing
  preserves newer independent edits; background/access teardown synchronously
  pauses gate simulation in the captured scope. Queued ticks cannot resume it.
- Nested routine/scene/device-patch cache validation includes malformed Unicode
  identifiers. Corrupt bytes remain preserved for recovery. Routine timezone
  refresh bypasses a still-warm cache at its verification interval; it does not
  replay missed minutes or create background/hub execution.
- Cameras distinguish saved power, recent telemetry and actual video playback;
  feeds release on power-off, lost access and background. Playback begins after
  the media view mounts, waits for a first frame, and exposes errors/timeouts and
  Retry without showing private URLs. Missing/stale telemetry stays unverified.
- Web feedback uses a rendered, bounded dialog instead of RN Web's silent Alert.
  Pending confirmations recheck the account/home/policy and Guest deadline.
- Unread favorites cannot be overwritten; failed favorites/activity writes retain
  pending data and have explicit, scoped Retry controls.

Verification: **3,126 app tests / 221 suites**, **1,037 scene tests / 86 suites**,
**127 bridge tests**, **47 script tests**, and **576 SQL assertions / 12 suites**
after all **22 migrations** in an isolated PostgreSQL 17 database. A later focused
15-test lifecycle run additionally covers stale success/null/error responses.
The final old-login completion correction reproduced three failures before the
fix; **99 focused tests / five suites**, TypeScript and independent review passed.
App/edge TypeScript, scene/web builds, release metadata/assets/redirects and local
security patch checks passed. npm's advisory endpoint failed once, then the
full dependency check passed on retry; braces and node-forge remain verified local
backports, not a clean upstream-version audit. Independent cross-review found and
fixed browser playback ordering, expired-confirmation and Unicode-cache edges.

Browser verification recorded **21 cases** across **390×844**, **768×1024** and
**1024×768**: corrupt favorites remain intact, temporary failures recover without
losing saved choices, activity Retry persists dismissals, feedback is keyboard
accessible, and missing camera reports remain unverified. All 12 layout checks
stayed within the viewport; fresh uninstrumented reloads reported zero browser
errors. Fault injection used disposable local profiles, with no cloud writes.

**Staging only deployed:** `home-invite` version **20**, JWT verification enabled,
then migration **022**. Catalog checks confirm table/column write grants are closed
and checked RPCs remain available; unauthenticated invitation returns **401**.
No household exploit test, real invitation email, production change or hardware
command was used. Migration SHA256:
`c9b241d73a16e7c3e06aabf5836222172da8993afe9706d2e1470f7fb1086f38`.

**Preview 59 installed and launched** on the connected iPhone; device inventory
confirms **1.0.0 (59)** and its process was present after launch. Strict signing,
preview identity/schemes, device coverage, arrival media and bundled scene verified;
production metadata restored. Provisioning expires **2026-10-19 05:19:39 UTC**.
Scene: **31,801,189 bytes**, SHA256
`0f328c6ecfded4e3359ea426f3484e9abf36fdbd79277c7e7a562aa4576dd035`.
Native installation is not physical interaction or camera-hardware signoff.

Evidence: `work/secure-rescan-*`, `work/deep-access-fixes-postgres{,-summary}.log`,
`work/deep-access-final-lifecycle-tests.log`, `work/deep-fixes-simulation-*`,
`work/deep-access-late-completion-{repro,fix,types}.log`,
`work/deep-reliability-recovery-tests.log`, `work/deep-fixes-unicode-recovery*`,
`work/secure-rescan-browser-evidence.json` and its 12 screenshots.
Review the browser report alongside these logs; do not treat test fixtures as
production data. Production/hub rollout still needs its existing independent
security review, real-device/provisioning tests and durable household execution.

## Deep reliability fixes — October 13

The seven findings from the audit of **7600c47** are now addressed in source:

- **Saved-data recovery:** unread/corrupt account and simulation caches remain
  intact, writes/controls wait for validated hydration, and Retry restores the
  original state. Invalid profile/preference values and wrong-account payloads
  fail closed. Recovery also restores scene shortcuts and activity tracking;
  its notice releases the arrival shield so Retry remains reachable.
- **Permissions:** one pending write per home/member/permission across reopened
  editors; authenticated grants publish only after server acceptance. Stale
  roles/sessions are rechecked; failures are visible inline, with no older
  optimistic rollback able to erase a newer choice.
- **Personal preferences:** verified same-account home switching preserves
  profile, haptics and notifications atomically.
- **Routines:** foreground execution uses verified property timezone, visibly
  labeled in the editor/list. Unavailable timezone pauses time-based work.
  Account/session/home/member-scoped minute markers survive foreground restarts,
  edits and DST repeats. These are process-local markers, not durable hub jobs.
  Scene/runtime settings reads share one bounded verified cache.
- **Device behavior:** paused TV artwork freezes; fan Reverse/Sleep affect the
  rotor; AC speed/swing/mode/Eco/Turbo/Quiet affect airflow preview. Settings with
  no modeled effect remain compatible, separately labeled saved-only on native
  and web pages. Fixed ceiling/extractor fans do not claim oscillation or lamps.
- **Reports/alerts:** all six air thresholds now evaluate available readings.
  New power/water/air conditions can produce native foreground notices; restored
  conditions and resume establish a silent baseline. Dedupe, current grants,
  preferences, observation age, background changes and delayed OS presentation
  are checked. Simulation stays labeled; current reports remain visible when
  notices are disabled. No background alarm delivery or physical safety claim.
- **Deep account paths:** one rendered sign-out confirmation uses the shared
  scoped service on web/native. Profile picker/save/cleanup failures are visible
  in-page; successful saves rebase the draft before optional old-photo cleanup.

Validation: **3,062 app tests / 215 suites**, **1,034 scene tests / 86 suites**,
app/edge/scene TypeScript, production-mode web export, release asset/version/
redirect checks and secret scan passed. Independent reviews covered storage,
permission/sign-out ordering, routine clocks and delayed notification delivery.
Browser demo at port 5188 verified lowering CO₂ to 600 against sample 620 produces
its labeled current report; original 1200 restored afterward. Phone 320/430 and
tablet 768/1024 layouts remain bounded; no browser console errors. Verified
routine timezone copy, saved-only control copy and account navigation. Evidence:
`work/deep-fixes-air-report-phone.jpg`, `work/deep-fixes-full-tests-final.log`,
`work/deep-fixes-web-export.log`, `work/deep-fixes-scene-build.log`.

**Preview 58 is built, installed and launched on the connected iPhone.** Live
device inventory confirms `1.0.0 (58)`. Strict signing, provisioning, preview
redirect schemes, four arrival assets and updated bundled code are verified.
The bundled scene is 31,800,175 bytes (under 32 MiB), SHA-256
`af2ec6e710a16e4fdd29b572702e0ebba239436fadc28b3a865e06bc789a7549`.
Production metadata was restored and release guards still pass; no new native
dependencies. Evidence: `work/deep-fixes-preview58-{build.log,package.json,
install.json,launch.json,apps.json,process.json}`. Source remains staging/
simulation-only; production and backend services unchanged. Physical OS notice
delivery and the updated controls still need a user smoke test; iPad testing
remains deferred.

Known product work remains separate: hub-backed execution and household/profile
sync are deferred; biometric app lock, location presence and weekly digests are
explicitly unavailable. Sent-invitation management, account email change,
account deletion, session management and ownership transfer have no complete
in-app flows. Generic peer names belong to the deferred profile sync.

## Account portraits and working personal settings — October 13

- Shared portraits now appear in the dashboard account button, account sheet,
  profile, and verified self rows in Household and camera access. Authoritative
  roles/grants and other members remain unchanged; stale/mismatched identities
  never borrow the preceding account's portrait. Missing images use initials.
- New native selections are copied into app documents using sandbox-relative
  references; web selections become bounded cropped JPEGs. Saving waits for
  storage, surfaces failure, and preserves newer settings. Portraits, display
  names and phone remain account-local on this device; cross-device/member
  profile sync is deferred. Expired legacy temporary photos need reselecting.
- Session restoration preserves the saved local name and portrait; verified
  sign-in email remains authoritative/read-only. Removed ineffective home-name
  and timezone fields from the personal editor. Property timezone belongs to
  its weather location. Temperature/clock settings clearly describe their
  dashboard scope; individual device controls keep their labeled units.
- Haptics now respects its preference at each interaction. Local OS notices
  respect the notification toggle and current system permission, including
  changes while async work is pending. Old-account foreground notices are
  suppressed; in-app reports remain visible. This is not hub-backed push.
- Browser verification used a separate local demo at port 5188 and a bundled
  logo as its disposable test portrait: choose/save/reload/account surfaces,
  removal/reload, haptic/notification persistence, and dashboard Fahrenheit/
  24-hour behavior passed. Phone (320/430), tablet portrait (768), and tablet
  landscape (1024) checks retained bounded layouts. No browser console errors.
  Evidence: `work/account-portrait-phone.jpg`. Test browser data was restored.
- Validation passes: **3,000 app tests / 209 suites**, app and edge TypeScript,
  production-mode web export, release asset/redirect/version checks, and diff
  review. Independent review also covered save failures after closing/reopening
  editors, newer field choices, scope changes and safe portrait cleanup.
  Logs: `work/account-settings-full-tests-final.log`,
  `work/account-settings-web-export.log`, `work/account-settings-types-final.log`.
- **Preview 57 is built, installed and launched on the connected iPhone**;
  live device app inventory confirms `1.0.0 (57)`. Strict signing, provisioning,
  preview redirect schemes, arrival media, scene checksum and updated bundled
  account code are verified. Production metadata was restored and release guards
  still pass; tracked/history secret scan passes. No new native dependencies.
  Evidence: `work/account-settings-preview57-{build.log,package.json,install.json,
  launch.json,apps.json}`. Physical photo selection/restart and disabled-haptic
  confirmation remain user checks; browser/unit success is not native UI signoff.
  Production and staging services were not changed.

## Sustained physical iPhone baseline — October 12

- Installed Preview 56 completed a lightweight **8 min 2 s** Power Profiler +
  Thermal State capture. The native app retained the same PID afterward. No app
  source changes or rebuild were needed; staging/simulation scope is unchanged.
- Thermal state was **Nominal for 7 min 25 s**, then **Fair for 37 s**; no Serious
  or Critical intervals. Reported brightness stayed **100%**. Whole-device power
  averaged **43.07%/hr**, integrating to **5.75 battery percentage points** over
  99.78% observed coverage. This is a profiler estimate, not an app-only battery
  measurement or a prediction of everyday battery life.
- User reported battery **34% → 23%**, an **11-point** difference, and confirmed
  23% was read when sending the later reply. This covers a longer interval;
  the capture-end gauge is unknown. Do not attribute the entire drop to the
  eight-minute capture or compare it directly with the profiler integral.
  Subjective warmth/stutters, tour playback and explicit off-charger confirmation
  remain pending. No full-scene FPS was measured; performance is not signed off.
- See [Physical performance baseline](PHYSICAL_PERFORMANCE_BASELINE.md) for minute
  trends, conditions, evidence paths and the next controlled comparisons. Source
  review identified hidden hotspot layout work during tours as an unmeasured
  optimization candidate; no quality reduction or speculative fix was applied.

## Remaining dependency remediation — October 12

- User asked to finish the current pending work while keeping **hub-backed
  automation and household sync deferred**. No hub or production services changed.
- Removed the vulnerable `sprintf-js` coverage-tooling dependency through a
  scoped `@istanbuljs/load-nyc-config` override to `js-yaml` **4.3.2**. This removes
  the obsolete `argparse` chain without a formatter fork or new audit exemption.
  The parser migration boundary is documented in [Dependency security](DEPENDENCY_SECURITY.md).
- Seven installed-source regressions exercise real YAML loading/inheritance,
  invalid configuration recovery, Babel branch instrumentation and CLI parsing.
  Existing braces/node-forge source guards remain unchanged. The dependency gate
  now **passes**; raw npm audit still lists those two source-remediated findings.
  This resolves the sprintf-js blocker recorded in the prior milestone below.
- Full `npm run verify`, tracked/history secret scanning, production web export
  and diff review pass: **2,892 app tests / 200 suites**, **1,028 scene tests /
  85 files**, **127 bridge tests**, **47 script tests**, plus dependency guard
  regressions and app/edge TypeScript. Independent dependency review found no
  actionable issues. Logs: `work/pending-final-verify.log`,
  `work/pending-final-secrets.log`, `work/pending-web-export.log`.
- Development tooling only: no app/native dependency or UI changes. Installed
  **Preview 56** remains current; no reinstall is needed for this fix.
- Hosted verification then exposed cache-dependent npm resolver proposals for
  the two existing backports: Jest 30.5.2 and an Expo 44.0.6 downgrade. The gate
  now distinguishes these exact reviewed stack alternatives from patched leaf
  releases, preserving source hashes, attack regressions and advisory matching.
  Fresh official release catalogs are checked even when npm reports no fix;
  unavailable evidence, new releases or unknown proposals fail closed. No new
  advisory exemption or application dependency change was made. **63 focused
  guard tests**, live dependency verification, captured cold-cache audit replay,
  TypeScript and independent review pass; see Dependency security for the scope.

## First valid physical iPhone profile — October 12

- Reconnecting USB restored Instruments discovery after the installer had already
  seen the phone. No pairing reset, security change or OS upgrade was needed.
- Attached Time Profiler to the installed Preview 56 on iPhone 16 Pro Max,
  iOS 26.6.2, using Xcode 27.0. A **31.55-second** trace saved successfully with
  **2,181 CPU samples**. Sample weights total 2.181 CPU seconds (approximately
  **6.9% of one CPU core** across the window for the native host process).
  There were **zero reported potential hangs over 250 ms**, and the device's
  thermal state was **Nominal** throughout this short capture.
- Scope matters: this is the native host process, excluding separate WebContent
  and GPU processes. It does not establish whole-scene CPU cost, FPS, battery
  life, sustained thermal performance or interactive stress-test results. Attached
  lifecycle state was unknown to Instruments; the user reported Preview open.
- A separate 30-second Animation Hitches attempt failed during finalization with
  Apple's `DTKTraceTapMessageHandler` assertion (exit 134), around a host disk-space
  shortage. Its incomplete trace cannot export. After space recovered, a shorter
  **16.35-second** capture saved and exported successfully: **one 16.67 ms hitch**
  attributed to Preview, 895 frame-lifetime rows and **zero reported potential
  hangs over 33 ms**. Device thermal state was **Fair** throughout that later
  capture; this device-wide reading cannot establish app-specific causation.
  After the first second, full one-second intervals showed 53–60 display surface
  swaps; the initial one-second bucket recorded 28. These are compositor events,
  **not validated Three.js render-loop FPS**. At that stage, sustained scene
  FPS, GPU/energy and interactive stress measurements were pending; the newer
  sustained power/thermal baseline above advances only that measured scope. Preview
  retained the same running PID through the profiler recovery.
- Cached evidence: `work/pending-iphone-preview56-reconnected.trace`, matching
  recording log, `work/pending-iphone-preview56-toc.xml`, exported time-profile,
  potential-hangs, thermal-state and lifecycle XML, and
  `work/pending-iphone-preview56-summary.json`. Successful animation trace/TOC use
  `work/pending-iphone-preview56-animation-retry`; exported data and summary use
  `work/pending-iphone-preview56-animation-metrics.xml` and `-animation-summary.json`.
  Failed animation log uses the `work/pending-iphone-preview56-animation` prefix.
  Device Hub screen sharing
  requires iOS 27, so it could not provide a view of this iOS 26 phone; that
  limitation is separate from the successful CPU recording.

## Product clarity and reliable local activity — October 12

- Implemented the no-hub product-review improvements while preserving the 3D-first
  purple design. Quieter plum control surfaces, brighter secondary text, larger
  small dashboard labels, and fewer redundant selection glows. Motion, touch
  behavior, layout grants and real-device authorization remain unchanged.
- Notifications now contains a bounded **200-entry local inbox**, isolated by
  account/home/member (plus a separate demo scope). It records admitted command
  delivery and actual model changes, never fabricated sample notifications or
  physical success. Read/dismiss revisions persist; scope changes hide old rows
  immediately. No raw payloads, credentials or historical device names are stored.
  Slider updates coalesce; cache failures remain visible and failed reads cannot
  overwrite unknown disk history. Interrupted old deliveries show unknown outcomes.
- Separate **Current reports** preserves the outage, water leak/pressure/budget
  and open-entry overview. It reads permitted devices and canonical model values,
  labels simulations, and uses physical `observedAt` only (unknown/older reports
  remain explicit). Dismissing history cannot dismiss a continuing condition.
  This is local app reporting, not a connected push or independent alarm service.
- Scene cards summarize their actual desired actions. Details retain important
  entry/camera/protection preferences, including child-lock and automatic shutoff
  changes when power is OFF. Sequential virtual camera toggles use the reducer's
  arming semantics. Routine screens explicitly state foreground-only execution,
  device-local storage, and no household sync or connected always-on hub.
- Air controls no longer invent readings, history, confidence, freshness, filter
  life, environmental temperatures or reassuring advice. Per-device sample source
  survives mixed physical/model homes. Missing smoke/water/entry/child-lock states
  stay unknown; closed does not imply locked. Physical window state is not inferred
  from an animation timer. Air aging pauses in background. These targeted fixes
  are not certification of every legacy appliance/hardware path.
- Fixed a browser unmount crash: RN Web may return no AppState subscription,
  particularly for memory warnings. Retained-scene and air cleanup handle that
  while preserving native lifecycle behavior.
- Compatible dependency updates: compression **1.8.2**, shell-quote **1.11.0**,
  source-map-js **1.2.2**, with installed attack regressions. Existing guarded
  braces/node-forge backports remain. `security:dependencies` still fails on
  **sprintf-js GHSA-hp3w-g68c-fv3c** in development tooling; no safe upstream fixed
  version was available in the checked registry. Do not suppress or call CI green.
  Secret scanning now recognizes only two reviewed invalid historical fixtures in
  one exact test path; current files and actual token patterns remain scanned.
- Browser QA: 320×568, 430×932, 768×1024, 1024×768; no document overflow. Light
  off/on feedback, inbox persistence/dismissal across reload, scene safety details,
  compact Current reports and idle-tour return checked. Screenshots/logs use the
  `work/product-review-*` prefix. iPad hardware remains deferred.
- Verification: **2,892 app tests / 200 suites**, **1,028 scene tests / 85 files**,
  **127 bridge tests**, **47 script tests**, native/edge TypeScript, production web
  export, scene build, release identity/assets/redirect guards, full tracked/history
  secret scan and diff review pass. Dependency guard remains red only for sprintf-js.
- **Preview 56 Release built, installed and launched**; device reports 1.0.0 (56).
  Strict signature, preview identity/schemes, device profile and four arrival-media
  hashes pass. Packaged scene **31,796,355 bytes**, SHA
  `537af5f22636f9cb1bc45444f2f249337f65bc01c71ff48d5b5e343fa3911b0e`.
  Final bundle contains Current reports. Production metadata was restored, and
  production services remain unchanged. Receipts: `work/product-review-preview56-*`.
- Physical profiling timed out twice while xctrace listed the phone Offline,
  despite the installer seeing it. After Preview 56 installation xctrace listed
  it online, but a third bounded Time Profiler recording still timed out waiting
  for the device. No valid CPU/FPS/energy measurements were obtained. Installation
  and launch are verified separately; do not describe performance as measured.

## Higgsfield amethyst arrival — October 12

- User approved a quieter, seamless refinement and explicitly requested a new
  **Higgsfield film**. New matched 4:3 keyframes and a silent Seedance 2.5 film:
  contained V seats first, small violet crystal core follows from the left,
  circuit illumination settles last. Original icon master remains unchanged.
- Production record: `assets/brand/motion/higgsfield-refined.production.json`;
  job `b565d056-e1d6-4770-a683-ffedc7a7d6b3`, estimated 53.5 credits including
  both references. Source cache: `work/brand-motion/higgsfield-refined/`;
  SHA `dfa17e3b12c3e5533bdbcae8521bb7c9c2ccb4f03575dbb5866b2a39f36b44d3`.
  Source 1664×1248, 24 fps, 4.042s, no audio; 16 sampled frames reviewed.
- Source 0.25–3.5s becomes a **2s entrance**; 3.5–4.0s supplies a 2s quiet
  cosine-paced hold. Four runtime assets total **1,360,293 bytes (1.30 MiB)**,
  silent 1024×768 H.264 Main 3.1/30fps plus exact decoded opening/hold PNGs.
  Full decode, fast start and source endpoint reuse pass; decoded entrance/hold
  and loop boundary differences are about 1.85 RGB levels out of 255.
- Normal presentation has one small VANTAHOME wordmark at 92% of the centered
  4:3 contain frame. Status stays accessible; delayed/error recovery retains
  retry/sign-out and verified controls. No normal checklist, slogan or subtitle.
- A subtle violet glow uses the existing **300ms readiness fade**. Never wait
  for the film to finish. Reduced motion and returning sessions use completed
  stills; background pause, access checks and immediate privacy coverage remain.
- Source stage uses a protected superellipse blend (inner radius 0.82,
  exponent 2.6). Chrome exposed a decoder color-level seam despite passing
  AVFoundation edge checks. A static SVG overlay now composites exact app navy
  after decoding: ellipse radius 48%, alpha stops 0.83/0, 0.88/0.28, 0.95/0.85,
  0.98/1. Badge geometry stays clear; reflection fades gently. A native-only
  launch composite carries the identical treatment before React is available.
  `assets/release/arrival-native-poster.png` is 464,962 bytes. Its every-pixel
  formula check is within 1/255; center pixels stay unchanged and the opaque
  perimeter is exactly navy. All three OS images match this composite, while
  the four runtime assets retain exact decoded posters.
- Processing: `scripts/build-arrival-media.py SOURCE WORK --source-sha256 SHA
  --provenance RECORD --enter-start 0.25 --enter-end 3.5 --hold-end 4
  --enter-seconds 2 --stage-inner-radius 0.82 --stage-exponent 2.6`.
  Default outputs remain in WORK/delivery until visual approval. Publish the
  OS image with `--native-poster-destination assets/release/arrival-native-poster.png`;
  copy it to all three iOS splash scales. Source,
  timing and script hashes reject stale cache reuse. No runtime dependency added.
- Browser review passes at 320×568, 430×932, 768×1024 and 1024×768 with no
  overflow, silent 2s hold and seamless edges. Reduced motion starts no video;
  early readiness at 1.2s removes the player/shield and permits controls.
  Retry and static returns pass. Actual 3D Home opens full device controls and
  retains no loading overlay/player/inert wrapper. Temporary QA harness removed.
- **104 focused tests**, native TypeScript, media decode, production-script/
  provenance hashes, release asset guards and diff review pass.
- **Preview 55 Release built, installed and launched successfully on iPhone**;
  device reports 1.0.0 (55). Strict signature, preview identity/schemes, device
  profile coverage and all four packaged media hashes pass. The scene remains
  31,796,443 bytes, SHA `1ba87a3896687f44771b2400939daafc20be4017b1e9fc5b081e96929418f3ab`.
  Build restored production metadata; release version/asset guards pass.
  Physical motion review remains pending; iPad tests remain deferred and Android
  playback is unverified. Production remains unchanged.
- Evidence: `work/refined-arrival-*`, `work/verify-refined-preview55.py`, and
  the source cache's `app-edit/` folder. Existing full-suite/dependency limits
  below remain; this work is not a new full release certification.

### Superseded Preview 54 precision arrival

- Previous Higgsfield job `3e339a8d-f8bc-4d35-85f9-efec3c2d1e84` used a large
  foreground V and dark core, 2.5s entrance, 2.04 MiB runtime assets. Its record
  remains `assets/brand/motion/higgsfield-assembly.production.json`; cached
  source and processing evidence remain in `work/brand-motion/higgsfield-assembly/`.
- Preview 54 was built/installed and device-reported as 1.0.0 (54), with exact
  media/scene/signature checks. Launch was blocked by the locked phone.
- Retained the current-segment first-frame guard and preloaded completed poster,
  preventing an empty-shell flash during enter-to-hold source replacement.

### Superseded Preview 53 study

- Deterministic Blender assembly was installed as Preview 53, but the user wanted
  Higgsfield's original visual quality. Its geometry/intermediates remain in
  `work/brand-motion/assembly/` and Git history; its renderer is no longer active.
- Preview 53 installation was verified; automatic launch was blocked by a locked
  phone. The original runtime readiness/reduced-motion work is retained above.

## Previous unified cinematic arrival (Preview 52) — October 12

- Created **Core Awakening** in Higgsfield from the approved VantaHome icon:
  a dimensional purple-glass disassembly/reassembly film. Preferred delivery is
  **12.05 seconds, 1920×1080, 24 fps, H.264/AAC stereo**, approximately 6.1 MB.
- Reusable prompts, job/media IDs, source/output checksums, estimates and review
  limits are in [production metadata](../assets/brand/motion/core-awakening.production.json).
  Master, compatible MP4, hero reference and square study are cached under
  `/Users/nick007/Library/Caches/VantaHome/work/brand-motion/core-awakening/`.
- Reference and sampled motion frames inspected; portable output fully decoded
  without errors. No physical-device playback test. AI motion is a dimensional
  interpretation, not exact editable logo geometry. App runtime and original
  approved icon remained unchanged at that creative milestone. Runtime integration follows.
- Installed the film as one persistent arrival across account preparation,
  membership verification, and the first authorized 3D frame. There is no forced
  movie duration or normal checklist. A readiness-driven 300 ms fade reveals Home;
  retained same-account returns use a still. Recovery appears after 8 seconds or
  immediately on an actual error; verified device controls remain reachable while
  the scene prepares. Login, invitation/setup, and scene failures stay reachable.
- Bundled five local assets (silent H.264 entrance/hold/resolve + exact opening/hold
  posters), **2,284,729 bytes total**, 1024×768/24 fps. No new generation credits.
  Runtime metadata: `assets/brand/motion/arrival.production.json`; reproducible
  processing: `scripts/build-arrival-media.py`. Native expo-video and a browser
  video element pause in the background; reduced motion starts no decoder.
- iOS uses the matching opening frame on brand navy, held by SDK-compatible
  **expo-splash-screen 31.0.13** until the React poster settles, with a bounded
  fallback. Android's OS splash remains its padded icon before the same arrival;
  no Android native/device test. Original app icon untouched.
- Authorization is independent of animation. Account/home/renderer leases reject
  stale ready callbacks; membership loss hides private content immediately.
  Browser content is inert while covered. The scene reports readiness after its
  own completed renderer frame, scoped to the current visual permissions.
- Verification: **83 focused native/arrival tests**, **1,028 scene tests**, native
  and scene TypeScript, scene build, 20 release-asset/Metro tests, native storyboard
  compilation, release asset guards, and diff review pass. Browser checks at
  320×568, 430×932, 768×1024, and 1024×768 confirm contained artwork, no document
  overflow, looping silent media, recovery, reduced-motion stills, and controls
  after the real 3D dashboard reveal. Temporary visual QA entry was removed.
- Full Jest: **2,791 passed / 1 pre-existing failure**. Optional renderer-lab test
  line 202 dispatches `valueChange` to a Pressable migrated to `onPress`; isolated
  unchanged HEAD `5a1e840` reproduces it. A corrected event in the isolated copy
  passes all 11 lab tests; active lab source/test left unchanged.
- Dependency audit is not green: existing compression, node-forge, shell-quote,
  source-map-js, and sprintf-js findings require follow-up. The lockfile addition
  only adds expo-splash-screen; all previously locked package versions are unchanged.
  Local security backport integrity checks pass. Do not claim a clean full verify.
- Preview **52** Release built and installed on the iPhone. Exact preview identity,
  schemes, device-reported **1.0.0 (52)**, profile coverage, strict signature, all five shipped media files,
  and current scene hash/size verified. Production source metadata restored.
  Signing expires **2026-10-19 05:19:39 UTC**. Automatic launch was rejected by
  iOS with a signature/entitlement/developer-trust message despite local strict
  signature/profile checks passing. The user was asked to open Preview manually
  and approve the existing developer profile only if prompted. Launch and physical
  animation smoothness review remain pending; iPad testing remains deferred. Scene **31,796,443 bytes**, SHA256
  `1ba87a3896687f44771b2400939daafc20be4017b1e9fc5b081e96929418f3ab`.
- Evidence under `work/unified-arrival-*`: QA JSON/screenshots, root/focused/scene
  tests, full Jest, type/build/package/install logs. Baseline evidence:
  `work/renderer-baseline-ez8y30fd/{baseline-jest,corrected-event-jest}.log`.

## Verified branch audit and implementation priorities

- Read [Branch implementation audit](BRANCH_IMPLEMENTATION_AUDIT.md) before
  choosing the next implementation. It pins app source **54d5e8a**, all six
  fetched GitHub branch heads, and the four local branches in the original clone.
  Four other remote branches are ancestors; `ios-build-cleanup` alone diverges:
  **17 unique commits / 74 changed paths**. All 17 received a disposition.
- That branch contains useful absent inbox/push, device-health, telemetry and
  advanced routine work. Selectively adapt it; do not merge its older access,
  direct device-state mutation, native configuration or synthetic-history logic.
  The live GitHub default is `main`; this checkout's cached `origin/HEAD` pointing
  at `sprint-two` is stale. Neither default nor branch layout was changed.
- Immediate gaps: reachable notification UI still appends mock events and keeps
  dismissals only in component state. Hosted Verify for **54d5e8a** fails at the
  secret scan on synthetic preview-test assignments; subsequent tests/build were
  skipped. The same redacted scan failure was reproduced October 11. Fix narrow
  fixture/history handling without weakening actual secret checks.
- The SQLite light journal, worker and authenticated HA adapter already exist.
  Remaining hub work is secure provisioning/pairing, trusted host authorization,
  an installed service, physical-device bindings and the app receipt/state path.
  Routines still run only while foregrounded; scenes/routines need household
  definition sync and durable hub execution for everyday multi-user operation.
- Current 3D controls are intentionally simulated. Real-device routes still use
  the legacy detail screen, including air-data fallbacks that need truthful
  missing/stale states. Cameras and assistants have interface/handler foundations,
  not fully verified physical integrations. Device health is useful; geofencing,
  utility tariffs and Filament migration are optional.
- Scope was source/branch/test-assertion review plus current GitHub CI status;
  no new full test run, deployment or hardware verification. Detailed cache:
  `work/branch-audit-2026-10-11.json` and its redacted `*-secret-scan.log`.
  Existing Preview 51 installation evidence below remains historical evidence.

## Environment and confirmed milestones

- Staging Supabase: `dcevusczjtmdpzrxpdou`. Migrations **001–024** applied only here.
  019 adds owner-only interior consent; 020 adds checked Guest deadline changes.
  021 adds Owner-managed, consented property weather configuration.
  022 enforces checked membership, permission and room-delegation mutations.
  023 adds revision-checked sent invitation management; 024 adds private own-session inventory.
- Use configured CLI/Keychain credentials in memory; never print/store privileged
  keys or put them in `EXPO_PUBLIC_*`. Do not read account credentials into chat.
- Preview bundle: `com.anonymous.vantahome.preview`; scheme `vantahome-preview`.
- Physical iPhone: iPhone 16 Pro Max / UDID `00008140-000171261411801C`.
- Preview 37 user-confirmed: Owner invite/code/password/home/model setup; Guest
  invite and acceptance; Living-room-only access; working Pendant light; blocked
  Front entry door; Guest persistence after reopening; Owner account switch.
- User confirmed Owner password reset from the iPhone, cold email-link return,
  new password, and full Owner home after sign-in. Passwords/codes were not read.
- The original test Guest used 24-hour access ending October 5; do not silently
  extend that grant. Check current server state before further Guest testing.
- Preview 39 Release build **succeeded**; exact bundle/schemes, device coverage and
  strict signature verified. Production metadata restored. Signing profile
  expires **2026-10-11 06:55:16 UTC**. Installed October 7; the physical device's
  app listing confirms 1.0.0 (39), and the developer service launched it.
- The user confirmed the requested Preview 39 iPhone Guest renewal check works:
  renewal, return with the existing account, and retained Living-room/control
  restrictions. Do not repeat that test.
- Preview 39 iPhone offline/reconnect also passed by user report: with Wi-Fi off
  and Airplane Mode on, the supplied screenshot shows **Unable to verify home
  access**, **Retry**, and **Sign out**. Restoring connectivity returned access;
  door control remained blocked. Do not repeat this check or infer whether Retry
  was tapped, how long recovery took, or broader lifecycle behavior from it.
- Preview **40** is now installed and launched on the same iPhone (device listing
  confirms 1.0.0 / 40). It adds the cinematic verification/recovery screen below.
  Release packaging, exact identity/schemes, profile device coverage, and strict
  signature passed; production metadata was restored. Signing expiry remains
  October 11 as above. Physical review of the new presentation is not yet reported.

## Responsive room controls (Preview 51)

- Fixed `#room-controls > aside` children shrinking below their assigned width:
  a legacy narrow-layout `align-items: start` survived the switch from grid to
  flex. The dashboard inspector now explicitly stretches its heading, selected
  card, room inventory and footer across the panel.
- Room cards fill the remaining height and add complete two-column rows based on
  the measured grid and CSS minimum card height. Fractional measurements avoid
  fitting a clipped extra row; an odd final card uses the row's full width.
  Short panels retain readable cards, paging and 44px actions. Keyboard rings
  are inset to remain visible at the panel edges.
- Pagination preserves selected or focused devices through resizing and manual
  browsing. A new selection clears stale page anchors, including returning to a
  previously selected device. Hidden portrait panels retain their last capacity;
  returning from a shared property overview observes the newly mounted grid.
  Permissions, device state, portrait full-width model and hotspot controls are
  unchanged. No page scrolling or dependencies added.
- **126 focused tests** pass, including 17 inspector regressions for row capacity,
  focus, selection, manual paging, room/access updates and overview transitions.
  Native/scene TypeScript, scene builds and diff checks pass. Eleven browser
  viewports (320×568 through 1440×900) passed 31 layout measurements and 12
  portrait quick/full-control checks: full allocated width/height, adaptive rows,
  no document overflow, 44px targets and reduced motion. Screenshots reviewed.
  Evidence: `work/room-controls-{inspector-tests,scene-build,native-types}.log`,
  `room-controls-final-evidence.json` and `room-controls-final-*.png`.
- Final-bundle pointer/keyboard, tall-to-short resizing, portrait/landscape
  rotation, hotspot reselection and genuine coarse-pointer tablet touch checks
  pass. Selection/focus stay intact, full controls open/close correctly, and no
  browser runtime errors occurred. Evidence: `room-controls-interactions.json`,
  `room-controls-touch.json`, `room-controls-reselection.json`; summary:
  `room-controls-qa-summary.json`. Temporary fixture, owned browser and ports
  5186/5187 removed/stopped; production entry remains `index.ts`.
- Preview **51** Release built from production `index.ts`, with exact packaged
  scene identity, device profile coverage and strict signature verified. Installed
  and launched on the iPhone; Apple reports **1.0.0 (51)**. Production source
  metadata restored; release version/assets/redirect checks pass. Native scene:
  **31,795,814 bytes**, SHA256
  `4dbd0ca4b8629af378f370e0e446b174ea6d19d4e6a36ce0223812e178c53b2b`.
  Receipts: `native-preview-build-51*`, `preview51-package-check.json`,
  `preview51-install*`, `preview51-installed-app*`, `preview51-launch*`.
  Physical presentation review remains user-owned; iPad physical testing remains
  deferred. Browser verification uses the public local demo, not live accounts.

## View selection and dashboard surface polish (Preview 50)

- Fixed the apparent double selection after leaving Immersive/resetting the view.
  Camera state already selected only one mode; persistent hover painted a second
  mode with the same accent. Only `aria-pressed=true` now gets the selected fill;
  fine-pointer hover is a different shade, and touch gets no sticky hover fill.
  Reset/exit behavior, device state and camera geometry are unchanged.
- Removed the native landscape rail's right border and centered its compact,
  evenly spaced destinations. Portrait navigation retains its height and evenly
  sized targets. Removed the dock's top separator and used solid selected purple.
- Header, safe areas, native navigation and embedded dashboard now share the exact
  base purple. Removed the short header's cropped ambient layer and the embedded
  full-page gradient that caused bright bands at native boundaries. Motion within
  the property and reduced-motion behavior remain intact. Card artwork uses a
  single neutral fade, embedded panels have consistent solid surfaces and the viewport
  vignette is lighter. Floor-switch inner padding/border no longer overflow the
  52px room strip; its buttons retain 44px touch height.
- **86 focused tests** pass across reset/camera/access, navigation and host/cards;
  native/scene TypeScript, diff checks and scene build pass. Local demo browser
  verification passed **36 mode/reset checks across four layouts** (320×568,
  430×932, 768×1024, 1024×768), plus six touch gestures at 393×852 with coarse
  pointer/no-hover in both host and sandboxed renderer. Real canvas drag/recenter,
  upper-floor and gate exits, focus, reduced motion, 44px targets, rail centering,
  removed borders and no page overflow verified. Final screenshots and card text
  reviewed. Evidence: `work/dashboard-blend-{final,touch}-evidence.json`, final
  PNGs, `dashboard-navigation-polish-tests.log`, `reset-view-regression-tests.log`.
  An old Metro graph initially served stale native styles; restarting the owned
  test server with a clean graph resolved it. Final assertions also verify the
  absent header SVG and actual navigation colors/borders. No browser runtime
  errors; existing development require-cycle/RN warnings remain unchanged. Final
  summary: `work/dashboard-blend-qa-summary.json`. Temporary fixture, owned browser
  and servers on 5186/5187 removed/stopped after verification.
- Preview **50** Release built from production `index.ts`, packaged scene identity
  and strict signature verified, installed and launched on the iPhone; Apple
  reports **1.0.0 (50)**. Production source metadata restored; release version,
  assets and redirect checks pass. Native scene **31,794,199 bytes**, SHA256
  `b6b4b1eb25901dd836c52ac54e56422065eaf958c73aaeb28359ed6b36e41390`.
  Receipts: `native-preview-build-50*`, `preview50-package-check.json`,
  `preview50-install*`, `preview50-installed-app*`, `preview50-launch*`. Physical
  presentation review remains user-owned; no live-account or hardware testing added.

## Dashboard cleanup, starter scenes and device audit (Preview 49)

- Removed the horizontal rule below the unified header and above scene shortcuts.
  Existing purple design, room navigation, touch and reduced-motion behavior stay intact.
- **Scenes → Presets** offers Good morning, Movie time, Good night and Away as
  editable drafts with cinematic artwork. Review/rename/adjust before saving;
  nothing runs automatically. Scenes remain account/home-scoped, device-local
  storage, explicitly labeled in the UI; there is no cloud scene sync.
- Saved scenes can be edited or deleted with confirmation. Deletion clears their
  dashboard shortcut/last-used metadata and pauses dependent routines. Deleted
  scenes are not reseeded; a preset can be added explicitly again.
- Authenticated virtual scene execution now uses current exact model bindings,
  validated controls, atomic updates of the latest simulation snapshot and safety
  reconciliation. It rechecks scope after hydration, rejects mixed hardware/model
  scenes and cannot publish old-home completion metadata. Comfort starters leave
  safety/security/exterior lighting untouched. No real-device integration added.
- All device surfaces share kind-aware activity/alarm presentation: closed covers
  and disarmed cameras do not glow as active, monitoring remains distinct from
  power, and acknowledged smoke/CO incidents retain alarm/reset-pending status.
  Speaker rings stop while paused, muted or silent. Native switches now have one
  full-row accessible touch target; short-phone routine help no longer clips.
  Scene sliders announce actual values; scene editing excludes monitor power and
  read-only observations and normalizes cover/camera/appliance intent.
- Verification: app/scene TypeScript, targeted native and scene regression suites,
  diff check and offline/web scene build pass. Actual native web host plus bundled
  renderer: all **92 devices / 30 kinds**, **2,419 full-control pages**, **152 quick
  panels**, 30 kind-specific action/illumination roundtrips, at 320×568, 430×932,
  768×1024 and 1024×768. Four presets fit all reviewed viewports; dialogs centered,
  44px+ actions and keyboard switch behavior verified. Screenshots reviewed.
  Browser create/edit/run/delete/cancel/reload flow passed, including TV Off
  reaching the model and deleted scenes staying absent. Browser used a public
  local demo; authenticated permission/execution paths have regression coverage,
  not a new live-account or physical iPad test.
- Evidence in work cache: `dashboard-final-qa-summary.json`,
  `dashboard-scene-crud-evidence.json`, `dashboard-final-*.png`,
  `dashboard-device-*.json`, `scene-presets-*.log`, `dashboard-*-tests.log`.
  Public fixture retained at `work/dashboard-native-preview.tsx`; temporary repo
  entry, both test browsers and owned ports 5186/5187 were removed/stopped.
- Packaged scene: **31,794,347 bytes**, SHA256
  `72df7951e47c3c680714a07e6383cc1b3c71e533f2301d079b766f2f44b17b4f`.
  Preview **49** Release build succeeded; exact identity/schemes, packaged scene
  hash/size, device profile coverage and strict signature verified. Installed and
  launched on the iPhone; Apple reports **1.0.0 (49)**. Source production metadata
  restored; release version/assets/auth-redirect checks pass. Evidence:
  `native-preview-build-49*`, `preview49-package-check.json`, `preview49-install*`,
  `preview49-installed-app*`, `preview49-launch*`. Physical review of these latest
  changes by the user is not yet reported.

## Unified home header and account preferences (Preview 48)

- Replaced the stacked native/embedded headers with one native cinematic header:
  brand, truthful simulation label, property time/location/weather, voice and
  current account. The embedded row is removed, returning space to the property.
  The standalone scene authoring preview retains its own header.
- Personal settings now open directly from **Account → Preferences**, with
  Experience / Comfort / Display tabs. Motion and automatic tour live here;
  3D help/reset and time/weather remain reachable. Units and clock format update
  the new header immediately. Reset permissions and device controls are unchanged.
- A strict presentation-only bridge carries bounded public weather/time values
  and explicit navigation/preferences. Account identity stays native. Commands
  require current access/readiness; backgrounded, covered or stale actions are
  consumed without replay. Only the foreground Preferences sheet can change
  presentation settings while it covers the retained scene. Late old-renderer
  callbacks cannot replace the new home's header state.
- Automatic tour now persists in host AsyncStorage under
  `vantahome:cinematic-preferences:v1`; opaque embedded storage is never used.
  A fresh install defaults on after hydration; unreadable/corrupt storage leaves
  tours off with a visible error. Serialized writes retain the latest choice
  through scene unmounts/reloads. No device/safety state or credentials added.
- Verification: targeted native/scene unit tests, app/scene TypeScript,
  diff checks and offline/web scene build pass. Real Expo-web native host plus
  sandboxed packaged scene checked at 320×568, 430×932, 768×1024 and 1024×768:
  exactly one header/weather control, 44px+ actions, no page overflow; weather,
  voice, account/preferences, units/time, comfort and reduced-motion paths work.
  Tour/motion survive a full page reload; help returns to the embedded panel.
  Screenshots were visually reviewed. **28 responsive actions + 7 final
  integration checks** passed, including Space/Enter, reload persistence and help
  return, without browser errors. QA entry, ports 5186/5187 and test browser were
  removed/stopped.
- Native scene: **31,793,185 bytes**, SHA256
  `3db9bda82b5c0bcff2e39b2f97e3d0d7d3cf0009ffd7c9860afa3ecf80eec208`.
  Evidence: work cache `unified-header-*`, `account-preferences-*` and bridge
  test logs. Browser fixtures use demo data; authenticated identity has unit
  coverage. Physical iPhone presentation review remains user-owned; iPad deferred.
- Preview **48** Release build, exact preview identity/schemes, strict signature,
  device coverage and packaged scene hash/size passed. Production metadata was
  restored; release version/assets/auth-redirect checks passed. Installed on the
  physical iPhone October 9; device listing confirms **1.0.0 (48)** and Apple's
  developer service launched it. Receipts: `native-preview-build-48{|-summary}.log`,
  `preview48-package-check.json`, `preview48-install.json`,
  `preview48-installed-app.json`, `preview48-launch.json`.

## Clearer scene artwork (Preview 47)

- Extended the clearer artwork treatment to native scene cards and the embedded
  dashboard's scene shortcuts. Native `scene-backdrop` keeps upper imagery clear,
  with names/actions near the bottom fade and readable room/status badges. The
  dashboard uses a neutral lower fade, text shadow and clearer selected border.
  Existing artwork and Run/Details behavior are preserved; no new assets,
  dependencies, animations, permissions or routine/device/room styling changes.
- Verification: app TypeScript, **38 existing native component tests**, **10
  existing scene tests**, and web/offline scene build passed. Dashboard browser:
  **18 checks** across 320/390px phones and both tablet orientations; all four
  simulation scene actions update the selection, images decode, controls fit,
  reduced motion remains enabled, no scrolling or browser errors.
- Native Expo-web fixture: four responsive captures, nine paginated pages and
  local Run/Details/last-used/Clear checks passed. Images load and controls remain
  reachable at least 44px high, with no page overflow/errors. Bright/dark artwork
  and phone/tablet screenshots visually reviewed. QA entry/servers/browser removed.
- Native scene: **31,789,061 bytes**, SHA256
  `a1bb89b0807bc84e8f4cfe0152c874d5b8cf05ae31d068812c2b9c617d005ab3`.
  Evidence in work cache: `scene-artwork/`, `scene-artwork-before.png`,
  `scene-artwork-native-evidence.json`, `scene-artwork-native-scenes-*.png`,
  `scene-artwork-{tests|browser|build}.log`, and native tests/TypeScript/capture logs.
- Preview **47** Release build, exact identity/schemes, strict signature, device
  coverage and packaged scene hash/size passed. Production metadata restored;
  version/assets/auth-redirect checks passed. Packaging receipts are
  `native-preview-build-47{|-summary}.log` and `preview47-package-check.json`.
  Installed on the physical iPhone October 9; device listing confirms
  **1.0.0 (47)** and Apple's developer service launched it. Receipts:
  `preview47-install.json`, `preview47-installed-app.json`, `preview47-launch.json`.
  Physical visual review is not yet user-confirmed; iPad physical testing deferred.

## Clearer room artwork (Preview 46)

- Lightened **Your rooms** cards in the embedded model and native room/library
  collections. The embedded room-only style replaces the purple image wash with
  a nearly clear upper image and a neutral-plum fade behind bottom-aligned labels.
  Floor/icon badges and footer labels retain readable contrast.
- Native artwork has explicit `room-backdrop` and `room-row` variants, each with
  one localized shade. DeviceBrowser groups labels at the bottom; ManageRooms
  preserves its compact centered text with a localized band and subtle text
  shadow. Other device/scene/routine artwork treatments are unchanged. No new
  media assets, dependencies, animations or loading gates; access/actions and
  bounded pagination remain unchanged.
- Verification: app/scene TypeScript, **31 existing scene tests**, **27 existing
  native component tests**, and bounded web/offline scene build passed. Embedded
  browser: **21 checks**, 320/390px phones and both tablet orientations, all 20
  room images decoded, no scrolling, room selection works, no browser errors.
  Before/after and light/dark room captures were visually reviewed.
- Native components rendered through Expo web: eight captures and eight scoped
  action groups across 320/430px phones, 768px portrait and 1024px landscape
  tablets passed. Room paging, selection, and ManageRooms details/navigation
  work; no page overflow or browser errors, visible buttons remain reachable
  and at least 44px high. Phone and tablet captures were visually reviewed.
  Temporary QA entry, browser and local servers were removed/stopped.
- Native scene: **31,788,866 bytes**, SHA256
  `7e9ee2ac8711de7389ce856a284c87649bc5dbac1c5cc90eaa92ce271084a667`;
  the 32 MiB budget remains unchanged.
- Work-cache evidence: `room-cards-before.png`, `room-artwork/` screenshots and
  `verification.json`, `room-artwork-browser.log`, `room-artwork-scene-tests.log`,
  `room-artwork-scene-build.log`, `room-artwork-native-evidence.json`, and
  `room-artwork-native-{library|manage-rooms}-*.png`.
- Preview **46** Release build succeeded; exact preview identity/schemes, strict
  signature, physical-device profile coverage and packaged scene hash/size passed.
  Production metadata was restored and version/assets/auth-redirect checks passed.
  Build/signature receipts: `native-preview-build-46.log`,
  `native-preview-build-46-summary.log`, and `preview46-package-check.json`.
  Installed on the physical iPhone October 9: the device app listing confirms
  **1.0.0 (46)** and Apple's developer service launched it successfully.
  Receipts: `preview46-install.json`, `preview46-installed-app.json`, and
  `preview46-launch.json`. User review of the room-card appearance on the
  physical iPhone is not yet reported; iPad physical testing remains deferred.

## Property weather accuracy (Preview 45)

- Owner route: **Settings → Weather → Set property location**. Three bounded
  steps review a name/latitude/longitude, IANA time zone, and explicit consent to
  share coordinates with authorized household members and Open-Meteo. No phone
  GPS is requested; do not infer the property's precise location. Town fallback
  remains **Hopewell, Jamaica** until the Owner saves a setting. A confirmed
  reset removes the saved coordinates and consent. At deployment there were
  **zero saved property locations**; no account settings were fabricated.
- `home_weather_settings` and migration 021 keep location separate from device
  access. Authorized, unexpired members can read it; canonical `homes.owner_id`
  alone can save/reset through checked RPCs. Direct writes and anonymous reads
  are denied. Staging 021/schema/RLS verified; production remains unchanged.
- The trusted native/web host supplies verified configuration to the scene.
  Initial/switching/failed reads expose no old coordinates and do not fetch a
  guessed location. Session changes and Guest expiry clear configuration;
  cancelled/late responses cannot cross locations. Native renderer messages
  still cannot choose a URL, coordinates, credentials or headers. Native and
  opaque iframe storage do not persist private weather coordinates.
- Shared settings refresh on foreground/local save and every **60 seconds**
  while active. Same-location revalidation preserves its reference and does not
  restart forecast polling. Changes on another device may take up to a minute.
  Settings reads are separate from home verification; weather failure alone
  does not change room/device permissions.
- Forecasts remain Open-Meteo **regional model estimates**, checked every 15 min,
  not on-property measurements or guaranteed rain detection. Model/download age
  is shown separately. Both must be within **30 min** for current effects;
  offline/failure/stale data pauses precipitation, wind and weather cloud effects.
  Saved readings may display for at most **6 hours**, explicitly labelled.
  Render-time freshness avoids showing a newly downloaded response as future.
- Rain + showers totals are converted using the supplied interval to **mm/h**;
  snow remains separate in cm/h. Particle budgets and reduced motion are intact.
  The optional disabled renderer lab also pauses stale effects, but its explicitly
  labelled town-weather comparison/manual previews remain separate.
- Weather and lighting occupy two compact panel pages. Day/local/night previews
  stay inside the time button; no dashboard shortcuts were reintroduced. Weather
  labels/header follow the confirmed location. Native location forms preserve
  44px targets and keyboard completion, with concise pages for small phones.
- Verification: **78 scene suites / 887 tests**, **8 app suites / 116 tests**, app
  and scene TypeScript, **530 PostgreSQL assertions / 11 suites** across all 21
  migrations, protocol/privacy review, and bounded scene/renderer builds pass.
  **36 browser checks** cover 320/390px phones and tablet portrait/landscape,
  current/stale/offline/reconnect, mm/h, separate age labels, no scrolling and
  lighting selection. Fresh-session browser/WebGL errors were empty; captures
  were visually inspected. Native keyboard/font-scale review remains pending.
- Final native scene: **31,788,123 bytes**, SHA256
  `62111d1f998c43a7b7770c8bc6eae04c381f50f9c22dddc0766949d08f40ab48`;
  32 MiB budget unchanged; no new dependencies or media assets.
- Evidence in work cache: `weather-scene-tests-final.log`,
  `weather-native-tests-final.log`, `weather-location-postgres-test.log`,
  `weather-staging-schema-check.json`, `weather-scene-build-final.log`,
  `weather-browser-final.log`, `property-weather/verification.json` and captures.
  The first browser run's old hot-reload errors and clock assertion were replaced
  by the clean fresh-session final run; use final evidence.
- Preview **45** Release build and strict package/signature/device coverage checks
  passed. Exact scene SHA/size match confirmed; production metadata restored and
  release version/assets/auth-redirect checks passed. Profile expiry is still
  October 11. Logs use `native-preview-build-45-final`; package receipt is
  `preview45-package-check.json`.
- Preview **45 is installed and launched** on the physical iPhone; its app listing
  confirms **1.0.0 / 45**. The initial CoreDevice 4016 connection failure cleared
  after the user connected/unlocked the phone. Receipts: `preview45-install.json`,
  `preview45-installed-app.json`, `preview45-launch.json`. Native visual/keyboard
  feedback and the Owner's actual coordinate setup are still pending; do not
  claim measured on-property weather or a completed real-location test.
  Task-owned weather browser sessions and Vite port 5184 are stopped.
- Implementation pushed as `09b4857` on `3d-home-integration`; this receipt update
  records the later successful installation.

## Contextual camera recovery (Preview 44)

- The permanent Reset button remains removed. **Recenter view** appears beside
  the view selector only after meaningful manual orbit, pan, zoom or immersive
  look, after the gesture ends. Bare taps, jitter, automatic framing and cinematic
  movement do not reveal it. It disappears when the camera returns to its default.
- Activation restores only the current view's camera, hides the action immediately
  and returns keyboard focus to the stable viewport. It preserves rooms, selected
  devices, device state and access. Normal motion is smooth; reduced motion cuts
  immediately. There is no idle camera reset. The property film still restores
  the exact prior camera, retaining recovery when that camera was displaced.
- The action stays hidden behind dialogs, quick controls, tours and unavailable
  views. Full labels and 44px targets fit 320px phones, including the four-tab
  shared-interior Guest layout. It uses the existing bottom strip without adding
  a row, scrolling or covering more model height.
- Camera thresholds are isolated in `scene/cameraRecenter.ts`; publication is
  transient and only occurs on visibility changes. Immersive focus loss and
  backgrounding release held input. The camera's authored destination now respects
  its existing zoom limits before interpolation: tall phone overviews previously
  could keep aiming beyond the 55-unit limit and never finish settling. Recenter
  compares against the actual settled default; zoom/privacy limits are unchanged.
- Verification: **71 scene files / 813 tests**, app and scene TypeScript, bounded
  web/offline scene packaging and independent code review pass. **57 browser
  checks** cover 320/390px phones, both tablet orientations, two Guest scopes,
  real pointer orbit/pan/return, targeted canvas wheel zoom, immersive keyboard
  look, tour return, focus, unchanged home state and reduced motion. No browser
  or WebGL errors. Captures were visually reviewed; physical UI review is pending.
- Evidence: work cache `recenter-scene-tests-final.log`,
  `recenter-app-typecheck.log`, `recenter-scene-build-final.log`,
  `recenter-browser-final.log`, and `recenter/verification.json` plus captures.
  `recenter/wheel-diagnosis.json` records the automation issue: CLI wheel input
  landed at (0,0), so the final zoom check targets actual canvas WheelEvents.
- Native scene: **31,781,981 bytes**, SHA256
  `5e93a1ef7f4d9d6b048735be0abe35acef2055e60cd1a5a410825af69a8007d3`;
  the existing 32 MiB budget remains unchanged. No new assets or dependencies.
- Preview **44** Release build succeeded and is installed/launched on the same
  iPhone; its app listing confirms **1.0.0 / 44**. Exact identity/schemes, strict
  signature, profile device coverage and packaged scene SHA/size match passed.
  Production metadata is restored; version/assets/auth-redirect checks pass.
  Signing expiry remains October 11. Receipts: `preview44-package-check.json`,
  `preview44-install.json`, `preview44-installed-app.json`, `preview44-launch.json`;
  build logs use `native-preview-build-44`. Physical visual review is pending.
  Task-owned browser sessions and port 5184 were stopped at that milestone.
  Older Preview sections below retain their historical evidence.

## Automatic property film (Preview 43)

- Removed the dashboard Reset and Cinematic play buttons. Eligible Home views
  now enter an **84-second looping exterior tour after 90 seconds of inactivity**:
  gate arrival/opening, driveway approach, west facade, full-property aerial,
  roof detail, east facade, and a final architectural view. The tour works from
  floor plans, property view and immersive rooms without changing saved navigation.
- The first touch/key/wheel ends the film and consumes that complete gesture.
  Exact camera position, look, zoom and target return; later real rotations still
  reframe normally. No click-through, device command or persisted gate change.
  The authored gate opening is strictly visual; interruption restores its current
  authorized device position. Tour windows are opaque and device hotspots hidden.
- Settings → Automatic property tour can disable it. Only this separate versioned
  local preference is persisted (`vantahome.cinematic-preferences.v1`). Reduced
  motion, open controls/forms, held gestures, active fire incidents, host coverage,
  hidden/background views and unavailable property access prevent idle playback.
  Access revocation stops it immediately; no broader Guest grants are added.
- Presentation uses a weather-aware sky/haze, calibrated sun/moon lighting,
  grounded surrounding terrain and subtle finish grain on owned material clones.
  Existing weather, scoped light states and adaptive quality remain authoritative.
  No new dependencies, downloaded textures, model geometry or shadow maps. This
  is cinematic real-time rendering of the existing mobile model, not an offline
  photorealistic replacement model.
- Implementation: `idleCinematic.ts`, `useIdleCinematic.ts`, `cinematicStore.ts`,
  `CinematicTourOverlay.tsx`, `scene/cinematicTour.ts`, `scene/CameraRig.tsx`,
  `scene/CinematicAtmosphere.tsx`, `scene/cinematicMaterials.ts`; integration in
  `App.tsx`, `HouseScene.tsx`, `Landscape.tsx`. Old camera controls were deleted.
  Existing browser scripts observe `data-scene-ready` instead of a removed button.
- Verification: **69 scene files / 786 tests**, app and scene TypeScript, bounded
  offline packaging pass. Browser actual idle entry occurred after 93.9 seconds;
  accelerated shot review covered 320/390px phones, tablet orientations and the
  1366px desktop preview bound. Exact orbit/immersive return, first-tap isolation,
  later/during-tour rotation, night views, Guest grant revocation, reduced motion,
  enlarged captions and opt-out persistence passed with no browser/shader errors.
- Evidence: work cache `idle-tour-tests-final.log`, `idle-tour-app-typecheck.log`,
  `idle-tour-scene-build-final.log`, `idle-tour-browser.log` (real timer check),
  `idle-tour-browser-final.log`, `idle-tour-edge-final.log`, and `idle-tour/`
  captures/verification JSON. Early harness failures were corrected (camera pose
  initialized without ending preset motion; a quoted test selector); the final
  sweeps pass. A separate code review caught and fixed permanent resize suppression.
- Final native scene is **31,776,653 bytes**, SHA256
  `1b5b97d1458e44d9605e7b6cf0c2336742d664caa651fb7e4be2b4988305151c`;
  the existing **32 MiB** budget remains unchanged.
- Preview **43** Release build succeeded, and the physical iPhone app listing
  confirms **1.0.0 / 43** after installation; the developer service launched it.
  Strict signature, exact preview identity/schemes, profile device coverage and
  packaged scene SHA/size match passed. Production metadata was restored; release
  version/assets/auth-redirect checks pass. Signing expiry remains October 11.
  Receipts: `preview43-package-check.json`, `preview43-install.json`,
  `preview43-installed-app.json`, `preview43-launch.json`; build logs use
  `native-preview-build-43`. On-device visual/performance review is not yet reported.
- The updated control-polish browser sweep also passes five responsive layouts,
  quick/full setting parity, saved brightness, off-state semantics and Celsius.
  Evidence: `idle-tour-control-polish.log`. Task-owned browser sessions and port
  5184 were stopped; retained captures/helpers are only in the work cache.

## Cinematic reference cards (Preview 42)

- Built-in image generation produced **47 local reference images** for every
  room family, all 30 device kinds and fixture variants, scene moods, and routine
  purposes. Optimized JPEGs total **1,751,527 bytes**. Assets and exact prompts:
  `assets/cinematic/README.md`, `assets/cinematic/prompts.json`.
- Shared pure selectors live in `packages/home-scene/src/cinematicArtwork.ts`;
  native presentation is in `src/features/cinematic-artwork`. Native collections,
  embedded libraries/inspector, scene chips, routine cards, search results and
  device headings now use the same visual language. Cards keep existing paging
  and touch actions; no new dependency, network request or loading gate.
- Artwork is decorative and independent of live state. Existing room grants,
  camera feeds, explicit status and action permissions remain authoritative.
  Shared scene selection uses only public identity; no extra bridge data.
- Packaging validates bounded JPEG outputs (128 KiB each / 2 MiB total), with
  the existing 32 MiB offline scene limit unchanged. Final offline scene:
  **31,758,259 bytes**, SHA256
  `4a06fa1875dbcae56dfe0f9b7d9d2d728878a676092670f940a8fcec4f7047e3`.
- Browser review found duplicate sibling keys in HouseScene; distinct lighting
  and model prefixes retain the same permission-scope reset behavior.
- Verification: **180 app suites / 2,619 tests**, **64 scene files / 748 tests**,
  **47 script tests**, app/scene TypeScript, release version/assets/redirects and
  offline packaging pass. After the key fix, 18 access/lighting/artwork tests and
  three suspension tests passed. No backend change or repeated real Guest test.
- Native browser harness: **28 captures**, including 320px phone large text and
  reduced motion; no overflow, failed images, unreachable actions or errors.
  Embedded browser: **153 checks / 19 captures**, all 20 rooms / 30 device kinds
  across phone and tablet orientations; no browser errors. Review harnesses were
  removed from the repository and owned servers/browsers stopped.
- Evidence in the work cache: `cinematic-app-tests.log`,
  `cinematic-scene-tests.log`, `cinematic-script-tests.log`,
  `cinematic-native-visual-evidence.json`,
  `cinematic-native-accessibility-evidence.json`,
  `cinematic-embedded/verification.json`. Original source PNG paths are indexed
  in `cinematic-artwork-source-paths.json`; use them to re-optimize without
  regenerating. Do not add those large originals to Git.
- Preview **42** Release build succeeded and was installed/launched on the
  physical iPhone; the device app listing confirms **1.0.0 / 42**. Exact preview
  identity/schemes, all 47 packaged images, strict signature and profile device
  coverage passed. Production metadata was restored. Signing expires October 11
  as above. On-device visual feedback for the new cards has not yet been reported.
  Receipts: `preview42-package-check.json`, `preview42-install.json`,
  `preview42-installed-app.json`, `preview42-launch.json`; build logs use
  `native-preview-build-42` and `native-preview-build-42-summary`.

## Continuous arrival and warm return (Preview 41)

Startup now uses one mounted arrival component through account preparation and
membership verification. Its artwork continues without a new intro; copy follows
real state. Once verified, controls/navigation are available while a compact
`PropertyArrival` occupies only the scene. The old native ring loader was removed.
There are no minimum animation holds, fake percentages, or new dependencies.

- Membership reads run concurrently after user/home selection; room grants wait
  only for room IDs. Any failed policy/registry read rejects the entire snapshot.
- Native packaged HTML prewarms alongside account setup. In-flight copies deduplicate;
  later calls still detect an OS-evicted cache.
- Same-account Home can retain a paused WebView/iframe for up to 45 seconds behind
  an opaque input/accessibility shield during re-verification. This is a resource
  lease, **never cached authorization**. Shared runtimes stop, frame access/catalog
  clear, native panels close, and fresh permissions reconnect the bridge.
- Failure, missing/revoked access, Guest expiry, scope change, timeout, and memory
  pressure release retained resources. Only Main/Home qualifies; no camera or
  account route is retained during a check. Queued frame navigation also requires
  live authority and an unsuspended view.
- `membershipVerification` is ephemeral and excluded from persistence. A lifecycle
  generation rejects pre-background requests that arrive after foregrounding.
- Verification: **180 app suites / 2,616 tests**, app TypeScript and release
  version/assets/auth-redirect checks pass. Independent lifecycle review found and
  repaired the stale-request race and queued-frame-navigation issue. Final logs:
  `arrival-full-tests-final.log`, `arrival-root-typecheck-final.log`,
  `arrival-release-checks.log`, `arrival-warm-guard-tests.log`.
- Real-component browser harness: preparing/checking/returning/property at
  320×568, 430×932, 768×1024, 1024×768 (16 captures), no page/internal overflow.
  Preparing→checking preserves the artwork DOM node. Motion animates normally;
  Reduce Motion freezes it. Simulated 1.5× text fits the smallest phone with
  artwork hidden and actions reachable. No browser errors; harness/browser/servers
  removed. Evidence: `arrival-consolidated-visual-evidence.json`,
  `arrival-consolidated-accessibility-evidence.json`, `arrival-consolidated-*.png`.
- Preview **41** Release build succeeded and strict signature/bundle/scheme/device
  checks passed. Installed and launched October 7; device listing independently
  confirms **1.0.0 / 41**. Production metadata was restored. The signing profile
  still expires October 11 at 06:55:16 UTC. Logs/receipts: `native-preview-build-41.log`,
  `native-preview-build-41-summary.log`, `preview41-package-check.json`,
  `preview41-install.json`, `preview41-installed-app.json`, `preview41-launch.json`.
- Native startup latency and physical Dynamic Type are not measured by these browser
  checks. The prior offline/renewal tests remain valid historical evidence; the new
  warm-return presentation still needs the user's physical review.

## Previous cinematic arrival (Preview 40)

The verification/connection fallback now has a cinematic purple arrival screen:
generic floating villa artwork, gentle light-ring motion, distinct checking and
unconfirmed-access copy, and accessible Retry/Sign out actions. The artwork uses
small SVGs, never household data or the private scene; there are no new dependencies
or artificial loading delays. Reduce Motion, background pauses, and large-text
fallbacks are preserved. Scoped sign-out now rejects duplicate taps and displays
failures without leaking feedback across accounts. Permission gates are unchanged.

- Focused verification: **46 tests / three suites**, app TypeScript, and diff checks
  passed. Independent review found no actionable security/motion regressions.
- Actual-component browser harness: checking/unavailable at 320×568, 375×667,
  375×812, 430×932, 768×1024 and 1024×768 with representative safe-area insets.
  No document or internal scrolling; actions stay visible. Reduced Motion is
  static; regular checking motion animates. Larger-text layout and approximate
  browser text scaling were checked, not physical iOS Dynamic Type.
- The exact sign-out failure copy also fits 320×568 with no scrolling. The final
  small-screen artwork is 88 px high. Temporary harness entry, both servers and
  test browsers were removed before the final native packaging run.
- Evidence in the work directory: `arrival-focused-tests.log`,
  `arrival-typecheck.log`, `arrival-visual-evidence.json`,
  `arrival-final-browser-errors.json`, and `arrival-*-safe-*.png` screenshots.
  Fresh browser reports no errors; the existing RN Web pointerEvents deprecation
  warning remains. The harness uses no accounts or backend calls.
- Preview 40 logs/receipts: `native-preview-build-40.log`,
  `native-preview-build-40-summary.log`, `preview40-package-check.json`,
  `preview40-install.json`, `preview40-installed-app.json`, `preview40-launch.json`.
  Apple initially could not see the phone; reconnecting made it available and
  installation/launch succeeded. No further reconnect request is pending.

Guest Extend/Renew implementation, staging rollout, and Preview 39 installation
are complete. Prior property sharing landed in `9ac2056`. Use
`git log -1` for the latest commit/push state rather than treating an old hash as
current.

- Latest app verification: **176 suites / 2,561 tests**, including 50 service,
  24 deadline-policy and 14 new UI tests. After final tablet/copy tweaks, 47 UI/security
  tests and TypeScript passed again. SQL: all 20 migrations / 482 checks / 10 suites.
- Hosted API passed with exact denial codes. Browser: Owner extend and renew
  succeed; expired Guest **Check access** restores the property with only Living
  room / six devices and door control still blocked. Reviewed 375×667, 768×1024, 1024×768.
- A stale-deadline RPC initially used 40001, exposing PostgREST retry behavior.
  Repaired to 22023; repeated SQL/strict hosted checks pass. No stuck extension RPCs
  remained. Final 020 SHA256: c76ba01f63ffbae32b817cd0578fb26a859db9921dc232ab9caa90dc31524a02.
- Latest logs: `guest-extension-app-tests.log`, `guest-extension-final-ui-tests.log`,
  `guest-extension-final-typecheck.log`, `guest-extension-postgres-test.log`,
  `native-preview-build-39.log` and `native-preview-build-39-summary.log`.
  Receipts: `preview39-install.json`, `preview39-installed-app.json`, `preview39-launch.json`.
  Synthetic QA home/accounts/private file removed; browser sessions and task's 5184
  Expo server closed. No real Guest renewed automatically; production unchanged.

Previous property-sharing evidence (no scene source changed for Preview 39):

- Full `npm run verify`: **2,464 app tests / 173 suites**, **738 scene tests /
  62 files**, **127 bridge tests**, **45 script tests**, app/edge TypeScript,
  dependency and release checks passed.
- Fresh isolated PostgreSQL 17: all 19 migrations and **414 checks / nine suites**
  passed. Database stopped/removed by its runner.
- Hosted staging with disposable accounts: Owner share/revoke works; Guest RPC
  self-grant and direct-column mutation rejected; six visible devices unchanged.
- Authenticated browser: Owner switch saves; Guest opens full shared upper floor
  without private hotspots; revocation returns the open tour to exterior at the
  next membership refresh; assigned Pendant light still toggles; door stays
  disabled. No browser errors. Reviewed 375×667, 430×932, 768×1024 and 1024×768.
- Remote membership edits refresh normally within 60 seconds plus network time or
  on foreground return. Store-to-renderer scope changes are immediate.
- Logs: `property-overview-verify.log`, `interior-layout-postgres-test.log`,
  `property-overview-scene-build.log`, `native-preview-build-38-summary.log`,
  `native-preview-build-38.log`, all in the work directory above.
- External QA helper: `property-overview-qa.cjs`. Its synthetic `@example.invalid`
  accounts/home and temporary private credential record were removed October 7.
  No active task-owned browser sessions or port 5177 server remained at cleanup.
- Install/launch receipts: `preview38-install.json`, `preview38-installed-app.json`,
  `preview38-launch.json`, in the work directory. These establish installation
  and launch, not a physical UI review.

## Resume next

Use the [audited delivery order](BRANCH_IMPLEMENTATION_AUDIT.md#delivery-order)
for implementation priorities; the physical follow-ups below are a separate list.

Immediate follow-up: Preview 83 is installed and the user accepted both water
consoles' interaction and fit. Check Home/Devices agreement and retention after
reopening.
Keep heater configuration and meter samples distinct from real equipment.
Energy/earlier climate physical acceptance remain separately pending.

1. Review Preview 59's changed native paths: household permission edits/removal,
   account switching during a pending request, backgrounding a moving simulated
   gate, and recovery feedback. Browser/automated coverage is recorded above;
   these interactions have not been physically reviewed on this build.
   Earlier Guest renewal and offline/reconnect with retained door restrictions
   passed by the user's report; do not repeat them without a changed-path reason.
2. Other physical checks: online background/resume, warm recovery,
   explicit invitation-link routing, and observed Guest deadline expiry.
   Do not represent automated/browser results as physical-device results.
3. Continue work from relevant source/tests and cached evidence; do not rerun all
   checks or rediscover the repository merely to resume. Recheck volatile state.

Detailed references: [Room access](ROOM_ACCESS.md),
[Guest access extensions](GUEST_ACCESS_EXTENSIONS.md),
[Auth redirects / build recipe](AUTH_REDIRECTS.md),
[Invitations](INVITATION_ONBOARDING.md),
[Dependency patches](DEPENDENCY_SECURITY.md).
