import { describe, expect, it, vi } from "vitest";
import type { PlayerAdapter } from "../adapters/types";
import { IDLE_NOW_PLAYING, NO_CAPS, type NowPlaying } from "../types/player";
import { PlayerStore, interpolatePositionMs } from "./playerStore";

function playingAt(positionMs: number, positionUpdatedAt: number, durationMs?: number): NowPlaying {
  return {
    source: "spotify",
    status: "playing",
    track: { title: "t", artist: "a", durationMs },
    positionMs,
    positionUpdatedAt,
    caps: NO_CAPS,
  };
}

describe("interpolatePositionMs", () => {
  it("returns the raw position when not playing (C10 only interpolates while playing)", () => {
    const paused: NowPlaying = { ...playingAt(5000, 1000), status: "paused" };
    expect(interpolatePositionMs(paused, 10_000)).toBe(5000);
  });

  it("advances position by elapsed time since positionUpdatedAt", () => {
    const np = playingAt(5000, 1000);
    expect(interpolatePositionMs(np, 1000)).toBe(5000);
    expect(interpolatePositionMs(np, 3500)).toBe(7500);
  });

  it("never goes backwards if `atMs` is before positionUpdatedAt (clock skew)", () => {
    const np = playingAt(5000, 10_000);
    expect(interpolatePositionMs(np, 9000)).toBe(5000);
  });

  it("clamps to track duration instead of overshooting past the end", () => {
    const np = playingAt(9000, 1000, 10_000);
    expect(interpolatePositionMs(np, 5000)).toBe(10_000);
  });
});

function makeAdapter(source: "spotify" | "soundcloud") {
  let update: ((np: NowPlaying) => void) | null = null;
  const adapter: PlayerAdapter = {
    source,
    connect: vi.fn((onUpdate) => {
      update = onUpdate;
      onUpdate({ ...IDLE_NOW_PLAYING, source, status: "playing" });
    }),
    disconnect: vi.fn(() => {
      update = null;
    }),
    playPause: vi.fn(),
    next: vi.fn(),
    previous: vi.fn(),
    seek: vi.fn(),
    setVolume: vi.fn(),
    toggleShuffle: vi.fn(),
    setRepeat: vi.fn(),
    showLyrics: vi.fn(),
    setListening: vi.fn(),
  };
  return {
    adapter,
    // Simulates the adapter pushing an update — including a stale one after disconnect.
    push: (np: NowPlaying) => update?.(np),
  };
}

describe("PlayerStore source switching (D9: one source at a time)", () => {
  it("connects the requested adapter and updates the snapshot", () => {
    const store = new PlayerStore();
    const { adapter } = makeAdapter("spotify");
    store.registerAdapter(adapter);

    store.switchSource("spotify");

    expect(adapter.connect).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().source).toBe("spotify");
    expect(store.getSnapshot().status).toBe("playing");
  });

  it("disconnects the previous adapter before connecting the next", () => {
    const store = new PlayerStore();
    const spotify = makeAdapter("spotify");
    const soundcloud = makeAdapter("soundcloud");
    store.registerAdapter(spotify.adapter);
    store.registerAdapter(soundcloud.adapter);

    store.switchSource("spotify");
    store.switchSource("soundcloud");

    expect(spotify.adapter.disconnect).toHaveBeenCalledTimes(1);
    expect(soundcloud.adapter.connect).toHaveBeenCalledTimes(1);
    expect(store.getActiveSource()).toBe("soundcloud");
  });

  it("never applies a stale update from a disconnected adapter (never hear both at once)", () => {
    const store = new PlayerStore();
    const spotify = makeAdapter("spotify");
    const soundcloud = makeAdapter("soundcloud");
    store.registerAdapter(spotify.adapter);
    store.registerAdapter(soundcloud.adapter);

    store.switchSource("spotify");
    store.switchSource("soundcloud");

    // spotify's adapter fires late, after being told to disconnect.
    spotify.push({ ...IDLE_NOW_PLAYING, source: "spotify", status: "playing" });

    expect(store.getSnapshot().source).toBe("soundcloud");
  });

  it("notifies subscribers only for updates from the active source", () => {
    const store = new PlayerStore();
    const spotify = makeAdapter("spotify");
    store.registerAdapter(spotify.adapter);

    const seen: NowPlaying[] = [];
    store.subscribe((np) => seen.push(np));

    store.switchSource("spotify");
    spotify.push({ ...IDLE_NOW_PLAYING, source: "spotify", status: "paused" });

    expect(seen.map((np) => np.status)).toEqual(["playing", "paused"]);
  });

  it("switching to the already-active source is a no-op", () => {
    const store = new PlayerStore();
    const { adapter } = makeAdapter("spotify");
    store.registerAdapter(adapter);

    store.switchSource("spotify");
    store.switchSource("spotify");

    expect(adapter.connect).toHaveBeenCalledTimes(1);
  });

  it("stop() disconnects the active adapter, ignores its late updates, goes idle and can reconnect", () => {
    const store = new PlayerStore();
    const spotify = makeAdapter("spotify");
    store.registerAdapter(spotify.adapter);
    const seen: NowPlaying[] = [];
    store.subscribe((np) => seen.push(np));

    store.switchSource("spotify");
    store.stop();
    spotify.push({ ...IDLE_NOW_PLAYING, source: "spotify", status: "paused" });

    expect(spotify.adapter.disconnect).toHaveBeenCalledTimes(1);
    expect(store.getActiveSource()).toBeNull();
    expect(store.getSnapshot()).toBe(IDLE_NOW_PLAYING);
    expect(seen.map((np) => np.status)).toEqual(["playing", "idle"]);

    store.switchSource("spotify");
    expect(spotify.adapter.connect).toHaveBeenCalledTimes(2);
  });

  it("seek() asks the adapter for a clamped position and shows it at once (optimistic)", () => {
    const store = new PlayerStore();
    const spotify = makeAdapter("spotify");
    store.registerAdapter(spotify.adapter);
    store.switchSource("spotify");
    spotify.push(playingAt(10_000, 1_000, 60_000));
    const seen: NowPlaying[] = [];
    store.subscribe((np) => seen.push(np));

    store.seek(30_000, 5_000);
    expect(spotify.adapter.seek).toHaveBeenLastCalledWith(30_000);
    expect(store.getSnapshot()).toMatchObject({ positionMs: 30_000, positionUpdatedAt: 5_000 });
    expect(seen).toHaveLength(1);

    store.seek(90_000, 6_000);
    expect(spotify.adapter.seek).toHaveBeenLastCalledWith(60_000);
    store.seek(-5, 7_000);
    expect(spotify.adapter.seek).toHaveBeenLastCalledWith(0);
    expect(store.getSnapshot().positionMs).toBe(0);

    // The source's own update replaces the optimistic position.
    spotify.push(playingAt(1_234, 8_000, 60_000));
    expect(store.getSnapshot().positionMs).toBe(1_234);
  });

  it("seek() without a track still asks the adapter but changes nothing shown; without a source it does nothing", () => {
    const store = new PlayerStore();
    store.seek(1_000); // no adapter: no throw
    const spotify = makeAdapter("spotify");
    store.registerAdapter(spotify.adapter);
    store.switchSource("spotify");
    const before = store.getSnapshot();
    store.seek(1_000);
    expect(spotify.adapter.seek).toHaveBeenCalledWith(1_000);
    expect(store.getSnapshot()).toBe(before);
  });

  it("setVolume() asks the adapter for a clamped level and shows it at once when the source has volume", () => {
    const store = new PlayerStore();
    const spotify = makeAdapter("spotify");
    store.registerAdapter(spotify.adapter);
    store.switchSource("spotify");
    spotify.push({ ...playingAt(0, 0, 60_000), volume: 0.5, caps: { ...NO_CAPS, volume: true } });
    store.setVolume(0.8);
    expect(spotify.adapter.setVolume).toHaveBeenLastCalledWith(0.8);
    expect(store.getSnapshot().volume).toBe(0.8);
    store.setVolume(3);
    expect(spotify.adapter.setVolume).toHaveBeenLastCalledWith(1);
    store.setVolume(Number.NaN);
    expect(spotify.adapter.setVolume).toHaveBeenCalledTimes(2);

    // Without the volume capability nothing shown changes.
    spotify.push(playingAt(0, 0, 60_000));
    const before = store.getSnapshot();
    store.setVolume(0.3);
    expect(store.getSnapshot()).toBe(before);
  });

  it("throws for an unregistered source instead of silently doing nothing", () => {
    const store = new PlayerStore();
    expect(() => store.switchSource("soundcloud")).toThrow(/soundcloud/);
  });
});

describe("PlayerStore listening (B2: the pet hears the music)", () => {
  it("tells the active source once per change, and remembers it until a source is active", () => {
    const store = new PlayerStore();
    const spotify = makeAdapter("spotify");
    store.registerAdapter(spotify.adapter);
    store.setListening(false);
    store.setListening(true); // before any source: kept for later
    expect(spotify.adapter.setListening).not.toHaveBeenCalled();
    store.switchSource("spotify");
    expect(spotify.adapter.setListening).toHaveBeenCalledTimes(1);
    expect(spotify.adapter.setListening).toHaveBeenLastCalledWith(true);
    store.setListening(true);
    expect(spotify.adapter.setListening, "unchanged: not sent again").toHaveBeenCalledTimes(1);
    store.setListening(false);
    expect(spotify.adapter.setListening).toHaveBeenLastCalledWith(false);
    expect(spotify.adapter.setListening).toHaveBeenCalledTimes(2);
  });

  it("a switch stops the previous source listening before it disconnects and starts the next; stop() stops it", () => {
    const store = new PlayerStore();
    const spotify = makeAdapter("spotify");
    const soundcloud = makeAdapter("soundcloud");
    store.registerAdapter(spotify.adapter);
    store.registerAdapter(soundcloud.adapter);
    store.switchSource("spotify");
    store.setListening(true);
    store.switchSource("soundcloud");
    expect(spotify.adapter.setListening).toHaveBeenLastCalledWith(false);
    const stopped = vi.mocked(spotify.adapter.setListening).mock.invocationCallOrder;
    expect(stopped[stopped.length - 1]!).toBeLessThan(vi.mocked(spotify.adapter.disconnect).mock.invocationCallOrder[0]!);
    expect(soundcloud.adapter.setListening).toHaveBeenLastCalledWith(true);
    expect(vi.mocked(soundcloud.adapter.connect).mock.invocationCallOrder[0]!).toBeLessThan(
      vi.mocked(soundcloud.adapter.setListening).mock.invocationCallOrder[0]!,
    );
    store.stop();
    expect(soundcloud.adapter.setListening).toHaveBeenLastCalledWith(false);
    expect(soundcloud.adapter.disconnect).toHaveBeenCalledTimes(1);
  });

  it("a source that isn't listening is never told to stop", () => {
    const store = new PlayerStore();
    const spotify = makeAdapter("spotify");
    store.registerAdapter(spotify.adapter);
    store.switchSource("spotify");
    store.stop();
    expect(spotify.adapter.setListening).not.toHaveBeenCalled();
  });
});
