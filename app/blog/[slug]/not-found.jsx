import EmptyFolder from "@/components/blog/empty-folder";
import { NOT_FOUND_METADATA, PERSON } from "@/lib/site";

export const metadata = {
  ...NOT_FOUND_METADATA,
  title: `Post not found | ${PERSON.name}`,
};

export default function BlogNotFound() {
  return <EmptyFolder />;
}
