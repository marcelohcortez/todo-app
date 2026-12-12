"use client";

import { useEffect, useState } from "react";
import { checkForUpdate, type AppUpdate } from "@/lib/appUpdate";
import { isNativeApp } from "@/lib/native";

const DISMISSED_KEY = "keeptrack-dismissed-update";

function dismissedVersion(): string | null {
  try {
    return localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

// A bar at the top of the Android app when a newer version has been released. It checks once each time the
// app opens, stays quiet when offline, and "Later" hides that version until an even newer one appears.
// Nothing shows on the website, which is always the latest version.
export function UpdateBanner() {
  const [update, setUpdate] = useState<AppUpdate | null>(null);

  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    checkForUpdate()
      .then((found) => {
        if (!cancelled && found && found.version !== dismissedVersion()) setUpdate(found);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!update) return null;

  const later = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, update.version);
    } catch {
      // Without storage the banner comes back the next time the app opens.
    }
    setUpdate(null);
  };

  return (
    <div role="status" className="safe-top sticky top-0 z-40 flex items-center justify-between gap-3 bg-[#6E54F7] dark:bg-[#8B74FF] px-4 py-2 text-xs font-medium text-white dark:text-[#0B0C10]">
      <span>KeepTrack {update.version} is available.</span>
      <span className="flex items-center gap-3 shrink-0">
        <a href={update.apkUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          Download
        </a>
        <button type="button" onClick={later} className="opacity-90 hover:opacity-100">
          Later
        </button>
      </span>
    </div>
  );
}
