# motion/ — Stanza's motion graphics

Motion graphics for social posts (TikTok, Reels), rendered with [Remotion](https://github.com/remotion-dev/remotion)
from the pet's real skin data. This folder has its own `package.json`. Nothing in it is part of the app: the app's
`tsc`, Vite build and Vitest only read `src/`.

**Status (2026-11-26):** this is a pipeline test only. It has one clip: the pilcrow walking across a grey test card,
with no text and no design. Any real video's look comes from a design round: your references first, then a sheet of
options, then your pick (CLAUDE.md, "No first drafts ship").

## Why Remotion

- **Same stack as the app.** Remotion videos are React and TypeScript components. `PetClip.tsx` imports the app's own
  `Sprite.tsx`, `registry.ts` and `dress()`, so the pet in a video is drawn by the same code as the pet in the app. When a
  skin changes, the next render changes with it.
- **Frame-exact.** Each video frame is computed from its frame number (`petTime.ts`), not from timers, so the pet's
  frames and steps land where the skin's `durations` and `steps` put them.
- **Built for Claude.** Remotion maintains official agent skills ([remotion-dev/skills](https://github.com/remotion-dev/skills)).
  Most of the "Claude made this" motion graphics going round are Remotion plus these skills.

**Licence:** Remotion is free for individuals and for companies of up to 3 people. Stanza is a personal project, so the
free licence covers it. NextChat work with Remotion would need NextChat's own Company License if it has 4 or more
people. Source: [Remotion licence FAQ](https://www.remotion.dev/docs/license/faq). The licence may change in Remotion
5.0.

**The close alternative:** [HyperFrames](https://github.com/heygen-com/hyperframes) by HeyGen. It's Apache 2.0, with no
headcount rule. You write plain HTML with GSAP timelines, and it ships its own Claude skills. Its own README puts the
difference this way: "Remotion's bet is React components; HyperFrames' bet is plain HTML". Stanza's pet is React code,
so Remotion can reuse it and HyperFrames can't. Switch only if the licence becomes a problem.

## Run it (Windows: untested; it was run in a Linux cloud container)

```bash
cd motion
npm install
npm run studio        # live preview in the browser, with a timeline and editable props
npm run render:mp4    # out/pet.mp4: H.264, for posting
npm run render:alpha  # out/pet-alpha.mov: ProRes 4444 with a transparent background, for After Effects
```

On the first render, Remotion downloads its own headless Chrome, so it needs internet once. In the cloud container, the
preinstalled one is used instead: add
`--browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`.

To give Claude Code the Remotion skills before a real animation session, run this from `motion/`:

```bash
npx remotion skills add
```

## Pixel art in video: the rules this folder follows

1. **PNG frames, never JPEG** (`remotion.config.ts`). Remotion's default is JPEG, which leaves artefacts round every
   hard edge.
2. **Even pixel sizes.** H.264 stores colour at half resolution (one colour per 2×2 block, called 4:2:0). An art pixel
   that's an odd number of video pixels wide gets smeared edges. The test uses 24 px per art pixel.
3. **Whole art pixels only.** The pet's position snaps to its own grid, like in the app.
4. **Alpha for compositing.** Use ProRes 4444 to bring the pet into After Effects. It's lossless against the browser's
   frame (measured below). The MP4 isn't, and never will be.

## What the pipeline test measured (2026-11-26)

- Both renders finished in the cloud: 240 frames at 1080×1920 and 30 fps. The MP4 took about 26 s.
- **Exact PNG stills vs the skin file:** at video frames 120 and 128 (walk frames 0 and 1, after 32 and 34 art pixels
  of steps), all 2,073,600 pixels matched what `companions/pilcrow/companion.json` says. Same palette colours, same
  places.
- **ProRes 4444 vs the exact still:** a difference of 0 on every channel. Alpha is only 0 or 255, with no soft fringe.
- **H.264 MP4 vs the exact still:** up to 9/255 off per channel, 2.2 on average inside the pet. This comes from
  colour-space rounding. TikTok and Instagram recompress on upload too. I don't have a reliable number for how much.

## Files

- `src/PetClip.tsx`: the test clip. Props: species, palette, animation, accessory, pixel size, travel, background.
- `src/petTime.ts`: the frame and steps at a moment, from the skin's own timing.
- `src/Root.tsx`: the two compositions, `PetClip` (grey) and `PetClipAlpha` (transparent).
- `remotion.config.ts`: PNG frames; one React for the app's code and this folder's.
