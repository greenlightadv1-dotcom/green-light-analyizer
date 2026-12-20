import type { NextConfig } from "next";

/**
 * Security headers.
 *
 * Everything third-party this product talks to — Resend, NVIDIA, the Google
 * and Meta APIs, WHOIS, Safe Browsing — is called from the server, where CSP
 * does not apply. The browser only ever talks to this origin and to Supabase
 * (auth and realtime), which is what `connect-src` below reflects.
 */

// Supabase is reached directly from the browser with the anon key. The
// wildcard covers the hosted project; the env-derived origin is appended so a
// self-hosted or custom-domain deployment keeps working. Evaluated when the
// config is loaded, so a changed URL needs a redeploy — the same rule that
// already applies to every other server env var in this project.
function supabaseOrigins(): string[] {
  const origins = ["https://*.supabase.co", "wss://*.supabase.co"];
  const configured = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (configured) {
    try {
      const { origin, host } = new URL(configured);
      if (!host.endsWith(".supabase.co")) {
        origins.push(origin, `wss://${host}`);
      }
    } catch {
      // A malformed URL is already fatal elsewhere; don't fail the build here.
    }
  }
  return origins;
}

/**
 * `script-src` carries 'unsafe-inline' because Next.js streams its RSC payload
 * through inline scripts, and this app adds two more of its own (the theme and
 * locale no-flash scripts, which must run before first paint). Locking that
 * down means per-request nonces threaded through proxy.ts — worth doing, but
 * it touches auth-critical routing, so it is a deliberate follow-up rather
 * than something to slip in alongside a header change.
 *
 * `img-src` allows any https host because a creator's avatar is an arbitrary
 * URL they supply. There is no allowlist that could cover it.
 *
 * The directives that still do real work regardless: frame-ancestors stops
 * clickjacking, form-action stops an injected form posting credentials
 * off-origin, connect-src stops exfiltration to an attacker's endpoint, and
 * base-uri stops a base-tag rewrite of every relative URL on the page.
 *
 * `'wasm-unsafe-eval'` lets the browser compile WebAssembly, which the
 * analyzer's screenshot reader needs (lib/ocr/read-image.ts). It allows
 * WebAssembly only: JavaScript eval and new Function stay blocked, and the
 * .wasm file itself is still loaded from this origin under connect-src.
 */
function contentSecurityPolicy(): string {
  const connect = ["'self'", ...supabaseOrigins(), "https://challenges.cloudflare.com"].join(" ");

  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://challenges.cloudflare.com",
    "frame-src https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src ${connect}`,
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

// Camera and microphone: this site only, never a frame or third party, and
// the browser still asks the person before either starts. The camera used to
// be allowed on the capture pages alone, but Next.js navigates client-side:
// a document first loaded at /login or /get-started kept its camera ban after
// moving to /apply or /verification, so identity capture failed there.
const PERMISSIONS_POLICY = "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()";

const nextConfig: NextConfig = {
  // Next advertises itself in an X-Powered-By header on every response. It
  // tells an attacker which framework and therefore which CVE list to work
  // from, and buys nothing in return.
  poweredByHeader: false,

  // The analyzer's screenshot reader (lib/ocr/read-image.ts) runs ONNX Runtime
  // Web. Its default entry is the WebGPU build, which loads a 23 MB runtime;
  // the plain WebAssembly build loads 12 MB and is all the reader uses. Aliased
  // here so ppu-paddle-ocr and our own code import the same instance.
  turbopack: {
    resolveAlias: {
      "onnxruntime-web": "./node_modules/onnxruntime-web/dist/ort.wasm.bundle.min.mjs",
    },
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy() },
          // `preload` is on now that greenlightadvs.com is the settled domain.
          //
          // Two things this commits to, because removal from the browser-baked
          // list takes months rather than a redeploy:
          //   - every greenlightadvs.com subdomain must serve valid HTTPS, not
          //     just the apex. A subdomain added later without a certificate
          //     becomes unreachable rather than merely insecure. Mail hosts
          //     (analyze.greenlightadvs.com and the Resend records) are fine —
          //     HSTS governs browsers, not SMTP.
          //   - plain http:// on the domain stops being reachable at all in
          //     any browser that has the entry, which is the point.
          //
          // The header alone does not enrol the domain; it makes it eligible.
          // Submit it at https://hstspreload.org once DNS is live.
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Redundant with frame-ancestors for modern browsers, kept for old ones.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Same-origin only, never an embedded or third-party frame:
          //   - microphone: G's voice input and the opt-in "Hey G" phrase
          //     (getUserMedia / Web Speech), started only by the person.
          //   - camera: Live Camera Capture of identity images
          //     (docs/CREATOR_KYC_SPEC.md), started only by the person.
          // Everything else is denied rather than inherited by a future script.
          {
            key: "Permissions-Policy",
            value: PERMISSIONS_POLICY,
          },
          { key: "X-DNS-Prefetch-Control", value: "on" },
        ],
      },
    ];
  },
};

export default nextConfig;
