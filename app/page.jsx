import Link from "next/link";
import { projects } from "@/lib/projects";
import { PERSON } from "@/lib/site";
import styles from "./page.module.css";

const PROFILE_NAMES = {
  "github.com": "GitHub",
  "linkedin.com": "LinkedIn",
  "threads.com": "Threads",
};

function profileName(url) {
  const host = new URL(url).hostname.replace(/^www\./, "");
  return PROFILE_NAMES[host] ?? host;
}

function ProjectList({ items }) {
  return (
    <ul className={styles.projects}>
      {items.map((project) => (
        <li key={project.title}>
          <a href={project.url}>{project.title}</a> <span className={styles.year}>{project.year}</span>
          <p>{project.description}</p>
        </li>
      ))}
    </ul>
  );
}

/** Title, description and social image come from app/layout.jsx. */
export default function HomePage() {
  return (
    <div className={styles.shell} data-portfolio-ui>
      <main className={styles.page}>
        <h1>{PERSON.name}</h1>
        <p>
          I&apos;m a software engineer in {PERSON.city}, {PERSON.country}. I lead web integrations at{" "}
          {PERSON.employer}, where I&apos;ve worked since 2023.
        </p>
        <p>
          Before that I spent six years at Once Interactive, the last four as lead developer. I studied computer
          science at Universidad Vasco de Quiroga, here in {PERSON.city}.
        </p>
        <p>
          You can write to me at <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>.
        </p>

        <h2>Sites for clients</h2>
        <ProjectList items={projects.filter((project) => project.client)} />

        <h2>My own projects</h2>
        <ProjectList items={projects.filter((project) => !project.client)} />

        <h2>Elsewhere</h2>
        <ul className={styles.links}>
          <li>
            <Link href="/blog">Blog</Link>
          </li>
          {PERSON.sameAs.map((url) => (
            <li key={url}>
              <a href={url} rel="me">
                {profileName(url)}
              </a>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
