import { projects } from "./projects.js";

/** One source of truth for who/what the site is about: used by metadata, JSON-LD and /about. */

export const SITE_URL = "https://www.hectormendoza.me";
export const SITE_UPDATED = "2026-12-30";

export const PERSON = {
  name: "Hector Mendoza",
  jobTitle: "Head of Web Integrations",
  occupation: "Senior Software Engineer",
  tagline: "Senior Software Engineer & Lead Developer",
  employer: "UrVenue",
  email: "hey@hectormendoza.me",
  city: "Morelia",
  country: "Mexico",
  countryCode: "MX",
  summary:
    "Senior Software Engineer in Morelia, Mexico, with 8+ years of experience building fast, accessible websites with React, Next.js, WordPress and Shopify.",
  sameAs: [
    "https://github.com/hector-mendoza",
    "https://www.linkedin.com/in/hector-mendoza-m/",
    "https://www.threads.com/@hectormendozax2",
  ],
  skills: ["React", "Next.js", "TypeScript", "WordPress", "WooCommerce", "Shopify", "Node.js", "Tailwind CSS", "Three.js", "GSAP", "Firebase", "Figma"],
};

export const EXPERIENCE = [
  { role: "Head of Web Integrations", org: "UrVenue", years: "2024–Present", place: "Morelia, Mexico" },
  { role: "Web Services Developer", org: "UrVenue", years: "2023–2024", place: "Morelia, Mexico" },
  { role: "Office Manager & Lead Developer", org: "Once Interactive Inc.", years: "2019–2023", place: "Remote" },
  { role: "Senior Web Developer", org: "Once Interactive Inc.", years: "2017–2023", place: "Remote" },
  { role: "Web Developer", org: "COPARMEX Michoacán", years: "2017", place: "Morelia, Mexico" },
];

export const EDUCATION = [
  { degree: "Master's Degree in Computer Science, Mobile App Development", school: "Universidad Vasco de Quiroga", years: "2018–2020" },
  { degree: "Engineer's Degree in Computer Science", school: "Universidad Vasco de Quiroga", years: "2013–2017" },
];

const inList = new Intl.ListFormat("en", { type: "conjunction" });
const titles = (list) => inList.format(list.map(({ title }) => title));

/** Question → answer pairs; the same text feeds the FAQPage JSON-LD and /about, where `id` picks Hector's face. */
export const FAQ = [
  {
    id: "who",
    q: "Who is Hector Mendoza?",
    a: `${PERSON.name} is a ${PERSON.tagline} with 8+ years of experience, currently ${PERSON.jobTitle} at ${PERSON.employer}. He is based in ${PERSON.city}, ${PERSON.country}.`,
  },
  {
    id: "work",
    q: "What does Hector Mendoza do?",
    a: "He builds and leads web projects: Next.js and React applications, WordPress and WooCommerce sites, Shopify stores, headless CMS builds and API integrations, with a focus on performance, accessibility and polished interfaces.",
  },
  {
    id: "built",
    q: "What has Hector Mendoza built?",
    a: `For clients: ${titles(projects.filter(({ client }) => client))}. His own projects: ${titles(projects.filter(({ client }) => !client))}.`,
  },
  {
    id: "stack",
    q: "What technologies does Hector Mendoza work with?",
    a: `${PERSON.skills.join(", ")}.`,
  },
  {
    id: "place",
    q: "Where is Hector Mendoza based?",
    a: `${PERSON.city}, ${PERSON.country} (UTC−6). He works remotely with international teams and clients.`,
  },
  {
    id: "available",
    q: "Is Hector Mendoza available for new projects?",
    a: `Yes, he is open to new projects and collaborations, especially for hospitality, e-commerce and corporate web experiences. Contact: ${PERSON.email}.`,
  },
  {
    id: "school",
    q: "Where did Hector Mendoza study?",
    a: "He holds a Master's degree in Computer Science (Mobile App Development) and an Engineer's degree in Computer Science, both from Universidad Vasco de Quiroga in Morelia.",
  },
];

const personId = `${SITE_URL}/#person`;
const siteId = `${SITE_URL}/#website`;

const SOCIAL_IMAGE = {
  url: "/og/hector-mendoza.png",
  width: 1200,
  height: 630,
  alt: `${PERSON.name}, software engineer in ${PERSON.city}, ${PERSON.country}`,
};

/**
 * What a shared link shows. Next.js replaces `openGraph` and `twitter` as a whole when a page sets its own, so every
 * page gets all of it from here. `more` goes into openGraph.
 */
export function socialMetadata({ title, description, path, type = "website", image = SOCIAL_IMAGE, ...more }) {
  return {
    openGraph: { title, description, url: path, siteName: PERSON.name, locale: "en_US", type, images: [image], ...more },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

/** For addresses with nothing behind them. Without it they would inherit the canonical and "index" of the page above. */
export const NOT_FOUND_METADATA = {
  robots: { index: false },
  alternates: { canonical: null },
};

export function personJsonLd() {
  return {
    "@type": "Person",
    "@id": personId,
    name: PERSON.name,
    jobTitle: PERSON.jobTitle,
    description: PERSON.summary,
    url: SITE_URL,
    image: `${SITE_URL}/hector/profile.jpg`,
    email: PERSON.email,
    sameAs: PERSON.sameAs,
    address: { "@type": "PostalAddress", addressLocality: PERSON.city, addressCountry: PERSON.countryCode },
    knowsAbout: PERSON.skills,
    worksFor: { "@type": "Organization", name: PERSON.employer },
    alumniOf: { "@type": "CollegeOrUniversity", name: "Universidad Vasco de Quiroga" },
  };
}

export function websiteJsonLd() {
  return {
    "@type": "WebSite",
    "@id": siteId,
    url: SITE_URL,
    name: "Hector Mendoza",
    description: PERSON.summary,
    inLanguage: "en",
    publisher: { "@id": personId },
  };
}

export function siteGraph() {
  return { "@context": "https://schema.org", "@graph": [personJsonLd(), websiteJsonLd()] };
}

export function jsonLdHtml(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

export function profilePageJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${SITE_URL}/about#profile`,
    url: `${SITE_URL}/about`,
    name: `About ${PERSON.name}`,
    dateModified: SITE_UPDATED,
    mainEntity: personJsonLd(),
  };
}

export function breadcrumbJsonLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  };
}

export function articleJsonLd(post) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    url: `${SITE_URL}/blog/${post.slug}`,
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt ?? post.publishedAt,
    ...(post.image ? { image: post.image } : {}),
    inLanguage: "en",
    isPartOf: { "@id": siteId },
    ...(post.category ? { articleSection: post.category } : {}),
    author: { "@type": "Person", "@id": personId, name: PERSON.name, url: `${SITE_URL}/about` },
    publisher: { "@id": personId },
  };
}
