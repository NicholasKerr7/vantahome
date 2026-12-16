#!/usr/bin/env node

const { createHash } = require("node:crypto");
const { lstatSync, readFileSync, writeFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const path = require("node:path");

// Jest 29 looks up default.sync in two places. glob 14 exports sync by name.
const jestImport = {
  before: "_interopRequireDefault(require('glob'))",
  after: "{ default: require('glob') }",
};

/** Locate the actual consumers even when npm nests Expo's CLI under expo. */
function compatibilityTargets() {
  const fromExpo = createRequire(require.resolve("expo/package.json"));
  return [
    {
      // tar 8 consumes the pipeline's async iterable and returns a promise.
      filename: path.join(path.dirname(fromExpo.resolve("@expo/cli/package.json")), "build/src/utils/npm.js"),
      originalHash: "2d2e70e60b45b7a6f5e5ca8b950a7daa40ca2004632bedf77f1f78323d84ebc7",
      patchedHash: "9d702798bcddf9da1ea5a9e1221cdaed55ba2163d034445f0d4e4f706afd2d2a",
      before: "pipeline(stream, transformStream, (0, _tar().extract)({",
      after: "pipeline(stream, transformStream, async (input) => (0, _tar().extract)({\n        input,",
    },
    {
      ...jestImport,
      filename: path.join(path.dirname(require.resolve("jest-runtime")), "helpers.js"),
      originalHash: "5c635887b570cbb7268024e6b7665ff117c35a60697b85382ea5ad06e50010a9",
      patchedHash: "9e6e8bb377cc899151698449af306c30c519e7534051e916da90131a74c3bdcf",
    },
    {
      ...jestImport,
      filename: path.join(path.dirname(require.resolve("@jest/reporters")), "CoverageReporter.js"),
      originalHash: "509e6ea137c3f52454bf5b005d0dba553acd13cb6cc2a43496a6fff5d4dff273",
      patchedHash: "58e9c8f9a190be58ce8422f04a6aef95cd6cde985aaa223d9ca34dcde138b6d8",
    },
  ];
}

/** Verify exact source bytes independently of package version strings. */
function digest(source) {
  return createHash("sha256").update(source).digest("hex");
}

/** Accept only the reviewed original or the complete, previously adapted file. */
function patchSource(target, source) {
  const hash = digest(source);
  if (hash === target.patchedHash) return source;
  if (hash !== target.originalHash) {
    throw new Error(`Unexpected build tool source in ${target.filename}. Review the dependency upgrade.`);
  }
  const patched = source.replace(target.before, target.after);
  if (digest(patched) !== target.patchedHash) {
    throw new Error(`Unexpected compatibility patch output for ${target.filename}.`);
  }
  return patched;
}

/** Validate every consumer before writing anything. Verification never modifies dependencies. */
function ensureCompatibility(checkOnly) {
  const changes = [];
  for (const target of compatibilityTargets()) {
    const { filename } = target;
    if (!lstatSync(filename).isFile()) throw new Error(`Expected a regular file at ${filename}.`);
    const source = readFileSync(filename, "utf8");
    const patched = patchSource(target, source);
    if (patched === source) continue;
    if (checkOnly) throw new Error(`Missing build tool compatibility patch for ${filename}. Run npm ci.`);
    changes.push({ filename, patched });
  }
  for (const { filename, patched } of changes) writeFileSync(filename, patched);
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 1 || args[0] !== "--check")) {
      throw new Error("Usage: node scripts/patch-build-tools.js [--check]");
    }
    ensureCompatibility(args.includes("--check"));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { compatibilityTargets, patchSource };
