import { defineConfig } from "vite";
import lass from "@lass-lang/vite-plugin-lass";

export default defineConfig({
  plugins: [lass({ verbose: true })],
  build: {
    // Preserve formatting in dev/build for easier debugging
    minify: false,
  },
});
