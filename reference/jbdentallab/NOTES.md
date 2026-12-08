# Reference capture: jbdentallab.com

Design-inspiration capture of **https://jbdentallab.com** (homepage only), taken 2026-12-08 with headless Chromium (Playwright).
This is a **reference only**. JB Dental Lab's copy, photos, renders, videos and logo belong to them: don't reuse them on customarch.dental. Borrow patterns, not assets or wording.

- Desktop capture: 1440×900 viewport, DPR 1.
- Mobile capture: iPhone 13 emulation (390×664 CSS viewport, touch, mobile UA), DPR 2.
- The page was scrolled top to bottom before capture so that scroll-triggered (`whileInView`) animations had finished.
- Screenshot index is at the end of this file.

---

## 1. Platform and stack

| Item | Finding | Evidence |
|---|---|---|
| Framework | **Next.js, App Router** (React Server Components) | `/_next/static/chunks/*`, `self.__next_f.push(...)` RSC payloads, `window.next`, `_rsc=` prefetches |
| Hosting | **Vercel** | Response headers `server: Vercel`, `x-vercel-id`, `x-vercel-cache: HIT`; `?dpl=dpl_…` deployment ids on assets |
| Canonical host | `jbdentallab.com` → **308** → `www.jbdentallab.com` | |
| Styling | **CSS Modules** (`Component_class__hash`, e.g. `Landing_title2__6zo_W`), plus global CSS custom properties. No Tailwind. | class names, 2 CSS files |
| Images | `next/image` (`/_next/image?url=…&w=1920&q=75`) | |
| Fonts | `next/font/google` Inter, self-hosted woff2 (`__Inter_37ef13`) | `@font-face` rules, `next-size-adjust` meta |
| Animation | **Framer Motion** (`motion.div`, `whileInView`, `AnimatePresence`, `animate()`, `pathLength`, `drag`) | minified bundle: `whileInView`, `MotionConfig`, `layoutId`, `transformPerspective`, `staggerChildren`; inline `transform-origin` styles on nav chevrons |
| Other JS libs | None found: no GSAP, ScrollTrigger, Lenis/Locomotive (native scroll), Swiper/Embla/Slick, Three.js, Lottie, AOS | grep of all page chunks |
| Analytics | Google Analytics 4 (`gtag`, `G-HHP5RDPM3W`) and a GTM snippet (`gtm.js?id=undefined`, so misconfigured) | scripts |
| Forms | HubSpot embed script loaded (`js.hsforms.net/forms/embed/v2.js`), but the visible contact form is a custom React form (`Contact_*`, `Input_*` modules). It probably submits to HubSpot through the API. | scripts, DOM |
| External apps | Case portal `portal.jbdentallab.com`; docs site `docs.jbdentallab.com`; feedback link to a Google Form | links |
| Meta | `<title>JB DENTAL LAB</title>`; description: "Discover the best of Dental Prosthetics Lab, from crowns and bridges to implants and guided surgery, enhancing patient satisfaction and optimizing practice efficiency". No OG tags seen. `lang="en"`. | |

## 2. Design tokens

### Root font size
`html { font-size: 62.5% }`, so **1rem = 10px**. `body { font-family: Inter, sans-serif; font-size: 1.6rem }` (16px). `html { overflow-x: hidden }`.

### CSS custom properties (verbatim from `:root`)

```css
--max-width: 1280px;
--color-font-100: #fff;     /* text on dark */
--color-font-200: #d1d1d1;  /* "Handcrafted" banner text */
--color-font-300: #bbbbbd;  /* input borders, muted on dark */
--color-font-400: #818181;
--color-font-500: #6e6e73;  /* nav links, muted body (Apple-like grey) */
--color-font-600: #1d1d1f;  /* primary text (Apple-like near-black) */
--color-font-700: #000;
--color-bg-dark-primary: #121316;
--color-bg-dark-secondary: #191a1d;
--color-bg-dark-tertiary: #262626;
--color-bg-light-primary: #f8f8f8;  /* nav, products, reviews, contact */
--color-bg-light-secondary: #e8e8e8;
--color-blue: #2a90f5;      /* primary accent */
--color-blue-bg: #e6eff8;
--color-yellow: #ffe234;
--color-dark-blue: #0763a3;
--color-brand: #0763a3;
--color-productBlue: #2a90f5;
--color-red: #fb4c2f;
```

The palette is neutral greys close to Apple's (`#1d1d1f` / `#6e6e73` / `#f8f8f8`) with one saturated blue (`#2a90f5` → `#0763a3`). Gradients add more accent colors (below).

### Gradients in use

| Where | Gradient |
|---|---|
| Hero background | `radial-gradient(circle, #fff 0, #edf6ff 50%)` + a 1200px circle `#4d5df0` at 5% opacity, offset off the right edge |
| Hero word "Precision" (text clip) | `radial-gradient(circle, #338fe9 50%, #0763a3 100%)` |
| Primary button | `linear-gradient(165deg, #2a90f5, #0763a3)` + `filter: drop-shadow(0 0 5px rgba(42,144,245,.2))`, hover → `drop-shadow(0 0 10px rgba(42,144,245,.4))` |
| Secondary / dark-section buttons | `linear-gradient(165deg, #2a90f5, #284b63)` |
| Dark section background | `linear-gradient(0deg, #121316, #000)` (black at top fading to near-black) |
| "Comprehensive" (text clip) | `linear-gradient(90deg, #ffe797 0, #42b2ff)` (pale yellow → sky blue) |
| "Simplified" + its image frame | `linear-gradient(90deg, #93f9fe 0, #4f79fe 30%)` / frame `160deg, #93f9fe, #4f79fe` (cyan → blue) |
| "Improved" + frame | `#c617d8 → #fe3c84` (magenta → pink) |
| "Enhanced" + frame | `#c8ff54 → #1bec49` (lime → green) |
| "200000+" (text clip) | `linear-gradient(to right bottom, #ffe58e, #ff9f2f 80%)` (yellow → orange) |
| "Get Ready to Increase Production and Revenue" (text clip) | `linear-gradient(to right bottom, #2a90f5, #284b63)` |

### Typography

- **One family: Inter**, weights 100–900 loaded. Contrast comes from **weight** (200 vs 700/900) and **size** jumps, not from a second typeface.
- Letter-spacing normal everywhere except "Say Goodbye to Analog Imprints!" (tracked out, glowing).
- Line-height mostly `normal`; body descriptions use 1.5.

| Role | Desktop size / weight | Notes |
|---|---|---|
| Hero eyebrow "JB Dental Lab brings you" | 20px / 400 | |
| Hero headline | 80px / 700 (`8rem`; 6rem tablet, 4rem mobile) | "Precision" gradient, rest `#1d1d1f` |
| Dark section headline "Comprehensive / Digital Full Arch Solutions" | 80px / **200** | thin, white, centered |
| "Benefits of our Fully Digital Workflow" | ~80px / 200 | white, centered |
| Benefit titles | 40px; keyword 300, rest 200 | keyword gradient |
| Banner "Handcrafted" | 100px / 700 | `#d1d1d1`, right-aligned |
| Banner "Very High Quality", "Excruciating Detail" | 72px / 700 (`5rem`… scaled) | small words "Parts,", "with" at 36px |
| "Explore Our Top Quality Dental Solutions" | 24px / 400 | |
| Stats headline "Over 200000+ Patients served" | 80px / 900 | |
| Stat numbers | ~24px / 500 | label 20px muted |
| Reviews headline | 60px / 900 (renders ~600 visually) | with ❤️ image |
| Contact headline | 40px / 400 | gradient text |
| Body | 16px; card copy 14px; footer links 12px | |
| Nav links | 14px / 500, `#6e6e73`; "Contact" 16px / 500 in blue | |
| Buttons | 14px / 700 | |

### Shape, elevation, spacing

- **Radii:** 10px (cards, buttons via `1rem`, image frames, form card), 4px (inputs), 6px (dropdown). Otherwise square.
- **Shadows:** cards and form `0 2px 8px 0 rgba(99,99,99,.6)` (fairly heavy grey); nav `0 8px 16px 0 rgba(0,0,0,.1)`.
- **Container:** `max-width: 1280px`, side padding 20px. Text blocks capped at 400–820px.
- **Breakpoints:** mobile-first, `min-width: 700px`, `1200px`, `1280px`, `1500px`, `1600px` (plus a few `max-width: 400/700/750/1200`).
- **Buttons:** fixed 200×40px (hero), 300×40px (dark section), full-width on mobile. Outline variant: white fill, 2px blue border, blue text.
- **Transitions:** a global `transition: all` on almost every element (867 elements) and `0.2s linear` on buttons.

## 3. Layout and section order (copy quoted verbatim)

Total page height ≈ 10,126px at 1440 wide. The sections alternate light and dark:
**light hero → black (4,000px) → dark photo banner → light gray products → dark stats → light gray reviews → light gray contact → dark footer.**

### 0. Navigation (fixed, 60px tall, `#f8f8f8`, soft shadow)
- Left: JB logo (navy "JB" + thin "DENTAL / LAB" stacked), then dropdown triggers: **About ▾ · Product ▾ · Resources ▾ · Learning ▾ · Events**.
- Right: **Contact** (blue text) · **Portal Login** (grey).
- Dropdowns open on **hover** (Framer Motion `onHoverStart`); chevron rotates 180° in 0.1s; panel items fade/slide up (`opacity 0, y:10px` → visible). Each item has a line icon, a bold title and a grey one-line description:
  - About → "About JB" / "Meet our Team"
  - Product → "Full Arch" / "All-On-X Dentures"; "Crown & Bridge" / "Implants, Temps, & Veneers"; "Removables" / "Dentures & Splints"
  - Resources → "Customer Documentation" / "Onboarding, guides & tutorials"; "Downloads" / "RX Form, etc"; "FAQ" / "Frequently Asked Questions"; "Portal Login" / "Case management, communication service"
  - Learning → "Training Center" / "Courses & Application"
- Mobile: logo + hamburger (animated to ✕). Opens a full-height panel (`height 0 → 100vh`, 0.1s) listing grey section headings with icon + label links (no descriptions).
- Screenshots: `desktop-15-nav-dropdown-product.png`, `desktop-16-nav-dropdown-resources.png`, `mobile-15-menu-open.png`.

### 1. Hero (light, ~895px)
- Background: white→`#edf6ff` radial gradient, a giant faint indigo circle bleeding off the right, a 4×4 **dot grid** (`/dots.svg`) top-right, and a double-chevron **scroll-down** button at the bottom center (smooth-scrolls one viewport).
- Left column copy:
  > JB Dental Lab brings you
  > **Precision** Crafted
  > *[rotating:]* **Full Arch** → **Crown & Bridge** → **Removables**
  >
  > Founded in 2013 and based in Tempe, Arizona, JB Dental Lab is a state-of-the-art Full Service Dental Laboratory, specializing in digital Full-Arch solutions. We take pride in utilizing advanced digital workflows to enhance efficiency and accuracy in dental restorations, reducing chair time and ensuring high-quality outcomes for patients.
  >
  > (480) 567-4720
  >
  > [Learn More] [Send a Case]
- The description has a 3px grey **left rule** (`border-left: 3px solid #6e6e73`) on desktop. On mobile everything is centered and the rule is dropped.
- "Learn More" scrolls down; "Send a Case" opens the portal in a new tab.
- Right column: a **500×500 transparent-background product video** that matches the rotating word. Two videos exist: `/landing/windows/fullArch_landing_final.webm` and `crownBridge_landing_final.webm` (Chrome/Edge/Firefox), with `.mov` versions for Safari (picked by user-agent sniffing). The videos show an exploded 3D render: a titanium bar with screws dropping into a pink-gingiva full arch, and a printed model with a crown being seated. Autoplay, muted, `playsInline`, not looped: each plays once and holds its last frame. **There is no video for "Removables"**, so the right half of the hero is empty for that 7s slot (see `desktop-01-hero-rotation-2.png`).
- **Hidden on mobile**: the video and decorations don't show; the mobile hero is text and buttons only.
- Screenshots: `desktop-00-first-paint.png` (Full Arch), `desktop-01-hero.png`, `desktop-01-hero-rotation-1.png`, `-2.png`, `mobile-01-hero.png`.

### 2. "Going Digital" (black, part of a ~4,000px dark block)
> **Comprehensive** *(yellow→blue gradient, weight 200)*
> Digital Full Arch Solutions *(white, weight 200)*
>
> Say Goodbye to Analog Imprints! *(tracked, glowing, centered inside the grid)*
>
> JB Dental has perfected the dental industry with its cutting-edge digital experience, setting the gold standard for over a decade in providing trusted lab solutions for restorative dental practices.
>
> [Explore our Digital Workflow]

- Behind the tagline: an inline SVG (viewBox 1920×816) of blue gradient lines forming a **perspective diamond grid** that fades out at the edges.
- Screenshots: `desktop-02-going-digital.png`, `desktop-03-grid.png`, `mobile-02-going-digital.png`, `mobile-03-grid.png`.

### 3. Benefits (same dark block)
> Benefits of our Fully Digital Workflow

Three alternating rows of a 600×338 photo and text. Rows 1 and 3 have the image left; row 2 has it right.
1. > **Simplified** *(cyan→blue)*
   > Workflow with Reduced Errors
   >
   > Digital processes eliminate manual steps like traditional impressions, reducing errors and saving time in treatment planning and prosthetic fabrication.

   Photo: clinician and assistant in an operatory, patient draped, instrument tray in front (`benefitOfDigital1.png`).
2. > **Improved** *(magenta→pink)*
   > Treatment Planning and Precision
   >
   > Digital 3D Scans provide precise measurements for treatment planning, and CAD/CAM software ensures that custom prosthetics will fit, reducing remakes and speeding up treatments.

   Photo: CBCT viewer on a monitor with a gold 3D skull render and slices (`benefitOfDigital2.png`).
3. > **Enhanced** *(lime→green)*
   > Communication and collaboration
   >
   > Whether In-Person or Remote, our Dental Assistants, Designers, and Surgery Specialists will work with you every step of the way, to ensure that your patient's treatment is successful.

   Photo: designer at dual monitors with a CAD arch on screen (`benefitOfDigital3.png`).

- Each photo sits on a **gradient "shadow card"** in the row's accent colors. On scroll-in, the photo slides ±10px diagonally to reveal the colored edge.
- The text sits about 50px off the image. There is a lot of empty black between rows (each row ~1,000px tall).
- Screenshots: `desktop-04-…` to `desktop-07-…`, `mobile-04-…` to `mobile-07-…`.

### 4. "Handcrafted" banner (dark photo, ~806px, `min-height: 56vw`)
> Very High Quality *Parts,*
> **Handcrafted**
> *with* Excruciating Detail
>
> We are a business of artisans. Our custom-made prosthetics promise not only a natural look, but also long-lasting comfort for the wearer.

- Full-bleed **black-and-white close-up of gloved/bare fingers handling a prosthetic** (`hands.png`, 1440×806). Big words are right-aligned in `#d1d1d1`; the small connector words are half size and sit on the baseline. The paragraph is centered at the bottom.
- Static: no parallax was measured on the image.
- Screenshots: `desktop-08-handcrafted-banner.png`, `mobile-08-handcrafted-banner.png`.

### 5. Products (light gray `#f8f8f8`, ~729px)
> Explore Our Top Quality Dental Solutions

Three white cards (400×500, 10px radius, grey shadow), each with a stock-style 3D render (338×248), a centered title, a one-line description and a gradient "Learn More" button:
- **Digital Full Arch**: "series of 4-6 implants which restores the function of an entire arch" (render: implant-supported denture on a bar)
- **Crown & Bridge**: "standard dental cap restoration" (render: bridge over prepped abutments)
- **Removables**: "Dentures and Partials" (render: partial denture with clasp)

On mobile the cards stack. Screenshots: `desktop-09-products.png`, `mobile-09-products.png`.

### 6. Statistics (dark `#121316`, ~1,240px)
> Over **200000+** *(yellow→orange gradient, counts up 0→200000 over 1.5s when 10% visible)*
> Patients served
>
> We offer the best customer service and the most innovative digital hybrid process in the industry.

- Right: a monochrome **exploded wireframe render of a full-arch hybrid** (implants, bar, prosthesis on dashed axes), `EZArch_mono.png`, 400×593. Hidden on mobile.
- Four stats in a row, each with a **2×24px blue vertical rule** on the left; they rise 50px and fade in, staggered by 0.1s:
  > **98%** On Time Arrivals · **10,000+** Digital Hybrid Transformations · **50,000+** Removable Patients served · **100,000+** Crown & Bridge Patients served
- On mobile the four stats stack vertically.
- Screenshots: `desktop-10-statistics.png`, `desktop-11-stats-row.png`, `mobile-10-…`, `mobile-11-…`.

### 7. Reviews (light gray, ~956px)
> ❤️ **Loved by Doctors and Patients from Every Dentistry**
>
> We treat each of our clients like members of the JB Dental Lab Family. Don't just take our word for it. Here's some of our testimonials from our valued clients and what they have to say about their experiences with JB Dental Lab!

- ← → arrow buttons on the right. A **horizontally draggable** (Framer Motion `drag="x"`) row of 17 cards (240×320, 10px radius): five blue stars, review text at 14px, and a Google "G" icon at the bottom. No author names are shown.
- Example reviews (verbatim):
  - "The support at this lab is amazing! The team members go out of their way to help you with anything you need! Our cases come back quickly and are made extremely well! I would definitely recommend JB Dental Lab to any office!"
  - "I couldn't say enough about JB. I started using them for my All on X digital workflow and the temporaries and finals have been perfect. There has been times when my digital scan wasn't the best or all I had was a putty bite and some how they make it work, and work well."
  - "We have been working with JB Labs for over three years. They are prompt, reliable and produce great quality products. I recommend them for all your lab needs!"
  - "I have been using this lab for a couple months, and their crown margins and esthetics are excellent."
- The carousel overflows the viewport, which widens full-page captures (desktop 1560px, mobile 410px wide).
- Screenshots: `desktop-12-reviews.png`, `mobile-12-reviews.png`.

### 8. Contact (light gray, ~884px)
- Left:
  > Let's Connect
  > **Get Ready to Increase Production and Revenue** *(blue gradient text, 40px/400)*
  >
  > Unlock the full potential of your practice by partnering with JB Dental Lab, your premier Full Service Dental Lab. Serving cosmetic dentists, periodontists, oral surgeons, dental assistants and dental professionals across the United States and beyond.
  >
  > Fill out the form, and let us know what you are interested in!
  >
  > Have feedback? *(blue link → Google Form)*
- Right: white form card (600px max, 10px radius, grey shadow). Uppercase 12px labels and two columns:
  - FIRST NAME* · LAST NAME*
  - EMAIL ADDRESS* · PHONE NUMBER*
  - NAME OF YOUR PRACTICE · PRACTICE WEBSITE
  - PRODUCT OF INTEREST (select: "Select Product", Full Arch, Crown & Bridge, Removables, Training)
  - MESSAGE (textarea)
  - [Send] full width, gradient
  - Consent line: "By submitting the form above, I agree to be contacted by JB Dental via email or phone using the contact information I provided."
- Inputs: 1px `#bbbbbd` border, 4px radius. On focus the border and the placeholder turn blue.
- The left column slides in from the left and the form from the right (50px, 0.3s). On mobile they rise from below instead.
- Screenshots: `desktop-13-contact.png`, `mobile-13-contact.png`.

### 9. Footer (dark `#121316`)
- White JB logo.
- Columns: **Products** (Full Arch Implants · Dental Crown & Bridges · Dental Removable) · **Company** (About Us · Education & Training · Portal Login) · **Resources** (RX Download · FAQ) · **Get In Touch** (📍 1403 W. 10th Pl #B104 Tempe, AZ 85281 · 📞 (480) 567-4720 · 🕘 Mon-Fri, 8:00AM - 5:00PM · [Contact Us] button).
- Thin rule, then social icons (Facebook, Instagram, YouTube, LinkedIn) · "Privacy Policy" · "©2025 JB Dental Lab, LLC".
- On mobile the columns stack, centered.
- Screenshots: `desktop-14-footer.png`, `mobile-14-footer.png`.

## 4. Imagery inventory

| Asset | Type | Use |
|---|---|---|
| `/landing/windows/fullArch_landing_final.webm`, `crownBridge_landing_final.webm` (+ `/landing/mac/*.mov`) | Transparent 3D render videos | Hero, synced to the rotating word |
| `/dots.svg` | 4×4 dot grid | Hero decoration |
| `benefitOfDigital1–3.png` | Real lab/clinic photos, 16:9 | Benefits rows |
| `hands.png` | B&W close-up photo, full bleed | Handcrafted banner |
| `/products/digital-full-arch.png`, `crown-bridge.png`, `removables.png` | Stock-style 3D renders (pink gums, white teeth) | Product cards |
| `EZArch_mono.png` | Monochrome exploded wireframe render | Stats section |
| `heart.png` | Emoji-style heart | Reviews headline |
| `/icon/*.svg`, `fullarch.svg`, `crownBridge.svg`, `removable.svg` | Line icons (chevron, arrows, star, pin, phone, clock, menu items) | Nav, reviews, footer |
| `/logo/jb_brand.svg`, `jb_white.svg`, social logos | Brand | Nav, footer |

The best visuals are the **real photography** and the **product renders and videos**. The stock 3D tooth images in the product cards are the weakest.

## 5. Motion (all Framer Motion; native scroll, no smooth-scroll library)

| Element | Motion |
|---|---|
| Hero rotating word | `AnimatePresence`; enter `y:10, opacity:0` → `y:0, opacity:1`; exit `y:-10, opacity:0`; 0.2s. A `setTimeout` advances it every **7s** through ["Full Arch", "Crown & Bridge", "Removables"]. The hero video switches with it. |
| Scroll reveals (general pattern) | `initial="hidden" whileInView="visible" viewport={{ once: true }}`, `ease: "easeOut"`. Distances 20–50px, durations 0.3–0.6s, delays 0–0.3s. |
| "Comprehensive" / "Digital Full Arch Solutions" | Drop in from `y:-20` (0.5s, second line 0.1s later) |
| Grid SVG | Each line draws in with `pathLength 0 → 1`, 2s easeInOut, staggered 0–0.2s, triggered by `useInView`. The tagline fades up 20px after a 1s delay over 1.2s. |
| Benefit rows | Title and paragraph fade in, sliding ±20px horizontally (vertically on mobile), 0.6s, 0.3s delay. Photo shifts `x:±10, y:10` to reveal the gradient card behind it. |
| Stats | Counter uses `animate(0, 200000, {duration: 1.5})` writing `textContent`, started by IntersectionObserver at 10%. Stat items rise 50px, staggered 0.1s. |
| Reviews | Cards fade in from `x:30`, 0.2s, staggered `i/20` for the first 4. The row is draggable on x with constraints; arrow buttons move it. |
| Contact | Columns slide in from ±50px (from `y:50` on mobile), 0.3s |
| Nav | Hover-open dropdowns, chevron rotate 0.1s, `whileTap: { scale: .97 }` on triggers |
| Buttons | `transition: all .2s linear`; hover makes the blue drop-shadow glow stronger |

Nothing is scroll-scrubbed (no parallax, pinning or scroll-linked transforms). Every effect is a one-shot entrance or a timer.

## 6. Responsive behaviour (mobile, 390px)

- Mobile-first CSS; the main layout switch is at 700px and the full desktop layout at 1200px.
- Hero: centered text with the headline wrapping to 3–4 lines. **No video or decorations.** Buttons are full-width-ish (200px) and stacked.
- Dark sections: headlines scale down to `4rem`; benefit rows stack (text first, then image).
- Handcrafted banner keeps the right-aligned type over the photo.
- Product cards stack (300×400).
- The stats image is hidden; stats stack vertically.
- Reviews: same horizontal drag row, with partial next card visible.
- Contact: text first, form card full width, single column.
- Footer: centered stacked columns.
- See `mobile-full.jpg` and `mobile-*` frames.

## 7. Tone of voice

- Confident and salesy, with superlatives: "perfected the dental industry", "gold standard", "Excruciating Detail", "the best customer service and the most innovative digital hybrid process in the industry", "premier Full Service Dental Lab".
- Benefit-led rather than spec-led: "reducing chair time", "Increase Production and Revenue", "reducing remakes and speeding up treatments".
- Warm and family-flavoured in places ("members of the JB Dental Lab Family", the ❤️ emoji).
- Social proof is mostly big round numbers and Google reviews.
- Copy is not tightly edited: inconsistent capitalisation ("Communication and collaboration"), small grammar slips ("Here's some of our testimonials"), "200000" without a thousands separator in the headline counter. The audience is dentists and practice staff (US, Arizona-based).

## 8. Takeaways for customarch.dental

**Worth borrowing (patterns only):**
1. Real photography and product renders/videos: the biggest gap versus our current illustration-only page.
2. A light/dark section rhythm to pace a long scroll, e.g. one dark navy section mid-page.
3. A stats row: big number, short label, thin blue vertical rule (needs **real** Custom Arch numbers).
4. Reviews or testimonials (real ones only).
5. One oversized typographic statement over a full-bleed image.
6. Weight contrast within one family (thin 200 vs heavy 700–900) for emphasis.
7. Practical items: phone number in the hero and footer; address and hours in the footer; Portal Login in the nav (if we have a portal); "Product of interest" select in the contact form; dropdown menu items with one-line descriptions.

**Avoid:**
- Very long empty dark stretches (their dark block is ~4,000px).
- Rainbow accent colors per row (cyan, magenta, lime, orange, yellow). Keep to navy and the arch blue.
- Generic stock 3D tooth renders.
- UA-sniffed video switching, a global `transition: all`, a misconfigured GTM, and carousel horizontal overflow.

## 9. Screenshot index (`screenshots/`)

All files are under 3 MB. Desktop frames are 1440×900 @1x; mobile frames are 780×1328 (390×664 CSS @2x).

| File | What |
|---|---|
| `desktop-full.jpg` | Full page, 1560×10126 (extra width is the reviews carousel overflow) |
| `desktop-00-first-paint.png` | Hero at load ("Full Arch" + bar video) |
| `desktop-01-hero.png` | Hero, "Crown & Bridge" (model video mid-play) |
| `desktop-01-hero-rotation-1.png` | Hero, "Crown & Bridge" (video end frame: crown seated) |
| `desktop-01-hero-rotation-2.png` | Hero, "Removables" (no video, empty right side) |
| `desktop-02-going-digital.png` | "Comprehensive / Digital Full Arch Solutions" |
| `desktop-03-grid.png` | Perspective grid + "Say Goodbye to Analog Imprints!" |
| `desktop-04-benefits-title.png` | "Benefits of our Fully Digital Workflow" |
| `desktop-05/06/07-benefit-*.png` | Simplified / Improved / Enhanced rows |
| `desktop-08-handcrafted-banner.png` | B&W hands banner |
| `desktop-09-products.png` | Product cards |
| `desktop-10-statistics.png`, `desktop-11-stats-row.png` | 200000+ headline, wireframe, stat row |
| `desktop-12-reviews.png` | Reviews carousel |
| `desktop-13-contact.png` | Contact + form |
| `desktop-14-footer.png` | Footer |
| `desktop-15-nav-dropdown-product.png`, `desktop-16-nav-dropdown-resources.png` | Dropdown menus open |
| `mobile-full.jpg` | Full page at 1x, 410×10348 |
| `mobile-00` … `mobile-14` | Same sections as desktop, mobile layout |
| `mobile-15-menu-open.png` | Mobile menu open |
