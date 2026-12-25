import Link from "next/link";
import { PUT_BACK } from "@/components/blog/put-back";
import { PERSON } from "@/lib/site";
import LightSwitch from "./light-switch";
import shared from "./stage.module.css";
import styles from "./site-nav.module.css";

/** The top of every page but the home page, which has its own in components/home/hero.jsx. */
export default function SiteNav() {
  return (
    <header className={styles.header}>
      <Link href="/" className={`${shared.link} ${styles.name}`}>
        {PERSON.name}
      </Link>
      <nav aria-label="Main" className={styles.nav}>
        <Link href="/#projects" className={shared.link}>
          Projects
        </Link>
        <Link href="/blog" transitionTypes={[PUT_BACK]} className={shared.link}>
          Blog
        </Link>
        <Link href="/#contact" className={shared.link}>
          Write to me
        </Link>
        <LightSwitch />
      </nav>
    </header>
  );
}
