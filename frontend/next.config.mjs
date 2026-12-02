// Two builds come out of this one codebase:
//   npm run build          the website on Vercel: a Next.js app. /api and /.well-known are forwarded to the
//                          backend by middleware.ts, so claude.ai and the browser share one domain.
//   npm run build:native   the phone app: a static export (out/) that Capacitor wraps. The phone calls the
//                          backend directly, so there is no middleware and no server rendering.
const native = process.env.NATIVE_BUILD === "1";

// Applied to every response of the website. Standard hardening against clickjacking, MIME-sniffing, and
// leaking the URL to third parties via Referer. The microphone is allowed for this site only, for voice input.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  ...(native
    ? { output: "export", images: { unoptimized: true }, trailingSlash: false }
    : {
        async headers() {
          return [{ source: "/:path*", headers: securityHeaders }];
        },
      }),
};

export default nextConfig;
