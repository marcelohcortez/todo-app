"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CheckSquare, FileText, Flag, Share2, X } from "lucide-react";
import type { Board, Friend, Note, Priority, Task } from "@/lib/types";
import MicButton from "./MicButton";

// ---------- shared shell ----------

function Sheet({
  labelledBy,
  widthClass,
  onClose,
  children,
}: {
  labelledBy: string;
  widthClass: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 dark:bg-black/70 backdrop-blur-sm p-0 md:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${widthClass} rounded-t-3xl md:rounded-2xl bg-white dark:bg-[#111318] border border-black/[0.08] dark:border-white/[0.08] p-5 md:p-6 shadow-2xl max-h-[92vh] overflow-y-auto`}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-black/15 dark:bg-white/15 md:hidden" />
        {children}
      </div>
    </div>
  );
}

function ModalHeader({ id, title, onClose, icon }: { id: string; title: string; onClose: () => void; icon?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-5">
      <div className="flex items-center gap-2.5">
        {icon}
        <h2 id={id} className="font-display text-lg font-semibold text-[#11131A] dark:text-[#F4F5F8]">
          {title}
        </h2>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] -mr-2 flex items-center justify-center rounded-lg text-[#646B7D] dark:text-[#788096] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl bg-[#F7F8FC] dark:bg-[#0B0C10] border border-black/[0.1] dark:border-white/[0.09] px-3.5 text-base md:text-sm text-[#11131A] dark:text-[#F4F5F8] placeholder:text-[#8D95A7] dark:placeholder:text-[#5B6275] focus:border-[#6E54F7] dark:focus:border-[#8B74FF] focus:outline-none transition-colors";
const cancelClass =
  "min-h-[44px] md:min-h-[38px] px-4 rounded-xl text-sm font-medium text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition-colors whitespace-nowrap";
const saveClass =
  "min-h-[44px] md:min-h-[38px] px-5 rounded-xl bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] disabled:opacity-40 disabled:pointer-events-none text-sm font-medium text-white transition-colors whitespace-nowrap";

// ---------- task ----------

interface TaskModalProps {
  open: boolean;
  initialTask: Task | null;
  boards: Board[];
  defaultBoardId: string | null;
  onClose: () => void;
  onSave: (data: { title: string; boardId: string | null; priority: Priority }) => void;
}

export function TaskModal({ open, initialTask, boards, defaultBoardId, onClose, onSave }: TaskModalProps) {
  const [title, setTitle] = useState("");
  const [boardId, setBoardId] = useState<string>("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [voiceError, setVoiceError] = useState("");
  // Text typed before dictation starts is kept; the spoken words are added after it.
  const spokenPrefix = useRef("");

  useEffect(() => {
    if (!open) return;
    setTitle(initialTask?.title ?? "");
    setBoardId(initialTask ? (initialTask.boardId ?? "") : (defaultBoardId ?? boards[0]?.id ?? ""));
    setPriority(initialTask?.priority ?? "normal");
    setVoiceError("");
  }, [open]); // Reset only when the sheet opens, so a background reload never overwrites what is being typed.

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onSave({ title: trimmed, boardId: boardId || null, priority });
    onClose();
  };

  const priorityButton = (value: "normal" | "high", label: string) => {
    const active = priority === value;
    const high = value === "high";
    return (
      <button
        type="button"
        onClick={() => setPriority(value)}
        aria-pressed={active}
        className={`rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
          active
            ? high
              ? "bg-[#DC2626]/10 dark:bg-[#F87171]/15 text-[#DC2626] dark:text-[#FCA5A5]"
              : "bg-white dark:bg-[#1B1E28] text-[#11131A] dark:text-[#F4F5F8] shadow-xs dark:shadow-none"
            : "text-[#646B7D] dark:text-[#788096] hover:text-[#11131A] dark:hover:text-[#D5D8E2]"
        }`}
      >
        {high && <Flag className="w-3 h-3" />}
        {label}
      </button>
    );
  };

  return (
    <Sheet labelledBy="task-modal-title" widthClass="md:max-w-lg" onClose={onClose}>
      <ModalHeader id="task-modal-title" title={initialTask ? "Edit task" : "New task"} onClose={onClose} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="task-title-input" className="block text-xs font-medium text-[#4B5263] dark:text-[#A1A7B5] mb-1.5">
            Task or link
          </label>
          <div className="flex items-start gap-2">
            <textarea
              id="task-title-input"
              rows={3}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Write a task, paste a link, or capture a snippet..."
              className={`${inputClass} py-2.5 resize-none min-w-0 flex-1`}
            />
            <MicButton
              onStart={() => {
                spokenPrefix.current = title.trim() ? `${title.trimEnd()} ` : "";
              }}
              onResult={(text) => setTitle(spokenPrefix.current + text)}
              onError={setVoiceError}
            />
          </div>
          {voiceError && (
            <p role="alert" className="mt-1.5 text-[11px] text-[#DC2626] dark:text-[#FCA5A5]">
              {voiceError}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="task-board-select" className="block text-xs font-medium text-[#4B5263] dark:text-[#A1A7B5] mb-1.5">
              Board
            </label>
            <select
              id="task-board-select"
              value={boardId}
              onChange={(e) => setBoardId(e.target.value)}
              className={`${inputClass} h-11 md:h-10 px-3`}
            >
              <option value="">No board</option>
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#4B5263] dark:text-[#A1A7B5] mb-1.5">Priority</span>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0C10] border border-black/[0.1] dark:border-white/[0.09] h-11 md:h-10">
              {priorityButton("normal", "Normal")}
              {priorityButton("high", "High")}
            </div>
            {priority === "medium" && (
              <p className="mt-1.5 text-[11px] text-[#646B7D] dark:text-[#788096]">
                Medium priority. Choose Normal or High to change it.
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className={cancelClass}>
            Cancel
          </button>
          <button type="submit" disabled={!title.trim()} className={saveClass}>
            {initialTask ? "Save changes" : "Add task"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

// ---------- note ----------

interface NoteModalProps {
  open: boolean;
  initialNote: Note | null;
  onClose: () => void;
  onSave: (body: string) => void;
}

export function NoteModal({ open, initialNote, onClose, onSave }: NoteModalProps) {
  const [content, setContent] = useState("");
  const [voiceError, setVoiceError] = useState("");
  // Text typed before dictation starts is kept; the spoken words are added after it.
  const spokenPrefix = useRef("");

  useEffect(() => {
    if (open) {
      setContent(initialNote?.body ?? "");
      setVoiceError("");
    }
  }, [open]); // Reset only when the sheet opens (see TaskModal).

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;
    onSave(trimmed);
    onClose();
  };

  return (
    <Sheet labelledBy="note-modal-title" widthClass="md:max-w-xl" onClose={onClose}>
      <ModalHeader id="note-modal-title" title={initialNote ? "Edit note" : "New note"} onClose={onClose} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2">
          <textarea
            rows={7}
            autoFocus
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write a note, or tap the mic and speak..."
            maxLength={20000}
            aria-label="Note text"
            className={`${inputClass} px-4 py-3 leading-relaxed resize-y min-w-0 flex-1`}
          />
          <MicButton
            onStart={() => {
              spokenPrefix.current = content.trim() ? `${content.trimEnd()} ` : "";
            }}
            onResult={(text) => setContent((spokenPrefix.current + text).slice(0, 20000))}
            onError={setVoiceError}
          />
        </div>
        {voiceError && (
          <p role="alert" className="-mt-2 text-[11px] text-[#DC2626] dark:text-[#FCA5A5]">
            {voiceError}
          </p>
        )}
        <div className="flex items-center justify-end gap-2.5">
          <button type="button" onClick={onClose} className={cancelClass}>
            Cancel
          </button>
          <button type="submit" disabled={!content.trim()} className={saveClass}>
            {initialNote ? "Save changes" : "Save note"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

// ---------- share ----------

interface ShareModalProps {
  open: boolean;
  targetName: string;
  targetType: "task" | "note" | "board";
  friends: Friend[];
  onClose: () => void;
  /** Called with the friend's user id and email. */
  onShare: (friendId: string, friendEmail: string) => void;
}

export function ShareModal({ open, targetName, targetType, friends, onClose, onShare }: ShareModalProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setEmail(friends[0]?.email ?? "");
      setError("");
    }
  }, [open]); // Reset only when the sheet opens (see TaskModal).

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const typed = email.trim().toLowerCase();
    const friend = friends.find((f) => f.email.toLowerCase() === typed);
    if (!friend) {
      setError("You can only share with a friend. Add them under Friends first.");
      return;
    }
    onShare(friend.userId, friend.email);
    onClose();
  };

  return (
    <Sheet labelledBy="share-modal-title" widthClass="md:max-w-md" onClose={onClose}>
      <ModalHeader
        id="share-modal-title"
        title={`Share ${targetType}`}
        onClose={onClose}
        icon={<Share2 className="w-4 h-4 text-[#6E54F7] dark:text-[#8B74FF]" />}
      />
      <p className="text-sm text-[#4B5263] dark:text-[#A1A7B5] mb-4 line-clamp-2">{targetName}</p>

      <form onSubmit={handleSubmit} className="space-y-4">
        {friends.length > 0 ? (
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#4B5263] dark:text-[#A1A7B5]">Choose a friend</span>
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06] rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[#F7F8FC] dark:bg-[#0B0C10]">
              {friends.map((f) => (
                <button
                  key={f.userId}
                  type="button"
                  onClick={() => {
                    setEmail(f.email);
                    setError("");
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 text-left text-sm flex items-center justify-between transition-colors ${
                    email.toLowerCase() === f.email.toLowerCase()
                      ? "text-[#11131A] dark:text-[#F4F5F8] bg-[#6E54F7]/10 dark:bg-[#8B74FF]/10"
                      : "text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8]"
                  }`}
                >
                  <span className="truncate">{f.email}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#646B7D] dark:text-[#788096]">You have no friends yet. Add a friend first.</p>
        )}

        <div>
          <label htmlFor="share-email-input" className="block text-xs font-medium text-[#4B5263] dark:text-[#A1A7B5] mb-1.5">
            Or enter a friend&apos;s email
          </label>
          <input
            id="share-email-input"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            placeholder="friend@example.com"
            className={`${inputClass} h-11 md:h-10 px-3.5`}
          />
          {error && <p className="mt-1.5 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button type="button" onClick={onClose} className={cancelClass}>
            Cancel
          </button>
          <button type="submit" disabled={!email.trim()} className={saveClass}>
            Share
          </button>
        </div>
      </form>
    </Sheet>
  );
}

// ---------- phone sheets ----------

export type MobileOptionAction = "settings" | "friends" | "shared" | "logout";

interface MobileOptionsSheetProps {
  open: boolean;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
  onSelect: (action: MobileOptionAction) => void;
}

export function MobileOptionsSheet({ open, theme, onToggleTheme, onClose, onSelect }: MobileOptionsSheetProps) {
  if (!open) return null;

  const item = "w-full min-h-[48px] rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[#F7F8FC] dark:bg-[#161922] text-sm font-medium text-[#11131A] dark:text-[#F4F5F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors";

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/50 dark:bg-black/70 backdrop-blur-sm md:hidden" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Options"
        onClick={(e) => e.stopPropagation()}
        className="w-full rounded-t-3xl bg-white dark:bg-[#111318] border-t border-black/[0.08] dark:border-white/[0.08] px-5 pt-3 pb-7 shadow-2xl"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-black/15 dark:bg-white/15" />
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-[#11131A] dark:text-[#F4F5F8]">Options</h2>
          <button type="button" onClick={onClose} className="min-h-[44px] px-3 text-sm font-medium text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8]">
            Cancel
          </button>
        </div>

        <div className="space-y-2">
          <button type="button" onClick={() => { onSelect("shared"); onClose(); }} className={item}>
            Shared
          </button>
          <button type="button" onClick={() => { onSelect("friends"); onClose(); }} className={item}>
            Friends
          </button>
          <button type="button" onClick={() => { onSelect("settings"); onClose(); }} className={item}>
            Settings
          </button>
          <button type="button" onClick={onToggleTheme} className={item}>
            Appearance: {theme === "dark" ? "Dark" : "Light"}
          </button>
          <button
            type="button"
            onClick={() => { onSelect("logout"); onClose(); }}
            className="w-full min-h-[48px] rounded-xl text-sm font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626]/10 dark:hover:bg-[#F87171]/10 transition-colors"
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}

interface MobileCreateSheetProps {
  open: boolean;
  onClose: () => void;
  onCreateTask: () => void;
  onCreateNote: () => void;
}

export function MobileCreateSheet({ open, onClose, onCreateTask, onCreateNote }: MobileCreateSheetProps) {
  if (!open) return null;

  const tile = "min-h-[84px] rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[#F7F8FC] dark:bg-[#161922] p-4 flex flex-col items-center justify-center gap-2 text-sm font-medium text-[#11131A] dark:text-[#F4F5F8] hover:border-[#6E54F7]/50 dark:hover:border-[#8B74FF]/50 transition-colors";

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/50 dark:bg-black/70 backdrop-blur-sm md:hidden" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create new item"
        onClick={(e) => e.stopPropagation()}
        className="w-full rounded-t-3xl bg-white dark:bg-[#111318] border-t border-black/[0.08] dark:border-white/[0.08] px-5 pt-3 pb-7 shadow-2xl"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-black/15 dark:bg-white/15" />
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-[#11131A] dark:text-[#F4F5F8]">Create</h2>
          <button type="button" onClick={onClose} className="min-h-[44px] px-3 text-sm font-medium text-[#4B5263] dark:text-[#A1A7B5] hover:text-[#11131A] dark:hover:text-[#F4F5F8]">
            Cancel
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => { onClose(); onCreateTask(); }} className={tile}>
            <CheckSquare className="w-5 h-5 text-[#6E54F7] dark:text-[#8B74FF]" />
            New task
          </button>
          <button type="button" onClick={() => { onClose(); onCreateNote(); }} className={tile}>
            <FileText className="w-5 h-5 text-[#6E54F7] dark:text-[#8B74FF]" />
            New note
          </button>
        </div>
      </div>
    </div>
  );
}
