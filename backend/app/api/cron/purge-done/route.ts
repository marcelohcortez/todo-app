import { createHash, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { purgeExpiredDoneTasks } from "@/lib/tasks";

export const dynamic = "force-dynamic";

// Compares two secrets in constant time. Both are hashed first so the lengths match.
function sameSecret(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

// GET /api/cron/purge-done. Vercel Cron calls this daily. It deletes completed tasks older than the retention
// period for every user. Vercel sends CRON_SECRET as the bearer token, so nobody else can run it.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  if (!secret || !sameSecret(given, `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  const deleted = await purgeExpiredDoneTasks();
  return NextResponse.json({ deleted });
}
