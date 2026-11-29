import { expect, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import type { Skin } from "../src/companion/skin";

// The Companion lab's live cards on Playwright's fake clock (M2 C2): opening a section, moving time, counting the DOM's
// visible changes (one per React commit, which is what costs CPU in the transparent window, C0 spike), and checking
// where each creature is against the mock card. Shared by companion-brain.spec.ts and companion-hearing.spec.ts.

export const SKINS: Skin[] = readdirSync(new URL("../companions/", import.meta.url)).map((id) =>
  JSON.parse(readFileSync(new URL(`../companions/${id}/companion.json`, import.meta.url), "utf8")),
);
/**
 * The brain's budget (brain.ts `COST_MS`, `BUDGET_MS_PER_MINUTE`), copied so this suite checks it independently: ms of
 * CPU a commit costs by what it changed (the art redrawn in place, the box moved, or both), and the most any minute's
 * commits may spend.
 */
export const COST_MS = { frame: 2.8, move: 6.9, both: 7.6 } as const;
export const BUDGET_MS_PER_MINUTE = 600;
export const EDGE = { left: 56, top: 56, width: 248 }; // the lab's mock card (CompanionLab.tsx)
/** The lab's shelf (CompanionLab.tsx `SHELF_LINE`): from the card's left side, level with the mock badge's foot. */
export const SHELF = { left: 56, top: 192, width: 112 };

/** A section of the lab's live cards. */
export type Section = "live" | "around" | "shelf" | "hearing";

/**
 * Lets React finish what it has queued. React commits through MessageChannel tasks, and Chromium runs DevTools
 * commands ahead of them, so back-to-back clock steps and reads can otherwise see the DOM before React renders.
 * A message posted now queues behind React's; a few hops cover render → effects → render.
 */
export const settle = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 4; i++)
      await new Promise((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = resolve;
        channel.port2.postMessage(0);
      });
  });

/**
 * The lab's live cards: on the top edge (`live`), travelling the whole outline (`around`, C3a), with a shelf
 * (`shelf`, C5a), or with a shelf and the music's level (`hearing`, B2a).
 */
export async function open(page: Page, section: Section = "live") {
  await page.clock.install({ time: 0 });
  await page.goto(`/?lab=companion&${section}`);
  await page.locator(`[data-lab-${section}] .mp-companion`).first().waitFor();
  // From here on, time moves only when the test moves it: at 1 s, or just after now if the dev server was slow to load
  // the page (it can be, right after an edit: pausing in the past throws, DECISIONS.md C5a).
  await page.clock.pauseAt(Math.max(1000, (await page.evaluate(() => Date.now())) + 100));
  await settle(page);
  // One record per mutation batch: React commits a pose change as one batch. Its cost is by what it changed: the pet's
  // own box (its inline transform: a move), the art inside it (a redraw), or both. With it, the state it shows then.
  await page.evaluate(
    ([section, cost]) => {
      const w = window as unknown as { petChanges: Record<string, Change[]> };
      w.petChanges = {};
      for (const card of document.querySelectorAll(`[data-lab-${section}-skin]`)) {
        const id = card.getAttribute(`data-lab-${section}-skin`)!;
        const pet = card.querySelector(".mp-companion")!;
        w.petChanges[id] = [];
        new MutationObserver((records) => {
          const moved = records.some((r) => r.target === pet && r.attributeName === "style");
          const redrawn = records.some((r) => r.target !== pet);
          const ms = moved && redrawn ? cost.both : moved ? cost.move : redrawn ? cost.frame : 0;
          w.petChanges[id].push({ t: performance.now(), ms, state: pet.getAttribute("data-pet-state") ?? "" });
        }).observe(pet, { attributes: true, childList: true, subtree: true });
      }
    },
    [section, COST_MS] as const,
  );
}

/**
 * Advances the fake clock, letting React render between steps. COUNT steps are shorter than any frame (every skin's
 * frames last ≥ 160 ms), so each change gets its own commit and is counted. Big steps are only for checking states or
 * that nothing changes at all: the component's timer chain keeps the brain on time across them, but several changes
 * may land in one commit.
 */
export const COUNT = 150;
export const COARSE = 2000;
/** For checking that nothing changes at all: any change still shows, even if several land in one commit. */
export const QUIET = 30_000;
export async function run(page: Page, ms: number, step: number, each?: () => Promise<void>) {
  for (let t = 0; t < ms; t += step) {
    await page.clock.runFor(Math.min(step, ms - t));
    await settle(page);
    if (each && Math.floor((t + step) / 2000) > Math.floor(t / 2000)) await each();
  }
}

/** One commit of a creature's pose: when (the fake clock), what it cost (`COST_MS`), and the state it shows. */
export interface Change {
  t: number;
  ms: number;
  state: string;
}
export const changes = (page: Page) => page.evaluate(() => (window as unknown as { petChanges: Record<string, Change[]> }).petChanges);
export const states = (page: Page, section: Section = "live") =>
  page.$$eval(`[data-lab-${section}] .mp-companion`, (els) => els.map((e) => e.getAttribute("data-pet-state")));
/** A click as a DOM event: Playwright's own click waits for animation frames, which the paused clock holds. */
export async function control(page: Page, name: string) {
  await page.locator(`[data-lab-control="${name}"]`).dispatchEvent("click");
  await settle(page);
}

/**
 * The most CPU the commits spent in any window of a minute less one COUNT step, ms. A commit's time is when React made
 * it, which on the fake clock is right after the brain's timer or only at the end of `run`'s step (`settle`): up to a
 * step after the brain's own time. So commits less than a minute less a step apart were less than a minute apart in
 * the brain. A full minute read 602 ms (2026-11-23, and again when diagnosed): its commits spanned 59.991 s. One step
 * shorter, the same run read 596.4 ms (DECISIONS.md, 2026-11-28).
 */
export function busiestMinute(changes: readonly { t: number; ms: number }[]): number {
  const window = 60_000 - COUNT;
  let most = 0;
  let sum = 0;
  for (let i = 0, j = 0; i < changes.length; i++) {
    sum += changes[i].ms;
    while (changes[i].t - changes[j].t >= window) sum -= changes[j++].ms;
    most = Math.max(most, sum);
  }
  return Math.round(most * 1e6) / 1e6; // a running sum of decimal costs drifts (brain.test.ts)
}

/** Every live creature on `surface` rests its anchor pixel on `edge` (the card's top, or the lab's shelf), within its length. */
export async function expectOnEdge(page: Page, section: Section = "live", surface = "top", edge = EDGE) {
  const pets = await page.$$eval(
    `[data-lab-${section}-skin]`,
    (cards, section) =>
      cards.map((card) => {
        const pet = card.querySelector(".mp-companion")!;
        const m = new DOMMatrix(getComputedStyle(pet).transform);
        return {
          id: card.getAttribute(`data-lab-${section}-skin`)!,
          state: pet.getAttribute("data-pet-state")!,
          surface: pet.getAttribute("data-pet-surface")!,
          left: m.e,
          top: m.f,
          mirrored: !!pet.querySelector("g[transform]"),
          dpr: devicePixelRatio,
        };
      }),
    section,
  );
  for (const p of pets.filter((p) => p.surface === surface)) {
    const skin = SKINS.find((s) => s.id === p.id)!;
    const px = Math.round(2 * p.dpr) / p.dpr;
    const a = skin.animations[p.state as keyof Skin["animations"]].anchor ?? skin.anchor;
    const ax = p.mirrored ? skin.grid - 1 - a.x : a.x;
    const anchorLeft = p.left + ax * px;
    expect(anchorLeft, `${p.id} ${p.state}: anchor left of the ${surface}`).toBeGreaterThanOrEqual(edge.left - 0.01);
    expect(anchorLeft + px, `${p.id} ${p.state}: anchor right of the ${surface}`).toBeLessThanOrEqual(edge.left + edge.width + 0.01);
    expect(p.top + (a.y + 1) * px, `${p.id} ${p.state}: not resting on the ${surface}`).toBeCloseTo(edge.top, 2);
  }
}

/**
 * The creatures travelling the whole outline (C3a), read from what's drawn: each one's art pixels (the SVG's 1-high
 * runs, `M x y h w`, mirrored within the grid when flipped) against its card's box, in the page's CSS px.
 */
export const aroundPets = (page: Page, section: Section = "around") =>
  page.$$eval(
    `[data-lab-${section}-skin]`,
    (scenes, section) =>
      scenes.map((scene) => {
        const card = scene.firstElementChild!.getBoundingClientRect();
        const box = scene.getBoundingClientRect();
        const pet = scene.querySelector(".mp-companion")!;
        const svg = pet.querySelector("svg")!;
        const at = svg.getBoundingClientRect();
        const px = at.width / svg.viewBox.baseVal.width;
        const mirror = /translate\((\d+)/.exec(svg.querySelector("g")!.getAttribute("transform") ?? "");
        const pixels: { left: number; top: number; right: number; bottom: number }[] = [];
        for (const path of svg.querySelectorAll("path"))
          for (const [, xs, ys, ws] of path.getAttribute("d")!.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
            const w = Number(ws);
            const left = at.left + (mirror ? Number(mirror[1]) - Number(xs) - w : Number(xs)) * px;
            const top = at.top + Number(ys) * px;
            pixels.push({ left, top, right: left + w * px, bottom: top + px });
          }
        const rect = (r: DOMRect) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
        return {
          id: scene.getAttribute(`data-lab-${section}-skin`)!,
          state: pet.getAttribute("data-pet-state")!,
          surface: pet.getAttribute("data-pet-surface")!,
          card: rect(card),
          scene: rect(box),
          pixels,
          // The mock card's parts (C5a: nothing on the shelf may cover them).
          parts: [...scene.querySelectorAll("[data-lab-art], [data-lab-bar], [data-lab-badge]")].map((e) => rect(e.getBoundingClientRect())),
        };
      }),
    section,
  );

/**
 * Off the top, the art touches the card from outside: a side from beside it, the bottom from below; and all of it
 * stays in view. Problems are collected and asserted once: Playwright records every expect call as a step, and one per
 * check per pet made a 40-minute time-lapse take over a minute. Returns the pets, for the caller's own records.
 */
export async function expectAround(page: Page, section: Section = "around") {
  const E = 0.01;
  const pets = await aroundPets(page, section);
  const wrong: string[] = [];
  for (const p of pets) {
    const xs = p.pixels;
    const min = (f: (b: (typeof xs)[number]) => number) => Math.min(...xs.map(f));
    const max = (f: (b: (typeof xs)[number]) => number) => Math.max(...xs.map(f));
    const near = (a: number, b: number) => Math.abs(a - b) < E;
    const check = (ok: boolean, what: string) => {
      if (!ok) wrong.push(`${p.id} ${p.state} on ${p.surface}: ${what}`);
    };
    check(min((b) => b.left) >= p.scene.left - E && max((b) => b.right) <= p.scene.right + E && max((b) => b.bottom) <= p.scene.bottom + E, "out of the scene");
    if (p.surface === "top") continue; // expectOnEdge's anchor check
    if (p.surface === "shelf") {
      // expectOnEdge checks it stands on the line; here, that it's on its feet and covers no part.
      check(["idle", "walk", "sit", "sleep", "wake", "react", "land", "nod"].includes(p.state), "not standing");
      const over = (b: (typeof xs)[number], q: (typeof p.parts)[number]) => b.left < q.right - E && b.right > q.left + E && b.top < q.bottom - E && b.bottom > q.top + E;
      check(!xs.some((b) => p.parts.some((q) => over(b, q))), "a pixel over a part");
      continue;
    }
    if (p.surface === "bottom") {
      check(p.state === "hang", "not hanging");
      check(near(min((b) => b.top), p.card.bottom), "not touching the bottom from below");
    } else if (p.state === "over" || p.state === "under") {
      // Rounding a corner (C3c): the skin validator keeps the pose off the card's side of the corner.
      continue;
    } else {
      check(p.state === "climb", "not climbing");
      check(p.surface === "left" ? near(max((b) => b.right), p.card.left) : near(min((b) => b.left), p.card.right), "not touching the side");
      check(min((b) => b.top) >= p.card.top - E && min((b) => b.top) < p.card.bottom, "not level with the side");
    }
  }
  expect(wrong).toEqual([]);
  return pets;
}

/** Picks a shelf card's creature up and lets it go above the shelf, clear of the artwork (companion-pointer.spec.ts checks the fall). */
export async function dropOnShelf(page: Page, id: string, section: Section = "shelf") {
  const at = await page.evaluate(
    ({ id, section }) => {
      const scene = document.querySelector(`[data-lab-${section}-skin="${id}"]`)!;
      const r = scene.querySelector(".mp-companion")!.getBoundingClientRect();
      const s = scene.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, to: { x: s.left + 96, y: s.top + 152 } };
    },
    { id, section },
  );
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 6, at.y - 4, { steps: 3 });
  await settle(page);
  await page.mouse.move(at.to.x, at.to.y, { steps: 4 });
  await settle(page);
  await page.mouse.up();
  await settle(page);
}
