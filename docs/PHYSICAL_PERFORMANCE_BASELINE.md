# Physical iPhone performance baseline

See the [tour power investigation](#preview-137-tour-power-investigation),
[Preview 137 tour comparison](#preview-137-cinematic-tour),
[stationary Landscape test](#preview-137-stationary-landscape),
[Preview 136 Landscape test](#preview-136-stationary-landscape),
[tour retest](#preview-136-tour-retest) and the
[Preview 135 measurements](#december-17-2026--preview-135-on-iphone)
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

## December 17, 2026 — Landscape rendering changes after Preview 135

The browser comparison used the embedded scene from Preview 135
(`66daaaff06c6`) and its replacement (`c05862b33ecd`) in Chrome on the Mac.
Both loaded the same simulated home through the host bridge. At 440 × 956,
four glass meshes triggered a second pass over 339 opaque draws in addition to
the 356 main draws and 238 shadow draws. Landscape can see the interior through
glass. The cinematic tour presents the exterior differently.

The new renderer halves each dimension of the **offscreen glass texture** at
a distance, leaving a quarter of the texture area. It restores full resolution
on approach. The main canvas, window materials, shadow resolution and geometry
remain intact. A smaller transparent shadow receiver still covers the projected
property. The extra pass still submits geometry, so the texture area alone
cannot predict device GPU use.

### Browser results

After movement settled, these three-second windows counted actual Three.js
renders at 440 × 956. The simulation used the same starting device states
with the indoor fan off, changing only the test weather between rows.

| Weather | Preview 135 frames | Updated frames |
| --- | ---: | ---: |
| Calm | 90 | 0 |
| Wind only, 15 km/h | 90 | 60 |
| Rain and wind | 90 | 90 |

An incoming gate change woke the still view. The gate moved through an
intermediate position, reached its target and settled again. Orbit and zoom
responded, close-up glass returned to full resolution and a running fan
resumed animation at 29.9 fps. Duplicate authorized snapshots, static hotspot
leaders and unchanged labels no longer require repeated work. The tour sets
fog before its first render and reuses the baked roof pixels across visits.

For a continuously moving view, the Mac's Apple M2 GPU timed each WebGL
render with the fan active and 15 km/h wind. Four fresh sessions per build
used 120 valid timer samples each, with both build orders tested twice.
Each session submitted 695 main and glass draws per frame at a 683 × 1369
drawing buffer and approximately 30 fps. No timer samples were disjoint.

| GPU milliseconds per render, pooled | Preview 135 | Preview 136 |
| --- | ---: | ---: |
| Mean | 10.68 | 8.51 |
| Median | 10.42 | 9.25 |
| 90th percentile | 13.58 | 10.54 |

The mean fell about 20% in that workload. Individual runs varied and their
medians overlapped. The timer covers the scene submission on the Mac and
excludes other UI work. Phone power and device-wide GPU utilization are
separate measurements.

The automatic wake-up originally triggered a three-second burst at full
refresh. The scheduler now keeps a single gesture deadline and changes only
the ambient timer. With an iOS build running concurrently, one browser run
still fell to 20, 14 and 10 frames in seconds 8–11 of the tour. A separate
instrumented repeat after the build recorded 31, 30 and 29 frames, with no
long main-thread task in that window. An additional full 84-second tour
after the build held 29.98–30.05 fps across six 14-second windows, including
30 frames in each second of the suspect interval. The largest interval
between submissions over the full tour was 76.3 ms. Tapping restored the
hotspots and dragging averaged 56.7 fps in that run. These results cannot
identify the cause of the original iPhone dip.

Day and night comparisons used a fixed camera, reduced motion and a 1.65
pixel ratio. The table counts changed WebGL pixels, excluding the app overlay.

| Viewport | Pixels per frame | Day changes | Night changes | Largest channel difference out of 255 |
| --- | ---: | ---: | ---: | ---: |
| 390 × 844 | 710,400 | 205 | 188 | 2 |
| 440 × 956 | 935,027 | 236 | 191 | 1 |
| 820 × 1180 | 2,278,090 | 543 | 518 | 1 |
| 1180 × 820 | 1,692,310 | 38 | 38 | 1 |

The local test logs live under `work/perf136`. The `verified-*` results,
`next-diagnose.log`, `unloaded-tour.log` and `gputimer-*.json` use the final scene.
The Preview 135 iPhone dip occurred relative to the recording start, with the
tour already running. Its cause and any savings in phone GPU time or battery
remain unverified until a matched on-device retest.

### Preview 136 iPhone display and thermal recording

Installed Preview 136 (`fa1fd9e`) over Wi-Fi on the same iPhone 16 Pro Max.
The 18:56:31–19:04:33 MST trace ran for 482.01 seconds. The same Preview
process was present at the beginning, midpoint and end. Brightness was
100% over the observed interval. The device reported nominal thermals
throughout. The charging table covered 481.33 seconds and usable battery
rate coverage was zero. Exclude this run from battery comparisons.

| Window from recording start | Mean display fps | Mean device GPU use |
| --- | ---: | ---: |
| Seconds 8–11 | 35.36 | 83.34% |
| Seconds 60–70 | 31.30 | 73.36% |
| First seven minutes | 32.27 | 73.02% |
| Entire recording, 99.86% coverage | 33.19 | 70.73% |

The earlier low display readings did not recur in either early window.
The minimum full sample during the first seven minutes was 28 fps. Device
GPU use remained substantial. The workload changed near the end, with
several 60 fps intervals showing zero device GPU activity. The only full
sample below 24 fps measured 10 fps at 7:56 with 7% GPU utilization.
The recording does not identify the visible screen or the cause of that
sample. Keep it separate from the confirmed Preview 135 workloads.

Local evidence is in `work/preview136/display136-*`. Independent checks of
raw interval tables reproduced the weighted display and GPU means, screen
brightness and thermal durations. The trace covers whole-device display
updates. It cannot establish the exact frame rate of the WebView alone.

### Preview 136 tour retest

The new recording ran from 19:13:39.860 to 19:21:42.003 MST on the same
iPhone 16 Pro Max and iOS build as Preview 135. The user reported 95% in
response to the tour start prompt. Both recordings had 100% reported
brightness, nominal thermals throughout and no charging intervals in the
export. The same Preview process was present at the start, midpoint and
end of the new run. The earlier charging trace is excluded.
The end gauge and continuous camera motion are unconfirmed. The profiler
cannot distinguish tour playback from a stationary view on its own.

| Measurement across the recorded interval | Preview 135 tour | Preview 136 tour retest |
| --- | ---: | ---: |
| Duration | 482.04 s | 482.14 s |
| Power sample coverage | 99.78% | 99.76% |
| Estimated whole-phone use in percentage points | 1.136 | 1.165 |
| Mean whole-phone power rate per hour | 8.50% | 8.72% |
| Display and GPU coverage | 99.95% | 99.90% |
| Mean display fps | 36.2 | 32.1 |
| Minimum display fps in samples lasting at least 0.9 s | 9 | 27 |
| Samples below 24 fps lasting at least 0.9 s | 3 | 0 |
| Mean device GPU use | 55.7% | 73.6% |

At 8.08–11.11 seconds from recording start the mean display rate was
30.7 fps, compared with 13.0 fps on Preview 135. The minimum full sample
in this window rose from 9 to 29 fps. These are time offsets in the
recordings. The camera positions at those offsets could differ.

**Interpretation.** The early dip did not repeat. The mean display rate
fell and device GPU use rose by 17.9 percentage points. Over the same
2:00–8:00 window, GPU use was 74.0% versus 57.5% previously. The power
rate was 8.68% per hour versus 8.37%. The available data do not show a
phone energy saving on the tour. Weather, active devices, background
activity and the exact tour phase were uncontrolled. A single pair cannot
isolate a build regression. The power estimate integrates observed rates
and cannot supply a missing battery gauge reading.

Local evidence is in `work/preview136/tour136-*`. The raw per-table reads
agreed with the grouped power, display, GPU and thermal results. The eight
offline analyzer tests passed.

### Preview 136 stationary Landscape

The user confirmed that Home stayed in Landscape with the automatic tour
off and the phone unplugged. The phone felt cool and stable. The same
Preview process was present at the start, midpoint and end. The wireless
recording ran from 19:30:44.653 to 19:38:46.791 MST. Both builds ran on the
same iPhone 16 Pro Max with iOS 27.2.1, 100% reported brightness and nominal
thermals throughout.

**Matched first eight minutes.** The table clips both recordings to 480
seconds. It excludes the extra seconds while the profiler stopped. Display
and GPU coverage were complete, with 479.29 and 479.26 seconds of usable
power samples respectively. No power was imputed for the missing intervals.

| Stationary Landscape | Preview 135 | Preview 136 |
| --- | ---: | ---: |
| Mean device GPU use | 79.68% | 78.23% |
| Mean display rate | 30.33 fps | 26.80 fps |
| Minimum display rate in samples lasting at least 0.9 s | 16 fps | 19 fps |
| Time below 24 fps in those samples | 11.1 s | 171.6 s |
| Estimated whole-phone use in percentage points | 1.666 | 1.709 |
| Mean estimated power rate per hour | 12.51% | 12.84% |

The first battery reading of 95% arrived about two minutes into the run.
The user also reported 95% at the end. These gauge readings alone cannot
establish the eight-minute drain. The estimate above integrates the
whole-phone power rates over observed intervals.

**Interpretation.** GPU use fell by about 1.45 percentage points while the
display updated less often. Over minutes 2:00–8:00, GPU use fell from
83.14% to 79.25% and estimated power rose from 12.39% to 13.18% per hour.
This run shows no battery saving. The difference in total estimated use
was about 0.04 percentage points. One pair of recordings with uncontrolled
weather, device activity and background work cannot establish a regression.

Preview 136 spent 122.1 seconds in roughly one-second samples at 19–21 fps.
That is consistent with the 20 fps setting for distant wind. The display
trace cannot identify the renderer's active setting, distinguish deliberate
pacing from a missed frame, or measure how responsive a drag would feel.
Local evidence is under `work/preview136/landscape136-*`, compared with
`work/preview135/retry135-*`. Independent reads of the raw intervals
confirmed the rates, temperature category and power integrals.

## Landscape layers after Preview 136

On December 17, 2026, the local Chrome comparison used Preview 136's offline
scene `c05862b33ecd` and `75810577a69a` with the same simulated home. It used
the original glass resolution, 4× antialiasing, 2048 shadow map and 1.65 DPR.
At the default 440 × 956 phone viewport, the drawing buffer was 683 × 1369.
Counts below include the shadow pass that Three's resettable frame counter
can miss. These are sampled frames after visibility preparation.

| Activity | Draws before → after | Triangles before → after | Shadow draws before → after |
| --- | ---: | ---: | ---: |
| Wind and living room fan | 933 → 751 | 1,113,756 → 526,730 | 238 → 210 |
| Moving driveway gate | 933 → 564 | 1,113,756 → 412,608 | 238 → 23 |
| Day to night fade | 933 → 541 | 1,113,756 → 365,224 | 238 → 0 |

All 31 synchronized animation frames and eight reduced-motion day and night
images matched the prior build at every RGB pixel. The four viewports were
390 × 844, 440 × 956, 820 × 1180 and 1180 × 820. On both tablet views the
glass pass stayed at full scale. A forced WebGL loss and restore matched
the first restored frame to the original. Zooming in restarted rotor draws.
Returning to the overview allowed sleep, and a weather update restarted
wind at 19.95 fps. Rain stayed on the original path at 29.97 fps.

In the final paired Chrome timing run, the updated scene ran first. GPU
milliseconds per second sum timer queries across whole scene frames and
divide by the sample duration. Steady motion ran for 4.5 seconds per
condition, the gate for 2.4 seconds and the lighting change for 2.3 seconds.

| Motion | Preview 136 GPU ms/s | Updated GPU ms/s | Scene frames/s before → after |
| --- | ---: | ---: | ---: |
| Wind alone | 187.4 | 175.8 | 20.0 → 20.0 |
| Wind and hidden fan | 237.7 | 181.0 | 30.0 → 20.0 |
| Hidden fan alone | 301.3 | 2.8 | 30.0 → 0.2 |
| Gate travel | 291.7 | 247.4 | 29.8 → 29.5 |
| Lighting fade | 332.3 | 278.9 | 29.5 → 29.5 |

The hidden fan alone produced one frame in the 4.5-second sample, down
from 135. The calm control submitted zero frames on both builds.
Wind retained its existing standalone cadence. Earlier trials varied,
so treat these as short browser samples. They cannot predict phone
battery consumption.

The renderer retains visible triangle indices and the existing shadow texture.
It still shades visible surfaces when lighting changes. A discarded experiment
copied resolved color and depth buffers. It cost extra GPU time and altered
multisampled edges. Keep that approach out of the app.

Local evidence is in `work/perf137/bench` with the simulated bridge,
timing queries, fixed-frame comparisons and graphics recovery test.

### Preview 137 stationary Landscape

On December 17, the same iPhone 16 Pro Max ran signed Preview 137 over Wi-Fi
from 20:32:00.690 to 20:40:02.902 MST. The user confirmed stationary Landscape,
tour off, unplugged, cool and stable. The gauge went from 85% before the run
to 84% afterward. The same app process remained at the start, midpoint and
finish. Both recordings used iOS 27.2.1 and Instruments 27.3, reported 100%
brightness and nominal thermals, and contained no charging intervals.

Each column covers the first 480 seconds. Both display and GPU series covered
that window fully. The power estimate integrates the observed rates only.

| Stationary Landscape | Preview 136 | Preview 137 |
| --- | ---: | ---: |
| Mean device GPU use | 78.23% | 59.01% |
| Mean display rate | 26.80 fps | 30.97 fps |
| Minimum display rate in samples lasting at least 0.9 s | 19 fps | 28 fps |
| Time below 24 fps in those samples | 171.6 s | 0 s |
| Observed power intervals | 479.26 s | 479.30 s |
| Estimated whole-phone use in percentage points | 1.709 | 1.126 |
| Mean estimated power rate per hour | 12.84% | 8.46% |

Device GPU use fell by 19.22 percentage points. Estimated whole-phone use
was 34.1% lower in this pair. The difference persisted over minutes 2–8,
when mean GPU use was 79.25% and 58.83% respectively. Display samples
measure the entire screen and cannot establish the scene's own frame rate.
Weather, active devices and background activity were uncontrolled. Repeat
with matched scene conditions before attributing the change to the renderer
alone or using it to predict battery life. Preview 136's initial gauge
reading arrived mid-run, so compare the estimates separately from the gauges.

Local records are in `work/preview137/landscape137-*` and
`work/preview136/landscape136-*`. Independent reads of the individual
trace tables confirmed the measurements, coverage and power integrals.

### Preview 137 cinematic tour

The December 17 Wi-Fi recording ran from 20:44:21.246 to 20:52:23.273 MST
on the same iPhone 16 Pro Max and iOS 27.2.1 as the stationary test. Preview
137 was still running in the same process at the start, midpoint and finish.
The profiler reported nominal thermals throughout, 100% brightness and no
charging intervals. The user reported 83% before recording. The end gauge,
continuous camera motion and return of the hotspots after tapping remain
unconfirmed. The profiler cannot establish those details.

The comparison uses the first 480 seconds of each recording. The GPU and
display series covered all 480 seconds. Power estimates include only observed
intervals. The older tour table above includes the profiler shutdown period,
which accounts for its slightly larger total. Continuous camera motion was
never confirmed for the Preview 136 reference.

| Phone measurement | 136 tour reference | 137 stationary | 137 tour |
| --- | ---: | ---: | ---: |
| Mean device GPU use | 73.60% | 59.01% | 70.51% |
| Mean display rate | 32.09 fps | 30.97 fps | 32.22 fps |
| Lowest display rate in samples lasting at least 0.9 s | 27 fps | 28 fps | 28 fps |
| Time below 24 fps in those samples | 0 s | 0 s | 0 s |
| Observed power intervals | 479.28 s | 479.30 s | 479.31 s |
| Estimated whole-phone use in percentage points | 1.161 | 1.126 | 1.195 |

Compared with stationary Landscape on the same build, mean device GPU use
was 11.50 percentage points higher and estimated consumption was 0.069 battery
percentage points higher. Between the two tour recordings, mean GPU use fell by 3.08 points
and estimated whole-phone consumption rose slightly. There is no demonstrated
tour energy saving. The moving camera bypasses the stationary visibility and
shadow optimizations.

The earlier display dip did not recur at 8.08–11.11 seconds (35.0 fps
average). An eight-second power spike around 2:03–2:11 contributed about
0.112 battery percentage points to the total. It remains in the comparison.
Its cause is unknown. The last five minutes averaged 30.14 display fps.
These are whole-device measurements. They cannot isolate app power, measure
the 3D renderer's exact frame rate or establish the cause of a change between
single runs. Weather, active devices and tour phase were uncontrolled.

Local evidence is under `work/preview137/tour137-*`. The grouped export
and individual tables agreed on the covered intervals and estimates.

### Preview 137 tour power investigation

The eight-second spike did not repeat. The second Wi-Fi recording ran
21:12:16–21:20:18 MST on December 17 on the same iPhone 16 Pro Max, iOS
27.2.1 and Preview 137 process. The user confirmed that the phone was
unplugged and the tour was moving at the start. Brightness was 100%, no
charging intervals appeared, and thermals stayed nominal.

| First 480 seconds | Original tour | Repeat tour |
| --- | ---: | ---: |
| Observed power intervals | 479.31 s | 478.26 s |
| Estimated whole-phone use in battery percentage points | 1.195 | 1.112 |
| Mean device GPU use | 70.51% | 72.54% |
| Mean display rate | 32.22 fps | 30.25 fps |
| Lowest display rate in samples lasting at least 0.9 s | 28 fps | 28 fps |

**Timing.** Whole-phone power averaged 50.25% of battery capacity per hour
at 122.7–130.7 seconds in the first run and 6.86% per hour at the same
elapsed time in the repeat. Over those eight seconds the estimates were
0.112 and 0.015 battery percentage points. The repeat had separate bursts
above 20% per hour lasting at most 2.01 seconds. All were included.

**Camera motion.** The camera loop is 84 seconds. Comparing one-second
device GPU averages 84 seconds apart from minute one onward gave correlations
of 0.994 and 0.993. In the original run the four subsequent passes at that
offset averaged 80.61–81.24% GPU and only 7.81–8.22% per hour, despite 79.07%
GPU during the spike. For an independent comparison, matching GPU patterns
outside the event (180–432 seconds) placed the repeat about five seconds
later. Both halves yielded the same offset. At 127.7–135.7 seconds the repeat
averaged 80.65% GPU and 7.73% per hour. This is approximate alignment,
since the traces do not contain exact camera positions.

**Attribution.** Native Preview instructions fell from 649 to 627 million
per second across the preceding and affected windows. The overlapping
network samples contained 3,004 bytes and zero reported network impact.
The graphics driver's device-wide memory counter rose briefly from about
294 to 473 MiB. No GPU recovery was recorded. These counters cannot assign
allocations or battery use to the scene. Native app rows may exclude separate
WebKit work. The timing does not establish a cause.

**Render check.** An offline browser replay of scene `75810577a69a` at
440 × 956 averaged 30.0 scene fps in each of three loops. At 38.7–46.7 s,
122.7–130.7 s and 206.7–214.7 s from tour start the observed render pass
averaged 129.7 draws, with 180 geometries, 24 textures and pixel ratio 1.65.
Tapping restored the hotspots. This checks the scene under simulated
conditions, independently of the iPhone measurements.

Keep the tour unchanged. The two runs used the same code. If sustained
bursts return, correlate camera time and allocation events across the app,
WebContent and graphics processes before changing rendering. The repeat trace
and local analysis are under `work/preview137/repeat137*` and
`work/preview137/spike`. Individual exports confirmed the window estimates.

## Next useful measurements

1. Compare signed Previews 134 and 135 on the same phone. Record cold
   start, first interactive frame, peak app and WebContent memory and the first
   visit to each deferred screen.
2. Compare a calm Landscape with wind alone and an active appliance in
   separate runs. Record the renderer's chosen rate, frame times and reasons
   for waking alongside the phone measurements. Repeat the tour with matched
   conditions and a known starting camera position.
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
