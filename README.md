# frontend-developer-portfolio

A hand-written front-end portfolio site plus three self-initiated concept projects.
No frameworks, no build step, no dependencies: open `index.html` or serve the folder.

Live: https://gshehata-dev.github.io/frontend-portfolio/

## Files

```
index.html       portfolio hub (hero, work grid, about, contact)
style.css        hub styles
nav.js           responsive navigation toggle
northstar.html   concept: business landing page   + northstar.css
mira.html        concept: personal portfolio       + mira.css
levelup.html     concept: gaming community site    + levelup.css
tests/           static checks, no dependencies
```

## About the projects

All three projects are self-initiated concept pieces. The brands, copy and logos
are fictional and exist to demonstrate front-end layout, typography, responsive
behaviour and small JavaScript interactions. They are not paid client work and
should always be described that way.

## Tests

```
node tests/site.test.mjs
SITE_BASE=https://gshehata-dev.github.io/frontend-portfolio node tests/site.test.mjs --live
```

The first form checks the files on disk: page structure, one heading per page,
every internal link and asset resolving, stylesheet integrity, the script parsing,
and the small-screen rules. The second also fetches every published page and asset
and requires HTTP 200 plus the expected title and label.

Published with GitHub Pages.
