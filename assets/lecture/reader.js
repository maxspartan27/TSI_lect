/* ============================================================
   Лекції ТЗІ — інструменти читання і режим презентації
   • панель «Аа»: розмір тексту, інтервал, режим фокусу;
   • озвучення розділу або виділеного тексту (Web Speech, uk-UA);
   • маркер у 4 кольорах із відновленням після перезавантаження,
     перенесення цитат у нотатки лекції, експорт виділень у .md;
   • час читання кожного розділу; J / K — наступний / попередній розділ;
   • режим презентації (Shift+P): розділ = слайд, лазерна указка (L),
     перо (D), очищення (C), огляд слайдів (O), таймер, вихід (Esc).
   ============================================================ */
(function () {
  "use strict";
  if (window.__tzr) return;
  window.__tzr = true;

  var root = document.documentElement;
  var main = document.querySelector("main") || document.body;
  var NUM = +((location.pathname.match(/lecture-(\d+)\.html/) || [])[1] || 0);
  var PATH = location.pathname.replace(/^.*?(lectures\/)/, "$1");
  var HL_KEY = "tzi.hl." + PATH;
  var inFrame = false; try { inFrame = window.parent !== window; } catch (e) { inFrame = true; }
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function jget(k, d) { try { return JSON.parse(ls(k)) || d; } catch (e) { return d; } }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function plural(n, a, b, c) { var x = Math.abs(n) % 100, y = x % 10; if (x > 10 && x < 20) return c; if (y > 1 && y < 5) return b; if (y === 1) return a; return c; }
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
  function scrollToEl(e, center) {
    var go = function () { var off = center ? Math.max(headerOffset(), window.innerHeight / 3) : headerOffset(); window.scrollTo({ top: Math.max(0, e.getBoundingClientRect().top + window.scrollY - off), behavior: reduced ? "auto" : "smooth" }); };
    go(); setTimeout(go, 450); setTimeout(go, 1000); // повтор після відмальовування розділів з content-visibility
  }

  var sections = Array.prototype.filter.call(main.querySelectorAll("section[id]"), function (s) { return s.id !== "hero" && s.querySelector("h2"); });
  var titleOf = function (s) { var h = s.querySelector("h2"); return h ? h.textContent.replace(/\s+/g, " ").trim() : (s.id === "hero" ? "Вступ" : s.id); };
  var prefs = jget("tzi.reader", { scale: 100, spacing: false, focus: false, rate: 1 });
  function savePrefs() { ls("tzi.reader", JSON.stringify(prefs)); }

  /* ---------- Тост ---------- */
  var toastEl = null, toastT = 0;
  function toast(msg) {
    if (!toastEl) { toastEl = el("div", "tzr-toast"); toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("on"); }, 2200);
  }

  /* ============================================================
     ЧАС ЧИТАННЯ
     ============================================================ */
  function words(node) {
    var n = 0, w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, { acceptNode: function (t) { return t.parentElement && t.parentElement.closest("script, style, svg, .tzs-controls") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    while (w.nextNode()) n += (w.currentNode.data.match(/[\wА-Яа-яЇїІіЄєҐґ'’-]+/g) || []).length;
    return n;
  }
  var totalMin = 0;
  sections.forEach(function (s) {
    var n = words(s), m = Math.max(1, Math.round(n / 170));
    totalMin += m;
    var b = el("span", "tzr-rt", "⏱ ≈ " + m + " хв · " + n + " " + plural(n, "слово", "слова", "слів"));
    b.setAttribute("aria-label", "Час читання розділу приблизно " + m + " хв");
    s._rt = b;
    var h = s.querySelector("h2");
    h.insertAdjacentElement("afterend", b);
  });

  /* ============================================================
     НАЛАШТУВАННЯ ВІДОБРАЖЕННЯ
     ============================================================ */
  var SCALES = [90, 100, 110, 120, 135];
  function applyPrefs() {
    SCALES.forEach(function (v) { root.classList.toggle("tzr-scale-" + v, prefs.scale === v && v !== 100); });
    root.classList.toggle("tzr-spacing", !!prefs.spacing);
    root.classList.toggle("tzr-focus", !!prefs.focus);
    if (!prefs.focus) sections.forEach(function (s) { s.classList.remove("tzr-dim"); });
    updateCurrent();
  }

  /* ---------- Поточний розділ, прогрес ---------- */
  var cur = null, raf = 0;
  function updateCurrent() {
    raf = 0;
    var probe = window.innerHeight * 0.35, c = null;
    for (var i = 0; i < sections.length; i++) if (sections[i].getBoundingClientRect().top <= probe) c = sections[i];
    cur = c || sections[0] || null;
    if (prefs.focus) sections.forEach(function (s) { s.classList.toggle("tzr-dim", s !== cur); });
    sections.forEach(function (s) { if (s._rt && s.getBoundingClientRect().bottom < probe && !s._rt.classList.contains("done")) { s._rt.classList.add("done"); s._rt.textContent = "✓ прочитано · " + s._rt.textContent.replace(/^⏱\s*/, ""); } });
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (ring) ring.style.strokeDashoffset = String(RING_L * (1 - Math.min(1, window.scrollY / max)));
  }
  window.addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(updateCurrent); }, { passive: true });

  /* ============================================================
     ПАНЕЛЬ
     ============================================================ */
  var RING_L = 2 * Math.PI * 27, ring = null;
  var fab = el("button", "tzr-fab", '<svg class="tzr-ring" viewBox="0 0 58 58"><circle cx="29" cy="29" r="27" stroke-dasharray="' + RING_L + '" stroke-dashoffset="' + RING_L + '"/></svg>Аа');
  fab.type = "button"; fab.title = "Інструменти лекції"; fab.setAttribute("aria-expanded", "false"); fab.setAttribute("aria-label", "Інструменти лекції: розмір тексту, озвучення, маркер, презентація");
  ring = fab.querySelector("circle");
  document.body.appendChild(fab);
  var panel = null;
  function togglePanel(force) {
    var show = typeof force === "boolean" ? force : !panel;
    if (!show) { if (panel) { panel.remove(); panel = null; } fab.setAttribute("aria-expanded", "false"); return; }
    if (panel) return;
    panel = el("div", "tzr-panel");
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Інструменти лекції");
    var hls = jget(HL_KEY, []);
    var voiceNote = speechOK() ? (ukVoice() ? "Голос: " + esc(ukVoice().name) : "Українського голосу в системі не знайдено — буде використано стандартний.") : "Браузер не підтримує озвучення.";
    panel.innerHTML =
      "<h4>Інструменти лекції</h4><div class='tzr-sub'>≈ " + totalMin + " хв читання · " + sections.length + " " + plural(sections.length, "розділ", "розділи", "розділів") + "</div>" +
      "<div class='tzr-grp'><b>Текст</b><div class='tzr-row'><button class='tzr-btn' data-a='smaller' aria-label='Зменшити текст'>A−</button><span class='tzr-val' data-v='scale'>" + prefs.scale + "%</span><button class='tzr-btn' data-a='bigger' aria-label='Збільшити текст'>A+</button><button class='tzr-btn wide' data-a='spacing' aria-pressed='" + !!prefs.spacing + "'>↕ Інтервал</button></div></div>" +
      "<div class='tzr-grp'><b>Читання</b><div class='tzr-row'><button class='tzr-btn wide' data-a='focus' aria-pressed='" + !!prefs.focus + "'>◎ Режим фокусу</button></div><div class='tzr-note'>Приглушує все, крім розділу, який ви читаєте.</div></div>" +
      "<div class='tzr-grp'><b>Озвучення</b><div class='tzr-row'><button class='tzr-btn wide main' data-a='speak'>" + (speaking ? "⏸ Пауза" : "🔊 Озвучити розділ") + "</button><button class='tzr-btn' data-a='stop' aria-label='Зупинити'>⏹</button><select class='tzr-sel' data-a='rate' aria-label='Швидкість мовлення'>" +
        [0.8, 1, 1.2, 1.5].map(function (r) { return "<option value='" + r + "'" + (prefs.rate === r ? " selected" : "") + ">" + String(r).replace(".", ",") + "×</option>"; }).join("") + "</select></div><div class='tzr-note'>" + voiceNote + "</div></div>" +
      "<div class='tzr-grp'><b>Маркер · " + hls.length + "</b>" + (hls.length ? "<div class='tzr-hl-list'>" + hls.map(function (h) { return "<button class='tzr-hl-item' data-goto='" + h.id + "' style='border-left-color:" + COLORS[h.c] + "'>" + esc(h.text.length > 90 ? h.text.slice(0, 88) + "…" : h.text) + "</button>"; }).join("") + "</div><div class='tzr-row' style='margin-top:8px'><button class='tzr-btn wide' data-a='hlExport'>⬇ Виділення в .md</button><button class='tzr-btn' data-a='hlClear'>Очистити</button></div>" : "<div class='tzr-note'>Виділіть текст мишею чи пальцем — з'явиться меню маркера.</div>") + "</div>" +
      (window.TZS && window.TZS.panelHtml ? window.TZS.panelHtml() : "") +
      "<div class='tzr-grp'><b>Друк</b><button class='tzr-btn wide' data-a='print' style='width:100%'>🖨 Друк / PDF лекції</button><div class='tzr-note'>Друкується у світлій темі, з розгорнутими поясненнями та вашими виділеннями.</div></div>" +
      "<div class='tzr-grp'><b>Для викладача</b><button class='tzr-btn wide main' data-a='present' style='width:100%'>▶ Режим презентації</button><div class='tzr-note'>Кожен розділ стає слайдом. Указка, перо, огляд, таймер; Q — опитування аудиторії, S — прожектор, W — дошка, B — затемнення, T — перерва.</div></div>" +
      "<div class='tzr-grp'><b>Клавіші</b><div class='tzr-keys'><span><kbd>J</kbd> <kbd>K</kbd></span><span>наступний / попередній розділ</span><span><kbd>Shift</kbd>+<kbd>P</kbd></span><span>режим презентації</span><span><kbd>Shift</kbd>+<kbd>S</kbd></span><span>озвучити / пауза</span></div></div>";
    document.body.appendChild(panel);
    fab.setAttribute("aria-expanded", "true");
    panel.addEventListener("click", function (e) {
      var g = e.target.closest("[data-goto]");
      if (g) { var m = document.querySelector('mark.tzr-hl[data-hl="' + g.dataset.goto + '"]'); if (m) { scrollToEl(m); m.classList.remove("flash"); void m.offsetWidth; m.classList.add("flash"); } else toast("Цей фрагмент не знайдено на сторінці"); return; }
      var b = e.target.closest("[data-a]"); if (!b || b.tagName === "SELECT") return;
      var a = b.dataset.a;
      if (a === "smaller" || a === "bigger") {
        var i = SCALES.indexOf(prefs.scale); i = Math.max(0, Math.min(SCALES.length - 1, i + (a === "bigger" ? 1 : -1)));
        prefs.scale = SCALES[i]; savePrefs(); applyPrefs(); panel.querySelector("[data-v=scale]").textContent = prefs.scale + "%";
      } else if (a === "spacing") { prefs.spacing = !prefs.spacing; b.setAttribute("aria-pressed", prefs.spacing); savePrefs(); applyPrefs(); }
      else if (a === "focus") { prefs.focus = !prefs.focus; b.setAttribute("aria-pressed", prefs.focus); savePrefs(); applyPrefs(); }
      else if (a === "speak") { speakToggle(); b.textContent = speaking && !paused ? "⏸ Пауза" : "🔊 " + (paused ? "Продовжити" : "Озвучити розділ"); }
      else if (a === "stop") { stopSpeak(); var sb = panel.querySelector("[data-a=speak]"); if (sb) sb.textContent = "🔊 Озвучити розділ"; }
      else if (a === "hlExport") exportHl();
      else if (a === "hlClear") { if (confirm("Прибрати всі виділення в цій лекції?")) { jget(HL_KEY, []).forEach(function (h) { unwrap(h.id); }); ls(HL_KEY, null); togglePanel(false); togglePanel(true); } }
      else if (a === "present") { togglePanel(false); Present.enter(); }
      else if (a.indexOf("tzst-") === 0 && window.TZS) window.TZS.action(a, b);
      else if (a === "print") { togglePanel(false); setTimeout(function () { window.print(); }, 60); }
    });
    panel.querySelector("[data-a=rate]").addEventListener("change", function (e) { prefs.rate = +e.target.value; savePrefs(); });
  }
  fab.addEventListener("click", function (e) { e.stopPropagation(); togglePanel(); });
  document.addEventListener("click", function (e) { if (panel && !panel.contains(e.target) && e.target !== fab) togglePanel(false); });

  /* ============================================================
     ОЗВУЧЕННЯ
     ============================================================ */
  var synth = window.speechSynthesis, speaking = false, paused = false, queue = [], qi = 0, curBlock = null;
  function speechOK() { return !!(synth && window.SpeechSynthesisUtterance); }
  function ukVoice() { if (!speechOK()) return null; var v = synth.getVoices(); return v.filter(function (x) { return /^uk/i.test(x.lang); })[0] || null; }
  if (speechOK() && synth.addEventListener) synth.addEventListener("voiceschanged", function () {});
  function blocksOf(sec) {
    var all = Array.prototype.slice.call(sec.querySelectorAll("h2, h3, h4, p, li, blockquote, figcaption, td, dd, dt"));
    return all.filter(function (b) {
      if (b.closest("svg, button, select, .tzs-controls, .tzs-layer, .tzr-panel, script, style")) return false;
      if (!b.offsetParent && getComputedStyle(b).position !== "fixed") return false;
      if (b.querySelector("p, li, h3, h4")) return false;
      return (b.textContent || "").trim().length > 2;
    });
  }
  function chunks(text) {
    text = text.replace(/\s+/g, " ").trim();
    if (text.length <= 240) return [text];
    var out = [], buf = "";
    text.split(/(?<=[.!?;:])\s+/).forEach(function (s) { if ((buf + " " + s).length > 240 && buf) { out.push(buf); buf = s; } else buf = buf ? buf + " " + s : s; });
    if (buf) out.push(buf);
    return out;
  }
  function speakItems(items) {
    if (!speechOK()) { toast("Ваш браузер не підтримує озвучення"); return; }
    stopSpeak();
    queue = []; items.forEach(function (it) { chunks(it.text).forEach(function (t) { queue.push({ text: t, block: it.block }); }); });
    qi = 0; speaking = true; paused = false;
    next();
  }
  function next() {
    if (!speaking) return;
    if (curBlock) curBlock.classList.remove("tzr-speaking");
    if (qi >= queue.length) { speaking = false; curBlock = null; toast("Озвучення завершено"); return; }
    var it = queue[qi++], u = new SpeechSynthesisUtterance(it.text);
    u.lang = "uk-UA"; var v = ukVoice(); if (v) u.voice = v;
    u.rate = prefs.rate || 1;
    u.onstart = function () { if (it.block) { curBlock = it.block; it.block.classList.add("tzr-speaking"); var r = it.block.getBoundingClientRect(); if (r.top < 80 || r.bottom > window.innerHeight - 60) it.block.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" }); } };
    u.onend = function () { next(); };
    u.onerror = function () { next(); };
    synth.speak(u);
  }
  function stopSpeak() { if (!speechOK()) return; speaking = false; paused = false; synth.cancel(); if (curBlock) curBlock.classList.remove("tzr-speaking"); curBlock = null; }
  function speakToggle() {
    if (!speechOK()) { toast("Ваш браузер не підтримує озвучення"); return; }
    if (speaking && !paused) { synth.pause(); paused = true; toast("Пауза"); return; }
    if (speaking && paused) { synth.resume(); paused = false; return; }
    var s = cur || sections[0]; if (!s) return;
    if (!ukVoice()) toast("Українського голосу не знайдено — читатиме стандартний");
    speakItems(blocksOf(s).map(function (b) { return { text: b.textContent, block: b }; }));
  }

  /* ============================================================
     МАРКЕР
     ============================================================ */
  var COLORS = { y: "#facc15", g: "#34d399", b: "#60a5fa", p: "#f472b6" };
  var SKIP = "script, style, svg, button, input, textarea, select, .tzs-root, .tzr-panel, .tzr-pop, .tzr-rt, #sec-quiz, .tzfx-zbtn";
  function textMap(scope) {
    var nodes = [], text = "", w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, { acceptNode: function (t) { return t.parentElement && t.parentElement.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    while (w.nextNode()) { nodes.push({ n: w.currentNode, s: text.length }); text += w.currentNode.data; }
    return { nodes: nodes, text: text };
  }
  function scopeOf(node) { var e = node.nodeType === 1 ? node : node.parentElement; return (e && e.closest("main section[id]")) || main; }
  function wrapOffsets(map, start, end, color, id) {
    var made = [];
    map.nodes.forEach(function (o) {
      var ns = o.s, ne = o.s + o.n.data.length;
      if (ne <= start || ns >= end) return;
      var a = Math.max(start, ns) - ns, b = Math.min(end, ne) - ns;
      if (!o.n.data.slice(a, b).trim()) return;
      var t = o.n;
      if (b < t.data.length) t.splitText(b);
      if (a > 0) t = t.splitText(a);
      var m = document.createElement("mark");
      m.className = "tzr-hl " + color; m.dataset.hl = id;
      t.parentNode.insertBefore(m, t); m.appendChild(t);
      made.push(m);
    });
    return made;
  }
  function unwrap(id) {
    Array.prototype.forEach.call(document.querySelectorAll('mark.tzr-hl[data-hl="' + id + '"]'), function (m) {
      var p = m.parentNode; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize();
    });
  }
  function rangeOffsets(map, range) {
    var start = -1, end = -1;
    map.nodes.forEach(function (o) {
      if (!range.intersectsNode(o.n)) return;
      var a = o.n === range.startContainer ? range.startOffset : 0;
      var b = o.n === range.endContainer ? range.endOffset : o.n.data.length;
      if (b <= a) return;
      if (start < 0) start = o.s + a;
      end = o.s + b;
    });
    return start < 0 ? null : { start: start, end: end };
  }
  function addHighlight(range, color) {
    var scope = scopeOf(range.commonAncestorContainer), map = textMap(scope), off = rangeOffsets(map, range);
    if (!off) return;
    var text = map.text.slice(off.start, off.end);
    if (text.trim().length < 2) return;
    var id = "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    var rec = { id: id, sid: scope.id || "", text: text, pre: map.text.slice(Math.max(0, off.start - 32), off.start), post: map.text.slice(off.end, off.end + 32), c: color, t: Date.now() };
    wrapOffsets(map, off.start, off.end, color, id);
    var all = jget(HL_KEY, []); all.push(rec); ls(HL_KEY, JSON.stringify(all));
    if (inFrame) { try { window.parent.postMessage({ tzi: 1, type: "hl", count: all.length }, location.origin && location.origin !== "null" ? location.origin : "*"); } catch (e) {} }
    window.getSelection().removeAllRanges();
    toast("Виділено · " + all.length + " у цій лекції");
  }
  function restoreHighlights() {
    jget(HL_KEY, []).forEach(function (h) {
      var scope = (h.sid && document.getElementById(h.sid)) || main, map = textMap(scope);
      var best = -1, bestScore = -1, i = map.text.indexOf(h.text);
      while (i >= 0) {
        var sc = 0, pre = map.text.slice(Math.max(0, i - h.pre.length), i), post = map.text.slice(i + h.text.length, i + h.text.length + h.post.length);
        for (var k = 1; k <= Math.min(pre.length, h.pre.length); k++) { if (pre[pre.length - k] === h.pre[h.pre.length - k]) sc++; else break; }
        for (k = 0; k < Math.min(post.length, h.post.length); k++) { if (post[k] === h.post[k]) sc++; else break; }
        if (sc > bestScore) { bestScore = sc; best = i; }
        i = map.text.indexOf(h.text, i + 1);
      }
      if (best >= 0) wrapOffsets(map, best, best + h.text.length, h.c, h.id);
    });
  }
  function exportHl() {
    var hls = jget(HL_KEY, []);
    if (!hls.length) return;
    var title = (document.querySelector("h1") || {}).textContent || document.title;
    var md = ["# Виділення — " + title.replace(/\s+/g, " ").trim(), "", "_" + new Date().toLocaleString("uk-UA") + "_", ""];
    hls.forEach(function (h) { var s = document.getElementById(h.sid); md.push("> " + h.text.replace(/\s+/g, " ").trim(), "", "— " + (s ? titleOf(s) : "лекція"), ""); });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md.join("\n")], { type: "text/markdown;charset=utf-8" }));
    a.download = "vydilennia-lektsiia-" + (NUM || "x") + ".md";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }
  function addToNotes(text, sid) {
    if (!NUM) { toast("Нотатки доступні лише для лекцій курсу"); return; }
    var notes = jget("tzi.notes", {}), s = sid && document.getElementById(sid);
    var q = "> " + text.replace(/\s+/g, " ").trim() + "\n— " + (s ? titleOf(s) : "Лекція №" + NUM);
    notes[NUM] = (notes[NUM] ? notes[NUM].replace(/\s+$/, "") + "\n\n" : "") + q + "\n";
    ls("tzi.notes", JSON.stringify(notes));
    if (inFrame) { try { window.parent.postMessage({ tzi: 1, type: "notes" }, location.origin && location.origin !== "null" ? location.origin : "*"); } catch (e) {} }
    toast(inFrame ? "Цитату додано до нотаток (панель «Нотатки»)" : "Цитату додано до нотаток лекції");
  }

  /* ---------- Меню виділення ---------- */
  var pop = null;
  function hidePop() { if (pop) { pop.remove(); pop = null; } }
  function showPop(rect, items) {
    hidePop();
    pop = el("div", "tzr-pop");
    pop.setAttribute("role", "toolbar"); pop.setAttribute("aria-label", "Дії з виділеним текстом");
    items.forEach(function (it) {
      if (it === "|") { pop.appendChild(el("span", "sep")); return; }
      var b = el("button", it.sw ? "sw" : "", it.sw ? "" : it.html);
      b.type = "button"; b.title = it.title; b.setAttribute("aria-label", it.title);
      if (it.sw) b.style.background = it.sw;
      b.addEventListener("mousedown", function (e) { e.preventDefault(); });
      b.addEventListener("click", function (e) { e.stopPropagation(); it.run(); hidePop(); });
      pop.appendChild(b);
    });
    document.body.appendChild(pop);
    var w = pop.offsetWidth, x = Math.min(window.innerWidth - w - 8, Math.max(8, rect.left + rect.width / 2 - w / 2));
    var y = rect.top + window.scrollY - pop.offsetHeight - 10;
    if (rect.top < 70) y = rect.bottom + window.scrollY + 10;
    pop.style.left = (x + window.scrollX) + "px"; pop.style.top = y + "px";
  }
  function onSelect() {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return hidePop();
    var range = sel.getRangeAt(0), txt = sel.toString();
    if (txt.trim().length < 2 || txt.length > 1500) return hidePop();
    var anc = range.commonAncestorContainer, ae = anc.nodeType === 1 ? anc : anc.parentElement;
    if (!main.contains(ae) || ae.closest(SKIP) || root.classList.contains("tzr-present")) return hidePop();
    var rect = range.getBoundingClientRect();
    var sid = scopeOf(anc).id;
    showPop(rect, [
      { sw: COLORS.y, title: "Жовтий маркер", run: function () { addHighlight(range, "y"); } },
      { sw: COLORS.g, title: "Зелений маркер", run: function () { addHighlight(range, "g"); } },
      { sw: COLORS.b, title: "Синій маркер", run: function () { addHighlight(range, "b"); } },
      { sw: COLORS.p, title: "Рожевий маркер", run: function () { addHighlight(range, "p"); } },
      "|",
      { html: "📝", title: "Додати цитату в нотатки", run: function () { addToNotes(txt, sid); } },
      { html: "🔊", title: "Озвучити виділене", run: function () { speakItems([{ text: txt, block: null }]); } },
      { html: "⧉", title: "Копіювати", run: function () { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast("Скопійовано"); }, function () { document.execCommand("copy"); toast("Скопійовано"); }); } }
    ]);
  }
  document.addEventListener("mouseup", function (e) { if (pop && pop.contains(e.target)) return; setTimeout(onSelect, 10); });
  document.addEventListener("touchend", function () { setTimeout(onSelect, 250); });
  document.addEventListener("keyup", function (e) { if (e.shiftKey) setTimeout(onSelect, 10); });
  document.addEventListener("mousedown", function (e) { if (pop && !pop.contains(e.target)) hidePop(); });
  window.addEventListener("scroll", function () { if (pop && window.getSelection().isCollapsed) hidePop(); }, { passive: true });
  main.addEventListener("click", function (e) {
    var m = e.target.closest && e.target.closest("mark.tzr-hl");
    if (!m || !window.getSelection().isCollapsed) return;
    var id = m.dataset.hl, rec = jget(HL_KEY, []).filter(function (h) { return h.id === id; })[0];
    if (!rec) return;
    showPop(m.getBoundingClientRect(), [
      { html: "🗑 Прибрати", title: "Прибрати виділення", run: function () { unwrap(id); ls(HL_KEY, JSON.stringify(jget(HL_KEY, []).filter(function (h) { return h.id !== id; }))); toast("Виділення прибрано"); } },
      { html: "📝", title: "Додати в нотатки", run: function () { addToNotes(rec.text, rec.sid); } },
      { html: "🔊", title: "Озвучити", run: function () { speakItems([{ text: rec.text, block: null }]); } }
    ]);
  });

  /* ============================================================
     ПОШУК У ЛЕКЦІЇ (перехід з пошуку по курсу)
     ============================================================ */
  var qMarks = [], qPos = 0, qBar = null;
  function qnorm(s) { return s.toLowerCase().replace(/[’ʼ`´]/g, "'").replace(/ё/g, "е"); }
  function clearFind() {
    var parents = new Set();
    Array.prototype.forEach.call(document.querySelectorAll("mark.tzr-q"), function (m) { var p = m.parentNode; parents.add(p); while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); });
    parents.forEach(function (p) { p.normalize(); });
    qMarks = []; if (qBar) { qBar.remove(); qBar = null; }
  }
  function findIn(scope, q) {
    var map = textMap(scope), low = qnorm(map.text), hits = [], phrase = qnorm(q).trim();
    var tk = phrase.split(/[\s,.;:!?()«»"]+/).filter(function (t) { return t.length >= 2; });
    var needles = phrase.length >= 2 && low.indexOf(phrase) >= 0 ? [phrase] : tk;
    needles.forEach(function (nd) { var i = low.indexOf(nd); while (i >= 0 && hits.length < 60) { hits.push([i, i + nd.length]); i = low.indexOf(nd, i + nd.length); } });
    hits.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [];
    hits.forEach(function (h) { var l = merged[merged.length - 1]; if (l && h[0] <= l[1]) l[1] = Math.max(l[1], h[1]); else merged.push(h.slice()); });
    for (var k = merged.length - 1; k >= 0; k--) {
      var ms = wrapOffsets(textMap(scope), merged[k][0], merged[k][1], "", "q");
      ms.forEach(function (m) { m.className = "tzr-q"; delete m.dataset.hl; });
    }
    return Array.prototype.slice.call(scope.querySelectorAll("mark.tzr-q"));
  }
  function showFind(i) {
    if (!qMarks.length) return;
    qPos = (i + qMarks.length) % qMarks.length;
    qMarks.forEach(function (m, k) { m.classList.toggle("cur", k === qPos); });
    scrollToEl(qMarks[qPos], true);
    if (qBar) qBar.querySelector("b").textContent = (qPos + 1) + " / " + qMarks.length;
  }
  function find(q, sid) {
    clearFind();
    q = String(q || "").trim();
    var sec = sid && document.getElementById(sid);
    if (!q) { if (sec) scrollToEl(sec); return 0; }
    qMarks = sec ? findIn(sec, q) : [];
    if (!qMarks.length) qMarks = findIn(main, q);
    if (!qMarks.length) { if (sec) scrollToEl(sec); toast("«" + q + "» є в інтерактивній частині розділу — відкрито розділ"); return 0; }
    qBar = el("div", "tzr-find", "<span>🔎 «" + esc(q.length > 30 ? q.slice(0, 28) + "…" : q) + "»</span><b></b><button type='button' data-f='-1' aria-label='Попередній збіг'>⟨</button><button type='button' data-f='1' aria-label='Наступний збіг'>⟩</button><button type='button' data-f='x' aria-label='Закрити пошук'>✕</button>");
    qBar.setAttribute("role", "status");
    qBar.addEventListener("click", function (e) { var f = e.target.getAttribute("data-f"); if (f === "x") clearFind(); else if (f) showFind(qPos + +f); });
    document.body.appendChild(qBar);
    var first = 0;
    if (sec) for (var k = 0; k < qMarks.length; k++) if (sec.contains(qMarks[k])) { first = k; break; }
    showFind(first);
    return qMarks.length;
  }
  document.addEventListener("keydown", function (e) {
    if (!qMarks.length || e.target.closest && e.target.closest("input, textarea, select")) return;
    if (e.key === "Enter" && qBar) { e.preventDefault(); showFind(qPos + (e.shiftKey ? -1 : 1)); }
    else if (e.key === "Escape" && qBar) clearFind();
  });

  /* ============================================================
     РЕЖИМ ПРЕЗЕНТАЦІЇ
     ============================================================ */
  var Present = (function () {
    var slides = [], idx = 0, hud = null, pbar = null, cv = null, ctx = null, laser = null, t0 = 0, clockT = 0, idleT = 0;
    var tool = "none", penColor = "#ff2d55", drawing = null, paths = {}, active = false;
    function list() {
      var h = document.getElementById("hero");
      return (h ? [h] : []).concat(sections);
    }
    function enter() {
      if (active) return;
      active = true;
      slides = list();
      if (!slides.length) return;
      stopSpeak(); hidePop();
      idx = Math.max(0, cur ? slides.indexOf(cur) : 0);
      root.classList.add("tzr-present");
      if (root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(function () {});
      hud = el("div", "tzr-hud");
      hud.innerHTML = "<button class='tzr-btn' data-p='prev' title='Попередній (←)'>⟨</button><span class='num'></span><button class='tzr-btn' data-p='next' title='Наступний (→ / Пробіл)'>⟩</button><span class='ttl'></span>" +
        "<span class='clock' title='Час презентації'>00:00</span>" +
        "<button class='tzr-btn' data-p='laser' aria-pressed='false' title='Лазерна указка (L)'>🔴</button>" +
        "<button class='tzr-btn' data-p='pen' aria-pressed='false' title='Перо (D)'>✏️</button>" +
        "<span class='hide-sm' data-sw style='display:none;gap:4px;align-items:center'>" + ["#ff2d55", "#facc15", "#22d3ee", "#ffffff"].map(function (c, i) { return "<button class='sw' data-c='" + c + "' aria-pressed='" + (i === 0) + "' style='background:" + c + "' aria-label='Колір пера'></button>"; }).join("") + "</span>" +
        "<button class='tzr-btn' data-p='clear' title='Стерти малюнок (C)'>🧹</button>" +
        "<button class='tzr-btn hide-sm' data-p='grid' title='Огляд слайдів (O)'>▦</button>" +
        "<button class='tzr-btn' data-p='exit' title='Вийти (Esc)'>✕</button>";
      document.body.appendChild(hud);
      pbar = el("div", "tzr-pbar"); document.body.appendChild(pbar);
      cv = el("canvas", "tzr-canvas"); document.body.appendChild(cv); ctx = cv.getContext("2d");
      laser = el("div", "tzr-laser"); laser.style.display = "none"; document.body.appendChild(laser);
      size();
      hud.addEventListener("click", onHud);
      document.addEventListener("keydown", onKey, true);
      window.addEventListener("resize", size);
      window.addEventListener("scroll", redraw, { passive: true });
      document.addEventListener("pointermove", onMove);
      cv.addEventListener("pointerdown", penDown); cv.addEventListener("pointermove", penMove); window.addEventListener("pointerup", penUp);
      document.addEventListener("fullscreenchange", onFs);
      t0 = Date.now(); clockT = setInterval(tick, 1000);
      show(idx, 0);
      toast("Режим презентації · ← → слайди · L указка · D перо · Esc вихід");
    }
    function exit() {
      if (!active) return;
      active = false;
      root.classList.remove("tzr-present", "tzr-laser-on");
      slides.forEach(function (s) { s.classList.remove("tzr-off", "tzr-on"); });
      [hud, pbar, cv, laser].forEach(function (x) { if (x) x.remove(); });
      hud = pbar = cv = laser = null;
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", size); window.removeEventListener("scroll", redraw);
      document.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", penUp);
      document.removeEventListener("fullscreenchange", onFs);
      clearInterval(clockT); clearTimeout(idleT);
      tool = "none";
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
      var s = slides[idx]; if (s) setTimeout(function () { scrollToEl(s); }, 60);
    }
    function onFs() { if (!document.fullscreenElement && active) exit(); }
    function show(i, dir) {
      idx = Math.max(0, Math.min(slides.length - 1, i));
      slides.forEach(function (s, k) { s.classList.toggle("tzr-off", k !== idx); s.classList.toggle("tzr-on", k === idx); });
      var s = slides[idx];
      s.classList.add("visible");
      window.scrollTo(0, 0);
      if (!reduced && dir) s.animate([{ opacity: 0, translate: (dir * 50) + "px 0" }, { opacity: 1, translate: "0 0" }], { duration: 450, easing: "cubic-bezier(.22,1,.36,1)" });
      hud.querySelector(".num").textContent = (idx + 1) + " / " + slides.length;
      hud.querySelector(".ttl").textContent = titleOf(s);
      pbar.style.width = ((idx + 1) / slides.length * 100) + "%";
      redraw();
      wake();
    }
    function tick() { var s = Math.floor((Date.now() - t0) / 1000); hud.querySelector(".clock").textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }
    function wake() { if (!hud) return; hud.classList.remove("idle"); clearTimeout(idleT); idleT = setTimeout(function () { if (hud) hud.classList.add("idle"); }, 2600); }
    function setTool(t) {
      tool = tool === t ? "none" : t;
      hud.querySelector("[data-p=laser]").setAttribute("aria-pressed", tool === "laser");
      hud.querySelector("[data-p=pen]").setAttribute("aria-pressed", tool === "pen");
      hud.querySelector("[data-sw]").style.display = tool === "pen" ? "inline-flex" : "none";
      root.classList.toggle("tzr-laser-on", tool === "laser");
      laser.style.display = tool === "laser" ? "block" : "none";
      cv.classList.toggle("draw", tool === "pen");
    }
    function onHud(e) {
      var sw = e.target.closest("[data-c]");
      if (sw) { penColor = sw.dataset.c; hud.querySelectorAll("[data-c]").forEach(function (b) { b.setAttribute("aria-pressed", b === sw); }); return; }
      var b = e.target.closest("[data-p]"); if (!b) return;
      var a = b.dataset.p;
      if (a === "prev") show(idx - 1, -1); else if (a === "next") show(idx + 1, 1);
      else if (a === "laser") setTool("laser"); else if (a === "pen") setTool("pen");
      else if (a === "clear") { paths[idx] = []; redraw(); } else if (a === "grid") overview(); else if (a === "exit") exit();
    }
    function onKey(e) {
      if (e.target.closest && e.target.closest("input, textarea, select")) return;
      var k = e.key, used = true;
      if (k === "ArrowRight" || k === "PageDown" || (k === " " && !e.shiftKey) || k === "n") show(idx + 1, 1);
      else if (k === "ArrowLeft" || k === "PageUp" || k === "Backspace" || (k === " " && e.shiftKey)) show(idx - 1, -1);
      else if (k === "Home") show(0, -1); else if (k === "End") show(slides.length - 1, 1);
      else if (k === "l" || k === "L" || k === "д") setTool("laser");
      else if (k === "d" || k === "D" || k === "в") setTool("pen");
      else if (k === "c" || k === "C" || k === "с") { paths[idx] = []; redraw(); }
      else if (k === "o" || k === "O" || k === "щ") overview();
      else if (k === "Escape") { var ov = document.querySelector(".tzr-overview"); if (ov) ov.remove(); else exit(); }
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); }
    }
    function onMove(e) { wake(); if (tool === "laser" && laser) laser.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)"; }
    function size() { if (!cv) return; var d = Math.min(2, window.devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); redraw(); }
    function redraw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      (paths[idx] || []).forEach(function (p) {
        ctx.strokeStyle = p.c; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.shadowColor = p.c; ctx.shadowBlur = 6;
        ctx.beginPath();
        p.pts.forEach(function (q, i) { var y = q[1] - window.scrollY; if (i) ctx.lineTo(q[0], y); else ctx.moveTo(q[0], y); });
        ctx.stroke();
      });
    }
    function penDown(e) { if (tool !== "pen") return; drawing = { c: penColor, pts: [[e.clientX, e.clientY + window.scrollY]] }; (paths[idx] = paths[idx] || []).push(drawing); cv.setPointerCapture(e.pointerId); }
    function penMove(e) { if (!drawing) return; drawing.pts.push([e.clientX, e.clientY + window.scrollY]); redraw(); }
    function penUp() { drawing = null; }
    function overview() {
      var ov = document.querySelector(".tzr-overview"); if (ov) { ov.remove(); return; }
      ov = el("div", "tzr-overview", "<h4>Огляд слайдів</h4><div class='grid'>" + slides.map(function (s, i) { return "<button data-i='" + i + "' class='" + (i === idx ? "cur" : "") + "'><small>" + String(i + 1).padStart(2, "0") + "</small>" + esc(titleOf(s)) + "</button>"; }).join("") + "</div>");
      ov.addEventListener("click", function (e) { var b = e.target.closest("[data-i]"); if (b) { show(+b.dataset.i, +b.dataset.i > idx ? 1 : -1); } ov.remove(); });
      document.body.appendChild(ov);
    }
    return { enter: enter, exit: exit, get active() { return active; } };
  })();

  /* ============================================================
     КЛАВІШІ
     ============================================================ */
  document.addEventListener("keydown", function (e) {
    if (Present.active) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    if (t && t.closest && t.closest(".tzs-player")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (e.shiftKey && (k === "P" || k === "З")) { e.preventDefault(); Present.enter(); return; }
    if (e.shiftKey && (k === "S" || k === "І" || k === "Ы")) { e.preventDefault(); speakToggle(); return; }
    if (e.shiftKey) return;
    if (k === "j" || k === "о" || k === "k" || k === "л") {
      var i = cur ? sections.indexOf(cur) : -1, fwd = k === "j" || k === "о";
      var off = cur ? cur.getBoundingClientRect().top - headerOffset() : 0;
      var target = fwd ? sections[Math.min(sections.length - 1, i + 1)] : (off < -40 ? cur : sections[Math.max(0, i - 1)]);
      if (target) { e.preventDefault(); scrollToEl(target); }
    }
    if (k === "Escape") { hidePop(); togglePanel(false); }
  });

  /* ============================================================
     СТАРТ
     ============================================================ */
  window.TZR = { present: function () { Present.enter(); }, speak: speakToggle, stop: stopSpeak, find: find };
  applyPrefs();
  restoreHighlights();
  (function () {
    var q = new URLSearchParams(location.search).get("q");
    if (q) setTimeout(function () { find(q, decodeURIComponent(location.hash.slice(1))); }, 500);
    if (window.__tzrPending) { var p = window.__tzrPending; window.__tzrPending = null; setTimeout(function () { find(p.q, p.id); }, 200); }
  })();
  window.addEventListener("pagehide", stopSpeak);

  /* ---------- Друк: світла тема, розгорнуті пояснення ---------- */
  var printSwitched = false;
  function isLight() { return root.classList.contains("light") || root.getAttribute("data-theme") === "light"; }
  window.addEventListener("beforeprint", function () {
    stopSpeak(); hidePop(); togglePanel(false);
    var t = document.getElementById("themeToggle");
    if (t && !isLight()) { window.__tzfxNoVT = true; t.click(); window.__tzfxNoVT = false; printSwitched = isLight(); }
  });
  window.addEventListener("afterprint", function () {
    if (!printSwitched) return;
    printSwitched = false;
    var t = document.getElementById("themeToggle");
    if (t) { window.__tzfxNoVT = true; t.click(); window.__tzfxNoVT = false; }
  });
})();
