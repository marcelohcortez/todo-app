"use client";

import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

const KEY = "kt_theme_v1";

/**
 * The light or dark theme, kept in localStorage. Applies the `dark` class to <html> and keeps the browser's
 * theme colour in step. The layout's head script sets the class before the first paint, so there is no flash.
 */
export function useTheme(): [Theme, (next: Theme) => void] {
  const [theme, setThemeState] = useState<Theme>("dark");

  // Read the saved choice once the page is running in the browser (not while it is prerendered).
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY);
      if (saved === "light" || saved === "dark") setThemeState(JSON.parse(saved) as Theme);
    } catch {
      // Storage unavailable: keep the default.
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0B0C10" : "#F7F8FC");
    try {
      window.localStorage.setItem(KEY, JSON.stringify(theme));
    } catch {
      // Without storage the choice lasts for this visit only.
    }
  }, [theme]);

  const setTheme = useCallback((next: Theme) => setThemeState(next), []);
  return [theme, setTheme];
}
