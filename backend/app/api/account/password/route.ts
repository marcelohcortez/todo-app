import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/http";
import { ObjectId } from "mongodb";
import bcrypt from "bcryptjs";
import { createSession, getCurrentUserId, invalidateAllSessions, unauthorized } from "@/lib/auth";
import { revokeAccessTokensForUser } from "@/lib/oauth";
import { passwordProblem } from "@/lib/password";
import { takeAttempt, tooManyAttempts } from "@/lib/rateLimit";
import { usersCollection } from "@/lib/users";

// Up to 5 password checks per user in each 15-minute window. This stops guessing the current password.
const MAX_ATTEMPTS = 5;
const WINDOW_SECONDS = 15 * 60;

// POST /api/account/password  { currentPassword, newPassword, includeToken? }
// Changes the signed-in user's password. The current password must be given, so a stolen session alone is not enough.
// Every other session (every device, every connected app) is signed out. This browser gets a fresh session.
export async function POST(req: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  const body = await readJsonBody(req).catch(() => null);
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: "Enter your current password and a new one" }, { status: 400 });
  }

  // Counted before the password is checked, so every try uses up the budget, right or wrong.
  const attempt = await takeAttempt(`password:${userId}`, MAX_ATTEMPTS, WINDOW_SECONDS);
  if (!attempt.allowed) return tooManyAttempts(attempt.retryAfterSeconds);

  const users = await usersCollection();
  const user = await users.findOne({ _id: new ObjectId(userId) }, { projection: { passwordHash: 1 } });
  if (!user) return unauthorized();

  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    return NextResponse.json({ error: "Your current password is not correct" }, { status: 400 });
  }

  const problem = passwordProblem(newPassword);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    return NextResponse.json({ error: "The new password must be different from the current one" }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await users.updateOne({ _id: user._id }, { $set: { passwordHash } });

  // A stolen session or token must not outlive the password it was issued under.
  await invalidateAllSessions(userId);
  await revokeAccessTokensForUser(userId);

  const token = await createSession(userId);
  if (body?.includeToken === true) return NextResponse.json({ ok: true, token });
  return NextResponse.json({ ok: true });
}
