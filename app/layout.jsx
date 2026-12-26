import { JetBrains_Mono, Onest } from "next/font/google";
import JsonLd from "@/components/seo/json-ld";
import { LIGHTS_SCRIPT } from "@/lib/lights-script";
import { PERSON, siteGraph } from "@/lib/site";
import "./globals.css";

const siteTitle = `${PERSON.name} | ${PERSON.jobTitle}`;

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
  metadataBase: new URL("https://www.hectormendoza.me"),
  title: siteTitle,
  description: PERSON.summary,
  keywords: [
    "Hector Mendoza",
    "Software Engineer",
    "Web Developer",
    "Next.js",
    "React",
    "WordPress",
    "Shopify",
  ],
  alternates: { canonical: "/" },
  authors: [{ name: "Hector Mendoza", url: "https://www.hectormendoza.me/about" }],
  creator: "Hector Mendoza",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  icons: {
    icon: "/logos/logo.svg",
    shortcut: "/logos/logo.svg",
    apple: "/logos/logo.svg",
  },
  openGraph: {
    title: siteTitle,
    description: PERSON.summary,
    url: "https://www.hectormendoza.me",
    siteName: "Hector Mendoza",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "/og/hector-mendoza.png",
        width: 1200,
        height: 630,
        alt: "Hector Mendoza, software engineer in Morelia, Mexico",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: PERSON.summary,
    images: ["/og/hector-mendoza.png"],
  },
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
      </head>
      <body className={`${onest.variable} ${jetbrainsMono.variable}`}>{children}</body>
    </html>
  );
}
