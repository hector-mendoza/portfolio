import { useCallback, useEffect, useRef, useState } from "react";
import { findProject } from "./project-looks";

function slugInAddress() {
  const slug = window.location.hash.slice(1);
  return findProject(slug) ? slug : null;
}

/**
 * Which project's page is open, kept in the address as /#astes: the link can be shared, and Back closes the page.
 * `project` is null or { slug, from }, where `from` is the element the page grew out of.
 */
export function useOpenProject() {
  const [project, setProject] = useState(null);
  const goingBack = useRef(false);

  useEffect(() => {
    const read = () => {
      goingBack.current = false;
      const slug = slugInAddress();
      setProject((now) => {
        if (!slug) return null;
        return now?.slug === slug ? now : { slug, from: now?.from ?? null };
      });
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  const open = useCallback((slug, from) => {
    window.history.pushState({ openedHere: true }, "", `#${slug}`);
    setProject({ slug, from });
  }, []);

  const turnTo = useCallback((slug) => {
    window.history.replaceState({ openedHere: window.history.state?.openedHere }, "", `#${slug}`);
    setProject((now) => ({ slug, from: now?.from ?? null }));
  }, []);

  const close = useCallback(() => {
    if (window.history.state?.openedHere) {
      // A second press before the browser has gone back must not leave the site.
      if (!goingBack.current) window.history.back();
      goingBack.current = true;
      return;
    }
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setProject(null);
  }, []);

  return { project, open, turnTo, close };
}
