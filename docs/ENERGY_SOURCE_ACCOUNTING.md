# Energy source accounting

Implemented December 13, 2026 for the coordinated energy simulation. This adds
source history to the existing allocator; it does not change source priorities,
generator sequencing, equipment controls or the physical electrical design.
Current verification/build evidence is maintained in
[working context](WORKING_CONTEXT.md).

## Where to find it

Open **Energy pavilion → Home energy controller → Full controls → Sources**.
If energy simulation has not started, use **Power flow → Start energy
simulation** first. The native and embedded consoles present the same history.

- **Home supply:** solar-origin share of energy delivered to the home, with
  Solar, JPS grid, Generator and Unknown origin totals. Each source separates
  direct delivery from delivery through the battery.
- **Stored energy:** the battery's current energy split by original source,
  including any opening charge whose origin was never recorded.
- **Accounting:** delivered energy, JPS imports, generator output, curtailed
  solar and unserved demand. Imports include energy used to charge storage.

These are read-only views. Switching tabs cannot start the simulation, run a
scene, change a device or add energy to the history. Values use Wh for small
amounts and kWh for larger amounts. The static vector source ring adds no
animation loop, network request or energy clock.

## The 99% goal

The displayed percentage follows the owner dossier's source-origin method:

```text
Solar share =
  (direct solar delivered + solar-origin battery energy delivered)
  / all energy delivered to home loads
  × 100
```

The denominator includes solar, grid, generator and unknown-origin delivery.
Charging a battery does not count as home supply. That energy counts once, when
it is later delivered to loads; storage is not treated as a fifth source.
Grid-origin or generator-origin battery energy never becomes solar energy.

Before any delivery, the percentage is unavailable rather than 0% or 100%.
The displayed percentage is rounded down to one decimal place, so a result just
below 99% cannot appear to meet the goal through rounding.

The caption retains **99% annual goal · Simulated share** and the actual tracked
foreground duration. This is a share over the recorded simulation period, not
an annual forecast, annual achievement, renewable certificate or live meter
reading. A high solar share does not demonstrate reliability: unserved demand
is reported separately and remains visible when nonzero.

## Battery origin and older saved homes

Each source has stored, charged, direct-delivered and battery-delivered kWh
buckets. The allocator records the routes it actually accepts, including
simultaneous solar and firm-source charging when permitted by existing rules.

Battery discharge uses a **proportional mixture** of its stored origins. For
example, if stored energy is 60% solar, 25% grid and 15% unknown, a 1 kWh
discharge is attributed as 0.60, 0.25 and 0.15 kWh respectively. This is an
explicit accounting convention, not a claim to identify physical electrons or
preferentially discharge one source. Remaining buckets keep the same shares
until charging changes the mixture.

The battery's charge at the start of tracking is **Unknown origin**. No earlier
solar assumption is inferred from state of charge, day/night settings or old
cumulative totals. Legacy snapshots without a ledger remain valid. On the first
accepted foreground step, existing counters establish a prospective baseline;
the battery level, fuel, preferences and historical totals are preserved.
Reading a legacy snapshot before that step displays the same unknown opening
charge without modifying saved state.

Only post-baseline energy contributes to this source report. The optional
versioned ledger is saved with the existing energy runtime and survives local
reopening and pause/resume. No destructive reset or historical rewrite is
needed to introduce the feature.

## Separate quantities and model limits

| Quantity | Meaning in this implementation |
| --- | --- |
| Delivered to home | Actual supplied load energy, including attributed battery discharge. |
| JPS imported | Direct grid supply plus grid charging during the tracked period; not the same as grid-origin delivery. |
| Generator output | Accepted generator supply to loads and storage; isolated running has no electrical contribution. |
| Stored energy | Current source buckets; not energy already consumed. |
| Solar curtailed | Illustrative available solar that the allocator does not accept. No grid export is modeled. |
| Demand unserved | Requested load energy the allocator could not supply, including staged recovery. It is not included in delivered energy. |
| Losses | Explicitly **not modeled**, rather than fabricated as measured zero-loss performance. |

The existing simulation is lossless and uses illustrative equipment capacities,
sample load demand and fixed day/night solar. Annual evidence still requires
chronological local weather/irradiance, surveyed orientation and shading,
representative loads, measured or specified conversion/storage losses, equipment
constraints and stress scenarios. The private PDF and
[electrical planning record](PROPERTY_ELECTRICAL_SYSTEM_PLAN.md) remain the
design brief; this feature implements its accounting direction without claiming
to complete its engineering or annual modeling requirements.

## Authority, privacy and lifecycle

- The existing single foreground owner integrates accepted routes with the
  coordinated energy step. No background elapsed time is replayed; paused or
  location-paused simulation does not accumulate history. At the existing
  bounded simulation clock horizon, integration stops instead of counting
  energy outside the recorded period.
- Source-change forecasts and proposed scene previews operate on disposable
  copies. They cannot credit, spend or save canonical source history. Opening
  Sources does not imply that the ongoing simulation itself has been paused.
- Whole-home visibility and view grants for all four energy sources are required
  to inspect the ledger. Read-only viewers do not gain source-control grants.
  Room-limited and revoked views receive no property-wide energy runtime.
- Existing local account/home persistence scopes remain separate. The host
  retains canonical energy authority; an embedded frame may request permitted
  start/pause changes but cannot replace provenance with invented totals.
- Parsing validates the ledger version, permitted fields, finite bounded values,
  source balances, stored total and consistency with the runtime's counters.
  A corrupt saved ledger follows the existing failed-read recovery path; it is
  not silently discarded or overwritten with fresh defaults.
- Shared household mode continues to pause local energy. This feature does not
  introduce shared energy authority or reuse the gate-specific tick lease.

There is no connected inverter, grid meter, generator, hub or physical command
in this work. Protection, switching and local plant sequencing remain independent
of the phone and AI. Shared energy authority and real telemetry/adapters remain
separate work.

## Implementation and verification boundaries

`packages/home-scene/src/energyProvenance.ts` owns pure accounting and validation;
`energySimulation.ts` supplies actual routes from its existing allocation.
`energyOriginPresentation.ts` shares formatting and presentation data between
the native and embedded panels.

Focused tests cover prospective migration, mixed-origin charging/discharge,
conservation, source imports, curtailment/unserved demand, pause/reload, schema
rejection, immutable previews and forecasts, scoped persistence, host ownership,
revocation and shared-mode freezing. UI tests cover view selection, empty/paused
states and read-only access. Refer to the handoff for completed test runs,
responsive checks and delivered build status; these do not replace physical
iPhone acceptance or the explicitly deferred iPad acceptance.
