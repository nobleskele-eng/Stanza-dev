import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Tests read stylesheets ?raw (shell.test.ts: shell.css and guard.css). Vitest otherwise replaces every CSS
    // import with an empty string, ?raw included (until M3 L1 only structure.css was listed here, so a scan of other
    // stylesheets read nothing; DECISIONS.md).
    css: { include: [/\.css(\?|$)/] },
  },
});
