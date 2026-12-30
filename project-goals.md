# Project goals

How we know the site is doing its job, as a whole and part by part. Use them with `/project-goals`.

Hector confirmed all of them on 2026-12-29. A confirmed goal or check changes only when Hector agrees to a proposed revision. A new one starts as `proposed`, and becomes `confirmed` with the date when Hector says so. Cutoffs marked † were first set here, not in an earlier document or pull request.

## How to run the checks

Run them on a clean production build, not on `npm run dev`. An old build cache can hold an old list of posts.

```bash
npm test
rm -rf .next && npm run build && npx next start -p 3000
SITE=http://localhost:3000   # in a second terminal
```

- **Command** checks can be pasted as they are.
- **Browser** checks need a real browser, by hand or with Playwright.
- A check that can't be run is reported as "could not be measured", never as passed.

## Whole project

Status: confirmed 2026-12-29

**Goal:** anyone who opens the site can find out who Hector is, see the work and get in touch.

**Success is measured by** whether each public page delivers its content on every screen size, with and without JavaScript. Whether visitors then write to Hector can't be measured: the site has no analytics.

- **W1. Tests and build (command).** Pass: `npm test` and `npm run build` both exit with 0.
- **W2. Content without JavaScript (command).** Pass: prints `1` for each page.
  `for p in / /about /blog; do curl -s $SITE$p | grep -o '<h1' | wc -l; done`
- **W3. Fits every screen (browser).** Pass: no sideways scrolling on `/`, `/about`, `/blog` and a post at 320, 390, 768, 1440 and 1920 px.
- **W4. No errors (browser).** Pass: no console errors on those four pages.

Sources: `AGENTS.md` (project pages are in the server HTML), #189 (one `h1` per page), #237 (320 to 1920 px, no console errors).

## Second cursor (`components/stage/`)

Status: confirmed 2026-12-29

**Goal:** it does what it is asked, in view, and never gets in the way.

**Success is measured by** how it reacts to being interrupted, and by whether the page works for someone who can't see or use the show.

- **C1. Lets go (browser).** Pass: ask for "Tidy up", then scroll. The checklist is gone within 1 second†.
- **C2. Calm (browser).** Pass: with reduced motion on, `document.getAnimations().filter((a) => a.playState === "running").length` is `0` on `/`, `/about` and `/blog` once they have loaded.
- **C3. Keyboard (browser).** Pass: Tab reaches every link and button on `/` with a visible focus ring.
- **C4. Dark mode (browser).** Pass: with the lights turned off, a reload shows no light flash. `<html data-lights="off">` is set before the first paint.

Sources: `AGENTS.md` (The second cursor; accessibility), #237.

## Home page (`components/home/`)

Status: confirmed 2026-12-29

**Goal:** every project can be seen, opened and shared, and an email to Hector is one request away.

**Success is measured by** complete project pages, addresses that work, and a contact section that only opens the visitor's own mail app.

- **H1. Projects in the HTML (command).** Pass: both numbers are the same.
  `curl -s $SITE/ | grep -o '<article' | wc -l; grep -c 'slug:' lib/projects.js`
- **H2. Project addresses (browser).** Pass: a tile opens its project at `/#<slug>`, that address opens it directly, and Back and Escape close it.
- **H3. Facts match (command).** Pass: `npx vitest run lib/profile-sources.test.jsx lib/career.test.js`.
- **H4. Contact stays direct (browser).** Pass: "I need a website" ends in a `mailto:` link with a subject and a body, and the page sends no request other than GET.

Sources: `AGENTS.md` (Home page), #102 (contact form removed), #237 ("Nothing is sent from the site").

## Orbit's pets (`public/pets/`, `components/home/`)

Status: confirmed 2026-12-29

**Goal:** the pets are fun to watch without slowing the page down.

**Success is measured by** frame rate during a match and by what the home page downloads.

- **O1. Smooth tennis (browser).** Pass: a match with the crowd averages at least 55 frames per second† over 8 seconds. #239 measured about 60.
- **O2. One live pet (browser).** Pass: `/` requests no `/pets/*.json`, and opening `/#orbit` requests one.
- **O3. Pictures match the code (command).** Pass: `npx vitest run lib/pet-sheet.test.js`.

Sources: `AGENTS.md` (Home page), #239, #244.

## About (`components/about/`)

Status: confirmed 2026-12-29

**Goal:** the plain answer to "who is this?", for people and for crawlers.

**Success is measured by** whether everything in `lib/site.js` is on the page, readable without JavaScript.

- **A1. Complete (command).** Pass: `npx vitest run lib/profile-sources.test.jsx`.
- **A2. Questions in the HTML (command).** Pass: both numbers are the same.
  `curl -s $SITE/about | grep -o '<details' | wc -l; grep -cE '^\s+q:' lib/site.js`

Sources: `AGENTS.md` (Routes), #189, #238.

## Blog (`components/blog/`, `lib/blog*.ts`)

Status: confirmed 2026-12-29

**Goal:** every published post can be found and read, and the reading time shown is true.

**Success is measured by** posts linked against posts published, by the read-along ending on time, and by what happens when Sanity is missing.

- **B1. Every post is linked (command).** Pass: both numbers are the same and not `0`.
  `curl -s $SITE/blog | grep -o 'href="/blog/[^"#]*"' | sort -u | wc -l; curl -s $SITE/sitemap.xml | grep -o '/blog/[^<]*' | wc -l`
- **B2. Honest reading time, safe links, empty state (command).** Pass: `npx vitest run components/blog lib/blog-folders.test.js`.
- **B3. Filters readable (browser).** Pass: no category name is cut off or overlaps another at 344 and 390 px.
- **B4. Works without Sanity (command).** Pass: `npm run build` exits with 0 in a copy without `.env.local`.

Sources: `AGENTS.md` (Blog; Environment), #237, #241.

## Studio and content model (`sanity/`, `/studio`)

Status: confirmed 2026-12-29

**Goal:** Hector can publish a post without touching code, and nobody else finds the way in.

**Success is measured by** a valid schema, a published post showing up on the site, and the Studio staying out of search.

- **S1. Valid schema (command).** Pass: `npx sanity schema validate` reports 0 errors.
- **S2. Out of search (command).** Pass: both commands print a line.
  `curl -s $SITE/studio | grep -o '<meta name="robots" content="noindex[^>]*>'; curl -s $SITE/robots.txt | grep 'Disallow: /studio'`
- **S3. Publishing (browser, needs Hector's login).** Pass: a post published in the Studio is on `/blog` by the second visit after 60 seconds.

Sources: `AGENTS.md` (Security rules), `app/blog/page.jsx` (`revalidate = 60`), #204, #238.

## Agents, crawlers and search (`/api/agent`, `llms.txt`, `lib/site.js`)

Status: confirmed 2026-12-29

**Goal:** a machine gets the same true facts as a visitor.

**Success is measured by** whether the machine-readable files agree with the sources in `lib/`, and by whether each page describes itself.

- **M1. Same projects (command).** Pass: both numbers are the same.
  `curl -s $SITE/api/agent | grep -o '"stack"' | wc -l; grep -c 'slug:' lib/projects.js`
- **M2. `llms.txt` and structured data (command).** Pass: `npx vitest run lib/profile-sources.test.jsx lib/site.test.js`.
- **M3. Pages describe themselves (command).** Pass: prints `3` for each page: canonical address, social title and structured data.
  `for p in / /about /blog; do curl -s $SITE$p | grep -oE 'rel="canonical"|property="og:title"|<script type="application/ld\+json"' | sort -u | wc -l; done`

Ranking, and whether AI answers mention Hector, can't be measured from the repository.

Sources: `AGENTS.md` (Source of truth), #189, #213, #214.

## Security

Status: confirmed 2026-12-29

**Goal:** nothing from the CMS or the outside runs code here, and no secret leaves the repo.

**Success is measured by** response headers, unsafe links being dropped, and what git tracks.

- **X1. Headers (command).** Pass: prints `5`.
  `curl -sI $SITE/ | grep -ciE '^(x-content-type-options|referrer-policy|x-frame-options|permissions-policy|strict-transport-security):'`
- **X2. Unsafe links (command).** Pass: `npx vitest run lib/safe-href.test.js components/blog`.
- **X3. No env files (command).** Pass: prints only `.env.local.example`.
  `git ls-files | grep '\.env'`
- **X4. Known holes (command).** Pass: `npm audit --omit=dev --audit-level=high` exits with 0†.

Sources: `AGENTS.md` (Security rules), `next.config.mjs`, #204.

## Code health and updates

Status: confirmed 2026-12-29

**Goal:** the repository holds only what the site uses, and stays current without surprises.

**Success is measured by** the guard tests, and by which updates merge on their own.

- **Q1. Nothing unused (command).** Pass: `npx vitest run lib/module-graph.test.js`.
- **Q2. A new guard can fail (by hand).** Pass: a test added to stop a mistake fails on the code from before the fix, and the pull request shows it.
- **Q3. Big updates wait (by hand).** Pass: no Dependabot pull request with a major version was merged by the workflow.

React Doctor scores every pull request, but no passing score was ever agreed, so it is not a check.

Sources: `AGENTS.md` (Testing), #141, #212, #228, and the "Guard proof" sections of #242, #243 and #244.
