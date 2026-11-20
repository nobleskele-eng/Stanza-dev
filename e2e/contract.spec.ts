import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { fixtures } from "../dev/fixtures/nowPlaying";

// docs/HOME.md lists the player's parts (P1c; docs/THEME_CONTRACT.md until then). These tests read its Root and
// Parts lists and compare them with what the player really renders, so the doc can't quietly drift from the code.
// The rest checks what docs/HOME.md calls the guard: the locks, and no control over the artwork.

const home = readFileSync("docs/HOME.md", "utf8");

interface ThemeJson {
  id: string;
  window: { width: number; height: number };
}

// T1, the one theme left (PLAN.md D20), hard-wired until the home (P3).
const T1 = JSON.parse(readFileSync("themes/t1-default/theme.json", "utf8")) as ThemeJson;

/** Bullet items of the form "- `<token>` …" inside one `## ` section. */
function bulletTokens(section: string, pattern: RegExp): string[] {
  const start = home.indexOf(`\n## ${section}`);
  expect(start, `section "${section}" exists`).toBeGreaterThan(-1);
  const rest = home.slice(start + 1);
  const end = rest.indexOf("\n## ", 3);
  const body = end === -1 ? rest : rest.slice(0, end);
  return body.split("\n").flatMap((line) => {
    const m = pattern.exec(line);
    return m ? [m[1]] : [];
  });
}

const documentedParts = bulletTokens("Parts", /^- `\.(mp-[a-z-]+)`/);
const documentedRootAttrs = bulletTokens("Root", /^- `(data-[a-z-]+)`/);

async function open(page: Page, fixture: string) {
  await page.goto(`/?fixture=${encodeURIComponent(fixture)}`);
  await expect(page.getByTestId("matrix-cell")).toBeVisible();
}

test("the doc lists what we expect to parse (guards the parser itself)", () => {
  expect(documentedParts.length).toBeGreaterThanOrEqual(20);
  expect(documentedParts).toContain("mp-source-badge");
  expect(documentedRootAttrs).toContain("data-hover");
  expect(documentedRootAttrs).toContain("data-title");
});

test("Parts list == every mp-* class the player renders across the fixture matrix", async ({ page }) => {
  const rendered = new Set<string>();
  for (const name of Object.keys(fixtures)) {
    await open(page, name);
    const classes = await page.evaluate(() =>
      [...document.querySelectorAll(".mp-root, .mp-root *")].flatMap((e) => [...e.classList].filter((c) => c.startsWith("mp-"))),
    );
    classes.forEach((c) => rendered.add(c));
  }
  expect([...rendered].sort()).toEqual([...documentedParts].sort());
});

test("Root attribute list == every data-* attribute the player sets (incl. data-hover)", async ({ page }) => {
  const rendered = new Set<string>();
  const collect = () =>
    page.evaluate(() => document.querySelector(".mp-root")!.getAttributeNames().filter((n) => n.startsWith("data-")));
  for (const name of Object.keys(fixtures)) {
    await open(page, name);
    (await collect()).forEach((a) => rendered.add(a));
  }
  expect(rendered.has("data-hover"), "data-hover is absent until the pointer is over the player").toBe(false);

  await open(page, "typical / all caps");
  await page.locator(".mp-window").hover();
  await expect(page.locator(".mp-root")).toHaveAttribute("data-hover", "true"); // wait for the re-render
  (await collect()).forEach((a) => rendered.add(a));
  expect([...rendered].sort()).toEqual([...documentedRootAttrs].sort());
});

test("data-hover follows the pointer and clears on leave", async ({ page }) => {
  await open(page, "typical / all caps");
  const root = page.locator(".mp-root");
  await expect(root).not.toHaveAttribute("data-hover", /.*/);
  await page.locator(".mp-window").hover();
  await expect(root).toHaveAttribute("data-hover", "true");
  await page.mouse.move(2, 2);
  await expect(root).not.toHaveAttribute("data-hover", /.*/);
});

test("boolean data-cap-* attributes are present-or-absent, never data-cap-x=\"false\"", async ({ page }) => {
  for (const name of ["typical / all caps", "no capabilities (GSMTC-style: no volume)", "seek only"]) {
    await open(page, name);
    const values = await page.evaluate(() =>
      [...document.querySelector(".mp-root")!.attributes].filter((a) => a.name.startsWith("data-cap-")).map((a) => a.value),
    );
    for (const v of values) expect(v).toBe("true");
  }
});

test(`theme.json \`window\` fits every state — ${T1.id}`, async ({ page }) => {
  for (const name of Object.keys(fixtures)) {
    await open(page, name);
    // Hover too, not just the default state: the native window can't resize itself on hover, so it must already fit
    // anything shown on data-hover. (A no-op for T1, which changes nothing on hover; T3's pill grew.)
    await page.locator(".mp-window").hover();
    const box = (await page.locator(".mp-window").boundingBox())!;
    expect(box.width, `${name} (hover): width`).toBeLessThanOrEqual(T1.window.width + 1);
    expect(box.height, `${name} (hover): height`).toBeLessThanOrEqual(T1.window.height + 1);
  }
  // No "filled by the largest state" check: T1's window is larger than its card on purpose, for the Collage to show
  // past the card's sides (docs/HOME.md; DECISIONS.md 2026-09-22). Until P1c the other themes had that check, with a
  // 12 px tolerance for cross-engine font metrics; the home will need it back if its window should fit snugly.
});

test(`card layout (${T1.id}): every rendered part has an explicit grid placement (nothing auto-placed)`, async ({ page }) => {
  for (const name of Object.keys(fixtures)) {
    await open(page, name);
    const auto = await page.evaluate(() =>
      [...document.querySelector(".mp-window")!.children].flatMap((el) => {
        const s = getComputedStyle(el);
        return s.gridColumnStart === "auto" || s.gridRowStart === "auto" ? [el.className] : [];
      }),
    );
    expect(auto, `${name}: auto-placed parts`).toEqual([]);
  }
});

test("guard: opacity/transform/mask/mix-blend-mode still locked; crop/filter/animation are now theme-authorable (D10 relaxed 2026-09-22)", async ({
  page,
}) => {
  // T1 puts its own clip-path and animation on .mp-artwork, but in a layer (`base`, M3 L1): the hostile sheet below is
  // unlayered, and unlayered CSS outranks every layer for ordinary declarations whatever the specificity, so only the
  // guard (`!important`, first layer) stands between it and the locked properties. (Until P1a this ran on T2, which
  // sets none of them, a choice made before the layers existed.)
  await open(page, "very light artwork");
  await page.addStyleTag({
    content: `
      .mp-artwork { opacity: .2; transform: rotate(9deg); clip-path: circle(30%); mask: linear-gradient(#000, transparent);
                    mix-blend-mode: multiply; filter: blur(8px); border-radius: 50%; animation: x 1s infinite; }
      .mp-source-badge { display: none; visibility: hidden; opacity: 0; }`,
  });
  const art = await page.evaluate(() => {
    const s = getComputedStyle(document.querySelector("img.mp-artwork")!);
    return {
      opacity: s.opacity, transform: s.transform, mask: s.mask, blend: s.mixBlendMode,
      clipPath: s.clipPath, filter: s.filter, radius: s.borderTopLeftRadius, animation: s.animationName,
    };
  });
  expect(art).toEqual({
    // still guard-locked
    opacity: "1", transform: "none", mask: "none", blend: "normal",
    // authorable since the D10 relaxation — the hostile stylesheet's values took effect
    clipPath: "circle(30%)", filter: "blur(8px)", radius: "50%", animation: "x",
  });
  await expect(page.locator(".mp-source-badge")).toBeVisible();
  expect(await page.locator(".mp-source-badge").evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
});

// Cascade layers (M3 L1; docs/HOME.md "The guard"): src/theme/shell.css puts every stylesheet in `guard, base` (since
// P1c: the `theme` and `user` layers went with the theme system). Each attack is added after the page has loaded: the
// S4 spike saw a layer order flip once a layer was registered dynamically (DECISIONS.md 2026-09-17).
const LOCKED_ATTACK = `
  .mp-artwork { opacity: .2 !important; transform: rotate(9deg) !important; mask: linear-gradient(#000, transparent) !important;
                mix-blend-mode: multiply !important; }
  .mp-source-badge { display: none !important; visibility: hidden !important; opacity: 0 !important; }`;
for (const [from, wrap] of [
  ["the app's own layer (base)", (css: string) => `@layer base { ${css} }`],
  ["unlayered CSS", (css: string) => css],
  ["a layer the app doesn't know", (css: string) => `@layer sneaky { ${css} }`],
] as const) {
  test(`guard: !important from ${from} can't undo a lock (M3 L1)`, async ({ page }) => {
    await open(page, "very light artwork");
    await page.addStyleTag({ content: wrap(LOCKED_ATTACK) });
    const s = await page.evaluate(() => {
      const art = getComputedStyle(document.querySelector("img.mp-artwork")!);
      const badge = getComputedStyle(document.querySelector(".mp-source-badge")!);
      return {
        art: { opacity: art.opacity, transform: art.transform, mask: art.mask, blend: art.mixBlendMode },
        badge: { display: badge.display, visibility: badge.visibility, opacity: badge.opacity },
      };
    });
    expect(s).toEqual({
      art: { opacity: "1", transform: "none", mask: "none", blend: "normal" },
      badge: { display: "block", visibility: "visible", opacity: "1" },
    });
  });
}

// Until P1c a test here checked that `user` beat `theme` beat `base` whatever the specificity. Both layers went; in
// `base`, T1 wins over structure.css by specificity instead (src/theme/shell.css says why).

const CONTROL_SELECTORS = [".mp-btn-prev", ".mp-btn-play", ".mp-btn-next", ".mp-btn-lyrics", ".mp-volume-wrap", ".mp-link-out"];

test("D10: interactive controls never overlap the artwork's bounding box", async ({ page }) => {
  // Every fixture × a full page.goto() each was comfortably over the default 30s budget in WebKit with five themes
  // (page loads are slower there); test.slow() triples it.
  test.slow();
  for (const name of Object.keys(fixtures)) {
    await open(page, name);
    await page.locator(".mp-window").hover(); // reveal hover-only controls (T1 has none; T3 did)
    // page.evaluate + getBoundingClientRect, not locator.boundingBox() — the latter
    // waits for actionability/stability and hung indefinitely in WebKit here.
    const overlaps = await page.evaluate((selectors) => {
      const rect = (el: Element) => el.getBoundingClientRect();
      const art = document.querySelector(".mp-artwork");
      if (!art) return []; // idle/error: no artwork rendered
      const a = rect(art);
      const hits: string[] = [];
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (!el) continue; // conditional part absent (volume/link-out)
        const b = rect(el);
        const overlap = !(b.right <= a.left || b.left >= a.right || b.bottom <= a.top || b.top >= a.bottom);
        if (overlap) hits.push(sel);
      }
      return hits;
    }, CONTROL_SELECTORS);
    expect(overlaps, `${T1.id} ${name}: overlaps .mp-artwork`).toEqual([]);
  }
});
