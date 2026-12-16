# Dependency Security Notes

## December 16, 2026 cleanup comparison

Running the same npm audit against 05ae308 and the cleaned lockfile returned
the same 50 findings (1 critical, 7 high, 42 moderate). The dependency gate
still requires review of the published node-forge release. See the
[implementation backlog](IMPLEMENTATION_BACKLOG.md) for the outstanding review.

## Historical baseline from October 12, 2026

- The npm registry currently flags `braces@3.0.3` and `node-forge@1.4.0` with
  advisories for which no fixed release is published. Both installed sources
  receive narrowly scoped, pinned local backports; their original package
  names, versions, lockfile entries, and advisory visibility are preserved.
  **Raw `npm audit --include=dev` is not clean.** The repository gate distinguishes
  verified source remediation from an upstream-fixed dependency; see below.
- The scene workspace now uses the official Vitest 4.1.11 security release,
  resolving the separate development dependency advisory described below.
- The obsolete `sprintf-js` dependency is removed through a scoped coverage
  configuration parser upgrade. No formatter fork or audit exception is used;
  see the compatibility boundary and installed-source regressions below.
- Patched overrides move PostCSS to 8.5.26 and the `xcode` build helper's UUID
  dependency to 11.1.1. Both versions clear their current advisories while the
  Expo SDK 54 dependency check, configuration, tests, and web export pass.
- Refreshed the compatible lockfile versions of `@xmldom/xmldom`,
  `baseline-browser-mapping`, `browserslist`, and `js-yaml` to their patched
  releases without changing the Expo or React Native major versions.
- Metro's upstream 0.83.8 patch removes the vulnerable transitive `image-size`
  package and its unused `queue` dependency. The Expo SDK and React Native
  versions are unchanged; see the scoped compatibility override below.
- The locked `ip-address` and `undici` copies are now 10.7.1 and 6.28.1,
  respectively. All `brace-expansion` copies use patched releases on their
  existing major/minor lines: 1.1.21, 2.1.7, and 5.0.12. Existing parent
  dependency ranges accept these releases.
- Do not use `npm audit fix --force`; it proposes SDK-breaking package changes.

## Applied mitigations

- Removed the deprecated `sentry-expo` wrapper and use the Expo-compatible
  `@sentry/react-native` package and source-map uploader.
- Pinned Expo modules to the versions recommended for SDK 54.
- Kept `@react-native-voice/voice` 3.2.4 so its iOS exception handling remains
  intact, while overriding its obsolete build-time `@expo/config-plugins` 2.x
  dependency with the SDK 54 version. The voice plugin APIs used by the package
  are present in SDK 54, and `expo config` validates the resulting configuration.
- Added the optional `@lottiefiles/dotlottie-react` 0.13.5 peer required by
  `lottie-react-native` on web. The production Expo web export now completes.
- `npm run security:dependencies` audits both production and development
  dependencies and fails on any unremediated vulnerability. It is part of
  `npm run verify` and CI. The two precise
  advisories described below are recognized only after installed-source hashes
  and attack regressions pass. Missing patches, unknown source bytes, changed
  advisory fingerprints, and unavailable or malformed audit results fail the
  gate. A missing audit is not a security pass. Propagated npm entries are not
  printed as duplicate concrete advisories.
- CI also builds the production web export so optional web-runtime dependency
  drift cannot pass on type checks and native-focused tests alone.

## Vitest development-server remediation

The complete dependency audit found
[GHSA-82fw-gwwq-j7x9](https://github.com/advisories/GHSA-82fw-gwwq-j7x9) in Vitest
and `@vitest/mocker` 3.2.7. The official fix validates redirect mock targets
against Vite's file-access rules. Upgrade the scene workspace to **4.1.11**, the
smallest patched stable release; no local patch or advisory exception is used.
The existing Vite 7.3.6 and Node 22.22.3 satisfy its supported requirements.

The lockfile change is confined to Vitest's dependency family and explicit
workspace Node test types. Vitest 4 removes the old accidental injection of Node
declarations, so the workspace now declares Node 22 types and includes them in its
existing combined source/test TypeScript configuration. This changes development
typing only. The 725 scene tests pass unchanged under Vitest 4.1.11, and the
scene TypeScript check and production Vite build pass.

The npm 10.9.8 resolver encountered an internal `edgesOut` error while exploring
optional peers. A temporary npm 12.2.0 CLI generated the lockfile without
`--force`, ignored peer requirements, or a global npm upgrade. Locked installation
is still validated with the repository's normal npm toolchain. The security gate
now explicitly includes development dependencies so this class of finding cannot
be excluded by an environment's production-only installation setting.

## Removing sprintf-js from coverage tooling

[GHSA-hp3w-g68c-fv3c](https://github.com/advisories/GHSA-hp3w-g68c-fv3c)
still lists every published `sprintf-js` version through 1.1.3 as affected, with
no patched release as of October 12. Its sole installed path was Jest's
`babel-plugin-istanbul` → `@istanbuljs/load-nyc-config` 1.1.0 → `js-yaml` 3.15.2 →
`argparse` 1.0.10 → `sprintf-js` 1.0.3. Updating the formatter alone cannot resolve
the finding, and replacing a thrown `RangeError` with another thrown exception
would not remove the reported process-termination behavior.

Scope an override to **`@istanbuljs/load-nyc-config` → `js-yaml` 4.3.2** instead.
The released [loader source](https://github.com/istanbuljs/load-nyc-config/blob/v1.1.0/index.js)
uses only `js-yaml.load(string)`, which remains supported. The newer parser uses
`argparse` 2.0.1 and no longer depends on `sprintf-js`; these exact parser and
argument-parser versions were already installed for Expo's `xcpretty` helper.
The lockfile deduplicates those copies and removes `sprintf-js`. No Expo, React
Native, Jest, Babel, native module, or local source-patch version changes.

This is a reviewed major-parser override limited to the NYC configuration loader,
not a claim of complete YAML 3/4 equivalence. The official
[migration guide](https://github.com/nodeca/js-yaml/blob/4.1.0/migrate_v3_to_v4.md)
documents that JavaScript-specific tags are now rejected and some unquoted
leading-zero numbers use YAML 1.2 semantics. The repository has no NYC YAML file
depending on those behaviors. Future configuration must quote numeric-looking
strings and use ordinary data rather than `!!js/function`, `!!js/regexp`, or
`!!js/undefined` tags. JSON/CommonJS configuration and the loader's merge behavior
remain unchanged; no unsafe schema extension is added.

The security gate runs seven regressions in its existing time-bounded child
process. They verify no installed or locked `sprintf-js` copy, ordinary YAML
flags/numbers/lists/aliases, literal format-like strings, YAML/JSON/CommonJS
`extends`, relative paths, malformed/circular configuration rejection and later
recovery, real Babel branch coverage with include/exclude rules, and the YAML CLI.
The existing exact braces/node-forge hash checks and advisory handling remain
unchanged. **`security:dependencies` passes, while raw npm audit still reports
the two existing source-remediated advisories.** No new advisory is exempted.

Retire this override when the published loader adopts a parser without the
obsolete formatter chain; review that upstream change and rerun configuration,
instrumentation and full verification. Do not remove the absence regression or
reintroduce `sprintf-js` merely to satisfy an older transitive range.

## Temporary braces and node-forge source backports

### Reviewing npm resolver proposals consistently

The October 12 hosted run exposed an npm cache-dependent result: the same locked
tree reports `fixAvailable: false` with a warm metadata cache, but a fresh cache
proposes `jest@30.5.2` for braces and `expo@44.0.6` for node-forge. npm's flag
describes resolver alternatives, including ancestor changes, rather than proving
that the affected package has a fixed release. These are explicitly reviewed
stack alternatives: Jest 30 changes the Expo 54 test stack, while Expo 44 would
downgrade the application from SDK 54. We retain the tested source backports
instead. This does not claim that all ancestor upgrades are invalid or unavailable.

The gate accepts only those exact ancestor identities/versions/major flags, or
npm's targetless boolean suggestion, after existing source hashes, attack
regressions and exact advisory fingerprints pass. A proposed direct package fix,
unknown ancestor/version, or malformed suggestion still fails. The output names
the reviewed alternative; it never calls the raw registry audit clean.

Whenever either patched package appears in the audit, the gate also retrieves
its complete published-version catalog from the official npm registry, even when
`fixAvailable` is false. The checked latest version and sorted catalog SHA-256
must match the October 12 review: **37 braces releases** and **134 node-forge
releases**, currently ending at 3.0.3 and 1.4.0. Any catalog change, including a
prerelease or older-line backport, requires review; hashes must not be refreshed
blindly. Each request uses a new empty temporary npm cache, explicit online flags,
no retries and a bounded timeout, with cleanup afterward. Thus npm cannot return
an old cached catalog after a failed network revalidation. Missing, malformed or
unavailable registry evidence fails closed. No new advisory exemption is added.

As of October 3, 2026, the registry's newest releases are still `braces` 3.0.3
and `node-forge` 1.4.0. Neither advisory identifies a published fixed version.
The pending upstream fixes are **open pull requests**, not official security
releases. VantaHome carries their narrowly reviewed runtime changes until a
compatible official release is available.

| Package | Reachability in this repository | Backported correction |
| --- | --- | --- |
| `braces@3.0.3` | Expo → Metro file map → micromatch; also Jest's glob matching. | Bound parser and AST walker depth, including parentheses and caller-supplied ASTs; reject cyclic expansion parent chains. |
| `node-forge@1.4.0` | Expo CLI's Apple signing-certificate parsing and `@expo/code-signing-certificates` certificate/CSR/signature helpers. | Reject unconsumed children in the RSA PKCS#1 v1.5 nested DigestAlgorithm sequence. |

These paths belong to development/build tooling; Expo is classified as a
production dependency by npm, so `--omit=dev` still includes them. This
classification is not changed to hide a finding. A broad Expo upgrade would not
solve the issue by itself: the current CLI 57.0.27 still depends on node-forge,
and the current Metro file map still depends on micromatch/braces. Replacing
these libraries wholesale would introduce unrelated glob and certificate API
changes.

The reviewed provenance is:

- Braces [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm),
  backporting only runtime changes from
  [upstream PR #72](https://github.com/micromatch/braces/pull/72), pinned at
  [`28d440b5dd449dbf1fe6f3506cf94ecca4d02660`](https://github.com/FSDevelop/braces/commit/28d440b5dd449dbf1fe6f3506cf94ecca4d02660).
  The patch retains the published 3.0.3 behavior outside the depth guards and
  includes corrections for fractional limits and `escapeInvalid` compatibility.
  Nesting above 100 levels is rejected intentionally; callers may choose a
  stricter limit but cannot disable or raise that ceiling.
- Node-forge [GHSA-86w9-cpqp-85rv](https://github.com/advisories/GHSA-86w9-cpqp-85rv),
  using the exact `lib/rsa.js` change from
  [upstream PR #1152](https://github.com/digitalbazaar/forge/pull/1152), pinned at
  [`ceba34402e329f0365134f23fe19898756527d65`](https://github.com/Krysthyan/forge/commit/ceba34402e329f0365134f23fe19898756527d65).
  Valid algorithm identifiers containing an OID and optional NULL remain valid;
  extra nested elements are rejected.

`scripts/security-patches/` stores each transformation, exact original and
patched SHA-256 hashes, package version, advisory identity, and upstream license.
`scripts/patch-security-dependencies.js` compares every physical installed copy
against the lockfile, checks all target bytes before writing any, and refuses
unknown versions or sources. It does not invent a fixed package version, rename
a vulnerable package, fetch an unpinned branch, or modify the lockfile to evade
registry detection. `npm ci` invokes it through `postinstall`. If lifecycle
scripts are intentionally disabled, run `npm run patch:dependencies` before
building. The check-only form never repairs a missing patch silently.

The security gate first verifies those source hashes, then executes bounded
regressions against the installed packages, then runs the live npm audit. It
recognizes only the exact two reviewed advisory fingerprints on verified
installed locations; unknown findings, changed fingerprints, missing copies,
and broken propagated advisory references fail. It also requires review when
npm starts reporting an available upstream fix. Successful output explicitly
states that the registry still reports the versions and that remediation is
local. Raw npm audit and dependency alerts must continue to report the original
findings until upstream releases supersede these backports.

Regression coverage includes normal and hostile brace patterns, direct ASTs,
depth boundaries, optional escaping, real micromatch consumers, a public
low-exponent RSA forgery vector, nested and outer malformed DigestInfo variants,
valid signatures, and Expo certificate/CSR/signing operations. The tests check
behavior rather than only matching patch text. A passing local gate does not
replace independent review or native-device release validation.

Verification on October 3, 2026:

- A fresh isolated install of the full lockfile using `npm ci --ignore-scripts`
  succeeded. The unpatched source check failed as intended; applying
  `npm run patch:dependencies` twice was idempotent, and the dependency security
  gate then passed. The backports retain the original braces and node-forge
  versions and lockfile entries; the separate Vitest upgrade changes its family.
- All 31 installed-source security regressions and 42 patch-manager/audit-gate
  tests passed. The unchanged upstream braces suite passed 764 tests; selected
  upstream forge suites passed 385 tests with four existing pending tests.
- Full `npm run verify` passed: 2,276 app tests across 165 suites, 725 scene tests
  across 61 files, 127 bridge tests, and 36 script tests, plus its type and
  release checks. Postinstall rebuilt scene assets, and the production web
  export passed.
- Raw npm audit continues reporting both affected version numbers. Passing the
  repository gate means verified local source remediation, not a clean registry
  audit, an official upstream fix, or a new iPhone build.

When a fixed release becomes available, review its advisory range and upstream
diff, update the compatible dependency resolution, and remove the corresponding
patch and locally remediated advisory entry together. Never refresh source hashes
blindly after dependency drift. Validate a fresh locked install, the attack
regressions, Expo compatibility, full verification, and a production web export.
Rollback means restoring the last reviewed dependency/patch combination and
reinstalling it; disabling the patch or audit gate is not a rollback strategy.

## IP classification, brace expansion, and HTTP client remediation

- `mqtt` → `socks` → `ip-address` now resolves to **10.7.1**, retaining fixes for
  [link-local IPv6 classification](https://github.com/beaugunderson/ip-address/security/advisories/GHSA-rpw4-54j3-4h4q)
  and [local-use NAT64 classification](https://github.com/beaugunderson/ip-address/security/advisories/GHSA-2vr4-cq9g-pvrc),
  and fixing [cross-family subnet comparisons](https://github.com/advisories/GHSA-j6r3-76f7-8jcv)
  and [unbounded IPv6 parse diagnostics](https://github.com/advisories/GHSA-h3mg-xc3c-68pw).
  The two newly reported advisories require 10.7.1; this is a compatible minor
  update from 10.5.1 within `socks`' existing `^10.0.1` range.
- `brace-expansion` now resolves to **1.1.21**, **2.1.7**, and **5.0.12** on its
  existing dependency branches, fixing
  [quadratic rewrite processing](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr),
  [nested-brace stack exhaustion](https://github.com/advisories/GHSA-qhr7-859c-m2p7),
  and [comma-parser stack exhaustion](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p).
  Both copies of the 1.x package are updated, including the test dependency.
- Expo CLI's external `undici` now resolves to **6.28.1**, fixing
  [WebSocket decompression error handling](https://github.com/nodejs/undici/security/advisories/GHSA-3wwx-pv8p-q78v),
  [retry response framing](https://github.com/nodejs/undici/security/advisories/GHSA-r53p-7pc4-xj5r),
  and [unrequested WebSocket subprotocol handling](https://github.com/nodejs/undici/security/advisories/GHSA-rfgv-xxqx-mfg5).
- The latest remediation changes only five lockfile entries and their verified
  package integrity hashes: four `brace-expansion` copies and `ip-address`.
  No new override, dependency, major upgrade, lifecycle patch, or advisory
  exception is required. Installing the updated lockfile changed exactly five
  packages; existing Expo and URI-decoder patches remain intact. The earlier
  external `undici` update does not update any copy bundled inside Node.js.
- Verified on Node 22.22.3: the production dependency security gate and both
  compatibility-patch checks pass, and Expo's SDK dependency check passes.
  Bounded smoke checks cover ordinary brace expansion and all three reported
  denial-of-service patterns across the four installed copies, plus same-family
  subnet matches, rejection of cross-family matches, and oversized IPv6 input.

## URI decoder compatibility patch

- Override `decode-uri-component` to 0.5.0, the patched release for
  [GHSA-vcc3-ghjq-m6fr](https://github.com/SamVerschueren/decode-uri-component/security/advisories/GHSA-vcc3-ghjq-m6fr).
  The upstream implementation replaces recursive malformed-input decoding with
  a single-pass UTF-8 scanner; the decoder itself is not modified locally.
- React Navigation still consumes the CommonJS API of `query-string` 7.1.3.
  Pin that version and adapt its decoder import to the new ESM default export
  with `scripts/patch-query-string.js`. This is one import-line change; query
  parsing, navigation, and the patched decoder's algorithm stay intact.
- `npm install` and `npm ci` apply the patch through `postinstall`. The script
  requires the exact reviewed versions and source hashes, is idempotent, and
  refuses unknown upstream contents. The dependency security gate checks that
  the patch is present even if install lifecycle scripts were skipped. In that
  case run `npm run postinstall` before verification.
- Jest explicitly transforms only this additional ESM dependency, matching
  Metro's normal module handling. Regression tests exercise real query-string
  and React Navigation imports, round-trip query parameters, malformed UTF-8,
  and a small malformed-input sample in a time-limited child process.
- Reassess and remove the compatibility patch when React Navigation adopts a
  compatible query-string release with a patched decoder. Do not automatically
  repin its hashes after an upstream change; inspect the changed dependency and
  rerun the navigation tests and production web export first.

## Metro image parser remediation

- Advisories:
  [GHSA-w3rx-r6r6-pgpr](https://github.com/advisories/GHSA-w3rx-r6r6-pgpr)
  and
  [GHSA-5p2g-fcmc-qvqq](https://github.com/advisories/GHSA-5p2g-fcmc-qvqq).
- Both advisories now identify `image-size` 2.0.3 as patched (updated September
  24). However, a bare override from 1.x to 2.x is not compatible with Metro
  0.83.3's synchronous filename API.
- Use the maintained [Metro 0.83.8 security
  patch](https://github.com/react/metro/releases/tag/v0.83.8) instead. Its
  [upstream parser change](https://github.com/react/metro/pull/1860) removes the
  vulnerable package, uses bounded parsers for Metro-supported formats, and
  reuses the asset bytes already read for hashing. No local parser fork is
  needed; Expo's development watcher contract needs the separate adapter below.
- Expo SDK 54's `@expo/metro` 54.2.0 wrapper still pins Metro 0.83.3. Scope the
  override to that wrapper and move all 14 of its Metro-family dependencies
  together to 0.83.8; `ob1` follows through Metro's own dependency graph. The
  installed and locked tree contains no old Metro-family or `image-size` copy.
  This stays on Metro's 0.83 patch line and preserves its Node >=20.19.4 floor.
- The lockfile changes only the Metro family and its required transitive
  dependencies. No Expo SDK or React Native major upgrade, `--force` repair,
  new direct dependency, or changes to the URI decoder patch are involved.
- Regression coverage exercises actual release icons through Metro's buffer
  and asynchronous file APIs, scaled/platform-specific assets, SVG dimensions,
  and empty/truncated/invalid images. Tiny malformed ICNS, JXL, HEIF, JPEG, and
  WebP samples run in a child process with a two-second deadline so an accidental
  parser regression cannot hang the test suite.
- The former September 18 risk-acceptance deadline is closed by remediation,
  not extended. The dependency gate no longer exempts either advisory.
- Remove or reassess the scoped overrides when Expo SDK 54 adopts a patched
  Metro family or before the next SDK upgrade. Review the whole resolved family,
  rerun `expo install --check`, asset/navigation regressions, full verification,
  and the production web export. A clean dependency audit does not replace the
  independent review or physical/native validation gates.

## Expo development watcher compatibility

- A live development-server check found an incompatibility that a one-shot
  export cannot reveal: Metro 0.83.8 emits grouped `changes` with a `rootDir`,
  while Expo SDK 54's CLI 54.0.27 still expects `eventsQueue`. Without an adapter,
  an observed file edit crashes Expo with `eventsQueue is not iterable`.
- `scripts/patch-expo-metro-watchers.js` adapts all four affected observers in
  the two reviewed CLI files. It converts added/modified/removed files and
  directories to the existing absolute-path event contract, preserves symlink
  metadata, and leaves filtering, callback signatures, throttling, and listener
  cleanup unchanged. File size is unavailable in the new event and remains
  explicitly `null`; these observers do not depend on it.
- The patch resolves the CLI actually used by Expo, requires CLI 54.0.27 and
  `metro-file-map` 0.83.8, and verifies exact original and patched source hashes.
  It checks both files before writing, is idempotent, and refuses unknown input
  or output. It does not change Metro's parser or restore vulnerable packages.
- `postinstall` applies this adapter separately from the unchanged query-string
  patch. `security:dependencies` checks both patches even when install lifecycle
  scripts were skipped. Run `npm run postinstall` before verification in that
  case, and restart any already-running development server to load the patch.
- Tests exercise the real patched observer functions with synthetic watcher
  events: TypeScript detection, specific/all-file changes, route generation,
  root-relative paths, add/change/delete, directory/symlink metadata, ignored
  dependency/declaration files, throttling, legacy events, and unsubscription.
  Unknown event shapes fail explicitly rather than discarding changes.
- Reassess and remove this adapter with the Metro overrides when Expo adopts
  the new watcher contract. Keep a file-edit/live-reload smoke check alongside
  asset regressions and production export validation for future bundler changes.

Re-run `npm audit --omit=dev`, `npx expo install --check`, the web export, and
`npm run verify` whenever Expo publishes patched SDK dependencies.
