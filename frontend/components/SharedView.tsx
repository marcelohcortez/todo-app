"use client";

import { useState, type ReactNode } from "react";
import { formatDate } from "@/lib/format";
import {
  sharedBoardTasks,
  sharedBoardsWithMe,
  sharedByMe,
  sharedNotesWithMe,
  sharedTasksWithMe,
  unshare,
} from "@/lib/keeptrackApi";
import { useLoad } from "@/lib/useLoad";
import type { SharedBoard, SharedByMeEntry, SharedNote, SharedTask } from "@/lib/types";
import type { AppActions } from "./appContext";
import { Pager } from "./Pager";
import { TaskText } from "./TaskText";

interface SharedViewProps {
  rev: number;
  actions: AppActions;
}

const KIND_LABEL: Record<SharedByMeEntry["kind"], string> = { board: "board", task: "task", note: "note" };

export function SharedView({ rev, actions }: SharedViewProps) {
  const [boardsPage, setBoardsPage] = useState(1);
  const [tasksPage, setTasksPage] = useState(1);
  const [notesPage, setNotesPage] = useState(1);
  const [byMePage, setByMePage] = useState(1);

  const boards = useLoad(() => sharedBoardsWithMe(boardsPage), [boardsPage, rev]);
  const tasks = useLoad(() => sharedTasksWithMe(tasksPage), [tasksPage, rev]);
  const notes = useLoad(() => sharedNotesWithMe(notesPage), [notesPage, rev]);
  const byMe = useLoad(() => sharedByMe(byMePage), [byMePage, rev]);

  return (
    <div className="max-w-3xl mx-auto space-y-10">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#11131A] dark:text-[#F4F5F8]">Shared</h1>
        <p className="mt-1 text-sm text-[#646B7D] dark:text-[#788096]">
          Boards, tasks, and notes shared between you and your friends.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-[#363D54] dark:text-[#D5D8E2]">Shared with me</h2>

        <Group title="Boards" empty="No boards have been shared with you." error={boards.error}>
          {(boards.data?.boards ?? []).map((board) => (
            <SharedBoardRow key={board.id} board={board} />
          ))}
        </Group>
        {(boards.data?.total ?? 0) > 0 && (
          <Pager page={boards.data?.page ?? boardsPage} pageCount={boards.data?.pageCount ?? 1} onChange={setBoardsPage} />
        )}

        <Group title="Tasks" empty="No single tasks have been shared with you." error={tasks.error}>
          {(tasks.data?.tasks ?? []).map((task) => (
            <SharedItem key={task.id} name={<TaskText text={task.title} done={task.completed} />} meta={`task · shared by ${task.ownerEmail}`} />
          ))}
        </Group>
        {(tasks.data?.total ?? 0) > 0 && (
          <Pager page={tasks.data?.page ?? tasksPage} pageCount={tasks.data?.pageCount ?? 1} onChange={setTasksPage} />
        )}

        <Group title="Notes" empty="No notes have been shared with you." error={notes.error}>
          {(notes.data?.notes ?? []).map((note: SharedNote) => (
            <SharedItem key={note.id} name={<NotePreview body={note.body} />} meta={`note · shared by ${note.ownerEmail}`} />
          ))}
        </Group>
        {(notes.data?.total ?? 0) > 0 && (
          <Pager page={notes.data?.page ?? notesPage} pageCount={notes.data?.pageCount ?? 1} onChange={setNotesPage} />
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-[#363D54] dark:text-[#D5D8E2]">Shared by me</h2>
        <Group title={null} empty="You have not shared anything yet." error={byMe.error}>
          {(byMe.data?.shares ?? []).map((entry) => (
            <div key={entry.shareId} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#11131A] dark:text-[#F4F5F8] truncate">{entry.name}</p>
                <p className="mt-0.5 text-xs text-[#646B7D] dark:text-[#788096]">
                  {KIND_LABEL[entry.kind]} <span aria-hidden="true">·</span> shared with {entry.friendEmail}
                  <span aria-hidden="true"> · </span>
                  {formatDate(entry.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => actions.act(() => unshare(entry.shareId), "Sharing stopped")}
                className="min-h-[44px] md:min-h-[34px] px-3 rounded-lg text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626]/10 dark:hover:bg-[#F87171]/10 transition-colors whitespace-nowrap shrink-0"
              >
                Unshare
              </button>
            </div>
          ))}
        </Group>
        {(byMe.data?.total ?? 0) > 0 && (
          <Pager page={byMe.data?.page ?? byMePage} pageCount={byMe.data?.pageCount ?? 1} onChange={setByMePage} />
        )}
      </section>
    </div>
  );
}

function Group({
  title,
  empty,
  error,
  children,
}: {
  title: string | null;
  empty: string;
  error: string | null;
  children: ReactNode;
}) {
  const items = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  return (
    <div className="space-y-2">
      {title && <h3 className="text-xs font-medium text-[#646B7D] dark:text-[#788096]">{title}</h3>}
      <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#111318] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
        {error ? (
          <div className="px-5 py-6 text-sm text-[#DC2626] dark:text-[#F87171]">{error}</div>
        ) : items.length === 0 ? (
          <div className="px-5 py-6 text-sm text-[#646B7D] dark:text-[#788096]">{empty}</div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function SharedItem({ name, meta }: { name: ReactNode; meta: string }) {
  return (
    <div className="px-5 py-4 min-w-0">
      <div className="text-sm font-medium text-[#11131A] dark:text-[#F4F5F8] truncate">{name}</div>
      <p className="mt-0.5 text-xs text-[#646B7D] dark:text-[#788096]">{meta}</p>
    </div>
  );
}

function NotePreview({ body }: { body: string }) {
  const first = body.split("\n")[0] ?? "";
  return <>{first.length > 120 ? `${first.slice(0, 120)}…` : first}</>;
}

/** A shared board. Opening it lists the tasks on it (read-only; the owner's edits show here). */
function SharedBoardRow({ board }: { board: SharedBoard }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const tasks = useLoad(() => sharedBoardTasks(board.id, page), [open, page], open);
  const rows: SharedTask[] = tasks.data?.tasks ?? [];

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
      >
        <span className="min-w-0">
          <span className="block text-sm font-medium text-[#11131A] dark:text-[#F4F5F8] truncate">{board.name}</span>
          <span className="mt-0.5 block text-xs text-[#646B7D] dark:text-[#788096]">board · shared by {board.ownerEmail}</span>
        </span>
        <span className="text-xs font-medium text-[#5E43EB] dark:text-[#A694FF] shrink-0">{open ? "Hide tasks" : "View tasks"}</span>
      </button>
      {open && (
        <div className="px-5 pb-4 space-y-2">
          {tasks.loading && !tasks.data && <p className="text-xs text-[#646B7D] dark:text-[#788096]">Loading…</p>}
          {tasks.error && <p className="text-xs text-[#DC2626] dark:text-[#F87171]">{tasks.error}</p>}
          {rows.length === 0 && !tasks.loading && !tasks.error && (
            <p className="text-xs text-[#646B7D] dark:text-[#788096]">No tasks on this board.</p>
          )}
          <ul className="space-y-1.5">
            {rows.map((task) => (
              <li key={task.id} className="text-sm">
                <TaskText text={task.title} done={task.completed} />
              </li>
            ))}
          </ul>
          {(tasks.data?.total ?? 0) > 0 && (
            <Pager page={tasks.data?.page ?? page} pageCount={tasks.data?.pageCount ?? 1} onChange={setPage} />
          )}
        </div>
      )}
    </div>
  );
}
