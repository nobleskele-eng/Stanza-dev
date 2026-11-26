// A pipeline test, not a design: one bundled pet, drawn by the app's own Sprite from its companion.json, on a flat
// test-card grey (or nothing, for the alpha export). No text. The look of any real video comes from a design round
// (CLAUDE.md, "No first drafts ship").
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { dress } from "../../src/companion/accessory";
import { SKINS } from "../../src/companion/registry";
import { animationOf, type AnimationName } from "../../src/companion/skin";
import { Sprite } from "../../src/companion/Sprite";
import "../../src/companion/companion.css";
import { petAt } from "./petTime";

export type PetClipProps = {
  species: string;
  palette: string;
  animation: AnimationName;
  /** An accessory id from the skin (headphones, beanie, scarf, bow), or null for none. */
  accessory: string | null;
  /** Video px per art pixel. Keep it even: H.264's 4:2:0 colour is stored per 2×2 block, so odd sizes smear edges. */
  pixel: number;
  /** Travel by the animation's own steps (walk), wrapping round the frame; otherwise stay centred. */
  travel: boolean;
  /** A flat colour, or null for a transparent background (the ProRes 4444 export, for After Effects). */
  background: string | null;
};

export function PetClip({ species, palette, animation, accessory, pixel, travel, background }: PetClipProps) {
  const videoFrame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const skin = dress(SKINS[species], accessory);
  const anim = animationOf(skin, animation);
  const { frame, advanced } = petAt(animation, anim, (videoFrame * 1000) / fps);

  const box = skin.grid * pixel;
  // Whole art pixels only, like the app: the pet never sits between pixels.
  const centreX = Math.round((width - box) / 2 / pixel) * pixel;
  const x = travel ? (((advanced * pixel) % (width + box)) + (width + box)) % (width + box) - box : centreX;
  const y = Math.round((height - box) / 2 / pixel) * pixel;

  return (
    <AbsoluteFill style={{ backgroundColor: background ?? "transparent" }}>
      <div style={{ position: "absolute", left: x, top: y }}>
        <Sprite skin={skin} animation={animation} frame={frame} palette={palette} pixel={pixel} dpr={1} />
      </div>
    </AbsoluteFill>
  );
}
