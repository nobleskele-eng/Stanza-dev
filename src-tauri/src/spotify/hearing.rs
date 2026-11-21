// What the pet hears (B2, PLAN.md §4d): a slow loudness level, from the peak meter of Spotify's own audio session.
// `volume.rs` reads the meter about 21 times a second, only while the pet is on and Spotify plays, and feeds each
// read here. This file is the pure part, unit-tested without Core Audio.
//
// What the P2a spike measured about the meter (DECISIONS.md, 2026-11-20): one read is the loudest moment of about
// the last 100 ms; silence reads exactly 0; and it reads *before* Spotify's own volume and mute, and the device's.
// So a muted or zero-volume session, or device, would still read loud: `audible` says when to treat it as silence.
//
// A level is the mean of the reads over the last 1.5 s, in dBFS, against two boundaries with a margin either way, and
// a new level only counts once it has held for 1 s. Tried on P2a's recording of 12 minutes of the owner's music: about
// two changes a minute (DECISIONS.md, B2 step 1).
#![cfg_attr(not(windows), allow(dead_code))]

use std::collections::VecDeque;

use serde::Serialize;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Level {
    /// Nothing heard: not listening, nothing audible playing, or digital silence.
    #[default]
    Silent,
    Quiet,
    Medium,
    Loud,
}

/// The reads a level is the mean of.
pub(crate) const WINDOW_MS: i64 = 1_500;
/// How long a new level has to hold before it counts.
pub(crate) const HOLD_MS: i64 = 1_000;
/// Below this mean (dBFS) the music is quiet.
pub(crate) const QUIET_DB: f32 = -20.0;
/// From this mean (dBFS) it is loud.
pub(crate) const LOUD_DB: f32 = -9.0;
/// A boundary is crossed upward at `+ HYSTERESIS_DB` and downward at `- HYSTERESIS_DB`, so a level near one doesn't
/// flicker.
pub(crate) const HYSTERESIS_DB: f32 = 1.5;
/// Below this it is silence (digital silence reads exactly 0; the quietest passages P2a saw were near -30).
pub(crate) const SILENT_DB: f32 = -50.0;

/// Whether one of Spotify's sessions can be heard: the meter can't tell (it reads before both volumes and mutes).
pub(crate) fn audible(
    session_level: f32,
    session_muted: bool,
    device_level: f32,
    device_muted: bool,
) -> bool {
    !session_muted && !device_muted && session_level > 0.0 && device_level > 0.0
}

/// The level that a mean of `db` asks for, coming from `current`.
fn wanted(current: Level, db: f32) -> Level {
    use Level::*;
    if db < SILENT_DB {
        return Silent;
    }
    let up = |boundary: f32| db >= boundary + HYSTERESIS_DB;
    let down = |boundary: f32| db < boundary - HYSTERESIS_DB;
    match current {
        // Out of silence there is nothing to hold on to: the plain boundaries decide.
        Silent if db >= LOUD_DB => Loud,
        Silent if db >= QUIET_DB => Medium,
        Silent => Quiet,
        Quiet if up(LOUD_DB) => Loud,
        Quiet if up(QUIET_DB) => Medium,
        Medium if up(LOUD_DB) => Loud,
        Medium if down(QUIET_DB) => Quiet,
        Loud if down(QUIET_DB) => Quiet,
        Loud if down(LOUD_DB) => Medium,
        same => same,
    }
}

/// Turns meter reads into a level. Times are ms on any monotonic clock.
#[derive(Debug, Default)]
pub(crate) struct Ear {
    reads: VecDeque<(i64, f32)>,
    level: Level,
    /// A different level the reads ask for, and since when.
    pending: Option<(Level, i64)>,
}

impl Ear {
    pub(crate) fn level(&self) -> Level {
        self.level
    }

    /// Nothing to hear (not listening, Spotify not playing, or all of it muted): silent at once. True if that changed
    /// the level.
    pub(crate) fn deaf(&mut self) -> bool {
        self.reads.clear();
        self.pending = None;
        let changed = self.level != Level::Silent;
        self.level = Level::Silent;
        changed
    }

    /// One read of the meter at `now_ms`: the loudest of Spotify's audible sessions, 0-1. True if the level changed.
    pub(crate) fn hear(&mut self, now_ms: i64, peak: f32) -> bool {
        let peak = if peak.is_finite() {
            peak.clamp(0.0, 1.0)
        } else {
            0.0
        };
        self.reads.push_back((now_ms, peak));
        while self
            .reads
            .front()
            .is_some_and(|&(t, _)| t <= now_ms - WINDOW_MS)
        {
            self.reads.pop_front();
        }
        let mean = self.reads.iter().map(|&(_, p)| p).sum::<f32>() / self.reads.len() as f32;
        let db = 20.0 * mean.max(1e-6).log10();
        let want = wanted(self.level, db);
        if want == self.level {
            self.pending = None;
            return false;
        }
        match self.pending {
            Some((level, _)) if level == want => {}
            _ => self.pending = Some((want, now_ms)),
        }
        let Some((level, since)) = self.pending else {
            return false;
        };
        if now_ms - since < HOLD_MS {
            return false;
        }
        self.level = level;
        self.pending = None;
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use Level::*;

    /// A peak that reads as `db` dBFS.
    fn peak(db: f32) -> f32 {
        10f32.powf(db / 20.0)
    }

    /// Feeds `ms` of reads at `db`, one every 47 ms (the app's pace), from `*t`; returns the levels it went through.
    fn play(ear: &mut Ear, t: &mut i64, ms: i64, db: f32) -> Vec<Level> {
        let mut seen = Vec::new();
        let end = *t + ms;
        while *t < end {
            if ear.hear(*t, peak(db)) {
                seen.push(ear.level());
            }
            *t += 47;
        }
        seen
    }

    #[test]
    fn a_steady_level_is_named_after_the_hold() {
        for (db, level) in [(-6.0, Loud), (-14.0, Medium), (-28.0, Quiet)] {
            let mut ear = Ear::default();
            let mut t = 0;
            assert_eq!(
                play(&mut ear, &mut t, 950, db),
                vec![],
                "{db} dB: not before the hold"
            );
            assert_eq!(play(&mut ear, &mut t, 200, db), vec![level], "{db} dB");
            assert_eq!(
                play(&mut ear, &mut t, 10_000, db),
                vec![],
                "{db} dB: and then it stays"
            );
        }
    }

    #[test]
    fn silence_is_silent_and_starts_silent() {
        let mut ear = Ear::default();
        assert_eq!(ear.level(), Silent);
        let mut t = 0;
        assert_eq!(play(&mut ear, &mut t, 3000, -120.0), vec![]);
        assert!(!ear.hear(t, 0.0), "exact zeros");
        assert_eq!(ear.level(), Silent);
        play(&mut ear, &mut t, 3000, -6.0);
        assert_eq!(ear.level(), Loud);
        // A real silence (a gap inside a track) becomes silent like any other level: after the window and the hold.
        assert_eq!(play(&mut ear, &mut t, 3000, -120.0), vec![Silent]);
    }

    #[test]
    fn a_level_near_a_boundary_does_not_flicker() {
        let mut ear = Ear::default();
        let mut t = 0;
        play(&mut ear, &mut t, 3000, -8.0);
        assert_eq!(ear.level(), Loud);
        // Within the margin on either side of -9: still loud.
        for db in [-9.5, -8.5, -10.4, -7.9, -10.4] {
            assert_eq!(play(&mut ear, &mut t, 3000, db), vec![], "{db} dB");
        }
        assert_eq!(
            play(&mut ear, &mut t, 3000, -11.0),
            vec![Medium],
            "past the margin"
        );
        // Back up: medium until the mean reaches -9 + 1.5.
        assert_eq!(
            play(&mut ear, &mut t, 3000, -8.0),
            vec![],
            "-8 is inside the margin coming up"
        );
        assert_eq!(play(&mut ear, &mut t, 3000, -7.0), vec![Loud]);
    }

    #[test]
    fn a_short_change_never_counts() {
        let mut ear = Ear::default();
        let mut t = 0;
        play(&mut ear, &mut t, 3000, -6.0);
        // A softer second (1.1 s at -15 dB): the 1.5 s mean dips into medium, for ~0.7 s, less than the hold.
        assert_eq!(play(&mut ear, &mut t, 1100, -15.0), vec![]);
        assert_eq!(play(&mut ear, &mut t, 3000, -6.0), vec![]);
        assert_eq!(ear.level(), Loud);
        // A quiet passage does count (and the medium it passes through on the way down is too short to).
        assert_eq!(play(&mut ear, &mut t, 4000, -30.0), vec![Quiet]);
    }

    #[test]
    fn deaf_is_silent_at_once_and_starts_over() {
        let mut ear = Ear::default();
        let mut t = 0;
        play(&mut ear, &mut t, 3000, -6.0);
        assert_eq!(ear.level(), Loud);
        assert!(ear.deaf());
        assert_eq!(ear.level(), Silent);
        assert!(!ear.deaf(), "already silent");
        // Listening again: a level only after a new hold, from fresh reads (none from before the gap).
        assert_eq!(play(&mut ear, &mut t, 950, -28.0), vec![]);
        assert_eq!(play(&mut ear, &mut t, 200, -28.0), vec![Quiet]);
    }

    #[test]
    fn garbage_reads_count_as_zero_and_overloud_ones_as_full_scale() {
        let mut ear = Ear::default();
        let mut t = 0;
        for _ in 0..60 {
            ear.hear(t, f32::NAN);
            t += 47;
        }
        assert_eq!(ear.level(), Silent);
        for _ in 0..60 {
            ear.hear(t, 7.0);
            t += 47;
        }
        assert_eq!(ear.level(), Loud);
    }

    #[test]
    fn only_an_unmuted_session_above_zero_on_an_unmuted_device_above_zero_is_audible() {
        assert!(audible(1.0, false, 0.56, false));
        assert!(audible(0.03, false, 0.01, false), "quiet is still audible");
        assert!(!audible(0.0, false, 0.56, false), "Spotify's level at 0");
        assert!(
            !audible(1.0, true, 0.56, false),
            "Spotify muted in the mixer"
        );
        assert!(!audible(1.0, false, 0.0, false), "the device at 0");
        assert!(!audible(1.0, false, 0.56, true), "the device muted");
    }

    #[test]
    fn levels_go_over_the_wire_in_lowercase() {
        let names: Vec<_> = [Silent, Quiet, Medium, Loud]
            .iter()
            .map(|l| serde_json::to_value(l).unwrap())
            .collect();
        assert_eq!(names, ["silent", "quiet", "medium", "loud"]);
    }
}
