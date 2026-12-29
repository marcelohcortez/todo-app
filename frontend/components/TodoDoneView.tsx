"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, Flag, Loader2, Pencil, Plus, Search, Share2, Trash2, X } from "lucide-react";
import { messageOf } from "@/lib/api";
import { createBoard, deleteTask, listTasks, updateTask } from "@/lib/keeptrackApi";
import { formatDateTime } from "@/lib/format";
import { useDebounced, useLoad } from "@/lib/useLoad";
import type { Board, Task, TaskStatus } from "@/lib/types";
import type { AppActions } from "./appContext";
import { Pager } from "./Pager";
import { TaskText } from "./TaskText";

interface TodoDoneViewProps {
  mode: "todo" | "done";
  boards: Board[] | null;
  /** Changes whenever the app wants every list reloaded. */
  rev: number;
  actions: AppActions;
  onNewTask: () => void;
  onEditTask: (task: Task) => void;
  onShareTask: (task: Task) => void;
  onShareBoard: (board: Board) => void;
}

const PRIORITY_LABEL: Record<Task["priority"], string> = { high: "High", medium: "Medium", normal: "Normal" };

export function TodoDoneView({ mode, boards, rev, actions, onNewTask, onEditTask, onShareTask, onShareBoard }: TodoDoneViewProps) {
  const [selectedBoard, setSelectedBoard] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [creatingBoard, setCreatingBoard] = useState(false);
  const [newBoardName, setNewBoardName] = useState("");

  const debouncedSearch = useDebounced(search);
  const status: TaskStatus = mode === "todo" ? "active" : "done";
  const list = useLoad(
    () => listTasks({ status, boardId: selectedBoard, page, q: debouncedSearch }),
    [status, selectedBoard, page, debouncedSearch, rev],
  );

  const tasks = list.data?.tasks ?? [];
  const total = list.data?.total ?? 0;
  const pageCount = list.data?.pageCount ?? 1;
  const boardName = useMemo(() => new Map((boards ?? []).map((b) => [b.id, b.name])), [boards]);
  const countFor = (board: Board) => (mode === "todo" ? board.activeCount : board.doneCount);
  const allCount = (boards ?? []).reduce((sum, board) => sum + countFor(board), 0);

  const chooseBoard = (id: string) => {
    setSelectedBoard(id);
    setPage(1);
  };

  const handleBoardSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const name = newBoardName.trim();
    if (!name) return;
    try {
      const board = await createBoard(name);
      setSelectedBoard(board.id);
      setPage(1);
      setNewBoardName("");
      setCreatingBoard(false);
      actions.flash(`Board "${board.name}" created`);
      actions.bump();
    } catch (err) {
      actions.flash(messageOf(err));
    }
  };

  // Tasks with a request in flight. They show the result right away (checked circle, or a spinner on delete) and
  // stay locked until the reloaded list arrives, so a tap is never ignored silently or sent twice.
  const [pending, setPending] = useState<Map<string, "toggle" | "delete">>(new Map());
  // Ids whose request finished; they are released when the next list load settles (success or failure).
  const settled = useRef<Set<string>>(new Set());
  // Synchronous guard: two quick taps can land before the next render.
  const inFlight = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (list.loading || settled.current.size === 0) return;
    const done = settled.current;
    settled.current = new Set();
    done.forEach((id) => inFlight.current.delete(id));
    setPending((prev) => {
      const next = new Map(prev);
      done.forEach((id) => next.delete(id));
      return next;
    });
  }, [list.loading]);

  const runPending = async (task: Task, kind: "toggle" | "delete", run: () => Promise<boolean>) => {
    if (inFlight.current.has(task.id)) return;
    inFlight.current.add(task.id);
    setPending((prev) => new Map(prev).set(task.id, kind));
    const ok = await run();
    if (ok) {
      settled.current.add(task.id);
    } else {
      inFlight.current.delete(task.id);
      setPending((prev) => {
        const next = new Map(prev);
        next.delete(task.id);
        return next;
      });
    }
  };

  const toggleDone = (task: Task) =>
    runPending(task, "toggle", () => actions.act(() => updateTask(task.id, { completed: !task.completed })));

  const removeTask = (task: Task) =>
    runPending(task, "delete", () => actions.act(() => deleteTask(task.id), "Task deleted"));

  const emptyText = debouncedSearch
    ? "No matching tasks found."
    : mode === "todo"
      ? "Nothing left to do in this view."
      : "No completed tasks yet.";

  const boardChipClass = (active: boolean) =>
    `min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
      active
        ? "bg-[#6E54F7]/10 dark:bg-[#8B74FF]/15 text-[#5E43EB] dark:text-[#DDD6FE] border border-[#6E54F7]/35 dark:border-[#8B74FF]/40"
        : "bg-white dark:bg-[#111318] text-[#4B5263] dark:text-[#A1A7B5] border border-black/[0.08] dark:border-white/[0.07]"
    }`;

  return (
    <div className="max-w-6xl mx-auto lg:grid lg:grid-cols-[224px_1fr] lg:gap-10 items-start">
      {/* Desktop boards rail */}
      <aside className="hidden lg:block sticky top-22 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xs font-semibold text-[#646B7D] dark:text-[#788096]">Boards</h2>
          {mode === "todo" && (
            <button
              type="button"
              onClick={() => {
                setCreatingBoard((prev) => !prev);
                setNewBoardName("");
              }}
              className="text-xs font-medium text-[#5E43EB] hover:text-[#4C32D6] dark:text-[#A694FF] dark:hover:text-[#C4B8FF] transition-colors whitespace-nowrap"
            >
              {creatingBoard ? "Cancel" : "+ New board"}
            </button>
          )}
        </div>

        {creatingBoard && mode === "todo" && (
          <form onSubmit={handleBoardSubmit} className="space-y-2 pb-1">
            <input
              type="text"
              autoFocus
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              placeholder="Name of the new board"
              aria-label="Name of the new board"
              maxLength={40}
              className="w-full h-9 rounded-lg bg-white dark:bg-[#111318] border border-black/[0.1] dark:border-white/[0.1] px-3 text-xs text-[#11131A] dark:text-[#F4F5F8] placeholder:text-[#8D95A7] dark:placeholder:text-[#5B6275] focus:border-[#6E54F7] dark:focus:border-[#8B74FF] focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={!newBoardName.trim()}
              className="w-full h-8 rounded-lg bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] disabled:opacity-40 disabled:pointer-events-none text-xs font-medium text-white dark:text-[#0B0C10] transition-colors"
            >
              Create board
            </button>
          </form>
        )}

        <nav aria-label="Boards filter" className="space-y-0.5">
          <button
            type="button"
            onClick={() => chooseBoard("all")}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
              selectedBoard === "all"
                ? "bg-black/[0.06] dark:bg-white/[0.06] text-[#11131A] dark:text-[#F4F5F8] font-medium"
                : "text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
            }`}
          >
            <span className="truncate">All boards</span>
            <span className="font-mono text-xs tabular-nums text-[#646B7D] dark:text-[#8A92A6]">{allCount}</span>
          </button>

          {(boards ?? []).map((board) => (
            <div
              key={board.id}
              className={`group flex items-center rounded-lg transition-colors ${
                selectedBoard === board.id
                  ? "bg-black/[0.06] dark:bg-white/[0.06] text-[#11131A] dark:text-[#F4F5F8]"
                  : "text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
              }`}
            >
              <button
                type="button"
                onClick={() => chooseBoard(board.id)}
                className={`flex-1 min-w-0 flex items-center justify-between px-3 py-2 text-sm text-left ${
                  selectedBoard === board.id ? "font-medium" : ""
                }`}
              >
                <span className="truncate">{board.name}</span>
                <span className="font-mono text-xs tabular-nums text-[#646B7D] dark:text-[#8A92A6] ml-2">
                  {countFor(board)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onShareBoard(board)}
                title={`Share ${board.name} board`}
                aria-label={`Share ${board.name} board`}
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 pr-2.5 py-2 text-[#646B7D] dark:text-[#788096] hover:text-[#11131A] dark:hover:text-[#F4F5F8] transition-opacity"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </nav>
      </aside>

      {/* Main feed */}
      <div className="min-w-0 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-3 min-w-0">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#11131A] dark:text-[#F4F5F8] truncate">
              {mode === "todo" ? "To do" : "Done"}
            </h1>
            <span className="font-mono text-xs tabular-nums text-[#646B7D] dark:text-[#8A92A6] whitespace-nowrap">
              {total} {total === 1 ? "task" : "tasks"}
            </span>
          </div>

          {mode === "todo" && (
            <button
              type="button"
              onClick={onNewTask}
              className="h-10 px-4 rounded-xl bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] text-sm font-medium text-white dark:text-[#0B0C10] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New task</span>
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#8D95A7] dark:text-[#8A92A6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={mode === "todo" ? "Search tasks" : "Search completed tasks"}
            aria-label={mode === "todo" ? "Search tasks" : "Search completed tasks"}
            className="w-full h-11 md:h-10 rounded-xl bg-white dark:bg-[#111318] border border-black/[0.08] dark:border-white/[0.08] pl-10 pr-9 text-base md:text-sm text-[#11131A] dark:text-[#F4F5F8] placeholder:text-[#8D95A7] dark:placeholder:text-[#5B6275] focus:border-[#6E54F7] dark:focus:border-[#8B74FF] focus:outline-none transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#646B7D] dark:text-[#788096] hover:text-[#11131A] dark:hover:text-[#F4F5F8]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Phone board chips */}
        <div className="lg:hidden space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button type="button" onClick={() => chooseBoard("all")} className={boardChipClass(selectedBoard === "all")}>
              All boards
            </button>
            {(boards ?? []).map((board) => (
              <button key={board.id} type="button" onClick={() => chooseBoard(board.id)} className={boardChipClass(selectedBoard === board.id)}>
                {board.name}
              </button>
            ))}
            {mode === "todo" && (
              <button
                type="button"
                onClick={() => setCreatingBoard((prev) => !prev)}
                className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#5E43EB] dark:text-[#A694FF] border border-dashed border-black/[0.18] dark:border-white/[0.14] whitespace-nowrap shrink-0"
              >
                {creatingBoard ? "Cancel" : "+ New board"}
              </button>
            )}
          </div>

          {creatingBoard && mode === "todo" && (
            <form onSubmit={handleBoardSubmit} className="flex gap-2">
              <input
                type="text"
                autoFocus
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
                placeholder="Name of the new board"
                aria-label="Name of the new board"
                maxLength={40}
                className="flex-1 h-10 rounded-xl bg-white dark:bg-[#111318] border border-black/[0.1] dark:border-white/[0.1] px-3 text-base text-[#11131A] dark:text-[#F4F5F8] placeholder:text-[#8D95A7] dark:placeholder:text-[#5B6275] focus:border-[#6E54F7] dark:focus:border-[#8B74FF] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newBoardName.trim()}
                className="h-10 px-4 rounded-xl bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] disabled:opacity-40 text-xs font-medium text-white dark:text-[#0B0C10] whitespace-nowrap"
              >
                Create board
              </button>
            </form>
          )}
        </div>

        {list.error && <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">{list.error}</p>}

        {tasks.length === 0 ? (
          <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#111318] px-6 py-12 text-center space-y-3">
            <p className="text-sm text-[#4B5263] dark:text-[#A1A7B5]">{list.loading ? "Loading…" : emptyText}</p>
            {mode === "todo" && !debouncedSearch && !list.loading && (
              <button
                type="button"
                onClick={onNewTask}
                className="h-10 px-4 rounded-xl bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] text-sm font-medium text-white dark:text-[#0B0C10] transition-colors"
              >
                Create your first task
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#111318] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            {tasks.map((task) => {
              const board = task.boardId ? boardName.get(task.boardId) : undefined;
              const pendingKind = pending.get(task.id);
              const busy = pendingKind !== undefined;
              // While a toggle is in flight, show the state the task is about to have.
              const shownDone = pendingKind === "toggle" ? !task.completed : task.completed;
              return (
                <article
                  key={task.id}
                  aria-busy={busy}
                  className={`group px-3 sm:px-5 py-3.5 flex items-start gap-2.5 sm:gap-3.5 hover:bg-[#F7F8FC]/70 dark:hover:bg-white/[0.02] transition-[color,background-color,border-color,opacity] ${
                    busy ? "opacity-60" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleDone(task)}
                    disabled={busy}
                    aria-label={task.completed ? `Mark "${task.title}" as not done` : `Complete "${task.title}"`}
                    className="min-h-[44px] min-w-[44px] -ml-1.5 -mt-1.5 flex items-center justify-center rounded-xl shrink-0"
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                        pendingKind === "toggle" ? "animate-pulse" : ""
                      } ${
                        shownDone
                          ? "bg-[#6E54F7] dark:bg-[#8B74FF] text-white"
                          : "border border-[#B6BDCB] dark:border-[#52596C] group-hover:border-[#6E54F7] dark:group-hover:border-[#8B74FF] bg-transparent"
                      }`}
                    >
                      {shownDone && <Check className="w-3 h-3 stroke-[2.5]" />}
                    </span>
                  </button>

                  <div className="flex-1 min-w-0 pt-0.5">
                    <TaskText text={task.title} done={shownDone} />
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="text-[#4B5263] dark:text-[#A1A7B5] font-medium">{board ?? "No board"}</span>
                      <span className="text-[#CBD0DC] dark:text-[#4B5263]" aria-hidden="true">·</span>
                      {task.priority === "high" ? (
                        <span className="inline-flex items-center gap-1 text-[#DC2626] dark:text-[#FCA5A5] font-medium">
                          <Flag className="w-3 h-3" aria-hidden="true" />
                          <span>High</span>
                        </span>
                      ) : task.priority === "medium" ? (
                        <span className="inline-flex items-center gap-1 text-[#B45309] dark:text-[#FCD34D] font-medium">
                          {PRIORITY_LABEL.medium}
                        </span>
                      ) : (
                        <span className="text-[#646B7D] dark:text-[#788096]">Normal</span>
                      )}
                      <span className="text-[#CBD0DC] dark:text-[#4B5263]" aria-hidden="true">·</span>
                      <span className="font-mono text-[11px] tabular-nums text-[#646B7D] dark:text-[#8A92A6]">
                        Added {formatDateTime(task.createdAt)}
                      </span>
                      {task.completed && task.completedAt && (
                        <>
                          <span className="text-[#CBD0DC] dark:text-[#4B5263]" aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] tabular-nums text-[#646B7D] dark:text-[#8A92A6]">
                            Completed {formatDateTime(task.completedAt)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center shrink-0 -mr-1.5 -mt-1.5 sm:mt-0">
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      disabled={busy}
                      aria-label="Edit task"
                      className="min-h-[44px] min-w-[40px] md:min-h-[34px] md:min-w-[34px] flex items-center justify-center rounded-lg text-[#646B7D] dark:text-[#8A92A6] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onShareTask(task)}
                      disabled={busy}
                      aria-label="Share task"
                      className="min-h-[44px] min-w-[40px] md:min-h-[34px] md:min-w-[34px] flex items-center justify-center rounded-lg text-[#646B7D] dark:text-[#8A92A6] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTask(task)}
                      disabled={busy}
                      aria-label="Delete task"
                      className="min-h-[44px] min-w-[40px] md:min-h-[34px] md:min-w-[34px] flex items-center justify-center rounded-lg text-[#646B7D] dark:text-[#8A92A6] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#DC2626]/10 dark:hover:bg-[#F87171]/10 transition-colors"
                    >
                      {pendingKind === "delete" ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Trash2 className="w-4 h-4" />}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {total > 0 && <Pager page={list.data?.page ?? page} pageCount={pageCount} onChange={setPage} />}
      </div>
    </div>
  );
}
