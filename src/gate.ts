/** Server-rendered password gate shown while PREVIEW_GATE is "on". */

export interface GateOptions {
  /** Path (with query) to return to after a successful login. */
  next: string;
  /** Validation error shown above the form. */
  error?: string;
  /** Replaces the form entirely (e.g. when the gate isn't configured). */
  notice?: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderGate({ next, error, notice }: GateOptions): string {
  const year = new Date().getUTCFullYear();
  const body = notice
    ? `<p class="notice" role="status">${escapeHtml(notice)}</p>`
    : `<form method="post" action="/__preview/login" autocomplete="off" novalidate>
        <input type="hidden" name="next" value="${escapeHtml(next)}">
        <label for="password">Access password</label>
        <div class="field">
          <input id="password" name="password" type="password" required autofocus
                 autocapitalize="off" spellcheck="false" placeholder="Enter password"
                 aria-invalid="${error ? "true" : "false"}" ${error ? 'aria-describedby="error"' : ""}>
          <button type="submit">Enter <span aria-hidden="true">→</span></button>
        </div>
        ${error ? `<p id="error" class="error" role="alert">${escapeHtml(error)}</p>` : ""}
      </form>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Private preview · CustomArch Dental</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/manrope-latin-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/inter-latin-var.woff2" as="font" type="font/woff2" crossorigin>
<style>
  @font-face{font-family:"Inter";font-style:normal;font-weight:400 600;font-display:swap;src:url("/assets/fonts/inter-latin-var.woff2") format("woff2")}
  @font-face{font-family:"Manrope";font-style:normal;font-weight:600 800;font-display:swap;src:url("/assets/fonts/manrope-latin-var.woff2") format("woff2")}
  :root{color-scheme:dark;--bg:#06090f;--surface:#0c1118;--line:rgba(255,255,255,.08);--text:#eaf0f7;--muted:#93a1b3;--accent:#3ee0ff;--accent-2:#7cf2c4;--danger:#ff7a8a}
  *{box-sizing:border-box}
  html,body{height:100%}
  body{margin:0;background:var(--bg);color:var(--text);font:15px/1.6 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;display:grid;place-items:center;padding:24px;
    background-image:radial-gradient(60rem 40rem at 50% -10%,rgba(62,224,255,.14),transparent 60%),linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:auto,48px 48px,48px 48px}
  main{width:100%;max-width:440px}
  .brand{display:flex;align-items:center;gap:12px;margin-bottom:28px;text-decoration:none;color:inherit}
  .brand svg{width:36px;height:36px}
  .brand strong{font:700 18px/1 Manrope,Inter,sans-serif;letter-spacing:-.01em}
  .brand strong span{color:var(--muted);font-weight:600}
  .card{background:linear-gradient(180deg,rgba(255,255,255,.03),rgba(255,255,255,0)) ,var(--surface);border:1px solid var(--line);border-radius:20px;padding:32px;box-shadow:0 30px 80px -30px rgba(0,0,0,.8)}
  .eyebrow{display:inline-flex;align-items:center;gap:8px;font:500 11px/1 ui-monospace,"SF Mono",Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);margin-bottom:14px}
  .eyebrow::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px rgba(62,224,255,.15)}
  h1{font:800 26px/1.15 Manrope,Inter,sans-serif;letter-spacing:-.02em;margin:0 0 10px}
  p{margin:0;color:var(--muted)}
  form{margin-top:24px}
  label{display:block;font-size:12px;font-weight:500;color:var(--muted);margin-bottom:8px;letter-spacing:.02em}
  .field{display:flex;gap:8px}
  input{flex:1;min-width:0;background:#070b12;border:1px solid var(--line);border-radius:12px;color:var(--text);padding:12px 14px;font:inherit;outline:none;transition:border-color .15s,box-shadow .15s}
  input:focus{border-color:rgba(62,224,255,.6);box-shadow:0 0 0 4px rgba(62,224,255,.12)}
  input[aria-invalid="true"]{border-color:rgba(255,122,138,.6)}
  button{background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#04121a;border:0;border-radius:12px;padding:0 18px;font:700 14px Manrope,Inter,sans-serif;cursor:pointer;white-space:nowrap;transition:transform .15s,filter .15s}
  button:hover{filter:brightness(1.05);transform:translateY(-1px)}
  .error{margin-top:12px;color:var(--danger);font-size:13px}
  .notice{margin-top:24px;padding:14px 16px;border:1px dashed rgba(255,255,255,.18);border-radius:12px;font-size:13px}
  footer{margin-top:22px;font-size:12px;color:var(--muted);text-align:center}
  @media (prefers-reduced-motion:no-preference){.card{animation:rise .5s cubic-bezier(.2,.7,.2,1) both}@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}}
</style>
</head>
<body>
<main>
  <a class="brand" href="/" aria-label="CustomArch Dental">
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M12 50V32c0-11 9-20 20-20s20 9 20 20v18" stroke="url(#g)" stroke-width="6" stroke-linecap="round"/><circle cx="12" cy="50" r="4.5" fill="#3ee0ff"/><circle cx="32" cy="14.5" r="4.5" fill="#7cf2c4"/><circle cx="52" cy="50" r="4.5" fill="#3ee0ff"/><defs><linearGradient id="g" x1="12" y1="50" x2="52" y2="12" gradientUnits="userSpaceOnUse"><stop stop-color="#3ee0ff"/><stop offset="1" stop-color="#7cf2c4"/></linearGradient></defs></svg>
    <strong>CustomArch<span>.dental</span></strong>
  </a>
  <section class="card" aria-labelledby="title">
    <div class="eyebrow">Private preview</div>
    <h1 id="title">This site isn't public yet.</h1>
    <p>customarch.dental is in a password-protected preview while we finish the build. Enter the access password to continue.</p>
    ${body}
  </section>
  <footer>© ${year} CustomArch Dental</footer>
</main>
</body>
</html>`;
}
