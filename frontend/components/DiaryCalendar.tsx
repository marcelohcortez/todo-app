"use client";

// The month calendar, in a small version beside the day and a full version with the events written out.
// Keyboard: arrows move by day and week, Home and End to the ends of the week, Page Up and Page Down by month
// (with Shift, by year). Only the selected day is in the tab order.
import { useEffect, useRef, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, addMonths, longDate, monthWeeks, MONTHS, parseIsoDate, toIsoDate, WEEKDAYS } from "@/lib/diary";
import { iconButton, linkButton, textMuted, textStrong } from "./diaryStyles";

export interface DayEntry {
  id: string;
  time: string | null;
  title: string;
}

interface DiaryCalendarProps {
  selected: string;
  compact: boolean;
  entries: Record<string, DayEntry[]>;
  noteCounts: Record<string, number>;
  onSelect: (date: string) => void;
  /** A day was clicked or confirmed with Enter or Space, as opposed to moved to with the arrows. */
  onOpen: (date: string) => void;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export function DiaryCalendar({ selected, compact, entries, noteCounts, onSelect, onOpen }: DiaryCalendarProps) {
  const date = parseIsoDate(selected);
  const year = date.getFullYear();
  const month = date.getMonth();
  const today = toIsoDate(new Date());
  const grid = useRef<HTMLDivElement>(null);
  const focusSelected = useRef(false);

  useEffect(() => {
    if (!focusSelected.current) return;
    focusSelected.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-date="${selected}"]`)?.focus();
  }, [selected]);

  function onKeyDown(e: KeyboardEvent) {
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(selected, -1),
      ArrowRight: () => addDays(selected, 1),
      ArrowUp: () => addDays(selected, -7),
      ArrowDown: () => addDays(selected, 7),
      Home: () => addDays(selected, -date.getDay()),
      End: () => addDays(selected, 6 - date.getDay()),
      PageUp: () => addMonths(selected, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(selected, e.shiftKey ? 12 : 1),
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    focusSelected.current = true;
    onSelect(move());
  }

  const years = Array.from({ length: 21 }, (_, i) => year - 10 + i);
  const selectClass = `min-h-[44px] md:min-h-[36px] rounded-lg bg-[#F7F8FC] dark:bg-[#0B0C10] border border-black/[0.45] dark:border-white/[0.35] px-1.5 text-base md:text-xs font-medium ${textStrong}`;

  const step = (label: string, months: number, Icon: typeof ChevronLeft) => (
    <button type="button" onClick={() => onSelect(addMonths(selected, months))} aria-label={label} title={label} className={iconButton}>
      <Icon className="w-4 h-4" aria-hidden="true" />
    </button>
  );
  const yearStep = (value: number, label: string) => (
    <button type="button" onClick={() => onSelect(addMonths(selected, (value - year) * 12))} aria-label={`${label}, ${value}`} className={`${linkButton} font-mono tabular-nums`}>
      {value < year ? `« ${value}` : `${value} »`}
    </button>
  );

  return (
    <div className={compact ? "space-y-2 p-3" : ""}>
      {/* Two groups, which sit on one line when there is room and on two when there is not. */}
      <div className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-1 ${compact ? "" : "px-3 py-3 border-b border-black/[0.06] dark:border-white/[0.06]"}`}>
        <div className="flex items-center gap-1">
          {step("Previous month", -1, ChevronLeft)}
          <select aria-label="Month" value={month} onChange={(e) => onSelect(addMonths(selected, Number(e.target.value) - month))} className={selectClass}>
            {MONTHS.map((name, index) => (
              <option key={name} value={index}>{name}</option>
            ))}
          </select>
          <select aria-label="Year" value={year} onChange={(e) => onSelect(addMonths(selected, (Number(e.target.value) - year) * 12))} className={selectClass}>
            {years.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          {step("Next month", 1, ChevronRight)}
        </div>
        <div className="flex items-center gap-1">
          {yearStep(year - 1, "Previous year")}
          <button type="button" onClick={() => onSelect(today)} className={linkButton}>Today</button>
          {yearStep(year + 1, "Next year")}
        </div>
      </div>

      <div ref={grid} role="grid" aria-label={`${MONTHS[month]} ${year}`} onKeyDown={onKeyDown}>
        <div role="row" className="grid grid-cols-7">
          {WEEKDAYS.map((name) => (
            <div key={name} role="columnheader" aria-label={name} className={`py-1.5 text-center text-[11px] font-medium ${textMuted}`}>
              {name.slice(0, 3)}
            </div>
          ))}
        </div>

        {monthWeeks(selected).map((week) => (
          <div key={week[0]} role="row" className={`grid grid-cols-7 ${compact ? "gap-0.5 mt-0.5" : "border-t border-black/[0.06] dark:border-white/[0.06]"}`}>
            {week.map((day) => {
              const inMonth = parseIsoDate(day).getMonth() === month;
              const isSelected = day === selected;
              const isToday = day === today;
              const list = entries[day] ?? [];
              const notes = noteCounts[day] ?? 0;
              const name = [longDate(day), list.length ? plural(list.length, "event") : "", notes ? plural(notes, "note") : ""]
                .filter(Boolean)
                .join(", ");
              const number = (
                <span
                  aria-hidden={compact ? undefined : true}
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs tabular-nums ${
                    isToday ? "ring-2 ring-[#6E54F7] dark:ring-[#8B74FF] font-bold" : ""
                  } ${inMonth ? "font-medium" : "font-normal italic"}`}
                >
                  {Number(day.slice(8))}
                </span>
              );

              return (
                <div key={day} role="gridcell" aria-selected={isSelected} className={`min-w-0 ${compact ? "" : "border-l first:border-l-0 border-black/[0.06] dark:border-white/[0.06]"}`}>
                  <button
                    type="button"
                    data-date={day}
                    tabIndex={isSelected ? 0 : -1}
                    aria-label={compact ? name : undefined}
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => onOpen(day)}
                    className={
                      compact
                        ? `w-full min-h-[44px] lg:min-h-[38px] rounded-lg flex flex-col items-center justify-center ${
                            isSelected
                              ? "bg-[#6E54F7] dark:bg-[#8B74FF] text-white dark:text-[#0B0C10]"
                              : `hover:bg-black/[0.05] dark:hover:bg-white/[0.06] ${inMonth ? textStrong : textMuted}`
                          }`
                        : `w-full h-full min-h-[72px] sm:min-h-[104px] p-1 sm:p-2 flex flex-col items-stretch justify-start gap-1 text-left ${
                            isSelected
                              ? "bg-[#6E54F7]/[0.1] dark:bg-[#8B74FF]/[0.16] shadow-[inset_0_0_0_2px_#6E54F7] dark:shadow-[inset_0_0_0_2px_#8B74FF]"
                              : "hover:bg-[#F7F8FC] dark:hover:bg-white/[0.03]"
                          } ${inMonth ? textStrong : textMuted}`
                    }
                  >
                    {!compact && <span className="sr-only">{`${name}. `}</span>}
                    <span className={compact ? "" : "flex items-center justify-between gap-1"}>
                      {number}
                      {!compact && notes > 0 && <span aria-hidden="true" className={`hidden sm:inline text-[10px] ${textMuted}`}>{plural(notes, "note")}</span>}
                    </span>

                    {compact ? (
                      // A dot for events and a short line for notes, so the two do not differ by colour alone.
                      <span className="flex h-1.5 items-center gap-0.5" aria-hidden="true">
                        {list.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                        {notes > 0 && <span className="h-0.5 w-2.5 rounded-full bg-current" />}
                      </span>
                    ) : (
                      <span className="block min-w-0 space-y-0.5">
                        {list.slice(0, 2).map((entry) => (
                          <span key={entry.id} className="block truncate text-[10px] sm:text-[11px] leading-tight font-medium text-[#4C32D6] dark:text-[#C4B8FF]">
                            {entry.time && <span className={`hidden sm:inline mr-1 font-mono tabular-nums ${textMuted}`}>{entry.time}</span>}
                            {entry.title}
                          </span>
                        ))}
                        {list.length > 2 && <span aria-hidden="true" className={`block text-[10px] ${textMuted}`}>+{list.length - 2} more</span>}
                        {notes > 0 && <span aria-hidden="true" className={`block sm:hidden text-[10px] ${textMuted}`}>{notes}n</span>}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
