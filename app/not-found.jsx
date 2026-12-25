import DeadEnd from "@/components/stage/dead-end";

export const metadata = {
  title: "Page not found | Hector Mendoza",
};

export default function NotFound() {
  return (
    <DeadEnd code="404" line="I looked everywhere." title="There's no page here" mood="think" after="bored">
      The address may have a typo, or the page is gone.
    </DeadEnd>
  );
}
