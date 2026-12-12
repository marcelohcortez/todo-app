import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { createFakeDb, type FakeDb } from "./test-support/fakeDb";

const me = new ObjectId();
const other = new ObjectId();

let db: FakeDb;
vi.mock("./mongodb", () => ({ getDb: async () => db }));
vi.mock("./auth", () => ({ getCurrentUserId: async () => me.toHexString(), unauthorized: () => new Response(null, { status: 401 }) }));
vi.mock("./rateLimit", () => ({ takeAttempt: async () => ({ allowed: true }), clientIp: () => "test", tooManyAttempts: () => null }));

const { DELETE } = await import("../app/api/account/delete/route");

// The collection names here are the ones the rest of the code writes to.
const byUserId = [
  "tasks",
  "boards",
  "notes",
  "note_deletions",
  "notifications",
  "diary_notes",
  "diary_events",
  "diary_categories",
  "oauthTokens",
  "oauthCodes",
];

beforeEach(async () => {
  db = createFakeDb();
  db.seed("users", [{ _id: me, passwordHash: await bcrypt.hash("password", 4) }, { _id: other }]);
  for (const name of byUserId) db.seed(name, [{ _id: new ObjectId(), userId: me }, { _id: new ObjectId(), userId: other }]);
  db.seed("friendships", [{ _id: new ObjectId(), requesterId: other, recipientId: me }]);
  db.seed("shares", [{ _id: new ObjectId(), ownerId: other, friendId: me }]);
});

describe("account deletion", () => {
  it("removes everything belonging to the user and nothing else", async () => {
    const res = await DELETE(
      new NextRequest(`http://localhost/api/account/delete?userId=${me.toHexString()}`, {
        method: "DELETE",
        body: JSON.stringify({ password: "password" }),
      })
    );
    expect(res.status).toBe(200);
    for (const name of byUserId) {
      expect(await db.collection(name).countDocuments({ userId: me }), name).toBe(0);
      expect(await db.collection(name).countDocuments({ userId: other }), name).toBe(1);
    }
    for (const name of ["friendships", "shares"]) {
      expect(await db.collection(name).countDocuments({}), name).toBe(0);
    }
    expect(await db.collection("users").countDocuments({})).toBe(1);
  });
});
