// Where a pet's animation is at a given moment of a video. The app advances frames with a setTimeout chain
// (src/companion/Sprite.tsx, useFrame), which a renderer can't use: Remotion draws every video frame separately, in any
// order. So this works it out from the elapsed time alone, from the same durations and steps the app reads. Pure.
import { frameMs, stepPx, type AnimationName, type SkinAnimation } from "../../src/companion/skin";

/**
 * The sprite frame showing `ms` after the animation started, and how many art pixels it has moved forward by then
 * (the skin's `steps`, counted on entering each frame after the first). A non-looping animation holds its last frame.
 */
export function petAt(name: AnimationName, anim: SkinAnimation, ms: number): { frame: number; advanced: number } {
  let start = 0;
  let frame = 0;
  let advanced = 0;
  for (;;) {
    const end = start + frameMs(anim, frame);
    if (ms < end) return { frame, advanced };
    if (frame + 1 >= anim.frames.length && !anim.loop) return { frame, advanced };
    start = end;
    frame = (frame + 1) % anim.frames.length;
    advanced += stepPx(name, anim, frame);
  }
}
