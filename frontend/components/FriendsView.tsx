"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { acceptFriend, fetchFriends, removeFriendship, requestFriend } from "@/lib/keeptrackApi";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import type { Friend } from "@/lib/types";
import type { AppActions } from "./appContext";

interface FriendsViewProps {
  rev: number;
  actions: AppActions;
}

export function FriendsView({ rev, actions }: FriendsViewProps) {
  const [email, setEmail] = useState("");
  const state = useLoad(fetchFriends, [rev]);
  const friends = state.data?.friends ?? [];
  const incoming = state.data?.incoming ?? [];
  const outgoing = state.data?.outgoing ?? [];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    try {
      // The server gives the same answer whether or not the address has an account.
      actions.flash(await requestFriend(trimmed));
      setEmail("");
      actions.bump();
    } catch (err) {
      actions.flash(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  const row = (friend: Friend, sub: string, buttons: ReactNode) => (
    <div key={friend.friendshipId} className="px-5 py-4 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#11131A] dark:text-[#F4F5F8] truncate">{friend.email}</p>
        <p className="mt-0.5 text-xs text-[#646B7D] dark:text-[#788096] tabular-nums">{sub}</p>
      </div>
      <div className="flex items-center gap-1 shrink-0">{buttons}</div>
    </div>
  );

  const ghostButton = "min-h-[44px] md:min-h-[34px] px-3 rounded-lg text-xs font-medium text-[#363D54] dark:text-[#D5D8E2] hover:text-[#11131A] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors whitespace-nowrap";
  const dangerButton = "min-h-[44px] md:min-h-[34px] px-3 rounded-lg text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626]/10 dark:hover:bg-[#F87171]/10 transition-colors whitespace-nowrap";
  const primaryButton = "min-h-[44px] md:min-h-[34px] px-3 rounded-lg text-xs font-medium text-[#5E43EB] dark:text-[#A694FF] hover:bg-[#6E54F7]/10 dark:hover:bg-[#8B74FF]/10 transition-colors whitespace-nowrap";

  const change = (run: () => Promise<unknown>, success: string) => actions.act(run, success);

  return (
    <div className="max-w-3xl mx-auto space-y-10">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#11131A] dark:text-[#F4F5F8]">Friends</h1>
        <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096]">Manage connections for sharing tasks, notes, and boards.</p>
      </div>

      <section className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#111318] p-5 md:p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#11131A] dark:text-[#F4F5F8]">Add a friend</h2>
          <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096]">
            Enter their email. If they have an account, they&apos;ll get a request to accept before anything is shared.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            aria-label="Friend email"
            className="flex-1 h-11 md:h-10 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0C10] border border-black/[0.1] dark:border-white/[0.09] px-3.5 text-base md:text-sm text-[#11131A] dark:text-[#F4F5F8] placeholder:text-[#8D95A7] dark:placeholder:text-[#5B6275] focus:border-[#6E54F7] dark:focus:border-[#8B74FF] focus:outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={!email.trim()}
            className="h-11 md:h-10 px-5 rounded-xl bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] disabled:opacity-40 disabled:pointer-events-none text-sm font-medium text-white dark:text-[#0B0C10] transition-colors whitespace-nowrap shrink-0"
          >
            Add friend
          </button>
        </form>
      </section>

      {state.error && <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">{state.error}</p>}

      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-[#363D54] dark:text-[#D5D8E2]">Requests</h2>
        <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#111318] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
          {incoming.length === 0 && outgoing.length === 0 && (
            <div className="px-5 py-6 text-sm text-[#646B7D] dark:text-[#788096]">No pending requests.</div>
          )}
          {incoming.map((friend) =>
            row(
              friend,
              `Wants to be friends · ${formatDate(friend.createdAt)}`,
              <>
                <button type="button" onClick={() => change(() => acceptFriend(friend.friendshipId), "Friend added")} className={primaryButton}>
                  Accept
                </button>
                <button type="button" onClick={() => change(() => removeFriendship(friend.friendshipId), "Request declined")} className={ghostButton}>
                  Decline
                </button>
              </>,
            ),
          )}
          {outgoing.map((friend) =>
            row(
              friend,
              `Request sent · ${formatDate(friend.createdAt)}`,
              <button type="button" onClick={() => change(() => removeFriendship(friend.friendshipId), "Request cancelled")} className={ghostButton}>
                Cancel
              </button>,
            ),
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-[#363D54] dark:text-[#D5D8E2]">Friends</h2>
        <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#111318] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
          {friends.length === 0 ? (
            <div className="px-5 py-6 text-sm text-[#646B7D] dark:text-[#788096]">
              {state.loading ? "Loading…" : "No friends added yet."}
            </div>
          ) : (
            friends.map((friend) =>
              row(
                friend,
                `Friends since ${formatDate(friend.createdAt)}`,
                <button type="button" onClick={() => change(() => removeFriendship(friend.friendshipId), "Friend removed")} className={dangerButton}>
                  Remove
                </button>,
              ),
            )
          )}
        </div>
      </section>
    </div>
  );
}
