import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";
import { getDb } from "./mongodb";
import type { RevokedSessionDoc, UserDoc } from "./types";

const COOKIE_NAME = "session";
// One year. The cookie is re-issued on each login; after a year you log in again.
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
// Only HS256 is accepted. Pinning the algorithm stops a token that names another one from being trusted.
const ALGORITHMS = ["HS256"];
// Current key identifier (rotate by changing this value; old tokens with the previous key still verify).
const CURRENT_KEY_ID = process.env.AUTH_SECRET_KEY_ID ?? "v1";

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set and at least 32 characters long");
  }
  return new TextEncoder().encode(secret);
}

/** Keys that are allowed to verify tokens. Always includes the current key; optionally the previous key during rotation. */
export function allowedSecrets(): Array<{ id: string; key: Uint8Array }> {
  const current = { id: CURRENT_KEY_ID, key: secretKey() };
  // If AUTH_SECRET_PREV is set, it represents a rotated-out secret that still needs to verify existing tokens.
  const prevSecret = process.env.AUTH_SECRET_PREV;
  if (!prevSecret || prevSecret.length < 32) {
    return [current];
  }
  return [current, { id: "prev", key: new TextEncoder().encode(prevSecret) }];
}

/** Signs a session token for a user. The same token works as the session cookie or as a Bearer token. */
export async function issueSessionToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256", kid: CURRENT_KEY_ID })
    .setSubject(userId)
    .setIssuedAt()
    .setJti(randomUUID()) // one id per session, so a single session can be revoked at logout
    .setExpirationTime(Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS)
    .sign(secretKey());
}

export async function createSession(userId: string): Promise<string> {
  const token = await issueSessionToken(userId);
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "strict" : "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
  return token;
}

/** The token the caller sent: an "Authorization: Bearer" header (the phone app), or the session cookie. */
async function presentedToken(): Promise<string | null> {
  const bearer = (await headers()).get("authorization") ?? "";
  if (bearer.startsWith("Bearer ")) {
    const token = bearer.slice(7).trim();
    if (token) return token;
  }
  return (await cookies()).get(COOKIE_NAME)?.value ?? null;
}

/** Checks the signature with each allowed key. Returns the claims, or null if no key accepts the token. */
async function verifyToken(token: string): Promise<JWTPayload | null> {
  for (const { key } of allowedSecrets()) {
    try {
      const { payload } = await jwtVerify(token, key, { algorithms: ALGORITHMS });
      return payload;
    } catch {
      // Wrong key for this token, try the next one.
    }
  }
  return null;
}

let revocationIndexReady = false;

/**
 * Who is signed in, or null. A token counts only if its signature checks out, it has not been revoked by
 * logout, the account still exists, and it was not issued before the account's last password change.
 */
export async function getCurrentUserId(): Promise<string | null> {
  const token = await presentedToken();
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload || typeof payload.sub !== "string" || !ObjectId.isValid(payload.sub)) return null;

  const db = await getDb();
  const [user, revoked] = await Promise.all([
    db
      .collection<UserDoc>("users")
      .findOne({ _id: new ObjectId(payload.sub) }, { projection: { sessionsValidAfter: 1 } }),
    payload.jti ? db.collection<RevokedSessionDoc>("revokedSessions").findOne({ _id: payload.jti }) : null,
  ]);
  if (!user || revoked) return null;

  // sessionsValidAfter is whole seconds, so the session issued right after a password change is not rejected.
  if (user.sessionsValidAfter !== undefined && (payload.iat ?? 0) < user.sessionsValidAfter) return null;
  return payload.sub;
}

/** Ends the session the caller is using: the token is revoked on the server, and the cookie is cleared. */
export async function endCurrentSession(): Promise<void> {
  const token = await presentedToken();
  const payload = token ? await verifyToken(token) : null;
  if (payload?.jti && payload.exp) {
    const db = await getDb();
    const revoked = db.collection<RevokedSessionDoc>("revokedSessions");
    if (!revocationIndexReady) {
      // Revoked entries are removed once the token would have expired anyway.
      await revoked.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      revocationIndexReady = true;
    }
    await revoked
      .updateOne(
        { _id: payload.jti },
        { $setOnInsert: { expiresAt: new Date(payload.exp * 1000) } },
        { upsert: true }
      );
  }
  (await cookies()).delete(COOKIE_NAME);
}

/** Signs out every session of this account, on every device, from now on (used after a password change). */
export async function invalidateAllSessions(userId: string): Promise<void> {
  const db = await getDb();
  await db
    .collection<UserDoc>("users")
    .updateOne({ _id: new ObjectId(userId) }, { $set: { sessionsValidAfter: Math.floor(Date.now() / 1000) } });
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: "Not signed in" }, { status: 401 });
}
