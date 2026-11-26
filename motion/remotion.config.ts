// Remotion's settings for the motion folder (motion/README.md).
import path from "node:path";
import { Config } from "@remotion/cli/config";

// PNG frames, never JPEG: JPEG's artefacts ring round every hard pixel edge.
Config.setVideoImageFormat("png");

// The pet's code lives in ../src and imports "react". The app's own node_modules may hold another copy (or none, in a
// fresh clone), and two Reacts in one bundle break hooks, so every bare import resolves from this folder first.
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    modules: [path.resolve(process.cwd(), "node_modules"), "node_modules"],
  },
}));
