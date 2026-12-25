export const metadata = {
  title: "Blog | Hector Mendoza",
  description:
    "Articles on web development, design, and building products — from a senior software engineer based in Morelia, Mexico.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Blog | Hector Mendoza",
    description:
      "Articles on web development, design, and building products.",
    url: "https://www.hectormendoza.me/blog",
    type: "website",
  },
};

export default function BlogLayout({ children }) {
  return children;
}
