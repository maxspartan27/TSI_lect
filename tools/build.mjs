/* ============================================================
   Збирання сайту курсу «Технології захисту інформації»
   npm install      — один раз
   npm run build    — після будь-яких правок у лекціях чи assets
   Що робить:
   1. Компілює Tailwind для кожної лекції з tools/tailwind/*.config.cjs
      → assets/lecture/tw/lecture-NN.css (лише ті класи, що є в лекції).
   2. Мініфікує спільні JS/CSS → *.min.js / *.min.css поруч із джерелами.
      Редагуйте ДЖЕРЕЛА (без .min), а потім запускайте збирання.
   3. Оновлює версію офлайн-кешу в sw.js, щоб студенти отримали зміни.
   ============================================================ */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import * as esbuild from "esbuild";
import { extract } from "./extract.mjs";
import { check } from "./check.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const kb = (f) => (statSync(f).size / 1024).toFixed(1) + " КБ";
const pl = (n, a, b, c) => { const x = n % 100, y = n % 10; return n + " " + (x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c); };

/* 1. Tailwind */
const twDir = join(ROOT, "tools/tailwind");
const twBin = require.resolve("tailwindcss/lib/cli.js");
for (const f of readdirSync(twDir).filter((x) => x.endsWith(".config.cjs")).sort()) {
  const num = f.match(/lecture-(\d+)/)[1];
  const out = join(ROOT, `assets/lecture/tw/lecture-${num}.css`);
  execFileSync(process.execPath, [twBin, "-c", join(twDir, f), "-i", join(twDir, "input.css"), "-o", out, "--minify"], { stdio: "pipe" });
  console.log(`tailwind  лекція ${num} → ${kb(out)}`);
}

/* 1б. Вміст лекцій: пошук, тренажер, конспекти */
const ex = extract();
console.log(`content   ${pl(ex.counts.lectures, "лекція", "лекції", "лекцій")} · ${pl(ex.counts.chunks, "фрагмент", "фрагменти", "фрагментів")} пошуку · ${pl(ex.counts.quiz, "питання", "питання", "питань")} · ${pl(ex.counts.cards, "картка", "картки", "карток")}`);
ex.report.forEach((x) => console.log("  ! " + x));

/* 1в. SEO: опис і Open Graph у лекціях, структуровані дані курсу, sitemap */
const site = (() => { try { return JSON.parse(readFileSync(join(ROOT, "tools/site.config.json"), "utf8")); } catch { return {}; } })();
const base = (site.url || "").replace(/\/?$/, "/");
const attr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
let seoN = 0;
for (const L of ex.LECTURES) {
  const f = join(ROOT, L.file);
  let h; try { h = readFileSync(f, "utf8"); } catch { continue; }
  const ttl = `Лекція №${L.num}. ${L.title}`;
  const block = `  <!-- seo:start -->\n  <meta name="description" content="${attr(L.desc)}">\n  <meta property="og:type" content="article">\n  <meta property="og:title" content="${attr(ttl)}">\n  <meta property="og:description" content="${attr(L.desc)}">\n  <meta property="og:locale" content="uk_UA">\n${site.url ? `  <link rel="canonical" href="${attr(base + L.file)}">\n` : ""}  <!-- seo:end -->\n`;
  let out = h.replace(/[ \t]*<!-- seo:start -->[\s\S]*?<!-- seo:end -->\n?/, "");
  if (!/<!-- seo:start -->/.test(h) && /<meta name="description"/.test(out)) { /* опис задано вручну — не чіпаємо */ }
  else { const i = out.indexOf("\n", out.indexOf("<title")) + 1; out = out.slice(0, i) + block + out.slice(i); }
  if (out !== h) { writeFileSync(f, out); seoN++; }
}
const idxPath = join(ROOT, "index.html");
const ld = { "@context": "https://schema.org", "@type": "Course", name: ex.COURSE.title, description: ex.COURSE.subtitle, inLanguage: "uk",
  instructor: { "@type": "Person", name: ex.COURSE.teacher }, provider: { "@type": "Person", name: ex.COURSE.teacher },
  hasPart: ex.LECTURES.map((L) => Object.assign({ "@type": "CreativeWork", name: `Лекція №${L.num}. ${L.title}`, description: L.desc, keywords: L.tags.join(", ") }, site.url ? { url: base + L.file } : {})) };
const idx = readFileSync(idxPath, "utf8");
const ldBlock = `<!-- jsonld:start --><script type="application/ld+json">${JSON.stringify(ld)}</script><!-- jsonld:end -->`;
writeFileSync(idxPath, /<!-- jsonld:start -->/.test(idx) ? idx.replace(/<!-- jsonld:start -->[\s\S]*?<!-- jsonld:end -->/, ldBlock) : idx.replace("</head>", "  " + ldBlock + "\n</head>"));
if (site.url) {
  const urls = [""].concat(ex.LECTURES.map((L) => L.file));
  const sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => `  <url><loc>${attr(base + u)}</loc><lastmod>${statSync(join(ROOT, u || "index.html")).mtime.toISOString().slice(0, 10)}</lastmod></url>`).join("\n") + "\n</urlset>\n";
  writeFileSync(join(ROOT, "sitemap.xml"), sm);
  writeFileSync(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${base}sitemap.xml\n`);
  console.log(`seo       оновлено: ${pl(seoN, "лекція", "лекції", "лекцій")} · sitemap.xml (${urls.length} адрес) · robots.txt`);
} else console.log(`seo       оновлено: ${pl(seoN, "лекція", "лекції", "лекцій")} · для sitemap.xml вкажіть адресу сайту в tools/site.config.json`);

/* 2. Мініфікація */
const assets = [
  "assets/css/style.css",
  "assets/js/data.js", "assets/js/fx.js", "assets/js/app.js", "assets/js/lecture-kit.js",
  "assets/js/search.js", "assets/js/trainer.js", "assets/js/conspect.js", "assets/js/quests.js", "assets/js/map.js", "assets/js/glossary.js", "assets/js/cert.js", "assets/js/tour.js",
  "assets/lecture/fx.css", "assets/lecture/fx.js",
  "assets/lecture/scenes.css", "assets/lecture/scenes.js",
  "assets/lecture/reader.css", "assets/lecture/reader.js", "assets/lecture/studio.css", "assets/lecture/studio.js",
  "assets/lecture/crypto.js",
  ...readdirSync(join(ROOT, "assets/lecture/scenes")).filter((x) => /^lecture-\d+\.js$/.test(x)).map((x) => "assets/lecture/scenes/" + x)
];
for (const rel of assets) {
  const src = join(ROOT, rel);
  const out = src.replace(/\.(js|css)$/, ".min.$1");
  const isCss = rel.endsWith(".css");
  const r = await esbuild.transform(readFileSync(src, "utf8"), {
    loader: isCss ? "css" : "js", minify: true, target: isCss ? ["chrome100", "firefox100", "safari15"] : "es2020", charset: "utf8", legalComments: "none"
  });
  writeFileSync(out, r.code);
  console.log(`min       ${rel} ${kb(src)} → ${kb(out)}`);
}

/* 3. Перевірка лекцій */
const chk = check({ quiet: true });
chk.errors.forEach((x) => console.log("  ✗ " + x));
chk.warns.forEach((x) => console.log("  ⚠ " + x));
console.log(`check     помилок ${chk.errors.length}, попереджень ${chk.warns.length} (деталі: npm run check)`);

/* 4. Версія офлайн-кешу */
const swPath = join(ROOT, "sw.js");
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
writeFileSync(swPath, readFileSync(swPath, "utf8").replace(/const VERSION = "[^"]+";/, `const VERSION = "tzi-${stamp}";`));
console.log("sw.js     версія кешу tzi-" + stamp);
