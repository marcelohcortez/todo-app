"use client";

import { useEffect } from "react";
import { isNativeApp } from "@/lib/native";

// Registers /sw.js so the website can be installed to a home screen. Nothing is cached. The phone app is
// already installed and does not need it.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (isNativeApp()) return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
