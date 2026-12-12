"use client";

import { useState } from "react";
import { Pencil, Plus, Search, Share2, Trash2, X } from "lucide-react";
import { deleteNote, listNotes } from "@/lib/keeptrackApi";
import { formatDateTime } from "@/lib/format";
import { useDebounced, useLoad } from "@/lib/useLoad";
import type { Note } from "@/lib/types";
import type { AppActions } from "./appContext";
import { Pager } from "./Pager";

interface NotesViewProps {
  rev: number;
  actions: AppActions;
  onNewNote: () => void;
  onEditNote: (note: Note) => void;
  onShareNote: (note: Note) => void;
}

const PREVIEW_CHAR_LIMIT = 180;

export function NotesView({ rev, actions, onNewNote, onEditNote, onShareNote }: NotesViewProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const debouncedSearch = useDebounced(search);

  const list = useLoad(() => listNotes({ page, q: debouncedSearch }), [page, debouncedSearch, rev]);
  const notes = list.data?.notes ?? [];
  const total = list.data?.total ?? 0;

  const toggleExpand = (id: string) => setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#11131A] dark:text-[#F4F5F8] truncate">
            Notes
          </h1>
          <span className="font-mono text-xs tabular-nums text-[#646B7D] dark:text-[#8A92A6] whitespace-nowrap">
            {total} {total === 1 ? "note" : "notes"}
          </span>
        </div>

        <button
          type="button"
          onClick={onNewNote}
          className="h-10 px-4 rounded-xl bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] text-sm font-medium text-white dark:text-[#0B0C10] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New note</span>
        </button>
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
          placeholder="Search notes"
          aria-label="Search notes"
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

      {list.error && <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">{list.error}</p>}

      {notes.length === 0 ? (
        <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#111318] px-6 py-12 text-center space-y-3">
          <p className="text-sm text-[#4B5263] dark:text-[#A1A7B5]">
            {list.loading ? "Loading…" : debouncedSearch ? "No matching notes found." : "No notes yet."}
          </p>
          {!debouncedSearch && !list.loading && (
            <button
              type="button"
              onClick={onNewNote}
              className="h-10 px-4 rounded-xl bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] text-sm font-medium text-white dark:text-[#0B0C10] transition-colors"
            >
              Write your first note
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#111318] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
          {notes.map((note) => {
            const lines = note.body.split("\n");
            const isLong = note.body.length > PREVIEW_CHAR_LIMIT || lines.length > 3;
            const isExpanded = !!expandedIds[note.id];
            const edited = note.updatedAt !== note.createdAt;

            let displayContent = note.body;
            if (isLong && !isExpanded) {
              const clippedLines = lines.slice(0, 3).join("\n");
              displayContent =
                clippedLines.length > PREVIEW_CHAR_LIMIT
                  ? `${clippedLines.slice(0, PREVIEW_CHAR_LIMIT).trimEnd()}...`
                  : `${clippedLines}...`;
            }

            return (
              <article
                key={note.id}
                className="px-4 sm:px-6 py-5 flex items-start justify-between gap-4 hover:bg-[#F7F8FC]/70 dark:hover:bg-white/[0.02] transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-2.5">
                  <p className="text-[15px] leading-[1.65] text-[#11131A] dark:text-[#ECEEF4] whitespace-pre-wrap break-words max-w-[70ch]">
                    {displayContent}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tabular-nums text-[#646B7D] dark:text-[#8A92A6]">
                    <span>Added {formatDateTime(note.createdAt)}</span>
                    {edited && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Edited {formatDateTime(note.updatedAt)}</span>
                      </>
                    )}
                  </div>

                  {isLong && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(note.id)}
                      className="text-xs font-medium text-[#5E43EB] hover:text-[#4C32D6] dark:text-[#A694FF] dark:hover:text-[#C4B8FF] transition-colors pt-0.5"
                    >
                      {isExpanded ? "Show less" : "Show more"}
                    </button>
                  )}
                </div>

                <div className="flex items-center shrink-0 -mr-1.5 -mt-1.5 sm:mt-0">
                  <button
                    type="button"
                    onClick={() => onEditNote(note)}
                    aria-label="Edit note"
                    className="min-h-[44px] min-w-[40px] md:min-h-[34px] md:min-w-[34px] flex items-center justify-center rounded-lg text-[#646B7D] dark:text-[#8A92A6] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareNote(note)}
                    aria-label="Share note"
                    className="min-h-[44px] min-w-[40px] md:min-h-[34px] md:min-w-[34px] flex items-center justify-center rounded-lg text-[#646B7D] dark:text-[#8A92A6] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => actions.act(() => deleteNote(note.id), "Note deleted")}
                    aria-label="Delete note"
                    className="min-h-[44px] min-w-[40px] md:min-h-[34px] md:min-w-[34px] flex items-center justify-center rounded-lg text-[#646B7D] dark:text-[#8A92A6] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#DC2626]/10 dark:hover:bg-[#F87171]/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {total > 0 && <Pager page={list.data?.page ?? page} pageCount={list.data?.pageCount ?? 1} onChange={setPage} />}
    </div>
  );
}
