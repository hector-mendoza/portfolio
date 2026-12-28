import { PERSON, SITE_URL } from "@/lib/site";

export const metadata = {
  title: `Blog | ${PERSON.name}`,
  description:
    "Articles on web development, design, and building products — from a senior software engineer based in Morelia, Mexico.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: `Blog | ${PERSON.name}`,
    description:
      "Articles on web development, design, and building products.",
    url: `${SITE_URL}/blog`,
    type: "website",
  },
};

export default function BlogLayout({ children }) {
  return children;
}
