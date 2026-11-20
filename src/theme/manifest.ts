// T1's theme.json, as the app reads it (docs/HOME.md "T1, the temporary face"). T1 is hard-wired until the home
// replaces it (PLAN.md D20, P3). Called variant.ts until P1b, when the variant model went. Until P1c it also held the
// contract's version (12 at the end; docs/THEME_CONTRACT.md is in git history, tag `themes-final`), which theme.json
// repeated as `contract`: what's left is the manifest's type and the rule for its shelf.

import type { Layout } from "../player/Player";

/** The fields of theme.json, all of which the app reads (src/theme/manifest.test.ts checks there are no others). */
export interface ThemeManifest {
  /** Shown as `data-theme`. */
  id: string;
  /** Shown as `data-layout`. */
  layout: Layout;
  /** Native window size in logical px, before the pet's margin; the production window is set to it. */
  window: { width: number; height: number };
  /** Where the companion may stand inside the card (M2 C5b): `validateCompanion`'s rules. */
  companion?: ThemeCompanion;
}

/**
 * A shelf inside the card for the companion (M2 C5b; docs/HOME.md "The shelf"): a line level with the base of the part
 * named by `beside`, from the card's `side` to that part. The app trims it to where the creature fits (measure.ts).
 */
export interface ShelfDeclaration {
  side: "left" | "right";
  beside: ShelfPart;
}
export interface ThemeCompanion {
  shelf?: ShelfDeclaration;
}
/** Parts a shelf may stand beside: the card's own grid items (docs/HOME.md "Parts"), the empty and error states aside. */
export const SHELF_PARTS = [
  ".mp-artwork",
  ".mp-meta",
  ".mp-progress",
  ".mp-time-current",
  ".mp-time-total",
  ".mp-controls",
  ".mp-volume-wrap",
  ".mp-link-out",
  ".mp-source-badge",
] as const;
export type ShelfPart = (typeof SHELF_PARTS)[number];

/** A problem, as a machine code and where it was: never prose (displayed text comes from docs/COPY.md). */
export interface Issue {
  code: "not-an-object" | "shelf-invalid" | "unknown-key";
  /** Where in the input, e.g. `companion.shelf`. */
  path: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Validates a theme.json `companion` field (M2 C5b). A shelf needs both a `side` (`left` or `right`) and a `beside`
 * from SHELF_PARTS; anything else drops the shelf and is reported.
 */
export function validateCompanion(input: unknown, path = "companion"): { companion: ThemeCompanion; issues: Issue[] } {
  const issues: Issue[] = [];
  const companion: ThemeCompanion = {};
  if (isRecord(input)) {
    for (const [key, raw] of Object.entries(input)) {
      const at = `${path}.${key}`;
      if (key !== "shelf") {
        issues.push({ code: "unknown-key", path: at });
        continue;
      }
      const ok =
        isRecord(raw) &&
        Object.keys(raw).every((k) => k === "side" || k === "beside") &&
        (raw.side === "left" || raw.side === "right") &&
        typeof raw.beside === "string" &&
        (SHELF_PARTS as readonly string[]).includes(raw.beside);
      if (ok) companion.shelf = { side: raw.side as "left" | "right", beside: raw.beside as ShelfPart };
      else issues.push({ code: "shelf-invalid", path: at });
    }
  } else if (input !== undefined) {
    issues.push({ code: "not-an-object", path });
  }
  return { companion, issues };
}
