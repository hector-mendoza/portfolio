<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Portfolio agent guide

Personal site for Hector Mendoza: a home page with a second cursor that works on requests, an about page, and a Sanity blog.

Live: https://www.hectormendoza.me

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) · React 19 |
| Styling | CSS modules · colors and shared pieces in `components/stage/stage.module.css` · Tailwind CSS 4 for its reset only |
| Motion | Web Animations API and springs in `components/stage/motion.js` · React `<ViewTransition>` |
| CMS | Sanity 7 · `next-sanity` · embedded Studio at `/studio` |
| Hosting | Cloudflare Workers through `@opennextjs/cloudflare` |
| Tests | Vitest · Testing Library |

## Source of truth (do not duplicate)

| Data | Canonical file | Consumers |
| --- | --- | --- |
| Person, experience, education, FAQ, JSON-LD helpers | `lib/site.js` | `/`, `/about`, SEO, `/api/agent` |
| Projects (slug, one-line description, client or own, stack) | `lib/projects.js` | `/`, `/api/agent` |
| How a project looks on the home page (order, colors, short label, the cursor's remark) | `components/home/project-looks.js` · pictures in `public/work/` | `/` |
| Orbit's pets (names and order) | `components/home/pets.js` · shapes and pictures in `public/pets/` | `/` |
| Year-by-year lines and timeline | `lib/career.js` (bars come from `lib/site.js`) | `/` |
| Blog posts | Sanity (`sanity/schemaTypes/post.ts`) | `/blog` via `lib/blog.ts` |
| Agent / crawler copy | `public/llms.txt` + `/api/agent` | AI crawlers |

`public/llms.txt` repeats experience, education and email from `lib/site.js` and the projects from `lib/projects.js`. `lib/profile-sources.test.jsx` fails when it drifts.

What a page says about itself in search and when it is shared: `title`, `description` and `alternates.canonical` in the page, the rest from `socialMetadata()` in `lib/site.js`. `lib/search-metadata.test.js` checks it, together with the sitemap and `robots.txt`.

## Routes

| Path | Role |
| --- | --- |
| `/` | Home page (`app/page.jsx`, `components/home/`). `/#<slug>` opens a project |
| `/about` | Profile and FAQ (`components/about/`), also for crawlers |
| `/blog`, `/blog/[slug]` | Sanity posts (`revalidate = 60`) |
| `/studio` | Embedded Sanity Studio — **noindex**, authenticated via Sanity |
| `/api/agent` | Public JSON profile (CORS `*`, intentional) |
| `/api/crawl-rules` | Served as `/robots.txt` |

Addresses of earlier versions of the site (`/classic`, `/theme`, `/light`, `/pastel`) redirect to `/` in `next.config.mjs`. Wrong addresses and errors show `components/stage/dead-end.jsx`.

## The second cursor

Every page except the Studio is built on `components/stage/`.

- The cursor carries out the requests in the bar. `second-cursor.js` moves it and shows its line and checklist. A section starts work with `cursor.task(steps, run)`, and small things of its own with `cursor.errand(run)`; anything the visitor does takes over through `cursor.giveWay()`.
- A page gets all of it from `useNewStage()` and passes `stage` to `<StageContext>`. Its sections are marked `data-section` and each has a `data-dock`, where the cursor rests. Each section keeps its own requests in `<SectionAsks>`.
- Dark mode is `data-lights="off"` on `<html>`, set before paint by `lib/lights-script.js`. Only pages with a `data-stage` root use it.
- Hector's face is `face.jsx`: pictures of the same size in `public/hector/`, one per mood, that take each other's place. A new mood needs `<mood>-512.webp` and `<mood>-1024.webp` with a clear background, and a line in `LOOKS`. The about page picks a face for each question by its `id` in `lib/site.js`.
- Every movement needs a calm version. Check `isCalm()` from `motion.js`, or use its `animate()` and `Loop`.

## Home page

- Projects open in place. `open-project.js` keeps the address and Back in step, and `seam.js` draws the page being pulled in. All project pages are in the server HTML and open through `:target` without JavaScript.
- To add a project: add it to `lib/projects.js`, add its look to `project-looks.js`, and add `<slug>-800.webp`, `<slug>-1600.webp` and `<slug>-phone.webp` to `public/work/`. `why` and `how` in `lib/projects.js` are optional.
- The nine pets of Orbit sit on its tile, watch the tennis and live on its project page. Nine live ones are too slow, so the crowd moves picture sheets: `<id>.svg`, drawn from `<id>.json` by `node scripts/draw-pets.mjs`. Only the big one on the project page is live, and its package loads when that page opens. To add a pet: copy its `.avatar.json` from Orbit to `public/pets/<id>.json`, run the script, and add it to `PETS`.

## Blog

- `lib/blog-folders.ts` turns posts into folders: reading time from the real word count, color, and the cursor's remark. Colors are dealt out from the oldest post on, so a post keeps its color.
- `drawer.jsx` is `/blog`, `post.jsx` a post, `folder.jsx` the folder both show. A folder turns into the post's page through React's `<ViewTransition>`: the names come from `<Morph>`, the movement from the end of `app/globals.css`. Links back to the drawer need `transitionTypes={[PUT_BACK]}`. Try it on a production build, because in development the page is not prefetched and the pair does not match.
- `read-along.js` marks the words with the CSS Custom Highlight API. `::highlight(read-along)` has to stay in `globals.css`: CSS modules rename it.

## Commands

```bash
npm install
cp .env.local.example .env.local   # optional Sanity
npm run dev                        # http://localhost:3000
npm test
npm run build
npm run preview                    # the site in the Workers runtime
```

## Hosting

- `wrangler.jsonc` describes the Worker, `open-next.config.ts` how Next.js runs on it. `npm run preview` builds and serves the site in the Workers runtime. Use it to check anything that depends on hosting.
- Pages are prerendered and served from the KV namespace `NEXT_INC_CACHE_KV`. The blog's `revalidate` runs through the Durable Object queue `NEXT_CACHE_DO_QUEUE`.
- The adapter is OpenNext and not vinext, because vinext does not animate `<ViewTransition>`, which the blog needs.
- Do not set `runtime = "edge"` on a route: the adapter can't build it.
- For up to a minute after a deploy, the new page can ask an old version of the Worker for its files and get 404. `lib/fresh-files-script.js` then reloads the page, at most three times. OpenNext's skew protection does not cover this: the old version does not know the new one.
- `/studio` renders only in the browser. Only `studio.jsx` may import `next-sanity/studio`: the same import in the layout or the page puts Sanity in the Worker and triples its size.
- Files in `public/` and `/_next/static` never reach Next.js, so `headers()` in `next.config.mjs` does not apply to them. Theirs are in `public/_headers`.

## Environment

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_SANITY_*` | Public project/dataset/version — safe in the client |
| `SANITY_API_READ_TOKEN` | Server-only if draft preview is wired; never prefix with `NEXT_PUBLIC_` |

Everything but the blog works without Sanity. Blog returns empty when the client is unconfigured (`sanity/lib/client.ts`).

## Conventions for agents

1. **Read Next.js docs in `node_modules/next/dist/docs/`** before inventing App Router APIs.
2. Prefer **Server Components** by default. Mark `"use client"` only for interactivity or browser APIs.
3. Do not commit secrets. `.env.local` is gitignored; only `.env.local.example` is committed.
4. Match existing file style (mostly `.jsx` for UI, `.ts` for Sanity/blog helpers). Avoid drive-by refactors.
5. Preserve accessibility: focus states, reduced-motion paths (`isCalm()`), and meaningful `alt` text.

## Security rules

- Sanitize any user- or CMS-influenced URLs with `lib/safe-href.js` before rendering `href`.
- Never `dangerouslySetInnerHTML` on unsanitized markup.
- Do not re-enable Sanity Vision in production (`sanity.config.ts` gates it to development).
- Keep `/studio` out of search indexes (metadata + robots).
- Security headers live in `next.config.mjs`. Extend carefully — Studio is sensitive to aggressive CSP.
- Public CORS on `/api/agent` is intentional (read-only profile). Do not attach secrets to that payload.
- Portable Text links are scheme-restricted in the Sanity schema; still validate at render time.

## Performance notes

- `images.unoptimized: true` is intentional today (static/remote mix). Do not flip it without verifying deploy image support for `cdn.sanity.io`.
- Prefer dynamic imports for heavy client-only surfaces.
- Blog fetch failures fail soft to `[]` / `null` — keep that resilience.

## Testing

- Unit tests live next to modules as `*.test.js`.
- `lib/module-graph.test.js` fails when a file under `components/` or `lib/` is not imported from `app/` or `sanity/`, and when a production dependency has no import. Delete the file (and the package it was the last user of) instead of leaving a screen no route renders.
- Run `npm test` before finishing a change.
- Manual checks: home, about, blog with/without Sanity.

## Out of scope / careful areas

- Dependabot already tracks production vulns; prefer upstream bumps over local patches unless a fix is required now.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
