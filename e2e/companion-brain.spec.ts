import { expect, test } from "@playwright/test";
import {
  BUDGET_MS_PER_MINUTE,
  COARSE,
  COUNT,
  QUIET,
  SHELF,
  SKINS,
  aroundPets,
  busiestMinute,
  changes,
  control,
  dropOnShelf,
  expectAround,
  expectOnEdge,
  open,
  run,
  states,
} from "./lab";

// The companion's brain running in the Companion lab's live cards (M2 C2), on Playwright's fake clock. It counts the
// DOM's visible changes (one per React commit), which is what costs CPU in the transparent window (C0 spike). The
// helpers are shared with companion-hearing.spec.ts (lab.ts).

test("while music plays, every creature stays on its edge and within the change budget", async ({ page, browserName }) => {
  // What's counted is React's commits, which don't depend on the engine, and brain.test.ts simulates whole hours.
  // WebKit's slower DevTools round trips make this time-lapse take ~2 min there, so it runs in Chromium only.
  test.skip(browserName === "webkit", "engine-independent time-lapse; Chromium covers it");
  test.setTimeout(180_000);
  await open(page);
  const seen = new Set<string>();
  await run(page, 150_000, COUNT, async () => {
    await expectOnEdge(page);
    for (const s of await states(page)) seen.add(s!);
  });
  for (const [id, times] of Object.entries(await changes(page))) {
    expect(times.length, `${id}: alive`).toBeGreaterThan(20);
    expect(busiestMinute(times), `${id}: busiest minute`).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
  }
  expect([...seen]).toEqual(expect.arrayContaining(["idle", "walk", "sit"]));
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("pausing: asleep a few seconds later, a few sleepy loops, then no changes at all", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await run(page, 30_000, COARSE);
  await control(page, "pause");
  await run(page, 2500, COUNT);
  expect(await states(page), "a quick pause doesn't send them to sleep").not.toContain("sleep");
  await run(page, 1000, COUNT);
  expect(await states(page)).toEqual(SKINS.map(() => "sleep"));
  await run(page, 40_000, COARSE); // the sleep loops play out (3 × 8 s at most)
  const before = await changes(page);
  await run(page, 5 * 60_000, QUIET);
  const after = await changes(page);
  for (const id of Object.keys(after)) expect(after[id].length - before[id].length, `${id}: changes while asleep`).toBe(0);
  await expectOnEdge(page);
});

test("play wakes them; a new track makes them react; stop sends them to sleep", async ({ page }) => {
  await open(page);
  await run(page, 5000, COARSE);
  await control(page, "next track");
  await run(page, 100, COUNT);
  expect(await states(page)).toEqual(SKINS.map(() => "react"));
  await control(page, "stop");
  await run(page, 3500, COUNT);
  expect(await states(page)).toEqual(SKINS.map(() => "sleep"));
  await control(page, "next track"); // a new track while asleep: no reaction
  await run(page, 100, COUNT);
  expect(await states(page)).toEqual(SKINS.map(() => "sleep"));
  await control(page, "play");
  await run(page, 100, COUNT);
  expect(await states(page)).toEqual(SKINS.map(() => "wake"));
  await run(page, 3000, COUNT);
  expect(await states(page)).toEqual(SKINS.map(() => "idle"));
  await expectOnEdge(page);
});

test("under reduced motion they hold still poses and never change on their own", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await run(page, 5 * 60_000, QUIET);
  for (const [id, times] of Object.entries(await changes(page))) expect(times, `${id}: changes`).toEqual([]);
  for (const s of await states(page)) expect(["sit", "idle"]).toContain(s);
  await control(page, "next track");
  await run(page, 1000, COUNT);
  for (const [id, times] of Object.entries(await changes(page))) expect(times, `${id}: reacted under reduced motion`).toEqual([]);
  await control(page, "pause");
  await run(page, 3500, COUNT);
  expect(await states(page)).toEqual(SKINS.map(() => "sleep"));
  for (const [id, times] of Object.entries(await changes(page))) expect(times.length, `${id}: one change, to sleep`).toBe(1);
  await expectOnEdge(page);
});

test("around the card: they turn corners, climb the sides and hang under the bottom, touching the card", async ({ page, browserName }) => {
  // Like the budget time-lapse above: engine-independent (placement is the brain's arithmetic, checked against the
  // drawn pixels here); the lab spec checks the same placement's crispness in both engines.
  test.skip(browserName === "webkit", "engine-independent time-lapse; Chromium covers it");
  test.setTimeout(180_000);
  await open(page, "around");
  const seen = new Set<string>();
  // Until each surface has been visited, checking every 2 s. With the lab's seeds the last first visit comes at ~11 min
  // (simulated, 2026-10-29); a pet wanders back to the corner it last used, so one side can take a while.
  const ALL = ["bottom/hang", "left/climb", "right/climb", "top/"];
  for (let t = 0; t < 20 * 60_000 && seen.size < ALL.length; t += COARSE) {
    await run(page, COARSE, COARSE);
    await expectOnEdge(page, "around");
    for (const p of await expectAround(page)) seen.add(`${p.surface}/${p.surface === "top" ? "" : p.state}`);
  }
  expect([...seen].sort()).toEqual(ALL);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("pausing while off the top: it holds where it is without a single change, and carries on with the music", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "engine-independent time-lapse; Chromium covers it");
  test.setTimeout(180_000);
  await open(page, "around");
  let off: { id: string; surface: string }[] = [];
  for (let t = 0; t < 40 * 60_000 && !off.length; t += COARSE) {
    await run(page, COARSE, COARSE);
    off = (await aroundPets(page)).filter((p) => p.surface !== "top").map(({ id, surface }) => ({ id, surface }));
  }
  expect(off.length, "one of them left the top").toBeGreaterThan(0);
  await control(page, "pause");
  await run(page, 1000, COUNT); // the one change into its rest frame, if it was mid-step
  const before = await changes(page);
  await run(page, 5 * 60_000, QUIET);
  const after = await changes(page);
  const now = await aroundPets(page);
  for (const { id, surface } of off) {
    expect(after[id].length - before[id].length, `${id}: changes while paused on ${surface}`).toBe(0);
    expect(now.find((p) => p.id === id)!.surface, `${id}: still on ${surface}`).toBe(surface);
  }
  await expectAround(page);
  await control(page, "play");
  await run(page, 60_000, COARSE);
  const resumed = await changes(page);
  for (const { id } of off) expect(resumed[id].length - after[id].length, `${id}: moving again`).toBeGreaterThan(0);
});

test("with a shelf (C5a): they live on it, on its line and over no part, and leave and come back only by its door", async ({ page, browserName }) => {
  // How often each one finds the shelf on its own is up to its travels round the card (about every 45 simulated
  // minutes in the lab's card, 2026-11-01); the unit tests check every skin's way on and off it over hours. Here they
  // start on it, dropped there, and the time-lapse checks every 2 s until one has left and come back.
  test.skip(browserName === "webkit", "engine-independent time-lapse; Chromium covers it");
  test.setTimeout(240_000);
  await open(page, "shelf");
  for (const s of SKINS) await dropOnShelf(page, s.id);
  await run(page, 3000, COUNT);
  const start = await aroundPets(page, "shelf");
  expect(Object.fromEntries(start.map((p) => [p.id, p.surface])), "all on the shelf").toEqual(Object.fromEntries(SKINS.map((s) => [s.id, "shelf"])));
  const last = new Map(start.map((p) => [p.id, p.surface]));
  const moves = new Set<string>();
  const states = new Set<string>();
  for (let t = 0; t < 40 * 60_000 && !(moves.has("left>shelf") && states.has("walk")); t += COARSE) {
    await run(page, COARSE, COARSE);
    await expectOnEdge(page, "shelf");
    await expectOnEdge(page, "shelf", "shelf", SHELF);
    for (const p of await expectAround(page, "shelf")) {
      if (p.surface === "shelf") states.add(p.state);
      const before = last.get(p.id)!;
      if (before !== p.surface && (before === "shelf" || p.surface === "shelf")) moves.add(`${before}>${p.surface}`);
      last.set(p.id, p.surface);
    }
  }
  expect([...moves].sort(), "on and off only by the door, on the left side").toEqual(["left>shelf", "shelf>left"]);
  expect([...states], "it walks on the shelf").toContain("walk");
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
