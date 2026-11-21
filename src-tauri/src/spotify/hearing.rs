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
//
// B2b, when the pet first used the level: until a level has held since listening began there is none (not silence),
// and nothing to read at all (Spotify playing where this PC can't hear it) is silence after a moment, as muted is at
// once: the owner's call, so the pet dozes then.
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

/// What Spotify's meters say at one look (B2b), from each of its sessions: whether it can be heard, and its meter's
/// read if it has one that answers.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) enum Meters {
    /// The loudest read of the sessions that can be heard.
    Peak(f32),
    /// Every session is muted or at zero (it, or its device): whatever plays can't be heard.
    Muted,
    /// Nothing to read: no session (none found yet, or Spotify plays on another device), or no meter that answers.
    Nothing,
}

/// Sums up the sessions' `(audible, read)`. Only an audible session's read counts: a muted one's meter still reads
/// the music (it reads before every volume and mute, P2a).
pub(crate) fn meters(sessions: impl IntoIterator<Item = (bool, Option<f32>)>) -> Meters {
    let mut any = false;
    let mut any_audible = false;
    let mut loudest: Option<f32> = None;
    for (audible, read) in sessions {
        any = true;
        if !audible {
            continue;
        }
        any_audible = true;
        if let Some(r) = read {
            loudest = Some(loudest.map_or(r, |l| l.max(r)));
        }
    }
    match loudest {
        Some(peak) => Meters::Peak(peak),
        None if any && !any_audible => Meters::Muted,
        None => Meters::Nothing,
    }
}

/// Turns meter reads into a level. Times are ms on any monotonic clock.
///
/// It knows no level until one has held since listening began (B2b). Before that it has heard nothing yet, which
/// isn't silence: reported as silent, it put the pet to sleep in the second after every press of play, then woke it.
#[derive(Debug, Default)]
pub(crate) struct Ear {
    reads: VecDeque<(i64, f32)>,
    /// None until a level has held since listening began.
    level: Option<Level>,
    /// A different level the reads ask for, and since when.
    pending: Option<(Level, i64)>,
    /// Since when there has been nothing to read (`Meters::Nothing`), while that lasts.
    nothing_since: Option<i64>,
}

impl Ear {
    /// The level it hears, once one has held since listening began; None before that.
    pub(crate) fn level(&self) -> Option<Level> {
        self.level
    }

    /// Stops listening (the pet is off, or Spotify isn't playing): it forgets what it heard, and listening again, a
    /// level has to hold afresh. True if it had one.
    pub(crate) fn stop(&mut self) -> bool {
        self.reads.clear();
        self.pending = None;
        self.nothing_since = None;
        self.level.take().is_some()
    }

    /// One look at the meters while listening, at `now_ms`. True if the level changed.
    pub(crate) fn take(&mut self, now_ms: i64, meters: Meters) -> bool {
        match meters {
            Meters::Peak(peak) => self.hear(now_ms, peak),
            Meters::Muted => self.muted(),
            Meters::Nothing => self.nothing(now_ms),
        }
    }

    /// Whatever plays is muted or at zero: silent at once (B2 step 1). True if that changed the level.
    pub(crate) fn muted(&mut self) -> bool {
        self.reads.clear();
        self.pending = None;
        self.nothing_since = None;
        let changed = self.level != Some(Level::Silent);
        self.level = Some(Level::Silent);
        changed
    }

    /// Nothing to read. The owner's call (B2b): that's silence, as when muted, so the pet dozes while Spotify plays
    /// where it can't hear. Only once it has lasted as long as a level takes to hold, though: the moment before a new
    /// session of Spotify's is found isn't taken for silence. True if the level changed.
    pub(crate) fn nothing(&mut self, now_ms: i64) -> bool {
        let since = *self.nothing_since.get_or_insert(now_ms);
        if now_ms - since < HOLD_MS {
            return false;
        }
        self.muted()
    }

    /// One read of the meter at `now_ms`: the loudest of Spotify's audible sessions, 0-1. True if the level changed.
    pub(crate) fn hear(&mut self, now_ms: i64, peak: f32) -> bool {
        self.nothing_since = None;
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
        // With no level yet there is nothing to hold on to either: the plain boundaries decide, as out of silence.
        let want = wanted(self.level.unwrap_or(Level::Silent), db);
        if Some(want) == self.level {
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
        self.level = Some(level);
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
                seen.push(ear.level().expect("a level once it changed"));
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
            assert_eq!(ear.level(), None, "{db} dB: nothing known yet");
            assert_eq!(play(&mut ear, &mut t, 200, db), vec![level], "{db} dB");
            assert_eq!(
                play(&mut ear, &mut t, 10_000, db),
                vec![],
                "{db} dB: and then it stays"
            );
        }
    }

    #[test]
    fn nothing_is_known_at_first_and_silence_is_heard_like_any_level() {
        let mut ear = Ear::default();
        assert_eq!(
            ear.level(),
            None,
            "listening has just begun: that isn't silence"
        );
        let mut t = 0;
        assert_eq!(play(&mut ear, &mut t, 950, -120.0), vec![]);
        assert_eq!(ear.level(), None, "not before the hold");
        assert_eq!(
            play(&mut ear, &mut t, 200, -120.0),
            vec![Silent],
            "silence, once it has held"
        );
        assert!(!ear.hear(t, 0.0), "exact zeros");
        play(&mut ear, &mut t, 3000, -6.0);
        assert_eq!(ear.level(), Some(Loud));
        // A real silence (a gap inside a track) becomes silent like any other level: after the window and the hold.
        assert_eq!(play(&mut ear, &mut t, 3000, -120.0), vec![Silent]);
    }

    #[test]
    fn a_level_near_a_boundary_does_not_flicker() {
        let mut ear = Ear::default();
        let mut t = 0;
        play(&mut ear, &mut t, 3000, -8.0);
        assert_eq!(ear.level(), Some(Loud));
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
        assert_eq!(ear.level(), Some(Loud));
        // A quiet passage does count (and the medium it passes through on the way down is too short to).
        assert_eq!(play(&mut ear, &mut t, 4000, -30.0), vec![Quiet]);
    }

    #[test]
    fn muted_is_silent_at_once_and_a_level_after_it_holds_afresh() {
        let mut ear = Ear::default();
        let mut t = 0;
        play(&mut ear, &mut t, 3000, -6.0);
        assert_eq!(ear.level(), Some(Loud));
        assert!(ear.take(t, Meters::Muted));
        assert_eq!(ear.level(), Some(Silent));
        assert!(!ear.take(t + 40, Meters::Muted), "already silent");
        // Heard again: a level only after a new hold, from fresh reads (none from before the mute).
        assert_eq!(play(&mut ear, &mut t, 950, -28.0), vec![]);
        assert_eq!(play(&mut ear, &mut t, 200, -28.0), vec![Quiet]);
    }

    #[test]
    fn stopping_forgets_the_level_and_listening_again_starts_over() {
        let mut ear = Ear::default();
        let mut t = 0;
        assert!(!ear.stop(), "nothing to forget");
        play(&mut ear, &mut t, 3000, -6.0);
        assert!(ear.stop());
        assert_eq!(
            ear.level(),
            None,
            "not listening: that isn't silence either"
        );
        assert!(!ear.stop());
        // Listening again (play pressed): nothing known until a level holds, from fresh reads.
        assert_eq!(play(&mut ear, &mut t, 950, -28.0), vec![]);
        assert_eq!(ear.level(), None);
        assert_eq!(play(&mut ear, &mut t, 200, -28.0), vec![Quiet]);
    }

    #[test]
    fn nothing_to_read_is_silence_once_it_has_lasted_a_hold() {
        // The first moment of play, before Spotify's new session is found: nothing to read, then reads.
        let mut ear = Ear::default();
        let mut t = 0;
        while t < 900 {
            assert!(!ear.take(t, Meters::Nothing), "not silence yet, at {t} ms");
            t += 47;
        }
        assert_eq!(ear.level(), None);
        assert_eq!(
            play(&mut ear, &mut t, 1200, -6.0),
            vec![Loud],
            "the music's own level, with no silence before it"
        );

        // Spotify plays where this PC can't hear it (the owner's call, B2b: it dozes): silent once that has lasted.
        let from = t;
        let mut changed_at = None;
        while t < from + 2000 {
            if ear.take(t, Meters::Nothing) {
                changed_at = Some(t - from);
            }
            t += 47;
        }
        assert_eq!(ear.level(), Some(Silent));
        let at = changed_at.expect("it changed");
        assert!(
            (HOLD_MS..HOLD_MS + 47).contains(&at),
            "silent after {at} ms"
        );

        // A read before that starts the wait over.
        let mut ear = Ear::default();
        ear.take(0, Meters::Nothing);
        ear.take(900, Meters::Peak(0.5));
        assert!(!ear.take(947, Meters::Nothing));
        assert!(
            !ear.take(1847, Meters::Nothing),
            "1.85 s since the first, 0.9 s since the last read"
        );
        assert_eq!(ear.level(), None);
    }

    #[test]
    fn the_meters_sum_up_to_the_loudest_audible_read_or_muted_or_nothing() {
        assert_eq!(
            meters([(true, Some(0.2)), (true, Some(0.5)), (false, Some(0.9))]),
            Meters::Peak(0.5),
            "a muted session's read doesn't count"
        );
        assert_eq!(
            meters([(true, Some(0.0))]),
            Meters::Peak(0.0),
            "silence read from an audible session is a read"
        );
        assert_eq!(
            meters([(false, Some(0.7)), (false, None)]),
            Meters::Muted,
            "every session muted or at zero"
        );
        assert_eq!(
            meters(Vec::<(bool, Option<f32>)>::new()),
            Meters::Nothing,
            "no session"
        );
        assert_eq!(
            meters([(true, None)]),
            Meters::Nothing,
            "no meter that answers"
        );
        assert_eq!(
            meters([(true, None), (false, Some(0.4))]),
            Meters::Nothing,
            "the session that can be heard has no read"
        );
    }

    #[test]
    fn garbage_reads_count_as_zero_and_overloud_ones_as_full_scale() {
        let mut ear = Ear::default();
        let mut t = 0;
        for _ in 0..60 {
            ear.hear(t, f32::NAN);
            t += 47;
        }
        assert_eq!(ear.level(), Some(Silent));
        for _ in 0..60 {
            ear.hear(t, 7.0);
            t += 47;
        }
        assert_eq!(ear.level(), Some(Loud));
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
