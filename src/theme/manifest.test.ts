import { describe, expect, it } from "vitest";
import t1Json from "../../themes/t1-default/theme.json";
import { CONTRACT_VERSION, validateCompanion, type ThemeManifest } from "./manifest";

describe("the real T1 theme.json", () => {
  it("is written against this contract version and declares no `controls` (the variant model that read them went in P1b)", () => {
    const t1 = t1Json as ThemeManifest & Record<string, unknown>;
    expect(t1.contract).toBe(CONTRACT_VERSION);
    expect(t1).not.toHaveProperty("controls");
    expect(t1).toMatchObject({ id: "t1-default", layout: "card", window: { width: 340, height: 600 } });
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
