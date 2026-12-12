import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId, unauthorized } from "@/lib/auth";
import { createDiaryNote, parseNoteInput } from "@/lib/diary";
import { readJsonBody } from "@/lib/http";

// POST /api/diary/notes  { date, content, startTime?, endTime? }
export async function POST(req: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  const input = parseNoteInput(await readJsonBody(req).catch(() => null));
  if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 });
  return NextResponse.json({ note: await createDiaryNote(userId, input.value) }, { status: 201 });
}
