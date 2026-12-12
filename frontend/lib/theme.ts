"use client";

import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

const KEY = "kt_theme_v1";

/**
 * The light or dark theme, kept in localStorage. Applies the `dark` class to <html> and keeps the browser's
 * theme colour in step. The layout's head script sets the class before the first paint, so there is no flash.
 */
export function useTheme(): [Theme, (next: Theme) => void] {
  // Null until the saved choice has been read, so the default is never applied or saved over it.
  const [theme, setThemeState] = useState<Theme | null>(null);

  // Read the saved choice once the page is running in the browser (not while it is prerendered).
  useEffect(() => {
    let saved: unknown = null;
    try {
      saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    } catch {
      // Storage unavailable or unreadable: keep the default.
    }
    setThemeState(saved === "light" ? "light" : "dark");
  }, []);

  useEffect(() => {
    if (!theme) return;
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
  return [theme ?? "dark", setTheme];
}
