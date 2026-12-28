import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toFolders } from "@/lib/blog-folders";
import { PERSON, SITE_URL } from "@/lib/site";
import Drawer from "./drawer";
import Post from "./post";
import PostBody from "./post-body";
import { scheduleWords } from "./read-along";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/blog",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(cleanup);

const posts = ["newest", "middle", "oldest", "eng"].map((slug, index) => ({
  _id: slug,
  title: `The ${slug === "eng" ? "engineering" : slug} post`,
  slug,
  category: index === 1 ? "Design" : index === 3 ? "Engineering" : "Notes",
  tags: ["linkedin"],
  description: "",
  publishedAt: `2026-07-${20 - index}T12:00:00Z`,
  text: index === 1 ? "What do you use?" : "Some words.",
}));
const folders = toFolders(posts);

describe("the drawer", () => {
  it("links every post and offers its categories", () => {
    render(<Drawer folders={folders} />);
    for (const { slug, title } of posts) {
      expect(screen.getByRole("link", { name: new RegExp(title) })).toHaveAttribute("href", `/blog/${slug}`);
    }
    const filters = within(screen.getByRole("group", { name: "Filter posts" })).getAllByRole("button");
    expect(filters.map((button) => button.textContent)).toEqual(["All", "Notes", "Design", "Engineering"]);
  });

  it("says so when there is nothing in it", () => {
    render(<Drawer folders={[]} notice="Nothing is published yet." />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("The blog is empty");
    expect(screen.getByText("Nothing is published yet.")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filter posts" })).toBeNull();
  });
});

describe("a post", () => {
  it("leads back to its folder, on to the next post, and to an email about it", () => {
    render(
      <Post folder={folders[1]} photo={null} next={folders[2]} url={`${SITE_URL}/blog/middle`}>
        <p>What do you use?</p>
      </Post>,
    );
    expect(screen.getAllByRole("link", { name: "All posts" })[0]).toHaveAttribute("href", "/blog#middle");
    expect(screen.getByRole("link", { name: /The oldest post/ })).toHaveAttribute("href", "/blog/oldest");
    expect(screen.getByRole("link", { name: "Answer by email" })).toHaveAttribute(
      "href",
      `mailto:${PERSON.email}?subject=Re%3A%20The%20middle%20post`,
    );
    expect(screen.getByText("That question was for you.")).toBeInTheDocument();
    expect(screen.queryByText("linkedin")).toBeNull();
  });

  it("drops links that could run code", () => {
    const paragraph = (key, href) => ({
      _type: "block",
      _key: key,
      style: "normal",
      markDefs: [{ _type: "link", _key: "m", href }],
      children: [{ _type: "span", _key: "s", text: key, marks: ["m"] }],
    });
    const html = renderToStaticMarkup(
      <PostBody value={[paragraph("bad", "javascript:alert(1)"), paragraph("good", "https://nextjs.org/docs")]} />,
    );
    expect(html).toContain("<span>bad</span>");
    expect(html).not.toContain("javascript:");
    expect(html).toContain('href="https://nextjs.org/docs"');
  });
});

it("reads every word in order and ends exactly on time", () => {
  const root = document.createElement("div");
  root.innerHTML = "<p>One <strong>two</strong> 👇 — three.</p><ul><li>Four</li></ul>";
  const words = scheduleWords(root, 30);
  expect(words.map(({ node, start, end }) => node.data.slice(start, end))).toEqual(["One", "two", "three.", "Four"]);
  expect(words[1].block).toBe(root.querySelector("p"));
  expect(words[3].block).toBe(root.querySelector("li"));
  expect(words.every((word, index) => index === 0 || word.from === words[index - 1].until)).toBe(true);
  expect(words.at(-1).until).toBeCloseTo(30000);
});
