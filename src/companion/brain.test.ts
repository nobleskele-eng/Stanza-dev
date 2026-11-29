import { describe, expect, it } from "vitest";
import type { Loudness } from "../types/player";
import {
  BAR,
  BUDGET_MS_PER_MINUTE,
  COST_MS,
  DROWSY_MS,
  HALF_BEATS_BPM,
  NOD_EVERY_BEAT_BPM,
  STEP_ON_BEATS_BPM,
  FALL_TICK_MS,
  NOTICE_MS,
  SLEEP_LOOPS,
  TEMPERS,
  advance,
  carry,
  changeCost,
  createBrain,
  drop,
  follow,
  nextChangeAt,
  pickUp,
  poke,
  pose,
  setWorld,
  trackChanged,
  type Brain,
  type Landing,
  type Pose,
  type World,
} from "./brain";
import { SKINS } from "./registry";
import { MAX_STEP, frameMs, stepPx, type Skin } from "./skin";

const MINUTE = 60_000;
const playing: World = { playing: true, reducedMotion: false, edge: { length: 160, noSit: [] } };
const paused: World = { ...playing, playing: false };
// In the air the sprite box places it, so its point is part of what's shown (C4a). On a side the art is the same
// whichever way it climbs (place.ts), so there the way it faces isn't shown: B2a turns it round there, unseen.
const key = (p: Pose) =>
  `${p.animation}/${p.frame}/${p.x}/${p.surface === "left" || p.surface === "right" ? "" : p.facing}${p.air ? `@${p.air.x},${p.air.y}` : ""}`;

interface Run {
  brain: Brain;
  /** Every visible change: when, the pose it showed, and what it cost (ms, as the brain counts it). */
  changes: { t: number; pose: Pose; ms: number }[];
}

const shown = (p: Pose) => ({ mode: p.animation, frame: p.frame, surface: p.surface, x: p.x, facing: p.facing, air: p.air });

/** Runs the brain from `from` to `to` exactly as the component would: one timer for the next due change. */
function run(skin: Skin, world: World, brain: Brain, from: number, to: number): Run {
  let b = brain;
  const changes: Run["changes"] = [];
  let last = pose(b);
  let t = from;
  for (;;) {
    const at = nextChangeAt(b, skin, world);
    if (at === null || at > to) break;
    expect(at, "a due time never goes backwards").toBeGreaterThanOrEqual(t);
    t = at;
    b = advance(b, skin, world, at);
    if (key(pose(b)) !== key(last)) {
      changes.push({ t: at, pose: pose(b), ms: changeCost(skin, shown(last), shown(pose(b))) });
      last = pose(b);
    }
  }
  return { brain: b, changes };
}

/**
 * The most CPU the changes spent in any window of a minute, ms, to the nanosecond: a running sum of thousands of
 * decimal costs drifts (an hour's read 600.0000000000006 where the brain, summing each minute afresh, spent 600).
 */
function busiestMinute(changes: readonly { t: number; ms: number }[]): number {
  let most = 0;
  let sum = 0;
  for (let i = 0, j = 0; i < changes.length; i++) {
    sum += changes[i].ms;
    while (changes[i].t - changes[j].t >= MINUTE) sum -= changes[j++].ms;
    most = Math.max(most, sum);
  }
  return Math.round(most * 1e6) / 1e6;
}

const skins = Object.values(SKINS);

describe("companion brain", () => {
  it("is deterministic for a seed, and different seeds behave differently", () => {
    const skin = SKINS.pilcrow;
    const a = run(skin, playing, createBrain(skin, playing, 0, 7), 0, 10 * MINUTE).changes.map((c) => `${c.t}:${key(c.pose)}`);
    const b = run(skin, playing, createBrain(skin, playing, 0, 7), 0, 10 * MINUTE).changes.map((c) => `${c.t}:${key(c.pose)}`);
    const c = run(skin, playing, createBrain(skin, playing, 0, 8), 0, 10 * MINUTE).changes.map((c) => `${c.t}:${key(c.pose)}`);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  for (const skin of skins) {
    it(`${skin.id}: an hour of music stays within the change budget, on the edge, and does everything`, () => {
      const world: World = { ...playing, edge: { length: 160, noSit: [[40, 60]] } };
      for (const seed of [1, 2, 3]) {
        const { changes } = run(skin, world, createBrain(skin, world, 0, seed), 0, 60 * MINUTE);
        expect(busiestMinute(changes), `seed ${seed}: busiest minute`).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
        const spent = changes.reduce((sum, c) => sum + c.ms, 0);
        expect(spent / 60, `seed ${seed}: ms a minute on average`).toBeLessThan(BUDGET_MS_PER_MINUTE);
        for (const { pose: p } of changes) {
          expect(p.surface, "without an outline it never leaves the top").toBe("top");
          expect(p.x).toBeGreaterThanOrEqual(0);
          expect(p.x).toBeLessThan(160);
          if (p.animation === "sit") expect(p.x < 40 || p.x > 60, `seed ${seed}: sat at ${p.x}, over a part`).toBe(true);
        }
        const seen = new Set(changes.map((c) => c.pose.animation));
        for (const mode of ["idle", "walk", "sit"]) expect(seen, `seed ${seed}`).toContain(mode);
        const facings = new Set(changes.filter((c) => c.pose.animation === "walk").map((c) => c.pose.facing));
        expect(facings.size, `seed ${seed}: walks both ways`).toBe(2);
      }
    });
  }

  it("the budget, not the art, sets the ceiling: a skin that blinks every 100 ms still stays within it", () => {
    const frantic: Skin = JSON.parse(JSON.stringify(SKINS.pilcrow));
    for (const name of ["idle", "sit", "sleep"] as const) frantic.animations[name].durations = frantic.animations[name].frames.map(() => 100);
    const { changes } = run(frantic, playing, createBrain(frantic, playing, 0, 1), 0, 30 * MINUTE);
    const busiest = busiestMinute(changes);
    expect(busiest).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
    expect(busiest, "the budget is what held it back").toBeGreaterThan(BUDGET_MS_PER_MINUTE - 3 * COST_MS.both);
    // In milliseconds (B2), cheap changes go further: a blink is a frame swap, so far more than the old cap of 90 a
    // minute fit when it mostly blinks.
    let most = 0;
    for (let i = 0, j = 0; i < changes.length; i++) {
      while (changes[i].t - changes[j].t >= MINUTE) j++;
      most = Math.max(most, i - j + 1);
    }
    expect(most, "changes in the busiest minute").toBeGreaterThan(150);
  });

  it("counts each change at what its kind costs: a frame swap, a move, or both", () => {
    const skin = SKINS.pilcrow;
    const at = { mode: "idle", frame: 0, surface: "top", x: 40, facing: 1, air: null } as const;
    expect(changeCost(skin, at, at), "nothing visible").toBe(0);
    expect(changeCost(skin, at, { ...at, frame: 1 }), "a blink").toBe(COST_MS.frame);
    expect(changeCost(skin, { ...at, mode: "walk" }, { ...at, mode: "walk", frame: 1, x: 42 }), "a walk frame").toBe(COST_MS.both);
    expect(changeCost(skin, at, { ...at, facing: -1 }), "a turn on the top: its feet are off-centre, so the box moves").toBe(COST_MS.both);
    const side = { ...at, mode: "climb", surface: "left" } as const;
    expect(changeCost(skin, side, { ...side, facing: -1 }), "a turn on a side isn't shown").toBe(0);
    const held = { ...at, mode: "held", air: { x: 10, y: -20 } } as const;
    expect(changeCost(skin, held, { ...held, air: { x: 12, y: -20 } }), "carried a step, the same frame").toBe(COST_MS.move);
  });

  it("walks by the skin's steps: the bookworm inches (head planted, then 4 px)", () => {
    const skin = SKINS.bookworm;
    const { changes } = run(skin, playing, createBrain(skin, playing, 0, 3), 0, 20 * MINUTE);
    const walk = changes.filter((c, i) => c.pose.animation === "walk" && changes[i - 1]?.pose.animation === "walk");
    expect(walk.length).toBeGreaterThan(10);
    for (let i = 0; i < walk.length; i++) {
      const prev = changes[changes.indexOf(walk[i]) - 1].pose;
      const moved = Math.abs(walk[i].pose.x - prev.x);
      // Entering the arch (frame 1) moves nothing; entering the dash (frame 0) moves 4, unless the edge stops it.
      if (walk[i].pose.frame === 1) expect(moved).toBe(0);
      else expect(moved === 4 || walk[i].pose.x === 0 || walk[i].pose.x === 159).toBe(true);
    }
  });

  it("falls asleep a few seconds after the music stops, sleeps a few loops, then holds still", () => {
    for (const skin of skins) {
      const awake = run(skin, playing, createBrain(skin, playing, 0, 5), 0, MINUTE).brain;
      const stopped = setWorld(awake, skin, playing, paused, MINUTE);
      const { changes, brain } = run(skin, paused, stopped, MINUTE, 3 * MINUTE);
      const asleep = changes.find((c) => c.pose.animation === "sleep")!;
      expect(asleep.t, skin.id).toBe(MINUTE + DROWSY_MS);
      const sleepFrames = skin.animations.sleep.frames.length;
      expect(changes.filter((c) => c.t > asleep.t).length, skin.id).toBe(SLEEP_LOOPS * sleepFrames);
      expect(pose(brain).frame, skin.id).toBe(0);
      expect(nextChangeAt(brain, skin, paused), `${skin.id}: still until something happens`).toBeNull();
    }
  });

  it("a short pause doesn't send it to sleep", () => {
    const skin = SKINS.cassette;
    const awake = run(skin, playing, createBrain(skin, playing, 0, 5), 0, MINUTE).brain;
    const b = setWorld(awake, skin, playing, paused, MINUTE);
    const mid = run(skin, paused, b, MINUTE, MINUTE + DROWSY_MS - 1);
    const resumed = setWorld(mid.brain, skin, paused, playing, MINUTE + DROWSY_MS - 1);
    const after = run(skin, playing, resumed, MINUTE + DROWSY_MS - 1, 3 * MINUTE);
    expect([...mid.changes, ...after.changes].some((c) => c.pose.animation === "sleep")).toBe(false);
  });

  it("wakes when the music starts again, then carries on", () => {
    const skin = SKINS.pilcrow;
    const asleep = createBrain(skin, paused, 0, 9);
    const b = setWorld(run(skin, paused, asleep, 0, 5 * MINUTE).brain, skin, paused, playing, 5 * MINUTE);
    expect(pose(b).animation).toBe("wake");
    const { changes } = run(skin, playing, b, 5 * MINUTE, 6 * MINUTE);
    const wakeEnd = changes.findIndex((c) => c.pose.animation !== "wake");
    expect(changes[wakeEnd].pose.animation).toBe("idle");
  });

  it("reacts to a new track while awake, and not while asleep", () => {
    const skin = SKINS.bookworm;
    const awake = run(skin, playing, createBrain(skin, playing, 0, 4), 0, MINUTE).brain;
    const reacting = trackChanged(awake, skin, playing, MINUTE);
    expect(pose(reacting)).toMatchObject({ animation: "react", frame: 0 });
    const { changes } = run(skin, playing, reacting, MINUTE, 2 * MINUTE);
    expect(changes.find((c) => c.pose.animation !== "react")!.pose.animation).toBe("idle");

    const asleep = run(skin, paused, createBrain(skin, paused, 0, 4), 0, MINUTE).brain;
    expect(trackChanged(asleep, skin, paused, MINUTE)).toBe(asleep);
  });

  it("under reduced motion it holds still poses and never changes on its own", () => {
    for (const skin of skins) {
      const world: World = { ...playing, reducedMotion: true, edge: { length: 160, noSit: [] } };
      const b = createBrain(skin, world, 0, 2);
      expect(pose(b)).toMatchObject({ animation: "sit", frame: 0 });
      expect(nextChangeAt(b, skin, world), skin.id).toBeNull();
      expect(trackChanged(b, skin, world, 10)).toBe(b);
      const quiet: World = { ...world, playing: false };
      const stopped = setWorld(b, skin, world, quiet, 1000);
      const { changes, brain } = run(skin, quiet, stopped, 1000, 60 * MINUTE);
      expect(changes.map((c) => key(c.pose)), skin.id).toEqual([`sleep/0/${b.x}/${b.facing}`]);
      expect(nextChangeAt(brain, skin, quiet)).toBeNull();
    }
  });

  it("keeps to a shrinking edge, and stands up where its legs would hang over a part", () => {
    const skin = SKINS.pilcrow;
    const wide: World = { ...playing, reducedMotion: true, edge: { length: 160, noSit: [] } };
    let b = createBrain(skin, wide, 0, 11);
    b = { ...b, x: 150 };
    const narrow: World = { ...wide, edge: { length: 100, noSit: [[90, 99]] } };
    const after = setWorld(b, skin, wide, narrow, 5000);
    expect(pose(after)).toMatchObject({ x: 99, animation: "idle" });
    expect(after.changes.length).toBeGreaterThan(0);
  });
});

describe("companion brain around the card (C3a)", () => {
  // The lab's mock card at 100%: 248 × 88 CSS px at 2 px per art pixel.
  const around: World = { ...playing, edge: { length: 124, noSit: [[20, 40]] }, around: { side: 44, bottom: 124 } };
  const lengths: Record<string, number> = { top: 124, bottom: 124, left: 44, right: 44 };
  /** Where a surface change must happen: the end it leaves and the end it arrives at. */
  const CORNERS: Record<string, [number, number]> = {
    "top>left": [0, 0],
    "top>right": [123, 0],
    "left>bottom": [43, 0],
    "right>bottom": [43, 123],
    "bottom>left": [0, 43],
    "bottom>right": [123, 43],
    "left>top": [0, 0],
    "right>top": [0, 123],
  };

  /** Runs until `when` holds for the pose (or `to`), the way `run` does; null if it never did. */
  function runUntil(skin: Skin, world: World, brain: Brain, to: number, when: (p: Pose) => boolean) {
    let b = brain;
    for (;;) {
      const at = nextChangeAt(b, skin, world);
      if (at === null || at > to) return null;
      b = advance(b, skin, world, at);
      if (when(pose(b))) return { brain: b, t: at };
    }
  }

  for (const skin of skins) {
    it(`${skin.id}: an hour travels the whole outline, within the budget, turning only at corners`, () => {
      const surfaces = new Set<string>();
      for (const seed of [1, 2, 3]) {
        const start = createBrain(skin, around, 0, seed);
        const { changes } = run(skin, around, start, 0, 60 * MINUTE);
        expect(busiestMinute(changes), `seed ${seed}: busiest minute`).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
        let prev = pose(start);
        for (const { pose: p } of changes) {
          surfaces.add(p.surface);
          expect(p.x, `seed ${seed}: ${p.surface} position`).toBeGreaterThanOrEqual(0);
          expect(p.x, `seed ${seed}: ${p.surface} position`).toBeLessThan(lengths[p.surface]);
          // On a side it climbs, or rounds a corner (C3c): over at the top end, under at the bottom end.
          if (p.surface === "left" || p.surface === "right") {
            expect(["climb", "over", "under"]).toContain(p.animation);
            if (p.animation === "over") expect(p.x, "over at the side's top end").toBe(0);
            if (p.animation === "under") expect(p.x, "under at the side's bottom end").toBe(lengths[p.surface] - 1);
          } else if (p.surface === "bottom") expect(p.animation).toBe("hang");
          else expect(["idle", "walk", "sit", "wake", "react"]).toContain(p.animation);
          if (p.surface !== prev.surface) {
            const corner = CORNERS[`${prev.surface}>${p.surface}`];
            expect(corner, `seed ${seed}: ${prev.surface} → ${p.surface} isn't a corner`).toBeDefined();
            expect([prev.x, p.x], `seed ${seed}: ${prev.surface} → ${p.surface}`).toEqual(corner);
          } else if (p.animation === "climb" && prev.animation === "climb") {
            // At most the step for entering this frame (its stride, or none while it clings): never a catch-up jump.
            const most = stepPx("climb", skin.animations.climb, p.frame);
            expect(Math.abs(p.x - prev.x), `seed ${seed}: climbs a frame's step at a time`).toBeLessThanOrEqual(most);
          }
          prev = p;
        }
      }
      expect([...surfaces].sort(), "every surface, across three seeds").toEqual(["bottom", "left", "right", "top"]);
    });
  }

  it("with the music off on a side or under the bottom, it holds still, then carries on when it's back", () => {
    for (const skin of skins) {
      for (const where of ["left", "bottom"] as const) {
        const reached = runUntil(skin, around, createBrain(skin, around, 0, 1), 3 * 60 * MINUTE, (p) =>
          where === "left" ? p.surface === "left" || p.surface === "right" : p.surface === "bottom",
        )!;
        expect(reached, `${skin.id}: reached ${where}`).not.toBeNull();
        const quiet: World = { ...around, playing: false };
        const stopped = setWorld(reached.brain, skin, around, quiet, reached.t + 10);
        expect(pose(stopped), `${skin.id}: in its rest frame`).toMatchObject({ surface: pose(reached.brain).surface, frame: 0 });
        expect(nextChangeAt(stopped, skin, quiet), `${skin.id} ${where}: still, no sleeping off the top`).toBeNull();
        const resumed = setWorld(stopped, skin, quiet, around, reached.t + 20 * MINUTE);
        expect(nextChangeAt(resumed, skin, around), `${skin.id} ${where}: carries on`).not.toBeNull();
      }
    }
  });

  it("off the top it doesn't react to a new track; reduced motion or losing the outline puts it back on the top", () => {
    const skin = SKINS.cassette;
    const reached = runUntil(skin, around, createBrain(skin, around, 0, 2), 3 * 60 * MINUTE, (p) => p.surface === "right")!;
    expect(reached).not.toBeNull();
    expect(trackChanged(reached.brain, skin, around, reached.t + 1)).toBe(reached.brain);

    const reduced: World = { ...around, reducedMotion: true };
    const still = setWorld(reached.brain, skin, around, reduced, reached.t + 1);
    expect(pose(still)).toMatchObject({ surface: "top", x: 123, frame: 0 }); // the right side's top corner
    expect(["sit", "idle"]).toContain(pose(still).animation);
    expect(nextChangeAt(still, skin, reduced)).toBeNull();

    const topOnly: World = { ...around, around: undefined };
    const back = setWorld(reached.brain, skin, around, topOnly, reached.t + 1);
    expect(pose(back)).toMatchObject({ surface: "top", animation: "idle" });
  });

  it("a shrinking side keeps it on the card, and at the new end it rounds the corner", () => {
    const skin = SKINS.pilcrow;
    const reached = runUntil(skin, around, createBrain(skin, around, 0, 3), 3 * 60 * MINUTE, (p) => p.surface === "left" && p.x > 20)!;
    expect(reached).not.toBeNull();
    const short: World = { ...around, around: { side: 10, bottom: 124 } };
    const b = setWorld(reached.brain, skin, around, short, reached.t + 1);
    expect(pose(b)).toMatchObject({ surface: "left", x: 9 });
    const next = runUntil(skin, short, b, reached.t + 10 * MINUTE, (p) => p.surface !== "left")!;
    expect(pose(next.brain).surface).toMatch(/^(bottom|top)$/);
  });
});

describe("companion brain in the pointer's hand (C4a)", () => {
  const around: World = { ...playing, edge: { length: 124, noSit: [] }, around: { side: 44, bottom: 124 } };
  /** Falls straight onto the top at 30, its sprite box 15 art px above the top's line (where place.ts would put it). */
  const onTop: Landing = { surface: "top", x: 30, facing: 1, at: { x: 20, y: -15 }, via: [] };
  /** Awake on the top, idling. */
  const idling = (skin: Skin, world: World) => {
    const b = createBrain(skin, world, 0, 6);
    expect(pose(b).animation).toBe("idle");
    return b;
  };

  it("a click makes it react on the top, once at a time; asleep, it stirs and dozes off again", () => {
    for (const skin of skins) {
      const b = idling(skin, playing);
      const reacting = poke(b, skin, playing, 100);
      expect(pose(reacting), skin.id).toMatchObject({ animation: "react", frame: 0 });
      expect(reacting.changes.length, "a click is a change that always happens").toBe(b.changes.length + 1);
      expect(poke(reacting, skin, playing, 200), "not again mid-reaction").toBe(reacting);
      const after = run(skin, playing, reacting, 100, MINUTE).changes;
      expect(after.find((c) => c.pose.animation !== "react")!.pose.animation, skin.id).toBe("idle");

      const asleep = run(skin, paused, createBrain(skin, paused, 0, 6), 0, 5 * MINUTE).brain;
      expect(nextChangeAt(asleep, skin, paused), "asleep and still").toBeNull();
      const stirred = poke(asleep, skin, paused, 5 * MINUTE);
      expect(pose(stirred).animation, skin.id).toBe("wake");
      const { changes, brain } = run(skin, paused, stirred, 5 * MINUTE, 10 * MINUTE);
      const wakeFrames = skin.animations.wake.frames.length;
      // The whole wake plays (the drowsy timer starts over), then it's back asleep: a few loops, then still.
      expect(changes.slice(0, wakeFrames - 1).every((c) => c.pose.animation === "wake"), skin.id).toBe(true);
      expect(changes[wakeFrames - 1].pose.animation, skin.id).toBe("sleep");
      // The rest of the wake, falling asleep, then the sleep's loops.
      expect(changes.length, skin.id).toBe(wakeFrames - 1 + 1 + SLEEP_LOOPS * skin.animations.sleep.frames.length);
      expect(nextChangeAt(brain, skin, paused)).toBeNull();
    }
  });

  it("a click does nothing under reduced motion, off the top or in the air", () => {
    const skin = SKINS.pilcrow;
    const reduced: World = { ...playing, reducedMotion: true };
    const still = createBrain(skin, reduced, 0, 6);
    expect(poke(still, skin, reduced, 10)).toBe(still);
    const onSide = { ...idling(skin, around), surface: "left" as const, mode: "climb" as const, holding: true };
    expect(poke(onSide, skin, around, 10)).toBe(onSide);
    const held = pickUp(idling(skin, playing), skin, playing, 10, { x: 4, y: -20 });
    expect(poke(held, skin, playing, 20)).toBe(held);
  });

  it("picked up it dangles where it's carried; carrying isn't counted against the budget", () => {
    for (const skin of skins) {
      const b = idling(skin, playing);
      const held = pickUp(b, skin, playing, 100, { x: 10, y: -20 });
      expect(pose(held), skin.id).toMatchObject({ animation: "held", frame: 0, air: { x: 10, y: -20 } });
      expect(held.changes.length).toBe(b.changes.length + 1);
      const carried = carry(held, { x: 40, y: -18 });
      expect(pose(carried).air).toEqual({ x: 40, y: -18 });
      expect(carried.changes, "the pointer's moves aren't its own changes").toBe(held.changes);
      expect(carry(carried, { x: 40, y: -18 }), "the same point is no change at all").toBe(carried);
      expect(carry(b, { x: 1, y: 1 }), "only a held creature is carried").toBe(b);
      // Held for an hour, its dangling stays within the budget.
      const { changes } = run(skin, playing, carried, 100, 60 * MINUTE + 100);
      expect(changes.every((c) => c.pose.animation === "held"), skin.id).toBe(true);
      expect(busiestMinute(changes), skin.id).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
    }
  });

  it("dropped over the top it falls, faster and faster, then lands and carries on", () => {
    for (const skin of skins) {
      for (const world of [playing, paused]) {
        const held = pickUp(idling(skin, playing), skin, world, 100, { x: 20, y: -45 });
        const falling = drop(held, skin, world, 200, onTop);
        expect(pose(falling), skin.id).toMatchObject({ animation: "fall", air: { x: 20, y: -45 } });
        const { changes } = run(skin, world, falling, 200, 200 + MINUTE);
        const fall = changes.filter((c) => c.pose.animation === "fall");
        expect(fall.length, `${skin.id}: 30 art px is a few steps`).toBeGreaterThanOrEqual(3);
        let prev = pose(falling).air!;
        let prevStep = 0;
        for (const [i, c] of fall.entries()) {
          expect(c.t, "one step a tick").toBe(200 + (i + 1) * FALL_TICK_MS);
          const step = c.pose.air!.y - prev.y;
          expect(c.pose.air!.x, "straight down").toBe(20);
          expect(step, "speeding up").toBeGreaterThan(prevStep);
          expect(step).toBeLessThanOrEqual(MAX_STEP);
          [prev, prevStep] = [c.pose.air!, step];
        }
        const landed = changes[fall.length];
        expect(landed.t).toBe(200 + (fall.length + 1) * FALL_TICK_MS);
        expect(landed.pose, skin.id).toMatchObject({ animation: "land", frame: 0, surface: "top", x: 30, facing: 1, air: null });
        // Land plays once; then it's idle with the music on, asleep with it off.
        const rest = changes.find((c) => c.pose.animation !== "land" && c.t > landed.t)!;
        expect(rest.pose.animation, skin.id).toBe(world.playing ? "idle" : "sleep");
      }
    }
  });

  it("dropped over the card it falls down its face, through each turn, and catches the bottom", () => {
    for (const skin of skins) {
      const held = pickUp(idling(skin, around), skin, around, 100, { x: 20, y: -5 });
      // Down onto the artwork, along it to its edge, then down to the bottom (the turns place.ts would plan).
      const turns = [
        { x: 20, y: 10 },
        { x: 42, y: 10 },
      ];
      const to: Landing = { surface: "bottom", x: 50, facing: 1, at: { x: 42, y: 44 }, via: turns };
      const { changes } = run(skin, around, drop(held, skin, around, 200, to), 200, 200 + MINUTE);
      const fall = changes.filter((c) => c.pose.animation === "fall").map((c) => c.pose.air!);
      // Each turn is shown exactly, and every step between is along a straight leg.
      const at = turns.map((t) => fall.findIndex((p) => p.x === t.x && p.y === t.y));
      expect(at[0], `${skin.id}: reaches the first turn`).toBeGreaterThan(0);
      expect(at[1], `${skin.id}: then the second`).toBeGreaterThan(at[0]);
      for (const p of fall.slice(0, at[0])) expect(p.x, "the first leg is straight down").toBe(20);
      for (const p of fall.slice(at[0], at[1])) expect(p.y, "the second goes along").toBe(10);
      for (const p of fall.slice(at[1])) expect(p.x, "the last is straight down").toBe(42);
      // After a turn it starts slowly again.
      expect(fall[at[0] + 1].x - fall[at[0]].x, `${skin.id}: slow after the turn`).toBe(2);
      const landed = changes.find((c) => c.pose.animation !== "fall")!;
      expect(landed.pose, skin.id).toMatchObject({ animation: "hang", surface: "bottom", x: 50, air: null });
    }
  });

  it("slid off the card's side by a turn, it grabs that side from the last turn", () => {
    const skin = SKINS.pilcrow;
    const held = pickUp(idling(skin, around), skin, around, 100, { x: 5, y: -5 });
    const to: Landing = { surface: "left", x: 12, facing: -1, at: { x: -15, y: 10 }, via: [{ x: 5, y: 10 }, { x: -12, y: 10 }] };
    const { changes } = run(skin, around, drop(held, skin, around, 200, to), 200, 200 + MINUTE);
    const fall = changes.filter((c) => c.pose.animation === "fall").map((c) => c.pose.air!);
    expect(fall).toContainEqual({ x: 5, y: 10 });
    expect(fall.every((p) => p.x >= -12), "never past the last turn").toBe(true);
    expect(changes.find((c) => c.pose.animation !== "fall")!.pose).toMatchObject({ animation: "climb", surface: "left", x: 12, air: null });
  });

  it("dropped beside a side or under the bottom it grabs on at once, and carries on from there", () => {
    for (const skin of skins) {
      const held = pickUp(idling(skin, around), skin, around, 100, { x: -20, y: 10 });
      const side = drop(held, skin, around, 200, { surface: "left", x: 20, facing: -1, at: { x: -16, y: 8 } });
      expect(pose(side), skin.id).toMatchObject({ animation: "climb", surface: "left", x: 20, facing: -1, frame: 0, air: null });
      expect(side.holding).toBe(true);
      const up = run(skin, around, side, 200, 10 * MINUTE).changes;
      expect(up.find((c) => c.pose.surface !== "left")!.pose, `${skin.id}: climbs back up to the top`).toMatchObject({ surface: "top", x: 0 });

      const under = drop(held, skin, around, 200, { surface: "bottom", x: 90, facing: 1, at: { x: 80, y: 44 } });
      expect(pose(under), skin.id).toMatchObject({ animation: "hang", surface: "bottom", x: 90, air: null });
      expect(nextChangeAt(under, skin, around)).toBeGreaterThan(200);
      // With the music off it holds still there, as it would have got there on its own (C3a).
      const quiet: World = { ...around, playing: false };
      expect(nextChangeAt(drop(pickUp(idling(skin, around), skin, quiet, 100, { x: 80, y: 50 }), skin, quiet, 200, { surface: "bottom", x: 90, facing: 1, at: { x: 80, y: 44 } }), skin, quiet)).toBeNull();
    }
  });

  it("under reduced motion it can still be carried, holding still, and a drop rests it on the top with no fall", () => {
    for (const skin of skins) {
      const reduced: World = { ...around, reducedMotion: true };
      const held = pickUp(createBrain(skin, reduced, 0, 6), skin, reduced, 100, { x: 20, y: -45 });
      expect(nextChangeAt(held, skin, reduced), "no dangling frames").toBeNull();
      const top = drop(held, skin, reduced, 200, onTop);
      expect(pose(top), skin.id).toMatchObject({ surface: "top", x: 30, frame: 0, air: null });
      expect(["sit", "idle"]).toContain(pose(top).animation);
      expect(nextChangeAt(top, skin, reduced)).toBeNull();
      // A side that somehow got through still ends on the top: at its corner.
      const fromSide = drop(held, skin, reduced, 200, { surface: "right", x: 10, facing: -1, at: { x: 124, y: 0 } });
      expect(pose(fromSide)).toMatchObject({ surface: "top", x: 123, air: null });
    }
  });

  it("in the hand, the music and new tracks don't move it; falling, it always finishes", () => {
    const skin = SKINS.cassette;
    const held = pickUp(idling(skin, playing), skin, playing, 100, { x: 20, y: -45 });
    const stopped = setWorld(held, skin, playing, paused, 200);
    expect(pose(stopped)).toMatchObject({ animation: "held", air: { x: 20, y: -45 } });
    expect(trackChanged(stopped, skin, paused, 300)).toBe(stopped);
    const still = run(skin, paused, stopped, 200, 10 * MINUTE).changes;
    expect(still.every((c) => c.pose.animation === "held"), "dangles, doesn't doze off in the hand").toBe(true);
    // Reduced motion turning on mid-fall lands it at once, on the top, in a still pose.
    const falling = drop(held, skin, playing, 400, onTop);
    const reduced: World = { ...playing, reducedMotion: true };
    const landed = setWorld(falling, skin, playing, reduced, 420);
    expect(pose(landed)).toMatchObject({ surface: "top", x: 30, air: null });
    expect(nextChangeAt(landed, skin, reduced)).toBeNull();
    // Losing the outline while it's carried keeps it in the hand.
    const heldAround = pickUp(idling(skin, around), skin, around, 100, { x: -20, y: 10 });
    expect(pose(setWorld(heldAround, skin, around, playing, 200))).toMatchObject({ animation: "held", air: { x: -20, y: 10 } });
  });
});

describe("companion brain with a shelf (C5a)", () => {
  // The lab's shelf card at 100%: 248 × 152 CSS px; the shelf (trimmed beside the mock badge) runs 44 art px from the
  // card's left side, 68 art px down, so its door on the left side is at 67.
  const shelfWorld: World = {
    ...playing,
    edge: { length: 124, noSit: [[20, 40]] },
    around: { side: 76, bottom: 124 },
    shelf: { length: 44, left: 0, doors: ["left"], at: 67 },
  };
  const lengths: Record<string, number> = { top: 124, bottom: 124, left: 76, right: 76, shelf: 44 };
  /** Where a surface change must happen: the end or door it leaves and where it arrives. */
  const MOVES: Record<string, [number, number]> = {
    "top>left": [0, 0],
    "top>right": [123, 0],
    "left>bottom": [75, 0],
    "right>bottom": [75, 123],
    "bottom>left": [0, 75],
    "bottom>right": [123, 75],
    "left>top": [0, 0],
    "right>top": [0, 123],
    "left>shelf": [67, 0],
    "shelf>left": [0, 67],
  };
  const FLOOR = ["idle", "walk", "sit", "wake", "react"];

  function runUntil(skin: Skin, world: World, brain: Brain, to: number, when: (p: Pose) => boolean) {
    let b = brain;
    for (;;) {
      const at = nextChangeAt(b, skin, world);
      if (at === null || at > to) return null;
      b = advance(b, skin, world, at);
      if (when(pose(b))) return { brain: b, t: at };
    }
  }
  const toShelf = (skin: Skin, seed = 1) => runUntil(skin, shelfWorld, createBrain(skin, shelfWorld, 0, seed), 6 * 60 * MINUTE, (p) => p.surface === "shelf");

  for (const skin of skins) {
    it(`${skin.id}: an hour with a shelf, within the budget, on and off it only at its door, living on it as on the top`, () => {
      const surfaces = new Set<string>();
      let walksOnShelf = 0;
      for (const seed of [1, 2, 3]) {
        const start = createBrain(skin, shelfWorld, 0, seed);
        const { changes } = run(skin, shelfWorld, start, 0, 60 * MINUTE);
        expect(busiestMinute(changes), `seed ${seed}: busiest minute`).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
        let prev = pose(start);
        for (const { pose: p } of changes) {
          surfaces.add(p.surface);
          expect(p.x, `seed ${seed}: ${p.surface} position`).toBeGreaterThanOrEqual(0);
          expect(p.x, `seed ${seed}: ${p.surface} position`).toBeLessThan(lengths[p.surface]);
          if (p.surface === "shelf") {
            expect(FLOOR, `seed ${seed}: on the shelf`).toContain(p.animation);
            if (p.animation === "walk") walksOnShelf++;
          }
          if (p.surface !== prev.surface) {
            const move = MOVES[`${prev.surface}>${p.surface}`];
            expect(move, `seed ${seed}: ${prev.surface} → ${p.surface} isn't a corner or a door`).toBeDefined();
            expect([prev.x, p.x], `seed ${seed}: ${prev.surface} → ${p.surface}`).toEqual(move);
          }
          prev = p;
        }
      }
      expect([...surfaces].sort(), "every surface, across three seeds").toEqual(["bottom", "left", "right", "shelf", "top"]);
      expect(walksOnShelf, "it walks on the shelf").toBeGreaterThan(0);
    });
  }

  it("with the music off on the shelf it falls asleep there, and wakes there when it's back", () => {
    for (const skin of skins) {
      const reached = toShelf(skin)!;
      expect(reached, `${skin.id}: reached the shelf`).not.toBeNull();
      const quiet: World = { ...shelfWorld, playing: false };
      let b = setWorld(reached.brain, skin, shelfWorld, quiet, reached.t + 10);
      b = run(skin, quiet, b, reached.t + 10, reached.t + 10 * MINUTE).brain;
      expect(pose(b), `${skin.id}: asleep on the shelf`).toMatchObject({ animation: "sleep", surface: "shelf" });
      expect(nextChangeAt(b, skin, quiet), `${skin.id}: then still`).toBeNull();
      b = setWorld(b, skin, quiet, shelfWorld, reached.t + 20 * MINUTE);
      expect(pose(b), `${skin.id}: waking on the shelf`).toMatchObject({ animation: "wake", surface: "shelf" });
    }
  });

  it("on the shelf a click or a new track makes it react there", () => {
    const skin = SKINS.bookworm;
    const reached = toShelf(skin, 2)!;
    const awake = runUntil(skin, shelfWorld, reached.brain, reached.t + 30 * MINUTE, (p) => p.surface === "shelf" && (p.animation === "idle" || p.animation === "sit"))!;
    expect(awake).not.toBeNull();
    expect(pose(poke(awake.brain, skin, shelfWorld, awake.t + 1))).toMatchObject({ animation: "react", surface: "shelf" });
    expect(pose(trackChanged(awake.brain, skin, shelfWorld, awake.t + 1))).toMatchObject({ animation: "react", surface: "shelf" });
  });

  it("reduced motion, or the shelf going away, puts it on the top straight above where it was", () => {
    const skin = SKINS.cassette;
    const reached = runUntil(skin, shelfWorld, createBrain(skin, shelfWorld, 0, 3), 6 * 60 * MINUTE, (p) => p.surface === "shelf" && p.x > 5)!;
    expect(reached).not.toBeNull();
    const x = pose(reached.brain).x;
    const reduced: World = { ...shelfWorld, reducedMotion: true };
    const still = setWorld(reached.brain, skin, shelfWorld, reduced, reached.t + 1);
    expect(pose(still)).toMatchObject({ surface: "top", x });
    expect(nextChangeAt(still, skin, reduced)).toBeNull();
    const moved: World = { ...shelfWorld, shelf: { ...shelfWorld.shelf!, left: 30 } };
    expect(pose(setWorld(reached.brain, skin, shelfWorld, { ...moved, shelf: undefined }, reached.t + 1))).toMatchObject({ surface: "top" });
    // Straight above: the top's position over the shelf's.
    const shifted = setWorld(reached.brain, skin, shelfWorld, moved, reached.t + 1);
    expect(pose(setWorld(shifted, skin, moved, { ...moved, reducedMotion: true }, reached.t + 2))).toMatchObject({ surface: "top", x: x + 30 });
  });

  it("dropped onto the shelf it falls there, lands, and lives there", () => {
    for (const skin of skins) {
      const b0 = pickUp(createBrain(skin, shelfWorld, 0, 1), skin, shelfWorld, 0, { x: 10, y: 20 });
      const onShelf: Landing = { surface: "shelf", x: 20, facing: 1, at: { x: 10, y: 52 }, via: [] };
      let b = drop(b0, skin, shelfWorld, 0, onShelf);
      expect(pose(b).animation).toBe("fall");
      const landed = runUntil(skin, shelfWorld, b, 10_000, (p) => p.animation === "land")!;
      expect(pose(landed.brain), skin.id).toMatchObject({ surface: "shelf", x: 20, air: null });
      // It lives there until it leaves by the door.
      const off = run(skin, shelfWorld, landed.brain, landed.t, landed.t + 30 * MINUTE).changes.find((c) => c.pose.surface !== "shelf");
      if (off) expect([off.pose.surface, off.pose.x], `${skin.id}: left by the door`).toEqual(["left", 67]);
    }
  });

  it("a shelf with its door on the right is reached from the right side, at its far end", () => {
    const skin = SKINS.pilcrow;
    const right: World = { ...shelfWorld, shelf: { length: 44, left: 80, doors: ["right"], at: 67 } };
    const moves = new Set<string>();
    for (const seed of [1, 2, 3, 4]) {
      let prev = pose(createBrain(skin, right, 0, seed));
      for (const { pose: p } of run(skin, right, createBrain(skin, right, 0, seed), 0, 60 * MINUTE).changes) {
        if (p.surface !== prev.surface && (p.surface === "shelf" || prev.surface === "shelf")) moves.add(`${prev.surface}@${prev.x}>${p.surface}@${p.x}`);
        prev = p;
      }
    }
    expect([...moves].sort()).toEqual(["right@67>shelf@43", "shelf@43>right@67"]);
  });
});

describe("companion brain round the corners (C3c)", () => {
  const around: World = { ...playing, edge: { length: 124, noSit: [] }, around: { side: 44, bottom: 124 } };
  const species = skins.filter((s) => s.animations.over && s.animations.under);
  const CORNER = ["over", "under"];

  it("every species has both corner poses; the test dummy has none", () => {
    expect(species.map((s) => s.id).sort()).toEqual(["bookworm", "cassette", "pilcrow"]);
    expect(SKINS["test-dummy"].animations.over).toBeUndefined();
  });

  for (const skin of species) {
    it(`${skin.id}: round every corner it goes through its corner pose, once, then on where it was going`, () => {
      let turns = 0;
      let switches = 0;
      let instant = 0;
      for (const seed of [1, 2, 3]) {
        const { changes } = run(skin, around, createBrain(skin, around, 0, seed), 0, 60 * MINUTE);
        expect(busiestMinute(changes), `seed ${seed}: busiest minute`).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
        for (let i = 1; i < changes.length; i++) {
          const [prev, p] = [changes[i - 1].pose, changes[i].pose];
          if (CORNER.includes(prev.animation)) {
            turns++;
            // Shown for its frame, then where it was going: a climb or idle beyond `over`, a hang or climb beyond `under`.
            expect(changes[i].t - changes[i - 1].t, "the corner pose's frame").toBe(frameMs(skin.animations[prev.animation as "over"]!, 0));
            const next = `${p.surface}/${p.animation}`;
            if (prev.animation === "over") expect([`${prev.surface}/climb`, "top/idle"]).toContain(next);
            else expect([`${prev.surface}/climb`, "bottom/hang"]).toContain(next);
          }
          if (p.surface !== prev.surface) {
            switches++;
            if (!CORNER.includes(p.animation) && !CORNER.includes(prev.animation)) instant++;
          }
        }
      }
      expect(turns, "it rounds corners").toBeGreaterThan(5);
      // Only a full budget skips the pose: almost every change of surface goes through one.
      expect(instant, `${instant} of ${switches} changes of surface without a corner pose`).toBeLessThanOrEqual(switches / 10);
    });
  }

  it("the test dummy, without corner poses, switches surfaces at once as before", () => {
    const skin = SKINS["test-dummy"];
    const { changes } = run(skin, around, createBrain(skin, around, 0, 1), 0, 60 * MINUTE);
    expect(changes.some((c) => CORNER.includes(c.pose.animation))).toBe(false);
    expect(new Set(changes.map((c) => c.pose.surface)).size, "it still travels").toBeGreaterThan(1);
  });

  /** Runs until it shows `pose`; returns the brain and when. */
  function untilPose(skin: Skin, world: World, seed: number, pose: string) {
    let b = createBrain(skin, world, 0, seed);
    for (;;) {
      const at = nextChangeAt(b, skin, world);
      if (at === null || at > 6 * 60 * MINUTE) return null;
      b = advance(b, skin, world, at);
      if (pose === pose_(b)) return { brain: b, t: at };
    }
  }
  const pose_ = (b: Brain) => pose(b).animation;

  it("music stopping mid-corner: it gets where it was going, then holds still; reduced motion puts it on the top", () => {
    for (const skin of species)
      for (const corner of ["over", "under"]) {
        const reached = untilPose(skin, around, 1, corner)!;
        expect(reached, `${skin.id} reaches ${corner}`).not.toBeNull();
        const quiet: World = { ...around, playing: false };
        const stopped = setWorld(reached.brain, skin, around, quiet, reached.t + 10);
        expect(CORNER, `${skin.id}: not left mid-corner`).not.toContain(pose(stopped).animation);
        expect(stopped.after).toBeNull();
        if (pose(stopped).surface !== "top") expect(nextChangeAt(stopped, skin, quiet), `${skin.id} ${corner}: then still`).toBeNull();
        const reduced = setWorld(reached.brain, skin, around, { ...around, reducedMotion: true }, reached.t + 10);
        expect(pose(reduced).surface).toBe("top");
        expect(reduced.after).toBeNull();
      }
  });

  it("with a shelf, its door is a corner too: over at the door, in and out", () => {
    const shelfWorld: World = { ...around, around: { side: 76, bottom: 124 }, shelf: { length: 44, left: 0, doors: ["left"], at: 67 } };
    for (const skin of species) {
      const seen = new Set<string>();
      for (const seed of [1, 2, 3, 4]) {
        const { changes } = run(skin, shelfWorld, createBrain(skin, shelfWorld, 0, seed), 0, 60 * MINUTE);
        for (let i = 1; i < changes.length; i++) {
          const [prev, p] = [changes[i - 1].pose, changes[i].pose];
          if (p.surface === "shelf" && prev.surface !== "shelf") seen.add(`in via ${prev.animation}@${prev.x}`);
          if (prev.surface === "shelf" && p.surface !== "shelf") seen.add(`out via ${p.animation}@${p.x}`);
        }
      }
      expect([...seen].sort(), skin.id).toEqual(["in via over@67", "out via over@67"]);
    }
  });

  it("picked up mid-corner it forgets the corner", () => {
    const skin = SKINS.bookworm;
    const reached = untilPose(skin, around, 2, "over")!;
    const held = pickUp(reached.brain, skin, around, reached.t + 1, { x: 10, y: -20 });
    expect(held.after).toBeNull();
    expect(pose(held).animation).toBe("held");
  });
});

describe("companion brain hearing the music (B2a)", () => {
  // The lab's cards at 100%: the mock card (C3a), and the taller one with a shelf whose door is on the left side (C5a).
  const around: World = { ...playing, edge: { length: 124, noSit: [[20, 40]] }, around: { side: 44, bottom: 124 } };
  const shelfWorld: World = { ...around, around: { side: 76, bottom: 124 }, shelf: { length: 44, left: 0, doors: ["left"], at: 67 } };
  const hearing = (world: World, loudness: Loudness): World => ({ ...world, loudness });
  const FLOORS = ["top", "shelf"];
  /** Where a surface change must happen on the shelf card: the end or door it leaves and where it arrives (C5a). */
  const MOVES: Record<string, [number, number]> = {
    "top>left": [0, 0],
    "top>right": [123, 0],
    "left>bottom": [75, 0],
    "right>bottom": [75, 123],
    "bottom>left": [0, 75],
    "bottom>right": [123, 75],
    "left>top": [0, 0],
    "right>top": [0, 123],
    "left>shelf": [67, 0],
    "shelf>left": [0, 67],
  };
  const lengths: Record<string, number> = { top: 124, bottom: 124, left: 76, right: 76, shelf: 44 };

  function runUntil(skin: Skin, world: World, brain: Brain, to: number, when: (p: Pose) => boolean) {
    let b = brain;
    if (when(pose(b))) return { brain: b, t: b.frameAt };
    for (;;) {
      const at = nextChangeAt(b, skin, world);
      if (at === null || at > to) return null;
      b = advance(b, skin, world, at);
      if (when(pose(b))) return { brain: b, t: at };
    }
  }

  /** The share of [from, to) spent on each surface: from the pose it started in and each change after. */
  function shares(start: Pose, changes: Run["changes"], from: number, to: number): Record<string, number> {
    const time: Record<string, number> = {};
    let surface = start.surface;
    let t = from;
    for (const c of changes) {
      time[surface] = (time[surface] ?? 0) + (c.t - t);
      ({ surface } = c.pose);
      t = c.t;
    }
    time[surface] = (time[surface] ?? 0) + (to - t);
    return Object.fromEntries(Object.entries(time).map(([k, v]) => [k, v / (to - from)]));
  }

  /**
   * A made-up song's levels (synthetic, seeded): mostly loud, with medium and quiet passages, and (`muted`) now and
   * then a muted moment.
   */
  function song(seed: number, ms: number, muted = true): { t: number; level: Loudness }[] {
    let s = seed >>> 0;
    const rand = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const span: Record<Loudness, [number, number]> = { loud: [20_000, 120_000], medium: [3000, 15_000], quiet: [3000, 60_000], silent: [2000, 10_000] };
    const out: { t: number; level: Loudness }[] = [];
    let level: Loudness = "loud";
    for (let t = 0; t < ms; ) {
      out.push({ t, level });
      const [lo, hi] = span[level];
      t += lo + Math.floor(rand() * (hi - lo));
      const r = rand();
      if (level === "loud") level = r < 0.45 ? "medium" : r < 0.9 || !muted ? "quiet" : "silent";
      else if (level === "silent") level = "loud";
      else level = r < 0.6 ? "loud" : level === "quiet" ? "medium" : "quiet";
    }
    return out;
  }

  it("with no level it lives as it did: a world without one and one with it unset are the same world", () => {
    const skin = SKINS.pilcrow;
    const a = run(skin, around, createBrain(skin, around, 0, 4), 0, 20 * MINUTE).changes;
    const unset: World = { ...around, loudness: undefined };
    const b = run(skin, unset, createBrain(skin, unset, 0, 4), 0, 20 * MINUTE).changes;
    expect(b).toEqual(a);
  });

  for (const skin of skins) {
    it(`${skin.id}: loud, it roams the outline far more than with no level, within the budget`, () => {
      const off = { before: 0, loud: 0 };
      const surfaces = new Set<string>();
      for (const seed of [1, 2, 3]) {
        for (const [k, w] of [
          ["before", around],
          ["loud", hearing(around, "loud")],
        ] as const) {
          const start = createBrain(skin, w, 0, seed);
          const { changes } = run(skin, w, start, 0, 60 * MINUTE);
          expect(busiestMinute(changes), `${k} seed ${seed}: busiest minute`).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
          off[k] += 1 - (shares(pose(start), changes, 0, 60 * MINUTE).top ?? 0);
          if (k === "loud") for (const c of changes) surfaces.add(c.pose.surface);
        }
      }
      expect(off.loud / 3, "loud: share of the hour off the top").toBeGreaterThan(0.15);
      expect(off.loud, "loud against no level").toBeGreaterThan(2 * off.before);
      expect([...surfaces].sort(), "every surface").toEqual(["bottom", "left", "right", "top"]);
    });
  }

  it("medium: from a side or the bottom it goes back to a floor, then keeps to it: no corner, no door", () => {
    for (const skin of skins)
      for (const off of ["left", "right", "bottom"] as const)
        for (const seed of [1, 2]) {
          const loud = hearing(shelfWorld, "loud");
          const medium = hearing(shelfWorld, "medium");
          const reached = runUntil(skin, loud, createBrain(skin, loud, 0, seed), 6 * 60 * MINUTE, (p) => p.surface === off)!;
          expect(reached, `${skin.id} seed ${seed}: reached ${off}`).not.toBeNull();
          const b = setWorld(reached.brain, skin, loud, medium, reached.t + 1);
          const { changes } = run(skin, medium, b, reached.t + 1, reached.t + 60 * MINUTE);
          const back = changes.findIndex((c) => FLOORS.includes(c.pose.surface));
          expect(back, `${skin.id} ${off} seed ${seed}: back on a floor`).toBeGreaterThanOrEqual(0);
          expect(changes[back].t - reached.t, `${skin.id} ${off} seed ${seed}: soon`).toBeLessThan(2 * MINUTE);
          const floor = changes[back].pose.surface;
          const strays = changes.slice(back).filter((c) => c.pose.surface !== floor);
          expect(
            strays.map((c) => `${c.pose.animation}@${c.pose.surface}`),
            `${skin.id} ${off} seed ${seed}: it stays on the ${floor}`,
          ).toEqual([]);
          expect(busiestMinute(changes)).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
        }
  });

  it("medium: calmer than loud on its floor, with short walks", () => {
    for (const skin of skins) {
      const walked = (w: World) => {
        const { changes } = run(skin, w, createBrain(skin, w, 0, 6), 0, 60 * MINUTE);
        let px = 0;
        for (let i = 1; i < changes.length; i++) if (changes[i].pose.animation === "walk") px += Math.abs(changes[i].pose.x - changes[i - 1].pose.x);
        return px;
      };
      expect(walked(hearing(playing, "medium")) * 4, `${skin.id}: art px walked in an hour, medium against loud`).toBeLessThan(
        walked(hearing(playing, "loud")),
      );
    }
  });

  it("quiet: from every surface it heads for its shelf, gets there within 2.5 minutes, and sits there still", () => {
    // After loud music the last minute's budget is nearly spent, so the trip goes as fast as those changes age out.
    // The longest is from the bottom's right end: up that side, along the top, down to the door, ~2 minutes for the
    // species over 20 seeds (DECISIONS.md, B2a). The test dummy moves 1 art px a frame, half the species' stride, so
    // its trips take twice as long.
    const most = (skin: Skin) => (skin.id === "test-dummy" ? 5 : 2.5) * MINUTE;
    for (const skin of skins)
      for (const from of ["top", "left", "right", "bottom", "shelf"] as const)
        for (const seed of [1, 2]) {
          const loud = hearing(shelfWorld, "loud");
          const quiet = hearing(shelfWorld, "quiet");
          const reached = runUntil(skin, loud, createBrain(skin, loud, 0, seed), 6 * 60 * MINUTE, (p) => p.surface === from)!;
          expect(reached, `${skin.id} seed ${seed}: reached ${from}`).not.toBeNull();
          const t0 = reached.t + 1;
          const b = setWorld(reached.brain, skin, loud, quiet, t0);
          const { changes, brain } = run(skin, quiet, b, t0, t0 + 20 * MINUTE);
          const there = from === "shelf" ? t0 : changes.find((c) => c.pose.surface === "shelf")?.t;
          expect(there, `${skin.id} from ${from}, seed ${seed}: got there`).toBeDefined();
          expect(there! - t0, `${skin.id} from ${from}, seed ${seed}: how long`).toBeLessThan(most(skin));
          // Once there, it stays and sits: after the step in and a short idle, only its sit (and the sit's blink).
          const settled = changes.filter((c) => c.t > there! + 5000);
          expect(new Set(settled.map((c) => `${c.pose.animation}@${c.pose.surface}`)), `${skin.id} from ${from}`).toEqual(new Set(["sit@shelf"]));
          expect(pose(brain)).toMatchObject({ surface: "shelf", animation: "sit" });
          // Every walk on the top is towards the shelf's door (the left).
          for (let i = 1; i < changes.length; i++) {
            const [prev, p] = [changes[i - 1].pose, changes[i].pose];
            if (prev.surface === "top" && p.surface === "top" && p.animation === "walk" && prev.animation === "walk")
              expect(p.x, `${skin.id} from ${from}: walking to the door`).toBeLessThanOrEqual(prev.x);
          }
        }
  });

  it("quiet without a shelf: back on the top it sits, and where its legs would hang over a part it stands", () => {
    for (const skin of skins) {
      const loud = hearing(around, "loud");
      const quiet = hearing(around, "quiet");
      const reached = runUntil(skin, loud, createBrain(skin, loud, 0, 3), 6 * 60 * MINUTE, (p) => p.surface === "right")!;
      const b = setWorld(reached.brain, skin, loud, quiet, reached.t + 1);
      const { changes, brain } = run(skin, quiet, b, reached.t + 1, reached.t + 10 * MINUTE);
      const top = changes.findIndex((c) => c.pose.surface === "top");
      expect(top, skin.id).toBeGreaterThanOrEqual(0);
      for (const c of changes.slice(top)) expect(["idle", "sit"], `${skin.id}: still on the top`).toContain(c.pose.animation);
      expect(pose(brain), skin.id).toMatchObject({ surface: "top", animation: "sit" });

      // Over a part (the noSit range 20–40), quiet, it doesn't walk off it: it stands there.
      const over: Brain = { ...createBrain(skin, quiet, 0, 1), x: 30 };
      const stood = run(skin, quiet, over, 0, 10 * MINUTE);
      expect(new Set(stood.changes.map((c) => `${c.pose.animation}@${c.pose.x}`)), skin.id).toEqual(new Set(["idle@30"]));
    }
  });

  it("muted while it plays, it dozes as if the music had stopped: asleep a few seconds later, still off a floor", () => {
    for (const skin of skins) {
      const loud = hearing(playing, "loud");
      const muted = hearing(playing, "silent");
      const awake = run(skin, loud, createBrain(skin, loud, 0, 5), 0, MINUTE).brain;
      const b = setWorld(awake, skin, loud, muted, MINUTE);
      const { changes, brain } = run(skin, muted, b, MINUTE, 3 * MINUTE);
      expect(changes.find((c) => c.pose.animation === "sleep")!.t, skin.id).toBe(MINUTE + DROWSY_MS);
      expect(nextChangeAt(brain, skin, muted), `${skin.id}: still until it hears something`).toBeNull();
      expect(trackChanged(brain, skin, muted, 3 * MINUTE), "a new track it can't hear: no reaction").toBe(brain);
      expect(pose(setWorld(brain, skin, muted, hearing(playing, "quiet"), 3 * MINUTE)).animation, `${skin.id}: wakes`).toBe("wake");

      const outline = hearing(around, "loud");
      const side = runUntil(skin, outline, createBrain(skin, outline, 0, 2), 6 * 60 * MINUTE, (p) => p.surface === "left" || p.surface === "right")!;
      const held = setWorld(side.brain, skin, outline, hearing(around, "silent"), side.t + 1);
      expect(nextChangeAt(held, skin, hearing(around, "silent")), `${skin.id}: holds on the side`).toBeNull();
    }
  });

  it("B: it perks up as the music rises into loud and sits down as it drops to quiet, at most once in 20 s", () => {
    for (const skin of skins) {
      const w = (l: Loudness) => hearing(playing, l);
      const idle = runUntil(skin, w("medium"), createBrain(skin, w("medium"), 0, 3), 30 * MINUTE, (p) => p.animation === "idle")!;
      let t = idle.t + 10;
      let b = setWorld(idle.brain, skin, w("medium"), w("loud"), t);
      expect(pose(b).animation, `${skin.id}: rising into loud`).toBe("react");
      // Within 20 s, a drop to quiet isn't noticed: the pose holds.
      b = run(skin, w("loud"), b, t, t + 5000).brain;
      t += 5000;
      const before = pose(b);
      b = setWorld(b, skin, w("loud"), w("quiet"), t);
      expect(pose(b), `${skin.id}: too soon`).toEqual(before);
      // 20 s after the last one, idle, the drop sits it down.
      const ready = runUntil(skin, w("quiet"), b, t + 10 * MINUTE, (p) => p.animation === "idle")!;
      t = Math.max(ready.t, idle.t + 10 + NOTICE_MS) + 1;
      b = setWorld(setWorld(ready.brain, skin, w("quiet"), w("medium"), t - 1), skin, w("medium"), w("quiet"), t);
      expect(pose(b).animation, `${skin.id}: dropping to quiet`).toBe("sit");
      // A new track's reaction counts too: a rise right after it isn't noticed.
      const later = runUntil(skin, w("quiet"), b, t + 10 * MINUTE, (p) => p.animation === "sit" && p.frame === 0)!;
      t = later.t + NOTICE_MS;
      let c = trackChanged(setWorld(later.brain, skin, w("quiet"), w("medium"), t), skin, w("medium"), t + 1);
      expect(pose(c).animation).toBe("react");
      c = run(skin, w("medium"), c, t + 1, t + 3000).brain;
      const settled = pose(c);
      c = setWorld(c, skin, w("medium"), w("loud"), t + 3000);
      expect(pose(c), `${skin.id}: a rise 3 s after a new track`).toEqual(settled);
    }
  });

  it("a new level changes what it does next, never the move it's in: only B's reactions change its pose", () => {
    for (const skin of skins)
      for (const seed of [1, 2, 3]) {
        const levels = song(seed, 60 * MINUTE);
        let b = createBrain(skin, hearing(shelfWorld, "loud"), 0, seed);
        for (let i = 1; i < levels.length; i++) {
          const prev = hearing(shelfWorld, levels[i - 1].level);
          const next = hearing(shelfWorld, levels[i].level);
          b = run(skin, prev, b, levels[i - 1].t, levels[i].t).brain;
          const before = pose(b);
          b = setWorld(b, skin, prev, next, levels[i].t);
          const after = pose(b);
          if (key(after) === key(before)) continue;
          const reaction = (after.animation === "react" || after.animation === "sit") && after.surface === before.surface && after.x === before.x;
          // Into or out of silence it's the music stopping or starting: its rest frame, or waking, as with a pause.
          const silence = levels[i].level === "silent" || levels[i - 1].level === "silent";
          expect(reaction || silence, `${skin.id} seed ${seed}: ${levels[i - 1].level} → ${levels[i].level}: ${key(before)} → ${key(after)}`).toBe(true);
        }
      }
  });

  it("hours of a song's changing levels: within the budget, on the card, on and off surfaces only at corners and doors", () => {
    // No muted moments here: waking, like a new track's reaction, always happens, over the budget if need be.
    for (const skin of skins)
      for (const seed of [1, 2, 3]) {
        const end = 3 * 60 * MINUTE;
        const levels = song(seed * 31, end, false);
        const first = createBrain(skin, hearing(shelfWorld, "loud"), 0, seed);
        let b = first;
        const all: Run["changes"] = [];
        let home = 0;
        for (let i = 0; i < levels.length; i++) {
          const w = hearing(shelfWorld, levels[i].level);
          if (i) b = setWorld(b, skin, hearing(shelfWorld, levels[i - 1].level), w, levels[i].t);
          const r = run(skin, w, b, levels[i].t, levels[i + 1]?.t ?? end);
          b = r.brain;
          all.push(...r.changes);
          if (levels[i].level === "quiet" && pose(b).surface === "shelf") home++;
        }
        expect(busiestMinute(all), `${skin.id} seed ${seed}: busiest minute`).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
        let prev = pose(first);
        for (const { pose: p } of all) {
          expect(p.x, `${skin.id} seed ${seed}: on the ${p.surface}`).toBeGreaterThanOrEqual(0);
          expect(p.x, `${skin.id} seed ${seed}: on the ${p.surface}`).toBeLessThan(lengths[p.surface]);
          if (p.surface !== prev.surface) {
            const move = MOVES[`${prev.surface}>${p.surface}`];
            expect(move, `${skin.id} seed ${seed}: ${prev.surface} → ${p.surface}`).toBeDefined();
            expect([prev.x, p.x], `${skin.id} seed ${seed}: ${prev.surface} → ${p.surface}`).toEqual(move);
          }
          prev = p;
        }
        expect(home, `${skin.id} seed ${seed}: quiet passages it ended on its shelf`).toBeGreaterThan(0);
      }
  });

  it("paused, the level it last heard changes nothing: it falls asleep, sleeps its loops and holds still", () => {
    for (const skin of skins) {
      const quiet = hearing(shelfWorld, "quiet");
      const awake = run(skin, quiet, createBrain(skin, quiet, 0, 7), 0, 10 * MINUTE).brain;
      const paused: World = { ...quiet, playing: false };
      const { changes, brain } = run(skin, paused, setWorld(awake, skin, quiet, paused, 10 * MINUTE), 10 * MINUTE, 20 * MINUTE);
      const sleep = changes.filter((c) => c.pose.animation === "sleep");
      expect(sleep.length, `${skin.id}: its sleep loops, as before`).toBe(1 + SLEEP_LOOPS * skin.animations.sleep.frames.length);
      expect(nextChangeAt(brain, skin, paused), `${skin.id}: then still`).toBeNull();
    }
  });

  it("under reduced motion a level changes nothing; muted, it falls asleep", () => {
    for (const skin of skins) {
      const still: World = { ...hearing(playing, "loud"), reducedMotion: true };
      const b = createBrain(skin, still, 0, 2);
      for (const l of ["medium", "quiet", "loud"] as const) {
        const next = setWorld(b, skin, still, { ...still, loudness: l }, 1000);
        expect(pose(next), `${skin.id}: ${l}`).toEqual(pose(b));
        expect(nextChangeAt(next, skin, { ...still, loudness: l })).toBeNull();
      }
      const muted: World = { ...still, loudness: "silent" };
      const { changes } = run(skin, muted, setWorld(b, skin, still, muted, 1000), 1000, 10 * MINUTE);
      expect(changes.map((c) => c.pose.animation), skin.id).toEqual(["sleep"]);
    }
  });

  it("each level's temper is a temper: ranges in order, chances between 0 and 1", () => {
    for (const [level, t] of Object.entries(TEMPERS)) {
      for (const r of [t.idle, t.sit, t.walk, t.hold, t.hang]) expect(r[0], level).toBeLessThanOrEqual(r[1]);
      for (const c of [t.corner, t.doorCorner, t.stepIn, t.stepOut]) expect(c >= 0 && c <= 1, level).toBe(true);
    }
  });
});

describe("companion brain dancing to the beat (B2, the dance)", () => {
  const around: World = { ...playing, edge: { length: 124, noSit: [[20, 40]] }, around: { side: 44, bottom: 124 } };
  const shelfWorld: World = { ...around, around: { side: 76, bottom: 124 }, shelf: { length: 44, left: 0, doors: ["left"], at: 67 } };
  /** The owner's tempos on the dance's sheet. */
  const TEMPOS = [97, 110, 140];
  const beat = (world: World, bpm: number, at = 123): World => ({ ...world, beat: { bpm, at } });
  const loud = (world: World): World => ({ ...world, loudness: "loud" });
  /** Whether `t` falls on a grid of `period` through `at` (within a microsecond). */
  const on = (t: number, period: number, at = 123) => Math.abs((t - at) / period - Math.round((t - at) / period)) * period < 1e-3;
  const nodders = skins.filter((s) => s.animations.nod);
  const dummy = SKINS["test-dummy"];
  const standingAt = (mode: "idle" | "nod", frame: number) => ({ mode, frame, surface: "top", x: 9, facing: 1, air: null }) as const;

  it("every species has a nod, made from its standing frame: one pixel lower above the knees, its feet where they were", () => {
    expect(nodders.map((s) => s.id).sort()).toEqual(["bookworm", "cassette", "pilcrow"]);
    expect(dummy.animations.nod, "the test dummy has none: it keeps time only").toBeUndefined();
    for (const skin of nodders) {
      const [down, up] = skin.animations.nod!.frames;
      expect(up, `${skin.id}: up is its standing frame`).toEqual(skin.animations.idle.frames[0]);
      expect(down[15], `${skin.id}: the bottom row as before`).toEqual(up[15]);
      expect(down[14], `${skin.id}: its feet where they were`).toEqual(up[14]);
      expect(down[0], `${skin.id}: a blank row on top`).toMatch(/^\.+$/);
      expect(changeCost(skin, standingAt("idle", 0), standingAt("nod", 1)), `${skin.id}: up from standing draws nothing`).toBe(0);
      expect(changeCost(skin, standingAt("nod", 1), standingAt("nod", 0)), `${skin.id}: a nod is a frame swap`).toBe(COST_MS.frame);
    }
  });

  it("follows the music's beat, but keeps its tempo when that gives way to its half-beats (3a)", () => {
    expect(follow(null, undefined)).toBeNull();
    expect(follow(null, { bpm: 110, at: 50 })).toEqual({ period: 60_000 / 110, at: 50 });
    const held = follow(null, { bpm: 110, at: 50 })!;
    // Its half-beats, in phase with its beats: the same tempo, on its own beats.
    const halves = follow(held, { bpm: 220, at: 50 + 3 * (30_000 / 110) })!;
    expect(halves.period).toBeCloseTo(held.period, 6);
    expect(on(halves.at, held.period, held.at), "on its own beats").toBe(true);
    // A little faster (within 3%): still its half-beats, at the music's timing, on the half-beat nearest its beat.
    const drifted = follow(held, { bpm: 222, at: 1000 })!;
    expect(drifted.period).toBeCloseTo(2 * (60_000 / 222), 6);
    const phase = (((drifted.at - held.at) / held.period) % 1 + 1) % 1;
    expect(Math.min(phase, 1 - phase), "nearer its beat than its off-beat").toBeLessThan(0.25);
    // Back to the beats, or another tempo altogether: it follows the music.
    expect(follow(halves, { bpm: 110, at: 77 })).toEqual({ period: 60_000 / 110, at: 77 });
    expect(follow(held, { bpm: 140, at: 9 })).toEqual({ period: 60_000 / 140, at: 9 });
    // Heard only at its half-beats from the start (faster than any beat Rust reports): every other one.
    expect(follow(null, { bpm: 194.5, at: 0 })!.period).toBeCloseTo(2 * (60_000 / 194.5), 6);
    expect(HALF_BEATS_BPM).toBeGreaterThan(140);
  });

  it("with no beat it lives as it did: a world without one and one with it unset are the same world", () => {
    for (const skin of skins) {
      const a = run(skin, loud(shelfWorld), createBrain(skin, loud(shelfWorld), 0, 5), 0, 20 * MINUTE).changes;
      const unset: World = { ...loud(shelfWorld), beat: undefined };
      expect(run(skin, unset, createBrain(skin, unset, 0, 5), 0, 20 * MINUTE).changes, skin.id).toEqual(a);
    }
  });

  it("keeps time (A): steps on the half-beats (the beats above 120 BPM), blinks on a beat, a hang's sway every second beat, a walk starting on a half-beat", () => {
    for (const skin of skins)
      for (const bpm of TEMPOS) {
        const w = loud(beat(shelfWorld, bpm));
        const p = 60_000 / bpm;
        const step = bpm > STEP_ON_BEATS_BPM ? p : p / 2;
        const { changes } = run(skin, w, createBrain(skin, w, 0, 7), 0, 30 * MINUTE);
        const off: string[] = [];
        let [steps, rests] = [0, 0];
        for (let i = 1; i < changes.length; i++) {
          const [a, b, t] = [changes[i - 1].pose, changes[i].pose, changes[i].t];
          const what = `${skin.id} ${bpm}: ${a.animation}${a.frame} to ${b.animation}${b.frame} at ${t.toFixed(1)}`;
          if ((a.animation === "walk" || a.animation === "climb") && b.animation === a.animation) {
            steps++;
            if (!on(t, step)) off.push(`${what} (a step)`);
          } else if ((b.animation === "idle" || b.animation === "sit") && a.animation === b.animation && a.frame === 0 && frameMs(skin.animations[a.animation], 0) >= p / 2) {
            rests++;
            if (!on(t, p)) off.push(`${what} (a blink)`);
          } else if (a.animation === "hang" && b.animation === "hang") {
            rests++;
            if (!on(t, 2 * p)) off.push(`${what} (a sway)`);
          } else if (b.animation === "walk" && ["idle", "sit", "nod"].includes(a.animation)) {
            rests++;
            if (!on(t, p / 2)) off.push(`${what} (a walk's start)`);
          }
        }
        expect(off.slice(0, 5)).toEqual([]);
        expect(steps, `${skin.id} ${bpm}: it walked and climbed`).toBeGreaterThan(100);
        expect(rests, `${skin.id} ${bpm}: it blinked, swayed and set off`).toBeGreaterThan(10);
      }
  });

  it("nods on the beat (B's nod): down on a beat, up on the half-beat after; on every other beat above 115 BPM", () => {
    for (const skin of nodders)
      for (const bpm of TEMPOS) {
        const w = loud(beat(shelfWorld, bpm));
        const p = 60_000 / bpm;
        // Step by step, so a dance that follows another (where it can neither walk nor sit) is told apart by its plan.
        let br = createBrain(skin, w, 0, 3);
        let [downs, lastDown, plan] = [0, -Infinity, NaN];
        for (;;) {
          const at = nextChangeAt(br, skin, w);
          if (at === null || at > 30 * MINUTE) break;
          const before = br;
          br = advance(br, skin, w, at);
          if (br.mode !== "nod") continue;
          if (br.until !== plan) [plan, lastDown] = [br.until, -Infinity];
          if (before.mode === "nod" && before.frame === 1 && br.frame === 0) {
            downs++;
            expect(on(at, p), `${skin.id} ${bpm}: a nod at ${at} is on a beat`).toBe(true);
            if (lastDown > -Infinity) expect(bpm > NOD_EVERY_BEAT_BPM ? [2] : [1, 2], `${skin.id} ${bpm}: beats between nods`).toContain(Math.round((at - lastDown) / p));
            lastDown = at;
          } else if (before.mode === "nod" && before.frame === 0 && br.frame === 1) expect(at - lastDown, `${skin.id} ${bpm}: up half a beat after`).toBeCloseTo(p / 2, 6);
        }
        expect(downs, `${skin.id} ${bpm}: it danced`).toBeGreaterThan(100);
      }
  });

  it("takes turns (1c): a dance of whole bars where it stands, then a walk, a sit or a corner; it still roams the outline", () => {
    for (const skin of nodders) {
      const w = loud(beat(shelfWorld, 110));
      const p = 60_000 / 110;
      // Step by step: a dance is told apart by its plan (its end), so one straight after another counts.
      let br = createBrain(skin, w, 0, 11);
      const time: Record<string, number> = {};
      let [dances, again, prevT] = [0, 0, 0];
      for (;;) {
        const at = nextChangeAt(br, skin, w);
        if (at === null || at > 60 * MINUTE) break;
        time[br.mode] = (time[br.mode] ?? 0) + at - prevT;
        prevT = at;
        const before = br;
        br = advance(br, skin, w, at);
        if (before.mode === "nod" && (br.mode !== "nod" || br.until !== before.until)) {
          dances++;
          if (br.mode === "nod" || br.mode === "idle") again++;
          expect(on(at, p / 2), `${skin.id}: a dance ends on a half-beat`).toBe(true);
        }
        if (br.mode === "nod" && (before.mode !== "nod" || br.until !== before.until)) {
          // Planned in whole bars from its first nod; its end may then wait for room in the budget, as a rest's does.
          const beats = (br.until - br.dance!.next) / p;
          expect(Math.abs(beats / BAR - Math.round(beats / BAR)), `${skin.id}: whole bars`).toBeLessThan(1e-6);
          expect(Math.round(beats), `${skin.id}: a bar at least`).toBeGreaterThanOrEqual(BAR);
        }
      }
      expect(dances, skin.id).toBeGreaterThan(60);
      expect(again / dances, `${skin.id}: it moves on after a dance (${again} of ${dances} didn't)`).toBeLessThan(0.05);
      const share = (m: string) => (time[m] ?? 0) / (60 * MINUTE);
      expect(share("nod"), `${skin.id}: dancing`).toBeGreaterThan(0.15);
      expect(share("climb") + share("hang"), `${skin.id}: still roaming the outline`).toBeGreaterThan(0.1);
    }
  });

  it("stays within the budget for hours at your tempos, at every level, the test dummy too", () => {
    for (const skin of skins)
      for (const bpm of TEMPOS)
        for (const level of ["loud", "medium", "quiet", undefined] as const) {
          const w: World = { ...beat(shelfWorld, bpm), ...(level ? { loudness: level } : {}) };
          const { changes } = run(skin, w, createBrain(skin, w, 0, 2), 0, 60 * MINUTE);
          expect(busiestMinute(changes), `${skin.id} ${bpm} ${level ?? "no level"}: busiest minute`).toBeLessThanOrEqual(BUDGET_MS_PER_MINUTE);
        }
  });

  it("the test dummy has no nod: it keeps time and never dances", () => {
    const w = loud(beat(shelfWorld, 110));
    const { changes } = run(dummy, w, createBrain(dummy, w, 0, 4), 0, 20 * MINUTE);
    expect(changes.some((c) => c.pose.animation === "nod")).toBe(false);
    expect(changes.some((c) => c.pose.animation === "walk")).toBe(true);
  });

  it("at the half-beats it keeps its tempo (3a): its nods carry on every other half-beat", () => {
    for (const skin of nodders) {
      const w = beat(shelfWorld, 97);
      const first = runTill(skin, w, createBrain(skin, w, 0, 6), 30 * MINUTE, (b) => b.mode === "nod" && b.frame === 0);
      expect(first, skin.id).not.toBeNull();
      // The music's beat gives way to its half-beats, in phase.
      const halves = beat(shelfWorld, 194);
      const after = setWorld(first!.brain, skin, w, halves, first!.t + 1);
      const { changes } = run(skin, halves, after, first!.t + 1, first!.t + 5 * MINUTE);
      const downs = changes.filter((c, i) => c.pose.animation === "nod" && c.pose.frame === 0 && i > 0 && changes[i - 1].pose.animation === "nod");
      expect(downs.length, skin.id).toBeGreaterThan(10);
      for (const d of downs) expect(on(d.t, 2 * (60_000 / 194)), `${skin.id}: a nod at ${d.t} on every other half-beat`).toBe(true);
    }
  });

  it("when the beat goes it stands up at once and lives as before; when the music stops it stands up, then falls asleep", () => {
    for (const skin of nodders) {
      const w = beat(shelfWorld, 110);
      const down = runTill(skin, w, createBrain(skin, w, 0, 8), 30 * MINUTE, (b) => b.mode === "nod" && b.frame === 0);
      expect(down, skin.id).not.toBeNull();
      const none: World = { ...w, beat: undefined };
      const up = setWorld(down!.brain, skin, w, none, down!.t + 10);
      expect([pose(up).animation, pose(up).frame], `${skin.id}: standing`).toEqual(["idle", 0]);
      expect(run(skin, none, up, down!.t + 10, down!.t + 5 * MINUTE).changes.some((c) => c.pose.animation === "nod"), `${skin.id}: no more nods`).toBe(false);
      const stopped: World = { ...w, playing: false };
      const still = setWorld(down!.brain, skin, w, stopped, down!.t + 10);
      expect(pose(still).animation, `${skin.id}: up, the music off`).toBe("idle");
      const asleep = run(skin, stopped, still, down!.t + 10, down!.t + 10 + DROWSY_MS + 100).changes.map((c) => c.pose.animation);
      expect(asleep[asleep.length - 1], `${skin.id}: asleep`).toBe("sleep");
      expect(asleep.includes("nod"), `${skin.id}: no nod while it dozes off`).toBe(false);
    }
  });

  it("a beat that comes while it stands makes the stand a dance; under reduced motion a beat changes nothing", () => {
    for (const skin of nodders) {
      const w = loud(shelfWorld);
      const standing = runTill(skin, w, createBrain(skin, w, 0, 9), 30 * MINUTE, (b) => b.mode === "idle" && b.frame === 0 && b.until > b.frameAt + 2000);
      expect(standing, skin.id).not.toBeNull();
      const withBeat = beat(w, 97);
      const dancing = setWorld(standing!.brain, skin, w, withBeat, standing!.t + 1);
      expect(pose(dancing).animation, `${skin.id}: dancing`).toBe("nod");
      expect(dancing.changes.length, `${skin.id}: standing up for it draws nothing`).toBe(standing!.brain.changes.length);
      const still: World = { ...withBeat, reducedMotion: true };
      const b = createBrain(skin, still, 0, 2);
      expect(nextChangeAt(b, skin, still), `${skin.id}: reduced motion`).toBeNull();
      expect(pose(setWorld(b, skin, still, { ...still, beat: { bpm: 140, at: 5 } }, 1000))).toEqual(pose(b));
    }
  });
});

/** Runs the brain until its state matches `when`, or `to`; null if it never does. */
function runTill(skin: Skin, world: World, brain: Brain, to: number, when: (b: Brain) => boolean): { brain: Brain; t: number } | null {
  let b = brain;
  for (;;) {
    const at = nextChangeAt(b, skin, world);
    if (at === null || at > to) return null;
    b = advance(b, skin, world, at);
    if (when(b)) return { brain: b, t: at };
  }
}
