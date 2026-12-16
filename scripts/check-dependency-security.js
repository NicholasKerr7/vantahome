#!/usr/bin/env node

const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { ensureSecurityPatches } = require("./patch-security-dependencies");

const COUNT_FIELDS = ["info", "low", "moderate", "high", "critical", "total"];

/** Require a completed, empty audit across the app and development tooling. */
function readAuditResult(result) {
  if (result.error || result.signal || ![0, 1].includes(result.status)) {
    throw new Error("Dependency audit could not complete successfully.");
  }
  let audit;
  try {
    audit = JSON.parse(result.stdout);
  } catch {
    throw new Error("Dependency audit did not return valid JSON.");
  }
  if (audit?.error) {
    throw new Error("Dependency audit service reported an error.");
  }
  const findings = audit?.vulnerabilities;
  const counts = audit?.metadata?.vulnerabilities;
  const dependencies = audit?.metadata?.dependencies;
  if (
    audit?.auditReportVersion !== 2 ||
    !findings ||
    typeof findings !== "object" ||
    Array.isArray(findings) ||
    !COUNT_FIELDS.every((key) => Number.isSafeInteger(counts?.[key]))
  ) {
    throw new Error("Dependency audit returned an unsupported report.");
  }
  if (!["prod", "dev"].every((key) => Number.isSafeInteger(dependencies?.[key]) && dependencies[key] > 0)) {
    throw new Error("Dependency audit did not cover both production and development packages.");
  }
  // npm can exit successfully with findings under a configured audit-level.
  // No finding is exempt, even when a package has separate local hardening.
  const packages = Object.keys(findings);
  if (packages.length) {
    throw new Error(`Dependency audit flagged ${JSON.stringify(packages.sort())}. Run npm audit --include=dev for details.`);
  }
  if (result.status !== 0 || Object.values(counts).some((value) => value !== 0)) {
    throw new Error("Dependency audit reported a failure or nonzero counts without package details.");
  }
  return audit;
}

/** Run attack regressions in a bounded fresh process against the installed dependency bytes. */
function checkSecurityRegressions() {
  const result = spawnSync(process.execPath, ["--test",
    path.join(__dirname, "security-regressions/braces.test.cjs"),
    path.join(__dirname, "security-regressions/node-forge.test.cjs"),
    path.join(__dirname, "security-regressions/upstream-fixes.test.cjs"),
    path.join(__dirname, "security-regressions/nyc-config.test.cjs"),
    path.join(__dirname, "security-regressions/tooling-compat.test.cjs"),
  ], { encoding: "utf8", timeout: 45000, maxBuffer: 2 * 1024 * 1024, cwd: path.resolve(__dirname, "..") });
  if (result.error || result.signal || result.status !== 0) {
    throw new Error(`Installed security patch regressions failed.\n${result.stdout ?? ""}\n${result.stderr ?? ""}`);
  }
}

/** Verify installed files and regression behavior independently of npm's registry audit. */
function main() {
  try {
    ensureSecurityPatches({ checkOnly: true });
    checkSecurityRegressions();
    const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
    // npm 10 produces a zero-count report without contacting the registry in offline mode.
    // Explicitly include the workspace and its root even with restrictive local npm settings.
    const result = spawnSync(npmCommand, [
      "audit", "--offline=false", "--prefer-online", "--workspaces", "--include-workspace-root",
      "--include=prod", "--include=dev", "--include=optional", "--include=peer", "--json",
    ], {
      encoding: "utf8", timeout: 60000, maxBuffer: 4 * 1024 * 1024,
      cwd: path.resolve(__dirname, ".."),
    });
    readAuditResult(result);
    console.log("Dependency audit passed with zero findings, including development tooling.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (require.main === module) main();

module.exports = {
  checkSecurityRegressions,
  main,
  readAuditResult,
};
