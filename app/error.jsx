"use client";

import DeadEnd from "@/components/stage/dead-end";
import { PERSON } from "@/lib/site";

export default function Error({ retry }) {
  return (
    <DeadEnd code="500" line="That wasn't me." title="This page broke" mood="cry" onRetry={retry}>
      Try again. If it stays broken, tell Hector at <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>.
    </DeadEnd>
  );
}
