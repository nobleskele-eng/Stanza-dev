import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { CORNER_ANIMATIONS, OPTIONAL_ANIMATIONS, REQUIRED_ANIMATIONS, type AnimationName, type Skin } from "../src/companion/skin";

// Every skin folder, read like the theme specs read theme.json (Playwright's loader won't import JSON without an
// import attribute). companion.test.ts checks that the registry bundles exactly these.
const SKINS: Record<string, Skin> = Object.fromEntries(
  readdirSync(new URL("../companions/", import.meta.url)).map((id) => [id, JSON.parse(readFileSync(new URL(`../companions/${id}/companion.json`, import.meta.url), "utf8"))]),
);

/** Every animation a skin has: the required ones, then any corner poses (C3c). */
const animationsOf = (skin: Skin): AnimationName[] => [...REQUIRED_ANIMATIONS, ...OPTIONAL_ANIMATIONS.filter((a) => skin.animations[a])];

// The dev-only Companion lab (PLAN.md §5 M2 C1). Frames must come from JS timers: in the real transparent
// window any running CSS/WAAPI animation costs ~2% of a core (C0 spike, docs/DECISIONS.md 2026-10-17).

const sprite = (anim: string, backdrop = "light", palette = "default", skin = "test-dummy") =>
  `[data-lab-skin="${skin}"][data-lab-palette="${palette}"] [data-lab-anim="${anim}"][data-lab-backdrop="${backdrop}"] [data-lab-sprite] svg`;
const pathsOf = (page: Page, selector: string) =>
  page.evaluate((s) => [...document.querySelector(s)!.querySelectorAll("path")].map((p) => p.getAttribute("d")).join("|"), selector);

test("every skin × palette × animation renders, with no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/?lab=companion");
  await page.locator(sprite("idle")).waitFor();
  for (const skin of Object.values(SKINS))
    for (const palette of Object.keys(skin.palettes))
      for (const anim of animationsOf(skin))
        for (const backdrop of ["light", "dark"])
          expect(await page.locator(sprite(anim, backdrop, palette, skin.id)).locator("path").count(), `${skin.id}/${palette}/${anim}/${backdrop}`).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

// The wardrobe (D2b): every species in every accessory it can wear, every animation's frames on both backdrops.
const accessoriesOf = (skin: Skin) => Object.entries(skin.accessories ?? {});

test("the wardrobe: every accessory shows on every frame it's rigged for, in its own colours, with no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/?lab=companion&pause&wardrobe");
  await page.locator("[data-lab-wardrobe]").waitFor();
  let checked = 0;
  for (const skin of Object.values(SKINS))
    for (const [id, acc] of accessoriesOf(skin)) {
      const section = page.locator(`[data-lab-wardrobe] [data-lab-skin="${skin.id}"][data-lab-accessory="${id}"]`);
      for (const anim of animationsOf(skin))
        for (const backdrop of ["light", "dark"]) {
          const frames = section.locator(`[data-lab-frames="${backdrop}"] [data-lab-anim="${anim}"] svg`);
          const rig = skin.animations[anim]!.rig?.[acc.mount] ?? [];
          await expect(frames, `${skin.id}+${id}/${anim}`).toHaveCount(skin.animations[anim]!.frames.length);
          for (let f = 0; f < rig.length; f++) {
            if (!rig[f]) continue;
            // Its first colour is drawn, filled from the accessory, not the palette.
            const fill = await frames.nth(f).locator("path.mp-pet-a1").evaluateAll((ps) => ps.map((p) => getComputedStyle(p).fill));
            expect(fill, `${skin.id}+${id}/${anim}[${f}]`).toEqual([`rgb(${rgb(acc.colours[0]).split(",").join(", ")})`]);
            checked++;
          }
        }
    }
  expect(checked, "every bundled species rigs every frame").toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("?wear dresses the live creatures too; the default page wears nothing", async ({ page }) => {
  await page.goto("/?lab=companion&live&wear=beanie");
  const live = page.locator("[data-lab-live] svg");
  await expect(live.first()).toBeVisible();
  // Every species has a beanie; the test dummy has no accessories and stays bare.
  for (const id of ["pilcrow", "bookworm", "cassette"])
    await expect(page.locator(`[data-lab-live-skin="${id}"] svg path.mp-pet-a1`), id).toHaveCount(1);
  await expect(page.locator(`[data-lab-live-skin="test-dummy"] svg path[class^="mp-pet-a"]`)).toHaveCount(0);
  await page.goto("/?lab=companion&live");
  await expect(live.first()).toBeVisible();
  await expect(page.locator(`[data-lab-live] svg path[class^="mp-pet-a"]`)).toHaveCount(0);
});

test("frames advance from JS timers, and nothing on the page is a running CSS/WAAPI animation", async ({ page }) => {
  await page.goto("/?lab=companion");
  const walk = sprite("walk");
  await page.locator(walk).waitFor();
  const first = await pathsOf(page, walk);
  await expect.poll(() => pathsOf(page, walk), { timeout: 2000 }).not.toBe(first);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("a non-looping animation stops on its last frame; ?pause holds every animation on its first", async ({ page }) => {
  await page.goto("/?lab=companion");
  const wake = sprite("wake");
  await page.locator(wake).waitFor();
  await page.waitForTimeout(1500); // wake: 3 frames at 4 fps, then it stops
  const settled = await pathsOf(page, wake);
  await page.waitForTimeout(800);
  expect(await pathsOf(page, wake)).toBe(settled);

  await page.goto("/?lab=companion&pause");
  await page.locator(sprite("walk")).waitFor();
  const before = await pathsOf(page, sprite("walk"));
  await page.waitForTimeout(1000);
  expect(await pathsOf(page, sprite("walk"))).toBe(before);
});

/** Colour runs (device px) of a PNG and the distinct colours in it; runs only within the top-left `crop` px square. */
async function analyse(page: Page, png: Buffer, crop?: number) {
  return page.evaluate(
    async ([b64, crop]) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const ctx = Object.assign(document.createElement("canvas"), { width: bmp.width, height: bmp.height }).getContext("2d")!;
      ctx.drawImage(bmp, 0, 0);
      const { data, width, height } = ctx.getImageData(0, 0, bmp.width, bmp.height);
      const key = (i: number) => `${data[i]},${data[i + 1]},${data[i + 2]}`;
      const colours = new Set<string>();
      for (let i = 0; i < width * height; i++) colours.add(key(i * 4));
      const w = Math.min(width, crop ?? width);
      const h = Math.min(height, crop ?? height);
      const runs: number[] = [];
      for (let y = 0; y < h; y++) {
        let run = 1;
        for (let x = 1; x <= w; x++) {
          if (x < w && key((y * width + x) * 4) === key((y * width + x - 1) * 4)) run++;
          else {
            runs.push(run);
            run = 1;
          }
        }
      }
      return { width, colours: [...colours], runs };
    },
    [png.toString("base64"), crop ?? null] as const,
  );
}
const rgb = (hex: string) => `${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)}`;

for (const dpr of [1, 1.25, 1.5, 2]) {
  test.describe(`at ${dpr * 100}% scaling`, () => {
    test.use({ deviceScaleFactor: dpr });
    test(`real-size sprites of every skin are crisp: only the palette and the backdrop, every art pixel ${Math.round(2 * dpr)} device px`, async ({ page }) => {
      // One screenshot per skin and animation: ~18 s alone in WebKit at 150 %, over the default 30 s under a full run's
      // load (timed out twice, M3 L4a; the same 17.5 s on the code before it, so not a slowdown: DECISIONS.md).
      test.setTimeout(90_000);
      await page.goto("/?lab=companion&pause");
      await page.locator(sprite("react")).waitFor();
      const k = Math.round(2 * dpr);
      for (const skin of Object.values(SKINS)) {
        const allowed = new Set([...skin.palettes.default.map(rgb), rgb("#f2f0ea")]);
        for (const anim of animationsOf(skin)) {
          const what = `${skin.id}/${anim}`;
          const svg = page.locator(sprite(anim, "light", "default", skin.id));
          await svg.scrollIntoViewIfNeeded();
          const box = (await svg.boundingBox())!;
          // The layout box is on the 4 px grid (pixel.ts), so its stored size is exact and whole device px.
          expect(box.width % 4, `${what}: box ${box.width} px is off the layout grid`).toBe(0);
          expect(box.width * dpr, `${what}: box ${box.width} px is not whole device px`).toBe(Math.round(box.width * dpr));
          // The whole box has nothing blended, including the spare transparent strip on the right and bottom. The art
          // at its top-left is exactly grid × k device px, every colour run a whole number of art pixels.
          const a = await analyse(page, await svg.screenshot({ animations: "disabled" }), skin.grid * k);
          expect(a.width, `${what}: box in device px`).toBe(Math.round(box.width * dpr));
          expect(a.colours.filter((c) => !allowed.has(c)), `${what}: blended colours`).toEqual([]);
          expect(a.runs.filter((r) => r % k !== 0), `${what}: runs not a multiple of ${k}`).toEqual([]);
        }
      }
    });

    test(`dressed sprites are crisp too: only the palette, the accessory's colours and the backdrop, every art pixel ${4 * dpr} device px`, async ({ page }) => {
      test.setTimeout(120_000); // 156 screenshots: ~16 s in Chromium, over 30 s in WebKit
      await page.goto("/?lab=companion&pause&wardrobe");
      await page.locator("[data-lab-wardrobe]").waitFor();
      const k = 4 * dpr; // the wardrobe's strips draw 4 CSS px per art pixel
      for (const skin of Object.values(SKINS))
        for (const [id, acc] of accessoriesOf(skin)) {
          const allowed = new Set([...skin.palettes.default.map(rgb), ...acc.colours.map(rgb), rgb("#f2f0ea")]);
          // Each animation's first frame: every pose a hat takes, turned and flipped.
          for (const anim of animationsOf(skin)) {
            const what = `${skin.id}+${id}/${anim}`;
            const svg = page.locator(`[data-lab-skin="${skin.id}"][data-lab-accessory="${id}"] [data-lab-frames="light"] [data-lab-anim="${anim}"] svg`).first();
            await svg.scrollIntoViewIfNeeded();
            const a = await analyse(page, await svg.screenshot({ animations: "disabled" }), skin.grid * k);
            expect(a.colours.filter((c) => !allowed.has(c)), `${what}: blended colours`).toEqual([]);
            expect(a.runs.filter((r) => r % k !== 0), `${what}: runs not a multiple of ${k}`).toEqual([]);
          }
        }
    });

    test("the in-context scenes place every pose on whole device px", async ({ page }) => {
      await page.goto("/?lab=companion&pause");
      for (const id of Object.keys(SKINS)) {
        const poses = page.locator(`[data-lab-scenes] [data-lab-skin="${id}"] [data-lab-scene="light"] [data-lab-pose]`);
        // Five poses round the card, and each corner pose the skin has (C3c).
        await expect(poses).toHaveCount(5 + CORNER_ANIMATIONS.filter((a) => SKINS[id].animations[a]).length);
        const offsets = await poses.evaluateAll((els) =>
          els.map((el) => {
            const m = new DOMMatrix(getComputedStyle(el).transform);
            return [el.getAttribute("data-lab-pose"), m.e * devicePixelRatio, m.f * devicePixelRatio] as const;
          }),
        );
        for (const [pose, x, y] of offsets) {
          expect(Math.abs(x - Math.round(x)), `${id}/${pose}: x ${x} device px`).toBeLessThan(1e-3); // computed lengths are 32-bit floats
          expect(Math.abs(y - Math.round(y)), `${id}/${pose}: y ${y} device px`).toBeLessThan(1e-3); // computed lengths are 32-bit floats
        }
      }
    });
  });
}
