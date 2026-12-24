import { urlForImage } from "@/sanity/lib/image";
import type { BlogPost } from "./blog";
import { inWords } from "./in-words";

const WORDS_PER_MINUTE = 230;

/** Not orange, which is the cursor. A post keeps its color when newer ones arrive, because the colors are dealt out from the oldest post on. */
const COLORS = [
  ["#ffd13d", "#14181d"],
  ["#4a33a3", "#fff"],
  ["#f5d2bd", "#1b2f45"],
  ["#b8201a", "#fff"],
  ["#a9c8ff", "#10203f"],
  ["#174a35", "#fff"],
  ["#c9e650", "#14181d"],
  ["#143a6e", "#fff"],
  ["#ffd9df", "#56182a"],
  ["#5a2148", "#fff"],
];

export type Folder = {
  slug: string;
  title: string;
  subtitle: string | null;
  category: string;
  date: string;
  seconds: number;
  background: string;
  color: string;
  photo: { src: string; width: number; height: number } | null;
  /** Whether the post ends by asking the reader something. */
  asks: boolean;
  /** What the second cursor says about it. */
  line: string;
};

/** Rounded to five seconds. Emoji and dashes on their own do not count as words. */
export function readingSeconds(text?: string | null) {
  const words = text?.match(/\S*[\p{L}\p{N}]\S*/gu)?.length ?? 0;
  return Math.max(5, Math.round((words / WORDS_PER_MINUTE) * 12) * 5);
}

/** 35 is { amount: 35, unit: "seconds" }. From 100 seconds on it counts in minutes. */
export function readingTime(seconds: number) {
  if (seconds < 100) return { amount: seconds, unit: "seconds" };
  return { amount: Math.round(seconds / 60), unit: "minutes" };
}

export function sayTime(seconds: number) {
  const { amount, unit } = readingTime(seconds);
  return `${amount} ${unit}`;
}

/** How long the whole blog takes, as "eight minutes". */
export function blogLength(folders: Pick<Folder, "seconds">[]) {
  const minutes = Math.max(1, Math.round(folders.reduce((sum, { seconds }) => sum + seconds, 0) / 60));
  return `${inWords(minutes).toLowerCase()} ${minutes === 1 ? "minute" : "minutes"}`;
}

export function endsWithQuestion(text?: string | null) {
  return /\?[^\p{L}\p{N}]*$/u.test(text ?? "");
}

function photoOf(post: BlogPost, width: number) {
  const size = post.coverImage?.asset?._ref.match(/-(\d+)x(\d+)-/);
  const src = post.coverImage && urlForImage(post.coverImage)?.width(width).url();
  return src && size ? { src, width: Number(size[1]), height: Number(size[2]) } : null;
}

const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** `posts` come newest first, and so do the folders. */
export function toFolders(posts: BlogPost[]): Folder[] {
  const times = posts.map((post) => readingSeconds(post.text));
  const shortest = times.indexOf(Math.min(...times));
  const longest = times.indexOf(Math.max(...times));

  return posts.map((post, index) => {
    const published = new Date(post.publishedAt);
    const [background, color] = COLORS[(posts.length - 1 - index) % COLORS.length];
    const asks = endsWithQuestion(post.text);
    const remarks = [
      asks && "It ends with a question. You can answer it.",
      `${sayTime(times[index])}. I timed it.`,
      [0, 6].includes(published.getUTCDay()) && "Published on a weekend. I said nothing.",
    ].filter((remark) => remark !== false);
    let line = remarks[index % remarks.length];
    if (index === longest) line = `The long one. ${sayTime(times[index])}.`;
    if (index === shortest) line = "The shortest one. You have time.";
    if (index === 0) line = "The newest one.";

    return {
      slug: post.slug,
      title: post.title,
      subtitle: post.subtitle ?? null,
      category: post.category,
      date: date.format(published),
      seconds: times[index],
      background,
      color,
      photo: photoOf(post, 880),
      asks,
      line,
    };
  });
}
