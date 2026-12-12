# frontend-developer-portfolio

A hand-written front-end portfolio: one hub page and three self-initiated concept
projects, each published in 11 languages. No frameworks, no build step, no
dependencies. Open `index.html`, or serve the folder.

Live: https://gshehata-dev.github.io/frontend-portfolio/

## Pages and languages

Four pages, each in 11 languages (English has no suffix; the other ten add a
language code):

| Page | What it is | Stylesheet |
| --- | --- | --- |
| `index.html` | portfolio hub: hero, work grid, about, availability | `style.css` |
| `northstar.html` | concept: business landing page | `northstar.css` |
| `mira.html` | concept: editorial portfolio | `mira.css` |
| `levelup.html` | concept: gaming community site | `levelup.css` |

Languages: `ar`, `es`, `pt`, `fr`, `it`, `de`, `hi`, `zh`, `ja`, `ko`, plus
English. So `northstar.html` has siblings `northstar.ar.html` through
`northstar.ko.html`, and the same for the other three pages: 44 files in total.

Shared pieces: `nav.js` (menu toggle), `lang.css` (language switcher),
`rtl-additions.css`, `hi-additions.css`, `zh-additions.css`, `ja-additions.css`,
`ko-additions.css` (script and direction fixes), `favicon.svg` / `favicon.ico`,
`og-cover.png` (social preview).

Each page loads only its own stylesheet, its own language layer (rtl/hi/zh/ja/ko) and `lang.css`; `nav.js` is on the hub pages only.

Every page carries `hreflang` alternates for all 11 languages plus `x-default`,
Open Graph and Twitter card tags, and a language switcher. Navigation stays
inside the current language: the logo, the project cards and the "back to the
portfolio" links all point at the same language file.

## About the projects

All three concept projects are self-initiated. The brands, copy and logos are
fictional and exist to demonstrate front-end layout, typography, responsive
behaviour and small JavaScript interactions. They are not paid client work and
should always be described that way.

The site deliberately contains no email address, phone number or social handle,
and no third-party logos.

## Checks

Two dependency-free checkers, both runnable from this folder.

```
node gates.mjs .
```

The build gates for the multilingual set: all 44 files present, translated pages
matching the English structure tag for tag, `<html lang>` and `dir` correct,
`hreflang` alternates complete and pointing at the right files, the language
switcher listing every other language, no untranslated English left behind, no
forbidden content (channel names, links, email addresses, phone numbers), and
every local link and asset resolving.

```
node tests/site.test.mjs
node tests/site.test.mjs --live
```

The first checks the files on disk: page structure, one heading per page, internal
links and assets, stylesheet integrity, the script parsing, small-screen rules and
the language files. The second also fetches every published page and asset and
requires HTTP 200 plus the expected title and label. `--live` tests GitHub Pages
by default; set `SITE_BASE=<url>` to point it at another host.

## Publishing

Published with GitHub Pages from the repository root. Push to `main` and the site
rebuilds.
