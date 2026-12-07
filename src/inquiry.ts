import type { Env } from "./env";
import { json } from "./http";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ORG_TYPES = new Set(["dso", "clinic", "lab", "other"]);

/**
 * POST /api/inquiry — contact form handler.
 * Delivers through Resend when RESEND_API_KEY and INQUIRY_TO are set; otherwise
 * tells the visitor delivery isn't configured so leads are never silently dropped.
 */
export async function handleInquiry(request: Request, url: URL, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return json({ ok: false, error: "Method not allowed" }, 405, { Allow: "POST" });
  }

  // Same-origin only.
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) {
    return json({ ok: false, error: "Forbidden" }, 403);
  }

  const data = await readBody(request);
  if (!data) return json({ ok: false, error: "Couldn't read the form." }, 400);

  // Honeypot: bots fill every field; humans never see this one.
  if (field(data, "website", 200)) return json({ ok: true });

  const name = field(data, "name", 120);
  const email = field(data, "email", 200);
  const organization = field(data, "organization", 160);
  const orgTypeRaw = field(data, "orgType", 40).toLowerCase();
  const orgType = ORG_TYPES.has(orgTypeRaw) ? orgTypeRaw : "other";
  const message = field(data, "message", 4000);

  if (!name || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: "Please add your name and a valid email address." }, 400);
  }

  if (!env.RESEND_API_KEY || !env.INQUIRY_TO) {
    return json(
      {
        ok: false,
        error:
          "Inquiry delivery isn't set up yet. Please email hello@customarch.dental and we'll get right back to you.",
      },
      503,
    );
  }

  const labels: Record<string, string> = {
    dso: "DSO / group practice",
    clinic: "Clinic / private practice",
    lab: "Dental laboratory",
    other: "Other",
  };
  const text = [
    `Name:         ${name}`,
    `Email:        ${email}`,
    `Organization: ${organization || "—"}`,
    `Type:         ${labels[orgType]}`,
    "",
    "Message:",
    message || "(none)",
  ].join("\n");

  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.INQUIRY_FROM ?? "Custom Arch Dental <inquiries@customarch.dental>",
      to: [env.INQUIRY_TO],
      reply_to: email,
      subject: `New full-arch inquiry — ${name}${organization ? ` (${organization})` : ""}`,
      text,
    }),
  }).catch(() => null);

  if (!sent || !sent.ok) {
    return json(
      { ok: false, error: "We couldn't send your message right now. Please email hello@customarch.dental." },
      502,
    );
  }

  return json({ ok: true });
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const type = request.headers.get("Content-Type") ?? "";
  try {
    if (type.includes("application/json")) {
      const parsed: unknown = await request.json();
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
    }
    const form = await request.formData();
    const out: Record<string, unknown> = {};
    form.forEach((value, key) => {
      out[key] = typeof value === "string" ? value : "";
    });
    return out;
  } catch {
    return null;
  }
}

function field(data: Record<string, unknown>, key: string, max: number): string {
  const value = data[key];
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
