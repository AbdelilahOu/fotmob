import { defineConfig } from "vite-plus";

const generated = [
  "node_modules/**",
  "**/node_modules/**",
  "apps/web/dist/**",
  "apps/server/dist/**",
  ".alchemy/**",
  "**/.alchemy/**",
  ".wrangler/**",
  "**/.wrangler/**",
  // Installed agent skills (skills-lock.json): vendored, not ours to reformat.
  ".agents/**",
  ".claude/**",
];

export default defineConfig({
  lint: {
    ignorePatterns: generated,
    options: {
      typeAware: false,
      typeCheck: false,
    },
  },
  fmt: {
    ignorePatterns: [
      ...generated,
      // Captured ESPN responses: kept byte-for-byte as the feed sent them (trimmed only).
      "packages/espn/test/fixtures/**",
    ],
    singleQuote: false,
    semi: true,
    sortPackageJson: true,
  },
  staged: {
    "*.{js,ts,jsx,tsx,json,jsonc,css,md}": "vp check --fix",
  },
});
