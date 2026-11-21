import "./theme/shell.css";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { copy } from "./copy";
import { currentWindowLabel, installPlayerBridge, publishCompanion, SETTINGS_LABEL } from "./settings/bridge";
import { SettingsApp } from "./settings/SettingsApp";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dress } from "./companion/accessory";
import { SKINS } from "./companion/registry";
import { artPixelPx, spriteBoxPx } from "./companion/pixel";
import { loadCompanion, pickCompanion, readCompanion, saveCompanion, type CompanionSetting, type StorageLike } from "./companion/setting";
import { useDevicePixelRatio } from "./companion/useDevicePixelRatio";
import { SpotifyAdapter } from "./adapters/spotifyAdapter";
import { PlayerStore } from "./store/playerStore";
import { useInterpolatedPosition, useStoreSnapshot } from "./store/usePlayback";
import { DEFAULT_THEME, MANIFESTS } from "./theme/registry";
import { DevHarness } from "./dev/DevHarness";
import { Player } from "./player/Player";
import { installSeekKeys } from "./player/seekKeys";
import { fitWindowToTheme, installHitRegion, installWindowDrag } from "./window/nativeWindow";
import { installContextMenu } from "./window/contextMenu";

/**
 * Real playback (PLAN.md §5, M1 R1): Spotify through the Rust GSMTC worker (src-tauri/src/spotify).
 * Only inside Tauri; in a plain browser (vite preview, e2e without the IPC fake) the player stays idle.
 */
function useSpotify(): PlayerStore | null {
  const [store] = useState(() => (isTauri() ? new PlayerStore() : null));
  useEffect(() => {
    if (!store) return;
    store.registerAdapter(new SpotifyAdapter());
    store.switchSource("spotify");
    // ←/→ seek 5 s (M1 R2); the player has no visible seek control (docs/HOME.md "Not built").
    const removeKeys = installSeekKeys(() => store.getSnapshot(), (ms) => store.seek(ms));
    return () => {
      removeKeys();
      store.stop();
    };
  }, [store]);
  return store;
}

/** T1, the one theme left (PLAN.md D20): hard-wired until the home replaces it (P3). */
const THEME = MANIFESTS[DEFAULT_THEME];

/** The page's storage, or null where even asking for it throws. */
function storage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function ProductionApp() {
  const store = useSpotify();
  const nowPlaying = useStoreSnapshot(store);
  const positionMs = useInterpolatedPosition(nowPlaying);
  // The pet's setting (P1b): all the player saves since the theme system went (D20). On by default (D25).
  const [companion, setCompanionState] = useState(() => readCompanion(storage()));
  const current = useRef(companion);
  current.current = companion;
  // Saved under its own key at launch, the appearance it was carried over from removed: once, and normalised on disk.
  useEffect(() => void loadCompanion(storage()), []);
  // The companion (M2 C2b, C3b): on, the window grows by a margin on every side, the pet's box, so it can walk the
  // card's top, climb its sides and hang under it without the card moving on screen.
  const dpr = useDevicePixelRatio();
  // What it wears (D2c) is painted into its frames, so the player and its rules see the dressed creature. Kept until
  // the choice changes: a new skin object makes the layer measure the card again.
  const species = SKINS[companion.skin];
  const skin = useMemo(() => dress(species, companion.accessory), [species, companion.accessory]);
  const margin = companion.on ? spriteBoxPx(skin.grid, artPixelPx(dpr)) : 0;
  // Last size asked of the native window, so an unchanged one isn't asked again.
  const sizedTo = useRef("");
  // The companion's margin currently reflected in the window's position (it grows the window left and up). It starts
  // at the launch margin, not 0: tauri-plugin-window-state restores the position saved at the last exit, which already
  // includes the margin if the companion was on, so shifting again would move the card a margin on every launch.
  const shifted = useRef(margin);
  // The native window takes T1's declared size, plus the margin. The player is centred side to side and pinned to the
  // top (.app-stage; docs/DECISIONS.md, Slice 6).
  useEffect(() => {
    const width = THEME.window.width + 2 * margin;
    const height = THEME.window.height + 2 * margin;
    const key = `${width}x${height}`;
    const move = shifted.current - margin;
    if (key === sizedTo.current && !move) return;
    sizedTo.current = key;
    shifted.current = margin;
    void fitWindowToTheme({ width, height }, move);
  }, [margin]);
  useEffect(() => installWindowDrag(), []);
  // Clicks pass through the transparent part of the window (docs/DECISIONS.md, Slice 3).
  useEffect(() => installHitRegion(), []);

  // The setting changes (on/off, or a species, palette or accessory from the picker, C6a, D2c), saved at once.
  const setCompanion = useCallback((next: CompanionSetting) => {
    current.current = next;
    saveCompanion(storage(), next);
    setCompanionState(next);
  }, []);
  useEffect(
    () =>
      installContextMenu(
        {
          isOn: () => current.current.on,
          toggle: () => setCompanion({ ...current.current, on: !current.current.on }),
          current: () => current.current,
          pick: ({ skin, palette, accessory }) => setCompanion(pickCompanion(current.current, skin, palette, accessory)),
        },
        // The gear picture (M3 L4): opens the settings window, or brings it forward.
        () => void invoke("open_settings", { title: copy("settingsTitle") }).catch((err) => console.error("settings window failed", err)),
      ),
    [setCompanion],
  );
  // The settings window asks; this window owns the setting and answers (src/settings/bridge.ts).
  useEffect(() => installPlayerBridge({ companion: () => current.current, setCompanion }), [setCompanion]);
  useEffect(() => void publishCompanion(companion), [companion]);
  // The pet hears the music (B2): Spotify's loudness is read only while the pet is on (and Spotify plays).
  useEffect(() => store?.setListening(companion.on), [store, companion.on]);

  return (
    <div className="app-stage" style={margin ? { padding: margin } : undefined}>
      <Player
        nowPlaying={nowPlaying}
        positionMs={positionMs}
        layout={THEME.layout}
        theme={THEME.id}
        platform="windows"
        onPlayPause={() => store?.playPause()}
        onNext={() => store?.next()}
        onPrevious={() => store?.previous()}
        onVolume={(level) => store?.setVolume(level)}
        onLyrics={() => store?.showLyrics()}
        companion={companion.on ? { skin, palette: companion.palette, shelf: THEME.companion?.shelf } : undefined}
      />
    </div>
  );
}

function App() {
  // The settings window (M3 L4) is this same page in a second window, told apart by its label.
  if (currentWindowLabel() === SETTINGS_LABEL) return <SettingsApp />;
  if (import.meta.env.DEV) {
    // esbuild inlines import.meta.env.DEV to `false` in production builds, which
    // makes this whole branch dead code — Rollup's tree-shaking then drops the
    // DevHarness import (and its /dev/fixtures dependency) from the bundle
    // entirely. Verified by scripts/check-fixtures-excluded.mjs, not just assumed.
    return <DevHarness />;
  }
  return <ProductionApp />;
}

export default App;
