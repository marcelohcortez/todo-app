// The Diary: daily notes, scheduled events and event categories. All of it is private to its owner; nothing
// here is shared with friends. Dates and times are stored as the user typed them ("2026-12-12", "09:00"), so a
// note stays on its day wherever the user is. An event also keeps the time zone it was entered in, so an
// exported calendar file puts it at the right moment.
import { ObjectId } from "mongodb";
import type { Collection, Filter } from "mongodb";
import { getDb } from "./mongodb";
import { notifyChanged } from "./realtime";
import type { DiaryCategoryDoc, DiaryNote, DiaryNoteDoc, ScheduledEvent, ScheduledEventDoc } from "./types";

export const DEFAULT_CATEGORIES = ["Personal", "Work", "Health", "Finance", "Travel"];

const MAX_NOTE = 20000;
const MAX_TITLE = 200;
const MAX_COMMENTS = 5000;
const MAX_LINK = 2000;
const MAX_CATEGORY = 40;
const MAX_CUSTOM_CATEGORIES = 100;
// The most entries one request returns. A month view is far below this.
const LIST_LIMIT = 5000;

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  // Rejects dates that do not exist, such as 2026-02-30.
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function isTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || !value || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const optionalText = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

export interface NoteInput {
  date: string;
  content: string;
  startTime: string | null;
  endTime: string | null;
}

/** A free note has no times. A timed note has a start, and may have a later end. */
export function parseNoteInput(body: unknown): Parsed<NoteInput> {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!isDate(b.date)) return fail("Choose a valid date");
  const content = optionalText(b.content);
  if (!content || content.length > MAX_NOTE) return fail(`Note text is required (max ${MAX_NOTE} characters)`);
  const startTime = b.startTime || null;
  const endTime = b.endTime || null;
  if (startTime !== null && !isTime(startTime)) return fail("The start time is not valid");
  if (endTime !== null && !isTime(endTime)) return fail("The end time is not valid");
  if (endTime !== null && startTime === null) return fail("Add a start time, or remove the end time");
  if (startTime !== null && endTime !== null && endTime <= startTime) return fail("The end time must be after the start time");
  return { ok: true, value: { date: b.date, content, startTime, endTime } };
}

export interface EventInput {
  title: string;
  date: string;
  time: string;
  endTime: string | null;
  comments: string;
  mapsLink: string;
  category: string;
  timeZone: string;
}

export function cleanCategory(value: unknown): string | null {
  const name = optionalText(value).replace(/\s+/g, " ");
  return name && name.length <= MAX_CATEGORY ? name : null;
}

export function parseEventInput(body: unknown): Parsed<EventInput> {
  const b = (body ?? {}) as Record<string, unknown>;
  const title = optionalText(b.title);
  if (!title || title.length > MAX_TITLE) return fail(`A title is required (max ${MAX_TITLE} characters)`);
  if (!isDate(b.date)) return fail("Choose a valid date");
  if (!isTime(b.time)) return fail("Choose a valid start time");
  const endTime = b.endTime || null;
  if (endTime !== null && !isTime(endTime)) return fail("The end time is not valid");
  if (endTime !== null && endTime <= b.time) return fail("The end time must be after the start time");
  const comments = optionalText(b.comments);
  if (comments.length > MAX_COMMENTS) return fail(`Comments are limited to ${MAX_COMMENTS} characters`);
  const mapsLink = optionalText(b.mapsLink);
  // Only web links: the app renders this as a link, so "javascript:" and the like must never be stored.
  if (mapsLink && (mapsLink.length > MAX_LINK || !/^https?:\/\/\S+$/i.test(mapsLink))) {
    return fail("The maps link must be a web address starting with https://");
  }
  const category = cleanCategory(b.category);
  if (!category) return fail(`Choose a category (max ${MAX_CATEGORY} characters)`);
  const timeZone = isTimeZone(b.timeZone) ? b.timeZone : "UTC";
  return { ok: true, value: { title, date: b.date, time: b.time, endTime, comments, mapsLink, category, timeZone } };
}

export function toDiaryNote(d: DiaryNoteDoc): DiaryNote {
  return {
    id: d._id.toHexString(),
    date: d.date,
    content: d.content,
    startTime: d.startTime,
    endTime: d.endTime,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  };
}

export function toEvent(d: ScheduledEventDoc): ScheduledEvent {
  return {
    id: d._id.toHexString(),
    title: d.title,
    date: d.date,
    time: d.time,
    endTime: d.endTime,
    comments: d.comments,
    mapsLink: d.mapsLink,
    category: d.category,
    timeZone: d.timeZone,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  };
}

let indexReady = false;

async function collections() {
  const db = await getDb();
  const notes: Collection<DiaryNoteDoc> = db.collection<DiaryNoteDoc>("diary_notes");
  const events: Collection<ScheduledEventDoc> = db.collection<ScheduledEventDoc>("diary_events");
  const categories: Collection<DiaryCategoryDoc> = db.collection<DiaryCategoryDoc>("diary_categories");
  if (!indexReady) {
    await notes.createIndex({ userId: 1, date: 1 });
    await events.createIndex({ userId: 1, date: 1 });
    await categories.createIndex({ userId: 1, key: 1 }, { unique: true });
    indexReady = true;
  }
  return { notes, events, categories };
}

const owned = (userId: string, id: string) => ({ _id: new ObjectId(id), userId: new ObjectId(userId) });

function rangeFilter(userId: string, from?: string, to?: string) {
  const filter: Filter<{ userId: ObjectId; date: string }> = { userId: new ObjectId(userId) };
  if (from || to) filter.date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  return filter;
}

/** The notes and events between two dates (both included), or all of them. */
export async function listDiary(userId: string, from?: string, to?: string) {
  const { notes, events } = await collections();
  const filter = rangeFilter(userId, from, to);
  const [noteDocs, eventDocs] = await Promise.all([
    notes.find(filter as Filter<DiaryNoteDoc>).sort({ date: 1 }).limit(LIST_LIMIT).toArray(),
    events.find(filter as Filter<ScheduledEventDoc>).sort({ date: 1 }).limit(LIST_LIMIT).toArray(),
  ]);
  return { notes: noteDocs.map(toDiaryNote), events: eventDocs.map(toEvent) };
}

export async function createDiaryNote(userId: string, input: NoteInput): Promise<DiaryNote> {
  const now = new Date();
  const doc: DiaryNoteDoc = { _id: new ObjectId(), userId: new ObjectId(userId), ...input, createdAt: now, updatedAt: now };
  await (await collections()).notes.insertOne(doc);
  await notifyChanged(userId);
  return toDiaryNote(doc);
}

export async function updateDiaryNote(userId: string, id: string, input: NoteInput): Promise<DiaryNote | null> {
  if (!ObjectId.isValid(id)) return null;
  const doc = await (await collections()).notes.findOneAndUpdate(
    owned(userId, id),
    { $set: { ...input, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!doc) return null;
  await notifyChanged(userId);
  return toDiaryNote(doc);
}

export async function deleteDiaryNote(userId: string, id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const { deletedCount } = await (await collections()).notes.deleteOne(owned(userId, id));
  if (!deletedCount) return false;
  await notifyChanged(userId);
  return true;
}

export async function listCategories(userId: string): Promise<string[]> {
  const { categories } = await collections();
  const custom = await categories.find({ userId: new ObjectId(userId) }).sort({ createdAt: 1 }).toArray();
  return [...DEFAULT_CATEGORIES, ...custom.map((c) => c.name)];
}

/**
 * Makes sure a category exists, ignoring case, and returns its stored spelling. Null when the user already
 * has the maximum number of categories.
 */
export async function ensureCategory(userId: string, name: string): Promise<string | null> {
  const existing = await listCategories(userId);
  const key = name.toLowerCase();
  const match = existing.find((c) => c.toLowerCase() === key);
  if (match) return match;
  if (existing.length - DEFAULT_CATEGORIES.length >= MAX_CUSTOM_CATEGORIES) return null;
  const { categories } = await collections();
  await categories.updateOne(
    { userId: new ObjectId(userId), key },
    { $setOnInsert: { _id: new ObjectId(), name, createdAt: new Date() } },
    { upsert: true }
  );
  await notifyChanged(userId);
  return name;
}

export async function getEventDoc(userId: string, id: string): Promise<ScheduledEventDoc | null> {
  if (!ObjectId.isValid(id)) return null;
  return (await collections()).events.findOne(owned(userId, id));
}

export async function createEvent(userId: string, input: EventInput): Promise<ScheduledEventDoc> {
  const category = (await ensureCategory(userId, input.category)) ?? DEFAULT_CATEGORIES[0];
  const now = new Date();
  const doc: ScheduledEventDoc = {
    _id: new ObjectId(),
    userId: new ObjectId(userId),
    ...input,
    category,
    createdAt: now,
    updatedAt: now,
  };
  await (await collections()).events.insertOne(doc);
  await notifyChanged(userId);
  return doc;
}

export async function updateEvent(userId: string, id: string, input: EventInput): Promise<ScheduledEventDoc | null> {
  if (!(await getEventDoc(userId, id))) return null;
  const category = (await ensureCategory(userId, input.category)) ?? DEFAULT_CATEGORIES[0];
  const doc = await (await collections()).events.findOneAndUpdate(
    owned(userId, id),
    { $set: { ...input, category, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (doc) await notifyChanged(userId);
  return doc;
}

export async function deleteEvent(userId: string, id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const { deletedCount } = await (await collections()).events.deleteOne(owned(userId, id));
  if (!deletedCount) return false;
  await notifyChanged(userId);
  return true;
}
