// Which web origins may call the JSON API from a browser or a phone app that is not this website.
//
// The phone app is a Capacitor shell. Its pages are served from capacitor://localhost (iOS) or
// https://localhost (Android), and it sends its Bearer token cross-origin, so those origins need
// CORS headers. The website calls the API through its own domain and needs none of this.

const BUILT_IN_ORIGINS = ["capacitor://localhost", "https://localhost", "http://localhost"];

/** Origins allowed in addition to the built-in ones, from CORS_ALLOWED_ORIGINS (comma-separated). */
export function allowedOrigins(): string[] {
  const extra = (process.env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return [...BUILT_IN_ORIGINS, ...extra];
}

/** The CORS headers for a request from `origin`, or null when that origin is not allowed. */
export function corsHeadersFor(origin: string | null, allowed: string[] = allowedOrigins()): Record<string, string> | null {
  if (!origin || !allowed.includes(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}
