import { expect, test, type Page } from "@playwright/test";
import {
  BUDGET_MS_PER_MINUTE,
  COARSE,
  COUNT,
  QUIET,
  SHELF,
  SKINS,
  busiestMinute,
  changes,
  control,
  expectAround,
  expectOnEdge,
  open,
  run,
  states,
} from "./lab";

// The creatures hearing the music in the Companion lab (B2a, `?lab=companion&hearing`): the shelf cards, with the
// music's level set by the lab's buttons, loud at first. On Playwright's fake clock, as companion-brain.spec.ts.
// brain.test.ts simulates hours of each level and of a made-up song; here the same brain runs in React, read from the
// DOM: where each creature is on its card, what it's doing, and how often it changes.

const surfaces = (page: Page) =>
  page.$$eval("[data-lab-hearing-skin]", (cards) =>
    Object.fromEntries(cards.map((c) => [c.getAttribute("data-lab-hearing-skin")!, c.querySelector(".mp-companion")!.getAttribute("data-pet-surface")!])),
  );
const everyone = (value: string) => Object.fromEntries(SKINS.map((s) => [s.id, value]));
/** Where each one is, checked against the card (on the top, the shelf's line, or the outline) every 2 s. */
async function checkEvery2s(page: Page, ms: number, each?: () => Promise<boolean | void>) {
  for (let t = 0; t < ms; t += COARSE) {
    await run(page, COARSE, COARSE);
    await expectOnEdge(page, "hearing");
    await expectOnEdge(page, "hearing", "shelf", SHELF);
    await expectAround(page, "hearing");
    if (each && (await each())) return;
  }
}

test("loud: within the change budget, and they roam the whole outline, touching the card", async ({ page, browserName }) => {
  // Engine-independent time-lapses, like companion-brain.spec.ts's: Chromium covers them.
  test.skip(browserName === "webkit", "engine-independent time-lapse; Chromium covers it");
  test.setTimeout(240_000);
  await open(page, "hearing");
  await run(page, 150_000, COUNT);
  for (const [id, times] of Object.entries(await changes(page))) {
    expect(times.length, `${id}: alive`).toBeGreaterThan(20);
    expect(busiestMinute(times), `${id}: busiest minute`).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
  }
  const off = new Map(SKINS.map((s) => [s.id, new Set<string>()]));
  await checkEvery2s(page, 15 * 60_000, async () => {
    for (const [id, surface] of Object.entries(await surfaces(page))) if (surface !== "top" && surface !== "shelf") off.get(id)!.add(surface);
    return [...off.values()].every((s) => s.size >= 2);
  });
  for (const [id, seen] of off) expect(seen.size, `${id}: off the top, on two or more of the sides and the bottom (${[...seen]})`).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("quiet: they head for the shelf and sit there; medium keeps them there; loud, they perk up and go out again", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "engine-independent time-lapse; Chromium covers it");
  test.setTimeout(300_000);
  await open(page, "hearing");
  await run(page, 60_000, COARSE); // a minute of loud music: out and about
  await control(page, "quiet");
  // The slowest trip is the test dummy's from the far side of the card (~4 min after loud music: brain.test.ts).
  await checkEvery2s(page, 6 * 60_000, async () => {
    const at = await surfaces(page);
    return Object.values(at).every((s) => s === "shelf") && (await states(page, "hearing")).every((s) => s === "sit");
  });
  expect(await surfaces(page), "all on the shelf").toEqual(everyone("shelf"));
  expect(await states(page, "hearing"), "all sitting").toEqual(SKINS.map(() => "sit"));
  // Settled: for five minutes nothing but their sit (and its blink).
  await checkEvery2s(page, 5 * 60_000, async () => {
    expect(await surfaces(page)).toEqual(everyone("shelf"));
    expect(await states(page, "hearing")).toEqual(SKINS.map(() => "sit"));
  });
  // Medium keeps each to the floor it's on: the shelf.
  await control(page, "medium");
  await checkEvery2s(page, 3 * 60_000, async () => void expect(await surfaces(page)).toEqual(everyone("shelf")));
  // Rising into loud, each perks up at once (B), and then goes out round the card again.
  await control(page, "loud");
  await run(page, 100, COUNT);
  expect(await states(page, "hearing"), "rising into loud").toEqual(SKINS.map(() => "react"));
  const left = new Set<string>();
  await checkEvery2s(page, 10 * 60_000, async () => {
    for (const [id, s] of Object.entries(await surfaces(page))) if (s !== "shelf") left.add(id);
    return left.size === SKINS.length;
  });
  expect([...left].sort(), "all left the shelf").toEqual(SKINS.map((s) => s.id).sort());
});

test("B: rising into loud they perk up, sit down as it drops to quiet, and don't react again within 20 s", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, "hearing");
  // Medium from the start: calm, on the top, where they began.
  await control(page, "medium");
  await run(page, 30_000, COARSE);
  expect(await surfaces(page)).toEqual(everyone("top"));
  await control(page, "loud");
  await run(page, 100, COUNT);
  expect(await states(page, "hearing"), "rising into loud").toEqual(SKINS.map(() => "react"));
  // Five seconds later, another rise: too soon to notice.
  await control(page, "medium");
  await run(page, 5000, COARSE);
  await control(page, "loud");
  await run(page, 100, COUNT);
  expect(await states(page, "hearing"), "a rise 5 s after the last reaction").not.toContain("react");
  // Twenty seconds after the last one, medium keeping them on the top: dropping to quiet, they all sit down.
  await control(page, "medium");
  await run(page, 20_000, COARSE);
  expect(await surfaces(page)).toEqual(everyone("top"));
  await control(page, "quiet");
  await run(page, 100, COUNT);
  expect(await states(page, "hearing"), "dropping to quiet").toEqual(SKINS.map(() => "sit"));
});

test("muted, they doze off as if the music had stopped, and wake when they can hear it", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, "hearing");
  await control(page, "medium"); // on the top, where they fall asleep
  await run(page, 10_000, COARSE);
  await control(page, "muted");
  await run(page, 2500, COUNT);
  expect(await states(page, "hearing"), "not at once: a moment's mute doesn't send them to sleep").not.toContain("sleep");
  await run(page, 1000, COUNT);
  expect(await states(page, "hearing")).toEqual(SKINS.map(() => "sleep"));
  await run(page, 40_000, COARSE); // the sleep loops play out (3 × 8 s at most)
  const before = await changes(page);
  await run(page, 5 * 60_000, QUIET);
  const after = await changes(page);
  for (const id of Object.keys(after)) expect(after[id].length - before[id].length, `${id}: changes while muted`).toBe(0);
  await control(page, "quiet");
  await run(page, 100, COUNT);
  expect(await states(page, "hearing"), "hearing it again").toEqual(SKINS.map(() => "wake"));
});

test("under reduced motion the level changes nothing; muted, they fall asleep, one change each", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "hearing");
  await run(page, 60_000, QUIET);
  for (const level of ["medium", "quiet", "loud", "no level", "loud"]) {
    await control(page, level);
    await run(page, 5000, COARSE);
  }
  for (const [id, times] of Object.entries(await changes(page))) expect(times, `${id}: changes`).toEqual([]);
  await control(page, "muted");
  await run(page, 3500, COUNT);
  expect(await states(page, "hearing")).toEqual(SKINS.map(() => "sleep"));
  for (const [id, times] of Object.entries(await changes(page))) expect(times.length, `${id}: one change, to sleep`).toBe(1);
});
