import { describe, expect, it } from "vitest";
import doc from "../../docs/THEME_CONTRACT.md?raw";
import { CONTRACT_VERSION } from "./manifest";

// Keeps docs/THEME_CONTRACT.md honest without a browser. The heavy doc-vs-DOM comparisons (Parts / Root) live in
// e2e/contract.spec.ts. Since P0 (PLAN.md D20) the doc only shrinks: a slice that removes something removes it here
// too, and the version stays 12 until P1c replaces the doc with docs/HOME.md.

/** The text of one `## ` section (or `### `), up to the next heading of the same or higher level. */
function section(title: string): string {
  const start = doc.indexOf(`\n## ${title}`);
  expect(start, `section "${title}" exists`).toBeGreaterThan(-1);
  const rest = doc.slice(start + 1);
  const end = rest.indexOf("\n## ", 3);
  return end === -1 ? rest : rest.slice(0, end);
}

describe("THEME_CONTRACT.md stays true to the code", () => {
  it("states the current contract version and has a changelog entry for it", () => {
    expect(doc).toContain(`**Contract version: ${CONTRACT_VERSION}**`);
    expect(doc).toMatch(new RegExp(`- \\*\\*v${CONTRACT_VERSION} \\(\\d{4}-\\d{2}-\\d{2}\\):`));
  });

  it("names nothing P1a or P1b removed outside its changelog: effects, themes T2–T5, user themes, variants, hidden parts", () => {
    const body = doc.slice(doc.indexOf("\n## Root"));
    expect(body.length).toBeGreaterThan(1000); // the slice itself works
    const gone = ["data-fx-", ".mp-shape", ".mp-waveform", ".mp-wave-", ".mp-fx-filters", ".mp-flow", ".mp-debris", "--mp-beat", "--mp-flap-", "| `fx` |", "src/fx", "mp-art-duotone", "t2-artwork", "t3-pill", "t4-extreme", "t5-kinetic",
      // P1b
      "data-hide-", "Hidden parts", "| `controls` |", "| `layouts` |", "## Variants", "variant validator", "variant.ts", "variant.test",
      "userThemes", "liveThemes", "themes.rs", "theme_watch", "user_themes", "themeMenu", "asset protocol", "User themes", "Reset appearance"];
    expect(gone.filter((name) => body.includes(name))).toEqual([]);
  });

  it("every top-level theme.json field of every shipped theme has a row in the field table", () => {
    const themes = import.meta.glob("../../themes/*/theme.json", { eager: true, import: "default" }) as Record<string, Record<string, unknown>>;
    const table = section("`theme.json`");
    const documented = new Set(
      table
        .split("\n")
        .filter((l) => l.startsWith("| `"))
        .flatMap((l) => [...l.split("|")[1].matchAll(/`([a-zA-Z]+)`/g)].map((m) => m[1])),
    );
    expect(Object.keys(themes).length).toBeGreaterThan(0);
    for (const [file, json] of Object.entries(themes)) {
      for (const key of Object.keys(json)) expect(documented.has(key), `${file}: field \`${key}\` is undocumented`).toBe(true);
    }
  });

  it("every --mp-* custom property the structure, guard, companion and theme CSS reads or writes appears in the doc", () => {
    const sources = import.meta.glob(["./structure.css", "./guard.css", "../companion/companion.css", "../../themes/*/theme.css"], {
      eager: true,
      query: "?raw",
      import: "default",
    }) as Record<string, string>;
    const used = new Set<string>();
    for (const text of Object.values(sources)) for (const m of text.matchAll(/--mp-[a-z0-9-]+/g)) used.add(m[0]);
    expect(used.size).toBeGreaterThan(8); // the scan itself works
    // Numbered families (`--mp-art-N`, `--mp-pet-N`, `--mp-acc-N`) are documented as ranges: the first member covers them.
    const family = (v: string) => v.replace(/^(--mp-[a-z]+-)\d+$/, "$11");
    const missing = [...used].filter((v) => !doc.includes(family(v)));
    expect(missing, `undocumented custom properties: ${missing.join(", ")}`).toEqual([]);
  });
});
