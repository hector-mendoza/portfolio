import DeadEnd from "@/components/stage/dead-end";
import { NOT_FOUND_METADATA, PERSON } from "@/lib/site";

export const metadata = {
  ...NOT_FOUND_METADATA,
  title: `Page not found | ${PERSON.name}`,
};

export default function NotFound() {
  return (
    <DeadEnd code="404" line="I looked everywhere." title="There's no page here" mood="think" after="bored">
      The address may have a typo, or the page is gone.
    </DeadEnd>
  );
}
