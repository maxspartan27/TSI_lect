/* ============================================================
   «Технології захисту інформації» — логіка оболонки курсу
   Дані курсу — assets/js/data.js · Ефекти — assets/js/fx.js
   Зв'язок з лекціями — assets/js/lecture-kit.js (postMessage)
   ============================================================ */
(() => {
  "use strict";

  const COURSE = window.COURSE, MODULES = window.MODULES;
  const LECTURES = window.LECTURES.slice().sort((a, b) => a.num - b.num);
  const BY_NUM = {};
  LECTURES.forEach((l, i) => { l.index = i; BY_NUM[l.num] = l; });
  const FX = window.FX;
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const supportsVT = typeof document.startViewTransition === "function";

  /* ============================================================
     СХОВИЩЕ
     ============================================================ */
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v === null ? def : v; } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const getJSON = (k, def) => { try { return JSON.parse(store.get(k, "")) || def; } catch (e) { return def; } };
  const setJSON = (k, v) => store.set(k, JSON.stringify(v));

  const state = {
    read: new Set(getJSON("tzi.read", [])),
    fav: new Set(getJSON("tzi.fav", [])),
    collapsed: new Set(getJSON("tzi.collapsed", [])),
    prog: getJSON("tzi.prog", {}),       // { num: max % прокрутки }
    quiz: getJSON("tzi.quiz", {}),       // { num: { best, total, last } }
    notes: getJSON("tzi.notes", {}),     // { num: "текст" }
    time: getJSON("tzi.time", {}),       // { num: секунди }
    days: getJSON("tzi.days", {}),       // { "YYYY-MM-DD": секунди }
    achv: new Set(getJSON("tzi.achv", [])),
    theme: store.get("tzi.theme", "dark"),
    sync: store.get("tzi.sync", "1") === "1",
    fx: store.get("tzi.fx", "1") === "1",
    query: "",
    filter: "all",
    view: null,
    current: null,
    manualOff: new Set(),
    toc: [],
    section: null,
    kitReady: false
  };
  const save = {
    read: () => setJSON("tzi.read", [...state.read]),
    fav: () => setJSON("tzi.fav", [...state.fav]),
    collapsed: () => setJSON("tzi.collapsed", [...state.collapsed]),
    prog: () => setJSON("tzi.prog", state.prog),
    quiz: () => setJSON("tzi.quiz", state.quiz),
    notes: () => setJSON("tzi.notes", state.notes),
    time: () => { setJSON("tzi.time", state.time); setJSON("tzi.days", state.days); },
    achv: () => setJSON("tzi.achv", [...state.achv])
  };

  /* ============================================================
     ДОПОМІЖНЕ
     ============================================================ */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const modOf = (id) => MODULES.find((m) => m.id === id);
  const lecLabel = (l) => "Лекція №" + l.num + (l.pair ? " · Пара №" + l.pair : "");
  const icon = (id, cls) => '<svg class="i ' + (cls || "") + '"><use href="#i-' + id + '"/></svg>';
  const today = () => dayKey(new Date());
  function dayKey(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }
  function fmtTime(sec) {
    const m = Math.round(sec / 60);
    if (m < 60) return m + " хв";
    const h = Math.floor(m / 60), r = m % 60;
    return h + " год" + (r ? " " + r + " хв" : "");
  }
  const tokensOf = (q) => q.toLowerCase().split(/\s+/).filter(Boolean);
  const hayOf = (l) => ("лекція " + l.num + " пара " + (l.pair || "") + " " + l.title + " " + l.desc + " " + l.tags.join(" ") + " " + (modOf(l.module) || {}).title).toLowerCase();
  function matchesQuery(l, q) { const t = tokensOf(q); if (!t.length) return true; const h = hayOf(l); return t.every((x) => h.includes(x)); }
  function matchesFilter(l) {
    if (state.filter === "todo") return !state.read.has(l.num);
    if (state.filter === "done") return state.read.has(l.num);
    if (state.filter === "fav") return state.fav.has(l.num);
    return true;
  }
  const visible = (l) => matchesQuery(l, state.query) && matchesFilter(l);
  function hl(text, q) {
    let out = esc(text);
    tokensOf(q == null ? state.query : q).forEach((x) => {
      const re = new RegExp("(" + esc(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
      out = out.replace(re, "<mark>$1</mark>");
    });
    return out;
  }
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

  /* Шина подій: модулі (квести, тренажер…) дізнаються про дії студента */
  const BUS = {};
  function on(type, fn) { (BUS[type] = BUS[type] || []).push(fn); }
  function emit(type, data) { (BUS[type] || []).concat(BUS["*"] || []).forEach((fn) => { try { fn(data || {}, type); } catch (e) { console.error(e); } }); }

  /* ============================================================
     ТОСТИ
     ============================================================ */
  function toast(title, text, opts = {}) {
    const el = document.createElement("div");
    el.className = "toast " + (opts.kind || "");
    el.innerHTML = '<span class="te">' + (opts.emoji || "ℹ️") + '</span><span><b>' + esc(title) + '</b>' + (text ? "<small>" + esc(text) + "</small>" : "") + "</span>" +
      (opts.action ? '<button class="btn small">' + esc(opts.action.label) + "</button>" : "");
    if (opts.action) el.querySelector("button").addEventListener("click", () => { opts.action.run(); close(); });
    $("toasts").appendChild(el);
    const box = $("toasts");
    while (box.children.length > 4) box.firstElementChild.remove();
    let tm = setTimeout(close, opts.duration || 4200);
    el.addEventListener("pointerenter", () => clearTimeout(tm));
    el.addEventListener("pointerleave", () => { tm = setTimeout(close, 1800); });
    function close() { el.classList.add("out"); setTimeout(() => el.remove(), 320); }
  }

  /* ============================================================
     ТЕМИ
     ============================================================ */
  const THEMES = [
    { id: "dark", name: "Темна", bg: "#0b1220", ac: "#22d3ee", light: false },
    { id: "light", name: "Світла", bg: "#f4f7fc", ac: "#2563eb", light: true },
    { id: "hacker", name: "Хакер", bg: "#030803", ac: "#39ff6a", light: false },
    { id: "ocean", name: "Океан", bg: "#061a24", ac: "#2dd4bf", light: false },
    { id: "sunset", name: "Захід", bg: "#1a0f1f", ac: "#fb923c", light: false },
    { id: "sepia", name: "Сепія", bg: "#f3ead8", ac: "#b45309", light: true },
    { id: "auto", name: "Авто (як в ОС)", bg: "linear-gradient(135deg,#0b1220 50%,#f4f7fc 50%)", ac: "#8b5cf6", light: false }
  ];
  const mq = window.matchMedia ? matchMedia("(prefers-color-scheme: light)") : null;
  const resolveTheme = (id) => id === "auto" ? (mq && mq.matches ? "light" : "dark") : (THEMES.some((t) => t.id === id) ? id : "dark");
  const isLight = (resolved) => (THEMES.find((t) => t.id === resolved) || {}).light;
  let net = null;

  function buildThemeMenu() {
    $("themeGrid").innerHTML = THEMES.map((t) =>
      '<button class="theme-opt" role="menuitemradio" data-theme-id="' + t.id + '" aria-checked="false">' +
      '<span class="swatch" style="background:' + t.bg + '"><i style="background:' + t.ac + '"></i></span><span>' + t.name + "</span></button>").join("");
    $("themeGrid").addEventListener("click", (e) => {
      const b = e.target.closest(".theme-opt");
      if (b) applyTheme(b.dataset.themeId, e);
    });
    $("syncTheme").checked = state.sync;
    $("syncTheme").addEventListener("change", (e) => { state.sync = e.target.checked; store.set("tzi.sync", state.sync ? "1" : "0"); syncFrameTheme(); });
    $("fxToggle").checked = state.fx;
    $("fxToggle").addEventListener("change", (e) => setFx(e.target.checked));
  }

  function setFx(on) {
    state.fx = on;
    store.set("tzi.fx", on ? "1" : "0");
    root.classList.toggle("fx-off", !on);
    if (net) net.refresh();
    if ($("fxToggle")) $("fxToggle").checked = on;
    toast(on ? "Ефекти увімкнено" : "Ефекти вимкнено", on ? "Анімований фон, нахил карток і конфеті" : "Інтерфейс стане спокійнішим і легшим", { emoji: on ? "✨" : "🌙" });
  }

  function applyTheme(id, evt) {
    const prev = root.getAttribute("data-theme");
    state.theme = id;
    store.set("tzi.theme", id);
    const resolved = resolveTheme(id);
    const set = () => {
      root.setAttribute("data-theme", resolved);
      document.querySelectorAll(".theme-opt").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.themeId === id)));
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", getComputedStyle(root).getPropertyValue("--bg-2").trim() || "#0b1220");
    };
    if (evt && supportsVT && FX.enabled() && prev !== resolved) {
      const x = evt.clientX || innerWidth - 60, y = evt.clientY || 30;
      const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.classList.add("theme-vt");
      const t = document.startViewTransition(set);
      t.ready.then(() => {
        root.animate({ clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + r + "px at " + x + "px " + y + "px)"] },
          { duration: 650, easing: "cubic-bezier(.22,1,.36,1)", pseudoElement: "::view-transition-new(root)" });
      }).catch(() => {});
      t.finished.finally(() => { root.classList.remove("theme-vt"); afterTheme(); });
    } else { set(); afterTheme(); }
  }
  function afterTheme() { if (net) net.refresh(); syncFrameTheme(); }
  if (mq) mq.addEventListener("change", () => { if (state.theme === "auto") applyTheme("auto"); });

  /* Лекції мають власний перемикач (#themeToggle). Підлаштовуємо їх під сайт. */
  function syncFrameTheme() {
    if (!state.sync) return;
    try {
      const doc = $("frame").contentDocument;
      if (!doc || !doc.documentElement) return;
      const el = doc.documentElement;
      const want = isLight(resolveTheme(state.theme));
      const has = el.classList.contains("light") || el.getAttribute("data-theme") === "light";
      if (want !== has) { const b = doc.getElementById("themeToggle"); if (b) b.click(); }
    } catch (e) { /* інше джерело (file://) */ }
  }

  /* ============================================================
     БІЧНА ПАНЕЛЬ
     ============================================================ */
  function renderNav() {
    const q = state.query;
    const searching = tokensOf(q).length > 0;
    let html = "";
    MODULES.forEach((m) => {
      const all = LECTURES.filter((l) => l.module === m.id);
      const list = all.filter((l) => matchesQuery(l, q));
      if (!list.length) return;
      const done = all.filter((l) => state.read.has(l.num)).length;
      const collapsed = !searching && state.collapsed.has(m.id);
      html += '<section class="mod' + (collapsed ? " collapsed" : "") + '" data-mod="' + m.id + '">' +
        '<button class="mod-head" aria-expanded="' + !collapsed + '">' +
        '<span class="mod-ring" style="--p:' + Math.round(done / all.length * 100) + '"></span>' +
        '<span class="t">Модуль ' + m.id + ". " + esc(m.title) + "</span>" +
        '<span class="cnt">' + done + "/" + all.length + "</span>" + icon("chev", "i-sm chev") + "</button>" +
        '<div class="mod-body"><div class="mod-list">' + list.map((l) => {
          const d = state.read.has(l.num), p = state.prog[l.num] || 0;
          return '<a class="lec' + (d ? " done" : "") + (state.current === l.num ? " active" : "") + '" href="#/lecture/' + l.num + '" data-num="' + l.num + '">' +
            '<span class="num">' + (d ? "✓" : l.num) + "</span>" +
            '<span class="txt"><b>' + hl(l.title, q) + "</b><small>" + lecLabel(l) + "</small></span>" +
            (state.fav.has(l.num) ? '<span class="fav-mark" title="В обраному">' + icon("star", "i-sm") + "</span>" : "") +
            (!d && p > 2 ? '<span class="lp"><i style="width:' + p + '%"></i></span>' : "") + "</a>";
        }).join("") + "</div></div></section>";
    });
    $("nav").innerHTML = html || '<p class="empty">Нічого не знайдено</p>';
    $("navHome").classList.toggle("active", state.view === "home");
    $("navStats").classList.toggle("active", state.view === "stats");
    document.querySelectorAll(".side-links [data-view]").forEach((a) => a.classList.toggle("active", a.dataset.view === state.view));
    const pct = LECTURES.length ? state.read.size / LECTURES.length * 100 : 0;
    $("sideProgress").style.width = pct + "%";
  }
  function bindNav() {
    $("nav").addEventListener("click", (e) => {
      const b = e.target.closest(".mod-head");
      if (!b) return;
      const sec = b.parentElement, id = +sec.dataset.mod;
      const c = sec.classList.toggle("collapsed");
      b.setAttribute("aria-expanded", String(!c));
      c ? state.collapsed.add(id) : state.collapsed.delete(id);
      save.collapsed();
    });
  }

  /* ============================================================
     ГОЛОВНА
     ============================================================ */
  const TYPER_WORDS = ["AES (Rijndael) і поле GF(2⁸)", "RSA та схему Ель-Гамаля", "мережу Фейстеля", "PKI та сертифікати", "ГОСТ 28147-89", "геш-функції та MAC", "цифрові підписи ДСТУ 4145", "«Калину» — ДСТУ 7624:2014", "підсистему безпеки Windows", "криптоаналіз і атаки MitM"];
  let homeAnimated = false;

  function heroStats() {
    const total = LECTURES.length, done = LECTURES.filter((l) => state.read.has(l.num)).length;
    const pct = total ? Math.round(done / total * 100) : 0;
    const totalSec = Object.values(state.time).reduce((a, b) => a + b, 0);
    $("heroLead").textContent = COURSE.subtitle + ".";
    $("heroCount").textContent = total + " " + plural(total, "лекція", "лекції", "лекцій");
    FX.countUp($("statLectures"), total);
    FX.countUp($("statModules"), MODULES.length);
    FX.countUp($("statDone"), done);
    const mins = Math.round(totalSec / 60);
    if (mins >= 120) { $("statTime").textContent = (mins / 60).toFixed(1).replace(".", ","); $("statTimeLabel").textContent = "год навчання"; }
    else { FX.countUp($("statTime"), mins); $("statTimeLabel").textContent = "хв навчання"; }
    $("ringFill").style.strokeDashoffset = String(263.9 * (1 - pct / 100));
    $("ringPct").textContent = pct + "%";
    $("ringText").textContent = done + " із " + total + " " + plural(total, "лекції", "лекцій", "лекцій") + " переглянуто";
    const st = streak();
    $("streak").hidden = st < 1;
    $("streak").querySelector("span").textContent = st + " " + plural(st, "день", "дні", "днів") + " поспіль";

    // CTA + «Продовжити»
    const last = BY_NUM[+store.get("tzi.last", 0)];
    let target, label, sub;
    if (done === total && total) { target = LECTURES[0]; label = "Повторити з початку"; }
    else if (last) {
      target = state.read.has(last.num) ? (LECTURES.slice(last.index + 1).find((l) => !state.read.has(l.num)) || LECTURES.find((l) => !state.read.has(l.num)) || last) : last;
      label = "Продовжити: Лекція №" + target.num;
      sub = target === last ? "Продовжити з місця зупинки" : "Наступна непереглянута лекція";
    } else { target = LECTURES[0]; label = "Почати навчання"; }
    $("ctaText").textContent = label;
    $("ctaContinue").href = "#/lecture/" + target.num;
    const rs = $("resume");
    if (last && sub) {
      const p = state.prog[target.num] || 0;
      rs.hidden = false;
      rs.href = "#/lecture/" + target.num;
      $("resumeLabel").textContent = sub;
      $("resumeTitle").textContent = "Лекція №" + target.num + ". " + target.title;
      $("resumeBar").style.width = p + "%";
      $("resumePct").textContent = p ? p + "%" : "";
    } else rs.hidden = true;
  }

  function renderChips() {
    const counts = {
      all: LECTURES.length,
      todo: LECTURES.filter((l) => !state.read.has(l.num)).length,
      done: state.read.size,
      fav: state.fav.size
    };
    document.querySelectorAll("#chips .chip").forEach((c) => {
      c.setAttribute("aria-selected", String(c.dataset.filter === state.filter));
      c.querySelector("span").textContent = counts[c.dataset.filter];
    });
  }

  function renderTags() {
    const freq = {};
    LECTURES.forEach((l) => l.tags.forEach((t) => { freq[t] = (freq[t] || 0) + 1; }));
    const top = Object.keys(freq).sort((a, b) => freq[b] - freq[a] || a.localeCompare(b, "uk")).slice(0, 16);
    const q = state.query.trim().toLowerCase();
    $("tags").innerHTML = top.map((t) => '<button class="tag' + (q === t.toLowerCase() ? " on" : "") + '" data-tag="' + esc(t) + '">#' + esc(t) + "</button>").join("");
  }

  const OUTLINE = window.TZI_OUTLINE || {};
  function outlineMeta(n) {
    const o = OUTLINE[n];
    if (!o) return "";
    return '<small class="omt">' + o.s.length + " " + plural(o.s.length, "розділ", "розділи", "розділів") + (o.q ? " · " + o.q + " " + plural(o.q, "питання", "питання", "питань") : "") + (o.c ? " · " + o.c + " " + plural(o.c, "картка", "картки", "карток") : "") + "</small>";
  }
  function renderHome() {
    heroStats();
    renderChips();
    renderTags();
    let html = "", shown = 0;
    MODULES.forEach((m, mi) => {
      const all = LECTURES.filter((l) => l.module === m.id);
      const list = all.filter(visible);
      if (!list.length) return;
      shown += list.length;
      const d = all.filter((l) => state.read.has(l.num)).length;
      const w = Math.round(d / all.length * 100);
      html += '<article class="card reveal' + (homeAnimated ? " in" : "") + (d === all.length ? " complete" : "") + '" style="--d:' + (mi * .08) + 's">' +
        '<div class="card-head"><span class="card-ico" aria-hidden="true">' + m.icon + "</span><div>" +
        "<small>Модуль " + m.id + (d === all.length ? ' <span class="ok">✓ завершено</span>' : "") + "</small><h3>" + esc(m.title) + "</h3><p>" + esc(m.desc) + "</p></div></div>" +
        '<div class="bar-row"><div class="bar"><i data-w="' + w + '" style="width:' + (homeAnimated ? w : 0) + '%"></i></div><span>' + d + " / " + all.length + "</span></div>" +
        '<div class="card-list">' + list.map((l) => {
          const done = state.read.has(l.num), p = state.prog[l.num] || 0, qz = state.quiz[l.num], fav = state.fav.has(l.num);
          let pills = "";
          if (qz && qz.best != null) pills += '<span class="pill ' + (qz.best === qz.total ? "q-good" : "q-mid") + '" title="Найкращий результат тесту">' + icon("quiz", "i-sm") + qz.best + "/" + qz.total + "</span>";
          if (!done && p > 2) pills += '<span class="pill pp" title="Прочитано">' + p + "%</span>";
          return '<a class="card-lec' + (done ? " done" : "") + '" href="#/lecture/' + l.num + '">' +
            '<span class="n">' + (done ? "✓" : l.num) + "</span>" +
            '<span class="t"><b>' + hl(l.title) + "</b><small>" + esc(l.desc) + "</small>" + outlineMeta(l.num) + "</span>" +
            '<span class="meta">' + pills +
            '<button class="star' + (fav ? " on" : "") + '" data-fav="' + l.num + '" aria-pressed="' + fav + '" aria-label="' + (fav ? "Прибрати з обраного" : "Додати в обране") + '" title="' + (fav ? "Прибрати з обраного" : "Додати в обране") + '">' + icon("star", "i-sm") + "</button>" +
            "</span>" + icon("right", "i-sm go") + "</a>";
        }).join("") + "</div></article>";
    });
    $("moduleGrid").innerHTML = html;
    $("emptyHome").hidden = shown > 0;
    homeHooks.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    if (!homeAnimated) {
      FX.reveal($("home"));
      setTimeout(() => {
        document.querySelectorAll("#moduleGrid .bar i").forEach((i) => { i.style.width = i.dataset.w + "%"; });
      }, 350);
      homeAnimated = true;
    }
  }

  /* ============================================================
     МІЙ ПРОГРЕС
     ============================================================ */
  function streak() {
    let n = 0;
    const d = new Date();
    if (!state.days[dayKey(d)]) d.setDate(d.getDate() - 1); // сьогодні ще не вчилися — рахуємо від учора
    while (state.days[dayKey(d)] > 0) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  const ACHIEVEMENTS = [
    { id: "first", em: "🚀", t: "Перший крок", d: "Переглянути першу лекцію", ok: () => state.read.size >= 1 },
    ...MODULES.map((m) => ({ id: "mod" + m.id, em: m.icon, t: "Модуль " + m.id + " пройдено", d: m.title, ok: () => LECTURES.filter((l) => l.module === m.id).every((l) => state.read.has(l.num)) })),
    { id: "half", em: "🧭", t: "Екватор", d: "Половина курсу позаду", ok: () => state.read.size >= LECTURES.length / 2 },
    { id: "all", em: "🏆", t: "Криптограф", d: "Усі лекції курсу переглянуто", ok: () => LECTURES.every((l) => state.read.has(l.num)) },
    { id: "quiz", em: "🎯", t: "Відмінник", d: "Тест лекції без жодної помилки", ok: () => Object.values(state.quiz).some((q) => q.best === q.total) },
    { id: "quiz5", em: "🧠", t: "Майстер тестів", d: "5 тестів на максимальний бал", ok: () => Object.values(state.quiz).filter((q) => q.best === q.total).length >= 5 },
    { id: "hour", em: "⏱️", t: "Година фокусу", d: "60 хвилин навчання", ok: () => Object.values(state.time).reduce((a, b) => a + b, 0) >= 3600 },
    { id: "marathon", em: "🏃", t: "Марафонець", d: "5 годин навчання", ok: () => Object.values(state.time).reduce((a, b) => a + b, 0) >= 18000 },
    { id: "notes", em: "📝", t: "Конспектувальник", d: "Нотатки до 3 лекцій", ok: () => Object.values(state.notes).filter((s) => s && s.trim()).length >= 3 },
    { id: "streak", em: "🔥", t: "Вогник", d: "3 дні навчання поспіль", ok: () => streak() >= 3 },
    { id: "fav", em: "⭐", t: "Колекціонер", d: "3 лекції в обраному", ok: () => state.fav.size >= 3 }
  ];
  let achvBooted = false;
  function checkAchievements() {
    let fresh = [];
    ACHIEVEMENTS.forEach((a) => { if (!state.achv.has(a.id) && a.ok()) { state.achv.add(a.id); fresh.push(a); } });
    if (!fresh.length) return;
    save.achv();
    if (!achvBooted) return; // не засипати тостами при першому запуску
    fresh.forEach((a, i) => setTimeout(() => {
      toast("Досягнення: " + a.t, a.d, { emoji: a.em, kind: "gold", duration: 5200 });
    }, i * 700));
    emit("achv", { list: fresh.map((a) => a.id) });
    FX.confetti({ count: 140 + fresh.length * 40 });
  }

  function renderStats() {
    const totalSec = Object.values(state.time).reduce((a, b) => a + b, 0);
    const quizzes = Object.values(state.quiz).filter((q) => q.best != null);
    const avg = quizzes.length ? Math.round(quizzes.reduce((a, q) => a + q.best / q.total, 0) / quizzes.length * 100) : 0;
    const kp = [
      { i: "check", v: state.read.size, s: "з " + LECTURES.length + " лекцій переглянуто" },
      { i: "clock", v: fmtTime(totalSec), s: "загальний час навчання", raw: true },
      { i: "quiz", v: quizzes.length ? avg + "%" : "—", s: "середній бал тестів (" + quizzes.length + ")", raw: true },
      { i: "flame", v: streak(), s: plural(streak(), "день", "дні", "днів") + " поспіль" }
    ];
    $("kpis").innerHTML = kp.map((k) => '<div class="kpi">' + icon(k.i) + "<b" + (k.raw ? "" : ' data-count="0"') + ">" + esc(k.raw ? k.v : 0) + "</b><span>" + esc(k.s) + "</span></div>").join("");
    $("kpis").querySelectorAll("b[data-count]").forEach((b, i) => FX.countUp(b, [kp[0].v, kp[3].v][i]));

    // Теплова карта активності: 18 тижнів, рядки — дні тижня (Пн..Нд)
    const weeks = 18, end = new Date(), cells = [];
    const dow = (end.getDay() + 6) % 7;
    const start = new Date(end); start.setDate(end.getDate() - dow - (weeks - 1) * 7);
    const max = Math.max(600, ...Object.values(state.days));
    for (let k = 0; k < weeks * 7; k++) {
      const d = new Date(start); d.setDate(start.getDate() + k);
      const key = dayKey(d), s = state.days[key] || 0;
      const lvl = d > end ? -1 : s <= 0 ? 0 : Math.min(4, 1 + Math.floor(s / max * 3.999));
      cells.push(lvl < 0 ? '<i style="visibility:hidden"></i>' :
        '<i data-l="' + lvl + '" style="--k:' + k + '"' + (key === today() ? ' class="today"' : "") + ' title="' + d.toLocaleDateString("uk-UA", { day: "numeric", month: "long" }) + ": " + (s ? fmtTime(s) : "без активності") + '"></i>');
    }
    $("heat").innerHTML = cells.join("");

    $("modBars").innerHTML = MODULES.map((m) => {
      const all = LECTURES.filter((l) => l.module === m.id), d = all.filter((l) => state.read.has(l.num)).length;
      const sec = all.reduce((a, l) => a + (state.time[l.num] || 0), 0);
      return '<div class="mod-bar-row"><span class="ico">' + m.icon + "</span><div><b>Модуль " + m.id + ". " + esc(m.title) + '</b><div class="bar"><i data-w="' + Math.round(d / all.length * 100) + '"></i></div></div><span class="v">' + d + "/" + all.length + (sec >= 60 ? " · " + fmtTime(sec) : "") + "</span></div>";
    }).join("");
    requestAnimationFrame(() => setTimeout(() => $("modBars").querySelectorAll(".bar i").forEach((i) => { i.style.width = i.dataset.w + "%"; }), 120));

    $("achv").innerHTML = ACHIEVEMENTS.map((a) => '<div class="badge' + (state.achv.has(a.id) ? " on" : "") + '"><span class="em">' + a.em + "</span><span><b>" + esc(a.t) + "</b><small>" + esc(a.d) + "</small></span></div>").join("");

    $("quizGrid").innerHTML = LECTURES.map((l) => {
      const q = state.quiz[l.num];
      if (!q || q.best == null) return '<a class="qcell none" href="#/lecture/' + l.num + '"><small>Лекція №' + l.num + "</small><b>не пройдено</b></a>";
      return '<a class="qcell" href="#/lecture/' + l.num + '"><small>Лекція №' + l.num + "</small><b>" + q.best + " / " + q.total + '</b><div class="bar"><i style="width:' + Math.round(q.best / q.total * 100) + '%"></i></div></a>';
    }).join("");

    const withNotes = LECTURES.filter((l) => (state.notes[l.num] || "").trim());
    $("notesList").innerHTML = withNotes.length ? withNotes.map((l) =>
      '<a class="note-card" href="#/lecture/' + l.num + '?notes"><small>Лекція №' + l.num + "</small><b>" + esc(l.title) + "</b><p>" + esc(state.notes[l.num].trim()) + "</p></a>").join("")
      : '<p class="muted-empty">Поки немає нотаток. Відкрийте лекцію і натисніть «Нотатки» (або клавішу N).</p>';
    let extra = $("statsExtra");
    if (!extra) { extra = document.createElement("div"); extra.id = "statsExtra"; extra.className = "dash"; extra.style.marginTop = "18px"; $("stats").appendChild(extra); }
    extra.innerHTML = "";
    statsHooks.forEach((fn) => { try { fn(extra); } catch (e) { console.error(e); } });
    FX.reveal($("stats"));
  }

  function exportData() {
    const data = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("tzi.")) data[k] = localStorage.getItem(k); } } catch (e) {}
    download("tzi-progress-" + today() + ".json", JSON.stringify({ app: "tzi", version: 2, exported: new Date().toISOString(), data }, null, 2), "application/json");
    toast("Прогрес експортовано", "Файл можна імпортувати на іншому пристрої", { emoji: "💾", kind: "ok" });
  }
  function importData(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const obj = JSON.parse(r.result);
        if (!obj || obj.app !== "tzi" || typeof obj.data !== "object") throw new Error("format");
        Object.keys(obj.data).forEach((k) => { if (k.startsWith("tzi.")) store.set(k, String(obj.data[k])); });
        reloadState();
        toast("Прогрес імпортовано", "Дані з файлу застосовано", { emoji: "📥", kind: "ok" });
      } catch (e) { toast("Не вдалося імпортувати", "Файл не схожий на експорт цього курсу", { emoji: "⚠️" }); }
    };
    r.readAsText(file);
  }
  function exportNotes() {
    const parts = ["# Нотатки — " + COURSE.title, "", "_Експортовано " + new Date().toLocaleString("uk-UA") + "_", ""];
    LECTURES.forEach((l) => { const n = (state.notes[l.num] || "").trim(); if (n) parts.push("## Лекція №" + l.num + ". " + l.title, "", n, ""); });
    if (parts.length <= 4) { toast("Нотаток поки немає", "", { emoji: "📝" }); return; }
    download("tzi-notes-" + today() + ".md", parts.join("\n"), "text/markdown");
  }
  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function resetAll() {
    if (!confirm("Скинути весь прогрес: перегляди, тести, час, досягнення та обране?\nНотатки залишаться.")) return;
    ["tzi.read", "tzi.prog", "tzi.quiz", "tzi.time", "tzi.days", "tzi.achv", "tzi.fav", "tzi.last"].forEach(store.del);
    try { Object.keys(localStorage).filter((k) => k.startsWith("tzi.pos.")).forEach(store.del); } catch (e) {}
    reloadState();
    toast("Прогрес скинуто", "Починаємо з чистого аркуша", { emoji: "🧹" });
  }
  function reloadState() {
    state.read = new Set(getJSON("tzi.read", []));
    state.fav = new Set(getJSON("tzi.fav", []));
    state.prog = getJSON("tzi.prog", {});
    state.quiz = getJSON("tzi.quiz", {});
    state.notes = getJSON("tzi.notes", {});
    state.time = getJSON("tzi.time", {});
    state.days = getJSON("tzi.days", {});
    state.achv = new Set(getJSON("tzi.achv", []));
    refresh();
    updateViewerButtons();
  }

  /* ============================================================
     ПЕРЕГЛЯД ЛЕКЦІЇ
     ============================================================ */
  let fallbackTimer = null, readyTimer = null;

  function setRead(num, on, silent) {
    const was = state.read.has(num);
    on ? state.read.add(num) : state.read.delete(num);
    save.read();
    if (on && !was && !silent) {
      const l = BY_NUM[num];
      const all = LECTURES.filter((x) => x.module === l.module);
      const modDone = all.every((x) => state.read.has(x.num));
      toast(modDone ? "Модуль " + l.module + " завершено!" : "Лекцію №" + num + " переглянуто", modDone ? modOf(l.module).title : l.title, { emoji: modDone ? "🎉" : "✅", kind: "ok" });
      if (modDone) FX.confetti();
      emit("read", { num, module: l.module, modDone });
    }
    refresh();
    updateViewerButtons();
    checkAchievements();
  }
  function toggleFav(num, btn) {
    const on = !state.fav.has(num);
    on ? state.fav.add(num) : state.fav.delete(num);
    save.fav();
    if (btn) { btn.classList.add("pop"); setTimeout(() => btn.classList.remove("pop"), 500); }
    toast(on ? "Додано в обране" : "Прибрано з обраного", "Лекція №" + num + ". " + BY_NUM[num].title, { emoji: on ? "⭐" : "☆" });
    refresh();
    updateViewerButtons();
    checkAchievements();
  }

  function updateViewerButtons() {
    const n = state.current;
    if (n == null) return;
    const on = state.read.has(n);
    $("doneBtn").classList.toggle("is-on", on);
    $("doneLabel").textContent = on ? "Переглянуто" : "Позначити";
    const f = state.fav.has(n);
    $("favBtn").classList.toggle("is-fav", f);
    $("favBtn").setAttribute("aria-pressed", String(f));
    $("favBtn").title = f ? "Прибрати з обраного (S)" : "Додати в обране (S)";
  }

  function routeBar(on) {
    const b = $("routeBar");
    if (on) { b.classList.remove("done"); void b.offsetWidth; b.classList.add("run"); }
    else { b.classList.remove("run"); b.classList.add("done"); }
  }

  const LOADER_LINES = ["Розшифровуємо лекцію…", "Перевіряємо цифровий підпис…", "Обмінюємося ключами Діффі — Хеллмана…", "Генеруємо раундові ключі…", "Проходимо S-блоки…"];

  function openLecture(num, opts = {}) {
    const l = BY_NUM[num];
    if (!l) { location.hash = "#/"; return; }
    const changed = state.current !== num;
    state.current = num;
    store.set("tzi.last", String(num));
    const m = modOf(l.module);
    $("crumbModule").textContent = "Модуль " + m.id + ". " + m.title;
    const title = "Лекція №" + l.num + ". " + l.title;
    if (changed) FX.scramble($("vTitle"), title, 700); else $("vTitle").textContent = title;
    $("vMeta").textContent = lecLabel(l) + " · " + l.tags.join(" · ");
    $("openBtn").href = l.file;
    $("openBtn2").href = l.file;
    $("prevBtn").disabled = l.index === 0;
    $("nextBtn").disabled = l.index === LECTURES.length - 1;
    document.title = "Лекція №" + l.num + " — " + COURSE.title;

    if (changed || !$("frame").getAttribute("src")) {
      state.kitReady = false;
      state.toc = []; state.section = null;
      $("tocBtn").disabled = true;
      $("tocMenu").hidden = true;
      $("readBar").style.width = (state.prog[num] || 0) + "%";
      $("loaderText").textContent = LOADER_LINES[(Math.random() * LOADER_LINES.length) | 0];
      $("loader").classList.remove("off");
      $("frameWrap").classList.add("loading");
      routeBar(true);
      $("frame").setAttribute("title", title);
      $("frame").setAttribute("src", l.file);
    }
    clearTimeout(fallbackTimer); clearTimeout(readyTimer);
    if (opts.s || opts.q) {
      state.pendingGoto = { id: opts.s || "", q: opts.q || "" };
      if (!changed && state.kitReady) sendGoto();
    }
    const nextL = LECTURES[l.index + 1];
    if (nextL) setTimeout(() => prefetch(nextL.file), 4000);
    loadNotes();
    if (opts.notes) setNotesOpen(true);
    updateViewerButtons();
    renderNav();
    closeNav();
    const act = $("nav").querySelector(".lec.active");
    if (act) act.scrollIntoView({ block: "nearest" });
  }

  /* Резервний автопозначальник, якщо lecture-kit не відповів (наприклад, file://) */
  function armFallback(num) {
    clearTimeout(readyTimer);
    readyTimer = setTimeout(() => {
      if (state.kitReady || state.current !== num || state.read.has(num)) return;
      fallbackTimer = setTimeout(() => {
        if (state.current === num && !state.manualOff.has(num)) setRead(num, true);
      }, 30000);
    }, 6000);
  }

  /* Попереднє завантаження лекцій: наступна — після відкриття поточної, інші — при наведенні */
  const prefetched = new Set();
  function prefetch(url) {
    if (!url || prefetched.has(url) || (navigator.connection && navigator.connection.saveData)) return;
    prefetched.add(url);
    const l = document.createElement("link");
    l.rel = "prefetch"; l.href = url; l.as = "document";
    document.head.appendChild(l);
  }
  document.addEventListener("pointerover", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#/lecture/"]');
    if (a) { const n = +a.getAttribute("href").split("/").pop(); if (BY_NUM[n]) prefetch(BY_NUM[n].file); }
  }, { passive: true });

  function go(delta) {
    if (state.current == null) return;
    const n = LECTURES[BY_NUM[state.current].index + delta];
    if (n) location.hash = "#/lecture/" + n.num;
  }

  /* ---------- Зміст лекції ---------- */
  function renderToc() {
    const menu = $("tocMenu");
    if (!state.toc.length) { $("tocBtn").disabled = true; return; }
    $("tocBtn").disabled = false;
    menu.innerHTML = '<div class="pop-title">Зміст лекції</div>' + state.toc.map((t, i) =>
      '<a href="#" role="menuitem" data-goto="' + esc(t.id) + '" class="' + (t.id === state.section ? "cur" : "") + '"><span>' + String(i + 1).padStart(2, "0") + "</span>" + esc(t.title) + "</a>").join("");
  }
  function toggleToc(force) {
    const menu = $("tocMenu"), show = typeof force === "boolean" ? force : menu.hidden;
    if (show && $("tocBtn").disabled) return;
    menu.hidden = !show;
    $("tocBtn").setAttribute("aria-expanded", String(show));
  }

  /* ---------- Нотатки ---------- */
  const saveNotesSoon = debounce(() => {
    save.notes();
    $("notesState").textContent = "Збережено ✓";
    $("notesState").classList.remove("saving");
    checkAchievements();
  }, 500);
  function loadNotes() {
    $("notesArea").value = state.notes[state.current] || "";
    countWords();
    $("notesState").textContent = "Збережено";
  }
  function countWords() {
    const n = ($("notesArea").value.match(/\S+/g) || []).length;
    $("notesCount").textContent = n + " " + plural(n, "слово", "слова", "слів");
  }
  function setNotesOpen(on) {
    $("notes").hidden = !on;
    $("notesBtn").setAttribute("aria-pressed", String(on));
    store.set("tzi.notesOpen", on ? "1" : "0");
    if (on) setTimeout(() => $("notesArea").focus({ preventScroll: true }), 60);
  }

  /* ---------- Повний екран ---------- */
  const inFocus = () => document.body.classList.contains("focus") || !!document.fullscreenElement;
  function exitFocus() {
    document.body.classList.remove("focus");
    $("fsExit").hidden = true;
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }
  function enterFocus() { document.body.classList.add("focus"); $("fsExit").hidden = false; }
  function toggleFullscreen() {
    if (state.view !== "viewer") return;
    if (inFocus()) { exitFocus(); return; }
    const w = $("frameWrap");
    if (w.requestFullscreen) w.requestFullscreen().catch(enterFocus); else enterFocus();
  }

  /* ============================================================
     МАРШРУТИЗАЦІЯ  (#/ · #/stats · #/lecture/12 · #modules)
     ============================================================ */
  function showView(name) {
    ["home", "stats", "viewer"].concat(Object.keys(VIEWS)).forEach((v) => { const el = $(v); if (el) el.hidden = v !== name; });
    state.view = name;
  }

  function route() {
    const h = location.hash || "#/";
    const m = h.match(/^#\/lecture\/(\d+)(\?.*)?$/);
    const params = new URLSearchParams(m && m[2] ? m[2].slice(1) : "");
    const plug = Object.keys(VIEWS).find((k) => h.startsWith(VIEWS[k].hash));
    const next = m ? "viewer" : plug ? plug : h.startsWith("#/stats") ? "stats" : "home";
    const prev = state.view;
    const apply = () => {
      if (next !== "viewer") {
        clearTimeout(fallbackTimer); clearTimeout(readyTimer);
        exitFocus();
        if (state.current != null) { state.current = null; }
      }
      showView(next);
      emit("route", { view: next, hash: h });
      if (next === "viewer") openLecture(+m[1], { notes: params.has("notes"), s: params.get("s"), q: params.get("q") });
      else if (VIEWS[next]) { document.title = VIEWS[next].title + " — " + COURSE.title; renderNav(); VIEWS[next].render(h); }
      else if (next === "stats") { document.title = "Мій прогрес — " + COURSE.title; renderNav(); renderStats(); }
      else { document.title = COURSE.title + " — інтерактивні лекції"; refresh(); }
      closeNav();
    };
    if (prev && prev !== next) {
      if (supportsVT && FX.enabled()) {
        root.classList.add("route-vt");
        const t = document.startViewTransition(apply);
        t.finished.finally(() => root.classList.remove("route-vt"));
      } else {
        apply();
        const v = $(next); v.classList.remove("enter"); void v.offsetWidth; v.classList.add("enter");
      }
    } else apply();

    if (next === "home") {
      if (h === "#modules") setTimeout(() => $("modules").scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      else if (prev !== "home") window.scrollTo(0, 0);
    } else if (next !== "viewer" && prev !== next) window.scrollTo(0, 0);
  }

  function refresh() {
    renderNav();
    if (state.view === "home") renderHome();
    if (state.view === "stats") renderStats();
    if (VIEWS[state.view] && VIEWS[state.view].refresh) VIEWS[state.view].refresh();
  }

  /* ============================================================
     ПОВІДОМЛЕННЯ ВІД ЛЕКЦІЇ (lecture-kit.js)
     ============================================================ */
  const saveProgSoon = debounce(() => save.prog(), 800);
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (!d || d.tzi !== 1) return;
    if (e.source !== $("frame").contentWindow) return;
    const num = state.current;
    if (num == null) return;
    switch (d.type) {
      case "ready":
        state.kitReady = true;
        state.toc = Array.isArray(d.toc) ? d.toc.slice(0, 40) : [];
        renderToc();
        if (state.pendingGoto) setTimeout(sendGoto, 250);
        sendCtx();
        break;
      case "progress": {
        const p = Math.max(0, Math.min(100, Math.round(d.pct || 0)));
        $("readBar").style.width = p + "%";
        if (p > (state.prog[num] || 0)) { state.prog[num] = p; saveProgSoon(); }
        if (d.section && d.section !== state.section) { state.section = d.section; if (!$("tocMenu").hidden) renderToc(); }
        if (p >= 92 && !state.read.has(num) && !state.manualOff.has(num)) setRead(num, true);
        lastActive = Date.now();
        break;
      }
      case "quiz": {
        if (!(d.total > 0)) break;
        const q = state.quiz[num] || {};
        q.total = d.total; q.last = d.score;
        if (d.answered >= d.total) {
          const isBest = q.best == null || d.score > q.best;
          if (isBest) q.best = d.score;
          state.quiz[num] = q; save.quiz();
          const perfect = d.score === d.total;
          toast(perfect ? "Ідеально! " + d.score + " / " + d.total : "Тест завершено: " + d.score + " / " + d.total,
            perfect ? "Жодної помилки — так тримати" : isBest ? "Новий особистий рекорд для цієї лекції" : "Найкращий результат: " + q.best + " / " + q.total,
            { emoji: perfect ? "🎯" : "📊", kind: perfect ? "gold" : "ok" });
          if (perfect) FX.confetti({ count: 120 });
          emit("lecquiz", { num, score: d.score, total: d.total, perfect, best: isBest });
          checkAchievements();
        } else { state.quiz[num] = q; save.quiz(); }
        break;
      }
      case "key":
        handleKey(Object.assign({ fromFrame: true, preventDefault() {}, target: document.body }, d));
        break;
      case "activity":
        lastActive = Date.now();
        break;
      case "notes":
        state.notes = getJSON("tzi.notes", {});
        loadNotes();
        if ($("notes").hidden) toast("Цитату додано до нотаток", "Лекція №" + num, { emoji: "📝", kind: "ok", action: { label: "Відкрити", run: () => setNotesOpen(true) } });
        emit("note", { num });
        checkAchievements();
        break;
      case "evt":
        // Події «Студії» лекції (розділи, підказки, опитування) — для квестів
        if (/^(section|term|poll|present|recall)$/.test(d.name || "")) emit(d.name, Object.assign({}, d.data || {}, { num }));
        break;
      case "hl":
        emit("highlight", { num, count: d.count || 1 });
        break;
      case "nav":
        // Перехід з блоку «Що далі» у лекції — лише внутрішні адреси оболонки
        if (typeof d.hash === "string" && /^#\/(lecture\/\d+|trainer|conspect|quests|search|stats)([/?].*)?$/.test(d.hash)) {
          // Фокус — назад в оболонку, інакше клавіші тренажера потраплятимуть у приховану лекцію
          try { $("frame").blur(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); window.focus(); } catch (e) {}
          location.hash = d.hash;
        }
        break;
    }
  });

  /* ============================================================
     ОБЛІК ЧАСУ НАВЧАННЯ
     ============================================================ */
  let lastActive = Date.now();
  ["pointermove", "keydown", "wheel", "touchstart"].forEach((ev) => window.addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (state.view !== "viewer" || state.current == null || document.hidden) return;
    if (Date.now() - lastActive > 3 * 60 * 1000) return; // бездіяльність
    const n = state.current, k = today();
    state.time[n] = (state.time[n] || 0) + 10;
    state.days[k] = (state.days[k] || 0) + 10;
    save.time();
    emit("tick", { num: n, sec: 10 });
    if ((state.time[n] % 300) === 0) checkAchievements();
  }, 10000);

  /* ============================================================
     ПАЛІТРА КОМАНД
     ============================================================ */
  let cmdItems = [], cmdSel = 0;
  function commands() {
    const list = [
      { g: "Навігація", ic: "home", t: "Головна", s: "Огляд курсу та модулі", k: "G H", run: () => { location.hash = "#/"; } },
      { g: "Навігація", ic: "chart", t: "Мій прогрес", s: "Статистика, досягнення, нотатки", k: "G P", run: () => { location.hash = "#/stats"; } },
      { g: "Навігація", ic: "play", t: (heroStats(), $("ctaText").textContent), s: "Продовжити навчання", run: () => { location.hash = $("ctaContinue").getAttribute("href"); } },
      { g: "Навігація", ic: "sparkle", t: "Випадкова непереглянута лекція", s: "Мені пощастить", run: randomLecture }
    ];
    if (state.view === "viewer") {
      list.push(
        { g: "Ця лекція", ic: "check", t: state.read.has(state.current) ? "Зняти позначку «переглянуто»" : "Позначити як переглянуту", k: "M", run: () => $("doneBtn").click() },
        { g: "Ця лекція", ic: "star", t: state.fav.has(state.current) ? "Прибрати з обраного" : "Додати в обране", k: "S", run: () => $("favBtn").click() },
        { g: "Ця лекція", ic: "note", t: "Нотатки", k: "N", run: () => setNotesOpen($("notes").hidden) },
        { g: "Ця лекція", ic: "max", t: "Повний екран", k: "F", run: toggleFullscreen },
        { g: "Ця лекція", ic: "print", t: "Друк / зберегти як PDF", run: () => $("printBtn").click() }
      );
      state.toc.forEach((t, i) => list.push({ g: "Розділи лекції", ic: "toc", t: t.title, s: "Розділ " + (i + 1), run: () => gotoSection(t.id) }));
    }
    LECTURES.forEach((l) => list.push({
      g: "Лекції", num: l.num, t: "Лекція №" + l.num + ". " + l.title, s: l.desc, hay: hayOf(l),
      k: state.read.has(l.num) ? "✓" : "", run: () => { location.hash = "#/lecture/" + l.num; }
    }));
    THEMES.forEach((t) => list.push({ g: "Оформлення", ic: "palette", t: "Тема: " + t.name, k: state.theme === t.id ? "●" : "", run: () => applyTheme(t.id, { clientX: innerWidth / 2, clientY: innerHeight / 2 }) }));
    extraCommands.forEach((fn) => { try { list.push(...fn()); } catch (e) {} });
    list.push(
      { g: "Оформлення", ic: "sparkle", t: state.fx ? "Вимкнути анімовані ефекти" : "Увімкнути анімовані ефекти", run: () => setFx(!state.fx) },
      { g: "Інше", ic: "down", t: "Експорт прогресу у файл", run: exportData },
      { g: "Інше", ic: "note", t: "Завантажити всі нотатки (.md)", run: exportNotes },
      { g: "Інше", ic: "key", t: "Гарячі клавіші", k: "?", run: () => openModal(true) }
    );
    return list;
  }
  function scoreCmd(c, q) {
    const t = tokensOf(q);
    if (!t.length) return c.g === "Лекції" ? 1 : 2;
    const hay = (c.hay || "") + " " + (c.t + " " + (c.s || "") + " " + c.g).toLowerCase();
    if (!t.every((x) => hay.includes(x))) return 0;
    let s = 1;
    const tl = c.t.toLowerCase();
    t.forEach((x) => { if (tl.includes(x)) s += 2; if (tl.startsWith(x) || tl.includes(" " + x)) s += 1; });
    if (c.num != null && t.includes(String(c.num))) s += 6;
    return s;
  }
  function renderCmd() {
    const q = $("cmdInput").value;
    const all = commands().map((c, i) => ({ c, i, s: scoreCmd(c, q) })).filter((x) => x.s > 0);
    if (tokensOf(q).length) all.sort((a, b) => b.s - a.s || a.i - b.i);
    cmdItems = all.slice(0, 60).map((x) => x.c);
    paletteProviders.forEach((fn) => { try { cmdItems = cmdItems.concat(fn(q) || []); } catch (e) {} });
    if (cmdSel >= cmdItems.length) cmdSel = Math.max(0, cmdItems.length - 1);
    let html = "", g = null;
    const grouped = !tokensOf(q).length;
    cmdItems.forEach((c, i) => {
      if ((grouped || c.prov) && c.g !== g) { g = c.g; html += '<li class="cmdk-group" role="presentation">' + esc(g) + "</li>"; }
      html += '<li class="cmdk-item" role="option" id="cmd-' + i + '" data-i="' + i + '" aria-selected="' + (i === cmdSel) + '">' +
        '<span class="ci">' + (c.num != null ? c.num : icon(c.ic, "i-sm")) + "</span>" +
        '<span class="ct"><b>' + hl(c.t, q) + "</b>" + (c.html ? "<small>" + c.html + "</small>" : c.s ? "<small>" + hl(c.s, q) + "</small>" : "") + "</span>" +
        (c.k ? '<span class="ck">' + esc(c.k) + "</span>" : "") + "</li>";
    });
    $("cmdList").innerHTML = html || '<li class="cmdk-empty">Нічого не знайдено</li>';
    $("cmdInput").setAttribute("aria-activedescendant", cmdItems.length ? "cmd-" + cmdSel : "");
  }
  function moveCmd(d) {
    if (!cmdItems.length) return;
    cmdSel = (cmdSel + d + cmdItems.length) % cmdItems.length;
    $("cmdList").querySelectorAll(".cmdk-item").forEach((el) => el.setAttribute("aria-selected", String(+el.dataset.i === cmdSel)));
    const cur = $("cmd-" + cmdSel);
    if (cur) cur.scrollIntoView({ block: "nearest" });
    $("cmdInput").setAttribute("aria-activedescendant", "cmd-" + cmdSel);
  }
  function runCmd(i) { const c = cmdItems[i]; if (!c) return; openCmd(false); setTimeout(c.run, 10); }
  let lastFocus = null;
  function openCmd(on) {
    const box = $("cmdk");
    if (on) {
      lastFocus = document.activeElement;
      box.hidden = false; $("cmdInput").value = ""; cmdSel = 0; renderCmd();
      $("cmdInput").focus();
    } else if (!box.hidden) {
      box.hidden = true;
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
  }
  function randomLecture() {
    const pool = LECTURES.filter((l) => !state.read.has(l.num));
    const pick = (pool.length ? pool : LECTURES)[(Math.random() * (pool.length || LECTURES.length)) | 0];
    location.hash = "#/lecture/" + pick.num;
  }
  function sendGoto() {
    const g = state.pendingGoto; state.pendingGoto = null;
    if (!g) return;
    try { $("frame").contentWindow.postMessage({ tzi: 1, type: "goto", id: g.id, q: g.q }, "*"); } catch (e) {}
  }
  function gotoSection(id) {
    try { $("frame").contentWindow.postMessage({ tzi: 1, type: "goto", id }, "*"); } catch (e) {}
    toggleToc(false);
  }
  function openModal(on) { $("keysModal").hidden = !on; if (on) $("keysModal").querySelector("[data-close].icon-btn").focus(); }

  /* ============================================================
     МЕНЮ
     ============================================================ */
  function openNav() { document.body.classList.add("nav-open"); $("scrim").hidden = false; $("burger").setAttribute("aria-expanded", "true"); }
  function closeNav() { document.body.classList.remove("nav-open"); $("scrim").hidden = true; $("burger").setAttribute("aria-expanded", "false"); }
  function toggleThemeMenu(force) {
    const menu = $("themeMenu"), show = typeof force === "boolean" ? force : menu.hidden;
    menu.hidden = !show;
    $("themeBtn").setAttribute("aria-expanded", String(show));
  }

  /* ============================================================
     КЛАВІАТУРА
     ============================================================ */
  let gPressed = 0;
  function handleKey(e) {
    const tag = ((e.target && e.target.tagName) || "").toLowerCase();
    const typing = !e.fromFrame && (tag === "input" || tag === "textarea" || (e.target && e.target.isContentEditable));
    const key = e.key;

    if ((e.ctrlKey || e.metaKey) && (key === "k" || key === "K" || key === "л" || key === "Л")) { e.preventDefault(); openCmd($("cmdk").hidden); return; }

    if (!$("cmdk").hidden) {
      if (key === "Escape") { e.preventDefault(); openCmd(false); }
      else if (key === "ArrowDown") { e.preventDefault(); moveCmd(1); }
      else if (key === "ArrowUp") { e.preventDefault(); moveCmd(-1); }
      else if (key === "Enter") { e.preventDefault(); runCmd(cmdSel); }
      return;
    }
    if (key === "Escape") {
      if (!$("keysModal").hidden) { openModal(false); return; }
      toggleThemeMenu(false); toggleToc(false); closeNav();
      if (document.body.classList.contains("focus")) exitFocus();
      if (typing && e.target.type === "search" && e.target.value) { e.target.value = ""; onSearch({ target: e.target }); }
      return;
    }
    if (state.view === "viewer" && e.altKey && (key === "ArrowLeft" || key === "ArrowRight")) { e.preventDefault(); go(key === "ArrowLeft" ? -1 : 1); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!$("keysModal").hidden) return;

    const k = key.length === 1 ? key.toLowerCase() : key;
    if (gPressed && Date.now() - gPressed < 900) {
      gPressed = 0;
      if (k === "h" || k === "р") { location.hash = "#/"; return; }
      if (k === "p" || k === "з") { location.hash = "#/stats"; return; }
    }
    if (k === "g" || k === "п") { gPressed = Date.now(); return; }
    if (key === "?" || (key === "," && e.shiftKey)) { e.preventDefault(); openModal(true); return; }
    if (key === "/" || key === ".") {
      if (e.fromFrame) return;
      e.preventDefault();
      if (state.view !== "home" || innerWidth <= 900) { if (innerWidth <= 900) openNav(); $("search").focus(); }
      else { $("homeSearch").focus(); $("homeSearch").scrollIntoView({ behavior: "smooth", block: "center" }); }
      return;
    }
    if (state.view === "viewer") {
      if (!e.fromFrame && key === "ArrowLeft") go(-1);
      else if (!e.fromFrame && key === "ArrowRight") go(1);
      else if (k === "f" || k === "а") toggleFullscreen();
      else if (k === "t" || k === "е") toggleToc();
      else if (k === "n" || k === "т") setNotesOpen($("notes").hidden);
      else if (k === "s" || k === "і" || k === "ы") toggleFav(state.current, $("favBtn"));
      else if (k === "m" || k === "ь") $("doneBtn").click();
    }
  }

  /* ============================================================
     ПОШУК
     ============================================================ */
  const onSearch = (e) => {
    state.query = e.target.value;
    if ($("search") !== e.target) $("search").value = state.query;
    if ($("homeSearch") !== e.target) $("homeSearch").value = state.query;
    renderNav();
    if (state.view === "home") renderHome();
  };

  /* ============================================================
     ІНІЦІАЛІЗАЦІЯ
     ============================================================ */
  /* ============================================================
     API ДЛЯ МОДУЛІВ (пошук, тренажер, конспекти — assets/js/*.js)
     Модулі реєструються через window.TZI_PLUGINS до запуску app.js.
     ============================================================ */
  const VIEWS = {}, extraCommands = [], paletteProviders = [], statsHooks = [], homeHooks = [], ctxHooks = [];
  /* Контекст для блоку «Що далі» в кінці лекції */
  function sendCtx() {
    const num = state.current, l = BY_NUM[num];
    if (!l) return;
    const nx = LECTURES[l.index + 1], o = OUTLINE[num] || {};
    const ctx = { type: "ctx", tzi: 1, num, module: l.module, q: o.q || 0, c: o.c || 0,
      next: nx ? { num: nx.num, title: nx.title } : null, read: state.read.has(num), extra: [] };
    ctxHooks.forEach((fn) => { try { fn(ctx); } catch (e) { console.error(e); } });
    try { $("frame").contentWindow.postMessage(ctx, location.origin && location.origin !== "null" ? location.origin : "*"); } catch (e) {}
  }
  const scriptCache = {};
  function loadScript(src) {
    // Один проміс на файл: повторний виклик чекає справжнього завантаження, а не лише появи тегу
    if (scriptCache[src]) return scriptCache[src];
    return scriptCache[src] = new Promise((res, rej) => {
      const s = document.createElement("script"); s.src = src; s.onload = () => res();
      s.onerror = () => { delete scriptCache[src]; rej(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  const api = {
    state, store, getJSON, setJSON, toast, esc, hl, plural, fmtTime, icon, debounce, tokensOf,
    LECTURES, MODULES, BY_NUM, COURSE, OUTLINE, modOf, FX, $, loadScript, download, dayKey, today,
    addView: (name, def) => { VIEWS[name] = def; },
    addCommands: (fn) => extraCommands.push(fn),
    addPaletteProvider: (fn, first) => first ? paletteProviders.unshift(fn) : paletteProviders.push(fn),
    onStats: (fn) => statsHooks.push(fn),
    onHome: (fn) => homeHooks.push(fn),
    onLectureCtx: (fn) => ctxHooks.push(fn),
    sendCtx: () => sendCtx(),
    on, emit, streak: () => streak(),
    addAchievement: (a) => ACHIEVEMENTS.push(a),
    achievements: () => ACHIEVEMENTS.map((a) => ({ id: a.id, em: a.em, t: a.t, d: a.d, on: state.achv.has(a.id) })),
    checkAchievements: () => checkAchievements(),
    rerenderPalette: () => { if (!$("cmdk").hidden) renderCmd(); },
    closePalette: () => openCmd(false),
    refresh: () => refresh(),
    lectureUrl: (n, sid, q) => "#/lecture/" + n + (sid || q ? "?" + new URLSearchParams(Object.assign({}, sid ? { s: sid } : {}, q ? { q } : {})).toString() : "")
  };
  window.TZI = api;

  function init() {
    (window.TZI_PLUGINS || []).forEach((p) => { try { p(api); } catch (e) { console.error("Модуль оболонки:", e); } });
    buildThemeMenu();
    applyTheme(state.theme);
    bindNav();

    // Ефекти
    net = FX.network($("heroCanvas"));
    FX.typer($("typer"), TYPER_WORDS);
    FX.tilt($("moduleGrid"), ".card");
    FX.ripples();
    FX.magnetic($("ctaContinue"));
    FX.cursorGlow($("cursorGlow"));
    setTimeout(() => FX.scramble($("heroGrad"), $("heroGrad").dataset.text, 1100), 200);
    if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) $("cmdKbd").textContent = "⌘ K";

    // Пошук і фільтри
    $("search").addEventListener("input", onSearch);
    $("homeSearch").addEventListener("input", onSearch);
    $("chips").addEventListener("click", (e) => {
      const c = e.target.closest(".chip");
      if (!c) return;
      state.filter = c.dataset.filter;
      renderHome();
    });
    $("tags").addEventListener("click", (e) => {
      const t = e.target.closest(".tag");
      if (!t) return;
      const v = state.query.trim().toLowerCase() === t.dataset.tag.toLowerCase() ? "" : t.dataset.tag;
      $("homeSearch").value = v;
      onSearch({ target: $("homeSearch") });
    });
    $("moduleGrid").addEventListener("click", (e) => {
      const s = e.target.closest(".star");
      if (!s) return;
      e.preventDefault(); e.stopPropagation();
      toggleFav(+s.dataset.fav, s);
    });

    // Верхня панель і меню
    $("burger").addEventListener("click", () => document.body.classList.contains("nav-open") ? closeNav() : openNav());
    $("scrim").addEventListener("click", closeNav);
    $("themeBtn").addEventListener("click", (e) => { e.stopPropagation(); toggleThemeMenu(); });
    $("tocBtn").addEventListener("click", (e) => { e.stopPropagation(); renderToc(); toggleToc(); });
    $("tocMenu").addEventListener("click", (e) => {
      const a = e.target.closest("[data-goto]");
      if (!a) return;
      e.preventDefault(); gotoSection(a.dataset.goto);
    });
    document.addEventListener("click", (e) => {
      if (!$("themeMenu").hidden && !e.target.closest("#themeMenu") && !e.target.closest("#themeBtn")) toggleThemeMenu(false);
      if (!$("tocMenu").hidden && !e.target.closest("#tocMenu") && !e.target.closest("#tocBtn")) toggleToc(false);
    });
    $("shortcutsBtn").addEventListener("click", () => { toggleThemeMenu(false); openModal(true); });
    $("cmdTrigger").addEventListener("click", () => openCmd(true));
    $("cmdInput").addEventListener("input", () => { cmdSel = 0; renderCmd(); });
    $("cmdList").addEventListener("click", (e) => { const it = e.target.closest(".cmdk-item"); if (it) runCmd(+it.dataset.i); });
    $("cmdList").addEventListener("pointermove", (e) => {
      const it = e.target.closest(".cmdk-item");
      if (it && +it.dataset.i !== cmdSel) { cmdSel = +it.dataset.i; moveCmd(0); }
    });
    $("cmdk").addEventListener("click", (e) => { if (e.target.hasAttribute("data-close")) openCmd(false); });
    $("keysModal").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) openModal(false); });

    // Перегляд лекції
    $("prevBtn").addEventListener("click", () => go(-1));
    $("nextBtn").addEventListener("click", () => go(1));
    $("doneBtn").addEventListener("click", () => {
      const n = state.current;
      if (n == null) return;
      const on = !state.read.has(n);
      if (!on) state.manualOff.add(n); else state.manualOff.delete(n);
      setRead(n, on);
    });
    $("favBtn").addEventListener("click", () => { if (state.current != null) toggleFav(state.current, $("favBtn")); });
    $("notesBtn").addEventListener("click", () => setNotesOpen($("notes").hidden));
    $("notesClose").addEventListener("click", () => setNotesOpen(false));
    $("notesArea").addEventListener("input", () => {
      if (state.current == null) return;
      state.notes[state.current] = $("notesArea").value;
      $("notesState").textContent = "Збереження…";
      $("notesState").classList.add("saving");
      countWords();
      saveNotesSoon();
    });
    $("notesStamp").addEventListener("click", () => {
      const ta = $("notesArea");
      const sec = state.toc.find((t) => t.id === state.section);
      const stamp = (ta.value && !ta.value.endsWith("\n") ? "\n\n" : "") + "## " + (sec ? sec.title : "Розділ") + "\n";
      ta.setRangeText(stamp, ta.selectionStart, ta.selectionEnd, "end");
      ta.dispatchEvent(new Event("input"));
      ta.focus();
    });
    if (store.get("tzi.notesOpen", "0") === "1" && innerWidth > 1100) setNotesOpen(true);
    $("fsBtn").addEventListener("click", toggleFullscreen);
    $("fsExit").addEventListener("click", exitFocus);
    document.addEventListener("fullscreenchange", () => { $("fsLabel").textContent = document.fullscreenElement ? "Вийти" : "Повний екран"; });
    $("printBtn").addEventListener("click", () => {
      try { const w = $("frame").contentWindow; w.focus(); w.print(); }
      catch (e) { const l = BY_NUM[state.current]; if (l) window.open(l.file, "_blank"); }
    });
    $("frame").addEventListener("load", () => {
      if (!$("frame").getAttribute("src")) return;
      $("loader").classList.add("off");
      $("frameWrap").classList.remove("loading");
      routeBar(false);
      syncFrameTheme();
      if (state.current != null) armFallback(state.current);
    });

    // Мій прогрес
    $("exportBtn").addEventListener("click", exportData);
    $("importFile").addEventListener("change", (e) => { if (e.target.files[0]) importData(e.target.files[0]); e.target.value = ""; });
    $("resetProgress").addEventListener("click", resetAll);
    $("notesExport").addEventListener("click", exportNotes);

    // Клавіатура
    document.addEventListener("keydown", handleKey);

    // Прокрутка: тінь панелі та кнопка «нагору»
    let ticking = false;
    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        $("topbar").classList.toggle("scrolled", y > 8);
        $("toTop").classList.toggle("show", y > 700 && state.view !== "viewer");
        ticking = false;
      });
    }, { passive: true });
    $("toTop").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    // Синхронізація між вкладками
    window.addEventListener("storage", (e) => {
      if (!e.key || !e.key.startsWith("tzi.") || e.key.startsWith("tzi.pos.")) return;
      if (e.key === "tzi.notes" && state.view === "viewer" && document.activeElement === $("notesArea")) return;
      reloadState();
      if (state.view === "viewer") loadNotes();
    });

    // Мережа
    window.addEventListener("offline", () => toast("Немає з'єднання", "Переглянуті раніше лекції доступні офлайн", { emoji: "📡" }));
    window.addEventListener("online", () => toast("З'єднання відновлено", "", { emoji: "🌐", kind: "ok" }));

    window.addEventListener("hashchange", route);
    route();
    checkAchievements();
    achvBooted = true;

    // PWA: офлайн-кеш
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
    }
  }

  init();
})();
