// Builds the icon, launch-screen and web icon files from the brand files in assets/ and public/.
//
//   node scripts/android/build-brand-assets.mjs --web      PNG icons for the website and home screen (public/icons)
//   node scripts/android/build-brand-assets.mjs --icons    assets/icon-*.png, the input of capacitor-assets
//   node scripts/android/build-brand-assets.mjs --splash   Android launch screens and the Android 12 splash icon
//
// `npm run android:assets` runs --icons, then capacitor-assets (which writes the launcher icons), then --splash.
// To change the look, replace the files in assets/ and public/, then run the command again.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..", "..");
const assets = path.join(root, "assets");
const publicDir = path.join(root, "public");
const res = path.join(root, "android", "app", "src", "main", "res");

// The brand colours from the design (lib/design tokens in globals.css).
const DARK_BG = { r: 11, g: 12, b: 16, alpha: 1 }; // #0B0C10
const LIGHT_BG = { r: 247, g: 248, b: 252, alpha: 1 }; // #F7F8FC

function need(file) {
  if (!existsSync(file)) {
    console.error(`Missing brand file: ${file}`);
    process.exit(1);
  }
  return file;
}

const favicon = () => need(path.join(publicDir, "favicon.svg"));
const faviconPng = () => need(path.join(publicDir, "favicon.png"));
const solid = (size, background) => sharp({ create: { width: size, height: size, channels: 4, background } });

// The icon artwork on a transparent square, scaled to `fraction` of the canvas and centred.
async function iconOnCanvas(size, fraction) {
  const inner = Math.round(size * fraction);
  const art = await sharp(favicon(), { density: 300 }).resize(inner, inner).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: art, gravity: "centre" }])
    .png()
    .toBuffer();
}

async function buildWeb() {
  const out = path.join(publicDir, "icons");
  mkdirSync(out, { recursive: true });
  await sharp(faviconPng()).resize(192, 192).png().toFile(path.join(out, "icon-192.png"));
  await sharp(faviconPng()).resize(512, 512).png().toFile(path.join(out, "icon-512.png"));
  await sharp(faviconPng()).resize(180, 180).png().toFile(path.join(out, "apple-touch-icon.png"));
  console.log("Wrote the web icons to public/icons");
}

async function buildIcons() {
  mkdirSync(assets, { recursive: true });
  // Adaptive icon: Android shows only the middle 66% of the foreground, in a circle on some phones, so the
  // artwork is kept inside 72% of the canvas. The background is the dark brand colour.
  await writeFile("icon-foreground.png", await iconOnCanvas(1024, 0.72));
  await solid(1024, DARK_BG).png().toFile(path.join(assets, "icon-background.png"));
  // Older phones get the whole artwork as a plain square icon.
  await sharp(faviconPng()).resize(1024, 1024).png().toFile(path.join(assets, "icon-only.png"));
  // capacitor-assets wants a splash source too; the real splash images are written by --splash afterwards.
  const stub = await solid(2732, DARK_BG).png().toBuffer();
  writeFileSync(path.join(assets, "splash.png"), stub);
  writeFileSync(path.join(assets, "splash-dark.png"), stub);
  console.log("Wrote assets/icon-foreground.png, icon-background.png, icon-only.png (and splash stubs)");
}

async function writeFile(name, buffer) {
  writeFileSync(path.join(assets, name), buffer);
}

async function buildSplash() {
  const dark = need(path.join(assets, "splash-mobile.png"));
  const light = need(path.join(assets, "splash-mobile-light.png"));
  const icon = need(faviconPng());
  // Every splash.png in the Android project: the dark-mode folders get the dark image, the others the light one.
  // The image is fitted inside each size and the rest is filled with the same colour, so it never stretches.
  let count = 0;
  for (const dir of readdirSync(res).filter((name) => name.startsWith("drawable"))) {
    const target = path.join(res, dir, "splash.png");
    if (!existsSync(target)) continue;
    const isDark = dir.includes("night");
    const { width, height } = await sharp(target).metadata();
    const background = isDark ? DARK_BG : LIGHT_BG;
    const source = isDark ? dark : light;
    const fitted = await sharp(source).resize(width, height, { fit: "contain", background }).flatten({ background }).png().toBuffer();
    writeFileSync(target, fitted);
    count++;
  }
  // Android 12 and newer draw the icon on a coloured background themselves (see styles.xml).
  await sharp(icon).resize(960, 960).png().toFile(path.join(res, "drawable", "splash_icon.png"));
  console.log(`Wrote ${count} launch screens and the Android 12 splash icon`);
}

const flags = new Set(process.argv.slice(2));
if (!flags.size) {
  console.error("Usage: build-brand-assets.mjs --web | --icons | --splash");
  process.exit(1);
}
if (flags.has("--web")) await buildWeb();
if (flags.has("--icons")) await buildIcons();
if (flags.has("--splash")) await buildSplash();
