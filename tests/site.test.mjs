// Static site checks for the three concept projects.
// No dependencies. Run from the site folder:
//   node tests/site.test.mjs           -> checks the files on disk
//   node tests/site.test.mjs --live    -> also checks the published URLs
//
// Exit code 0 = every check passed, 1 = at least one failure.

import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = ["index.html", "northstar.html", "mira.html", "levelup.html"];
const STYLES = ["style.css", "northstar.css", "mira.css", "levelup.css"];
const LIVE_BASE = (process.env.SITE_BASE || "https://frontend-developer-portfolio.surge.sh").replace(/\/+$/, "");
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
check("index.html: loads style.css", /href="style\.css"/.test(html["index.html"]));
for (const page of ["northstar.html", "mira.html", "levelup.html"]) {
  const own = page.replace(".html", ".css");
  check(`${page}: loads its own stylesheet`, new RegExp(`href="${own.replace(".", "\\.")}"`).test(html[page]));
  const local = [...html[page].matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].filter((m) => !/https?:/.test(m[0]));
  check(`${page}: loads exactly one local stylesheet`, local.length === 1, `found ${local.length}`);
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

// Report
console.log(`checks run: ${pass + fails.length}`);
console.log(`passed: ${pass}`);
console.log(`failed: ${fails.length}`);
for (const f of fails) console.log(`  FAIL  ${f}`);
if (!fails.length) console.log(`RESULT: all ${pass} checks passed${live ? " (files + live URLs)" : ""}`);
process.exit(fails.length ? 1 : 0);
