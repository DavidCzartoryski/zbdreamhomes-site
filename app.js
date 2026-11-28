/* ZB Dream Homes site. No network calls: estimate requests go out as a text from the visitor's own phone. */
(() => {
  "use strict";

  const root = document.documentElement;
  root.classList.add("js");

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PHONE_E164 = "+14135120879";
  const PHONE_DISPLAY = "(413) 512-0879";
  // Phones and tablets can hand a prefilled text to the Messages app; computers usually can't.
  const ua = navigator.userAgent || "";
  const canText = /Android|iPhone|iPod|iPad/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Header shadow on scroll ---------- */
  const header = $("#site-header");

  /* ---------- Scroll reveals ---------- */
  const revealEls = $$("[data-reveal]");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -6% 0px" });
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------- Scroll-driven effects: parallax, roofline drift, before/after wipe ---------- */
  const parallaxEls = $$("[data-parallax]");
  const rooflineWrap = $(".roofline");
  const rooflineBack = $(".roofline-back");
  const scroller = $("#transform-scroller");
  const sticky = $("#transform-sticky");
  const compare = $("#compare");
  const range = $("#compare-range");
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  let lastP = -1;

  function setCompare(p) {
    if (!compare) return;
    if (Math.abs(p - lastP) < 0.0005) return;
    lastP = p;
    compare.style.setProperty("--p", p.toFixed(4));
    if (range) {
      const pct = Math.round(p * 100);
      range.value = String(pct);
      range.setAttribute("aria-valuetext",
        pct <= 2 ? "Showing the before photo" : pct >= 98 ? "Showing the after photo" : pct + " percent after");
    }
  }

  if (range) {
    range.addEventListener("input", () => {
      lastP = -1;
      setCompare(Number(range.value) / 100);
    });
  }

  let ticking = false;
  function onFrame() {
    ticking = false;
    const vh = window.innerHeight;
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
    if (reduceMotion) return;

    for (const el of parallaxEls) {
      const box = el.parentElement.getBoundingClientRect();
      if (box.bottom < -120 || box.top > vh + 120) continue;
      const factor = parseFloat(el.dataset.parallax) || 0.05;
      const max = box.height * 0.035;
      const offset = clamp((box.top + box.height / 2 - vh / 2) * -factor, -max, max);
      el.style.translate = "0 " + offset.toFixed(1) + "px";
    }

    if (rooflineWrap && rooflineBack) {
      const r = rooflineWrap.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const t = (vh - r.top) / (vh + r.height);
        rooflineBack.style.translate = ((0.5 - t) * 70).toFixed(1) + "px 0";
      }
    }

    if (scroller && sticky) {
      const r = scroller.getBoundingClientRect();
      const travel = r.height - sticky.offsetHeight;
      if (travel > 0 && r.bottom > 0 && r.top < vh) {
        const raw = -r.top / travel;
        // Hold the before photo briefly, wipe, then hold the after photo.
        setCompare(clamp((raw - 0.1) / 0.75, 0, 1));
      }
    }
  }
  const requestFrame = () => {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onFrame); }
  };
  window.addEventListener("scroll", requestFrame, { passive: true });
  window.addEventListener("resize", requestFrame);
  onFrame();
  if (reduceMotion) setCompare(0.5);

  /* ---------- Mobile contact bar: hide over the form and footer ---------- */
  const mobileBar = $("#mobile-bar");
  if (mobileBar && "IntersectionObserver" in window) {
    const visible = new Set();
    const barIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      mobileBar.classList.toggle("is-hidden", visible.size > 0);
    }, { threshold: 0.05 });
    [$(".estimate-card"), $(".site-footer")].forEach((el) => el && barIO.observe(el));
  }

  /* ---------- Estimate form ---------- */
  const form = $("#estimate-form");
  if (!form) return;
  const steps = $$(".form-step", form);
  const stepCount = $("#step-count");
  const progressFill = $(".form-progress-fill", form);
  const roofFollowup = $("#roof-followup");
  const confirmBox = $("#confirm");
  const estimateSection = $("#estimate");
  let current = 1;
  let requestText = "";

  if (canText) {
    $("#submit-btn").textContent = "Text my request";
    $("#send-note").textContent = "Sending opens your Messages app with everything filled in. Press send there and it goes to ZB Dream Homes at " + PHONE_DISPLAY + ".";
    $("#confirm-badge").textContent = "Almost done";
    $("#confirm-title").textContent = "Press send in Messages to finish.";
    $("#confirm-text").textContent = "Your Messages app should have opened with your request filled in. Nothing reaches ZB Dream Homes until you press send. If it didn't open, use the button below.";
    const sms = $("#confirm-sms");
    const copy = $("#confirm-copy");
    sms.classList.replace("btn-quiet", "btn-primary");
    copy.classList.replace("btn-primary", "btn-quiet");
    sms.parentElement.prepend(sms);
  }

  function showStep(n, moveFocus) {
    current = n;
    steps.forEach((s) => {
      const isCurrent = Number(s.dataset.step) === n;
      s.hidden = !isCurrent;
      s.classList.remove("is-in");
      if (isCurrent && !reduceMotion) {
        void s.offsetWidth;
        s.classList.add("is-in");
      }
    });
    stepCount.textContent = "Step " + n + " of " + steps.length;
    progressFill.style.setProperty("--progress", (n / steps.length) * 100 + "%");
    if (moveFocus) {
      const step = steps[n - 1];
      const target = $("input:not([type=radio]), textarea", step) || $("input:checked", step) || $("input", step);
      if (target) target.focus({ preventScroll: true });
      const card = $(".estimate-card");
      const top = card.getBoundingClientRect().top;
      if (top < 60 || top > window.innerHeight * 0.6) {
        card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      }
    }
  }

  function setError(id, show, input) {
    const el = document.getElementById(id);
    if (el) el.hidden = !show;
    if (input) input.setAttribute("aria-invalid", show ? "true" : "false");
  }

  const checked = (name) => {
    const el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  };
  const digits = (s) => s.replace(/\D/g, "");

  function validPhone(v) {
    const d = digits(v);
    return d.length === 10 || (d.length === 11 && d[0] === "1");
  }
  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  }

  function validateStep(n) {
    let firstBad = null;
    if (n === 1) {
      const ok = !!checked("project");
      setError("err-project", !ok);
      if (!ok) firstBad = $('input[name="project"]', form);
    }
    if (n === 2) {
      const town = $("#town");
      const townOk = town.value.trim().length > 1;
      setError("err-town", !townOk, town);
      const timeOk = !!checked("timeframe");
      setError("err-timeframe", !timeOk);
      if (!townOk) firstBad = town;
      else if (!timeOk) firstBad = $('input[name="timeframe"]', form);
    }
    if (n === 3) {
      const name = $("#name");
      const contact = $("#contact");
      const nameOk = name.value.trim().length > 1;
      setError("err-name", !nameOk, name);
      const method = checked("method");
      const contactOk = method === "Email" ? validEmail(contact.value) : validPhone(contact.value);
      setError("err-contact", !contactOk, contact);
      if (!nameOk) firstBad = name;
      else if (!contactOk) firstBad = contact;
    }
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  form.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-next], [data-back]");
    if (!btn) return;
    if (btn.hasAttribute("data-next")) {
      if (validateStep(current)) showStep(current + 1, true);
    } else {
      showStep(current - 1, true);
    }
  });

  // Clear errors as people fix them.
  form.addEventListener("change", (e) => {
    const t = e.target;
    if (t.name === "project") {
      setError("err-project", false);
      roofFollowup.hidden = t.value !== "Roofing";
    }
    if (t.name === "timeframe") setError("err-timeframe", false);
    if (t.name === "method") updateContactField();
  });
  form.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "town" && t.value.trim().length > 1) setError("err-town", false, t);
    if (t.id === "name" && t.value.trim().length > 1) setError("err-name", false, t);
    if (t.id === "contact" && t.getAttribute("aria-invalid") === "true") {
      const ok = checked("method") === "Email" ? validEmail(t.value) : validPhone(t.value);
      if (ok) setError("err-contact", false, t);
    }
  });

  function updateContactField() {
    const method = checked("method");
    const input = $("#contact");
    const label = $("#contact-label");
    const err = $("#err-contact");
    const wasEmail = input.type === "email";
    if (method === "Email") {
      label.textContent = "Email address";
      input.type = "email";
      input.autocomplete = "email";
      input.inputMode = "email";
      err.textContent = "Enter an email address like name@example.com.";
      if (!wasEmail) input.value = "";
    } else {
      label.textContent = method === "Text" ? "Mobile number" : "Phone number";
      input.type = "tel";
      input.autocomplete = "tel";
      input.inputMode = "tel";
      err.textContent = "Enter a phone number with area code.";
      if (wasEmail) input.value = "";
    }
    setError("err-contact", false, input);
  }

  function formatPhone(v) {
    let d = digits(v);
    if (d.length === 11 && d[0] === "1") d = d.slice(1);
    return d.length === 10 ? "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6) : v.trim();
  }

  function collect() {
    const method = checked("method");
    const project = checked("project");
    const roofwork = project === "Roofing" ? checked("roofwork") : "";
    const contactRaw = $("#contact").value;
    return {
      project,
      roofwork,
      projectLabel: roofwork && roofwork !== "Not sure" ? project + " (" + roofwork.toLowerCase() + ")" : project,
      town: $("#town").value.trim(),
      timeframe: checked("timeframe"),
      details: $("#details").value.trim(),
      name: $("#name").value.trim(),
      method,
      contact: method === "Email" ? contactRaw.trim() : formatPhone(contactRaw),
    };
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    // Enter in an earlier step moves forward instead of submitting.
    if (current < steps.length) {
      if (validateStep(current)) showStep(current + 1, true);
      return;
    }
    if (!validateStep(current)) return;

    const data = collect();
    const summary = $("#confirm-summary");
    summary.textContent = "";
    const rows = [
      ["Project", data.projectLabel],
      ["Town", data.town],
      ["Timing", data.timeframe],
      ["Name", data.name],
      ["Contact", data.method + ": " + data.contact],
      ["Details", data.details || "None given"],
    ];
    rows.forEach(([k, v]) => {
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      summary.append(dt, dd);
    });

    requestText = "Estimate request from zbdreamhomes.com\n" +
      "Name: " + data.name + "\n" +
      "Project: " + data.projectLabel + "\n" +
      "Town: " + data.town + "\n" +
      "Timing: " + data.timeframe + "\n" +
      "Best way to reach me: " + data.method + ", " + data.contact +
      (data.details ? "\nDetails: " + data.details : "");
    const smsHref = "sms:" + PHONE_E164 + "?&body=" + encodeURIComponent(requestText);
    $("#confirm-sms").href = smsHref;
    $("#copy-status").textContent = "";

    form.hidden = true;
    confirmBox.hidden = false;
    const title = $("#confirm-title");
    title.focus({ preventScroll: true });
    $(".estimate-card").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });

    // On phones, hand the request straight to Messages; the visitor still has to press send.
    if (canText) window.location.href = smsHref;
  });

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise((resolve, reject) => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      ok ? resolve() : reject(new Error("copy failed"));
    });
  }

  $("#confirm-copy").addEventListener("click", () => {
    copyText(requestText).then(
      () => { $("#copy-status").textContent = "Copied. Paste it into a text to " + PHONE_DISPLAY + "."; },
      () => { $("#copy-status").textContent = "Couldn't copy automatically. Select the details above and copy them."; }
    );
  });

  $("#confirm-reset").addEventListener("click", () => {
    form.reset();
    roofFollowup.hidden = true;
    updateContactField();
    $$(".field-error", form).forEach((el) => (el.hidden = true));
    $$("[aria-invalid]", form).forEach((el) => el.setAttribute("aria-invalid", "false"));
    confirmBox.hidden = true;
    form.hidden = false;
    showStep(1, true);
  });

  /* ---------- Shortcuts into the form ---------- */
  function selectProject(value, roofwork) {
    const radio = form.querySelector('input[name="project"][value="' + value + '"]');
    if (!radio) return;
    if (!form.hidden) showStep(1, false);
    radio.checked = true;
    setError("err-project", false);
    roofFollowup.hidden = value !== "Roofing";
    if (roofwork) {
      const rw = form.querySelector('input[name="roofwork"][value="' + roofwork + '"]');
      if (rw) rw.checked = true;
    }
  }

  function goToForm(focusEl) {
    estimateSection.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    if (focusEl) window.setTimeout(() => focusEl.focus({ preventScroll: true }), reduceMotion ? 0 : 700);
  }

  $$("[data-project]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectProject(btn.dataset.project, btn.dataset.roof);
      goToForm(form.querySelector('input[name="project"]:checked'));
    });
  });
  $$("[data-project-link]").forEach((link) => {
    link.addEventListener("click", () => selectProject(link.dataset.projectLink));
  });

  /* ---------- Roof signs checklist ---------- */
  const signs = $$(".sign");
  const signCount = $("#sign-count");
  const signAdd = $("#sign-add");
  const pressedSigns = () => signs.filter((s) => s.getAttribute("aria-pressed") === "true").map((s) => s.textContent.trim());

  function updateSigns() {
    const n = pressedSigns().length;
    signCount.textContent = n === 0 ? "Nothing checked yet." : n + (n === 1 ? " sign" : " signs") + " checked.";
    signAdd.disabled = n === 0;
  }
  signs.forEach((s) => s.addEventListener("click", () => {
    s.setAttribute("aria-pressed", s.getAttribute("aria-pressed") === "true" ? "false" : "true");
    updateSigns();
  }));

  if (signAdd) {
    signAdd.addEventListener("click", () => {
      const list = pressedSigns();
      if (!list.length) return;
      selectProject("Roofing");
      const details = $("#details");
      const line = "Signs I've noticed: " + list.join(", ").toLowerCase() + ".";
      const rest = details.value.split("\n").filter((l) => !l.startsWith("Signs I've noticed:")).join("\n").trim();
      details.value = rest ? line + "\n" + rest : line;
      signCount.textContent = "Added to your estimate request.";
      goToForm(form.querySelector('input[name="project"]:checked'));
    });
  }
})();
