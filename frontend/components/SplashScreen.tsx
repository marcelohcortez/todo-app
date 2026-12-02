"use client";

import { useEffect, useState } from "react";
import { KeepTrackLogo } from "./KeepTrackLogo";

// The short launch splash on phones. It fades out by itself, and a tap dismisses it.
export function SplashScreen() {
  const [visible, setVisible] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile = window.innerWidth < 768;
    if (!isMobile || prefersReduced) return;

    setVisible(true);
    const fadeTimer = window.setTimeout(() => setFadingOut(true), 850);
    const hideTimer = window.setTimeout(() => setVisible(false), 1150);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="KeepTrack loading"
      onClick={() => setVisible(false)}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F7F8FC] dark:bg-[#0B0C10] transition-opacity duration-300 ease-out cursor-pointer ${
        fadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-0 dark:opacity-100"
        style={{
          background:
            "radial-gradient(circle at 50% 42%, rgba(139, 116, 255, 0.12) 0%, rgba(11, 12, 16, 0) 56%)",
        }}
      />
      <div className="relative flex flex-col items-center gap-5 px-6 text-center">
        <div className="drop-shadow-sm">
          <KeepTrackLogo size={84} />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-[26px] font-semibold tracking-tight text-[#11131A] dark:text-[#F4F5F8]">
            KeepTrack
          </h1>
          <p className="text-[13px] text-[#646B7D] dark:text-[#788096]">Notes and tasks, distilled</p>
        </div>
      </div>
    </div>
  );
}
