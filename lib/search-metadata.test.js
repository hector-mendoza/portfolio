import { afterEach, describe, expect, it, vi } from "vitest";
import { metadata as about } from "@/app/about/page";
import { GET as robots } from "@/app/api/crawl-rules/route";
import { metadata as blog } from "@/app/blog/layout";
import { generateMetadata } from "@/app/blog/[slug]/page";
import { metadata as postNotFound } from "@/app/blog/[slug]/not-found";
import { metadata as notFound } from "@/app/not-found";
import sitemap, { revalidate } from "@/app/sitemap";
import * as posts from "@/lib/blog";
import { SITE_URL } from "@/lib/site";

vi.mock("next/navigation", () => ({ useRouter: vi.fn(), notFound: vi.fn() }));
vi.mock("@/lib/blog", async (original) => ({ ...(await original()), getPostBySlug: vi.fn(), getPostSlugs: vi.fn() }));

afterEach(() => vi.clearAllMocks());

const post = {
  slug: "x",
  title: "A post",
  description: "About something.",
  publishedAt: "2026-07-01T00:00:00Z",
  updatedAt: "2026-07-03T00:00:00Z",
};
const metadataOf = (slug) => generateMetadata({ params: Promise.resolve({ slug }) });

describe("what a page says about itself", () => {
  it("has its own title, address and picture when it is shared, also a post without a cover", async () => {
    posts.getPostBySlug.mockResolvedValue(post);
    for (const metadata of [about, blog, await metadataOf("x")]) {
      expect(metadata.openGraph.url).toBe(metadata.alternates.canonical);
      expect(metadata.openGraph.images).toHaveLength(1);
      expect(metadata.twitter.title).toBe(metadata.openGraph.title);
      expect(metadata.twitter.images).toEqual([metadata.openGraph.images[0].url]);
    }
  });

  it("keeps missing pages out of search, without the canonical of another page", () => {
    for (const metadata of [notFound, postNotFound]) {
      expect(metadata.robots.index).toBe(false);
      expect(metadata.alternates.canonical).toBeNull();
    }
  });
});

describe("sitemap", () => {
  it("dates a post by its last change, never before it came out, and picks up new posts by itself", async () => {
    posts.getPostSlugs.mockResolvedValue([post, { slug: "early", publishedAt: "2026-07-05T16:00:00Z", updatedAt: "2026-07-05T15:00:00Z" }]);
    const dates = Object.fromEntries((await sitemap()).map(({ url, lastModified }) => [url, lastModified.toISOString()]));
    expect(dates[`${SITE_URL}/blog/x`]).toBe("2026-07-03T00:00:00.000Z");
    expect(dates[`${SITE_URL}/blog/early`]).toBe("2026-07-05T16:00:00.000Z");
    expect(revalidate).toBeGreaterThan(0);
  });
});

describe("robots.txt", () => {
  it("keeps every crawler out of the Studio, also one with a group of its own", async () => {
    const groups = (await robots().text()).split(/\n\s*\n/).filter((group) => /^user-agent:/im.test(group));
    expect(groups.length).toBeGreaterThan(0);
    for (const group of groups) expect(group).toContain("Disallow: /studio");
  });
});
