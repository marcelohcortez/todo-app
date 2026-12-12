"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, Calendar, CheckCircle2, ChevronDown, FileText, Home, MoreHorizontal, Moon, Sun } from "lucide-react";
import { ApiError, messageOf, setUnauthorizedHandler } from "@/lib/api";
import { APP_VERSION } from "@/lib/appVersion";
import { isNativeApp, apiBase } from "@/lib/native";
import {
  createNote,
  createTask,
  fetchFriends,
  fetchMe,
  fetchNotifications,
  listBoards,
  logout,
  markNotificationsRead,
  shareItem,
  updateNote,
  updateTask,
  type TaskPatch,
} from "@/lib/keeptrackApi";
import { clearSessionToken } from "@/lib/session";
import { refreshWidgets, syncWidgetSession } from "@/lib/widget";
import { useTheme } from "@/lib/theme";
import { useLiveRefresh } from "@/lib/realtime";
import { useLoad } from "@/lib/useLoad";
import { toIsoDate } from "@/lib/diary";
import { formatDateTime } from "@/lib/format";
import type { AppNotification, Me, Note, Priority, Task, ShareKind, Board } from "@/lib/types";
import type { AppActions } from "./appContext";
import { KeepTrackLogo } from "./KeepTrackLogo";
import { SplashScreen } from "./SplashScreen";
import { LoginScreen } from "./LoginScreen";
import { TodoDoneView } from "./TodoDoneView";
import { NotesView } from "./NotesView";
import { SharedView } from "./SharedView";
import { FriendsView } from "./FriendsView";
import { SettingsView } from "./SettingsView";
import { DiaryView } from "./DiaryView";
import { UpdateBanner } from "./UpdateBanner";
import { MobileOptionsSheet, NoteModal, ShareModal, TaskModal, type MobileOptionAction } from "./Modals";

type Tab = "todo" | "notes" | "diary" | "done" | "shared" | "friends" | "settings";
type AuthState = "checking" | "signedOut" | "signedIn";

interface ShareTarget {
  kind: ShareKind;
  itemId: string;
  name: string;
}

const TOAST_MS = 2400;

export default function KeepTrackApp() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [me, setMe] = useState<Me | null>(null);
  const [theme, setTheme] = useTheme();
  const [tab, setTab] = useState<Tab>("todo");
  const [rev, setRev] = useState(0);
  // Kept here so the Diary stays on the same day when the user looks at another tab and comes back.
  const [diaryDate, setDiaryDate] = useState(() => toIsoDate(new Date()));
  const [toast, setToast] = useState<string | null>(null);

  const [notifOpen, setNotifOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);
  const optionsRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const [taskModal, setTaskModal] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null });
  const [noteModal, setNoteModal] = useState<{ open: boolean; note: Note | null }>({ open: false, note: null });
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);

  const signedIn = authState === "signedIn";
  const bump = useCallback(() => setRev((r) => r + 1), []);
  const flash = useCallback((message: string) => setToast(message), []);

  const act = useCallback(
    async (run: () => Promise<unknown>, success?: string): Promise<boolean> => {
      try {
        await run();
        if (success) flash(success);
        bump();
        return true;
      } catch (err) {
        flash(messageOf(err));
        return false;
      }
    },
    [bump, flash],
  );

  const actions: AppActions = useMemo(() => ({ bump, flash, act }), [bump, flash, act]);

  // Session: find out whether the visitor is signed in, and send them to sign-in when a request says they are not.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthState("signedOut");
      setMe(null);
    });
    fetchMe()
      .then((user) => {
        setMe(user);
        setAuthState("signedIn");
      })
      .catch(() => setAuthState("signedOut"));
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (optionsRef.current && !optionsRef.current.contains(e.target as Node)) setOptionsOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOptionsOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Live refresh: another device changed something, or the app came back into view.
  useLiveRefresh(bump);

  // The home-screen widgets read their own copy of the sign-in token, so keep it in step with sign-in state,
  // and ask them to reload whenever the data changes.
  useEffect(() => {
    syncWidgetSession();
  }, [signedIn]);

  useEffect(() => {
    refreshWidgets();
  }, [rev]);

  const boards = useLoad<Board[]>(() => listBoards(), [rev, signedIn], signedIn);
  const friends = useLoad(() => fetchFriends(), [rev, signedIn], signedIn);
  const notifications = useLoad(() => fetchNotifications(), [rev, signedIn], signedIn);

  const unreadCount = notifications.data?.unreadCount ?? 0;
  const notificationList: AppNotification[] = notifications.data?.notifications ?? [];

  const toggleNotifications = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setOptionsOpen(false);
    if (next && unreadCount > 0) {
      try {
        await markNotificationsRead();
        bump();
      } catch {
        // The badge clears on the next refresh.
      }
    }
  };

  const describe = (n: AppNotification): { text: string; go: Tab } => {
    const who = n.data.fromEmail ?? "Someone";
    if (n.type === "friend_request") return { text: `${who} wants to be friends`, go: "friends" };
    if (n.type === "friend_accepted") return { text: `${who} accepted your friend request`, go: "friends" };
    return { text: `${who} shared a ${n.data.kind ?? "item"} with you`, go: "shared" };
  };

  const openTaskModal = (task: Task | null) => setTaskModal({ open: true, task });
  const openNoteModal = (note: Note | null) => setNoteModal({ open: true, note });

  const saveTask = (data: { title: string; boardId: string | null; priority: Priority }) => {
    const editing = taskModal.task;
    if (editing) {
      const patch: TaskPatch = { title: data.title, priority: data.priority };
      // Only the owner of a task can move it to another board, so send the board only when it changed.
      if ((editing.boardId ?? null) !== data.boardId) patch.boardId = data.boardId;
      void act(() => updateTask(editing.id, patch), "Task updated");
    } else {
      void act(() => createTask({ title: data.title, priority: data.priority, boardId: data.boardId }), "Task added");
    }
  };

  const saveNote = (body: string) => {
    const editing = noteModal.note;
    if (editing) void act(() => updateNote(editing.id, body), "Note updated");
    else void act(() => createNote(body), "Note saved");
  };

  const shareWithFriend = (friendId: string, friendEmail: string) => {
    if (!shareTarget) return;
    void act(() => shareItem({ kind: shareTarget.kind, itemId: shareTarget.itemId, friendId }), `Shared with ${friendEmail}`);
  };

  const signOut = async () => {
    try {
      await logout();
    } catch {
      // Signing out still happens on this device.
    }
    clearSessionToken();
    setMe(null);
    setTab("todo");
    setAuthState("signedOut");
  };

  const onSignedIn = async () => {
    setAuthState("signedIn");
    setTab("todo");
    try {
      setMe(await fetchMe());
    } catch (err) {
      if (!(err instanceof ApiError)) flash(messageOf(err));
    }
    bump();
  };

  const onMobileOption = (action: MobileOptionAction) => {
    if (action === "logout") void signOut();
    else setTab(action);
  };

  const goFromNotification = (target: Tab) => {
    setNotifOpen(false);
    setTab(target);
  };

  if (authState === "checking") {
    return (
      <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0C10]">
        <SplashScreen />
      </div>
    );
  }

  if (authState === "signedOut") {
    return <LoginScreen theme={theme} onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")} onSignedIn={onSignedIn} />;
  }

  const navTabs: { id: Tab; label: string }[] = [
    { id: "todo", label: "To do" },
    { id: "notes", label: "Notes" },
    { id: "done", label: "Done" },
    { id: "shared", label: "Shared" },
    { id: "diary", label: "Diary" },
  ];

  const notificationPanel = (
    <>
      <div className="px-4 py-3 border-b border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between">
        <span className="font-display text-xs font-semibold text-[#363D54] dark:text-[#D5D8E2]">Notifications</span>
      </div>
      <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06] max-h-72 overflow-y-auto">
        {notificationList.length === 0 ? (
          <p className="px-4 py-6 text-xs text-[#646B7D] dark:text-[#788096] text-center">No notifications yet.</p>
        ) : (
          notificationList.map((n) => {
            const { text, go } = describe(n);
            return (
              <button key={n.id} type="button" onClick={() => goFromNotification(go)} className="w-full text-left px-4 py-3 space-y-1 hover:bg-black/[0.03] dark:hover:bg-white/[0.03]">
                <p className="text-xs leading-relaxed text-[#11131A] dark:text-[#E6E8F0]">{text}</p>
                <p className="font-mono text-[11px] tabular-nums text-[#646B7D] dark:text-[#8A92A6]">{formatDateTime(n.createdAt)}</p>
              </button>
            );
          })
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0C10] text-[#11131A] dark:text-[#F3F4F6] flex flex-col transition-colors duration-150">
      <SplashScreen />
      {isNativeApp() && <UpdateBanner />}

      {/* Desktop top bar */}
      <header className="hidden md:block sticky top-0 z-30 h-14 border-b border-black/[0.07] dark:border-white/[0.07] bg-[#F7F8FC]/90 dark:bg-[#0B0C10]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-6 flex items-center justify-between gap-8">
          <button type="button" onClick={() => setTab("todo")} className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group focus:outline-none">
            <KeepTrackLogo size={26} />
            <span className="font-display text-[15px] font-semibold tracking-tight text-[#11131A] dark:text-[#F4F5F8] group-hover:text-black dark:group-hover:text-white transition-colors">
              KeepTrack
            </span>
          </button>

          <nav aria-label="Primary navigation" className="flex items-center gap-7 h-full">
            {navTabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`relative h-full px-1 inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active ? "text-[#11131A] dark:text-[#F4F5F8]" : "text-[#646B7D] dark:text-[#788096] hover:text-[#11131A] dark:hover:text-[#D5D8E2]"
                  }`}
                >
                  <span>{item.label}</span>
                  {active && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#6E54F7] dark:bg-[#8B74FF]" />}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="h-9 w-9 rounded-lg flex items-center justify-center text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.05] dark:hover:bg-white/[0.05] transition-colors"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={toggleNotifications}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="relative h-9 w-9 rounded-lg flex items-center justify-center text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.05] dark:hover:bg-white/[0.05] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && <span aria-label={`${unreadCount} unread`} className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#6E54F7] dark:bg-[#8B74FF]" />}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-[#111318] shadow-2xl overflow-hidden z-40">
                  {notificationPanel}
                </div>
              )}
            </div>

            <div ref={optionsRef} className="relative ml-0.5">
              <button
                type="button"
                onClick={() => {
                  setOptionsOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-expanded={optionsOpen}
                className="h-9 px-3.5 rounded-lg border border-black/[0.09] dark:border-white/[0.09] bg-white dark:bg-[#111318] hover:bg-[#F0F2F8] dark:hover:bg-[#161922] text-xs font-medium text-[#11131A] dark:text-[#E6E8F0] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>Options</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#646B7D] dark:text-[#788096]" />
              </button>
              {optionsOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-[#111318] p-1.5 shadow-2xl z-40">
                  {(["settings", "friends"] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setTab(item);
                        setOptionsOpen(false);
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-left text-sm transition-colors ${
                        tab === item
                          ? "bg-black/[0.05] dark:bg-white/[0.06] text-[#11131A] dark:text-[#F4F5F8]"
                          : "text-[#363D54] dark:text-[#D5D8E2] hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      {item === "settings" ? "Settings" : "Friends"}
                    </button>
                  ))}
                  <div className="my-1 border-t border-black/[0.06] dark:border-white/[0.06]" />
                  <button
                    type="button"
                    onClick={() => {
                      setOptionsOpen(false);
                      void signOut();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-sm text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626]/10 dark:hover:bg-[#F87171]/10 transition-colors"
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Phone top bar */}
      <header className="safe-top md:hidden sticky top-0 z-30 h-[calc(3.25rem+env(safe-area-inset-top))] px-4 border-b border-black/[0.07] dark:border-white/[0.07] bg-[#F7F8FC]/92 dark:bg-[#0B0C10]/92 backdrop-blur-md flex items-center justify-between">
        <button type="button" onClick={() => setTab("todo")} className="flex items-center gap-2.5 min-h-[44px] whitespace-nowrap shrink-0">
          <KeepTrackLogo size={24} />
          <span className="font-display text-[15px] font-semibold tracking-tight text-[#11131A] dark:text-[#F4F5F8]">KeepTrack</span>
        </button>

        <div ref={notifRef} className="flex items-center gap-0.5 relative">
          <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8]">
            {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <button type="button" onClick={toggleNotifications} aria-label="Notifications" className="relative min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8]">
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && <span className="absolute top-3 right-3 w-1.5 h-1.5 rounded-full bg-[#6E54F7] dark:bg-[#8B74FF]" />}
          </button>

          {notifOpen && (
            <div className="fixed inset-x-4 top-[calc(4rem+env(safe-area-inset-top))] rounded-2xl border border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-[#111318] shadow-2xl overflow-hidden z-40">
              {notificationPanel}
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 py-6 md:py-9 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12">
        {tab === "todo" && (
          <TodoDoneView
            mode="todo"
            boards={boards.data}
            rev={rev}
            actions={actions}
            onNewTask={() => openTaskModal(null)}
            onEditTask={(t) => openTaskModal(t)}
            onShareTask={(t) => setShareTarget({ kind: "task", itemId: t.id, name: t.title })}
            onShareBoard={(b) => setShareTarget({ kind: "board", itemId: b.id, name: b.name })}
          />
        )}
        {tab === "done" && (
          <TodoDoneView
            mode="done"
            boards={boards.data}
            rev={rev}
            actions={actions}
            onNewTask={() => openTaskModal(null)}
            onEditTask={(t) => openTaskModal(t)}
            onShareTask={(t) => setShareTarget({ kind: "task", itemId: t.id, name: t.title })}
            onShareBoard={(b) => setShareTarget({ kind: "board", itemId: b.id, name: b.name })}
          />
        )}
        {tab === "notes" && (
          <NotesView
            rev={rev}
            actions={actions}
            onNewNote={() => openNoteModal(null)}
            onEditNote={(n) => openNoteModal(n)}
            onShareNote={(n) => setShareTarget({ kind: "note", itemId: n.id, name: n.body })}
          />
        )}
        {tab === "shared" && <SharedView rev={rev} actions={actions} />}
        {tab === "diary" && (
          <DiaryView
            date={diaryDate}
            onDateChange={setDiaryDate}
            rev={rev}
            actions={actions}
            isNative={isNativeApp()}
          />
        )}
        {tab === "friends" && <FriendsView rev={rev} actions={actions} />}
        {tab === "settings" && (
          <SettingsView
            theme={theme}
            onChangeTheme={setTheme}
            me={me}
            boards={boards.data}
            rev={rev}
            actions={actions}
            mcpEndpoint={`${apiBase() || (typeof window !== "undefined" ? window.location.origin : "")}/api/mcp`}
            isNative={isNativeApp()}
            appVersion={APP_VERSION}
          />
        )}
      </main>

      {/* Phone bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[calc(4rem+env(safe-area-inset-bottom))] bg-[#F7F8FC]/94 dark:bg-[#0B0C10]/94 backdrop-blur-xl border-t border-black/[0.08] dark:border-white/[0.08] grid grid-cols-5 items-center px-1"
      >
        <button type="button" onClick={() => setTab("todo")} aria-current={tab === "todo" ? "page" : undefined} className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${tab === "todo" ? "text-[#5E43EB] dark:text-[#A694FF]" : "text-[#646B7D] dark:text-[#788096]"}`}>
          <Home className="w-5 h-5" />
          <span className="text-[10.5px] font-medium tracking-tight">To do</span>
        </button>
        <button type="button" onClick={() => setTab("notes")} aria-current={tab === "notes" ? "page" : undefined} className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${tab === "notes" ? "text-[#5E43EB] dark:text-[#A694FF]" : "text-[#646B7D] dark:text-[#788096]"}`}>
          <FileText className="w-5 h-5" />
          <span className="text-[10.5px] font-medium tracking-tight">Notes</span>
        </button>
        <button type="button" onClick={() => setTab("diary")} aria-current={tab === "diary" ? "page" : undefined} className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${tab === "diary" ? "text-[#5E43EB] dark:text-[#A694FF]" : "text-[#646B7D] dark:text-[#788096]"}`}>
          <Calendar className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10.5px] font-medium tracking-tight">Diary</span>
        </button>
        <button type="button" onClick={() => setTab("done")} aria-current={tab === "done" ? "page" : undefined} className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${tab === "done" ? "text-[#5E43EB] dark:text-[#A694FF]" : "text-[#646B7D] dark:text-[#788096]"}`}>
          <CheckCircle2 className="w-5 h-5" />
          <span className="text-[10.5px] font-medium tracking-tight">Done</span>
        </button>
        <button type="button" onClick={() => setMobileOptionsOpen(true)} className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${tab === "shared" || tab === "friends" || tab === "settings" ? "text-[#5E43EB] dark:text-[#A694FF]" : "text-[#646B7D] dark:text-[#788096]"}`}>
          <MoreHorizontal className="w-5 h-5" />
          <span className="text-[10.5px] font-medium tracking-tight">Options</span>
        </button>
      </nav>

      <TaskModal
        open={taskModal.open}
        initialTask={taskModal.task}
        boards={boards.data ?? []}
        defaultBoardId={null}
        onClose={() => setTaskModal({ open: false, task: null })}
        onSave={saveTask}
      />

      <NoteModal open={noteModal.open} initialNote={noteModal.note} onClose={() => setNoteModal({ open: false, note: null })} onSave={saveNote} />

      <ShareModal
        open={!!shareTarget}
        targetName={shareTarget?.name ?? ""}
        targetType={shareTarget?.kind ?? "task"}
        friends={friends.data?.friends ?? []}
        onClose={() => setShareTarget(null)}
        onShare={shareWithFriend}
      />

      <MobileOptionsSheet open={mobileOptionsOpen} theme={theme} onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")} onClose={() => setMobileOptionsOpen(false)} onSelect={onMobileOption} />

      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-6 right-4 md:right-6 z-50 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#161922] px-4 py-2.5 text-xs font-medium text-[#11131A] dark:text-[#F4F5F8] shadow-xl max-w-[calc(100vw-2rem)]">
          {toast}
        </div>
      )}
    </div>
  );
}
