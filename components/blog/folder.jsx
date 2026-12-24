import Link from "next/link";
import { ViewTransition } from "react";
import { readingTime } from "@/lib/blog-folders";
import { measureFolder } from "./pull-photo";
import styles from "./folder.module.css";

/** A link with this transition type tucks the post back into its folder. */
export const PUT_BACK = "put-back";

/** The parts of a folder that turn into the parts of the post's page, and back. The styles are in app/globals.css. */
export function Morph({ part, slug, children }) {
  return (
    <ViewTransition name={`${part}-${slug}`} share={{ [PUT_BACK]: `${part}-back`, default: part }} default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * A post as a folder in a drawer. Only its top strip can be pointed at, so a folder that rises does not get in the way
 * of the ones behind it. `up` raises it, and `pullPhoto` takes its picture out. `morphs` is false where the same folder
 * may be on the page the visitor comes from, and should not fly over from there.
 */
export default function Folder({ folder, tab = 0, up, front, label, morphs = true, onClick, ref, ...handlers }) {
  const { slug, title, subtitle, category, date, background, color, photo } = folder;
  const { amount, unit } = readingTime(folder.seconds);
  const name = morphs ? slug : `${slug}-next`;
  return (
    <Link
      ref={ref}
      id={slug}
      href={`/blog/${slug}`}
      className={styles.folder}
      data-folder={slug}
      data-up={up || undefined}
      data-front={front || undefined}
      style={{ "--folder": background, "--on-folder": color, "--tab": tab % 3 }}
      onClick={(event) => {
        measureFolder(event.currentTarget);
        onClick();
      }}
      {...handlers}
    >
      {photo && (
        <Morph part="photo" slug={name}>
          <img src={photo.src} alt="" width={photo.width} height={photo.height} loading="lazy" className={styles.photo} data-photo="" />
        </Morph>
      )}
      <Morph part="folder" slug={name}>
        <div className={styles.face} data-face="">
          <p className={styles.tab}>
            {label ?? category} <span>{date}</span>
          </p>
          <div className={styles.strip}>
            <div>
              <Morph part="title" slug={name}>
                <h2 className={styles.title}>{title}</h2>
              </Morph>
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            <p className={styles.time}>
              <span>{amount}</span> {unit}
            </p>
          </div>
        </div>
      </Morph>
    </Link>
  );
}
