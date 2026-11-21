import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CompanionLayer } from "../companion/CompanionLayer";
import type { Skin } from "../companion/skin";
import type { ShelfDeclaration } from "../theme/manifest";
import { copy } from "../copy";
import { extractPaletteFromUrl, type ArtPalette } from "../theme/palette";
import type { NowPlaying } from "../types/player";
import { formatMs, progressFraction } from "./format";
import { LyricsIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon } from "./icons";

/** The one layout left (`pill` and `strip` went in P1c, docs/HOME.md). */
export type Layout = "card";
export type Platform = "windows" | "macos";

interface PlayerProps {
  nowPlaying: NowPlaying;
  positionMs: number;
  layout: Layout;
  /** T1's id, as `data-theme`: T1 scopes its CSS with it and `data-layout` (DECISIONS.md 2026-09-22). Both go with
   * T1 when the home replaces it (PLAN.md P3). */
  theme: string;
  platform: Platform;
  onPlayPause?: () => void;
  onNext?: () => void;
  onPrevious?: () => void;
  /** The volume slider moved (0–1). Without it the slider shows the level but doesn't move. */
  onVolume?: (level: number) => void;
  /** The lyrics button: bring the source's own app forward (S6). */
  onLyrics?: () => void;
  /** The companion (M2 C2b). Absent = off: no part is rendered. `shelf`: T1's (M2 C5b). */
  companion?: { skin: Skin; palette: string; shelf?: ShelfDeclaration };
}

/**
 * The player's DOM: the parts docs/HOME.md lists. This is the ONE structure; CSS grid
 * places the parts (structure.css, then T1), so the arrangement can change without a
 * second component tree to keep in sync.
 */
export function Player({
  nowPlaying,
  positionMs,
  layout,
  theme,
  platform,
  onPlayPause,
  onNext,
  onPrevious,
  onVolume,
  onLyrics,
  companion,
}: PlayerProps) {
  const { source, status, track, caps, error, loudness } = nowPlaying;
  // data-hover = pointer is over the player (docs/HOME.md). Keyboard users get no data-hover, so
  // CSS that reveals controls on hover must also reveal them on :focus-within.
  const [hover, setHover] = useState(false);
  const progress = progressFraction(positionMs, track?.durationMs);
  const hasTrack = (status === "playing" || status === "paused" || status === "unavailable") && track;

  // Client-side palette extraction (docs/HOME.md `--mp-art-*`; DECISIONS.md
  // 2026-09-22). Re-runs only when the artwork URL itself changes, not on every
  // position tick. `extractPaletteFromUrl` resolves to null on load failure or a
  // tainted (cross-origin, no CORS) canvas — every use of these vars needs a
  // fallback for when they're absent.
  const artworkUrl = track?.artwork;
  const [artPalette, setArtPalette] = useState<ArtPalette | null>(null);
  useEffect(() => {
    if (!artworkUrl) {
      setArtPalette(null);
      return;
    }
    let cancelled = false;
    setArtPalette(null); // clear the previous track's colors rather than flash them on the new one
    extractPaletteFromUrl(artworkUrl).then((p) => {
      if (!cancelled) setArtPalette(p);
    });
    return () => {
      cancelled = true;
    };
  }, [artworkUrl]);

  const windowRef = useRef<HTMLDivElement>(null);

  const rootStyle = {
    "--mp-progress": progress,
    ...(artPalette && {
      "--mp-art-1": artPalette.art1,
      "--mp-art-2": artPalette.art2,
      "--mp-art-3": artPalette.art3,
      "--mp-art-fg": artPalette.artFg,
    }),
  } as CSSProperties;

  return (
    <div
      className="mp-root"
      data-layout={layout}
      data-theme={theme}
      data-source={source}
      data-status={status}
      data-platform={platform}
      data-cap-seek={caps.seek || undefined}
      data-cap-volume={caps.volume || undefined}
      data-cap-shuffle={caps.shuffle || undefined}
      data-cap-repeat={caps.repeat || undefined}
      data-cap-album={caps.album || undefined}
      data-cap-lyrics={caps.lyrics || undefined}
      data-title={hasTrack && track ? track.title : undefined}
      data-artist={hasTrack && track ? track.artist : undefined}
      data-hover={hover || undefined}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      style={rootStyle}
    >
      <div className="mp-window" ref={windowRef}>
        {status === "idle" && <div className="mp-empty">{copy("idle")}</div>}
        {/* No session to read (Spotify not running): the same empty-state part, its own copy. */}
        {status === "unavailable" && !track && <div className="mp-empty">{copy("notRunning")}</div>}

        {status === "error" && (
          <div className="mp-error">{error?.detail ?? copy("errorFallback")}</div>
        )}

        {hasTrack && track && (
          <>
            {/* Same key-remount trick as .mp-meta below, so the artwork's own CSS
                animation (e.g. T1's iris-wipe reveal, now that D10 permits
                animating .mp-artwork) replays per track too — .mp-artwork is a
                sibling of .mp-meta, not a child, so it needs its own key. */}
            {track.artwork ? (
              <img className="mp-artwork" src={track.artwork} alt="" key={`artwork::${track.title}::${track.artist}`} />
            ) : (
              <div className="mp-artwork" aria-hidden="true" key={`artwork::${track.title}::${track.artist}`} />
            )}

            {/* key remounts on track change so CSS can retrigger an
                animation (e.g. T1's line-in) purely by transition/animation —
                no JS-driven timing needed. */}
            <div className="mp-meta" key={`${track.title}::${track.artist}`}>
              <div className="mp-title">{track.title}</div>
              <div className="mp-artist">{track.artist}</div>
              {caps.album && track.album && <div className="mp-album">{track.album}</div>}
            </div>

            <div className="mp-progress">
              <div className="mp-progress-fill" />
            </div>
            <div className="mp-time-current">{formatMs(positionMs)}</div>
            <div className="mp-time-total">{formatMs(track.durationMs ?? 0)}</div>

            <div className="mp-controls">
              <button className="mp-btn-prev" type="button" aria-label={copy("previous")} onClick={onPrevious}>
                <PrevIcon />
              </button>
              <button
                className="mp-btn-play"
                type="button"
                aria-label={status === "playing" ? copy("pause") : copy("play")}
                onClick={onPlayPause}
              >
                {status === "playing" ? <PauseIcon /> : <PlayIcon />}
              </button>
              <button className="mp-btn-next" type="button" aria-label={copy("next")} onClick={onNext}>
                <NextIcon />
              </button>
              {/* M1 R3b: brings the source's own app forward, where its lyrics view is (S6). */}
              {caps.lyrics && (
                <button className="mp-btn-lyrics" type="button" aria-label={copy("lyrics")} onClick={onLyrics}>
                  <LyricsIcon />
                </button>
              )}
            </div>

            {caps.volume && (
              <div className="mp-volume-wrap">
                {/* Controlled by the source's level; a source with no level yet (fixtures) shows the
                    middle, where an uncontrolled range input used to sit. */}
                <input
                  className="mp-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  aria-label={copy("volume")}
                  value={nowPlaying.volume ?? 0.5}
                  readOnly={!onVolume}
                  onChange={(e) => onVolume?.(Number(e.currentTarget.value))}
                />
              </div>
            )}

            {track.permalink && (
              <a className="mp-link-out" href={track.permalink} target="_blank" rel="noreferrer">
                {copy("linkOut")}
              </a>
            )}
          </>
        )}

        <div className="mp-source-badge">{copy("sourceBadge")}</div>
      </div>
      {/* The pet (M2 C2b): outside .mp-window, so no grid or clip of the card's reaches it. */}
      {companion && (
        <CompanionLayer
          skin={companion.skin}
          palette={companion.palette}
          shelf={companion.shelf}
          playing={status === "playing"}
          // What it hears (B2b): there only while the music plays and a level is known (B2).
          loudness={status === "playing" ? loudness : undefined}
          trackKey={track ? `${track.title}::${track.artist}` : ""}
          windowRef={windowRef}
        />
      )}
    </div>
  );
}
