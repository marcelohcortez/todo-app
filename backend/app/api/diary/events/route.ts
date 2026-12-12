import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId, unauthorized } from "@/lib/auth";
import { createEvent, parseEventInput, toEvent } from "@/lib/diary";
import { readJsonBody } from "@/lib/http";

// POST /api/diary/events  { title, date, time, endTime?, comments?, mapsLink?, category, timeZone }
// A new category name is added to the user's categories.
export async function POST(req: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  const input = parseEventInput(await readJsonBody(req).catch(() => null));
  if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 });
  const created = await createEvent(userId, input.value);
  return NextResponse.json({ event: toEvent(created) }, { status: 201 });
}
