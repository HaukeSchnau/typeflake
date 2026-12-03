import { Preset } from "@schnau/oxlint";
import { defineConfig } from "vite-plus";

const agentTooling = [
  ".agent/**",
  ".agents/**",
  ".claude/**",
  ".codex/**",
  ".continue/**",
  ".cursor/**",
  ".gemini/**",
  ".opencode/**",
  ".pi/**",
  ".roo/**",
  ".windsurf/**",
];

const generated = [
  "dist",
  "**/dist",
  "node_modules",
  "pnpm-lock.yaml",
  "result",
  "*.tsbuildinfo",
  ".alchemy",
  "**/.alchemy",
  "site/data/graph.json",
];

export default defineConfig({
  fmt: {
    ignorePatterns: [...generated, ...agentTooling, "**/.typeflake"],
    sortPackageJson: {},
  },
  lint: {
    extends: [Preset.base(), Preset.effect()],
    // `.typeflake` holds generated types and local experiments, which nothing imports. The site's
    // example checks against types probed from nixpkgs, which site/scripts/example.ts generates.
    ignorePatterns: [
      ...Preset.ignorePatterns,
      ...generated,
      ...agentTooling,
      "**/.typeflake",
      "site/example/**",
    ],
    rules: {
      // Typeflake's API is flat, like Nix's own (`import { mkIf, nix, Options } from "typeflake"`),
      // and AST nodes, option types and Nix values share names with the modules that hold them.
      // Namespacing every module would rename the published API (125 findings).
      "schnau/module-shape": "off",

      // The AST (src/Ast.ts) is plain tagged objects that its constructors build, and the 16 findings
      // are those constructors. Rebuilding it on Data.TaggedEnum is a redesign of the AST.
      "anti-slop-effect/no-manual-tagged-construction": "off",
    },
    overrides: [
      {
        // The npm package is the JavaScript tsrs emits, and tsrs rewrites only relative `.ts`
        // imports: `#/Ast.ts` fails the build with TS2877 (13 findings in src/providers).
        files: ["src/**"],
        rules: { "import/no-relative-parent-imports": "off" },
      },
      {
        // Modules render synchronously, and these guard values TypeScript can't rule out: a number
        // Nix can't hold, a malformed path, a function passed as data. Returning failures would
        // turn every module's `config` into an Effect (4 findings).
        files: ["src/Ast.ts", "src/Nix.ts"],
        rules: { "schnau/no-throwing-errors": "off" },
      },
      {
        // The site's build steps and scripts fail the build by throwing, which is how a Vite plugin
        // reports an error, and main.ts asserts that index.html has its elements (10 findings).
        files: ["site/**"],
        rules: { "schnau/no-throwing-errors": "off" },
      },
      {
        // The site builds with Vite itself (`vite build`, site/package.json), not Vite+, so its
        // config imports `defineConfig` and `Plugin` from `vite`.
        files: ["site/vite.config.ts"],
        rules: { "vite-plus/prefer-vite-plus-imports": "off" },
      },
    ],
  },
  test: {
    include: ["src/**/*.test.ts"],
    // src/Probe.test.ts fetches the locked nixpkgs in a hook when the store lacks it, as on a fresh
    // CI worker.
    hookTimeout: 120_000,
  },
});
