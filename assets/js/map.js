/* ==========================================================================
   Карта знань — інтерактивний граф лекцій і понять (модуль оболонки)
   --------------------------------------------------------------------------
   Вузли: лекції (колір модуля, кільце прогресу) і поняття, що зустрічаються
   в кількох лекціях (assets/content/graph.js, генерує npm run build).
   Перетягування, масштаб (колесо / щипок), фільтр за модулем, пошук,
   панель із переходами в лекцію (з підсвіченням поняття), тренажер і глосарій.
   ========================================================================== */
(window.TZI_PLUGINS = window.TZI_PLUGINS || []).push(function (api) {
  "use strict";
  var $ = api.$, esc = api.esc, S = api.state, plural = api.plural;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DARK = ["#22d3ee", "#a78bfa", "#34d399", "#fbbf24", "#f472b6", "#60a5fa"];
  var LIGHT = ["#0891b2", "#7c3aed", "#059669", "#d97706", "#db2777", "#2563eb"];

  /* ---------- Розділ ---------- */
  var view = document.createElement("section");
  view.id = "map"; view.className = "page view"; view.hidden = true;
  $("main").insertBefore(view, $("viewer"));

  var G = null, nodes = [], links = [], byId = {}, adj = {};
  var cv, ctx, wrap, W = 0, H = 0, DPR = 1, T = { x: 0, y: 0, k: 1 };
  var alpha = 1, raf = 0, hover = null, sel = null, drag = null, filterMod = 0, query = "", fitted = false, t0 = 0;
  var pointers = {}, pinch = null, userView = false;

  function colors() {
    var cs = getComputedStyle(document.documentElement), light = document.documentElement.getAttribute("data-theme") === "light";
    return { mod: light ? LIGHT : DARK, text: cs.getPropertyValue("--text").trim() || "#e8eefc", muted: cs.getPropertyValue("--muted").trim() || "#92a0c3", border: cs.getPropertyValue("--border").trim() || "#22305a", card: cs.getPropertyValue("--card").trim() || "#121c36", accent: cs.getPropertyValue("--accent").trim() || "#22d3ee", ok: cs.getPropertyValue("--ok").trim() || "#34d399", light: light };
  }
  var C = null;

  /* ---------- Побудова графа ---------- */
  function build() {
    nodes = []; links = []; byId = {}; adj = {};
    var mods = api.MODULES.map(function (m) { return m.id; });
    api.LECTURES.forEach(function (l, i) {
      var a = i / api.LECTURES.length * Math.PI * 2;
      var n = { id: "l" + l.num, kind: "lec", n: l.num, m: l.module, mi: Math.max(0, mods.indexOf(l.module)), t: l.title, x: Math.cos(a) * 40, y: Math.sin(a) * 40, vx: 0, vy: 0, r: 17 };
      nodes.push(n); byId[n.id] = n;
    });
    (G.c || []).forEach(function (c, i) {
      var a = Math.random() * Math.PI * 2, n = { id: "c" + i, kind: "con", t: c.t, h: c.h, l: c.l, x: Math.cos(a) * 60, y: Math.sin(a) * 60, vx: 0, vy: 0, r: 4 + Math.min(7, c.l.length * 0.9) };
      nodes.push(n); byId[n.id] = n;
      c.l.forEach(function (num) { if (byId["l" + num]) link(n.id, "l" + num, "c"); });
    });
    // ланцюжок лекцій усередині модуля
    api.MODULES.forEach(function (m) {
      var L = api.LECTURES.filter(function (l) { return l.module === m.id; });
      for (var i = 1; i < L.length; i++) link("l" + L[i - 1].num, "l" + L[i].num, "s");
    });
    nodes.forEach(function (n) { n.deg = (adj[n.id] || []).length; });
    alpha = 1; fitted = false; t0 = performance.now();
  }
  function link(a, b, k) { links.push({ a: byId[a], b: byId[b], k: k }); (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); }

  /* ---------- Фізика ---------- */
  function anchor(mi) { var nM = api.MODULES.length, a = -Math.PI / 2 + mi / nM * Math.PI * 2, R = 270; return { x: Math.cos(a) * R, y: Math.sin(a) * R }; }
  function tick() {
    var i, j, a, b, dx, dy, d2, d, f;
    for (i = 0; i < nodes.length; i++) {
      a = nodes[i];
      for (j = i + 1; j < nodes.length; j++) {
        b = nodes[j]; dx = b.x - a.x; dy = b.y - a.y; d2 = dx * dx + dy * dy + 0.01;
        if (d2 > 160000) continue;
        f = (a.kind === "lec" && b.kind === "lec" ? 2600 : a.kind === "lec" || b.kind === "lec" ? 1300 : 700) / d2 * alpha;
        d = Math.sqrt(d2); dx /= d; dy /= d;
        a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f;
      }
    }
    links.forEach(function (L) {
      dx = L.b.x - L.a.x; dy = L.b.y - L.a.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
      var rest = L.k === "s" ? 70 : 95, k = L.k === "s" ? 0.03 : 0.022;
      f = (d - rest) * k * alpha; dx /= d; dy /= d;
      L.a.vx += dx * f; L.a.vy += dy * f; L.b.vx -= dx * f; L.b.vy -= dy * f;
    });
    nodes.forEach(function (n) {
      if (n.kind === "lec") { var A = anchor(n.mi); n.vx += (A.x - n.x) * 0.018 * alpha; n.vy += (A.y - n.y) * 0.018 * alpha; }
      else { n.vx -= n.x * 0.004 * alpha; n.vy -= n.y * 0.004 * alpha; }
      if (n === (drag && drag.node)) { n.vx = n.vy = 0; return; }
      n.vx *= 0.78; n.vy *= 0.78; n.x += n.vx; n.y += n.vy;
    });
    alpha = Math.max(0, alpha * 0.985);
  }

  /* ---------- Видимість / підсвічування ---------- */
  function inFilter(n) {
    if (!filterMod) return true;
    if (n.kind === "lec") return n.m === filterMod;
    return n.l.some(function (num) { var L = api.BY_NUM[num]; return L && L.module === filterMod; });
  }
  function matchQ(n) { if (!query) return false; var t = (n.kind === "lec" ? "№" + n.n + " " + n.t : n.t).toLowerCase(); return t.indexOf(query) >= 0; }
  function focusSet() {
    var f = sel || hover; if (!f) return null;
    var set = {}; set[f.id] = 2; (adj[f.id] || []).forEach(function (id) { set[id] = 1; });
    return set;
  }

  /* ---------- Малювання ---------- */
  function toScreen(x, y) { return { x: x * T.k + T.x, y: y * T.k + T.y }; }
  function draw(now) {
    if (!ctx) return;
    var ent = reduced ? 1 : Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - ent, 3);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // точкова сітка
    ctx.fillStyle = C.border; var g = 28 * T.k; if (g > 9) { var ox = T.x % g, oy = T.y % g; ctx.globalAlpha = 0.55; for (var gx = ox; gx < W; gx += g) for (var gy = oy; gy < H; gy += g) ctx.fillRect(gx, gy, 1.2, 1.2); ctx.globalAlpha = 1; }
    ctx.save(); ctx.translate(T.x, T.y); ctx.scale(T.k, T.k);
    var fs = focusSet(), anyQ = !!query;

    // ребра
    links.forEach(function (L) {
      var on = fs && fs[L.a.id] && fs[L.b.id] && (fs[L.a.id] === 2 || fs[L.b.id] === 2);
      var vis = inFilter(L.a) && inFilter(L.b);
      var lec = L.a.kind === "lec" ? L.a : L.b;
      ctx.strokeStyle = on ? C.mod[lec.mi % 6] : C.border;
      ctx.globalAlpha = (on ? 0.85 : fs ? 0.05 : L.k === "s" ? 0.5 : 0.28) * (vis ? 1 : 0.15) * e;
      ctx.lineWidth = (on ? 2 : L.k === "s" ? 1.6 : 1) / Math.max(0.7, T.k * 0.9);
      if (L.k === "s") ctx.setLineDash([4, 5]); else ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(L.a.x * e, L.a.y * e); ctx.lineTo(L.b.x * e, L.b.y * e); ctx.stroke();
      if (on && !reduced && L.k === "c") {
        var p = ((now * 0.0005) + (L.a.r + L.b.r) * 0.13) % 1, s = lec === L.a ? L.a : L.b, d = s === L.a ? L.b : L.a;
        ctx.globalAlpha = 1; ctx.fillStyle = C.mod[lec.mi % 6];
        ctx.beginPath(); ctx.arc(s.x + (d.x - s.x) * p, s.y + (d.y - s.y) * p, 2.6 / Math.max(0.8, T.k), 0, 7); ctx.fill();
      }
    });
    ctx.setLineDash([]);

    // вузли: спочатку поняття, потім лекції
    ["con", "lec"].forEach(function (kind) {
      nodes.forEach(function (n) {
        if (n.kind !== kind) return;
        var vis = inFilter(n), lvl = fs ? fs[n.id] || 0 : 1, hit = anyQ && matchQ(n);
        var a = (fs ? (lvl ? 1 : 0.18) : 1) * (vis ? 1 : 0.15) * (anyQ && !hit && !fs ? 0.35 : 1);
        var x = n.x * e, y = n.y * e, r = n.r * (0.4 + 0.6 * e);
        ctx.globalAlpha = a;
        if (kind === "lec") {
          var col = C.mod[n.mi % 6], read = S.read.has(n.n), pr = (S.prog[n.n] || 0) / 100;
          if (n === sel || hit) { ctx.globalAlpha = a * (0.35 + 0.25 * Math.sin(now / 260)); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r + 9 + 2 * Math.sin(now / 260), 0, 7); ctx.fill(); ctx.globalAlpha = a; }
          var gr = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r);
          gr.addColorStop(0, col); gr.addColorStop(1, C.light ? col : shade(col));
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = C.border; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 7); ctx.stroke();
          if (pr > 0) { ctx.strokeStyle = read ? C.ok : col; ctx.beginPath(); ctx.arc(x, y, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (read ? 1 : pr)); ctx.stroke(); }
          ctx.fillStyle = C.light ? "#fff" : "#04121a"; ctx.font = "800 13px 'Space Grotesk', Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(read ? "✓" : String(n.n), x, y + 0.5);
          if (T.k > 1.25 || lvl === 2 || hit) {
            ctx.fillStyle = C.text; ctx.font = "600 " + (11 / Math.max(1, T.k * 0.8)).toFixed(1) + "px Inter, sans-serif"; ctx.textBaseline = "top";
            wrapText("№" + n.n + ". " + n.t, x, y + r + 8, 150, 13 / Math.max(1, T.k * 0.8));
          }
        } else {
          ctx.fillStyle = lvl === 2 || hit ? C.accent : C.card; ctx.strokeStyle = lvl ? C.accent : C.muted; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
          if (T.k > 0.85 || lvl || hit || n.l.length >= 5) {
            ctx.fillStyle = lvl || hit ? C.text : C.muted; ctx.font = (lvl === 2 || hit ? "700 " : "500 ") + (10.5 / Math.max(1, T.k * 0.85)).toFixed(1) + "px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "top";
            ctx.fillText(n.t, x, y + r + 4);
          }
        }
      });
    });
    ctx.globalAlpha = 1; ctx.restore();
  }
  function shade(hex) { var n = parseInt(hex.slice(1), 16), r = (n >> 16) * 0.62, g = (n >> 8 & 255) * 0.62, b = (n & 255) * 0.62; return "rgb(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + ")"; }
  function wrapText(t, x, y, maxW, lh) {
    var words = t.split(" "), line = "", lines = 0;
    for (var i = 0; i < words.length && lines < 3; i++) {
      var test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(lines === 2 ? line + "…" : line, x, y + lines * lh); line = words[i]; lines++; }
      else line = test;
    }
    if (lines < 3 && line) ctx.fillText(line, x, y + lines * lh);
  }

  function loop(now) {
    raf = 0;
    if (view.hidden) return;
    if (alpha > 0.004) { tick(); if (!userView) fit(true); if (!fitted && alpha < 0.03) { fitted = true; if (!userView) animateFit(); } }
    draw(now);
    var busy = alpha > 0.004 || (!reduced && (sel || hover)) || now - t0 < 950 || drag;
    if (busy) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }

  function bounds() { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; nodes.forEach(function (n) { if (!inFilter(n)) return; x0 = Math.min(x0, n.x - 40); y0 = Math.min(y0, n.y - 30); x1 = Math.max(x1, n.x + 40); y1 = Math.max(y1, n.y + 50); }); return { x0: x0, y0: y0, x1: x1, y1: y1 }; }
  function fit(soft) {
    if (!W) return;
    var b = bounds(), k = Math.min(2, Math.max(0.35, Math.min(W / (b.x1 - b.x0), H / (b.y1 - b.y0)) * 0.94));
    var tx = W / 2 - (b.x0 + b.x1) / 2 * k, ty = H / 2 - (b.y0 + b.y1) / 2 * k;
    if (soft) { T.k += (k - T.k) * 0.12; T.x += (tx - T.x) * 0.12; T.y += (ty - T.y) * 0.12; }
    else { T.k = k; T.x = tx; T.y = ty; }
  }
  function animateFit() { var from = { x: T.x, y: T.y, k: T.k }, b = bounds(), k = Math.min(2, Math.max(0.35, Math.min(W / (b.x1 - b.x0), H / (b.y1 - b.y0)) * 0.94)), to = { k: k, x: W / 2 - (b.x0 + b.x1) / 2 * k, y: H / 2 - (b.y0 + b.y1) / 2 * k }, st = performance.now();
    (function step(now) { var p = reduced ? 1 : Math.min(1, (now - st) / 500), q = 1 - Math.pow(1 - p, 3); T.x = from.x + (to.x - from.x) * q; T.y = from.y + (to.y - from.y) * q; T.k = from.k + (to.k - from.k) * q; draw(now); if (p < 1) requestAnimationFrame(step); })(st);
  }

  /* ---------- Взаємодія ---------- */
  function world(px, py) { return { x: (px - T.x) / T.k, y: (py - T.y) / T.k }; }
  function hit(px, py) {
    var w = world(px, py), best = null, bd = 1e9;
    nodes.forEach(function (n) { var dx = n.x - w.x, dy = n.y - w.y, d = Math.sqrt(dx * dx + dy * dy), lim = n.r + 6 / T.k + (n.kind === "con" ? 4 : 0); if (d < lim && d < bd) { bd = d; best = n; } });
    return best;
  }
  function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function bind() {
    cv.addEventListener("pointerdown", function (e) {
      cv.setPointerCapture(e.pointerId);
      var p = pos(e); pointers[e.pointerId] = p;
      var ids = Object.keys(pointers);
      if (ids.length === 2) { var a = pointers[ids[0]], b = pointers[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: T.k, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; drag = null; return; }
      var n = hit(p.x, p.y);
      drag = { node: n, sx: p.x, sy: p.y, tx: T.x, ty: T.y, moved: false };
      if (n) alpha = Math.max(alpha, 0.25);
      kick();
    });
    cv.addEventListener("pointermove", function (e) {
      var p = pos(e);
      if (pointers[e.pointerId]) pointers[e.pointerId] = p;
      if (pinch && Object.keys(pointers).length === 2) {
        var ids = Object.keys(pointers), a = pointers[ids[0]], b = pointers[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
        zoomAt(pinch.cx, pinch.cy, Math.min(3, Math.max(0.35, pinch.k * d / pinch.d)) / T.k); return;
      }
      if (drag) {
        if (Math.abs(p.x - drag.sx) + Math.abs(p.y - drag.sy) > 4) drag.moved = true;
        if (drag.node) { var w = world(p.x, p.y); drag.node.x = w.x; drag.node.y = w.y; alpha = Math.max(alpha, 0.12); }
        else { T.x = drag.tx + p.x - drag.sx; T.y = drag.ty + p.y - drag.sy; if (drag.moved) userView = true; }
        kick(); return;
      }
      var h = hit(p.x, p.y);
      if (h !== hover) { hover = h; cv.style.cursor = h ? "pointer" : "grab"; tip(h, p); kick(); }
      else if (h) tip(h, p);
    });
    var up = function (e) {
      delete pointers[e.pointerId];
      if (pinch) { if (Object.keys(pointers).length < 2) pinch = null; return; }
      if (!drag) return;
      var d = drag; drag = null;
      if (!d.moved) { select(d.node); }
      kick();
    };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", function () { if (!drag) { hover = null; tip(null); kick(); } });
    cv.addEventListener("dblclick", function (e) { var p = pos(e), n = hit(p.x, p.y); if (n && n.kind === "lec") location.hash = "#/lecture/" + n.n; });
    cv.addEventListener("wheel", function (e) { e.preventDefault(); var p = pos(e); zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    cv.addEventListener("keydown", function (e) {
      if (e.key === "+" || e.key === "=") zoomAt(W / 2, H / 2, 1.2); else if (e.key === "-") zoomAt(W / 2, H / 2, 1 / 1.2);
      else if (e.key === "Escape") select(null); else if (e.key === "0") animateFit(); else return;
      e.preventDefault();
    });
  }
  function zoomAt(px, py, f) { userView = true; var k = Math.min(3, Math.max(0.35, T.k * f)); f = k / T.k; T.x = px - (px - T.x) * f; T.y = py - (py - T.y) * f; T.k = k; kick(); draw(performance.now()); }
  function tip(n, p) {
    var t = $("mapTip"); if (!t) return;
    if (!n || (sel && n === sel)) { t.hidden = true; return; }
    t.hidden = false;
    t.innerHTML = n.kind === "lec" ? "<b>Лекція №" + n.n + "</b><span>" + esc(n.t) + "</span>" : "<b>" + esc(n.t) + "</b><span>" + n.l.length + " " + plural(n.l.length, "лекція", "лекції", "лекцій") + "</span>";
    var x = Math.min(W - 230, p.x + 14), y = Math.min(H - 60, p.y + 14);
    t.style.transform = "translate(" + x + "px," + y + "px)";
  }

  /* ---------- Панель ---------- */
  var cardsP = null;
  function cardsFor(term) {
    var C2 = window.TZI_CARDS || [];
    var k = term.toLowerCase();
    return C2.filter(function (c) { return c.front.toLowerCase().indexOf(k) === 0; })[0];
  }
  function related(n) {
    var cnt = {};
    (adj[n.id] || []).forEach(function (cid) { var c = byId[cid]; if (c.kind !== "con") return; c.l.forEach(function (num) { if (num !== n.n) cnt[num] = (cnt[num] || 0) + 1; }); });
    return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 4).map(function (x) { return { num: +x, c: cnt[x] }; });
  }
  function select(n) {
    sel = n || null; tip(null);
    var p = $("mapPanel"); if (!p) return;
    if (!sel) { p.innerHTML = panelDefault(); bindPanel(); kick(); return; }
    if (sel.kind === "lec") {
      var L = api.BY_NUM[sel.n], m = api.modOf(L.module), o = (window.TZI_OUTLINE || {})[L.num] || {}, q = S.quiz[L.num], pr = S.prog[L.num] || 0, read = S.read.has(L.num);
      var cons = (adj[sel.id] || []).map(function (id) { return byId[id]; }).filter(function (x) { return x.kind === "con"; });
      p.innerHTML = '<span class="mp-mod" style="--mc:' + C.mod[sel.mi % 6] + '">' + (m.icon || "") + " Модуль " + m.id + "</span><h3>Лекція №" + L.num + ". " + esc(L.title) + '</h3><p class="mp-desc">' + esc(L.desc) + "</p>" +
        '<div class="mp-prog"><div class="bar"><i style="width:' + (read ? 100 : pr) + '%"></i></div><span>' + (read ? "✓ переглянуто" : pr ? pr + "% прочитано" : "ще не відкривали") + (q && q.best != null ? " · тест " + q.best + "/" + q.total : "") + "</span></div>" +
        (cons.length ? '<h4>Ключові поняття (' + cons.length + ')</h4><div class="mp-chips">' + cons.sort(function (a, b) { return b.l.length - a.l.length; }).map(function (c) { return '<button class="tag" data-sel="' + c.id + '">' + esc(c.t) + "</button>"; }).join("") + "</div>" : "") +
        (related(sel).length ? "<h4>Найближчі лекції</h4>" + related(sel).map(function (r) { var R = api.BY_NUM[r.num]; return '<button class="mp-rel" data-sel="l' + r.num + '"><b>№' + r.num + "</b><span>" + esc(R.title) + "</span><em>" + r.c + " " + plural(r.c, "спільне", "спільні", "спільних") + "</em></button>"; }).join("") : "") +
        '<div class="mp-act"><a class="btn primary small" href="#/lecture/' + L.num + '">' + api.icon("play") + "Відкрити</a>" + (o.q ? '<a class="btn small" href="#/trainer/test?scope=l' + L.num + '&count=0&mode=learn&start=1">📝 Тест</a>' : "") + (o.c ? '<a class="btn small" href="#/trainer/cards?deck=l' + L.num + '&start=1">🃏 Картки</a>' : "") + "</div>";
    } else {
      var card = cardsFor(sel.t);
      p.innerHTML = '<span class="mp-mod">🔗 Поняття · ' + sel.l.length + " " + plural(sel.l.length, "лекція", "лекції", "лекцій") + "</span><h3>" + esc(sel.t) + "</h3>" +
        (card ? '<p class="mp-desc">' + esc(card.back) + "</p>" : '<p class="mp-desc muted">Згадується в кількох лекціях курсу — простежте, як поняття розвивається від лекції до лекції.</p>') +
        "<h4>Де зустрічається</h4>" + sel.l.map(function (num) { var R = api.BY_NUM[num]; return R ? '<a class="mp-rel" href="' + api.lectureUrl(num, null, sel.t) + '"><b>№' + num + "</b><span>" + esc(R.title) + "</span><em>" + (num === sel.h ? "визначення" : "→") + "</em></a>" : ""; }).join("") +
        '<div class="mp-act"><a class="btn small" href="#/search?q=' + encodeURIComponent(sel.t) + '">' + api.icon("search") + 'Усі збіги</a><a class="btn small" href="#/glossary?t=' + encodeURIComponent(sel.t) + '">' + api.icon("book") + "Глосарій</a></div>";
    }
    bindPanel();
    api.emit("mapSelect", { kind: sel.kind, t: sel.t });
    kick();
  }
  function panelDefault() {
    var top = nodes.filter(function (n) { return n.kind === "con"; }).sort(function (a, b) { return b.l.length - a.l.length; }).slice(0, 10);
    return '<h3>Як читати карту</h3><ul class="mp-legend">' + api.MODULES.map(function (m, i) { return '<li><i style="background:' + C.mod[i % 6] + '"></i>Модуль ' + m.id + ". " + esc(m.title) + "</li>"; }).join("") +
      '<li><i class="con"></i>Поняття, спільне для кількох лекцій</li><li><i class="ring"></i>Кільце — ваш прогрес, ✓ — переглянуто</li></ul>' +
      '<p class="mp-desc muted">Наведіть, щоб побачити зв\'язки; клацніть — щоб відкрити деталі. Перетягуйте вузли, колесо чи щипок — масштаб, подвійний клік по лекції — відкрити її.</p>' +
      '<h4>Наскрізні поняття курсу</h4><div class="mp-chips">' + top.map(function (c) { return '<button class="tag" data-sel="' + c.id + '">' + esc(c.t) + " <span>" + c.l.length + "</span></button>"; }).join("") + "</div>";
  }
  function bindPanel() { $("mapPanel").querySelectorAll("[data-sel]").forEach(function (b) { b.addEventListener("click", function () { var n = byId[b.dataset.sel]; select(n); centerOn(n); }); }); }
  function centerOn(n) {
    if (!n) return;
    var from = { x: T.x, y: T.y }, to = { x: W / 2 - n.x * T.k, y: H / 2 - n.y * T.k }, st = performance.now();
    (function step(now) { var p = reduced ? 1 : Math.min(1, (now - st) / 450), q = 1 - Math.pow(1 - p, 3); T.x = from.x + (to.x - from.x) * q; T.y = from.y + (to.y - from.y) * q; draw(now); if (p < 1) requestAnimationFrame(step); else kick(); })(st);
  }

  /* ---------- Рендер сторінки ---------- */
  function resize() {
    if (!wrap) return;
    var r = wrap.getBoundingClientRect(); W = Math.max(280, r.width); H = Math.max(360, r.height);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + "px"; cv.style.height = H + "px";
    if (fitted) fit(); kick();
  }
  var ro = null;
  function render(h) {
    var P = new URLSearchParams((h || "").indexOf("?") >= 0 ? h.slice(h.indexOf("?") + 1) : "");
    C = colors();
    view.innerHTML = '<div class="page-head reveal in"><div><span class="eyebrow"><i></i> Зв\'язки курсу</span><h1>Карта знань</h1><p class="lead">Як ' + api.LECTURES.length + " лекцій пов'язані між собою через наскрізні поняття: DES і AES, S-блоки, ЕЦП, PKI… Знайдіть, де тема з'являється вперше і де розвивається далі.</p></div></div>" +
      '<div class="map-bar"><div class="chips" id="mapMods"><button class="chip" data-v="0" aria-selected="true">Усі модулі</button>' + api.MODULES.map(function (m, i) { return '<button class="chip" data-v="' + m.id + '" aria-selected="false"><i class="dot" style="background:' + C.mod[i % 6] + '"></i>Модуль ' + m.id + "</button>"; }).join("") + "</div>" +
      '<div class="home-search map-search">' + api.icon("search") + '<input id="mapQ" type="search" placeholder="Знайти поняття чи лекцію…" autocomplete="off" aria-label="Пошук на карті"></div>' +
      '<div class="map-zoom"><button class="btn small ghost" data-z="in" aria-label="Збільшити">+</button><button class="btn small ghost" data-z="out" aria-label="Зменшити">−</button><button class="btn small ghost" data-z="fit">Уся карта</button><button class="btn small ghost" data-z="shake" title="Перемішати розташування">↻</button></div></div>' +
      '<div class="map-wrap"><div class="map-canvas" id="mapWrap"><canvas id="mapCv" tabindex="0" aria-label="Інтерактивний граф лекцій і понять. Клавіші: + і − масштаб, 0 — уся карта, Esc — зняти вибір."></canvas><div class="map-tip" id="mapTip" hidden></div><div class="map-loading" id="mapLoad">Будую карту…</div></div><aside class="panel map-panel" id="mapPanel"></aside></div>';
    wrap = $("mapWrap"); cv = $("mapCv"); ctx = cv.getContext("2d");
    bind();
    if (ro) ro.disconnect();
    if ("ResizeObserver" in window) { ro = new ResizeObserver(resize); ro.observe(wrap); }
    $("mapMods").addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (!b) return; filterMod = +b.dataset.v; $("mapMods").querySelectorAll("[data-v]").forEach(function (x) { x.setAttribute("aria-selected", String(x === b)); }); animateFit(); kick(); });
    $("mapQ").addEventListener("input", function (e) {
      query = e.target.value.trim().toLowerCase();
      var m = query ? nodes.filter(matchQ) : [];
      if (m.length === 1) { select(m[0]); centerOn(m[0]); } else kick();
    });
    view.querySelector(".map-zoom").addEventListener("click", function (e) {
      var b = e.target.closest("[data-z]"); if (!b) return;
      var z = b.dataset.z;
      if (z === "in") zoomAt(W / 2, H / 2, 1.25); else if (z === "out") zoomAt(W / 2, H / 2, 0.8); else if (z === "fit") { userView = false; animateFit(); }
      else { nodes.forEach(function (n) { n.x += (Math.random() - 0.5) * 200; n.y += (Math.random() - 0.5) * 200; }); alpha = 0.8; fitted = false; userView = false; kick(); }
    });
    var go = function () {
      $("mapLoad").hidden = true;
      if (!G) { G = window.TZI_GRAPH || { c: [] }; build(); }
      else { t0 = performance.now() - 1000; }
      resize();
      var t = P.get("t");
      $("mapPanel").innerHTML = panelDefault(); bindPanel();
      if (t) { var n = nodes.filter(function (x) { return x.t.toLowerCase() === t.toLowerCase() || (x.kind === "lec" && String(x.n) === t); })[0]; if (n) setTimeout(function () { select(n); }, 400); }
      else if (sel) select(byId[sel.id]);
      kick();
    };
    Promise.all([api.loadScript("assets/content/graph.js"), api.loadScript("assets/content/cards.js")]).then(go, function () { $("mapLoad").textContent = "Не вдалося завантажити карту. Запустіть npm run build."; });
  }
  // Зміна теми — перемалювати
  new MutationObserver(function () { if (!view.hidden && ctx) { C = colors(); draw(performance.now()); if ($("mapPanel") && !sel) { $("mapPanel").innerHTML = panelDefault(); bindPanel(); } } }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  api.addView("map", { hash: "#/map", title: "Карта знань", render: render });
  api.addCommands(function () { return [{ g: "Навігація", ic: "graph", t: "Карта знань", s: "Граф зв'язків лекцій і понять", run: function () { location.hash = "#/map"; } }]; });

  /* Пункт меню */
  var nav = document.querySelector(".side-links");
  if (nav) {
    var a = document.createElement("a");
    a.className = "nav-home"; a.href = "#/map"; a.setAttribute("data-view", "map");
    a.innerHTML = '<span class="nav-ico alt"><svg class="i"><use href="#i-graph"/></svg></span><span class="nav-meta"><b>Карта знань</b><small>Зв\'язки лекцій і понять</small></span>';
    nav.appendChild(a);
  }
});
