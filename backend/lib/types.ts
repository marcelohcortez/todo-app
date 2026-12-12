import type { ObjectId } from "mongodb";

export const PRIORITIES = ["high", "medium", "normal"] as const;
export type Priority = (typeof PRIORITIES)[number];

// Lower number = shown first.
export const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, normal: 2 };

// Shape sent to the browser and to MCP clients.
export interface Task {
  id: string;
  title: string;
  priority: Priority;
  // Null when the task has no board (tasks added before boards existed).
  boardId: string | null;
  completed: boolean;
  createdAt: string;
  completedAt: string | null;
  updatedAt: string;
}

// Shape stored in MongoDB.
export interface TaskDoc {
  _id: ObjectId;
  userId: ObjectId;
  title: string;
  priority: Priority;
  boardId?: ObjectId | null;
  completed: boolean;
  createdAt: Date;
  completedAt: Date | null;
  updatedAt: Date;
}

// A board groups tasks, for example "Work" or "Home". The app filters tasks by board.
export interface Board {
  id: string;
  name: string;
  createdAt: string;
}

export interface BoardDoc {
  _id: ObjectId;
  userId: ObjectId;
  name: string;
  createdAt: Date;
}

// A token for an AI client. Only its hash is stored; the plain token is shown once, when it is created.
export interface McpTokenDoc {
  id: string;
  label: string;
  hash: string;
  createdAt: Date;
  expiresAt?: Date;
}

export interface UserDoc {
  _id: ObjectId;
  email: string;
  passwordHash: string;
  mcpTokens?: McpTokenDoc[];
  // The single token from before named tokens existed. Still accepted, and removable from Settings.
  mcpTokenHash?: string;
  // Unix seconds. Sessions issued before this moment are no longer accepted (set on password change).
  sessionsValidAfter?: number;
  createdAt: Date;
}

// Sessions ended by logout. Entries are removed once the token would have expired anyway.
export interface RevokedSessionDoc {
  _id: string; // the session token id (jti)
  expiresAt: Date;
}

// A note has no title and no priority. Its body is the text, typed or transcribed by voice.
export interface Note {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteDoc {
  _id: ObjectId;
  userId: ObjectId;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

// Written when a note is deleted. Holds no note content, only what the vault needs to remove it.
export interface NoteDeletionDoc {
  _id: ObjectId;
  userId: ObjectId;
  noteId: string;
  deletedAt: Date;
}

// A friend request, pending or accepted. There is at most one of these between any two users
// (found by checking both directions before inserting; see lib/friends.ts).
export interface FriendshipDoc {
  _id: ObjectId;
  requesterId: ObjectId;
  recipientId: ObjectId;
  status: "pending" | "accepted";
  createdAt: Date;
  respondedAt: Date | null;
}

export type NotificationType = "friend_request" | "friend_accepted" | "share";

export interface NotificationData {
  fromUserId?: string;
  fromEmail?: string;
  kind?: "board" | "task" | "note";
  itemId?: string;
}

// Powers the notifications bell. Never created on its own: always written alongside the
// notifyChanged() call for whatever triggered it, so the bell piggybacks on the existing realtime ping.
export interface NotificationDoc {
  _id: ObjectId;
  userId: ObjectId;
  type: NotificationType;
  data: NotificationData;
  createdAt: Date;
  readAt: Date | null;
}

// One board, task, or note shared from its owner to a friend. A board share covers all of that
// board's tasks, present and future; a task or note share covers just that one item.
export interface ShareDoc {
  _id: ObjectId;
  ownerId: ObjectId;
  friendId: ObjectId;
  kind: "board" | "task" | "note";
  itemId: ObjectId;
  createdAt: Date;
}

// ---- Diary ----

// A note on one day. startTime is null for a free note; a timed note may also have an endTime.
export interface DiaryNote {
  id: string;
  date: string; // YYYY-MM-DD
  content: string;
  startTime: string | null; // HH:mm
  endTime: string | null; // HH:mm
  createdAt: string;
  updatedAt: string;
}

export interface DiaryNoteDoc extends Omit<DiaryNote, "id" | "createdAt" | "updatedAt"> {
  _id: ObjectId;
  userId: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface ScheduledEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  endTime: string | null;
  comments: string;
  mapsLink: string;
  category: string;
  /** IANA zone the date and time were entered in, such as "Europe/Stockholm". */
  timeZone: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduledEventDoc extends Omit<ScheduledEvent, "id" | "createdAt" | "updatedAt"> {
  _id: ObjectId;
  userId: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

// An event category the user added. The built-in ones are not stored.
export interface DiaryCategoryDoc {
  _id: ObjectId;
  userId: ObjectId;
  name: string;
  key: string; // name in lower case, unique per user
  createdAt: Date;
}
