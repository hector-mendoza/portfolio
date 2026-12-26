import { PERSON } from "@/lib/site";
import { iconForProfileUrl, labelForProfileUrl } from "./brand-icons";
import styles from "./stage.module.css";

/** Hector's profiles elsewhere, and after them the links in `children`. */
export default function ProfileLinks({ children }) {
  return (
    <div className={styles.links}>
      {PERSON.sameAs.map((url) => {
        const Icon = iconForProfileUrl(url);
        const label = labelForProfileUrl(url);
        return (
          <a key={url} href={url} rel="me" className={`${styles.link} ${styles.brandLink}`} aria-label={label} title={label}>
            {Icon ? <Icon /> : label}
          </a>
        );
      })}
      {children}
    </div>
  );
}