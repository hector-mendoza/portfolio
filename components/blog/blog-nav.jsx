import Link from "next/link";
import LightSwitch from "@/components/stage/light-switch";
import { PERSON } from "@/lib/site";
import { PUT_BACK } from "./folder";
import shared from "@/components/stage/stage.module.css";
import styles from "./blog-nav.module.css";

export default function BlogNav() {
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
