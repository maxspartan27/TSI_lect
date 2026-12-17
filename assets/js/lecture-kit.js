/* ============================================================
   lecture-kit.js — спільний помічник для всіх лекцій курсу
   • у вбудованому перегляді: передає оболонці прогрес читання,
     зміст, результати тесту та гарячі клавіші;
   • запам'ятовує місце зупинки і повертає до нього;
   • у самостійному перегляді: показує панель «До курсу / ← →».
   Лекція працює і без цього файлу — він лише доповнює її.
   ============================================================ */
(function () {
  "use strict";
  if (window.__tziKit) return;
  window.__tziKit = true;

  var me = document.currentScript;
  var BASE = me && me.src ? me.src.replace(/assets\/js\/lecture-kit(\.min)?\.js.*$/, "") : "../../";
  /* мініфікована збірка тягне мініфіковані модулі, джерело — джерела */
  var SUF = me && /lecture-kit\.min\.js/.test(me.src) ? ".min" : "";
  function asset(p) { return BASE + p.replace(/\.(js|css)$/, SUF + ".$1"); }
  var inFrame = false;
  try { inFrame = window.parent && window.parent !== window; } catch (e) { inFrame = true; }
  var ORIGIN = location.origin && location.origin !== "null" ? location.origin : "*";
  var NUM = +((location.pathname.match(/lecture-(\d+)\.html/) || [])[1] || 0);
  var POS_KEY = "tzi.pos." + location.pathname.replace(/^.*?(lectures\/)/, "$1");

  function send(msg) {
    if (!inFrame) return;
    msg.tzi = 1;
    try { window.parent.postMessage(msg, ORIGIN); } catch (e) {}
  }
  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; }
  }
  function scrollToY(y, smooth) {
    try { window.scrollTo({ top: y, behavior: smooth ? "smooth" : "instant" }); } catch (e) { window.scrollTo(0, y); }
  }

  /* ---------- Зміст ---------- */
  var sections = [];
  function collectToc() {
    sections = [];
    var used = {};
    var list = document.querySelectorAll("section[id]");
    Array.prototype.forEach.call(list, function (s) {
      if (s.id === "hero") return;
      var h = s.querySelector("h2");
      if (!h) return;
      var t = (h.textContent || "").replace(/\s+/g, " ").trim();
      if (!t || used[s.id]) return;
      used[s.id] = 1;
      sections.push({ id: s.id, title: t.length > 90 ? t.slice(0, 88) + "…" : t, el: s });
    });
    if (!sections.length) {
      Array.prototype.forEach.call(document.querySelectorAll("main h2, body h2"), function (h, i) {
        if (!h.id) h.id = "tzi-sec-" + (i + 1);
        var t = (h.textContent || "").replace(/\s+/g, " ").trim();
        if (t) sections.push({ id: h.id, title: t, el: h });
      });
    }
  }
  function stickyTop() {
    var best = 0, els = document.querySelectorAll("body > header, header, body > nav, .sticky-header, [class*='sticky']");
    for (var i = 0; i < els.length && i < 30; i++) {
      var cs = getComputedStyle(els[i]);
      if (cs.position !== "fixed" && cs.position !== "sticky") continue;
      var r = els[i].getBoundingClientRect();
      if (r.top < 40 && r.height > 0 && r.height < 220 && r.width > window.innerWidth * 0.4) best = Math.max(best, r.bottom);
    }
    return best;
  }
  function headerOffset() { return Math.min(180, stickyTop() + 16) || 24; }
  function gotoSection(id) {
    var el = document.getElementById(id);
    if (!el) return;
    var go = function (smooth) { scrollToY(Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerOffset()), smooth); };
    go(true);
    setTimeout(function () { go(true); }, 500); // уточнення після відмальовування розділів (content-visibility)
  }

  /* ---------- Прогрес читання ---------- */
  var lastPct = -1, lastSec = null, raf = 0, posTimer = 0;
  function measure() {
    raf = 0;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var pct = Math.round(Math.min(1, window.scrollY / max) * 100);
    var probe = window.innerHeight * 0.32, cur = null;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].el.getBoundingClientRect().top <= probe) cur = sections[i].id; else break;
    }
    if (pct !== lastPct || cur !== lastSec) {
      lastPct = pct; lastSec = cur;
      send({ type: "progress", pct: pct, section: cur });
    }
    clearTimeout(posTimer);
    posTimer = setTimeout(function () {
      if (window.scrollY > 300 && pct < 97) ls(POS_KEY, String(Math.round(window.scrollY)));
      else ls(POS_KEY, null);
    }, 400);
  }
  function onScroll() { if (!raf) raf = requestAnimationFrame(measure); }

  /* ---------- Відновлення позиції ---------- */
  function restore() {
    var y = +ls(POS_KEY) || 0;
    if (y < 300 || location.hash) return;
    scrollToY(y, false);
    pill("Повернули вас до місця зупинки", "На початок", function () { scrollToY(0, true); });
  }

  /* ---------- Тест ---------- */
  function watchQuiz() {
    var score = document.getElementById("quizScore");
    if (!score || !window.MutationObserver) return;
    var lastSent = "";
    function report() {
      var m = (score.textContent || "").match(/(\d+)\s*\/\s*(\d+)/);
      if (!m) return;
      var exps = document.querySelectorAll('[id^="qExp"]');
      var answered = 0;
      Array.prototype.forEach.call(exps, function (x) { if (!x.classList.contains("hidden")) answered++; });
      var total = +m[2] || exps.length;
      var key = m[1] + "/" + total + "/" + answered;
      if (key === lastSent) return;
      lastSent = key;
      if (answered > 0) send({ type: "quiz", score: +m[1], total: total, answered: answered });
    }
    new MutationObserver(function () { setTimeout(report, 30); }).observe(score, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- Клавіші → оболонка ---------- */
  var LETTERS = /^[ftnsmgh?/.атнsіыьпрз]$/i;
  function onKey(e) {
    if (document.documentElement.classList.contains("tzr-present")) return;
    if (!inFrame) return standaloneKey(e);
    var a = document.activeElement, tag = a ? a.tagName : "";
    var plainFocus = !a || a === document.body || a === document.documentElement || tag === "A" || tag === "BUTTON";
    var forward = false;
    if ((e.ctrlKey || e.metaKey) && /^[kл]$/i.test(e.key)) { forward = true; e.preventDefault(); }
    else if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { forward = true; e.preventDefault(); }
    else if (e.key === "Escape") forward = true;
    else if (plainFocus && !e.ctrlKey && !e.metaKey && !e.altKey && (!e.shiftKey || e.key === "?") && LETTERS.test(e.key)) forward = true;
    if (forward) send({ type: "key", key: e.key, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey });
  }

  /* ---------- Активність (для обліку часу) ---------- */
  var lastAct = 0;
  function activity() {
    var n = Date.now();
    if (n - lastAct > 20000) { lastAct = n; send({ type: "activity" }); }
  }

  /* ---------- «Що далі»: блок наприкінці лекції (дані надсилає оболонка) ---------- */
  var nextBox = null, nextIO = null;
  function escH(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function plur(n, a, b, c) { var x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; }
  function renderNext(ctx) {
    if (!ctx || !ctx.num) return;
    if (!nextBox) {
      var anchor = null, all = document.querySelectorAll("section[id]");
      if (all.length) anchor = all[all.length - 1];
      nextBox = document.createElement("section");
      nextBox.className = "tzi-next"; nextBox.id = "tzi-next"; nextBox.setAttribute("aria-label", "Що далі");
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(nextBox, anchor.nextSibling);
      else (document.querySelector("main") || document.body).appendChild(nextBox);
      nextBox.addEventListener("click", function (e) {
        var a = e.target.closest("[data-nav]"); if (!a) return;
        e.preventDefault(); send({ type: "nav", hash: a.getAttribute("data-nav") });
      });
    }
    var n = ctx.num, tiles = [];
    if (ctx.q) tiles.push({ ic: "📝", t: "Тест у тренажері", s: ctx.q + " " + plur(ctx.q, "питання", "питання", "питань") + " · варіанти перемішано", h: "#/trainer/test?scope=l" + n + "&count=0&mode=learn&start=1", k: "a" });
    if (ctx.c) tiles.push({ ic: "🃏", t: "Картки лекції", s: ctx.c + " " + plur(ctx.c, "поняття", "поняття", "понять") + " для повторення", h: "#/trainer/cards?deck=l" + n + "&start=1", k: "b" });
    tiles.push({ ic: "🖨", t: "Конспект лекції", s: "Структура, поняття, нотатки → PDF", h: "#/conspect?scope=l" + n, k: "c" });
    if (ctx.next) tiles.push({ ic: "▶", t: "Наступна: №" + ctx.next.num, s: ctx.next.title, h: "#/lecture/" + ctx.next.num, k: "d" });
    var q = ctx.quests;
    nextBox.innerHTML = '<div class="tzi-next-in">' +
      '<div class="tzi-next-head"><span class="tzi-next-eye">Лекція №' + n + (ctx.read ? " · ✓ переглянуто" : "") + "</span><h2>Що далі?</h2><p>Закріпіть матеріал — кожна дія наближає до наступного рівня.</p></div>" +
      '<div class="tzi-next-grid">' + tiles.map(function (t, i) { return '<a href="#" class="tzi-tile k-' + t.k + '" style="--i:' + i + '" data-nav="' + escH(t.h) + '"><span class="ic">' + t.ic + "</span><b>" + escH(t.t) + "</b><small>" + escH(t.s) + "</small></a>"; }).join("") + "</div>" +
      (q ? '<a href="#" class="tzi-quests" data-nav="#/quests"><span class="lv"><b>' + q.level + "</b><small>рівень</small></span><span class=\"qx\"><b>" + escH(q.rank) + '</b><span class="xpbar"><i style="width:' + q.pct + '%"></i></span><small>' + q.xp + " XP · до наступного рівня " + q.left + " XP</small></span>" +
        '<span class="ql">' + (q.boss ? '<span class="qi boss"><em>' + q.boss.em + "</em>Бос тижня: " + escH(q.boss.t) + " · " + q.boss.pct + '% HP<i style="--p:' + (100 - q.boss.pct) + '"></i></span>' : "") + (q.daily || []).map(function (d) { return '<span class="qi' + (d.done ? " done" : "") + '"><em>' + (d.done ? "✓" : d.ic) + "</em>" + escH(d.t) + "<i style=\"--p:" + d.p + '"></i></span>'; }).join("") + "</span></a>" : "") +
      "</div>";
    if ("IntersectionObserver" in window && !nextIO) {
      nextIO = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { nextBox.classList.add("in"); nextIO.disconnect(); } }, { threshold: 0.15 });
      nextIO.observe(nextBox);
    } else nextBox.classList.add("in");
  }

  /* ---------- Повідомлення від оболонки ---------- */
  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || d.tzi !== 1 || e.source !== window.parent) return;
    if (d.type === "ctx") { renderNext(d); return; }
    if (d.type === "goto") {
      if (d.q) { if (window.TZR && window.TZR.find) window.TZR.find(d.q, d.id); else { window.__tzrPending = { q: d.q, id: d.id }; if (d.id) gotoSection(d.id); } }
      else if (d.id) gotoSection(d.id);
    }
  });

  /* ---------- Стилі для елементів kit ---------- */
  function injectCss() {
    var css = "" +
      ".tzi-next{--tc:#22d3ee;--tv:#8b5cf6;max-width:1120px;margin:56px auto 72px;padding:0 20px;font-family:Inter,system-ui,sans-serif;color:inherit;content-visibility:visible}" +
      ".tzi-next-in{position:relative;border-radius:22px;padding:28px;background:linear-gradient(160deg,rgba(34,211,238,.08),rgba(139,92,246,.08));border:1px solid rgba(148,163,209,.25);overflow:hidden}" +
      ".tzi-next-in:before{content:'';position:absolute;inset:-40% -10% auto auto;width:420px;height:420px;background:radial-gradient(circle,rgba(139,92,246,.22),transparent 65%);pointer-events:none;animation:tziFloat 9s ease-in-out infinite alternate}" +
      "@keyframes tziFloat{to{transform:translate(-80px,60px)}}" +
      ".tzi-next-head h2{margin:4px 0 6px;font-size:clamp(24px,3vw,34px);letter-spacing:-.02em}.tzi-next-head p{margin:0 0 20px;opacity:.75}" +
      ".tzi-next-eye{font:700 11px/1 'JetBrains Mono',ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--tc)}" +
      ".tzi-next-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}" +
      ".tzi-tile{position:relative;display:flex;flex-direction:column;gap:4px;padding:16px 16px 18px;border-radius:16px;text-decoration:none;color:inherit;background:rgba(13,18,36,.5);border:1px solid rgba(148,163,209,.22);" +
      "opacity:0;transform:translateY(18px);transition:opacity .6s cubic-bezier(.22,1,.36,1) calc(var(--i)*90ms),transform .6s cubic-bezier(.22,1,.36,1) calc(var(--i)*90ms),border-color .25s,box-shadow .25s}" +
      ".tzi-next.in .tzi-tile{opacity:1;transform:none}.tzi-next.in .tzi-tile:hover{transform:translateY(-4px);border-color:var(--tc);box-shadow:0 18px 34px -18px var(--tc)}" +
      ".tzi-tile .ic{font-size:22px;width:42px;height:42px;display:grid;place-items:center;border-radius:12px;background:rgba(34,211,238,.12);margin-bottom:6px;transition:transform .35s cubic-bezier(.34,1.56,.64,1)}" +
      ".tzi-tile:hover .ic{transform:scale(1.12) rotate(-6deg)}.tzi-tile b{font-size:15px}.tzi-tile small{opacity:.7;font-size:12.5px;line-height:1.4}" +
      ".tzi-tile.k-b .ic{background:rgba(139,92,246,.16)}.tzi-tile.k-c .ic{background:rgba(52,211,153,.14)}.tzi-tile.k-d{background:linear-gradient(120deg,rgba(34,211,238,.18),rgba(139,92,246,.18))}" +
      ".tzi-quests{display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin-top:14px;padding:14px 16px;border-radius:16px;text-decoration:none;color:inherit;border:1px dashed rgba(148,163,209,.35);transition:border-color .25s,background .25s}" +
      ".tzi-quests:hover{border-color:var(--tv);background:rgba(139,92,246,.08)}" +
      ".tzi-quests .lv{display:grid;place-items:center;width:54px;height:54px;border-radius:50%;background:conic-gradient(var(--tc),var(--tv),var(--tc));color:#04121a;line-height:1}.tzi-quests .lv b{font-size:20px}.tzi-quests .lv small{font-size:8px;text-transform:uppercase;letter-spacing:.08em}" +
      ".tzi-quests .qx{display:flex;flex-direction:column;gap:5px;min-width:190px;flex:1}.tzi-quests .qx small{opacity:.7;font-size:12px}" +
      ".tzi-quests .xpbar{height:6px;border-radius:9px;background:rgba(148,163,209,.2);overflow:hidden}.tzi-quests .xpbar i{display:block;height:100%;background:linear-gradient(90deg,var(--tc),var(--tv));border-radius:inherit}" +
      ".tzi-quests .ql{display:flex;flex-wrap:wrap;gap:8px;flex:2}.tzi-quests .qi{position:relative;display:inline-flex;gap:6px;align-items:center;font-size:12.5px;padding:6px 10px 8px;border-radius:10px;background:rgba(148,163,209,.1);overflow:hidden}" +
      ".tzi-quests .qi i{position:absolute;left:0;bottom:0;height:3px;width:calc(var(--p)*1%);background:var(--tc)}.tzi-quests .qi.boss{background:rgba(248,113,113,.14)}.tzi-quests .qi.boss i{background:#f87171}.tzi-quests .qi.done{background:rgba(52,211,153,.15)}.tzi-quests .qi.done em{color:#34d399}.tzi-quests .qi em{font-style:normal}" +
      "html.light .tzi-tile{background:rgba(255,255,255,.75);border-color:rgba(15,23,42,.12)}html.light .tzi-next-in{border-color:rgba(15,23,42,.12)}" +
      "@media print{.tzi-next{display:none!important}}" +
      "@media (prefers-reduced-motion:reduce){.tzi-tile{transition:none;opacity:1;transform:none}.tzi-next-in:before{animation:none}}" +
      ".tzi-pill,.tzi-dock{position:fixed;z-index:2147483000;font:600 13px/1.2 Inter,system-ui,sans-serif;color:#e8eefc;" +
      "background:rgba(13,18,36,.86);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(148,163,209,.28);" +
      "box-shadow:0 18px 40px -12px rgba(0,0,0,.6);border-radius:14px}" +
      "html.light .tzi-pill,html.light .tzi-dock{color:#0f172a;background:rgba(255,255,255,.9);border-color:rgba(15,23,42,.14);box-shadow:0 18px 40px -16px rgba(15,23,42,.3)}" +
      ".tzi-pill{left:50%;bottom:22px;transform:translate(-50%,30px);opacity:0;display:flex;gap:12px;align-items:center;padding:10px 10px 10px 16px;transition:all .45s cubic-bezier(.22,1,.36,1)}" +
      ".tzi-pill.on{transform:translate(-50%,0);opacity:1}" +
      ".tzi-pill button,.tzi-dock a{font:inherit;color:inherit;cursor:pointer;border:1px solid rgba(148,163,209,.35);background:transparent;border-radius:9px;padding:6px 10px;text-decoration:none;display:inline-flex;align-items:center;gap:6px;transition:border-color .2s,background .2s,transform .2s}" +
      ".tzi-pill button:hover,.tzi-dock a:hover{border-color:#22d3ee;background:rgba(34,211,238,.1)}" +
      ".tzi-dock{left:18px;bottom:18px;display:flex;gap:6px;padding:6px;animation:tziIn .6s cubic-bezier(.22,1,.36,1) both .4s}" +
      ".tzi-dock a[aria-disabled=true]{opacity:.35;pointer-events:none}" +
      ".tzi-dock{transition:transform .45s cubic-bezier(.22,1,.36,1),opacity .3s}.tzi-dock.hid{transform:translateY(160%);opacity:0}" +
      ".tzi-dock .home{background:linear-gradient(120deg,#22d3ee,#8b5cf6);color:#04202a;border-color:transparent}" +
      ".tzi-dock .home:hover{transform:translateY(-1px)}" +
      "@keyframes tziIn{from{opacity:0;transform:translateY(20px)}}" +
      "@media (max-width:640px){.tzi-dock{left:10px;bottom:10px}.tzi-dock .lbl{display:none}}" +
      "@media print{.tzi-pill,.tzi-dock{display:none!important}}" +
      "@media (prefers-reduced-motion:reduce){.tzi-pill,.tzi-dock{transition:none;animation:none}}";
    var st = document.createElement("style");
    st.id = "tzi-kit-css";
    st.textContent = css;
    document.head.appendChild(st);
  }

  function pill(text, btnLabel, fn) {
    var p = document.createElement("div");
    p.className = "tzi-pill";
    p.setAttribute("role", "status");
    p.innerHTML = "<span></span><button type='button'></button>";
    p.firstChild.textContent = text;
    p.lastChild.textContent = btnLabel;
    p.lastChild.addEventListener("click", function () { fn(); hide(); });
    document.body.appendChild(p);
    requestAnimationFrame(function () { requestAnimationFrame(function () { p.classList.add("on"); }); });
    var t = setTimeout(hide, 6000);
    function hide() { clearTimeout(t); p.classList.remove("on"); setTimeout(function () { p.remove(); }, 500); }
  }

  /* ---------- Самостійний перегляд: панель навігації ---------- */
  var neighbours = { prev: null, next: null };
  function standaloneKey(e) {
    if (!e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    var t = e.key === "ArrowLeft" ? neighbours.prev : neighbours.next;
    if (t) { e.preventDefault(); location.href = BASE + t.file; }
  }
  function dock() {
    var bar = document.createElement("nav");
    bar.className = "tzi-dock";
    bar.setAttribute("aria-label", "Навігація курсом");
    var arrowL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
    var arrowR = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
    var shield = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 2.6v6c0 4.4-3 7.7-7 9.4-4-1.7-7-5-7-9.4v-6z"/><path d="M9 12l2.2 2.2L15.5 10"/></svg>';
    bar.innerHTML =
      '<a class="prev" aria-disabled="true" title="Попередня лекція (Alt+←)">' + arrowL + "</a>" +
      '<a class="home" href="' + BASE + "index.html" + (NUM ? "#/lecture/" + NUM : "") + '" title="Відкрити в оболонці курсу">' + shield + '<span class="lbl">До курсу</span></a>' +
      '<a class="next" aria-disabled="true" title="Наступна лекція (Alt+→)">' + arrowR + "</a>";
    document.body.appendChild(bar);
    var lastY = window.scrollY;
    window.addEventListener("scroll", function () {
      var y = window.scrollY, nearEnd = y + window.innerHeight > document.documentElement.scrollHeight - 80;
      bar.classList.toggle("hid", y > lastY + 4 && y > 200 && !nearEnd);
      if (y < lastY - 4 || nearEnd) bar.classList.remove("hid");
      lastY = y;
    }, { passive: true });

    if (!NUM) return;
    var s = document.createElement("script");
    s.src = asset("assets/js/data.js");
    s.onload = function () {
      var L = (window.LECTURES || []).slice().sort(function (a, b) { return a.num - b.num; });
      var i = -1;
      for (var k = 0; k < L.length; k++) if (L[k].num === NUM) i = k;
      if (i < 0) return;
      neighbours.prev = L[i - 1] || null;
      neighbours.next = L[i + 1] || null;
      [["prev", neighbours.prev], ["next", neighbours.next]].forEach(function (p) {
        var a = bar.querySelector("." + p[0]);
        if (!p[1]) return;
        a.href = BASE + p[1].file;
        a.removeAttribute("aria-disabled");
        a.title = (p[0] === "prev" ? "← " : "→ ") + "Лекція №" + p[1].num + ". " + p[1].title;
      });
    };
    document.head.appendChild(s);
  }

  /* ---------- Анімації лекції та анімовані розбори ---------- */
  function loadScript(src) {
    return new Promise(function (res) {
      var s = document.createElement("script");
      s.src = src; s.onload = res; s.onerror = res;
      document.head.appendChild(s);
    });
  }
  function ensureCss(href) {
    if (document.querySelector('link[href$="' + href.split("/").pop() + '"]')) return;
    var l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l);
  }
  function loadExtras() {
    ensureCss(asset("assets/lecture/fx.css"));
    loadScript(asset("assets/lecture/fx.js"));
    ensureCss(asset("assets/lecture/reader.css"));
    loadScript(asset("assets/lecture/reader.js")).then(function () {
      ensureCss(asset("assets/lecture/studio.css"));
      return loadScript(asset("assets/lecture/studio.js"));
    });
    var host = document.querySelector("[data-tzs]");
    if (host) {
      ensureCss(asset("assets/lecture/scenes.css"));
      var load = function () { loadScript(asset("assets/lecture/crypto.js")).then(function () { return loadScript(asset("assets/lecture/scenes.js")); }); };
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: "1500px 0px" });
        io.observe(host);
      } else load();
    }
  }

  /* ---------- Старт ---------- */
  function start() {
    injectCss();
    loadExtras();
    collectToc();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    document.addEventListener("keydown", onKey);
    ["pointerdown", "wheel", "touchstart", "keydown"].forEach(function (ev) { window.addEventListener(ev, activity, { passive: true }); });
    watchQuiz();
    if (!inFrame) dock();
    send({ type: "ready", num: NUM, toc: sections.map(function (s) { return { id: s.id, title: s.title }; }) });
    setTimeout(function () { restore(); measure(); }, 180);
  }
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();
