/* ============================================================
   Повнотекстовий пошук по всіх лекціях курсу
   Індекс assets/content/search.js генерує tools/extract.mjs.
   • палітра Ctrl+K: група «У тексті лекцій»;
   • головна: результати під полем пошуку;
   • сторінка #/search?q=… — усі збіги;
   • перехід відкриває лекцію саме на розділі й підсвічує збіги.
   ============================================================ */
(window.TZI_PLUGINS = window.TZI_PLUGINS || []).push(function (api) {
  "use strict";
  var $ = api.$, esc = api.esc, OUTLINE = api.OUTLINE;
  var index = null, loading = null;

  function norm(s) { return String(s).toLowerCase().replace(/[’ʼ`´]/g, "'").replace(/ё/g, "е"); }
  function tokens(q) { return norm(q).split(/[\s,.;:!?()«»"]+/).filter(function (t) { return t.length >= 2; }); }
  function secTitle(n, id) { var o = OUTLINE[n]; if (!o) return ""; for (var i = 0; i < o.s.length; i++) if (o.s[i].id === id) return o.s[i].t; return id === "sec-quiz" ? "Самоперевірка" : ""; }

  function load() {
    if (index) return Promise.resolve(index);
    if (!loading) loading = api.loadScript("assets/content/search.js").then(function () {
      index = (window.TZI_SEARCH || []).map(function (e) { return { n: e[0], s: e[1], x: e[2], h: !!e[3], low: norm(e[2]) }; });
      return index;
    }).catch(function () { loading = null; throw new Error("index"); });
    return loading;
  }

  function search(q, limit, per) {
    var tk = tokens(q);
    if (!tk.length || !index) return [];
    var phrase = norm(q).trim(), res = [], perSec = {};
    for (var i = 0; i < index.length; i++) {
      var e = index[i], ok = true, sc = 0;
      for (var k = 0; k < tk.length; k++) {
        var p = e.low.indexOf(tk[k]);
        if (p < 0) { ok = false; break; }
        sc += 2 + (p === 0 || /[\s(«"'-]/.test(e.low[p - 1]) ? 2 : 0);
      }
      if (!ok) continue;
      if (tk.length > 1 && e.low.indexOf(phrase) >= 0) sc += 6;
      if (e.h) sc += 8;
      sc -= Math.min(3, e.x.length / 400);
      res.push({ e: e, sc: sc });
    }
    res.sort(function (a, b) { return b.sc - a.sc; });
    var out = [];
    for (var j = 0; j < res.length && out.length < (limit || 50); j++) {
      var key = res[j].e.n + "|" + res[j].e.s;
      perSec[key] = (perSec[key] || 0) + 1;
      if (perSec[key] > (per || 2)) continue;
      out.push(res[j].e);
    }
    out.total = res.length;
    return out;
  }

  function snippet(e, q, len) {
    len = len || 170;
    var tk = tokens(q), p = -1;
    for (var k = 0; k < tk.length && p < 0; k++) p = e.low.indexOf(tk[k]);
    var a = Math.max(0, p - Math.round(len * 0.35)), b = Math.min(e.x.length, a + len);
    var s = (a > 0 ? "…" : "") + e.x.slice(a, b) + (b < e.x.length ? "…" : "");
    var h = esc(s);
    tk.forEach(function (t) {
      var re = new RegExp("(" + esc(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
      h = h.replace(re, "<mark>$1</mark>");
    });
    return { text: s, html: h };
  }
  function hitUrl(e, q) { return api.lectureUrl(e.n, e.s, q); }

  /* ---------- Палітра команд ---------- */
  api.addPaletteProvider(function (q) {
    if (q.trim().length < 3) return [];
    if (!index) { load().then(api.rerenderPalette, function () {}); return [{ g: "У тексті лекцій", prov: true, ic: "search", t: "Шукаю в тексті лекцій…", run: function () {} }]; }
    var hits = search(q, 7, 1);
    if (!hits.length) return [];
    var items = hits.map(function (e) {
      var L = api.BY_NUM[e.n], sn = snippet(e, q, 120);
      return { g: "У тексті лекцій", prov: true, num: e.n, t: "Лекція №" + e.n + " · " + (secTitle(e.n, e.s) || (L ? L.title : "")), html: sn.html, run: function () { api.emit("search", { q: q, via: "palette" }); location.hash = hitUrl(e, q); } };
    });
    if (hits.total > hits.length) items.push({ g: "У тексті лекцій", prov: true, ic: "search", t: "Показати всі збіги (" + hits.total + ")", s: "«" + q.trim() + "»", run: function () { location.hash = "#/search?q=" + encodeURIComponent(q.trim()); } });
    return items;
  });

  /* ---------- Головна: результати під полем пошуку ---------- */
  var home = $("homeSearch"), box = null;
  function renderHomeHits() {
    var q = home.value.trim();
    if (!box) { box = document.createElement("div"); box.className = "text-hits"; box.id = "textHits"; box.addEventListener("click", function (e) { if (e.target.closest(".th-item")) api.emit("search", { q: home.value, via: "home" }); }); var grid = $("moduleGrid"); grid.parentNode.insertBefore(box, grid); }
    if (q.length < 3) { box.hidden = true; return; }
    box.hidden = false;
    if (!index) { box.innerHTML = '<div class="th-head"><b>У тексті лекцій</b><span>шукаю…</span></div>'; load().then(renderHomeHits, function () { box.innerHTML = '<div class="th-head"><b>У тексті лекцій</b><span>індекс недоступний</span></div>'; }); return; }
    var hits = search(q, 6);
    if (!hits.length) { box.innerHTML = '<div class="th-head"><b>У тексті лекцій</b><span>нічого не знайдено</span></div>'; return; }
    box.innerHTML = '<div class="th-head"><b>У тексті лекцій</b><span>' + hits.total + " " + api.plural(hits.total, "збіг", "збіги", "збігів") + '</span><a href="#/search?q=' + encodeURIComponent(q) + '">Усі результати →</a></div><div class="th-list">' +
      hits.map(function (e) { return '<a class="th-item" href="' + esc(hitUrl(e, q)) + '"><span class="n">' + e.n + '</span><span class="t"><b>' + esc(secTitle(e.n, e.s) || "Лекція №" + e.n) + "</b><small>" + snippet(e, q).html + "</small></span></a>"; }).join("") + "</div>";
  }
  if (home) home.addEventListener("input", api.debounce(renderHomeHits, 220));

  /* ---------- Сторінка всіх результатів ---------- */
  var view = document.createElement("section");
  view.id = "search"; view.className = "page view"; view.hidden = true;
  $("main").insertBefore(view, $("viewer"));
  view.addEventListener("click", function (e) { if (e.target.closest("#pageHits a")) api.emit("search", { q: ($("pageSearch") || {}).value, via: "page" }); });
  function renderPage(h) {
    var q = decodeURIComponent((h.split("q=")[1] || "").replace(/\+/g, " "));
    view.innerHTML = '<div class="page-head"><div><span class="eyebrow"><i></i> Пошук по курсу</span><h1>Пошук у лекціях</h1></div></div>' +
      '<div class="home-search page-search">' + api.icon("search") + '<input id="pageSearch" type="search" placeholder="Що шукаємо? Наприклад: Sweet32, синхропосилка, S-блок" value="' + esc(q) + '" autocomplete="off" aria-label="Пошук у тексті лекцій"></div><div id="pageHits" class="page-hits"></div>';
    var inp = $("pageSearch"), out = $("pageHits");
    function run() {
      var v = inp.value.trim();
      try { history.replaceState(null, "", "#/search?q=" + encodeURIComponent(v)); } catch (e) {}
      if (v.length < 2) { out.innerHTML = '<p class="muted-empty">Введіть щонайменше 2 символи. Пошук іде по тексту всіх ' + api.LECTURES.length + " лекцій, питаннях самоперевірки та словниках.</p>"; return; }
      out.innerHTML = '<p class="muted-empty">Шукаю…</p>';
      load().then(function () {
        var hits = search(v, 200);
        if (!hits.length) { out.innerHTML = '<p class="muted-empty">Нічого не знайдено. Спробуйте коротшу форму слова (наприклад, «ключ» замість «ключами»).</p>'; return; }
        var groups = {};
        hits.forEach(function (e) { (groups[e.n] = groups[e.n] || []).push(e); });
        out.innerHTML = '<p class="hits-total">' + hits.total + " " + api.plural(hits.total, "збіг", "збіги", "збігів") + " у " + Object.keys(groups).length + " " + api.plural(Object.keys(groups).length, "лекції", "лекціях", "лекціях") + "</p>" +
          Object.keys(groups).sort(function (a, b) { return groups[b].length - groups[a].length || a - b; }).map(function (n) {
            var L = api.BY_NUM[n];
            return '<article class="panel hit-group"><h3><span class="n">' + n + "</span>" + esc(L ? L.title : "Лекція №" + n) + '</h3><div class="th-list">' +
              groups[n].map(function (e) { return '<a class="th-item" href="' + esc(hitUrl(e, v)) + '"><span class="t"><b>' + esc(secTitle(e.n, e.s) || "Лекція") + "</b><small>" + snippet(e, v, 240).html + "</small></span></a>"; }).join("") + "</div></article>";
          }).join("");
      }, function () { out.innerHTML = '<p class="muted-empty">Не вдалося завантажити індекс пошуку.</p>'; });
    }
    inp.addEventListener("input", api.debounce(run, 200));
    run();
    setTimeout(function () { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 50);
  }
  api.addView("search", { hash: "#/search", title: "Пошук", render: renderPage });
  api.addCommands(function () { return [{ g: "Навігація", ic: "search", t: "Пошук по тексту всіх лекцій", s: "Повнотекстовий пошук", run: function () { location.hash = "#/search"; } }]; });

  api.search = { load: load, query: search };
});
