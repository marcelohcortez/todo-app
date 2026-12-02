import { NextRequest, NextResponse } from "next/server";
import { validateEnv } from "@/lib/env";
import { corsHeadersFor } from "@/lib/cors";

let envChecked = false;

export function proxy(request: NextRequest) {
  if (!envChecked) {
    try {
      validateEnv();
    } catch {
      // If env validation fails in production, the error is thrown and will be handled by Next.js.
      // In development it's a warning and we continue.
    } finally {
      envChecked = true;
    }
  }

  // Only the API is called cross-origin (by the phone app). Other origins get no CORS headers.
  const cors = request.nextUrl.pathname.startsWith("/api/")
    ? corsHeadersFor(request.headers.get("origin"))
    : null;

  // Answer the browser's preflight check for an allowed origin without running the route.
  if (cors && request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: cors });
  }

  const response = NextResponse.next();
  if (cors) {
    for (const [key, value] of Object.entries(cors)) response.headers.set(key, value);
  }
  // crypto.randomUUID() is the Edge-runtime-native Web Crypto API; Node's "crypto" module import is not supported here.
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  response.headers.set("x-request-id", requestId);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
