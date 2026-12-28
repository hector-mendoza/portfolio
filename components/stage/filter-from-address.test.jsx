import { cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import BlogPage from "@/app/blog/page";
import HomePage from "@/app/page";
import { getPosts } from "@/lib/blog";
import { projects } from "@/lib/projects";

const address = vi.hoisted(() => ({ query: "" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => {
    // Next does the same while it prerenders a page: the closest <Suspense> is left out of the HTML.
    if (address.query === null) throw new Error("No address yet");
    return new URLSearchParams(address.query);
  },
}));
vi.mock("@/lib/blog", () => ({ getPosts: vi.fn() }));

const posts = ["Design", "Notes"].map((category, index) => ({
  _id: category,
  title: `About ${category}`,
  slug: category.toLowerCase(),
  category,
  description: "",
  publishedAt: `2026-07-0${index + 1}T12:00:00Z`,
  text: "Some words.",
}));
getPosts.mockResolvedValue(posts);

afterEach(cleanup);

describe("server HTML, for crawlers and visitors without JavaScript", () => {
  const why = "Read the address with <FilterFromAddress>. useSearchParams takes everything around it out of the server HTML.";

  it("holds the home page with every project", () => {
    address.query = null;
    const html = renderToString(<HomePage />);
    expect(html.match(/<h1/g) ?? [], why).toHaveLength(1);
    for (const { slug } of projects) expect(html, why).toContain(`<article id="${slug}"`);
  });

  it("holds the blog with a link to every post", async () => {
    address.query = null;
    const html = renderToString(await BlogPage());
    expect(html.match(/<h1/g) ?? [], why).toHaveLength(1);
    for (const { slug } of posts) expect(html, why).toContain(`href="/blog/${slug}"`);
  });
});

describe("a filter in the address", () => {
  const pressed = (container) => container.querySelector('[data-filter][aria-pressed="true"]').textContent;

  it("is on when the page opens, and follows the address", () => {
    address.query = "filter=client";
    const { container, rerender } = render(<HomePage />);
    expect(pressed(container)).toBe("Clients");
    for (const { slug, client } of projects) {
      expect(container.querySelector(`[data-tile="${slug}"]`).hidden, slug).toBe(!client);
    }
    address.query = "";
    rerender(<HomePage />);
    expect(pressed(container)).toBe("All");
  });

  it("shows everything when it names no category", async () => {
    address.query = "category=Design";
    const known = render(await BlogPage());
    expect(pressed(known.container)).toBe("Design");
    known.unmount();
    address.query = "category=Spam";
    expect(pressed(render(await BlogPage()).container)).toBe("All");
  });
});
