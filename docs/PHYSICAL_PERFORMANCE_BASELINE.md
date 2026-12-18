# Physical iPhone performance baseline

See the [Preview 135 measurements](#december-17-2026--preview-135-on-iphone)
for the December 17 iPhone tests. The older runs below used different builds,
workloads and system versions. They do not establish a performance improvement.

## Sustained 3D power and thermal capture

Recorded **October 12, 2026**, against installed **VantaHome Preview 56**.
No application code, permissions or connected-device behavior changed. Quality
settings were left unchanged. Automatic quality-tier changes were not captured.

The lightweight Power Profiler + Thermal State recording completed and exported
successfully. Duration was **481.999 seconds**, from **15:47:20.900 to
15:55:22.898 EDT**, on an **iPhone 16 Pro Max / iOS 26.6.2**, using Xcode 27.0.
The user confirmed 3D Home was open and was instructed to keep it foreground,
leave brightness unchanged and allow the automatic cinematic tour to run.

| Measurement | Observed result |
| --- | --- |
| Thermal state | Nominal for 444.992 s; Fair for the final 37.007 s |
| Thermal coverage | Entire capture; no Serious or Critical intervals |
| Display brightness | 100% throughout the reported interval; 99.79% coverage |
| Whole-device mean power rate | 43.07% of total battery energy per hour |
| Whole-device reported-rate integral | 5.75 battery percentage points over observed intervals |
| Power data coverage | 480.925 s / 99.78%; 481 valid intervals; no overlapping intervals |
| Starting battery gauge | 34%, reported by the user before recording |
| Follow-up battery gauge | 23%, read when the user sent the later reply, not at capture end |
| Reported gauge difference | 11 percentage points across a longer interval; not an eight-minute drop |
| Application continuity | Same native app PID before and after the capture |

The thermal transition occurred at **7:24.992**. Fair is a device thermal
category, not a measured surface temperature or evidence of a particular
rendering defect. This recording does not establish whether throttling occurred.

Reported whole-device power rates ranged from 39.58 to 64.33%/hr, with a rise
in the final full minute. The table uses duration-weighted means; the final
two-second partial interval is retained separately.

| Elapsed window | Whole-device power rate (%/hr) | Thermal state |
| --- | ---: | --- |
| 0–1 min | 44.53 | Nominal |
| 1–2 min | 41.24 | Nominal |
| 2–3 min | 41.77 | Nominal |
| 3–4 min | 41.73 | Nominal |
| 4–5 min | 41.59 | Nominal |
| 5–6 min | 43.11 | Nominal |
| 6–7 min | 42.24 | Nominal |
| 7–8 min | 48.39 | Nominal, then Fair |
| 8 min–8 min 2 s | 42.38 | Fair |

Native Preview process mean subsystem impact scores were CPU **4.55**, GPU
**3.34**, display **2.02**, and networking **0.00**, with respective coverage of
99.78%, 99.49%, 99.78% and 99.19%. These are Apple's comparative impact scores,
not watts or utilization percentages. Zero reported networking impact does not
prove zero traffic. Separate WebContent/GPU process work is not independently
attributed by this attached-process export.

## Conditions and limits

- The user was asked to disconnect USB and wireless charging before reporting
  the starting battery value. USB hardware inventories showed no iPhone, but
  CoreDevice retained a `wired` transport label. The charging table had no rows;
  that absence does **not** independently establish unplugged operation. Explicit
  end-of-test confirmation remains pending.
- Ending battery percentage, perceived warmth, stutters and whether the tour
  actually ran were requested immediately after the recorder hit its time limit.
  The user subsequently reported **23%**, compared with **34%** before recording.
  The user confirmed 23% was read when sending the later reply, not at the capture
  endpoint. The exact elapsed interval and capture-end gauge are unknown. Do not
  divide this 11-point difference by the recording duration or compare it directly
  with the profiler integral: they cover different time windows.
  Warmth, stutters, tour playback and off-charger confirmation remain pending.
- The 5.75-point figure integrates the profiler's reported rates. It is not an
  observed battery-gauge drop or an app-only energy measurement. Do not extrapolate
  this eight-minute, full-brightness session into everyday battery life.
- Actual full-scene Three.js FPS, dropped frames and responsiveness were not
  measured here. Same-PID continuity does not prove there were no stutters,
  WebView reloads or other recoverable errors.
- Ambient temperature, case, battery health, Low Power Mode, precise scene/weather
  state and other system workloads were not independently recorded. Repeat with
  controlled conditions before attributing differences to code changes.
- Apple documents system-level power, per-app impact and condition-aware
  comparisons in [Profile and optimize power usage in your app](https://developer.apple.com/videos/play/wwdc2025/226/)
  and [Measuring your app's power use with Power Profiler](https://developer.apple.com/documentation/xcode/measuring-your-app-s-power-use-with-power-profiler).

## December 17, 2026 — local performance comparison

This comparison uses the offline Three.js scene from Preview 134
(`b80140e3dcdc`) and the optimized export (`66daaaff06c6`). These browser
measurements are separate from the December iPhone power and thermal captures
below. Phone process memory remains unmeasured.

The local browser harness opens a fresh page in headless Chrome at 440 × 956
with a simulated full-home snapshot, the Living room selected, the fan running
and external requests blocked. The start marker is document navigation.
Readiness is the scene's existing message after the authorized frame renders.
Values are medians of five starts per build, interleaved in one browser.
The heap sample follows an explicit garbage collection 1.6 seconds after
readiness. It excludes native, GPU and separate backing-store allocations.

| Workload | Preview 134 | Optimized |
| --- | ---: | ---: |
| Offline document | 32,792,318 bytes | 15,063,554 bytes |
| First request for simulation state | 273 ms | 198 ms |
| First ready 3D frame | 968 ms | 880 ms |
| Retained JavaScript heap | 39.28 MB | 28.38 MB |
| Ground floor submissions in 6 seconds after settling | 360 | 180 |
| Exterior submissions in 6.5 seconds after settling | 391 | 195 |
| Still ground floor with Reduce Motion in 4.2 seconds | 252 | 0 |

The frame probe counts Three.js scene renders. Display refresh, dropped GPU
frames and battery consumption require device profiling. Both runs kept a
1.65 pixel ratio with 218 draw calls and 157,210 triangles on the floor,
695 calls and 755,072 triangles outside. The covered view can still paint on
demand. The final covered sample drew once in 2.5 seconds. Hidden documents
stop scheduling entirely. Drags, zoom and keyboard input restore full-rate
rendering. Ambient camera motion targets 30 fps, with quality reduction still
available when sustained samples fall below 23 fps.

With the normal 90-second idle delay, the tour submitted 2,500 frames in
84 seconds, averaging 29.7 fps. The six consecutive 14-second samples ranged
from 28.6 to 30.0 fps at the original pixel ratio. Tapping restored the
property and hotspots. A subsequent drag averaged 57 fps. These are browser
measurements on the development Mac.

- The offline packager compresses each model independently. All five inflated
  files matched the original and current browser GLBs byte for byte. The web
  build loaded all five files. The offline build also ran with native gzip
  and typed-array base64 decoding disabled.
- The compact rounded geometry retained the same expanded triangles, normals,
  colors and textured UVs across five sampled groups. Retained geometry buffers
  fell 33% on Ground, 32% on Upper, 27% in Living room, 25% in Primary suite
  and 59% in Energy pavilion.
- Over 20 cycles through Upper, Ground, Immersive, Floor plan, Landscape and
  back to Floor plan, the same 297 geometries and 43 textures were counted on
  each return. Exterior counts also held at 372 and 33. Listener and DOM counts
  settled after the second cycle. Collected floor-plan heap increased from
  36.37 MB on cycle 1 to 38.65 MB on cycle 10 and 39.26 MB on cycle 20.
  Growth slowed but a plateau was not established. Check allocations over a
  longer session on the phone before drawing conclusions about retention.
- Across three fresh Jest imports per revision, loading the unmounted app
  evaluated 2,377 then 1,486 modules, including 485 then 142 first-party
  modules. This measures startup work before mounting. Screen code remains
  bundled locally for its first visit.
- A simulated handshake, one light change and 20 external updates while Home
  was covered produced 24 snapshots before and three after. Active controls
  observed all updates, with one latest snapshot on return. Authorization,
  recovery, safety and command acknowledgement paths remain immediate.

Local comparison logs and harnesses are in `work/perf135` beside the checkout.
Use `pairs.json`, `before.json`, `after.json`, `beforeexterior.json` and
`longtour.json` for the browser samples. The repeated view test is in
`aftersoak.json`. Keep profiling outside the shipped app.

## December 17, 2026 — Preview 135 on iPhone

The paired iPhone 16 Pro Max (iOS 27.2.1) received the signed build over
Wi-Fi. Installation and launch succeeded. The optimized Three.js document
matched the local export. The user confirmed that the phone was unplugged
before installation. Xcode 27.3 recorded Power Profiler, Thermal State and
Core Animation FPS against VantaHome Preview. Core Animation estimates cover
the display and cannot isolate Three.js frame submissions.

The initial 14.19-second check preserved the launch PID and reported nominal
thermal state throughout. Power data covered 12.98 seconds and brightness read
32% during the sampled interval. The preflight establishes instrument availability
only. It is too brief to assess sustained heat or battery life.

The first eight-minute attempt disconnected after 52.70 seconds. It contained
zero power or brightness samples, only an unknown thermal interval and partial
display activity. Exclude this incomplete run from comparisons. The 10-second
Preview 134 connectivity probe was also outside a controlled workload.

Local verification, trace files and analysis are under `work/preview135`.
See `probe135-summary.json` for the short check, `sustained.log` and
`sustained-summary.json` for the interrupted attempt. Keep the raw traces and
device identifiers outside Git.

### Two completed eight-minute runs

The user confirmed the tour was off for the first recording, then confirmed
the camera was moving near the start of the second. Landscape still animates
with the tour off. Both wireless recordings reached the time limit without a
disconnect. The same native app process was present at the start, midpoint
and end of each run. The user reported smooth playback, a cool phone and a
successful return to the property and hotspots after tapping.

| Measurement | Landscape | Cinematic tour |
| --- | ---: | ---: |
| Recording window (MST) | 17:59:29–18:07:32 | 18:10:10–18:18:12 |
| Recorded duration | 482.64 s | 482.04 s |
| User-reported battery gauge | 78% → 78% | 78% → 77% |
| Whole-phone energy estimate (percentage points) | 1.67 | 1.14 |
| Mean power rate (% of battery capacity per hour) | 12.51 | 8.50 |
| Power coverage | 480.95 s (99.65%) | 480.98 s (99.78%) |
| Display brightness | 100% (99.85% coverage) | 100% (99.85% coverage) |
| iOS thermal state | Nominal throughout | Nominal throughout |
| Mean display rate (fps) | 30.3 | 36.2 |
| First / last two minutes of the 8-minute window (fps) | 31.1 / 30.5 | 37.6 / 34.4 |
| Mean device GPU utilization | 79.7% | 55.7% |
| Display rate and GPU coverage | 99.80% | 99.95% |

**Landscape.** Two consecutive display samples fell to 16 fps around 1:06.
Other short dips appeared around 1:24 and 5:20. The eighth full minute
averaged 31.1 fps.

**Tour.** Three roughly one-second samples at 0:08–0:11 measured 18, 12 and
9 fps. Native CPU impact rose during this interval. From minute two onward,
all full samples were at least 29 fps. A separate whole-phone power spike at
5:04–5:12 coincided with display readings of 29–60 fps and nominal thermals.
The seventh minute averaged 31.1 fps and the eighth recovered to 37.8 fps.
Neither recording shows a sustained decline. Direct frame timings and a CPU
trace would help identify the cause of the early dip.

Both modes target 30 scene fps between gestures. Core Animation can count
other display updates. The GPU and power readings were higher in Landscape
even over the matched 2:00–8:00 window (83.1% vs 57.5% GPU, 12.39 vs 8.37%
of battery capacity per hour). Treat this as a reason to investigate idle
rendering. A single pair without controlled weather, background activity or
cooldown cannot establish the cost of the tour or savings over Preview 134.

The battery gauge and the estimate measure different things. The gauge is
the percentage the user read. The estimate sums each whole-device power
rate times its observed duration in hours, without filling gaps. An unchanged
gauge does not establish zero energy use. The charging table was empty, so
unplugged operation relies on the user's report. Thermal states do not give
temperatures in degrees.

Local evidence under `work/preview135` uses `retry135` for Landscape and
`tour135` for the tour. Each run has a `-report.log` with minute averages and
`-observations.json` with the user's readings. Independent checks of the
individual XML tables reproduced the grouped power and thermal summaries and
the weighted display and GPU estimates. All eight analyzer regressions and
48 focused tour and frame scheduling tests passed.

## Next useful measurements

1. Compare signed Previews 134 and 135 on the same phone. Record cold
   start, first interactive frame, peak app and WebContent memory and the first
   visit to each deferred screen.
2. Repeat both workloads at fixed brightness and weather after thermal
   recovery, reversing their order. Capture scene frame times separately to
   check whether display dips coincide with slow Three.js frames.
3. Repeat floor and room changes at least 20 times. Confirm memory levels off,
   reduced motion still reflects control changes, and leaving and returning to
   Home preserves current grants and restores smooth touch controls.

## Reusable evidence

Cache root: `/Users/nick007/Library/Caches/VantaHome/work`.

- `sustained-3d-power-preview56.trace`, `.log`, `-toc.xml`, `-metrics.xml`,
  `-summary.json`: final capture and duration-weighted analysis.
- `sustained-3d-protocol.json`: setup, self-reports and measurement limitations.
- `sustained-3d-postrun-processes.json`: native process continuity check.
- `sustained-power-preflight.*` and `sustained-power-preflight-schema-*.xml`:
  short capture and exact Xcode 27 schema definitions.
- `analyze-power-trace.py`, `test-analyze-power-trace.py`: local analyzer and
  eight passing regression cases. It resolves XML references, preserves gaps
  and missing values, weights intervals and rejects ambiguous overlaps.

Export the trace TOC first, then the `DeviceChargingState`,
`device-thermal-state-intervals`, `ProcessSubsystemPowerImpact`,
`SystemPowerLevel` and `DisplayBrightnessLevel` tables. Multi-table export emits
only the first schema definition in this Xcode build; the analyzer uses the
separately verified definitions and rejects incompatible column shapes.

The October recording used only Power Profiler and Thermal State with an
attached app process. Earlier broad animation captures exhausted host disk
space. The lightweight recording saved successfully with approximately 7.7 GiB
remaining. The December tests added Core Animation FPS to the blank template.
