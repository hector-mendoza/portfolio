import { PERSON } from "@/lib/site";
import styles from "./stage.module.css";

const PROFILE_NAMES = { "github.com": "GitHub", "linkedin.com": "LinkedIn", "threads.com": "Threads" };

function profileName(url) {
  const host = new URL(url).hostname.replace(/^www\./, "");
  return PROFILE_NAMES[host] ?? host;
}

/** Hector's profiles elsewhere, and after them the links in `children`. */
export default function ProfileLinks({ children }) {
  return (
    <div className={styles.links}>
      {PERSON.sameAs.map((url) => (
        <a key={url} href={url} rel="me" className={styles.link}>
          {profileName(url)}
        </a>
      ))}
      {children}
    </div>
  );
}
