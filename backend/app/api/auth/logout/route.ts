import { NextResponse } from "next/server";
import { endCurrentSession } from "@/lib/auth";

// Ends this session on the server as well as in the browser, so a token copied from a phone stops working too.
export async function POST() {
  await endCurrentSession();
  return NextResponse.json({ ok: true });
}
