# customarch.dental

Landing site for **Custom Arch Dental**, a technology-first full-arch dental laboratory serving DSOs, clinics, and partner labs.

The site is static HTML/CSS/JS served by a single **Cloudflare Worker** that also:

- password-protects the whole site while it's in preview (`PREVIEW_GATE`),
- 301-redirects `customarchdental.com`, `www.customarchdental.com`, and `www.customarch.dental` to `https://customarch.dental`,
- adds security headers (CSP, HSTS, no-index while gated),
- handles the contact form at `POST /api/inquiry`.

Deploys run from **GitHub Actions** on every push to `main`.

---

## Project layout

```
public/                  Static site (served by Workers Static Assets)
  index.html             Landing page
  404.html               Not-found page
  robots.txt             Disallow-all while in preview
  favicon.svg, og.png    Generated brand assets (see below)
  assets/styles.css      Styles
  assets/boot.js         Runs before first paint: marks JS available, decides whether the intro plays
  assets/app.js          Motion engine, scroll story, rail, nav, contact form
  assets/logo*.svg       Generated logo files (mark, lockup, white lockup, arch)
  assets/fonts/          Self-hosted Inter + Manrope (variable, latin subset)
src/
  index.ts               Worker: host redirects → preview gate → API → static assets
  gate.ts                Server-rendered password page
  inquiry.ts             Contact form → Resend (optional)
  brand.generated.ts     Logo <symbol> for server-rendered pages (generated)
  http.ts, env.ts        Helpers and binding types
scripts/
  brand.mjs              Single source of truth for the logo → all brand assets
  arch.mjs               Regenerates the sketches and workflow visuals in index.html
  drawings.mjs           The five hero sketches and the precision drawing (synthetic, or traced from a design file)
  mesh-sketch.mjs        Traces an STL into scripts/data/design.json (see "Sketching from a design file")
  lib/mesh.mjs           STL reader, software depth/normal raster, line extraction, plane sections
  lib/sketch.mjs         Tiny technical-sketch renderer (wobble, hatching, dimensions, callouts)
  lib/stroke.mjs         Tapered-stroke helper shared by both generators
  og.html                Template for the Open Graph image (public/og.png)
wrangler.jsonc           Worker config: assets, vars, custom domains
.github/workflows/       CI: typecheck + dry-run on PRs, deploy on main
```

No build step. Edit files in `public/`, push, done.

---

## Local development

```bash
npm install
cp .dev.vars.example .dev.vars   # then set SITE_PASSWORD and SESSION_SECRET
npm run dev                      # → http://localhost:8787
npm run check                    # typecheck + `wrangler deploy --dry-run`
```

---

## First-time setup (do these in order)

Custom Domains on Workers require the zones to be **active in Cloudflare** before the first deploy, so DNS comes first.

### 1. Add both domains to Cloudflare

For **`customarch.dental`** and then again for **`customarchdental.com`**:

1. Cloudflare dashboard → **Add a domain** → enter the domain → **Free** plan → Continue.
2. Cloudflare scans the existing DNS records. **Delete any `A`, `AAAA`, or `CNAME` records for `@` (the root) and `www`** — these are GoDaddy parking records, and a Worker Custom Domain can't be created on top of an existing CNAME. Keep `MX`/`TXT` records if you use email on the domain.
3. Cloudflare shows two nameservers (for example `ada.ns.cloudflare.com` and `bob.ns.cloudflare.com`). Copy them — each domain may get a different pair.

### 2. Point GoDaddy at Cloudflare

For each domain, in GoDaddy:

1. Sign in → **My Products** → **Domains** → select the domain → **DNS** (or **Manage DNS**).
2. Check **DNSSEC** (under DNS → *DNSSEC*). If it is **on**, turn it **off** first and wait for the DS record to expire (usually 24–48 h) before changing nameservers, otherwise the domain will fail to resolve. Most GoDaddy domains have it off by default.
3. Scroll to **Nameservers** → **Change** → **I'll use my own nameservers** → enter the two Cloudflare nameservers → **Save**. Remove any other nameservers so only the two Cloudflare ones remain. GoDaddy may ask you to confirm by email or 2FA.
4. Make sure GoDaddy **Forwarding** for `customarchdental.com` is **off** (Domain → *Forwarding*). The Worker handles that redirect and will conflict with GoDaddy's.
5. Wait until each domain shows **Active** on Cloudflare's *Domains* page. This is usually minutes but can take up to 24 h. You can check with:

   ```bash
   dig ns customarch.dental @1.1.1.1
   dig ns customarchdental.com @1.1.1.1
   ```

If a zone sits in *Pending Nameserver Update* for more than a day, see Cloudflare's [pending-nameservers checklist](https://developers.cloudflare.com/dns/zone-setups/troubleshooting/pending-nameservers/).

### 3. Create the Cloudflare API token and add GitHub secrets

1. Cloudflare → profile menu → **My Profile** → **API Tokens** → **Create Token** → use the **Edit Cloudflare Workers** template.
2. *Account Resources*: your account. *Zone Resources*: **Specific zone** → add both `customarch.dental` and `customarchdental.com`.
3. Add one more permission row: **Zone → DNS → Edit** (Custom Domains create DNS records on your behalf).
4. Continue → Create Token → copy it.
5. Find your **Account ID** on the *Workers & Pages* overview page (right-hand sidebar).
6. GitHub → this repo → **Settings** → **Secrets and variables** → **Actions** → add:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`

### 4. Deploy

Push to `main` (or run the *Deploy* workflow manually from the Actions tab). The workflow typechecks, dry-runs, then runs `wrangler deploy`, which uploads the site and attaches all four custom domains.

To deploy from your machine instead:

```bash
npx wrangler login
npx wrangler deploy
```

### 5. Set the preview password

The gate **fails closed**: until `SITE_PASSWORD` exists, every visitor sees a "preview access hasn't been configured" page and nothing else. Set the secrets right after the first deploy:

```bash
npx wrangler secret put SITE_PASSWORD      # the password you'll share with reviewers
npx wrangler secret put SESSION_SECRET     # paste the output of: openssl rand -base64 32
```

Or in the dashboard: *Workers & Pages* → `customarchdental` → **Settings** → **Variables & Secrets** → *Add* → type **Secret**.

Then open `https://customarch.dental`, enter the password, and you're in.

---

## How the preview gate works

- Every request runs through the Worker first (`run_worker_first`). Without a valid session cookie, HTML requests get the password page (HTTP 401) and everything else gets a bare 401.
- A correct password sets an `HttpOnly; Secure; SameSite=Lax` cookie valid for **30 days**, signed with HMAC-SHA256 using `SESSION_SECRET` and bound to the current `SITE_PASSWORD`. Changing either one logs everyone out.
- Password comparison is constant-time.
- While the gate is on, all responses carry `X-Robots-Tag: noindex, nofollow` and `Cache-Control: private`, and `robots.txt` disallows everything.
- Always public: `/robots.txt`, `/favicon.svg`, `/assets/arch.svg`, and `/assets/fonts/*` (the password page needs them).
- Endpoints: `POST /__preview/login`, `GET /__preview/logout` (also linked in the footer while gated).

**Recommended:** add a rate-limiting rule for the login endpoint so the password can't be brute-forced. Cloudflare → `customarch.dental` → **Security** → **WAF** → **Rate limiting rules** → *Create*: if URI path equals `/__preview/login` and method `POST`, more than 10 requests per minute → Block. The Free plan includes one rate-limiting rule.

### Launching (turning the gate off)

1. In `wrangler.jsonc`, set `"PREVIEW_GATE": "off"`.
2. Replace `public/robots.txt` with the allow-all version shown in its comments.
3. Push to `main`.

No code changes needed; the "Sign out of preview" footer link disappears automatically.

---

## Domain redirects

Handled inside the Worker (see `CANONICAL_HOST` / `REDIRECT_HOSTS` in `wrangler.jsonc`). Path and query string are preserved.

| Request host               | Result                                   |
| -------------------------- | ---------------------------------------- |
| `customarch.dental`        | serves the site                          |
| `www.customarch.dental`    | 301 → `https://customarch.dental/…`      |
| `customarchdental.com`     | 301 → `https://customarch.dental/…`      |
| `www.customarchdental.com` | 301 → `https://customarch.dental/…`      |

This works because all four hostnames are attached to the Worker as Custom Domains. If you'd rather not bring `customarchdental.com` into Cloudflare at all, delete its two entries from `routes` in `wrangler.jsonc` and use GoDaddy's built-in **Forwarding** (Domain → Forwarding → Permanent 301 → `https://customarch.dental`) instead.

---

## Contact form

`POST /api/inquiry` accepts JSON or form data (`name`, `email`, `organization`, `orgType`, `message`, plus a `website` honeypot). It validates input and enforces same-origin.

Delivery uses [Resend](https://resend.com). Until it's configured, the form tells the visitor delivery isn't set up and to email `hello@customarch.dental` — leads are never silently dropped. To enable it:

```bash
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put INQUIRY_TO        # inbox that receives inquiries
npx wrangler secret put INQUIRY_FROM      # optional, default: Custom Arch Dental <inquiries@customarch.dental>
```

The `INQUIRY_FROM` domain must be verified in Resend.

---

## Brand

The CAD mark is defined once, in code, in `scripts/brand.mjs` (geometry traced from the master logo) and every brand file is generated from it:

| File | Use |
| --- | --- |
| `public/assets/logo-mark.svg` | Mark only, navy letters and blue arch |
| `public/assets/logo.svg` | Mark + "CUSTOM ARCH DENTAL" lockup, font embedded, safe to send to printers and partners |
| `public/assets/logo-white.svg` | Lockup for navy backgrounds |
| `public/assets/arch.svg` | The arch alone, used as a CSS mask for eyebrow glyphs and background art |
| `public/favicon.svg` | A heavier arch that still reads at 16 px |
| `src/brand.generated.ts` | The mark as an SVG `<symbol>` for the password page |

Pages reference the mark inline with `<svg class="brand-mark"><use href="#ca-mark"/></svg>`; the letters take `currentColor` and the arch takes `--blue`, so the footer flips to white + light blue with two CSS variables.

Palette (CSS variables in `public/assets/styles.css`):

| Token | Value | Role |
| --- | --- | --- |
| `--navy` | `#00205B` | Primary: letters, headings, buttons, contact/footer background |
| `--blue` | `#3870B8` | Secondary: the arch, accents, eyebrows, links, icons |
| `--blue-300` | `#7FA8E0` | Arch and accents on navy |
| `--blue-100` / `--blue-50` | `#E6EEF9` / `#F3F7FC` | Tints for icon discs and hover fills |

Design rules the pages follow: white surfaces, 1 px hairlines in navy at 12%, pill-shaped buttons and fields (the mark's round terminals), 1.5 px monoline icons, Manrope at 600 for headings and tracked small caps for labels.

## Motion

All motion is hand-rolled in `public/assets/app.js` (no libraries, about 9 KB) and driven by one `requestAnimationFrame` loop that only runs while a value is still settling.

- **Scroll-linked values are lerped**, so parallax, the story and the rail feel smooth without hijacking native scrolling.
- **Intro curtain**: the mark draws itself (the letters as stroked paths, the arch as a rising clip), then the curtain lifts and the hero stages in word by word. Plays once per session (`sessionStorage`), never under reduced motion.
- **Workflow story**: the case-plan panel is `position: sticky`; the four steps scroll past it and each step scrubs its own animation (scan points and targets, arch and tooth outlines drawing, a mill head travelling the arch with toolpath hatching, fit checks and the verified badge). State is written straight to SVG elements each frame.
- **Technology rail**: a pinned section whose height is the track's overflow, so vertical scroll translates the cards sideways. Below 900 px or under reduced motion it is a normal stacked list.
- **Hero rotator**: the blue word cycles through full arches, crowns, dentures, bridges and surgical guides every 4.2 s, and the sketchbook panel turns to a matching hand-drawn technical sketch (frontal hybrid, crown off its prep, denture in profile, bridge on two fixtures, guide in section) that inks itself in; the readout copy comes from the panel's `data-states` JSON. Pauses when the tab is hidden; static under reduced motion.
- **Precision banner**: an exploded elevation of a full-arch hybrid (prosthesis, bar, multi-units, fixtures) that inks itself in as the section scrolls into view, a mixed-size statement, and counters that count up once in view. The numbers are structural facts about the lab's list, not performance claims; swap in real KPIs when you have them.
- **Dark workflow stage**: the story section sits on navy with a perspective grid whose lines draw in as the section enters (stroke-dashoffset driven by the scroll progress variable).
- **Everywhere**: a scroll progress line in the header, header hides on scroll-down, scrollspy nav dot, capabilities marquee that drifts and accelerates with the wheel, masked word reveals on headings, parallax arch glyphs, a materials arch that rises with scroll, magnetic buttons and card tilt/spotlight on fine pointers.
- **Fallbacks**: without JS everything is visible and static (`html.js` gates every hidden initial state); `prefers-reduced-motion` disables autoplay and parallax and snaps scroll-driven states.

## Regenerating assets

- **Logo, favicon, arch glyph, brand symbol**: `node scripts/brand.mjs` after editing `scripts/brand.mjs`. It also re-injects the `<symbol>` into `public/index.html` and `public/404.html`.
- **Hero sketches, workflow story visual, perspective grid and precision drawing** (`public/index.html`): `node scripts/arch.mjs`. Add `--export DIR` to also write standalone SVGs with inline styling for design tools.
- **Open Graph image** (`public/og.png`, 1200×630): edit `scripts/og.html`, then
  `npx playwright screenshot --viewport-size=1200,630 "file://$PWD/scripts/og.html" public/og.png`.

---

## Sketching from a design file (STL)

The hero's full-arch sketch and the Precision banner can be traced from one of the lab's own exocad or 3Shape exports instead of drawn by hand:

```sh
node scripts/mesh-sketch.mjs path/to/design.stl      # writes scripts/data/design.json
node scripts/arch.mjs                                 # regenerates index.html from it
```

`mesh-sketch.mjs` welds the mesh, renders depth and normal buffers for the frontal, occlusal and intaglio views (software, no GPU), extracts silhouettes, occluding contours and valley creases in image space, thins and traces them into polylines, finds the screw-access channels, cuts an exact plane section through the most posterior channel, and measures arch width, depth, height and A-P spread off the geometry. Only the derived JSON (about 70 KB) is committed; `*.stl` is ignored. Delete `scripts/data/design.json` to fall back to the synthetic drawings. The current file was traced from a mandibular one-piece design on four implants.

## Placeholders to confirm before launch

- `hello@customarch.dental` (contact email, JSON-LD, form fallback copy)
- Copy in the Solutions / Workflow / Technology sections — written as a starting point, not verified claims
- The drawing annotations (scan 12 µm, tolerance ±20 µm, 52.0 mm bar, 22.4 mm A-P spread, 17°, 0.6 mm margin, 30 µm fit, and so on) are illustrative, not published specs; change or remove them before launch
- The Catalog section is built from the lab's line-item list (54 items), with prices and client-specific packages left out. "Digital D Wax" is presented as "Digital diagnostic wax-up"; correct it if that's wrong
- "We reply within one business day" in the contact form
