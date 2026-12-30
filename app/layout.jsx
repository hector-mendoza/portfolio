import { JetBrains_Mono, Onest } from "next/font/google";
import JsonLd from "@/components/seo/json-ld";
import { FRESH_FILES_SCRIPT } from "@/lib/fresh-files-script";
import { LIGHTS_SCRIPT } from "@/lib/lights-script";
import { PERSON, SITE_URL, siteGraph, socialMetadata } from "@/lib/site";
import "./globals.css";

const siteTitle = `${PERSON.name} | ${PERSON.occupation} in ${PERSON.city}, ${PERSON.country}`;

const onest = Onest({
  subsets: ["latin"],
  variable: "--font-onest",
});

/** For code in blog posts. */
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: siteTitle,
  description: PERSON.summary,
  keywords: [
    PERSON.name,
    "Software Engineer",
    "Web Developer",
    "Next.js",
    "React",
    "WordPress",
    "Shopify",
  ],
  alternates: { canonical: "/" },
  authors: [{ name: PERSON.name, url: `${SITE_URL}/about` }],
  creator: PERSON.name,
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  icons: {
    icon: "/logos/logo.svg",
    shortcut: "/logos/logo.svg",
    apple: "/logos/logo.svg",
  },
  ...socialMetadata({ title: siteTitle, description: PERSON.summary, path: "/" }),
};

export const viewport = {
  themeColor: "#e6eaee",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <JsonLd data={siteGraph()} />
        <script dangerouslySetInnerHTML={{ __html: LIGHTS_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: FRESH_FILES_SCRIPT }} />
      </head>
      <body className={`${onest.variable} ${jetbrainsMono.variable}`}>{children}</body>
    </html>
  );
}
