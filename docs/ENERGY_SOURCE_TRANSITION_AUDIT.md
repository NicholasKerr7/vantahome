# Energy source transition audit

Reviewed December 11, 2026 against source commit `425a050` on
`3d-home-integration`. This is an implementation audit and repair proposal.
No application behavior, household settings, deployment or physical equipment
was changed. All scenarios used isolated in-memory sample states.

## Answer

Selecting Solar, Storage, Generator or Home energy, opening their controls, and
inspecting a cable do not switch the electrical supply. Selection changes
navigation or local presentation; the application owns one energy clock.

Changing source operation can interrupt the simulated property. Three concrete
continuity problems were reproduced, plus a missing last-source impact review.
The current model should not be described as an uninterrupted-power guarantee.
No physical hub, inverter, generator or transfer equipment is connected.

## Sources and limits actually implemented

| Component | Current model | Continuity consequence |
| --- | --- | --- |
| Solar array | One canonical source; 12 kW nameplate sample, fixed daytime percentage, no night production | Weather and actual irradiance do not determine production. Losing PV is bridged only if other supply has capacity. |
| Battery | One aggregate 24 kWh bank; maximum 5 kW charge/discharge; configured grid-connected reserve and 10% outage floor | A high charge percentage does not mean enough instantaneous power. Disabled storage cannot bridge anything. |
| Inverter | 8 kW shared solar/battery discharge limit | Capacity is bounded, but inverter hardware failure, overload trip and black-start recovery are not modeled. |
| Generator | 6 kW maximum, finite fuel, manual request or Auto | Only the running phase supplies power. Starting, warming and cooling do not. Auto decision defects are detailed below. |
| JPS | 12 kW sample import limit; availability and staged return | Generator and JPS never supply simultaneously in the model. This is arithmetic isolation, not a certified physical transfer switch. |
| Home energy console | Coordinator and readings | It is not an additional power source. |
| Solar streetlights | Independent fixture presentation, excluded from home balance | They do not support the house. Their independent battery endurance is not modeled by the pavilion allocator. |

The four plant IDs are `utility-solar`, `utility-battery`, `utility-generator`
and `utility-energy`. Adding another solar/battery/generator fixture does not
commission another source or increase these capacities. The three rendered
battery cabinets are not three separately protected, redundant battery systems.

Demand is sampled by device kind and admitted as whole loads, ordered essential,
comfort, then flexible. For example, an appliance needing 3 kW cannot run on
the remaining 2.02 kW. Deferred requested settings are retained for recovery.
Gate/door position, alarm and emergency presentation are deliberately protected;
their appearance is not evidence that a real motor, detector or circuit has power.

## Reproduced findings

### E1 — P1: Auto generator stops when its replacement battery is disabled

Location: `packages/home-scene/src/energySimulation.ts:277–290`.

Setup: grid absent, night, battery disabled but saved at 78%, generator Auto,
only the 0.18 kW refrigerator requested. Auto correctly starts because storage
is disabled. However, its stop decision considers the saved charge alone and
does not require that storage be enabled and able to supply the load.

Observed readback: generator output begins at simulated second 13. At second 44
it is cooling and the refrigerator has no supply. Power returns at second 66,
an approximately 22-second interruption in the one-second samples. The cycle
repeats: no supply again at second 97, returning at second 119.

Recommended repair: evaluate usable replacement supply before a normal Auto
stop. Require available storage/solar or a qualified grid, sufficient sustained
capacity and reserve, and stable conditions for a defined delay. A stored charge
number alone must never justify disconnecting the only source. Preserve fuel
failure and emergency-stop behavior; continuity must not override protection.

### E2 — P1: Auto start/stop ignores demand exceeding battery output

Location: the same generator decision function, especially lines 280–284.

Setup: grid absent, night, battery enabled at 78%; refrigerator 0.18 kW,
dryer 2.8 kW and water heater 3 kW requested, totaling 5.98 kW. The 5 kW battery
limit admits the refrigerator and dryer (2.98 kW) and defers the heater (3 kW).
The generator stays off throughout a 120-second run because charge is above
the 25% start threshold. In a second run with the generator already supplying
all 5.98 kW and past minimum run time, Auto enters cooldown on the next step
and drops the heater despite its continuing need.

Recommended repair: add a sustained-capacity/unserved-demand trigger as well
as low-charge start. Use a policy for permitted loads, start headroom, minimum
run time, separate start/stop thresholds and delays. The stop decision must
confirm that the remaining sources can carry the intended loads. Intentional
load shedding is still valid when capacity is inadequate or the owner's policy
prioritizes essentials; it must be explained rather than appearing as a fault.

### E3 — P1: Grid restoration can interrupt a load already recovered on solar

Location: `energySimulation.ts:200–221` and `:295–319`.

Setup: grid absent, night, battery disabled, generator Manual/off, 3 kW water
heater waiting. Advance once; restore grid, advance five seconds at night,
then provide daytime solar during grid stabilization. Solar now supports the
heater. When grid recovery reaches 15 seconds, the old waiting list still
contains it, and staged restoration turns it off until recovery reaches 35.
The trace shows home power 3 kW → 0 → 3 kW despite sufficient solar throughout
the latter two transitions. This is a 20-second avoidable interruption.

Recommended repair: track outstanding restoration membership as loads recover.
Remove a load once backup has sustainably readmitted it; stage only loads still
waiting, never an already supplied load simply because grid qualification changes.
Keep deliberate staging for genuinely deferred loads and reset it correctly on
a second outage, changed demand, and background/resume.

### E4 — P2 in simulation; required before hardware: no source-off impact review

Native `src/features/three-d-home/EnergyController.tsx:97–98,123–124` and browser
`packages/home-scene/src/EnergyControlPanel.tsx:82,106` dispatch directly to the
shared device toggle. Current guards check access, readiness and schema; they
do not warn that a sole source is about to be removed.

Reproduced: disabling the only battery at night with no grid/generator drops
the refrigerator from 0.18 kW to zero immediately. Releasing the manual start
request in Manual mode with generator as sole source removes its output when
cooldown begins. In Auto mode, **Release manual start** is correctly not an
unconditional Stop: Auto may continue to request operation.

Recommended repair: one shared proposed-command impact evaluator for console,
quick toggle, voice and scene execution. Explain affected loads and require a
deliberate confirmation for a simulated interruption. Re-evaluate current state
when confirming to avoid stale approval. Do not add a bypass of authorization,
block physical emergency isolation, or treat an app dialog as a safety interlock.

## Transitions that behaved as expected

| Scenario | Reproduced result |
| --- | --- |
| Daytime solar to battery at night, 3 kW load and adequate storage | Load remained supplied. |
| Battery disabled with healthy JPS, 3 kW load | Grid supplied the load. |
| Low-charge Auto start with 24% battery and 0.18 kW load | Battery bridged starting/warming; generator became available at second 13 without lost supply. |
| Same start with battery at the 10% emergency floor | No source could bridge the initial approximately 13 simulated seconds. Expected capacity limitation. |
| Normal JPS restoration while battery already supports a load | Battery kept the load supplied through stabilization and staged return. E3 is a distinct recovery-during-stabilization case. |
| No grid, no solar, depleted battery and empty generator fuel | Generator failed and supply was unavailable. No invented energy appeared. |

The 5-second start, 8-second warm-up, 10-second cooldown and 15/25/35-second
grid stages are demonstration timings, not physical equipment specifications.
Native ticks are batched every five foreground seconds, so UI updates need not
show every one-second diagnostic sample. Paused, backgrounded and shared-paused
modes do not constitute a continuously operating physical energy controller.

## Best physical design direction

Use a qualified, locally autonomous inverter/charger and battery system to carry
the protected distribution while external sources change. Start the generator
before storage loses the usable energy or power headroom needed to bridge its
start and warm-up. Verify replacement supply before a normal generator cooldown.
Reserve high-demand appliances for managed circuits where the design requires
shedding; provide appropriately sized, tested UPS coverage for selected sensitive
controls/networking and loads that cannot tolerate the chosen transfer behavior.

```mermaid
flowchart LR
  PV[Solar] --> IC[Compatible inverter / charger system]
  B[Battery and BMS] <--> IC
  G[JPS] --> T[Engineered source selection and isolation]
  GEN[Generator] --> T
  T --> IC
  IC --> P[Protected distribution]
  IC --> M[Managed appliance circuits]
  P --> U[Selected UPS-backed controls and networking]
  P --> H[Priority household loads]
```

This is a functional concept, not a wiring diagram. Exact topology, protection,
earthing, bypass, voltage/phase, load ratings and commissioning require the
selected equipment and qualified Jamaican electrical design. The pavilion's
animated cables do not establish those physical connections or approvals.

Manufacturer guidance supports load/current/overload-based generator triggers,
delays and battery-supported cooldown, rather than charge-only decisions.
These are examples of capabilities to specify, not an equipment selection.
[Victron generator control documentation](https://www.victronenergy.com/media/pg/Generator_start_stop/en/gx---generator-auto-start-stop.html).

Some compatible systems advertise fast backup transfer: Quattro specifies less
than 20 ms for its main output and distinguishes an AC-input-only second output.
That is neither zero milliseconds nor proof that this property or every appliance
will ride through. Confirm the exact model, configuration, battery capability
and acceptance tests. [Manufacturer description](https://www.victronenergy.com/inverters-chargers/quattro).

Jamaica uses 50 Hz; verify actual service voltage/phase and compatible equipment
before procurement. [JPS equipment guidance](https://www.jpsco.com/jps-electrical-safety/).

For a real failure, suitable engineering responses depend on the failed path:

- **Battery/BMS unavailable:** alternate qualified supply; a tested recovery path
  or independent redundancy if required. Do not bypass a BMS trip.
- **Inverter or common bus failure:** a designed maintenance bypass or validated
  redundant topology; more PV panels alone cannot repair a failed conversion path.
- **Generator failed start or exhausted fuel:** reserve time for retries/alerts,
  remaining grid/solar support, and priority shedding before storage shutdown.
- **JPS loss/poor quality:** qualified isolation and locally controlled backup;
  no uncontrolled grid/generator paralleling or backfeed.
- **Source capacity exceeded:** measured demand, surge-aware sizing, phase-aware
  limits and managed loads; charge percentage is not a power-capacity measure.
- **Phone, cloud or internet unavailable:** local plant control must continue.
  VantaHome and AI supervise and explain; they must not provide protection or
  the only transfer/start-stop authority.

These are design requirements, not diagnosed faults in an installed system.
No actual inverter/BMS health, transfer time, surge capability, earthing, protective
device coordination or independent backup supply has been inspected here.

## Verification and repair order

- **246 existing tests passed:** 110 in five scene energy/controller/pavilion
  suites; 47 in two native controller/client suites; 89 in four session,
  persistence, foreground-clock and access suites. Passing existing coverage
  does not invalidate the newly reproduced scenarios.
- **12 additional isolated scenario probes** exercised the actual model functions.
  The script records source commit, phases, supply, unmet demand and timestamps.
  These are diagnostic reproductions, not newly added regression tests.
- Browser and physical iPhone interaction, thermal behavior and real electrical
  transfer were not tested in this audit. No app rebuild/install was necessary.

Cached evidence under `/Users/nick007/Library/Caches/VantaHome/work/`:
`energy-transition-audit-dec11.ts`, `.cjs`, `.json`, `-run.log`,
`-scene-tests.log`, `-native-tests.log` and `-lifecycle-tests.log`.
The TypeScript probe bundles with the repo's esbuild and runs in Node; it imports
the actual model and uses isolated catalog states without persistence or accounts.

Repair E1/E2 together around usable replacement capacity, then E3 restoration
continuity, then E4 shared impact review. Add regression tests from these traces
before changes; cover repeated outage/return, rapid commands, storage modes,
reserve limits, fuel failure, foreground resume, grants and native/web parity.
Keep the separately deferred shared energy authority and physical integrations
out of this repair scope. No fixes are claimed complete by this report.
