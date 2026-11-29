import { expect, test, type Page } from "@playwright/test";
import { BUDGET_MS_PER_MINUTE, COARSE, COUNT, QUIET, SHELF, SKINS, busiestMinute, changes, control, expectAround, expectOnEdge, open, run, states, type Change } from "./lab";

// The creatures dancing to a beat in the Companion lab (B2, the dance: the owner's picks from its sheet, A with B's nod,
// taking turns, keeping the tempo at the half-beats), on the hearing cards (`?lab=companion&hearing`), loud at first.
// The lab's buttons set a steady beat at the sheet's tempos from the moment they're pressed. brain.test.ts simulates
// hours of it; here the brain runs in React on Playwright's fake clock, read from the DOM.

const NODDERS = SKINS.filter((s) => s.animations.nod).map((s) => s.id);
/** Clock steps short enough to time a commit against the beat: React's commit is recorded up to one step late (lab.ts). */
const FINE = 10;

/** Presses a tempo; the lab's beat starts at the clock's now, which the paused clock holds until the next step. */
async function setTempo(page: Page, label: string): Promise<number> {
  const at = await page.evaluate(() => performance.now());
  await control(page, label);
  return at;
}

/** Commits on a grid of `period` through `at`: recorded at the brain's moment or up to one FINE step after it. */
function offGrid(cs: readonly Change[], from: number, period: number, at: number, keep: (c: Change, prev: Change) => boolean): string[] {
  const off: string[] = [];
  for (let i = 1; i < cs.length; i++) {
    const c = cs[i];
    if (c.t <= from || c.ms === 0 || !keep(c, cs[i - 1])) continue;
    const late = (((c.t - at) % period) + period) % period;
    if (late > FINE + 0.01 && late < period - 0.01) off.push(`${c.state} at ${c.t.toFixed(1)}: ${late.toFixed(1)} ms after a half-beat`);
  }
  return off;
}
const nodding = (c: Change, prev: Change) => c.state === "nod" && prev.state === "nod";
const stepping = (c: Change, prev: Change) => (c.state === "walk" || c.state === "climb") && prev.state === c.state;

test("with a beat the species nod, the test dummy only keeps time; within the budget, on the card, nothing animated in CSS", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "engine-independent time-lapse; Chromium covers it");
  test.setTimeout(240_000);
  await open(page, "hearing");
  await setTempo(page, "110 BPM");
  await expect(page.locator("[data-lab-hearing]")).toHaveAttribute("data-lab-beat", "110");
  await run(page, 150_000, COUNT);
  for (const [id, cs] of Object.entries(await changes(page))) {
    expect(busiestMinute(cs), `${id}: busiest minute`).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
    const nods = cs.filter((c) => c.state === "nod").length;
    if (NODDERS.includes(id)) expect(nods, `${id}: commits nodding`).toBeGreaterThan(10);
    else expect(nods, `${id}: no nod`).toBe(0);
  }
  for (let t = 0; t < 3 * 60_000; t += COARSE) {
    await run(page, COARSE, COARSE);
    await expectOnEdge(page, "hearing");
    await expectOnEdge(page, "hearing", "shelf", SHELF);
    await expectAround(page, "hearing");
  }
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("on the beat, through React: every nod and every step lands on a half-beat of the beat set", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "engine-independent time-lapse; Chromium covers it");
  test.setTimeout(240_000);
  await open(page, "hearing");
  const at = await setTempo(page, "97 BPM");
  const from = await page.evaluate(() => performance.now());
  await run(page, 40_000, FINE);
  const half = 30_000 / 97; // steps on the half-beats at 97 BPM (the beats only above 120)
  let [nods, steps] = [0, 0];
  for (const [id, cs] of Object.entries(await changes(page))) {
    expect(offGrid(cs, from, half, at, nodding), `${id}: nods`).toEqual([]);
    expect(offGrid(cs, from, half, at, stepping), `${id}: steps`).toEqual([]);
    nods += cs.filter((c, i) => i > 0 && c.t > from && nodding(c, cs[i - 1])).length;
    steps += cs.filter((c, i) => i > 0 && c.t > from && stepping(c, cs[i - 1])).length;
  }
  expect(nods, "nods checked").toBeGreaterThan(20);
  expect(steps, "steps checked").toBeGreaterThan(20);
});

test("when the beat gives way to its half-beats they keep its tempo (3a): every nod still on its own half-beats", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "engine-independent time-lapse; Chromium covers it");
  test.setTimeout(240_000);
  await open(page, "hearing");
  await control(page, "medium"); // calmer: more standing, so more dancing
  const at = await setTempo(page, "97 BPM");
  await run(page, 30_000, COUNT);
  await control(page, "half-beats");
  await expect(page.locator("[data-lab-hearing]")).toHaveAttribute("data-lab-beat", "194");
  const from = await page.evaluate(() => performance.now());
  await run(page, 60_000, FINE);
  // Danced at 194 BPM instead (every other beat, above 115), each up would come a quarter of 97's beat after its nod.
  const half = 30_000 / 97;
  let nods = 0;
  for (const [id, cs] of Object.entries(await changes(page))) {
    expect(offGrid(cs, from, half, at, nodding), `${id}: nods`).toEqual([]);
    nods += cs.filter((c, i) => i > 0 && c.t > from && nodding(c, cs[i - 1])).length;
  }
  expect(nods, "nods checked").toBeGreaterThan(20);
});

test("no beat: they stop nodding at once, and don't again", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, "hearing");
  await control(page, "medium");
  await setTempo(page, "110 BPM");
  for (let t = 0; t < 60_000 && !(await states(page, "hearing")).includes("nod"); t += COARSE) await run(page, COARSE, COARSE);
  expect(await states(page, "hearing"), "dancing").toContain("nod");
  await control(page, "no beat");
  await run(page, 100, COUNT);
  expect(await states(page, "hearing"), "at once").not.toContain("nod");
  const before = await changes(page);
  await run(page, 2 * 60_000, COUNT);
  for (const [id, cs] of Object.entries(await changes(page)))
    expect(cs.slice(before[id].length).filter((c) => c.state === "nod"), `${id}: nods after the beat went`).toEqual([]);
});

test("under reduced motion a beat changes nothing", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "hearing");
  await run(page, 30_000, QUIET);
  for (const label of ["97 BPM", "half-beats", "140 BPM", "no beat", "110 BPM"]) {
    await control(page, label);
    await run(page, 5000, COARSE);
  }
  for (const [id, cs] of Object.entries(await changes(page))) expect(cs, `${id}: changes`).toEqual([]);
});
