mod hit_region;
mod settings_window;
mod spotify;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        // Position only: size comes from T1's theme.json `window` and the pet's margin (set from the
        // frontend), and frame/visibility from tauri.conf.json. Restoring all flags would bring
        // back a stale saved size and `decorated: true` from before the frameless window.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(tauri_plugin_window_state::StateFlags::POSITION)
                .build(),
        )
        .manage(hit_region::HitRegion::default())
        .manage(spotify::Spotify::default())
        .setup(|app| {
            hit_region::spawn_poller(app.handle().clone(), "main");
            spotify::start(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            hit_region::set_hit_region,
            spotify::spotify_state,
            spotify::spotify_play_pause,
            spotify::spotify_next,
            spotify::spotify_previous,
            spotify::spotify_seek,
            spotify::spotify_volume,
            spotify::spotify_set_volume,
            spotify::spotify_loudness,
            spotify::spotify_pulse,
            spotify::spotify_set_listening,
            spotify::spotify_show_window,
            settings_window::open_settings,
        ])
        // The player is the app: closing it quits, settings window open or not (M3 L4).
        .on_window_event(|window, event| {
            use tauri::Manager;
            if window.label() == "main" && matches!(event, tauri::WindowEvent::Destroyed) {
                window.app_handle().exit(0);
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
