#!/usr/bin/env node
// Quality gates for the 11-language build of the frontend-portfolio site.
// Usage:  node gates.mjs [rootDir]        (rootDir defaults to '.')
// Exit 0 = every gate passed, 1 = at least one failure.
// No dependencies. Reads only local files.

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.argv[2] || ".";
const BASE = "https://gshehata-dev.github.io/frontend-portfolio/";
const LANGS = ["en", "ar", "es", "pt", "fr", "it", "de", "hi", "zh", "ja", "ko"];
// Pages are discovered from disk, never hardcoded: a new page cannot escape the gates.
const pageOf = (f) => {
  const base = f.replace(/\.html$/, "");
  const m = base.match(/^(.*)\.([a-z]{2})$/);
  return m && LANGS.includes(m[2]) ? m[1] : base;
};
const PAGES = [...new Set(readdirSync(ROOT).filter((f) => f.endsWith(".html")).map(pageOf))].sort();
const LANG_NAMES = { en:"English", ar:"العربية", es:"Español", pt:"Português", fr:"Français", it:"Italiano", de:"Deutsch", hi:"हिन्दी", zh:"中文", ja:"日本語", ko:"한국어" };

const fileFor = (page, code) => code === "en" ? `${page}.html` : `${page}.${code}.html`;

const GATES = ["exists", "structure", "lang", "hreflang", "switcher", "untranslated", "forbidden", "assets"];

const fails = [];
const fail = (gate, file, msg) => fails.push(`[${gate}] ${file}: ${msg}`);

// ---------- helpers ----------
const read = (f) => existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), "utf8") : null;

function bodyOf(html) {
  const m = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  return m ? m[1] : html;
}
function stripLangBlock(html) {
  return html.replace(/<nav[^>]*class="[^"]*\blang\b[^"]*"[\s\S]*?<\/nav>/i, "<!--LANG-->");
}
function stripHeadLinks(html) {
  return html.replace(/<link\b[^>]*>/gi, "");
}
function stripNoise(html) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
}
function signature(html) {
  const body = bodyOf(stripHeadLinks(stripLangBlock(stripNoise(html))));
  const out = [];
  const re = /<([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;
  let m;
  while ((m = re.exec(body))) {
    const tag = m[1].toLowerCase();
    if (tag === "br" || tag === "path" || tag === "svg" || tag === "circle" || tag === "line") continue;
    const cls = (m[2].match(/class="([^"]*)"/) || [,""])[1].trim();
    out.push(cls ? `${tag}.${cls}` : tag);
  }
  return out;
}
function textNodes(html) {
  const body = bodyOf(stripLangBlock(stripNoise(html)));
  return body.split(/<[^>]+>/).map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean);
}
function attrs(html, re) { const out = []; let m; while ((m = re.exec(html))) out.push(m); return out; }

const ALLOW = [/northstar advisory/gi, /mira vale/gi, /levelup arena/gi, /levelup/gi, /gerges shehata/gi,
  /html5?/gi, /css3?/gi, /javascript/gi, /figma/gi, /github/gi, /chrome devtools/gi, /flexbox/gi, /css grid/gi,
  /gs/gi, /concept project/gi, /self-initiated/gi];

function translatedEnough(str) {
  let s = str;
  for (const re of ALLOW) s = s.replace(re, " ");
  return (s.match(/[A-Za-z]/g) || []).length < 12;
}

// ---------- gate 1: files exist ----------
for (const page of PAGES) for (const code of LANGS) {
  const f = fileFor(page, code);
  if (!read(f)) fail("exists", f, "missing file");
}

// ---------- gate 2: structure matches English ----------
for (const page of PAGES) {
  const en = read(fileFor(page, "en"));
  if (!en) continue;
  const sigEn = signature(en);
  for (const code of LANGS) {
    if (code === "en") continue;
    const html = read(fileFor(page, code));
    if (!html) continue;
    const sig = signature(html);
    if (sig.length !== sigEn.length) {
      fail("structure", fileFor(page, code), `tag count ${sig.length} vs English ${sigEn.length}`);
      continue;
    }
    const diff = sig.findIndex((t, i) => t !== sigEn[i]);
    if (diff !== -1) fail("structure", fileFor(page, code), `first difference at tag ${diff + 1}: "${sig[diff]}" vs English "${sigEn[diff]}"`);
  }
}

// ---------- gate 3: lang / dir ----------
for (const page of PAGES) for (const code of LANGS) {
  const f = fileFor(page, code);
  const html = read(f); if (!html) continue;
  const tag = (html.match(/<html[^>]*>/i) || [""])[0];
  const lang = (tag.match(/lang="([^"]*)"/) || [,""])[1];
  const dir = (tag.match(/dir="([^"]*)"/) || [,""])[1];
  if (lang !== code) fail("lang", f, `<html lang="${lang}"> should be "${code}"`);
  if (code === "ar" && dir !== "rtl") fail("lang", f, `Arabic file must have dir="rtl"`);
  if (code !== "ar" && dir === "rtl") fail("lang", f, `non-Arabic file has dir="rtl"`);
}

// ---------- gate 4: hreflang ----------
for (const page of PAGES) {
  const expected = LANGS.map(c => `${BASE}${fileFor(page, c)}`);
  for (const code of LANGS) {
    const f = fileFor(page, code);
    const html = read(f); if (!html) continue;
    const links = attrs(html, /<link[^>]*rel="alternate"[^>]*>/gi).map(m => m[0]);
    const map = {};
    for (const l of links) {
      const h = (l.match(/hreflang="([^"]*)"/i) || [,""])[1];
      const href = (l.match(/href="([^"]*)"/i) || [,""])[1];
      if (h) map[h] = href;
    }
    for (const c of LANGS) if (!map[c]) fail("hreflang", f, `missing hreflang="${c}"`);
    if (!map["x-default"]) fail("hreflang", f, `missing hreflang="x-default"`);
    for (const c of LANGS) {
      const want = `${BASE}${fileFor(page, c)}`;
      if (map[c] && map[c] !== want) fail("hreflang", f, `hreflang="${c}" points to ${map[c]}, expected ${want}`);
    }
    if (map["x-default"] && map["x-default"] !== `${BASE}${fileFor(page, "en")}`) fail("hreflang", f, `x-default must point to the English page`);
  }
}

// ---------- gate 5: language switcher ----------
for (const page of PAGES) for (const code of LANGS) {
  const f = fileFor(page, code);
  const html = read(f); if (!html) continue;
  const block = (html.match(/<nav[^>]*class="[^"]*\blang\b[^"]*"[\s\S]*?<\/nav>/i) || [""])[0];
  if (!block) { fail("switcher", f, "no language switcher nav.lang"); continue; }
  const links = attrs(block, /<a\b[^>]*>/gi).map(m => m[0]);
  if (links.length !== LANGS.length - 1) fail("switcher", f, `${links.length} language links, expected ${LANGS.length - 1}`);
  if (!/aria-current="true"/.test(block)) fail("switcher", f, "current language not marked aria-current");
  for (const c of LANGS) {
    if (c === code) continue;
    const want = fileFor(page, c);
    if (!links.some(l => l.includes(`href="${want}"`))) fail("switcher", f, `no link to ${want}`);
  }
}

// ---------- gate 6: untranslated text ----------
for (const page of PAGES) {
  const en = read(fileFor(page, "en")); if (!en) continue;
  const enTexts = new Set(textNodes(en).filter(t => t.length > 25));
  for (const code of LANGS) {
    if (code === "en") continue;
    const html = read(fileFor(page, code)); if (!html) continue;
    for (const t of textNodes(html)) {
      if (t.length > 25 && enTexts.has(t) && !translatedEnough(t)) {
        fail("untranslated", fileFor(page, code), `English text left in place: "${t.slice(0, 60)}…"`);
      }
    }
  }
}

// ---------- gate 7: forbidden content ----------
// Terms that must never appear on a page are kept out of this public repo.
// Put one per line in `.gates.local` (gitignored) or pipe-separated in
// GATE_FORBIDDEN, so the guard works without publishing what it guards.
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LOCAL_TERMS = (() => {
  const fromEnv = (process.env.GATE_FORBIDDEN || "").split("|").map((s) => s.trim()).filter(Boolean);
  const localFile = join(ROOT, ".gates.local");
  const fromFile = existsSync(localFile)
    ? readFileSync(localFile, "utf8").split("\n").map((s) => s.trim()).filter(Boolean)
    : [];
  return [...new Set([...fromEnv, ...fromFile])];
})();

// Fallback terms live in the code so a clean clone still guards, stored as char
// codes so the public repo never contains them as readable words.
const decodeTerm = (codes) => String.fromCharCode(...codes);
const FALLBACK_TERMS = [decodeTerm([122, 97, 121, 114, 111])];
const TERMS = [...new Set([...FALLBACK_TERMS, ...LOCAL_TERMS])];
// Fail closed: a guard that checks nothing must never report PASS.
if (TERMS.length === 0) {
  console.error("gate 7: no forbidden terms configured (.gates.local missing and GATE_FORBIDDEN empty)");
  process.exit(1);
}

const FORBIDDEN = [
  ...TERMS.map((t) => [new RegExp(escapeRe(t), "i"), "forbidden term"]),
  [/youtube\.com\/@/i, "channel link"],
  [/t\.me\//i, "telegram link"],
  [/wa\.me\//i, "whatsapp link"],
  [/instagram\.com\//i, "instagram link"],
  [/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i, "email address"],
  [/(\+?\d[\d\s().-]{9,}\d)/, "phone-like number"],
];
for (const page of PAGES) for (const code of LANGS) {
  const f = fileFor(page, code);
  const html = read(f); if (!html) continue;
  const scan = stripNoise(html);
  for (const [re, label] of FORBIDDEN) {
    const m = scan.match(re);
    if (m) fail("forbidden", f, `${label}: "${String(m[0]).slice(0, 40)}"`);
  }
}

// ---------- gate 8: local links and assets ----------
for (const page of PAGES) for (const code of LANGS) {
  const f = fileFor(page, code);
  const html = read(f); if (!html) continue;
  for (const m of attrs(html, /\b(?:href|src)="([^"]+)"/gi)) {
    const v = m[1];
    if (/^(https?:|mailto:|tel:|#|data:)/i.test(v)) continue;
    const target = v.split("#")[0].split("?")[0];
    if (!target) continue;
    if (!existsSync(join(ROOT, target))) fail("assets", f, `broken local reference: ${v}`);
  }
}

// ---------- report ----------
console.log(`checked ${PAGES.length * LANGS.length} files under ${ROOT}`);
if (!fails.length) {
  console.log(`PASS: every gate passed (${GATES.length} gates: ${GATES.join(", ")})`);
  process.exit(0);
}
for (const f of fails) console.log("FAIL " + f);
console.log(`\n${fails.length} failure(s).`);
process.exit(1);
