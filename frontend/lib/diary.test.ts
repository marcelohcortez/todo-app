import { describe, expect, it } from "vitest";
import { addMonths, buildIcs, monthWeeks, toUtcStamp } from "./diary";
import type { ScheduledEvent } from "./types";

const event: ScheduledEvent = {
  id: "abc",
  title: "Dentist; check-up, yearly",
  date: "2026-12-14",
  time: "09:00",
  endTime: null,
  comments: "Line one\nLine two",
  mapsLink: "",
  category: "Health",
  timeZone: "Europe/Stockholm",
  createdAt: "",
  updatedAt: "",
};

describe("diary dates", () => {
  it("shows whole weeks around a month", () => {
    const weeks = monthWeeks("2026-12-12");
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBe("2026-11-29");
    expect(weeks[4][6]).toBe("2027-01-02");
  });

  it("stays inside a shorter month", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2026-12-15", 12)).toBe("2027-12-15");
  });
});

describe("diary export", () => {
  it("converts the event's own zone to UTC, in winter and summer", () => {
    expect(toUtcStamp("2026-12-14", "09:00", "Europe/Stockholm")).toBe("20261214T080000Z");
    expect(toUtcStamp("2026-07-14", "09:00", "Europe/Stockholm")).toBe("20260714T070000Z");
  });

  it("escapes text in .ics files and gives an open-ended event one hour", () => {
    const ics = buildIcs([event], 0);
    expect(ics).toContain("SUMMARY:Dentist\\; check-up\\, yearly");
    expect(ics).toContain("DTEND:20261214T090000Z");
    expect(ics).toContain("Line one\\nLine two");
  });

});
