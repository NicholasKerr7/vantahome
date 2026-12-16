"use strict";

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { test } = require("node:test");

/** Keep fixtures outside the checkout and remove them even when an assertion fails. */
function fixtureDirectory(t) {
  const root = mkdtempSync(path.join(tmpdir(), "vantahome-tooling-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test("Expo extracts a local template, renames its files and hashes the original archive", async (t) => {
  const root = fixtureDirectory(t);
  const fromExpo = createRequire(require.resolve("expo/package.json"));
  const cli = fromExpo.resolve("@expo/cli/package.json");
  const { create } = createRequire(cli)("tar");
  const { extractLocalNpmTarballAsync } = createRequire(cli)("./build/src/utils/npm.js");
  const archive = path.join(root, "template.tgz");
  const cwd = path.join(root, "output");
  mkdirSync(path.join(root, "package"));
  writeFileSync(path.join(root, "package", "gitignore"), "dist/");
  writeFileSync(path.join(root, "package", "HelloWorld.txt"), "template");
  await create({ cwd: root, file: archive, gzip: true }, ["package"]);

  const hash = await extractLocalNpmTarballAsync(archive, {
    cwd,
    name: "Sample",
    checksumAlgorithm: "sha256",
  });
  assert.equal(hash, createHash("sha256").update(readFileSync(archive)).digest("hex"));
  assert.equal(readFileSync(path.join(cwd, ".gitignore"), "utf8"), "dist/");
  assert.equal(readFileSync(path.join(cwd, "Sample.txt"), "utf8"), "template");
});

test("Jest suggests sibling files for unresolved modules", (t) => {
  const root = fixtureDirectory(t);
  writeFileSync(path.join(root, "sample.ts"), "");
  const fromJest = createRequire(require.resolve("jest-runtime"));
  const { findSiblingsWithFileExtension } = fromJest("./helpers.js");
  // Jest catches resolver failures internally, so check the actual hint.
  const hint = findSiblingsWithFileExtension(["ts"], path.join(root, "index.ts"), "./sample");
  assert.match(hint, /sample\.ts/);
});

test("Jest applies coverage thresholds to files selected by a glob", (t) => {
  const root = fixtureDirectory(t);
  const file = path.join(root, "sample.ts");
  writeFileSync(file, "");
  const { CoverageReporter } = require("@jest/reporters");
  const { createCoverageMap, createFileCoverage } = require("istanbul-lib-coverage");
  const coverage = createCoverageMap({});
  coverage.addFileCoverage(createFileCoverage(file));
  const reporter = new CoverageReporter({
    coverageThreshold: { [path.join(root, "*.ts")]: { lines: 100 } },
  });
  reporter._checkThreshold(coverage);
  assert.equal(reporter.getLastError(), undefined);
});

test("Istanbul discovers only included sources with sync and async globbing", async (t) => {
  const cwd = fixtureDirectory(t);
  const TestExclude = createRequire(require.resolve("babel-plugin-istanbul"))("test-exclude");
  const files = new TestExclude({ cwd, include: ["*.js"], exclude: ["*.test.js"] });
  writeFileSync(path.join(cwd, "sample.js"), "");
  writeFileSync(path.join(cwd, "sample.test.js"), "");
  assert.deepEqual(files.globSync(), ["sample.js"]);
  assert.deepEqual(await files.glob(), ["sample.js"]);
});

test("React Native codegen finds a nested TypeScript module through glob", (t) => {
  const root = fixtureDirectory(t);
  const { combineSchemasInFileList } = require("@react-native/codegen/lib/cli/combine/combine-js-to-schema.js");
  mkdirSync(path.join(root, "specs"));
  writeFileSync(path.join(root, "specs", "NativeSample.ts"), `
    import type { TurboModule } from 'react-native';
    import { TurboModuleRegistry } from 'react-native';
    export interface Spec extends TurboModule { read(): string; }
    export default TurboModuleRegistry.getEnforcing<Spec>('NativeSample');
  `);
  const schema = combineSchemasInFileList([root], "ios");
  assert.deepEqual(Object.keys(schema.modules), ["NativeSample"]);
});
