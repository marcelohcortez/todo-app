import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ObjectId } from "mongodb";
import { getCurrentUserId, unauthorized } from "@/lib/auth";
import { readJsonBody } from "@/lib/http";
import { getDb } from "@/lib/mongodb";
import { takeAttempt, clientIp, tooManyAttempts } from "@/lib/rateLimit";
import { usersCollection } from "@/lib/users";

const MAX_ACCOUNT_DELETION_ATTEMPTS = 5;
const ACCOUNT_DELETION_WINDOW_SECONDS = 15 * 60; // 15 minutes

// DELETE /api/account/delete?userId=<your id>  { password }
// Permanently deletes the signed-in account and everything in it. The password is required, so a stolen
// session alone cannot destroy the account.
export async function DELETE(req: NextRequest) {
  // Rate limit: 5 attempts per 15 minutes per IP
  const result = await takeAttempt(
    `account-deletion:${clientIp(req)}`,
    MAX_ACCOUNT_DELETION_ATTEMPTS,
    ACCOUNT_DELETION_WINDOW_SECONDS
  );
  if (!result.allowed) {
    return tooManyAttempts(result.retryAfterSeconds);
  }

  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  const targetId = new URL(req.url).searchParams.get("userId");
  if (!targetId) {
    return NextResponse.json({ error: "userId query parameter is required" }, { status: 400 });
  }
  // Ownership check: user can only delete their own account
  if (userId !== targetId) {
    return NextResponse.json({ error: "You can only delete your own account" }, { status: 403 });
  }

  const body = await readJsonBody(req).catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";
  const users = await usersCollection();
  const user = await users.findOne({ _id: new ObjectId(userId) }, { projection: { passwordHash: 1 } });
  if (!user) return unauthorized();
  if (!password || !(await bcrypt.compare(password, user.passwordHash))) {
    return NextResponse.json({ error: "Your password is not correct" }, { status: 400 });
  }

  try {
    const db = await getDb();
    const userObj = new ObjectId(userId);

    // Everything the user owns or was given access through.
    await db.collection("tasks").deleteMany({ userId: userObj });
    await db.collection("boards").deleteMany({ userId: userObj });
    await db.collection("notes").deleteMany({ userId: userObj });
    await db.collection("note_deletions").deleteMany({ userId: userObj });
    await db.collection("notifications").deleteMany({ userId: userObj });
    await db.collection("friendships").deleteMany({
      $or: [{ requesterId: userObj }, { recipientId: userObj }],
    });
    await db.collection("shares").deleteMany({
      $or: [{ ownerId: userObj }, { friendId: userObj }],
    });
    // The diary.
    await db.collection("diary_notes").deleteMany({ userId: userObj });
    await db.collection("diary_events").deleteMany({ userId: userObj });
    await db.collection("diary_categories").deleteMany({ userId: userObj });
    // OAuth connections and their codes (the access tokens for claude.ai and similar apps).
    await db.collection("oauthTokens").deleteMany({ userId: userObj });
    await db.collection("oauthCodes").deleteMany({ userId: userObj });

    // The account itself last. Its sessions stop working at once, because getCurrentUserId needs the account.
    await users.deleteOne({ _id: userObj });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Account deletion failed:", err);
    return NextResponse.json(
      { error: "Failed to delete account. Please try again later." },
      { status: 500 }
    );
  }
}
