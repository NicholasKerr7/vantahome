# Dependency Security Notes

## December 16, 2026 dependency review

The npm audit of `718e851` reported one critical, seven high and 42 moderate
findings. Eleven packages accounted for the findings, including entries for
their dependents. The same audit returned zero after these updates. Expo SDK
54, React Native 0.81.5, React 19 and Jest 29 stayed on their existing versions.

| Area | Locked releases | Compatibility checks |
| --- | --- | --- |
| Process and URL handling | [cross-spawn](https://github.com/advisories/GHSA-w3gc-668g-rf8f) 7.1.2, [decode-uri-component](https://github.com/advisories/GHSA-qr28-fpjm-wq7f) 0.5.1 | Expo tooling and React Navigation link parsing |
| Signing and archives | [node-forge](https://github.com/advisories/GHSA-2g46-22mc-6gwp) 1.4.5, tar 8.1.9 | Certificate and signature tests, template extraction, file renaming and checksum |
| HTTP and WebSockets | undici 6.29.2, ws 6.2.8, 7.5.15 and 8.23.3 | Existing major versions for Expo, Metro, React Native and application clients |
| File discovery | [glob](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) 14.0.9, minimatch 11.0.13 | React Native code generation, Jest resolution, coverage thresholds and Istanbul filtering |
| Packaging and SVG | semver 6.3.2 and 7.8.6, terser 5.51.4, css-what 8.1.0 | Expo exports, native tooling and SVG selector matching |

Use Node 22.20 or later and `npm ci`. The Expo SDK compatibility check also
identified a pending asset update. Both the JS and iOS lockfiles now use
Expo Asset 12.0.14.

`npm run security:dependencies` verifies local adaptations, runs installed
package tests, then requests an online audit of the root and all workspaces.
Production, development, optional and peer dependencies are included. Missing
or malformed results, any package finding, nonzero counts and failed audit
commands block verification. There are no advisory exceptions.

### Build compatibility

- Expo CLI 54 streams templates into tar. Version 8 takes an async iterable
  and returns a promise. The adapter passes the stream to this API and
  preserves the filter, path handling and archive checksum.
- Jest 29 looks up a default glob export in two places. The adapter makes the
  named sync API available to both consumers. The coverage helper uses
  `test-exclude` 8 and the development browser launcher uses
  `chromium-edge-launcher` 0.3 to remove older glob dependencies.
- `scripts/patch-build-tools.js` verifies source hashes for all three callers
  before writing. Its check mode is read-only. When updating Expo or Jest,
  check whether the upstream callers support these APIs and remove redundant
  adapters. Keep the behavioral tests in `scripts/security-regressions/`.
- Reanimated and Worklets pin an earlier semver 7, so the override is scoped
  to that major. Babel consumers remain on semver 6.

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
Retire this override when the published loader adopts a parser without the
obsolete formatter chain; review that upstream change and rerun configuration,
instrumentation and full verification. Do not remove the absence regression or
reintroduce `sprintf-js` merely to satisfy an older transitive range.

## Local hardening and retired patches

The [braces advisory](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) was
withdrawn. The existing depth and cycle limits remain as additional safeguards
on braces 3.0.3. Their source is [micromatch/braces PR 72](https://github.com/micromatch/braces/pull/72)
at commit `28d440b5dd449dbf1fe6f3506cf94ecca4d02660`. The installer compares
installed copies against the lockfile and checks original and patched hashes.
Tests cover normal patterns, depth limits and micromatch. Retire this local
change when a compatible release provides the same safeguards.

The published node-forge release supersedes the 1.4.0 backport. The regression
fixtures and upstream license remain. Tests still cover invalid encodings,
valid signatures, Expo certificates and signing requests.

## IP classification, brace expansion and HTTP clients

- `mqtt` → `socks` → `ip-address` now resolves to **10.7.4**, retaining fixes for
  [link-local IPv6 classification](https://github.com/beaugunderson/ip-address/security/advisories/GHSA-rpw4-54j3-4h4q)
  and [local-use NAT64 classification](https://github.com/beaugunderson/ip-address/security/advisories/GHSA-2vr4-cq9g-pvrc),
  and fixing [cross-family subnet comparisons](https://github.com/advisories/GHSA-j6r3-76f7-8jcv)
  and [unbounded IPv6 parse diagnostics](https://github.com/advisories/GHSA-h3mg-xc3c-68pw).
  The two newly reported advisories require 10.7.1; this is a compatible minor
  update from 10.5.1 within `socks`' existing `^10.0.1` range.
- `brace-expansion` now resolves to **5.0.12**, retaining fixes for
  [quadratic rewrite processing](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr),
  [nested-brace stack exhaustion](https://github.com/advisories/GHSA-qhr7-859c-m2p7),
  and [comma-parser stack exhaustion](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p).
  The glob migration removed both 1.x copies and the 2.x copy.
- The undici update covers Expo CLI's external dependency. Node.js ships its
  own HTTP client, which is maintained separately.

## URI decoder compatibility patch

- Override `decode-uri-component` to 0.5.1 for the current advisory and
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
- Jest transforms this ESM dependency and the SVG selector parser, matching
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
