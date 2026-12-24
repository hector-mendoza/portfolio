import { PortableText } from "@portabletext/react";
import { safeHref } from "@/lib/safe-href";
import { urlForImage } from "@/sanity/lib/image";
import styles from "./post-body.module.css";

const components = {
  marks: {
    link: ({ children, value }) => {
      const href = safeHref(value?.href);
      if (!href) return <span>{children}</span>;
      return (
        <a href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {children}
        </a>
      );
    },
  },
  types: {
    image: ({ value }) => {
      const src = value ? urlForImage(value)?.width(1400).url() : null;
      if (!src) return null;
      return (
        <figure>
          <img src={src} alt={value.alt ?? ""} loading="lazy" />
          {value.caption ? <figcaption>{value.caption}</figcaption> : null}
        </figure>
      );
    },
    code: ({ value }) => (
      <pre>
        <code>{value.code}</code>
      </pre>
    ),
  },
};

/** The text of a post from Sanity. */
export default function PostBody({ value }) {
  if (!value) return null;
  return (
    <div className={styles.text}>
      <PortableText value={value} components={components} />
    </div>
  );
}
