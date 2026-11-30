/* ZB Dream Homes site script.
   No third-party scripts and no network calls unless a lead endpoint is configured
   (data-endpoint on #flow, or window.ZB_CONFIG.endpoint). Without one, requests go
   out as a text the visitor sends from their own phone, and the page says so. */
(() => {
  "use strict";

  const root = document.documentElement;
  root.classList.add("js");

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const PHONE = "+14135120879";
  const PHONE_DISPLAY = "(413) 512-0879";
  const ua = navigator.userAgent || "";
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const canText = isIOS || isAndroid;

  // iOS reads "&body=", Android and the RFC 5724 form read "?body=".
  const smsHref = (body) => body
    ? "sms:" + PHONE + (isIOS ? "&body=" : "?body=") + encodeURIComponent(body)
    : "sms:" + PHONE;

  /* ---------- Storage that never throws ---------- */
  const store = {
    get(k) { try { return JSON.parse(window.sessionStorage.getItem(k) || "null"); } catch (e) { return null; } },
    set(k, v) { try { window.sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
    del(k) { try { window.sessionStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  /* ---------- Measurement hook (loads nothing; ready for GA4 or Tag Manager) ---------- */
  window.dataLayer = window.dataLayer || [];
  function track(event, params) {
    const payload = Object.assign({ event }, params || {});
    try { window.dataLayer.push(payload); } catch (e) { /* ignore */ }
    document.dispatchEvent(new CustomEvent("zb:track", { detail: payload }));
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-track]");
    if (t) track(t.dataset.track, { where: t.dataset.where || "" });
  });

  // First-touch campaign tags, kept for the session so a lead can be tied to its source.
  (function captureAttribution() {
    const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "gbraid", "wbraid", "fbclid"];
    const params = new URLSearchParams(window.location.search);
    const found = {};
    keys.forEach((k) => { const v = params.get(k); if (v) found[k] = v.slice(0, 200); });
    if (Object.keys(found).length && !store.get("zb-attr")) {
      store.set("zb-attr", Object.assign({ landing: window.location.pathname, at: new Date().toISOString() }, found));
    }
  })();

  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Reveals ---------- */
  const revealEls = $$("[data-reveal]");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add("is-visible"); io.unobserve(entry.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------- Scroll effects: header, parallax (desktop only), roofline, before/after ---------- */
  const header = $("#site-header");
  const parallaxEls = finePointer && window.innerWidth >= 900 ? $$("[data-parallax]") : [];
  const rooflineWrap = $(".roofline");
  const rooflineBack = $(".roofline-back");
  const scroller = $("#transform-scroller");
  const sticky = $("#transform-sticky");
  const compare = $("#compare");
  const range = $("#compare-range");
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  let lastP = -1;

  function setCompare(p) {
    if (!compare || Math.abs(p - lastP) < 0.0005) return;
    lastP = p;
    compare.style.setProperty("--p", p.toFixed(4));
    if (range) {
      const pct = Math.round(p * 100);
      range.value = String(pct);
      range.setAttribute("aria-valuetext", pct <= 2 ? "Showing the before photo" : pct >= 98 ? "Showing the after photo" : pct + " percent after");
    }
  }
  if (range) range.addEventListener("input", () => { lastP = -1; setCompare(Number(range.value) / 100); });

  let ticking = false;
  function onFrame() {
    ticking = false;
    const vh = window.innerHeight;
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
    if (reduceMotion) return;
    for (const el of parallaxEls) {
      const box = el.parentElement.getBoundingClientRect();
      if (box.bottom < -120 || box.top > vh + 120) continue;
      const max = box.height * 0.035;
      const offset = clamp((box.top + box.height / 2 - vh / 2) * -(parseFloat(el.dataset.parallax) || 0.05), -max, max);
      el.style.translate = "0 " + offset.toFixed(1) + "px";
    }
    if (rooflineWrap && rooflineBack) {
      const r = rooflineWrap.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) rooflineBack.style.translate = ((0.5 - (vh - r.top) / (vh + r.height)) * 70).toFixed(1) + "px 0";
    }
    if (scroller && sticky) {
      const r = scroller.getBoundingClientRect();
      const travel = r.height - sticky.offsetHeight;
      if (travel > 0 && r.bottom > 0 && r.top < vh) setCompare(clamp((-r.top / travel - 0.1) / 0.75, 0, 1));
    }
  }
  const requestFrame = () => { if (!ticking) { ticking = true; window.requestAnimationFrame(onFrame); } };
  window.addEventListener("scroll", requestFrame, { passive: true });
  window.addEventListener("resize", requestFrame);
  onFrame();
  if (reduceMotion) setCompare(0.5);

  /* ---------- Mobile bar: visible everywhere except over the estimate card ---------- */
  const mobileBar = $("#mobile-bar");
  const card = $("#estimate-card");
  if (mobileBar && card && "IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((e) => mobileBar.classList.toggle("is-hidden", e.isIntersecting));
    }, { threshold: 0.02 }).observe(card);
  }

  /* ---------- Guided estimate flow ---------- */
  const flowEl = $("#flow");
  if (!flowEl) return;
  const screenEl = $("#flow-screen");
  const stepEl = $("#flow-step");
  const backBtn = $("#flow-back");
  const progressFill = $("#flow-progress-fill");
  const ENDPOINT = (window.ZB_CONFIG && window.ZB_CONFIG.endpoint) || flowEl.dataset.endpoint || "";
  const MODE = ENDPOINT ? "endpoint" : canText ? "sms" : "desktop";
  const SAVE_KEY = "zb-flow";

  const SERVICES = {
    repair: { label: "Roof repair", sub: "Leak, missing shingles, storm damage", path: ["R1", "R2"], roof: true },
    replacement: { label: "Roof replacement", sub: "Worn out, or more than one problem", path: ["P1", "P2", "P3"], roof: true },
    dormer: { label: "A dormer or addition", sub: "Ask about it first", path: ["D1"], roof: true },
    other: { label: "Other work", sub: "Siding, kitchen, bathroom, remodeling", path: ["O1", "O2"], roof: false },
    notsure: { label: "Not sure", sub: "Tell us what you're noticing", path: ["N1"], roof: true },
  };
  const SIGNS = $$(".sign").map((s) => s.textContent.trim());
  const TAIL = ["S2", "S3", "S4"];
  const NE = ["MA", "CT", "RI", "VT", "NH", "ME"];
  const US = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
  const TOWNS = [
    "Chicopee, MA", "Springfield, MA", "Holyoke, MA", "West Springfield, MA", "Westfield, MA", "Agawam, MA", "Ludlow, MA",
    "South Hadley, MA", "Granby, MA", "Wilbraham, MA", "Longmeadow, MA", "East Longmeadow, MA", "Hampden, MA", "Easthampton, MA",
    "Northampton, MA", "Hadley, MA", "Amherst, MA", "Belchertown, MA", "Palmer, MA", "Monson, MA", "Southwick, MA", "Ware, MA",
    "Greenfield, MA", "Pittsfield, MA", "Worcester, MA", "Boston, MA", "Enfield, CT", "Suffield, CT", "Hartford, CT", "New Haven, CT",
    "Providence, RI", "Warwick, RI", "Brattleboro, VT", "Burlington, VT", "Rutland, VT", "Keene, NH", "Manchester, NH", "Concord, NH",
    "Nashua, NH", "Portland, ME", "Bangor, ME", "Augusta, ME",
  ];

  const SCREENS = {
    S1: { type: "single", key: "service", q: "What do you need help with?", help: "Pick the closest one. You can change it later.",
      options: () => Object.keys(SERVICES).map((v) => ({ value: v, label: SERVICES[v].label, sub: SERVICES[v].sub })) },
    R1: { type: "multi", key: "seeing", q: "What are you seeing?", help: "Tap any that apply.",
      options: ["Leak or water stain inside", "Missing or blown-off shingles", "Damage after a storm or fallen branch", "Flashing pulled away (chimney, vent, wall)", "Ice dams", "Something else", "Not sure"] },
    R2: { type: "single", key: "leaking", q: "Is water coming in right now?", options: ["Yes, it's leaking now", "No", "Not sure"] },
    P1: { type: "multi", key: "why", q: "What's making you think about a new roof?", help: "Tap any that apply.",
      options: ["It's getting old", "Leaks in more than one place", "Storm damage", "Buying or selling the house", "Insurance asked about it", "Something else", "Not sure"] },
    P2: { type: "single", key: "roofAge", q: "Roughly how old is the roof?", help: "A guess is fine.", options: ["Under 10 years", "10 to 20 years", "Over 20 years", "Not sure"] },
    P3: { type: "multi", key: "prefs", q: "Anything you already know you want?", help: "Optional. ZB Dream Homes will tell you what fits the house after a look.",
      options: ["Asphalt shingles", "Metal", "Same as now", "No preference"], skippable: true },
    D1: { type: "multi", key: "dormer", q: "Tell us what you have in mind",
      help: "ZB Dream Homes talks these through first. Whether a dormer or addition fits your house, and whether it's work ZB takes on, gets decided after a conversation and a look.",
      options: ["More headroom upstairs", "An extra room", "More light", "Not sure yet"], note: { key: "dormerNote", label: "Anything else?" } },
    O1: { type: "single", key: "otherKind", q: "Which kind of work?", options: ["Siding", "Kitchen", "Bathroom", "General remodeling or repairs"] },
    O2: { type: "text", key: "otherNote", q: "In a sentence, what are you hoping to do?", help: "Optional. For example: \"Replace the tub with a walk-in shower.\"", skippable: true },
    N1: { type: "multi", key: "noticed", q: "What have you noticed?", help: "Tap any that apply, or skip.", options: SIGNS,
      note: { key: "noticedNote", label: "Anything else?" }, skippable: true },
    S2: { type: "town", q: "Where is the house?", help: "Town and state is enough for now." },
    S3: { type: "single", key: "timing", q: "When are you hoping to get it done?", options: ["As soon as possible", "In the next 3 months", "3 to 6 months out", "Just planning"] },
    S4: { type: "contact", q: "Where should ZB Dream Homes reach you?" },
    S5: { type: "review", q: "Check your request" },
    C1: { type: "confirm" },
  };

  let state = fresh();
  function fresh() { return { a: { method: "Call" }, cur: "S1", done: null, returnTo: null, id: null, startedAt: null }; }
  // Each forward step adds one history entry so the phone's Back gesture steps back.
  // depth counts entries above the flow's base entry; finishing collapses them.
  let depth = 0;
  let ignorePop = false;
  if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  const path = () => ["S1"].concat(SERVICES[state.a.service] ? SERVICES[state.a.service].path : [], TAIL);
  const service = () => SERVICES[state.a.service];
  const save = () => { if (!state.done) store.set(SAVE_KEY, { a: state.a, cur: state.cur, ts: Date.now() }); };

  /* DOM helper */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    });
    kids.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return el;
  }

  const digits = (s) => String(s || "").replace(/\D/g, "");
  const validPhone = (v) => { const d = digits(v); return d.length === 10 || (d.length === 11 && d[0] === "1"); };
  const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());
  function formatPhone(v) {
    let d = digits(v);
    if (d.length === 11 && d[0] === "1") d = d.slice(1);
    return d.length === 10 ? "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6) : String(v || "").trim();
  }
  const list = (v) => (Array.isArray(v) && v.length ? v.join(", ") : "");

  /* Navigation */
  function scrollToCard() {
    const top = card.getBoundingClientRect().top;
    const headerH = header ? header.offsetHeight : 0;
    if (top < headerH || top > window.innerHeight * 0.4) {
      window.scrollTo({ top: top + window.scrollY - headerH - 8, behavior: reduceMotion ? "auto" : "smooth" });
    }
  }

  function goTo(id, opts) {
    const o = Object.assign({ push: true, focus: true, scroll: true }, opts || {});
    state.cur = id;
    if (o.push) { depth += 1; window.history.pushState({ zbStep: id, depth }, "", window.location.href); }
    render(o);
    save();
  }

  function finish(mode) {
    state.done = mode;
    store.del(SAVE_KEY);
    state.cur = "C1";
    render({ focus: true, scroll: true });
    if (depth > 0) { ignorePop = true; window.history.go(-depth); }
    else window.history.replaceState({ zbStep: "C1", depth: 0 }, "", window.location.href);
  }

  function next() {
    if (state.returnTo && state.cur !== state.returnTo) { const r = state.returnTo; state.returnTo = null; goTo(r); return; }
    const p = path();
    const i = p.indexOf(state.cur);
    if (i >= 0 && i < p.length - 1) goTo(p[i + 1]);
  }

  backBtn.addEventListener("click", () => {
    if (depth > 0) { window.history.back(); return; }
    const p = path();
    const i = p.indexOf(state.cur);
    if (state.cur === "S5") goTo("S4", { push: false });
    else if (i > 0) goTo(p[i - 1], { push: false });
  });

  window.addEventListener("popstate", (e) => {
    if (ignorePop) {
      ignorePop = false; depth = 0;
      window.history.replaceState({ zbStep: "C1", depth: 0 }, "", window.location.href);
      return;
    }
    const id = e.state && e.state.zbStep;
    if (state.done || !id || !SCREENS[id] || id === "C1") return;
    depth = e.state.depth || 0;
    state.cur = id;
    render({ focus: true, scroll: true });
    save();
  });

  /* Rendering */
  function render(o) {
    const opts = Object.assign({ focus: false, scroll: false }, o || {});
    const def = SCREENS[state.cur];
    flowEl.classList.toggle("is-done", state.cur === "C1");
    screenEl.textContent = "";
    screenEl.classList.remove("is-in");
    if (!reduceMotion) { void screenEl.offsetWidth; screenEl.classList.add("is-in"); }

    const p = path();
    const i = p.indexOf(state.cur);
    backBtn.hidden = state.cur === "S1" || state.cur === "C1";
    let pct = 0;
    if (state.cur === "C1") { stepEl.textContent = ""; pct = 100; }
    else if (state.cur === "S5") { stepEl.textContent = "Review"; pct = 96; }
    else if (state.cur === "S1" && !state.a.service) { stepEl.textContent = "Takes about a minute"; pct = 6; }
    else { stepEl.textContent = "Step " + (i + 1) + " of " + p.length; pct = Math.round(((i + 1) / p.length) * 100); }
    progressFill.style.setProperty("--progress", pct + "%");

    if (state.restored) {
      screenEl.append(h("p", { class: "restored" }, "We kept your answers from before.",
        h("button", { type: "button", class: "text-btn", onclick: startOver }, "Start over")));
      state.restored = false;
    }

    if (def.type !== "confirm") {
      screenEl.append(h("h3", { class: "flow-q", id: "flow-q", tabindex: "-1" }, def.q));
      if (def.help) screenEl.append(h("p", { class: "flow-help" }, def.help));
    }
    const body = h("div", { class: "flow-body" });
    screenEl.append(body);
    ({ single: renderSingle, multi: renderMulti, text: renderText, town: renderTown, contact: renderContact, review: renderReview, confirm: renderConfirm })[def.type](def, body);

    track("estimate_step_view", { step: state.cur, service: state.a.service || "" });
    if (opts.scroll) scrollToCard();
    if (opts.focus) {
      const target = $("#flow-q", screenEl) || $("h3", screenEl);
      if (target) target.focus({ preventScroll: true });
    }
  }

  function actions(primaryLabel, onPrimary, skip) {
    return h("div", { class: "flow-actions" },
      h("button", { type: "submit", class: "btn btn-primary" }, primaryLabel),
      skip ? h("button", { type: "button", class: "text-btn", onclick: skip }, "Skip this") : null);
  }

  function renderSingle(def, body) {
    const opts = typeof def.options === "function" ? def.options() : def.options.map((v) => ({ value: v, label: v }));
    const wrap = h("div", { class: "opt-list" + (opts.length === 4 && !opts[0].sub ? " two" : "") });
    opts.forEach((opt) => {
      const pressed = state.a[def.key] === opt.value;
      wrap.append(h("button", {
        type: "button", class: "opt", "aria-pressed": pressed ? "true" : "false",
        onclick: () => choose(def, opt.value),
      }, h("strong", {}, opt.label), opt.sub ? h("small", {}, opt.sub) : null));
    });
    body.append(wrap);
    if (state.cur === "R2" && state.a.leaking === "Yes, it's leaking now") body.append(leakNote());
  }

  function leakNote() {
    return h("div", {},
      h("p", { class: "flow-notice flow-notice-warn" }, "If water is coming in now, calling is fastest. You can also keep going and send the request."),
      h("div", { class: "flow-actions" },
        h("button", { type: "button", class: "btn btn-primary", onclick: next }, "Keep going"),
        h("a", { class: "btn btn-outline", href: "tel:" + PHONE, "data-track": "call_click", "data-where": "flow_leak" }, "Call " + PHONE_DISPLAY)));
  }

  function choose(def, value) {
    if (!state.startedAt) state.startedAt = Date.now();
    const changedService = def.key === "service" && state.a.service !== value;
    state.a[def.key] = value;
    if (changedService) state.returnTo = null;
    track("estimate_answer", { step: state.cur, value: def.key === "service" ? value : "" });
    if (state.cur === "R2" && value === "Yes, it's leaking now") {
      if (!state.a.timing) state.a.timing = "As soon as possible";
      save();
      render({ focus: false });
      const note = $(".flow-notice", screenEl);
      if (note) note.setAttribute("tabindex", "-1"), note.focus({ preventScroll: false });
      return;
    }
    save();
    next();
  }

  function renderMulti(def, body) {
    const selected = new Set(state.a[def.key] || []);
    const form = h("form", { novalidate: true, onsubmit: (e) => { e.preventDefault(); commitNote(); next(); } });
    const chips = h("div", { class: "chips", role: "group", "aria-labelledby": "flow-q" });
    def.options.forEach((label) => {
      chips.append(h("button", {
        type: "button", class: "chip", "aria-pressed": selected.has(label) ? "true" : "false",
        onclick: (e) => {
          const on = e.currentTarget.getAttribute("aria-pressed") !== "true";
          e.currentTarget.setAttribute("aria-pressed", on ? "true" : "false");
          on ? selected.add(label) : selected.delete(label);
          state.a[def.key] = def.options.filter((o) => selected.has(o));
          save();
        },
      }, label));
    });
    form.append(chips);
    let noteEl = null;
    if (def.note) {
      noteEl = h("textarea", { id: "note-" + def.key, rows: "3", maxlength: "600" });
      noteEl.value = state.a[def.note.key] || "";
      form.append(h("div", { class: "field" }, h("label", { for: noteEl.id }, def.note.label, h("span", { class: "optional" }, "optional")), noteEl));
    }
    function commitNote() { if (noteEl) state.a[def.note.key] = noteEl.value.trim(); if (!state.startedAt) state.startedAt = Date.now(); }
    form.append(actions("Next", null, def.skippable ? () => { commitNote(); next(); } : null));
    body.append(form);
  }

  function renderText(def, body) {
    const ta = h("textarea", { id: "text-" + def.key, rows: "3", maxlength: "600" });
    ta.value = state.a[def.key] || "";
    const form = h("form", { novalidate: true, onsubmit: (e) => { e.preventDefault(); state.a[def.key] = ta.value.trim(); next(); } },
      h("div", { class: "field" }, h("label", { for: ta.id }, "Your project", h("span", { class: "optional" }, "optional")), ta),
      actions("Next", null, () => { state.a[def.key] = ta.value.trim(); next(); }));
    body.append(form);
  }

  function ensureDatalist() {
    if ($("#town-options")) return;
    const dl = h("datalist", { id: "town-options" });
    TOWNS.forEach((t) => dl.append(h("option", { value: t })));
    document.body.append(dl);
  }

  function regionNotice(value) {
    const m = String(value || "").match(/,\s*([A-Za-z]{2})\s*$/);
    const code = m ? m[1].toUpperCase() : "";
    return code && US.includes(code) && !NE.includes(code);
  }

  function renderTown(def, body) {
    ensureDatalist();
    const input = h("input", {
      id: "town", type: "text", list: "town-options", autocomplete: "address-level2", autocapitalize: "words",
      enterkeyhint: "next", "aria-describedby": "town-hint", required: true,
    });
    input.value = state.a.town || "";
    const err = h("p", { class: "field-error", id: "town-error", role: "alert", hidden: true }, "Enter the town and state where the work is, like \"Ludlow, MA\".");
    const notice = h("p", { class: "flow-notice", hidden: !regionNotice(input.value) }, "ZB Dream Homes is based in Chicopee and works across New England. You can still send this and ZB will let you know.");
    input.addEventListener("input", () => {
      state.a.town = input.value.trim();
      if (state.a.town.length > 1) { err.hidden = true; input.setAttribute("aria-invalid", "false"); }
      notice.hidden = !regionNotice(input.value);
      save();
    });
    const form = h("form", { novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      state.a.town = input.value.trim();
      if (state.a.town.length < 2) {
        err.hidden = false; input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", "town-hint town-error"); input.focus();
        return;
      }
      next();
    } },
      h("div", { class: "field" },
        h("label", { for: "town" }, "Town and state"),
        h("span", { class: "hint", id: "town-hint" }, "For example: Ludlow, MA"),
        input, err),
      notice,
      actions("Next"));
    body.append(form);
  }

  function renderContact(def, body) {
    const roof = !service() || service().roof;
    body.append(h("p", { class: "flow-help flow-help-lead" }, roof
      ? "ZB Dream Homes will call or text you to talk it through and set up a time to look at the roof."
      : "ZB Dream Homes will call or text you to talk it through and set up a time to see the space."));
    const name = h("input", { id: "name", type: "text", autocomplete: "name", autocapitalize: "words", enterkeyhint: "next", required: true });
    name.value = state.a.name || "";
    const phone = h("input", { id: "phone", type: "tel", autocomplete: "tel", inputmode: "tel", enterkeyhint: "done", required: true, "aria-describedby": "phone-hint" });
    phone.value = state.a.phone || "";
    const nameErr = h("p", { class: "field-error", id: "name-error", role: "alert", hidden: true }, "Enter your name so ZB knows who to ask for.");
    const phoneErr = h("p", { class: "field-error", id: "phone-error", role: "alert", hidden: true }, "Enter a 10-digit phone number with area code, like 413 555 0100.");
    const email = h("input", { id: "email", type: "email", autocomplete: "email", inputmode: "email" });
    email.value = state.a.email || "";
    const emailErr = h("p", { class: "field-error", id: "email-error", role: "alert", hidden: true }, "Check the email address, or leave it blank.");
    const emailField = h("div", { class: "field", hidden: !state.a.email },
      h("label", { for: "email" }, "Email", h("span", { class: "optional" }, "optional")), email, emailErr);
    const emailToggle = h("button", { type: "button", class: "text-btn", hidden: !!state.a.email, onclick: () => { emailField.hidden = false; emailToggle.hidden = true; email.focus(); } }, "Prefer email? Add it");
    const honeypot = h("div", { class: "hp", "aria-hidden": "true" }, h("label", {}, "Company", h("input", { type: "text", name: "company", tabindex: "-1", autocomplete: "off", id: "hp-company" })));

    const seg = h("div", { class: "seg", role: "group", "aria-labelledby": "method-label" });
    ["Call", "Text"].forEach((m) => {
      seg.append(h("button", { type: "button", "aria-pressed": state.a.method === m ? "true" : "false", onclick: (e) => {
        state.a.method = m; $$("button", seg).forEach((b) => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false")); save();
      } }, m));
    });

    [name, phone, email].forEach((el) => el.addEventListener("input", () => {
      state.a.name = name.value.trim(); state.a.phone = phone.value.trim(); state.a.email = email.value.trim();
      if (el === name && state.a.name.length > 1) { nameErr.hidden = true; name.setAttribute("aria-invalid", "false"); }
      if (el === phone && validPhone(phone.value)) { phoneErr.hidden = true; phone.setAttribute("aria-invalid", "false"); }
      if (el === email && (!email.value || validEmail(email.value))) { emailErr.hidden = true; email.setAttribute("aria-invalid", "false"); }
      save();
    }));

    function validate() {
      state.a.name = name.value.trim(); state.a.phone = phone.value.trim(); state.a.email = email.value.trim();
      const okName = state.a.name.length > 1;
      const okPhone = validPhone(state.a.phone);
      const okEmail = !state.a.email || validEmail(state.a.email);
      nameErr.hidden = okName; name.setAttribute("aria-invalid", okName ? "false" : "true");
      name.setAttribute("aria-describedby", okName ? "" : "name-error");
      phoneErr.hidden = okPhone; phone.setAttribute("aria-invalid", okPhone ? "false" : "true");
      phone.setAttribute("aria-describedby", okPhone ? "phone-hint" : "phone-hint phone-error");
      emailErr.hidden = okEmail; email.setAttribute("aria-invalid", okEmail ? "false" : "true");
      const bad = !okName ? name : !okPhone ? phone : !okEmail ? email : null;
      if (bad) bad.focus();
      save();
      return !bad;
    }

    const notice = {
      endpoint: "We send these details to ZB Dream Homes only to reply about this project. They're kept in ZB's private request log. We don't sell them or add you to marketing messages.",
      sms: "Nothing is stored on this website. Your request goes as a text from your own phone to 413-512-0879, and only ZB Dream Homes sees it.",
      desktop: "Nothing is sent from this page. Next you'll see your request, ready to text or read out on a call.",
    }[MODE];
    const primary = { endpoint: "Send my request", sms: "Text my request", desktop: "Show my request" }[MODE];

    const failBox = h("div", { id: "send-fail", hidden: true });
    const form = h("form", { novalidate: true, onsubmit: (e) => { e.preventDefault(); if (validate()) submit(failBox); } },
      h("div", { class: "field" }, h("label", { for: "name" }, "Your name"), name, nameErr),
      h("div", { class: "field" }, h("label", { for: "phone" }, "Phone number"), h("span", { class: "hint", id: "phone-hint" }, "10 digits, with area code"), phone, phoneErr),
      h("div", { class: "field" }, h("span", { class: "field-label", id: "method-label" }, "Best way to reach you"), seg),
      emailToggle, emailField, honeypot,
      h("p", { class: "data-notice" }, notice, " ", h("a", { href: "privacy.html" }, "Privacy")),
      failBox,
      h("div", { class: "flow-actions" },
        h("button", { type: "submit", class: "btn btn-primary", id: "submit-btn" }, primary),
        MODE !== "desktop" ? h("button", { type: "button", class: "text-btn", onclick: () => { if (validate()) goTo("S5"); } }, "Review first") : null));
    body.append(form);
  }

  /* Request summary, used for the review screen, the text message and the endpoint */
  function rows() {
    const a = state.a;
    const s = service();
    const r = [["Service", s ? s.label : "", "S1"]];
    if (a.service === "repair") {
      r.push(["Seeing", list(a.seeing) || "Not sure", "R1"]);
      r.push(["Leaking now", a.leaking ? a.leaking.replace("Yes, it's leaking now", "Yes") : "Not sure", "R2"]);
    } else if (a.service === "replacement") {
      r.push(["Why", list(a.why) || "Not sure", "P1"]);
      r.push(["Roof age", a.roofAge || "Not sure", "P2"]);
      if (list(a.prefs)) r.push(["Preferences", list(a.prefs), "P3"]);
    } else if (a.service === "dormer") {
      r.push(["Ideas", list(a.dormer) || "Not sure yet", "D1"]);
      if (a.dormerNote) r.push(["Notes", a.dormerNote, "D1"]);
    } else if (a.service === "other") {
      r.push(["Kind of work", a.otherKind || "", "O1"]);
      if (a.otherNote) r.push(["Details", a.otherNote, "O2"]);
    } else if (a.service === "notsure") {
      if (list(a.noticed)) r.push(["Noticed", list(a.noticed), "N1"]);
      if (a.noticedNote) r.push(["Notes", a.noticedNote, "N1"]);
    }
    r.push(["Town", a.town || "", "S2"]);
    r.push(["Timing", a.timing || "", "S3"]);
    r.push(["Name", a.name || "", "S4"]);
    r.push(["Phone", formatPhone(a.phone) + " (prefers " + (a.method || "Call").toLowerCase() + ")", "S4"]);
    if (a.email) r.push(["Email", a.email, "S4"]);
    return r;
  }
  const requestText = () => ["Estimate request from zbdreamhomes.com"].concat(rows().map(([k, v]) => k + ": " + v)).join("\n");

  function renderReview(def, body) {
    const dl = h("dl", { class: "review-list" });
    rows().forEach(([k, v, step]) => {
      dl.append(h("div", { class: "review-row" },
        h("dt", {}, k), h("dd", {}, v || "None"),
        h("button", { type: "button", class: "text-btn", "aria-label": "Change " + k.toLowerCase(), onclick: () => { state.returnTo = "S5"; goTo(step); } }, "Change")));
    });
    body.append(dl);
    const failBox = h("div", { id: "send-fail", hidden: true });
    body.append(failBox);
    body.append(h("div", { class: "flow-actions" },
      h("button", { type: "button", class: "btn btn-primary", id: "submit-btn", onclick: () => submit(failBox) }, MODE === "sms" ? "Text my request" : "Send my request")));
  }

  /* Sending */
  async function submit(failBox) {
    track("estimate_submit", { mode: MODE, service: state.a.service || "" });
    if (MODE === "endpoint") {
      const btn = $("#submit-btn", screenEl);
      if (btn) { btn.disabled = true; btn.textContent = "Sending..."; }
      state.id = state.id || (window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
      const payload = {
        type: "request", id: state.id, submittedAt: new Date().toISOString(), answers: state.a, summary: requestText(),
        attribution: store.get("zb-attr"), page: window.location.href,
        company: ($("#hp-company") || {}).value || "", secondsOnForm: state.startedAt ? Math.round((Date.now() - state.startedAt) / 1000) : null,
      };
      try {
        await post(payload);
        track("estimate_received", { service: state.a.service || "" });
        finish("received");
      } catch (err) {
        if (btn) { btn.disabled = false; btn.textContent = "Send my request"; }
        showFail(failBox);
      }
      return;
    }
    const body = requestText();
    finish(MODE);
    if (MODE === "sms") { track("estimate_sms_handoff", { service: state.a.service || "" }); window.location.href = smsHref(body); }
  }

  function post(payload) {
    const ctrl = "AbortController" in window ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
    return fetch(ENDPOINT, {
      method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), signal: ctrl ? ctrl.signal : undefined,
    }).then((res) => { if (timer) clearTimeout(timer); if (!res.ok) throw new Error("HTTP " + res.status); return res; });
  }

  function showFail(box) {
    box.textContent = "";
    box.hidden = false;
    box.append(
      h("p", { class: "flow-notice flow-notice-warn", role: "alert" }, "That didn't go through. Check your connection and try again, or text it instead. Your answers are still here."),
      h("div", { class: "flow-actions" },
        h("button", { type: "submit", class: "btn btn-primary", onclick: (e) => { if (state.cur === "S5") { e.preventDefault(); submit(box); } } }, "Try again"),
        h("a", { class: "btn btn-outline", href: smsHref(requestText()), "data-track": "text_click", "data-where": "flow_fallback" }, "Text it instead"),
        h("a", { class: "btn btn-outline", href: "tel:" + PHONE, "data-track": "call_click", "data-where": "flow_fallback" }, "Call")));
  }

  function describe() {
    const a = state.a;
    const kinds = { Siding: "siding", Kitchen: "a kitchen project", Bathroom: "a bathroom project", "General remodeling or repairs": "remodeling or repairs" };
    if (a.service === "other") return kinds[a.otherKind] || "your project";
    if (a.service === "dormer") return "a dormer or addition";
    if (a.service === "notsure") return "a look at your roof";
    return service() ? service().label.toLowerCase() : "your project";
  }

  function renderConfirm(def, body) {
    const add = (...kids) => body.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
    const a = state.a;
    const first = (a.name || "").split(/\s+/)[0];
    const roof = !service() || service().roof;
    const mark = h("div", {});
    mark.innerHTML = '<svg class="confirm-mark" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="23" pathLength="1"/><path d="' +
      (state.done === "received" ? "M15 27 L23 34 L38 18" : "M16 17 H36 A3 3 0 0 1 39 20 V30 A3 3 0 0 1 36 33 H25 L19 38 V33 H16 A3 3 0 0 1 13 30 V20 A3 3 0 0 1 16 17 Z") +
      '" pathLength="1"/></svg>';
    add(mark.firstChild);

    const summary = h("dl", { class: "review-list" });
    rows().forEach(([k, v]) => summary.append(h("div", { class: "review-row" }, h("dt", {}, k), h("dd", {}, v || "None"))));
    const copyStatus = h("p", { class: "copy-status", "aria-live": "polite" });
    const copyBtn = (primary) => h("button", { type: "button", class: "btn " + (primary ? "btn-primary" : "btn-outline"), onclick: () => {
      copyText(requestText()).then(
        () => { copyStatus.textContent = "Copied. Paste it into a text to " + PHONE_DISPLAY + "."; },
        () => { copyStatus.textContent = "Couldn't copy automatically. Select the details above and copy them."; });
    } }, "Copy details");
    const restart = h("p", {}, h("button", { type: "button", class: "text-btn", onclick: startOver }, "Start a new request"));

    if (state.done === "received") {
      add(
        h("p", { class: "badge" }, "Received"),
        h("h3", { class: "flow-q", id: "flow-q", tabindex: "-1" }, "Request received"),
        h("p", { class: "flow-help" }, "Thanks" + (first ? ", " + first : "") + ". ZB Dream Homes has your request for " + describe() + (a.town ? " in " + a.town : "") + "."),
        h("p", { class: "flow-help" }, h("strong", {}, "What happens next: "), roof
          ? "ZB Dream Homes will call or text you to talk it through and set up a time to look at the roof."
          : "ZB Dream Homes will call or text you to talk it through and set up a time to see the space."),
        roof ? h("p", { class: "flow-notice" }, "If water is coming in now, call ", h("a", { href: "tel:" + PHONE }, PHONE_DISPLAY), ".") : null,
        extrasForm(),
        restart);
      return;
    }

    if (state.done === "sms") {
      add(
        h("p", { class: "badge badge-warn" }, "Almost done"),
        h("h3", { class: "flow-q", id: "flow-q", tabindex: "-1" }, "Press send in Messages to finish."),
        h("p", { class: "flow-help" }, "Your Messages app should have opened with your request filled in. Nothing reaches ZB Dream Homes until you press send. If it didn't open, use the button below."),
        summary,
        h("div", { class: "flow-actions" },
          h("a", { class: "btn btn-primary", href: smsHref(requestText()), "data-track": "text_click", "data-where": "flow_confirm" }, "Open Messages"),
          copyBtn(false)),
        copyStatus,
        h("p", { class: "flow-notice" }, "Want to add your street address or photos? Text them to 413-512-0879 after you send this. A wide shot from the yard and a close-up of any damage help. Only take photos from the ground."),
        restart);
      return;
    }

    add(
      h("p", { class: "badge badge-warn" }, "Ready to send"),
      h("h3", { class: "flow-q", id: "flow-q", tabindex: "-1" }, "Text or call this in to finish."),
      h("p", { class: "flow-help" }, "This page can't send requests on its own. Text these details to ", h("a", { href: smsHref() }, PHONE_DISPLAY), " from your phone, or call and read them off."),
      summary,
      h("div", { class: "flow-actions" }, copyBtn(true), h("a", { class: "btn btn-outline", href: "tel:" + PHONE, "data-track": "call_click", "data-where": "flow_confirm" }, "Call " + PHONE_DISPLAY)),
      copyStatus,
      restart);
  }

  function extrasForm() {
    const address = h("input", { id: "address", type: "text", autocomplete: "street-address", autocapitalize: "words" });
    const more = h("textarea", { id: "more", rows: "3", maxlength: "600" });
    const status = h("p", { class: "copy-status", "aria-live": "polite" });
    let bestTime = "";
    const times = h("div", { class: "chips", role: "group", "aria-label": "Best time to call" });
    ["Mornings", "Afternoons", "Evenings", "Any time"].forEach((t) => times.append(h("button", { type: "button", class: "chip", "aria-pressed": "false", onclick: (e) => {
      bestTime = t; $$("button", times).forEach((b) => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false"));
    } }, t)));
    return h("form", { class: "extras", novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      const payload = { type: "update", id: state.id, address: address.value.trim(), bestTime, more: more.value.trim() };
      if (!payload.address && !payload.bestTime && !payload.more) { status.textContent = "Nothing to add yet."; return; }
      status.textContent = "Sending...";
      post(payload).then(() => { status.textContent = "Added to your request."; }, () => { status.textContent = "That didn't go through. You can text it to 413-512-0879 instead."; });
    } },
      h("h4", { class: "extras-title" }, "Want to add more? All optional."),
      h("div", { class: "field" }, h("label", { for: "address" }, "Street address", h("span", { class: "optional" }, "optional")),
        h("span", { class: "hint" }, "It lets ZB look at an aerial photo of the roof before calling, so the first call is shorter. It goes only to ZB Dream Homes with this request. An aerial photo or measurement is not a quote."), address),
      h("div", { class: "field" }, h("span", { class: "field-label" }, "Best time to call"), times),
      h("div", { class: "field" }, h("label", { for: "more" }, "Anything else", h("span", { class: "optional" }, "optional")), more),
      h("p", { class: "flow-help" }, "Photos help too. Text a wide shot from the yard and a close-up of any damage to ", h("a", { href: smsHref(), "data-track": "text_click", "data-where": "flow_extras" }, "413-512-0879"), ". Only take photos from the ground."),
      h("div", { class: "flow-actions" }, h("button", { type: "submit", class: "btn btn-outline" }, "Send these too")),
      status);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise((resolve, reject) => {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.append(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove();
      ok ? resolve() : reject(new Error("copy failed"));
    });
  }

  function startOver() {
    state = fresh();
    depth = 0;
    store.del(SAVE_KEY);
    window.history.replaceState({ zbStep: "S1", depth: 0 }, "", window.location.href);
    render({ focus: true, scroll: true });
  }

  /* Entry points */
  function start(serviceKey, extra) {
    if (state.done) state = fresh();
    if (serviceKey && SERVICES[serviceKey]) state.a.service = serviceKey;
    Object.assign(state.a, extra || {});
    state.cur = "S1";
    state.returnTo = null;
    depth = 0;
    window.history.replaceState({ zbStep: "S1", depth: 0 }, "", window.location.href);
    render({ focus: false, scroll: false });
    save();
    card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    window.setTimeout(() => {
      const pressed = $(".opt[aria-pressed='true']", screenEl) || $("#flow-q", screenEl);
      if (pressed) pressed.focus({ preventScroll: true });
    }, reduceMotion ? 0 : 600);
    track("estimate_start", { service: serviceKey || "" });
  }

  $$("[data-start-estimate]").forEach((el) => el.addEventListener("click", (e) => {
    e.preventDefault();
    const extra = el.dataset.other ? { otherKind: el.dataset.other } : null;
    start(el.dataset.service || "", extra);
  }));

  // Roof-signs checklist feeds the "Not sure" branch.
  const signs = $$(".sign");
  const signCount = $("#sign-count");
  const signAdd = $("#sign-add");
  const pressedSigns = () => signs.filter((s) => s.getAttribute("aria-pressed") === "true").map((s) => s.textContent.trim());
  signs.forEach((s) => s.addEventListener("click", () => {
    s.setAttribute("aria-pressed", s.getAttribute("aria-pressed") === "true" ? "false" : "true");
    const n = pressedSigns().length;
    signCount.textContent = n === 0 ? "Nothing checked yet." : n + (n === 1 ? " sign" : " signs") + " checked.";
    signAdd.disabled = n === 0;
  }));
  if (signAdd) signAdd.addEventListener("click", () => {
    const picked = pressedSigns();
    if (!picked.length) return;
    signCount.textContent = "Added to your estimate.";
    start("notsure", { noticed: picked });
  });

  /* First render, restoring answers from earlier in this session */
  const saved = store.get(SAVE_KEY);
  if (saved && saved.a && saved.cur && SCREENS[saved.cur] && saved.cur !== "C1" && Date.now() - (saved.ts || 0) < 864e5) {
    state.a = Object.assign({ method: "Call" }, saved.a);
    state.cur = saved.cur === "S5" ? "S4" : saved.cur;
    state.restored = state.cur !== "S1" || !!state.a.service;
  }
  window.history.replaceState({ zbStep: state.cur, depth: 0 }, "", window.location.href);
  render({ focus: false, scroll: false });
})();
