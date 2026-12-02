# KeepTrack Android app

The phone app is the same Next.js frontend as the website, packaged with Capacitor. Written for: the maintainer, who will create the keys and run the releases.

## Decisions

- **One codebase.** The app is `frontend/`. The website build (`npm run build`) keeps the Next.js server and its `/api` proxy, which claude.ai's MCP and OAuth consent rely on. The phone build (`npm run build:native`) is a static export in `frontend/out/`, which Capacitor copies into the Android project.
- **Phone calls the backend directly.** The static export has no server, so the phone build sets `NEXT_PUBLIC_API_BASE_URL` to the backend URL. Requests are cross-origin, so the backend allows the app's origins (`capacitor://localhost`, `https://localhost`, `http://localhost`, plus `CORS_ALLOWED_ORIGINS`).
- **Phone sign-in uses a bearer token.** The website uses an httpOnly cookie. The phone app asks for a token at sign-in (`includeToken: true`), stores it on the device, and sends it as `Authorization: Bearer`. The backend accepts either.
- **App id:** `se.marcelohcortez.keeptrack`. It cannot change after the first release.
- **Updates:** the app checks the latest GitHub Release and offers the APK download. It only trusts download links under this repository's releases. The check needs the repository to be public, or the API call returns 404.
- **Versioning** follows the Finance app. `frontend/package.json` is the only version source. Tags are `vX.Y`. The Android `versionCode` is `major*10000 + minor*100 + patch`. See `frontend/scripts/lib/version.mjs`.

## Release

1. In `frontend/`, run `npm run release -- 0.2`. This requires a clean tree on `master`, up to date with origin. It bumps `package.json`, commits, tags `v0.2`, and pushes.
2. The tag triggers `.github/workflows/android-release.yml`. It type-checks, tests, builds the static export, syncs Capacitor, builds a signed APK, and attaches `keeptrack-0.2.apk` to a GitHub Release.
3. For a test build without a Release, run the workflow manually from the Actions tab.

## One-time setup

Repository secrets (Settings → Secrets and variables → Actions):

| Name | What it is |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | The release keystore, base64-encoded (`base64 -w0 keeptrack.keystore`) |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias in the keystore |
| `ANDROID_KEY_PASSWORD` | Key password |

Repository variable:

| Name | What it is |
| --- | --- |
| `KEEPTRACK_API_BASE_URL` | Public URL of the backend API, no trailing slash |

Create the keystore once and keep an offline backup. Losing it means existing installs cannot be updated, and a new one must be a different app.

```
keytool -genkeypair -v -keystore keeptrack.keystore -alias keeptrack -keyalg RSA -keysize 2048 -validity 10000
```

## Local checks

- `cd frontend && npm run check && npm test` (type check and unit tests)
- `npm run build` (web) and `npm run build:native` (phone static export)
- `npx cap sync android` regenerates `android/capacitor.settings.gradle` and `android/app/capacitor.build.gradle`. Do not edit those by hand.
- Brand assets: `npm run android:assets` regenerates the launcher icons and splash screens from `frontend/assets/`. It needs the Finance-style asset sources to be replaced first if the brand changes.
- An APK needs the Android SDK, so it is built in CI only.

## Not included

- Fingerprint sign-in (Finance has it; not requested here).
- The Android back button does not close open sheets and modals. Adding `@capacitor/app` would handle this.
