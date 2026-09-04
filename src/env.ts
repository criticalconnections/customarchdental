/** Bindings, vars and secrets available to the Worker. */
export interface Env {
  /** Static assets in ./public (see wrangler.jsonc). */
  ASSETS: Fetcher;

  // ---- vars (wrangler.jsonc) ----
  /** "on" (default) requires the preview password; "off" opens the site. */
  PREVIEW_GATE?: string;
  /** Host that every REDIRECT_HOSTS entry 301s to. */
  CANONICAL_HOST?: string;
  /** Comma-separated hostnames to redirect to CANONICAL_HOST. */
  REDIRECT_HOSTS?: string;

  // ---- secrets (`wrangler secret put`) ----
  /** Password visitors must enter while the gate is on. */
  SITE_PASSWORD?: string;
  /** HMAC key for the session cookie. Rotate to log everyone out. */
  SESSION_SECRET?: string;
  /** Optional: Resend API key for the contact form. */
  RESEND_API_KEY?: string;
  /** Optional: inbox that receives contact-form inquiries. */
  INQUIRY_TO?: string;
  /** Optional: sender for inquiry emails (must be a verified Resend domain). */
  INQUIRY_FROM?: string;
}
