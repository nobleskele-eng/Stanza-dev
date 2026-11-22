// Spotify's own volume (S5, PLAN.md §5 M1 R3). GSMTC has no volume (PLAN.md §3), so this goes
// through Core Audio instead: the per-app level Windows' volume mixer shows for Spotify, leaving the
// master volume alone. One thread owns the COM objects. It finds Spotify's audio sessions on every
// active output device (by process image name, never a hardcoded id), sets them all on request, and
// checks the level once a second so a change made in the mixer shows up in Stanza. The session list
// is cached and rescanned every few seconds (Spotify creates its session when it first plays).
//
// The same thread hears the music (B2, PLAN.md §4d): while the frontend asks (the pet is on) and
// Spotify plays, it reads the same sessions' peak meters about 25 times a second and feeds them to
// `hearing::Ear`. The meter reads before every volume and mute (the P2a spike, DECISIONS.md
// 2026-11-20), so a session muted or at zero, or on a device muted or at zero, counts as silence:
// that is read once a second, with the level. Not listening, it waits a second between checks, as before.
// Until a level has held since listening began, there is none to send (B2b): it isn't listening yet
// as far as the pet knows. Nothing to read at all (no session) is silence after a moment (B2b).
//
// The same reads go to `pulse::Pulse`, which finds a steady beat in them (B2 step 2). It starts over
// whenever listening stops, nothing can be heard (muted, nothing to read), the track changes or the
// song is sought; `spotify:pulse` carries each change of the beat it reports.

use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Emitter, Manager};
use windows::core::Interface;
use windows::Win32::Media::Audio::Endpoints::{IAudioEndpointVolume, IAudioMeterInformation};
use windows::Win32::Media::Audio::{
    eRender, IAudioSessionControl2, IAudioSessionManager2, IMMDeviceEnumerator, ISimpleAudioVolume,
    MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED,
};

use super::hearing::{audible, meters, Ear, Meters};
use super::process::process_path;
use super::pulse::Pulse;
use super::{
    is_spotify_exe, round_level, same_listening, Spotify, SpotifyLoudness, SpotifyPulse,
    SpotifyVolume, TrackMark, VolumeMsg, LOUDNESS_EVENT, PULSE_EVENT, VOLUME_EVENT,
};

/// How often the level is read back (a change made in the mixer appears within this).
const POLL: Duration = Duration::from_secs(1);
/// How often the cached session list is rebuilt while Spotify has sessions.
const RESCAN: Duration = Duration::from_secs(5);
/// The wait between two reads of the meters while listening. One read covers the last ~100 ms, so
/// this misses no peak, and each costs ~60 µs (P2a). Windows may round the wait up to its timer tick.
const HEAR: Duration = Duration::from_millis(40);

pub(super) fn spawn(app: AppHandle, rx: Receiver<VolumeMsg>) {
    let spawned = std::thread::Builder::new()
        .name("spotify-volume".into())
        .spawn(move || run(app, rx));
    if let Err(e) = spawned {
        eprintln!("[spotify] volume thread failed to start: {e}");
    }
}

fn run(app: AppHandle, rx: Receiver<VolumeMsg>) {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    }
    let enumerator: IMMDeviceEnumerator =
        match unsafe { CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL) } {
            Ok(e) => e,
            Err(e) => {
                eprintln!("[spotify] no audio device enumerator: {e:?}");
                for msg in rx {
                    if let VolumeMsg::Set(_, reply) = msg {
                        let _ = reply.send(false);
                    }
                }
                return;
            }
        };
    let mut worker = Worker {
        app,
        enumerator,
        sessions: Vec::new(),
        scanned_at: None,
        refreshed_at: None,
        published: None,
        listen: false,
        ear: Ear::default(),
        started: Instant::now(),
        published_loudness: None,
        pulse: Pulse::default(),
        mark: None,
    };
    worker.refresh(true);
    loop {
        let wait = if worker.hearing() { HEAR } else { POLL };
        match rx.recv_timeout(wait) {
            Ok(VolumeMsg::Set(level, reply)) => {
                let _ = reply.send(worker.set(level));
                worker.refresh(false);
            }
            Ok(VolumeMsg::Listen(on)) => {
                worker.listen = on;
                if on {
                    worker.check_audible();
                }
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
        worker.tick();
    }
}

/// One of Spotify's audio sessions (one per device it has played on).
struct Session {
    volume: ISimpleAudioVolume,
    /// Its peak meter (B2), from the same session control.
    meter: Option<IAudioMeterInformation>,
    /// The device it plays on, whose level and mute decide too whether it can be heard.
    device: Option<IAudioEndpointVolume>,
    /// Whether it can be heard, as last checked.
    audible: bool,
}

struct Worker {
    app: AppHandle,
    enumerator: IMMDeviceEnumerator,
    sessions: Vec<Session>,
    scanned_at: Option<Instant>,
    refreshed_at: Option<Instant>,
    published: Option<SpotifyVolume>,
    /// The frontend wants the loudness (the pet is on).
    listen: bool,
    ear: Ear,
    /// The ear's clock, and the beat's.
    started: Instant,
    published_loudness: Option<SpotifyLoudness>,
    /// The beat in the same reads (B2 step 2).
    pulse: Pulse,
    /// The track and timeline the beat is heard against.
    mark: Option<TrackMark>,
}

impl Worker {
    /// The meters are read now: the frontend asked and Spotify plays.
    fn hearing(&self) -> bool {
        self.listen && self.app.state::<Spotify>().playing()
    }

    /// After every wait: the level once a second, and while listening one read of the meters.
    fn tick(&mut self) {
        if self.refreshed_at.is_none_or(|t| t.elapsed() >= POLL) {
            self.refresh(false);
        }
        let hearing = self.hearing();
        let now_ms = self.started.elapsed().as_millis() as i64;
        let mut beat_changed = false;
        if hearing {
            let meters = self.read_meters();
            self.ear.take(now_ms, meters);
            // A new track or a seek: the beat heard so far is the old music's.
            let mark = self.app.state::<Spotify>().track_mark();
            if !same_listening(self.mark, mark) {
                beat_changed |= self.pulse.reset();
            }
            self.mark = mark;
            beat_changed |= match meters {
                Meters::Peak(peak) => self.pulse.hear(now_ms, peak),
                Meters::Muted | Meters::Nothing => self.pulse.reset(),
            };
        } else {
            self.ear.stop();
            beat_changed |= self.pulse.reset();
            self.mark = None;
        }
        self.publish_loudness(hearing);
        if beat_changed {
            self.publish_pulse(now_ms);
        }
    }

    fn refresh(&mut self, force_scan: bool) {
        let stale = self.scanned_at.is_none_or(|t| t.elapsed() >= RESCAN);
        if force_scan || stale || self.sessions.is_empty() {
            self.scan();
        }
        let mut level = self.read();
        if level.is_none() && !self.sessions.is_empty() {
            self.scan(); // a cached session went away (Spotify quit, device removed)
            level = self.read();
        }
        if self.listen {
            self.check_audible();
        }
        self.refreshed_at = Some(Instant::now());
        self.publish(SpotifyVolume {
            available: level.is_some(),
            level: level.map(round_level).unwrap_or(0.0),
        });
    }

    fn scan(&mut self) {
        self.sessions = spotify_sessions(&self.enumerator);
        self.scanned_at = Some(Instant::now());
        if self.listen {
            self.check_audible();
        }
    }

    fn read(&self) -> Option<f32> {
        self.sessions
            .iter()
            .find_map(|s| unsafe { s.volume.GetMasterVolume() }.ok())
    }

    /// Reads each session's and its device's level and mute (the meter hears through both).
    fn check_audible(&mut self) {
        for session in &mut self.sessions {
            session.audible = can_hear(session);
        }
    }

    /// One look at the meters: the loudest of the sessions that can be heard, or why there's no read (`Meters`). A
    /// session that can't be heard isn't read at all (its meter would still read the music).
    fn read_meters(&self) -> Meters {
        meters(self.sessions.iter().map(|s| {
            let read = if s.audible {
                s.meter
                    .as_ref()
                    .and_then(|m| unsafe { m.GetPeakValue() }.ok())
            } else {
                None
            };
            (s.audible, read)
        }))
    }

    /// Sets every Spotify session (they normally share one level). True if any took it.
    fn set(&mut self, level: f32) -> bool {
        if self.sessions.is_empty() {
            self.scan();
        }
        let level = level.clamp(0.0, 1.0);
        let mut any = false;
        for session in &self.sessions {
            any |= unsafe { session.volume.SetMasterVolume(level, std::ptr::null()) }.is_ok();
        }
        any
    }

    fn publish(&mut self, next: SpotifyVolume) {
        if self.published == Some(next) {
            return;
        }
        self.app.state::<Spotify>().store_volume(next);
        if let Err(e) = self.app.emit(VOLUME_EVENT, next) {
            eprintln!("[spotify] volume emit failed: {e}");
        }
        self.published = Some(next);
    }

    /// Only changes are sent: a level lasts seconds (`hearing.rs`), and listening starts and stops with playback.
    /// Until a level has held since listening began there is none (B2b), so as far as the pet knows it isn't
    /// listening yet: that moment isn't silence.
    fn publish_loudness(&mut self, hearing: bool) {
        let level = self.ear.level();
        let next = SpotifyLoudness {
            listening: hearing && level.is_some(),
            level: level.unwrap_or_default(),
        };
        if self.published_loudness == Some(next) {
            return;
        }
        self.app.state::<Spotify>().store_loudness(next);
        if let Err(e) = self.app.emit(LOUDNESS_EVENT, next) {
            eprintln!("[spotify] loudness emit failed: {e}");
        }
        self.published_loudness = Some(next);
    }

    /// The beat, after it was found, lost or moved: on the Unix clock the frontend reads, the beat nearest to now.
    fn publish_pulse(&mut self, now_ms: i64) {
        let next = self
            .pulse
            .beat()
            .map_or_else(SpotifyPulse::default, |beat| {
                let unix_ms = SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .map_or(0, |d| d.as_millis() as i64);
                let ahead = beat.nearest(now_ms as f64) - now_ms as f64;
                SpotifyPulse {
                    steady: true,
                    bpm: beat.bpm as f32,
                    beat_at: unix_ms + ahead.round() as i64,
                }
            });
        self.app.state::<Spotify>().store_pulse(next);
        if let Err(e) = self.app.emit(PULSE_EVENT, next) {
            eprintln!("[spotify] pulse emit failed: {e}");
        }
    }
}

/// A read that fails counts as audible: only a level or mute actually read can silence a session.
fn can_hear(session: &Session) -> bool {
    let level = unsafe { session.volume.GetMasterVolume() }.unwrap_or(1.0);
    let muted = unsafe { session.volume.GetMute() }.is_ok_and(|m| m.as_bool());
    let (device_level, device_muted) = session.device.as_ref().map_or((1.0, false), |d| {
        (
            unsafe { d.GetMasterVolumeLevelScalar() }.unwrap_or(1.0),
            unsafe { d.GetMute() }.is_ok_and(|m| m.as_bool()),
        )
    });
    audible(level, muted, device_level, device_muted)
}

fn spotify_sessions(enumerator: &IMMDeviceEnumerator) -> Vec<Session> {
    let mut found = Vec::new();
    let Ok(devices) = (unsafe { enumerator.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE) })
    else {
        return found;
    };
    for i in 0..unsafe { devices.GetCount() }.unwrap_or(0) {
        let Ok(device) = (unsafe { devices.Item(i) }) else {
            continue;
        };
        let Ok(manager) = (unsafe { device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) })
        else {
            continue;
        };
        let Ok(sessions) = (unsafe { manager.GetSessionEnumerator() }) else {
            continue;
        };
        // The device's own volume, asked for only once it has one of Spotify's sessions.
        let mut endpoint: Option<Option<IAudioEndpointVolume>> = None;
        for j in 0..unsafe { sessions.GetCount() }.unwrap_or(0) {
            let Ok(control) = (unsafe { sessions.GetSession(j) }) else {
                continue;
            };
            let pid = control
                .cast::<IAudioSessionControl2>()
                .and_then(|c| unsafe { c.GetProcessId() })
                .unwrap_or(0);
            if pid == 0 || !process_path(pid).is_some_and(|p| is_spotify_exe(&p)) {
                continue;
            }
            if let Ok(volume) = control.cast::<ISimpleAudioVolume>() {
                let device = endpoint
                    .get_or_insert_with(|| {
                        unsafe { device.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) }.ok()
                    })
                    .clone();
                found.push(Session {
                    volume,
                    meter: control.cast::<IAudioMeterInformation>().ok(),
                    device,
                    audible: true,
                });
            }
        }
    }
    found
}
