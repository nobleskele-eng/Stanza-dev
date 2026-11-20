import { describe, expect, it } from "vitest";
import t1Json from "../../themes/t1-default/theme.json";
import { validateCompanion, type ThemeManifest } from "./manifest";

describe("the real T1 theme.json", () => {
  it("has only the fields the app reads (docs/HOME.md): `contract`, `name` and the unread ones went in P1c", () => {
    expect(Object.keys(t1Json).sort()).toEqual(["companion", "id", "layout", "window"]);
    expect(t1Json as ThemeManifest).toMatchObject({ id: "t1-default", layout: "card", window: { width: 340, height: 600 } });
  });
});

describe("theme.json `companion` (contract v10)", () => {
  const themes = import.meta.glob("../../themes/*/theme.json", { eager: true, import: "default" }) as Record<string, ThemeManifest>;

  it("every shipped theme's companion field (if any) validates cleanly; T1, the one left, has a shelf beside the badge", () => {
    const shelves: Record<string, unknown> = {};
    for (const [file, m] of Object.entries(themes)) {
      const r = validateCompanion(m.companion);
      expect(r.issues, file).toEqual([]);
      if (m.companion) expect(r.companion, file).toEqual(m.companion);
      shelves[m.id] = m.companion?.shelf ?? null;
    }
    const badge = { side: "left", beside: ".mp-source-badge" };
    expect(shelves).toEqual({ "t1-default": badge });
  });

  it("drops a malformed shelf and reports where", () => {
    expect(validateCompanion(undefined)).toEqual({ companion: {}, issues: [] });
    expect(validateCompanion("x").issues).toEqual([{ code: "not-an-object", path: "companion" }]);
    const bad = [
      { side: "top", beside: ".mp-source-badge" },
      { side: "left", beside: ".mp-window" },
      { side: "left" },
      { side: "left", beside: ".mp-source-badge", y: 3 },
      "left",
    ];
    for (const shelf of bad) expect(validateCompanion({ shelf }), JSON.stringify(shelf)).toEqual({ companion: {}, issues: [{ code: "shelf-invalid", path: "companion.shelf" }] });
    expect(validateCompanion({ edges: ["top"] }).issues).toEqual([{ code: "unknown-key", path: "companion.edges" }]);
    expect(validateCompanion({ shelf: { side: "right", beside: ".mp-controls" } })).toEqual({ companion: { shelf: { side: "right", beside: ".mp-controls" } }, issues: [] });
  });
});
