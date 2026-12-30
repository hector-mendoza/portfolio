import About from "@/components/about/about";
import JsonLd from "@/components/seo/json-ld";
import { PERSON, SITE_URL, breadcrumbJsonLd, faqJsonLd, profilePageJsonLd, socialMetadata } from "@/lib/site";

const title = `About ${PERSON.name} | ${PERSON.jobTitle} in ${PERSON.city}, ${PERSON.country}`;
const description = `${PERSON.summary} Jobs, studies and common questions.`;

export const metadata = {
  title,
  description,
  alternates: { canonical: "/about" },
  ...socialMetadata({ title: `About ${PERSON.name}`, description, path: "/about", type: "profile" }),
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
