/* ==========================================================================
   Картка прогресу (PNG) і сертифікати (PNG / друк) — модуль оболонки
   • Сертифікат курсу: усі лекції + фінальний бос (іспит курсу 82+ балів).
     Золотий «з відзнакою» — від 90 балів, срібний — від 82.
     Два стилі: «Класичний» (папір) і «Нічний» (неон). Номер, досягнення,
     колекція шифрів, лавровий вінок. До відкриття — зразок із водяним знаком.
   • Сертифікати модулів: за кожен пройдений розділ кампанії.
   Усе малюється в браузері з прогресу студента в цьому браузері.
   ========================================================================== */
(window.TZI_PLUGINS = window.TZI_PLUGINS || []).push(function (api) {
  "use strict";
  var $ = api.$, esc = api.esc, S = api.state, plural = api.plural;
  var HEAD = "'Space Grotesk', Inter, system-ui, sans-serif", BODY = "Inter, system-ui, sans-serif";

  function name() { return (api.store.get("tzi.name", "") || "").trim(); }
  function style() { return api.store.get("tzi.certStyle", "classic") === "night" ? "night" : "classic"; }
  function ects(p) { return p >= 90 ? "A" : p >= 82 ? "B" : p >= 74 ? "C" : p >= 64 ? "D" : p >= 60 ? "E" : "FX"; }
  function fmtDate(ts) { return new Date(ts || Date.now()).toLocaleDateString("uk-UA", { day: "numeric", month: "long", year: "numeric" }); }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function code(str) { var A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", h = hash(str), h2 = hash(str + "·"), out = ""; for (var i = 0; i < 8; i++) { var v = i < 4 ? h >>> (i * 8) : h2 >>> ((i - 4) * 8); out += A[v % 32]; } return out.slice(0, 4) + "-" + out.slice(4); }

  function data() {
    var Q = api.Q, I = Q ? Q.info() : { level: 1, xp: 0, rank: { t: "Новачок", em: "🌱" }, pct: 0 }, done = Q ? Q.done() : {};
    var qz = Object.keys(S.quiz).map(function (k) { return S.quiz[k]; }).filter(function (q) { return q && q.best != null && q.total; });
    var avg = qz.length ? Math.round(qz.reduce(function (s, q) { return s + q.best / q.total; }, 0) / qz.length * 100) : 0;
    var secs = Object.keys(S.time).reduce(function (s, k) { return s + S.time[k]; }, 0);
    var finals = api.getJSON("tzi.exams", []).filter(function (x) { return (x.s === "all" || x.label === "Весь курс") && x.mode === "exam" && x.t >= 30; });
    var best = finals.reduce(function (m, x) { return Math.max(m, Math.round(x.c / x.t * 100)); }, 0);
    var coll = Q ? Q.collection() : { have: [], total: 0 };
    var ach = api.achievements ? api.achievements().filter(function (a) { return a.on; }) : [];
    var mods = api.MODULES.map(function (m) { var ls = api.LECTURES.filter(function (l) { return l.module === m.id; }); return { m: m, d: ls.filter(function (l) { return S.read.has(l.num); }).length, t: ls.length }; });
    return { I: I, xp: I.xp, level: I.level, rank: I.rank.t, rankEm: I.rank.em, pct: I.pct / 100, read: S.read.size, total: api.LECTURES.length, avg: avg, nq: qz.length,
      quests: Object.keys(done).filter(function (k) { return /^[dw]:/.test(k); }).length, streak: api.streak(), hours: secs / 3600, best: best, fin: !!done.fin, finAt: done.fin || 0,
      done: done, coll: coll, ach: ach, mods: mods, chapters: Q ? Q.chapters() : [] };
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fitText(c, t, max, size, weight, font) { var s = size; do { c.font = weight + " " + s + "px " + font; s -= 2; } while (c.measureText(t).width > max && s > 14); }
  function shield(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.strokeStyle = col; c.lineWidth = 2; c.lineCap = c.lineJoin = "round"; c.stroke(new Path2D("M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z")); c.stroke(new Path2D("M9 12l2 2 4-4")); c.restore(); }
  function hours(D) { return D.hours >= 1 ? [D.hours.toFixed(1).replace(".", ","), "год навчання"] : [String(Math.round(D.hours * 60)), "хв навчання"]; }

  /* ---------- Лавровий вінок ---------- */
  function laurel(c, cx, cy, R, col) {
    c.save(); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 3;
    [-1, 1].forEach(function (side) {
      c.beginPath(); c.arc(cx, cy, R, Math.PI / 2 + side * 0.25, Math.PI / 2 + side * 2.45, side < 0); c.stroke();
      for (var i = 0; i < 9; i++) {
        var a = Math.PI / 2 + side * (0.42 + i * 0.24), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
        c.save(); c.translate(x, y); c.rotate(a + side * 0.9 + (side < 0 ? Math.PI : 0));
        c.beginPath(); c.ellipse(0, -11, 6, 15, 0, 0, Math.PI * 2); c.fill(); c.restore();
      }
    });
    c.restore();
  }

  /* ---------- Картка прогресу 1200×630 ---------- */
  function drawCard(cv) {
    var D = data(), c = cv.getContext("2d"), W = 1200, H = 630; cv.width = W; cv.height = H;
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#0b1220"); g.addColorStop(1, "#1a1036"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    [[180, 80, 380, "rgba(34,211,238,.22)"], [1080, 560, 420, "rgba(139,92,246,.26)"]].forEach(function (b) { var r = c.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]); r.addColorStop(0, b[3]); r.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = r; c.fillRect(0, 0, W, H); });
    c.fillStyle = "rgba(148,163,209,.12)"; for (var x = 20; x < W; x += 30) for (var y = 20; y < H; y += 30) c.fillRect(x, y, 1.5, 1.5);
    var lg = c.createLinearGradient(56, 48, 112, 104); lg.addColorStop(0, "#22d3ee"); lg.addColorStop(1, "#8b5cf6"); c.fillStyle = lg; rr(c, 56, 48, 56, 56, 16); c.fill(); shield(c, 68, 60, 32, "#04121a");
    c.textBaseline = "alphabetic"; c.fillStyle = "#e8eefc"; c.font = "700 26px " + HEAD; c.fillText(api.COURSE.title, 130, 74);
    c.fillStyle = "#92a0c3"; c.font = "500 17px " + BODY; c.fillText("Інтерактивний курс · викладач " + api.COURSE.teacher, 130, 99);
    c.fillStyle = "#92a0c3"; c.font = "600 16px " + BODY; c.fillText("КАРТКА ПРОГРЕСУ", 56, 178);
    c.fillStyle = "#ffffff"; fitText(c, name() || "Студент курсу", 700, 58, "800", HEAD); c.fillText(name() || "Студент курсу", 56, 240);
    c.fillStyle = "#22d3ee"; c.font = "700 24px " + HEAD; c.fillText(D.rankEm + " " + D.rank + " · рівень " + D.level, 56, 284);
    var cx = 1010, cy = 200, R = 104;
    c.lineWidth = 16; c.strokeStyle = "rgba(148,163,209,.18)"; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
    var rg = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R); rg.addColorStop(0, "#22d3ee"); rg.addColorStop(1, "#8b5cf6");
    c.strokeStyle = rg; c.lineCap = "round"; c.beginPath(); c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, D.pct)); c.stroke();
    c.textAlign = "center"; c.fillStyle = "#fff"; c.font = "800 78px " + HEAD; c.fillText(String(D.level), cx, cy + 22);
    c.fillStyle = "#92a0c3"; c.font = "600 15px " + BODY; c.fillText("РІВЕНЬ · " + D.xp + " XP", cx, cy + 52); c.textAlign = "left";
    var hr = hours(D), st = [[D.read + "/" + D.total, "лекцій переглянуто"], [D.nq ? D.avg + "%" : "—", "середній бал тестів"], [String(D.quests), "квестів виконано"], [D.coll.have.length + "/" + D.coll.total, "колекція шифрів"], [hr[0], hr[1]]];
    st.forEach(function (s, i) {
      var x = 56 + i * 220, y = 330; c.fillStyle = "rgba(18,28,54,.78)"; rr(c, x, y, 204, 100, 18); c.fill(); c.strokeStyle = "rgba(148,163,209,.22)"; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = "#22d3ee"; c.font = "800 34px " + HEAD; c.fillText(s[0], x + 20, y + 50); c.fillStyle = "#92a0c3"; c.font = "500 15px " + BODY; c.fillText(s[1], x + 20, y + 78);
    });
    var cols = ["#22d3ee", "#a78bfa", "#34d399", "#fbbf24"];
    D.mods.forEach(function (m, i) {
      var x = 56 + (i % 2) * 550, y = 470 + Math.floor(i / 2) * 44, w = 400;
      c.fillStyle = "#e8eefc"; c.font = "600 15px " + BODY; c.fillText((m.m.icon || "") + " Модуль " + m.m.id, x, y);
      c.fillStyle = "rgba(148,163,209,.18)"; rr(c, x + 120, y - 12, w - 60, 12, 6); c.fill();
      if (m.d) { c.fillStyle = cols[i % 4]; rr(c, x + 120, y - 12, Math.max(12, (w - 60) * m.d / m.t), 12, 6); c.fill(); }
      c.fillStyle = "#92a0c3"; c.font = "600 14px " + BODY; c.fillText(m.d + "/" + m.t, x + w + 72, y);
    });
    // досягнення
    c.font = "26px " + BODY; D.ach.slice(0, 16).forEach(function (a, i) { c.fillText(a.em, 56 + i * 38, 582); });
    c.textAlign = "right"; c.fillStyle = "#5f6d92"; c.font = "500 14px " + BODY; c.fillText("Станом на " + fmtDate() + " · згенеровано сайтом курсу", W - 56, 600); c.textAlign = "left";
  }

  /* ---------- Сертифікат A4 альбомна 1754×1240 ---------- */
  function drawCert(cv, o) {
    o = o || {};
    var D = data(), c = cv.getContext("2d"), W = 1754, H = 1240, night = (o.style || style()) === "night", mod = o.module;
    var best = mod ? mod.best : D.best, gold = !mod && (best >= 90 || !!o.sample);
    var bestTxt = o.sample && !mod && best < 82 ? "__" : String(best), bestWord = o.sample && !mod && best < 82 ? "балів" : plural(best, "бал", "бали", "балів"), ectsTxt = o.sample && !mod && best < 82 ? "A" : ects(best);
    cv.width = W; cv.height = H;
    var P = night ? { bg1: "#070b18", bg2: "#140b2e", ink: "#f1f5f9", sub: "#a5b1d1", faint: "#5f6d92", line: gold ? "#facc15" : "#22d3ee", acc1: "#22d3ee", acc2: "#a855f7", orn: "rgba(34,211,238,.10)" }
                  : { bg1: "#fbf8f1", bg2: "#f3ecdc", ink: "#0f172a", sub: "#4b5563", faint: "#9ca3af", line: gold ? "#b8860b" : "#8a94a6", acc1: "#0e7490", acc2: "#6d28d9", orn: "rgba(30,58,138,.07)" };
    var bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, P.bg1); bg.addColorStop(1, P.bg2); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    if (night) { [[260, 200, 600, "rgba(34,211,238,.16)"], [1500, 1050, 700, "rgba(168,85,247,.2)"]].forEach(function (b) { var r = c.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]); r.addColorStop(0, b[3]); r.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = r; c.fillRect(0, 0, W, H); }); }
    c.save(); c.strokeStyle = P.orn; c.lineWidth = 1.2; for (var k = 0; k < 40; k++) { c.beginPath(); c.ellipse(W / 2, H / 2 + 20, 640, 310, k * Math.PI / 40, 0, Math.PI * 2); c.stroke(); } c.restore();
    var gb = c.createLinearGradient(0, 0, W, H);
    if (gold) { gb.addColorStop(0, "#8a6d1d"); gb.addColorStop(0.3, "#f6d365"); gb.addColorStop(0.55, "#b8860b"); gb.addColorStop(0.8, "#fde68a"); gb.addColorStop(1, "#8a6d1d"); }
    else { gb.addColorStop(0, P.acc1); gb.addColorStop(0.5, P.acc2); gb.addColorStop(1, P.acc1); }
    c.strokeStyle = gb; c.lineWidth = 16; c.strokeRect(44, 44, W - 88, H - 88);
    c.lineWidth = 2; c.strokeStyle = P.line; c.strokeRect(78, 78, W - 156, H - 156);
    [[78, 78], [W - 78, 78], [78, H - 78], [W - 78, H - 78]].forEach(function (p) { c.save(); c.translate(p[0], p[1]); c.rotate(Math.PI / 4); c.fillStyle = P.line; c.fillRect(-9, -9, 18, 18); c.restore(); });
    c.textAlign = "center"; c.textBaseline = "alphabetic";
    var lg = c.createLinearGradient(W / 2 - 46, 118, W / 2 + 46, 210); lg.addColorStop(0, P.acc1); lg.addColorStop(1, P.acc2); c.fillStyle = lg; rr(c, W / 2 - 46, 118, 92, 92, 26); c.fill(); shield(c, W / 2 - 28, 136, 56, "#ffffff");
    c.fillStyle = P.sub; c.font = "600 24px " + BODY; c.fillText(api.COURSE.title.toUpperCase() + (mod ? " · МОДУЛЬ " + mod.m.id : ""), W / 2, 266);
    var title = mod ? "СЕРТИФІКАТ МОДУЛЯ" : "СЕРТИФІКАТ";
    if (gold) { var tg = c.createLinearGradient(W / 2 - 400, 300, W / 2 + 400, 400); tg.addColorStop(0, "#8a6d1d"); tg.addColorStop(0.5, night ? "#fde68a" : "#c9971c"); tg.addColorStop(1, "#8a6d1d"); c.fillStyle = tg; } else c.fillStyle = P.ink;
    fitText(c, title, 1200, mod ? 92 : 112, "800", HEAD); c.fillText(title, W / 2, 392);
    c.fillStyle = P.sub; c.font = "500 29px " + BODY; c.fillText(mod ? "про проходження модуля «" + mod.m.title + "»" : gold ? "з відзнакою — про проходження інтерактивного курсу" : "про проходження інтерактивного курсу", W / 2, 448);
    c.fillStyle = P.sub; c.font = "500 27px " + BODY; c.fillText("засвідчує, що", W / 2, 536);
    var nm = name() || "Студент курсу"; c.fillStyle = P.ink; fitText(c, nm, 1300, 88, "800", HEAD); c.fillText(nm, W / 2, 640);
    c.strokeStyle = P.line; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2 - 520, 672); c.lineTo(W / 2 + 520, 672); c.stroke();
    c.fillStyle = P.sub; c.font = "500 28px " + BODY;
    if (mod) {
      c.fillText("переглянув(-ла) всі " + mod.L + " " + plural(mod.L, "лекцію", "лекції", "лекцій") + " модуля, пройшов(-ла) самоперевірки й картки", W / 2, 736);
      c.fillText("та переміг(-ла) боса розділу кампанії — тест модуля на " + best + " " + plural(best, "бал", "бали", "балів") + " (ECTS " + ects(best) + ")", W / 2, 782);
    } else {
      c.fillText("опрацював(-ла) усі " + D.total + " " + plural(D.total, "лекцію", "лекції", "лекцій") + " курсу «" + api.COURSE.title + "»", W / 2, 736);
      c.fillText("і склав(-ла) підсумковий іспит на " + bestTxt + " " + bestWord + " (ECTS " + ectsTxt + ")", W / 2, 782);
    }
    // показники
    var hr = hours(D), st = [[String(D.level), "рівень"], [String(D.xp), "XP"], [D.nq ? D.avg + "%" : "—", "тести лекцій"], [D.coll.have.length + "/" + D.coll.total, "колекція шифрів"], [hr[0], hr[1]]];
    st.forEach(function (s, i) { var x = W / 2 - 150 + (i - 2) * 200; c.fillStyle = P.acc1; c.font = "800 42px " + HEAD; c.fillText(s[0], x, 880); c.fillStyle = P.sub; c.font = "500 20px " + BODY; c.fillText(s[1], x, 910); });
    // досягнення
    var ach = D.ach.slice(0, 14);
    if (ach.length) { var ax = W / 2 - 150 - (ach.length - 1) * 27; ach.forEach(function (a, i) { c.fillStyle = night ? "rgba(255,255,255,.06)" : "rgba(15,23,42,.05)"; c.beginPath(); c.arc(ax + i * 54, 970, 23, 0, Math.PI * 2); c.fill(); c.font = "24px " + BODY; c.fillStyle = P.ink; c.fillText(a.em, ax + i * 54, 979); }); }
    // печатка з вінком
    var sx = W - 268, sy = H - 262, sealCol = gold ? (night ? "#facc15" : "#b8860b") : (night ? "#a855f7" : "rgba(109,40,217,.8)");
    laurel(c, sx, sy, 118, gold ? (night ? "rgba(250,204,21,.75)" : "rgba(184,134,11,.75)") : (night ? "rgba(34,211,238,.6)" : "rgba(14,116,144,.55)"));
    c.save(); c.translate(sx, sy); c.rotate(-0.12);
    c.strokeStyle = sealCol; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 92, 0, Math.PI * 2); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 78, 0, Math.PI * 2); c.stroke();
    c.fillStyle = sealCol; c.font = "800 22px " + HEAD; c.fillText(gold ? "ЗОЛОТИЙ" : mod ? "МОДУЛЬ " + mod.m.id : "СРІБНИЙ", 0, -18);
    c.font = "800 40px " + HEAD; c.fillText(mod ? (mod.m.icon || "★") : ectsTxt, 0, 26); c.font = "700 16px " + BODY; c.fillText("ТЗІ · " + new Date().getFullYear(), 0, 54);
    c.restore();
    // реквізити
    var stamp = mod ? (mod.at || Date.now()) : (D.finAt || Date.now());
    var id = "ТЗІ-" + new Date(stamp).getFullYear() + "-" + (mod ? "M" + mod.m.id + "-" : "") + code(nm + "|" + best + "|" + stamp + (mod ? "|m" + mod.m.id : ""));
    c.textAlign = "left"; c.fillStyle = P.ink; c.font = "600 23px " + BODY; c.fillText("Курс викладача: " + api.COURSE.teacher, 140, H - 176);
    c.fillStyle = P.sub; c.font = "500 21px " + BODY; c.fillText("Дата: " + fmtDate(stamp) + "   ·   № " + id, 140, H - 140);
    if (o.sample) {
      c.save(); c.translate(W / 2, H / 2); c.rotate(-0.32); c.textAlign = "center";
      c.fillStyle = night ? "rgba(248,113,113,.22)" : "rgba(220,38,38,.16)"; c.font = "900 260px " + HEAD; c.fillText("ЗРАЗОК", 0, 90);
      c.restore();
    }
  }

  function save(cv, file) {
    cv.toBlob(function (b) {
      var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = file; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
      api.toast("Зображення збережено", file, { emoji: "🖼️", kind: "ok" });
    }, "image/png");
  }
  function share(cv, file) {
    cv.toBlob(function (b) {
      var f = new File([b], file, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: api.COURSE.title }).catch(function () {});
      else if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ "image/png": b })]).then(function () { api.toast("Скопійовано в буфер", "Вставте зображення в повідомлення", { emoji: "📋", kind: "ok" }); }, function () { save(cv, file); });
      else save(cv, file);
    }, "image/png");
  }
  function printImg(cv) {
    var url = cv.toDataURL("image/png"), w = window.open("", "_blank");
    if (!w) { save(cv, "sertyfikat-tzi.png"); return; }
    w.document.write('<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>Сертифікат</title><style>@page{size:A4 landscape;margin:0}html,body{margin:0;height:100%}img{width:100%;height:100%;object-fit:contain;display:block}</style></head><body><img src="' + url + '" onload="setTimeout(function(){print()},200)"></body></html>');
    w.document.close();
  }

  function modCerts(D) {
    return D.chapters.map(function (ch) {
      var ex = api.getJSON("tzi.exams", []).filter(function (x) { return x.s === "m" + ch.m.id || x.label === "Модуль " + ch.m.id; }).filter(function (x) { return x.t >= 10; });
      var best = ex.reduce(function (m, x) { return Math.max(m, Math.round(x.c / x.t * 100)); }, 0);
      return { m: ch.m, ok: ch.all, pct: ch.pct, best: best, L: api.LECTURES.filter(function (l) { return l.module === ch.m.id; }).length, at: D.done["ch:m" + ch.m.id] };
    });
  }

  /* ---------- Панель у «Моєму прогресі» ---------- */
  api.onStats(function (host) {
    var D = data(), unlocked = D.read >= D.total && D.fin, mods = modCerts(D), gold = D.best >= 90;
    var el = document.createElement("article"); el.className = "panel wide reveal cert-panel";
    el.innerHTML = '<div class="panel-head"><h3>' + api.icon("award") + 'Картка прогресу та сертифікати</h3><div class="chips" id="certStyle"><button class="chip" data-v="classic" aria-selected="' + (style() === "classic") + '">📜 Класичний</button><button class="chip" data-v="night" aria-selected="' + (style() === "night") + '">🌌 Нічний</button></div></div>' +
      '<div class="cert-grid"><div class="cert-side"><label class="cert-name"><span class="tzl">Ваше ім\'я на картці й сертифікатах</span><input id="certName" type="text" maxlength="60" placeholder="Ім\'я та прізвище" value="' + esc(name()) + '" autocomplete="name"></label>' +
      '<div class="cert-btns"><button class="btn primary" id="cardPng">' + api.icon("image") + 'Картка прогресу PNG</button><button class="btn" id="cardShare">' + api.icon("ext") + "Поділитися</button></div>" +
      '<div class="cert-req ' + (unlocked ? "ok" + (gold ? " gold" : "") : "") + '"><b>' + (unlocked ? (gold ? "🥇 Золотий сертифікат з відзнакою!" : "🥈 Сертифікат курсу відкрито!") : "🔒 Сертифікат курсу") + "</b>" +
        '<ul><li class="' + (D.read >= D.total ? "done" : "") + '">Переглянути всі лекції — ' + D.read + " / " + D.total + '</li><li class="' + (D.fin ? "done" : "") + '">Фінальний бос: іспит курсу від 30 питань на 82+ балів' + (D.best ? " (найкраще: " + D.best + ")" : "") + '</li><li class="' + (gold ? "done" : "") + '">Для золотого — 90+ балів</li></ul>' +
        (unlocked ? '<div class="cert-btns"><button class="btn primary" id="certPng">' + api.icon("down") + 'Сертифікат PNG</button><button class="btn" id="certPrint">' + api.icon("print") + "Друк / PDF</button></div>" : '<a class="btn small" href="#/quests">До кампанії →</a>') + "</div>" +
      '<div class="cert-mods"><b>Сертифікати модулів</b>' + mods.map(function (m, i) { return '<div class="cm' + (m.ok ? " ok" : "") + '"><em>' + (m.m.icon || "") + "</em><span><b>Модуль " + m.m.id + "</b><small>" + (m.ok ? "відкрито · тест " + m.best + " балів" : "розділ кампанії " + m.pct + "%") + "</small></span>" + (m.ok ? '<button class="btn small" data-mod="' + i + '">' + api.icon("down") + "PNG</button>" : "<i>🔒</i>") + "</div>"; }).join("") + "</div></div>" +
      '<div class="cert-prev"><canvas id="cardCv" aria-label="Попередній перегляд картки прогресу"></canvas><div class="cert-wrap' + (unlocked ? "" : " sample") + '"><canvas id="certCv" aria-label="' + (unlocked ? "Сертифікат" : "Зразок сертифіката") + '"></canvas>' + (unlocked ? "" : '<span class="cert-badge">Так виглядатиме ваш сертифікат</span>') + "</div></div></div>";
    host.appendChild(el);
    var paint = function () { drawCard($("cardCv")); drawCert($("certCv"), { sample: !unlocked }); };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(paint);
    $("certName").addEventListener("input", api.debounce(function (e) { api.store.set("tzi.name", e.target.value.trim()); paint(); }, 250));
    $("certStyle").addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (!b) return; api.store.set("tzi.certStyle", b.dataset.v); $("certStyle").querySelectorAll("[data-v]").forEach(function (x) { x.setAttribute("aria-selected", String(x === b)); }); paint(); });
    $("cardPng").addEventListener("click", function () { save($("cardCv"), "tzi-progress-" + api.today() + ".png"); api.emit("share", { kind: "card" }); });
    $("cardShare").addEventListener("click", function () { share($("cardCv"), "tzi-progress-" + api.today() + ".png"); api.emit("share", { kind: "card" }); });
    if ($("certPng")) $("certPng").addEventListener("click", function () { save($("certCv"), "sertyfikat-tzi.png"); });
    if ($("certPrint")) $("certPrint").addEventListener("click", function () { printImg($("certCv")); });
    el.querySelectorAll("[data-mod]").forEach(function (b) { b.addEventListener("click", function () { var m = mods[+b.dataset.mod], cv = document.createElement("canvas"); drawCert(cv, { module: m }); save(cv, "sertyfikat-modul-" + m.m.id + ".png"); }); });
  });
  api.addCommands(function () { return [{ g: "Мій прогрес", ic: "award", t: "Картка прогресу та сертифікати", s: "PNG для друку чи соцмереж, сертифікати модулів", run: function () { location.hash = "#/stats"; setTimeout(function () { var p = document.querySelector(".cert-panel"); if (p) p.scrollIntoView({ behavior: "smooth", block: "start" }); }, 500); } }]; });
  window.__tziCert = { drawCert: drawCert, drawCard: drawCard }; // для перевірки й попереднього перегляду
});
