"use client";

import { useState, type FormEvent } from "react";
import { Moon, Sun } from "lucide-react";
import { messageOf } from "@/lib/api";
import { login } from "@/lib/keeptrackApi";
import { setSessionToken } from "@/lib/session";
import { KeepTrackLogo } from "./KeepTrackLogo";

interface LoginScreenProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  /** Called after a successful sign-in. */
  onSignedIn: () => void;
}

// The sign-in card. The website sets a cookie on success; the phone app keeps the token the server returns.
export function LoginScreen({ theme, onToggleTheme, onSignedIn }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await login(email.trim(), password);
      if (data.token) setSessionToken(data.token);
      onSignedIn();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0C10] text-[#11131A] dark:text-[#F4F5F8] flex items-center justify-center px-4 transition-colors">
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        className="fixed top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#111318] text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8] transition-colors"
      >
        {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center text-center space-y-3">
          <KeepTrackLogo size={52} />
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#11131A] dark:text-[#F4F5F8]">
              Sign in to KeepTrack
            </h1>
            <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096]">Notes and tasks, distilled</p>
          </div>
        </div>

        <form
          onSubmit={submit}
          className="rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#111318] p-6 space-y-4"
        >
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-[#4B5263] dark:text-[#A1A7B5] mb-1.5">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-11 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0C10] border border-black/[0.1] dark:border-white/[0.09] px-3.5 text-base text-[#11131A] dark:text-[#F4F5F8] focus:border-[#6E54F7] dark:focus:border-[#8B74FF] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-[#4B5263] dark:text-[#A1A7B5] mb-1.5">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0C10] border border-black/[0.1] dark:border-white/[0.09] px-3.5 text-base text-[#11131A] dark:text-[#F4F5F8] focus:border-[#6E54F7] dark:focus:border-[#8B74FF] focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-11 rounded-xl bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] disabled:opacity-60 text-sm font-medium text-white dark:text-[#0B0C10] transition-colors"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
