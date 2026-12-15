# Immersive Energy Pavilion power routing

Updated December 15, 2026. This display uses the local simulation. It does
not measure or control physical equipment or specify electrical installation.

## Experience

Choose **Energy pavilion → Immersive**. In a local simulation, open **Home energy
controller → Full controls → Power flow → Start energy simulation** if not already
running. The same canonical model drives the equipment consoles, room supply and
new physical cable display. Inspecting a source opens its existing full controls;
inspection itself changes no setting.

- **All** reveals the power wall, water equipment and open standby bay in one
  cutaway. **Power**, **Water** and **Backup** move in for inspection. **Roof**
  restores the continuous two-row array, doors and working shutter. Short
  screens offer the same choices in a picker. The eye toggles markers.
- Viewing the cutaway leaves the actual shutter alone. Selecting its marker
  reveals the exterior. Leaving and re-entering starts at All with markers on.
- Champagne solar and violet storage meet at the inverter. Its link to the
  distribution board carries the net transfer. Cyan JPS and amber generator
  paths terminate at that board. Storage reverses while charging. Idle,
  electrically isolated and unavailable sources have no active path.
- Three violet floor exits represent supplied ground-floor, upper-floor and
  outdoor/services demand. These are illustrative routes, not surveyed wiring.
- Moving packets and soft strip spill follow actual simulated allocation. Room
  readings retain stable room order and show small loads in watts; waiting demand
  is explicit. The room strip automatically glides at 18px/second, pauses for
  1.8 seconds at each end and reverses without a reset jump. Native horizontal
  touch/keyboard scrolling remains available. Hover, keyboard focus and touch
  suspend playback. Automatic motion resumes five seconds after manual scrolling
  settles. The readings use the full width with a hidden scrollbar and no pause button.
  App/system reduced motion, host suspension, backgrounding, hidden strips and
  fitting content stop animation work. One accessible list remains; no duplicated
  room nodes, device writes or new energy clock are introduced.
- Tall phones place the readout in spare space above the model. Smaller phones
  retain the total and room strip, with full source details one tap away. Very
  short views keep a compact inspection entry. No ordinary vertical page scroll.

## P06 model and equipment

The [P06 drawings](PROPERTY_ELECTRICAL_SYSTEM_PLAN.md#energy-pavilion-coordination-drawings-p06)
define a single 9.70 × 4.10 m roof, 18 modules, one floor level and a smaller
screened standby bay. The roof animation represents total simulated solar
supply. It does not claim individual panel readings. Warm downlights, the
canopy edge and sill follow the authorized pavilion light.

`pavilionLayout.ts` converts drawing millimetres into local metres at the
existing property orientation and origin. It locates the eight authored
devices and their control markers. The immersive inspection uses the original
P06 dimensions. The property, tour and placement views show the same building
at 72% scale, anchored along its front terrace to meet the existing path.
The smaller representation is for visual balance only. Use the drawings for
measurements. Rain, markers and placement clearance follow the visible roof
and slab. Existing household placements remain unchanged.

The replacement removes the old shell and one intersecting palm, recesses the
approach path and uses the enlarged roof for precipitation. Recheck the source
mesh boundaries if the landscape changes. See [working context](WORKING_CONTEXT.md)
for current browser verification. The December 10–11 references and build
figures below describe the earlier model.

## Earlier Higgsfield design reference

Higgsfield completed image job `ba92682a-ec22-45ea-a42f-b3148448232e`, using its
default `gpt_image_2_6` model after the user renewed the connection. The generated
reference informed restrained graphite raceways, source colors, a distribution
rail, rounded bends and violet floor exits. It is a concept, not app telemetry.

[Generated reference](https://d8j0ntlcm91z4.cloudfront.net/user_3HIcXgBJhCgDqDgrrkyPh9sl4nC/hf_20261210_064728_ba92682a-ec22-45ea-a42f-b3148448232e.png).
The runtime uses procedural geometry/shaders, not the image or a prerecorded video.
Inspection screenshot: `work/pavilion-higgsfield-inspection.png`.

## Reference pavilion refit — December 10, 2026

The first interactive refit followed the approved image. A thin graphite canopy and posts enclose a clean equipment bay and
separate timber-screened generator bay. The five rooftop panels, three rounded
battery cabinets, larger inverter, compact pressure tank/pump/filter station,
generator louvers/plinth and tile terrace are procedural geometry. The existing
water heater moves visually to the inner side wall; the roller door remains
functional. Canopy/sill lights and indicators read authorized saved states.

- `pavilionLayout.ts` owns the eight authored-device presentation placements and
  fitted immersive camera. `pavilionArchitecture.ts` builds eleven material
  batches; the shutter is a single separate batch. Owner-added devices retain
  their saved placements and existing fixture renderer. No catalog/DB migration.
- `pavilionReplacement.ts` removes whole connected original parts from a cloned
  landscape. Welding duplicated hard-normal vertices avoids leaving old roof,
  terrace or foundation fragments. The approach path is preserved as one whole
  part, including the corner entering the pavilion envelope. Shared GLB geometry
  and materials are not mutated. The envelope is tied to this authored asset;
  re-audit it if the source landscape changes.
- Static raceways and the distribution enclosure remain visible in layout-only
  views. Active currents and room watts retain complete-home authorization.
  Restricted pavilion assignees get an isolated building and their permitted
  hotspots. Layout-only viewers see neutral equipment and a closed roller door.
- The camera fits the full canopy/terrace on narrow phones and tablets. Shallow
  wide views use a compact readout so floor routes stay visible; Inspect retains
  the complete source controls. All eight device hotspots are reachable.
- The generator-bay fill shares the existing ceiling-light setting. It reserves
  one of the three room practical-light slots, including owner-added lamps.

The same physical surface treatment now runs throughout ordinary property and
room views, rather than only cinematic playback. Filtered wood grain, stone,
plaster, brushed metal, ground and linen detail vary color, roughness and shallow
surface relief. Neutral daylight/fill colors reduce the former green cast and
washed highlights. Cached materials, privacy glass, device screens and live
emission remain separate. No image/video backdrop substitutes for the 3D model.

This matches the reference's organization and material direction, not every pixel
of its generated still. A complete property asset/detail/lighting pass and actual
iPhone GPU/thermal testing are still needed before claiming equivalent whole-home
photorealism. The primary Three.js scene is upgraded; the disabled Filament lab's
original exported pavilion is not yet rebuilt.

### Refit verification

- 18 architecture/layout/ownership/framing tests, plus existing material, camera,
  cinematic and privacy checks pass (82 tests in the focused visual run).
- 108 energy/controller/allocation/access/UI regression tests pass. Root and scene
  TypeScript, eight packaging checks and the offline scene build pass.
- Six responsive browser sizes plus three packaged-scene sizes pass; no page
  overflow or JavaScript/shader errors. Existing simulation pause, charging,
  outage, permission revocation and background/reduced-motion checks pass.
- Additional phone/tablet checks verify all eight hotspot hit targets, continuous
  shutter closing, immediate reduced-motion positioning, light-off emission,
  state persistence after reload and restricted/layout-only presentation.
- The refit uses no new raster/video asset or dependency. Final bundle size/hash
  are recorded in the maintained working context. Browser evidence is not a
  physical iPhone performance certification.

Evidence: `work/pavilion-refit-verification.json`, `work/pavilion-browser.json`,
`work/pavilion-embedded-browser.json`, `work/pavilion-refit-visual-tests.log`,
`work/pavilion-refit-regression.log`, `work/pavilion-refit-build.log`,
`work/pavilion-refit-*.png` and `work/property-refit-day.png`.

## Immersive layout refinement — December 11, 2026

The second pass keeps the same Higgsfield reference and refines the interactive
Three.js assembly directly. Three batteries share a mounting spine; the inverter
moves left to make room for three separate output drops. A contained plumbing
board, integrated heater backing, deeper generator louvers and larger terrace
slabs give the bays a consistent scale. Shared indicator coordinates keep live
strips aligned with their glass faces. Static geometry is split into focused
builder/equipment/architecture modules and still uses eleven material batches.

All source cables now terminate at explicit enclosure ports. Electrical drops
clear both inverter and water equipment; floor exits fan out only beyond the
sill. Neutral saddles, collars and shallow channel trim anchor the routes.
Slimmer luminous insets and distance-based packet speed improve continuity without
changing the energy authority, the seven circuits or their 21 direction markers.
Pavilion immersive markers have 30px visible discs inside unchanged 44px targets,
with existing off/on, alarm, selection and keyboard-focus distinctions. The camera
keeps the equipment wall and terrace above the readout. No ordinary page scrolling,
new media/dependency, account migration or change to the property's transform.

Verification: 98 focused geometry/energy/presentation tests, application and scene
TypeScript, eight packaging tests, six responsive browser profiles and three
packaged profiles. New geometry tests check actual route separation, bus attachment
and appliance clearance. Browser checks cover all eight targets, shutter motion,
light-off emission, persisted state, scoped access/revocation, inspection without
mutation, shared pause, night outage and reduced-motion/background suspension.
No JavaScript/shader errors or vertical overflow were observed. The December 11
packaged scene was 32,443,704 bytes, SHA-256
`40dc391f0b1b0c452206d8170e2543cdebe9daf877f47af1bf6b37b126b48c9a`.
Evidence: `work/pavilion-refinement-tests.log`, `work/pavilion-refinement-build.log`,
`work/pavilion-refinement-verification.json`,
`work/pavilion-refinement-behavior-browser.json`,
`work/pavilion-refinement-embedded-browser.json` and matching screenshots.
These are browser checks; no new iPhone package or physical acceptance is claimed.

## Authority and lifecycle

`readEnergyAllocation` exposes the exact load admission already used by the
energy model. Protected safety previews can remain visually lit during an outage,
but that is not evidence of electrical supply; their room allocation correctly
remains zero when unserved. Sources, served rooms and unserved demand conserve the
existing balance without another demand model or energy clock.

Whole-home source grants, every device's visibility and a complete current
snapshot are required. Losing a grant removes paths and room readings. Layout
sharing never grants this display. Scene proposals and cinematic tours hide it.
Shared-home and unverified-location modes stay paused with a truthful explanation;
there is no competing client energy clock or permission fallback.

Only the foreground simulation advances charge, fuel and energy. Eight cable
routes use distance-based directional markers. Their animation never writes
device state. Reduced motion retains static directions. Hidden documents stop
animation, and covered canvases keep the existing render lifecycle. Materials
and geometry are disposed on removal. The display adds no video or dependency.

## Original routing verification and evidence

- 103 focused scene tests: allocator conservation, complete/scoped access,
  day/night, charging/discharging, outage/generator isolation, restoration,
  owner-added device allocation, paused/proposal guards, geometry and UI behavior.
- 30 native energy-controller regression tests; root and scene TypeScript pass.
- Browser checks at 440×956, 390×844, 360×780, 320×568, 820×1180 and 1180×820:
  touch targets, unobstructed readout controls, no page overflow, state-responsive
  room watts, inspection, pause, shared/location suspension, revocation,
  reduced motion, backgrounding and saved-state reload.
- Packaged offline scene checks at phone/tablet portrait/tablet landscape verify
  host-fed energy updates and shared-mode pause. No JavaScript or shader errors.
- Eight scene packaging tests pass. The rebuilt offline scene is **32,420,654
  bytes**, SHA-256 `cf5b9bbae00bd646bf120ebbb2ad09efa229673b273a47f8b4995443afc0a6b0`:
  about 16 KB above the prior scene, below the 32 MiB budget. Model hashes unchanged.
- A representative browser frame recorded 91 draw calls / 51,042 triangles for
  the entire scene. This is a browser observation, not iPhone thermal certification.

Evidence lives outside the checkout in `work/pavilion-browser.json`,
`work/pavilion-embedded-browser.json`, `work/pavilion-build.log`,
`work/pavilion-package-tests.log` and `work/pavilion-*.png`.

## Remaining

The scene assets are built; a new signed iPhone app has not been built or installed
for this change. Next physical check: local simulation, Energy pavilion immersive,
Day/Night, outage, charging reversal and power pause; confirm readable controls
and smooth motion. iPad physical acceptance remains deferred.

Real measurements and shared energy remain separate planned work in
[the energy simulation notes](ENERGY_SIMULATION.md). Keep one server/hub authority;
do not enable competing foreground simulations to make the new paths animate.
