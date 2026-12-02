import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/http";
import bcrypt from "bcryptjs";
import { createSession } from "@/lib/auth";
import { clientIp, takeAttempt, tooManyAttempts } from "@/lib/rateLimit";
import { usersCollection } from "@/lib/users";

// Each window is 15 minutes. Per email, a wrong-password guesser is stopped after 10 tries.
// Per address, one machine is stopped after 50 tries, which covers guessing many accounts.
const WINDOW_SECONDS = 15 * 60;

// A real bcrypt hash of a random string. Compared against when the email is unknown, so an unknown email
// takes as long to answer as a wrong password and the response does not reveal which accounts exist.
const DUMMY_HASH = "$2a$12$CwTycUXWue0Thq9StjUM0uJ8.G8pm8lWJY0OwQW7I3dQK2mPkeUCS";

export async function POST(req: NextRequest) {
  const body = await readJsonBody(req).catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  }

  // Every attempt counts, successful or not, so a guesser cannot reset the count by logging in.
  const [byEmail, byIp] = await Promise.all([
    takeAttempt(`login:email:${email}`, 10, WINDOW_SECONDS),
    takeAttempt(`login:ip:${clientIp(req)}`, 50, WINDOW_SECONDS),
  ]);
  if (!byEmail.allowed || !byIp.allowed) {
    return tooManyAttempts(Math.max(byEmail.retryAfterSeconds, byIp.retryAfterSeconds));
  }

  const user = await (await usersCollection()).findOne({ email });
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  const token = await createSession(user._id.toHexString());
  // The phone app cannot use the cookie (it is a different origin), so it asks for the token itself and
  // sends it as "Authorization: Bearer". The website never asks, so its token never reaches page scripts.
  if (body?.includeToken === true) {
    return NextResponse.json({ ok: true, token });
  }
  return NextResponse.json({ ok: true });
}
