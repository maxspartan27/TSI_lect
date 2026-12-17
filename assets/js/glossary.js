/* ==========================================================================
   Глосарій курсу — усі поняття від А до Я (модуль оболонки)
   Джерело: assets/content/cards.js (словники й «Простою мовою» лекцій).
   Перехід «до лекції» відкриває її з підсвіченим поняттям; поняття
   доступні й у палітрі (Ctrl + K).
   ========================================================================== */
(window.TZI_PLUGINS = window.TZI_PLUGINS || []).push(function (api) {
  "use strict";
  var $ = api.$, esc = api.esc, plural = api.plural;
  var view = document.createElement("section");
  view.id = "glossary"; view.className = "page view"; view.hidden = true;
  $("main").insertBefore(view, $("viewer"));

  var cfg = { q: "", mod: 0, kind: "all" }, items = null, graphBy = {};
  function load() {
    return Promise.all([api.loadScript("assets/content/cards.js"), api.loadScript("assets/content/graph.js").catch(function () {})]).then(function () {
      if (items) return;
      var G = window.TZI_GRAPH || { c: [] };
      G.c.forEach(function (c) { graphBy[c.t.toLowerCase()] = c.l; });
      var seen = {};
      items = (window.TZI_CARDS || []).map(function (c) {
        var term = c.front.replace(/^\d+\.\s*/, "").trim(), L = api.BY_NUM[c.n] || {};
        var key = term.toLowerCase() + "|" + c.n;
        if (seen[key]) return null; seen[key] = 1;
        var first = term.replace(/^[«"„(\[]+/, "").charAt(0).toUpperCase();
        if (!/[A-ZА-ЯІЇЄҐ]/.test(first)) first = "#";
        var base = term.replace(/\s*\(.*$/, "").split(/\s+[\/—–]\s+/)[0].toLowerCase();
        return { id: c.id, term: term, def: c.back, n: c.n, m: L.module, icon: c.icon, kind: c.kind, letter: first, also: (graphBy[base] || []).filter(function (x) { return x !== c.n; }) };
      }).filter(Boolean).sort(function (a, b) { return a.term.localeCompare(b.term, "uk", { sensitivity: "base" }); });
    });
  }
  function norm(s) { return s.toLowerCase().replace(/ё/g, "е").replace(/[’'`]/g, "'"); }
  function filtered() {
    var q = norm(cfg.q.trim());
    return items.filter(function (it) {
      if (cfg.mod && it.m !== cfg.mod) return false;
      if (cfg.kind !== "all" && it.kind !== cfg.kind) return false;
      if (!q) return true;
      return norm(it.term + " " + it.def).indexOf(q) >= 0;
    });
  }
  function learned() { var s = api.getJSON("tzi.srs", {}), o = {}; Object.keys(s).forEach(function (k) { if (s[k].i >= 1) o[k] = 1; }); return o; }

  function render(h) {
    var P = new URLSearchParams((h || "").indexOf("?") >= 0 ? h.slice(h.indexOf("?") + 1) : "");
    if (P.get("t")) cfg.q = P.get("t");
    view.innerHTML = '<div class="page-head reveal in"><div><span class="eyebrow"><i></i> Довідник</span><h1>Глосарій</h1><p class="lead">Усі поняття курсу в одному місці — з поясненнями простою мовою та переходом до місця в лекції, де про них ідеться.</p></div>' +
      '<div class="page-actions"><a class="btn" href="#/trainer/cards">🃏 Вчити картками</a><a class="btn ghost" href="#/map">' + api.icon("graph") + "Карта знань</a></div></div>" +
      '<div class="gl-bar"><div class="home-search page-search">' + api.icon("search") + '<input id="glQ" type="search" placeholder="Шукати поняття чи пояснення…" value="' + esc(cfg.q) + '" autocomplete="off" aria-label="Пошук у глосарії"></div>' +
      '<div class="chips" id="glMod"><button class="chip" data-v="0">Усі модулі</button>' + api.MODULES.map(function (m) { return '<button class="chip" data-v="' + m.id + '">' + (m.icon || "") + " Модуль " + m.id + "</button>"; }).join("") + "</div>" +
      '<div class="chips" id="glKind"><button class="chip" data-v="all">Усе</button><button class="chip" data-v="term">Терміни</button><button class="chip" data-v="plain">Простою мовою</button></div></div>' +
      '<nav class="gl-abc" id="glAbc" aria-label="Абетка"></nav><div id="glList" class="gl-list"><p class="muted-empty">Завантаження…</p></div>';
    var inp = $("glQ");
    inp.addEventListener("input", api.debounce(function () { cfg.q = inp.value; try { history.replaceState(null, "", "#/glossary" + (cfg.q ? "?t=" + encodeURIComponent(cfg.q) : "")); } catch (e) {} paint(); }, 120));
    [["glMod", "mod"], ["glKind", "kind"]].forEach(function (g) {
      $(g[0]).addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (!b) return; cfg[g[1]] = g[1] === "mod" ? +b.dataset.v : b.dataset.v; paint(); });
    });
    $("glAbc").addEventListener("click", function (e) { var b = e.target.closest("[data-l]"); if (!b || b.disabled) return; var t = $("gl-" + b.dataset.l); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); });
    $("glList").addEventListener("click", function (e) {
      var c = e.target.closest("[data-copy]");
      if (c) { var it = items.filter(function (x) { return x.id === c.dataset.copy; })[0]; if (it && navigator.clipboard) navigator.clipboard.writeText(it.term + " — " + it.def).then(function () { api.toast("Скопійовано", it.term, { emoji: "📋" }); }); }
    });
    load().then(paint, function () { $("glList").innerHTML = '<p class="muted-empty">Не вдалося завантажити поняття. Запустіть <code>npm run build</code>.</p>'; });
  }
  function paint() {
    if (!items) return;
    $("glMod").querySelectorAll("[data-v]").forEach(function (b) { b.setAttribute("aria-selected", String(+b.dataset.v === cfg.mod)); });
    $("glKind").querySelectorAll("[data-v]").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.v === cfg.kind)); });
    var list = filtered(), L = learned(), groups = {}, order = [];
    list.forEach(function (it) { if (!groups[it.letter]) { groups[it.letter] = []; order.push(it.letter); } groups[it.letter].push(it); });
    var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZАБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЮЯ".split(""), allL = {};
    items.forEach(function (it) { allL[it.letter] = 1; });
    $("glAbc").innerHTML = abc.filter(function (l) { return allL[l]; }).map(function (l) { return '<button data-l="' + l + '"' + (groups[l] ? "" : " disabled") + ">" + l + "</button>"; }).join("");
    var q = cfg.q.trim();
    $("glList").innerHTML = '<p class="gl-count">' + list.length + " " + plural(list.length, "поняття", "поняття", "понять") + (q ? " за запитом «" + esc(q) + "»" : "") + "</p>" + (list.length ? order.map(function (l) {
      return '<section class="gl-group" id="gl-' + l + '"><h2>' + l + '</h2><div class="gl-items">' + groups[l].map(function (it, i) {
        var Lc = api.BY_NUM[it.n] || {}, done = L[it.id];
        var term = it.term.replace(/\s*\(.*$/, "");
        return '<article class="gl-item" style="--i:' + Math.min(i, 12) + '"><div class="gl-h"><span class="gl-ic">' + esc(it.icon || "📘") + "</span><h3>" + api.hl(it.term, q) + "</h3>" + (done ? '<span class="gl-ok" title="Вивчено в картках">✓ вивчено</span>' : "") + "</div>" +
          "<p>" + api.hl(it.def, q) + '</p><div class="gl-f"><a href="' + esc(api.lectureUrl(it.n, null, term)) + '" title="Відкрити лекцію й підсвітити поняття">№' + it.n + ". " + esc(Lc.title || "") + " →</a>" +
          (it.also.length ? '<span class="gl-also">також: ' + it.also.slice(0, 6).map(function (n) { return '<a href="' + esc(api.lectureUrl(n, null, term)) + '">№' + n + "</a>"; }).join(" ") + "</span>" : "") +
          '<button class="btn small ghost" data-copy="' + it.id + '" aria-label="Копіювати визначення">📋</button></div></article>';
      }).join("") + "</div></section>";
    }).join("") : '<p class="muted-empty">Нічого не знайдено. Спробуйте інше слово або <a href="#/search?q=' + encodeURIComponent(q) + '">пошукайте в тексті всіх лекцій</a>.</p>');
    api.FX.reveal(view);
  }

  api.addView("glossary", { hash: "#/glossary", title: "Глосарій", render: render });
  api.addCommands(function () { return [{ g: "Навігація", ic: "book", t: "Глосарій", s: "Усі поняття курсу від А до Я", run: function () { location.hash = "#/glossary"; } }]; });
  // Поняття в палітрі команд
  api.addPaletteProvider(function (q) {
    q = (q || "").trim();
    if (q.length < 2) return [];
    if (!items) { if (window.TZI_CARDS) load().then(api.rerenderPalette); else load().then(api.rerenderPalette, function () {}); return []; }
    var n = norm(q);
    return items.filter(function (it) { return norm(it.term).indexOf(n) >= 0; }).slice(0, 4).map(function (it) {
      return { g: "Поняття", prov: true, num: it.n, t: it.term, html: esc(it.def.length > 120 ? it.def.slice(0, 118) + "…" : it.def), run: function () { location.hash = "#/glossary?t=" + encodeURIComponent(it.term.replace(/\s*\(.*$/, "")); } };
    });
  }, true);

  var nav = document.querySelector(".side-links");
  if (nav) {
    var a = document.createElement("a");
    a.className = "nav-home"; a.href = "#/glossary"; a.setAttribute("data-view", "glossary");
    a.innerHTML = '<span class="nav-ico alt"><svg class="i"><use href="#i-book"/></svg></span><span class="nav-meta"><b>Глосарій</b><small>Поняття курсу від А до Я</small></span>';
    nav.appendChild(a);
  }
});
