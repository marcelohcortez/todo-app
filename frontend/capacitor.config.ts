import type { CapacitorConfig } from "@capacitor/cli";

// The Android app wraps the static export written by "npm run build:native" (out/). Once released, the app id
// cannot change without becoming a different app, so it is fixed here.
const config: CapacitorConfig = {
  appId: "se.marcelohcortez.keeptrack",
  appName: "KeepTrack",
  webDir: "out",
  server: { androidScheme: "https" },
};

export default config;
