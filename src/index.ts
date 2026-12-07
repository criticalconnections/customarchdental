import type { Env } from "./env";
import { renderGate } from "./gate";
import { handleInquiry } from "./inquiry";
import { json } from "./http";

const COOKIE_NAME = "ca_preview";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const GATE_PREFIX = "/__preview";
/** Paths that never require the preview password (crawler hints + assets the gate page itself needs). */
const ALWAYS_PUBLIC = new Set(["/robots.txt", "/favicon.svg", "/favicon.ico", "/assets/arch.svg"]);
const PUBLIC_PREFIXES = ["/assets/fonts/"];

function isPublicPath(pathname: string): boolean {
  return ALWAYS_PUBLIC.has(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

const encoder = new TextEncoder();

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    // 1. Host canonicalisation — customarchdental.com (+www) and www.customarch.dental
    //    permanently redirect to customarch.dental, preserving path and query.
    const redirect = hostRedirect(url, env);
    if (redirect) return redirect;

    const gateEnabled = isGateEnabled(env);

    // 2. Gate endpoints (login / logout).
    if (url.pathname.startsWith(GATE_PREFIX)) {
      return handleGateRoute(request, url, env, gateEnabled);
    }

    // 3. Enforce the preview password.
    if (gateEnabled && !isPublicPath(url.pathname)) {
      const authed = await hasValidSession(request, env);
      if (!authed) return unauthorized(request, url, env);
    }

    // 4. API routes.
    if (url.pathname === "/api/inquiry") {
      return finalize(await handleInquiry(request, url, env), gateEnabled);
    }
    if (url.pathname.startsWith("/api/")) {
      return finalize(json({ ok: false, error: "Not found" }, 404), gateEnabled);
    }

    // 5. Static assets from ./public.
    const asset = await env.ASSETS.fetch(request);
    return finalize(asset, gateEnabled);
  },
} satisfies ExportedHandler<Env>;

// ---------------------------------------------------------------------------
// Host redirects
// ---------------------------------------------------------------------------

function hostRedirect(url: URL, env: Env): Response | null {
  const canonical = (env.CANONICAL_HOST ?? "").trim().toLowerCase();
  if (!canonical) return null;

  const host = url.hostname.toLowerCase();
  if (host === canonical) return null;

  const redirectHosts = (env.REDIRECT_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (!redirectHosts.includes(host)) return null;

  const target = new URL(url.toString());
  target.protocol = "https:";
  target.hostname = canonical;
  target.port = "";
  return new Response(null, {
    status: 301,
    headers: { Location: target.toString(), "Cache-Control": "public, max-age=3600" },
  });
}

// ---------------------------------------------------------------------------
// Preview gate
// ---------------------------------------------------------------------------

function isGateEnabled(env: Env): boolean {
  return (env.PREVIEW_GATE ?? "on").trim().toLowerCase() !== "off";
}

async function handleGateRoute(
  request: Request,
  url: URL,
  env: Env,
  gateEnabled: boolean,
): Promise<Response> {
  const route = url.pathname.slice(GATE_PREFIX.length) || "/";

  if (route === "/login" && request.method === "POST") {
    if (!gateEnabled) return seeOther(new URL("/", url));
    if (!env.SITE_PASSWORD) return gatePage(url, { next: "/", status: 503, notice: NOT_CONFIGURED });

    const form = await request.formData().catch(() => null);
    const password = String(form?.get("password") ?? "");
    const next = safeNext(form?.get("next"));

    if (!password || !(await constantTimeEquals(password, env.SITE_PASSWORD))) {
      return gatePage(url, { next, status: 401, error: "That password didn't match. Try again." });
    }

    const cookie = await createSessionCookie(env, url);
    return seeOther(new URL(next, url), cookie);
  }

  if (route === "/logout") {
    return seeOther(new URL("/", url), clearSessionCookie(url));
  }

  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}

const NOT_CONFIGURED =
  "Preview access hasn't been configured yet. Set the SITE_PASSWORD secret on the Worker to enable it.";

function unauthorized(request: Request, url: URL, env: Env): Response {
  const accept = request.headers.get("Accept") ?? "";
  const wantsHtml =
    accept.includes("text/html") || request.headers.get("Sec-Fetch-Dest") === "document";

  if (!wantsHtml) {
    return new Response("Unauthorized", {
      status: 401,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
    });
  }

  const next = safeNext(url.pathname + url.search);
  return env.SITE_PASSWORD
    ? gatePage(url, { next, status: 401 })
    : gatePage(url, { next, status: 503, notice: NOT_CONFIGURED });
}

function gatePage(
  url: URL,
  opts: { next: string; status: number; error?: string; notice?: string },
): Response {
  const html = renderGate({ next: opts.next, error: opts.error, notice: opts.notice });
  const res = new Response(html, {
    status: opts.status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      Vary: "Cookie",
    },
  });
  applySecurityHeaders(res.headers, url);
  return res;
}

/** Only allow same-origin, non-gate paths as a post-login destination. */
function safeNext(value: unknown): string {
  const s = typeof value === "string" ? value : "";
  if (!s.startsWith("/") || s.startsWith("//") || s.startsWith("/\\")) return "/";
  if (s.startsWith(GATE_PREFIX)) return "/";
  return s;
}

function seeOther(location: URL, setCookie?: string): Response {
  const headers = new Headers({ Location: location.toString(), "Cache-Control": "no-store" });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(null, { status: 303, headers });
}

// ---------------------------------------------------------------------------
// Sessions — cookie is "<expiry>.<HMAC>" signed with SESSION_SECRET and bound to
// the current SITE_PASSWORD, so rotating either invalidates every session.
// ---------------------------------------------------------------------------

async function sessionKey(env: Env): Promise<CryptoKey> {
  const secret = env.SESSION_SECRET || `derived:${env.SITE_PASSWORD ?? ""}`;
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function sessionPayload(expiry: number, env: Env): Uint8Array {
  return encoder.encode(`v1.${expiry}.${env.SITE_PASSWORD ?? ""}`);
}

async function createSessionCookie(env: Env, url: URL): Promise<string> {
  const expiry = nowSeconds() + SESSION_TTL_SECONDS;
  const key = await sessionKey(env);
  const signature = await crypto.subtle.sign("HMAC", key, sessionPayload(expiry, env));
  const token = `${expiry}.${base64url(signature)}`;
  return `${COOKIE_NAME}=${token}; Max-Age=${SESSION_TTL_SECONDS}; ${cookieAttributes(url)}`;
}

function clearSessionCookie(url: URL): string {
  return `${COOKIE_NAME}=; Max-Age=0; ${cookieAttributes(url)}`;
}

function cookieAttributes(url: URL): string {
  const secure = url.protocol === "https:" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Lax${secure}`;
}

async function hasValidSession(request: Request, env: Env): Promise<boolean> {
  if (!env.SITE_PASSWORD) return false;
  const token = readCookie(request, COOKIE_NAME);
  if (!token) return false;

  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const expiry = Number(token.slice(0, dot));
  if (!Number.isInteger(expiry) || expiry <= nowSeconds()) return false;

  const signature = fromBase64url(token.slice(dot + 1));
  if (!signature) return false;

  const key = await sessionKey(env);
  return crypto.subtle.verify("HMAC", key, signature, sessionPayload(expiry, env));
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return null;
}

/** Compare two strings without leaking their length or content through timing. */
async function constantTimeEquals(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(ha, hb);
}

// ---------------------------------------------------------------------------
// Response helpers
// ---------------------------------------------------------------------------

function finalize(response: Response, gateEnabled: boolean): Response {
  let res = new Response(response.body, response);
  applySecurityHeaders(res.headers);

  const isHtml = (res.headers.get("Content-Type") ?? "").includes("text/html");
  if (isHtml && !gateEnabled) {
    // Elements marked data-preview-only (e.g. the "Sign out of preview" link)
    // only make sense while the gate is on.
    res = new HTMLRewriter()
      .on("[data-preview-only]", { element(el) { el.remove(); } })
      .transform(res);
  }

  if (gateEnabled) {
    // Nothing behind the gate should be indexed or cached by shared caches.
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    const type = res.headers.get("Content-Type") ?? "";
    res.headers.set(
      "Cache-Control",
      type.includes("text/html") ? "private, no-store" : "private, max-age=600",
    );
    res.headers.append("Vary", "Cookie");
  }
  return res;
}

function applySecurityHeaders(headers: Headers, url?: URL): void {
  headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self'",
      "img-src 'self' data:",
      "connect-src 'self'",
      "form-action 'self'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "upgrade-insecure-requests",
    ].join("; "),
  );
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  if (!url || url.protocol === "https:") {
    headers.set("Strict-Transport-Security", "max-age=31536000");
  }
}


function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

function base64url(buffer: ArrayBuffer): string {
  let binary = "";
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}
