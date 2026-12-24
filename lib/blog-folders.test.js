import { describe, expect, it, vi } from "vitest";
import { blogLength, endsWithQuestion, readingSeconds, readingTime, toFolders } from "./blog-folders";

vi.mock("@/sanity/lib/image", () => ({
  urlForImage: () => ({ width: () => ({ url: () => "https://cdn.sanity.io/cover.jpg" }) }),
}));

const words = (count) => Array.from({ length: count }, () => "word").join(" ");
const post = (slug, count, more = {}) => ({
  _id: slug,
  title: slug,
  slug,
  category: "Notes",
  tags: [],
  description: "",
  publishedAt: "2026-07-15T12:00:00Z",
  text: words(count),
  ...more,
});

describe("reading time", () => {
  it("rounds to five seconds and is never zero", () => {
    expect(readingSeconds(words(115))).toBe(30);
    expect(readingSeconds(words(125))).toBe(35);
    expect(readingSeconds("")).toBe(5);
    expect(readingSeconds(null)).toBe(5);
  });

  it("does not count emoji and dashes as words", () => {
    expect(readingSeconds(`${words(115)} ${"👇 — ".repeat(40)}`)).toBe(30);
  });

  it("switches to minutes for long posts", () => {
    expect(readingTime(95)).toEqual({ amount: 95, unit: "seconds" });
    expect(readingTime(100)).toEqual({ amount: 2, unit: "minutes" });
  });

  it("adds up the whole blog", () => {
    expect(blogLength([{ seconds: 20 }])).toBe("one minute");
    expect(blogLength([{ seconds: 200 }, { seconds: 215 }])).toBe("seven minutes");
  });
});

it("notices a question at the end, with or without an emoji after it", () => {
  expect(endsWithQuestion("What do you use? 👇")).toBe(true);
  expect(endsWithQuestion("What do you use? I use Vite.")).toBe(false);
  expect(endsWithQuestion(undefined)).toBe(false);
});

describe("toFolders", () => {
  const older = [post("second", 120), post("first", 300)];

  it("keeps each post's color when a newer one is published", () => {
    const colors = (posts) => Object.fromEntries(toFolders(posts).map(({ slug, background }) => [slug, background]));
    expect(colors([post("third", 90), ...older])).toMatchObject(colors(older));
  });

  it("has a line for the newest, the shortest and the longest", () => {
    const lines = toFolders([post("new", 120), post("short", 90), post("middle", 120), post("long", 300)]).map(({ line }) => line);
    expect(lines[0]).toBe("The newest one.");
    expect(lines[1]).toBe("The shortest one. You have time.");
    expect(lines[3]).toBe("The long one. 80 seconds.");
  });

  it("works without a cover or a text", () => {
    expect(toFolders([post("bare", 0, { text: undefined })])[0]).toMatchObject({ photo: null, seconds: 5, asks: false });
    expect(toFolders([])).toEqual([]);
  });

  it("takes the size of the cover from its reference, so the page does not jump", () => {
    const coverImage = { asset: { _type: "reference", _ref: "image-abc123-1536x1024-jpg" } };
    expect(toFolders([post("covered", 90, { coverImage })])[0].photo).toEqual({
      src: "https://cdn.sanity.io/cover.jpg",
      width: 1536,
      height: 1024,
    });
  });
});
