# VantaHome scene workspace

This workspace contains the editable browser implementation of VantaHome's
optional 3D Home simulation: furnished house, landscape, 172 authored devices,
lighting, weather, and animations. The host can share explicitly paired local
demo controls with its dashboard; real device services remain separate. See
[integration notes](../../docs/THREE_D_HOME.md) for
isolation, lifecycle, feature configuration, and release limitations.

## Develop

Use the repository's root lockfile; do not install a separate dependency tree or
create a workspace lockfile.

```bash
npm ci
npm run dev --workspace @vantahome/home-scene
```

The Vite command provides a standalone editing preview. After changing source or
models, regenerate the app's embedded scene from the repository root:

```bash
npm run build:home-scene
npm run web
```

The app's start/build scripts already run the packaging step automatically. A
running embedded scene is a generated snapshot; standalone Vite edits do not
automatically replace it.

## Source and outputs

| Location | Purpose |
| --- | --- |
| `src/` | UI, scene rendering, device simulation, and environment logic |
| `src/house-manifest.json` | Stable simulation IDs, rooms, and device placement |
| `src/housePose.ts` | Half turn between the local house and the fixed site |
| `src/device-geometry.json` | Device geometry and material definitions |
| `src/site-layout.json` | Site geometry shared by the renderer and the published `models/site-layout.json` URL |
| `public/models/` | Six GLB exports |
| `../../scripts/build-home-scene.mjs` | Validated web/native packaging |
| `../../public/home-scene/index.html` | Standalone production web scene |
| `../../public/home-scene/embedded.html` | Self-contained sandboxed web scene |
| `../../assets/home-scene/scene.vhscene` | Self-contained native HTML asset |
| `../../src/features/three-d-home/generated/` | Asset reference and hash manifest |

Generated outputs are ignored by Git. The edited Blender master is
`Seaview-Estate-Rebuilt.blend`, maintained outside the repository.
For `landscape.glb`, evaluate visible site and walkout objects in the Estate
scene in world metres. Map Blender coordinates to Three.js as `[x, z, -y]`.
The house has already turned in this scene. Exclude the house, pavilion,
moving gate leaves, duplicate gas fixture and hidden construction backups.
Keep lower furnishings, glazing, foliage and lamp surfaces separate for
access, wind and lighting. Preserve the node names tested in `estateGrounds`
and refresh the gas fixture with `node scripts/build-gas-device-assets.mjs`
from the repository root. Check surface heights in `parcelGrade.ts`, device
anchors, camera images and the entrance views after each change. The flat
landscape in `assets/renderer-lab` is an independent benchmark fixture.

## Garden level

`lower.glb` is a separate cutaway and full-height walkout taken from the
Estate scene. Convert a Blender world vertex `[x, north, z]` to floor-local
`[20.08 - x, z + 3.05, north - 17.52]`. Keep the original vertex positions,
a shared baked contact-lighting atlas, normalized normals and UVs. Its
3.5 MiB limit is independent of the 25 MiB allowance for the original five
models and the 32 MiB offline HTML limit.

Preserve the direct mesh names `lower-<room>--<role>`. Shared low fixtures
appear in both views. The `cut-` batches section walls at 780 mm. The
`tall-` batches include the complete shell and elevated porch. Only the
active representation is attached. The six rooms occupy the same footprint
as the original walkout in the landscape. The site substitutes live glass
and curtains for the baked assembly when the facade changes.

Section the tall garden panes and posts at 950 mm and omit their overhead
tracks in plan. Keep glass as closed solids so `gardenMaterials.ts` can shade
the nearest skin once. Preserve the `reeds`, `wood`, `stone`, `fabric`,
`metal` and `mirror` batches with the shared atlas. Pocket doors use the
same opaque fluted finish as wardrobes. Omit the old staggered parquet
mesh because `gardenJoinery.ts` supplies the continuous floors at +1 mm.

Keep the four pocket panels, two moving terrace leaves, kitchen entry,
awning and curtain folds separate. The bedroom picture window stays fixed.
Review measured pivots in `scene/lowerLevel.ts`, room and detail viewpoints
in `scene/groundsViews.ts`, and the fixture list in `scene/lowerFixtures.ts`
when revising the export. Run the section and sightline checks against the
shipped model in `lowerLevel.test.ts` and `groundsViews.test.ts`.

## Revised house orientation

Fit the interior, doors, sash hardware and facade in the original exported
coordinate system. Apply `HOUSE_POSE` once to the completed house. The plan
placement in metres is `[20.08 − x, y, −17.52 − z]`. This conversion also takes
a tapped site point back to the local position used for saving. Keep the road,
parcel, gates, pavilion, wind and true north in the site frame. The placement
aligns the terrace with the motor court and is a visual interpretation.

| Stable bedroom and bathroom number | Original plan | Revised plan |
| --- | --- | --- |
| 1 | Northwest | Southeast |
| 2 | Northeast | Southwest |
| 3 | Southwest | Northeast |
| 4 | Southeast | Northwest |

These are plan quadrants. The live compass uses the independent parcel bearing.
The local bedroom finish, door hinges and device IDs stay with each room.
Original GLB names, pane keys and door source names remain asset lookup keys.
`scene/devicePose.ts` distinguishes building hardware from fixed site devices,
including the driveway camera remounted on the west wall. The separate
Filament comparison in Lab uses its original exports.

## Behavior and checks

All controls are simulated. The embedded host saves the devices' supported
state, lighting mode, and motion preference, and restores them after closing or
backgrounding. Graphics are released while closed; camera/room selection starts
from the default view on reopening. The standalone editing preview retains its
own browser-local preferences.

Only an offline, unauthenticated demo Owner without account/home scope shares
the 22 curated device pairs with the original dashboard. Every pair requires
its explicit demo ID, scene ID, and expected kind; room labels and names do not
infer a mapping. Other contexts use a separate saved preview per account, or a
local isolated preview when signed out. Changing account, home, member, role,
or realtime/MQTT scope disconnects the bridge until the scene is reopened.

`simulationBridgeProtocol.ts` bounds and validates the simulation-only messages;
`simulationBridgeClient.ts` preserves pending edits during host acknowledgements.
Neither sends device commands, authentication data, private media URLs, or
household observations. Persistence belongs to the host, and save failures are
reported there. The narrow protocol does not give the scene host-storage access.

Weather uses fixed Hopewell, Jamaica coordinates, and automatic solar lights
affect only the visual model. Weather failures do not stop the local daylight
clock.

```bash
npm run test:home-scene
node --test scripts/build-home-scene.test.mjs
npm run build:home-scene
```

Run those commands from the repository root. Packaging rejects missing,
unexpected, external, malformed, or oversized assets. The self-contained scene
is approximately 27.4 MiB before transport compression, so physical-device
profiling remains required: cold/warm startup, peak memory, frame rate during
landscape/weather animations, sustained heat and battery use, and recovery
after backgrounding. Verify tablet landscape, tablet portrait, and mobile
portrait, including touch controls, reduced motion, saved state, and no
page-level vertical scrolling. See the
[validation and performance notes](../../docs/THREE_D_HOME.md) before interpreting
desktop or automated test results as release readiness.
