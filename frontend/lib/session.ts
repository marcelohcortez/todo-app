// The phone app keeps its sign-in token here and sends it as "Authorization: Bearer". The website does not
// use this: its session is an httpOnly cookie that the browser sends by itself.
const KEY = "kt_session_token_v1";

export function getSessionToken(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setSessionToken(token: string): void {
  try {
    window.localStorage.setItem(KEY, token);
  } catch {
    // Without storage the phone app asks for the password again the next time it opens.
  }
}

export function clearSessionToken(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
