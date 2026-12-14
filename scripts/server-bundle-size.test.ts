import { describe, expect, it } from "vite-plus/test";

import {
  DEFAULT_MAX_GZIP_MB,
  DEFAULT_WARN_MB,
  evaluateBundleSize,
  formatBundleSummary,
  MB,
  parseBundleGuardArgs,
  runBundleGuard,
} from "./server-bundle-size";

describe("server-bundle-size guard", () => {
  it("uses 0.5 MB warning and 1 MB gzip defaults", () => {
    expect(parseBundleGuardArgs([])).toEqual({
      warnMb: DEFAULT_WARN_MB,
      maxGzipMb: DEFAULT_MAX_GZIP_MB,
    });
    expect(DEFAULT_WARN_MB).toBe(0.5);
    expect(DEFAULT_MAX_GZIP_MB).toBe(1);
  });

  it("parses custom thresholds and rejects invalid values", () => {
    expect(parseBundleGuardArgs(["--warn-mb", "3.5", "--max-gzip-mb", "2.5"])).toEqual({
      warnMb: 3.5,
      maxGzipMb: 2.5,
    });
    expect(() => parseBundleGuardArgs(["--max-gzip-mb", "0"])).toThrow();
    expect(() => parseBundleGuardArgs(["--warn-mb", "nope"])).toThrow();
  });

  it("passes when both minified and gzip are within limits", () => {
    const result = evaluateBundleSize(1.93 * MB, 0.63 * MB, { warnMb: 2.8, maxGzipMb: 2.8 });
    expect(result.warnMinified).toBe(false);
    expect(result.failGzip).toBe(false);
    expect(result.status).toBe("✅ ok");
  });

  it("warns on minified size without failing when gzip is within limit", () => {
    const result = evaluateBundleSize(2.9 * MB, 0.95 * MB, { warnMb: 2.8, maxGzipMb: 2.8 });
    expect(result.warnMinified).toBe(true);
    expect(result.failGzip).toBe(false);
    expect(result.status).toContain("warning");
  });

  it("fails when gzip size exceeds the limit", () => {
    const result = evaluateBundleSize(4.5 * MB, 2.81 * MB, { warnMb: 2.8, maxGzipMb: 2.8 });
    expect(result.warnMinified).toBe(true);
    expect(result.failGzip).toBe(true);
    expect(result.status).toContain("gzip limit");
    const summary = formatBundleSummary(result, { warnMb: 2.8, maxGzipMb: 2.8 });
    expect(summary).toContain("2.81 MB");
    expect(summary).toContain("2.8 MB");
  });

  it("returns exit code 1 and emits an error when bundling fails", async () => {
    const errors: unknown[] = [];
    const exitCode = await runBundleGuard([], {
      build: async () => ({ success: false, logs: ["boom"], outputs: [] }),
      log: () => {},
      error: (message) => errors.push(message),
    });
    expect(exitCode).toBe(1);
    expect(errors).toContain("boom");
    expect(errors.some((e) => String(e).startsWith("::error "))).toBe(true);
  });

  it("returns exit code 1 when compressed bundle exceeds --max-gzip-mb", async () => {
    // Deterministic incompressible bytes so gzip stays well above 0.01 MB.
    const bytes = new Uint8Array(20_000);
    let state = 0x12345678;
    for (let i = 0; i < bytes.length; i++) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      bytes[i] = state & 0xff;
    }
    const errors: unknown[] = [];
    const exitCode = await runBundleGuard(["--warn-mb", "2.8", "--max-gzip-mb", "0.01"], {
      build: async () => ({
        success: true,
        logs: [],
        outputs: [{ kind: "entry-point", arrayBuffer: async () => bytes.buffer }],
      }),
      log: () => {},
      error: (message) => errors.push(message),
    });
    expect(exitCode).toBe(1);
    expect(errors.some((e) => String(e).includes("above 0.01 MB limit"))).toBe(true);
  });
});
