type CommandResult = { status?: number | null; error?: Error; signal?: string; stdout?: string };

const { spawnSync }: { spawnSync: jest.Mock<CommandResult> } = require("node:child_process");
const { main, readAuditResult } = require("./check-dependency-security");
const { ensureSecurityPatches } = require("./patch-security-dependencies");

jest.mock("node:child_process", () => ({ spawnSync: jest.fn() }));
jest.mock("./patch-security-dependencies", () => ({ ensureSecurityPatches: jest.fn() }));

const cleanAudit = {
  auditReportVersion: 2,
  vulnerabilities: {},
  metadata: {
    vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 },
    dependencies: { prod: 58, dev: 42, optional: 0, peer: 0, total: 100 },
  },
};

/** Run the command without network access or leaking its exit code into other tests. */
function auditExitCode(report: unknown, status = 0, regression: CommandResult = { status: 0 }): number {
  const previousExitCode = process.exitCode;
  const log = jest.spyOn(console, "log").mockImplementation(() => {});
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    process.exitCode = undefined;
    spawnSync.mockReturnValueOnce(regression).mockReturnValueOnce({ status, stdout: JSON.stringify(report) });
    main();
    return Number(process.exitCode ?? 0);
  } finally {
    process.exitCode = previousExitCode;
    log.mockRestore();
    error.mockRestore();
  }
}

afterEach(() => {
  spawnSync.mockReset();
  ensureSecurityPatches.mockReset();
});

describe("dependency security audit", () => {
  test("checks installed bytes and regressions before an online audit of the root and workspaces", () => {
    expect(auditExitCode(cleanAudit)).toBe(0);
    expect(ensureSecurityPatches).toHaveBeenCalledWith({ checkOnly: true });
    expect(spawnSync).toHaveBeenNthCalledWith(1, process.execPath, expect.arrayContaining([
      "--test",
      expect.stringContaining("braces.test.cjs"),
      expect.stringContaining("node-forge.test.cjs"),
      expect.stringContaining("upstream-fixes.test.cjs"),
      expect.stringContaining("nyc-config.test.cjs"),
      expect.stringContaining("tooling-compat.test.cjs"),
    ]), expect.any(Object));
    expect(spawnSync).toHaveBeenNthCalledWith(2, expect.any(String), [
      "audit", "--offline=false", "--prefer-online", "--workspaces", "--include-workspace-root",
      "--include=prod", "--include=dev", "--include=optional", "--include=peer", "--json",
    ], expect.any(Object));
  });

  test.each(["braces", "node-forge", "image-size"])("never exempts a previously reviewed package such as %s", name => {
    ensureSecurityPatches.mockReturnValue([{ name, nodes: [`node_modules/${name}`] }]);
    const report = {
      ...cleanAudit,
      vulnerabilities: { [name]: { via: [{ name, severity: "high" }], fixAvailable: false } },
      metadata: {
        ...cleanAudit.metadata,
        vulnerabilities: { ...cleanAudit.metadata.vulnerabilities, high: 1, total: 1 },
      },
    };
    expect(auditExitCode(report, 1)).toBe(1);
    expect(() => readAuditResult({ status: 0, stdout: JSON.stringify(report) })).toThrow(name);
  });

  test.each([
    { metro: { via: ["image-size"] } },
    { metro: { via: ["expo"] }, expo: { via: ["metro"] } },
    { metro: { via: [] } },
    { metro: {} },
  ])("rejects any reported package despite empty counts and a successful exit", vulnerabilities => {
    expect(auditExitCode({ ...cleanAudit, vulnerabilities })).toBe(1);
  });

  test.each(["info", "low", "moderate", "high", "critical", "total"])("rejects a nonzero %s count without findings", key => {
    const metadata = { ...cleanAudit.metadata, vulnerabilities: { ...cleanAudit.metadata.vulnerabilities, [key]: 1 } };
    expect(auditExitCode({ ...cleanAudit, metadata })).toBe(1);
  });

  test("requires a successful audit exit code even with zero findings", () => {
    expect(auditExitCode(cleanAudit, 1)).toBe(1);
  });

  test.each([
    { status: null, error: new Error("Unable to start npm") },
    { status: null, signal: "SIGTERM" },
    { status: 2 },
  ])("fails closed when the audit process cannot complete", result => {
    expect(() => readAuditResult({ ...result, stdout: JSON.stringify(cleanAudit) })).toThrow("could not complete");
  });

  test.each([
    "not json",
    JSON.stringify(null),
    JSON.stringify({ ...cleanAudit, error: { summary: "registry unavailable" } }),
    JSON.stringify({}),
    JSON.stringify({ ...cleanAudit, auditReportVersion: 1 }),
    JSON.stringify({ ...cleanAudit, vulnerabilities: [] }),
    JSON.stringify({ ...cleanAudit, metadata: {} }),
    JSON.stringify({ ...cleanAudit, metadata: { ...cleanAudit.metadata, vulnerabilities: { total: 0 } } }),
  ])("rejects an invalid or unavailable audit report", stdout => {
    expect(() => readAuditResult({ status: 0, stdout })).toThrow();
  });

  test.each(["prod", "dev"])("rejects an audit with missing %s coverage", key => {
    const metadata = { ...cleanAudit.metadata, dependencies: { ...cleanAudit.metadata.dependencies, [key]: 0 } };
    expect(auditExitCode({ ...cleanAudit, metadata })).toBe(1);
  });

  test("fails before audit if source integrity cannot be verified", () => {
    ensureSecurityPatches.mockImplementationOnce(() => { throw new Error("tampered package"); });
    expect(auditExitCode(cleanAudit)).toBe(1);
    expect(spawnSync).not.toHaveBeenCalled();
  });

  test.each([
    { status: 1 },
    { status: null, signal: "SIGTERM" },
    { error: new Error("cannot launch") },
  ])("fails before audit if installed regressions fail, time out or cannot launch", result => {
    expect(auditExitCode(cleanAudit, 0, result)).toBe(1);
    expect(spawnSync).toHaveBeenCalledTimes(1);
  });
});
