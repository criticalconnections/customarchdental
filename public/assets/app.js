/* CustomArch Dental — landing page behaviour (no dependencies). */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // ---- Header state -------------------------------------------------------
  const header = $(".site-header");
  const onScroll = () => header && header.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // ---- Mobile navigation --------------------------------------------------
  const toggle = $(".nav-toggle");
  const menu = $("#nav-menu");
  if (toggle && menu) {
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      menu.classList.toggle("is-open", open);
    };
    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    menu.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
  }

  // ---- Reveal on scroll ---------------------------------------------------
  const revealables = $$("[data-reveal]");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) { entry.target.classList.add("is-visible"); io.unobserve(entry.target); }
      }
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.1 });
    revealables.forEach((el) => io.observe(el));
  } else {
    revealables.forEach((el) => el.classList.add("is-visible"));
  }

  // ---- Solution cards pre-select the organisation type --------------------
  const orgType = $("#orgType");
  $$("[data-org-type]").forEach((a) => {
    a.addEventListener("click", () => { if (orgType) orgType.value = a.dataset.orgType; });
  });

  // ---- Inquiry form -------------------------------------------------------
  const form = $("#inquiry-form");
  if (form) {
    const status = $(".form-status", form);
    const setStatus = (msg, kind) => {
      status.textContent = msg;
      status.className = "form-status" + (kind ? ` is-${kind}` : "");
    };
    const markInvalid = (el, invalid) => el.setAttribute("aria-invalid", String(invalid));

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("#name", form);
      const email = $("#email", form);
      let ok = true;
      markInvalid(name, !(ok = name.value.trim().length > 0 && ok));
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
      markInvalid(email, !emailOk);
      if (!name.value.trim() || !emailOk) {
        setStatus("Please add your name and a valid work email.", "error");
        return;
      }

      form.classList.add("is-sending");
      setStatus("Sending…");
      try {
        const res = await fetch(form.action, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          form.reset();
          setStatus("Thanks — your inquiry is in. We'll be in touch within one business day.", "success");
        } else {
          setStatus(data.error || "Something went wrong. Please email hello@customarch.dental.", "error");
        }
      } catch {
        setStatus("We couldn't reach the server. Please email hello@customarch.dental.", "error");
      } finally {
        form.classList.remove("is-sending");
      }
    });
  }

  // ---- Footer year --------------------------------------------------------
  $$("[data-year]").forEach((el) => { el.textContent = String(new Date().getFullYear()); });
})();
