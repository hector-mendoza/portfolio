<div align="center">

# Hector Mendoza

**Senior Software Engineer · Head of Web Integrations**

Personal site and blog.

<br />

[![Live Site](https://img.shields.io/badge/Live-hectormendoza.me-6366f1?style=for-the-badge&logo=safari&logoColor=white)](https://hectormendoza.me)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Sanity](https://img.shields.io/badge/Sanity-CMS-F03E2F?style=for-the-badge&logo=sanity&logoColor=white)](https://sanity.io)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com)

<br />

[Visit Site](https://hectormendoza.me) · [Blog](https://hectormendoza.me/blog) · [Studio](https://hectormendoza.me/studio) · [Contact](mailto:hey@hectormendoza.me)

</div>

---

## Overview

This repository powers [hectormendoza.me](https://hectormendoza.me): a home page where a second cursor shows the projects and carries out requests, a Sanity-backed blog, and the earlier single-page portfolio at `/classic`.

---

## Highlights

<table>
<tr>
<td width="50%" valign="top">

### A second cursor

The home page has a second cursor that takes requests: it opens projects, books a table, plays tennis and starts your email. Take over at any time and it lets go. Everything also works by keyboard, by touch, with reduced motion, and the projects open without JavaScript.

</td>
<td width="50%" valign="top">

### A blog in a drawer

Every post is a folder. The second cursor pulls out its picture, the folder grows into the post, and the cursor reads along at the speed it promises. The writing lives in Sanity, with a built-in Studio at `/studio`.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Instant perceived speed

Every page a visitor sees is static and prefetched, so a post opens without a loading state. [Boneyard](https://github.com/hectormendoza/boneyard-js) skeletons of the post cards can be captured at `/bones`.

</td>
<td width="50%" valign="top">

### Agent-ready by design

Structured endpoints (`/api/agent`, `/llms.txt`, `/robots.txt`) expose profile, projects, and crawl rules in formats both humans and AI systems can consume.

</td>
</tr>
</table>

---

## Architecture

```mermaid
flowchart TB
  subgraph Client["Browser"]
    Home["/ — Portfolio"]
    Blog["/blog — Posts"]
    Studio["/studio — Sanity CMS"]
  end

  subgraph Next["Next.js 16 App Router"]
    RSC["React Server Components"]
    Edge["Edge API Routes"]
    Bones["Boneyard Snapshots"]
  end

  subgraph CMS["Sanity"]
    Schema["Schema & GROQ"]
    Content["Blog Content"]
  end

  Home --> RSC
  Blog --> RSC
  Blog --> Schema
  Studio --> Content
  RSC --> Bones
  Edge --> Agent["/api/agent"]
```

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 · React 19 · App Router |
| Styling | Tailwind CSS 4 · CSS custom properties · Outfit & JetBrains Mono |
| Motion | Framer Motion · scroll-linked animations |
| Content | Sanity 6 · Portable Text · embedded Studio |
| Loading | Boneyard JS · route-level skeletons |
| Quality | Vitest · Testing Library · ESLint |

---

## Project Structure

```
app/
├── page.jsx              # Home
├── classic/              # Earlier single-page portfolio
├── blog/                 # Blog index & dynamic post routes
├── studio/               # Sanity Studio (embedded CMS)
├── bones/                # Boneyard snapshot target
└── api/                  # Agent metadata & crawl rules

components/
├── home/                 # Home page sections
├── blog/                 # Folders and posts
└── stage/                # The second cursor, its request bar, the light switch
lib/                      # Utilities & blog helpers
sanity/                   # Schema, client, GROQ queries
bones/                    # Pre-built skeleton snapshots
public/                   # Static assets, llms.txt
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+
- **npm** 10+
- A [Sanity](https://www.sanity.io/manage) project *(optional — the home page runs without CMS credentials)*

### Installation

```bash
git clone https://github.com/hectormendoza/portfolio.git
cd portfolio
npm install
```

### Environment

Copy the example env file and add your Sanity credentials when you're ready to connect the blog:

```bash
cp .env.local.example .env.local
```

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | Sanity project identifier |
| `NEXT_PUBLIC_SANITY_DATASET` | Dataset name (default: `production`) |
| `NEXT_PUBLIC_SANITY_API_VERSION` | API version date |
| `SANITY_API_READ_TOKEN` | Optional — enables draft preview |

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the site, [http://localhost:3000/studio](http://localhost:3000/studio) for the CMS, and [http://localhost:3000/blog](http://localhost:3000/blog) for writing.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint across the codebase |
| `npm test` | Run Vitest test suite |
| `npm run test:watch` | Run tests in watch mode |
| `npm run bones:build` | Rebuild Boneyard snapshots *(requires dev server)* |
| `npm run sanity` | Launch Sanity Studio standalone |
| `npm run sanity:deploy` | Deploy Studio to Sanity hosting |

---

## Content & Customization

| Surface | Where to edit |
| --- | --- |
| Home page sections and text | `components/home/` |
| Projects and their one-line descriptions | `lib/projects.js` |
| Project colors, order and pictures on the home page | `components/home/project-looks.js` · `public/work/` |
| Classic page: hero, work, experience, contact | `components/portfolio-home.jsx` |
| Blog posts | Sanity Studio at `/studio` |
| Theme & design tokens | CSS variables in `app/globals.css` |
| SEO & metadata | `app/layout.jsx` and route-level exports |
| Agent profile data | `app/api/agent/route.js` · `public/llms.txt` |

---

## License

Open source — fork freely and make it yours.

---

<div align="center">

**Built with care by [Hector Mendoza](https://hectormendoza.me)**

[GitHub](https://github.com/hector-mendoza) · [LinkedIn](https://www.linkedin.com/in/hector-mendoza-m/) · [Threads](https://www.threads.com/@hectormendozax2)

</div>
