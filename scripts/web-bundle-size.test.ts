import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import {
  analyzeWebBundle,
  checkWebBundleBudgets,
  findEntryFile,
  formatWebBundleSummary,
} from "./web-bundle-size";

const tempDirs: string[] = [];

function makeAssetsDir(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "web-bundle-test-"));
  tempDirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content, "utf8");
  }
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("findEntryFile", () => {
  it("reads the module entry from index.html", () => {
    const html = `<head><script type="module" crossorigin src="/assets/index-Df7MZp64.js"></script></head>`;
    expect(findEntryFile(html)).toBe("index-Df7MZp64.js");
  });

  it("throws when index.html has no module entry", () => {
    expect(() => findEntryFile("<html></html>")).toThrow(/No module entry/);
  });
});

describe("web-bundle-size", () => {
  it("computes static entry closure, largest chunk, and incremental route sizes", () => {
    const dir = makeAssetsDir({
      "index-abc.js": [
        `import "./shared-1.js";`,
        `const routes = [() => import("./route-a.js"), () => import("./route-b.js")];`,
        `export { routes };`,
      ].join("\n"),
      "shared-1.js": `export const shared = "${"a".repeat(2000)}";`,
      "route-a.js": `import "./shared-1.js"; import "./route-a-dep.js"; export const a = 1;`,
      "route-a-dep.js": `export const dep = "${"x".repeat(4000)}";`,
      "route-b.js": `import "./shared-1.js"; export const b = 2;`,
    });

    const report = analyzeWebBundle(dir, "index-abc.js");
    expect(report.entryFile).toBe("index-abc.js");
    expect(report.entryChunks.map((c) => c.file).sort()).toEqual(["index-abc.js", "shared-1.js"]);
    expect(report.routes.map((r) => r.file)).toContain("route-a.js");
    expect(report.routes.map((r) => r.file)).toContain("route-b.js");

    const check = checkWebBundleBudgets(report, {
      maxEntryGzipKb: 50,
      maxChunkGzipKb: 50,
      maxRouteGzipKb: 50,
    });
    expect(check.ok).toBe(true);
    expect(check.violations).toEqual([]);

    const md = formatWebBundleSummary(
      report,
      { maxEntryGzipKb: 50, maxChunkGzipKb: 50, maxRouteGzipKb: 50 },
      check,
    );
    expect(md).toContain("Web client bundle");
    expect(md).toContain("route-a.js");
  });

  it("flags violations when entry, chunk, or route budgets are exceeded", () => {
    // Seeded LCG payload so gzip size is deterministically > 2 kB
    let seed = 0x12345678;
    const incompressible = Array.from({ length: 4000 }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return String.fromCharCode(33 + (seed % 90));
    }).join("");
    const dir = makeAssetsDir({
      "index-xyz.js": [
        `import "./heavy-entry.js";`,
        `const load = () => import("./heavy-route.js");`,
        `export { load };`,
      ].join("\n"),
      "heavy-entry.js": `export const blob = ${JSON.stringify(incompressible)};`,
      "heavy-route.js": `export const r = ${JSON.stringify(incompressible)};`,
    });

    const report = analyzeWebBundle(dir, "index-xyz.js");
    const check = checkWebBundleBudgets(report, {
      maxEntryGzipKb: 1,
      maxChunkGzipKb: 1,
      maxRouteGzipKb: 1,
    });

    expect(check.ok).toBe(false);
    expect(check.violations.map((v) => v.metric)).toEqual([
      "entry_gzip_kb",
      "largest_chunk_gzip_kb",
      "largest_route_gzip_kb",
    ]);
  });

  it("throws a clear error when the entry chunk is missing", () => {
    const dir = makeAssetsDir({ "other.js": "export const x = 1;" });
    expect(() => analyzeWebBundle(dir, "index-abc.js")).toThrow(/index-abc\.js not found/);
  });
});
