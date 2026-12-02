// Builds the static export that Capacitor packages into the Android app.
// Sets NATIVE_BUILD=1 so next.config.mjs switches to output: "export". Next ignores middleware.ts in that mode,
// so the phone app calls the backend directly through NEXT_PUBLIC_API_BASE_URL.
import { spawnSync } from "node:child_process";

const env = { ...process.env, NATIVE_BUILD: "1" };
const result = spawnSync("npx", ["next", "build"], {
  stdio: "inherit",
  env,
  shell: process.platform === "win32",
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}
if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

if (!process.env.NEXT_PUBLIC_API_BASE_URL) {
  console.warn(
    "warning: NEXT_PUBLIC_API_BASE_URL is not set. The phone app will call its own origin, which has no API. " +
      "Set it to the backend URL before building the release.",
  );
}
console.log("Static export written to out/. Next: npx cap sync android");
