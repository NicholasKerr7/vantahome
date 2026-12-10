# Immersive Energy Pavilion power routing

Implemented December 10, 2026. Simulation only; no physical telemetry, dispatch,
electrical installation design or shared-home energy authority is introduced.

## Experience

Choose **Energy pavilion → Immersive**. In a local simulation, open **Home energy
controller → Full controls → Power flow → Start energy simulation** if not already
running. The same canonical model drives the equipment consoles, room supply and
new physical cable display. Inspecting a source opens its existing full controls;
inspection itself changes no setting.

- Champagne solar, violet storage, cyan JPS and amber generator routes connect to
  a compact distribution enclosure. Storage reverses while charging. Idle,
  electrically isolated and unavailable sources have no active path.
- Three violet floor exits represent supplied ground-floor, upper-floor and
  outdoor/services demand. These are illustrative routes, not surveyed wiring.
- Moving packets and soft strip spill follow actual simulated allocation. Room
  readings retain stable room order and show small loads in watts; waiting demand
  is explicit. Horizontal touch/keyboard scrolling reveals the room list.
- Tall phones place the readout in spare space above the model. Smaller phones
  retain the total and room strip, with full source details one tap away. Very
  short views keep a compact inspection entry. No ordinary vertical page scroll.
- The existing house, pavilion, equipment coordinates and camera are unchanged.
  No new device, simulation preference, persistence key or automatic start.

## Higgsfield design reference

Higgsfield completed image job `ba92682a-ec22-45ea-a42f-b3148448232e`, using its
default `gpt_image_2_6` model after the user renewed the connection. The generated
reference informed restrained graphite raceways, source colors, a distribution
rail, rounded bends and violet floor exits. It is a concept, not app telemetry.

[Generated reference](https://d8j0ntlcm91z4.cloudfront.net/user_3HIcXgBJhCgDqDgrrkyPh9sl4nC/hf_20261210_064728_ba92682a-ec22-45ea-a42f-b3148448232e.png).
The runtime uses procedural geometry/shaders, not the image or a prerecorded video.
Inspection screenshot: `work/pavilion-higgsfield-inspection.png`.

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

Only the existing foreground simulation advances charge, fuel and energy. Seven
bounded paths use 21 instanced directional markers; shader phase never writes
device state. Reduced motion retains static arrows, hidden documents stop, and
covered canvases preserve the existing demand-render lifecycle. Geometry/materials
are disposed on removal. No new lights, bloom pass, video, texture or dependency.

## Verification and evidence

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
