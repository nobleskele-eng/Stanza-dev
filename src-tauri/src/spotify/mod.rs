// Spotify now-playing and transport (PLAN.md §5 M1 / R1). On Windows this reads Spotify's GSMTC
// session (D5; the S2 spike, docs/DECISIONS.md 2026-09-16) on one worker thread (`gsmtc.rs`) that
// owns every WinRT object. Windows' change events and the frontend's commands both reach it as
// messages, so nothing WinRT ever runs on the main thread.
//
// The frontend pulls the full state once (`spotify_state`) and then follows `spotify:state`
// events. Artwork is a 300x300 PNG of ~240 kB (~320 kB as base64), so an event carries it only
// when it changed since the previous event; a pull always carries it. `seq` orders pulls against
// events.
//
// Volume (S5, M1 R3) is separate: GSMTC has none, so `volume.rs` sets Spotify's per-app level
// through Core Audio on its own thread and publishes `spotify:volume`.
//
// Loudness (B2, PLAN.md §4d) is read on that same thread, from the same sessions' peak meters,
// only while the frontend asks (the pet is on) and Spotify plays. `hearing.rs` turns the reads into
// a slow level, and `spotify:loudness` carries each change. `pulse.rs` finds a steady beat in the
// same reads (B2 step 2), and `spotify:pulse` carries each change; nothing in the player listens
// yet (the dance is a later step).
//
// macOS (AppleScript, D4) is M5: on other platforms nothing is started, the state stays "no
// session" and every command answers false. **Untested off Windows.**

#[cfg(windows)]
mod gsmtc;
mod hearing;
#[cfg(windows)]
mod process;
mod pulse;
#[cfg(windows)]
mod volume;
#[cfg(windows)]
mod window;

use std::hash::{DefaultHasher, Hash, Hasher};
use std::sync::mpsc::{self, Sender};
use std::sync::Mutex;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, State};

pub use hearing::Level;

/// The events the frontend listens to (`src/adapters/spotifyAdapter.ts`).
pub const STATE_EVENT: &str = "spotify:state";
pub const VOLUME_EVENT: &str = "spotify:volume";
pub const LOUDNESS_EVENT: &str = "spotify:loudness";
/// Nothing in the frontend listens to this one yet: the dance (B2) will.
pub const PULSE_EVENT: &str = "spotify:pulse";

/// How long a transport command waits for the worker before answering false.
const CONTROL_TIMEOUT: Duration = Duration::from_secs(3);

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    Playing,
    Paused,
    #[default]
    Idle,
}

/// What the frontend receives. Mirrors `SpotifyState` in `src/adapters/spotifyFeed.ts`.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpotifyState {
    /// Increases with every published change; lets the frontend drop an older pull.
    pub seq: u64,
    /// Whether a Spotify GSMTC session exists (Spotify running and registered with Windows).
    pub session: bool,
    pub status: Status,
    pub title: String,
    pub artist: String,
    pub album: String,
    /// 0 = no artwork. Any other value names one artwork image; a new image gets a new id.
    pub artwork_id: u32,
    /// `data:` URL of artwork `artwork_id`. Present in a pull, and in an event whose id changed.
    pub artwork: Option<String>,
    pub position_ms: i64,
    pub duration_ms: i64,
    /// Unix ms at which `position_ms` was current (GSMTC `LastUpdatedTime`, C10).
    pub position_updated_at: i64,
    pub can_seek: bool,
}

/// Spotify's own (per-app) volume. Mirrors `SpotifyVolume` in `src/adapters/spotifyFeed.ts`.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpotifyVolume {
    /// Spotify has an audio session to set (it has played since it started, on an active device).
    pub available: bool,
    /// 0–1, rounded to 3 decimals.
    pub level: f32,
}

/// What the pet hears (B2). Mirrors `SpotifyLoudness` in `src/adapters/spotifyFeed.ts`.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpotifyLoudness {
    /// The meter is being read and gives a level: the frontend asked (the pet is on), Spotify plays, and a level has
    /// held since listening began (B2b: before that there is none, which isn't silence).
    pub listening: bool,
    /// Silent whenever it isn't listening.
    pub level: Level,
}

/// The beat the pet could dance to (B2 step 2, `pulse.rs`). Nothing in the frontend reads it yet.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpotifyPulse {
    /// A steady beat is heard: the frontend asked (the pet is on), Spotify plays, and the beats it predicts keep
    /// coming true.
    pub steady: bool,
    /// Beats a minute (70–140, or twice that when only the half-beats can be placed, or near either in the octave held
    /// for the track); 0 when not steady.
    pub bpm: f32,
    /// Unix ms of one beat, as the meter heard it, near when this was sent: the others are whole periods
    /// (60 000 / `bpm` ms) before and after it. 0 when not steady.
    pub beat_at: i64,
}

#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) enum VolumeMsg {
    Set(f32, Sender<bool>),
    /// Read the loudness while Spotify plays (true), or stop (false).
    Listen(bool),
}

#[cfg_attr(not(windows), allow(dead_code))]
#[derive(Clone, Copy, Debug)]
pub(crate) enum Control {
    PlayPause,
    Next,
    Previous,
    Seek(i64),
}

#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) enum Msg {
    SessionsChanged,
    MediaChanged,
    PlaybackChanged,
    TimelineChanged,
    Control(Control, Sender<bool>),
}

/// Managed state: the last published state (with artwork) and the way to the worker.
#[derive(Default)]
pub struct Spotify {
    latest: Mutex<SpotifyState>,
    worker: Mutex<Option<Sender<Msg>>>,
    volume: Mutex<SpotifyVolume>,
    volume_worker: Mutex<Option<Sender<VolumeMsg>>>,
    loudness: Mutex<SpotifyLoudness>,
    pulse: Mutex<SpotifyPulse>,
}

impl Spotify {
    #[cfg_attr(not(windows), allow(dead_code))]
    pub(crate) fn store(&self, state: &SpotifyState) {
        if let Ok(mut latest) = self.latest.lock() {
            *latest = state.clone();
        }
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    pub(crate) fn store_volume(&self, volume: SpotifyVolume) {
        if let Ok(mut current) = self.volume.lock() {
            *current = volume;
        }
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    pub(crate) fn store_loudness(&self, loudness: SpotifyLoudness) {
        if let Ok(mut current) = self.loudness.lock() {
            *current = loudness;
        }
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    pub(crate) fn store_pulse(&self, pulse: SpotifyPulse) {
        if let Ok(mut current) = self.pulse.lock() {
            *current = pulse;
        }
    }

    /// Whether Spotify plays, as last published (the loudness is read only then).
    #[cfg_attr(not(windows), allow(dead_code))]
    pub(crate) fn playing(&self) -> bool {
        self.latest
            .lock()
            .is_ok_and(|s| s.session && s.status == Status::Playing)
    }

    /// What a beat is heard against (B2 step 2): the track that plays, and the Unix ms its position 0 was at. A new
    /// track or a seek changes it (`same_listening`). None unless Spotify plays.
    #[cfg_attr(not(windows), allow(dead_code))]
    pub(crate) fn track_mark(&self) -> Option<TrackMark> {
        let state = self.latest.lock().ok()?;
        if !(state.session && state.status == Status::Playing) {
            return None;
        }
        let mut track = DefaultHasher::new();
        (&state.title, &state.artist, state.duration_ms).hash(&mut track);
        Some(TrackMark {
            track: track.finish(),
            zero_at: state.position_updated_at - state.position_ms,
        })
    }

    fn listen(&self, on: bool) -> bool {
        self.volume_worker
            .lock()
            .ok()
            .and_then(|w| w.clone())
            .is_some_and(|worker| worker.send(VolumeMsg::Listen(on)).is_ok())
    }

    async fn set_volume(&self, level: f32) -> bool {
        let Some(worker) = self.volume_worker.lock().ok().and_then(|w| w.clone()) else {
            return false;
        };
        let (reply, answer) = mpsc::channel();
        if worker.send(VolumeMsg::Set(level, reply)).is_err() {
            return false;
        }
        tauri::async_runtime::spawn_blocking(move || {
            answer.recv_timeout(CONTROL_TIMEOUT).unwrap_or(false)
        })
        .await
        .unwrap_or(false)
    }

    async fn control(&self, control: Control) -> bool {
        let Some(worker) = self.worker.lock().ok().and_then(|w| w.clone()) else {
            return false;
        };
        let (reply, answer) = mpsc::channel();
        if worker.send(Msg::Control(control, reply)).is_err() {
            return false;
        }
        tauri::async_runtime::spawn_blocking(move || {
            answer.recv_timeout(CONTROL_TIMEOUT).unwrap_or(false)
        })
        .await
        .unwrap_or(false)
    }
}

/// Starts the worker (Windows only). Call once from `setup`, after `Spotify` is managed.
pub fn start(app: &AppHandle) {
    #[cfg(windows)]
    {
        use tauri::Manager;
        let (tx, rx) = mpsc::channel();
        if let Ok(mut worker) = app.state::<Spotify>().worker.lock() {
            *worker = Some(tx.clone());
        }
        gsmtc::spawn(app.clone(), tx, rx);
        let (tx, rx) = mpsc::channel();
        if let Ok(mut worker) = app.state::<Spotify>().volume_worker.lock() {
            *worker = Some(tx);
        }
        volume::spawn(app.clone(), rx);
    }
    #[cfg(not(windows))]
    let _ = app;
}

#[tauri::command]
pub fn spotify_state(spotify: State<'_, Spotify>) -> SpotifyState {
    spotify.latest.lock().map(|s| s.clone()).unwrap_or_default()
}

#[tauri::command]
pub async fn spotify_play_pause(spotify: State<'_, Spotify>) -> Result<bool, String> {
    Ok(spotify.control(Control::PlayPause).await)
}

#[tauri::command]
pub async fn spotify_next(spotify: State<'_, Spotify>) -> Result<bool, String> {
    Ok(spotify.control(Control::Next).await)
}

#[tauri::command]
pub async fn spotify_previous(spotify: State<'_, Spotify>) -> Result<bool, String> {
    Ok(spotify.control(Control::Previous).await)
}

#[tauri::command]
pub async fn spotify_seek(position_ms: i64, spotify: State<'_, Spotify>) -> Result<bool, String> {
    Ok(spotify.control(Control::Seek(position_ms.max(0))).await)
}

/// What the lyrics button's command did (S6). Only for logs and tests; the UI shows nothing for it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ShowWindowResult {
    /// Spotify's window is now the foreground window (the normal case: Stanza was foreground).
    Direct,
    /// Same, after the attach-input fallback (Stanza wasn't foreground when asked).
    Attached,
    /// Found, restored if needed, but Windows kept another window in front.
    Refused,
    /// No Spotify main window (Spotify not running), or not Windows.
    NotFound,
}

/// Brings Spotify's own window forward (the lyrics button, S6). Synchronous: a few cheap Win32 calls.
#[tauri::command]
pub fn spotify_show_window() -> ShowWindowResult {
    #[cfg(windows)]
    return window::show_spotify();
    #[cfg(not(windows))]
    ShowWindowResult::NotFound
}

#[tauri::command]
pub fn spotify_volume(spotify: State<'_, Spotify>) -> SpotifyVolume {
    spotify.volume.lock().map(|v| *v).unwrap_or_default()
}

#[tauri::command]
pub async fn spotify_set_volume(level: f32, spotify: State<'_, Spotify>) -> Result<bool, String> {
    if !level.is_finite() {
        return Ok(false);
    }
    Ok(spotify.set_volume(level.clamp(0.0, 1.0)).await)
}

#[tauri::command]
pub fn spotify_loudness(spotify: State<'_, Spotify>) -> SpotifyLoudness {
    spotify.loudness.lock().map(|l| *l).unwrap_or_default()
}

/// The beat it hears now (B2 step 2), as `spotify:pulse` last sent it.
#[tauri::command]
pub fn spotify_pulse(spotify: State<'_, Spotify>) -> SpotifyPulse {
    spotify.pulse.lock().map(|p| *p).unwrap_or_default()
}

/// The pet is on (true) or off: read Spotify's loudness while it plays, or stop (B2). False if there is no worker
/// (not Windows, or the volume thread didn't start).
#[tauri::command]
pub fn spotify_set_listening(on: bool, spotify: State<'_, Spotify>) -> bool {
    spotify.listen(on)
}

// --- Pure helpers (the WinRT glue in gsmtc.rs stays thin; these carry the logic and are unit-tested).

/// Spotify's audio sessions are found by process image name (installer and Store builds both run
/// `Spotify.exe`), compared on the file name only.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn is_spotify_exe(path: &str) -> bool {
    path.rsplit(['\\', '/'])
        .next()
        .is_some_and(|file| file.eq_ignore_ascii_case("spotify.exe"))
}

/// One top-level window of a Spotify process, as `pick_main_window` sees it.
#[cfg_attr(not(windows), allow(dead_code))]
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub(crate) struct WindowInfo {
    /// Class `Chrome_WidgetWin_*` (Spotify's UI is Chromium).
    pub chromium: bool,
    pub visible: bool,
    pub minimized: bool,
    /// Has a window title (the main window's is "Spotify Premium" or the track).
    pub titled: bool,
    /// Has an owner window (IME and popup windows do).
    pub owned: bool,
    /// `WS_EX_TOOLWINDOW` (helper windows).
    pub tool: bool,
}

/// Spotify's main window among its top-level windows: an unowned, non-tool Chromium window with a
/// title. On screen or minimised wins; otherwise a hidden one (Spotify closed to the tray). Seen on
/// this machine (DECISIONS.md M1 R3b): one such window (`Chrome_WidgetWin_1`), next to hidden
/// `Chrome_WidgetWin_0` tool windows, a tray window, a titled GDI+ helper and owned IME windows.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn pick_main_window(windows: &[WindowInfo]) -> Option<usize> {
    let main = |w: &WindowInfo| w.chromium && w.titled && !w.owned && !w.tool;
    windows
        .iter()
        .position(|w| main(w) && (w.visible || w.minimized))
        .or_else(|| windows.iter().position(main))
}

/// Which track plays and when its position 0 was (Unix ms), from GSMTC's timeline (C10): constant while a track plays
/// on, so a change is a new track or a seek.
#[cfg_attr(not(windows), allow(dead_code))]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct TrackMark {
    pub track: u64,
    pub zero_at: i64,
}

/// GSMTC's times for one track playing on wobble by much less than this; a seek moves its position 0 by more.
const SEEK_MS: i64 = 1_500;

/// Whether the beat heard under `before` still holds under `now`: the same track, not sought.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn same_listening(before: Option<TrackMark>, now: Option<TrackMark>) -> bool {
    match (before, now) {
        (Some(a), Some(b)) => a.track == b.track && (a.zero_at - b.zero_at).abs() <= SEEK_MS,
        (None, None) => true,
        _ => false,
    }
}

/// A volume level clamped to 0–1 and rounded to 3 decimals, so float noise never counts as a change.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn round_level(level: f32) -> f32 {
    (level.clamp(0.0, 1.0) * 1000.0).round() / 1000.0
}

/// D5: never hardcode the AUMID (installer build: `Spotify.exe`; the Store build differs).
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn is_spotify(aumid: &str) -> bool {
    aumid.to_lowercase().contains("spotify")
}

/// GSMTC's playback status, mirrored so the mapping is testable without WinRT.
#[cfg_attr(not(windows), allow(dead_code))]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum RawStatus {
    Closed,
    Opened,
    Changing,
    Stopped,
    Playing,
    Paused,
}

/// `Changing` is the moment between two tracks: keep what was showing instead of flashing idle.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn map_status(raw: RawStatus, previous: Status) -> Status {
    match raw {
        RawStatus::Playing => Status::Playing,
        RawStatus::Paused => Status::Paused,
        RawStatus::Changing => previous,
        RawStatus::Closed | RawStatus::Opened | RawStatus::Stopped => Status::Idle,
    }
}

/// WinRT `TimeSpan` (100 ns units) → ms.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn ticks_to_ms(ticks: i64) -> i64 {
    ticks / 10_000
}

/// 100 ns intervals between 1601-01-01 (WinRT `DateTime`) and 1970-01-01 (Unix).
const UNIX_EPOCH_TICKS: i64 = 116_444_736_000_000_000;

/// When the position was current, as Unix ms. GSMTC's `LastUpdatedTime` is a WinRT `DateTime`;
/// a zero (never set) or future value can't be interpolated from, so it falls back to `now_ms`.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn position_updated_at(universal_ticks: i64, now_ms: i64) -> i64 {
    if universal_ticks <= UNIX_EPOCH_TICKS {
        return now_ms;
    }
    let ms = (universal_ticks - UNIX_EPOCH_TICKS) / 10_000;
    if ms > now_ms + 1_000 {
        now_ms
    } else {
        ms
    }
}

/// How long a new track's timeline waits for its title and artwork (see `awaits_media`).
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) const MEDIA_WAIT: Duration = Duration::from_millis(400);

/// Spotify reports a new track's timeline (new position, new duration) ~200 ms before its title
/// and artwork (measured in the real exe, DECISIONS.md M1 R2). Published alone it would show the
/// old title at the new track's position, so a burst whose duration changed without a media change
/// waits up to `MEDIA_WAIT` for the media. A seek or pause keeps the duration and is never held;
/// nor is the first read (nothing published yet).
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn awaits_media(
    media_changed: bool,
    published_duration_ms: i64,
    duration_ms: i64,
) -> bool {
    !media_changed && published_duration_ms != 0 && duration_ms != published_duration_ms
}

/// How much older than "now" a resume's timeline may be before it is treated as stale.
const RESUME_SLACK_MS: i64 = 1_000;

/// C10 on resume. A paused position stays current for as long as the pause lasts. If Spotify
/// resumes without refreshing its timeline, `LastUpdatedTime` still dates from the pause, and
/// interpolating from it would jump ahead by the whole pause. So on paused → playing with an older
/// timestamp, the position counts as current from now. Only from *paused*: on the first read a
/// playing session's timestamp is genuine, however old. (Whether Spotify needs this: R2.)
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn resume_anchor(previous: Status, next: Status, updated_at: i64, now_ms: i64) -> i64 {
    if previous == Status::Paused
        && next == Status::Playing
        && updated_at < now_ms - RESUME_SLACK_MS
    {
        now_ms
    } else {
        updated_at
    }
}

/// Artwork as a `data:` URL, or None for an empty or unrecognised image (an `<img>` couldn't show it).
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn artwork_data_url(bytes: &[u8]) -> Option<String> {
    let mime = if bytes.starts_with(&[0x89, b'P', b'N', b'G']) {
        "image/png"
    } else if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        "image/jpeg"
    } else if bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        "image/webp"
    } else {
        return None;
    };
    use base64::Engine;
    Some(format!(
        "data:{mime};base64,{}",
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spotify_sessions_are_found_by_name_in_any_case() {
        assert!(is_spotify("Spotify.exe"));
        assert!(is_spotify("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify"));
        assert!(!is_spotify("Chrome"));
        assert!(!is_spotify(""));
    }

    #[test]
    fn spotify_audio_sessions_are_matched_by_exe_file_name() {
        assert!(is_spotify_exe(
            r"C:\Users\u\AppData\Roaming\Spotify\Spotify.exe"
        ));
        assert!(is_spotify_exe(
            r"C:\Program Files\WindowsApps\SpotifyAB.SpotifyMusic_1.0_x64\Spotify.exe"
        ));
        assert!(is_spotify_exe("spotify.EXE"));
        assert!(!is_spotify_exe(r"C:\Spotify\SpotifyWebHelper.exe"));
        assert!(!is_spotify_exe(
            r"C:\Program Files\Google\Chrome\chrome.exe"
        ));
        assert!(!is_spotify_exe(""));
    }

    #[test]
    fn the_main_window_is_the_titled_unowned_chromium_window() {
        let main = WindowInfo {
            chromium: true,
            titled: true,
            visible: true,
            ..Default::default()
        };
        // The set seen on the dev machine, main window minimised.
        let seen = [
            WindowInfo {
                chromium: true,
                tool: true,
                ..Default::default()
            },
            WindowInfo {
                chromium: true,
                tool: true,
                ..Default::default()
            },
            WindowInfo::default(), // Chrome_StatusTrayWindow
            WindowInfo {
                chromium: true,
                ..Default::default()
            }, // untitled Chrome_WidgetWin_0
            WindowInfo {
                titled: true,
                ..Default::default()
            }, // GDI+ Hook Window Class
            WindowInfo {
                minimized: true,
                visible: true,
                ..main
            },
            WindowInfo {
                titled: true,
                owned: true,
                ..Default::default()
            }, // IME
        ];
        assert_eq!(pick_main_window(&seen), Some(5));
        // Closed to the tray: hidden, still titled -> still found.
        let hidden = [WindowInfo {
            visible: false,
            ..main
        }];
        assert_eq!(pick_main_window(&hidden), Some(0));
        // On screen beats hidden.
        assert_eq!(
            pick_main_window(&[
                WindowInfo {
                    visible: false,
                    ..main
                },
                main
            ]),
            Some(1)
        );
        // Nothing that qualifies (owned, tool, untitled, not Chromium).
        let none = [
            WindowInfo {
                owned: true,
                ..main
            },
            WindowInfo { tool: true, ..main },
            WindowInfo {
                titled: false,
                ..main
            },
            WindowInfo {
                chromium: false,
                ..main
            },
        ];
        assert_eq!(pick_main_window(&none), None);
        assert_eq!(pick_main_window(&[]), None);
    }

    #[test]
    fn volume_levels_are_clamped_and_rounded() {
        assert_eq!(round_level(0.54 + 1e-7), 0.54); // f32 noise from the mixer
        assert_eq!(round_level(0.123_456), 0.123);
        assert_eq!(round_level(1.7), 1.0);
        assert_eq!(round_level(-0.2), 0.0);
        let json = serde_json::to_value(SpotifyVolume {
            available: true,
            level: 0.5,
        })
        .unwrap();
        assert_eq!(json, serde_json::json!({ "available": true, "level": 0.5 }));
    }

    #[test]
    fn loudness_goes_over_the_wire_as_listening_and_a_lowercase_level() {
        let json = serde_json::to_value(SpotifyLoudness {
            listening: true,
            level: Level::Medium,
        })
        .unwrap();
        assert_eq!(
            json,
            serde_json::json!({ "listening": true, "level": "medium" })
        );
        assert_eq!(
            serde_json::to_value(SpotifyLoudness::default()).unwrap(),
            serde_json::json!({ "listening": false, "level": "silent" })
        );
    }

    #[test]
    fn the_pulse_goes_over_the_wire_as_steady_bpm_and_beat_at() {
        let json = serde_json::to_value(SpotifyPulse {
            steady: true,
            bpm: 110.5,
            beat_at: 1_795_217_792_828,
        })
        .unwrap();
        assert_eq!(
            json,
            serde_json::json!({ "steady": true, "bpm": 110.5, "beatAt": 1_795_217_792_828_i64 })
        );
        assert_eq!(
            serde_json::to_value(SpotifyPulse::default()).unwrap(),
            serde_json::json!({ "steady": false, "bpm": 0.0, "beatAt": 0 })
        );
    }

    #[test]
    fn a_new_track_or_a_seek_starts_the_beat_over_and_nothing_else_does() {
        let spotify = Spotify::default();
        assert_eq!(spotify.track_mark(), None, "nothing plays");
        let mut state = SpotifyState {
            session: true,
            status: Status::Playing,
            title: "FIXTURE-ONLY title".into(),
            artist: "FIXTURE-ONLY artist".into(),
            duration_ms: 200_000,
            position_ms: 30_000,
            position_updated_at: 1_000_030_000,
            ..Default::default()
        };
        spotify.store(&state);
        let first = spotify.track_mark();
        assert_eq!(first.map(|m| m.zero_at), Some(1_000_000_000));
        // Playing on: a later timeline of the same track, its times a little off.
        state.position_ms = 90_000;
        state.position_updated_at = 1_000_090_400;
        spotify.store(&state);
        assert!(same_listening(first, spotify.track_mark()), "played on");
        // A seek back 20 s.
        state.position_ms = 70_000;
        spotify.store(&state);
        assert!(!same_listening(first, spotify.track_mark()), "sought");
        // Another track.
        state.position_ms = 90_000;
        state.title = "FIXTURE-ONLY other title".into();
        spotify.store(&state);
        assert!(!same_listening(first, spotify.track_mark()), "a new track");
        // Paused: no mark.
        state.status = Status::Paused;
        spotify.store(&state);
        assert_eq!(spotify.track_mark(), None);
        assert!(same_listening(None, None));
        assert!(!same_listening(first, None));
    }

    #[test]
    fn spotify_plays_only_with_a_session_and_a_playing_status() {
        let spotify = Spotify::default();
        assert!(!spotify.playing(), "nothing published yet");
        let mut state = SpotifyState {
            session: true,
            status: Status::Playing,
            ..Default::default()
        };
        spotify.store(&state);
        assert!(spotify.playing());
        state.status = Status::Paused;
        spotify.store(&state);
        assert!(!spotify.playing());
        state.status = Status::Playing;
        state.session = false;
        spotify.store(&state);
        assert!(!spotify.playing());
    }

    #[test]
    fn changing_keeps_the_previous_status_and_the_rest_map_directly() {
        assert_eq!(
            map_status(RawStatus::Changing, Status::Playing),
            Status::Playing
        );
        assert_eq!(
            map_status(RawStatus::Changing, Status::Paused),
            Status::Paused
        );
        assert_eq!(
            map_status(RawStatus::Playing, Status::Idle),
            Status::Playing
        );
        assert_eq!(
            map_status(RawStatus::Paused, Status::Playing),
            Status::Paused
        );
        for raw in [RawStatus::Closed, RawStatus::Opened, RawStatus::Stopped] {
            assert_eq!(map_status(raw, Status::Playing), Status::Idle, "{raw:?}");
        }
    }

    #[test]
    fn timespans_become_milliseconds() {
        assert_eq!(ticks_to_ms(0), 0);
        assert_eq!(ticks_to_ms(2_105_000_000), 210_500); // 3:30.5
    }

    #[test]
    fn last_updated_time_becomes_unix_ms_unless_unset_or_in_the_future() {
        let now = 1_760_000_000_000; // 2025-10-09
        let ticks = |unix_ms: i64| UNIX_EPOCH_TICKS + unix_ms * 10_000;
        assert_eq!(position_updated_at(ticks(now - 2_500), now), now - 2_500);
        assert_eq!(
            position_updated_at(ticks(now + 500), now),
            now + 500,
            "small clock skew is kept"
        );
        assert_eq!(
            position_updated_at(ticks(now + 60_000), now),
            now,
            "the future falls back to now"
        );
        assert_eq!(position_updated_at(0, now), now, "never set");
        assert_eq!(position_updated_at(UNIX_EPOCH_TICKS, now), now);
    }

    #[test]
    fn a_new_tracks_timeline_waits_for_its_media_and_nothing_else_does() {
        assert!(
            awaits_media(false, 125_901, 216_280),
            "new duration, no title yet: wait"
        );
        assert!(
            !awaits_media(true, 125_901, 216_280),
            "title came in the same burst"
        );
        assert!(
            !awaits_media(false, 125_901, 125_901),
            "seek or pause: same duration"
        );
        assert!(
            !awaits_media(false, 0, 216_280),
            "first read: nothing published yet"
        );
    }

    #[test]
    fn a_resume_with_a_stale_timeline_counts_from_now_and_nothing_else_does() {
        let now = 1_760_000_000_000;
        let paused_at = now - 60_000;
        assert_eq!(
            resume_anchor(Status::Paused, Status::Playing, paused_at, now),
            now,
            "stale: from now"
        );
        assert_eq!(
            resume_anchor(Status::Paused, Status::Playing, now - 200, now),
            now - 200,
            "fresh: kept"
        );
        assert_eq!(
            resume_anchor(Status::Idle, Status::Playing, paused_at, now),
            paused_at,
            "first read: genuine"
        );
        assert_eq!(
            resume_anchor(Status::Playing, Status::Playing, paused_at, now),
            paused_at
        );
        assert_eq!(
            resume_anchor(Status::Playing, Status::Paused, paused_at, now),
            paused_at
        );
    }

    #[test]
    fn artwork_becomes_a_data_url_only_for_images_an_img_can_show() {
        let png = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
        assert_eq!(
            artwork_data_url(&png).unwrap(),
            "data:image/png;base64,iVBORw0KGgo="
        );
        assert!(artwork_data_url(&[0xFF, 0xD8, 0xFF, 0xE0])
            .unwrap()
            .starts_with("data:image/jpeg;base64,"));
        assert!(artwork_data_url(b"RIFF\0\0\0\0WEBPVP8 ")
            .unwrap()
            .starts_with("data:image/webp;base64,"));
        assert_eq!(artwork_data_url(&[]), None);
        assert_eq!(artwork_data_url(b"GIF89a"), None);
        assert_eq!(artwork_data_url(b"<svg"), None);
    }

    #[test]
    fn the_wire_format_is_camel_case_with_lowercase_status() {
        let json = serde_json::to_value(SpotifyState {
            artwork_id: 3,
            position_updated_at: 7,
            ..Default::default()
        })
        .unwrap();
        assert_eq!(json["status"], "idle");
        assert_eq!(json["artworkId"], 3);
        assert_eq!(json["positionUpdatedAt"], 7);
        assert_eq!(json["artwork"], serde_json::Value::Null);
        let mut keys: Vec<_> = json.as_object().unwrap().keys().cloned().collect();
        let mut expected = [
            "seq",
            "session",
            "status",
            "title",
            "artist",
            "album",
            "artworkId",
            "artwork",
            "positionMs",
            "durationMs",
            "positionUpdatedAt",
            "canSeek",
        ];
        keys.sort();
        expected.sort();
        assert_eq!(keys, expected);
    }
}
