import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/**
 * One group for everyone, AI crawlers included. A crawler with a group of its own ignores this one, so naming one
 * here without repeating the rules would open the Studio to it.
 */
const ROBOTS_TXT = `User-agent: *
Content-Signal: ai-train=no, search=yes, ai-input=yes
Allow: /
Disallow: /studio

Sitemap: ${SITE_URL}/sitemap.xml
`;

export function GET() {
  return new Response(ROBOTS_TXT, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
