// Shapes returned by the backend API (backend/lib/*.ts). Keep these in step with it.

export type Priority = "high" | "medium" | "normal";
export type TaskStatus = "active" | "done" | "all";
export type ShareKind = "board" | "task" | "note";

export interface Board {
  id: string;
  name: string;
  createdAt: string;
  taskCount: number;
  activeCount: number;
  doneCount: number;
}

export interface Task {
  id: string;
  title: string;
  priority: Priority;
  boardId: string | null;
  completed: boolean;
  createdAt: string;
  completedAt: string | null;
  updatedAt: string;
}

/** A task shared with the signed-in user, which also says who owns it. */
export interface SharedTask extends Task {
  ownerEmail: string;
}

export interface Note {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface SharedNote extends Note {
  ownerEmail: string;
}

export interface SharedBoard {
  id: string;
  name: string;
  createdAt: string;
  ownerEmail: string;
}

export interface Page {
  total: number;
  page: number;
  pageCount: number;
}

export interface TaskPage extends Page {
  tasks: Task[];
}

export interface NotePage extends Page {
  notes: Note[];
}

export interface SharedBoardPage extends Page {
  boards: SharedBoard[];
}

export interface SharedTaskPage extends Page {
  tasks: SharedTask[];
}

export interface SharedNotePage extends Page {
  notes: SharedNote[];
}

export interface SharedByMeEntry {
  shareId: string;
  kind: ShareKind;
  itemId: string;
  name: string;
  friendEmail: string;
  createdAt: string;
}

export interface SharedByMePage extends Page {
  shares: SharedByMeEntry[];
}

export interface Friend {
  friendshipId: string;
  userId: string;
  email: string;
  createdAt: string;
}

export interface FriendState {
  friends: Friend[];
  incoming: Friend[];
  outgoing: Friend[];
}

export type NotificationType = "friend_request" | "friend_accepted" | "share";

export interface AppNotification {
  id: string;
  type: NotificationType;
  data: { fromUserId?: string; fromEmail?: string; kind?: ShareKind; itemId?: string };
  createdAt: string;
  read: boolean;
}

export interface McpToken {
  id: string;
  label: string;
  createdAt: string;
  expiresAt?: string;
}

export interface Connection {
  clientId: string;
  clientName: string;
  connectedAt: string;
  expiresAt: string;
}

export interface UserSummary {
  email: string;
  createdAt: string;
  isAdmin: boolean;
}

export interface Me {
  email: string;
  isAdmin: boolean;
}

// ---- diary ----

export interface DiaryNote {
  id: string;
  date: string; // YYYY-MM-DD
  content: string;
  startTime: string | null; // HH:mm, null for a free note
  endTime: string | null;
  createdAt: string;
  updatedAt: string;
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
  timeZone: string;
  createdAt: string;
  updatedAt: string;
}

export interface Diary {
  notes: DiaryNote[];
  events: ScheduledEvent[];
  categories: string[];
}
