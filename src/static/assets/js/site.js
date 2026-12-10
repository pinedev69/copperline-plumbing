/* site.js — local-business-site template (vanilla, no dependencies)
   header state · mobile menu · scroll reveals · live open/closed · rails · lightbox
   · menu filter/search · order form (mailto/sms) · ticker pause · expiring notices */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let TZ = "America/Chicago";
  try { TZ = JSON.parse(document.getElementById("biz-data").textContent).tz || TZ; } catch {}

  /* ---------- expiring seasonal blocks (data-expires="YYYY-MM-DD") ---------- */
  const todayISO = (() => {
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date()); }
    catch { return new Date().toISOString().slice(0, 10); }
  })();
  $$("[data-expires]").forEach((el) => { if (todayISO > el.dataset.expires) el.remove(); });

  /* ---------- header: solid on scroll, offset for mobile menu ---------- */
  const header = $("[data-header]");
  const setHeaderTop = () => {
    if (!header) return;
    const top = Math.max(0, header.getBoundingClientRect().top);
    document.documentElement.style.setProperty("--header-top", `${top}px`);
  };
  const onScroll = () => {
    // hysteresis: the sticky header shrinks when solid, which shifts the page a few px;
    // separate on/off thresholds stop it flickering at the boundary
    if (header) {
      const y = window.scrollY, solid = header.classList.contains("is-solid");
      if (!solid && y > 48) header.classList.add("is-solid");
      else if (solid && y < 4) header.classList.remove("is-solid");
    }
    setHeaderTop();
  };
  onScroll();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", setHeaderTop);

  /* ---------- mobile menu ---------- */
  const toggle = $(".menu-toggle");
  const nav = $("#site-nav");
  const behind = $$("main, footer, .announce, .skip");
  const setMenu = (open) => {
    if (!nav || !toggle) return;
    setHeaderTop();
    nav.classList.toggle("open", open);
    header.classList.toggle("menu-on", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.classList.toggle("menu-open", open);
    behind.forEach((el) => (el.inert = open));
    if (open) nav.querySelector("a").focus({ preventScroll: true });
  };
  toggle && toggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav && nav.classList.contains("open")) { setMenu(false); toggle.focus(); }
  });
  nav && nav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  matchMedia("(min-width: 1021px)").addEventListener("change", (e) => e.matches && setMenu(false));

  /* ---------- scroll reveals ---------- */
  // headings wipe up and photos open from a cropped frame; tagged here so markup stays plain
  $$("main .section h2:not(.no-rv)").forEach((el) => el.classList.add("rv-wipe"));
  $$("[data-stagger]").forEach((group) => {
    Array.from(group.children).forEach((el, i) => {
      el.classList.add("reveal");
      el.style.setProperty("--d", `${Math.min(i, 6) * 0.07}s`);
    });
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px" });
  $$(".reveal, .rv-wipe, .rv-mask, .cta-phone").forEach((el) => io.observe(el));
  // the steps line waits until most of the row is visible so the whole draw is seen
  const stepIo = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); stepIo.unobserve(e.target); } });
  }, { threshold: 0.5 });
  $$(".steps").forEach((el) => {
    $$(".step", el).forEach((s, i) => s.style.setProperty("--lit", `${i * 0.35}s`));
    stepIo.observe(el);
  });

  /* ---------- live open / closed status + today's hours ---------- */
  const bizEl = $("#biz-data");
  if (bizEl) {
    const biz = JSON.parse(bizEl.textContent);
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: biz.tz, weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date());
    const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
    const dayIdx = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
    const mins = Number(p.hour) * 60 + Number(p.minute);
    const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
    const fmt = (t) => { const [h, m] = t.split(":").map(Number); const hr = ((h + 11) % 12) + 1; return `${hr}${m ? ":" + String(m).padStart(2, "0") : ""} ${h >= 12 ? "PM" : "AM"}`; };
    const special = (biz.special || []).find((s) => s.date === todayISO);
    const today = special || biz.hours[dayIdx];
    let text, open = false;
    if (today.closed) {
      // find next open day
      let next = "";
      for (let k = 1; k <= 7; k++) {
        const d = new Date(Date.now() + k * 864e5);
        const iso = new Intl.DateTimeFormat("en-CA", { timeZone: biz.tz }).format(d);
        const sp = (biz.special || []).find((s) => s.date === iso);
        const h = sp || biz.hours[(dayIdx + k) % 7];
        if (!h.closed) { next = `${k === 1 ? "tomorrow" : biz.hours[(dayIdx + k) % 7].day} at ${fmt(h.open)}`; break; }
      }
      text = special ? `${special.note}${next ? ` · Opens ${next}` : ""}` : `Closed today${next ? ` · Opens ${next}` : ""}`;
    } else if (mins < toMin(today.open)) {
      text = `Opens today at ${fmt(today.open)}`;
    } else if (mins < toMin(today.close)) {
      open = true;
      text = `Open now · until ${fmt(today.close)}`;
      if (special && special.note) text = `${special.note} · until ${fmt(today.close)}`;
    } else {
      text = "Closed for today";
    }
    $$("[data-open-status]").forEach((el) => {
      el.textContent = text;
      el.classList.add("status", open ? "is-open" : "is-closed");
    });
    $$("[data-hours] li").forEach((li) => li.classList.toggle("is-today", Number(li.dataset.day) === dayIdx));
    if (special && special.note) $$("[data-hours-note]").forEach((el) => { el.textContent = `Today: ${special.note}`; el.hidden = false; });
  }

  /* ---------- horizontal rails ---------- */
  $$("[data-rail]").forEach((wrap) => {
    const rail = $(".rail", wrap);
    const count = $(".rail-count", wrap);
    const bar = $(".rail-progress span", wrap);
    const [prev, next] = $$(".round-btn", wrap);
    const cards = rail.children;
    const step = () => (cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : rail.clientWidth);
    const current = () => Math.round(rail.scrollLeft / step());
    const update = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      const atEnd = rail.scrollLeft >= max - 2;
      const i = atEnd ? cards.length : Math.min(current() + 1, cards.length);
      if (count) count.textContent = `${i} / ${cards.length}`;
      if (prev) prev.disabled = rail.scrollLeft <= 2;
      if (next) next.disabled = atEnd;
      if (bar) {
        const vis = Math.min(1, rail.clientWidth / rail.scrollWidth);
        bar.style.width = `${vis * 100}%`;
        bar.style.transform = `translateX(${max > 0 ? (rail.scrollLeft / max) * ((1 - vis) / vis) * 100 : 0}%)`;
      }
    };
    wrap.addEventListener("click", (e) => {
      const btn = e.target.closest(".round-btn");
      if (!btn) return;
      const i = Math.max(0, Math.min(cards.length - 1, current() + Number(btn.dataset.dir)));
      rail.scrollTo({ left: cards[i].offsetLeft - cards[0].offsetLeft, behavior: reduceMotion ? "auto" : "smooth" });
    });
    rail.addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    update();
  });

  /* ---------- lightbox (any [data-lightbox] group of buttons with data-full) ---------- */
  const groups = $$("[data-lightbox]");
  if (groups.length) {
    const dlg = document.createElement("dialog");
    dlg.className = "lightbox";
    dlg.setAttribute("aria-label", "Photo viewer");
    dlg.innerHTML = `<div class="lb-inner">
      <div class="lb-top"><p class="rail-count" aria-live="polite"></p>
        <button class="round-btn lb-close" type="button" aria-label="Close photo viewer"><svg class="ico"><use href="#i-close"/></svg></button></div>
      <figure class="lb-figure"><img alt=""></figure>
      <div class="lb-bottom"><p class="lb-caption"></p><div class="rail-nav">
        <button class="round-btn" type="button" data-dir="-1" aria-label="Previous photo"><svg class="ico"><use href="#i-arrow"/></svg></button>
        <button class="round-btn" type="button" data-dir="1" aria-label="Next photo"><svg class="ico"><use href="#i-arrow"/></svg></button></div></div>
    </div>`;
    document.body.append(dlg);
    const img = $("img", dlg), cap = $(".lb-caption", dlg), cnt = $(".rail-count", dlg);
    let shots = [], index = 0, opener = null;
    const show = (i) => {
      index = (i + shots.length) % shots.length;
      const s = shots[index];
      img.src = s.dataset.full; img.alt = s.dataset.alt || s.dataset.caption || "";
      img.style.animation = "none"; void img.offsetWidth; img.style.animation = "";
      cap.textContent = s.dataset.caption || "";
      cnt.textContent = `${index + 1} / ${shots.length}`;
    };
    groups.forEach((g) => g.addEventListener("click", (e) => {
      const b = e.target.closest("[data-full]");
      if (!b) return;
      shots = $$("[data-full]", g).filter((x) => x.offsetParent !== null);
      opener = b;
      show(shots.indexOf(b));
      dlg.showModal();
    }));
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg || e.target.closest(".lb-close")) return dlg.close();
      const nb = e.target.closest("[data-dir]");
      if (nb) show(index + Number(nb.dataset.dir));
    });
    dlg.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") show(index + 1);
      if (e.key === "ArrowLeft") show(index - 1);
    });
    dlg.addEventListener("close", () => opener && opener.focus());
  }

  /* ---------- gallery filter chips ---------- */
  $$("[data-filter-group]").forEach((bar) => {
    const target = $(bar.dataset.filterGroup);
    bar.addEventListener("click", (e) => {
      const t = e.target.closest("[data-filter]");
      if (!t) return;
      $$("[data-filter]", bar).forEach((b) => b.setAttribute("aria-pressed", String(b === t)));
      const f = t.dataset.filter;
      $$("[data-tags]", target).forEach((el) => { el.hidden = f !== "all" && !el.dataset.tags.split(" ").includes(f); });
    });
  });

  /* ---------- menu page: category tabs + search ---------- */
  const menuRoot = $("[data-menu]");
  if (menuRoot) {
    const tabs = $$("[data-cat-tab]");
    const search = $("#list-search");
    const empty = $(".menu-empty");
    let cat = "all";
    const apply = () => {
      const q = (search.value || "").trim().toLowerCase();
      let shown = 0;
      $$(".menu-cat", menuRoot).forEach((sec) => {
        const inCat = cat === "all" || sec.id === cat;
        let n = 0;
        $$(".menu-item", sec).forEach((it) => {
          const hit = inCat && (!q || it.textContent.toLowerCase().includes(q));
          it.hidden = !hit; if (hit) n++;
        });
        sec.hidden = n === 0; shown += n;
      });
      empty.hidden = shown > 0;
    };
    tabs.forEach((t) => t.addEventListener("click", () => {
      cat = t.dataset.catTab;
      tabs.forEach((x) => x.setAttribute("aria-pressed", String(x === t)));
      apply();
    }));
    search.addEventListener("input", apply);
  }

  /* ---------- order request form -> email or text (no server needed) ---------- */
  $$("form[data-order-form]").forEach((form) => {
    const minDate = new Date(Date.now() + 2 * 864e5);
    const dateInput = $('input[type="date"]', form);
    if (dateInput) dateInput.min = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(minDate);
    const body = () => {
      const d = new FormData(form);
      return [
        `Name: ${d.get("name") || ""}`,
        `Phone: ${d.get("phone") || ""}`,
        `Preferred date: ${d.get("date") || ""}`,
        `Service / item: ${d.get("item") || ""}`,
        "",
        `${d.get("message") || ""}`,
      ].join("\n");
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const d = new FormData(form);
      const subject = `Request: ${d.get("item") || "quote"} for ${d.get("date") || "soonest available"}`;
      location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body())}`;
      const ok = $(".form-ok", form); if (ok) ok.hidden = false;
    });
    const sms = $("[data-sms]", form);
    sms && sms.addEventListener("click", () => {
      if (!form.reportValidity()) return;
      location.href = `${form.dataset.sms}?&body=${encodeURIComponent("Request\n" + body())}`;
    });
  });

  /* ---------- ticker pause control ---------- */
  $$(".ticker").forEach((t) => {
    const b = $(".ticker-toggle", t);
    if (reduceMotion) t.classList.add("is-paused");
    b && b.addEventListener("click", () => {
      const paused = t.classList.toggle("is-paused");
      b.setAttribute("aria-label", paused ? "Play scrolling text" : "Pause scrolling text");
      b.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-${paused ? "play" : "pause"}"/></svg>`;
    });
  });

  /* ---------- lazy map: load the iframe only when it nears the viewport ---------- */
  $$("iframe[data-src]").forEach((f) => {
    const mio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { f.src = f.dataset.src; mio.disconnect(); } }), { rootMargin: "300px" });
    mio.observe(f);
  });
})();
