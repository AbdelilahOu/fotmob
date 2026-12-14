/**
 * Web bundle-size guard.
 *
 * Inspects the built `apps/web/dist/assets` JS chunks after `bun run build`, traces the static
 * import closure of the entry script (the module `dist/index.html` loads) and each lazy route
 * chunk, reports raw & gzipped sizes, and exits 1 if any gzip budget is exceeded.
 *
 * Usage:
 *   bun scripts/web-bundle-size.ts \
 *     [--dir apps/web/dist] \
 *     [--max-entry-gz-kb 170] \
 *     [--max-chunk-gz-kb 80] \
 *     [--max-route-gz-kb 165]
 */
import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

export interface ChunkSize {
  file: string;
  rawBytes: number;
  gzipBytes: number;
}

export interface RouteBundleSize {
  file: string;
  ownRawBytes: number;
  ownGzipBytes: number;
  incrementalRawBytes: number;
  incrementalGzipBytes: number;
}

export interface WebBundleReport {
  entryFile: string;
  entryChunks: ChunkSize[];
  entryRawBytes: number;
  entryGzipBytes: number;
  largestChunk: ChunkSize;
  routes: RouteBundleSize[];
  largestRoute: RouteBundleSize | null;
  totalRawBytes: number;
  totalGzipBytes: number;
  chunkCount: number;
}

export interface WebBundleBudgets {
  maxEntryGzipKb: number;
  maxChunkGzipKb: number;
  maxRouteGzipKb: number;
}

export interface BudgetViolation {
  metric: string;
  actualKb: number;
  limitKb: number;
  detail: string;
}

export const DEFAULT_WEB_BUNDLE_BUDGETS: WebBundleBudgets = {
  maxEntryGzipKb: 120,
  maxChunkGzipKb: 80,
  maxRouteGzipKb: 60,
};

const KB = 1024;
const STATIC_IMPORT_RE = /import\s*(?:[^"'`]*from\s*)?["']\.\/([^"']+\.js)["']/g;
const DYNAMIC_IMPORT_RE = /import\(["'`]\.\/([^"'`]+\.js)["'`]\)/g;

function extractStaticImports(source: string): string[] {
  const imports = new Set<string>();
  for (const match of source.matchAll(STATIC_IMPORT_RE)) {
    if (match[1]) imports.add(match[1]);
  }
  return [...imports];
}

function collectClosure(
  start: string,
  graph: ReadonlyMap<string, readonly string[]>,
  visited = new Set<string>(),
): Set<string> {
  if (visited.has(start)) return visited;
  visited.add(start);
  for (const dep of graph.get(start) ?? []) {
    collectClosure(dep, graph, visited);
  }
  return visited;
}

const ENTRY_SCRIPT_RE = /<script[^>]*type="module"[^>]*src="\/assets\/([^"]+\.js)"/;

/** The entry chunk `index.html` loads, e.g. `index-Df7MZp64.js`. */
export function findEntryFile(html: string): string {
  const match = ENTRY_SCRIPT_RE.exec(html);
  if (!match?.[1]) throw new Error("No module entry script found in index.html");
  return match[1];
}

export function analyzeWebBundle(assetsDir: string, entryFile: string): WebBundleReport {
  const jsFiles = readdirSync(assetsDir)
    .filter((name) => name.endsWith(".js"))
    .sort();
  if (jsFiles.length === 0) {
    throw new Error(`No JS assets found in ${assetsDir}. Run "bun run build" first.`);
  }

  const sizes = new Map<string, ChunkSize>();
  const graph = new Map<string, string[]>();
  const sources = new Map<string, string>();

  for (const file of jsFiles) {
    const bytes = readFileSync(join(assetsDir, file));
    const text = bytes.toString("utf8");
    sources.set(file, text);
    sizes.set(file, {
      file,
      rawBytes: bytes.byteLength,
      gzipBytes: gzipSync(bytes, { level: 9 }).byteLength,
    });
    graph.set(file, extractStaticImports(text));
  }

  if (!sizes.has(entryFile)) {
    throw new Error(`Entry chunk ${entryFile} not found in ${assetsDir}`);
  }

  const entrySet = collectClosure(entryFile, graph);
  const entryChunks = [...entrySet]
    .map((file) => sizes.get(file))
    .filter((chunk): chunk is ChunkSize => chunk !== undefined)
    .sort((a, b) => b.gzipBytes - a.gzipBytes);

  const entryRawBytes = entryChunks.reduce((sum, c) => sum + c.rawBytes, 0);
  const entryGzipBytes = entryChunks.reduce((sum, c) => sum + c.gzipBytes, 0);

  const allChunks = [...sizes.values()];
  const largestChunk = allChunks.reduce((best, cur) =>
    cur.gzipBytes > best.gzipBytes ? cur : best,
  );
  const totalRawBytes = allChunks.reduce((sum, c) => sum + c.rawBytes, 0);
  const totalGzipBytes = allChunks.reduce((sum, c) => sum + c.gzipBytes, 0);

  const entrySource = sources.get(entryFile) ?? "";
  const routeFiles = new Set<string>();
  for (const match of entrySource.matchAll(DYNAMIC_IMPORT_RE)) {
    if (match[1] && sizes.has(match[1])) routeFiles.add(match[1]);
  }

  const routes: RouteBundleSize[] = [];
  for (const routeFile of routeFiles) {
    const own = sizes.get(routeFile)!;
    const deps = collectClosure(routeFile, graph);
    let incrementalRawBytes = 0;
    let incrementalGzipBytes = 0;
    for (const dep of deps) {
      if (entrySet.has(dep)) continue;
      const chunk = sizes.get(dep);
      if (!chunk) continue;
      incrementalRawBytes += chunk.rawBytes;
      incrementalGzipBytes += chunk.gzipBytes;
    }
    routes.push({
      file: routeFile,
      ownRawBytes: own.rawBytes,
      ownGzipBytes: own.gzipBytes,
      incrementalRawBytes,
      incrementalGzipBytes,
    });
  }
  routes.sort((a, b) => b.incrementalGzipBytes - a.incrementalGzipBytes);

  return {
    entryFile,
    entryChunks,
    entryRawBytes,
    entryGzipBytes,
    largestChunk,
    routes,
    largestRoute: routes[0] ?? null,
    totalRawBytes,
    totalGzipBytes,
    chunkCount: allChunks.length,
  };
}

export function checkWebBundleBudgets(
  report: WebBundleReport,
  budgets: WebBundleBudgets = DEFAULT_WEB_BUNDLE_BUDGETS,
): { ok: boolean; violations: BudgetViolation[] } {
  const violations: BudgetViolation[] = [];

  const entryGzKb = report.entryGzipBytes / KB;
  if (entryGzKb > budgets.maxEntryGzipKb) {
    violations.push({
      metric: "entry_gzip_kb",
      actualKb: entryGzKb,
      limitKb: budgets.maxEntryGzipKb,
      detail: `Client entry static closure ${entryGzKb.toFixed(1)} kB gzip exceeds ${budgets.maxEntryGzipKb} kB`,
    });
  }

  const chunkGzKb = report.largestChunk.gzipBytes / KB;
  if (chunkGzKb > budgets.maxChunkGzipKb) {
    violations.push({
      metric: "largest_chunk_gzip_kb",
      actualKb: chunkGzKb,
      limitKb: budgets.maxChunkGzipKb,
      detail: `Largest chunk ${report.largestChunk.file} (${chunkGzKb.toFixed(1)} kB gzip) exceeds ${budgets.maxChunkGzipKb} kB`,
    });
  }

  if (report.largestRoute) {
    const routeGzKb = report.largestRoute.incrementalGzipBytes / KB;
    if (routeGzKb > budgets.maxRouteGzipKb) {
      violations.push({
        metric: "largest_route_gzip_kb",
        actualKb: routeGzKb,
        limitKb: budgets.maxRouteGzipKb,
        detail: `Largest route closure ${report.largestRoute.file} (${routeGzKb.toFixed(1)} kB gzip incremental) exceeds ${budgets.maxRouteGzipKb} kB`,
      });
    }
  }

  return { ok: violations.length === 0, violations };
}

const fmtKb = (bytes: number) => `${(bytes / KB).toFixed(1)} kB`;

export function formatWebBundleSummary(
  report: WebBundleReport,
  budgets: WebBundleBudgets,
  result: { ok: boolean; violations: BudgetViolation[] },
): string {
  const topRoutes = report.routes.slice(0, 5);
  return [
    "### Web client bundle",
    "",
    "| Metric | Raw | Gzip | Budget (gzip) | Status |",
    "| --- | --- | --- | --- | --- |",
    `| Client entry closure (${report.entryChunks.length} chunks) | ${fmtKb(report.entryRawBytes)} | ${fmtKb(report.entryGzipBytes)} | <= ${budgets.maxEntryGzipKb} kB | ${report.entryGzipBytes / KB <= budgets.maxEntryGzipKb ? "✅ ok" : "❌ over"} |`,
    `| Largest single chunk (\`${report.largestChunk.file}\`) | ${fmtKb(report.largestChunk.rawBytes)} | ${fmtKb(report.largestChunk.gzipBytes)} | <= ${budgets.maxChunkGzipKb} kB | ${report.largestChunk.gzipBytes / KB <= budgets.maxChunkGzipKb ? "✅ ok" : "❌ over"} |`,
    report.largestRoute
      ? `| Largest route closure (\`${report.largestRoute.file}\`) | ${fmtKb(report.largestRoute.incrementalRawBytes)} | ${fmtKb(report.largestRoute.incrementalGzipBytes)} | <= ${budgets.maxRouteGzipKb} kB | ${report.largestRoute.incrementalGzipBytes / KB <= budgets.maxRouteGzipKb ? "✅ ok" : "❌ over"} |`
      : "| Largest route closure | — | — | — | ✅ ok |",
    `| Total client JS (${report.chunkCount} chunks) | ${fmtKb(report.totalRawBytes)} | ${fmtKb(report.totalGzipBytes)} | info | — |`,
    "",
    ...(topRoutes.length > 0
      ? [
          "Top lazy route chunks (incremental over entry):",
          "",
          ...topRoutes.map(
            (r) =>
              `- \`${r.file}\`: ${fmtKb(r.incrementalRawBytes)} raw / ${fmtKb(r.incrementalGzipBytes)} gzip (own ${fmtKb(r.ownRawBytes)})`,
          ),
          "",
        ]
      : []),
    result.ok
      ? "Measured with `bun scripts/web-bundle-size.ts`."
      : `Budget violations: ${result.violations.map((v) => v.detail).join("; ")}`,
    "",
  ].join("\n");
}

function readNumArg(argv: string[], flag: string, fallback: number): number {
  const idx = argv.indexOf(flag);
  if (idx === -1 || !argv[idx + 1]) return fallback;
  const parsed = Number(argv[idx + 1]);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid numeric value for ${flag}: ${argv[idx + 1]}`);
  }
  return parsed;
}

if (import.meta.main) {
  const argv = process.argv.slice(2);
  const dirIdx = argv.indexOf("--dir");
  const distDir =
    dirIdx !== -1 && argv[dirIdx + 1]
      ? argv[dirIdx + 1]!
      : join(import.meta.dir, "../apps/web/dist");
  const assetsDir = join(distDir, "assets");
  const entryFile = findEntryFile(readFileSync(join(distDir, "index.html"), "utf8"));

  const budgets: WebBundleBudgets = {
    maxEntryGzipKb: readNumArg(
      argv,
      "--max-entry-gz-kb",
      DEFAULT_WEB_BUNDLE_BUDGETS.maxEntryGzipKb,
    ),
    maxChunkGzipKb: readNumArg(
      argv,
      "--max-chunk-gz-kb",
      DEFAULT_WEB_BUNDLE_BUDGETS.maxChunkGzipKb,
    ),
    maxRouteGzipKb: readNumArg(
      argv,
      "--max-route-gz-kb",
      DEFAULT_WEB_BUNDLE_BUDGETS.maxRouteGzipKb,
    ),
  };

  const report = analyzeWebBundle(assetsDir, entryFile);
  const result = checkWebBundleBudgets(report, budgets);

  console.log(
    `web client entry: ${fmtKb(report.entryRawBytes)} raw, ${fmtKb(report.entryGzipBytes)} gzip (${report.entryChunks.length} chunks; limit <= ${budgets.maxEntryGzipKb} kB gz)`,
  );
  console.log(
    `largest chunk:    ${report.largestChunk.file} — ${fmtKb(report.largestChunk.rawBytes)} raw, ${fmtKb(report.largestChunk.gzipBytes)} gzip (limit <= ${budgets.maxChunkGzipKb} kB gz)`,
  );
  if (report.largestRoute) {
    console.log(
      `largest route:    ${report.largestRoute.file} — ${fmtKb(report.largestRoute.incrementalRawBytes)} raw, ${fmtKb(report.largestRoute.incrementalGzipBytes)} gzip inc (limit <= ${budgets.maxRouteGzipKb} kB gz)`,
    );
  }
  console.log(
    `total client JS:  ${fmtKb(report.totalRawBytes)} raw, ${fmtKb(report.totalGzipBytes)} gzip (${report.chunkCount} chunks)`,
  );

  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) {
    appendFileSync(summary, formatWebBundleSummary(report, budgets, result));
  }

  if (!result.ok) {
    for (const v of result.violations) {
      console.error(`::error title=Web bundle size::${v.detail}`);
    }
    process.exit(1);
  }
}
