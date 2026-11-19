// Every first-party theme's manifest, keyed by id. Production code needs this (the dev
// harness used to keep its own copy). User themes, from the runtime loader (M3 L2), went in P1b.
// One left since P1a (2026-11-18): T2–T5 were retired with the theme system (PLAN.md D20). T1 stays, hard-wired,
// until the home replaces it (P3).
import t1Json from "../../themes/t1-default/theme.json";
import type { ThemeManifest } from "./manifest";

export const DEFAULT_THEME = "t1-default";

export const MANIFESTS: Record<string, ThemeManifest> = {
  "t1-default": t1Json as ThemeManifest,
};
