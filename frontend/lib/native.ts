import { Capacitor } from "@capacitor/core";

// True inside the Android app, false in a normal browser.
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

// Address of the backend. The website is on the same domain as its API, so this is empty there and the
// requests are relative ("/api/..."). The phone build sets NEXT_PUBLIC_API_BASE_URL, so every request goes
// to the backend directly. Next.js reads it at build time, which is why it is written out in full here.
export function apiBase(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");
}
