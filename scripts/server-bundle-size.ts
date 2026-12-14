/**
 * App Worker bundle-size guard. Bundles `apps/server/src/index.ts` the way a
 * Worker deploy does (minified, ESM, `workerd`/`worker`/`browser` conditions, `cloudflare:*` and
 * `node:*` left to the runtime), prints the minified and gzip sizes, appends a GitHub Actions
 * job-summary table, warns when minified size exceeds `--warn-mb`, and fails (exit 1) when gzip
 * size exceeds `--max-gzip-mb` (default 1 MB; the Workers Free plan allows 3 MB compressed, and
 * a small bundle keeps startup fast) or when bundling fails.
 *
 * Usage: bun scripts/server-bundle-size.ts [--warn-mb 0.5] [--max-gzip-mb 1]
 */
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

export const MB = 1_000_000;
export const DEFAULT_WARN_MB = 0.5;
export const DEFAULT_MAX_GZIP_MB = 1;

export type BundleGuardOptions = {
  warnMb: number;
  maxGzipMb: number;
};

export type BundleGuardEvaluation = {
  minified: number;
  gzip: number;
  warnMinified: boolean;
  failGzip: boolean;
  status: string;
};

export function formatMb(bytes: number): string {
  return `${(bytes / MB).toFixed(2)} MB`;
}

function parseMbFlag(argv: readonly string[], flag: string, fallback: number): number {
  const index = argv.indexOf(flag);
  if (index === -1) return fallback;
  const raw = argv[index + 1];
  const value = Number(raw);
  if (!raw || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid ${flag} value: ${raw ?? "(missing)"}`);
  }
  return value;
}

export function parseBundleGuardArgs(argv: readonly string[]): BundleGuardOptions {
  return {
    warnMb: parseMbFlag(argv, "--warn-mb", DEFAULT_WARN_MB),
    maxGzipMb: parseMbFlag(argv, "--max-gzip-mb", DEFAULT_MAX_GZIP_MB),
  };
}

export function evaluateBundleSize(
  minified: number,
  gzip: number,
  options: BundleGuardOptions,
): BundleGuardEvaluation {
  const warnMinified = minified > options.warnMb * MB;
  const failGzip = gzip > options.maxGzipMb * MB;
  const status = failGzip
    ? "❌ above gzip limit"
    : warnMinified
      ? "⚠️ above minified warning"
      : "✅ ok";
  return { minified, gzip, warnMinified, failGzip, status };
}

export function formatBundleSummary(
  evaluation: BundleGuardEvaluation,
  options: BundleGuardOptions,
): string {
  return [
    "### Server Worker bundle",
    "",
    "| Minified | Gzip | Minified warn | Gzip limit | Status |",
    "| --- | --- | --- | --- | --- |",
    `| ${formatMb(evaluation.minified)} | ${formatMb(evaluation.gzip)} | ${options.warnMb} MB | ${options.maxGzipMb} MB | ${evaluation.status} |`,
    "",
    "Measured with `bun scripts/server-bundle-size.ts` (Bun.build, minified ESM). Alchemy's own",
    "bundler may differ slightly. See `docs/project/DEPLOYMENT.md`.",
    "",
  ].join("\n");
}

export type BundleBuildResult = {
  success: boolean;
  logs: readonly unknown[];
  outputs: readonly { kind: string; arrayBuffer(): Promise<ArrayBuffer> }[];
};

export type BundleGuardDeps = {
  build?: () => Promise<BundleBuildResult>;
  summaryPath?: string;
  log?: (message: string) => void;
  error?: (message: unknown) => void;
};

export async function runBundleGuard(
  argv: readonly string[] = process.argv.slice(2),
  deps: BundleGuardDeps = {},
): Promise<number> {
  const options = parseBundleGuardArgs(argv);
  const summary = deps.summaryPath ?? process.env.GITHUB_STEP_SUMMARY;
  const log = deps.log ?? console.log;
  const error = deps.error ?? console.error;
  const outdir = mkdtempSync(join(tmpdir(), "server-bundle-"));
  try {
    const result = deps.build
      ? await deps.build()
      : await Bun.build({
          entrypoints: [join(import.meta.dir, "../apps/server/src/index.ts")],
          outdir,
          target: "browser",
          format: "esm",
          minify: true,
          conditions: ["workerd", "worker", "browser"],
          external: ["cloudflare:*", "node:*"],
        });
    if (!result.success) {
      for (const entry of result.logs) error(entry);
      error("::error title=Server bundle size::bundling failed, size not measured");
      if (summary) {
        appendFileSync(
          summary,
          [
            "### Server Worker bundle",
            "",
            "❌ Bundling failed; server Worker bundle size could not be measured.",
            "",
          ].join("\n"),
        );
      }
      return 1;
    }
    const entry = result.outputs.find((output) => output.kind === "entry-point");
    if (!entry) throw new Error("no entry-point output");
    const bytes = new Uint8Array(await entry.arrayBuffer());
    const minified = bytes.byteLength;
    const gzip = gzipSync(bytes, { level: 9 }).byteLength;
    const evaluation = evaluateBundleSize(minified, gzip, options);

    log(
      `server bundle: ${formatMb(minified)} minified, ${formatMb(gzip)} gzip (warn above ${options.warnMb} MB minified; fail above ${options.maxGzipMb} MB gzip)`,
    );
    if (evaluation.warnMinified) {
      log(
        `::warning title=Server bundle size::${formatMb(minified)} minified is above ${options.warnMb} MB`,
      );
    }
    if (evaluation.failGzip) {
      error(
        `::error title=Server bundle size::${formatMb(gzip)} gzip is above ${options.maxGzipMb} MB limit`,
      );
    }
    if (summary) {
      appendFileSync(summary, formatBundleSummary(evaluation, options));
    }
    return evaluation.failGzip ? 1 : 0;
  } finally {
    rmSync(outdir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  process.exit(await runBundleGuard());
}
