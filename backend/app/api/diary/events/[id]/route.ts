import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId, unauthorized } from "@/lib/auth";
import { deleteEvent, parseEventInput, toEvent, updateEvent } from "@/lib/diary";
import { readJsonBody } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };
const notFound = () => NextResponse.json({ error: "Event not found" }, { status: 404 });

// PATCH /api/diary/events/:id  (the whole event, as for POST)
export async function PATCH(req: NextRequest, { params }: Context) {
  const { id } = await params;
  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  const input = parseEventInput(await readJsonBody(req).catch(() => null));
  if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 });
  const updated = await updateEvent(userId, id, input.value);
  return updated ? NextResponse.json({ event: toEvent(updated) }) : notFound();
}

// DELETE /api/diary/events/:id
export async function DELETE(_req: NextRequest, { params }: Context) {
  const { id } = await params;
  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  return (await deleteEvent(userId, id)) ? NextResponse.json({ ok: true }) : notFound();
}
