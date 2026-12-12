// One function per backend route the app uses. Each returns the parsed answer and throws ApiError when the
// backend refuses. The screens call these and then reload what they show.
import { apiRequest } from "./api";
import { isNativeApp } from "./native";
import { setSessionToken } from "./session";
import type {
  AppNotification,
  Board,
  Connection,
  Diary,
  DiaryNote,
  ScheduledEvent,
  FriendState,
  Me,
  McpToken,
  NotePage,
  Note,
  Priority,
  SharedBoardPage,
  SharedByMePage,
  SharedNotePage,
  SharedTaskPage,
  ShareKind,
  Task,
  TaskPage,
  TaskStatus,
  UserSummary,
} from "./types";

// ---- session ----

export async function fetchMe(): Promise<Me> {
  return apiRequest<Me>("/api/auth/me");
}

/** Signs in. The phone app asks for the token back (it cannot use the cookie); the website does not. */
export async function login(email: string, password: string): Promise<{ token?: string }> {
  return apiRequest<{ token?: string }>("/api/auth/login", {
    json: { email, password, includeToken: isNativeApp() },
  });
}

export async function logout(): Promise<void> {
  await apiRequest("/api/auth/logout", { method: "POST" });
}

// ---- boards ----

export async function listBoards(): Promise<Board[]> {
  return (await apiRequest<{ boards: Board[] }>("/api/boards")).boards;
}

export async function createBoard(name: string): Promise<Board> {
  return (await apiRequest<{ board: Board }>("/api/boards", { json: { name } })).board;
}

export async function renameBoard(id: string, name: string): Promise<void> {
  await apiRequest(`/api/boards/${encodeURIComponent(id)}`, { method: "PATCH", json: { name } });
}

/** Removes a board. "delete" also deletes its tasks; "move" moves them to targetId first. */
export async function removeBoard(id: string, how: { action: "delete" } | { action: "move"; targetId: string }): Promise<void> {
  await apiRequest(`/api/boards/${encodeURIComponent(id)}`, { method: "DELETE", json: how });
}

// ---- tasks ----

export async function listTasks(params: {
  status: TaskStatus;
  boardId: string | "all";
  page: number;
  q: string;
}): Promise<TaskPage> {
  const query = new URLSearchParams({ status: params.status, page: String(params.page) });
  if (params.boardId !== "all") query.set("boardId", params.boardId);
  if (params.q.trim().length >= 3) query.set("q", params.q.trim());
  return apiRequest<TaskPage>(`/api/tasks?${query.toString()}`);
}

export async function createTask(input: { title: string; priority: Priority; boardId: string | null }): Promise<Task> {
  return (await apiRequest<{ task: Task }>("/api/tasks", { json: input })).task;
}

export type TaskPatch = Partial<{ title: string; priority: Priority; boardId: string | null; completed: boolean }>;

export async function updateTask(id: string, patch: TaskPatch): Promise<Task> {
  return (await apiRequest<{ task: Task }>(`/api/tasks/${encodeURIComponent(id)}`, { method: "PATCH", json: patch })).task;
}

export async function deleteTask(id: string): Promise<void> {
  await apiRequest(`/api/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ---- notes ----

export async function listNotes(params: { page: number; q: string }): Promise<NotePage> {
  const query = new URLSearchParams({ page: String(params.page) });
  if (params.q.trim().length >= 3) query.set("q", params.q.trim());
  return apiRequest<NotePage>(`/api/notes?${query.toString()}`);
}

export async function createNote(body: string): Promise<Note> {
  return (await apiRequest<{ note: Note }>("/api/notes", { json: { body } })).note;
}

export async function updateNote(id: string, body: string): Promise<Note> {
  return (await apiRequest<{ note: Note }>(`/api/notes/${encodeURIComponent(id)}`, { method: "PATCH", json: { body } })).note;
}

export async function deleteNote(id: string): Promise<void> {
  await apiRequest(`/api/notes/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ---- diary ----

export type DiaryNoteInput = Pick<DiaryNote, "date" | "content" | "startTime" | "endTime">;
export type ScheduledEventInput = Pick<
  ScheduledEvent,
  "title" | "date" | "time" | "endTime" | "comments" | "mapsLink" | "category" | "timeZone"
>;
/** The diary between two dates, or all of it. */
export async function fetchDiary(from?: string, to?: string): Promise<Diary> {
  return apiRequest<Diary>(from && to ? `/api/diary?from=${from}&to=${to}` : "/api/diary");
}

export async function createDiaryNote(input: DiaryNoteInput): Promise<void> {
  await apiRequest("/api/diary/notes", { json: input });
}

export async function updateDiaryNote(id: string, input: DiaryNoteInput): Promise<void> {
  await apiRequest(`/api/diary/notes/${encodeURIComponent(id)}`, { method: "PATCH", json: input });
}

export async function deleteDiaryNote(id: string): Promise<void> {
  await apiRequest(`/api/diary/notes/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function createEvent(input: ScheduledEventInput): Promise<void> {
  await apiRequest("/api/diary/events", { json: input });
}

export async function updateEvent(id: string, input: ScheduledEventInput): Promise<void> {
  await apiRequest(`/api/diary/events/${encodeURIComponent(id)}`, { method: "PATCH", json: input });
}

export async function deleteEvent(id: string): Promise<void> {
  await apiRequest(`/api/diary/events/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ---- sharing ----

export async function shareItem(input: { kind: ShareKind; itemId: string; friendId: string }): Promise<void> {
  await apiRequest("/api/shares", { json: input });
}

export async function unshare(shareId: string): Promise<void> {
  await apiRequest(`/api/shares/${encodeURIComponent(shareId)}`, { method: "DELETE" });
}

export async function sharedByMe(page: number): Promise<SharedByMePage> {
  return apiRequest<SharedByMePage>(`/api/shared/by-me?page=${page}`);
}

export async function sharedBoardsWithMe(page: number): Promise<SharedBoardPage> {
  return apiRequest<SharedBoardPage>(`/api/shared/with-me/boards?page=${page}`);
}

export async function sharedTasksWithMe(page: number): Promise<SharedTaskPage> {
  return apiRequest<SharedTaskPage>(`/api/shared/with-me/tasks?page=${page}`);
}

export async function sharedNotesWithMe(page: number): Promise<SharedNotePage> {
  return apiRequest<SharedNotePage>(`/api/shared/with-me/notes?page=${page}`);
}

export async function sharedBoardTasks(boardId: string, page: number): Promise<SharedTaskPage> {
  return apiRequest<SharedTaskPage>(`/api/shared/with-me/boards/${encodeURIComponent(boardId)}/tasks?page=${page}`);
}

// ---- friends ----

export async function fetchFriends(): Promise<FriendState> {
  return apiRequest<FriendState>("/api/friends");
}

/** Always answers the same way, whether or not the email has an account. */
export async function requestFriend(email: string): Promise<string> {
  const data = await apiRequest<{ message: string }>("/api/friends/requests", { json: { email } });
  return data.message;
}

export async function acceptFriend(friendshipId: string): Promise<void> {
  await apiRequest(`/api/friends/${encodeURIComponent(friendshipId)}`, { method: "PATCH", json: { action: "accept" } });
}

/** Declines or cancels a request, or ends a friendship. */
export async function removeFriendship(friendshipId: string): Promise<void> {
  await apiRequest(`/api/friends/${encodeURIComponent(friendshipId)}`, { method: "DELETE" });
}

// ---- notifications ----

export async function fetchNotifications(): Promise<{ notifications: AppNotification[]; unreadCount: number }> {
  return apiRequest("/api/notifications");
}

export async function markNotificationsRead(): Promise<void> {
  await apiRequest("/api/notifications/read", { method: "POST" });
}

// ---- settings ----

// Every other session is signed out by the server. The phone gets a new token back, so it stays signed in.
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const result = await apiRequest<{ token?: string }>("/api/account/password", {
    json: { currentPassword, newPassword, includeToken: isNativeApp() },
  });
  if (result.token) setSessionToken(result.token);
}

export async function fetchMcpTokens(): Promise<McpToken[]> {
  return (await apiRequest<{ tokens: McpToken[] }>("/api/mcp-token")).tokens;
}

/** Returns the plain token. It is shown once and never again. */
export async function createMcpToken(label: string): Promise<string> {
  return (await apiRequest<{ token: string }>("/api/mcp-token", { json: { label } })).token;
}

export async function revokeMcpToken(id: string): Promise<void> {
  await apiRequest(`/api/mcp-token/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function fetchConnections(): Promise<Connection[]> {
  return (await apiRequest<{ connections: Connection[] }>("/api/oauth/connections")).connections;
}

export async function disconnectApp(clientId: string): Promise<void> {
  await apiRequest(`/api/oauth/connections/${encodeURIComponent(clientId)}`, { method: "DELETE" });
}

export async function fetchUsers(): Promise<UserSummary[]> {
  return (await apiRequest<{ users: UserSummary[] }>("/api/users")).users;
}

export async function createUser(email: string, password: string): Promise<void> {
  await apiRequest("/api/users", { json: { email, password } });
}
