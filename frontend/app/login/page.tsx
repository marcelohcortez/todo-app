"use client";

import { LoginScreen } from "@/components/LoginScreen";
import { useTheme } from "@/lib/theme";

// Sign-in on its own page. The claude.ai consent page sends people here with ?next=, and after signing in they
// go back there. Only same-site paths are followed.
export default function LoginPage() {
  const [theme, setTheme] = useTheme();

  const onSignedIn = () => {
    const next = new URLSearchParams(window.location.search).get("next") ?? "";
    const target = next.startsWith("/") && !next.startsWith("//") ? next : "/";
    window.location.replace(target);
  };

  return <LoginScreen theme={theme} onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")} onSignedIn={onSignedIn} />;
}
