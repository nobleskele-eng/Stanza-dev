# Stanza: the home (P3 / H0), idea round 1

IDEA agent, 2026-11-26. These are concepts only; no code was written. Saved here from the session's scratchpad
(DECISIONS.md 2026-11-26).

**Read §8 first.** It revises this round against `research.md` and replaces the finalists, the ranking and the bet in
§4–§5. §1–§7 are kept as the record of round 1.

Read before writing: CLAUDE.md; PLAN.md §0, §3 (state model, capabilities), §4b, §4c, §4d, §4e, §5, §10;
HOME.md; COMPANION.md (header); DECISIONS.md 2026-11-17 (and the P2b numbers, 2026-11-19); the screenshots of T1
(`t1-typical.png` and `t1-idle.png` beside this file; the others were not kept), and `docs/design/d1-concepts.png`.

How to read the sizes: one **art px** is `round(2 × dpr) / dpr` CSS px, so 2 CSS px at 100%, 2.4 at 125% and
2 at 150%. Sizes are given in art px, with CSS px at 100% in brackets. In the ASCII sketches **1 column = 4 art px and
1 row = 8 art px**, which roughly keeps the real proportions.

---

## 1. Diagnosis: why the current look reads as generic or AI-made

1. **It's the default dark "now playing" card.** A near-black slab with a 24 px radius, off-white text, one
   terracotta accent, and everything centred on one vertical axis. Take out the fixture strings and it could be any
   music-widget shot from Dribbble or a component kit made in 2019–2025. Nothing on it says "pet" or "room".
2. **Two visual languages never meet.** The UI is smooth vector work: anti-aliased circles, a pill tray, a
   round-thumb slider, a conic ring and soft shadows. The pet is a hard-edged 16 × 16 pixel creature. So the pet reads
   like a sticker on a mock-up. At ~32 px on a 280 × 550 slab it's a flea on a table, and nothing at its scale gives it
   something to stand on, sit in or hide behind.
3. **The hero element is the most worn-out music motif.** Circular art inside a conic progress ring takes about 45% of
   the card. With no artwork, that space becomes a brown gradient disc, a placeholder for a placeholder. The gradient
   and the soft multi-layer shadows on the card and the control tray break the project's own bar (§0.2).
4. **The type is the stock "tasteful" pairing.** A bold Georgia title sits over Courier New details. Each line is
   truncated with an ellipsis, which suits a fixture string and not a real long or CJK title. Courier New is the usual
   sign that nobody chose a font.
5. **The controls are a stock kit.** A pill tray, a white-circle play button, Material-style icons, a "sort" icon
   standing in for lyrics and a round-thumb range slider. The Spotify credit is styled as an outlined button, so a
   credit looks like a control.
6. **The empty state is the generic empty state.** A black slab with one centred bracketed string and a badge.
   That's 400 px of dead space, and the pet can only sleep on a shelf you can't see (T1's shelf isn't drawn).
7. **The pet walks the outline because the card only offers an outline.** There's no ground, no scale cue and no
   object. Its perches are worked out from layout boxes rather than designed, so it moves like a cursor tracing a
   rectangle, not like an animal that lives somewhere.
8. **The pets: two strong ideas in stock clothes, and one generic one.** The pilcrow (a paragraph mark that's alive)
   and the bookworm (its poses are glyphs: ┏ — ┐ ȷ @) are the most original things in the product. Their edge poses
   (hang, climb, over/under a corner) are also distinctive. But they're drawn in the stock cute-pixel grammar: a dark
   outline, 1-px dot eyes and 2-px stick legs. Five palettes plus hats reads like the theme system moved into the
   pet, and headphones on a music pet is a cliché. The **cassette with a face is the generic one**: a tape mascot is
   the most common music-pet idea there is, and it doesn't share the other two's world of pens and paper.

---

## 2. Principles that came out of the divergence (they apply to every concept)

- **P-a. Loudness and the beat reach the home only through the pet.** If the room itself reacts to loudness (the
  light dims, the water rises, the plants sway), the retired effects layer is back under another name (D20). The home
  changes only with playback, position, the log and the pointer. The pet is the only thing that hears.
- **P-b. The home changes only on the existing one-second tick or on a discrete event.** While music plays, the
  player already repaints once a second (time and progress). Home changes land on that tick, or on a track change, a
  status change, a log event or the pointer. *Unmeasured:* P2b didn't measure several changes in one commit, so
  whether a change that shares the tick is nearly free is a hypothesis. The budget tables below cost each change in
  full anyway.
- **P-c. Pixel type for closed sets, system type for open sets.** Digits (times) and icons are a fixed, small set, so
  they can be drawn on the pixel grid. Titles and artists can be any script, so they use the system font stack on
  Windows (Segoe UI, then Yu Gothic UI / Meiryo, Microsoft YaHei UI, Malgun Gothic and Segoe UI Emoji), set plainly.
  This settles §4c's "system font or pixel face" question without a pixel font that breaks on CJK.
- **P-d. The artwork's corners step on the grid.** A `clip-path` polygon notches the corners in art-px steps instead
  of a 4 px radius. D10 allows the crop, and it puts the art on the pet's grid without touching its pixels.
- **P-e. A safe grammar for "touch changes music"** (§10 #16):
  - A click on the pet always means react. A drag always means carry. Neither ever controls music.
  - Music targets act only when you **drop the pet on them**. The target arms (an ink change, driven by the pointer)
    and acts **after a 1 s hold-off**. Picking the pet up again cancels.
  - Seek is the one immediate drop action, because it's non-destructive and the keyboard can undo it.
  - Objects in the home (not the pet) act only on a **drag with travel** (≥ 16 art px), never on a click. So a click
    meant for the pet that misses never skips a track.
- **P-f. Putting it to bed pauses.** In any home with a bed, dropping the pet into its bed pauses the music, with the
  hold-off above. It's the one pet-driven control that reads the same in every concept.

---

## 3. Raw concepts (31)

★ marks the ones I rate as risky or strange (12 of 31).

| # | Working label | Core idea | Verdict |
|---|---|---|---|
| 1 | ★ Ghost Cels | A fixed-segment LCD. The pet exists only in pre-printed cels, and every cel shows a faint ghost of every pose it could hold there | **Finalist** |
| 2 | Margin | The home is a ruled page. The title's measured line is a floor, and the pet rests *in* the title line as its closing punctuation | **Finalist** |
| 3 | ★ Archipelago | No card. The parts are separate opaque platforms over the transparent, click-through desktop, and the pet crosses the gaps | **Finalist** |
| 4 | ★ Keepsake Den | Two storeys: the player above, the pet's den below. It keeps one real character from the title of each song you come to love | **Finalist** |
| 5 | Record Card | Each song is a catalogue card. Plays stamp it and love dog-ears it. The same worn card comes back when the song does | **Finalist** |
| 6 | ★ Forme | The gaps between parts become solid blocks ("furniture"), recomputed per track from real sizes, and the pet lives on the leftovers | Killed: it reads as a bento grid, today's AI landing-page cliché. "Terrain from measured text" survives in Margin |
| 7 | Cozy room | The parts are furniture in a side-view pixel room (Lo-Fi Player) | Killed: the most saturated pixel-music image, and a template of the reference itself |
| 8 | ★ Ant farm | A cross-section of earth where the log digs tunnels (a new artist digs a new chamber) | Merged into Den (depth) |
| 9 | ★ Strata | Each listening day deposits a 1-art-px layer of sediment | Merged into Den (overflow of keepsakes) |
| 10 | Bowerbird | The pet collects one token per favourite, coloured from the art and snapped to the palette | Merged into Den (the tokens became glyphs) |
| 11 | ★ Nest of letters | The pet builds a nest from real characters of loved titles | Den's core |
| 12 | Pull-cord and levers | Music via a deliberate pull, or the pet dropped on it as a weight | Kept as P-e |
| 13 | Pop-up book | Pull-tabs change music | Killed: folds need shading to read, and soft shadows are banned |
| 14 | Clothesline | Art and title pegged to a line that is the progress; the pet rides it | Killed: the pegged-photo garland is a decor cliché, and the idea is slight |
| 15 | ★ Sleeping giant | The player sits on the back of a big, still creature that opens an eye (the art) when music plays | Killed: two creatures compete, and the pet stops being the product |
| 16 | Perimeter lap | The outline is the timeline: the pet's lap is the song | Killed: a ring progress in a rectangle |
| 17 | Tilemap level | The home is a platformer tilemap, and you bump control blocks | Killed: Mario ?-block. Kept: lay parts on 8-art-px modules |
| 18 | ★ Cross-stitch sampler | The home is stitched, and favourites add motifs to the border | Killed: a stitch needs ≥ 3 CSS px, which fights the 2-px art grid |
| 19 | ★ One-bit world | Everything is 1-bit except the art and the pet ("two things have colour") | Kept as an option for Ghost Cels. Playdate association noted |
| 20 | ★ Signal box | Levers are the transport and the progress is a track diagram ("track" pun) with the pet as the train | Killed: pun-driven, not cozy, and matches no reference |
| 21 | Card catalogue drawer | The session's cards stand in a drawer | Merged into Record Card |
| 22 | Postage stamp | The art cropped with perforations | Detail. Became P-d (stepped corners) |
| 23 | ★ Board-game map | Each finished track moves the pet one space, and new artists add towns | Killed: it implies goals, close to a chore (D24) |
| 24 | Terrarium | Plants grow with favourites | Killed: a habit-app trope (Forest), and it implies wilting |
| 25 | Proscenium | A curtain closes on pause and the pet performs | Killed: a known metaphor, and the curtain is big motion |
| 26 | Receipt roll | A line prints per track | Killed: Receiptify exists |
| 27 | Weather | Rain or sun from loudness | Killed: the effects layer again (P-a) |
| 28 | Music box | A pinned cylinder where pins are plays | Killed: the turning cylinder pretends to make the music |
| 29 | Pneumatic delivery | Each new track arrives by tube | Merged: track change as a delivered event (Record Card's card swap) |
| 30 | ★ Basement | The pet lives under the player | Merged into Den |
| 31 | Top-down desk | A desk seen from above | Killed: the pet's poses are side-view |

---

## 4. The five finalists

### 4.1 Margin

**Core idea:** the home is a ruled page set like a verse. The title's real line is ground the pet walks on, and when
it rests it slots into the end of the title as its punctuation: the ¶ at the end of the paragraph.

**Why it's not generic:**
- The terrain is the track's own metadata. A short title is a short ledge and a long one a long ledge, so every track
  reshapes the pet's ground.
- The pet's rest pose is a working character in a real line of text. No template has a mascot that *is* the
  punctuation of the data it shows.
- It completes the pets' own world. The pilcrow's palettes are pens (proofreader's red, ink, marker, violet,
  highlighter), the bookworm's are papers (notebook, kraft, graph, legal, blueprint), and its poses are glyphs. This is
  the page they were drawn for.

**Layout:** a page of 168 × 184 art px (336 × 368). The window adds the pet's margin of 16 art px on each side, since
the outline stays a perch, for about 400 × 432 in all.
- **Ruling:** the pitch is 16 art px, **the pet's exact height**: the pet is one line tall.
- **Margin column:** 28 art px wide, behind a red margin rule. It holds:
  - three punched binder holes, transparent so the desktop shows through;
  - the times, drawn as pixel numerals like verse numbers;
  - the log marks: tally notches for this song's finished plays, a loop for a repeat, a small mark for a favourite.
- **Art plate:** 48 × 48 at the top right, held by pixel photo corners.
- **Air band:** the pet's corner of the page, left of the plate and above the title.
- **Title:** about 22 CSS px, two lines at most.
- **Artist and album:** muted, one line each.
- **Controls line:** pixel glyph buttons, and the volume as a little ruler.
- **Progress:** the page's last rule, inked from the left as the song plays.
- **Colophon:** the Spotify badge at the foot, the way a book credits its printer.

```
 ┌──────┬──────────────────────────────────┐  ← page top edge: walk / sit (outside, as today)
 │      ┆                       ┌▄──────▄┐ │
 │  ()  ┆                       │        │ │  () binder hole: a handhold on the left-side climb
 │      ┆    the pet's corner   │  art   │ │
 │      ┆    of the page        │ 48×48  │ │
 │      ┆                       └▀──────▀┘ │
 │ ||||/┆ Title on its line, set large  ¶  │  ← ledge = this line's measured width; ¶ = the rest slot
 │      ┆──────────────────────────────────│
 │      ┆ Artist                           │
 │  ()  ┆──────────────────────────────────│
 │      ┆ Album                            │
 │      ┆──────────────────────────────────│
 │      ┆                                  │
 │      ┆  |◀   ▶‖   ▶|   ≡     ├┼┼┼┼▲┼┼┤  │  ← real buttons on the line; volume = a little ruler
 │      ┆──────────────────────────────────│
 │ 0:42 ┆█████████████░░░░░░░░░░░░░░░ 3:30 │  ← progress = the last rule, inked; times as margin numerals
 │  ()  ┆                        Spotify   │  ← colophon: the source badge
 └──────┴──────────────────────────────────┘
   ||||/ = log marks for this song (B1)
```

**Where the pet lives:**
- **Perches:**
  - the page's outline: top, sides and bottom, as today. The left side has the binder holes as handholds;
  - the **title ledge**: the top of the title's first line, trimmed where the art plate sits above it, using the same
    trimming as `measureShelf`;
  - the **rest slot**: an inline box the pet's width at the end of the title's last line. It becomes its own part, so
    "over no part" still holds;
  - the **progress rule's front**.

| Hearing / state | What it does |
|---|---|
| Loud | Roams: the top edge, down the binder side, along the title ledge, onto the rule |
| Medium | Keeps to the floor it's on (pacing the title ledge, say) |
| Quiet | Goes to the rest slot and sits still there in the listening pose, as the title's punctuation |
| Silent / muted | Dozes where it is |
| Paused | Goes to the slot and sleeps. It's the full stop on the music |
| Idle / not running | Sits as a ¶ at the start of an empty paragraph, where the next song will be written |
| Beat (steady) | Small bob frames in place on its ledge, no travel |

**B3:**
- **Riding:** it sits at the rule's inked front and steps 2 art px when the ink reaches it, on the tick.
- **Drop to seek:** drop it on the rule. While it's carried over the rule, the margin numeral shows the target time
  (pointer state).
- **Touch changes music:** **turn the page**. Drag the dog-ear at the page's bottom-right corner up and left (≥ 16
  art px of travel) and you get the next track: the next song is the next page. Dropping the pet on the dog-ear does
  the same after the 1 s hold-off.
- **Safe from accidental skips:** a click on the pet only reacts. The dog-ear is a small target that needs travel, and
  a pet drop has the hold-off.

**What moves, and why:**

| Thing | Driven by | How often |
|---|---|---|
| Progress ink, 1 art px per ~1.5 s on a 3:30 track | Position | On the 1 s tick (status quo) |
| Margin numerals | Position | On the 1 s tick (status quo) |
| Title and ledge re-measure, slot moves | Track change | About every 3 min (1 change) |
| Log marks | Track change (B1 data) | With the track change |
| Pet walk, sit, climb | Brain: playback, loudness, pointer | Inside the brain's ~600 ms/min |
| Pet riding the rule | Position | ~20 moves/min while riding (~110 ms/min, in the pet's budget) |
| Dog-ear curl, 2–3 frames | Pointer drag | Only while you drag |

Home-only cost: about 1–2 ms a minute beyond the tick.

**Every state:**
- **Playing:** title with its slot, the ink advancing, the pet active.
- **Paused:** the ink stops, the play glyph swaps, and the pet sleeps in the slot.
- **Idle:** a blank ruled page. `.mp-empty`'s [NEEDS COPY] sits on the title line and the pet is a ¶ at the start of
  the line below.
- **Spotify not running:** the same blank page with its own [NEEDS COPY].
- **Error:** `.mp-error`'s detail on the title line, a pixel query mark in the margin, and the pet reacts once.
- **Long title:** wraps to two lines, then an ellipsis. The ledge is line 1 and the slot follows the ellipsis.
- **CJK, accented, emoji:** the system stack on the same ruled lines. The 16-art-px pitch fits CJK at 22 px, and
  emoji stay in colour (text is exempt).
- **No artwork:** the photo corners hold nothing. The absence is designed, not a placeholder.
- **No volume:** the ruler is gone and the controls line is shorter.
- **No lyrics:** its glyph is gone.
- **Reduced motion:** the pet is still in the slot, awake or asleep, which looks like intent rather than a freeze. The
  ink and the numerals still update because they're information.
- **Opaque fallback:** the page is already an opaque rectangle, and the binder holes take the fallback colour.

**Palette:** 6 fixed colours: paper, the ruling's pale blue, the margin rule's red, ink, muted ink (AA 4.5:1 on paper)
and the progress ink (which is the ink). The pet keeps its own palette, and the art is the art.

**Type:** system font for names (P-c), and pixel numerals and glyph icons.

**Pet art it needs:**
- A "rest in the line" pose for each species:
  - pilcrow: a still ¶, eyes closed, legs tucked;
  - bookworm: it already has glyph poses (the dash of its walk, the @ of its sleep);
  - **cassette: no glyph form.** It would rest as an inline object, which is the weakest fit in this concept.
- The listening pose D, already planned.
- Nothing else: climb, hang and over/under all reuse well on the page's outline.

**Risks and weakest part:**
- A still frame undersells it. As a screenshot it can read as "a notes app with a pixel bug". The novelty is in
  behaviour (the ledge, the slot, the page turn), so the sheet must show sequences.
- Exercise-book paper is a known skeuomorph.
- The cassette doesn't belong.
- The rest slot changes what "at rest covers no part" means (the slot has to be its own part, and HOME.md would say
  so).
- The text quality depends on ClearType on cream.

**Novelty claim, for research:** "No music player, desktop widget or Rainmeter skin uses the current track title's
measured line width as a walkable platform for a character, or has a pet that rests inside the title line as its
closing punctuation." Check games where text is terrain (*Typoman*, *Baba Is You*), "typographic mascot" and
"pilcrow character".

**Passes the hard constraints:**

| # | How |
|---|---|
| 1 | Paper, rules, holes, corners, icons and numerals are all on the art grid in 6 colours. Nothing soft |
| 2 | Every change comes from position, a track change, B1, the pointer or the brain. The page itself never reacts to sound (P-a) |
| 3 | Prev, play, next, lyrics and volume are real buttons and a real input. The page turn and the pet drop are extras |
| 4 | The art plate is a no-go zone and the ledge is trimmed under it. The badge is the colophon, always shown |
| 5 | Every state is listed above |
| 6 | The pet is still in the slot, and the page is opaque already. Plain DOM, CSS and SVG work on WebView2 |
| 7 | JS frame swaps only. The home adds about 1 change per 3 min beyond the tick |
| 8 | No words. Empty and error copy is [NEEDS COPY]. The log marks are marks, not numbers |
| 9 | Original. An exercise-book page isn't anyone's trade dress, and there's no egg |
| 10 | The marks only record. Nothing asks for upkeep |

---

### 4.2 Ghost Cels ★

**Core idea:** the home is a fixed-segment LCD toy. The pet can only be in a small set of pre-printed cels, and each
cel faintly shows the ghosts of every pose it could ever hold there, so the screen is a map of everywhere the pet can
be.

**Why it's not generic:**
- The engineering limits become the look:
  - discrete frames make the cels;
  - the budget becomes "jump, don't walk";
  - reduced motion is one cel lit.
- The ghosts aren't decoration. They're computed from the skin's own frames (the union of the poses allowed at each
  cel) and drawn one shade off the LCD ground, the way real segment LCDs show their unlit segments.
- It takes Vyx's Tamaweb reference (the handheld LCD) and leaves the Tamagotchi egg and dot-matrix behind.

**Layout:** a landscape slab of 184 × 120 art px (368 × 240) with stepped corners. The pet lives inside the LCD, so the
window needs no pet margin, except while it's carried.
- **Left, a printed label:** the art plus the title and artist in the system font. CJK can't be drawn in segments, so
  text lives on the label and never on the LCD.
- **Right, the LCD** (104 × 64 art px):
  - a ceiling bar with 2 hang cels;
  - a printed ledge with 1–2 cels;
  - a bed nook;
  - **a floor made of 20 progress segments** with 5 floor cels on it, so the ground is the song;
  - 7-segment time numerals.
- **Below, hardware-style buttons:** prev, play/pause, next and lyrics are real `<button>`s. Volume is a segment bar
  that is a real range input.

```
 ┌────────────────────────────────────────────┐
 │ ┌───────────────┐  ┌─────────────────────┐ │
 │ │┌▄────▄┐       │  │▔▔▔▔▔▔ ░░  ░░         │ │ ← ceiling bar + 2 hang cels (░ = ghosts)
 │ ││ art  │       │  │          ▁▁▁▁ ░░ [⌂] │ │ ← ledge cel + the bed nook
 │ │└▀────▀┘       │  │ ░░  ░░  ¶  ░░  ░░   │ │ ← 5 floor cels; the lit one is the pet
 │ │ Title         │  │ ███████▌▯▯▯▯▯▯▯▯▯▯▯ │ │ ← the floor = 20 progress segments
 │ │ Artist        │  │ 0:42         3:30   │ │ ← 7-segment numerals
 │ └───────────────┘  └─────────────────────┘ │
 │  [|◀] [▶‖] [▶|] [≡]     vol ▮▮▮▮▯▯ Spotify │ ← real buttons; volume = segment input; badge
 └────────────────────────────────────────────┘
```

**Where the pet lives:**
- **Perches:** the cels. That's 5 on the floor, 2 hanging from the ceiling, 1–2 on the ledge, 1 bed and 1 climb cel at
  the LCD's side. The brain's surfaces become a small graph of cels.

| Hearing / state | What it does |
|---|---|
| Loud | Hops round the whole cel graph: floor, climb, ceiling, ledge |
| Medium | Hops along the floor row it's on |
| Quiet | Goes to the ledge cel and holds the listening pose |
| Silent / muted | Dozes in its cel |
| Paused | Goes to the bed cel and sleeps |
| Idle / not running | Asleep in bed. The numerals show segment dashes, not letters |
| Beat (steady) | Swaps 2 dance frames in its cel, on the beat |

**B3:**
- **Riding:** in a floor cel, it sits over the lit front of the progress floor and hops to the next cel when the front
  passes (every ~40 s).
- **Drop to seek:** drop it on a floor cel or segment and the song seeks to that segment's time. The resolution is
  coarse (duration / 20), which is honest about the LCD.
- **Touch changes music:**
  - drop it in the **bed** to pause (P-f);
  - drop it at a printed **door** at the LCD's right edge for the next track (it goes out to fetch the next song).
  Both have the 1 s hold-off.
- **Safe:** a click only reacts, and only a drop on those two cels controls music.

**What moves, and why:**

| Thing | Driven by | How often | Cost |
|---|---|---|---|
| Seconds numerals | Position | 1/s tick | Status quo |
| Progress segment | Position | Every duration/20 (~10 s) | On the tick |
| Cel jump | Brain: loudness, playback, pointer | Loud ~20/min, medium ~8, quiet ≤ 2 | Costed as a step (5.4 ms): ≤ 110 ms/min loud. *Hypothesis:* a jump as a show/hide swap may cost a frame swap (2.6), to measure |
| Pose frames (blink, react) | Brain | ~10/min | ~26 ms/min |
| Dance on the beat | `spotify:pulse` while steady | ≤ 1 per beat, halved past the budget | ≤ 312 ms/min at 120 BPM |
| Label swap | Track change | About every 3 min | 1 change |
| Ghosts | Static, from the skin | Never | 0 |

**Every state:**
- **Playing:** the floor fills and the pet is in a lit cel.
- **Paused:** the segments hold and the pet is in bed.
- **Idle:** the LCD shows only its ghosts with the pet asleep in bed, the numerals show dashes, and the label shows
  `.mp-empty`.
- **Spotify not running:** the LCD's segments are all blank except the sleeping pet, and the label shows its
  [NEEDS COPY].
- **Error:** the numerals show dashes, `.mp-error` is on the label, and the pet does one react in its cel.
- **Long title:** wraps on the label to two lines, then an ellipsis.
- **CJK, accented, emoji:** the label uses the system stack, so the LCD never has to draw a script.
- **No artwork:** the label's picture area is a printed empty frame.
- **No volume:** the segment bar is gone, and the bezel was laid out so that cluster can vanish.
- **No lyrics:** the 4th button is gone, the 3-button row is centred, and no hole is left.
- **Reduced motion:** one cel lit, no hops. LCDs are naturally still.
- **Opaque fallback:** the slab is opaque by nature.

**Palette:** 8 colours: body, body edge (a 1-art-px line, not a shadow), LCD ground, LCD ghost, LCD ink, label paper,
label ink and button face. The art is in colour on the label. On the LCD the pet is drawn in LCD ink. **Carried, it
lifts off the screen in its true colours**, and dropped, it turns back into ink. (Optional variant: "one-bit except
the art and the pet", raw #19.)

**Type:** system font on the label only. The LCD has 7-segment digits only and no text at all.

**Pet art it needs:**
- An LCD-ink rendering of every frame for each species. The palette indices map to ink or off, and each needs a hand
  fix; the cassette's light grey body needs the most.
- Optionally, a hop frame.
- Corners (over/under) and the outline route go unused.
- All 3 species fit. None needs redrawing, only re-inking.

**Risks and weakest part:**
- **On screen the five palettes per species collapse to LCD ink.** That hits a built feature, and Vyx has to agree
  that "true colours while carried" is enough.
- **Brain rework:** continuous surfaces become a cel graph. This is the biggest engineering cost of the five.
- Ghosts are clutter if their contrast is wrong.
- A Game & Watch homage risk: keep the layout and the device's silhouette our own.
- **Weakest:** the label half can turn back into the generic "art + title card" glued to a toy.

**Novelty claim:** "No desktop pet or music player draws its character as fixed LCD cels with the ghosted union of all
its poses visible, where the cels are also its perches and its music targets (bed = pause, door = next)." Check:
Game & Watch-style web toys, "LCD Spotify widget", Tamagotchi-style music players and Winamp LCD skins.

**Passes the hard constraints:**

| # | How |
|---|---|
| 1 | Segments, slab and buttons are all on the grid in 8 colours. The LCD has no glow (lit = ink, never light) |
| 2 | Cels change only with the brain, position or a drop. Ghosts are static data |
| 3 | 4 real buttons and a real volume input. The bed and door drops are extras |
| 4 | Art on the label, which the pet never enters (it lives in the LCD). Badge on the bezel |
| 5 | Listed above |
| 6 | One lit cel. Opaque slab |
| 7 | Movement is discrete by construction, and its cost is the cel-jump hypothesis |
| 8 | Dashes, not letters. Copy is [NEEDS COPY] |
| 9 | Not egg-shaped and not dot-matrix. The silhouette is ours |
| 10 | The bed is where it sleeps, not a need |

---

### 4.3 Archipelago ★

**Core idea:** there is no card. Each part is its own opaque platform floating over the transparent, click-through
desktop, and the pet is the thing that travels between them across real gaps. The progress bar is a bridge.

**Why it's not generic:** web templates always have a page background, and this home has none. It's only possible
because Stanza's window is transparent and click-through. The capabilities change the terrain too: with no volume, the
volume island and its perch are gone. It also leads naturally into D27 (leaving the player): the pet is already half
in your desktop.

**Layout:** a window of about 200 × 136 art px (400 × 272); `·` below is the desktop showing through.
- **Art island:** 56 × 56.
- **Title island:** title plus artist on its own plate, so text has a guaranteed AA backing. Its width follows the
  title (clamped), so its top is a floor as long as the title.
- **Transport island:** prev, play, next and lyrics.
- **Volume ledge.**
- **Badge island.**
- **The bridge:** the progress, 2 art px thick, spanning from the art island to the transport island and inked as the
  song plays.
- **Look:** islands are flat slabs, two tones each, with a 1-art-px lighter lip on top (the floor), no outlines and no
  shadows.

```
 ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
 ·  ┌▄────────▄┐ ·  ·  ▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁ ·  ·  ·  ·
 ·  │          │ ·  ·  │ Title                │ ·  ·  ·  ·   ← top lip = a floor as long as the title
 ·  │   art    │ ·  ·  │ Artist               │ ·  ·  ·  ·
 ·  │  56×56   │ ·  ·  └──────────────────────┘ ·  ·  ·  ·
 ·  │          │ ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
 ·  └▀────────▀┘████████████░░░░░░░░░░░░┌───────────────┐·   ← the bridge = progress (walk on it, hang under it)
 ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  │ |◀  ▶‖  ▶|  ≡ │·
 ·  ┌──────┐ ·  ·  ·  ·  ┌─────────┐ ·  └───────────────┘·
 ·  │ vol  │ ·  ·  ·  ·  │ Spotify │ ·  ·  ·  ·  ·  ·  ·  ·   ← volume ledge (gone without the cap); badge island
 ·  └──────┘ ·  ·  ·  ·  └─────────┘ ·  ·  ·  ·  ·  ·  ·  ·
```

**Where the pet lives:**
- **Perches:**
  - every island's outline (it walks the tops, climbs the sides and hangs under), except the art island's box;
  - the bridge, from the top or hanging under it;
  - a bed nook cut into the badge island.

| Hearing / state | What it does |
|---|---|
| Loud | Island-hops: crouch, leap across a gap, land (≤ 3 hops a minute) |
| Medium | Stays on its island |
| Quiet | Goes to the title island's lip and holds the listening pose |
| Silent / muted | Dozes where it is |
| Paused | Goes to the bed nook and sleeps |
| Idle / not running | Only two islands are left (the `.mp-empty` plate and the badge), and it sleeps on one |
| Beat (steady) | Bobs in place on its island |

**B3:**
- **Riding:** on the bridge at the inked front, or hanging under it, carried along as the song plays.
- **Drop to seek:** drop it on the bridge.
- **Touch changes music:** drop it in the bed nook to pause (P-f). Drop it on the far end of the transport island
  (an "edge of the world" ledge) for the next track, with the hold-off.
- **Safe:** clicks only react. In the void, clicks fall through to the desktop by design.

**What moves, and why:**

| Thing | Driven by | How often | Cost |
|---|---|---|---|
| Bridge ink | Position | Tick | Status quo |
| Islands appear or vanish | Status or capability change | Rare | 1 change each |
| Title island resizes | Track change | About every 3 min | 1 change |
| Hop (about 6 steps) | Brain, loud | ≤ 3/min | ~100 ms/min |
| Walk and pose frames | Brain | Inside the pet's budget | As today |

**Every state:**
- **Playing:** the full archipelago.
- **Paused:** the bridge ink holds and the pet goes to its nook.
- **Idle:** two islands.
- **Spotify not running:** two islands, with that state's [NEEDS COPY].
- **Error:** an error island in place of the title island.
- **Long title:** the title island grows to its maximum, then wraps (two lines), and its floor grows with it.
- **CJK, emoji:** system stack on an opaque plate.
- **No artwork:** the art island becomes a hollow frame, and its box stays a no-go zone.
- **No volume:** the volume ledge is gone, and so is that perch.
- **No lyrics:** the transport island is shorter.
- **Reduced motion:** the pet is still on the title island and no hops.
- **Opaque fallback:** the void takes the palette's deep "void" colour and the islands sit on it, like a level on its
  backdrop, which is intentional.

**Palette:** 7 colours: island face, island lip, island underside, ink, muted ink, bridge-played and void (fallback
only).

**Type:** system font on plates, and pixel numerals for times on the bridge's ends.

**Pet art it needs:** a hop (a crouch frame and an airborne frame) and a "teeter" at an island's edge. Fall and land
are reused. All 3 species fit.

**Risks and weakest part:**
- **It's the least cozy of the five.** It may feel like floating UI chips rather than a home.
- Against an arbitrary wallpaper the pet relies on its dark outline.
- The hit region has to be the union of the islands, and you drag the window by any island. Both need care on
  Windows 10 with WebView2.
- **Weakest:** whether it reads as a *place* at all.

**Novelty claim:** "No music player draws its UI as separate opaque platforms over a transparent click-through window,
with a pet that crosses the desktop-visible gaps between them and a progress bar that is a walkable bridge." Closest
prior art to check: Shimeji walking on other windows' title bars, and Rainmeter now-playing skins with floating
elements.

**Passes the hard constraints:**

| # | How |
|---|---|
| 1 | Slabs on the grid, 7 colours, no outlines or shadows |
| 2 | Islands change only with status or capability. Hops come from loudness through the brain (P-a) |
| 3 | Real buttons on the transport island. Drops are extras |
| 4 | The art island's box is a no-go zone. The badge has its own island |
| 5 | Listed above |
| 6 | Still pet. The fallback is a designed void colour |
| 7 | Hops are rare and the islands are static |
| 8 | Copy is [NEEDS COPY] |
| 9 | Nobody's trade dress |
| 10 | Nothing to tend |

---

### 4.4 Keepsake Den ★

**Core idea:** the home has two storeys. The player is the ground floor and the pet's den is below it. Each time a
song becomes a favourite (B1), the pet climbs up, takes the first character of its title and carries it down to a
pile that grows over weeks.

**Why it's not generic:**
- The listening log becomes something physical: a heap of real letters in any script (a Japanese kana beside an
  accented Latin letter beside a digit), all from songs you love. No template can produce your pile.
- It splits a public front (the remote control) from a private back (the pet's life), which puts "the pet is the
  product, the player is its home" into the structure itself.

**Layout:** 160 × 208 art px (320 × 416).
- **Upstairs:** the player plate (art 48 × 48, title, artist, controls, a progress rule and the badge).
- **The floor beam with a hatch:** the den's ceiling is the player's floor, so the hang pose now means hanging from
  its own ceiling.
- **Downstairs:**
  - a bed;
  - a pull-cord hanging from the ceiling;
  - the keepsake pile: glyph tiles, 8 × 8 art px each (a system-font glyph on a pixel tile), stacked in a fixed grid
    of up to 36;
  - **strata** at the bottom: older keepsakes past the cap compress into a 1-art-px layer for every 12. Nothing is
    ever lost (D24).

```
 ┌──────────────────────────────────────┐
 │ ┌▄────▄┐  Title                       │  upstairs: the player
 │ │ art  │  Artist                      │
 │ └▀────▀┘  |◀  ▶‖  ▶|  ≡   ├┼┼▲┼┤      │
 │ 0:42 ███████████░░░░░░░░░░░░ 3:30    │
 │                           Spotify    │
 ╞═══════════════╡ hatch ╞══════════════╡  ← the floor beam: hang under it, climb through the hatch
 │      │                               │
 │      │ cord                   ┌────┐ │
 │      o                        │bed │ │
 │                               └────┘ │
 │   [A][b][日][é][7]                   │  ← keepsakes (synthetic sample glyphs): one tile per favourite
 │ [K][ö][2][M][s][夜][R][a]            │
 │▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒│  ← strata: 1 line per 12 older keepsakes
 └──────────────────────────────────────┘
```

**Where the pet lives:**
- **Perches:**
  - the player plate's top edge and sides;
  - under the floor beam (hang);
  - the hatch (climb);
  - the den floor;
  - the top of the pile, whose height is real data;
  - the bed.

| Hearing / state | What it does |
|---|---|
| Loud | Comes upstairs and roams the player's outline |
| Medium | Keeps to its storey |
| Quiet | Goes down and sits on its pile, listening (it goes home to listen) |
| Silent / muted | Dozes where it is |
| Paused | In bed |
| Idle / not running | In bed. The upper storey shows `.mp-empty` |
| Beat (steady) | Bobs in place |
| B1 events | A favourite: the keepsake trip, about 30 steps, a few times a day. A new artist: a curious emote. A run of skips: dizzy |

**B3:**
- **Riding:** the upstairs progress rule.
- **Drop to seek:** drop it on the rule.
- **Touch changes music:**
  - drop it on the **pull-cord's handle**: its weight pulls the cord and you get the next track;
  - drop it **in bed** to pause.
  Both have the 1 s hold-off. Dragging the cord itself down (with travel) also gives the next track.
- **Safe:** clicks never act. The cord needs a drag or a pet drop.

**What moves, and why:**

| Thing | Driven by | How often | Cost |
|---|---|---|---|
| Progress and numerals | Position | Tick | Status quo |
| Keepsake added | B1: becomes a favourite | A few a day | 1 change, plus the trip in the pet's budget |
| Strata line | Keepsakes past the cap | Rare | 1 change |
| Cord sway, 2 frames | Pointer drag or pet drop | On use | ~5 ms |
| Pet | Brain | Inside the budget | As today |

**Every state:**
- **Playing:** both storeys.
- **Paused:** the pet is in bed and the upstairs holds.
- **Idle:** the upstairs shows `.mp-empty`, the den is unchanged, and the pet is asleep.
- **Spotify not running:** the same, with its own [NEEDS COPY].
- **Error:** `.mp-error` upstairs, and the pet at the hatch looking up.
- **Long title:** wraps to two lines, then an ellipsis.
- **CJK, accented, emoji:** names use the system stack. For keepsakes the rule is: the first grapheme that is a letter
  or digit (Intl.Segmenter), and a title with none gives a blank tile.
- **No artwork:** an empty stepped frame.
- **No volume / no lyrics:** that control is gone and the plate's row is shorter.
- **Reduced motion:** the pet is still (in bed or on the pile), and a keepsake appears without the trip.
- **Opaque fallback:** opaque by nature.
- **Day one:** an empty den with just the bed and the cord, which must look complete.

**Palette:** 8 colours: plate, floor beam, den wall, den earth, tile, ink, muted ink and strata (the second earth).

**Type:** system font for names and keepsakes, and pixel numerals.

**Pet art it needs:**
- A carry pose (holding a tile overhead) for each species.
- The listening pose (planned) and dizzy (B1, planned).
- Climb and hang get new meaning (the hatch and the ceiling).
- All 3 species fit.

**Risks and weakest part:**
- It's nothing without B1 (not built yet).
- At 416 px it's tall for a mini player.
- Letter tiles can read as Scrabble or alphabet soup, so the tiles must not be cream squares with a score.
- Privacy: anyone near your screen can read your loves.
- "The first letter of a title" is a fragment of real data, not generated text, but Vyx should confirm it counts as
  data.
- **Weakest:** the den is static nearly all the time, so its life depends on rare events.

**Novelty claim:** "No desktop pet or music app has a character that collects a real character from the title of each
song you come to love, keeping them as a visible, growing pile in its own room under the player." Check: "Spotify
Tamagotchi", "Last.fm pet", "listening pet grows" and music-fed virtual pets.

**Passes the hard constraints:**

| # | How |
|---|---|
| 1 | Den, tiles and strata are on the grid in 8 colours |
| 2 | The pile is the log. Trips come from B1 events. The den never reacts to sound (P-a) |
| 3 | Real controls upstairs. The cord and the bed are extras |
| 4 | The upstairs art box is a no-go zone. The badge is on the plate |
| 5 | Listed above, plus day one |
| 6 | Still pet, opaque |
| 7 | Rare events. The tick is the status quo |
| 8 | Keepsakes are fragments of real metadata. Copy is [NEEDS COPY] |
| 9 | Original |
| 10 | Nothing is ever lost or owed. The pile only grows |

---

### 4.5 Record Card

**Core idea:** the current song is a library catalogue card standing in a drawer. Every finished play stamps it, a
song you love gets dog-eared, and when the song comes back the same worn card comes back.

**Why it's not generic:** B1 shown one song at a time and with no numbers. A new song is a blank card, a known song
has stamps, and a favourite is dog-eared. The card's **top edge is the progress**, so the pet's main floor is always
the song. And the bookworm lives in a card catalogue.

**Layout:** 176 × 128 art px (352 × 256).
- **Behind the card:** the tops of this session's earlier cards, one line each, up to 8.
- **The card:**
  - its top edge is inked as the song plays;
  - art in photo corners;
  - title, artist and album in the system stack;
  - a row of 12 stamp slots: one stamp per finished play, a short strike for a skip, and overflow into a second row
    of finer marks;
  - a dog-ear at the top-right once it's a favourite;
  - a punched hole at the bottom centre, with **the drawer rod** through it.
- **The drawer front:** the real controls, with the badge in the drawer's label holder.

```
   ─────  ─────  ─────  ─────  ─────           ← tops of this session's earlier cards
 ┌██████████████████░░░░░░░░░░░░░░░░░░░░░◣┐    ← card top = progress (inked = played); the pet's floor; ◣ dog-ear
 │ ▛────────▜  Title                       │
 │ │  art   │  Artist                      │
 │ ▙────────▟  Album                       │
 │ ┌──┬──┬──┬──┬──┬──┬──┬──┬──┬──┬──┬──┐   │    ← stamp slots: ✱ a finished play, ╱ a skip
 │ │✱ │✱ │✱ │╱ │  │  │  │  │  │  │  │  │   │
 │ └──┴──┴──┴──┴──┴──┴──┴──┴──┴──┴──┴──┘   │
 └───────────────────(O)───────────────────┘    ← punched hole + rod: the hang perch
 ╔══════════════════════════════════════════╗
 ║  |◀  ▶‖  ▶|  ≡        vol    [ Spotify ] ║    ← drawer front: real controls; badge in the label holder
 ╚══════════════════════════════════════════╝
```

**Where the pet lives:**
- **Perches:**
  - the card's top edge, which is the progress;
  - the card's sides;
  - the rod (hang);
  - the drawer front's top;
  - the tops of the earlier cards, as a step behind.

| Hearing / state | What it does |
|---|---|
| Loud | Roams the card's outline and the drawer's top |
| Medium | Paces the card's top |
| Quiet | Goes to the rod and holds the listening pose |
| Silent / muted | Dozes |
| Paused | Sleeps on the drawer's top |
| Idle / not running | A blank card, and the pet asleep on the drawer |
| Track change | The card drops 2 frames, the next rises 2 frames, and the pet hops onto it (land) |
| Track finish | It stamps the card (one action pose), real B1 |

**B3:**
- **Riding:** it walks the card's top at the ink's front.
- **Drop to seek:** drop it on the card's top edge.
- **Touch changes music:** drag the next card's tab (sticking up behind) forward for the next track. Dropping the pet
  on that tab does the same with the hold-off.
- **Safe:** clicks never act, and the tab needs travel.

**What moves, and why:**

| Thing | Driven by | How often | Cost |
|---|---|---|---|
| Top-edge ink | Position | Tick | Status quo |
| Card swap, 4 frames | Track change | About every 3 min | ~10 ms a track |
| Stamp | B1: a finish | About every 3 min | 1 change |
| Dog-ear | B1: reaches the favourite tier | Rare | 1 change |
| Earlier-card line | Track change | With the swap | 0 extra |
| Pet | Brain | Inside the budget | As today |

**Every state:**
- **Playing:** the card is up and the top edge is inking.
- **Paused:** the ink holds and the pet sleeps on the drawer.
- **Idle:** a blank card showing `.mp-empty`.
- **Spotify not running:** the card is sunk into the drawer with only its top showing, and its [NEEDS COPY] on the
  drawer.
- **Error:** a card with `.mp-error`'s detail and an empty slot row.
- **Long title:** two lines, then an ellipsis.
- **CJK, emoji:** system stack.
- **No artwork:** empty photo corners.
- **No album:** that line is gone.
- **No volume / no lyrics:** shorter drawer controls.
- **Reduced motion:** the card swaps in one change and the pet is still on the card's top.
- **Opaque fallback:** opaque by nature.

**Palette:** 8 colours: card, rule blue, header red, ink, muted ink, stamp ink, drawer wood and drawer edge.

**Type:** system stack, typed-card spacing, and no Courier.

**Pet art it needs:** a stamp action pose and the listening pose. Hang (on the rod) and land are reused. The bookworm
is the natural fit, the pilcrow fits, and the cassette is weaker.

**Risks and weakest part:**
- **Prior art risk:** Receiptify-style "library card" generators for Spotify may exist, and if so this dies.
- A row of slots that fills invites "completing" cards, a mild collect-'em pressure (D24). Mitigation: no complete
  state, just overflow.
- It shares paper and type with Margin, so only one of the two should go on the sheet.
- **Weakest:** without B1 it's just a card skin.

**Novelty claim:** "No music player shows the current track as a catalogue card whose stamps and dog-ear come from a
local play log and which comes back worn when the song returns." Check: "Spotify library card", "library card music
UI" and Receiptify-style generators.

**Passes the hard constraints:**

| # | How |
|---|---|
| 1 | Card, drawer and stamps are on the grid in 8 colours |
| 2 | Stamps and the dog-ear come from B1, swaps from track changes |
| 3 | Real controls on the drawer. The tab and drops are extras |
| 4 | The art box is a no-go zone. The badge is in the label holder |
| 5 | Listed above |
| 6 | Still pet, one-change swap, opaque |
| 7 | About 5 home changes per track |
| 8 | Marks, not numbers. Copy is [NEEDS COPY] |
| 9 | Original pending research |
| 10 | Mitigated by having no complete state |

---

## 5. Ranking and recommendation

| Rank | Concept | Why here |
|---|---|---|
| 1 | **Margin** | The home and the pets share one world (pens, papers, glyphs). Its core (title as terrain, rest as punctuation, idle as the ¶ that starts the next paragraph) is behavioural and structural, which no template can produce. It keeps the pet's colours. Its risks are visual and can be fixed by drawing, not architectural |
| 2 | **Ghost Cels** | The clearest case of the constraints *becoming* the look (discrete frames, budget, reduced motion), and it's Vyx's own LCD reference. But it collapses the built palettes on screen and needs a brain rework |
| 3 | **Archipelago** | The most "never seen", and only possible in Stanza's window. Least cozy |
| 4 | **Keepsake Den** | The best accumulation idea. It depends on B1, is tall, and is static most of the time. Its keepsake and "bed = pause" can be grafted onto any winner |
| 5 | **Record Card** | Strong B1 face, but it's Margin's sibling and has a real prior-art risk |

**For the sheet (three directions):** **Margin, Ghost Cels and Archipelago.** They're the most different structures (a
page, a device and no container at all), and each answers one of Vyx's references in its own way: Margin the cozy
mood and touch-to-change (the page turn), Ghost Cels the LCD handheld look, Archipelago the pet that's half out in the
desktop (Pocket Bird, D27). If Vyx wants cozy over strange, swap in **Keepsake Den** for Archipelago.

**My bet: Margin.** It's the only concept where the existing pets and the home are one world: the pilcrow is
punctuation, so the page is where it lives. Every state gets a meaning rather than a placeholder: paused is a full
stop, idle is a paragraph mark waiting for the next song, and reduced motion is a glyph in a line. It also builds on
infrastructure that exists: perches are measured from real part boxes, and the ledge is `measureShelf`-style trimming.
The risk is that a still screenshot looks like a notes app, so its sheet must show sequences (a track change
reshaping the ledge, the pet sliding into the slot, the page turn).

---

## 6. Questions this round raises for Vyx (not answered here)

1. **Ghost Cels:** is "true colours only while carried" acceptable for the palettes on screen? Or should the LCD's ink
   take the pet palette's main colour?
2. **Margin:** may the pet rest inside the title line, in a reserved slot that becomes its own part? This changes how
   "covers no part" is read.
3. **Keepsake Den:** does the first letter of a title count as real data (allowed) rather than displayed text?
4. **Fit:** the cassette fits the type-led concepts (Margin, Card) worst. That's a product call, not this round's;
   it's raised only so the sheet can show it honestly.
5. **The tick:** may home changes ride the 1 s tick before P2b's "several changes in one commit" is measured? Every
   budget above costs them in full anyway.

## 7. Novelty claims for the research agent, in one list

1. **Margin:** a character that walks on the current track title's measured line width and rests inside the title as
   its closing punctuation (check *Typoman*, *Baba Is You*, typographic mascots).
2. **Ghost Cels:** a pet drawn as fixed LCD cels with the ghosted union of its poses visible, the cels doubling as
   perches and music targets (check Game & Watch web toys, LCD Spotify widgets, Tamagotchi-style players, Winamp
   skins).
3. **Archipelago:** a player split into opaque platforms over a transparent click-through window, with a pet crossing
   the gaps and a progress bar that is a bridge (check Shimeji on title bars, Rainmeter now-playing skins).
4. **Keepsake Den:** a pet that collects a real character from each loved song's title into a growing pile in its room
   under the player (check music-fed virtual pets, Spotify Tamagotchi projects).
5. **Record Card:** the current track as a catalogue card stamped and dog-eared by a local play log (check Spotify
   "library card" generators, Receiptify-likes).
6. **Gesture (P-e/P-f):** "drop the pet on a target with a cancellable hold-off" and "putting it to bed pauses" as
   music controls (check desktop pets that control media).

---

## 8. Revision after research (supersedes §4–§5)

Read `research.md` §7 in full, then §1.1, §1.2, §2, §3, §4, §5.1, §5.3 and §6. Section numbers in brackets below are
`research.md`'s.

### 8.1 What happened to each round-1 finalist

| Round 1 | Verdict | Why (research section) |
|---|---|---|
| Margin | **Killed as a home.** One behaviour survives as a graft (G1) | Cream paper, a red rule, a big title and hairline rules is the editorial "Claude aesthetic" cluster: cream + large title + terracotta, and the "newspaper layout with hairline rules" [§1.1, §7c]. Its terrain idea is partly done: Pocket Bird's Obsidian version lands on images and code blocks in your notes, and Pixel Pals lives on a UI element [§2]. Not searched, so still open: a pet that rests *in* the title as its punctuation |
| Record Card | **Killed** | Its row of play stamps is a listening stat card in a costume [§7a12, Receiptify]. The paper and type overlap the editorial cluster [§1.1]. Its dog-ear (wear from use) moves into G2 [§4.4] |
| Ghost Cels | **Survives, reworked → Segment Sheet** | Supported: no Game & Watch-style player or pet found, and segment switching *is* Stanza's frame swap [§4.1, §7b1]. Three traps removed: the device slab with its bezel and hardware buttons (device-shell pastiche) [§7a3]; 7-segment numerals, since Spinny already does Spotify + 7-segment on Windows [§3.1, §3.2 #7]; and anything that reads as a green LCD with scan lines [§7a7] |
| Keepsake Den | **Survives, reworked**: the cutaway house that *is* the remote, run by the weather-house rule | Supported: the side-view cutaway as a remote isn't done [§4.6], and no music or pet weather-house was found [§4.3]. No home was found that changes from playback, loudness or a log [§2]. Threatened: spotiPhyte grows with listening [§2, §4.14]; Ropuka, the ant farms and Rusty change their homes through currency [§2]. Its letter *tiles* read as Scrabble, so they're redrawn |
| Archipelago | **Survives, reworked, ranked last** | Supported: no pet on a player's own parts [§2, §7b10]. Threatened: pets already use *other* windows as terrain (Shimeji, eSheep, Desktop Mate, Monstarium) and Pixel Pals lives on a UI element [§2]. Its islands were boxes, which is the "content chopped into identical cards" tell [§1.1] |

**Gaps filled from the unworked list:** two new concepts, not reskins.
- **Loom**: a record woven one row per song [§4.12, §7b7].
- **Box Seat**: a toy theatre [§4.5, §7b4].

**Raw ideas I had killed that the research reopens:** cross-stitch stays killed (kitsch [§4.7], and a stitch fights
the 2-px grid). Proscenium (raw #25) comes back as Box Seat, with the pet as audience rather than performer, and with
no curtain motion.

### 8.2 Grafts and revised principles (apply to every finalist)

- **G1, rest as punctuation** (from Margin). In any home with a title line, the pet's quiet or paused rest can be an
  inline slot after the title. A bounded option for the sheet, not a whole home. The novelty claim stands unsearched:
  "a pet that rests inside the title line as its closing punctuation".
- **G2, wear** [§4.4]: real use leaves marks.
  - A perch the pet has sat on a hundred times shows a worn patch.
  - The next button is worn by your skips (the log) and play/pause by your presses (the pointer).
  - It changes at most once per track. A home can take it or leave it.
- **P-a, P-b, P-d, P-e and P-f stand unchanged** (§2).
- **P-c revised.** Names stay in the system stack. **Times move to the system stack too, with tabular figures**:
  drawn pixel digits on a panel are the "board" look [§3.2 #7]. A pixel face is tried only as a labelled comparison
  on one direction, using **Fusion Pixel 12 px** (OFL, pan-CJK) on the 2× grid, which fits ~15 full-width characters
  in 404 px [§6]. Never Zpix (paid, no conversion) and never Geist Pixel (the 2026 trend [§1.2]).
- **P-g, new: the anti-template check.** Every finalist states how it meets each of these:
  1. **The ground is never near-black and never cream-plus-terracotta.** Those are the two AI clusters [§1.1, §7c].
  2. **No single accent.** Colour is spread by role. Saturated colour appears only in the art, the pet and, in the
     Loom, the record.
  3. **The palette comes from the pet's own palettes** (COMPANION.md) plus 3–5 neutrals sampled from photos of the
     concept's own physical reference. Sampling from photos is how A Short Hike got its palette [§5.3]. Never PICO-8,
     DB32 or Endesga unchanged [§5.1, §7a14].
  4. **No dithered "gradients"** [§5.2].
  5. **A pixel face for names only as a labelled comparison** (P-c).

### 8.3 The final five

Each entry gives what changed or what's new. Where a round-1 entry still holds, I cite §4.

#### F1. Segment Sheet (Ghost Cels, reworked) ★

**Core idea:** one flat, light panel in Game & Watch's *grammar*, without its shell. A printed backdrop never changes.
In front of it is a sheet of segments: every place the pet can be, in every pose it can take there, pre-drawn and
faintly visible. The pet moves by segments switching.

**Why it's not generic:**
- It's the owner's LCD reference taken as a display rule, not a device [§4.1].
- The ghosts are computed from the skin's own frames.
- The engine's limits become the form: discrete frames, ~2 changes/s, a still state under reduced motion.
- No player or pet uses this grammar [§4.1].

**Layout:** 192 × 112 art px (384 × 224). No pet margin, since the pet lives in the field.
- **Field (192 × 64):**
  - A *printed* backdrop in 2–3 muted printed colours, static: a floor line, a shelf, a bed, a door and a ceiling bar.
  - The segment layer on top: ghost cels, the lit pet, and a floor of 24 progress segments.
- **Strip (192 × 48), printed on the same panel:**
  - Art 40 × 40 in full colour with stepped corners (P-d), never duotoned.
  - Title, artist and times in the system stack, dark on the light panel.
  - Control icons drawn as segments on real `<button>`s. Play and pause are two pre-printed icons, one lit.
  - The volume as a segment ladder that is a real range input.
  - The badge printed at the right.

```
 ┌────────────────────────────────────────────────┐
 │▔▔▔▔▔▔▔▔ ░░   ░░                   ┌────┐       │ ceiling bar + 2 hang cels (░ = ghost segments)
 │                   ▁▁▁▁▁ ░░  [bed] │door│       │ printed shelf, bed, door (static backdrop)
 │  ░░   ░░   ░░  ¶   ░░   ░░        └────┘       │ 6 floor cels; the lit one is the pet
 │ ███████████████▌▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯  │ floor = 24 progress segments
 │ ┌▄────▄┐ Title                       0:42 3:30 │ printed strip: names + times (system stack)
 │ │ art  │ Artist                                │
 │ └▀────▀┘  |◀   ▶‖   ▶|   ≡     ▮▮▮▮▯▯  Spotify │ segment icons on real buttons; volume ladder; badge
 └────────────────────────────────────────────────┘
```

**Where the pet lives:** cels, which are its perches: 6 on the floor, 2 hanging, 1 climb cel on the left edge, 1 on
the shelf, the bed and the door. The brain's surfaces become a cel graph.
- **Loud:** hops round the graph.
- **Medium:** hops along the floor row.
- **Quiet:** the shelf cel, listening.
- **Silent / muted:** dozes in place.
- **Paused:** in bed.
- **Idle / not running:** the floor is all unlit, only ghosts show, and the pet is asleep in bed.
- **Beat (steady):** 2 dance frames in its cel.
- **B3:**
  - riding: the floor cel over the lit front;
  - drop to seek: on a floor segment (coarse, duration / 24);
  - bed = pause and door = next, both with the 1 s hold-off (P-e, P-f). A click only reacts.

**Budget:** as in §4.2, minus the 7-segment numerals. The times now live in the strip, on the tick (status quo). A
cel jump is still costed as a step until it's measured.

**Every state:** as in §4.2, with two changes:
- the times are in the strip, and there are no segment dashes;
- error: the floor is unlit, `.mp-error` is in the strip, and the pet does one react.

**Palette (8):**
- panel: a warm silver sampled from a photo of an unlit segment LCD, not green;
- ghost: one step off the panel;
- segment ink;
- 2–3 printed backdrop colours;
- strip ink and muted ink.

**Pet colour:** option A is near-black ink. Option B is **the pet palette's key colour as the segment ink**, which
keeps each palette's identity as one colour. Either way, carried, the pet lifts off in its true colours.

**P-g:**
1. A light panel, no dark card.
2. Saturated colour only in the art and the pet's ink.
3. Neutrals from an LCD photo plus the pet's key colour.
4. No dithering.
5. No pixel face.

**Pet art it needs:** a one-colour segment rendering of every frame for each species (silhouette plus eye holes,
hand-fixed), the ghost unions (computed), and optionally a hop frame. All 3 species work as silhouettes.

**Risks:**
- **The brain rework** (surfaces become a cel graph) is the biggest engineering cost of the five.
- The palettes shrink to one colour on screen.
- Ghost clutter if the contrast is off.
- The strip could read as a separate generic "now playing" bar.
- The cel-jump cost is unmeasured.

**Novelty claim:** "No music player or desktop pet uses segment-LCD grammar: a pet as pre-drawn, ghosted cels that are
also its perches and its music targets." Support [§4.1]. Nearest: *LCD, Please* (a game, not a player). Removed
overlap: Spinny's 7-segment readout [§3.1].

**Constraints:**
1. The grid, 8 colours, nothing lit or glowing.
2. Cels change only with the brain, position or a drop.
3. Real buttons and a real input.
4. The art is in the strip and the pet never leaves the field.
5. Every state is listed.
6. Under reduced motion one cel is lit. The panel is opaque.
7. Discrete by construction.
8. No words.
9. No shell and no egg.
10. Nothing to tend.

#### F2. Loom (new, from §7b7) ★

**Core idea:** the home is a small upright loom.
- The song now playing is **the row being woven**: it grows left to right with the position.
- Every song stays as a row whose **length is how far you listened** and whose **colour is its B1 tier**.
- The pet lives on the frame and rides the shuttle.

**Why it's not generic:**
- It's a wordless, honest record. A skip leaves a short row, so **the cloth's ragged right edge is your skipping
  habit**. Favourites are woven in the pet's own colour.
- No numbers, list or axes.
- Progress, the log (B1) and riding (B3) become one object instead of three widgets.
- Only NeuroKnitting (from brainwaves) was found [§4.12]. That's different from spotiPhyte, which grows with *how
  much* you listen [§2]; this records *how* you listened.

**Layout:** 176 × 160 art px (352 × 320).
- **Top strip:** art 40 × 40, then title, artist and times in the system stack, on a light wall.
- **Air band:** 16 art px.
- **The loom:**
  - a top bar;
  - two posts;
  - warp threads, 1 art px wide, every 4 art px, static;
  - the cloth, 160 wide, up to 64 rows visible at 1 art px each;
  - the **beater**, a bar riding just above the current row;
  - the bottom beam where older rows roll up. The roll thickens 1 art px every 64 rows, capped at 8 art px; the log
    still has them all.
- **The bench:** the real controls and the badge.

```
 ┌▄──────▄┐ Title                                 │
 │  art   │ Artist                                │  top strip (system stack, light wall)
 └▀──────▀┘ 0:42 / 3:30                           │
                                                  │  air band: the pet walks the top bar
 ╔════════════════════════════════════════════╗   │  top bar (walk / sit; hang under)
 ║ │ │ │ │ │ │ │ │ │ │ │ │ │ │ │ │ │ │ │ │ │ │║   │  warp threads
 ║▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬║   │  the beater (drag it down = next)
 ║█████████████████▌ ¶                         ║   │  current row = progress; the pet rides the shuttle
 ║████████████████████████████████████████████║   │  a song played through
 ║██████████████████▌                         ║   │  a song skipped at ~40% (ragged edge)
 ║████████████████████████████████████████████║   │  favourite rows in the pet's colour
 ╚══════════(((((( cloth roll ))))))══════════╝   │  older rows, rolled (the pet's bed)
   |◀     ▶‖     ▶|     ≡       vol ├┼┼▲┼┤ Spotify│  the bench: real controls
```

**Where the pet lives:**
- **Perches:**
  - the top bar (walk, sit, hang under);
  - the posts (climb);
  - the cloth's top edge, a floor that rises 1 art px per song;
  - the shuttle at the row's front (ride);
  - the cloth roll (its bed);
  - the bench.
- **Loud:** roams the frame.
- **Medium:** paces the cloth's top.
- **Quiet:** rides the shuttle in the listening pose.
- **Silent:** dozes.
- **Paused:** asleep on the roll.
- **Idle / not running:** no current row, asleep on the roll.
- **Beat:** bobs in place.
- **B3:**
  - riding: the shuttle;
  - drop to seek: on the current row. Seeking back shortens the live row, which is honest;
  - touch changes music: **drag the beater down ≥ 8 art px for the next track** ("beat the row in"; the row keeps the
    length you listened to). Dropping the pet on the beater does the same with the hold-off. Dropping it on the roll
    pauses (P-f).
  - A click only reacts.

**What moves, and why:**

| Thing | Driven by | How often | Cost |
|---|---|---|---|
| Current row, 1 art px per ~1.3 s on 3:30 | Position | On the tick | Status quo |
| Row ends, next begins | Track change | About every 3 min | 1 change |
| Cloth advances 1 row (once 64 are visible) | Track change | Per track | 1 move (~5.4 ms) |
| Roll thickens | Every 64 tracks | Rare | 1 change |
| Beater, 2–3 frames | Pointer drag or pet drop | On use | ~8 ms |
| Pet riding | Position | ~23 moves/min | ~124 ms/min, in the pet's budget |
| Pet otherwise | Brain | Budget | As today |

**Every state:**
- **Playing:** the row advances.
- **Paused:** the row holds and the pet is on the roll.
- **Idle:** the cloth is still and there's no current row.
- **Spotify not running:** the same, with its [NEEDS COPY] in the strip.
- **Error:** one **broken warp thread** (a gap), `.mp-error` in the strip, and the pet does one react.
- **Long title:** two lines in the strip.
- **CJK, emoji:** system stack.
- **No artwork:** an empty stepped frame.
- **No volume / no lyrics:** a shorter bench.
- **Reduced motion:** the pet is still on the top bar. The row still updates, because it's information.
- **Opaque fallback:** the wall is opaque already.
- **Day one:** bare warp, the start of a cloth, designed to look complete.

**Palette (8):**
- light wall;
- wood ×2;
- warp (an undyed thread);
- weft for new, known and favourite songs, where favourite **= the pet palette's key colour**;
- ink. Muted ink shares a role with the wood's dark tone if it passes AA.
Neutrals and weft are sampled from photos of real wool and linen.

**P-g:**
1. A light wall.
2. Colour spread across the rows by meaning, with no accent.
3. The pet's colour plus sampled fibres.
4. No dithering. The weave texture comes from the warp lines.
5. System stack.

**Pet art it needs:** an optional push pose for the beater drop. Riding (sit), hang, climb and sleep are reused. All 3
species fit.

**Risks:**
- **At 1 art px a row, the cloth can read as a horizontal bar chart**, the stat-card trap [§7a12]. The crossing warp
  and the absence of axes or labels are the defence, and the sheet must test it.
- Textile craft-kitsch [§4.7, by analogy].
- It needs B1's log (rows, how far, tier). Before B1 it's this session's rows only.
- The home, not the pet, could become the star.

**Novelty claim:** "No music player or pet shows the listening history as cloth woven one row per song, row length =
how far it was played (skips leave a ragged selvedge), with the current row as the progress bar." Support [§4.12,
§7b7]. Threats: NeuroKnitting and spotiPhyte [§2].

**Constraints:**
1. The grid, 8 colours.
2. Every row is the log or the position, and nothing reacts to sound (P-a).
3. Real controls on the bench. The beater and drops are extras.
4. The art box is in the top strip, above the air band. The badge is on the bench.
5. Every state is listed.
6. Still pet. Opaque.
7. One change per track plus the tick.
8. No words.
9. Original.
10. The cloth only records. Nothing to finish.

#### F3. Keepsake Den (reworked)

What changed from §4.4:
- **It's framed as the cutaway house that is the remote** [§4.6].
  - Upstairs, the player is the house's front room: art, names, controls and the progress, where the pet rides.
  - Downstairs is the pet's den. A doorway and a ladder replace the hatch.
- **It runs on the weather-house rule** [§4.3]: the house never moves; only the figure does, and only because a
  measured value changed.
  - Loud brings the pet up and out; quiet sends it down and in.
  - That is exactly B2a's behaviour, now with a house that explains it.
- **Keepsakes are no longer tiles** (Scrabble). Each kept first letter is **pressed into the den's back wall**, which
  is drawn as soil bands, like a find in a soil profile.
  - The newest band is at the top.
  - When the wall is full, the oldest bands compress into thin strata, so nothing is lost (D24).
  - The glyphs are text in the system stack at AA contrast against their band.

```
 ┌──────────────────────────────────────┐
 │ ┌▄────▄┐  Title                       │  front room = the remote
 │ │ art  │  Artist        0:42 / 3:30   │
 │ └▀────▀┘  |◀  ▶‖  ▶|  ≡  vol  Spotify │
 │ ████████████████░░░░░░░░░░░░░░░░░░░  │  progress (ride it)
 ╞════════════╡door╞════════════════════╡  floor beam; the pet hangs under it
 │            ╫ ladder          ┌────┐  │
 │  ░░ A ░░ 日 ░░ é ░░ 7 ░░     │bed │  │  soil band, newest: kept first letters (synthetic sample)
 │  ▒▒ b ▒▒▒ K ▒▒ ö ▒▒ 夜 ▒▒ 2 ▒└────┘  │  older band
 │▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│  compressed strata
 └──────────────────────────────────────┘
```

**P-g:**
1. The front room is light. The den uses three **mid-value** earths sampled from a soil-profile photo, so it is not
   near-black.
2. Saturated colour only in the art and the pet.
3. The pet's palette plus soil neutrals.
4. No dithering in the bands; each band is flat.
5. System stack.

**Unchanged from §4.4:** the B3 gestures (cord = next, bed = pause, with the hold-off), the budget, the states and the
pet art (carry, listening, dizzy).

**Risks, added:** the den is dark*er* than the front room and must stay mid-value. The keepsakes still depend on B1.

**Novelty claim:** "a side-view cutaway house that is a working music remote, where the pet's storey is set by measured
loudness and real title letters accumulate in its wall." Support [§4.6, §4.3, §2]. Threats: spotiPhyte [§2, §4.14];
Little Computer People [§2] is a house as a frame, not a remote; Ropuka and the ant farms change their homes through
currency [§2].

**Side note:** Deskworm overlaps the bookworm *species* [§2]. That's a pet question, not this home's.

#### F4. Box Seat (new, from §7b4)

**Core idea:** the home is a paper toy theatre, and **the song is the show**. The art stands centre-stage as the
scenery flat and the title is on the name board. **The pet is the audience, in a side box.** The stage's wire slide
(the real toy-theatre mechanism) is the progress, and the pet can ride it like a cut-out actor.

**Why it's not generic:**
- The pet is a listener, not a performer, which steps around "the pet dances" [§7a11].
- The perches are a fixed set of slots, boxes and one groove, which is the toy theatre's own grammar [§4.5] and §4c's
  declared perches.
- No toy-theatre player or pet was found [§4.5].

**Layout:** 176 × 144 art px (352 × 288).
- **A pelmet with a name board:** title and artist in the system stack. The pet walks the pelmet's top.
- **Two pillars:** climb.
- **Two side boxes at mid-height:** the left is the pet's seat. The **right holds the Spotify badge**, credited in the
  other box.
- **Printed wings, static:** they frame the art (56 × 56) on its stand.
- **The stage floor's front groove:** the wire slide (progress), with the times at the groove's ends.
- **The pit:** the real controls.
- **No curtain motion.**

```
 ┌───────────────────────────────────────────┐
 │▛▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▜│ pelmet (walk the top)
 │▌      Title                              ▐│ name board (system stack)
 │▌      Artist                             ▐│
 │▙▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▟│
 │█ ┌───┐ ▐▌      ┌▄──────▄┐      ▐▌ ┌─────┐ █│ the pet's box | the art on its stand | the badge's box
 │█ │ ¶ │ ▐▌      │  art   │      ▐▌ │Spot.│ █│
 │█ └───┘ ▐▌      └▀──┬───▀┘      ▐▌ └─────┘ █│ pillars; printed wings ▐▌
 │█▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁┴▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁█│ stage floor
 │█ 0:42 ═════════●───────────────────  3:30 █│ the groove + wire slide (progress; ride it)
 │█▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔█│
 │     |◀     ▶‖     ▶|     ≡     vol ├┼▲┼┤   │ the pit: real controls
 └───────────────────────────────────────────┘
```

**Where the pet lives:**
- **Loud:** leaves its box to walk the pelmet, climb the pillars and ride the slide.
- **Medium:** stands in its box and leans on the rail.
- **Quiet:** sits in its box, listening.
- **Silent:** dozes.
- **Paused:** asleep in its box, and the slide stops.
- **Idle / not running:** a bare stage (no art in idle), `.mp-empty`'s [NEEDS COPY] on the name board, and the pet
  asleep in its box.
- **Beat (steady):** a nod. The planned dance becomes the audience's nod.
- **B3:**
  - riding: the slide;
  - drop to seek: on the groove;
  - touch changes music: **the prompter's bell-pull** down the right pillar. Drag it ≥ 16 art px, or drop the pet on
    its tassel with the hold-off, for the next track.
  - There's deliberately no "drop in box = pause", because its box is where you'd naturally put it back.

**Budget:** the slide on the tick (status quo), name board and art swap on a track change (1–2 changes), the pet in
its budget.

**Every state:**
- **Error:** `.mp-error` on the board and the pet standing in its box.
- **No artwork:** an empty stand.
- **Long title:** two lines on the board.
- **CJK, emoji:** system stack. The board is the place to show the Fusion Pixel comparison.
- **No volume / no lyrics:** a shorter pit.
- **Reduced motion:** the pet still in its box.
- **Opaque fallback:** the theatre front is opaque.

**Palette (8):** printed-sheet colours sampled from photos of paper-theatre sheets: the proscenium in a **mid-value
printed colour, neither red-on-cream nor near-black**, the wings ×2, the board, ink, muted ink, the slide, and the
groove's inked part. The pet's key colour is reserved for the pet.

**P-g:**
1. Mid and light grounds.
2. No accent; saturated colour only in the art and the pet.
3. Sampled print colours plus the pet's palette.
4. No dithering.
5. The system stack, with the comparison on the board.

**Pet art it needs:** sitting in a box (sit, with the box rail over its legs), leaning out over the rail (new), a nod
(beat), and ride (reused).

**Engineering flag:** the rail drawn *over* the pet needs a part above the pet's layer, which is z-index 1 above the
card today.

**Risks:**
- Victorian paper-theatre kitsch.
- "A stage" still invites performance readings.
- The art as scenery could feel diminished.
- The top-heavy name board.
- **Weakest:** whether "the pet is the audience" reads without an explanation.

**Novelty claim:** "No music player or desktop pet is built as a toy theatre with the song as the show, the pet as the
audience in a side box, and the progress as a wire slide the pet can ride." Support [§4.5]. Threat: dancing pets
[§7a11], avoided by casting.

#### F5. Archipelago (reworked, ranked last)

**What changed from §4.3:**
- **No island is a box.** Each part's island has its own pixel landform: a stepped underside, its own thickness and
  silhouette, and no radius. It must never read as the "content chopped into identical cards" tell [§1.1] or as bento
  sprawl.
- The bridge (progress), the title island's real-length floor, and terrain that a capability can remove all stay.

**P-g:**
1. There is no card and no ground at all; the islands are mid-value.
2. No accent; the bridge's ink is the pet palette's key colour.
3. Sampled earth and stone neutrals plus the pet's palette.
4. No dithering.
5. System stack on the plates.

**Risks, added:** the floating-island fantasy cliché (my note, not researched). It's still the least cozy.

**Novelty claim, narrowed:** "the player's *own* parts as separate platforms over a transparent click-through window,
with the progress as a bridge". Support [§2, §7b10]. Threats: pets on other windows (Shimeji, eSheep, Desktop Mate,
Monstarium) and a pet on a UI element (Pixel Pals, Pocket Bird in Obsidian) [§2].

### 8.4 Ranking, the sheet and the bet

| Rank | Concept | One-line reason |
|---|---|---|
| 1 | **Segment Sheet** | Best-supported open territory [§4.1], the owner's own LCD reference as a rule rather than a shell, and Stanza's real engine limits become the form |
| 2 | **Loom** | One object is progress, log and rider at once. The ragged selvedge of skips is unmatched [§4.12]. Watch the bar-chart trap |
| 3 | **Keepsake Den** | The most literal form of "the player is its home": a public front room, the pet's private den, and the weather-house rule [§4.6, §4.3] |
| 4 | **Box Seat** | A fresh grammar and a good casting idea, but the highest kitsch risk |
| 5 | **Archipelago** | Still novel in its narrowed form, but crowded by pets-on-windows and the least like a home |

**For the sheet:** **Segment Sheet, Loom and Keepsake Den.** Three different structures: a display rule, an object
that records, and a building. Each answers a reference: Tamaweb, Lo-Fi Player's touch-to-change (the beater, the
cord), and Pocket Bird's sense of a pet with a life of its own. G1 (rest as punctuation) and the Fusion Pixel
comparison can be shown as variants on any of them.

**My bet: Segment Sheet.** It's where the research, the owner's reference and the engine agree:
- Stanza already moves by discrete frame swaps under a budget, which is segment switching [§4.1].
- Fixed cels make the perches visible as a printed set. Reduced motion is one lit cel.
- The ghosts make "everywhere the pet could be" the decoration, so nothing on screen is decoration for its own sake.

**The condition:** Vyx has to accept the pet drawn as one-colour segments on screen (option B keeps its palette's key
colour, and it lifts off in its true colours when carried). The brain moving to a cel graph is the real engineering
cost. If Vyx says no to either, my bet moves to **Keepsake Den**.

**Superseded:** my round-1 bet (Margin). The research put its look inside the editorial AI cluster.
