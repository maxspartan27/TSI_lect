/* ============================================================
   Конспекти: документ для лекції, модуля або всього курсу
   Складові: структура розділів, ключові поняття, питання з відповідями,
   мої нотатки, мої виділення, (за бажанням) повний текст лекцій.
   «Друк / PDF» друкує лише документ; «Markdown» — завантажує .md.
   ============================================================ */
(window.TZI_PLUGINS = window.TZI_PLUGINS || []).push(function (api) {
  "use strict";
  var $ = api.$, esc = api.esc, plural = api.plural;
  var cfg = api.getJSON("tzi.conspectCfg", { scope: "all", outline: true, cards: true, quiz: true, notes: true, hl: true, full: false });
  var view = document.createElement("section");
  view.id = "conspect"; view.className = "page view"; view.hidden = true;
  $("main").insertBefore(view, $("viewer"));

  function lectures() {
    if (cfg.scope === "all") return api.LECTURES;
    if (/^m\d+$/.test(cfg.scope)) return api.LECTURES.filter(function (l) { return l.module === +cfg.scope.slice(1); });
    if (/^l\d+$/.test(cfg.scope)) return api.LECTURES.filter(function (l) { return l.num === +cfg.scope.slice(1); });
    return api.LECTURES;
  }
  function scopeTitle() {
    if (cfg.scope === "all") return "Повний конспект курсу";
    if (cfg.scope[0] === "m") { var m = api.modOf(+cfg.scope.slice(1)); return "Модуль " + m.id + ". " + m.title; }
    var L = api.BY_NUM[+cfg.scope.slice(1)]; return "Лекція №" + L.num + ". " + L.title;
  }
  function highlights(L) { return api.getJSON("tzi.hl." + L.file, []); }
  function need() {
    var ps = [];
    if (cfg.cards || cfg.quiz) ps.push(api.loadScript("assets/content/quiz.js"), api.loadScript("assets/content/cards.js"));
    if (cfg.full) ps.push(api.loadScript("assets/content/search.js"));
    return Promise.all(ps);
  }

  function render(h) {
    var P = new URLSearchParams((h || "").indexOf("?") >= 0 ? h.slice(h.indexOf("?") + 1) : "");
    if (/^(all|m\d+|l\d+)$/.test(P.get("scope") || "")) { cfg.scope = P.get("scope"); save(); }
    var opts = [["outline", "Структура розділів"], ["cards", "Ключові поняття"], ["quiz", "Питання з відповідями"], ["notes", "Мої нотатки"], ["hl", "Мої виділення"], ["full", "Повний текст лекцій"]];
    var scopes = [["all", "Весь курс"]].concat(api.MODULES.map(function (m) { return ["m" + m.id, "Модуль " + m.id]; }));
    view.innerHTML = '<div class="page-head no-print"><div><span class="eyebrow"><i></i> Друк і PDF</span><h1>Конспекти</h1><p class="lead">Зберіть документ для лекції, модуля чи всього курсу й роздрукуйте або збережіть як PDF (у вікні друку оберіть «Зберегти як PDF»).</p></div>' +
      '<div class="page-actions"><button class="btn primary" id="cpPrint">' + api.icon("print") + "Друк / PDF</button><button class=\"btn\" id=\"cpMd\">" + api.icon("down") + "Markdown</button></div></div>" +
      '<div class="cp-wrap"><aside class="panel cp-opts no-print"><h3>Обсяг</h3><div class="chips" id="cpScope">' + scopes.map(function (s) { return '<button class="chip" data-v="' + s[0] + '" aria-selected="' + (cfg.scope === s[0]) + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      '<select class="tr-select" id="cpLec" aria-label="Окрема лекція"><option value="">…або окрема лекція</option>' + api.LECTURES.map(function (l) { return '<option value="l' + l.num + '"' + (cfg.scope === "l" + l.num ? " selected" : "") + ">№" + l.num + ". " + esc(l.title) + "</option>"; }).join("") + "</select>" +
      "<h3 style=\"margin-top:16px\">Що включити</h3>" + opts.map(function (o) { return '<label class="switch-row"><span class="switch"><input type="checkbox" data-o="' + o[0] + '"' + (cfg[o[0]] ? " checked" : "") + "><i></i></span><span>" + o[1] + (o[0] === "full" ? " <em>(об'ємно)</em>" : "") + "</span></label>"; }).join("") +
      '<p class="tr-hint" id="cpInfo"></p></aside><div class="cp-doc" id="cpDoc"><p class="muted-empty">Збираю конспект…</p></div></div>';
    $("cpScope").addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (b) { cfg.scope = b.dataset.v; save(); render(); } });
    $("cpLec").addEventListener("change", function (e) { if (e.target.value) { cfg.scope = e.target.value; save(); render(); } });
    view.querySelectorAll("[data-o]").forEach(function (c) { c.addEventListener("change", function () { cfg[c.dataset.o] = c.checked; save(); build(); }); });
    $("cpPrint").addEventListener("click", printDoc);
    $("cpMd").addEventListener("click", markdown);
    build();
  }
  function save() { api.setJSON("tzi.conspectCfg", cfg); }

  function build() {
    var doc = $("cpDoc");
    doc.innerHTML = '<p class="muted-empty">Збираю конспект…</p>';
    need().then(function () {
      var Q = window.TZI_QUIZ || [], C = window.TZI_CARDS || [], S = window.TZI_SEARCH || [], notes = api.getJSON("tzi.notes", {});
      var ls = lectures(), html = [], words = 0;
      html.push('<header class="cp-cover"><small>' + esc(api.COURSE.title) + "</small><h1>" + esc(scopeTitle()) + "</h1><p>Викладач: " + esc(api.COURSE.teacher) + " · " + new Date().toLocaleDateString("uk-UA", { day: "numeric", month: "long", year: "numeric" }) + "</p>" +
        "<p>" + ls.length + " " + plural(ls.length, "лекція", "лекції", "лекцій") + "</p></header>");
      if (ls.length > 1) html.push('<nav class="cp-toc"><h2>Зміст</h2><ol>' + ls.map(function (l) { return '<li><a href="#cp-' + l.num + '">Лекція №' + l.num + ". " + esc(l.title) + "</a></li>"; }).join("") + "</ol></nav>");
      ls.forEach(function (L) {
        var o = api.OUTLINE[L.num] || { s: [] }, m = api.modOf(L.module);
        var part = ['<article class="cp-lec" id="cp-' + L.num + '"><h2>Лекція №' + L.num + ". " + esc(L.title) + '</h2><p class="cp-meta">Модуль ' + m.id + ". " + esc(m.title) + (L.pair ? " · пара №" + L.pair : "") + " · " + esc(L.tags.join(", ")) + "</p><p>" + esc(L.desc) + "</p>"];
        if (cfg.outline && o.s.length) part.push('<h3>Структура</h3><ol class="cp-outline">' + o.s.filter(function (s) { return s.id !== "hero"; }).map(function (s) { return "<li>" + esc(s.t) + "</li>"; }).join("") + "</ol>");
        if (cfg.full) {
          var bySec = {};
          S.forEach(function (e) { if (e[0] === L.num && !e[3]) (bySec[e[1]] = bySec[e[1]] || []).push(e[2]); });
          o.s.forEach(function (s) {
            var ch = bySec[s.id]; if (!ch || !ch.length) return;
            part.push("<h3>" + esc(s.t) + "</h3>" + ch.map(function (t) { words += t.split(/\s+/).length; return "<p>" + esc(t) + "</p>"; }).join(""));
          });
        }
        var cs = cfg.cards ? C.filter(function (c) { return c.n === L.num; }) : [];
        if (cs.length) part.push('<h3>Ключові поняття</h3><dl class="cp-dl">' + cs.map(function (c) { return "<dt>" + esc(c.front) + "</dt><dd>" + esc(c.back) + "</dd>"; }).join("") + "</dl>");
        var qs = cfg.quiz ? Q.filter(function (q) { return q.n === L.num; }) : [];
        if (qs.length) part.push('<h3>Питання для самоперевірки</h3><ol class="cp-qa">' + qs.map(function (q) { return "<li><b>" + esc(q.q) + "</b><p>✓ " + esc(q.opts[q.ok]) + "</p>" + (q.exp ? '<p class="cp-exp">' + esc(q.exp) + "</p>" : "") + "</li>"; }).join("") + "</ol>");
        var hl = cfg.hl ? highlights(L) : [];
        if (hl.length) part.push("<h3>Мої виділення</h3>" + hl.map(function (h) { return '<blockquote class="cp-q c-' + h.c + '">' + esc(h.text.replace(/\s+/g, " ").trim()) + "</blockquote>"; }).join(""));
        var nt = cfg.notes ? (notes[L.num] || "").trim() : "";
        if (nt) part.push('<h3>Мої нотатки</h3><div class="cp-notes">' + esc(nt) + "</div>");
        part.push("</article>");
        html.push(part.join(""));
      });
      doc.innerHTML = html.join("");
      var hlN = ls.reduce(function (n, L) { return n + highlights(L).length; }, 0), ntN = ls.filter(function (L) { return (notes[L.num] || "").trim(); }).length;
      $("cpInfo").textContent = "У документі: " + ls.length + " " + plural(ls.length, "лекція", "лекції", "лекцій") + (cfg.full ? ", ≈ " + words + " слів тексту" : "") + ". Нотатки є в " + ntN + ", виділень — " + hlN + ".";
      doc.querySelectorAll('.cp-toc a').forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); var t = document.getElementById(a.getAttribute("href").slice(1)); if (t) t.scrollIntoView({ behavior: "smooth" }); }); });
    }, function () { doc.innerHTML = '<p class="muted-empty">Не вдалося завантажити вміст курсу. Запустіть <code>npm run build</code>.</p>'; });
  }

  function printDoc() {
    document.documentElement.classList.add("printing-doc");
    var off = function () { document.documentElement.classList.remove("printing-doc"); window.removeEventListener("afterprint", off); };
    window.addEventListener("afterprint", off);
    setTimeout(function () { window.print(); setTimeout(off, 1500); }, 50);
    api.emit("conspect", { scope: cfg.scope, kind: "print" });
  }
  function markdown() {
    var doc = $("cpDoc"), out = [];
    (function walk(n) {
      n.childNodes.forEach(function (c) {
        if (c.nodeType !== 1) return;
        var t = c.tagName, txt = c.textContent.replace(/\s+/g, " ").trim();
        if (t === "H1") out.push("# " + txt, "");
        else if (t === "H2") out.push("## " + txt, "");
        else if (t === "H3") out.push("### " + txt, "");
        else if (t === "P") out.push(txt, "");
        else if (t === "BLOCKQUOTE") out.push("> " + txt, "");
        else if (t === "DT") out.push("**" + txt + "**");
        else if (t === "DD") out.push(": " + txt, "");
        else if (t === "LI") { out.push("- " + Array.prototype.map.call(c.children.length ? c.children : [c], function (x) { return x.textContent.replace(/\s+/g, " ").trim(); }).join(" — ")); }
        else if (t === "DIV" && c.classList.contains("cp-notes")) out.push(c.textContent.trim(), "");
        else walk(c);
      });
    })(doc);
    api.emit("conspect", { scope: cfg.scope, kind: "md" });
    api.download("konspekt-" + cfg.scope + "-" + api.today() + ".md", out.join("\n").replace(/\n{3,}/g, "\n\n"), "text/markdown");
  }

  api.addView("conspect", { hash: "#/conspect", title: "Конспекти", render: render });
  api.addCommands(function () { return [{ g: "Друк", ic: "print", t: "Конспект курсу / модуля / лекції", s: "Друк, PDF, Markdown", run: function () { location.hash = "#/conspect"; } }]; });
});
