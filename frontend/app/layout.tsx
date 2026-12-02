import "./globals.css";
import type { Metadata, Viewport } from "next";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

export const metadata: Metadata = {
  title: "KeepTrack",
  description: "Minimalist workspace for tasks, notes, and shared boards across desktop and mobile.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.png", sizes: "500x500", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0B0C10",
};

// Runs before the first paint so a light-mode visitor never sees a flash of dark. Mirrors lib/theme.ts.
const themeScript = `(function(){try{var saved=localStorage.getItem('kt_theme_v1');var theme=saved?JSON.parse(saved):'dark';document.documentElement.classList.toggle('dark',theme!=='light');}catch(e){document.documentElement.classList.add('dark');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="bg-[#F7F8FC] dark:bg-[#0B0C10] text-[#11131A] dark:text-[#F3F4F6] antialiased selection:bg-[#6E54F7]/20 dark:selection:bg-[#8B74FF]/30 selection:text-[#11131A] dark:selection:text-white">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
