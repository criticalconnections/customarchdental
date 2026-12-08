/* Custom Arch Dental — interaction & motion layer. No dependencies.
   Scroll-linked values are lerped each frame for smoothness; native scrolling is never hijacked.
   Everything degrades: no JS → static page, reduced motion → no autoplay, scrubbing snaps. */
(() => {
  "use strict";

  const doc = document.documentElement;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const MOBILE = matchMedia("(max-width: 900px)");

  // =========================================================================
  // Scroll engine — one rAF loop, runs only while something is still settling
  // =========================================================================
  const S = { y: window.scrollY, vh: innerHeight, vw: innerWidth, tracks: [], frames: [], raf: 0, last: 0 };

  function track(el, mode, cb) {
    const t = { el, mode, cb, ps: null, top: 0, h: 0, set: null };
    S.tracks.push(t);
    return t;
  }
  function progressOf(t) {
    switch (t.mode) {
      case "view":   return clamp((S.y + S.vh - t.top) / (S.vh + t.h));        // 0 entering at the bottom → 1 leaving at the top
      case "exit":   return clamp((S.y - t.top) / Math.max(1, t.h));          // 0 at its own top → 1 once scrolled past
      case "pin":    return clamp((S.y - t.top) / Math.max(1, t.h - S.vh));   // progress through a sticky wrapper
      case "centre": return clamp((S.y + S.vh / 2 - t.top) / Math.max(1, t.h)); // viewport centre travelling through it
    }
    return 0;
  }
  function measure() {
    S.vh = innerHeight; S.vw = innerWidth;
    for (const t of S.tracks) { const r = t.el.getBoundingClientRect(); t.top = r.top + S.y; t.h = r.height; }
    for (const fn of S.onMeasure) fn();
  }
  S.onMeasure = [];

  function frame(now) {
    S.raf = 0;
    const dt = S.last ? Math.min(64, now - S.last) : 16;
    S.last = now;
    const k = RM ? 1 : 1 - Math.pow(0.0001, dt / 1000); // framerate-independent lerp (~0.14 at 60fps)
    let busy = false;
    for (const t of S.tracks) {
      const p = progressOf(t);
      if (t.ps === null) t.ps = p;
      else if (Math.abs(p - t.ps) < 0.0004) t.ps = p;
      else { t.ps = lerp(t.ps, p, k); busy = true; }
      if (t.ps !== t.set) { t.set = t.ps; t.el.style.setProperty("--p", t.ps.toFixed(4)); if (t.cb) t.cb(t.ps, p, k); }
    }
    for (const fn of S.frames) if (fn(now, dt, k)) busy = true;
    if (busy) S.raf = requestAnimationFrame(frame); else S.last = 0;
  }
  const wake = () => { if (!S.raf) S.raf = requestAnimationFrame(frame); };

  addEventListener("scroll", () => { S.y = window.scrollY; onScroll(); wake(); }, { passive: true });
  let resizeTimer = 0;
  addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { measure(); wake(); }, 80); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); wake(); });
  if ("ResizeObserver" in window) {
    let ro = 0;
    new ResizeObserver(() => { clearTimeout(ro); ro = setTimeout(() => { measure(); wake(); }, 120); }).observe(document.body);
  }

  // =========================================================================
  // Header: scroll progress line, hide on scroll-down, scrollspy
  // =========================================================================
  const header = $(".site-header");
  let lastY = S.y, holdHeader = 0, menuOpen = false;
  function onScroll() {
    header.classList.toggle("is-scrolled", S.y > 8);
    doc.classList.toggle("scrolled", S.y > 80);
    const down = S.y > lastY + 4, up = S.y < lastY - 4;
    if (down && S.y > 260 && !menuOpen && performance.now() > holdHeader) header.classList.add("is-hidden");
    else if (up || S.y < 260) header.classList.remove("is-hidden");
    if (down || up) lastY = S.y;
    const total = doc.scrollHeight - S.vh;
    header.style.setProperty("--progress", total > 0 ? clamp(S.y / total).toFixed(4) : "0");
  }
  onScroll();

  const spyLinks = new Map($$("[data-spy]").map((a) => [a.dataset.spy, a]));
  if (spyLinks.size && "IntersectionObserver" in window) {
    const spy = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        spyLinks.forEach((a, id) => a.classList.toggle("is-active", id === e.target.id));
      }
    }, { rootMargin: "-35% 0px -55% 0px", threshold: 0 });
    spyLinks.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }
  // Anchor navigation: keep the header visible while the page glides to the target.
  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", () => { holdHeader = performance.now() + 1200; header.classList.remove("is-hidden"); }));

  // =========================================================================
  // Mobile navigation
  // =========================================================================
  const toggle = $(".nav-toggle"), menu = $("#nav-menu");
  if (toggle && menu) {
    const setOpen = (open) => {
      menuOpen = open;
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      menu.classList.toggle("is-open", open);
      if (open) header.classList.remove("is-hidden");
    };
    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    menu.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
  }

  // =========================================================================
  // Intro curtain → hero reveal
  // =========================================================================
  if (doc.classList.contains("intro")) {
    const intro = $(".intro-curtain");
    setTimeout(() => doc.classList.add("intro-done"), 1150);
    setTimeout(() => doc.classList.add("ready"), 1250);
    const dispose = () => { if (intro && intro.parentNode) intro.remove(); doc.classList.remove("intro"); };
    if (intro) intro.addEventListener("transitionend", dispose, { once: true });
    setTimeout(dispose, 2600);
  } else {
    requestAnimationFrame(() => doc.classList.add("ready"));
  }

  // =========================================================================
  // Headline word reveals (masked words slide up)
  // =========================================================================
  function splitWords(el) {
    let i = 0;
    const walk = (node) => {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          for (const part of child.textContent.split(/(\s+)/)) {
            if (!part) continue;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); continue; }
            const w = document.createElement("span"); w.className = "w";
            const inner = document.createElement("span"); inner.textContent = part; inner.style.setProperty("--i", i++);
            w.appendChild(inner); frag.appendChild(w);
          }
          node.replaceChild(frag, child);
        } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== "BR" && !child.hasAttribute("data-nosplit")) walk(child);
      }
    };
    walk(el);
    el.classList.add("is-split");
  }
  const splits = $$("[data-split]");
  splits.forEach(splitWords);

  // =========================================================================
  // Reveal on scroll (blocks and split headings)
  // =========================================================================
  const revealables = [...$$("[data-reveal]"), ...splits.filter((el) => !el.closest(".hero"))];
  if ("IntersectionObserver" in window && !RM) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-visible", "is-in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
    revealables.forEach((el) => io.observe(el));
  } else {
    revealables.forEach((el) => el.classList.add("is-visible", "is-in"));
  }

  // =========================================================================
  // Generic tracked sections (parallax via --p in CSS)
  // =========================================================================
  $$("[data-track]").forEach((el) => track(el, el.dataset.track));

  // =========================================================================
  // Capabilities marquee: drifts on its own, accelerates with the wheel
  // =========================================================================
  const strip = $("[data-marquee]");
  if (strip && !RM) {
    const trackEl = $(".strip-track", strip);
    let half = 0, visible = false, drift = 0, lastX = -1;
    const size = () => { half = trackEl.scrollWidth / 2; };
    size(); S.onMeasure.push(size);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(strip);
    S.frames.push((now, dt) => {
      if (!visible || !half) return false;
      drift += dt * 0.018;
      const x = (S.y * 0.4 + drift) % half;
      if (Math.abs(x - lastX) > 0.05) { trackEl.style.transform = `translate3d(${-x.toFixed(2)}px,0,0)`; lastX = x; }
      return true;
    });
  }

  // =========================================================================
  // Workflow story: sticky visual scrubbed by the steps scrolling past
  // =========================================================================
  const story = $(".story");
  if (story) {
    const visual = $(".story-visual", story), svg = $(".story-svg", story), stepsEl = $(".story-steps", story);
    const steps = $$(".step", story);
    if (svg && steps.length) {
      const centrePath = $("#story-centre", svg), pathLen = centrePath.getTotalLength();
      const pts = $$(".cloud .pt", svg), targets = $$(".target", svg), teeth = $$(".s-design .tooth", svg);
      const hatch = $$(".s-fab .hatch", svg), checks = $$(".s-verify .check", svg);
      const archStroke = $(".s-design .arch-stroke", svg), archDone = $(".s-fab .arch-done", svg);
      const mill = $(".mill", svg), scanner = $(".scanner2", svg), badge = $(".badge", svg);
      const bounds = []; let stage = 0, shown = -1;
      const q = [0, 0, 0, 0, 0], qs = [0, 0, 0, 0, 0];

      const measureSteps = () => { steps.forEach((s, i) => { const r = s.getBoundingClientRect(); bounds[i] = { top: r.top + S.y, h: r.height }; }); };
      measureSteps(); S.onMeasure.push(measureSteps);

      const setStage = (n) => {
        if (n === stage) return;
        stage = n;
        visual.dataset.stage = String(n);
        steps.forEach((s, i) => s.classList.toggle("is-active", i + 1 === n));
      };

      const render = () => {
        // ---- 1 · capture: point cloud fills in along the arch, scan line sweeps, targets lock
        const n = Math.round(qs[1] * pts.length);
        if (n !== shown) { pts.forEach((p, i) => { p.style.opacity = i < n ? 1 : 0; }); shown = n; }
        scanner.setAttribute("transform", `translate(0 ${(-80 + qs[1] * 560).toFixed(1)})`);
        targets.forEach((t, i) => { const v = clamp((qs[1] - 0.2 - i * 0.1) / 0.18); t.style.opacity = v; t.style.transform = `scale(${(0.6 + 0.4 * v).toFixed(3)})`; });
        // ---- 2 · design: arch wipes in, each tooth outline draws, then fills
        archStroke.style.clipPath = `inset(0 ${((1 - clamp(qs[2] * 1.5)) * 100).toFixed(2)}% 0 0)`;
        teeth.forEach((t, i) => { const v = clamp((qs[2] - 0.12 - i * 0.045) / 0.3); t.style.strokeDashoffset = (1 - v).toFixed(3); t.style.fillOpacity = v.toFixed(3); });
        // ---- 3 · fabricate: mill head travels the arch, toolpath hatching fills behind it
        const q3 = qs[3];
        archDone.style.clipPath = `inset(0 ${((1 - q3) * 100).toFixed(2)}% 0 0)`;
        const onPath = q3 > 0.001 && q3 < 0.999 && stage === 3;
        mill.style.opacity = onPath ? 1 : 0;
        if (onPath) { const pt = centrePath.getPointAtLength(q3 * pathLen); mill.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`); }
        hatch.forEach((h, i) => { h.style.opacity = clamp((q3 - i * 0.055) / 0.22).toFixed(3); });
        // ---- 4 · deliver: fit checks land on each implant, badge stamps in
        checks.forEach((c, i) => { const v = clamp((qs[4] - 0.08 - i * 0.09) / 0.22); c.style.opacity = v; c.style.transform = `scale(${(0.5 + 0.5 * v).toFixed(3)})`; });
        const b = clamp((qs[4] - 0.62) / 0.25); badge.style.opacity = b; badge.style.transform = `scale(${(0.9 + 0.1 * b).toFixed(3)})`;
      };

      track(stepsEl, "centre");
      S.frames.push((now, dt, k) => {
        const focus = S.y + S.vh * (MOBILE.matches ? 0.8 : 0.5);
        let active = 1;
        for (let i = 0; i < bounds.length; i++) if (focus >= bounds[i].top) active = i + 1;
        const b = bounds[active - 1];
        const lp = clamp((focus - b.top) / Math.max(1, b.h));
        for (let s = 1; s <= 4; s++) q[s] = s < active ? 1 : s > active ? 0 : lp;
        setStage(active);
        let busy = false;
        for (let s = 1; s <= 4; s++) {
          if (Math.abs(q[s] - qs[s]) < 0.0005) { if (qs[s] !== q[s]) { qs[s] = q[s]; busy = true; } }
          else { qs[s] = lerp(qs[s], q[s], k); busy = true; }
        }
        if (busy) render();
        return busy;
      });
      render();
    }
  }

  // =========================================================================
  // Technology rail: vertical scroll drives a horizontal track while pinned
  // =========================================================================
  const rail = $("[data-rail]");
  if (rail) {
    const trackEl = $(".rail-track", rail);
    let shift = 0;
    const layout = () => {
      if (MOBILE.matches || RM) { rail.style.height = ""; trackEl.style.transform = ""; shift = 0; return; }
      shift = Math.max(0, trackEl.scrollWidth - trackEl.clientWidth);
      rail.style.height = `${Math.round(shift + S.vh)}px`;
    };
    layout();
    S.onMeasure.unshift(layout); // before tracks re-measure, since the height changes
    track(rail, "pin", (ps) => { if (shift) trackEl.style.transform = `translate3d(${(-ps * shift).toFixed(1)}px,0,0)`; });
  }

  // =========================================================================
  // Hero: rotating specialty word, and the case plan re-targets to match
  // =========================================================================
  const rotator = $(".rotator");
  if (rotator) {
    const words = $$(".rotator-word", rotator);
    const panel = $(".hero .panel");
    let states = {};
    try { states = JSON.parse(panel?.dataset.states || "{}"); } catch { states = {}; }
    const keyed = panel ? $$("[data-key]", panel) : [];
    if (panel && !RM) panel.dataset.state = ""; // blank sheet until the first word lands, so the first sketch draws in too
    let index = 0, timer = 0;
    const show = (n, animate) => {
      const prev = words[index];
      index = n;
      const next = words[n];
      words.forEach((w) => w.classList.remove("is-out"));
      if (animate && prev && prev !== next) { prev.classList.remove("is-current"); prev.classList.add("is-out"); setTimeout(() => prev.classList.remove("is-out"), 900); }
      else words.forEach((w) => w.classList.remove("is-current"));
      next.classList.add("is-current");
      if (!panel) return;
      const state = next.dataset.state, copy = states[state];
      const apply = () => { panel.dataset.state = state; if (copy) keyed.forEach((el) => { const v = copy[el.dataset.key]; if (v != null) el.textContent = v; }); };
      if (animate && !RM) { panel.classList.add("is-swapping"); setTimeout(() => { apply(); panel.classList.remove("is-swapping"); }, 260); }
      else apply();
    };
    const start = () => { if (RM || words.length < 2 || timer) return; timer = setInterval(() => { if (document.visibilityState === "visible") show((index + 1) % words.length, true); }, 4200); };
    // First word lands with the headline reveal; the loop starts afterwards.
    setTimeout(() => { show(0, false); start(); }, doc.classList.contains("intro") ? 1700 : 450);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") { clearInterval(timer); timer = 0; } else start(); });
  }

  // =========================================================================
  // Counters: count up once when they scroll into view
  // =========================================================================
  const counters = $$("[data-count]");
  if (counters.length) {
    const fmt = (n) => Math.round(n).toLocaleString("en-US");
    const run = (el) => {
      const target = Number(el.dataset.count) || 0;
      if (RM) { el.textContent = fmt(target); return; }
      const t0 = performance.now(), dur = 1500;
      const tick = (now) => { const t = clamp((now - t0) / dur); const e = 1 - Math.pow(1 - t, 3); el.textContent = fmt(target * e); if (t < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => { for (const e of entries) if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } }, { threshold: 0.4 });
      counters.forEach((el) => io.observe(el));
    } else counters.forEach(run);
  }

  // =========================================================================
  // Pointer details: magnetic buttons, card tilt + spotlight (fine pointers only)
  // =========================================================================
  if (FINE && !RM) {
    $$(".btn").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        b.style.transform = `translate(${(dx * 0.16).toFixed(1)}px, ${(dy * 0.22).toFixed(1)}px)`;
      });
      b.addEventListener("pointerleave", () => { b.style.transform = ""; });
    });
    $$("[data-tilt]").forEach((c) => {
      c.addEventListener("pointermove", (e) => {
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`); c.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
        c.style.transform = `perspective(1000px) rotateX(${((0.5 - y) * 3.5).toFixed(2)}deg) rotateY(${((x - 0.5) * 4.5).toFixed(2)}deg) translateY(-3px)`;
      });
      c.addEventListener("pointerleave", () => { c.style.transform = ""; });
    });
  }

  // =========================================================================
  // Solution cards pre-select the organisation type in the form
  // =========================================================================
  const orgType = $("#orgType");
  $$("[data-org-type]").forEach((a) => a.addEventListener("click", () => { if (orgType) orgType.value = a.dataset.orgType; }));

  // =========================================================================
  // Inquiry form
  // =========================================================================
  const form = $("#inquiry-form");
  if (form) {
    const status = $(".form-status", form);
    const setStatus = (msg, kind) => { status.textContent = msg; status.className = "form-status" + (kind ? ` is-${kind}` : ""); };
    const markInvalid = (el, invalid) => el.setAttribute("aria-invalid", String(invalid));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("#name", form), email = $("#email", form);
      const nameOk = name.value.trim().length > 0;
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
      markInvalid(name, !nameOk); markInvalid(email, !emailOk);
      if (!nameOk || !emailOk) { setStatus("Please add your name and a valid work email.", "error"); return; }
      form.classList.add("is-sending"); setStatus("Sending…");
      try {
        const res = await fetch(form.action, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) { form.reset(); setStatus("Thanks — your inquiry is in. We'll be in touch within one business day.", "success"); }
        else setStatus(data.error || "Something went wrong. Please email hello@customarch.dental.", "error");
      } catch { setStatus("We couldn't reach the server. Please email hello@customarch.dental.", "error"); }
      finally { form.classList.remove("is-sending"); }
    });
  }

  // =========================================================================
  // Footer year, first measurement
  // =========================================================================
  $$("[data-year]").forEach((el) => { el.textContent = String(new Date().getFullYear()); });
  measure(); wake();
})();
