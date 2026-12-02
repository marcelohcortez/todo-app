import type { MetadataRoute } from "next";

export const dynamic = "force-static";

// Served at /manifest.webmanifest. Lets the browser offer "Install app" or "Add to Home Screen".
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KeepTrack",
    short_name: "KeepTrack",
    description: "Minimalist workspace for tasks, notes, and shared boards across desktop and mobile.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0B0C10",
    theme_color: "#0B0C10",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
