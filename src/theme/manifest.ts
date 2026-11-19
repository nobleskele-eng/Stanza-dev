// A bundled theme's theme.json, as the app reads it (docs/THEME_CONTRACT.md "theme.json"). One theme is left, T1,
// hard-wired until the home replaces it (PLAN.md D20, P3). Called variant.ts until P1b, when the variant model went:
// what's left is the contract version, the manifest's type and the rule for a theme's shelf.

import type { Layout } from "../player/Player";

// v2 (2026-09-22): added `data-theme` to Root so multiple themes sharing one layout
// (T4 reuses `card`, same as T2) don't collide when their CSS is loaded together
// (docs/THEME_CONTRACT.md, docs/DECISIONS.md). No part/attribute was renamed, only added.
// v3 (2026-09-22): added `data-title`/`data-artist` to Root so a theme can read the
// real track/artist text in a decorative pseudo-element (`content: attr(...)`), used
// by T1's "Collage" layer. Also purely additive.
// v4 (2026-09-23): opt-in animated effects — `data-fx-*` on Root, the `.mp-shapes` / `.mp-waveform`
// parts, the simulated `--mp-beat` variable, and `effects` in variants. Purely additive.
// v5 (2026-09-23): design round 2 (T5) — `data-fx-flow|morph|debris`, the `splitflap` text effect, `.mp-flow` /
// `.mp-debris` parts, app-provided artwork filter ids, `--mp-flap-*` tokens, theme.json `fx`. Purely additive.
// v6–v11: the lyrics button and the companion; their notes are in docs/THEME_CONTRACT.md's change list.
// P1a (2026-11-18, no bump): the effects of v4/v5 are gone again, with `effects` and theme.json `fx` (PLAN.md D21).
// P1b (2026-11-18, no bump): user themes, variants, `data-hide-<part>` and theme.json `controls` are gone (D20).
export const CONTRACT_VERSION = 12;

/** The fields of theme.json the app uses. */
export interface ThemeManifest {
  id: string;
  /** Its name; first-party names are tracked in docs/COPY.md (src/theme/registry.test.ts). */
  name: string;
  contract: number;
  layout: Layout;
  /** Native window size in logical px (THEME_CONTRACT.md field table); the production window is set to it. */
  window: { width: number; height: number };
  /** Where the companion may stand inside the card (contract v10): `validateCompanion`'s rules. */
  companion?: ThemeCompanion;
}

/**
 * A shelf inside the card for the companion (contract v10, M2 C5b): a line level with the base of the part named by
 * `beside`, from the card's `side` to that part. The app trims it to where the creature fits (measure.ts).
 */
export interface ShelfDeclaration {
  side: "left" | "right";
  beside: ShelfPart;
}
export interface ThemeCompanion {
  shelf?: ShelfDeclaration;
}
/** Parts a shelf may stand beside: the card's own parts (THEME_CONTRACT.md "Parts"). */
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
 * Validates an untrusted theme.json `companion` field (contract v10). A shelf needs both a `side` (`left` or
 * `right`) and a `beside` from SHELF_PARTS; anything else drops the shelf and is reported.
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
