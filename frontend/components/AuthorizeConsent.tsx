"use client";

import { useEffect, useState } from "react";
import { apiUrl } from "@/lib/api";
import { KeepTrackLogo } from "@/components/KeepTrackLogo";

type Params = Record<string, string>;

function redirectHost(redirectUri: string | undefined): string {
  try {
    return new URL(redirectUri ?? "").host;
  } catch {
    return "an unknown address";
  }
}

// Shown when an app (such as claude.ai) asks to connect to the user's tasks.
export default function AuthorizeConsent() {
  const [params, setParams] = useState<Params | null>(null);
  const [clientName, setClientName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const all: Params = Object.fromEntries(new URLSearchParams(window.location.search));
    setParams(all);

    (async () => {
      const session = await fetch(apiUrl("/api/auth/session"), { cache: "no-store", credentials: "include" });
      if (session.status === 401) {
        const back = window.location.pathname + window.location.search;
        window.location.href = `/login?next=${encodeURIComponent(back)}`;
        return;
      }

      const q = new URLSearchParams({ client_id: all.client_id ?? "", redirect_uri: all.redirect_uri ?? "" });
      const res = await fetch(apiUrl(`/api/oauth/client?${q}`), { cache: "no-store", credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error_description ?? "This connection request is not valid.");
        return;
      }
      setClientName(data.client_name);
    })();
  }, []);

  async function decide(decision: "allow" | "deny") {
    if (!params) return;
    setBusy(true);
    setError("");
    const res = await fetch(apiUrl("/api/oauth/approve"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ...params, decision }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      setError(data.error_description ?? data.error ?? "Could not complete the request.");
      return;
    }
    window.location.href = data.redirect;
  }

  return (
    <main className="min-h-dvh flex items-center justify-center bg-[#F7F8FC] p-6 dark:bg-[#0B0C10]">
      <div className="w-full max-w-md rounded-2xl border border-black/5 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-[#15171E]">
        <div className="flex items-center gap-3">
          <KeepTrackLogo size={32} />
          <span className="text-lg font-semibold">KeepTrack</span>
        </div>

        <h1 className="mt-6 text-xl font-semibold">Connect an app</h1>

        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </p>
        )}
        {!error && !clientName && <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">Loading…</p>}

        {clientName && (
          <>
            <p className="mt-4 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              <strong className="font-semibold text-[#11131A] dark:text-gray-100">{clientName}</strong> wants to view and
              change your tasks: list, create, edit, complete and delete them.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              Approving sends access to{" "}
              <strong className="break-all font-semibold text-[#11131A] dark:text-gray-100">
                {redirectHost(params?.redirect_uri)}
              </strong>
              . Only approve if you started this connection yourself.
            </p>
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => decide("allow")}
                disabled={busy}
                className="flex-1 rounded-lg bg-[#6E54F7] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#0B0C10] hover:opacity-90 disabled:opacity-50 dark:bg-[#8B74FF]"
              >
                Allow
              </button>
              <button
                type="button"
                onClick={() => decide("deny")}
                disabled={busy}
                className="flex-1 rounded-lg border border-black/10 px-4 py-2.5 text-sm font-semibold hover:bg-black/5 disabled:opacity-50 dark:border-white/15 dark:hover:bg-white/5"
              >
                Deny
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
