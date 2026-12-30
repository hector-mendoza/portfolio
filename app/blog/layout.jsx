import { PERSON, socialMetadata } from "@/lib/site";

const title = `Blog on web development and AI | ${PERSON.name}`;
const description = `Short posts by ${PERSON.name} about building websites and working with AI: Next.js, React, Tailwind CSS, accessibility and coding agents.`;

export const metadata = {
  title,
  description,
  alternates: { canonical: "/blog" },
  ...socialMetadata({ title, description, path: "/blog" }),
};

export default function BlogLayout({ children }) {
  return children;
}
