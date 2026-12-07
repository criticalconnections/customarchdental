/** Server-rendered password gate shown while PREVIEW_GATE is "on". */
import { MARK_SYMBOL } from "./brand.generated";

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
          <button type="submit">Enter</button>
        </div>
        ${error ? `<p id="error" class="error" role="alert">${escapeHtml(error)}</p>` : ""}
      </form>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#ffffff">
<title>Private preview · Custom Arch Dental</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/manrope-latin-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/inter-latin-var.woff2" as="font" type="font/woff2" crossorigin>
<style>
  @font-face{font-family:"Inter";font-style:normal;font-weight:400 600;font-display:swap;src:url("/assets/fonts/inter-latin-var.woff2") format("woff2")}
  @font-face{font-family:"Manrope";font-style:normal;font-weight:400 800;font-display:swap;src:url("/assets/fonts/manrope-latin-var.woff2") format("woff2")}
  :root{color-scheme:light;--navy:#00205b;--blue:#3870b8;--blue-100:#e6eef9;--text:#2a3758;--muted:#65718d;--line:rgba(0,32,91,.12);--line-strong:rgba(0,32,91,.26);--danger:#c0303d}
  *{box-sizing:border-box}
  a{text-decoration:none;color:inherit}
  html,body{height:100%}
  body{margin:0;background:#fff;color:var(--text);font:15px/1.6 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;display:grid;place-items:center;padding:24px;position:relative;overflow:hidden;
    background-image:radial-gradient(60rem 36rem at 50% -20%,rgba(56,112,184,.12),transparent 60%),radial-gradient(18px 18px at center,rgba(0,32,91,.10) 1px,transparent 1.5px);background-size:auto,32px 32px}
  body::after{content:"";position:absolute;right:-8vw;bottom:-10vw;width:clamp(420px,52vw,820px);aspect-ratio:376/283;background:var(--blue);opacity:.05;pointer-events:none;-webkit-mask:url("/assets/arch.svg") center/contain no-repeat;mask:url("/assets/arch.svg") center/contain no-repeat}
  main{width:100%;max-width:440px;position:relative}
  .brand{display:grid;justify-items:center;gap:14px;margin:0 auto 32px;color:var(--navy);width:fit-content}
  .brand svg{width:132px;height:auto;aspect-ratio:1044/283}
  .brand span{font:600 10.5px/1 Manrope,Inter,sans-serif;letter-spacing:.26em;text-transform:uppercase}
  .brand em{font-style:normal;color:var(--blue)}
  .card{background:#fff;border:1px solid var(--line);border-radius:24px;padding:34px;box-shadow:0 48px 90px -48px rgba(0,32,91,.35)}
  .eyebrow{display:inline-flex;align-items:center;gap:10px;font:600 11px/1 Manrope,Inter,sans-serif;letter-spacing:.22em;text-transform:uppercase;color:var(--blue);margin-bottom:16px}
  .eyebrow::before{content:"";width:16px;height:11px;background:var(--blue);-webkit-mask:url("/assets/arch.svg") center/contain no-repeat;mask:url("/assets/arch.svg") center/contain no-repeat}
  h1{font:600 26px/1.15 Manrope,Inter,sans-serif;letter-spacing:-.025em;color:var(--navy);margin:0 0 10px}
  p{margin:0;color:var(--muted)}
  form{margin-top:26px}
  label{display:block;font-size:12.5px;font-weight:500;color:var(--muted);margin-bottom:8px}
  .field{display:flex;gap:8px}
  input{flex:1;min-width:0;background:#fff;border:1px solid var(--line-strong);border-radius:999px;color:var(--navy);padding:12px 18px;font:inherit;outline:none;transition:border-color .15s,box-shadow .15s}
  input:focus{border-color:var(--blue);box-shadow:0 0 0 4px rgba(56,112,184,.16)}
  input[aria-invalid="true"]{border-color:var(--danger)}
  button{background:var(--navy);color:#fff;border:0;border-radius:999px;padding:0 22px;font:600 14px Manrope,Inter,sans-serif;cursor:pointer;white-space:nowrap;transition:transform .15s,background .15s;box-shadow:0 12px 28px -14px rgba(0,32,91,.55)}
  button:hover{background:#0b2f76;transform:translateY(-1px)}
  .error{margin-top:12px;color:var(--danger);font-size:13px}
  .notice{margin-top:24px;padding:14px 16px;border:1px dashed var(--line-strong);border-radius:14px;font-size:13px}
  footer{margin-top:22px;font-size:12px;color:var(--muted);text-align:center}
  @media (prefers-reduced-motion:no-preference){.card{animation:rise .5s cubic-bezier(.2,.7,.2,1) both}@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">${MARK_SYMBOL}</svg>
<main>
  <a class="brand" href="/" aria-label="Custom Arch Dental">
    <svg aria-hidden="true"><use href="#ca-mark"/></svg>
    <span>Custom <em>Arch</em> Dental</span>
  </a>
  <section class="card" aria-labelledby="title">
    <div class="eyebrow">Private preview</div>
    <h1 id="title">This site isn't public yet.</h1>
    <p>customarch.dental is in a password-protected preview while we finish the build. Enter the access password to continue.</p>
    ${body}
  </section>
  <footer>© ${year} Custom Arch Dental</footer>
</main>
</body>
</html>`;
}
