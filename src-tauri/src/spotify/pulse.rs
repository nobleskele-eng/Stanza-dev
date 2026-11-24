// A beat the pet could dance to (B2, PLAN.md §4d): a steady pulse, found in the same meter reads as the level.
// `volume.rs` feeds each read here while it listens, as it does `hearing::Ear`. This file is the pure part,
// unit-tested without Core Audio. Nothing in the player uses it yet: the dance is a later step, with its own design
// round.
//
// What it hears. One read of the meter is the loudest moment of about the last 100 ms (P2a, DECISIONS.md
// 2026-11-20), so a beat shows as a rise at the first read after it. The onsets are those rises, in dB, each weighted
// by its size. Once a second:
//  1. The onsets of the last second are scored against the beats it predicted a second earlier, from older reads
//     only: how close each fell to a predicted beat (the cosine of the miss: 1 on a beat, -1 halfway between two), in
//     a running mean over ~7 s. That is what "steady" means here: its predictions keep coming true. Two windows a
//     second apart share most of their reads, so they agree even on noise; only reads that came after a prediction
//     can test it.
//  2. It estimates the beat afresh from the last 8 s: the tempo whose beats and half-beats the onsets fall on most
//     closely (a tempogram on the onsets' own times, not whole lags, as P2a advised), searched over two octaves so no
//     common tempo sits near an end of the search, then heard in the octave 70–140 BPM (150 as 75, 60 as 120). From
//     the first beat it reports, it holds that octave for the rest of the track, so a tempo near 140 isn't heard as
//     70 now and then (P2a: "choose the octave once per track and hold it").
//     Each estimate has two levels of the same pulse: the beats, and the half-beats between them (twice the tempo).
//     Each level is a line: carried on from the last estimate's that is the same beat (about the same tempo, its beats
//     on those), with the trust that beat has earned, or else new, with none, so a beat it hasn't predicted yet earns
//     its own. The beats are steady once their running mean passes 0.25 after at least 6 of their own checks (12 s
//     after listening began at the soonest), and unsteady when it falls below 0.15; the half-beats need 0.4 and 0.25.
//  3. The beat it reports is a steady line, held: it follows the estimates that are the same beat, keeps its own beats
//     through those that aren't, and is let go when its own predictions stop coming true. So a moment of another tempo
//     (a fill, a break) is never reported. A line is taken up only while its latest predictions (a mean over ~2 s)
//     pass the same bar, so a beat that has just stopped, still steady for a few seconds, isn't. It holds the beats
//     when they're steady, and the half-beats only while the beats aren't: fast music whose beats are all alike
//     (150 BPM, every beat the same) can't be told apart at 75 BPM, but each of its beats is a beat at 150. Held at
//     the half-beats, it moves to the beats once those can be held on the same pulse; a beat let go can give way to
//     its half-beats at once.
// A new track, a seek or a pause starts it over (`reset`). Before 2026-11-23 a new estimate took on the trust the last
// one had earned, and the octave was centred again on each estimate, so the tempo it reported wandered while steady
// (the real-app check of 2026-11-22; DECISIONS.md, 2026-11-23).
//
// Its beat is where the meter hears it: a rise is read up to one read late, so the beats fitted to the reads' times
// are moved back by half the time between reads. The speakers play it ~10 ms later on the device P2a measured;
// other devices (Bluetooth) can be much later, which this can't see.
//
// Tried on P2a's recording of the owner's music (12 minutes, 4 tracks) at the app's pace of reads: DECISIONS.md,
// B2 step 2 and 2026-11-23.
#![cfg_attr(not(windows), allow(dead_code))]

use std::collections::VecDeque;
use std::f64::consts::{SQRT_2, TAU};

/// The tempos it searches (beats a minute): two octaves, so no common tempo sits near either end.
const SEARCH_LO_BPM: f64 = 50.0;
const SEARCH_HI_BPM: f64 = 200.0;
/// The octave a tempo is heard in, until the track holds one: 150 BPM is heard as 75, 60 as 120.
pub(crate) const LO_BPM: f64 = 70.0;
pub(crate) const HI_BPM: f64 = 140.0;
/// The tempogram's step between two candidate tempos: 0.15 BPM, 0.3% at 50 BPM.
const STEP_HZ: f64 = 0.0025;
/// The onsets one estimate is made from.
pub(crate) const WINDOW_MS: i64 = 8_000;
/// How often it checks and estimates.
pub(crate) const CHECK_MS: i64 = 1_000;
/// Listening before the first estimate.
pub(crate) const FIRST_MS: i64 = 6_000;
/// Fewer onsets than this in the window: no estimate.
const MIN_ONSETS: usize = 8;
/// Checks of a line's own predictions before it can be steady. With 4, a new line's few checks were noisy enough to
/// find a beat 1-4% of the time in the replay's baselines with no pulse; with 6, 0-2%, as before lines (2026-11-23).
pub(crate) const MIN_CHECKS: u32 = 6;
/// The running mean's weight on the past, per check (a memory of ~7 s).
const KEEP: f64 = 0.85;
/// The same for a second, short mean of how its latest predictions came true (a memory of ~2 s): a line is taken up
/// only while that passes its bar too.
const KEEP_NOW: f64 = 0.5;
/// The beats are steady from this running mean of how close the onsets fell to them (1 = all on a predicted beat),
/// and unsteady below the second.
pub(crate) const BEATS: (f64, f64) = (0.25, 0.15);
/// The half-beats, which are only reported when the beats can't be placed, need more: music whose beats are all
/// alike is that steady (~0.9 on the made-up songs of the tests), and noise rarely is.
pub(crate) const HALVES: (f64, f64) = (0.4, 0.25);
/// A rise counts for at most this (the first sound after a silence would outweigh every beat).
const MAX_RISE_DB: f32 = 20.0;
/// Reads below this are this (digital silence reads exactly 0).
const FLOOR_DB: f32 = -60.0;
/// Gaps longer than this between two reads don't count toward the time between reads.
const MAX_INTERVAL_MS: i64 = 200;
/// The beat it reports changes only when the tempo moves by more than this share (an estimate wobbles by ~0.3%)...
const MOVE_TEMPO: f64 = 0.01;
/// ...or the beats near now by more than this many ms (which a wobble of the tempo adds up to in time).
const MOVE_MS: f64 = 20.0;
/// Two estimates are of the same beat when their tempos are within this share of each other (on the owner's music an
/// estimate of the same beat moves 0.2% from the last, 2.1% at most, and one of another tempo ~11%)...
const SAME_TEMPO: f64 = 0.03;
/// ...and the beats of the later one fall within this share of a beat of the earlier one's (an eighth of a beat).
const SAME_PHASE: f64 = 0.125;

/// A steady beat, as reported.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Beat {
    /// Beats a minute: 70–140, or twice that (the half-beats), or near either in the octave held for the track.
    pub bpm: f64,
    /// One beat (the one nearest to the check that found it), in ms on the caller's clock.
    pub at_ms: f64,
}

impl Beat {
    fn period_ms(&self) -> f64 {
        60_000.0 / self.bpm
    }

    /// The beat nearest to `t_ms`.
    pub(crate) fn nearest(&self, t_ms: f64) -> f64 {
        let p = self.period_ms();
        self.at_ms + ((t_ms - self.at_ms) / p).round() * p
    }

    /// Whether `next` is a different beat to report: the tempo, or the beats near `now_ms`, moved.
    fn moved(&self, next: &Beat, now_ms: f64) -> bool {
        if (next.bpm / self.bpm - 1.0).abs() > MOVE_TEMPO {
            return true;
        }
        let here = self.nearest(now_ms);
        (next.nearest(here) - here).abs() > MOVE_MS
    }
}

/// Beats fitted to the reads' times.
#[derive(Clone, Copy, Debug)]
struct Grid {
    hz: f64,
    beat_ms: f64,
}

impl Grid {
    /// How close a sound at `t_ms` fell to one of these beats: 1 on a beat, -1 halfway between two.
    fn closeness(&self, t_ms: i64) -> f64 {
        (TAU * self.hz * (t_ms as f64 - self.beat_ms) / 1000.0).cos()
    }

    /// Whether `t_ms` falls within `SAME_PHASE` of a beat of these beats.
    fn on_beat(&self, t_ms: f64) -> bool {
        let x = (t_ms - self.beat_ms) * self.hz / 1000.0;
        (x - x.round()).abs() < SAME_PHASE
    }

    /// Whether `next` is the same beat: about the same tempo, its beats on these.
    fn same_as(&self, next: &Grid) -> bool {
        (next.hz / self.hz - 1.0).abs() < SAME_TEMPO && self.on_beat(next.beat_ms)
    }
}

/// One estimate: the beats, in the octave they're heard in, and the half-beats between them.
#[derive(Clone, Copy, Debug)]
struct Estimate {
    beats: Grid,
    halves: Grid,
}

/// How well a line's predictions come true: the running sums of the onsets' closeness to them and of the onsets'
/// weights, the checks so far, and whether that counts as steady.
#[derive(Clone, Copy, Debug, Default)]
struct Trust {
    near: f64,
    weight: f64,
    checks: u32,
    steady: bool,
    /// The same sums with the short memory (`KEEP_NOW`).
    near_now: f64,
    weight_now: f64,
}

impl Trust {
    /// The running mean: 1 if every onset fell on a predicted beat.
    fn mean(&self) -> f64 {
        if self.weight > 0.0 {
            self.near / self.weight
        } else {
            0.0
        }
    }

    /// The short running mean: how its latest predictions came true.
    fn now(&self) -> f64 {
        if self.weight_now > 0.0 {
            self.near_now / self.weight_now
        } else {
            0.0
        }
    }

    /// Steady or not, from the running mean against `(on, off)`.
    fn judge(&mut self, (on, off): (f64, f64)) {
        let mean = self.mean();
        if !self.steady && self.checks >= MIN_CHECKS && mean > on {
            self.steady = true;
        } else if self.steady && mean < off {
            self.steady = false;
        }
    }
}

/// One level of a pulse, followed from one estimate to the next while they agree on it (`Grid::same_as`): what it
/// predicts, and how well its predictions have come true.
#[derive(Clone, Copy, Debug)]
struct Line {
    grid: Grid,
    /// The half-beats, which need more to be steady (`HALVES`).
    halves: bool,
    trust: Trust,
}

impl Line {
    fn bar(&self) -> (f64, f64) {
        if self.halves {
            HALVES
        } else {
            BEATS
        }
    }

    /// Scores its predictions against the onsets heard since they were made (time, weight).
    fn score(&mut self, heard: &[(i64, f64)]) {
        let (mut near, mut weight) = (0.0, 0.0);
        for &(t, w) in heard {
            near += w * self.grid.closeness(t);
            weight += w;
        }
        let bar = self.bar();
        let trust = &mut self.trust;
        trust.near = KEEP * trust.near + near;
        trust.weight = KEEP * trust.weight + weight;
        trust.near_now = KEEP_NOW * trust.near_now + near;
        trust.weight_now = KEEP_NOW * trust.weight_now + weight;
        trust.checks += 1;
        trust.judge(bar);
    }

    /// Whether it can be held: steady, and its latest predictions pass the same bar (a beat that has just stopped, as
    /// at the end of a fill, is still steady for a few seconds but isn't taken up).
    fn holdable(&self) -> bool {
        self.trust.steady && self.trust.now() > self.bar().0
    }
}

/// Turns meter reads into a steady beat, or none. Times are ms on any monotonic clock.
#[derive(Debug, Default)]
pub(crate) struct Pulse {
    /// The last read: its time and level in dB.
    last: Option<(i64, f32)>,
    /// The rises of the last `WINDOW_MS`: time, size in dB.
    onsets: VecDeque<(i64, f32)>,
    /// The first read since listening began.
    since: Option<i64>,
    next_check: Option<i64>,
    checked_at: i64,
    /// The last estimate's beats and half-beats: what they predict, and how well their beat's predictions have come
    /// true so far.
    beats: Option<Line>,
    halves: Option<Line>,
    /// The beat it reports: a line that was steady, held while its own predictions come true.
    held: Option<Line>,
    /// The octave held for the track (its beats, in Hz), from the first beat it held.
    octave: Option<f64>,
    /// The time between reads, in ms (a running mean).
    interval: Option<f64>,
    reported: Option<Beat>,
}

impl Pulse {
    /// The steady beat it reports, if any.
    pub(crate) fn beat(&self) -> Option<Beat> {
        self.reported
    }

    /// Starts over (a new track, a seek, a pause, the pet off, nothing heard): nothing it heard before counts, and the
    /// octave is free again. True if it was reporting a beat.
    pub(crate) fn reset(&mut self) -> bool {
        let had = self.reported.is_some();
        *self = Self::default();
        had
    }

    /// One read of the meter at `now_ms`: the loudest of Spotify's audible sessions, 0-1. True if the beat it reports
    /// changed (found, lost, or moved).
    pub(crate) fn hear(&mut self, now_ms: i64, peak: f32) -> bool {
        let peak = if peak.is_finite() {
            peak.clamp(0.0, 1.0)
        } else {
            0.0
        };
        let db = (20.0 * peak.max(1e-3).log10()).max(FLOOR_DB);
        if let Some((t, last_db)) = self.last {
            let dt = now_ms - t;
            if dt > 0 && dt <= MAX_INTERVAL_MS {
                let dt = dt as f64;
                self.interval = Some(self.interval.map_or(dt, |i| 0.95 * i + 0.05 * dt));
            }
            let rise = (db - last_db).min(MAX_RISE_DB);
            if dt > 0 && rise > 0.0 {
                self.onsets.push_back((now_ms, rise));
            }
        }
        self.last = Some((now_ms, db));
        while self
            .onsets
            .front()
            .is_some_and(|&(t, _)| t <= now_ms - WINDOW_MS)
        {
            self.onsets.pop_front();
        }
        let since = *self.since.get_or_insert(now_ms);
        let next = *self.next_check.get_or_insert(since + FIRST_MS);
        if now_ms < next {
            return false;
        }
        self.next_check = Some(now_ms + CHECK_MS);
        self.check(now_ms)
    }

    fn check(&mut self, now_ms: i64) -> bool {
        // 1. How close the onsets since the last check fell to what each line predicted then. The beat it holds is let
        //    go when its own predictions stop coming true.
        let heard: Vec<(i64, f64)> = self
            .onsets
            .iter()
            .filter(|&&(t, _)| t > self.checked_at)
            .map(|&(t, w)| (t, f64::from(w)))
            .collect();
        for line in [&mut self.beats, &mut self.halves, &mut self.held]
            .into_iter()
            .flatten()
        {
            line.score(&heard);
        }
        if self.held.is_some_and(|h| !h.trust.steady) {
            self.held = None;
        }
        // 2. A new estimate, from the last `WINDOW_MS`. Each of its levels carries on the line of the last estimate's
        //    that is the same beat, or starts a new one, with no trust yet.
        let last = [self.beats, self.halves];
        let carry = |grid: Grid, halves: bool| {
            let trust = last
                .iter()
                .flatten()
                .find(|l| l.grid.same_as(&grid))
                .map_or_else(Trust::default, |l| l.trust);
            let mut line = Line {
                grid,
                halves,
                trust,
            };
            line.trust.judge(line.bar());
            line
        };
        match (self.onsets.len() >= MIN_ONSETS).then(|| estimate(&self.onsets, now_ms, self.octave))
        {
            Some(est) => {
                self.beats = Some(carry(est.beats, false));
                self.halves = Some(carry(est.halves, true));
            }
            None => {
                self.beats = None;
                self.halves = None;
                self.held = None;
            }
        }
        self.checked_at = now_ms;
        // 3. The beat it holds follows the estimates that are the same beat, and keeps its own beats through those that
        //    aren't. Held at the half-beats, it moves to the beats once they can be held on the same pulse. With none
        //    held, it holds a line that can be, the beats first.
        if let (Some(beats), Some(halves)) = (self.beats, self.halves) {
            match self.held.as_mut() {
                Some(held) => {
                    if let Some(same) = [beats, halves].iter().find(|l| held.grid.same_as(&l.grid))
                    {
                        held.grid = same.grid;
                    }
                    let beneath = held.halves
                        && (2.0 * beats.grid.hz / held.grid.hz - 1.0).abs() < SAME_TEMPO
                        && held.grid.on_beat(beats.grid.beat_ms);
                    if beneath && beats.holdable() {
                        *held = beats;
                    }
                }
                // The half-beats only while the beats can't be placed, not while they're steady but had a weak moment.
                None if beats.holdable() => self.held = Some(beats),
                None if !beats.trust.steady && halves.holdable() => self.held = Some(halves),
                None => {}
            }
        }
        if let Some(held) = self.held {
            self.octave.get_or_insert(if held.halves {
                held.grid.hz / 2.0
            } else {
                held.grid.hz
            });
        }
        // 4. What it reports: the beat it holds.
        let half_read = self.interval.unwrap_or(0.0) / 2.0;
        let next = self.held.map(|h| Beat {
            bpm: h.grid.hz * 60.0,
            at_ms: h.grid.beat_ms - half_read,
        });
        let changed = match (self.reported, next) {
            (None, None) => false,
            (Some(was), Some(next)) => was.moved(&next, now_ms as f64),
            _ => true,
        };
        if changed {
            self.reported = next;
        }
        changed
    }
}

/// The beats the onsets fall on most closely, and the half-beats between them, near `now_ms`: the tempo in 50–200
/// BPM whose beats and half-beats fit best, heard in the octave held (`octave`), or in 70–140 BPM until there is one.
fn estimate(onsets: &VecDeque<(i64, f32)>, now_ms: i64, octave: Option<f64>) -> Estimate {
    let lo = SEARCH_LO_BPM / 60.0;
    let n = ((SEARCH_HI_BPM - SEARCH_LO_BPM) / 60.0 / STEP_HZ).ceil() as usize;
    // Each candidate tempo's sum of the onsets as phasors, and its double's (the half-beats).
    let mut beats = vec![(0.0f64, 0.0f64); n];
    let mut halves = vec![(0.0f64, 0.0f64); n];
    for &(t, w) in onsets {
        let x = (t - now_ms) as f64 / 1000.0;
        let w = f64::from(w);
        add_phasors(&mut beats, w, lo, STEP_HZ, x);
        add_phasors(&mut halves, w, 2.0 * lo, 2.0 * STEP_HZ, x);
    }
    let fit = |k: usize| beats[k].0.hypot(beats[k].1) + halves[k].0.hypot(halves[k].1);
    let best = (0..n)
        .max_by(|&a, &b| fit(a).total_cmp(&fit(b)))
        .unwrap_or(0);
    // Between two candidates: the top of the parabola through the best and its neighbours.
    let between = if best > 0 && best + 1 < n {
        let (a, b, c) = (fit(best - 1), fit(best), fit(best + 1));
        let bend = a - 2.0 * b + c;
        if bend < 0.0 {
            (0.5 * (a - c) / bend).clamp(-0.5, 0.5)
        } else {
            0.0
        }
    } else {
        0.0
    };
    let mut hz = lo + (best as f64 + between) * STEP_HZ;
    let (from, to) = match octave {
        Some(held) => (held / SQRT_2, held * SQRT_2),
        None => (LO_BPM / 60.0, HI_BPM / 60.0),
    };
    while hz >= to {
        hz /= 2.0;
    }
    while hz < from {
        hz *= 2.0;
    }
    Estimate {
        beats: fit_grid(onsets, now_ms, hz),
        halves: fit_grid(onsets, now_ms, 2.0 * hz),
    }
}

/// Where beats at `hz` fall: the phase of the onsets' sum at that tempo, as the beat nearest to `now_ms`.
fn fit_grid(onsets: &VecDeque<(i64, f32)>, now_ms: i64, hz: f64) -> Grid {
    let (mut re, mut im) = (0.0, 0.0);
    for &(t, w) in onsets {
        let a = -TAU * hz * (t - now_ms) as f64 / 1000.0;
        re += f64::from(w) * a.cos();
        im += f64::from(w) * a.sin();
    }
    let offset_s = -im.atan2(re) / (TAU * hz);
    Grid {
        hz,
        beat_ms: now_ms as f64 + offset_s * 1000.0,
    }
}

/// Adds `w`·e^(-2πi·f·x) to each `sums[k]`, for f = f0 + k·df: one rotation per step instead of a sine and a cosine.
fn add_phasors(sums: &mut [(f64, f64)], w: f64, f0: f64, df: f64, x: f64) {
    let (mut im, mut re) = (-TAU * f0 * x).sin_cos();
    let (step_im, step_re) = (-TAU * df * x).sin_cos();
    for sum in sums.iter_mut() {
        sum.0 += w * re;
        sum.1 += w * im;
        let next_re = re * step_re - im * step_im;
        im = re * step_im + im * step_re;
        re = next_re;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A seeded generator for the synthetic songs (xorshift64*).
    struct Rng(u64);

    impl Rng {
        fn next(&mut self) -> f64 {
            self.0 ^= self.0 >> 12;
            self.0 ^= self.0 << 25;
            self.0 ^= self.0 >> 27;
            (self.0.wrapping_mul(0x2545_F491_4F6C_DD1D) >> 11) as f64 / (1u64 << 53) as f64
        }
    }

    /// A made-up song as the meter would read it: a bed of sound and its sounds (time in ms, loudness 0-1), each
    /// fading over ~60 ms. The engine's 10 ms periods hold the loudest of either; a read is the loudest period of the
    /// last 100 ms (P2a).
    struct Song {
        periods: Vec<f32>,
    }

    impl Song {
        fn new(ms: f64, sounds: &[(f64, f32)], rng: &mut Rng) -> Self {
            let mut periods: Vec<f32> = (0..(ms / 10.0) as usize)
                .map(|_| 0.25 + 0.1 * rng.next() as f32)
                .collect();
            for &(at, loud) in sounds {
                let first = (at / 10.0).ceil() as usize;
                for (p, period) in periods.iter_mut().enumerate().skip(first).take(10) {
                    let fade = (-(p as f64 * 10.0 - at) / 60.0).exp() as f32;
                    *period = period.max(loud * fade);
                }
            }
            Self { periods }
        }

        fn read(&self, t_ms: f64) -> f32 {
            let end = ((t_ms / 10.0) as usize).min(self.periods.len() - 1);
            self.periods[end.saturating_sub(9)..=end]
                .iter()
                .copied()
                .fold(0.0, f32::max)
        }

        fn ms(&self) -> f64 {
            self.periods.len() as f64 * 10.0
        }
    }

    /// Beats at `bpm` from `from_ms`, each `loud`, with eighths between them at `eighths` (0 = none) and a few stray
    /// sounds.
    fn sounds(
        bpm: f64,
        from_ms: f64,
        to_ms: f64,
        loud: f32,
        eighths: f32,
        rng: &mut Rng,
    ) -> Vec<(f64, f32)> {
        let period = 60_000.0 / bpm;
        let mut out = Vec::new();
        let mut t = from_ms;
        while t < to_ms {
            out.push((t, loud));
            if eighths > 0.0 {
                out.push((t + period / 2.0, eighths));
            }
            if rng.next() < 0.3 {
                out.push((t + period * rng.next(), 0.3 + 0.2 * rng.next() as f32));
            }
            t += period;
        }
        out
    }

    /// Reads `song` at the app's pace (a 40 ms wait that Windows' 15.6 ms timer rounds up to 46.9 ms, a tick more
    /// now and then) from `*t` to `to_ms`; calls `each` after every read with the time and whether the beat changed.
    fn listen(
        pulse: &mut Pulse,
        song: &Song,
        t: &mut f64,
        to_ms: f64,
        rng: &mut Rng,
        mut each: impl FnMut(&Pulse, f64, bool),
    ) {
        while *t < to_ms.min(song.ms()) {
            let changed = pulse.hear(*t as i64, song.read(*t));
            each(pulse, *t, changed);
            *t += 46.875 + if rng.next() < 0.2 { 15.625 } else { 0.0 };
        }
    }

    /// How far `at` is from the nearest of the beats at `bpm` from `from_ms`, in ms.
    fn miss(at: f64, bpm: f64, from_ms: f64) -> f64 {
        let period = 60_000.0 / bpm;
        let x = (at - from_ms) / period;
        (x - x.round()).abs() * period
    }

    #[test]
    fn a_steady_beat_is_found_with_its_tempo_and_where_its_beats_fall() {
        for (i, bpm) in [72.0, 96.0, 110.0, 128.0, 138.0].into_iter().enumerate() {
            let mut rng = Rng(0x9E37_79B9 + i as u64);
            let start = 137.0 * i as f64;
            let song = Song::new(
                60_000.0,
                &sounds(bpm, start, 60_000.0, 0.8, 0.5, &mut rng),
                &mut rng,
            );
            let mut pulse = Pulse::default();
            let mut t = 0.0;
            let mut found = None;
            let mut lost = 0;
            listen(
                &mut pulse,
                &song,
                &mut t,
                60_000.0,
                &mut rng,
                |p, now, changed| {
                    if changed && p.beat().is_some() && found.is_none() {
                        found = Some(now);
                    }
                    if changed && p.beat().is_none() && found.is_some() {
                        lost += 1;
                    }
                },
            );
            let at = found.unwrap_or_else(|| panic!("{bpm} BPM: never steady"));
            assert!(at < 15_000.0, "{bpm} BPM: steady only after {at} ms");
            assert_eq!(lost, 0, "{bpm} BPM: lost once found");
            let beat = pulse.beat().expect("steady at the end");
            assert!(
                (beat.bpm / bpm - 1.0).abs() < 0.005,
                "{bpm} BPM heard as {}",
                beat.bpm
            );
            let off = miss(beat.at_ms, bpm, start);
            assert!(off < 20.0, "{bpm} BPM: its beat is {off:.1} ms off");
        }
    }

    #[test]
    fn a_tempo_outside_the_range_is_heard_inside_it_on_the_beats() {
        // 150 BPM, every other beat much louder, is heard as 75 on the louder beats; 60 BPM as 120, the beats and the
        // moments halfway between; 50 as 100.
        for (bpm, heard) in [(150.0, 75.0), (60.0, 120.0), (50.0, 100.0)] {
            let mut rng = Rng(7 + bpm as u64);
            let mut beats = sounds(bpm, 300.0, 50_000.0, 0.8, 0.0, &mut rng);
            let every_other = beats
                .iter_mut()
                .filter(|s| (s.1 - 0.8).abs() < 1e-6)
                .skip(1)
                .step_by(2);
            for sound in every_other {
                sound.1 = 0.4;
            }
            let song = Song::new(50_000.0, &beats, &mut rng);
            let mut pulse = Pulse::default();
            listen(
                &mut pulse,
                &song,
                &mut 0.0,
                50_000.0,
                &mut rng,
                |_, _, _| {},
            );
            let beat = pulse
                .beat()
                .unwrap_or_else(|| panic!("{bpm} BPM: not steady"));
            assert!(
                (beat.bpm / heard - 1.0).abs() < 0.005,
                "{bpm} BPM heard as {} (wanted {heard})",
                beat.bpm
            );
            // Its beats, from the first beat on, are the louder beats (heard slower), or the beats and the moments
            // halfway between them (heard faster).
            let off = miss(beat.at_ms, heard, 300.0);
            assert!(off < 20.0, "{bpm} BPM: {off:.1} ms off");
        }
    }

    #[test]
    fn even_beats_faster_than_the_range_are_heard_at_their_own_tempo() {
        // 150 BPM with every beat the same: at 75 BPM either half of them would do and neither wins, so it reports the
        // beats it can place, all of them, at 150.
        for bpm in [150.0, 176.0] {
            let mut rng = Rng(bpm as u64);
            let song = Song::new(
                50_000.0,
                &sounds(bpm, 300.0, 50_000.0, 0.8, 0.0, &mut rng),
                &mut rng,
            );
            let mut pulse = Pulse::default();
            listen(
                &mut pulse,
                &song,
                &mut 0.0,
                50_000.0,
                &mut rng,
                |_, _, _| {},
            );
            let beat = pulse
                .beat()
                .unwrap_or_else(|| panic!("{bpm} BPM: not steady"));
            assert!(
                (beat.bpm / bpm - 1.0).abs() < 0.005,
                "{bpm} BPM heard as {}",
                beat.bpm
            );
            let off = miss(beat.at_ms, bpm, 300.0);
            assert!(off < 20.0, "{bpm} BPM: {off:.1} ms off");
        }
    }

    #[test]
    fn the_louder_beat_is_the_beat_not_the_eighth_between() {
        let mut rng = Rng(42);
        // Eighths almost as loud as the beats: the beats still land on the beats, not halfway.
        let song = Song::new(
            60_000.0,
            &sounds(104.0, 250.0, 60_000.0, 0.8, 0.6, &mut rng),
            &mut rng,
        );
        let mut pulse = Pulse::default();
        listen(
            &mut pulse,
            &song,
            &mut 0.0,
            60_000.0,
            &mut rng,
            |_, _, _| {},
        );
        let beat = pulse.beat().expect("steady");
        assert!((beat.bpm / 104.0 - 1.0).abs() < 0.005, "heard {}", beat.bpm);
        let off = miss(beat.at_ms, 104.0, 250.0);
        assert!(
            off < 20.0,
            "{off:.1} ms off the beat (the eighths are {:.0} ms off)",
            60_000.0 / 104.0 / 2.0
        );
    }

    #[test]
    fn sounds_with_no_pulse_are_rarely_steady_and_never_for_long() {
        // Stray sounds at random times, about four a second: no tempo to find. Five minutes each, six songs. Now and
        // then a few seconds of them line up by chance: 2.2% of the time over these six, in stretches of up to 10 s.
        let mut steady_checks = 0;
        let mut checks = 0;
        let mut longest = 0;
        for seed in 1u64..=6 {
            let mut rng = Rng(0xC0FF_EE00 + seed);
            let mut stray = Vec::new();
            let mut t = 0.0;
            while t < 300_000.0 {
                t += -250.0 * rng.next().max(1e-9).ln();
                stray.push((t, 0.4 + 0.5 * rng.next() as f32));
            }
            let song = Song::new(300_000.0, &stray, &mut rng);
            let mut pulse = Pulse::default();
            let mut next = 0.0;
            let mut stretch = 0;
            listen(
                &mut pulse,
                &song,
                &mut 0.0,
                300_000.0,
                &mut rng,
                |p, now, _| {
                    if now >= next {
                        next = now + 1000.0;
                        checks += 1;
                        if p.beat().is_some() {
                            steady_checks += 1;
                            stretch += 1;
                            longest = longest.max(stretch);
                        } else {
                            stretch = 0;
                        }
                    }
                },
            );
        }
        let share = steady_checks as f64 / checks as f64;
        assert!(share < 0.03, "steady {:.1}% of the time", share * 100.0);
        assert!(longest <= 12, "steady for {longest} s in a row");
    }

    #[test]
    fn a_new_tempo_is_followed() {
        // 100 BPM, then 125 from 30.2 s: it may hold on to the old beat for a few seconds (its memory), then drops it
        // or moves straight to the new one.
        let mut rng = Rng(99);
        let mut all = sounds(100.0, 0.0, 30_000.0, 0.8, 0.5, &mut rng);
        all.extend(sounds(125.0, 30_210.0, 70_000.0, 0.8, 0.5, &mut rng));
        let song = Song::new(70_000.0, &all, &mut rng);
        let mut pulse = Pulse::default();
        let mut t = 0.0;
        listen(&mut pulse, &song, &mut t, 30_000.0, &mut rng, |_, _, _| {});
        let before = pulse.beat().expect("steady at 100");
        assert!((before.bpm / 100.0 - 1.0).abs() < 0.005);
        let mut old_until = None;
        let mut found = None;
        listen(
            &mut pulse,
            &song,
            &mut t,
            70_000.0,
            &mut rng,
            |p, now, changed| {
                let at_100 = p.beat().is_some_and(|b| (b.bpm / 100.0 - 1.0).abs() < 0.01);
                if changed && !at_100 && old_until.is_none() {
                    old_until = Some(now - 30_210.0);
                }
                if found.is_none() {
                    if let Some(beat) = p.beat().filter(|b| (b.bpm / 125.0 - 1.0).abs() < 0.005) {
                        found = Some((now - 30_210.0, beat));
                    }
                }
            },
        );
        let old = old_until.expect("the old beat was let go");
        assert!(old < 8_000.0, "the old beat held for {old} ms");
        let (at, beat) = found.expect("the new beat was found");
        assert!(at < 15_000.0, "found after {at} ms");
        assert!(miss(beat.at_ms, 125.0, 30_210.0) < 20.0);
    }

    #[test]
    fn silence_finds_nothing_and_a_reset_starts_over() {
        let mut pulse = Pulse::default();
        for i in 0..1000 {
            assert!(!pulse.hear(i * 47, 0.0), "silence");
        }
        assert_eq!(pulse.beat(), None);

        let mut rng = Rng(5);
        let song = Song::new(
            40_000.0,
            &sounds(118.0, 100.0, 40_000.0, 0.8, 0.5, &mut rng),
            &mut rng,
        );
        let mut pulse = Pulse::default();
        let mut t = 0.0;
        listen(&mut pulse, &song, &mut t, 20_000.0, &mut rng, |_, _, _| {});
        assert!(pulse.beat().is_some());
        assert!(pulse.reset(), "it had a beat");
        assert_eq!(pulse.beat(), None);
        assert!(!pulse.reset(), "nothing left to forget");
        // Listening again, not before 6 s of reads and 4 checks.
        let from = t;
        let mut found = None;
        listen(
            &mut pulse,
            &song,
            &mut t,
            40_000.0,
            &mut rng,
            |p, now, changed| {
                if changed && p.beat().is_some() && found.is_none() {
                    found = Some(now - from);
                }
            },
        );
        let at = found.expect("found again");
        let soonest = (FIRST_MS + i64::from(MIN_CHECKS) * CHECK_MS) as f64;
        assert!(at >= soonest - 100.0, "found again after only {at} ms");
    }

    #[test]
    fn a_steady_beat_is_reported_again_only_when_it_moves() {
        // Each estimate's tempo wobbles by ~0.3% on this song, which adds up to the 20 ms that moves the beats near
        // now in ~6-10 s: about 16 changes in the 160 s after the first 20, of 160 checks.
        let mut rng = Rng(11);
        let song = Song::new(
            180_000.0,
            &sounds(112.0, 40.0, 180_000.0, 0.8, 0.5, &mut rng),
            &mut rng,
        );
        let mut pulse = Pulse::default();
        let mut changes = 0;
        let mut t = 0.0;
        listen(
            &mut pulse,
            &song,
            &mut t,
            180_000.0,
            &mut rng,
            |p, now, changed| {
                if changed && now > 20_000.0 {
                    assert!(p.beat().is_some(), "lost at {now} ms");
                    changes += 1;
                }
            },
        );
        assert!(changes <= 24, "{changes} changes in 160 s");
    }

    #[test]
    fn the_octave_is_held_for_the_track() {
        // A tempo that wanders across 140 BPM (137 to 143): heard near 140 throughout, never as ~70.
        let mut rng = Rng(3);
        let mut all = Vec::new();
        let mut t: f64 = 200.0;
        while t < 90_000.0 {
            let bpm = 140.0 + 3.0 * (t / 15_000.0).sin();
            all.push((t, 0.8));
            all.push((t + 30_000.0 / bpm, 0.5));
            t += 60_000.0 / bpm;
        }
        let song = Song::new(90_000.0, &all, &mut rng);
        let mut pulse = Pulse::default();
        let mut heard = Vec::new();
        listen(
            &mut pulse,
            &song,
            &mut 0.0,
            90_000.0,
            &mut rng,
            |p, _, changed| {
                if changed {
                    if let Some(beat) = p.beat() {
                        heard.push(beat.bpm);
                    }
                }
            },
        );
        assert!(!heard.is_empty(), "never steady");
        assert!(
            heard.iter().all(|&bpm| bpm > 120.0),
            "heard in another octave: {heard:?}"
        );
        assert!(
            heard.iter().any(|&bpm| bpm >= 140.0),
            "never above 140: {heard:?}"
        );
    }

    /// A song at `bpm` (beats and eighths) from `from_ms` to `to_ms`, with `fill_ms` of a louder pattern at `fill_bpm`
    /// in place of it every `every_ms` from `first_ms`; the song's beat carries on after each fill where it would have
    /// been.
    fn with_fills(
        bpm: f64,
        to_ms: f64,
        fill_bpm: f64,
        first_ms: f64,
        every_ms: f64,
        fill_ms: f64,
        rng: &mut Rng,
    ) -> Vec<(f64, f32)> {
        let in_fill = |t: f64| t >= first_ms && (t - first_ms) % every_ms < fill_ms;
        let mut all: Vec<(f64, f32)> = sounds(bpm, 250.0, to_ms, 0.8, 0.5, rng)
            .into_iter()
            .filter(|&(t, _)| !in_fill(t))
            .collect();
        let mut start = first_ms;
        while start < to_ms {
            let mut t = start;
            while t < (start + fill_ms).min(to_ms) {
                all.push((t, 0.9));
                t += 60_000.0 / fill_bpm;
            }
            start += every_ms;
        }
        all
    }

    /// Every beat it reports while listening to `song`, with the time it was reported.
    fn reports(song: &Song, rng: &mut Rng) -> Vec<(f64, Beat)> {
        let mut pulse = Pulse::default();
        let mut out = Vec::new();
        listen(
            &mut pulse,
            song,
            &mut 0.0,
            song.ms(),
            rng,
            |p, now, changed| {
                if let (true, Some(beat)) = (changed, p.beat()) {
                    out.push((now, beat));
                }
            },
        );
        out
    }

    #[test]
    fn a_moment_of_another_tempo_is_never_reported() {
        // 110 BPM with 5 s of a louder pattern at 93.7 every 25 s (a fill, a break): the beat it reports is the song's,
        // or none for a moment, never the fill's. Before (the 2026-11-22 check), a new estimate took on the trust the
        // old one had earned, so a moment of another tempo was reported as steady at once.
        for seed in 1u64..=4 {
            let mut rng = Rng(0xF111 + seed);
            let song = Song::new(
                120_000.0,
                &with_fills(
                    110.0, 120_000.0, 93.7, 25_000.0, 25_000.0, 5_000.0, &mut rng,
                ),
                &mut rng,
            );
            let heard = reports(&song, &mut rng);
            assert!(!heard.is_empty(), "seed {seed}: never steady");
            for (at, beat) in heard {
                let r = beat.bpm / 110.0;
                assert!(
                    (r - 1.0).abs() < 0.03 || (r - 2.0).abs() < 0.06,
                    "seed {seed}: heard {:.1} BPM at {:.1} s",
                    beat.bpm,
                    at / 1000.0
                );
            }
        }
    }

    #[test]
    fn the_tempo_heard_stays_in_its_octave() {
        // 140 BPM with 6 s of a louder pulse at 198.5, √2 times as fast, every 30 s: an estimate there sits at the edge of
        // the octave held (198.5 or 99). Before (the 2026-11-22 check), the octave was centred again on each estimate
        // while steady, and an estimate took on the trust of the last: the fill was heard as steady at 98.8 BPM.
        for seed in 1u64..=4 {
            let mut rng = Rng(0x0C7A + seed);
            let song = Song::new(
                150_000.0,
                &with_fills(
                    140.0, 150_000.0, 198.5, 30_000.0, 30_000.0, 6_000.0, &mut rng,
                ),
                &mut rng,
            );
            let heard = reports(&song, &mut rng);
            // At first it may be heard at its half-beats (280) until its beats can be placed; from then on, at 140.
            let beats = heard
                .iter()
                .position(|(_, b)| (b.bpm / 140.0 - 1.0).abs() < 0.03)
                .unwrap_or_else(|| panic!("seed {seed}: never heard at 140: {heard:?}"));
            for &(at, beat) in &heard[..beats] {
                assert!(
                    (beat.bpm / 280.0 - 1.0).abs() < 0.03,
                    "seed {seed}: heard {:.1} BPM at {:.1} s",
                    beat.bpm,
                    at / 1000.0
                );
            }
            for &(at, beat) in &heard[beats..] {
                assert!(
                    (beat.bpm / 140.0 - 1.0).abs() < 0.03,
                    "seed {seed}: heard {:.1} BPM at {:.1} s, after 140 at {:.1} s",
                    beat.bpm,
                    at / 1000.0,
                    heard[beats].0 / 1000.0
                );
            }
        }
    }

    #[test]
    fn a_beat_that_moves_is_followed() {
        // 120 BPM whose beats move a third of a beat later at 40 s (as across a bar of another length). The old beats
        // stop coming true, though not all at once; then it reports the new ones, or for a while their half-beats (240)
        // until the beats can be placed, and no other tempo.
        for seed in 1u64..=4 {
            let mut rng = Rng(0xB0B + seed);
            let moved = 40_000.0 + 120.0 + 500.0 / 3.0;
            let mut all = sounds(120.0, 120.0, 40_000.0, 0.8, 0.5, &mut rng);
            all.extend(sounds(120.0, moved, 90_000.0, 0.8, 0.5, &mut rng));
            let song = Song::new(90_000.0, &all, &mut rng);
            let heard = reports(&song, &mut rng);
            let at = |b: &Beat, bpm: f64| (b.bpm / bpm - 1.0).abs() < 0.03;
            for &(t, beat) in &heard {
                assert!(
                    at(&beat, 120.0) || at(&beat, 240.0),
                    "seed {seed}: heard {:.1} BPM at {:.1} s",
                    beat.bpm,
                    t / 1000.0
                );
            }
            // On the new beats, or their half-beats.
            let on_new = |b: &Beat| {
                let song_bpm = if at(b, 240.0) { 240.0 } else { 120.0 };
                miss(b.at_ms, song_bpm, moved) < 20.0
            };
            let (from, _) = heard
                .iter()
                .find(|(t, b)| *t > 40_000.0 && on_new(b))
                .unwrap_or_else(|| panic!("seed {seed}: never on the new beats: {heard:?}"));
            assert!(
                *from < 55_000.0,
                "seed {seed}: on the new beats only at {from} ms"
            );
            assert!(
                heard
                    .iter()
                    .filter(|(t, _)| t > from)
                    .all(|(_, b)| on_new(b)),
                "seed {seed}: back off the new beats after {from} ms: {heard:?}"
            );
            let last = heard.last().unwrap().1;
            assert!(at(&last, 120.0), "seed {seed}: ends at {:.1} BPM", last.bpm);
        }
    }

    #[test]
    fn from_the_half_beats_it_moves_to_the_beats_once_they_can_be_placed() {
        // 96 BPM with eighths as loud as its beats for 30 s, so only the half-beats (192) can be placed; then its beats
        // louder. It moves to the beats, at 96, on them: they were among the half-beats it reported.
        let mut rng = Rng(96);
        let period: f64 = 625.0;
        let louder = 200.0 + ((30_000.0 - 200.0) / period).ceil() * period;
        let mut all = sounds(96.0, 200.0, 30_000.0, 0.8, 0.8, &mut rng);
        all.extend(sounds(96.0, louder, 80_000.0, 0.9, 0.4, &mut rng));
        let song = Song::new(80_000.0, &all, &mut rng);
        let heard = reports(&song, &mut rng);
        let first = heard.first().expect("steady").1;
        assert!(
            (first.bpm / 192.0 - 1.0).abs() < 0.03,
            "first heard at {:.1}",
            first.bpm
        );
        assert!(miss(first.at_ms, 192.0, 200.0) < 20.0, "off the half-beats");
        let (at, beat) = heard
            .iter()
            .find(|(_, b)| (b.bpm / 96.0 - 1.0).abs() < 0.03)
            .copied()
            .unwrap_or_else(|| panic!("never at the beats: {heard:?}"));
        assert!(at < louder + 15_000.0, "at the beats only at {at} ms");
        assert!(
            miss(beat.at_ms, 96.0, 200.0) < 20.0,
            "{:.1} ms off the beats",
            miss(beat.at_ms, 96.0, 200.0)
        );
        assert!(
            heard
                .iter()
                .all(|(_, b)| [96.0, 192.0].iter().any(|x| (b.bpm / x - 1.0).abs() < 0.03)),
            "another tempo: {heard:?}"
        );
    }

    #[test]
    fn garbage_reads_count_as_silence_and_overloud_ones_as_full_scale() {
        let mut pulse = Pulse::default();
        for i in 0..500 {
            pulse.hear(i * 47, if i % 2 == 0 { f32::NAN } else { 7.0 });
        }
        // Alternating silence and full scale at the read rate: whatever it makes of it, nothing panics or overflows.
        if let Some(beat) = pulse.beat() {
            assert!(beat.bpm.is_finite() && beat.at_ms.is_finite());
        }
        assert!(pulse.onsets.iter().all(|&(_, w)| w <= MAX_RISE_DB));
    }

    #[test]
    fn a_beat_is_moved_back_half_a_read_to_where_the_meter_heard_it() {
        // Beats exactly on reads, every 12 reads of exactly 47 ms (106.4 BPM): a rise is read up to a read late, so
        // the beat it reports is half a read before the reads that heard them.
        let mut pulse = Pulse::default();
        for i in 0..800 {
            let peak = if i % 12 == 0 { 0.9 } else { 0.3 };
            pulse.hear(i * 47, peak);
        }
        let beat = pulse.beat().expect("steady");
        let period = 12.0 * 47.0;
        assert!(
            (beat.bpm - 60_000.0 / period).abs() < 0.2,
            "heard {}",
            beat.bpm
        );
        let x = (beat.at_ms + 23.5) / period;
        assert!(
            (x - x.round()).abs() * period < 3.0,
            "beat at {}",
            beat.at_ms
        );
    }

    /// The owner's music, as P2a recorded it (`spike/p2a-loudness`: `scripts/spikes/p2a-results/music-1.csv.gz`, 50
    /// reads a second), read at the app's pace. Prints how often it's steady and how well the beats it reports fit the
    /// rises that follow them. Not run by default: the recording stays on its branch.
    ///   P2A_MUSIC_CSV=path/to/music-1.csv cargo test replay_p2a -- --ignored --nocapture
    #[test]
    #[ignore]
    fn replay_p2a() {
        let path = std::env::var("P2A_MUSIC_CSV").expect("P2A_MUSIC_CSV");
        let text = std::fs::read_to_string(path).expect("the recording");
        let mut lines = text.lines();
        let cols: Vec<&str> = lines.next().unwrap().split(',').collect();
        let col = |name: &str| cols.iter().position(|c| *c == name).unwrap();
        let (t_ms, dev, peak, status, track) = (
            col("t_ms"),
            col("dev"),
            col("peak"),
            col("gs_status"),
            col("gs_track"),
        );
        // One poll per time: the loudest session (B2's rule), playing (GSMTC status 4) or not, and the track number.
        let mut polls: Vec<(f64, f32, bool, i64)> = Vec::new();
        for line in lines {
            let v: Vec<&str> = line.split(',').collect();
            let num = |i: usize| v[i].parse::<f64>().unwrap_or(-1.0);
            let (t, p) = (
                num(t_ms),
                if num(dev) >= 0.0 {
                    num(peak) as f32
                } else {
                    0.0
                },
            );
            match polls.last_mut() {
                Some(last) if last.0 == t => last.1 = last.1.max(p),
                _ => polls.push((t, p, num(status) == 4.0, num(track) as i64)),
            }
        }
        // The music as recorded, then two baselines with no steady pulse: the same reads on a clock whose speed wanders
        // by about ±35% within a second or so (the same sounds, unsteady timing), and the reads in random order.
        for (name, seed) in [
            ("music", 0u64),
            ("warped 1", 1),
            ("warped 2", 2),
            ("warped 3", 3),
            ("shuffled", 4),
        ] {
            // The app's reads: the latest poll at or before each.
            let mut rng = Rng(77);
            let mut reads: Vec<(f64, f32, bool, i64)> = Vec::new();
            let (mut t, mut j) = (polls[0].0, 0);
            while t <= polls.last().unwrap().0 {
                while j + 1 < polls.len() && polls[j + 1].0 <= t {
                    j += 1;
                }
                reads.push((t, polls[j].1, polls[j].2, polls[j].3));
                t += 46.875 + if rng.next() < 0.2 { 15.625 } else { 0.0 };
            }
            let mut rng = Rng(1000 + seed);
            if name.starts_with("warped") {
                let gaps: Vec<f64> = reads.windows(2).map(|w| w[1].0 - w[0].0).collect();
                let (mut speed, mut at) = (0.0f64, reads[0].0);
                for (read, gap) in reads.iter_mut().skip(1).zip(gaps) {
                    speed = 0.95 * speed + 0.31 * (rng.next() - 0.5) * 12f64.sqrt();
                    at += gap * (0.35 * speed).exp();
                    read.0 = at;
                }
            } else if name == "shuffled" {
                for i in (1..reads.len()).rev() {
                    let k = (rng.next() * (i + 1) as f64) as usize;
                    let p = reads[i].1;
                    reads[i].1 = reads[k].1;
                    reads[k].1 = p;
                }
            }
            // The rises, as the tracker sees them, to score its beats against the ones that follow.
            let db = |p: f32| (20.0 * p.max(1e-3).log10()).max(FLOOR_DB);
            let rises: Vec<(f64, f64, i64)> = reads
                .windows(2)
                .filter(|w| w[0].2 && w[1].2 && w[0].3 == w[1].3)
                .filter_map(|w| {
                    let rise = (db(w[1].1) - db(w[0].1)).min(MAX_RISE_DB);
                    (rise > 0.0).then_some((w[1].0, f64::from(rise), w[1].3))
                })
                .collect();
            let mut pulse = Pulse::default();
            let mut current: Option<i64> = None;
            let mut next = 0.0;
            // Per track: seconds, seconds steady, of which the next 2 s of rises centred within 1/8 beat; first steady.
            let mut per: std::collections::BTreeMap<i64, (u32, u32, u32, Option<f64>, f64)> =
                Default::default();
            let mut changes = 0;
            let (mut stretches, mut stretch) = (Vec::new(), 0u32);
            let mut spent = std::time::Duration::ZERO;
            // What it reported at each change (as `spotify:pulse` would carry it), and the steady seconds whose tempo is
            // outside 70-280 (the beats' octave or the half-beats').
            let mut reports: Vec<(f64, i64, Option<Beat>)> = Vec::new();
            let (mut outside, mut twice) = (0u32, 0u32);
            let trace = std::env::var("P2A_TRACE").is_ok_and(|v| v == name);
            for &(t, p, playing, track) in &reads {
                if !playing {
                    if pulse.reset() {
                        reports.push((t, track, None));
                    }
                    current = None;
                    continue;
                }
                if current != Some(track) {
                    if pulse.reset() {
                        reports.push((t, track, None));
                    }
                    current = Some(track);
                    per.entry(track).or_insert((0, 0, 0, None, t));
                    next = t;
                }
                let clock = std::time::Instant::now();
                let checked = pulse.checked_at;
                let changed = pulse.hear(t as i64, p);
                spent += clock.elapsed();
                changes += u32::from(changed);
                if changed {
                    reports.push((t, track, pulse.beat()));
                }
                if trace && pulse.checked_at != checked {
                    // Each line: tempo, mean (* steady), short mean, checks, and where its beat falls on the beats
                    // reported (in beats of those: 0 on one, 0.5 halfway).
                    let line = |l: Option<Line>| {
                        l.map_or("      -                       ".into(), |l| {
                            let at = pulse.beat().map_or(0.0, |b| {
                                let x = (l.grid.beat_ms
                                    - pulse.interval.unwrap_or(0.0) / 2.0
                                    - b.at_ms)
                                    * b.bpm
                                    / 60_000.0;
                                x - x.round()
                            });
                            format!(
                                "{:6.1} {:5.2}{} {:5.2} {:2} @{:+.2}",
                                l.grid.hz * 60.0,
                                l.trust.mean(),
                                if l.trust.steady { "*" } else { " " },
                                l.trust.now(),
                                l.trust.checks.min(99),
                                at,
                            )
                        })
                    };
                    println!(
                        "    {:7.1} t{track} beats {} | halves {} | held {} | octave {:>6} | reported {:>6}{}",
                        t / 1000.0,
                        line(pulse.beats),
                        line(pulse.halves),
                        line(pulse.held),
                        pulse.octave.map_or("-".into(), |o| format!("{:.1}", o * 60.0)),
                        pulse.beat().map_or("-".into(), |b| format!("{:.1}", b.bpm)),
                        if changed { " <" } else { "" },
                    );
                }
                if t < next {
                    continue;
                }
                next = t + 1000.0;
                let e = per.get_mut(&track).unwrap();
                e.0 += 1;
                if pulse.beat().is_some() {
                    stretch += 1;
                } else if stretch > 0 {
                    stretches.push(stretch);
                    stretch = 0;
                }
                if let Some(beat) = pulse.beat() {
                    outside += u32::from(beat.bpm < LO_BPM || beat.bpm > 2.0 * HI_BPM);
                    e.1 += 1;
                    if e.3.is_none() {
                        e.3 = Some(t - e.4);
                    }
                    // Whether the next 2 s of rises are centred within 1/8 beat of its beats, and of the beats at twice
                    // its tempo (its beats and the half-beats between). The first favours the faster octave where the
                    // half-beats are loud (they pull the centre halfway), so the second is there to compare octaves.
                    let half_read = pulse.interval.unwrap_or(0.0) / 2.0;
                    let centred = |times: f64| {
                        let (mut re, mut im) = (0.0, 0.0);
                        for &(rt, w, rtr) in &rises {
                            if rtr == track && rt > t && rt <= t + 2000.0 {
                                // Scored against the reads' times, as the beats were fitted (half a read later).
                                let a = TAU * times * beat.bpm / 60_000.0
                                    * (rt - (beat.at_ms + half_read));
                                re += w * a.cos();
                                im += w * a.sin();
                            }
                        }
                        (im.atan2(re) / TAU).abs() < 0.125
                    };
                    e.2 += u32::from(centred(1.0));
                    twice += u32::from(centred(2.0));
                }
            }
            let (secs, steady): (u32, u32) =
                per.values().fold((0, 0), |a, e| (a.0 + e.0, a.1 + e.1));
            if stretch > 0 {
                stretches.push(stretch);
            }
            stretches.sort_unstable();
            println!(
                "{name}: steady {:.0}% of {secs} s, {changes} changes; {} stretches, median {} s, longest {} s; {:.2} ms a second in the tracker",
                100.0 * f64::from(steady) / f64::from(secs),
                stretches.len(),
                stretches.get(stretches.len() / 2).copied().unwrap_or(0),
                stretches.last().copied().unwrap_or(0),
                spent.as_secs_f64() * 1000.0 / f64::from(secs),
            );
            // How its tempo holds while steady, counted as the 2026-11-22 check counted the app's reports: between two
            // reports in a row that both carry a beat, an octave flip (twice or half) or another jump of more than 5%.
            // A flip keeps to the same pulse when the slower beats fall on the faster ones (within 1/8 of a faster beat,
            // at the moment of the flip): a dance on either would carry on in step.
            let (mut flips, mut kept, mut jumps) = (0u32, 0u32, 0u32);
            for w in reports.windows(2) {
                if let ((_, ta, Some(a)), (at, tb, Some(b))) = (w[0], w[1]) {
                    if ta != tb {
                        continue;
                    }
                    let r = b.bpm / a.bpm;
                    if (r - 2.0).abs() < 0.1 || (r - 0.5).abs() < 0.05 {
                        flips += 1;
                        let (slow, fast) = if r > 1.0 { (a, b) } else { (b, a) };
                        let fast_period = 60_000.0 / fast.bpm;
                        let beat = slow.nearest(at);
                        kept += u32::from((fast.nearest(beat) - beat).abs() < fast_period / 8.0);
                    } else if (r - 1.0).abs() > 0.05 {
                        jumps += 1;
                    }
                }
            }
            let carrying = reports.iter().filter(|r| r.2.is_some()).count();
            let centred: u32 = per.values().map(|e| e.2).sum();
            let share = |n: u32| 100.0 * f64::from(n) / f64::from(steady.max(1));
            println!(
                "  while steady: {carrying} reports with a beat, {flips} octave flips ({kept} on the same pulse), {jumps} other jumps >5%; outside 70-280 {:.0}% of the steady time; next rises within 1/8 beat {:.0}% ({:.0}% at twice the tempo)",
                share(outside),
                share(centred),
                share(twice),
            );
            for (track, e) in &per {
                let mut heard: Vec<String> = Vec::new();
                for r in reports.iter().filter(|r| r.1 == *track) {
                    if let Some(b) = r.2 {
                        let bin = format!("{:.0}", (b.bpm / 5.0).round() * 5.0);
                        if heard.last() != Some(&bin) {
                            heard.push(bin);
                        }
                    }
                }
                println!(
                    "  track {track}: steady {:.0}% of {} s; first after {}; next rises within 1/8 beat {}; tempos heard (to 5): {}",
                    100.0 * f64::from(e.1) / f64::from(e.0),
                    e.0,
                    e.3.map_or("-".into(), |f| format!("{:.0} s", f / 1000.0)),
                    if e.1 > 0 { format!("{:.0}%", 100.0 * f64::from(e.2) / f64::from(e.1)) } else { "-".into() },
                    if heard.is_empty() { "-".into() } else { heard.join(" ") },
                );
            }
        }
    }
}
