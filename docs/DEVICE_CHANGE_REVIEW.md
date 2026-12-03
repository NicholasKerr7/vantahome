# Device changes, scene repair and routine safety

Implemented December 3, 2026. Simulation first; no new physical commands,
server deployment, permissions, or definition synchronization.

## What the user sees

- A room move previews its connected scenes and routines in horizontal cards.
  Whole-home scenes and direct device routines follow the existing device ID.
  A room-scoped scene that would target another room is marked for review.
- Removing an added simulation device opens a focused confirmation with the
  same dependency review. Its underlying controller keeps its available space.
  Only the added fixture and placement are removed; saved definitions remain.
- The Scenes collection retains damaged definitions for authorized repair.
  **Needs review / Repair scene** replaces its run action. Details explain why
  it cannot run. The ordinary editor lets the user choose replacements, retain
  selected surviving devices, or deliberately choose Whole home for a move.
  Saving explicitly removes unselected references; unchanged commands retain
  their original values, relative toggles and multiple actions per device.
- Routines retain their When / Only if / Do steps for deliberate replacement or
  deletion. Missing or invalid references block saving/enabling. Repairs save
  paused; enabling again is a separate action. Nothing runs during review/save.
- Reviews describe definitions saved on this device. Other household devices'
  private scene/routine definitions are not synchronized or claimed as reviewed.

## Boundaries

`deviceChangeImpact.ts` derives health from the current directory without
mutating anything. `definitionReviewAccess.ts` keeps repair visibility separate
from runnable/assistant visibility. A verified full-home Owner/Admin/Member with
complete device visibility can inspect missing references. An explicitly visible
scope mismatch can also be repaired by an authorized manager without requiring
unrelated camera visibility. An absent permission-filtered record is never
inferred to be deleted or exposed to a Guest/Tenant.

An authoritative complete registry refresh atomically pauses invalid routines
while preserving their definitions. Partial room/camera views do not cause broad
reconciliation. Scene repairs also preserve pauses; a visible-only repair pauses
only routines referencing that known scene. Store writes strictly validate the
repaired candidate and retain the original identity.

Scene execution checks health before dispatch and again after simulation storage
hydration. Invalid scenes stay out of the 3D runnable catalog. The foreground
routine engine checks references before every step and cancels delayed execution
when its saved definition changes. Older editors cannot overwrite an external
pause or revision. Account/home changes invalidate review/save callbacks.

No persisted schema/version change is needed: definitions already survive in the
per-user cache, and `enabled: false` is persisted with the refreshed registry.
Existing command settings, pending edit receipts and optimistic revisions remain
owned by the established device services. A failed edit/removal does not prune
scene/routine definitions.

## Verification and remaining acceptance

- **461 tests across 33 relevant native suites pass**, covering dependency analysis, permission-
  filtered views, saved-command preservation, repair without execution, registry
  refresh/reopen, stale editors, delayed routine cancellation and removal completion.
- Isolated browser fixtures exercise move, removal and scene repair at 320×568,
  390×844, 440×956, 768×1024 and 1024×768 with reduced motion. They assert bounded
  primary actions, no document overflow, horizontal impact scrolling, preserved
  device identity/settings and paused routines. Network mutation services are
  replaced in these fixtures; they are not evidence of a live staging RPC test.
- Full Expo app startup from a real older 92-device demo save, retained settings,
  a new door command/save and cold reopen also pass. No customer cache was read.
- Evidence lives outside the checkout in `work/device-review-*` and
  `work/device-impact-*` under the maintained VantaHome cache.
- Types, secret scan and diff checks pass. Preview **1.0.0 (119)** built; its
  signature, staging identity, native review markers and unchanged 32,404,526-byte
  scene package are verified. Installation and physical acceptance remain pending.
  Signing expires December 4 at 20:26:45 UTC; refresh signing before a later install. Preview 118's dashboard recovery acceptance remains separate
  from the still-pending room-door and coordinated-energy acceptance checks.

On the updated iPhone, create a scene targeting one added lamp and a routine
that runs that scene. Move the lamp to another room: review impacts before Save,
then confirm the scene offers repair and the routine is paused. Repair the scene
without running it; verify the lamp stays unchanged, then explicitly run it.
Remove a different test fixture after reviewing dependencies; verify its damaged
scene remains repairable. Reopen the app and confirm the definitions and paused
state persist. Keep Guest/Tenant room/control restrictions unchanged.
