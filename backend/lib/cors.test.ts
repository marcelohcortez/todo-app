import { describe, expect, it } from "vitest";
import { allowedOrigins, corsHeadersFor } from "./cors";

describe("corsHeadersFor", () => {
  const allowed = ["capacitor://localhost", "https://localhost"];

  it("answers an allowed app origin with that origin, never a wildcard", () => {
    const headers = corsHeadersFor("https://localhost", allowed);
    expect(headers?.["Access-Control-Allow-Origin"]).toBe("https://localhost");
    expect(headers?.["Access-Control-Allow-Headers"]).toContain("Authorization");
    expect(headers?.["Vary"]).toBe("Origin");
  });

  it("gives no headers to an origin that is not allowed", () => {
    expect(corsHeadersFor("https://evil.example", allowed)).toBeNull();
  });

  it("gives no headers when there is no Origin header (same-site requests)", () => {
    expect(corsHeadersFor(null, allowed)).toBeNull();
  });
});

describe("allowedOrigins", () => {
  it("always includes the phone app origins", () => {
    const origins = allowedOrigins();
    expect(origins).toContain("capacitor://localhost");
    expect(origins).toContain("https://localhost");
  });

  it("adds CORS_ALLOWED_ORIGINS, trimming spaces and trailing slashes", () => {
    const before = process.env.CORS_ALLOWED_ORIGINS;
    process.env.CORS_ALLOWED_ORIGINS = " https://example.test/ , https://other.test ";
    try {
      expect(allowedOrigins()).toEqual(expect.arrayContaining(["https://example.test", "https://other.test"]));
    } finally {
      process.env.CORS_ALLOWED_ORIGINS = before;
    }
  });
});
