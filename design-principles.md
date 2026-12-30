# Design principles

What this site chooses when two good things conflict. Use them with `/design-principles`.

Hector confirmed all of them on 2026-12-29. A confirmed principle changes only when Hector agrees to a proposed revision. A new one starts as `proposed`, and becomes `confirmed` with the date when Hector says so.

The sources are decisions that were merged. Coding agents wrote most of those pull request texts, so a merge shows that Hector accepted the decision, not that the wording is Hector's.

## 1. The visitor is in charge

Status: confirmed 2026-12-29

The site may show, suggest and play, but anything the visitor does wins at once.

- **Gives up:** finishing the show. An interrupted animation is better than one that holds the visitor.
- **Sources:** `AGENTS.md`, "anything the visitor does takes over through `cursor.giveWay()`". #237, "Do anything yourself and it lets go" and "Scrolling takes over".

## 2. Personality over neutrality

Status: confirmed 2026-12-29

The site has a voice and things to play with, and they are about Hector. When a plain, familiar pattern and a more personal one both work, take the personal one.

- **Gives up:** the safe look that nobody minds, and the time it saves.
- **Sources:** the minimal design of #153 gave way after twelve days to a playful LEGO city (`f3791fe`), and that to the second cursor (#237). The review in #240 left the headings alone: "Playful section headings are deliberate voice."

## 3. The page works without the effect

Status: confirmed 2026-12-29

Every effect sits on a page that is complete without it: without motion, a mouse, JavaScript, Sanity or an extra package.

- **Gives up:** effects that can't have a plain version, and the time the second version takes.
- **Sources:** `AGENTS.md`, "Every movement needs a calm version", project pages "open through `:target` without JavaScript", "Everything but the blog works without Sanity" and "Blog fetch failures fail soft". #153 and #237 checked reduced motion, #237 also no JavaScript.

## 4. One home for each fact, guarded by a test

Status: confirmed 2026-12-29

A fact lives in one file and everything else reads it. Where a copy can't be avoided, a test fails when it drifts. A written rule alone doesn't count.

- **Gives up:** the quick copy, and some time spent writing guards.
- **Sources:** `AGENTS.md`, "Source of truth (do not duplicate)". #213 found copies that had drifted although `AGENTS.md` asked for them to be updated together, "which nothing checked". #214, #242, #243 and #244 each replaced copies with one source and a test that failed on the old code.

## 5. Replace, don't keep

Status: confirmed 2026-12-29

When something new takes over, the old version leaves in full: code, styles, assets and packages. Its public addresses redirect.

- **Gives up:** an easy way back. Git history is the archive.
- **Sources:** #86, #87, #122, #212 and #238 are all cleanups of things that had been left behind. #212 explains why it kept coming back, and `lib/module-graph.test.js` now fails on unused files and packages. The redirects are in `next.config.mjs`.

## 6. True and exact over impressive

Status: confirmed 2026-12-29

Say what is so, in the words that fit exactly, and leave out what can't be stood behind.

- **Gives up:** fuller pages and bigger claims.
- **Sources:** #237 shows no tech list for client projects "because several listed stacks no longer match the live sites". #240 renamed a button to its "exact action". `AGENTS.md`, reading time comes "from the real word count".

## 7. Machines read what people see

Status: confirmed 2026-12-29

Search engines and AI agents get the same facts as visitors, from the same sources. Nothing is written only for them and hidden from people.

- **Gives up:** extra search text that would look wrong on the page.
- **Sources:** #189 made the home page readable for crawlers with a visually hidden block. #237 removed "the hidden SEO text on the home page". `/about` is visible and also meant for crawlers (`AGENTS.md`), and `/api/agent` reads the same files as the pages.

## 8. Heavy things only where they are the point

Status: confirmed 2026-12-29

Load and run the expensive version only where the visitor is looking at it. Everywhere else, use a cheap stand-in that looks right.

- **Gives up:** one simple way of building it. There are two versions to keep alike.
- **Sources:** #239, nine live pets took "about 27 ms per frame", so the crowd uses drawn pictures and only the pet on Orbit's page is live. #153 ran movement only near the visible part of the page. `AGENTS.md`, "Prefer dynamic imports for heavy client-only surfaces".

## 9. Judge the rendered page

Status: confirmed 2026-12-29

Whether something works is decided on a production build in a real browser, at phone and desktop sizes. Say what was not checked.

- **Gives up:** the speed of trusting the code or a green test run.
- **Sources:** #240 was reviewed on rendered production builds. #241 fixed a filter whose labels were cut off, which the tests can't see: "jsdom has no real layout". #237 and #238 say they were not checked in Safari, Firefox or on a real phone.
