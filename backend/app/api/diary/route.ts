import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId, unauthorized } from "@/lib/auth";
import { isDate, listCategories, listDiary } from "@/lib/diary";

// GET /api/diary?from=YYYY-MM-DD&to=YYYY-MM-DD  -> the notes and events in that range, and the event
// categories. Without from and to, everything is returned (used to export all events).
export async function GET(req: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  const from = req.nextUrl.searchParams.get("from") ?? undefined;
  const to = req.nextUrl.searchParams.get("to") ?? undefined;
  if ((from && !isDate(from)) || (to && !isDate(to))) {
    return NextResponse.json({ error: "from and to must be dates (YYYY-MM-DD)" }, { status: 400 });
  }
  const [diary, categories] = await Promise.all([listDiary(userId, from, to), listCategories(userId)]);
  return NextResponse.json({ ...diary, categories });
}
