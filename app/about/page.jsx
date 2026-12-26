import About from "@/components/about/about";
import JsonLd from "@/components/seo/json-ld";
import { PERSON, SITE_URL, breadcrumbJsonLd, faqJsonLd, profilePageJsonLd } from "@/lib/site";

export const metadata = {
  title: `About ${PERSON.name} | ${PERSON.jobTitle} in ${PERSON.city}, ${PERSON.country}`,
  description: `${PERSON.summary} Experience, skills and answers to common questions.`,
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About Hector Mendoza",
    description: PERSON.summary,
    url: "/about",
    type: "profile",
    images: [{ url: "/og/hector-mendoza.png", width: 1200, height: 630, alt: "Hector Mendoza, software engineer in Morelia, Mexico" }],
  },
  twitter: { card: "summary_large_image", images: ["/og/hector-mendoza.png"] },
};

export default function AboutPage() {
  return (
    <>
      <About />
      <JsonLd data={profilePageJsonLd()} />
      <JsonLd data={faqJsonLd()} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", url: SITE_URL },
          { name: "About", url: `${SITE_URL}/about` },
        ])}
      />
    </>
  );
}
