import { ObjectId } from "mongodb";
import { SignJWT } from "jose";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "./test-support/fakeDb";

// The request's cookie jar and headers, set by each test.
const request = { cookie: undefined as string | undefined, authorization: undefined as string | undefined };
const cookieJar: Record<string, string> = {};

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = name === "session" ? (request.cookie ?? cookieJar.session) : undefined;
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieJar[name] = value;
    },
    delete: (name: string) => {
      delete cookieJar[name];
    },
  }),
  headers: async () => ({
    get: (name: string) => (name === "authorization" ? (request.authorization ?? null) : null),
  }),
}));

const fakeDb = createFakeDb();
vi.mock("./mongodb", () => ({ getDb: async () => fakeDb }));

import {
  createSession,
  endCurrentSession,
  getCurrentUserId,
  invalidateAllSessions,
  issueSessionToken,
} from "./auth";

const SECRET = "0123456789012345678901234567890123456789";
let userId: string;

beforeAll(() => {
  process.env.AUTH_SECRET = SECRET;
  delete process.env.AUTH_SECRET_PREV;
});

beforeEach(async () => {
  for (const key of Object.keys(cookieJar)) delete cookieJar[key];
  request.cookie = undefined;
  request.authorization = undefined;
  await fakeDb.collection("users").deleteMany({});
  await fakeDb.collection("revokedSessions").deleteMany({});
  const id = new ObjectId();
  fakeDb.seed("users", [{ _id: id, email: "person@example.com", passwordHash: "x", createdAt: new Date() }]);
  userId = id.toHexString();
});

describe("getCurrentUserId", () => {
  it("accepts a valid session cookie", async () => {
    request.cookie = await issueSessionToken(userId);
    expect(await getCurrentUserId()).toBe(userId);
  });

  it("accepts a valid Bearer token (the phone app)", async () => {
    request.authorization = `Bearer ${await issueSessionToken(userId)}`;
    expect(await getCurrentUserId()).toBe(userId);
  });

  it("rejects a token signed with another key", async () => {
    const forged = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("a-completely-different-secret-value-0000"));
    request.cookie = forged;
    expect(await getCurrentUserId()).toBeNull();
  });

  it("rejects an unsigned token (alg none)", async () => {
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const body = Buffer.from(JSON.stringify({ sub: userId, iat: Math.floor(Date.now() / 1000) })).toString("base64url");
    request.cookie = `${header}.${body}.`;
    expect(await getCurrentUserId()).toBeNull();
  });

  it("rejects a token for an account that no longer exists", async () => {
    request.cookie = await issueSessionToken(userId);
    await fakeDb.collection("users").deleteMany({});
    expect(await getCurrentUserId()).toBeNull();
  });

  it("rejects an expired token", async () => {
    const expired = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(userId)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode(SECRET));
    request.cookie = expired;
    expect(await getCurrentUserId()).toBeNull();
  });
});

describe("logout", () => {
  it("revokes the session on the server, so a copied token stops working", async () => {
    const token = await createSession(userId);
    request.cookie = token;
    expect(await getCurrentUserId()).toBe(userId);

    await endCurrentSession();
    expect(cookieJar.session).toBeUndefined();

    // The same token, presented again (for example from a phone), is refused.
    request.cookie = token;
    expect(await getCurrentUserId()).toBeNull();
  });

  it("leaves other sessions of the same account working", async () => {
    const phone = await issueSessionToken(userId);
    const laptop = await issueSessionToken(userId);
    request.authorization = `Bearer ${laptop}`;
    await endCurrentSession();

    request.authorization = `Bearer ${phone}`;
    expect(await getCurrentUserId()).toBe(userId);
  });
});

describe("password change", () => {
  it("signs out every older session, and not the new one", async () => {
    const old = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(userId)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 60)
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    request.cookie = old;
    expect(await getCurrentUserId()).toBe(userId);

    await invalidateAllSessions(userId);
    expect(await getCurrentUserId()).toBeNull();

    // A session issued after the change works.
    request.cookie = await issueSessionToken(userId);
    expect(await getCurrentUserId()).toBe(userId);
  });
});
