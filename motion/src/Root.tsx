import { Composition } from "remotion";
import { PetClip, type PetClipProps } from "./PetClip";

// 1080×1920 at 30 fps: TikTok's and Reels' upload size. 24 px per art pixel puts a 16-pixel pet at 384 px.
const base: PetClipProps = {
  species: "pilcrow",
  palette: "default",
  animation: "walk",
  accessory: null,
  pixel: 24,
  travel: true,
  background: "#808080",
};

export function Root() {
  return (
    <>
      <Composition id="PetClip" component={PetClip} durationInFrames={240} fps={30} width={1080} height={1920} defaultProps={base} />
      <Composition
        id="PetClipAlpha"
        component={PetClip}
        durationInFrames={240}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ ...base, background: null }}
      />
    </>
  );
}
