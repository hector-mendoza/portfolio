import Drawer from "@/components/blog/drawer";
import JsonLd from "@/components/seo/json-ld";
import { getPosts } from "@/lib/blog";
import { toFolders } from "@/lib/blog-folders";
import { SITE_URL, breadcrumbJsonLd } from "@/lib/site";
import { isSanityConfigured } from "@/sanity/env";

export const revalidate = 60;

export default async function BlogPage() {
  const folders = toFolders(await getPosts());
  const notice = isSanityConfigured
    ? "Nothing is published yet."
    : "It isn't connected to Sanity here. Add the project ID and dataset to .env.local.";

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", url: SITE_URL },
          { name: "Blog", url: `${SITE_URL}/blog` },
        ])}
      />
      <Drawer folders={folders} notice={folders.length ? undefined : notice} />
    </>
  );
}
