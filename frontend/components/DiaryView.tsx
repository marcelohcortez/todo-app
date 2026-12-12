"use client";

import { useMemo, useRef, useState } from "react";
import { Calendar, CalendarPlus, ChevronLeft, ChevronRight, Clock, Download, ExternalLink, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { addDays, downloadIcs, longDate, monthWeeks, MONTHS, parseIsoDate } from "@/lib/diary";
import { formatDateTime } from "@/lib/format";
import {
  createDiaryNote,
  createEvent,
  deleteDiaryNote,
  deleteEvent,
  fetchDiary,
  updateDiaryNote,
  updateEvent,
  type DiaryNoteInput,
  type ScheduledEventInput,
} from "@/lib/keeptrackApi";
import { useLoad } from "@/lib/useLoad";
import type { DiaryNote, ScheduledEvent } from "@/lib/types";
import type { AppActions } from "./appContext";
import { DiaryCalendar, type DayEntry } from "./DiaryCalendar";
import { DiaryNoteModal, ScheduledEventModal } from "./DiaryModals";
import { card, dangerIconButton, field, iconButton, linkButton, primaryButton, secondaryButton, textAccent, textBody, textMuted, textStrong } from "./diaryStyles";

const ALL = "All categories";

interface DiaryViewProps {
  date: string;
  onDateChange: (date: string) => void;
  rev: number;
  actions: AppActions;
  isNative: boolean;
}

function groupByDate<T extends { date: string }>(items: T[]): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  for (const item of items) (groups[item.date] ??= []).push(item);
  return groups;
}

// Entries without a time (all-day events, free notes) come after the timed ones.
const byTime = (a: string | null, b: string | null) => (a ?? "99").localeCompare(b ?? "99");

export function DiaryView({ date, onDateChange, rev, actions, isNative }: DiaryViewProps) {
  const [mode, setMode] = useState<"day" | "calendar">("day");
  const [category, setCategory] = useState(ALL);
  const [showCalendar, setShowCalendar] = useState(false);
  const [noteModal, setNoteModal] = useState<{ note: DiaryNote | null } | null>(null);
  const [eventModal, setEventModal] = useState<{ event: ScheduledEvent | null } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const weeks = monthWeeks(date);
  const from = weeks[0][0];
  const to = weeks[weeks.length - 1][6];

  const diary = useLoad(() => fetchDiary(from, to), [from, to, rev]);

  const categories = diary.data?.categories ?? [];
  const notes = diary.data?.notes ?? [];
  const allEvents = diary.data?.events ?? [];
  const events = allEvents.filter((e) => category === ALL || e.category === category);
  const entries = useMemo(
    () => groupByDate<DayEntry & { date: string }>([...events].sort((a, b) => byTime(a.time, b.time))),
    [events]
  );
  const noteCounts = Object.fromEntries(Object.entries(groupByDate(notes)).map(([day, list]) => [day, list.length]));

  const dayEvents = events.filter((e) => e.date === date).sort((a, b) => byTime(a.time, b.time));
  const dayNotes = notes
    .filter((n) => n.date === date)
    .sort((a, b) => byTime(a.startTime, b.startTime) || a.createdAt.localeCompare(b.createdAt));
  const monthEvents = events.filter((e) => e.date.startsWith(date.slice(0, 7)));
  const eventCount = dayEvents.length;

  function openDay(day: string) {
    onDateChange(day);
    setShowCalendar(false);
    setMode("day");
    requestAnimationFrame(() => heading.current?.focus());
  }

  /** Saves, then shows the saved day. */
  async function saveEvent(editing: ScheduledEvent | null, input: ScheduledEventInput) {
    if (editing) await updateEvent(editing.id, input);
    else await createEvent(input);
    actions.flash(editing ? "Event updated" : "Event scheduled");
    onDateChange(input.date);
    actions.bump();
  }

  async function saveNote(editing: DiaryNote | null, input: DiaryNoteInput) {
    if (editing) await updateDiaryNote(editing.id, input);
    else await createDiaryNote(input);
    actions.flash(editing ? "Daily note updated" : "Daily note saved");
    onDateChange(input.date);
    actions.bump();
  }

  function removeEvent(event: ScheduledEvent) {
    if (!window.confirm(`Delete the event "${event.title}"?`)) return;
    void actions.act(() => deleteEvent(event.id), "Event deleted");
  }

  function removeNote(note: DiaryNote) {
    if (!window.confirm("Delete this daily note?")) return;
    void actions.act(() => deleteDiaryNote(note.id), "Daily note deleted");
  }

  const calendar = (compact: boolean) => (
    <DiaryCalendar selected={date} compact={compact} entries={entries} noteCounts={noteCounts} onSelect={onDateChange} onOpen={compact ? (day) => { onDateChange(day); setShowCalendar(false); } : openDay} />
  );

  const loadError = diary.error;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h1 className={`font-display text-2xl font-semibold tracking-tight ${textStrong}`}>Diary</h1>
            <span className={`font-mono text-xs tabular-nums ${textMuted}`}>
              {eventCount} {eventCount === 1 ? "event" : "events"} · {dayNotes.length} {dayNotes.length === 1 ? "note" : "notes"}
            </span>
          </div>
          <h2 ref={heading} tabIndex={-1} aria-live="polite" className={`mt-1 text-sm font-normal ${textBody}`} style={{ fontFamily: "var(--font-sans)" }}>
            {longDate(date)}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button type="button" onClick={() => setNoteModal({ note: null })} className={secondaryButton}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Daily note
          </button>
          <button type="button" onClick={() => setEventModal({ event: null })} className={primaryButton}>
            <CalendarPlus className="w-4 h-4" aria-hidden="true" />
            Schedule event
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-black/[0.06] dark:border-white/[0.07]">
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Diary view" className="inline-grid grid-cols-2 p-1 rounded-xl bg-[#ECEEF5] dark:bg-[#111318] border border-black/[0.08] dark:border-white/[0.08]">
            {(["day", "calendar"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={`min-h-[40px] md:min-h-[32px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  mode === value ? `bg-white dark:bg-[#232734] shadow-xs ${textStrong}` : textBody
                }`}
              >
                {value === "day" ? "Day view" : "Calendar view"}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-xl border border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#111318] p-0.5">
            <button type="button" onClick={() => onDateChange(addDays(date, -1))} aria-label="Previous day" className={iconButton}>
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              type="date"
              aria-label="Jump to date"
              value={date}
              onChange={(e) => e.target.value && e.target.value >= "1900" && onDateChange(e.target.value)}
              className={`h-9 bg-transparent px-1 text-base md:text-xs font-mono tabular-nums ${textStrong}`}
            />
            <button type="button" onClick={() => onDateChange(addDays(date, 1))} aria-label="Next day" className={iconButton}>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {mode === "day" && (
            <button type="button" onClick={() => setShowCalendar((v) => !v)} aria-expanded={showCalendar} className={`lg:hidden ${secondaryButton}`}>
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              {showCalendar ? "Hide calendar" : "Calendar"}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filter events by category" value={category} onChange={(e) => setCategory(e.target.value)} className={`${field} !w-auto`}>
            <option value={ALL}>{ALL}</option>
            {categories.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>

          {!isNative && (
            <button
              type="button"
              onClick={() => downloadIcs(monthEvents, `keeptrack-${date.slice(0, 7)}.ics`)}
              disabled={monthEvents.length === 0}
              className={secondaryButton}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export {MONTHS[parseIsoDate(date).getMonth()]} (.ics)
            </button>
          )}
        </div>
      </div>

      {loadError && (
        <p role="alert" className="text-sm font-medium text-[#B91C1C] dark:text-[#F87171]">{loadError}</p>
      )}

      {mode === "calendar" ? (
        <section aria-label="Monthly calendar" className={`${card} overflow-hidden`}>
          {calendar(false)}
        </section>
      ) : (
        <div className="lg:grid lg:grid-cols-[296px_1fr] lg:gap-10 items-start space-y-6 lg:space-y-0">
          {showCalendar && <div className={`lg:hidden ${card}`}>{calendar(true)}</div>}
          <aside aria-label="Month calendar" className={`hidden lg:block sticky top-20 ${card}`}>
            {calendar(true)}
          </aside>

          <div className="min-w-0 space-y-8 lg:col-start-2">
            <section aria-labelledby="diary-events-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 id="diary-events-heading" className={`font-display text-sm font-semibold ${textStrong}`}>Scheduled events</h3>
                <button type="button" onClick={() => setEventModal({ event: null })} className={linkButton}>+ Schedule event</button>
              </div>

              {eventCount === 0 ? (
                <p className={`${card} px-6 py-8 text-center text-sm ${textMuted}`}>
                  {diary.data ? `No events scheduled for this day${category === ALL ? "" : ` in ${category}`}.` : "Loading…"}
                </p>
              ) : (
                <ul className={`${card} divide-y divide-black/[0.06] dark:divide-white/[0.06]`}>
                  {dayEvents.map((event) => (
                    <li key={event.id} className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                          <span className={`font-mono text-xs tabular-nums font-medium ${textAccent}`}>
                            {event.time}
                            {event.endTime ? ` – ${event.endTime}` : ""}
                          </span>
                          <h4 className={`text-[15px] font-medium break-words ${textStrong}`}>{event.title}</h4>
                        </div>
                        {event.comments && <p className={`text-sm leading-relaxed whitespace-pre-wrap break-words max-w-[68ch] ${textBody}`}>{event.comments}</p>}
                        {/^https?:\/\//i.test(event.mapsLink) && (
                          <a href={event.mapsLink} target="_blank" rel="noopener noreferrer" className={`min-h-[44px] md:min-h-0 inline-flex items-center gap-1.5 text-xs font-medium underline underline-offset-2 ${textAccent}`}>
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            Open location in Maps
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            <span className="sr-only">(opens in a new tab)</span>
                          </a>
                        )}
                        <p className={`text-xs font-medium ${textBody}`}>{event.category}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 shrink-0 -ml-2 sm:ml-0 sm:-mr-1.5">
                        {!isNative && (
                          <button type="button" onClick={() => downloadIcs([event], `${event.date}-event.ics`)} aria-label={`Download as .ics: ${event.title}`} title="Download .ics" className={iconButton}>
                            <Download className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                        <button type="button" onClick={() => setEventModal({ event })} aria-label={`Edit event: ${event.title}`} title="Edit" className={iconButton}>
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button type="button" onClick={() => removeEvent(event)} aria-label={`Delete event: ${event.title}`} title="Delete" className={dangerIconButton}>
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="diary-notes-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 id="diary-notes-heading" className={`font-display text-sm font-semibold ${textStrong}`}>Daily notes</h3>
                <button type="button" onClick={() => setNoteModal({ note: null })} className={linkButton}>+ Add daily note</button>
              </div>

              {dayNotes.length === 0 ? (
                <p className={`${card} px-6 py-8 text-center text-sm ${textMuted}`}>
                  {diary.data ? "No daily notes recorded for this day." : "Loading…"}
                </p>
              ) : (
                <ul className={`${card} divide-y divide-black/[0.06] dark:divide-white/[0.06]`}>
                  {dayNotes.map((note) => {
                    const short = note.content.slice(0, 40);
                    return (
                      <li key={note.id} className="px-4 sm:px-5 py-4 flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-2">
                          <p className={`text-[15px] leading-[1.6] whitespace-pre-wrap break-words max-w-[70ch] ${textStrong}`}>{note.content}</p>
                          <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${textMuted}`}>
                            {note.startTime ? (
                              <span className={`inline-flex items-center gap-1 font-mono tabular-nums font-medium ${textAccent}`}>
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                {note.startTime}
                                {note.endTime ? ` – ${note.endTime}` : ""}
                              </span>
                            ) : (
                              <span className={`font-medium ${textBody}`}>Free note</span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>
                              Added {formatDateTime(note.createdAt)}
                              {note.updatedAt !== note.createdAt ? ` · Edited ${formatDateTime(note.updatedAt)}` : ""}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center shrink-0 -mr-1.5">
                          <button type="button" onClick={() => setNoteModal({ note })} aria-label={`Edit note: ${short}`} title="Edit" className={iconButton}>
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button type="button" onClick={() => removeNote(note)} aria-label={`Delete note: ${short}`} title="Delete" className={dangerIconButton}>
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {noteModal && (
        <DiaryNoteModal note={noteModal.note} defaultDate={date} onClose={() => setNoteModal(null)} onSave={(input) => saveNote(noteModal.note, input)} />
      )}
      {eventModal && (
        <ScheduledEventModal event={eventModal.event} defaultDate={date} categories={categories} onClose={() => setEventModal(null)} onSave={(input) => saveEvent(eventModal.event, input)} />
      )}
    </div>
  );
}
