import { getPostSlugs, lastChanged } from "@/lib/blog";
import { SITE_URL, SITE_UPDATED } from "@/lib/site";

/** Without it, a post published after the build would only show up at the next deploy. */
export const revalidate = 60;

export default async function sitemap() {
  const base = SITE_URL;
  const posts = (await getPostSlugs()).map((post) => ({ slug: post.slug, changed: new Date(lastChanged(post)) }));
  const newest = Math.max(new Date(SITE_UPDATED), ...posts.map(({ changed }) => changed));

  return [
    {
      url: base,
      lastModified: new Date(SITE_UPDATED),
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${base}/about`,
      lastModified: new Date(SITE_UPDATED),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${base}/blog`,
      lastModified: new Date(newest),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...posts.map((post) => ({
      url: `${base}/blog/${post.slug}`,
      lastModified: post.changed,
      changeFrequency: "monthly",
      priority: 0.8,
    })),
  ];
}
