"use client";

import { useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { messageOf } from "@/lib/api";
import { deviceTimeZone } from "@/lib/diary";
import type { DiaryNoteInput, ScheduledEventInput } from "@/lib/keeptrackApi";
import type { DiaryNote, ScheduledEvent } from "@/lib/types";
import MicButton from "./MicButton";
import { field, iconButton, label, linkButton, primaryButton, textBody, textStrong } from "./diaryStyles";

/**
 * A modal built on <dialog>, which keeps focus inside, makes the page behind it inert, and returns focus to
 * the button that opened it. Mounted only while open, so each opening starts with a fresh form.
 */
function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect, so close() runs while the dialog is still on the page and the browser can put focus back.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none md:inset-0 md:m-auto md:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl md:rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#111318] p-5 md:p-6 shadow-2xl backdrop:bg-black/50 dark:backdrop:bg-black/70 safe-bottom"
    >
      <div className="flex items-center justify-between gap-3 mb-5">
        <h2 id={titleId} className={`font-display text-lg font-semibold ${textStrong}`}>
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label="Close" className={`${iconButton} -mr-2`}>
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

/** Runs the save, keeping the typed text on screen with a message if it fails. */
function useSubmit(save: () => Promise<void>, onClose: () => void) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await save();
      onClose();
    } catch (err) {
      setError(messageOf(err));
      setSaving(false);
    }
  }

  return { saving, error, submit };
}

function FormFooter({ saving, error, submitLabel, onClose }: { saving: boolean; error: string | null; submitLabel: string; onClose: () => void }) {
  return (
    <>
      {error && (
        <p role="alert" className="text-sm font-medium text-[#B91C1C] dark:text-[#F87171]">
          {error}
        </p>
      )}
      <div className="flex items-center justify-end gap-2.5 pt-1">
        <button type="button" onClick={onClose} className={`min-h-[44px] md:min-h-[38px] px-4 rounded-xl text-sm font-medium ${textBody} hover:bg-black/[0.04] dark:hover:bg-white/[0.04]`}>
          Cancel
        </button>
        <button type="submit" disabled={saving} className={primaryButton}>
          {saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </>
  );
}

/** A text field with a microphone beside it. Speech is added after what is already there. */
function Dictation({
  target,
  value,
  maxLength,
  onChange,
  children,
}: {
  target: string;
  value: string;
  maxLength: number;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const spokenPrefix = useRef("");
  const [error, setError] = useState("");

  return (
    <>
      <div className="flex items-start gap-1">
        {children}
        <MicButton
          target={target}
          onStart={() => {
            spokenPrefix.current = value.trim() ? `${value.trimEnd()} ` : "";
          }}
          onResult={(text) => onChange((spokenPrefix.current + text).slice(0, maxLength))}
          onError={setError}
        />
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
          {error}
        </p>
      )}
    </>
  );
}

export function DiaryNoteModal({
  note,
  defaultDate,
  onClose,
  onSave,
}: {
  note: DiaryNote | null;
  defaultDate: string;
  onClose: () => void;
  onSave: (input: DiaryNoteInput) => Promise<void>;
}) {
  const [date, setDate] = useState(note?.date ?? defaultDate);
  const [content, setContent] = useState(note?.content ?? "");
  const [timed, setTimed] = useState(!!note?.startTime);
  // A new time is filled in with the time now, to record something as it happens. The end is left empty.
  const [startTime, setStartTime] = useState(() => note?.startTime ?? new Date().toTimeString().slice(0, 5));
  const [endTime, setEndTime] = useState(note?.endTime ?? "");

  const form = useSubmit(
    () => onSave({ date, content, startTime: timed ? startTime : null, endTime: timed && endTime ? endTime : null }),
    onClose
  );

  return (
    <Dialog title={note ? "Edit daily note" : "New daily note"} onClose={onClose}>
      <form onSubmit={form.submit} className="space-y-4">
        <div>
          <label htmlFor="diary-note-date" className={label}>Day</label>
          <input id="diary-note-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </div>

        <fieldset>
          <legend className={label}>Entry type</legend>
          <div className="flex flex-wrap gap-x-6">
            {[
              { value: false, text: "Free note" },
              { value: true, text: "At a specific time" },
            ].map((option) => (
              <label key={option.text} className={`min-h-[44px] md:min-h-[32px] inline-flex items-center gap-2 text-sm ${textStrong}`}>
                <input type="radio" name="diary-note-type" checked={timed === option.value} onChange={() => setTimed(option.value)} className="h-4 w-4 accent-[#6E54F7]" />
                {option.text}
              </label>
            ))}
          </div>
        </fieldset>

        {timed && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="diary-note-start" className={label}>Time</label>
              <input id="diary-note-start" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="diary-note-end" className={label}>Until (optional)</label>
              <input id="diary-note-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={field} />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="diary-note-content" className={label}>Note</label>
          <Dictation target="note" value={content} maxLength={20000} onChange={setContent}>
            <textarea
              id="diary-note-content"
              data-autofocus
              rows={5}
              required
              maxLength={20000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className={`${field} min-w-0 flex-1 py-2.5 leading-relaxed resize-y`}
            />
          </Dictation>
        </div>

        <FormFooter saving={form.saving} error={form.error} submitLabel={note ? "Save changes" : "Save daily note"} onClose={onClose} />
      </form>
    </Dialog>
  );
}

export function ScheduledEventModal({
  event,
  defaultDate,
  categories,
  onClose,
  onSave,
}: {
  event: ScheduledEvent | null;
  defaultDate: string;
  categories: string[];
  onClose: () => void;
  onSave: (input: ScheduledEventInput) => Promise<void>;
}) {
  const [title, setTitle] = useState(event?.title ?? "");
  const [date, setDate] = useState(event?.date ?? defaultDate);
  const [time, setTime] = useState(event?.time ?? "09:00");
  const [endTime, setEndTime] = useState(event ? (event.endTime ?? "") : "10:00");
  const [category, setCategory] = useState(event?.category ?? categories[0] ?? "Personal");
  // A new name is stored when the event is saved.
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const [mapsLink, setMapsLink] = useState(event?.mapsLink ?? "");
  const [comments, setComments] = useState(event?.comments ?? "");

  const form = useSubmit(
    () =>
      onSave({
        title,
        date,
        time,
        endTime: endTime || null,
        comments,
        mapsLink,
        category: newCategory ?? category,
        // The times on screen are this device's, so an edit records this device's zone.
        timeZone: deviceTimeZone(),
      }),
    onClose
  );

  const options = categories.includes(category) ? categories : [...categories, category];

  return (
    <Dialog title={event ? "Edit scheduled event" : "Schedule event"} onClose={onClose}>
      <form onSubmit={form.submit} className="space-y-4">
        <div>
          <label htmlFor="event-title" className={label}>Title</label>
          <Dictation target="title" value={title} maxLength={200} onChange={setTitle}>
            <input id="event-title" data-autofocus type="text" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={`${field} min-w-0 flex-1`} />
          </Dictation>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="event-date" className={label}>Date</label>
            <input id="event-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={field} />
          </div>
          <div>
            <label htmlFor="event-time" className={label}>Start time</label>
            <input id="event-time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={field} />
          </div>
          <div>
            <label htmlFor="event-end" className={label}>End time (optional)</label>
            <input id="event-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={field} />
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between gap-2">
            <label htmlFor="event-category" className={label}>
              {newCategory === null ? "Event category" : "New category name"}
            </label>
            <button type="button" onClick={() => setNewCategory(newCategory === null ? "" : null)} className={linkButton}>
              {newCategory === null ? "+ New category" : "Choose existing"}
            </button>
          </div>
          {newCategory === null ? (
            <select id="event-category" value={category} onChange={(e) => setCategory(e.target.value)} className={field}>
              {options.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          ) : (
            <input id="event-category" autoFocus type="text" required maxLength={40} value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className={field} />
          )}
        </div>

        <div>
          <label htmlFor="event-maps" className={label}>Maps link (optional)</label>
          <input id="event-maps" type="url" maxLength={2000} value={mapsLink} onChange={(e) => setMapsLink(e.target.value)} placeholder="https://maps.google.com/?q=..." className={field} />
        </div>

        <div>
          <label htmlFor="event-comments" className={label}>Comments (optional)</label>
          <Dictation target="comments" value={comments} maxLength={5000} onChange={setComments}>
            <textarea id="event-comments" rows={3} maxLength={5000} value={comments} onChange={(e) => setComments(e.target.value)} className={`${field} min-w-0 flex-1 py-2.5 resize-y`} />
          </Dictation>
        </div>

        <FormFooter saving={form.saving} error={form.error} submitLabel={event ? "Save changes" : "Schedule event"} onClose={onClose} />
      </form>
    </Dialog>
  );
}
