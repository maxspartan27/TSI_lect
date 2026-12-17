/* Лекція 6 · Скільки ключів потрібно мережі: N(N−1)/2 проти 2N */
(function () {
  var NAMES = ["А", "Б", "В", "Г", "Д", "Е", "Ж", "З"];
  var NS = "http://www.w3.org/2000/svg";
  var R = 120, CX = 160, CY = 165;
  function pos(i, n) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return { x: CX + R * Math.cos(a), y: CY + R * Math.sin(a) }; }
  function mk(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }

  function grow(S, c, n) {
    var prev = c.n;
    c.n = n;
    // перемістити наявні вузли на нове коло
    var moves = [];
    for (var i = 0; i < 8; i++) {
      var g = c.nodes[i], p = pos(i, n);
      if (i < n) {
        if (i >= prev) { g.setAttribute("transform", "translate(" + p.x + "," + p.y + ")"); g.style.opacity = 0; moves.push(S.anim(g, [{ opacity: 0 }, { opacity: 1 }], 400)); }
        else if (!S.instant) moves.push(slide(S, g, p));
        else g.setAttribute("transform", "translate(" + p.x + "," + p.y + ")");
      }
    }
    return Promise.all(moves).then(function () {
      c.edges.innerHTML = "";
      var lines = [];
      for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) {
        var p1 = pos(a, n), p2 = pos(b, n);
        var isNew = b >= prev;
        var l = mk("line", { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, "class": "tzs-link" + (isNew ? " hot" : "") });
        c.edges.appendChild(l);
        if (isNew) lines.push(l);
      }
      var sym = n * (n - 1) / 2;
      var cnt = S.count(c.sym, +c.sym.dataset.v || 0, sym, 800, fmt); c.sym.dataset.v = sym;
      var cnt2 = S.count(c.asym, +c.asym.dataset.v || 0, 2 * n, 800, fmt); c.asym.dataset.v = 2 * n;
      S.text(c.nlbl, "N = " + n);
      var draws = S.stagger(lines, function (l) {
        if (S.instant) return;
        var L = Math.hypot(l.x2.baseVal.value - l.x1.baseVal.value, l.y2.baseVal.value - l.y1.baseVal.value);
        l.style.strokeDasharray = L; l.style.strokeDashoffset = L;
        return S.anim(l, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], 450, { noCommit: true }).then(function () { l.style.strokeDasharray = ""; l.style.strokeDashoffset = ""; });
      }, 40);
      return Promise.all([cnt, cnt2, draws]).then(function () { lines.forEach(function (l) { l.setAttribute("class", "tzs-link"); }); });
    });
  }
  function slide(S, g, p) {
    var m = /translate\(([-\d.]+),([-\d.]+)\)/.exec(g.getAttribute("transform") || "translate(0,0)");
    var x0 = +m[1], y0 = +m[2], t0 = performance.now(), dur = S.ms(600);
    return new Promise(function (res) {
      (function f(now) {
        var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        g.setAttribute("transform", "translate(" + (x0 + (p.x - x0) * e) + "," + (y0 + (p.y - y0) * e) + ")");
        if (k < 1 && !S.tok.dead) requestAnimationFrame(f); else res();
      })(t0);
    });
  }

  TZS.define(6, {
    height: "420px", heightMobile: "640px",
    intro: { t: "Кожній парі — свій секретний ключ", d: "У симетричній системі кожні два учасники мають спільний секретний ключ. Додаємо учасників по одному й рахуємо ключі." },
    setup: function (S) {
      var w = S.add('<div class="tzs-spread" style="align-items:center;justify-content:center;gap:24px"></div>');
      var box = S.add('<div style="width:320px;max-width:100%"></div>', w);
      var svg = mk("svg", { viewBox: "0 0 320 320", width: "100%" });
      box.appendChild(svg);
      var edges = mk("g", {}); svg.appendChild(edges);
      var hub = mk("g", { opacity: 0, transform: "translate(" + CX + "," + CY + ")" });
      hub.appendChild(mk("circle", { r: 30, fill: "var(--tz-bg2)", stroke: "var(--tz-ok)", "stroke-width": 2 }));
      var ht = mk("text", { "text-anchor": "middle", y: 5, "font-size": 18 }); ht.textContent = "📒"; hub.appendChild(ht);
      svg.appendChild(hub);
      var nodes = [];
      for (var i = 0; i < 8; i++) {
        var g = mk("g", { transform: "translate(" + CX + "," + CY + ")" });
        g.style.opacity = 0;
        g.appendChild(mk("circle", { r: 18, fill: "var(--tz-bg2)", stroke: "var(--tz-acc)", "stroke-width": 2 }));
        var t = mk("text", { "text-anchor": "middle", y: 5, fill: "var(--tz-text)", "font-weight": 700, "font-size": 13 }); t.textContent = NAMES[i];
        g.appendChild(t);
        var k = mk("text", { "text-anchor": "middle", y: -24, "font-size": 12, opacity: 0, "class": "kp" }); k.textContent = "🔑🗝️";
        g.appendChild(k);
        svg.appendChild(g); nodes.push(g);
      }
      var side = S.add('<div class="tzs-col" style="align-items:stretch;min-width:240px;gap:12px"><span class="tzs-big" id="nl" style="text-align:center">N = 0</span>' +
        '<div class="tzs-node" id="symBox"><small>симетрична схема · N(N−1)/2</small><span class="tzs-big" id="sym">0</span><small>секретних ключів</small></div>' +
        '<div class="tzs-node" id="asymBox" style="opacity:.45"><small>асиметрична схема · 2N</small><span class="tzs-big" id="asym" style="color:var(--tz-ok)">0</span><small>ключів (N пар)</small></div></div>', w);
      return { svg: svg, edges: edges, nodes: nodes, hub: hub, n: 0, sym: S.$("#sym"), asym: S.$("#asym"), nlbl: S.$("#nl") };
    },
    steps: [
      { t: "Двоє учасників — один ключ", d: "Аліса і Боб домовляються про один спільний секретний ключ. Поки що все просто.", run: function (S, c) { return grow(S, c, 2); } },
      { t: "Троє — вже три ключі", d: "Новий учасник потребує окремий ключ з <b>кожним</b> наявним: А–В, Б–В. Інакше хтось зможе читати чужі листи.", run: function (S, c) { return grow(S, c, 3); } },
      { t: "Четверо — шість ключів", d: "Кожен новий вузол додає стільки ключів, скільки учасників уже є в мережі.", run: function (S, c) { return grow(S, c, 4); } },
      { t: "Шестеро — 15 ключів", d: "Кількість зв'язків росте квадратично: N(N−1)/2. Кожен ключ треба згенерувати, таємно доставити, зберігати й колись замінити.", run: function (S, c) { return grow(S, c, 6); } },
      { t: "Восьмеро — 28 ключів", d: "Повний граф із 8 вершин: 28 ребер — 28 секретів, які треба розподілити захищеними каналами.", run: function (S, c) { return grow(S, c, 8); } },
      { t: "Масштаб: 1 000 учасників", d: "Для 100 учасників — 4 950 ключів, для 1 000 — <b>499 500</b>. Розподіл таких обсягів секретних ключів — головна проблема симетричних систем.",
        run: function (S, c) {
          S.text(c.nlbl, "N = 1 000");
          S.cls(S.$("#symBox"), "bad");
          return S.all([S.count(c.sym, 28, 499500, 1600, fmt), S.count(c.asym, 16, 2000, 1600, fmt)]);
        } },
      { t: "Асиметрична схема: пара ключів на учасника", d: "Кожен має власну пару: секретний ключ 🗝️ лишається в нього, відкритий 🔑 публікується в довіднику. Для 1 000 учасників — лише <b>2 000</b> ключів, і жодного секрету не треба передавати.",
        run: function (S, c) {
          S.text(c.nlbl, "N = 1 000");
          S.anim(S.$("#asymBox"), [{ opacity: .45 }, { opacity: 1 }], 400);
          S.cls(S.$("#asymBox"), "ok"); S.cls(S.$("#symBox"), "bad", false);
          return S.anim(c.edges, [{ opacity: 1 }, { opacity: 0 }], 600).then(function () {
            c.hub.style.opacity = 1;
            var ks = Array.prototype.slice.call(c.svg.querySelectorAll(".kp"));
            ks.forEach(function (k) { k.setAttribute("opacity", 1); });
            c.edges.innerHTML = "";
            for (var i = 0; i < 8; i++) { var p = pos(i, 8); c.edges.appendChild(mk("line", { x1: p.x, y1: p.y, x2: CX, y2: CY, "class": "tzs-link ok dash" })); }
            c.edges.style.opacity = 1;
            return S.anim(c.hub, [{ opacity: 0 }, { opacity: 1 }], 500);
          });
        } },
      { t: "На практиці — гібридна схема", d: "Асиметричні алгоритми повільні, тому ними захищено передають лише <b>сеансовий</b> симетричний ключ, а дані шифрують швидким симетричним шифром. Так працюють TLS/SSL.",
        run: function (S, c) { return S.pulse(S.$("#asymBox"), "ok"); } }
    ]
  });
})();
