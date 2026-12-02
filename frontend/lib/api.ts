import { apiBase } from "./native";
import { getSessionToken } from "./session";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

/** The app registers a handler so that any "not signed in" answer returns it to the sign-in screen. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

export function authHeaders(): Record<string, string> {
  const token = getSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function apiUrl(path: string): string {
  return `${apiBase()}${path}`;
}

type RequestOptions = {
  method?: string;
  /** A JSON body. Sets the Content-Type header. */
  json?: unknown;
};

/** Calls the JSON API. Throws ApiError with the server's message when the answer is not OK. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { ...authHeaders() };
  let body: string | undefined;
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  }
  const method = options.method ?? (body === undefined ? "GET" : "POST");

  const res = await fetch(apiUrl(path), { method, headers, body, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== "/api/auth/login") onUnauthorized?.();
    const message = typeof data?.error === "string" ? data.error : "Something went wrong";
    throw new ApiError(res.status, message);
  }
  return data as T;
}

/** A readable message for anything a failed request throws. */
export function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) return "Could not reach the server. Check your connection.";
  return "Something went wrong";
}
