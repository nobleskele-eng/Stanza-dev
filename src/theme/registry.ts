// T1's manifest, the one theme left (PLAN.md D20): hard-wired until the home replaces it (P3). User themes, from the
// runtime loader (M3 L2), went in P1b; T2–T5 in P1a. Production code and the dev harness read it from here.
import t1Json from "../../themes/t1-default/theme.json";
import type { ThemeManifest } from "./manifest";

export const DEFAULT_THEME = "t1-default";

export const MANIFESTS: Record<string, ThemeManifest> = {
  "t1-default": t1Json as ThemeManifest,
};
