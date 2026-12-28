"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useLayoutEffect } from "react";
import { queryChoice } from "@/lib/filter-url";

function ReadAddress({ name, options, onRead }) {
  const choice = queryChoice(useSearchParams(), name, options, options[0]);
  useLayoutEffect(() => onRead(choice), [choice, onRead]);
  return null;
}

/**
 * Calls `onRead` with the filter in the address, such as ?filter=client, when the page opens and when it changes.
 * Without a known one it is the first of `options`.
 *
 * It shows nothing and has its own <Suspense>, because useSearchParams takes everything up to the closest one out of
 * the server HTML. The page around it stays in, with everything showing.
 */
export default function FilterFromAddress(props) {
  return (
    <Suspense>
      <ReadAddress {...props} />
    </Suspense>
  );
}
