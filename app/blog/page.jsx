import { Suspense } from "react";
import Drawer from "@/components/blog/drawer";
import { getPosts } from "@/lib/blog";
import { toFolders } from "@/lib/blog-folders";
import { isSanityConfigured } from "@/sanity/env";

export const revalidate = 60;

export default async function BlogPage() {
  const folders = toFolders(await getPosts());
  const notice = isSanityConfigured
    ? "Nothing is published yet."
    : "It isn't connected to Sanity here. Add the project ID and dataset to .env.local.";

  return (
    <Suspense>
      <Drawer folders={folders} notice={folders.length ? undefined : notice} />
    </Suspense>
  );
}
