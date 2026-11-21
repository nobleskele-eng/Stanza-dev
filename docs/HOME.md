# Stanza — The home's parts

**Status:** internal, with no version. Started on 2026-11-19 (PLAN.md P1c) from what was left of
`docs/THEME_CONTRACT.md` (v12), which it replaces. Nothing outside the app styles the player any more: no themes,
user themes or snippets (PLAN.md D20). So this file isn't a public contract. It lists what the player is made of,
so the code and the doc agree. A change that adds, removes or renames a part, an attribute or a variable updates
this file in the same change. `e2e/contract.spec.ts` compares **Root** and **Parts** with the DOM the player renders.

Until the home is designed (PLAN.md §4c, P3), the player wears T1 (`themes/t1-default/`), hard-wired. P3 rewrites
this file with the home's own parts, perches and tokens.

---

## Root
`.mp-root` carries these attributes. Boolean ones (`data-cap-*`, `data-hover`) are present when true and absent when
false: select `[data-cap-volume]`, never `[data-cap-volume="true"]`.

- `data-layout` — `card`, the one layout left (`pill` and `strip` went in P1c). T1 scopes every rule with it and
  `data-theme`, and both go with T1 (P3).
- `data-theme` — `t1-default`, T1's `id`.
- `data-source` — `spotify | soundcloud`
- `data-status` — `idle | playing | paused | unavailable | error`
- `data-platform` — `windows | macos`
- `data-cap-seek` — the source can seek. There is no seek control: the player seeks from the keyboard (**Not built**).
- `data-cap-volume` — the source has a volume level; when absent the volume parts are not rendered
- `data-cap-shuffle` — the source supports shuffle (no control)
- `data-cap-repeat` — the source supports repeat (no control)
- `data-cap-album` — the source provides an album; when absent `.mp-album` is not rendered
- `data-cap-lyrics` — the source's own app can be brought forward to show its lyrics; when absent `.mp-btn-lyrics`
  is not rendered
- `data-title` — the current track's title, verbatim, only while there is a track. `.mp-title` shows it as text; this
  copy is for decoration that reads it with `content: attr(data-title)` (T1's Collage).
- `data-artist` — the same, for the artist.
- `data-hover` — the pointer is over the player. Keyboard focus doesn't set it, so anything shown on hover must also
  show on `:focus-within`.

## Variables the app sets
The player sets these inline on `.mp-root`. Nothing else writes them.
- `--mp-progress` — 0–1, the position in the track.
- `--mp-art-1`, `--mp-art-2`, `--mp-art-3`, `--mp-art-fg` — from the artwork, never its pixels
  (`src/theme/palette.ts`): its three most common colours, most common first, and white or black, whichever meets
  WCAG AA 4.5:1 against `--mp-art-1` (proved by a sweep in `src/theme/palette.test.ts`). They can be absent: no
  artwork, an image still loading, or a tainted canvas. So every use needs a fallback. T1 doesn't use them.

The pet's colours are in **The pet**. T1 declares its own tokens (`--mp-bg`, `--mp-fg`, `--mp-accent` and the rest)
on its root rule; they are T1's and go with it.

---

## Parts
Every part is a class. **Grid items** (direct children of `.mp-window`, so placed with `grid-area`): `.mp-artwork`,
`.mp-meta`, `.mp-progress`, `.mp-time-current`, `.mp-time-total`, `.mp-controls`, `.mp-volume-wrap`, `.mp-link-out`,
`.mp-source-badge`, `.mp-empty`, `.mp-error`. **Nested:** `.mp-title`, `.mp-artist` and `.mp-album` in `.mp-meta`,
`.mp-progress-fill` in `.mp-progress`, the buttons in `.mp-controls`, `.mp-volume` in `.mp-volume-wrap`. Every
rendered grid item needs an explicit grid area: one without is placed in whichever cell is free
(`e2e/contract.spec.ts` checks every fixture).

- `.mp-root` — the outermost element; carries **Root** and the variables
- `.mp-window` — the grid, and the card: its background, radius and padding
- `.mp-artwork` — an `<img>` when the track has artwork, otherwise an empty `<div>`. Never under an interactive part
  (**The guard**)
- `.mp-meta` — title, artist and album. It is remounted on every track change, and so is `.mp-artwork`, so a CSS
  animation replays without JS
- `.mp-title`
- `.mp-artist`
- `.mp-album` — only with `data-cap-album` and an album
- `.mp-progress` — the progress track; not interactive
- `.mp-progress-fill` — sized with `calc(var(--mp-progress) * 100%)`. T1 hides it: its ring is the fill
- `.mp-time-current`
- `.mp-time-total`
- `.mp-controls` — the transport buttons, then the lyrics button
- `.mp-btn-prev` — each button holds one inline `<svg>` icon (`aria-hidden`, `1em`, `currentColor`), so `font-size`
  and `color` on the button style it. Every button's name comes from docs/COPY.md
- `.mp-btn-play` — its icon swaps between play and pause with `data-status`
- `.mp-btn-next`
- `.mp-btn-lyrics` — the last button, only with `data-cap-lyrics`. It brings the source's own app forward, where its
  lyrics are; it shows none itself
- `.mp-volume-wrap` — the slider's box. A rotated range input needs an unrotated ancestor to reserve its footprint, so
  placement and hiding target the wrapper
- `.mp-volume` — the `<input type="range">`
- `.mp-source-badge` — always rendered and never hidden (**The guard**)
- `.mp-link-out` — an `<a>`, only when the track has a permalink (Spotify through GSMTC gives none)
- `.mp-empty` — instead of the track block: the idle copy with `data-status="idle"`, the "Spotify not running" copy
  with `unavailable` and no track
- `.mp-error` — instead of the track block with `data-status="error"`: the error's detail

### Which parts exist in which state
| `data-status` | Rendered |
|---|---|
| `idle` | `.mp-empty`, `.mp-source-badge` |
| `error` | `.mp-error`, `.mp-source-badge` |
| `playing`, `paused` | the track block (artwork, meta, progress, times, controls and the conditional parts) and the badge |
| `unavailable` | the track block if a track is known, otherwise `.mp-empty`; the badge |

The player must look complete in every row, and with every conditional part absent.

---

## The pet
App-provided (PLAN.md §4b; the code calls it the companion). Its skin format is `docs/COMPANION.md`. It is on unless
the owner turns it off (D25), and while it's off none of these parts exist. `e2e/companion-player.spec.ts` checks them
against the DOM.

- `.mp-companion-layer` — a child of `.mp-root` after `.mp-window`, so not a grid item; `aria-hidden`. A zero-size
  layer fixed at the window's origin, `pointer-events: none`, above the card (`z-index: 1`). It measures `.mp-window`
  and the parts, and measures again when they move.
- `.mp-companion` — the creature: `aria-hidden`, `pointer-events: auto`, and `data-no-drag`, so pressing it never
  drags the window. An inline `transform` places it. It carries:
  - `data-pet-state` — `idle | walk | sit | sleep | wake | react | land` on the top or the shelf, `climb` on a side,
    `hang` under the bottom, `over | under` rounding a corner, `held | fall` in the air
  - `data-pet-surface` — `top | right | bottom | left | shelf | air`
- `.mp-pet-c1`…`.mp-pet-c8` — the sprite's colour slots, one SVG `<path>` per colour, filled from `--mp-pet-1`…`--mp-pet-8`,
  which the app sets inline on the sprite from the skin's palette.
- `.mp-pet-a1`…`.mp-pet-a3` — what it wears, filled from `--mp-acc-1`…`--mp-acc-3`, the accessory's own colours. Only
  while it wears something.

What the player guarantees:
- **The window grows by the pet's box on every side** while it's on, and moves left and up by as much, so `.mp-window`
  doesn't move on screen.
- **At rest it covers no part.** On the top it walks the card's whole width; its legs may hang over the card's top
  edge, never over a part. It climbs the sides and hangs under the bottom from outside, touching the card. On the
  shelf it is inside the card, over no part. All of it is measured from the parts' real boxes, again whenever one
  changes.
- **Carried or falling** (`data-pet-surface="air"`) it may pass over any part but `.mp-artwork`. Let go, it falls onto
  the top, the shelf or the bottom edge (sliding off the artwork), or grabs a side.
- **It takes the pointer:** a click makes it react, a drag picks it up. Its box is part of the window's hit region.
- **Dressed**, it keeps every rule. Climbing a side, a hat may stick up past the card's top, into the margin.
- **It follows the music** (PLAN.md §4d): playback (playing, paused, a new track) and, since B2b, how loud Spotify's
  own output is, while it plays and the pet is on. Loud, it roams the whole outline; medium, it keeps calmly to the
  floor it's on; quiet, it heads for the shelf (the top without one) and sits there; muted, or playing where this PC
  can't hear it, it dozes. It perks up as the music rises into loud and sits down as it drops to quiet, at most once
  in 20 s. While the music is off it falls asleep on the top or the shelf, and holds still on a side or under the
  bottom. Under reduced motion it holds still poses on the top, whatever it hears.
- Nothing else styles, hides or moves these parts.

### The shelf
T1 gives it a floor inside the card: `theme.json` `companion: { "shelf": { "side": "left", "beside": ".mp-source-badge" } }`.
That's a line level with the base of `beside`, from the card's `side` to that part. It isn't drawn: the creature
stands on it as it does on the top, and steps on and off at the card's side. The app trims it to where no floor pose
covers a part, in every state (`measureShelf`, `src/companion/measure.ts`). Where nothing is left, or `beside` isn't
rendered, there is no shelf. `beside` is one of the grid items, `.mp-empty` and `.mp-error` aside (`SHELF_PARTS`,
`src/theme/manifest.ts`). The home's perches replace it (P3, PLAN.md §4c).

---

## The guard
`src/theme/shell.css` is the one stylesheet the app imports, and it puts every other one into a cascade layer:
```
@layer guard, base;
```
- **`guard`** (`src/theme/guard.css`) is all `!important`. Among important declarations the first layer wins, so
  nothing can undo it: not the app's own CSS, not `!important`, not unlayered CSS, not a layer added later
  (`e2e/contract.spec.ts` attacks it from each). It keeps:
  - `.mp-source-badge` displayed, visible and opaque. The source is always credited (PLAN.md C13).
  - `.mp-artwork`'s `opacity`, `transform`, `mask` and `mix-blend-mode` at their defaults (D10).
- **`base`** is everything else, the app's own CSS: the page's defaults, `structure.css` (the default grid, the focus
  ring, the icons' motion), the pet, the settings window, and T1 until the home.

The rules for the player's CSS:
- **The artwork** may be cropped (`border-radius`, `clip-path`), filtered (blur, duotone) and animated (D10, relaxed
  2026-09-22). The four properties above stay locked. No interactive part, the pet included, sits on or over its
  bounding box (`e2e/contract.spec.ts`, every fixture). The default radius is 4px (`structure.css`).
- **Text** meets WCAG AA 4.5:1 against the card (`e2e/matrix.spec.ts`: every text part in every fixture).
- **Keyboard focus** is visible on every control: `structure.css`'s outline, which may be restyled, never removed.
- **Reduced motion:** `structure.css` clamps every animation and transition in the player (`!important`, in `base`).
  Anything that would flash or stop half-way under the clamp needs its own still state.
- **The page paints no background.** The window is transparent, so paint the card, not the page. The player must
  still look intentional as an opaque rectangle (PLAN.md C6).
- **Only the player's boxes take clicks** in the real window: `.mp-root`, `.mp-window` and the pet. Everywhere else
  they pass through (DECISIONS.md, Slice 3). So every interactive part stays inside `.mp-window`, and nothing relies on
  hover or clicks over what bleeds past it.

---

## T1, the temporary face
`themes/t1-default/`: `theme.css`, imported into `base`, and `theme.json`, with the fields the app reads.

| Field | Meaning |
|---|---|
| `id` | `t1-default`, shown as `data-theme` |
| `layout` | `card`, shown as `data-layout` |
| `window` | The native window's size in logical px before the pet's margin: 340 × 600. It must fit the player's largest state (`e2e/contract.spec.ts`, every fixture). It is larger than the card on purpose: T1's Collage, its title and artist as large rotated type behind the ring, shows past the card's sides |
| `companion` | The shelf (**The pet**) |

`src/theme/manifest.test.ts` checks that these are its only fields.

**Where the card sits:** centred side to side and pinned to the top of the window (`.app-stage`, DECISIONS.md
Slice 6). Keep `.mp-window` the same width in every state, since a change of width re-centres it and moves its left
edge. Its height may change.

---

## Not built
- **Shuffle, repeat and seek controls.** `data-cap-shuffle`, `data-cap-repeat` and `data-cap-seek` are set, but there
  are no buttons, and `.mp-progress` isn't interactive. The player seeks from the keyboard: ←/→ by 5 s while its window
  has focus and `data-cap-seek` is set.
- **Hover styling.** `data-hover` is set; T1 doesn't use it.
