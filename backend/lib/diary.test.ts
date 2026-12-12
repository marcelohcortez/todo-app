import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId } from "mongodb";
import { createFakeDb, type FakeDb } from "./test-support/fakeDb";

let db: FakeDb;
vi.mock("./mongodb", () => ({ getDb: async () => db }));
vi.mock("./realtime", () => ({ notifyChanged: async () => {} }));

const diary = await import("./diary");

const alice = new ObjectId().toHexString();
const bob = new ObjectId().toHexString();

const event = {
  title: "Dentist",
  date: "2026-12-14",
  time: "09:00",
  endTime: "10:00",
  comments: "",
  mapsLink: "",
  category: "Health",
  timeZone: "Europe/Stockholm",
};
const note = { date: "2026-12-12", content: "mine", startTime: null, endTime: null };

beforeEach(() => {
  db = createFakeDb();
});

describe("diary input", () => {
  it("accepts a free note and a timed note", () => {
    expect(diary.parseNoteInput({ date: "2026-12-12", content: " hi " })).toEqual({
      ok: true,
      value: { date: "2026-12-12", content: "hi", startTime: null, endTime: null },
    });
    expect(diary.parseNoteInput({ date: "2026-12-12", content: "x", startTime: "09:00", endTime: "09:30" }).ok).toBe(true);
  });

  it("records a note at one moment, without an end time", () => {
    expect(diary.parseNoteInput({ date: "2026-12-12", content: "Took medicine", startTime: "14:37", endTime: null })).toEqual({
      ok: true,
      value: { date: "2026-12-12", content: "Took medicine", startTime: "14:37", endTime: null },
    });
  });

  it("refuses impossible dates and backwards time frames", () => {
    expect(diary.parseNoteInput({ date: "2026-02-30", content: "x" }).ok).toBe(false);
    expect(diary.parseNoteInput({ date: "2026-12-12", content: "x", endTime: "09:00" }).ok).toBe(false);
    expect(diary.parseEventInput({ ...event, endTime: "08:00" }).ok).toBe(false);
  });

  it("only stores web addresses as maps links", () => {
    expect(diary.parseEventInput({ ...event, mapsLink: "javascript:alert(1)" }).ok).toBe(false);
    expect(diary.parseEventInput({ ...event, mapsLink: "https://maps.google.com/?q=x" }).ok).toBe(true);
  });
});

describe("diary storage", () => {
  it("returns only the caller's entries inside the range", async () => {
    await diary.createDiaryNote(alice, { ...note, content: "in" });
    await diary.createDiaryNote(alice, { ...note, date: "2027-01-05", content: "later" });
    await diary.createDiaryNote(bob, { ...note, content: "other" });
    await diary.createEvent(alice, event);
    const result = await diary.listDiary(alice, "2026-12-01", "2026-12-31");
    expect(result.notes.map((n) => n.content)).toEqual(["in"]);
    expect(result.events.map((e) => e.title)).toEqual(["Dentist"]);
  });

  it("does not let another user change or delete an entry", async () => {
    const saved = await diary.createDiaryNote(alice, note);
    const id = (await diary.createEvent(alice, event))._id.toHexString();
    expect(await diary.updateDiaryNote(bob, saved.id, note)).toBeNull();
    expect(await diary.deleteDiaryNote(bob, saved.id)).toBe(false);
    expect(await diary.updateEvent(bob, id, event)).toBeNull();
    expect(await diary.deleteEvent(bob, id)).toBe(false);
    expect((await diary.listDiary(alice)).events).toHaveLength(1);
  });

  it("keeps one category per name, ignoring case, and keeps them per user", async () => {
    expect(await diary.ensureCategory(alice, "Gym")).toBe("Gym");
    expect(await diary.ensureCategory(alice, "gym")).toBe("Gym");
    expect(await diary.ensureCategory(alice, "health")).toBe("Health");
    expect(await diary.listCategories(alice)).toEqual([...diary.DEFAULT_CATEGORIES, "Gym"]);
    expect(await diary.listCategories(bob)).toEqual(diary.DEFAULT_CATEGORIES);
  });
});
