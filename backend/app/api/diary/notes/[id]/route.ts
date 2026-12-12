import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId, unauthorized } from "@/lib/auth";
import { deleteDiaryNote, parseNoteInput, updateDiaryNote } from "@/lib/diary";
import { readJsonBody } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };
const notFound = () => NextResponse.json({ error: "Note not found" }, { status: 404 });

// PATCH /api/diary/notes/:id  { date, content, startTime?, endTime? }  (the whole note)
export async function PATCH(req: NextRequest, { params }: Context) {
  const { id } = await params;
  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  const input = parseNoteInput(await readJsonBody(req).catch(() => null));
  if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 });
  const note = await updateDiaryNote(userId, id, input.value);
  return note ? NextResponse.json({ note }) : notFound();
}

// DELETE /api/diary/notes/:id
export async function DELETE(_req: NextRequest, { params }: Context) {
  const { id } = await params;
  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  return (await deleteDiaryNote(userId, id)) ? NextResponse.json({ ok: true }) : notFound();
}
