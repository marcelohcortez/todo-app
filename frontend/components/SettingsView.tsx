"use client";

import { useState, type FormEvent } from "react";
import { Check, Copy, Moon, Sun } from "lucide-react";
import { checkForUpdate, type AppUpdate } from "@/lib/appUpdate";
import { messageOf } from "@/lib/api";
import {
  changePassword,
  createMcpToken,
  createUser,
  disconnectApp,
  fetchConnections,
  fetchMcpTokens,
  fetchUsers,
  removeBoard,
  renameBoard,
  revokeMcpToken,
} from "@/lib/keeptrackApi";
import { formatDate, validatePassword } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import type { Board, Me } from "@/lib/types";
import type { AppActions } from "./appContext";

interface SettingsViewProps {
  theme: "light" | "dark";
  onChangeTheme: (theme: "light" | "dark") => void;
  me: Me | null;
  boards: Board[] | null;
  rev: number;
  actions: AppActions;
  /** Where the AI client connects: the website's own domain, or the backend for the phone app. */
  mcpEndpoint: string;
  isNative: boolean;
  appVersion: string;
}

const fieldClass =
  "w-full h-11 md:h-10 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0C10] border border-black/[0.1] dark:border-white/[0.09] px-3.5 text-base md:text-sm text-[#11131A] dark:text-[#F4F5F8] placeholder:text-[#8D95A7] dark:placeholder:text-[#5B6275] focus:border-[#6E54F7] dark:focus:border-[#8B74FF] focus:outline-none transition-colors";
const primaryButton =
  "h-11 md:h-10 px-5 rounded-xl bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] disabled:opacity-40 disabled:pointer-events-none text-sm font-medium text-white dark:text-[#0B0C10] transition-colors whitespace-nowrap";
const dangerText =
  "min-h-[44px] md:min-h-[34px] px-3 rounded-lg text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626]/10 dark:hover:bg-[#F87171]/10 transition-colors whitespace-nowrap shrink-0";
const quietText =
  "min-h-[44px] md:min-h-[34px] px-3 rounded-lg text-xs font-medium text-[#363D54] dark:text-[#D5D8E2] hover:text-[#11131A] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0";
const card = "rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#111318] p-5 md:p-6";
const listSplit = "divide-y divide-black/[0.06] dark:divide-white/[0.06] border-t border-black/[0.06] dark:border-white/[0.06] -mx-5 md:-mx-6 px-5 md:px-6";

export function SettingsView({ theme, onChangeTheme, me, boards, rev, actions, mcpEndpoint, isNative, appVersion }: SettingsViewProps) {
  // Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwFeedback, setPwFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const rules = validatePassword(newPassword);

  // Tokens and connected apps
  const [tokenName, setTokenName] = useState("");
  const [revealedToken, setRevealedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState<"endpoint" | "token" | null>(null);
  const tokens = useLoad(fetchMcpTokens, [rev]);
  const connections = useLoad(fetchConnections, [rev]);

  // Boards
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteMode, setDeleteMode] = useState<"move" | "delete">("move");
  const [moveTargetId, setMoveTargetId] = useState("");

  // Admin
  const users = useLoad(fetchUsers, [rev], !!me?.isAdmin);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");

  // About
  const [updateState, setUpdateState] = useState<{ status: "idle" | "checking" | "none" | "found" | "error"; update?: AppUpdate }>({ status: "idle" });

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    if (!currentPassword) return setPwFeedback({ type: "error", text: "Enter your current password." });
    if (!rules.isValid) return setPwFeedback({ type: "error", text: "The new password does not meet every requirement." });
    if (newPassword !== confirmPassword) return setPwFeedback({ type: "error", text: "The two new passwords do not match." });
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwFeedback({ type: "success", text: "Password updated." });
    } catch (err) {
      setPwFeedback({ type: "error", text: messageOf(err) });
    }
  }

  async function submitToken(e: FormEvent) {
    e.preventDefault();
    const label = tokenName.trim();
    if (!label) return;
    try {
      setRevealedToken(await createMcpToken(label));
      setTokenName("");
      setCopied(null);
      actions.bump();
    } catch (err) {
      actions.flash(messageOf(err));
    }
  }

  async function copy(text: string, which: "endpoint" | "token") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Copying is not available here; the text is still on screen to copy by hand.
    }
    setCopied(which);
    window.setTimeout(() => setCopied(null), 1800);
  }

  async function submitBoardRename(id: string) {
    const name = renameText.trim();
    if (!name) return;
    if (await actions.act(() => renameBoard(id, name), "Board renamed")) setRenamingId(null);
  }

  async function confirmBoardDelete(id: string) {
    const how = deleteMode === "move" && moveTargetId ? { action: "move" as const, targetId: moveTargetId } : { action: "delete" as const };
    if (how.action === "move" && !moveTargetId) return actions.flash("Choose a board to move the tasks to.");
    if (await actions.act(() => removeBoard(id, how), how.action === "move" ? "Board removed, tasks moved" : "Board and its tasks deleted")) {
      setDeletingId(null);
    }
  }

  async function submitNewUser(e: FormEvent) {
    e.preventDefault();
    if (await actions.act(() => createUser(newUserEmail.trim(), newUserPassword), "User added")) {
      setNewUserEmail("");
      setNewUserPassword("");
    }
  }

  async function checkNow() {
    setUpdateState({ status: "checking" });
    try {
      const update = await checkForUpdate();
      setUpdateState(update ? { status: "found", update } : { status: "none" });
    } catch {
      setUpdateState({ status: "error" });
    }
  }

  const ruleRows = [
    { label: "At least 12 characters", met: rules.minLength },
    { label: "At least one number", met: rules.hasNumber },
    { label: "At least one special character, such as ! or #", met: rules.hasSpecial },
    { label: "No number used more than once", met: rules.noRepeatedNumbers },
    { label: "No numbers in sequence, such as 123 or 987", met: rules.noSequentialNumbers },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-10">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#11131A] dark:text-[#F4F5F8]">Settings</h1>
        <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096]">
          Appearance, security credentials, AI access tokens, and connected sign-in apps.
        </p>
      </div>

      {/* Appearance */}
      <section className={`${card} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div>
          <h2 className="font-display text-base font-semibold text-[#11131A] dark:text-[#F4F5F8]">Appearance</h2>
          <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096]">Choose light or dark mode across desktop and mobile.</p>
        </div>
        <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F0F2F8] dark:bg-[#0B0C10] border border-black/[0.08] dark:border-white/[0.08] shrink-0">
          <button
            type="button"
            onClick={() => onChangeTheme("light")}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              theme === "light" ? "bg-white text-[#11131A] shadow-xs" : "text-[#646B7D] dark:text-[#788096] hover:text-[#11131A] dark:hover:text-[#F4F5F8]"
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTheme("dark")}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              theme === "dark" ? "bg-[#1B1E28] text-[#F4F5F8]" : "text-[#646B7D] dark:text-[#788096] hover:text-[#11131A] dark:hover:text-[#F4F5F8]"
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Dark</span>
          </button>
        </div>
      </section>

      {/* Change password */}
      <section className={`${card} space-y-5`}>
        <div>
          <h2 className="font-display text-base font-semibold text-[#11131A] dark:text-[#F4F5F8]">Change password</h2>
          <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096]">Enter your current password, then choose a new one.</p>
        </div>
        <form onSubmit={submitPassword} className="space-y-3 max-w-md">
          <input type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => { setCurrentPassword(e.target.value); setPwFeedback(null); }} placeholder="Current password" aria-label="Current password" className={fieldClass} />
          <input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => { setNewPassword(e.target.value); setPwFeedback(null); }} placeholder="New password" aria-label="New password" className={fieldClass} />
          <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => { setConfirmPassword(e.target.value); setPwFeedback(null); }} placeholder="Confirm new password" aria-label="Confirm new password" className={fieldClass} />

          <ul className="pt-1 space-y-1.5 text-xs">
            {ruleRows.map((rule) => (
              <li key={rule.label} className={`flex items-center gap-2 transition-colors ${rule.met && newPassword ? "text-[#15803D] dark:text-[#86EFAC]" : "text-[#646B7D] dark:text-[#788096]"}`}>
                <span aria-hidden="true">{rule.met && newPassword ? "✓" : "·"}</span>
                <span>{rule.label}</span>
              </li>
            ))}
          </ul>

          {pwFeedback && (
            <p className={`text-xs font-medium ${pwFeedback.type === "success" ? "text-[#15803D] dark:text-[#86EFAC]" : "text-[#DC2626] dark:text-[#F87171]"}`}>{pwFeedback.text}</p>
          )}

          <div className="pt-2">
            <button type="submit" className={primaryButton}>Change password</button>
          </div>
        </form>
      </section>

      {/* Boards */}
      <section className={`${card} space-y-4`}>
        <div>
          <h2 className="font-display text-base font-semibold text-[#11131A] dark:text-[#F4F5F8]">Boards</h2>
          <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096]">Rename a board, or remove it and choose what happens to its tasks.</p>
        </div>
        {(boards ?? []).length === 0 ? (
          <p className="text-sm text-[#646B7D] dark:text-[#788096]">No boards yet.</p>
        ) : (
          <div className={listSplit}>
            {(boards ?? []).map((board) => (
              <div key={board.id} className="py-3.5 space-y-3 first:pt-4 last:pb-0">
                {renamingId === board.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); void submitBoardRename(board.id); }} className="flex gap-2">
                    <input autoFocus value={renameText} onChange={(e) => setRenameText(e.target.value)} maxLength={40} aria-label={`New name for ${board.name}`} className={fieldClass} />
                    <button type="submit" disabled={!renameText.trim()} className={primaryButton}>Save</button>
                    <button type="button" onClick={() => setRenamingId(null)} className={quietText}>Cancel</button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#11131A] dark:text-[#F4F5F8] truncate">{board.name}</p>
                      <p className="mt-0.5 text-xs text-[#646B7D] dark:text-[#788096] tabular-nums">
                        {board.activeCount} to do · {board.doneCount} done
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => { setRenamingId(board.id); setRenameText(board.name); }} className={quietText}>Rename</button>
                      <button type="button" onClick={() => { setDeletingId(deletingId === board.id ? null : board.id); setDeleteMode("move"); setMoveTargetId((boards ?? []).find((b) => b.id !== board.id)?.id ?? ""); }} className={dangerText}>Delete</button>
                    </div>
                  </div>
                )}

                {deletingId === board.id && (
                  <div className="rounded-xl border border-[#DC2626]/25 dark:border-[#F87171]/25 bg-[#DC2626]/5 dark:bg-[#F87171]/5 p-4 space-y-3">
                    <p className="text-sm text-[#11131A] dark:text-[#F4F5F8]">What should happen to the tasks on &ldquo;{board.name}&rdquo;?</p>
                    <label className="flex items-center gap-2 text-sm text-[#363D54] dark:text-[#D5D8E2]">
                      <input type="radio" name={`delete-${board.id}`} checked={deleteMode === "move"} onChange={() => setDeleteMode("move")} disabled={(boards ?? []).length < 2} />
                      Move them to
                      <select value={moveTargetId} onChange={(e) => setMoveTargetId(e.target.value)} disabled={deleteMode !== "move"} aria-label="Board to move the tasks to" className="h-9 rounded-lg bg-white dark:bg-[#0B0C10] border border-black/[0.1] dark:border-white/[0.09] px-2 text-sm">
                        {(boards ?? []).filter((b) => b.id !== board.id).map((b) => (
                          <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-sm text-[#363D54] dark:text-[#D5D8E2]">
                      <input type="radio" name={`delete-${board.id}`} checked={deleteMode === "delete"} onChange={() => setDeleteMode("delete")} />
                      Delete them
                    </label>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setDeletingId(null)} className={quietText}>Cancel</button>
                      <button type="button" onClick={() => void confirmBoardDelete(board.id)} className={dangerText}>Confirm delete</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* AI access (MCP) */}
      <section className={`${card} space-y-5`}>
        <div className="space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#11131A] dark:text-[#F4F5F8]">AI access (MCP)</h2>
            <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096] leading-relaxed">
              Lets an AI client create, edit, complete and delete your tasks. Give each client its own token, so you can revoke one without affecting the others. A token is shown only once, when you create it.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#646B7D] dark:text-[#788096]">Endpoint:</span>
            <code className="font-mono text-[12px] text-[#363D54] dark:text-[#D5D8E2] bg-[#F7F8FC] dark:bg-[#0B0C10] border border-black/[0.08] dark:border-white/[0.08] rounded-lg px-2.5 py-1 break-all">
              {mcpEndpoint}
            </code>
            <button type="button" onClick={() => copy(mcpEndpoint, "endpoint")} aria-label="Copy MCP endpoint" className="min-h-[32px] px-2.5 rounded-lg text-xs text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5 transition-colors">
              {copied === "endpoint" ? <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied === "endpoint" ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>

        <form onSubmit={submitToken} className="flex flex-col sm:flex-row gap-2.5">
          <input type="text" value={tokenName} onChange={(e) => setTokenName(e.target.value)} placeholder="Name, for example Claude Code" aria-label="Token name" maxLength={40} className={`flex-1 ${fieldClass}`} />
          <button type="submit" disabled={!tokenName.trim()} className={`${primaryButton} shrink-0`}>Create token</button>
        </form>

        {revealedToken && (
          <div className="rounded-xl border border-[#6E54F7]/30 dark:border-[#8B74FF]/30 bg-[#6E54F7]/10 dark:bg-[#8B74FF]/10 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#5E43EB] dark:text-[#DDD6FE]">Token created — copy it now, it won&apos;t be shown again</p>
              <button type="button" onClick={() => copy(revealedToken, "token")} className="min-h-[32px] px-2.5 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-xs font-medium text-[#11131A] dark:text-white inline-flex items-center gap-1.5 transition-colors">
                {copied === "token" ? <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied === "token" ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <code className="block font-mono text-xs text-[#11131A] dark:text-[#F4F5F8] break-all">{revealedToken}</code>
          </div>
        )}

        <div className={listSplit}>
          {(tokens.data ?? []).length === 0 ? (
            <div className="pt-4 text-sm text-[#646B7D] dark:text-[#788096]">No active MCP tokens.</div>
          ) : (
            (tokens.data ?? []).map((tok) => (
              <div key={tok.id} className="py-3.5 flex items-center justify-between gap-4 first:pt-4 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#11131A] dark:text-[#F4F5F8] truncate">{tok.label}</p>
                  <p className="mt-0.5 text-xs text-[#646B7D] dark:text-[#788096] tabular-nums">{tok.createdAt ? `Created ${formatDate(tok.createdAt)}` : "Created earlier"}</p>
                </div>
                <button type="button" onClick={() => actions.act(() => revokeMcpToken(tok.id), "Token revoked")} className={dangerText}>Revoke</button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Connected apps */}
      <section className={`${card} space-y-4`}>
        <div>
          <h2 className="font-display text-base font-semibold text-[#11131A] dark:text-[#F4F5F8]">Connected apps</h2>
          <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096]">
            Apps connected to your account with sign-in, such as claude.ai. Each one can use your tasks until you disconnect it or its access expires.
          </p>
        </div>
        <div className={listSplit}>
          {(connections.data ?? []).length === 0 ? (
            <div className="pt-4 text-sm text-[#646B7D] dark:text-[#788096]">No connected apps.</div>
          ) : (
            (connections.data ?? []).map((app) => (
              <div key={app.clientId} className="py-3.5 flex items-center justify-between gap-4 first:pt-4 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#11131A] dark:text-[#F4F5F8] truncate">{app.clientName}</p>
                  <p className="mt-0.5 text-xs text-[#646B7D] dark:text-[#788096] tabular-nums">
                    Connected {formatDate(app.connectedAt)} <span aria-hidden="true">·</span> Access expires {formatDate(app.expiresAt)}
                  </p>
                </div>
                <button type="button" onClick={() => actions.act(() => disconnectApp(app.clientId), "App disconnected")} className={dangerText}>Disconnect</button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Admin: accounts */}
      {me?.isAdmin && (
        <section className={`${card} space-y-5`}>
          <div>
            <h2 className="font-display text-base font-semibold text-[#11131A] dark:text-[#F4F5F8]">Accounts</h2>
            <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096]">Only you can add accounts. Give the new password to its owner, who can change it afterwards.</p>
          </div>
          <form onSubmit={submitNewUser} className="grid gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
            <input type="email" required value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} placeholder="Email" aria-label="New user email" className={fieldClass} />
            <input type="password" required minLength={12} value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} placeholder="Temporary password (12+ characters)" aria-label="New user password" className={fieldClass} />
            <button type="submit" disabled={!newUserEmail.trim() || newUserPassword.length < 12} className={primaryButton}>Add user</button>
          </form>
          <div className={listSplit}>
            {(users.data ?? []).map((u) => (
              <div key={u.email} className="py-3 flex items-center justify-between gap-4 first:pt-4 last:pb-0">
                <p className="text-sm text-[#11131A] dark:text-[#F4F5F8] truncate">{u.email}</p>
                <p className="text-xs text-[#646B7D] dark:text-[#788096] tabular-nums">{u.isAdmin ? "Admin · " : ""}Added {formatDate(u.createdAt)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* About */}
      <section className={`${card} space-y-4`}>
        <div>
          <h2 className="font-display text-base font-semibold text-[#11131A] dark:text-[#F4F5F8]">About</h2>
          <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096] tabular-nums">
            KeepTrack version {appVersion} · {isNative ? "Android app" : "Web"}
          </p>
        </div>
        {isNative && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button type="button" onClick={checkNow} disabled={updateState.status === "checking"} className={quietText}>
              {updateState.status === "checking" ? "Checking…" : "Check for updates"}
            </button>
            {updateState.status === "none" && <span className="text-[#646B7D] dark:text-[#788096]">You have the latest version.</span>}
            {updateState.status === "error" && <span className="text-[#DC2626] dark:text-[#F87171]">Could not check. Try again when you are online.</span>}
            {updateState.status === "found" && updateState.update && (
              <a href={updateState.update.apkUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5E43EB] dark:text-[#A694FF]">
                Download KeepTrack {updateState.update.version}
              </a>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
