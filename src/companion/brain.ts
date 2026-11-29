// The companion's brain (PLAN.md §4b, M2 C2): a pure, seeded state machine. It decides what the creature does on the
// player's top edge, frame by frame, and when the next visible change is due. Given the card's outline (`World.around`,
// C3a) it also turns the top's corners, climbs the sides in short legs and hangs under the bottom; without one it lives
// on the top edge exactly as before. Given a shelf inside the card too (`World.shelf`, C5a) it steps onto it from a
// climb at the shelf's door and lives there as on the top, until it steps back out. It can be clicked, picked up,
// carried and dropped (C4a: `poke`, `pickUp`, `carry`,
// `drop`); the component works out where a carried creature may go and where it lands (place.ts). The component only
// renders `pose()` and sets one timer for `nextChangeAt()`. Plain data in, plain data out, so an hour can be simulated
// in a unit test.
//
// It hears the music (B2a, PLAN.md §4d): given the music's level (`World.loudness`, from Spotify's own output, B2), it
// lives by that level's temper (`TEMPERS`), the owner's pick from the B2a sheet. Loud, it roams the whole outline (C).
// Medium, it calms down and keeps to the floor it's on (A). Quiet, it heads for its shelf, or the top without one, and
// sits there still (A and C). Muted, it dozes as if the music had stopped. And it notices the changes (B): it perks up
// when the music rises into loud and sits down when it drops to quiet, at most once in `NOTICE_MS`. A new level
// changes its next choice, and how soon that comes, never the move it's in. With no level it lives as it did before.
//
// It dances to the beat (B2, the owner's picks from the dance's sheet, docs/DECISIONS.md 2026-11-23). Given a steady
// beat (`World.beat`), it keeps time (A): its steps land on the half-beats (on the beats above 120 BPM), a blink starts
// on a beat, a hang's sway comes every second beat, and its rests end on a half-beat. Standing on a floor it nods
// instead of standing still (B's nod): down on the beat, up on the half-beat, on every other beat above 115 BPM or when
// the budget can't cover every beat. A dance lasts its stand, in whole bars of 4 beats (its own count: it can't tell
// where the music's bars begin), and then it moves on, walking, sitting or round a corner, before it dances again (1c,
// taking turns). When the music's beat gives way to its half-beats, it keeps its tempo (3a, `follow`). With no beat it
// lives as before.
//
// The change budget (C0 spike, docs/DECISIONS.md 2026-10-17): every visible change re-composites the whole
// transparent window, so the creature is still most of the time. Since B2 (2026-11-23) the budget is milliseconds of
// CPU, not a count: each change costs what its kind costs in the release exe (`COST_MS`: a frame swap, a move, or both
// in one commit), and the last minute's may spend 1% of a core. Optional changes (blinks, sleepy "z"s, walks, climbs,
// and B2a's reactions to a change of level) only start when the last minute's spending leaves room for all of them;
// changes caused by the music (falling asleep, waking, a track-change reaction) or by the pointer (a click, a pick-up,
// a fall) always happen. Being carried moves it with the pointer, which isn't one of its own changes: the budget
// doesn't count those.
import type { Loudness } from "../types/player";
import type { Door } from "./measure";
import type { Surface } from "./place";
import { MAX_STEP, REQUIRED_ANIMATIONS, animationOf, frameMs, stepPx, type AnimationName, type Skin, type SkinAnimation } from "./skin";

/** Every animation is a state of the brain (C4a added the last three: held, fall, land). */
export type Mode = AnimationName;
export type { Surface };

/** A sprite box's top-left in art px from the card's top-left (the top edge's start): where it is off every surface. */
export interface Point {
  x: number;
  y: number;
}

/** Where a drop ends (the component finds it: `landingFor`, place.ts). */
export interface Landing {
  surface: Surface;
  /** The position along the surface, art px. */
  x: number;
  facing: 1 | -1;
  /** The landing pose's sprite box, like `Brain.air`. */
  at: Point;
  /**
   * Present: it falls there, through these turns first (none: a straight fall). On the top or the bottom the fall
   * ends at `at`; on a side it grabs on from the last turn. Absent: it's grabbed at once, with no fall.
   */
  via?: readonly Point[];
}

export interface Edge {
  /** Anchor positions the creature can stand at, in art px along the edge: 0 … length − 1. */
  length: number;
  /** Inclusive [from, to] ranges (art px) where it must not sit: its legs would hang over a part (C2b measures them). */
  noSit: readonly (readonly [number, number])[];
}

export interface World {
  playing: boolean;
  reducedMotion: boolean;
  /**
   * What it hears while the music plays (B2a): the level of Spotify's own output (B2). Silent is music you can't hear
   * (muted, at zero), which it treats as no music. Absent while nothing measures it: it lives as before B2.
   */
  loudness?: Loudness;
  /**
   * A steady beat in the music (B2, the dance): its tempo, and when one beat falls, on this brain's clock. Absent: none is
   * steady, and it lives as before.
   */
  beat?: { bpm: number; at: number };
  /** The top edge. */
  edge: Edge;
  /**
   * The rest of the card's outline (C3a), in positions (art px): each side's length from the top down, and the
   * bottom's from the card's left. Absent: it lives on the top only.
   */
  around?: { side: number; bottom: number };
  /**
   * A shelf inside the card (C5a), used only with `around`: a floor like the top, reached from a climb at its doors.
   * The layer trims it so that every floor pose fits anywhere on it (measure.ts `measureShelf`).
   */
  shelf?: {
    /** Anchor positions along it, art px: 0 … length − 1. */
    length: number;
    /** The top's position straight above its first: where it goes back up to (reduced motion, or the shelf is gone). */
    left: number;
    /** The sides it touches, where it steps on and off, and the position on those sides level with it. */
    doors: readonly Door[];
    at: number;
  };
}

/** Where a corner leads (C3c): the pose it takes once the corner pose has played. */
export interface Turn {
  surface: Surface;
  x: number;
  facing: 1 | -1;
  mode: "climb" | "hang" | "idle";
}

export interface Brain {
  mode: Mode;
  frame: number;
  surface: Surface;
  /** The anchor's position along its surface, art px. */
  x: number;
  /** On the top, the bottom and the shelf, which way it faces; on a side, which way it climbs (1 = down). */
  facing: 1 | -1;
  /** Climb: clinging still between legs, until `until`. */
  holding: boolean;
  /** When the current frame went up. */
  frameAt: number;
  /** Idle, sit, hang and a climb's hold: when the mode ends. A fall: when its frame ends. */
  until: number;
  /** Walk and climb: where it's heading. */
  target: number;
  /** Loops completed in the current mode. */
  loops: number;
  /** Held or falling (C4a): where its sprite box is; null on a surface. */
  air: Point | null;
  /**
   * Falling: where it lands, the points it still falls through (the last is where it lands or grabs on), and how far
   * its next step goes (art px; it speeds up as it falls, and starts slowly again after each turn).
   */
  fall: { to: Landing; path: readonly Point[]; step: number } | null;
  /** Rounding a corner (C3c, `over` or `under`): where it goes once the corner pose has played. */
  after: Turn | null;
  /** Frames are held: nothing changes until the music or the edge does. */
  still: boolean;
  /** When the music stopped (it falls asleep DROWSY_MS later); null while playing. */
  quietSince: number | null;
  /** When it last reacted to the music (B2a): a change of level it noticed, or a new track. Null: not yet. */
  noticedAt: number | null;
  /**
   * The beat it keeps time with (B2): the music's, except that it keeps its tempo when the music's gives way to its
   * half-beats (3a, `follow`). Null with no beat.
   */
  beat: Grid | null;
  /** Dancing (mode `nod`, B2): it nods on every `every`-th beat, the next one at `next`. Null in every other mode. */
  dance: { every: 1 | 2; next: number } | null;
  /** mulberry32 state (the generator unrolled into `random` below, so the brain stays plain data). */
  rng: number;
  /** The visible changes of the last minute, oldest first: when each happened, and what it cost (ms, `COST_MS`). */
  changes: readonly (readonly [at: number, ms: number])[];
}

export interface Pose {
  animation: Mode;
  frame: number;
  surface: Surface;
  x: number;
  facing: 1 | -1;
  /** Held or falling: the sprite box, which then places it instead of `surface` and `x`. */
  air: Point | null;
}

/** A beat: its period, and when one of its beats falls, ms on the brain's clock. */
export interface Grid {
  period: number;
  at: number;
}

/** It nods on every beat up to this tempo, and on every other beat above it, to stay within the budget (the sheet's B). */
export const NOD_EVERY_BEAT_BPM = 115;
/** Walking or climbing in time (A), it steps on the half-beats, or on the beats above this tempo: about its usual pace. */
export const STEP_ON_BEATS_BPM = 120;
/**
 * A beat faster than this is its half-beats: Rust reports the beats at 70–140 BPM (or near either end, in the octave it
 * holds for a track) and the half-beats at twice that. It keeps time with every other one.
 */
export const HALF_BEATS_BPM = 150;
/** Two tempos are the same beat within this share of each other (as Rust's `SAME_TEMPO`, pulse.rs). */
const SAME_TEMPO = 0.03;
/** A dance is whole bars of this many beats. */
export const BAR = 4;

/** The first time on a grid of `period` through `at` that falls at or after `t` (to within a nanosecond). */
function onGrid(period: number, at: number, t: number): number {
  const k = Math.ceil((t - at) / period);
  const before = at + (k - 1) * period;
  return before >= t - 1e-6 ? before : at + k * period;
}
const bpmOf = (g: Grid) => 60_000 / g.period;
/** Its steps in time (A): on the half-beats, or on the beats where the half-beats would be faster than its usual pace. */
const stepOf = (g: Grid) => (bpmOf(g) > STEP_ON_BEATS_BPM ? g.period : g.period / 2);

/**
 * The beat it keeps time with (B2), given the one it kept (`held`) and the music's now. It follows the music's beat,
 * except when that is twice its own tempo, its half-beats: then it keeps its tempo, on the half-beats nearest its own
 * beats (3a, the owner's pick). A beat first heard faster than `HALF_BEATS_BPM` is half-beats too: every other one.
 */
export function follow(held: Grid | null, beat: World["beat"]): Grid | null {
  if (!beat || !(beat.bpm > 0) || !Number.isFinite(beat.at)) return null;
  const p = 60_000 / beat.bpm;
  if (held && Math.abs(2 * p - held.period) <= SAME_TEMPO * held.period) {
    const mine = held.at + Math.round((beat.at - held.at) / held.period) * held.period;
    return { period: 2 * p, at: beat.at + Math.round((mine - beat.at) / p) * p };
  }
  return beat.bpm > HALF_BEATS_BPM ? { period: 2 * p, at: beat.at } : { period: p, at: beat.at };
}

/**
 * What one visible change costs, in ms of CPU (stanza.exe and its WebView2, measured in the release exe with exact
 * cycle counts): a frame swap (its art redrawn in place: a new frame, or a turn on a side), a move (its box moves, the
 * art the same: a step of a fall), or both in one commit (a walk or climb frame, a turn on a floor, a corner, a step
 * onto another surface). Measured together on 2026-11-23 (DECISIONS.md), with a page timer: the brain's and React's
 * own work per change comes on top. P2b's earlier run (2026-11-19) read a frame swap ~2.3 ms and a step ~5.3 ms.
 */
export const COST_MS = { frame: 2.8, move: 6.9, both: 7.6 } as const;
/**
 * The CPU its changes may spend in any rolling minute: 1% of a core (PLAN.md §4b), ~210 frame swaps or ~80 walk frames.
 * It replaced a cap of 90 changes a minute that counted every change alike (B2, 2026-11-23): 90 walk frames are ~1.1%.
 */
export const BUDGET_MS_PER_MINUTE = 600;
const MINUTE = 60_000;
/** Sleep plays its loop this many times, then holds still for as long as the music is off. */
export const SLEEP_LOOPS = 3;
/** The music has been off this long before it falls asleep, so a quick pause doesn't send it to bed. */
export const DROWSY_MS = 3000;
type Range = readonly [number, number];
const IDLE_MS: Range = [6000, 20_000];
const SIT_MS: Range = [10_000, 40_000];
/** Walk distance, art px. */
const WALK_PX: Range = [6, 40];
/** Fewer walk (or climb) frames than this aren't worth starting. */
const MIN_WALK_FRAMES = 4;
/**
 * A walk's start and its stop, beside its frames. Both may move it: the start may turn it, and the stop may be a corner
 * it turns at the top's end (`arrive`, when the corner pose doesn't fit). So each is reserved at the dearer cost.
 */
const START_STOP_MS = 2 * COST_MS.both;
/** A climb leg's stop: clinging again, or a corner or a door at the side's end, which moves it. */
const CLIMB_STOP_MS = COST_MS.both;
/** Climb leg distance, art px: a tall card's side takes several legs, so no single one blows the budget. */
const CLIMB_PX: Range = [10, 40];
/** Clinging still between climb legs. */
const HOLD_MS: Range = [2000, 8000];
/** Hanging under the bottom. */
const HANG_MS: Range = [8000, 25_000];
/** Arriving at an end of the top, the chance it turns the corner and climbs down (when there's an outline). */
export const CORNER_CHANCE = 0.5;
/**
 * A shelf is a regular spot (your call, C5b): it turns the top's corner on a door's side more often, mostly steps in
 * climbing past the door, and steps out at the door end a little more often than not. Simulated on T1's card, that's
 * about a quarter of the time on the shelf and the rest of the outline still travelled (DECISIONS.md, C5b). Without a
 * shelf none of these apply.
 */
export const DOOR_CORNER_CHANCE = 0.9;
export const STEP_IN_CHANCE = 0.7;
export const STEP_OUT_CHANCE = 0.6;
/** A climb leg the budget can't cover yet is tried again this much later. */
const RETRY_MS = 2000;
/** A floor's modes (the top's, or a shelf's): what it does there, and what the music can change (sleep, wake, a reaction). */
const AWAKE: readonly Mode[] = ["idle", "walk", "sit", "wake", "react", "nod"];
/** Where it stands rather than clings or hangs: it sleeps and reacts only there. */
const isFloor = (s: Surface) => s === "top" || s === "shelf";
/** A fall moves this often, whatever the `fall` animation's frame rate: falls are short. */
export const FALL_TICK_MS = 40;
/** A fall's first step, art px; each step after is 1 px longer, up to the skin format's longest step. */
const FALL_FIRST = 2;

/**
 * How it lives at one level of the music (B2a). `goal` is where it keeps to: anywhere on the outline; back to a floor
 * and on it (the top, or the shelf it's on); or its shelf (the top when there's none). A temper that `settles` only
 * sits once it's there, standing where its legs would hang over a part, until the music changes.
 */
interface Temper {
  idle: Range;
  sit: Range;
  /** Walk distance, art px. */
  walk: Range;
  /** When an idle ends on its floor: how likely an idle, a walk and a sit are. */
  weights: readonly [idle: number, walk: number, sit: number];
  /** Arriving at an end of the top, the chance it turns the corner: down a side with a shelf's door, or without one. */
  doorCorner: number;
  corner: number;
  /** Level with a shelf's door on a climb, the chance it steps in; at the door on the shelf, that it steps out. */
  stepIn: number;
  stepOut: number;
  hold: Range;
  hang: Range;
  goal: "anywhere" | "floor" | "shelf";
  settles: boolean;
}
type Goal = Temper["goal"];

/** With no level heard: as it lived before B2a (M2's numbers). */
const AS_BEFORE: Temper = {
  idle: IDLE_MS,
  sit: SIT_MS,
  walk: WALK_PX,
  weights: [1, 3, 2],
  doorCorner: DOOR_CORNER_CHANCE,
  corner: CORNER_CHANCE,
  stepIn: STEP_IN_CHANCE,
  stepOut: STEP_OUT_CHANCE,
  hold: HOLD_MS,
  hang: HANG_MS,
  goal: "anywhere",
  settles: false,
};

/**
 * Each level's temper (B2a: the owner's pick, all four options of the sheet, docs/DECISIONS.md 2026-11-21).
 * - Loud (C, bolder): the whole outline. Short rests and long walks; it nearly always turns the corner, and it
 *   leaves a shelf more readily than it steps onto one.
 * - Medium (A, calmer): the floor it's on. Long idles and sits, short walks, never a corner or a door.
 * - Quiet (A and C, settled): off to its shelf, or the top, in short rests and long walks, then it sits there still.
 *   D's listening pose replaces the sit once it's drawn.
 * Silent isn't a temper: it's no music (`hears`).
 */
export const TEMPERS: Readonly<Record<Exclude<Loudness, "silent">, Temper>> = {
  loud: {
    idle: [3000, 10_000],
    sit: [6000, 16_000],
    walk: [16, 60],
    weights: [1, 5, 1],
    doorCorner: 0.9,
    corner: 0.9,
    stepIn: 0.3,
    stepOut: 0.9,
    hold: [1200, 4000],
    hang: [6000, 16_000],
    goal: "anywhere",
    settles: false,
  },
  medium: {
    idle: [12_000, 30_000],
    sit: [20_000, 50_000],
    walk: [4, 16],
    weights: [2, 2, 3],
    doorCorner: 0,
    corner: 0,
    stepIn: 1,
    stepOut: 0,
    hold: [1500, 4000],
    hang: [8000, 20_000],
    goal: "floor",
    settles: false,
  },
  quiet: {
    idle: [1000, 3000],
    sit: [30_000, 90_000],
    walk: [24, 60],
    weights: [0, 1, 0],
    doorCorner: 1,
    corner: 0,
    stepIn: 1,
    stepOut: 0,
    hold: [600, 1500],
    hang: [1500, 4000],
    goal: "shelf",
    settles: true,
  },
};

/** At most one reaction to the music in this long (B2a, option B): a change of level it notices, or a new track. */
export const NOTICE_MS = 20_000;
/** Sitting down as the music drops to quiet (B), on its way to where it settles: a pause, then on it goes. */
const PAUSE_MS: Range = [2000, 5000];

/** It hears music: playing, and not silent to it (muted, at zero, or digital silence: B2). */
const hears = (world: World) => world.playing && world.loudness !== "silent";

/** One mulberry32 step: [a number in [0, 1), the next state]. */
function random(state: number): [number, number] {
  const a = (state + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}

type Shown = "mode" | "frame" | "surface" | "x" | "facing" | "air";

/**
 * What showing `b` after `a` costs (ms, `COST_MS`), 0 when nothing visible changed. It moves when its box does: another
 * surface, place or point in the air, another animation's anchor, or a turn (a mirrored anchor sits elsewhere in the
 * grid). Its art is redrawn when it's other art, or turned. Another animation or frame with the same art costs nothing:
 * the sprite's paths stay as they are (B2: a nod's up is its standing frame). On a side the art is the same whichever
 * way it climbs (place.ts), so a turn there isn't shown.
 */
export function changeCost(skin: Skin, a: Pick<Brain, Shown>, b: Pick<Brain, Shown>): number {
  const side = (s: Surface) => s === "left" || s === "right";
  const turned = a.facing !== b.facing && !(side(a.surface) && a.surface === b.surface);
  const anchor = (m: Mode) => animationOf(skin, m).anchor ?? skin.anchor;
  const [p, q] = [anchor(a.mode), anchor(b.mode)];
  const air = a.air === b.air || (!!a.air && !!b.air && a.air.x === b.air.x && a.air.y === b.air.y);
  const moved = a.surface !== b.surface || a.x !== b.x || !air || p.x !== q.x || p.y !== q.y || turned;
  const art = (p: Pick<Brain, "mode" | "frame">) => animationOf(skin, p.mode).frames[p.frame];
  const same = (x: readonly string[], y: readonly string[]) => x === y || (x.length === y.length && x.every((row, i) => row === y[i]));
  const redrawn = turned || ((a.mode !== b.mode || a.frame !== b.frame) && !same(art(a), art(b)));
  return moved && redrawn ? COST_MS.both : moved ? COST_MS.move : redrawn ? COST_MS.frame : 0;
}

/** A surface's length in positions (art px). */
function lengthOf(world: World, surface: Surface): number {
  if (surface === "shelf") return Math.max(1, world.shelf?.length ?? 1);
  if (surface === "top" || !world.around) return world.edge.length;
  return Math.max(1, surface === "bottom" ? world.around.bottom : world.around.side);
}

/** A working copy with helpers; every exported function returns a fresh Brain and leaves its input alone. */
class Draft {
  b: Brain;
  constructor(
    b: Brain,
    readonly skin: Skin,
    readonly world: World,
  ) {
    this.b = { ...b };
  }
  rand(): number {
    const [v, next] = random(this.b.rng);
    this.b.rng = next;
    return v;
  }
  between([lo, hi]: Range): number {
    return lo + Math.floor(this.rand() * (hi - lo + 1));
  }
  pick<T>(options: readonly (readonly [T, number])[]): T {
    let r = this.rand() * options.reduce((s, [, w]) => s + w, 0);
    for (const [v, w] of options) if ((r -= w) < 0) return v;
    return options[options.length - 1][0];
  }
  /** Changes in the minute before `now`. */
  recent(now: number): (readonly [number, number])[] {
    return this.b.changes.filter(([t]) => t > now - MINUTE);
  }
  /** What the changes in the minute before `now` cost, ms. */
  spent(now: number): number {
    return this.recent(now).reduce((sum, [, ms]) => sum + ms, 0);
  }
  /** The earliest time changes costing `ms` more fit in the budget (`now` if they fit already). */
  affordableAt(now: number, ms: number): number {
    const recent = this.recent(now);
    let over = recent.reduce((sum, [, c]) => sum + c, 0) + ms - BUDGET_MS_PER_MINUTE;
    if (over <= 0) return now;
    for (const [t, c] of recent) {
      over -= c;
      if (over <= 0) return t + MINUTE;
    }
    return now + MINUTE;
  }
  /** Sets the pose; records a change, and what it cost, when anything visible differs. */
  show(now: number, next: Partial<Pick<Brain, Shown>>) {
    const before = { ...this.b };
    Object.assign(this.b, next);
    if (this.b.mode !== "nod") this.b.dance = null;
    this.b.frameAt = now;
    const ms = changeCost(this.skin, before, this.b);
    if (ms > 0) this.b.changes = [...this.recent(now), [now, ms]];
  }
  canSitAt(x: number): boolean {
    // Anywhere on a shelf: the layer trims it to where every floor pose fits (measureShelf).
    if (this.b.surface === "shelf") return true;
    return !this.world.edge.noSit.some(([from, to]) => x >= from && x <= to);
  }
  /** On a side with a shelf's door (C5a), the position on it level with the shelf; else null. */
  doorOn(surface: Surface): number | null {
    const s = this.world.shelf;
    if (!s || !this.world.around || (surface !== "left" && surface !== "right") || !s.doors.includes(surface)) return null;
    return Math.max(0, Math.min(lengthOf(this.world, surface) - 1, s.at));
  }
  /** On the shelf, whether the end it's facing is a door. */
  doorAhead(facing: 1 | -1): boolean {
    return this.b.surface === "shelf" && this.doorOn(facing < 0 ? "left" : "right") !== null;
  }
  clampX(x: number, surface: Surface = this.b.surface): number {
    return Math.max(0, Math.min(lengthOf(this.world, surface) - 1, x));
  }
  /** How it lives at the level it hears (B2a); as before with none, and while it hears no music (it sleeps then). */
  temper(): Temper {
    const l = this.world.loudness;
    return l && l !== "silent" && this.world.playing ? TEMPERS[l] : AS_BEFORE;
  }
  /** Where it keeps to: its temper's goal, with the top for a shelf it can't get to (none, or no outline to climb). */
  goal(): Goal {
    const g = this.temper().goal;
    return g === "shelf" && !(this.world.shelf && this.world.around) ? "floor" : g;
  }
  atGoal(): boolean {
    const g = this.goal();
    return g === "anywhere" || (g === "floor" ? isFloor(this.b.surface) : this.b.surface === "shelf");
  }
  /** A sit's length: a short pause on its way to where it settles (B2a), else its temper's. */
  sitRange(): Range {
    const t = this.temper();
    return t.settles && !this.atGoal() ? PAUSE_MS : t.sit;
  }
  /** Settled where it keeps to (B2a, quiet): a sit there lasts until the music changes. */
  settledHere(): boolean {
    return this.temper().settles && this.atGoal() && this.canSitAt(this.b.x) && !this.world.reducedMotion;
  }
  /**
   * On its way to where it settles (B2a, quiet): it doesn't stop to blink, and a wait for the budget lasts exactly
   * until the next stretch fits, so the trip gets every change the budget has.
   */
  onItsWay(): boolean {
    return this.temper().settles && !this.atGoal();
  }
  /** The side with the shelf's door nearest along the top (a shelf has a door on one side, or on both). */
  doorSide(): Door {
    const doors = this.world.shelf?.doors ?? [];
    if (doors.length === 1) return doors[0];
    return this.b.x < lengthOf(this.world, this.b.surface) / 2 ? "left" : "right";
  }
  /** At the top's end it's facing, the chance it turns the corner down that side. */
  cornerChance(): number {
    const door = this.doorOn(this.b.facing < 0 ? "left" : "right") !== null;
    if (this.goal() === "shelf") return door ? 1 : 0;
    const t = this.temper();
    return door ? t.doorCorner : t.corner;
  }
  /**
   * On a side, heading for its goal (B2a): its shelf's door if this side has it, else the top; back to a floor, the
   * nearer of the top and this side's door. Anywhere: on the way it was going. A side's art is the same whichever way
   * it climbs (place.ts), so turning round there isn't a visible change. True when it's level with the door it wants.
   */
  aim(): boolean {
    const g = this.goal();
    if (g === "anywhere") return false;
    const door = this.doorOn(this.b.surface);
    const { x } = this.b;
    if (door !== null && (g === "shelf" || Math.abs(door - x) <= x)) {
      if (door === x) return true;
      this.b.facing = door > x ? 1 : -1;
    } else this.b.facing = -1;
    return false;
  }
  /** Back onto the top from wherever it is on the outline: a side's top corner, or straight up from the bottom. */
  toTop(now: number) {
    const { surface } = this.b;
    if (surface === "top") return;
    this.b.holding = false;
    const end = lengthOf(this.world, "top") - 1;
    if (surface === "left") this.show(now, { surface: "top", x: 0, facing: 1 });
    else if (surface === "right") this.show(now, { surface: "top", x: end, facing: -1 });
    else if (surface === "shelf") this.show(now, { surface: "top", x: this.clampX(Math.round((this.world.shelf?.left ?? 0) + this.b.x), "top") });
    else this.show(now, { surface: "top", x: this.clampX(this.b.x, "top") });
  }
  /**
   * Settles into the resting pose for the current music on its floor, starting a fresh mode: on the top, or on the
   * shelf it's on (C5a) while there is one and motion is allowed (else the top only, C3a).
   */
  rest(now: number) {
    const { reducedMotion } = this.world;
    this.b.after = null;
    if (!(this.b.surface === "shelf" && this.world.shelf && this.world.around && !reducedMotion)) this.toTop(now);
    this.b.loops = 0;
    this.b.still = reducedMotion;
    if (!hears(this.world)) {
      this.b.quietSince ??= now;
      this.show(now, { mode: "sleep", frame: 0 });
    } else if (reducedMotion) {
      // A still pose: sitting where it can, standing where its legs would hang over a part. (`until` is never due
      // under reduced motion; it's set anyway so no state ever carries a stale one.)
      this.b.until = now + this.between(this.temper().idle);
      this.show(now, { mode: this.canSitAt(this.b.x) ? "sit" : "idle", frame: 0 });
    } else this.stand(now, this.temper().idle);
  }
  /** The beat it keeps time with while it hears music and may move (B2); null otherwise. */
  grid(): Grid | null {
    return hears(this.world) && !this.world.reducedMotion ? this.b.beat : null;
  }
  /**
   * A rest standing on a floor, for `range` ms: a dance if it can (B2), else standing still, as before. `place` is
   * where, when it isn't where it is (round a corner onto a floor): shown in the same change.
   */
  stand(now: number, range: Range, place: Partial<Pick<Brain, "surface" | "x" | "facing">> = {}) {
    this.b.until = now + this.between(range);
    if (!this.dance(now, place)) this.show(now, { ...place, mode: "idle", frame: 0 });
  }
  /**
   * Dances for the rest of its stand (B2, B's nod) if it can: on a floor with a beat and a skin that nods, not on its
   * way to settle (B2a, quiet), and with room in the budget for every nod. The stand stretches to whole bars after its
   * first nod, which comes on the first beat at least a quarter beat away. It nods on every beat up to
   * `NOD_EVERY_BEAT_BPM` and on every other one above; on every other one too when the budget can't cover every beat,
   * and not at all when it can't cover that. It starts standing (the nod's second frame, its standing art).
   */
  dance(now: number, place: Partial<Pick<Brain, "surface" | "x" | "facing">> = {}): boolean {
    const g = this.grid();
    if (!g || !this.skin.animations.nod || !isFloor(place.surface ?? this.b.surface) || this.b.air || this.temper().settles) return false;
    const first = onGrid(g.period, g.at, now + g.period / 4);
    const beats = BAR * Math.max(1, Math.ceil((this.b.until - first) / (BAR * g.period)));
    // Its first change is standing where it starts (the stop of a walk, or the end of a corner), shown below.
    const start = changeCost(this.skin, this.b, { ...this.b, ...place, mode: "nod", frame: 1 });
    for (const every of bpmOf(g) > NOD_EVERY_BEAT_BPM ? ([2] as const) : ([1, 2] as const)) {
      // A nod is two frame swaps: down, and back up.
      if (this.affordableAt(now, start + Math.ceil(beats / every) * 2 * COST_MS.frame) > now) continue;
      this.b.dance = { every, next: first };
      this.b.until = first + beats * g.period;
      this.b.loops = 0;
      this.show(now, { ...place, mode: "nod", frame: 1 });
      return true;
    }
    return false;
  }
  /** On the beat (B2): down on its next nod's beat, then back up on the half-beat after it. */
  nod(now: number) {
    const g = this.b.beat;
    if (this.b.frame === 1 && g && this.b.dance) {
      this.b.dance = { ...this.b.dance, next: onGrid(g.period, g.at, now + (this.b.dance.every - 0.5) * g.period) };
      this.show(now, { frame: 0 });
    } else this.show(now, { frame: 1 });
  }
  /** Stops dancing (B2): standing again, its stand going on as a plain one. Up already, nothing changes on screen. */
  stopDancing(now: number) {
    if (this.b.mode === "nod") this.show(now, { mode: "idle", frame: 0 });
  }
  /** The beat changed (B2): a dance starts again at the new tempo if it can, and a plain stand becomes one. */
  beatChanged(now: number) {
    this.stopDancing(now);
    if (this.b.mode === "idle") this.dance(now);
  }
  /**
   * Idle is over: walk, sit or idle on; settled (B2a, quiet), it sits; on its way to its shelf, it walks there. After a
   * dance it moves on rather than stand again (B2, 1c): a walk or a sit, if either can happen.
   */
  choose(now: number) {
    const t = this.temper();
    if (t.settles && this.atGoal()) return this.sitStill(now);
    if (this.goal() === "shelf" && this.b.surface === "top") return this.headForShelf(now);
    const walk = this.planWalk(now);
    const danced = this.b.mode === "nod";
    const options: [Mode, number][] = danced ? [] : [["idle", t.weights[0]]];
    if (walk) options.push(["walk", t.weights[1]]);
    if (this.canSitAt(this.b.x)) options.push(["sit", t.weights[2]]);
    if (!options.length) options.push(["idle", 1]);
    const mode = this.pick(options);
    this.b.loops = 0;
    if (mode === "walk" && walk) {
      this.b.target = walk.target;
      this.show(now, { mode: "walk", frame: 0, facing: walk.facing });
    } else if (mode === "sit") {
      this.b.until = now + this.between(t.sit);
      this.show(now, { mode: "sit", frame: 0 });
    } else this.stand(now, t.idle);
  }
  /** Settled (B2a, quiet): it sits where it is, or stands where its legs would hang over a part. */
  sitStill(now: number) {
    this.b.loops = 0;
    this.b.until = now + this.between(this.temper().sit);
    this.show(now, { mode: this.canSitAt(this.b.x) ? "sit" : "idle", frame: 0 });
  }
  /**
   * On the top, quiet, with a shelf (B2a): along the top to the end above its door, and round that corner. A walk the
   * budget can't cover yet waits a moment, standing; a short last stretch to the corner is still worth walking.
   */
  headForShelf(now: number) {
    const t = this.temper();
    this.b.loops = 0;
    const facing: 1 | -1 = this.doorSide() === "left" ? -1 : 1;
    const end = facing < 0 ? 0 : lengthOf(this.world, "top") - 1;
    if (this.b.x === end) {
      this.b.facing = facing; // turnDown shows where it goes: one change
      return this.turnDown(now);
    }
    const distance = Math.min(this.between(t.walk), Math.abs(end - this.b.x));
    const { frames, moved } = this.framesFor("walk", distance, now, START_STOP_MS);
    if (moved === 0 || (frames < MIN_WALK_FRAMES && moved < distance)) {
      this.b.until = Math.max(now + t.idle[0], this.affordableAt(now, MIN_WALK_FRAMES * COST_MS.both + START_STOP_MS));
      return this.show(now, { mode: "idle", frame: 0 });
    }
    this.b.target = this.b.x + facing * Math.min(moved, distance);
    this.show(now, { mode: "walk", frame: 0, facing });
  }
  /**
   * The level changed (B2a). A long rest is cut to the new level's length, so its next choice comes as soon as that
   * level would have it; the move it's in goes on. Then, if it's awake on a floor and hasn't reacted to the music in
   * `NOTICE_MS` (B): rising into loud, it perks up (the reaction a new track gets); dropping to quiet, it sits down.
   * A level changes every few seconds in some music, so unlike a new track's reaction these wait for room in the
   * budget: without it, it doesn't react, and the next change of level may.
   */
  heard(now: number, from: Loudness | undefined, to: Loudness | undefined) {
    const { mode, holding } = this.b;
    const t = this.temper();
    const rest = mode === "idle" || mode === "nod" ? t.idle : mode === "sit" ? this.sitRange() : mode === "hang" ? t.hang : mode === "climb" && holding ? t.hold : null;
    if (rest) this.b.until = Math.min(this.b.until, now + this.between(rest));
    if (!from || !to || this.world.reducedMotion || this.b.air || !isFloor(this.b.surface)) return;
    if (this.b.noticedAt !== null && now - this.b.noticedAt < NOTICE_MS) return;
    // Perking up is the reaction's frames and the rest after it; sitting down is one change.
    const perks = to === "loud" && (mode === "idle" || mode === "nod" || mode === "walk" || mode === "sit");
    const sits = to === "quiet" && (mode === "idle" || mode === "nod" || mode === "walk") && this.canSitAt(this.b.x);
    if (!(perks || sits) || this.affordableAt(now, (perks ? this.skin.animations.react.frames.length + 1 : 1) * COST_MS.frame) > now) return;
    if (perks) {
      this.b.noticedAt = now;
      this.b.loops = 0;
      this.b.still = false;
      this.show(now, { mode: "react", frame: 0 });
    } else {
      this.b.noticedAt = now;
      this.b.loops = 0;
      this.b.until = now + this.between(this.sitRange());
      this.show(now, { mode: "sit", frame: 0 });
    }
  }
  /**
   * How many frames of `name` it takes to move up to `distance` art px within the budget, keeping `reserveMs` for
   * the start and the stop. A frame that moves it costs a walk frame (`COST_MS.both`), one that doesn't a frame swap
   * (the bookworm's tail catching up).
   */
  framesFor(name: "walk" | "climb", distance: number, now: number, reserveMs: number): { frames: number; moved: number } {
    const anim = this.skin.animations[name];
    let left = BUDGET_MS_PER_MINUTE - this.spent(now) - reserveMs;
    let frames = 0;
    let moved = 0;
    while (moved < distance) {
      const step = stepPx(name, anim, (frames + 1) % anim.frames.length);
      const ms = step > 0 ? COST_MS.both : COST_MS.frame;
      if (ms > left) break;
      left -= ms;
      frames++;
      moved += step;
    }
    return { frames, moved };
  }
  /** A walk that fits the edge and the budget, or null. */
  planWalk(now: number): { target: number; facing: 1 | -1 } | null {
    const length = lengthOf(this.world, this.b.surface);
    const room = (f: 1 | -1) => (f > 0 ? length - 1 - this.b.x : this.b.x);
    let facing: 1 | -1 = this.rand() < 0.5 ? -1 : 1;
    const wanted = this.between(this.temper().walk);
    // On an outline, a walk may run out at the top's end, where the corner is (C3a), or at a shelf's door (C5a);
    // anywhere else it turns back.
    const turns = (f: 1 | -1) => (this.b.surface === "shelf" ? this.doorAhead(f) : !!this.world.around);
    if (room(facing) < wanted && !(turns(facing) && room(facing) > 0)) facing = facing > 0 ? -1 : 1;
    const distance = Math.min(wanted, room(facing));
    // Each walk frame is a change; the start and the stop are two more.
    const { frames, moved } = this.framesFor("walk", distance, now, START_STOP_MS);
    if (frames < MIN_WALK_FRAMES || moved === 0) return null;
    return { target: this.b.x + facing * Math.min(moved, distance), facing };
  }
  /** Down a side from the top's end it's facing (C3a): it clings at the side's top before its first leg. */
  /**
   * Rounds a corner (C3c): the corner pose (`over` or `under`) on `side` at `x`, played once, then `to`. Without
   * the pose, or with no room in the budget for it and the arrival after it, straight to `to` in one change, as before.
   */
  turn(now: number, pose: "over" | "under", side: Surface, x: number, to: Turn) {
    const anim = this.skin.animations[pose];
    if (!anim || this.affordableAt(now, (anim.frames.length + 1) * COST_MS.both) > now) return this.arrive(now, to);
    this.b.after = to;
    this.b.holding = false;
    this.b.loops = 0;
    this.show(now, { surface: side, x, facing: to.facing, mode: pose, frame: 0 });
  }
  /** Round the corner: on where it was going, starting that mode afresh (a climb clings first). */
  arrive(now: number, to: Turn) {
    this.b.after = null;
    if (to.surface === "shelf" && !this.world.shelf) return this.rest(now); // the shelf went away meanwhile
    this.b.loops = 0;
    this.b.holding = to.mode === "climb";
    const t = this.temper();
    if (to.mode === "idle") return this.stand(now, t.idle, { surface: to.surface, x: to.x, facing: to.facing });
    this.b.until = now + this.between(to.mode === "climb" ? t.hold : t.hang);
    this.show(now, { surface: to.surface, x: to.x, facing: to.facing, mode: to.mode, frame: 0 });
  }
  turnDown(now: number) {
    const side: Surface = this.b.facing < 0 ? "left" : "right";
    this.turn(now, "over", side, 0, { surface: side, x: 0, facing: 1, mode: "climb" });
  }
  /**
   * Clinging is over: climb the next leg if the budget covers it, else try again a little later. Heading for a floor
   * (B2a), it climbs towards it, and steps in at once when it's level with the door it wants.
   */
  climbLeg(now: number) {
    if (this.aim()) {
      // Stepping in is a change, and a hold's end reserved none: it waits for room, as a leg does.
      const room = this.affordableAt(now, COST_MS.both);
      if (room > now) this.b.until = room;
      else this.stepIn(now);
      return;
    }
    const room = this.b.facing > 0 ? lengthOf(this.world, this.b.surface) - 1 - this.b.x : this.b.x;
    if (room === 0) return this.climbArrived(now); // the side shrank under it: it's at the corner already
    // A leg that would pass a shelf's door stops level with it (C5a), where it may step in.
    const door = this.doorOn(this.b.surface);
    const toDoor = door !== null && (this.b.facing > 0 ? door > this.b.x : door < this.b.x) ? Math.abs(door - this.b.x) : Infinity;
    const distance = Math.min(this.between(CLIMB_PX), room, toDoor);
    // Each frame is a change, and stopping to cling (frame 0 again) is one more.
    const { frames, moved } = this.framesFor("climb", distance, now, CLIMB_STOP_MS);
    if (moved === 0 || (frames < MIN_WALK_FRAMES && moved < distance)) {
      this.b.until = this.onItsWay() ? Math.max(now + this.temper().hold[0], this.affordableAt(now, MIN_WALK_FRAMES * COST_MS.both + CLIMB_STOP_MS)) : now + RETRY_MS;
      return;
    }
    this.b.holding = false;
    this.b.target = this.b.x + this.b.facing * Math.min(moved, distance);
    // Not a visible change (it's still in its rest frame), but its first step is a frame from now, not from when the
    // hold began: else every frame since then would come due at once, a jump.
    this.b.frameAt = now;
  }
  /** A climb leg arrived: on round the next corner at a side's end, maybe in at a shelf's door, else cling a while. */
  climbArrived(now: number) {
    const { surface, x, facing } = this.b;
    const left = surface === "left";
    this.b.loops = 0;
    if (facing > 0 && x === lengthOf(this.world, surface) - 1) {
      const bottomEnd = lengthOf(this.world, "bottom") - 1;
      this.turn(now, "under", surface, x, { surface: "bottom", x: left ? 0 : bottomEnd, facing: left ? 1 : -1, mode: "hang" });
    } else if (facing < 0 && x === 0) {
      const topEnd = lengthOf(this.world, "top") - 1;
      this.turn(now, "over", surface, 0, { surface: "top", x: left ? 0 : topEnd, facing: left ? 1 : -1, mode: "idle" });
    } else if (x === this.doorOn(surface) && this.rand() < this.temper().stepIn) {
      this.stepIn(now);
    } else {
      this.b.holding = true;
      this.b.until = now + this.between(this.temper().hold);
      this.show(now, { frame: 0 });
    }
  }
  /** Level with a shelf's door on a climb (C5a): in onto the shelf's end there, facing along it. */
  stepIn(now: number) {
    const left = this.b.surface === "left";
    const to: Turn = { surface: "shelf", x: left ? 0 : lengthOf(this.world, "shelf") - 1, facing: left ? 1 : -1, mode: "idle" };
    this.turn(now, "over", this.b.surface, this.b.x, to);
  }
  /** At a shelf's door (C5a): out onto that side, clinging there before it climbs on, up or down. */
  stepOut(now: number) {
    const side: Surface = this.b.facing < 0 ? "left" : "right";
    const last = lengthOf(this.world, side) - 1;
    const x = this.doorOn(side) ?? 0;
    const down = x === 0 ? true : x === last ? false : this.rand() < 0.5;
    this.turn(now, "over", side, x, { surface: side, x, facing: down ? 1 : -1, mode: "climb" });
  }
  /**
   * Done hanging: back up the nearer side. It can't move along the bottom (§9), so on its way to a shelf whose door is
   * on the other side (B2a), it goes round by the top.
   */
  leaveBottom(now: number) {
    const side: Surface = this.b.x < lengthOf(this.world, "bottom") / 2 ? "left" : "right";
    const last = lengthOf(this.world, side) - 1;
    this.turn(now, "under", side, last, { surface: side, x: last, facing: -1, mode: "climb" });
  }
  /**
   * One step of a fall: it speeds up as it goes. Reaching a turn (it hit the artwork, or it's under the card), it
   * stops there and starts slowly again; when the next step would reach the end, it lands or grabs on.
   */
  fallStep(now: number) {
    const { air, fall } = this.b;
    if (!air || !fall) return this.rest(now); // never happens; it must not get stuck in the air if it does
    const [next, ...rest] = fall.path;
    if (!next) return this.settle(now, fall.to);
    const dx = next.x - air.x;
    const dy = next.y - air.y;
    const far = Math.hypot(dx, dy);
    if (far <= fall.step && !rest.length) return this.settle(now, fall.to);
    const anim = this.skin.animations.fall;
    let frame = this.b.frame;
    if (now >= this.b.until) {
      frame = (frame + 1) % anim.frames.length;
      this.b.until = now + frameMs(anim, frame);
    }
    if (far <= fall.step) {
      this.b.fall = { to: fall.to, path: rest, step: FALL_FIRST };
      return this.show(now, { frame, air: next });
    }
    const k = fall.step / far;
    this.b.fall = { to: fall.to, path: fall.path, step: Math.min(MAX_STEP, fall.step + 1) };
    this.show(now, { frame, air: { x: air.x + dx * k, y: air.y + dy * k } });
  }
  /**
   * On a surface after a drop (C4a): landing on the top or a shelf (C5a), clinging to a side or hanging under the
   * bottom. Under reduced motion, or on a surface that's no longer there, it rests on the top instead.
   */
  settle(now: number, to: Landing) {
    this.b.fall = null;
    this.b.loops = 0;
    this.b.still = false;
    const on = { air: null, surface: to.surface, x: this.clampX(to.x, to.surface), facing: to.facing };
    if (this.world.reducedMotion || (to.surface !== "top" && !this.world.around) || (to.surface === "shelf" && !this.world.shelf)) {
      // Not shown on its own: rest() shows where it ends up, one change.
      Object.assign(this.b, on);
      return this.rest(now);
    }
    if (isFloor(to.surface)) return this.show(now, { ...on, mode: "land", frame: 0 });
    if (to.surface === "bottom") {
      this.b.until = now + this.between(this.temper().hang);
      return this.show(now, { ...on, mode: "hang", frame: 0 });
    }
    this.b.holding = true;
    this.b.until = now + this.between(this.temper().hold);
    this.show(now, { ...on, mode: "climb", frame: 0 });
  }
  /** Advances the current mode by one frame, or ends it. */
  nextFrame(now: number) {
    const { mode, frame } = this.b;
    const anim = animationOf(this.skin, mode);
    // On its way to where it settles (B2a), it doesn't stop to blink: the loop's next start is skipped, unseen.
    if (frame === 0 && anim.loop && mode !== "walk" && isFloor(this.b.surface) && this.onItsWay()) {
      this.b.frameAt = now;
      return;
    }
    const last = frame === anim.frames.length - 1;
    // A corner pose plays once, then on to where it was going (C3c).
    if (last && (mode === "over" || mode === "under")) return this.b.after ? this.arrive(now, this.b.after) : this.rest(now);
    // Wake, react and land play once. A climb always cycles: its frames are what move it.
    if (last && !anim.loop && mode !== "climb") return this.rest(now);
    const next = last ? 0 : frame + 1;
    if (next === 0) this.b.loops++;
    if (mode === "walk" || mode === "climb") {
      const from = this.b.x;
      const want = this.b.facing * stepPx(mode, anim, next);
      let x = this.clampX(from + want);
      // A climb heading for a shelf's door stops level with it (C5a), not a stride past, where it may step in.
      const door = mode === "climb" ? this.doorOn(this.b.surface) : null;
      if (door !== null && this.b.target === door && (this.b.facing > 0 ? x > door : x < door)) x = door;
      const arrived = this.b.facing > 0 ? x >= this.b.target : x <= this.b.target;
      this.show(now, { frame: next, x });
      if (arrived || (want !== 0 && x === from)) this.b.target = x; // there, or stopped by the end of the edge
      return;
    }
    this.show(now, { frame: next });
    if (mode === "sleep" && next === 0 && this.b.loops >= SLEEP_LOOPS) this.b.still = true;
  }
}

type DueKind = "drowsy" | "arrive" | "until" | "frame" | "fall";

/**
 * When the frame it shows is over, no earlier than `from` (room in the budget), in time with the beat `g` (B2, A): a
 * walk's or a climb's frames on its steps (`stepOf`), a hang's sway every second beat, and a resting frame that lasts
 * half a beat or more (its eyes open between blinks) on a beat. A shorter frame (a blink), a reaction, a fall and a
 * corner keep their own length.
 */
function frameDue(b: Brain, anim: SkinAnimation, g: Grid | null, from: number): number {
  const ms = frameMs(anim, b.frame);
  const end = Math.max(from, b.frameAt + ms);
  if (!g) return end;
  if (b.mode === "walk" || b.mode === "climb") {
    const step = stepOf(g);
    return onGrid(step, g.at, Math.max(from, b.frameAt + step / 2));
  }
  if (b.mode === "hang") return onGrid(2 * g.period, g.at, Math.max(from, b.frameAt + g.period));
  if ((b.mode === "idle" || b.mode === "sit") && ms >= g.period / 2) return onGrid(g.period, g.at, end);
  return end;
}

/** The next due change and its kind; on a tie the earlier kind in this order wins. */
function nextDue(b: Brain, skin: Skin, world: World): { at: number; kind: DueKind } | null {
  // A fall always finishes, music or not: the pointer caused it.
  if (b.mode === "fall") return { at: b.frameAt + FALL_TICK_MS, kind: "fall" };
  // Off a floor with the music off, it holds where it is: there's no sleeping on a side (C3a). Carried, it dangles
  // whatever the music does. Music it can't hear (muted, B2a) is music off.
  const music = hears(world);
  if (!isFloor(b.surface) && !music && !b.air) return null;
  const d = new Draft(b, skin, world);
  const candidates: [number, DueKind][] = [];
  if (AWAKE.includes(b.mode) && !music && b.quietSince !== null) candidates.push([b.quietSince + DROWSY_MS, "drowsy"]);
  if (!world.reducedMotion && !b.still) {
    const anim = animationOf(skin, b.mode);
    // In time with the beat it keeps, while it hears music (B2).
    const g = music ? b.beat : null;
    const onHalf = (at: number) => (g ? onGrid(g.period / 2, g.at, at) : at);
    const frameEnd = frameDue(b, anim, g, -Infinity);
    const moving = b.mode === "walk" || (b.mode === "climb" && !b.holding);
    if (moving && b.x === b.target) candidates.push([frameEnd, "arrive"]);
    // Ending an idle, a sit, a hang or a dance (standing, B2) is a change too, so it waits for room in the budget like a
    // blink does. With a beat it ends on a half-beat, so what comes next starts in time.
    if ((b.mode === "idle" || b.mode === "sit" || b.mode === "hang" || (b.mode === "nod" && b.frame === 1)) && music)
      candidates.push([onHalf(Math.max(b.until, d.affordableAt(b.frameAt, COST_MS.both))), "until"]);
    // A clinging climber plans its next leg, budget and all, when the hold is over.
    // A hang that doesn't loop holds its last frame until it lets go.
    const hangHeld = b.mode === "hang" && !anim.loop && b.frame === anim.frames.length - 1;
    if (b.mode === "climb" && b.holding) candidates.push([onHalf(b.until), "until"]);
    else if (b.mode === "nod") {
      // Dancing (B2): back up on the half-beat after a nod, and down on its next nod's beat. The budget was checked for
      // every nod when the dance began. Without a beat (setWorld stops the dance first) it stands up at once.
      // Its nods and its end are beats apart, so a nod is before the end by half a beat or more: a hair's float error
      // (the grid's beats computed one way, the end another) once let in one nod more than the budget had covered.
      if (b.frame === 0) candidates.push([g ? b.frameAt + g.period / 2 : b.frameAt, "frame"]);
      else if (g && b.dance && b.dance.next < b.until - g.period / 2) candidates.push([b.dance.next, "frame"]);
    } else if (!hangHeld && (moving || anim.frames.length > 1 || !anim.loop)) {
      // Starting another loop of a resting animation is optional: only when the budget covers the whole loop.
      const optional = anim.loop && !moving && b.frame === 0;
      candidates.push([optional ? frameDue(b, anim, g, d.affordableAt(b.frameAt, anim.frames.length * COST_MS.frame)) : frameEnd, "frame"]);
    }
  }
  let best: { at: number; kind: DueKind } | null = null;
  for (const [at, kind] of candidates) if (!best || at < best.at) best = { at, kind };
  return best;
}

export function pose(b: Brain): Pose {
  return { animation: b.mode, frame: b.frame, surface: b.surface, x: b.x, facing: b.facing, air: b.air };
}

/** A new brain somewhere on the top edge: awake if the music is playing, asleep if not. */
export function createBrain(skin: Skin, world: World, now: number, seed: number): Brain {
  for (const name of REQUIRED_ANIMATIONS) if (!skin.animations[name]) throw new Error(`skin ${skin.id} lacks ${name}`);
  const d = new Draft(
    {
      mode: "idle",
      frame: 0,
      surface: "top",
      x: 0,
      facing: 1,
      holding: false,
      frameAt: now,
      until: now,
      target: 0,
      loops: 0,
      air: null,
      fall: null,
      after: null,
      still: false,
      quietSince: null,
      noticedAt: null,
      beat: follow(null, world.beat),
      dance: null,
      rng: seed >>> 0,
      changes: [],
    },
    skin,
    world,
  );
  d.b.x = d.between([0, Math.max(0, world.edge.length - 1)]);
  d.b.facing = d.rand() < 0.5 ? -1 : 1;
  d.rest(now);
  d.b.changes = [];
  return d.b;
}

/** When the next visible change is due, or null when the creature holds still until something happens. */
export function nextChangeAt(b: Brain, skin: Skin, world: World): number | null {
  return nextDue(b, skin, world)?.at ?? null;
}

/** Applies every change due at or before `now`. */
export function advance(b: Brain, skin: Skin, world: World, now: number): Brain {
  let current = b;
  for (let guard = 0; guard < 100_000; guard++) {
    const due = nextDue(current, skin, world);
    if (!due || due.at > now) return current;
    current = step(current, skin, world, due.at, due.kind);
  }
  throw new Error("companion brain: runaway loop");
}

function step(b: Brain, skin: Skin, world: World, t: number, kind: DueKind): Brain {
  const d = new Draft(b, skin, world);
  if (kind === "drowsy") d.rest(t); // the music is off: it falls asleep
  else if (kind === "fall") d.fallStep(t);
  else if (kind === "arrive") {
    const end = b.facing < 0 ? b.x === 0 : b.x === lengthOf(world, b.surface) - 1;
    if (b.mode === "climb") d.climbArrived(t);
    // At a shelf's door it may step out onto the side (C5a); at the top's end, on an outline, it may turn the corner
    // (the walk planner let it run out there).
    else if (b.surface === "shelf" && end && d.doorAhead(b.facing) && d.rand() < d.temper().stepOut) d.stepOut(t);
    else if (b.surface === "top" && world.around && end && d.rand() < d.cornerChance()) d.turnDown(t);
    else {
      d.b.loops = 0;
      d.stand(t, d.temper().idle);
    }
  } else if (kind === "until") {
    // Settled (B2a, quiet), a sit goes on until the music changes: no visible change.
    if (b.mode === "sit" && d.settledHere()) d.b.until = t + d.between(d.temper().sit);
    else if (b.mode === "sit") d.rest(t);
    else if (b.mode === "hang") d.leaveBottom(t);
    else if (b.mode === "climb") d.climbLeg(t);
    else d.choose(t);
  } else if (b.mode === "nod") d.nod(t);
  else d.nextFrame(t);
  return d.b;
}

/** The music (whether it plays, how loud it is), the motion setting or the outline changed. */
export function setWorld(b: Brain, skin: Skin, prev: World, world: World, now: number): Brain {
  const d = new Draft(b, skin, world);
  // The beat it keeps time with (B2), first, so a rest below already keeps it.
  const beatChanged = prev.beat?.bpm !== world.beat?.bpm || prev.beat?.at !== world.beat?.at;
  if (beatChanged) d.b.beat = follow(b.beat, world.beat);
  d.b.target = d.clampX(b.target);
  // In the air, `x` is where it was: it isn't shown, and a drop finds a new place anyway.
  if (!b.air && d.clampX(b.x) !== b.x) d.show(now, { x: d.clampX(b.x) });
  // Reduced motion puts it back on the top in a still pose; so does losing the outline or the shelf it was on. Falling,
  // it lands now (settle() rests it on the top). Carried, it stays in the pointer's hand.
  const shelfGone = (b.surface === "shelf" || b.after?.surface === "shelf") && !world.shelf;
  if (world.reducedMotion !== prev.reducedMotion || (b.surface !== "top" && !world.around) || shelfGone) {
    if (b.fall) {
      d.settle(now, b.fall.to);
      return d.b;
    }
    if (!b.air) {
      d.rest(now);
      return d.b;
    }
  }
  // Music it can't hear (muted: B2a) starts and stops like playback does.
  const music = hears(world);
  const before = hears(prev);
  if (music && !before) {
    d.b.quietSince = null;
    d.b.until = Math.max(d.b.until, now); // an idle that ran out during a short pause ends now, not in the past
    if (!isFloor(b.surface) && !b.air) d.b.frameAt = now; // held still off a floor: its frames start again from now
    if (b.mode === "sleep") {
      if (world.reducedMotion) d.rest(now);
      else {
        d.b.loops = 0;
        d.b.still = false;
        d.show(now, { mode: "wake", frame: 0 });
      }
    }
  } else if (!music && before) {
    d.b.quietSince = now;
    d.stopDancing(now);
    // Rounding a corner (C3c), it gets there first.
    if (d.b.after) d.arrive(now, d.b.after);
    // Off a floor it holds still where it is: clinging in a climb's rest frame, or in the hang's (C3a).
    if (!isFloor(d.b.surface) && !d.b.air) {
      if (d.b.mode === "climb") d.b.holding = true;
      d.show(now, { frame: 0 });
    }
  } else if (music && prev.loudness !== world.loudness) d.heard(now, prev.loudness, world.loudness);
  if (beatChanged && music) d.beatChanged(now);
  if (d.b.mode === "sit" && !d.canSitAt(d.b.x)) d.rest(now);
  return d.b;
}

/**
 * A new track started: a little reaction, if it's awake on a floor and motion is allowed. It counts as its latest
 * reaction to the music (B2a: a change of level right after it isn't noticed).
 */
export function trackChanged(b: Brain, skin: Skin, world: World, now: number): Brain {
  if (world.reducedMotion || !hears(world) || !isFloor(b.surface) || !AWAKE.includes(b.mode)) return b;
  const d = new Draft(b, skin, world);
  d.b.loops = 0;
  d.b.still = false;
  d.b.noticedAt = now;
  d.show(now, { mode: "react", frame: 0 });
  return d.b;
}

/**
 * Clicked (C4a): a reaction, if it's awake on a floor (the top, or a shelf: C5a). Asleep, it stirs (`wake`) and, with
 * the music still off, dozes off again. Nothing while it's reacting or waking already, off a floor or in the air, or
 * under reduced motion.
 */
export function poke(b: Brain, skin: Skin, world: World, now: number): Brain {
  const ready = b.mode === "idle" || b.mode === "walk" || b.mode === "sit" || b.mode === "sleep" || b.mode === "nod";
  if (world.reducedMotion || !isFloor(b.surface) || b.air || !ready) return b;
  const d = new Draft(b, skin, world);
  d.b.loops = 0;
  d.b.still = false;
  if (b.mode === "sleep") {
    // The drowsy timer starts over, or it would cut the wake short at once.
    if (!hears(world)) d.b.quietSince = now;
    d.show(now, { mode: "wake", frame: 0 });
  } else d.show(now, { mode: "react", frame: 0 });
  return d.b;
}

/** Picked up (C4a): it dangles at `at` until it's dropped, playing `held` as the budget allows. */
export function pickUp(b: Brain, skin: Skin, world: World, now: number, at: Point): Brain {
  const d = new Draft(b, skin, world);
  d.b.holding = false;
  d.b.fall = null;
  d.b.after = null;
  d.b.loops = 0;
  d.b.still = false;
  d.show(now, { mode: "held", frame: 0, air: at });
  return d.b;
}

/** Carried to `at`: it follows the pointer, which isn't one of its own changes, so the budget doesn't count it. */
export function carry(b: Brain, at: Point): Brain {
  if (b.mode !== "held" || (b.air?.x === at.x && b.air.y === at.y)) return b;
  return { ...b, air: at };
}

/**
 * Let go (C4a). A landing with `via` it falls to (place.ts `landingFor` decides: onto the top from above it, or down
 * the card's face to the bottom); one without it grabs at once. Under reduced motion it rests on the top, no fall.
 */
export function drop(b: Brain, skin: Skin, world: World, now: number, to: Landing): Brain {
  if (b.mode !== "held" || !b.air) return b;
  const d = new Draft(b, skin, world);
  // On a side it grabs on from the last turn: the fall's last leg is only to the top, a shelf or the bottom.
  const path = to.via ? [...to.via, ...(to.surface === "left" || to.surface === "right" ? [] : [to.at])] : [];
  const short = path.length === 1 && Math.hypot(path[0].x - b.air.x, path[0].y - b.air.y) <= FALL_FIRST;
  if (world.reducedMotion || !path.length || short) {
    d.settle(now, to);
    return d.b;
  }
  d.b.fall = { to, path, step: FALL_FIRST };
  d.b.until = now + frameMs(skin.animations.fall, 0);
  d.show(now, { mode: "fall", frame: 0 });
  return d.b;
}
