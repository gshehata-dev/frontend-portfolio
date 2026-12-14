// Static site checks for the three concept projects.
// No dependencies. Run from the site folder:
//   node tests/site.test.mjs           -> checks the files on disk
//   node tests/site.test.mjs --live    -> also checks the published URLs
//                                         (GitHub Pages by default; set SITE_BASE=<url> to test another host)
//
// Exit code 0 = every check passed, 1 = at least one failure.

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = ["index.html", "northstar.html", "mira.html", "levelup.html"];
const STYLES = ["style.css", "northstar.css", "mira.css", "levelup.css"];
const LAYERS = ["rtl-additions.css", "hi-additions.css", "zh-additions.css", "ja-additions.css", "ko-additions.css", "lang.css"];
const LIVE_BASE = (process.env.SITE_BASE || "https://gshehata-dev.github.io/frontend-portfolio").replace(/\/+$/, "");
const live = process.argv.includes("--live");

let pass = 0;
const fails = [];
function check(name, ok, detail = "") {
  if (ok) { pass++; return; }
  fails.push(detail ? `${name} — ${detail}` : name);
}

const html = Object.fromEntries(PAGES.map((p) => [p, readFileSync(join(root, p), "utf8")]));
const css = Object.fromEntries(STYLES.map((p) => [p, readFileSync(join(root, p), "utf8")]));

// 1. Page-level structure
for (const page of PAGES) {
  const doc = html[page];
  check(`${page}: doctype`, /^<!doctype html>/i.test(doc.trim()));
  check(`${page}: lang attribute`, /<html[^>]+lang="en"/i.test(doc));
  check(`${page}: viewport meta`, /name="viewport"/i.test(doc) && /width=device-width/i.test(doc));
  check(`${page}: charset`, /charset="utf-8"/i.test(doc));
  check(`${page}: title present`, /<title>[^<]{10,}<\/title>/i.test(doc));
  const h1s = doc.match(/<h1[\s>]/gi) || [];
  check(`${page}: exactly one h1`, h1s.length === 1, `found ${h1s.length}`);
  check(`${page}: concept label`, /self-initiated concept/i.test(doc));
  check(`${page}: fictional brand note`, /fictional/i.test(doc));
  check(`${page}: no placeholder text`, !/lorem ipsum|TODO|FIXME|xxx+|<placeholder/i.test(doc));
}

// 2. No social or video-account links: this portfolio must not point at any channel
const SOCIAL = /(?:youtube\.com|youtu\.be|instagram\.com|tiktok\.com|twitter\.com|x\.com|facebook\.com|twitch\.tv)/i;
for (const page of PAGES) {
  check(`${page}: no social or channel links`, !SOCIAL.test(html[page]));
}
check("no social or channel links in CSS", !STYLES.some((s) => SOCIAL.test(css[s])));
check("no social or channel links in README", !SOCIAL.test(readFileSync(join(root, "README.md"), "utf8")));

// 3. Internal links and asset references resolve on disk
for (const page of PAGES) {
  const doc = html[page];
  const refs = [...doc.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (/^(https?:|mailto:|tel:|#)/i.test(ref)) continue;
    const target = ref.split("#")[0].split("?")[0];
    if (!target) continue;
    check(`${page}: ${ref} resolves`, existsSync(join(root, target)));
  }
}

// 4. Navigation between the pages
for (const page of ["northstar.html", "mira.html", "levelup.html"]) {
  check(`${page}: links back to index.html`, /href="index\.html"/.test(html[page]));
}
for (const page of ["northstar.html", "mira.html", "levelup.html"]) {
  check(`index.html: links to ${page}`, html["index.html"].includes(`href="${page}"`));
}

// 5. Stylesheets are well formed and actually used
for (const sheet of STYLES) {
  const src = css[sheet];
  const open = (src.match(/{/g) || []).length;
  const close = (src.match(/}/g) || []).length;
  check(`${sheet}: balanced braces`, open === close, `${open} { vs ${close} }`);
  check(`${sheet}: has rules`, open > 10, `${open} rules`);
}
for (const page of PAGES) {
  const own = page === "index.html" ? "style.css" : page.replace(".html", ".css");
  check(`${page}: loads its own stylesheet`, new RegExp(`href="${own.replace(".", "\\.")}"`).test(html[page]));
  const local = [...html[page].matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)]
    .filter((m) => !/https?:/.test(m[0]))
    .map((m) => (m[0].match(/href="([^"]+)"/) || [])[1]);
  const expected = [own, "lang.css"];
  check(`${page}: loads only its own stylesheet and lang.css`,
    local.length === expected.length && expected.every((f) => local.includes(f)),
    `found ${local.join(", ")}`);
}

// 6. Script parses
try {
  const nav = readFileSync(join(root, "nav.js"), "utf8");
  new Function(nav); // throws on a syntax error
  check("nav.js: parses", true);
} catch (e) {
  check("nav.js: parses", false, e.message);
}

// 7. Mobile width: every page declares responsive CSS and has no fixed pixel widths
for (const page of PAGES) {
  const own = page === "index.html" ? "style.css" : page.replace(".html", ".css");
  check(`${page}: has a small-screen media query`, /@media[^{]*max-width:\s*(6[0-9]{2}|7[0-9]{2})px/.test(css[own]));
  check(`${page}: no hardcoded body width`, !/body\s*{[^}]*width:\s*\d{3,}px/.test(css[own]));
}

// 8. Optional: the published site answers and serves the expected pages
if (live) {
  for (const page of PAGES) {
    const url = `${LIVE_BASE}/${page}`;
    try {
      const res = await fetch(url, { redirect: "follow" });
      const body = await res.text();
      check(`live ${page}: HTTP 200`, res.status === 200, `status ${res.status}`);
      check(`live ${page}: served as HTML`, /text\/html/i.test(res.headers.get("content-type") || ""));
      const title = (html[page].match(/<title>([^<]+)<\/title>/) || [])[1] || "";
      check(`live ${page}: title matches source`, body.includes(title));
      check(`live ${page}: concept label served`, /self-initiated concept/i.test(body));
    } catch (e) {
      check(`live ${page}: reachable`, false, e.message);
    }
  }
  // External links must resolve too (a renamed account leaves a dead link).
  const external = [...new Set(PAGES.flatMap((page) => [...html[page].matchAll(/<a\b[^>]*href="(https?:[^"]+)"/g)].map((m) => m[1])))];
  for (const url of external) {
    try {
      const res = await fetch(url, { redirect: "follow", method: "GET" });
      check(`external link ${url}`, res.status < 400, `status ${res.status}`);
    } catch (e) {
      check(`external link ${url}`, false, e.message);
    }
  }

  for (const asset of [...STYLES, "nav.js"]) {
    const res = await fetch(`${LIVE_BASE}/${asset}`);
    check(`live ${asset}: HTTP 200`, res.status === 200, `status ${res.status}`);
  }
}


// 9. Localized pages: the same structure in the other ten languages.
// Nothing here compares text to English: each file is checked against its own
// language code, so a translation is never required to contain English words.
const LANGS = ["en", "ar", "es", "pt", "fr", "it", "de", "hi", "zh", "ja", "ko"];
const RTL = new Set(["ar"]);
const SITE = LIVE_BASE + "/";
// hreflang carries the canonical published address, which does not move when the
// suite is pointed at a mirror with SITE_BASE.
const CANON = "https://gshehata-dev.github.io/frontend-portfolio/";
const localizedFile = (page, code) => code === "en" ? page : page.replace(/\.html$/, `.${code}.html`);
// A page on disk that no check knows about would never be tested.
const EXPECTED_FILES = PAGES.flatMap((p) => LANGS.map((c) => localizedFile(p, c)));
const ORPHAN_PAGES = readdirSync(root).filter((f) => f.endsWith(".html") && !EXPECTED_FILES.includes(f));
check("every html file on disk is covered by PAGES", ORPHAN_PAGES.length === 0, ORPHAN_PAGES.join(", "));
// Terms that must never appear on a page are kept out of this public repo.
// Put one per line in `.gates.local` (gitignored) or pipe-separated in
// GATE_FORBIDDEN, so the guard works without publishing what it guards.
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LOCAL_TERMS = (() => {
  const fromEnv = (process.env.GATE_FORBIDDEN || "").split("|").map((s) => s.trim()).filter(Boolean);
  const localFile = join(root, ".gates.local");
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
check("forbidden terms configured", TERMS.length > 0, ".gates.local missing and GATE_FORBIDDEN empty");

const FORBIDDEN = [
  ...TERMS.map((t) => [new RegExp(escapeRe(t), "i"), "forbidden term"]),
  [/youtube\.com\/@/i, "channel link"],
  [/t\.me\//i, "telegram link"],
  [/wa\.me\//i, "whatsapp link"],
  [/instagram\.com\//i, "instagram link"],
  [/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i, "email address"],
  [/(\+?\d[\d\s().-]{9,}\d)/, "phone-like number"],
];

const localized = {};
for (const page of PAGES) for (const code of LANGS) {
  const f = localizedFile(page, code);
  let doc = null;
  try { doc = readFileSync(join(root, f), "utf8"); } catch (e) { doc = null; }
  check(`${f}: exists`, !!doc);
  if (doc) localized[f] = doc;
}

for (const [f, doc] of Object.entries(localized)) {
  const code = (f.match(/\.([a-z]{2})\.html$/) || [null, "en"])[1];
  const page = f.replace(new RegExp(`\\.${code}\\.html$`), ".html").replace(/^(index)\.html$/, "$1.html");
  const htmlTag = (doc.match(/<html[^>]*>/) || [""])[0];
  const h1s = doc.match(/<h1[\s>]/gi) || [];

  check(`${f}: html lang is ${code}`, new RegExp(`lang="${code}"`).test(htmlTag), htmlTag.slice(0, 60));
  check(`${f}: dir is ${RTL.has(code) ? "rtl" : "not rtl"}`, RTL.has(code) ? /dir="rtl"/.test(htmlTag) : !/dir="rtl"/.test(htmlTag));
  check(`${f}: has a title`, /<title>[^<]{10,}<\/title>/.test(doc));
  check(`${f}: exactly one h1`, h1s.length === 1, `found ${h1s.length}`);
  check(`${f}: loads lang.css`, /href="lang\.css"/.test(doc));

  const layerFor = { ar: "rtl-additions.css", hi: "hi-additions.css", zh: "zh-additions.css", ja: "ja-additions.css", ko: "ko-additions.css" };
  const pageCss = page === "index.html" ? "style.css" : page.replace(/\.html$/, ".css");
  const cssLinks = [...doc.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)]
    .filter((m) => !/https?:/.test(m[0]))
    .map((m) => (m[0].match(/href="([^"]+)"/) || [])[1]);
  const want = [pageCss, ...(layerFor[code] ? [layerFor[code]] : []), "lang.css"];
  check(`${f}: loads only its own stylesheet, its language layer and lang.css`,
    cssLinks.length === want.length && want.every((x) => cssLinks.includes(x)),
    `found ${cssLinks.join(", ")}`);
  const foreign = cssLinks.filter((x) => LAYERS.includes(x) && x !== layerFor[code] && x !== "lang.css");
  check(`${f}: no other language's layer`, foreign.length === 0, foreign.join(", "));
  check(`${f}: ${f.startsWith("index") ? "loads" : "does not load"} nav.js`, /src="nav\.js"/.test(doc) === f.startsWith("index"));

  const alts = {};
  for (const m of doc.matchAll(/<link[^>]*rel="alternate"[^>]*>/g)) {
    const h = (m[0].match(/hreflang="([^"]*)"/) || [null, ""])[1];
    const href = (m[0].match(/href="([^"]*)"/) || [null, ""])[1];
    if (h) alts[h] = href;
  }
  const missing = LANGS.filter((c) => !alts[c]);
  check(`${f}: hreflang for all eleven languages`, missing.length === 0, `missing ${missing.join(", ")}`);
  const wrong = LANGS.filter((c) => alts[c] && alts[c] !== `${CANON}${localizedFile(page, c)}`);
  check(`${f}: every hreflang points at the right page`, wrong.length === 0, wrong.map((c) => `${c}→${alts[c]}`).join(" "));
  check(`${f}: x-default points at the English page`, alts["x-default"] === `${CANON}${localizedFile(page, "en")}`);

  const block = (doc.match(/<nav[^>]*class="[^"]*\blang\b[^"]*"[\s\S]*?<\/nav>/) || [""])[0];
  const links = [...block.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
  const targets = LANGS.filter((c) => c !== code).map((c) => localizedFile(page, c));
  const unreached = targets.filter((t) => !links.some((l) => l.includes(`href="${t}"`)));
  check(`${f}: switcher lists every other language`, block && links.length === 10 && unreached.length === 0, `${links.length} links, missing ${unreached.join(", ")}`);
  check(`${f}: switcher marks the current language`, /aria-current="true"/.test(block));

  const scan = doc.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
  const hits = [];
  for (const [re, label] of FORBIDDEN) {
    const m = scan.match(re);
    if (m) hits.push(`${label}: ${String(m[0]).slice(0, 30)}`);
  }
  check(`${f}: no channel name, email or phone`, hits.length === 0, hits.join(" | "));

  const broken = [];
  for (const m of doc.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const v = m[1];
    if (/^(https?:|mailto:|tel:|#|data:)/i.test(v)) continue;
    const target = v.split("#")[0].split("?")[0];
    if (target && !existsSync(join(root, target))) broken.push(v);
  }
  check(`${f}: local links and assets resolve`, broken.length === 0, broken.join(", "));
}

// 10. The localized pages answer on the published site, in their own language
if (live) {
  for (const page of PAGES) for (const code of LANGS) {
    const f = localizedFile(page, code);
    if (!localized[f]) continue;
    try {
      const res = await fetch(`${SITE}${f}`, { redirect: "follow" });
      const body = await res.text();
      check(`live ${f}: HTTP 200`, res.status === 200, `status ${res.status}`);
      check(`live ${f}: served in ${code}`, new RegExp(`<html[^>]*lang="${code}"`).test(body));
    } catch (e) {
      check(`live ${f}: reachable`, false, e.message);
    }
  }
}

// Report
console.log(`checks run: ${pass + fails.length}`);
console.log(`passed: ${pass}`);
console.log(`failed: ${fails.length}`);
for (const f of fails) console.log(`  FAIL  ${f}`);
if (!fails.length) console.log(`RESULT: all ${pass} checks passed${live ? " (files + live URLs)" : ""}`);
process.exit(fails.length ? 1 : 0);
