import { useEffect, useState } from "react";
import { MockAdapter } from "../adapters/mockAdapter";
import { DEFAULT_THEME, MANIFESTS } from "../theme/registry";
import { Player } from "../player/Player";
import { PlayerStore, interpolatePositionMs } from "../store/playerStore";
import type { NowPlaying } from "../types/player";
import { CompanionLab } from "./CompanionLab";

// Dev-only UI for exercising PlayerStore against fixture data in a normal browser
// (docs/PLAN.md §4). The only place in src/ allowed to reach into /dev/fixtures,
// and only ever mounted behind `import.meta.env.DEV` (see App.tsx) so this whole
// module — and the fixture strings it pulls in — has no reachable import path from
// the production entry point. Verified by scripts/check-fixtures-excluded.mjs.

type FixtureMap = Record<string, NowPlaying>;

// T1, the one theme left (PLAN.md D20), in its one layout. Until P1c `?layout=` and `?theme=` picked others; a link
// that still carries them gets T1 all the same.
const T1 = MANIFESTS[DEFAULT_THEME];

/**
 * `?fixture=<name>` renders exactly one fixture state with a static position, for the
 * Playwright fixture matrix (e2e/matrix.spec.ts). No store, no interpolation —
 * deterministic output is what screenshots need.
 */
function MatrixCell({ fixtureName }: { fixtureName: string }) {
  const [fixtures, setFixtures] = useState<FixtureMap | null>(null);

  useEffect(() => {
    import("../../dev/fixtures/nowPlaying").then((mod) => setFixtures(mod.fixtures));
  }, []);

  if (!fixtures) return null;
  const fixture = fixtures[fixtureName];
  if (!fixture) return <p data-testid="matrix-missing">unknown fixture</p>;

  return (
    <div data-testid="matrix-cell" style={{ display: "inline-block", padding: 16, background: "#f6f6f6" }}>
      <Player nowPlaying={fixture} positionMs={fixture.positionMs} layout={T1.layout} theme={T1.id} platform="windows" />
    </div>
  );
}

export function DevHarness() {
  const params = new URLSearchParams(window.location.search);
  const fixtureName = params.get("fixture");
  if (params.get("lab") === "companion") return <CompanionLab />;
  if (fixtureName) return <MatrixCell fixtureName={fixtureName} />;
  return <FullHarness />;
}

function FullHarness() {
  const [fixtures, setFixtures] = useState<FixtureMap | null>(null);
  const [store] = useState(() => new PlayerStore());
  const [adapter] = useState(() => new MockAdapter("spotify", { source: "spotify", status: "idle", positionMs: 0, positionUpdatedAt: Date.now(), caps: { seek: false, volume: false, shuffle: false, repeat: false, album: false, lyrics: false } }));
  const [snapshot, setSnapshot] = useState<NowPlaying>(store.getSnapshot());
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    import("../../dev/fixtures/nowPlaying").then((mod) => setFixtures(mod.fixtures));
  }, []);

  useEffect(() => {
    store.registerAdapter(adapter);
    store.switchSource("spotify");
    return store.subscribe(setSnapshot);
  }, [store, adapter]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  if (!fixtures) return <p>loading fixtures…</p>;

  const positionMs = interpolatePositionMs(snapshot, now);

  return (
    <main style={{ padding: 24, fontFamily: "monospace", background: "#f6f6f6", color: "#0f0f0f", minHeight: "100vh", boxSizing: "border-box" }}>
      <h1>PlayerStore dev harness</h1>
      <p>Mock adapter + fixtures only — real Spotify/GSMTC wiring isn't part of Phase 2.</p>

      <fieldset>
        <legend>fixture</legend>
        {Object.keys(fixtures).map((key) => (
          <label key={key} style={{ display: "block" }}>
            <input
              type="radio"
              name="fixture"
              onChange={() => adapter.setState(fixtures[key])}
            />
            {key}
          </label>
        ))}
      </fieldset>

      <button onClick={() => store.playPause()}>play/pause</button>

      <div style={{ margin: "20px 0" }}>
        <Player nowPlaying={snapshot} positionMs={positionMs} layout={T1.layout} theme={T1.id} platform="windows" />
      </div>

      <pre>{JSON.stringify({ ...snapshot, interpolatedPositionMs: positionMs }, null, 2)}</pre>
    </main>
  );
}
